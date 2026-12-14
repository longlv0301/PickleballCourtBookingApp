package project.group7.mock.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import project.group7.mock.config.VnpayProperties;
import project.group7.mock.entity.PaymentTransaction;
import project.group7.mock.exception.custom.BusinessException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class VnpayGateway {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("uuuuMMddHHmmss")
            .withResolverStyle(ResolverStyle.STRICT);
    private final VnpayProperties properties;

    public void requireConfigured() {
        if (!properties.configured()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "PAYMENT_NOT_CONFIGURED",
                    "Thanh toán trực tuyến chưa sẵn sàng. Vui lòng thử lại sau.");
        }
    }

    public String paymentUrl(PaymentTransaction transaction, String ipAddress, OffsetDateTime now) {
        requireConfigured();
        Map<String, String> parameters = new TreeMap<>();
        parameters.put("vnp_Version", "2.1.0");
        parameters.put("vnp_Command", "pay");
        parameters.put("vnp_TmnCode", properties.tmnCode());
        parameters.put("vnp_Amount", transaction.getAmount().movePointRight(2).toBigIntegerExact().toString());
        parameters.put("vnp_CurrCode", "VND");
        parameters.put("vnp_TxnRef", transaction.getReference());
        parameters.put("vnp_OrderInfo", "Thanh toan dat san " + transaction.getBooking().getId());
        parameters.put("vnp_OrderType", "other");
        parameters.put("vnp_Locale", "vn");
        parameters.put("vnp_ReturnUrl", properties.returnUrl());
        parameters.put("vnp_IpAddr", ipAddress.equals("0:0:0:0:0:0:0:1") || ipAddress.equals("::1")
                ? "127.0.0.1" : ipAddress);
        parameters.put("vnp_CreateDate", (transaction.getCreatedAt() == null ? now : transaction.getCreatedAt())
                .atZoneSameInstant(ZONE).format(DATE));
        parameters.put("vnp_ExpireDate", transaction.getBooking().getExpiresAt().atZoneSameInstant(ZONE).format(DATE));
        return properties.paymentUrl() + "?" + canonicalQuery(parameters) + "&vnp_SecureHash=" + sign(parameters);
    }

    public boolean validSignature(Map<String, String> parameters) {
        String received = parameters.get("vnp_SecureHash");
        if (!properties.configured() || received == null || !received.matches("[a-fA-F0-9]{128}")) return false;
        return MessageDigest.isEqual(HexFormat.of().parseHex(received), HexFormat.of().parseHex(sign(parameters)));
    }

    public boolean validMerchant(Map<String, String> parameters) {
        return properties.tmnCode().equals(parameters.get("vnp_TmnCode"));
    }

    public String sign(Map<String, String> parameters) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(properties.hashSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(canonicalQuery(parameters).getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException("HMAC-SHA512 unavailable", ex);
        }
    }

    public static String canonicalQuery(Map<String, String> parameters) {
        return new TreeMap<>(parameters).entrySet().stream()
                .filter(entry -> entry.getKey().startsWith("vnp_")
                        && !entry.getKey().equals("vnp_SecureHash") && !entry.getKey().equals("vnp_SecureHashType")
                        && entry.getValue() != null && !entry.getValue().isEmpty())
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
    }

    public static OffsetDateTime parsePayDate(String value) {
        return java.time.LocalDateTime.parse(value, DATE).atZone(ZONE).toOffsetDateTime();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
