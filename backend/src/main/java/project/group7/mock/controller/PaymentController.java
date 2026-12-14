package project.group7.mock.controller;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.response.VnpayIpnResponse;
import project.group7.mock.service.PaymentService;

import java.net.URI;
import java.util.Map;

@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/payments")
public class PaymentController {
    private final PaymentService paymentService;

    @GetMapping({"/vnpay/ipn", "/webhook"})
    public VnpayIpnResponse ipn(@RequestParam MultiValueMap<String, String> parameters, HttpServletRequest request) {
        if (hasDuplicates(parameters)) {
            log.warn("VNPAY IPN rejected: duplicate parameters");
            return new VnpayIpnResponse("97", "Duplicate parameters");
        }
        try {
            VnpayIpnResponse response = paymentService.processIpn(parameters.toSingleValueMap());
            log.info("VNPAY IPN received: method={}, referenceSuffix={}, result={}",
                    request.getMethod(), referenceSuffix(parameters.getFirst("vnp_TxnRef")), response.rspCode());
            return response;
        } catch (RuntimeException ex) {
            log.error("Could not process VNPAY IPN", ex);
            return new VnpayIpnResponse("99", "Please retry");
        }
    }

    @GetMapping("/vnpay/return")
    public ResponseEntity<Void> returnResult(@RequestParam MultiValueMap<String, String> parameters) {
        Map<String, String> values = hasDuplicates(parameters) ? Map.of() : parameters.toSingleValueMap();
        String destination = paymentService.returnRedirect(values);
        log.info("VNPAY browser return: referenceSuffix={}, destination={}",
                referenceSuffix(values.get("vnp_TxnRef")), destination);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(destination)).build();
    }

    private boolean hasDuplicates(MultiValueMap<String, String> parameters) {
        return parameters.values().stream().anyMatch(values -> values.size() != 1);
    }

    // Never log raw callback queries, checksums, merchant secrets or customer details.
    private String referenceSuffix(String reference) {
        if (reference == null || !reference.matches("[A-Za-z0-9]{1,100}")) return "unknown";
        return reference.substring(Math.max(0, reference.length() - 8));
    }
}
