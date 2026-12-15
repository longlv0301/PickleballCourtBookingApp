package project.group7.mock.dto.chat;

import java.util.List;

/** Text-only generateContent body; credentials belong in the future HTTP client's header. */
public record GeminiChatPayload(Instruction systemInstruction, List<Content> contents) {
    public record Instruction(List<Part> parts) {}
    public record Content(String role, List<Part> parts) {}
    public record Part(String text) {}
}
