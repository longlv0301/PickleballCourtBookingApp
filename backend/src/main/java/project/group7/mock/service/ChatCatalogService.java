package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.chat.ChatCourtCatalog;
import project.group7.mock.dto.chat.ChatCourtInfo;
import project.group7.mock.dto.chat.GeminiChatReply;
import project.group7.mock.dto.response.ChatResponse;
import project.group7.mock.exception.custom.BusinessException;
import org.springframework.http.HttpStatus;
import project.group7.mock.repository.CourtRepository;

import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatCatalogService {
    public static final int MAX_COURTS = 50;
    public static final int MAX_DESCRIPTION_CHARACTERS = 300;
    private final CourtRepository courts;

    @Transactional(readOnly = true)
    public ChatCourtCatalog loadCatalog() {
        // Slice fetches one additional row to detect truncation without counting the whole table.
        var slice = courts.findChatCatalog(PageRequest.of(0, MAX_COURTS));
        var entries = slice.getContent().stream().map(this::boundedInfo).toList();
        return new ChatCourtCatalog(entries, slice.hasNext());
    }

    @Transactional(readOnly = true)
    public ChatResponse toResponse(GeminiChatReply reply, ChatCourtCatalog suppliedCatalog) {
        List<Long> ids = reply.recommendedCourtIds();
        if (ids.isEmpty()) return new ChatResponse(reply.answer(), List.of());
        var supplied = suppliedCatalog.courts().stream().collect(Collectors.toMap(ChatCourtInfo::id, Function.identity()));
        if (ids.size() > 3 || ids.stream().distinct().count() != ids.size()
                || ids.stream().anyMatch(id -> !supplied.containsKey(id))) throw GeminiReplyDecoder.invalid();
        var current = courts.findChatRecommendations(ids).stream().map(this::boundedInfo)
                .collect(Collectors.toMap(ChatCourtInfo::id, Function.identity()));
        for (Long id : ids) {
            if (!supplied.get(id).equals(current.get(id))) throw new BusinessException(HttpStatus.CONFLICT,
                    "CHAT_CATALOG_CHANGED", "Thông tin sân vừa thay đổi. Vui lòng hỏi lại để nhận thông tin mới.");
        }
        var suggestions = ids.stream().map(current::get).map(court -> new ChatResponse.CourtSuggestion(
                court.id(), court.name(), court.facilityName(), court.city(), court.courtType(), court.pricePerHour())).toList();
        return new ChatResponse(reply.answer(), suggestions);
    }

    private ChatCourtInfo boundedInfo(ChatCourtInfo court) {
        return new ChatCourtInfo(
                court.id(), court.facilityId(), court.name(), court.facilityName(), court.address(),
                court.district(), court.city(), court.courtType(), court.surface(),
                boundedDescription(court.description()), boundedDescription(court.facilityDescription()),
                court.pricePerHour(), court.openTime(), court.closeTime());
    }

    private String boundedDescription(String text) {
        if (text == null) return null;
        String trimmed = text.strip();
        int characters = Math.min(trimmed.codePointCount(0, trimmed.length()), MAX_DESCRIPTION_CHARACTERS);
        return trimmed.substring(0, trimmed.offsetByCodePoints(0, characters));
    }
}
