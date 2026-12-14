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

    @Query("SELECT p.booking.id FROM PaymentTransaction p WHERE p.reference = :reference")
    Optional<Long> findBookingIdByReference(@Param("reference") String reference);
}
