package project.group7.mock.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.dto.request.BookingDecisionRequest;
import project.group7.mock.dto.response.BookingResponse;
import project.group7.mock.service.BookingService;
import project.group7.mock.service.PaymentService;
import project.group7.mock.service.DiscountService;
import project.group7.mock.dto.response.DiscountQuote;
import project.group7.mock.dto.response.PaymentLinkResponse;
import jakarta.servlet.http.HttpServletRequest;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/bookings")
@RequiredArgsConstructor
public class BookingController {
    private final BookingService bookingService;
    private final PaymentService paymentService;
    private final DiscountService discounts;

    @PostMapping("/quote")
    @PreAuthorize("isAuthenticated()")
    public DiscountQuote quote(@Valid @RequestBody BookingCreateRequest request, @AuthenticationPrincipal Jwt jwt) {
        return discounts.preview(request, jwt.getSubject());
    }

    @PostMapping("/{id}/pay")
    @PreAuthorize("isAuthenticated()")
    public PaymentLinkResponse pay(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt,
                                   HttpServletRequest request) {
        return paymentService.createPayment(id, jwt.getSubject(), request.getRemoteAddr());
    }

    // GET /api/v1/bookings - Admin xem toàn bộ đơn đặt sân
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<BookingResponse>> getAllBookings(
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(bookingService.getAllBookings(pageable));
    }

    // GET /api/v1/bookings/me - Khách xem lịch sử đặt sân của mình
    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Page<BookingResponse>> getMyBookings(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(bookingService.getMyBookings(jwt.getSubject(), pageable));
    }

    // GET /api/v1/bookings/owner - Chủ sân xem các đơn đặt tại cơ sở của mình
    @GetMapping("/owner")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Page<BookingResponse>> getOwnerBookings(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(bookingService.getOwnerBookings(jwt.getSubject(), pageable));
    }

    // GET /api/v1/bookings/booked-slots?courtId=1&date=2026-12-15 (Public để khách xem giờ trống)
    @GetMapping("/booked-slots")
    public ResponseEntity<List<BookingResponse>> getBookedSlots(
            @RequestParam Long courtId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(bookingService.getBookedSlotsByCourtAndDate(courtId, date));
    }

    // GET /api/v1/bookings/{id}
    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BookingResponse> getBookingById(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(bookingService.getBookingById(id, jwt.getSubject()));
    }

    // POST /api/v1/bookings - Tạo đơn đặt sân mới
    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BookingResponse> createBooking(
            @Valid @RequestBody BookingCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.createBooking(request, jwt.getSubject()));
    }

    // Legacy endpoint: manual status changes are rejected; valid VNPAY IPN confirms payment.
    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<BookingResponse> updateBookingStatus(
            @PathVariable Long id,
            @Valid @RequestBody BookingDecisionRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(bookingService.updateBookingStatus(id, request, jwt.getSubject()));
    }

    // PATCH /api/v1/bookings/{id}/cancel - Khách tự hủy đơn của mình
    @PatchMapping("/{id}/cancel")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BookingResponse> cancelMyBooking(
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(bookingService.cancelMyBooking(id, reason, jwt.getSubject()));
    }
}
