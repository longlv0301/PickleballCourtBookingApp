package project.group7.mock.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.request.ChangePasswordRequest;
import project.group7.mock.dto.request.UserCreateRequest;
import project.group7.mock.dto.request.UserUpdateRequest;
import project.group7.mock.dto.response.UserResponse;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.entity.enums.UserStatus;

public interface UserService {
    @Transactional(readOnly = true)
    Page<UserResponse> getAllUsers(Pageable pageable);

    @Transactional(readOnly = true)
    Page<UserResponse> searchUsers(String keyword, Pageable pageable);

    @Transactional(readOnly = true)
    Page<UserResponse> getUsersByRole(Role role, Pageable pageable);

    @Transactional(readOnly = true)
    Page<UserResponse> getUsersByStatus(UserStatus status, Pageable pageable);

    @Transactional(readOnly = true)
    UserResponse getUserById(Long id);

    @Transactional(readOnly = true)
    UserResponse getUserByEmail(String email);

    @Transactional
    UserResponse createUser(UserCreateRequest request);

    @Transactional
    UserResponse updateUser(Long id, UserUpdateRequest request);

    @Transactional
    void changePassword(Long id, ChangePasswordRequest request);

    @Transactional
    void deleteUser(Long id);

    @Transactional(readOnly = true)
    boolean isOwner(Long userId, String email);
}
