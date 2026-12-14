package project.group7.mock;

import org.junit.jupiter.api.Test;
import project.group7.mock.config.VnpayProperties;
import project.group7.mock.service.VnpayGateway;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class VnpayGatewayTests {
    @Test
    void signingMatchesIndependentNodeCryptoVectorAndIgnoresChecksumFields() {
        VnpayGateway gateway = new VnpayGateway(new VnpayProperties(true, "TESTVNP1",
                "payment-test-secret-not-a-merchant-key", "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html",
                "http://localhost:8080/api/v1/payments/vnpay/return", "http://localhost:5173/payment/result"));
        Map<String, String> parameters = new HashMap<>(Map.of(
                "vnp_Amount", "15000000", "vnp_OrderInfo", "Thanh toan dat san 123 / A+B",
                "vnp_ReturnUrl", "http://localhost:8080/api/v1/payments/vnpay/return", "vnp_TxnRef", "PBtest123"));
        // Generated separately using Node crypto.createHmac + sorted URLSearchParams.
        String expected = "8bf694f964782bb1e73c1bb69cc1c235b96f0fcccd3167f7db6c5b4ab0115c0d7c4ea4ca598d42cfa98d36c204b160506ab75ddf88798d8b467360411d0285b5";
        assertEquals(expected, gateway.sign(parameters));
        parameters.put("vnp_SecureHash", expected.toUpperCase(java.util.Locale.ROOT));
        parameters.put("vnp_SecureHashType", "HMACSHA512");
        parameters.put("ignored", "not-a-vnpay-parameter");
        assertTrue(gateway.validSignature(parameters));
        parameters.put("vnp_Amount", "1");
        assertFalse(gateway.validSignature(parameters));
        parameters.put("vnp_SecureHash", "invalid");
        assertFalse(gateway.validSignature(parameters));
    }
}
