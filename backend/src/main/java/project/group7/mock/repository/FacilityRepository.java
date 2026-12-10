package project.group7.mock.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.Facility;
import project.group7.mock.entity.enums.FacilityStatus;

public interface FacilityRepository extends JpaRepository<Facility,Long> {
    Page<Facility> findByOwnerId(Long ownerId, Pageable pageable);

    Page<Facility> findByStatus(FacilityStatus status, Pageable pageable);

    boolean existsByNameIgnoreCaseAndAddressIgnoreCaseAndDistrictIgnoreCaseAndCityIgnoreCase(
            String name, String address, String district, String city);

    @Query("""
            SELECT f FROM Facility f
            WHERE (:keyword IS NULL OR LOWER(f.name) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(f.address) LIKE LOWER(CONCAT('%', :keyword, '%')))
              AND (:city IS NULL OR LOWER(f.city) = LOWER(:city))
              AND (:district IS NULL OR LOWER(f.district) = LOWER(:district))
              AND (:status IS NULL OR f.status = :status)
            """)
    Page<Facility> searchFacilities(
            @Param("keyword") String keyword,
            @Param("city") String city,
            @Param("district") String district,
            @Param("status") FacilityStatus status,
            Pageable pageable);
}
