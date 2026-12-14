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
import project.group7.mock.config.BookingProperties;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.service.PaymentService;
import project.group7.mock.service.DiscountService;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BookingServiceImpl implements project.group7.mock.service.BookingService {
    private final BookingRepository bookingRepository;
    private final CourtRepository courtRepository;
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;
    private final Clock clock;
    private final BookingProperties bookingProperties;
    private final DiscountService discounts;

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
        return bookingRepository.findOccupiedSlots(courtId, date, OffsetDateTime.now(clock))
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
        var user = userRepository.findByEmailForUpdate(userEmail.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("Tài khoản của bạn hiện không hoạt động");
        }

        Court court = courtRepository.findByIdForUpdate(request.getCourtId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sân với ID: " + request.getCourtId()));
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (bookingRepository.countLivePending(user.getId(), now) >= 2) {
            throw BusinessException.conflict("TOO_MANY_PENDING", "Bạn chỉ được có tối đa 2 đơn đang chờ thanh toán.");
        }

        Facility facility = court.getFacility();

        // Kiểm tra trạng thái hoạt động của Sân và Cơ sở
        if (facility.getStatus() != FacilityStatus.ACTIVE || court.getStatus() != CourtStatus.ACTIVE) {
            throw BusinessException.conflict("COURT_NOT_BOOKABLE", "Sân hoặc cơ sở hiện đang tạm ngưng hoạt động");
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

        OffsetDateTime startsAt = request.getBookingDate().atTime(startTime)
                .atZone(bookingProperties.timeZone()).toOffsetDateTime();
        if (!startsAt.isAfter(now)) throw new IllegalArgumentException("Giờ bắt đầu phải lớn hơn thời gian hiện tại");

        // Kiểm tra nằm trong giờ mở/đóng cửa của cơ sở
        if (startTime.isBefore(facility.getOpenTime()) || endTime.isAfter(facility.getCloseTime())) {
            throw new IllegalArgumentException(String.format(
                    "Khung giờ đặt phải nằm trong giờ hoạt động của cơ sở (%s - %s)",
                    facility.getOpenTime(), facility.getCloseTime()));
        }

        // Kiểm tra trùng lịch đặt sân
        boolean isOverlapping = bookingRepository.existsOverlappingBooking(
                court.getId(), request.getBookingDate(), startTime, endTime, now);
        if (isOverlapping) {
            throw BusinessException.conflict("BOOKING_OVERLAP", "Khung giờ này đã có người đặt, vui lòng chọn khung giờ khác");
        }

        var quote = discounts.calculate(court, user, minutes, request.getVoucherCode(), now, true);
        OffsetDateTime expiresAt = now.plus(bookingProperties.holdDuration()).isBefore(startsAt)
                ? now.plus(bookingProperties.holdDuration()) : startsAt;
        if (quote.voucherExpiresAt() != null && quote.voucherExpiresAt().isBefore(expiresAt)) expiresAt = quote.voucherExpiresAt();

        Booking booking = Booking.builder()
                .user(user)
                .court(court)
                .bookingDate(request.getBookingDate())
                .startTime(startTime)
                .endTime(endTime)
                .basePricePerHour(quote.basePricePerHour()).originalPrice(quote.originalPrice())
                .bulkDiscount(quote.bulkDiscount()).voucherDiscount(quote.voucherDiscount())
                .voucherCode(quote.voucherCode()).totalPrice(quote.totalPrice())
                .status(BookingStatus.PENDING)
                .expiresAt(expiresAt)
                .note(request.getNote() != null ? request.getNote().trim() : null)
                .build();

        bookingRepository.saveAndFlush(booking);
        discounts.reserveVoucher(booking);
        return mapToResponse(booking);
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

        throw BusinessException.conflict("INVALID_BOOKING_STATE",
                "Đơn đặt sân được xác nhận tự động sau thanh toán và không thể duyệt thủ công.");
    }

    @Transactional
    @Override
    public BookingResponse cancelMyBooking(Long id, String reason, String userEmail) {
        Booking booking = bookingRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt sân"));
        User currentUser = findUserByEmailOrThrow(userEmail);

        if (!booking.getUser().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Bạn chỉ có thể hủy đơn đặt sân của chính mình");
        }

        PaymentService.requirePayable(booking, OffsetDateTime.now(clock));

        booking.setStatus(BookingStatus.CANCELLED);
        discounts.releaseVoucher(booking);
        booking.setDecisionNote(reason != null && !reason.isBlank()
                ? "Khách hủy: " + reason.trim()
                : "Khách hàng tự hủy đơn");

        return mapToResponse(bookingRepository.save(booking));
    }

    private Booking findBookingOrThrow(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đặt sân với ID: " + id));
    }

    private User findUserByEmailOrThrow(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản với email: " + email));
    }

    private BookingResponse mapToResponse(Booking booking) {
        BookingResponse response = modelMapper.map(booking, BookingResponse.class);
        boolean livePending = booking.getStatus() == BookingStatus.PENDING && booking.getExpiresAt() != null
                && OffsetDateTime.now(clock).isBefore(booking.getExpiresAt());
        if (booking.getStatus() == BookingStatus.PENDING && !livePending) response.setStatus(BookingStatus.EXPIRED);
        response.setCanPay(livePending && !booking.isPaymentReviewRequired());
        response.setCanCancel(livePending && !booking.isPaymentReviewRequired());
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
