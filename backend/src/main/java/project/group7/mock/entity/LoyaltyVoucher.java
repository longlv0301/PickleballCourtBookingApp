package project.group7.mock.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "loyalty_vouchers", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "milestone"}))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoyaltyVoucher extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40, updatable = false)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Column(nullable = false, updatable = false)
    private long milestone;

    @Column(name = "discount_percent", nullable = false, updatable = false)
    private int discountPercent;

    @Column(name = "max_discount", nullable = false, precision = 10, scale = 0, updatable = false)
    private BigDecimal maxDiscount;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private OffsetDateTime expiresAt;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reserved_booking_id", unique = true)
    private Booking reservedBooking;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "used_booking_id", unique = true)
    private Booking usedBooking;

    @Column(name = "used_at")
    private OffsetDateTime usedAt;
}
