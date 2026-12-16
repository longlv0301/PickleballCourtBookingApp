package project.group7.mock;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import project.group7.mock.config.SePayProperties;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.service.SePayClient;

import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class SePayClientTests {
    private final SePayProperties properties = new SePayProperties(true, "TEST-ONLY-TOKEN",
            "11111111-1111-4111-8111-111111111111", "1234567890", "TEST", "http://localhost:5173/payment/bank");

    @Test void requestsOnlyReceivingAccountAndParsesV2Receipt() {
        var builder = RestClient.builder().baseUrl("https://userapi.sepay.vn/v2");
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(request -> {
            assertEquals("Bearer TEST-ONLY-TOKEN", request.getHeaders().getFirst("Authorization"));
            assertTrue(request.getURI().toString().contains("bank_account_id=11111111-1111-4111-8111-111111111111"));
            assertTrue(request.getURI().toString().contains("transfer_type=in"));
            assertFalse(request.getURI().toString().contains("TEST-ONLY-TOKEN"));
        }).andRespond(withSuccess("""
            {"status":"success","data":[{"id":"tx_ExampleProviderReceipt123",
             "bank_account_id":"11111111-1111-4111-8111-111111111111","account_number":"1234567890",
             "amount_in":150000,"amount_out":0,"transaction_date":"2026-12-16 23:00:00",
             "transaction_content":"SP1234567890ABCDEF12345678","transfer_type":"in"}],
             "meta":{"pagination":{"last_page":1}}}
            """, MediaType.APPLICATION_JSON));
        var receipts = new SePayClient(properties, builder.build()).recentTransfers(OffsetDateTime.parse("2026-12-16T23:01:00+07:00"));
        assertEquals(1, receipts.size());
        assertEquals("tx_ExampleProviderReceipt123", receipts.get(0).id());
        assertEquals(OffsetDateTime.parse("2026-12-16T23:00:00+07:00"), receipts.get(0).paidAt());
        server.verify();
    }

    @Test void providerAuthenticationFailureDoesNotExposeResponseOrToken() {
        var builder = RestClient.builder().baseUrl("https://userapi.sepay.vn/v2");
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(request -> {}).andRespond(withUnauthorizedRequest().body("PRIVATE BANK DATA TEST-ONLY-TOKEN"));
        var error = assertThrows(BusinessException.class, () -> new SePayClient(properties, builder.build()).recentTransfers(OffsetDateTime.now()));
        assertEquals("SEPAY_UNAVAILABLE", error.getCode());
        assertFalse(error.getMessage().contains("TOKEN"));
        assertNull(error.getCause());
    }

    @Test void malformedProviderResponseCannotBeTreatedAsConfirmed() {
        var builder = RestClient.builder().baseUrl("https://userapi.sepay.vn/v2");
        var server = MockRestServiceServer.bindTo(builder).build();
        server.expect(request -> {}).andRespond(withSuccess("{\"status\":\"success\",\"data\":[]}", MediaType.APPLICATION_JSON));
        assertThrows(BusinessException.class, () -> new SePayClient(properties, builder.build()).recentTransfers(OffsetDateTime.now()));
    }
}
