package project.group7.mock.service.impl;

import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.CourtCreateRequest;
import project.group7.mock.dto.request.CourtUpdateRequest;
import project.group7.mock.dto.response.CourtResponse;
import project.group7.mock.entity.Court;
import project.group7.mock.entity.CourtType;
import project.group7.mock.entity.Facility;
import project.group7.mock.entity.enums.CourtStatus;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.repository.CourtRepository;
import project.group7.mock.repository.CourtTypeRepository;
import project.group7.mock.repository.FacilityRepository;
import project.group7.mock.repository.UserRepository;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class CourtServiceImpl implements project.group7.mock.service.CourtService {
    private final CourtRepository courtRepository;
    private final FacilityRepository facilityRepository;
    private final CourtTypeRepository courtTypeRepository;
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;

    @Transactional(readOnly = true)
    @Override
    public Page<CourtResponse> getAllCourts(Pageable pageable) {
        return courtRepository.findAll(pageable).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<CourtResponse> getCourtsByFacility(Long facilityId, Pageable pageable) {
        return courtRepository.findByFacilityId(facilityId, pageable).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<CourtResponse> searchCourts(Long facilityId, Long courtTypeId, BigDecimal minPrice,
                                            BigDecimal maxPrice, CourtStatus status, Pageable pageable) {
        return courtRepository.searchCourts(facilityId, courtTypeId, minPrice, maxPrice, status, pageable)
                .map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public CourtResponse getCourtById(Long id) {
        return mapToResponse(findCourtOrThrow(id));
    }

    @Transactional
    @Override
    public CourtResponse createCourt(CourtCreateRequest request, String currentUserEmail) {
        Facility facility = facilityRepository.findById(request.getFacilityId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy cơ sở với ID: " + request.getFacilityId()));

        verifyFacilityOwnershipOrAdmin(facility, currentUserEmail);

        CourtType courtType = courtTypeRepository.findById(request.getCourtTypeId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy loại sân với ID: " + request.getCourtTypeId()));

        String cleanName = request.getName().trim();
        if (courtRepository.existsByFacilityIdAndNameIgnoreCase(facility.getId(), cleanName)) {
            throw new IllegalArgumentException("Tên sân '" + cleanName + "' đã tồn tại trong cơ sở này");
        }

        Court court = modelMapper.map(request, Court.class);
        court.setId(null); // Tránh ModelMapper map nhầm facilityId/courtTypeId vào id
        court.setFacility(facility);
        court.setCourtType(courtType);
        court.setName(cleanName);
        court.setStatus(CourtStatus.ACTIVE);

        return mapToResponse(courtRepository.save(court));
    }

    @Transactional
    @Override
    public CourtResponse updateCourt(Long id, CourtUpdateRequest request, String currentUserEmail) {
        Court court = findCourtOrThrow(id);
        verifyFacilityOwnershipOrAdmin(court.getFacility(), currentUserEmail);

        CourtType courtType = courtTypeRepository.findById(request.getCourtTypeId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy loại sân với ID: " + request.getCourtTypeId()));

        String cleanName = request.getName().trim();
        if (courtRepository.existsByFacilityIdAndNameIgnoreCaseAndIdNot(court.getFacility().getId(), cleanName, id)) {
            throw new IllegalArgumentException("Tên sân '" + cleanName + "' đã tồn tại trong cơ sở này");
        }

        modelMapper.map(request, court);
        court.setId(id); // Bảo toàn ID gốc của Court
        court.setCourtType(courtType);
        court.setName(cleanName);

        return mapToResponse(courtRepository.save(court));
    }

    @Transactional
    @Override
    public void deleteCourt(Long id, String currentUserEmail) {
        Court court = findCourtOrThrow(id);
        verifyFacilityOwnershipOrAdmin(court.getFacility(), currentUserEmail);

        court.setStatus(CourtStatus.INACTIVE);
        courtRepository.save(court);
    }

    private Court findCourtOrThrow(Long id) {
        return courtRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sân với ID: " + id));
    }

    private void verifyFacilityOwnershipOrAdmin(Facility facility, String email) {
        var currentUser = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản: " + email));

        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isOwner = facility.getOwner() != null && facility.getOwner().getId().equals(currentUser.getId());
        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException("Bạn không có quyền quản lý sân của cơ sở này");
        }
    }

    private CourtResponse mapToResponse(Court court) {
        CourtResponse response = modelMapper.map(court, CourtResponse.class);
        if (court.getFacility() != null) {
            response.setFacilityId(court.getFacility().getId());
            response.setFacilityName(court.getFacility().getName());
        }
        if (court.getCourtType() != null) {
            response.setCourtTypeId(court.getCourtType().getId());
            response.setCourtTypeName(court.getCourtType().getName());
        }
        return response;
    }
}
