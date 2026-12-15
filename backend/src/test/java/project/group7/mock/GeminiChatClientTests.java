package project.group7.mock;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import project.group7.mock.config.AiChatProperties;
import project.group7.mock.dto.chat.GeminiChatPayload;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.service.GeminiChatClient;
import project.group7.mock.service.GeminiReplyDecoder;
import tools.jackson.databind.json.JsonMapper;

import java.net.SocketTimeoutException;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class GeminiChatClientTests {
    private final JsonMapper mapper = JsonMapper.builder().build();
    private MockRestServiceServer server;
    private GeminiChatClient client;
    private final GeminiChatPayload payload = new GeminiChatPayload(
            new GeminiChatPayload.Instruction(List.of(new GeminiChatPayload.Part("Test instructions"))),
            List.of(new GeminiChatPayload.Content("user", List.of(new GeminiChatPayload.Part("{}")))));

    @BeforeEach
    void localFakeProvider() {
        var builder = RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        server = MockRestServiceServer.bindTo(builder).build();
        client = new GeminiChatClient(properties("fake-gemini-key"), new GeminiReplyDecoder(mapper), builder.build());
    }

    @Test
    void sendsKeyOnlyInHeaderAndRequestsStructuredJson() {
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent"))
                .andExpect(header("x-goog-api-key", "fake-gemini-key"))
                .andExpect(request -> { assertNull(request.getURI().getQuery()); assertNull(request.getHeaders().getFirst("Authorization")); })
                .andExpect(jsonPath("$.generationConfig.responseMimeType").value("application/json"))
                .andExpect(jsonPath("$.generationConfig.maxOutputTokens").value(2048))
                .andExpect(jsonPath("$.generationConfig.responseJsonSchema.properties.recommendedCourtIds.maxItems").value(3))
                .andExpect(jsonPath("$.apiKey").doesNotExist())
                .andRespond(withSuccess(success(), MediaType.APPLICATION_JSON));
        assertEquals("Xin chào", client.generate(payload).answer());
        server.verify();
    }

    @Test
    void providerErrorsAreMappedWithoutLeakingRawBodies() {
        for (var item : Map.of(401, "CHAT_PROVIDER_AUTH", 403, "CHAT_PROVIDER_AUTH", 429, "CHAT_QUOTA_EXCEEDED",
                404, "CHAT_MODEL_UNAVAILABLE", 500, "CHAT_PROVIDER_UNAVAILABLE").entrySet()) {
            server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent"))
                    .andRespond(withStatus(HttpStatus.valueOf(item.getKey())).body("provider-private-marker fake-gemini-key"));
            var error = assertThrows(BusinessException.class, () -> client.generate(payload));
            assertEquals(item.getValue(), error.getCode());
            assertFalse(error.getMessage().contains("private-marker"));
            assertFalse(error.getMessage().contains("fake-gemini-key"));
            server.verify();
            server.reset();
        }
    }

    @Test
    void timeoutIsSanitizedAndNotAutomaticallyRetried() {
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent"))
                .andRespond(request -> { throw new SocketTimeoutException("provider-private-marker"); });
        var error = assertThrows(BusinessException.class, () -> client.generate(payload));
        assertEquals(504, error.getStatus().value());
        assertEquals("CHAT_TIMEOUT", error.getCode());
        assertFalse(error.getMessage().contains("private-marker"));
        server.verify();
    }

    @Test
    void missingKeyIsRejectedWithoutHttpAndPropertiesToStringRedactsIt() {
        var noKey = new GeminiChatClient(properties(""), new GeminiReplyDecoder(mapper), RestClient.create());
        assertEquals("CHAT_NOT_CONFIGURED", assertThrows(BusinessException.class, () -> noKey.generate(payload)).getCode());
        assertFalse(properties("fake-gemini-key").toString().contains("fake-gemini-key"));
        server.verify();
    }

    @Test
    void oversizedProviderBodyIsRejected() {
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent"))
                .andRespond(withSuccess("x".repeat(131073), MediaType.APPLICATION_JSON));
        assertEquals("CHAT_RESPONSE_INVALID", assertThrows(BusinessException.class, () -> client.generate(payload)).getCode());
        server.verify();
    }

    private AiChatProperties properties(String key) { return new AiChatProperties(true, key, "gemini-3.1-flash-lite", Duration.ofSeconds(25), 2048); }

    private String success() {
        return mapper.writeValueAsString(Map.of("candidates", List.of(Map.of("finishReason", "STOP", "content",
                Map.of("parts", List.of(Map.of("text", "{\"answer\":\"Xin chào\",\"recommendedCourtIds\":[]}")))))));
    }
}
