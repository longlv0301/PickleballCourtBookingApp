package project.group7.mock.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.request.CourtCreateRequest;
import project.group7.mock.dto.request.CourtUpdateRequest;
import project.group7.mock.dto.response.CourtResponse;
import project.group7.mock.entity.enums.CourtStatus;
import project.group7.mock.service.CourtService;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1/courts")
@RequiredArgsConstructor
public class CourtController {
    private final CourtService courtService;

    @GetMapping
    public ResponseEntity<Page<CourtResponse>> getAllCourts(
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(courtService.getAllCourts(pageable));
    }

    @GetMapping("/facility/{facilityId}")
    public ResponseEntity<Page<CourtResponse>> getCourtsByFacility(
            @PathVariable Long facilityId,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(courtService.getCourtsByFacility(facilityId, pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<CourtResponse>> searchCourts(
            @RequestParam(required = false) Long facilityId,
            @RequestParam(required = false) Long courtTypeId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) CourtStatus status,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(courtService.searchCourts(facilityId, courtTypeId, minPrice, maxPrice, status, pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CourtResponse> getCourtById(@PathVariable Long id) {
        return ResponseEntity.ok(courtService.getCourtById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<CourtResponse> createCourt(
            @Valid @RequestBody CourtCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(courtService.createCourt(request, jwt.getSubject()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<CourtResponse> updateCourt(
            @PathVariable Long id,
            @Valid @RequestBody CourtUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(courtService.updateCourt(id, request, jwt.getSubject()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Void> deleteCourt(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        courtService.deleteCourt(id, jwt.getSubject());
        return ResponseEntity.noContent().build();
    }
}
