package project.group7.mock.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "ai.chat")
public record AiChatProperties(boolean enabled, String apiKey, String model, Duration timeout, int maxOutputTokens) {
    public AiChatProperties {
        apiKey = apiKey == null ? "" : apiKey.strip();
        model = model == null ? "gemini-3.1-flash-lite" : model.strip();
        timeout = timeout == null ? Duration.ofSeconds(25) : timeout;
        maxOutputTokens = maxOutputTokens == 0 ? 2048 : maxOutputTokens;
        if (!model.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,99}")) throw new IllegalArgumentException("Invalid Gemini model name");
        if (timeout.compareTo(Duration.ofSeconds(1)) < 0 || timeout.compareTo(Duration.ofSeconds(60)) > 0)
            throw new IllegalArgumentException("AI timeout must be between 1 and 60 seconds");
        if (maxOutputTokens < 128 || maxOutputTokens > 4096)
            throw new IllegalArgumentException("AI output limit must be between 128 and 4096 tokens");
    }

    @Override
    public String toString() {
        return "AiChatProperties[enabled=" + enabled + ", apiKey=REDACTED, model=" + model
                + ", timeout=" + timeout + ", maxOutputTokens=" + maxOutputTokens + "]";
    }
}
