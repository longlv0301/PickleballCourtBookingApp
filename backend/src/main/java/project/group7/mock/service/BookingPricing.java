package project.group7.mock.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class BookingPricing {
    private BookingPricing() {}

    public static BigDecimal originalPrice(BigDecimal hourlyPrice, long minutes) {
        return hourlyPrice.multiply(BigDecimal.valueOf(minutes))
                .divide(BigDecimal.valueOf(60), 0, RoundingMode.HALF_UP);
    }

    public static BigDecimal bulkDiscount(BigDecimal originalPrice, long minutes) {
        return minutes > 300 ? originalPrice.multiply(new BigDecimal("0.10"))
                .setScale(0, RoundingMode.HALF_UP).min(new BigDecimal("50000")) : BigDecimal.ZERO;
    }
}
