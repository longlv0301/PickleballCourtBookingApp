package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import project.group7.mock.exception.custom.BusinessException;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class ChatRequestLimiter {
    public static final int REQUESTS_PER_MINUTE = 5;
    private final Clock clock;
    private final Map<Long, Window> windows = new HashMap<>();

    public synchronized void acquire(Long userId) {
        Instant now = clock.instant();
        windows.entrySet().removeIf(entry -> !now.isBefore(entry.getValue().start.plusSeconds(60)));
        Window window = windows.get(userId);
        if (window == null) {
            if (windows.size() >= 10000) throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "CHAT_BUSY", "Trợ lý đang bận. Vui lòng thử lại sau.");
            window = new Window(now);
            windows.put(userId, window);
        }
        if (window.count >= REQUESTS_PER_MINUTE) throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "CHAT_RATE_LIMITED", "Bạn đã hỏi quá nhiều lần. Vui lòng đợi một phút rồi thử lại.");
        window.count++;
    }

    private static class Window {
        private final Instant start;
        private int count;
        Window(Instant start) { this.start = start; }
    }
}
