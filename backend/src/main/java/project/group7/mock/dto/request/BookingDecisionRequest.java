package project.group7.mock.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import project.group7.mock.entity.enums.BookingStatus;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BookingDecisionRequest {
    @NotNull(message = "Trạng thái cập nhật không được để trống")
    private BookingStatus status;

    @Size(max = 255, message = "Ghi chú phản hồi tối đa 255 ký tự")
    private String decisionNote;
}
