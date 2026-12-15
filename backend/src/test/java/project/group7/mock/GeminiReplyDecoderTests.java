package project.group7.mock;

import org.junit.jupiter.api.Test;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.service.GeminiReplyDecoder;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GeminiReplyDecoderTests {
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final GeminiReplyDecoder decoder = new GeminiReplyDecoder(mapper);

    @Test
    void readsModelTextAndPreservesRecommendationOrder() {
        var result = decoder.decode(envelope("{\"answer\":\"  Xin chào  \",\"recommendedCourtIds\":[2,1]}"));
        assertEquals("Xin chào", result.answer());
        assertEquals(List.of(2L, 1L), result.recommendedCourtIds());
    }

    @Test
    void malformedMarkdownTrailingJsonAndWrongFieldsAreRejected() {
        for (String text : List.of("not json", "```json\n{}\n```", "{}", "[]",
                "{\"answer\":\"x\",\"recommendedCourtIds\":[]} {}",
                "{\"answer\":\"x\",\"recommendedCourtIds\":[],\"price\":1}",
                "{\"answer\":\" \",\"recommendedCourtIds\":[]}",
                "{\"answer\":\"" + "a".repeat(6001) + "\",\"recommendedCourtIds\":[]}")) {
            assertEquals("CHAT_RESPONSE_INVALID", assertThrows(BusinessException.class,
                    () -> decoder.decode(envelope(text))).getCode());
        }
    }

    @Test
    void idsMustBeUniquePositiveIntegersWithAtMostThreeResults() {
        for (String ids : List.of("[1,1]", "[0]", "[-1]", "[1.5]", "[\"1\"]", "[null]", "[1,2,3,4]", "null")) {
            assertEquals("CHAT_RESPONSE_INVALID", assertThrows(BusinessException.class,
                    () -> decoder.decode(envelope("{\"answer\":\"x\",\"recommendedCourtIds\":" + ids + "}"))).getCode());
        }
    }

    @Test
    void incompleteOrBlockedResponsesAreNotShownAsAnswers() {
        assertEquals("CHAT_RESPONSE_INCOMPLETE", assertThrows(BusinessException.class,
                () -> decoder.decode("{\"candidates\":[{\"finishReason\":\"MAX_TOKENS\"}]}" )).getCode());
        assertEquals("CHAT_BLOCKED", assertThrows(BusinessException.class,
                () -> decoder.decode("{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}" )).getCode());
        assertEquals("CHAT_RESPONSE_INVALID", assertThrows(BusinessException.class,
                () -> decoder.decode("{\"candidates\":[]}" )).getCode());
    }

    @Test
    void thoughtTextIsIgnoredAndParseErrorsDoNotExposeProviderText() {
        String json = mapper.writeValueAsString(Map.of("candidates", List.of(Map.of("finishReason", "STOP", "content",
                Map.of("parts", List.of(Map.of("thought", true, "text", "private internal content"),
                        Map.of("text", "{\"answer\":\"x\",\"recommendedCourtIds\":[]}")))))));
        assertEquals("x", decoder.decode(json).answer());
        var error = assertThrows(BusinessException.class, () -> decoder.decode("private-marker-not-json"));
        assertFalse(error.getMessage().contains("private-marker"));
    }

    private String envelope(String text) {
        return mapper.writeValueAsString(Map.of("candidates", List.of(Map.of("finishReason", "STOP", "content",
                Map.of("parts", List.of(Map.of("text", text)))))));
    }
}
