package project.group7.mock.service.impl;

import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.ChangePasswordRequest;
import project.group7.mock.dto.request.UserCreateRequest;
import project.group7.mock.dto.request.UserUpdateRequest;
import project.group7.mock.dto.response.UserResponse;
import project.group7.mock.entity.User;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.entity.enums.UserStatus;
import project.group7.mock.repository.UserRepository;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserDetailsService, project.group7.mock.service.UserService {
    private final UserRepository userRepository;
    private final ModelMapper modelMapper;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        var normalizedEmail = normalizeEmail(email);
        var user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new UsernameNotFoundException("Không tìm thấy tài khoản với email: " + email));
        return org.springframework.security.core.userdetails.User.builder()
                .username(user.getEmail())
                .password(user.getPasswordHash())
                .authorities("ROLE_" + user.getRole().name())
                .disabled(user.getStatus() != UserStatus.ACTIVE)
                .build();
    }

    @Transactional(readOnly = true)
    @Override
    public Page<UserResponse> getAllUsers(Pageable pageable) {
        return userRepository.findAll(pageable)
                .map(user ->  modelMapper.map(user, UserResponse.class));
    }

    @Transactional(readOnly = true)
    @Override
    public Page<UserResponse> searchUsers(String keyword, Pageable pageable) {
        if(keyword == null || keyword.isBlank()) return getAllUsers(pageable);
        var cleanKeyword = keyword.trim();
        return userRepository
                .findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(cleanKeyword,cleanKeyword, pageable)
                .map(user -> modelMapper.map(user, UserResponse.class));
    }

    @Transactional(readOnly = true)
    @Override
    public Page<UserResponse> getUsersByRole(Role role, Pageable pageable) {
        return userRepository.findByRole(role, pageable)
                .map(user -> modelMapper.map(user, UserResponse.class));
    }

    @Transactional(readOnly = true)
    @Override
    public Page<UserResponse> getUsersByStatus(UserStatus status, Pageable pageable) {
        return userRepository.findByStatus(status, pageable)
                .map(user -> modelMapper.map(user, UserResponse.class));
    }

    @Transactional(readOnly = true)
    @Override
    public UserResponse getUserById(Long id) {
        var user = findUserEntityById(id);
        return modelMapper.map(user, UserResponse.class);
    }

    @Transactional(readOnly = true)
    @Override
    public UserResponse getUserByEmail(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng với email: " + email));
        return modelMapper.map(user, UserResponse.class);
    }

    @Transactional
    @Override
    public UserResponse createUser(UserCreateRequest request) {
        if (request.getRole() == Role.ADMIN && !isCurrentUserAdmin()) {
            throw new AccessDeniedException("Bạn không có quyền tạo tài khoản quản trị viên (ADMIN)");
        }
        String normalizedEmail = normalizeEmail(request.getEmail());
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("Email đã được sử dụng: " + request.getEmail());
        }
        var user = modelMapper.map(request, User.class);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        if (user.getStatus() == null) {
            user.setStatus(UserStatus.ACTIVE);
        }
        var savedUser = userRepository.save(user);
        return modelMapper.map(savedUser, UserResponse.class);
    }

    private boolean isCurrentUserAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return false;
        }
        return authentication.getAuthorities().stream()
                .anyMatch(auth -> auth.getAuthority().equals("ROLE_ADMIN"));
    }

    @Transactional
    @Override
    public UserResponse updateUser(Long id, UserUpdateRequest request) {
        var existingUser = findUserEntityById(id);
        // Only update non-null fields from UserUpdateRequest
        modelMapper.map(request, existingUser);
        var updatedUser = userRepository.save(existingUser);
        return modelMapper.map(updatedUser, UserResponse.class);
    }

    @Transactional
    @Override
    public void changePassword(Long id, ChangePasswordRequest request) {
        User user = findUserEntityById(id);

        if (!passwordEncoder.matches(request.getOldPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Mật khẩu hiện tại không chính xác");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }

    @Transactional
    @Override
    public void deleteUser(Long id) {
        userRepository.deleteById(id);
    }

    @Transactional(readOnly = true)
    @Override
    public boolean isOwner(Long userId, String email) {
        if (userId == null || email == null) return false;
        return userRepository.findById(userId)
                .map(user -> user.getEmail().equalsIgnoreCase(email.trim()))
                .orElse(false);
    }


    private User findUserEntityById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng với ID: " + id));
    }

    private String normalizeEmail(String email) {
        if (email == null) {
            throw new IllegalArgumentException("Email không được để trống");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
