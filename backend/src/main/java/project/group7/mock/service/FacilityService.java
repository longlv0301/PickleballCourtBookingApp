package project.group7.mock.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import project.group7.mock.dto.request.FacilityCreateRequest;
import project.group7.mock.dto.request.FacilityUpdateRequest;
import project.group7.mock.dto.response.FacilityResponse;
import project.group7.mock.entity.enums.FacilityStatus;

public interface FacilityService {

    Page<FacilityResponse> getAllFacilities(Pageable pageable);

    Page<FacilityResponse> searchFacilities(String keyword, String city, String district, FacilityStatus status, Pageable pageable);

    Page<FacilityResponse> getFacilitiesByOwner(Long ownerId, Pageable pageable);

    Page<FacilityResponse> getMyFacilities(String email, Pageable pageable);

    FacilityResponse getFacilityById(Long id);

    FacilityResponse createFacility(FacilityCreateRequest request, String ownerEmail);

    FacilityResponse updateFacility(Long id, FacilityUpdateRequest request, String currentUserEmail);

    void deleteFacility(Long id, String currentUserEmail);
}
