package project.group7.mock.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import project.group7.mock.dto.chat.GeminiChatReply;
import project.group7.mock.exception.custom.BusinessException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.ObjectReader;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

@Component
public class GeminiReplyDecoder {
    public static final int MAX_ANSWER_CHARACTERS = 6000;
    private final ObjectReader reader;

    public GeminiReplyDecoder(ObjectMapper mapper) {
        reader = mapper.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    }

    public GeminiChatReply decode(String providerJson) {
        try {
            JsonNode outer = reader.readTree(providerJson);
            if (outer == null || !outer.isObject()) throw invalid();
            if (!outer.path("promptFeedback").path("blockReason").asText("").isBlank()) throw blocked();
            JsonNode candidates = outer.path("candidates");
            if (!candidates.isArray() || candidates.size() != 1) throw invalid();
            JsonNode candidate = candidates.get(0);
            String finish = candidate.path("finishReason").asText("");
            if (List.of("SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "RECITATION").contains(finish)) throw blocked();
            if (finish.equals("MAX_TOKENS")) throw new BusinessException(HttpStatus.BAD_GATEWAY, "CHAT_RESPONSE_INCOMPLETE",
                    "Câu trả lời AI chưa hoàn tất. Vui lòng hỏi ngắn gọn hơn và thử lại.");
            if (!finish.equals("STOP")) throw invalid();
            JsonNode parts = candidate.path("content").path("parts");
            if (!parts.isArray()) throw invalid();
            StringBuilder text = new StringBuilder();
            for (JsonNode part : parts) {
                if (part.path("thought").asBoolean(false)) continue;
                if (!part.path("text").isString() || part.has("functionCall")) throw invalid();
                text.append(part.get("text").asText());
                if (text.length() > 16000) throw invalid();
            }
            JsonNode result = reader.readTree(text.toString());
            if (result == null || !result.isObject() || result.size() != 2
                    || !result.path("answer").isString() || !result.path("recommendedCourtIds").isArray()) throw invalid();
            String answer = result.get("answer").asText().strip();
            JsonNode ids = result.get("recommendedCourtIds");
            if (answer.isBlank() || answer.length() > MAX_ANSWER_CHARACTERS || ids.size() > 3) throw invalid();
            List<Long> courtIds = new ArrayList<>();
            for (JsonNode id : ids) {
                if (!id.isIntegralNumber() || !id.canConvertToLong() || id.asLong() <= 0) throw invalid();
                courtIds.add(id.asLong());
            }
            if (new HashSet<>(courtIds).size() != courtIds.size()) throw invalid();
            return new GeminiChatReply(answer, courtIds);
        } catch (JacksonException ex) {
            // Never expose provider bodies, prompts or parsing exception excerpts.
            throw invalid();
        }
    }

    public static BusinessException invalid() {
        return new BusinessException(HttpStatus.BAD_GATEWAY, "CHAT_RESPONSE_INVALID",
                "Dịch vụ AI trả dữ liệu không hợp lệ. Vui lòng thử lại.");
    }

    private BusinessException blocked() {
        return new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "CHAT_BLOCKED",
                "Trợ lý chưa thể trả lời nội dung này. Vui lòng diễn đạt lại câu hỏi về sân hoặc ưu đãi.");
    }
}
