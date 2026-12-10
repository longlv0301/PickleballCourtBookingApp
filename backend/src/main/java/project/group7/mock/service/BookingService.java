package project.group7.mock.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.dto.request.BookingDecisionRequest;
import project.group7.mock.dto.response.BookingResponse;

import java.time.LocalDate;
import java.util.List;

public interface BookingService {
    @Transactional(readOnly = true)
    Page<BookingResponse> getAllBookings(Pageable pageable);

    @Transactional(readOnly = true)
    Page<BookingResponse> getMyBookings(String userEmail, Pageable pageable);

    @Transactional(readOnly = true)
    Page<BookingResponse> getOwnerBookings(String ownerEmail, Pageable pageable);

    @Transactional(readOnly = true)
    List<BookingResponse> getBookedSlotsByCourtAndDate(Long courtId, LocalDate date);

    @Transactional(readOnly = true)
    BookingResponse getBookingById(Long id, String currentUserEmail);

    @Transactional
    BookingResponse createBooking(BookingCreateRequest request, String userEmail);

    @Transactional
    BookingResponse updateBookingStatus(Long id, BookingDecisionRequest request, String currentUserEmail);

    @Transactional
    BookingResponse cancelMyBooking(Long id, String reason, String userEmail);
}
