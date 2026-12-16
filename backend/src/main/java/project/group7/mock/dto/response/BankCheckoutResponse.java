package project.group7.mock.dto.response;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record BankCheckoutResponse(Long bookingId, String reference, BigDecimal amount,
        String bank, String accountNumber, String accountName, String qrUrl,
        OffsetDateTime expiresAt, String bookingStatus, String paymentStatus, boolean reviewRequired) {}
