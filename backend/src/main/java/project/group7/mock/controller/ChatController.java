package project.group7.mock.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import project.group7.mock.dto.request.ChatRequest;
import project.group7.mock.dto.response.ChatResponse;
import project.group7.mock.service.ChatService;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
public class ChatController {
    private final ChatService chatService;

    @PostMapping("/messages")
    @PreAuthorize("isAuthenticated()")
    public ChatResponse sendMessage(@Valid @RequestBody ChatRequest request,
                                    @AuthenticationPrincipal Jwt jwt) {
        // Identity comes from the verified token, never from fields in the request body.
        return chatService.sendMessage(request, jwt.getSubject());
    }
}
