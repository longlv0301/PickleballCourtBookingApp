package project.group7.mock.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import project.group7.mock.entity.enums.BookingStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BookingResponse {
    private Long id;
    private Long userId;
    private String userFullName;
    private String userPhone;
    private Long courtId;
    private String courtName;
    private Long facilityId;
    private String facilityName;
    private LocalDate bookingDate;
    private LocalTime startTime;
    private LocalTime endTime;
    private BigDecimal totalPrice;
    private BigDecimal basePricePerHour;
    private BigDecimal originalPrice;
    private BigDecimal bulkDiscount;
    private BigDecimal voucherDiscount;
    private String voucherCode;
    private OffsetDateTime loyaltyCreditedAt;
    private long loyaltyEarnedMinutes;
    private BookingStatus status;
    private String note;
    private String decisionNote;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private OffsetDateTime expiresAt;
    private OffsetDateTime paidAt;
    private String paymentRef;
    private boolean paymentReviewRequired;
    private boolean canPay;
    private boolean canCancel;
}
