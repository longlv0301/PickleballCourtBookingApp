package project.group7.mock.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "payment.vnpay")
public record VnpayProperties(boolean enabled, String tmnCode, String hashSecret,
                              String paymentUrl, String returnUrl, String frontendReturnUrl) {
    public boolean configured() {
        return enabled && tmnCode != null && !tmnCode.isBlank()
                && hashSecret != null && !hashSecret.isBlank();
    }
}
