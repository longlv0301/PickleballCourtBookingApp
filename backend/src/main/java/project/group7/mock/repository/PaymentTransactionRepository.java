package project.group7.mock.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import project.group7.mock.entity.PaymentTransaction;
import project.group7.mock.entity.enums.PaymentStatus;

import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    Optional<PaymentTransaction> findByReference(String reference);
    Optional<PaymentTransaction> findByGatewayTransactionNo(String gatewayTransactionNo);
    Optional<PaymentTransaction> findFirstByBookingIdAndStatusOrderByIdDesc(Long bookingId, PaymentStatus status);
    boolean existsByBookingIdAndReferenceStartingWith(Long bookingId, String prefix);
    @Query("SELECT COUNT(p) > 0 FROM PaymentTransaction p WHERE p.booking.id = :bookingId AND p.reference NOT LIKE CONCAT(:prefix, '%')")
    boolean existsByBookingIdAndReferenceNotStartingWith(@Param("bookingId") Long bookingId, @Param("prefix") String prefix);
    boolean existsByReferenceStartingWithAndCreatedAtAfter(String prefix, java.time.OffsetDateTime after);

    @Query("SELECT p.booking.id FROM PaymentTransaction p WHERE p.reference = :reference")
    Optional<Long> findBookingIdByReference(@Param("reference") String reference);
}
