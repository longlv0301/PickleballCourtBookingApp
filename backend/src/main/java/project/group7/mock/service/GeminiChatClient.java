package project.group7.mock.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import project.group7.mock.config.AiChatProperties;
import project.group7.mock.dto.chat.GeminiChatPayload;
import project.group7.mock.dto.chat.GeminiChatReply;
import project.group7.mock.exception.custom.BusinessException;

import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;

@Component
public class GeminiChatClient {
    private static final int MAX_RESPONSE_BYTES = 131072;
    private static final Map<String, Object> RESPONSE_SCHEMA = Map.of(
            "type", "object", "additionalProperties", false,
            "required", List.of("answer", "recommendedCourtIds"),
            "properties", Map.of(
                    "answer", Map.of("type", "string", "minLength", 1, "maxLength", GeminiReplyDecoder.MAX_ANSWER_CHARACTERS),
                    "recommendedCourtIds", Map.of("type", "array", "maxItems", 3,
                            "items", Map.of("type", "integer", "minimum", 1))));
    private final AiChatProperties properties;
    private final GeminiReplyDecoder decoder;
    private final RestClient client;
    private final Semaphore slots = new Semaphore(2);

    @Autowired
    public GeminiChatClient(AiChatProperties properties, GeminiReplyDecoder decoder) {
        this(properties, decoder, createClient(properties));
    }

    // Allows a local fake provider in tests; production always uses Google's fixed HTTPS origin.
    public GeminiChatClient(AiChatProperties properties, GeminiReplyDecoder decoder, RestClient client) {
        this.properties = properties;
        this.decoder = decoder;
        this.client = client;
    }

    public void requireConfigured() {
        if (!properties.enabled()) throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_DISABLED", "Trợ lý AI hiện chưa được bật.");
        if (properties.apiKey().isBlank()) throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_NOT_CONFIGURED", "Trợ lý AI chưa được cấu hình kết nối.");
    }

    public GeminiChatReply generate(GeminiChatPayload payload) {
        requireConfigured();
        if (!slots.tryAcquire()) throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "CHAT_BUSY", "Trợ lý đang bận. Vui lòng thử lại sau vài giây.");
        try {
            var body = new GenerateRequest(payload.systemInstruction(), payload.contents(),
                    new GenerationConfig("application/json", RESPONSE_SCHEMA, properties.maxOutputTokens(), 1));
            return client.post().uri("/models/{model}:generateContent", properties.model())
                    .contentType(MediaType.APPLICATION_JSON).header("x-goog-api-key", properties.apiKey()).body(body)
                    .exchange((request, response) -> {
                        int status = response.getStatusCode().value();
                        if (status != 200) throw providerError(status);
                        byte[] bytes = response.getBody().readNBytes(MAX_RESPONSE_BYTES + 1);
                        if (bytes.length > MAX_RESPONSE_BYTES) throw GeminiReplyDecoder.invalid();
                        return decoder.decode(new String(bytes, StandardCharsets.UTF_8));
                    });
        } catch (ResourceAccessException ex) {
            Throwable cause = ex;
            while (cause != null && !(cause instanceof SocketTimeoutException)) cause = cause.getCause();
            if (cause != null) throw new BusinessException(HttpStatus.GATEWAY_TIMEOUT, "CHAT_TIMEOUT", "Trợ lý phản hồi quá lâu. Vui lòng thử lại.");
            throw providerError(503);
        } catch (RestClientException ex) {
            throw providerError(503);
        } finally {
            slots.release();
        }
    }

    private BusinessException providerError(int status) {
        if (status == 429) return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_QUOTA_EXCEEDED", "Dịch vụ AI đã đạt giới hạn lượt dùng. Vui lòng thử lại sau.");
        if (status == 401 || status == 403) return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_PROVIDER_AUTH", "Dịch vụ AI chưa kết nối được. Vui lòng liên hệ quản trị viên.");
        if (status == 404) return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_MODEL_UNAVAILABLE", "Model AI chưa khả dụng với cấu hình hiện tại.");
        return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_PROVIDER_UNAVAILABLE", "Dịch vụ AI tạm thời không phản hồi. Vui lòng thử lại sau.");
    }

    private static RestClient createClient(AiChatProperties properties) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(properties.timeout());
        return RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta").requestFactory(factory).build();
    }

    public record GenerateRequest(GeminiChatPayload.Instruction systemInstruction,
                                   List<GeminiChatPayload.Content> contents, GenerationConfig generationConfig) {}
    public record GenerationConfig(String responseMimeType, Map<String, Object> responseJsonSchema,
                                    int maxOutputTokens, int candidateCount) {}
}
