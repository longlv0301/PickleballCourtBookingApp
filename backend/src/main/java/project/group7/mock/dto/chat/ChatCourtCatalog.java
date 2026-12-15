package project.group7.mock.dto.chat;

import java.util.List;

public record ChatCourtCatalog(List<ChatCourtInfo> courts, boolean truncated) {
    public ChatCourtCatalog {
        courts = List.copyOf(courts);
    }
}
