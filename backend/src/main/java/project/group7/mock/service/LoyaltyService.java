package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.response.LoyaltyAccountResponse;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.BookingStatus;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.repository.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LoyaltyService {
    public static final long REWARD_MINUTES = 20 * 60;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final LoyaltyVoucherRepository vouchers;
    private final Clock clock;

    @Transactional
    public void creditCompleted(Long userId) {
        User user = users.findByIdForUpdate(userId).orElseThrow();
        OffsetDateTime now = OffsetDateTime.now(clock);
        for (Booking booking : bookings.findUncreditedCompletedForUpdate(userId, now.toLocalDate(), now.toLocalTime())) {
            long minutes = Duration.between(booking.getStartTime(), booking.getEndTime()).toMinutes();
            booking.setLoyaltyCreditedAt(now);
            booking.setLoyaltyEarnedMinutes(minutes);
            user.setLoyaltyMinutes(Math.addExact(user.getLoyaltyMinutes(), minutes));
        }
        long earnedMilestones = user.getLoyaltyMinutes() / REWARD_MINUTES;
        while (user.getLoyaltyMilestones() < earnedMilestones) {
            long milestone = user.getLoyaltyMilestones() + 1;
            vouchers.save(LoyaltyVoucher.builder().user(user).milestone(milestone)
                    .code("PBV" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT))
                    .discountPercent(10).maxDiscount(new BigDecimal("50000"))
                    .expiresAt(now.plusDays(30)).build());
            user.setLoyaltyMilestones(milestone);
        }
    }

    @Transactional
    public LoyaltyAccountResponse account(String email) {
        User user = users.findByEmailForUpdate(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        // User lock serializes accrual with booking creation and other account refreshes.
        creditCompleted(user.getId());
        OffsetDateTime now = OffsetDateTime.now(clock);
        var voucherDtos = vouchers.findByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(voucher -> {
            Booking linked = voucher.getUsedBooking() != null ? voucher.getUsedBooking() : voucher.getReservedBooking();
            return new LoyaltyAccountResponse.Voucher(voucher.getCode(), voucher.getDiscountPercent(),
                    voucher.getMaxDiscount(), voucher.getExpiresAt(), status(voucher, now), linked == null ? null : linked.getId());
        }).toList();
        return new LoyaltyAccountResponse(user.getLoyaltyMinutes(), BigDecimal.valueOf(user.getLoyaltyMinutes())
                .divide(BigDecimal.valueOf(60), 2, RoundingMode.HALF_UP), REWARD_MINUTES,
                (user.getLoyaltyMilestones() + 1) * REWARD_MINUTES, voucherDtos);
    }

    public static String status(LoyaltyVoucher voucher, OffsetDateTime now) {
        if (voucher.getUsedBooking() != null) return "USED";
        if (!now.isBefore(voucher.getExpiresAt())) return "EXPIRED";
        Booking reserved = voucher.getReservedBooking();
        if (reserved != null && reserved.getStatus() == BookingStatus.PENDING
                && reserved.getExpiresAt() != null && now.isBefore(reserved.getExpiresAt())) return "RESERVED";
        return "AVAILABLE";
    }
}
