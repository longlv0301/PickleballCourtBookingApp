package project.group7.mock.dto.response;

import java.time.OffsetDateTime;

public record PaymentLinkResponse(String paymentUrl, String transactionRef, OffsetDateTime expiresAt) {}
