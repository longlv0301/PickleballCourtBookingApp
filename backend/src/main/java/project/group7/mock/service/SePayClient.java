package project.group7.mock.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import project.group7.mock.config.SePayProperties;
import project.group7.mock.exception.custom.BusinessException;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.*;
import java.util.ArrayList;
import java.util.List;

@Component
public class SePayClient {
    private final SePayProperties properties;
    private final RestClient client;

    @Autowired
    public SePayClient(SePayProperties properties) {
        this(properties, createClient());
    }

    public SePayClient(SePayProperties properties, RestClient client) {
        this.properties = properties;
        this.client = client;
    }

    public record BankTransfer(String id, String bankAccountId, String accountNumber,
            BigDecimal amountIn, BigDecimal amountOut, OffsetDateTime paidAt, String content,
            String transferType) {}

    public List<BankTransfer> recentTransfers(OffsetDateTime now) {
        var result = new ArrayList<BankTransfer>();
        try {
            for (int page = 1; page <= 10; page++) {
                final int currentPage = page;
                JsonNode body = client.get().uri(builder -> builder.path("/transactions")
                        .queryParam("bank_account_id", properties.bankAccountId())
                        .queryParam("transfer_type", "in")
                        .queryParam("transaction_date_from", now.minusDays(1)
                                .atZoneSameInstant(ZoneId.of("Asia/Ho_Chi_Minh")).toLocalDate() + " 00:00:00")
                        .queryParam("per_page", 100).queryParam("page", currentPage)
                        .queryParam("fields", "id,transaction_date,account_number,amount_in,amount_out,transaction_content,bank_account_id,transfer_type")
                        .build())
                        .header("Authorization", "Bearer " + properties.apiToken())
                        .retrieve().body(JsonNode.class);
                if (body == null || !"success".equals(body.path("status").asText()) || !body.path("data").isArray()) {
                    throw unavailable();
                }
                for (JsonNode row : body.path("data")) {
                    try {
                        String date = row.path("transaction_date").asText().replace(' ', 'T');
                        OffsetDateTime paidAt;
                        try { paidAt = OffsetDateTime.parse(date); }
                        catch (java.time.format.DateTimeParseException ex) {
                            paidAt = LocalDateTime.parse(date).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toOffsetDateTime();
                        }
                        String id = row.path("id").asText();
                        if (!id.matches("[A-Za-z0-9][A-Za-z0-9_-]{1,57}")) continue;
                        result.add(new BankTransfer(id, row.path("bank_account_id").asText(),
                                row.path("account_number").asText(), new BigDecimal(row.path("amount_in").asText()),
                                new BigDecimal(row.path("amount_out").asText()), paidAt,
                                row.path("transaction_content").asText(), row.path("transfer_type").asText()));
                    } catch (IllegalArgumentException | java.time.DateTimeException ignored) {
                        // Malformed provider records can never authorize a payment.
                    }
                }
                JsonNode pagination = body.path("meta").path("pagination");
                int lastPage = pagination.path("last_page").asInt(-1);
                if (lastPage < 0) throw unavailable();
                if (page >= lastPage) return List.copyOf(result);
            }
            throw unavailable(); // Do not silently truncate a busy account's reconciliation window.
        } catch (org.springframework.web.client.RestClientException ex) {
            // Do not expose provider response bodies, bank history or credentials to clients/logs.
            throw unavailable();
        }
    }

    private static BusinessException unavailable() {
        return new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "SEPAY_UNAVAILABLE",
                "Chưa kết nối được dịch vụ xác minh chuyển khoản. Hệ thống sẽ thử lại; không chuyển tiền thêm nếu đã thanh toán.");
    }

    private static RestClient createClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(5000);
        return RestClient.builder().baseUrl("https://userapi.sepay.vn/v2").requestFactory(factory).build();
    }
}
