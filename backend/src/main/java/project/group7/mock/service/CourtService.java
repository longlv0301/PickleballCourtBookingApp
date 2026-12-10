package project.group7.mock.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.CourtCreateRequest;
import project.group7.mock.dto.request.CourtUpdateRequest;
import project.group7.mock.dto.response.CourtResponse;
import project.group7.mock.entity.enums.CourtStatus;

import java.math.BigDecimal;

public interface CourtService {
    @Transactional(readOnly = true)
    Page<CourtResponse> getAllCourts(Pageable pageable);

    @Transactional(readOnly = true)
    Page<CourtResponse> getCourtsByFacility(Long facilityId, Pageable pageable);

    @Transactional(readOnly = true)
    Page<CourtResponse> searchCourts(Long facilityId, Long courtTypeId, BigDecimal minPrice,
                                     BigDecimal maxPrice, CourtStatus status, Pageable pageable);

    @Transactional(readOnly = true)
    CourtResponse getCourtById(Long id);

    @Transactional
    CourtResponse createCourt(CourtCreateRequest request, String currentUserEmail);

    @Transactional
    CourtResponse updateCourt(Long id, CourtUpdateRequest request, String currentUserEmail);

    @Transactional
    void deleteCourt(Long id, String currentUserEmail);
}
