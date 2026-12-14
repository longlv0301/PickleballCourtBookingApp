package project.group7.mock.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class PaymentConfiguration {
    @Bean
    public Clock bookingClock(BookingProperties properties) {
        return Clock.system(properties.timeZone());
    }
}
