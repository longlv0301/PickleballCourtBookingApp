package project.group7.mock;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.test.context.transaction.TestTransaction;
import project.group7.mock.dto.request.*;
import project.group7.mock.dto.response.PaymentLinkResponse;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.*;
import project.group7.mock.service.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"booking.expiration.enabled=false","loyalty.accrual.enabled=false",
 "payment.sepay.enabled=true","payment.sepay.api-token=test-only-token",
 "payment.sepay.bank-account-id=test-bank-account","payment.sepay.account-number=1234567890",
 "payment.sepay.account-name=TEST ONLY"})
@Transactional
class PaymentFlowTests {
    @Autowired BookingService bookingService;
    @Autowired PaymentService paymentService;
    @Autowired project.group7.mock.service.SePayService sepay;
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
    void cannotPayAnotherPersonsBookingOrApproveManually() {
        Booking booking = booking(10);
        assertThrows(AccessDeniedException.class, () -> paymentService.createPayment(booking.getId(), owner.getEmail()));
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
    void concurrentDuplicateReceiptsApproveExactlyOnce() throws Exception {
        Booking booking = booking(10);
        var transfer = receipt(pay(booking).transactionRef());
        concurrently(() -> {sepay.processTransfer(transfer); return "OK";},
                     () -> {sepay.processTransfer(transfer); return "OK";});
        assertEquals(BookingStatus.APPROVED, bookings.findById(booking.getId()).orElseThrow().getStatus());
        assertEquals(PaymentStatus.SUCCEEDED, transactions.findByReference(transfer.content()).orElseThrow().getStatus());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cancellationRacingWithPaymentNeverCancelsAnApprovedBooking() throws Exception {
        Booking booking = booking(10);
        var transfer = receipt(pay(booking).transactionRef());
        concurrently(() -> {
            try {bookingService.cancelMyBooking(booking.getId(),null,booker.getEmail()); return "CANCELLED";}
            catch(BusinessException ex){return ex.getCode();}
        }, () -> {sepay.processTransfer(transfer);return "OK";});
        var result = bookings.findById(booking.getId()).orElseThrow();
        var payment = transactions.findByReference(transfer.content()).orElseThrow();
        if(result.getStatus()==BookingStatus.APPROVED) assertEquals(PaymentStatus.SUCCEEDED,payment.getStatus());
        else {assertEquals(BookingStatus.CANCELLED,result.getStatus());assertEquals(PaymentStatus.REVIEW_REQUIRED,payment.getStatus());}
    }

    private SePayClient.BankTransfer receipt(String reference){
        return new SePayClient.BankTransfer(UUID.randomUUID().toString(),"test-bank-account","1234567890",
                new BigDecimal("150000"),BigDecimal.ZERO,OffsetDateTime.now(clock),reference,"in");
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
        return paymentService.createPayment(booking.getId(), booker.getEmail());
    }

}
