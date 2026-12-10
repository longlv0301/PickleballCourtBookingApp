package project.group7.mock.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import project.group7.mock.dto.request.CourtTypeRequest;
import project.group7.mock.dto.response.CourtTypeResponse;
import project.group7.mock.service.CourtTypeService;

import java.util.List;

@RestController
@RequestMapping("/api/v1/court-types")
@RequiredArgsConstructor
public class CourtTypeController {
    private final CourtTypeService courtTypeService;

    @GetMapping
    public ResponseEntity<List<CourtTypeResponse>> getAllCourtTypes() {
        return ResponseEntity.ok(courtTypeService.getAllCourtTypes());
    }

    @GetMapping("/{id}")
    public ResponseEntity<CourtTypeResponse> getCourtTypeById(@PathVariable Long id) {
        return ResponseEntity.ok(courtTypeService.getCourtTypeById(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CourtTypeResponse> createCourtType(@Valid @RequestBody CourtTypeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(courtTypeService.createCourtType(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CourtTypeResponse> updateCourtType(
            @PathVariable Long id,
            @Valid @RequestBody CourtTypeRequest request) {
        return ResponseEntity.ok(courtTypeService.updateCourtType(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteCourtType(@PathVariable Long id) {
        courtTypeService.deleteCourtType(id);
        return ResponseEntity.noContent().build();
    }
}
