package project.group7.mock.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import project.group7.mock.entity.enums.CourtStatus;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CourtUpdateRequest {
    @NotNull(message = "Loại sân không được để trống")
    private Long courtTypeId;

    @NotBlank(message = "Tên sân không được để trống")
    @Size(max = 100, message = "Tên sân tối đa 100 ký tự")
    private String name;

    private String description;

    @Size(max = 50, message = "Loại mặt sân tối đa 50 ký tự")
    private String surface;

    @NotNull(message = "Giá thuê theo giờ không được để trống")
    @DecimalMin(value = "1000", message = "Giá thuê tối thiểu là 1.000 VNĐ/giờ")
    private BigDecimal pricePerHour;

    @Size(max = 255, message = "Đường dẫn ảnh tối đa 255 ký tự")
    private String imageUrl;

    @NotNull(message = "Trạng thái sân không được để trống")
    private CourtStatus status;
}
