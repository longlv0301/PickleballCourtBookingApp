package project.group7.mock;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.entity.Facility;
import project.group7.mock.entity.User;
import project.group7.mock.entity.enums.FacilityStatus;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.repository.CourtRepository;
import project.group7.mock.repository.FacilityRepository;
import project.group7.mock.repository.UserRepository;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {"booking.expiration.enabled=false", "loyalty.accrual.enabled=false"})
class MockApplicationTests {

	@Autowired
	private FacilityRepository facilityRepository;

	@Autowired
	private CourtRepository courtRepository;

	@Autowired
	private UserRepository userRepository;

	@Test
	void contextLoads() {
	}

	@Test
	@Transactional(readOnly = true)
	void searchWithNoFiltersWorksOnPostgres() {
		assertEquals(facilityRepository.count(), facilityRepository.searchFacilities(
				null, null, null, null, PageRequest.of(0, 1)).getTotalElements());
		assertEquals(courtRepository.count(), courtRepository.searchCourts(
				null, null, null, null, null, PageRequest.of(0, 1)).getTotalElements());
	}

	@Test
	@Transactional
	void facilitySearchSupportsOptionalCaseInsensitiveFilters() {
		String uniqueName = "PG Search " + UUID.randomUUID();
		User owner = userRepository.save(User.builder()
				.fullName("Postgres search owner")
				.email(UUID.randomUUID() + "@example.test")
				.passwordHash("test-only")
				.role(Role.OWNER)
				.build());
		Facility facility = facilityRepository.saveAndFlush(Facility.builder()
				.owner(owner).name(uniqueName).address("Test address")
				.city("Test City").district("Test District")
				.build());
		var results = facilityRepository.searchFacilities(
				uniqueName.toLowerCase(java.util.Locale.ROOT), "TEST CITY", null,
				FacilityStatus.ACTIVE, PageRequest.of(0, 10));
		assertEquals(1, results.getTotalElements());
		assertEquals(facility.getId(), results.getContent().get(0).getId());
		assertTrue(facilityRepository.searchFacilities(
				uniqueName, null, "TEST DISTRICT", null, PageRequest.of(0, 10)).hasContent());
		assertEquals(0, facilityRepository.searchFacilities(
				uniqueName, "different city", null, null, PageRequest.of(0, 10)).getTotalElements());
	}

}
