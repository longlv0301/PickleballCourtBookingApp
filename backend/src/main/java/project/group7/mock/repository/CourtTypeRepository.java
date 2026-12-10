package project.group7.mock.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import project.group7.mock.entity.CourtType;

public interface CourtTypeRepository extends JpaRepository<CourtType, Long> {
    boolean existsByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
