package project.group7.mock.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import project.group7.mock.entity.Booking;

public interface BookingRepository extends JpaRepository<Booking, Long> {
}
