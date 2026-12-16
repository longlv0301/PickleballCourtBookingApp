package project.group7.mock.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "payment.sepay")
public record SePayProperties(boolean enabled, String apiToken, String bankAccountId,
                               String accountNumber, String accountName, String checkoutUrl) {
    public boolean configured() {
        return enabled && apiToken != null && !apiToken.isBlank()
                && bankAccountId != null && bankAccountId.matches("[A-Za-z0-9][A-Za-z0-9_-]{1,79}")
                && accountNumber != null && accountNumber.matches("[0-9]{6,25}")
                && accountName != null && !accountName.isBlank();
    }
}
