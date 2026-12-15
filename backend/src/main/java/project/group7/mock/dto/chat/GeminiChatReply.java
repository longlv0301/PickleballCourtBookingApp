package project.group7.mock.dto.chat;

import java.util.List;

/** Validated model text; it still needs court membership and freshness checks. */
public record GeminiChatReply(String answer, List<Long> recommendedCourtIds) {
    public GeminiChatReply {
        recommendedCourtIds = List.copyOf(recommendedCourtIds);
    }
}
