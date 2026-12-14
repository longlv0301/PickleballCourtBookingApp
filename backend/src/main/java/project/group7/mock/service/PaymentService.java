package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import project.group7.mock.config.VnpayProperties;
import project.group7.mock.dto.response.PaymentLinkResponse;
import project.group7.mock.dto.response.VnpayIpnResponse;
import project.group7.mock.entity.Booking;
import project.group7.mock.entity.PaymentTransaction;
import project.group7.mock.entity.enums.BookingStatus;
import project.group7.mock.entity.enums.PaymentStatus;
import project.group7.mock.entity.enums.UserStatus;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.repository.BookingRepository;
import project.group7.mock.repository.PaymentTransactionRepository;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {
    private final BookingRepository bookingRepository;
    private final PaymentTransactionRepository transactions;
    private final VnpayGateway gateway;
    private final VnpayProperties properties;
    private final Clock clock;
    private final DiscountService discounts;

    @Transactional
    public PaymentLinkResponse createPayment(Long bookingId, String email, String ipAddress) {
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
        gateway.requireConfigured();
        PaymentTransaction transaction = transactions.findFirstByBookingIdAndStatusOrderByIdDesc(
                        bookingId, PaymentStatus.PENDING)
                .orElseGet(() -> transactions.saveAndFlush(PaymentTransaction.builder()
                        .booking(booking).reference("PB" + UUID.randomUUID().toString().replace("-", ""))
                        .amount(booking.getTotalPrice()).status(PaymentStatus.PENDING).build()));
        return new PaymentLinkResponse(gateway.paymentUrl(transaction, ipAddress, now),
                transaction.getReference(), booking.getExpiresAt());
    }

    @Transactional
    public VnpayIpnResponse processIpn(Map<String, String> parameters) {
        if (!gateway.validSignature(parameters) || !gateway.validMerchant(parameters)) {
            return response("97", "Invalid signature");
        }
        Long bookingId = transactions.findBookingIdByReference(parameters.get("vnp_TxnRef")).orElse(null);
        if (bookingId == null) return response("01", "Order not found");
        Booking booking = bookingRepository.findByIdForUpdate(bookingId).orElseThrow();
        // Load the attempt only after taking the booking lock, including on concurrent duplicate IPNs.
        PaymentTransaction transaction = transactions.findByReference(parameters.get("vnp_TxnRef")).orElseThrow();
        if (!validAmount(parameters, transaction)) return response("04", "Invalid amount");
        if (transaction.getStatus() == PaymentStatus.SUCCEEDED || transaction.getStatus() == PaymentStatus.REVIEW_REQUIRED) {
            return response("02", "Order already confirmed");
        }
        String responseCode = parameters.get("vnp_ResponseCode");
        String transactionStatus = parameters.get("vnp_TransactionStatus");
        if (responseCode == null || !responseCode.matches("\\d{2}")
                || transactionStatus == null || !transactionStatus.matches("\\d{2}")) {
            return response("99", "Invalid response data");
        }
        boolean successful = responseCode.equals("00") && transactionStatus.equals("00");
        if (!successful) {
            transaction.setResponseCode(responseCode);
            transaction.setStatus(PaymentStatus.FAILED);
            return response("00", "Confirm success");
        }
        String gatewayReference = parameters.get("vnp_TransactionNo");
        if (gatewayReference == null || !gatewayReference.matches("[0-9]{1,15}") || gatewayReference.equals("0")) {
            return response("99", "Invalid transaction number");
        }
        var existing = transactions.findByGatewayTransactionNo(gatewayReference);
        if (existing.isPresent() && !existing.get().getId().equals(transaction.getId())) {
            return response("99", "Transaction number already used");
        }
        OffsetDateTime paidAt;
        try {
            paidAt = VnpayGateway.parsePayDate(parameters.getOrDefault("vnp_PayDate", ""));
        } catch (DateTimeParseException ex) {
            return response("99", "Invalid payment date");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (paidAt.isAfter(now.plusMinutes(1)) || paidAt.isBefore(transaction.getCreatedAt().minusMinutes(1))) {
            return response("99", "Invalid payment date");
        }
        transaction.setGatewayTransactionNo(gatewayReference);
        transaction.setResponseCode(responseCode);
        transaction.setPaidAt(paidAt);
        boolean live = booking.getStatus() == BookingStatus.PENDING && booking.getExpiresAt() != null
                && now.isBefore(booking.getExpiresAt()) && paidAt.isBefore(booking.getExpiresAt())
                && !booking.isPaymentReviewRequired()
                && booking.getUser().getStatus() == UserStatus.ACTIVE;
        if (live && !discounts.redeemVoucher(booking, now)) live = false;
        if (live) {
            booking.setStatus(BookingStatus.APPROVED);
            booking.setPaidAt(paidAt);
            booking.setPaymentRef(gatewayReference);
            transaction.setStatus(PaymentStatus.SUCCEEDED);
        } else {
            // A real payment after cancellation/expiry (or a second payment) needs reconciliation.
            // Never take back a slot that may already belong to another booking.
            transaction.setStatus(PaymentStatus.REVIEW_REQUIRED);
            booking.setPaymentReviewRequired(true);
        }
        return response("00", "Confirm success");
    }

    @Transactional(readOnly = true)
    public String returnRedirect(Map<String, String> parameters) {
        var redirect = UriComponentsBuilder.fromUriString(properties.frontendReturnUrl());
        if (!gateway.validSignature(parameters) || !gateway.validMerchant(parameters)) {
            return redirect.queryParam("error", "INVALID_PAYMENT_SIGNATURE").build().encode().toUriString();
        }
        var transaction = transactions.findByReference(parameters.get("vnp_TxnRef"));
        if (transaction.isEmpty() || !validAmount(parameters, transaction.get())) {
            return redirect.queryParam("error", "INVALID_PAYMENT_RESULT").build().encode().toUriString();
        }
        // The browser redirect is for display only. Only IPN may approve a booking.
        return redirect.queryParam("bookingId", transaction.get().getBooking().getId())
                .queryParam("resultCode", parameters.getOrDefault("vnp_ResponseCode", "99"))
                .build().encode().toUriString();
    }

    private boolean validAmount(Map<String, String> parameters, PaymentTransaction transaction) {
        String value = parameters.get("vnp_Amount");
        return value != null && value.matches("[0-9]{1,12}")
                && new BigDecimal(value).compareTo(transaction.getAmount().movePointRight(2)) == 0
                && transaction.getAmount().compareTo(transaction.getBooking().getTotalPrice()) == 0;
    }

    private static VnpayIpnResponse response(String code, String message) {
        return new VnpayIpnResponse(code, message);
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
