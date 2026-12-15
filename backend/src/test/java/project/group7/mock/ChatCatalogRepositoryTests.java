package project.group7.mock;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.entity.*;
import project.group7.mock.entity.enums.*;
import project.group7.mock.repository.*;

import java.math.BigDecimal;
import java.util.UUID;
import java.util.List;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"booking.expiration.enabled=false", "loyalty.accrual.enabled=false"})
@Transactional
class ChatCatalogRepositoryTests {
    @Autowired CourtRepository courts;
    @Autowired FacilityRepository facilities;
    @Autowired CourtTypeRepository types;
    @Autowired UserRepository users;
    @Autowired jakarta.persistence.EntityManager entityManager;

    private Facility activeFacility;
    private Facility inactiveFacility;
    private CourtType type;

    @BeforeEach
    void createIsolatedFixtures() {
        var owner = users.save(User.builder().fullName("Chat catalog test owner")
                .email("chat-catalog-" + UUID.randomUUID() + "@example.test")
                .passwordHash("unused-catalog-test").role(Role.OWNER).build());
        type = types.save(CourtType.builder().name("Chat catalog " + UUID.randomUUID()).build());
        activeFacility = facilities.save(Facility.builder().owner(owner).name("Chat catalog active")
                .address("Public test address").district("Test district").city("Test city")
                .description("Public facility description").build());
        inactiveFacility = facilities.save(Facility.builder().owner(owner).name("Chat catalog inactive")
                .address("Public test address").district("Test district").city("Test city")
                .status(FacilityStatus.INACTIVE).build());
    }

    @Test
    void onlyActiveCourtsInActiveFacilitiesAreSelected() {
        var active = court("Active", activeFacility, CourtStatus.ACTIVE);
        var maintenance = court("Maintenance", activeFacility, CourtStatus.MAINTENANCE);
        var inactive = court("Inactive", activeFacility, CourtStatus.INACTIVE);
        var disabledFacility = court("Facility disabled", inactiveFacility, CourtStatus.ACTIVE);
        courts.flush();
        var ids = courts.findChatCatalog(PageRequest.of(0, 10000)).getContent().stream()
                .map(entry -> entry.id()).collect(Collectors.toSet());
        assertTrue(ids.contains(active.getId()));
        assertFalse(ids.contains(maintenance.getId()));
        assertFalse(ids.contains(inactive.getId()));
        assertFalse(ids.contains(disabledFacility.getId()));
        var refreshed = courts.findChatRecommendations(List.of(active.getId(), maintenance.getId(), inactive.getId(), disabledFacility.getId()));
        assertEquals(1, refreshed.size());
        assertEquals(active.getId(), refreshed.get(0).id());
    }

    @Test
    void projectionJoinsPublicFieldsAndRemainsUsableAfterPersistenceContextCloses() {
        var active = court("Public information", activeFacility, CourtStatus.ACTIVE);
        active.setDescription("Public court description");
        courts.flush();
        var result = courts.findChatCatalog(PageRequest.of(0, 10000)).getContent().stream()
                .filter(entry -> entry.id().equals(active.getId())).findFirst().orElseThrow();
        var expectedType = type.getName();
        var expectedFacilityId = activeFacility.getId();
        entityManager.clear();
        assertEquals("Public information", result.name());
        assertEquals("Chat catalog active", result.facilityName());
        assertEquals(expectedFacilityId, result.facilityId());
        assertEquals(expectedType, result.courtType());
        assertEquals("Public test address", result.address());
        assertEquals("Test district", result.district());
        assertEquals("Test city", result.city());
        assertEquals("Public court description", result.description());
        assertEquals("Public facility description", result.facilityDescription());
        assertEquals(0, new BigDecimal("180000").compareTo(result.pricePerHour()));
        assertNotNull(result.openTime());
        assertNotNull(result.closeTime());
    }

    @Test
    void sliceLimitsRowsAndSignalsThatMoreExist() {
        court("One", activeFacility, CourtStatus.ACTIVE);
        court("Two", activeFacility, CourtStatus.ACTIVE);
        court("Three", activeFacility, CourtStatus.ACTIVE);
        courts.flush();
        var slice = courts.findChatCatalog(PageRequest.of(0, 2));
        assertEquals(2, slice.getNumberOfElements());
        assertTrue(slice.hasNext());
        assertTrue(slice.getContent().get(0).id() < slice.getContent().get(1).id());
    }

    private Court court(String name, Facility facility, CourtStatus status) {
        return courts.save(Court.builder().facility(facility).courtType(type).name(name)
                .pricePerHour(new BigDecimal("180000")).status(status).build());
    }
}
