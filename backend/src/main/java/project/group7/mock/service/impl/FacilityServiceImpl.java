package project.group7.mock.service.impl;

import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.FacilityCreateRequest;
import project.group7.mock.dto.request.FacilityUpdateRequest;
import project.group7.mock.dto.response.FacilityResponse;
import project.group7.mock.entity.Facility;
import project.group7.mock.entity.User;
import project.group7.mock.entity.enums.FacilityStatus;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.entity.enums.UserStatus;
import project.group7.mock.repository.FacilityRepository;
import project.group7.mock.repository.UserRepository;
import project.group7.mock.service.FacilityService;

import java.time.LocalTime;

@Service
@RequiredArgsConstructor
public class FacilityServiceImpl implements FacilityService {

    private final FacilityRepository facilityRepository;
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;

    @Transactional(readOnly = true)
    @Override
    public Page<FacilityResponse> getAllFacilities(Pageable pageable) {
        return facilityRepository.findAll(pageable)
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<FacilityResponse> searchFacilities(String keyword, String city, String district, FacilityStatus status, Pageable pageable) {
        return facilityRepository.searchFacilities(
                        normalizeText(keyword),
                        normalizeText(city),
                        normalizeText(district),
                        status,
                        pageable)
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<FacilityResponse> getFacilitiesByOwner(Long ownerId, Pageable pageable) {
        return facilityRepository.findByOwnerId(ownerId, pageable)
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<FacilityResponse> getMyFacilities(String email, Pageable pageable) {
        User currentUser = findUserByEmailOrThrow(email);
        return facilityRepository.findByOwnerId(currentUser.getId(), pageable)
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public FacilityResponse getFacilityById(Long id) {
        return mapToResponse(findFacilityOrThrow(id));
    }

    @Transactional
    @Override
    public FacilityResponse createFacility(FacilityCreateRequest request, String ownerEmail) {
        User owner = findUserByEmailOrThrow(ownerEmail);

        if (owner.getRole() != Role.OWNER && owner.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Chỉ tài khoản OWNER hoặc ADMIN mới có thể tạo cơ sở");
        }
        if (owner.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("Tài khoản hiện không hoạt động");
        }

        LocalTime openTime = request.getOpenTime() != null ? request.getOpenTime() : LocalTime.of(6, 0);
        LocalTime closeTime = request.getCloseTime() != null ? request.getCloseTime() : LocalTime.of(23, 0);
        validateOperatingHours(openTime, closeTime);

        if (facilityRepository.existsByNameIgnoreCaseAndAddressIgnoreCaseAndDistrictIgnoreCaseAndCityIgnoreCase(
                request.getName().trim(), request.getAddress().trim(), request.getDistrict().trim(), request.getCity().trim())) {
            throw new IllegalArgumentException("Cơ sở này đã tồn tại tại địa chỉ trên");
        }

        Facility facility = modelMapper.map(request, Facility.class);
        facility.setId(null);
        facility.setOwner(owner);
        facility.setOpenTime(openTime);
        facility.setCloseTime(closeTime);
        facility.setStatus(FacilityStatus.ACTIVE);

        return mapToResponse(facilityRepository.save(facility));
    }

    @Transactional
    @Override
    public FacilityResponse updateFacility(Long id, FacilityUpdateRequest request, String currentUserEmail) {
        validateOperatingHours(request.getOpenTime(), request.getCloseTime());

        Facility facility = findFacilityOrThrow(id);
        User currentUser = findUserByEmailOrThrow(currentUserEmail);
        verifyOwnershipOrAdmin(facility, currentUser);

        modelMapper.map(request, facility);
        return mapToResponse(facilityRepository.save(facility));
    }

    @Transactional
    @Override
    public void deleteFacility(Long id, String currentUserEmail) {
        Facility facility = findFacilityOrThrow(id);
        User currentUser = findUserByEmailOrThrow(currentUserEmail);
        verifyOwnershipOrAdmin(facility, currentUser);

        facility.setStatus(FacilityStatus.INACTIVE);
        facilityRepository.save(facility);
    }

    private User findUserByEmailOrThrow(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản với email: " + email));
    }

    private Facility findFacilityOrThrow(Long id) {
        return facilityRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy cơ sở với ID: " + id));
    }

    private void verifyOwnershipOrAdmin(Facility facility, User currentUser) {
        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isOwner = facility.getOwner() != null && facility.getOwner().getId().equals(currentUser.getId());
        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException("Bạn không có quyền chỉnh sửa hoặc xóa cơ sở này");
        }
    }

    private void validateOperatingHours(LocalTime openTime, LocalTime closeTime) {
        if (!openTime.isBefore(closeTime)) {
            throw new IllegalArgumentException("Giờ mở cửa phải trước giờ đóng cửa");
        }
    }

    private String normalizeText(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private FacilityResponse mapToResponse(Facility facility) {
        FacilityResponse response = modelMapper.map(facility, FacilityResponse.class);
        if (facility.getOwner() != null) {
            response.setOwnerId(facility.getOwner().getId());
            response.setOwnerFullName(facility.getOwner().getFullName());
        }
        return response;
    }
}
