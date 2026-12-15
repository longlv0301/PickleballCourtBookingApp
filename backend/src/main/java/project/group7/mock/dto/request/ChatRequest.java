package project.group7.mock.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Data accepted from the chat UI; provider credentials and business rules stay on the server. */
public record ChatRequest(
        @NotBlank(message = "Câu hỏi không được để trống")
        @Size(max = 2000, message = "Câu hỏi tối đa 2.000 ký tự")
        String message,

        @Size(max = 10, message = "Chỉ gửi tối đa 10 tin nhắn lịch sử gần nhất")
        List<@NotNull(message = "Tin nhắn lịch sử không được null") @Valid HistoryMessage> history) {

    public ChatRequest {
        // A first question has no history; omitted/null history is treated as an empty list.
        history = history == null ? List.of() : history;
    }

    public record HistoryMessage(
            @NotBlank(message = "Vai trò tin nhắn không được để trống")
            @Pattern(regexp = "user|assistant", message = "Vai trò chỉ được là user hoặc assistant")
            String role,

            @NotBlank(message = "Nội dung lịch sử không được để trống")
            @Size(max = 2000, message = "Mỗi tin nhắn lịch sử tối đa 2.000 ký tự")
            String content) {}
}
