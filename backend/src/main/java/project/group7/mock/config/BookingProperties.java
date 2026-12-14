package project.group7.mock.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.time.ZoneId;

@ConfigurationProperties(prefix = "booking")
public record BookingProperties(Duration holdDuration, ZoneId timeZone) {
    public BookingProperties {
        if (holdDuration == null || holdDuration.isNegative() || holdDuration.isZero()) {
            throw new IllegalArgumentException("booking.hold-duration must be positive");
        }
    }
}
