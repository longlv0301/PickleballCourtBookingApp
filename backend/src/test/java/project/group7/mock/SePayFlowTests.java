package project.group7.mock;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.config.SePayProperties;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.*;
import project.group7.mock.service.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"booking.expiration.enabled=false", "loyalty.accrual.enabled=false",
        "payment.sepay.enabled=true", "payment.sepay.api-token=unit-test-not-a-real-token",
        "payment.sepay.bank-account-id=11111111-1111-4111-8111-111111111111",
        "payment.sepay.account-number=1234567890", "payment.sepay.account-name=TEST ONLY",
        "payment.sepay.poll-interval-ms=3600000"})
@Transactional
class SePayFlowTests {
    @Autowired BookingService bookingService;
    @Autowired PaymentService payments;
    @Autowired SePayService sepay;
    @Autowired BookingRepository bookings;
    @Autowired PaymentTransactionRepository transactions;
    @Autowired UserRepository users;
    @Autowired CourtRepository courts;
    @Autowired FacilityRepository facilities;
    @Autowired CourtTypeRepository types;
    @Autowired Clock clock;
    @Autowired DiscountService discounts;
    private User booker;
    private Booking booking;

    @BeforeEach void fixture() {
        User owner = users.save(User.builder().fullName("SePay test owner").email(UUID.randomUUID()+"@example.test")
                .passwordHash("test").role(Role.OWNER).build());
        booker = users.save(User.builder().fullName("SePay test buyer").email(UUID.randomUUID()+"@example.test")
                .passwordHash("test").role(Role.USER).build());
        var facility = facilities.save(Facility.builder().owner(owner).name("SePay fixture")
                .address("Test").city("Test").district("Test").build());
        var type = types.save(CourtType.builder().name("SePay " + UUID.randomUUID()).build());
        var court = courts.save(Court.builder().facility(facility).courtType(type).name("SePay test")
                .pricePerHour(new BigDecimal("150000")).build());
        var created = bookingService.createBooking(new BookingCreateRequest(court.getId(), LocalDate.now(clock).plusDays(2),
                LocalTime.of(10,0), LocalTime.of(11,0), null), booker.getEmail());
        booking = bookings.findById(created.getId()).orElseThrow();
    }

    @Test void createsRealTransferReferenceAndReusesDatabaseAmountWithoutExternalCheckout() {
        var first = pay();
        var second = pay();
        assertEquals(first.transactionRef(), second.transactionRef());
        assertTrue(first.transactionRef().matches("SP[A-F0-9]{24}"));
        assertTrue(first.paymentUrl().endsWith("/payment/bank/" + first.transactionRef()));
        var checkout = sepay.checkout(first.transactionRef(), booker.getEmail());
        assertEquals(new BigDecimal("150000"), checkout.amount());
        assertTrue(checkout.qrUrl().contains("amount=150000"));
        assertTrue(checkout.qrUrl().contains("des=" + first.transactionRef()));
        assertEquals("PENDING", checkout.bookingStatus());
    }

    @Test void onlyBookerCanViewOrCreateCheckout() {
        String ref = pay().transactionRef();
        assertThrows(AccessDeniedException.class, () -> sepay.checkout(ref, "someone@example.test"));
        assertThrows(AccessDeniedException.class, () -> payments.createPayment(booking.getId(), "someone@example.test"));
    }

    @Test void exactIncomingReceiptApprovesExactlyOnceAndPreventsCancellation() {
        var transfer = transfer(pay().transactionRef(), "150000");
        sepay.processTransfer(transfer);
        sepay.processTransfer(transfer);
        assertEquals(BookingStatus.APPROVED, booking.getStatus());
        assertEquals("SEPAY-" + transfer.id(), booking.getPaymentRef());
        assertNotNull(booking.getPaidAt());
        assertEquals(PaymentStatus.SUCCEEDED, attempt(transfer).getStatus());
        assertFalse(booking.isPaymentReviewRequired());
        assertThrows(BusinessException.class, () -> bookingService.cancelMyBooking(booking.getId(), null, booker.getEmail()));
    }

    @Test void wrongAccountOrBankCannotApprove() {
        var valid = transfer(pay().transactionRef(), "150000");
        sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), UUID.randomUUID().toString(), valid.accountNumber(),
                valid.amountIn(), valid.amountOut(), valid.paidAt(), valid.content(), "in"));
        sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), valid.bankAccountId(), "9999999999",
                valid.amountIn(), valid.amountOut(), valid.paidAt(), valid.content(), "in"));
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        assertNull(booking.getPaidAt());
    }

    @Test void underpaymentAndOverpaymentRequireReview() {
        var transfer = transfer(pay().transactionRef(), "149999");
        sepay.processTransfer(transfer);
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        assertTrue(booking.isPaymentReviewRequired());
        assertEquals(PaymentStatus.REVIEW_REQUIRED, attempt(transfer).getStatus());
        assertNull(booking.getPaidAt());
        assertThrows(BusinessException.class, this::pay);
    }

    @Test void overpaymentNeverApproves() {
        var transfer = transfer(pay().transactionRef(), "150001");
        sepay.processTransfer(transfer);
        assertTrue(booking.isPaymentReviewRequired());
        assertNotEquals(BookingStatus.APPROVED, booking.getStatus());
    }

    @Test void lateReceiptCannotReclaimExpiredSlot() {
        var transfer = transfer(pay().transactionRef(), "150000");
        booking.setExpiresAt(OffsetDateTime.now(clock).minusSeconds(1));
        booking.setStatus(BookingStatus.EXPIRED);
        sepay.processTransfer(transfer);
        assertEquals(BookingStatus.EXPIRED, booking.getStatus());
        assertTrue(booking.isPaymentReviewRequired());
        assertNull(sepay.checkout(transfer.content(), booker.getEmail()).qrUrl());
    }

    @Test void receiptAfterCancellationRequiresReview() {
        var transfer = transfer(pay().transactionRef(), "150000");
        bookingService.cancelMyBooking(booking.getId(), null, booker.getEmail());
        sepay.processTransfer(transfer);
        assertEquals(BookingStatus.CANCELLED, booking.getStatus());
        assertTrue(booking.isPaymentReviewRequired());
    }

    @Test void outgoingOrFutureOrOldReceiptCannotApprove() {
        var valid = transfer(pay().transactionRef(), "150000");
        sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), valid.bankAccountId(), valid.accountNumber(),
                valid.amountIn(), BigDecimal.ONE, valid.paidAt(), valid.content(), "out"));
        sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), valid.bankAccountId(), valid.accountNumber(),
                valid.amountIn(), BigDecimal.ZERO, valid.paidAt().plusHours(1), valid.content(), "in"));
        sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), valid.bankAccountId(), valid.accountNumber(),
                valid.amountIn(), BigDecimal.ZERO, valid.paidAt().minusDays(1), valid.content(), "in"));
        assertEquals(BookingStatus.PENDING, booking.getStatus());
    }

    @Test void partialOrAmbiguousMemoCannotApprove() {
        var valid = transfer(pay().transactionRef(), "150000");
        for (String memo : new String[]{"A"+valid.content(), valid.content()+"0", valid.content()+" "+valid.content()}) {
            sepay.processTransfer(new SePayClient.BankTransfer(valid.id(), valid.bankAccountId(), valid.accountNumber(),
                    valid.amountIn(), BigDecimal.ZERO, valid.paidAt(), memo, "in"));
        }
        assertEquals(BookingStatus.PENDING, booking.getStatus());
    }

    @Test void extraPaymentKeepsOriginalReceiptAndFlagsReviewIdempotently() {
        String ref = pay().transactionRef();
        var first = transfer(ref, "150000");
        var extra = transfer(ref, "150000");
        sepay.processTransfer(first);
        sepay.processTransfer(extra);
        sepay.processTransfer(extra);
        transactions.flush();
        assertEquals("SEPAY-"+first.id(), booking.getPaymentRef());
        assertTrue(booking.isPaymentReviewRequired());
        assertEquals(PaymentStatus.REVIEW_REQUIRED, transactions.findByGatewayTransactionNo("SEPAY-"+extra.id()).orElseThrow().getStatus());
    }

    @Test void legacyAttemptCannotBeReplacedByBankTransfer() {
        transactions.saveAndFlush(PaymentTransaction.builder().booking(booking).reference("PB"+UUID.randomUUID())
                .amount(booking.getTotalPrice()).status(PaymentStatus.PENDING).build());
        assertEquals("PAYMENT_PROVIDER_CONFLICT", assertThrows(BusinessException.class, this::pay).getCode());
    }

    @Test void disabledBankPaymentCannotBeInvokedDirectly() {
        String ref = pay().transactionRef();
        var disabled = new SePayService(new SePayProperties(false, "", "", "", "", ""), transactions, bookings, discounts, clock);
        assertEquals("PAYMENT_NOT_CONFIGURED", assertThrows(BusinessException.class,
                () -> disabled.checkout(ref, booker.getEmail())).getCode());
        assertThrows(BusinessException.class, () -> disabled.processTransfer(transfer(ref, "150000")));
    }

    @Test void opaqueProviderIdsArePreservedAndCanConfirmAReceipt() {
        String ref = pay().transactionRef();
        var settings = new SePayProperties(true, "test-only-token", "ba_ExampleProviderBankAccount123",
                "1234567890", "TEST ONLY", "http://localhost:5173/payment/bank");
        assertTrue(settings.configured());
        var service = new SePayService(settings, transactions, bookings, discounts, clock);
        service.processTransfer(new SePayClient.BankTransfer("tx_ExampleProviderReceipt123", settings.bankAccountId(),
                settings.accountNumber(), booking.getTotalPrice(), BigDecimal.ZERO, OffsetDateTime.now(clock), ref, "in"));
        assertEquals(BookingStatus.APPROVED, booking.getStatus());
        assertEquals("SEPAY-tx_ExampleProviderReceipt123", booking.getPaymentRef());
    }

    private project.group7.mock.dto.response.PaymentLinkResponse pay() {
        return payments.createPayment(booking.getId(), booker.getEmail());
    }
    private SePayClient.BankTransfer transfer(String ref, String amount) {
        return new SePayClient.BankTransfer(UUID.randomUUID().toString(), "11111111-1111-4111-8111-111111111111",
                "1234567890", new BigDecimal(amount), BigDecimal.ZERO, OffsetDateTime.now(clock), ref, "in");
    }
    private PaymentTransaction attempt(SePayClient.BankTransfer transfer) {
        return transactions.findByReference(transfer.content()).orElseThrow();
    }
}
