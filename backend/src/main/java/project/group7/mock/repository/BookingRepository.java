package project.group7.mock.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.Booking;
import project.group7.mock.entity.enums.BookingStatus;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT b FROM Booking b WHERE b.user.id = :userId
            AND b.status = project.group7.mock.entity.enums.BookingStatus.APPROVED
            AND b.paidAt IS NOT NULL AND b.loyaltyCreditedAt IS NULL
            AND (b.bookingDate < :today OR (b.bookingDate = :today AND b.endTime <= :time))
            ORDER BY b.id
            """)
    List<Booking> findUncreditedCompletedForUpdate(@Param("userId") Long userId, @Param("today") LocalDate today,
                                                 @Param("time") LocalTime time);

    @Query("""
            SELECT DISTINCT b.user.id FROM Booking b
            WHERE b.status = project.group7.mock.entity.enums.BookingStatus.APPROVED
            AND b.paidAt IS NOT NULL AND b.loyaltyCreditedAt IS NULL
            AND (b.bookingDate < :today OR (b.bookingDate = :today AND b.endTime <= :time))
            """)
    List<Long> findUsersWithUncreditedCompleted(@Param("today") LocalDate today, @Param("time") LocalTime time);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Booking b WHERE b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT COUNT(b) FROM Booking b WHERE b.user.id = :userId AND b.status = project.group7.mock.entity.enums.BookingStatus.PENDING AND b.expiresAt > :now")
    long countLivePending(@Param("userId") Long userId, @Param("now") OffsetDateTime now);

    @Modifying
    @Query("UPDATE Booking b SET b.status = project.group7.mock.entity.enums.BookingStatus.EXPIRED, b.updatedAt = :now WHERE b.status = project.group7.mock.entity.enums.BookingStatus.PENDING AND b.expiresAt <= :now")
    int expirePending(@Param("now") OffsetDateTime now);

    @Query("""
            SELECT b FROM Booking b WHERE b.court.id = :courtId AND b.bookingDate = :date
            AND (b.status = project.group7.mock.entity.enums.BookingStatus.APPROVED
                 OR (b.status = project.group7.mock.entity.enums.BookingStatus.PENDING AND b.expiresAt > :now))
            """)
    List<Booking> findOccupiedSlots(@Param("courtId") Long courtId, @Param("date") LocalDate date,
                                    @Param("now") OffsetDateTime now);
    // Lấy lịch sử đặt sân của 1 user
    Page<Booking> findByUserId(Long userId, Pageable pageable);

    // Lấy danh sách đơn đặt thuộc các cơ sở của 1 chủ sân (OWNER)
    Page<Booking> findByCourtFacilityOwnerId(Long ownerId, Pageable pageable);

    // Lấy danh sách đơn đặt theo sân và ngày (để frontend hiển thị khung giờ đã có người đặt)
    List<Booking> findByCourtIdAndBookingDateAndStatusIn(
            Long courtId, LocalDate bookingDate, List<BookingStatus> statuses);

    // Kiểm tra trùng khung giờ (Overlap: existing.startTime < new.endTime AND existing.endTime > new.startTime)
    @Query("""
            SELECT COUNT(b) > 0 FROM Booking b
            WHERE b.court.id = :courtId
              AND b.bookingDate = :bookingDate
              AND (b.status = project.group7.mock.entity.enums.BookingStatus.APPROVED
                   OR (b.status = project.group7.mock.entity.enums.BookingStatus.PENDING AND b.expiresAt > :now))
              AND b.startTime < :endTime
              AND b.endTime > :startTime
            """)
    boolean existsOverlappingBooking(
            @Param("courtId") Long courtId,
            @Param("bookingDate") LocalDate bookingDate,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("now") OffsetDateTime now);

}
