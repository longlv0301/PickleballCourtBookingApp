package project.group7.mock.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.response.BankCheckoutResponse;
import project.group7.mock.service.SePayService;
import project.group7.mock.service.SePaySynchronizer;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/payments/sepay")
public class SePayController {
    private final SePayService payments;
    private final SePaySynchronizer synchronizer;

    @GetMapping("/{reference}")
    public BankCheckoutResponse checkout(@PathVariable String reference, @AuthenticationPrincipal Jwt jwt) {
        return payments.checkout(reference, jwt.getSubject());
    }

    @PostMapping("/{reference}/sync")
    public BankCheckoutResponse synchronize(@PathVariable String reference, @AuthenticationPrincipal Jwt jwt) {
        payments.checkout(reference, jwt.getSubject()); // Ownership before any provider API request.
        synchronizer.refresh();
        return payments.checkout(reference, jwt.getSubject());
    }
}
