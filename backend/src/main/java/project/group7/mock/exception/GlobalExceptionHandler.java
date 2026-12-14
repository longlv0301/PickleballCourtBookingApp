package project.group7.mock.exception;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.apache.coyote.BadRequestException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import project.group7.mock.dto.response.ErrorResponse;
import project.group7.mock.exception.custom.ResourceNotFoundException;
import project.group7.mock.exception.custom.BusinessException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ErrorResponse> handleBusiness(BusinessException ex, HttpServletRequest request) {
        return ResponseEntity.status(ex.getStatus()).body(ErrorResponse.builder()
                .timestamp(Instant.now()).status(ex.getStatus().value())
                .error(ex.getStatus().getReasonPhrase()).code(ex.getCode())
                .message(ex.getMessage()).path(request.getRequestURI()).build());
    }

    // Tập hợp các message tiếng Anh mặc định của Spring Security cần dịch sang tiếng Việt
    private static final Set<String> DEFAULT_SPRING_MESSAGES = Set.of(
            "Access Denied",
            "Bad credentials",
            "User is disabled",
            "Full authentication is required to access this resource"
    );

    //Lỗi tham số / nghiệp vụ (400) - Trùng email, sai mật khẩu cũ, trùng lịch đặt sân...
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgument(IllegalArgumentException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Tham số hoặc dữ liệu nghiệp vụ không hợp lệ");
        return buildErrorResponse(HttpStatus.BAD_REQUEST, message, request, null);
    }

    // Lỗi không tìm thấy dữ liệu nghiệp vụ (404)
    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleResourceNotFound(ResourceNotFoundException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Không tìm thấy tài nguyên được yêu cầu");
        return buildErrorResponse(HttpStatus.NOT_FOUND, message, request, null);
    }

    // Lỗi gọi sai đường dẫn URL API (404) - Spring Boot 3.2+
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResourceFound(NoResourceFoundException ex, HttpServletRequest request) {
        return buildErrorResponse(HttpStatus.NOT_FOUND, "Đường dẫn API không tồn tại: " + request.getRequestURI(), request, null);
    }

    // Lỗi nghiệp vụ chung (400)
    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> handleBadRequest(BadRequestException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Yêu cầu không hợp lệ");
        return buildErrorResponse(HttpStatus.BAD_REQUEST, message, request, null);
    }

    // Lỗi Validate dữ liệu đầu vào @Valid (400)
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidationExceptions(MethodArgumentNotValidException ex, HttpServletRequest request) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getAllErrors().forEach((error) -> {
            String fieldName = ((FieldError) error).getField();
            String errorMessage = error.getDefaultMessage();
            errors.put(fieldName, errorMessage);
        });
        return buildErrorResponse(HttpStatus.BAD_REQUEST, "Dữ liệu đầu vào không hợp lệ", request, errors);
    }

    // Lỗi sai định dạng JSON / sai kiểu dữ liệu ngày giờ, Enum (400)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleHttpMessageNotReadable(HttpMessageNotReadableException ex, HttpServletRequest request) {
        return buildErrorResponse(HttpStatus.BAD_REQUEST, "Dữ liệu JSON gửi lên không đúng định dạng hoặc sai kiểu dữ liệu", request, null);
    }

    // Lỗi gọi sai HTTP Method (405)
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex, HttpServletRequest request) {
        return buildErrorResponse(HttpStatus.METHOD_NOT_ALLOWED, "Phương thức " + ex.getMethod() + " không được hỗ trợ cho API này", request, null);
    }

    // Lỗi vi phạm ràng buộc Database (409)
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException ex, HttpServletRequest request) {
        log.warn("Lỗi ràng buộc dữ liệu tại {}: {}", request.getRequestURI(), ex.getMostSpecificCause().getMessage());
        return buildErrorResponse(HttpStatus.CONFLICT, "Dữ liệu đã tồn tại hoặc vi phạm ràng buộc hệ thống", request, null);
    }

    // Lỗi đăng nhập sai tài khoản / mật khẩu (401)
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadCredentials(BadCredentialsException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Email hoặc mật khẩu không chính xác");
        return buildErrorResponse(HttpStatus.UNAUTHORIZED, message, request, null);
    }

    // Lỗi tài khoản bị khóa / chưa kích hoạt (403)
    @ExceptionHandler(DisabledException.class)
    public ResponseEntity<ErrorResponse> handleDisabledAccount(DisabledException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Tài khoản của bạn đã bị khóa hoặc chưa được kích hoạt");
        return buildErrorResponse(HttpStatus.FORBIDDEN, message, request, null);
    }

    // Lỗi không có quyền truy cập (403) - Bắt cả từ Filter, @PreAuthorize lẫn Service
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Bạn không có quyền truy cập tài nguyên này");
        return buildErrorResponse(HttpStatus.FORBIDDEN, message, request, null);
    }

    // Lỗi xác thực chung từ Filter (401) - Chưa đăng nhập, Token hết hạn/không hợp lệ
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorResponse> handleAuthenticationException(AuthenticationException ex, HttpServletRequest request) {
        String message = resolveMessage(ex.getMessage(), "Vui lòng đăng nhập hoặc cung cấp Token hợp lệ");
        return buildErrorResponse(HttpStatus.UNAUTHORIZED, message, request, null);
    }

    // Lỗi hệ thống không xác định (500)
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleAllUncaughtException(Exception ex, HttpServletRequest request) {
        log.error("Lỗi hệ thống không xác định tại {}: ", request.getRequestURI(), ex);
        return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Đã xảy ra lỗi hệ thống, vui lòng thử lại sau", request, null);
    }

    // Hàm dùng chung: Ưu tiên custom message từ code, nếu rỗng hoặc là message mặc định tiếng Anh thì dùng defaultMessage
    private String resolveMessage(String rawMessage, String defaultMessage) {
        if (rawMessage == null || rawMessage.isBlank()) {
            return defaultMessage;
        }
        boolean isDefaultSpringMsg = DEFAULT_SPRING_MESSAGES.stream()
                .anyMatch(defaultMsg -> defaultMsg.equalsIgnoreCase(rawMessage.trim()));
        return isDefaultSpringMsg ? defaultMessage : rawMessage;
    }

    private ResponseEntity<ErrorResponse> buildErrorResponse(
            HttpStatus status,
            String message,
            HttpServletRequest request,
            Map<String, String> validationErrors) {

        ErrorResponse response = ErrorResponse.builder()
                .timestamp(Instant.now())
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(message)
                .path(request.getRequestURI())
                .validationErrors(validationErrors)
                .build();

        return new ResponseEntity<>(response, status);
    }
}
