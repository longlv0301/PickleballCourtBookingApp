package project.group7.mock.entity;

import jakarta.persistence.*;
import lombok.*;
import project.group7.mock.entity.enums.FacilityStatus;

import java.time.LocalTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "facilities")
public class Facility extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false,
            foreignKey = @ForeignKey(name = "fk_facilities_owner"))
    private User owner;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "address", nullable = false, length = 255)
    private String address;

    @Column(name = "district", nullable = false, length = 100)
    private String district;

    @Column(name = "city", nullable = false, length = 100)
    private String city;

    @Column(name = "phone", length = 20)
    private String phone;

    @Builder.Default
    @Column(name = "open_time", nullable = false)
    private LocalTime openTime = LocalTime.of(6, 0);

    @Builder.Default
    @Column(name = "close_time", nullable = false)
    private LocalTime closeTime = LocalTime.of(23, 0);

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "map_layout", columnDefinition = "TEXT")
    private String mapLayout;

    @Column(name = "image_url", length = 255)
    private String imageUrl;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private FacilityStatus status = FacilityStatus.ACTIVE;
}

