package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import project.group7.mock.config.SePayProperties;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.PaymentTransactionRepository;

import java.time.Clock;
import java.time.OffsetDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class SePaySynchronizer {
    private final SePayProperties properties;
    private final SePayClient client;
    private final SePayService payments;
    private final PaymentTransactionRepository transactions;
    private final Clock clock;
    private long lastAttemptNanos;
    private BusinessException lastFailure;
    @Value("${payment.sepay.polling-enabled:true}")
    private boolean pollingEnabled;

    public synchronized void refresh() {
        payments.requireConfigured();
        long nowNanos = System.nanoTime();
        if (lastAttemptNanos != 0 && nowNanos - lastAttemptNanos < 15_000_000_000L) {
            if (lastFailure != null) throw lastFailure;
            return;
        }
        lastAttemptNanos = nowNanos;
        try {
            for (var transfer : client.recentTransfers(OffsetDateTime.now(clock))) payments.processTransfer(transfer);
            lastFailure = null;
        } catch (BusinessException ex) {
            lastFailure = ex;
            throw ex;
        }
    }

    @Scheduled(fixedDelayString = "${payment.sepay.poll-interval-ms:15000}", initialDelay = 15000)
    public void reconcileRecentPayments() {
        if (!pollingEnabled || !properties.configured()
                || !transactions.existsByReferenceStartingWithAndCreatedAtAfter("SP", OffsetDateTime.now(clock).minusDays(1))) return;
        try { refresh(); }
        catch (RuntimeException ex) { log.warn("SePay reconciliation not completed; will retry ({})", ex.getClass().getSimpleName()); }
    }
}
