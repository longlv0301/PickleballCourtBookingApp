package project.group7.mock.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.Court;
import project.group7.mock.entity.enums.CourtStatus;
import project.group7.mock.dto.chat.ChatCourtInfo;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.List;

public interface CourtRepository extends JpaRepository<Court, Long> {
    String CHAT_CATALOG_QUERY = """
            SELECT new project.group7.mock.dto.chat.ChatCourtInfo(
                c.id, f.id, c.name, f.name, f.address, f.district, f.city, t.name,
                c.surface, c.description, f.description, c.pricePerHour, f.openTime, f.closeTime)
            FROM Court c
            JOIN c.facility f
            JOIN c.courtType t
            WHERE c.status = project.group7.mock.entity.enums.CourtStatus.ACTIVE
              AND f.status = project.group7.mock.entity.enums.FacilityStatus.ACTIVE
            """;

    @Query(CHAT_CATALOG_QUERY + " ORDER BY c.id")
    Slice<ChatCourtInfo> findChatCatalog(Pageable pageable);

    @Query(CHAT_CATALOG_QUERY + " AND c.id IN :ids")
    List<ChatCourtInfo> findChatRecommendations(@Param("ids") List<Long> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Court c WHERE c.id = :id")
    Optional<Court> findByIdForUpdate(@Param("id") Long id);
    Page<Court> findByFacilityId(Long facilityId, Pageable pageable);

    boolean existsByFacilityIdAndNameIgnoreCase(Long facilityId, String name);

    boolean existsByFacilityIdAndNameIgnoreCaseAndIdNot(Long facilityId, String name, Long id);

    @Query("""
            SELECT c FROM Court c
            WHERE (:facilityId IS NULL OR c.facility.id = :facilityId)
              AND (:courtTypeId IS NULL OR c.courtType.id = :courtTypeId)
              AND (:minPrice IS NULL OR c.pricePerHour >= :minPrice)
              AND (:maxPrice IS NULL OR c.pricePerHour <= :maxPrice)
              AND (:status IS NULL OR c.status = :status)
            """)
    Page<Court> searchCourts(
            @Param("facilityId") Long facilityId,
            @Param("courtTypeId") Long courtTypeId,
            @Param("minPrice") BigDecimal minPrice,
            @Param("maxPrice") BigDecimal maxPrice,
            @Param("status") CourtStatus status,
            Pageable pageable);
}
