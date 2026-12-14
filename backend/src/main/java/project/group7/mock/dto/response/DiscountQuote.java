package project.group7.mock.dto.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record DiscountQuote(long durationMinutes, BigDecimal basePricePerHour, BigDecimal originalPrice,
                            BigDecimal bulkDiscount, BigDecimal voucherDiscount, BigDecimal totalPrice,
                            String voucherCode, OffsetDateTime voucherExpiresAt) {}
