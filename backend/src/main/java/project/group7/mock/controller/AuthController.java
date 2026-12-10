package project.group7.mock.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import project.group7.mock.dto.request.LoginRequest;
import project.group7.mock.dto.request.UserCreateRequest;
import project.group7.mock.dto.response.AuthResponse;
import project.group7.mock.dto.response.UserResponse;
import project.group7.mock.service.TokenService;
import project.group7.mock.service.UserService;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthenticationManager authenticationManager;
    private final TokenService tokenService;
    private final UserService userService;

    // POST /api/v1/auth/login
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        // Xác thực email & password (tự động gọi loadUserByUsername và so khớp BCrypt)
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );
        // Sinh RSA JWT Token
        String token = tokenService.generateToken(authentication);
        // Lấy thông tin user trả về kèm token cho Frontend
        UserResponse userResponse = userService.getUserByEmail(authentication.getName());

        return ResponseEntity.ok(new AuthResponse(token, userResponse));
    }

    // POST /api/v1/auth/register
    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody UserCreateRequest request) {
        UserResponse createdUser = userService.createUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdUser);
    }

}
