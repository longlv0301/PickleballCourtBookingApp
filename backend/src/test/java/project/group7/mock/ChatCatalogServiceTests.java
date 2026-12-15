package project.group7.mock;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.SliceImpl;
import project.group7.mock.dto.chat.ChatCourtCatalog;
import project.group7.mock.dto.chat.ChatCourtInfo;
import project.group7.mock.dto.request.ChatRequest;
import project.group7.mock.entity.User;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.CourtRepository;
import project.group7.mock.repository.UserRepository;
import project.group7.mock.service.ChatCatalogService;
import project.group7.mock.service.ChatService;
import project.group7.mock.service.ChatPromptBuilder;
import project.group7.mock.service.GeminiChatClient;
import project.group7.mock.service.ChatRequestLimiter;
import project.group7.mock.config.AiChatProperties;
import project.group7.mock.dto.chat.GeminiChatReply;
import project.group7.mock.dto.chat.GeminiChatPayload;
import project.group7.mock.dto.response.ChatResponse;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChatCatalogServiceTests {
    private final CourtRepository courts = mock(CourtRepository.class);
    private final ChatCatalogService catalogService = new ChatCatalogService(courts);
    private final PageRequest firstPage = PageRequest.of(0, ChatCatalogService.MAX_COURTS);

    @Test
    void longDescriptionsAreBoundedWithoutSplittingEmojiAndPriceIsPreserved() {
        String emoji = "\uD83C\uDFBE";
        var entry = court("  " + emoji.repeat(350) + "  ", "  " + "a".repeat(350) + "  ");
        when(courts.findChatCatalog(firstPage)).thenReturn(new SliceImpl<>(List.of(entry), firstPage, false));
        var catalog = catalogService.loadCatalog();
        var result = catalog.courts().get(0);
        assertEquals(emoji.repeat(300), result.description());
        assertEquals("a".repeat(300), result.facilityDescription());
        assertEquals(entry.pricePerHour(), result.pricePerHour());
        assertEquals(entry.id(), result.id());
        assertFalse(catalog.truncated());
        verify(courts).findChatCatalog(firstPage);
    }

    @Test
    void nullDescriptionsAndAnEmptyCatalogAreValid() {
        when(courts.findChatCatalog(firstPage)).thenReturn(new SliceImpl<>(List.of(court(null, null)), firstPage, false));
        assertNull(catalogService.loadCatalog().courts().get(0).description());
        when(courts.findChatCatalog(firstPage)).thenReturn(new SliceImpl<>(List.of(), firstPage, false));
        var catalog = catalogService.loadCatalog();
        assertTrue(catalog.courts().isEmpty());
        assertFalse(catalog.truncated());
    }

    @Test
    void partialCatalogIsExplicitAndDoesNotExposePrivateOrAvailabilityFields() {
        when(courts.findChatCatalog(firstPage)).thenReturn(new SliceImpl<>(List.of(court("Public description", null)), firstPage, true));
        assertTrue(catalogService.loadCatalog().truncated());
        Set<String> fields = Arrays.stream(ChatCourtInfo.class.getRecordComponents())
                .map(component -> component.getName()).collect(Collectors.toSet());
        assertEquals(Set.of("id", "facilityId", "name", "facilityName", "address", "district", "city",
                "courtType", "surface", "description", "facilityDescription", "pricePerHour", "openTime", "closeTime"), fields);
    }

    @Test
    void disabledChatDoesNotQueryCatalog() {
        UserRepository users = mock(UserRepository.class);
        ChatCatalogService catalog = mock(ChatCatalogService.class);
        ChatPromptBuilder prompt = mock(ChatPromptBuilder.class);
        GeminiChatClient client = mock(GeminiChatClient.class);
        ChatRequestLimiter limiter = mock(ChatRequestLimiter.class);
        when(users.findByEmail("chat@example.test")).thenReturn(Optional.of(User.builder().build()));
        var error = assertThrows(BusinessException.class, () -> new ChatService(users, catalog, prompt, client, limiter, properties(false))
                .sendMessage(new ChatRequest("Tìm sân", List.of()), "chat@example.test"));
        assertEquals("CHAT_DISABLED", error.getCode());
        verifyNoInteractions(catalog, prompt, client, limiter);
    }

    @Test
    void enabledChatRunsProviderAndBuildsVerifiedResponse() {
        UserRepository users = mock(UserRepository.class);
        ChatCatalogService catalog = mock(ChatCatalogService.class);
        ChatPromptBuilder prompt = mock(ChatPromptBuilder.class);
        GeminiChatClient client = mock(GeminiChatClient.class);
        ChatRequestLimiter limiter = mock(ChatRequestLimiter.class);
        when(users.findByEmail("chat@example.test")).thenReturn(Optional.of(User.builder().id(1L).build()));
        var supplied = new ChatCourtCatalog(List.of(), false);
        var payload = new GeminiChatPayload(new GeminiChatPayload.Instruction(List.of(new GeminiChatPayload.Part("test"))), List.of());
        var reply = new GeminiChatReply("Bạn muốn chơi ở đâu?", List.of());
        var expected = new ChatResponse(reply.answer(), List.of());
        when(catalog.loadCatalog()).thenReturn(supplied);
        when(prompt.build(any(ChatRequest.class), eq(supplied))).thenReturn(payload);
        when(client.generate(payload)).thenReturn(reply);
        when(catalog.toResponse(reply, supplied)).thenReturn(expected);
        assertEquals(expected, new ChatService(users, catalog, prompt, client, limiter, properties(true))
                .sendMessage(new ChatRequest("Tìm sân", List.of()), "chat@example.test"));
        verify(catalog).loadCatalog();
        verify(prompt).build(any(ChatRequest.class), any(ChatCourtCatalog.class));
        verify(limiter).acquire(1L);
        verify(client).generate(payload);
    }

    @Test
    void inventedCourtIdsAreRejectedBeforeDatabaseLookup() {
        var supplied = new ChatCourtCatalog(List.of(court(null, null)), false);
        var error = assertThrows(BusinessException.class,
                () -> catalogService.toResponse(new GeminiChatReply("Tư vấn", List.of(999L)), supplied));
        assertEquals("CHAT_RESPONSE_INVALID", error.getCode());
        verifyNoInteractions(courts);
    }

    @Test
    void recommendationsUseFreshDatabaseDetailsAndRejectChangedPriceOrClosedCourt() {
        var entry = court("Mô tả", null);
        var supplied = new ChatCourtCatalog(List.of(entry), false);
        var reply = new GeminiChatReply("Tham khảo sân này", List.of(1L));
        when(courts.findChatRecommendations(List.of(1L))).thenReturn(List.of(entry));
        var response = catalogService.toResponse(reply, supplied);
        assertEquals("Sân demo", response.recommendedCourts().get(0).name());
        assertEquals(new BigDecimal("180000"), response.recommendedCourts().get(0).pricePerHour());
        var changed = new ChatCourtInfo(entry.id(), entry.facilityId(), entry.name(), entry.facilityName(), entry.address(),
                entry.district(), entry.city(), entry.courtType(), entry.surface(), entry.description(), entry.facilityDescription(),
                new BigDecimal("200000"), entry.openTime(), entry.closeTime());
        when(courts.findChatRecommendations(List.of(1L))).thenReturn(List.of(changed));
        assertEquals("CHAT_CATALOG_CHANGED", assertThrows(BusinessException.class,
                () -> catalogService.toResponse(reply, supplied)).getCode());
        when(courts.findChatRecommendations(List.of(1L))).thenReturn(List.of());
        assertEquals("CHAT_CATALOG_CHANGED", assertThrows(BusinessException.class,
                () -> catalogService.toResponse(reply, supplied)).getCode());
    }

    @Test
    void informationalAnswerDoesNotLookUpRecommendations() {
        var response = catalogService.toResponse(new GeminiChatReply("Ưu đãi", List.of()), new ChatCourtCatalog(List.of(), false));
        assertTrue(response.recommendedCourts().isEmpty());
        verifyNoInteractions(courts);
    }

    private AiChatProperties properties(boolean enabled) {
        return new AiChatProperties(enabled, "test-only-key", "gemini-3.1-flash-lite", Duration.ofSeconds(25), 2048);
    }

    private ChatCourtInfo court(String description, String facilityDescription) {
        return new ChatCourtInfo(1L, 2L, "Sân demo", "Cơ sở demo", "Địa chỉ công khai", "Quận demo", "Hà Nội",
                "Trong nhà", "Acrylic", description, facilityDescription, new BigDecimal("180000"),
                LocalTime.of(6, 0), LocalTime.of(22, 0));
    }
}
