package project.group7.mock.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.Booking;
import project.group7.mock.entity.enums.BookingStatus;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface BookingRepository extends JpaRepository<Booking, Long> {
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
              AND b.status IN :activeStatuses
              AND b.startTime < :endTime
              AND b.endTime > :startTime
            """)
    boolean existsOverlappingBooking(
            @Param("courtId") Long courtId,
            @Param("bookingDate") LocalDate bookingDate,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime,
            @Param("activeStatuses") List<BookingStatus> activeStatuses);

}
