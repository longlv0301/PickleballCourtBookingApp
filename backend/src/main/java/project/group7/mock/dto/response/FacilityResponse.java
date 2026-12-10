package project.group7.mock.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import project.group7.mock.entity.enums.FacilityStatus;

import java.time.LocalTime;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class FacilityResponse {
    private Long id;
    private Long ownerId;
    private String ownerFullName;
    private String name;
    private String address;
    private String district;
    private String city;
    private String phone;
    private LocalTime openTime;
    private LocalTime closeTime;
    private String description;
    private String imageUrl;
    private String mapLayout;
    private FacilityStatus status;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
