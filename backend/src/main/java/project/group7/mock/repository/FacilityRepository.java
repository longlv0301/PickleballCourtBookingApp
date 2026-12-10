package project.group7.mock.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import project.group7.mock.entity.Facility;

public interface FacilityRepository extends JpaRepository<Facility,Long> {
}
