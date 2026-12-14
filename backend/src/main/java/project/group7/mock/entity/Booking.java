package project.group7.mock.entity;

import jakarta.persistence.*;
import lombok.*;
import project.group7.mock.entity.enums.BookingStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "bookings")
public class Booking extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_bookings_user"))
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "court_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_bookings_court"))
    private Court court;

    @Column(name = "booking_date", nullable = false)
    private LocalDate bookingDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "total_price", nullable = false, precision = 10, scale = 0)
    private BigDecimal totalPrice;

    @Column(name = "base_price_per_hour", precision = 10, scale = 0)
    private BigDecimal basePricePerHour;

    @Column(name = "original_price", precision = 10, scale = 0)
    private BigDecimal originalPrice;

    @Builder.Default
    @Column(name = "bulk_discount", nullable = false, precision = 10, scale = 0)
    private BigDecimal bulkDiscount = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "voucher_discount", nullable = false, precision = 10, scale = 0)
    private BigDecimal voucherDiscount = BigDecimal.ZERO;

    @Column(name = "voucher_code", length = 40)
    private String voucherCode;

    @Column(name = "loyalty_credited_at")
    private OffsetDateTime loyaltyCreditedAt;

    @Builder.Default
    @Column(name = "loyalty_earned_minutes", nullable = false)
    private long loyaltyEarnedMinutes = 0;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "note", length = 255)
    private String note;

    @Column(name = "decision_note", length = 255)
    private String decisionNote;

    @Column(name = "expires_at")
    private OffsetDateTime expiresAt;

    @Column(name = "paid_at")
    private OffsetDateTime paidAt;

    @Column(name = "payment_ref", length = 64, unique = true)
    private String paymentRef;

    @Column(name = "payment_review_required", nullable = false)
    private boolean paymentReviewRequired;
}

