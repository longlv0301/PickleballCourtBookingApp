package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.response.PaymentLinkResponse;
import project.group7.mock.entity.Booking;
import project.group7.mock.entity.enums.BookingStatus;
import project.group7.mock.entity.enums.UserStatus;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.repository.BookingRepository;
import java.time.Clock;
import java.time.OffsetDateTime;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final BookingRepository bookingRepository;
    private final Clock clock;
    private final DiscountService discounts;
    private final SePayService sepay;

    @Transactional
    public PaymentLinkResponse createPayment(Long bookingId, String email) {
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt sân"));
        if (!booking.getUser().getEmail().equalsIgnoreCase(email)
                || booking.getUser().getStatus() != UserStatus.ACTIVE) {
            throw new AccessDeniedException("Bạn chỉ có thể thanh toán đơn đặt sân của chính mình");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        requirePayable(booking, now);
        if (!discounts.reservationValid(booking, now)) {
            throw BusinessException.conflict("VOUCHER_NOT_AVAILABLE", "Voucher của đơn không còn khả dụng. Vui lòng liên hệ hỗ trợ.");
        }
        return sepay.createPayment(booking);
    }

    public static void requirePayable(Booking booking, OffsetDateTime now) {
        if (booking.getStatus() == BookingStatus.EXPIRED || (booking.getStatus() == BookingStatus.PENDING
                && (booking.getExpiresAt() == null || !now.isBefore(booking.getExpiresAt())))) {
            throw BusinessException.conflict("BOOKING_EXPIRED", "Đơn đặt sân đã hết hạn thanh toán.");
        }
        if (booking.getStatus() != BookingStatus.PENDING) {
            throw BusinessException.conflict("INVALID_BOOKING_STATE", "Đơn đặt sân không còn ở trạng thái chờ thanh toán.");
        }
        if (booking.isPaymentReviewRequired()) {
            throw BusinessException.conflict("INVALID_BOOKING_STATE", "Giao dịch của đơn đang được đối soát. Vui lòng liên hệ hỗ trợ.");
        }
    }
}
