package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.dto.response.DiscountQuote;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.repository.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class DiscountService {
    private final LoyaltyVoucherRepository vouchers;
    private final CourtRepository courts;
    private final UserRepository users;
    private final Clock clock;

    @Transactional(readOnly = true)
    public DiscountQuote preview(BookingCreateRequest request, String email) {
        User user = users.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElseThrow();
        if (user.getStatus() != UserStatus.ACTIVE) throw new AccessDeniedException("Tài khoản hiện không hoạt động");
        Court court = courts.findById(request.getCourtId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sân"));
        long minutes = Duration.between(request.getStartTime(), request.getEndTime()).toMinutes();
        if (minutes < 30 || request.getStartTime().isBefore(court.getFacility().getOpenTime())
                || request.getEndTime().isAfter(court.getFacility().getCloseTime())) {
            throw new IllegalArgumentException("Khung giờ không nằm trong giờ hoạt động hoặc thời lượng dưới 30 phút");
        }
        return calculate(court, user, minutes, request.getVoucherCode(), OffsetDateTime.now(clock), false);
    }

    public DiscountQuote calculate(Court court, User user, long minutes, String requestedCode,
                                   OffsetDateTime now, boolean lockVoucher) {
        BigDecimal original = BookingPricing.originalPrice(court.getPricePerHour(), minutes);
        if (original.signum() <= 0) throw new IllegalArgumentException("Giá đặt sân phải lớn hơn 0");
        BigDecimal bulk = BookingPricing.bulkDiscount(original, minutes);
        BigDecimal afterBulk = original.subtract(bulk);
        String code = requestedCode == null ? "" : requestedCode.trim().toUpperCase(Locale.ROOT);
        BigDecimal voucherAmount = BigDecimal.ZERO;
        OffsetDateTime voucherExpiresAt = null;
        if (!code.isEmpty()) {
            LoyaltyVoucher voucher = (lockVoucher ? vouchers.findByCodeForUpdate(code) : vouchers.findByCode(code))
                    .orElseThrow(DiscountService::unavailable);
            if (!voucher.getUser().getId().equals(user.getId()) || !LoyaltyService.status(voucher, now).equals("AVAILABLE")) {
                throw unavailable();
            }
            voucherAmount = afterBulk.multiply(BigDecimal.valueOf(voucher.getDiscountPercent()))
                    .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).min(voucher.getMaxDiscount());
            voucherExpiresAt = voucher.getExpiresAt();
        }
        return new DiscountQuote(minutes, court.getPricePerHour(), original, bulk, voucherAmount,
                afterBulk.subtract(voucherAmount), code.isEmpty() ? null : code, voucherExpiresAt);
    }

    public void reserveVoucher(Booking booking) {
        if (booking.getVoucherCode() == null) return;
        vouchers.findByCodeForUpdate(booking.getVoucherCode()).orElseThrow(DiscountService::unavailable)
                .setReservedBooking(booking);
    }

    public boolean reservationValid(Booking booking, OffsetDateTime now) {
        if (booking.getVoucherCode() == null) return true;
        var optional = vouchers.findByCodeForUpdate(booking.getVoucherCode());
        if (optional.isEmpty()) return false;
        LoyaltyVoucher voucher = optional.get();
        return voucher.getUser().getId().equals(booking.getUser().getId()) && voucher.getUsedBooking() == null
                && now.isBefore(voucher.getExpiresAt()) && voucher.getReservedBooking() != null
                && voucher.getReservedBooking().getId().equals(booking.getId());
    }

    public boolean redeemVoucher(Booking booking, OffsetDateTime now) {
        if (booking.getVoucherCode() == null) return true;
        if (!reservationValid(booking, now)) return false;
        LoyaltyVoucher voucher = vouchers.findByCodeForUpdate(booking.getVoucherCode()).orElseThrow();
        voucher.setUsedBooking(booking);
        voucher.setUsedAt(now);
        voucher.setReservedBooking(null);
        return true;
    }

    public void releaseVoucher(Booking booking) {
        if (booking.getVoucherCode() == null) return;
        vouchers.findByCodeForUpdate(booking.getVoucherCode()).ifPresent(voucher -> {
            if (voucher.getUsedBooking() == null && voucher.getReservedBooking() != null
                    && voucher.getReservedBooking().getId().equals(booking.getId())) voucher.setReservedBooking(null);
        });
    }

    private static BusinessException unavailable() {
        return BusinessException.conflict("VOUCHER_NOT_AVAILABLE", "Voucher không hợp lệ, đã hết hạn, đã dùng hoặc đang được giữ cho đơn khác.");
    }
}
