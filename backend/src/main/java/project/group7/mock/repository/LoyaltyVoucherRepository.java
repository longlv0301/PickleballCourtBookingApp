package project.group7.mock.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.LoyaltyVoucher;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

public interface LoyaltyVoucherRepository extends JpaRepository<LoyaltyVoucher, Long> {
    List<LoyaltyVoucher> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<LoyaltyVoucher> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT v FROM LoyaltyVoucher v WHERE v.code = :code")
    Optional<LoyaltyVoucher> findByCodeForUpdate(@Param("code") String code);

    @Modifying
    @Query("""
            UPDATE LoyaltyVoucher v SET v.reservedBooking = NULL
            WHERE v.usedBooking IS NULL AND v.reservedBooking.id IN
                (SELECT b.id FROM Booking b WHERE b.status <> project.group7.mock.entity.enums.BookingStatus.PENDING OR b.expiresAt <= :now)
            """)
    int releaseInactiveReservations(@Param("now") OffsetDateTime now);
}
