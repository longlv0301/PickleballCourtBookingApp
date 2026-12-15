package project.group7.mock.dto.chat;

import java.math.BigDecimal;
import java.time.LocalTime;

/** Public catalog data only; never include owner/user entities or booking/payment information. */
public record ChatCourtInfo(Long id, Long facilityId, String name, String facilityName,
                            String address, String district, String city, String courtType,
                            String surface, String description, String facilityDescription,
                            BigDecimal pricePerHour, LocalTime openTime, LocalTime closeTime) {}
