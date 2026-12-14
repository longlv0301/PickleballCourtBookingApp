package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.repository.BookingRepository;
import project.group7.mock.repository.LoyaltyVoucherRepository;

import java.time.Clock;
import java.time.OffsetDateTime;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "booking.expiration.enabled", havingValue = "true", matchIfMissing = true)
public class BookingExpirationJob {
    private final BookingRepository bookingRepository;
    private final Clock clock;
    private final LoyaltyVoucherRepository vouchers;

    @Scheduled(fixedDelayString = "${booking.expiration.interval-ms:30000}")
    @Transactional
    public void expire() {
        bookingRepository.expirePending(OffsetDateTime.now(clock));
        vouchers.releaseInactiveReservations(OffsetDateTime.now(clock));
    }
}
