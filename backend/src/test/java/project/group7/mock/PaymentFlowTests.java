package project.group7.mock;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.test.context.transaction.TestTransaction;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.dto.request.BookingDecisionRequest;
import project.group7.mock.dto.response.PaymentLinkResponse;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.*;
import project.group7.mock.service.BookingService;
import project.group7.mock.service.PaymentService;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "booking.expiration.enabled=false", "loyalty.accrual.enabled=false", "payment.vnpay.enabled=true",
        "payment.vnpay.tmn-code=TESTVNP1", "payment.vnpay.hash-secret=payment-test-secret-not-a-merchant-key"
})
@Transactional
class PaymentFlowTests {
    @Autowired BookingService bookingService;
    @Autowired PaymentService paymentService;
    @Autowired BookingRepository bookings;
    @Autowired PaymentTransactionRepository transactions;
    @Autowired UserRepository users;
    @Autowired FacilityRepository facilities;
    @Autowired CourtTypeRepository courtTypes;
    @Autowired CourtRepository courts;
    @Autowired Clock clock;
    @Autowired jakarta.persistence.EntityManager entityManager;
    @Autowired PlatformTransactionManager transactionManager;

    private User booker;
    private User owner;
    private Court court;
    private final List<Long> fixtureUserIds = new ArrayList<>();

    @BeforeEach
    void fixture() {
        owner = user(Role.OWNER);
        booker = user(Role.USER);
        Facility facility = facilities.save(Facility.builder().owner(owner).name("Payment test")
                .address("Test address").city("Test city").district("Test district").build());
        CourtType type = courtTypes.save(CourtType.builder().name("Payment " + UUID.randomUUID()).build());
        court = courts.saveAndFlush(Court.builder().facility(facility).courtType(type).name("Test court")
                .pricePerHour(new BigDecimal("150000")).build());
    }

    @AfterEach
    void removeCommittedConcurrencyFixtures() {
        if (TestTransaction.isActive()) return;
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            var fixtureBookings = bookings.findAll().stream()
                    .filter(booking -> booking.getCourt().getId().equals(court.getId())).toList();
            var bookingIds = fixtureBookings.stream().map(Booking::getId).toList();
            var fixturePayments = transactions.findAll().stream()
                    .filter(payment -> bookingIds.contains(payment.getBooking().getId())).toList();
            transactions.deleteAll(fixturePayments);
            transactions.flush();
            bookings.deleteAll(fixtureBookings);
            bookings.flush();
            courts.deleteById(court.getId());
            courts.flush();
            facilities.deleteById(court.getFacility().getId());
            facilities.flush();
            courtTypes.deleteById(court.getCourtType().getId());
            users.deleteAllById(fixtureUserIds);
        });
    }

    @Test
    void checkoutUsesDatabaseAmountAndReusesPendingAttempt() {
        Booking booking = booking(10);
        PaymentLinkResponse first = pay(booking);
        Map<String, String> query = decodeQuery(first.paymentUrl());
        assertEquals("15000000", query.get("vnp_Amount"));
        assertEquals("2.1.0", query.get("vnp_Version"));
        assertEquals("127.0.0.1", query.get("vnp_IpAddr"));
        assertEquals(first.transactionRef(), query.get("vnp_TxnRef"));
        assertEquals(sign(query), query.get("vnp_SecureHash"));
        assertEquals(first.transactionRef(), pay(booking).transactionRef());
        assertNotNull(booking.getExpiresAt());
        assertFalse(booking.getExpiresAt().isAfter(OffsetDateTime.now(clock).plusMinutes(10)));
    }

    @Test
    void validIpnApprovesAndIsIdempotentEvenAfterAnOlderFailureArrives() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        assertEquals("00", paymentService.processIpn(callback).rspCode());
        assertEquals(BookingStatus.APPROVED, booking.getStatus());
        assertNotNull(booking.getPaidAt());
        assertEquals(callback.get("vnp_TransactionNo"), booking.getPaymentRef());
        OffsetDateTime paidAt = booking.getPaidAt();
        assertEquals("02", paymentService.processIpn(callback).rspCode());
        callback.put("vnp_ResponseCode", "24");
        callback.put("vnp_TransactionStatus", "02");
        callback.put("vnp_SecureHash", sign(callback));
        assertEquals("02", paymentService.processIpn(callback).rspCode());
        assertEquals(paidAt, booking.getPaidAt());
        assertFalse(bookingService.getBookingById(booking.getId(), booker.getEmail()).isCanCancel());
        assertThrows(BusinessException.class, () -> bookingService.cancelMyBooking(booking.getId(), null, booker.getEmail()));
    }

    @Test
    void rejectsForgedSignatureWrongAmountMerchantAndUnknownOrder() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        callback.put("vnp_Amount", "100");
        assertEquals("97", paymentService.processIpn(callback).rspCode());
        callback.put("vnp_SecureHash", sign(callback));
        assertEquals("04", paymentService.processIpn(callback).rspCode());
        callback.put("vnp_TmnCode", "WRONG123");
        callback.put("vnp_SecureHash", sign(callback));
        assertEquals("97", paymentService.processIpn(callback).rspCode());
        callback.put("vnp_TmnCode", "TESTVNP1");
        callback.put("vnp_TxnRef", "missing-order");
        callback.put("vnp_SecureHash", sign(callback));
        assertEquals("01", paymentService.processIpn(callback).rspCode());
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        assertNull(booking.getPaidAt());
    }

    @Test
    void failedCheckoutCanRetryWithoutExtendingTheHold() {
        Booking booking = booking(10);
        var first = pay(booking);
        OffsetDateTime expiresAt = booking.getExpiresAt();
        assertEquals("00", paymentService.processIpn(callback(first, "24")).rspCode());
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        assertEquals(PaymentStatus.FAILED, transactions.findByReference(first.transactionRef()).orElseThrow().getStatus());
        assertNotEquals(first.transactionRef(), pay(booking).transactionRef());
        assertEquals(expiresAt, booking.getExpiresAt());
    }

    @Test
    void browserReturnNeverApprovesAndMapsTransactionReferenceToBookingId() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        String redirect = paymentService.returnRedirect(callback);
        assertTrue(redirect.contains("bookingId=" + booking.getId()));
        assertTrue(redirect.contains("resultCode=00"));
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        callback.put("vnp_SecureHash", "0".repeat(128));
        assertTrue(paymentService.returnRedirect(callback).contains("INVALID_PAYMENT_SIGNATURE"));
        assertFalse(paymentService.returnRedirect(callback).contains("bookingId="));
    }

    @Test
    void latePaidIpnIsRecordedForReviewAndDoesNotTakeBackTheSlot() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        booking.setExpiresAt(OffsetDateTime.now(clock).minusSeconds(1));
        var ex = assertThrows(BusinessException.class, () -> pay(booking));
        assertEquals("BOOKING_EXPIRED", ex.getCode());
        assertEquals("00", paymentService.processIpn(callback).rspCode());
        assertNotEquals(BookingStatus.APPROVED, booking.getStatus());
        assertTrue(booking.isPaymentReviewRequired());
        assertEquals(PaymentStatus.REVIEW_REQUIRED, transactions.findByReference(callback.get("vnp_TxnRef")).orElseThrow().getStatus());
        assertEquals("02", paymentService.processIpn(callback).rspCode());
        assertTrue(bookingService.getBookedSlotsByCourtAndDate(court.getId(), booking.getBookingDate()).isEmpty());
    }

    @Test
    void paidIpnAfterCancellationRequiresReview() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        bookingService.cancelMyBooking(booking.getId(), "Test cancellation", booker.getEmail());
        assertEquals("00", paymentService.processIpn(callback).rspCode());
        assertEquals(BookingStatus.CANCELLED, booking.getStatus());
        assertTrue(booking.isPaymentReviewRequired());
    }

    @Test
    void cannotPayAnotherPersonsBookingOrApproveManually() {
        Booking booking = booking(10);
        assertThrows(AccessDeniedException.class, () -> paymentService.createPayment(booking.getId(), owner.getEmail(), "127.0.0.1"));
        BookingDecisionRequest request = new BookingDecisionRequest();
        request.setStatus(BookingStatus.APPROVED);
        assertThrows(BusinessException.class, () -> bookingService.updateBookingStatus(booking.getId(), request, owner.getEmail()));
        assertEquals(BookingStatus.PENDING, booking.getStatus());
    }

    @Test
    void pendingLimitAndOverlapAreEnforced() {
        booking(10);
        var overlap = assertThrows(BusinessException.class, () -> booking(10));
        assertEquals("BOOKING_OVERLAP", overlap.getCode());
        booking(12);
        var limit = assertThrows(BusinessException.class, () -> booking(14));
        assertEquals("TOO_MANY_PENDING", limit.getCode());
    }

    @Test
    void expiredPendingDoesNotBlockNewBookingAndExpirationPersists() {
        Booking first = booking(10);
        first.setExpiresAt(OffsetDateTime.now(clock).minusSeconds(1));
        bookings.flush();
        Booking second = booking(10);
        assertNotEquals(first.getId(), second.getId());
        assertEquals(1, bookingService.getBookedSlotsByCourtAndDate(court.getId(), first.getBookingDate()).size());
        bookings.expirePending(OffsetDateTime.now(clock));
        entityManager.clear();
        assertEquals(BookingStatus.EXPIRED, bookings.findById(first.getId()).orElseThrow().getStatus());
    }

    @Test
    void malformedPaymentTimeDoesNotApproveBooking() {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        callback.put("vnp_PayDate", "20261399121212");
        callback.put("vnp_SecureHash", sign(callback));
        assertEquals("99", paymentService.processIpn(callback).rspCode());
        assertEquals(BookingStatus.PENDING, booking.getStatus());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void twoConcurrentCustomersCannotReserveTheSameSlot() throws Exception {
        User secondBooker = user(Role.USER);
        var request = new BookingCreateRequest(court.getId(), LocalDate.now(clock).plusDays(2),
                LocalTime.of(10, 0), LocalTime.of(11, 0), null);
        var outcomes = concurrently(() -> tryCreate(request, booker.getEmail()),
                () -> tryCreate(request, secondBooker.getEmail()));
        assertEquals(Set.of("CREATED", "BOOKING_OVERLAP"), new HashSet<>(outcomes));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void concurrentDuplicateIpnsApproveExactlyOnce() throws Exception {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        var outcomes = concurrently(() -> paymentService.processIpn(callback).rspCode(),
                () -> paymentService.processIpn(callback).rspCode());
        assertEquals(Set.of("00", "02"), new HashSet<>(outcomes));
        assertEquals(BookingStatus.APPROVED, bookings.findById(booking.getId()).orElseThrow().getStatus());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cancellationRacingWithPaymentNeverCancelsAnApprovedBooking() throws Exception {
        Booking booking = booking(10);
        var callback = callback(pay(booking), "00");
        concurrently(() -> {
            try { bookingService.cancelMyBooking(booking.getId(), null, booker.getEmail()); return "CANCELLED"; }
            catch (BusinessException ex) { return ex.getCode(); }
        }, () -> paymentService.processIpn(callback).rspCode());
        var result = bookings.findById(booking.getId()).orElseThrow();
        var payment = transactions.findByReference(callback.get("vnp_TxnRef")).orElseThrow();
        if (result.getStatus() == BookingStatus.APPROVED) assertEquals(PaymentStatus.SUCCEEDED, payment.getStatus());
        else {
            assertEquals(BookingStatus.CANCELLED, result.getStatus());
            assertEquals(PaymentStatus.REVIEW_REQUIRED, payment.getStatus());
        }
    }

    private String tryCreate(BookingCreateRequest request, String email) {
        try { bookingService.createBooking(request, email); return "CREATED"; }
        catch (BusinessException ex) { return ex.getCode(); }
    }

    private List<String> concurrently(Callable<String> first, Callable<String> second) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<String> a = executor.submit(() -> { start.await(); return first.call(); });
            Future<String> b = executor.submit(() -> { start.await(); return second.call(); });
            start.countDown();
            return List.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
        } finally { executor.shutdownNow(); }
    }

    private User user(Role role) {
        User user = users.save(User.builder().fullName("Payment fixture").email(UUID.randomUUID() + "@example.test")
                .passwordHash("test-only").role(role).build());
        fixtureUserIds.add(user.getId());
        return user;
    }

    private Booking booking(int startHour) {
        BookingCreateRequest request = new BookingCreateRequest(court.getId(), LocalDate.now(clock).plusDays(2),
                LocalTime.of(startHour, 0), LocalTime.of(startHour + 1, 0), null);
        Long id = bookingService.createBooking(request, booker.getEmail()).getId();
        return bookings.findById(id).orElseThrow();
    }

    private PaymentLinkResponse pay(Booking booking) {
        return paymentService.createPayment(booking.getId(), booker.getEmail(), "::1");
    }

    private Map<String, String> callback(PaymentLinkResponse payment, String code) {
        Map<String, String> values = new TreeMap<>();
        values.put("vnp_TmnCode", "TESTVNP1");
        values.put("vnp_TxnRef", payment.transactionRef());
        values.put("vnp_Amount", "15000000");
        values.put("vnp_ResponseCode", code);
        values.put("vnp_TransactionStatus", code.equals("00") ? "00" : "02");
        values.put("vnp_TransactionNo", Long.toString(Math.abs(UUID.randomUUID().getMostSignificantBits() % 100000000000000L) + 1));
        values.put("vnp_PayDate", OffsetDateTime.now(clock).format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss")));
        values.put("vnp_SecureHash", sign(values));
        return values;
    }

    private static Map<String, String> decodeQuery(String url) {
        return Arrays.stream(URI.create(url).getRawQuery().split("&")).map(part -> part.split("=", 2))
                .collect(Collectors.toMap(pair -> URLDecoder.decode(pair[0], StandardCharsets.UTF_8),
                        pair -> URLDecoder.decode(pair[1], StandardCharsets.UTF_8)));
    }

    // An independent signer exercises the wire protocol rather than calling the gateway under test.
    private static String sign(Map<String, String> values) {
        String query = new TreeMap<>(values).entrySet().stream()
                .filter(entry -> !entry.getKey().equals("vnp_SecureHash"))
                .map(entry -> URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8) + "="
                        + URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8)).collect(Collectors.joining("&"));
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec("payment-test-secret-not-a-merchant-key".getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(query.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) { throw new IllegalStateException(ex); }
    }
}
