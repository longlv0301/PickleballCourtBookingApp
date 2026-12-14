package project.group7.mock;

import org.junit.jupiter.api.Test;
import project.group7.mock.service.BookingPricing;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

class BookingPricingTests {
    @Test
    void bulkRequiresStrictlyMoreThanFiveHoursAndIsCappedPerBooking() {
        assertMoney("0", BookingPricing.bulkDiscount(new BigDecimal("500000"), 300));
        assertMoney("50000", BookingPricing.bulkDiscount(new BigDecimal("501667"), 301));
        assertMoney("5000", BookingPricing.bulkDiscount(new BigDecimal("50000"), 301));
        assertMoney("50000", BookingPricing.bulkDiscount(new BigDecimal("2000000"), 960));
    }

    @Test
    void priceAndPercentageRoundToWholeVnd() {
        assertMoney("501667", BookingPricing.originalPrice(new BigDecimal("100000"), 301));
        assertMoney("101", BookingPricing.originalPrice(new BigDecimal("201"), 30));
        assertMoney("5001", BookingPricing.bulkDiscount(new BigDecimal("50005"), 330));
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual));
    }
}
