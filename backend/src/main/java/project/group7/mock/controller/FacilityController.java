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
import project.group7.mock.dto.request.FacilityCreateRequest;
import project.group7.mock.dto.request.FacilityUpdateRequest;
import project.group7.mock.dto.response.FacilityResponse;
import project.group7.mock.entity.enums.FacilityStatus;
import project.group7.mock.service.FacilityService;

@RestController
@RequestMapping("/api/v1/facilities")
@RequiredArgsConstructor
public class FacilityController {

    private final FacilityService facilityService;

    // GET /api/v1/facilities?page=0&size=10&sort=id,desc
    @GetMapping
    public ResponseEntity<Page<FacilityResponse>> getAllFacilities(
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(facilityService.getAllFacilities(pageable));
    }

    // GET /api/v1/facilities/search?keyword=...&city=...&district=...&status=ACTIVE
    @GetMapping("/search")
    public ResponseEntity<Page<FacilityResponse>> searchFacilities(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String district,
            @RequestParam(required = false) FacilityStatus status,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(facilityService.searchFacilities(keyword, city, district, status, pageable));
    }

    // GET /api/v1/facilities/me - Lấy danh sách cơ sở của OWNER đang đăng nhập
    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Page<FacilityResponse>> getMyFacilities(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(facilityService.getMyFacilities(jwt.getSubject(), pageable));
    }

    // GET /api/v1/facilities/owner/{ownerId}
    @GetMapping("/owner/{ownerId}")
    public ResponseEntity<Page<FacilityResponse>> getFacilitiesByOwner(
            @PathVariable Long ownerId,
            @PageableDefault(page = 0, size = 10, sort = "id", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(facilityService.getFacilitiesByOwner(ownerId, pageable));
    }

    // GET /api/v1/facilities/{id}
    @GetMapping("/{id}")
    public ResponseEntity<FacilityResponse> getFacilityById(@PathVariable Long id) {
        return ResponseEntity.ok(facilityService.getFacilityById(id));
    }

    // POST /api/v1/facilities - Tự động gán owner từ JWT Token
    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<FacilityResponse> createFacility(
            @Valid @RequestBody FacilityCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(facilityService.createFacility(request, jwt.getSubject()));
    }

    // PUT /api/v1/facilities/{id}
    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<FacilityResponse> updateFacility(
            @PathVariable Long id,
            @Valid @RequestBody FacilityUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(facilityService.updateFacility(id, request, jwt.getSubject()));
    }

    // DELETE /api/v1/facilities/{id}
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<Void> deleteFacility(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        facilityService.deleteFacility(id, jwt.getSubject());
        return ResponseEntity.noContent().build();
    }
}
