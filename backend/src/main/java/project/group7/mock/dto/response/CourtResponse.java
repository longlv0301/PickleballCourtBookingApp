package project.group7.mock.dto.response;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import project.group7.mock.entity.enums.CourtStatus;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CourtResponse {
    private Long id;
    private Long facilityId;
    private String facilityName;
    private Long courtTypeId;
    private String courtTypeName;
    private String name;
    private String description;
    private String surface;
    private BigDecimal pricePerHour;
    private String imageUrl;
    private CourtStatus status;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
