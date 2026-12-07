package project.group7.mock.entity;

import jakarta.persistence.*;
import lombok.*;
import project.group7.mock.entity.enums.CourtStatus;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "courts")
public class Court extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "facility_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_courts_facility"))
    private Facility facility;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "court_type_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_courts_court_type"))
    private CourtType courtType;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "surface", length = 50)
    private String surface;

    @Column(name = "price_per_hour", nullable = false, precision = 10, scale = 0)
    private BigDecimal pricePerHour;

    @Column(name = "image_url", length = 255)
    private String imageUrl;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private CourtStatus status = CourtStatus.ACTIVE;
}
