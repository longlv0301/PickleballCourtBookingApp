package project.group7.mock;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.*;
import project.group7.mock.service.*;

import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"booking.expiration.enabled=false", "loyalty.accrual.enabled=false",
        "payment.vnpay.enabled=true", "payment.vnpay.tmn-code=TESTVNP1",
        "payment.vnpay.hash-secret=payment-test-secret-not-a-merchant-key"})
@Transactional
class DiscountFlowTests {
    @Autowired UserRepository users;
    @Autowired CourtRepository courts;
    @Autowired FacilityRepository facilities;
    @Autowired CourtTypeRepository types;
    @Autowired BookingRepository bookings;
    @Autowired LoyaltyVoucherRepository vouchers;
    @Autowired PaymentTransactionRepository payments;
    @Autowired BookingService bookingService;
    @Autowired DiscountService discounts;
    @Autowired LoyaltyService loyalty;
    @Autowired PaymentService paymentService;
    @Autowired VnpayGateway gateway;
    @Autowired Clock clock;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired jakarta.persistence.EntityManager entityManager;

    User owner;
    User customer;
    Court court;
    final List<Long> fixtureUserIds = new ArrayList<>();

    @BeforeEach
    void fixture() {
        owner = user(Role.OWNER);
        customer = user(Role.USER);
        Facility facility = facilities.save(Facility.builder().owner(owner).name("Discount fixture")
                .address("Test address").city("Test city").district("Test district").build());
        CourtType type = types.save(CourtType.builder().name("Discount " + UUID.randomUUID()).build());
        court = courts.saveAndFlush(Court.builder().name("Discount court").facility(facility).courtType(type)
                .pricePerHour(new BigDecimal("100000")).build());
    }

    @AfterEach
    void cleanCommittedFixtures() {
        if (TestTransaction.isActive()) return;
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            var fixtureBookings = bookings.findAll().stream().filter(b -> b.getCourt().getId().equals(court.getId())).toList();
            var bookingIds = fixtureBookings.stream().map(Booking::getId).toList();
            var fixtureVouchers = vouchers.findAll().stream().filter(v -> fixtureUserIds.contains(v.getUser().getId())).toList();
            fixtureVouchers.forEach(v -> { v.setReservedBooking(null); v.setUsedBooking(null); v.setUsedAt(null); });
            vouchers.flush();
            payments.deleteAll(payments.findAll().stream().filter(p -> bookingIds.contains(p.getBooking().getId())).toList());
            payments.flush();
            bookings.deleteAll(fixtureBookings); bookings.flush();
            vouchers.deleteAll(fixtureVouchers); vouchers.flush();
            courts.deleteById(court.getId()); courts.flush();
            facilities.deleteById(court.getFacility().getId()); facilities.flush();
            types.deleteById(court.getCourtType().getId());
            users.deleteAllById(fixtureUserIds);
        });
    }

    @Test
    void exactlyFiveHoursDoesNotGetBulkDiscountButSixHoursIsCappedAt50000() {
        var five = discounts.preview(request(6, 11, null), customer.getEmail());
        assertMoney("500000", five.totalPrice());
        assertMoney("0", five.bulkDiscount());
        var six = discounts.preview(request(6, 12, null), customer.getEmail());
        assertMoney("600000", six.originalPrice());
        assertMoney("50000", six.bulkDiscount());
        assertMoney("550000", six.totalPrice());
    }

    @Test
    void bulkAndVoucherEachHaveTheirOwnCapAndStackInOrder() {
        LoyaltyVoucher voucher = voucher(customer, 1);
        var quote = discounts.preview(request(6, 12, voucher.getCode()), customer.getEmail());
        assertMoney("50000", quote.bulkDiscount());
        assertMoney("50000", quote.voucherDiscount());
        assertMoney("500000", quote.totalPrice());
        assertNull(voucher.getReservedBooking());
        court.setPricePerHour(new BigDecimal("10000")); courts.flush();
        quote = discounts.preview(request(6, 12, voucher.getCode()), customer.getEmail());
        assertMoney("6000", quote.bulkDiscount());
        assertMoney("5400", quote.voucherDiscount());
        assertMoney("48600", quote.totalPrice());
    }

    @Test
    void onlyPaidAndCompletedHoursEarnOneVoucherAtEach20HourMilestone() {
        var first = completed(600, 2, BookingStatus.APPROVED, true);
        completed(600, 1, BookingStatus.APPROVED, true);
        completed(600, -2, BookingStatus.APPROVED, true); // Paid, but not played yet.
        completed(600, 3, BookingStatus.APPROVED, false); // Legacy approval without verified payment.
        completed(600, 4, BookingStatus.CANCELLED, true);
        completed(600, 5, BookingStatus.EXPIRED, false);
        var account = loyalty.account(customer.getEmail());
        assertEquals(1200, account.totalMinutes());
        assertEquals(1, account.vouchers().size());
        var reward = account.vouchers().get(0);
        assertEquals(10, reward.discountPercent());
        assertMoney("50000", reward.maxDiscount());
        assertTrue(reward.expiresAt().isAfter(OffsetDateTime.now(clock).plusDays(29)));
        assertNotNull(first.getLoyaltyCreditedAt());
        assertEquals(600, first.getLoyaltyEarnedMinutes());
        account = loyalty.account(customer.getEmail());
        assertEquals(1200, account.totalMinutes());
        assertEquals(1, account.vouchers().size());
        assertEquals(2400, account.nextRewardAtMinutes());
    }

    @Test
    void fractionalHoursAreAccumulatedWithoutRoundingAndMultipleMilestonesAreIssued() {
        completed(600, 4, BookingStatus.APPROVED, true);
        completed(570, 3, BookingStatus.APPROVED, true);
        assertEquals(0, loyalty.account(customer.getEmail()).vouchers().size());
        completed(30, 2, BookingStatus.APPROVED, true);
        assertEquals(1, loyalty.account(customer.getEmail()).vouchers().size());
        completed(600, 1, BookingStatus.APPROVED, true);
        completed(600, 5, BookingStatus.APPROVED, true);
        var account = loyalty.account(customer.getEmail());
        assertEquals(2400, account.totalMinutes());
        assertEquals(2, account.vouchers().size());
    }

    @Test
    void bookingReservesVoucherAndCancellationReleasesIt() {
        LoyaltyVoucher voucher = voucher(customer, 1);
        Booking booking = create(6, 12, voucher.getCode());
        assertEquals(booking.getId(), voucher.getReservedBooking().getId());
        assertEquals("RESERVED", loyalty.account(customer.getEmail()).vouchers().get(0).status());
        assertMoney("500000", booking.getTotalPrice());
        var ex = assertThrows(BusinessException.class, () -> create(12, 18, voucher.getCode()));
        assertEquals("VOUCHER_NOT_AVAILABLE", ex.getCode());
        bookingService.cancelMyBooking(booking.getId(), null, customer.getEmail());
        assertNull(voucher.getReservedBooking());
        assertEquals("AVAILABLE", loyalty.account(customer.getEmail()).vouchers().get(0).status());
    }

    @Test
    void expiredReservationCanBeReusedAndShortVoucherExpiryClampsTheHold() {
        LoyaltyVoucher voucher = voucher(customer, 1, OffsetDateTime.now(clock).plusMinutes(2));
        Booking first = create(6, 12, voucher.getCode());
        assertEquals(voucher.getExpiresAt(), first.getExpiresAt());
        first.setExpiresAt(OffsetDateTime.now(clock).minusSeconds(1)); bookings.flush();
        // Read-only preview must also treat an overdue hold as released.
        assertNotNull(discounts.preview(request(12, 18, voucher.getCode()), customer.getEmail()));
        Booking second = create(12, 18, voucher.getCode());
        assertEquals(second.getId(), voucher.getReservedBooking().getId());
    }

    @Test
    void rejectsExpiredForeignAndAlreadyUsedVouchers() {
        LoyaltyVoucher foreign = voucher(owner, 1);
        assertThrows(BusinessException.class, () -> create(6, 12, foreign.getCode()));
        LoyaltyVoucher expired = voucher(customer, 1, OffsetDateTime.now(clock).minusSeconds(1));
        assertThrows(BusinessException.class, () -> create(6, 12, expired.getCode()));
        LoyaltyVoucher used = voucher(customer, 2);
        Booking past = completed(60, 1, BookingStatus.APPROVED, true);
        used.setUsedBooking(past); used.setUsedAt(OffsetDateTime.now(clock)); vouchers.flush();
        assertThrows(BusinessException.class, () -> create(6, 12, used.getCode()));
    }

    @Test
    void validPaymentChargesDiscountedPriceAndRedeemsVoucherExactlyOnce() {
        LoyaltyVoucher voucher = voucher(customer, 1);
        Booking booking = create(6, 12, voucher.getCode());
        var payment = paymentService.createPayment(booking.getId(), customer.getEmail(), "127.0.0.1");
        assertTrue(payment.paymentUrl().contains("vnp_Amount=50000000"));
        assertEquals("00", paymentService.processIpn(callback(payment.transactionRef(), "50000000", "00")).rspCode());
        assertEquals(BookingStatus.APPROVED, booking.getStatus());
        assertEquals(booking.getId(), voucher.getUsedBooking().getId());
        assertNull(voucher.getReservedBooking());
        assertEquals("USED", loyalty.account(customer.getEmail()).vouchers().get(0).status());
        assertEquals(0, customer.getLoyaltyMinutes()); // Future play earns no hours yet.
        assertEquals("02", paymentService.processIpn(callback(payment.transactionRef(), "50000000", "00")).rspCode());
        assertEquals(1, vouchers.findByUserIdOrderByCreatedAtDesc(customer.getId()).size());
    }

    @Test
    void failureKeepsReservationForRetryButLateSuccessDoesNotConsumeReleasedVoucher() {
        LoyaltyVoucher voucher = voucher(customer, 1);
        Booking booking = create(6, 12, voucher.getCode());
        var payment = paymentService.createPayment(booking.getId(), customer.getEmail(), "127.0.0.1");
        assertEquals("00", paymentService.processIpn(callback(payment.transactionRef(), "50000000", "24")).rspCode());
        assertNull(voucher.getUsedBooking());
        assertEquals(booking.getId(), voucher.getReservedBooking().getId());
        bookingService.cancelMyBooking(booking.getId(), null, customer.getEmail());
        assertEquals("00", paymentService.processIpn(callback(payment.transactionRef(), "50000000", "00")).rspCode());
        assertTrue(booking.isPaymentReviewRequired());
        assertNull(voucher.getUsedBooking());
        assertNull(voucher.getReservedBooking());
    }

    @Test
    void frozenDiscountsDoNotChangeWhenCourtPriceChanges() {
        Booking booking = create(6, 12, null);
        court.setPricePerHour(new BigDecimal("200000")); courts.flush();
        var payment = paymentService.createPayment(booking.getId(), customer.getEmail(), "127.0.0.1");
        assertMoney("550000", booking.getTotalPrice());
        assertMoney("100000", booking.getBasePricePerHour());
        assertTrue(payment.paymentUrl().contains("vnp_Amount=55000000"));
    }

    @Test
    void expirationJobReleasesVoucherInDatabaseWithoutRedeemingIt() {
        LoyaltyVoucher voucher = voucher(customer, 1);
        Booking booking = create(6, 12, voucher.getCode());
        booking.setExpiresAt(OffsetDateTime.now(clock).minusSeconds(1)); bookings.flush();
        bookings.expirePending(OffsetDateTime.now(clock));
        vouchers.releaseInactiveReservations(OffsetDateTime.now(clock));
        entityManager.clear();
        var reloaded = vouchers.findById(voucher.getId()).orElseThrow();
        assertNull(reloaded.getReservedBooking());
        assertNull(reloaded.getUsedBooking());
        assertEquals(BookingStatus.EXPIRED, bookings.findById(booking.getId()).orElseThrow().getStatus());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void sameVoucherCannotBeReservedByTwoConcurrentBookings() throws Exception {
        String code = voucher(customer, 1).getCode();
        var outcomes = concurrent(() -> tryCreate(6, 12, code), () -> tryCreate(12, 18, code));
        assertEquals(Set.of("CREATED", "VOUCHER_NOT_AVAILABLE"), new HashSet<>(outcomes));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void concurrentAccrualDoesNotCreditHoursOrIssueVouchersTwice() throws Exception {
        completed(600, 2, BookingStatus.APPROVED, true);
        completed(600, 1, BookingStatus.APPROVED, true);
        concurrent(() -> { loyalty.creditCompleted(customer.getId()); return "OK"; },
                () -> { loyalty.creditCompleted(customer.getId()); return "OK"; });
        assertEquals(1200, users.findById(customer.getId()).orElseThrow().getLoyaltyMinutes());
        assertEquals(1, vouchers.findByUserIdOrderByCreatedAtDesc(customer.getId()).size());
    }

    private User user(Role role) {
        User result = users.save(User.builder().fullName("Discount fixture").email(UUID.randomUUID() + "@example.test")
                .passwordHash("test-only").role(role).build());
        fixtureUserIds.add(result.getId());
        return result;
    }

    private LoyaltyVoucher voucher(User user, long milestone) {
        return voucher(user, milestone, OffsetDateTime.now(clock).plusDays(30));
    }

    private LoyaltyVoucher voucher(User user, long milestone, OffsetDateTime expiresAt) {
        return vouchers.saveAndFlush(LoyaltyVoucher.builder().user(user).milestone(milestone)
                .code("PBV" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT))
                .discountPercent(10).maxDiscount(new BigDecimal("50000"))
                .expiresAt(expiresAt).build());
    }

    private Booking completed(long minutes, int daysAgo, BookingStatus status, boolean paid) {
        Booking booking = Booking.builder().user(customer).court(court).bookingDate(LocalDate.now(clock).minusDays(daysAgo))
                .startTime(LocalTime.of(6, 0)).endTime(LocalTime.of(6, 0).plusMinutes(minutes))
                .totalPrice(BookingPricing.originalPrice(court.getPricePerHour(), minutes)).status(status)
                .paidAt(paid ? OffsetDateTime.now(clock).minusDays(daysAgo) : null).build();
        return bookings.saveAndFlush(booking);
    }

    private BookingCreateRequest request(int start, int end, String code) {
        return new BookingCreateRequest(court.getId(), LocalDate.now(clock).plusDays(3),
                LocalTime.of(start, 0), LocalTime.of(end, 0), null, code);
    }

    private Booking create(int start, int end, String code) {
        return bookings.findById(bookingService.createBooking(request(start, end, code), customer.getEmail()).getId()).orElseThrow();
    }

    private String tryCreate(int start, int end, String code) {
        try { create(start, end, code); return "CREATED"; }
        catch (BusinessException ex) { return ex.getCode(); }
    }

    private Map<String, String> callback(String reference, String amount, String code) {
        Map<String, String> data = new HashMap<>();
        data.put("vnp_TmnCode", "TESTVNP1"); data.put("vnp_TxnRef", reference); data.put("vnp_Amount", amount);
        data.put("vnp_ResponseCode", code); data.put("vnp_TransactionStatus", code.equals("00") ? "00" : "02");
        data.put("vnp_TransactionNo", Long.toString(Math.abs(UUID.randomUUID().getMostSignificantBits() % 100000000000000L) + 1));
        data.put("vnp_PayDate", OffsetDateTime.now(clock).format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss")));
        data.put("vnp_SecureHash", gateway.sign(data));
        return data;
    }

    private List<String> concurrent(Callable<String> first, Callable<String> second) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<String> a = executor.submit(() -> { start.await(); return first.call(); });
            Future<String> b = executor.submit(() -> { start.await(); return second.call(); });
            start.countDown();
            return List.of(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
        } finally { executor.shutdownNow(); }
    }

    private static void assertMoney(String expected, BigDecimal actual) {
        assertEquals(0, new BigDecimal(expected).compareTo(actual));
    }
}
