package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import project.group7.mock.repository.BookingRepository;

import java.time.Clock;
import java.time.OffsetDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "loyalty.accrual.enabled", havingValue = "true", matchIfMissing = true)
public class LoyaltyAccrualJob {
    private final BookingRepository bookings;
    private final LoyaltyService loyalty;
    private final Clock clock;

    @Scheduled(fixedDelayString = "${loyalty.accrual.interval-ms:30000}")
    public void accrue() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        for (Long userId : bookings.findUsersWithUncreditedCompleted(now.toLocalDate(), now.toLocalTime())) {
            try { loyalty.creditCompleted(userId); }
            catch (RuntimeException ex) { log.error("Could not credit completed booking hours for user {}", userId, ex); }
        }
    }
}
