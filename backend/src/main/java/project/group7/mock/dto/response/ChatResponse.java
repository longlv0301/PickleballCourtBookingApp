package project.group7.mock.dto.response;

import java.math.BigDecimal;
import java.util.List;

/** Suggested court details will be loaded by the backend from PostgreSQL, not trusted from model text. */
public record ChatResponse(String answer, List<CourtSuggestion> recommendedCourts) {
    public record CourtSuggestion(Long id, String name, String facilityName, String city,
                                  String courtType, BigDecimal pricePerHour) {}
}
