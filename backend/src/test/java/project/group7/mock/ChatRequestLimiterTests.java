package project.group7.mock;

import org.junit.jupiter.api.Test;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.service.ChatRequestLimiter;

import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChatRequestLimiterTests {
    @Test
    void windowResetsAfterOneMinuteAndAccountsAreIndependent() {
        var now = new AtomicReference<>(Instant.parse("2026-12-15T00:00:00Z"));
        Clock clock = mock(Clock.class);
        when(clock.instant()).thenAnswer(invocation -> now.get());
        var limiter = new ChatRequestLimiter(clock);
        for (int i = 0; i < 5; i++) limiter.acquire(1L);
        assertEquals("CHAT_RATE_LIMITED", assertThrows(BusinessException.class, () -> limiter.acquire(1L)).getCode());
        assertDoesNotThrow(() -> limiter.acquire(2L));
        now.set(now.get().plusSeconds(60));
        assertDoesNotThrow(() -> limiter.acquire(1L));
    }
}
