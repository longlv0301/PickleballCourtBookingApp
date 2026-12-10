package project.group7.mock.service.impl;

import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.BookingCreateRequest;
import project.group7.mock.dto.request.BookingDecisionRequest;
import project.group7.mock.dto.response.BookingResponse;
import project.group7.mock.entity.Booking;
import project.group7.mock.entity.Court;
import project.group7.mock.entity.Facility;
import project.group7.mock.entity.User;
import project.group7.mock.entity.enums.*;
import project.group7.mock.repository.BookingRepository;
import project.group7.mock.repository.CourtRepository;
import project.group7.mock.repository.UserRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BookingServiceImpl implements project.group7.mock.service.BookingService {
    private final BookingRepository bookingRepository;
    private final CourtRepository courtRepository;
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;

    // Các trạng thái đang chiếm khung giờ sân
    private static final List<BookingStatus> OCCUPIED_STATUSES = List.of(
            BookingStatus.PENDING,
            BookingStatus.APPROVED
    );

    @Transactional(readOnly = true)
    @Override
    public Page<BookingResponse> getAllBookings(Pageable pageable) {
        return bookingRepository.findAll(pageable).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<BookingResponse> getMyBookings(String userEmail, Pageable pageable) {
        var user = findUserByEmailOrThrow(userEmail);
        return bookingRepository.findByUserId(user.getId(), pageable).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<BookingResponse> getOwnerBookings(String ownerEmail, Pageable pageable) {
        var owner = findUserByEmailOrThrow(ownerEmail);
        return bookingRepository.findByCourtFacilityOwnerId(owner.getId(), pageable).map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    @Override
    public List<BookingResponse> getBookedSlotsByCourtAndDate(Long courtId, LocalDate date) {
        return bookingRepository.findByCourtIdAndBookingDateAndStatusIn(courtId, date, OCCUPIED_STATUSES)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public BookingResponse getBookingById(Long id, String currentUserEmail) {
        var booking = findBookingOrThrow(id);
        var currentUser = findUserByEmailOrThrow(currentUserEmail);

        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isBooker = booking.getUser().getId().equals(currentUser.getId());
        boolean isFacilityOwner = booking.getCourt().getFacility().getOwner().getId().equals(currentUser.getId());

        if (!isAdmin && !isBooker && !isFacilityOwner) {
            throw new AccessDeniedException("Bạn không có quyền xem đơn đặt sân này");
        }
        return mapToResponse(booking);
    }

    @Transactional
    @Override
    public BookingResponse createBooking(BookingCreateRequest request, String userEmail) {
        var user = findUserByEmailOrThrow(userEmail);
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("Tài khoản của bạn hiện không hoạt động");
        }

        Court court = courtRepository.findById(request.getCourtId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sân với ID: " + request.getCourtId()));

        Facility facility = court.getFacility();

        // Kiểm tra trạng thái hoạt động của Sân và Cơ sở
        if (facility.getStatus() != FacilityStatus.ACTIVE || court.getStatus() != CourtStatus.ACTIVE) {
            throw new IllegalArgumentException("Sân hoặc cơ sở hiện đang tạm ngưng hoạt động");
        }

        // Kiểm tra khung giờ hợp lệ
        LocalTime startTime = request.getStartTime();
        LocalTime endTime = request.getEndTime();
        if (!startTime.isBefore(endTime)) {
            throw new IllegalArgumentException("Giờ bắt đầu phải trước giờ kết thúc");
        }

        long minutes = Duration.between(startTime, endTime).toMinutes();
        if (minutes < 30) {
            throw new IllegalArgumentException("Thời lượng đặt sân tối thiểu là 30 phút");
        }

        if (request.getBookingDate().isEqual(LocalDate.now()) && !startTime.isAfter(LocalTime.now())) {
            throw new IllegalArgumentException("Giờ bắt đầu phải lớn hơn thời gian hiện tại");
        }

        // Kiểm tra nằm trong giờ mở/đóng cửa của cơ sở
        if (startTime.isBefore(facility.getOpenTime()) || endTime.isAfter(facility.getCloseTime())) {
            throw new IllegalArgumentException(String.format(
                    "Khung giờ đặt phải nằm trong giờ hoạt động của cơ sở (%s - %s)",
                    facility.getOpenTime(), facility.getCloseTime()));
        }

        // Kiểm tra trùng lịch đặt sân
        boolean isOverlapping = bookingRepository.existsOverlappingBooking(
                court.getId(), request.getBookingDate(), startTime, endTime, OCCUPIED_STATUSES);
        if (isOverlapping) {
            throw new IllegalArgumentException("Khung giờ này đã có người đặt, vui lòng chọn khung giờ khác");
        }

        // Tự động tính tổng tiền = pricePerHour * (số phút / 60), làm tròn theo DECIMAL(10,0)
        BigDecimal totalPrice = court.getPricePerHour()
                .multiply(BigDecimal.valueOf(minutes))
                .divide(BigDecimal.valueOf(60), 0, RoundingMode.HALF_UP);

        Booking booking = Booking.builder()
                .user(user)
                .court(court)
                .bookingDate(request.getBookingDate())
                .startTime(startTime)
                .endTime(endTime)
                .totalPrice(totalPrice)
                .status(BookingStatus.PENDING)
                .note(request.getNote() != null ? request.getNote().trim() : null)
                .build();

        return mapToResponse(bookingRepository.save(booking));
    }

    @Transactional
    @Override
    public BookingResponse updateBookingStatus(Long id, BookingDecisionRequest request, String currentUserEmail) {
        Booking booking = findBookingOrThrow(id);
        User currentUser = findUserByEmailOrThrow(currentUserEmail);

        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isOwner = booking.getCourt().getFacility().getOwner().getId().equals(currentUser.getId());
        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException("Chỉ chủ cơ sở hoặc quản trị viên mới có quyền duyệt đơn này");
        }

        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.REJECTED) {
            throw new IllegalArgumentException("Không thể cập nhật trạng thái cho đơn đã hủy hoặc đã từ chối");
        }

        booking.setStatus(request.getStatus());
        if (request.getDecisionNote() != null && !request.getDecisionNote().isBlank()) {
            booking.setDecisionNote(request.getDecisionNote().trim());
        }

        return mapToResponse(bookingRepository.save(booking));
    }

    @Transactional
    @Override
    public BookingResponse cancelMyBooking(Long id, String reason, String userEmail) {
        Booking booking = findBookingOrThrow(id);
        User currentUser = findUserByEmailOrThrow(userEmail);

        if (!booking.getUser().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Bạn chỉ có thể hủy đơn đặt sân của chính mình");
        }

        if (booking.getStatus() != BookingStatus.PENDING && booking.getStatus() != BookingStatus.APPROVED) {
            throw new IllegalArgumentException("Chỉ có thể hủy đơn đang ở trạng thái PENDING hoặc CONFIRMED");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setDecisionNote(reason != null && !reason.isBlank()
                ? "Khách hủy: " + reason.trim()
                : "Khách hàng tự hủy đơn");

        return mapToResponse(bookingRepository.save(booking));
    }

    private Booking findBookingOrThrow(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn đặt sân với ID: " + id));
    }

    private User findUserByEmailOrThrow(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản với email: " + email));
    }

    private BookingResponse mapToResponse(Booking booking) {
        BookingResponse response = modelMapper.map(booking, BookingResponse.class);
        if (booking.getUser() != null) {
            response.setUserId(booking.getUser().getId());
            response.setUserFullName(booking.getUser().getFullName());
            response.setUserPhone(booking.getUser().getPhone());
        }
        if (booking.getCourt() != null) {
            response.setCourtId(booking.getCourt().getId());
            response.setCourtName(booking.getCourt().getName());
            if (booking.getCourt().getFacility() != null) {
                response.setFacilityId(booking.getCourt().getFacility().getId());
                response.setFacilityName(booking.getCourt().getFacility().getName());
            }
        }
        return response;
    }

}
