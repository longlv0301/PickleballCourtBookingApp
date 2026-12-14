package project.group7.mock.dto.request;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BookingCreateRequest {
    @NotNull(message = "Sân đặt không được để trống")
    private Long courtId;

    @NotNull(message = "Ngày đặt sân không được để trống")
    @FutureOrPresent(message = "Ngày đặt sân phải từ hôm nay trở đi")
    private LocalDate bookingDate;

    @NotNull(message = "Giờ bắt đầu không được để trống")
    private LocalTime startTime;

    @NotNull(message = "Giờ kết thúc không được để trống")
    private LocalTime endTime;

    @Size(max = 255, message = "Ghi chú tối đa 255 ký tự")
    private String note;

    @Size(max = 40, message = "Mã voucher không được quá 40 ký tự")
    private String voucherCode;

    public BookingCreateRequest(Long courtId, LocalDate bookingDate, LocalTime startTime, LocalTime endTime, String note) {
        this(courtId, bookingDate, startTime, endTime, note, null);
    }
}
