package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import project.group7.mock.config.SePayProperties;
import project.group7.mock.dto.response.BankCheckoutResponse;
import project.group7.mock.dto.response.PaymentLinkResponse;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.*;
import project.group7.mock.repository.*;

import java.time.*;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class SePayService {
    private static final Pattern REFERENCE = Pattern.compile("(?<![A-Z0-9])SP[A-F0-9]{24}(?![A-Z0-9])");
    private final SePayProperties properties;
    private final PaymentTransactionRepository transactions;
    private final BookingRepository bookings;
    private final DiscountService discounts;
    private final Clock clock;

    public boolean enabled() { return properties.enabled(); }

    public void requireConfigured() {
        if (!properties.configured()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "PAYMENT_NOT_CONFIGURED",
                    "Chuyển khoản MB chưa sẵn sàng. Cần liên kết ngân hàng và cấu hình SePay trước khi nhận tiền.");
        }
    }

    // Called inside PaymentService's booking lock and ownership/expiry/voucher checks.
    public PaymentLinkResponse createPayment(Booking booking) {
        requireConfigured();
        if (transactions.existsByBookingIdAndReferenceNotStartingWith(booking.getId(), "SP")) {
            throw BusinessException.conflict("PAYMENT_PROVIDER_CONFLICT",
                    "Đơn này dùng phương thức thanh toán cũ. Vui lòng tạo đơn mới để chuyển khoản MB.");
        }
        var attempt = transactions.findFirstByBookingIdAndStatusOrderByIdDesc(booking.getId(), PaymentStatus.PENDING)
                .orElseGet(() -> transactions.saveAndFlush(PaymentTransaction.builder().booking(booking)
                        .reference(newReference()).amount(booking.getTotalPrice()).status(PaymentStatus.PENDING).build()));
        return new PaymentLinkResponse(properties.checkoutUrl().replaceAll("/+$", "") + "/" + attempt.getReference(),
                attempt.getReference(), booking.getExpiresAt());
    }

    @Transactional(readOnly = true)
    public BankCheckoutResponse checkout(String reference, String email) {
        requireConfigured();
        var attempt = transactions.findByReference(reference).filter(p -> p.getReference().startsWith("SP"))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giao dịch chuyển khoản"));
        Booking booking = attempt.getBooking();
        if (!booking.getUser().getEmail().equalsIgnoreCase(email) || booking.getUser().getStatus() != UserStatus.ACTIVE) {
            throw new AccessDeniedException("Bạn chỉ có thể xem giao dịch chuyển khoản của chính mình");
        }
        boolean expired = booking.getStatus() == BookingStatus.PENDING && (booking.getExpiresAt() == null
                || !OffsetDateTime.now(clock).isBefore(booking.getExpiresAt()));
        boolean payable = !expired && booking.getStatus() == BookingStatus.PENDING && !booking.isPaymentReviewRequired();
        String qr = payable ? UriComponentsBuilder.fromUriString("https://vietqr.app/img")
                .queryParam("acc", properties.accountNumber()).queryParam("bank", "MB")
                .queryParam("amount", attempt.getAmount().toBigIntegerExact()).queryParam("des", reference)
                .queryParam("template", "compact").build().encode().toUriString() : null;
        return new BankCheckoutResponse(booking.getId(), reference, attempt.getAmount(), "MB",
                properties.accountNumber(), properties.accountName(), qr, booking.getExpiresAt(),
                expired ? "EXPIRED" : booking.getStatus().name(), attempt.getStatus().name(), booking.isPaymentReviewRequired());
    }

    @Transactional
    public void processTransfer(SePayClient.BankTransfer transfer) {
        requireConfigured();
        if (!properties.bankAccountId().equals(transfer.bankAccountId())
                || !properties.accountNumber().equals(transfer.accountNumber())
                || !"in".equals(transfer.transferType()) || transfer.amountIn().signum() <= 0
                || transfer.amountOut().signum() != 0 || !transfer.id().matches("[A-Za-z0-9][A-Za-z0-9_-]{1,57}")) return;
        var matcher = REFERENCE.matcher(transfer.content().toUpperCase(Locale.ROOT));
        if (!matcher.find()) return;
        String reference = matcher.group();
        if (matcher.find()) return; // Ambiguous descriptions must not pay two bookings.
        Long bookingId = transactions.findBookingIdByReference(reference).orElse(null);
        if (bookingId == null) return;
        Booking booking = bookings.findByIdForUpdate(bookingId).orElseThrow();
        var attempt = transactions.findByReference(reference).orElseThrow();
        String gatewayRef = "SEPAY-" + transfer.id();
        if (transactions.findByGatewayTransactionNo(gatewayRef).isPresent()) return;
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (transfer.paidAt().isAfter(now.plusMinutes(1))
                || transfer.paidAt().isBefore(attempt.getCreatedAt().minusMinutes(1))) return;

        if (attempt.getStatus() != PaymentStatus.PENDING) {
            // Keep the first bank receipt intact; extra transfers require reconciliation.
            transactions.save(PaymentTransaction.builder().booking(booking).reference(newReference())
                    .amount(transfer.amountIn()).status(PaymentStatus.REVIEW_REQUIRED)
                    .gatewayTransactionNo(gatewayRef).responseCode("99").paidAt(transfer.paidAt()).build());
            booking.setPaymentReviewRequired(true);
            return;
        }
        attempt.setGatewayTransactionNo(gatewayRef);
        attempt.setPaidAt(transfer.paidAt());
        boolean exactAmount = transfer.amountIn().compareTo(attempt.getAmount()) == 0
                && attempt.getAmount().compareTo(booking.getTotalPrice()) == 0;
        boolean live = exactAmount && booking.getStatus() == BookingStatus.PENDING
                && booking.getExpiresAt() != null && now.isBefore(booking.getExpiresAt())
                && transfer.paidAt().isBefore(booking.getExpiresAt()) && !booking.isPaymentReviewRequired()
                && booking.getUser().getStatus() == UserStatus.ACTIVE;
        if (live && !discounts.redeemVoucher(booking, now)) live = false;
        if (live) {
            booking.setStatus(BookingStatus.APPROVED);
            booking.setPaidAt(transfer.paidAt());
            booking.setPaymentRef(gatewayRef);
            attempt.setStatus(PaymentStatus.SUCCEEDED);
            attempt.setResponseCode("00");
        } else {
            attempt.setStatus(PaymentStatus.REVIEW_REQUIRED);
            attempt.setResponseCode("99");
            booking.setPaymentReviewRequired(true);
        }
    }

    private static String newReference() {
        return "SP" + UUID.randomUUID().toString().replace("-", "").substring(0, 24).toUpperCase(Locale.ROOT);
    }
}
