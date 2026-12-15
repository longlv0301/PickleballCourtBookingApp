package project.group7.mock.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import project.group7.mock.dto.chat.ChatCourtCatalog;
import project.group7.mock.dto.chat.GeminiChatPayload;
import project.group7.mock.dto.request.ChatRequest;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

@Component
public class ChatPromptBuilder {
    private final ObjectMapper mapper;
    private final Clock clock;
    private final String systemInstruction;

    public ChatPromptBuilder(ObjectMapper mapper, Clock clock,
                             @Value("classpath:ai/chat-system.txt") Resource instructions) throws IOException {
        this.mapper = mapper;
        this.clock = clock;
        this.systemInstruction = instructions.getContentAsString(StandardCharsets.UTF_8).strip();
        if (systemInstruction.isBlank()) throw new IllegalArgumentException("Chat system instruction must not be empty");
    }

    public GeminiChatPayload build(ChatRequest request, ChatCourtCatalog catalog) {
        Objects.requireNonNull(request, "Chat request is required");
        Objects.requireNonNull(catalog, "Chat catalog is required");
        // Serialize untrusted text as JSON values; never concatenate it into system instructions.
        var data = new PromptData(LocalDate.now(clock).toString(), clock.getZone().getId(),
                request.message(), List.copyOf(request.history()), catalog);
        String userText = mapper.writeValueAsString(data);
        return new GeminiChatPayload(
                new GeminiChatPayload.Instruction(List.of(new GeminiChatPayload.Part(systemInstruction))),
                List.of(new GeminiChatPayload.Content("user", List.of(new GeminiChatPayload.Part(userText)))));
    }

    private record PromptData(String serverDate, String timeZone, String question,
                              List<ChatRequest.HistoryMessage> history, ChatCourtCatalog catalog) {}
}
