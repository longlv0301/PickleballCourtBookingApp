package project.group7.mock.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import project.group7.mock.entity.Court;

public interface CourtRepository extends JpaRepository<Court, Long> {
}
