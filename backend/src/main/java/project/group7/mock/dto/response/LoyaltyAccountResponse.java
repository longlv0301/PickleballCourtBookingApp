package project.group7.mock.dto.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

public record LoyaltyAccountResponse(long totalMinutes, BigDecimal totalHours, long rewardThresholdMinutes,
                                      long nextRewardAtMinutes, List<Voucher> vouchers) {
    public record Voucher(String code, int discountPercent, BigDecimal maxDiscount,
                          OffsetDateTime expiresAt, String status, Long bookingId) {}
}
