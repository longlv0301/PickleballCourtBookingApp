package project.group7.mock.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.response.LoyaltyAccountResponse;
import project.group7.mock.service.LoyaltyService;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/discounts")
public class DiscountController {
    private final LoyaltyService loyalty;

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public LoyaltyAccountResponse account(@AuthenticationPrincipal Jwt jwt) {
        return loyalty.account(jwt.getSubject());
    }
}
