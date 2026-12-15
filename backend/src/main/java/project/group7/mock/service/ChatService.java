package project.group7.mock.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import project.group7.mock.dto.request.ChatRequest;
import project.group7.mock.dto.response.ChatResponse;
import project.group7.mock.dto.chat.ChatCourtCatalog;
import project.group7.mock.dto.chat.GeminiChatPayload;
import project.group7.mock.config.AiChatProperties;
import project.group7.mock.entity.enums.UserStatus;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.UserRepository;

import java.util.Locale;

@Service
public class ChatService {
    private final UserRepository users;
    private final ChatCatalogService catalogService;
    private final ChatPromptBuilder promptBuilder;
    private final GeminiChatClient gemini;
    private final ChatRequestLimiter limiter;
    private final AiChatProperties properties;

    public ChatService(UserRepository users, ChatCatalogService catalogService, ChatPromptBuilder promptBuilder,
                       GeminiChatClient gemini, ChatRequestLimiter limiter, AiChatProperties properties) {
        this.users = users;
        this.catalogService = catalogService;
        this.promptBuilder = promptBuilder;
        this.gemini = gemini;
        this.limiter = limiter;
        this.properties = properties;
    }

    public ChatResponse sendMessage(ChatRequest request, String email) {
        if (email == null || email.isBlank()) {
            throw new BadCredentialsException("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");
        }
        var user = users.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new BadCredentialsException("Tài khoản không còn tồn tại. Vui lòng đăng nhập lại."));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", "Tài khoản hiện đang bị khóa.");
        }
        if (!properties.enabled()) {
            throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_DISABLED",
                    "Trợ lý AI hiện chưa được bật.");
        }
        gemini.requireConfigured();
        limiter.acquire(user.getId());

        // The database read ends here; the future network call must not hold its transaction open.
        ChatCourtCatalog catalog = catalogService.loadCatalog();
        GeminiChatPayload payload = promptBuilder.build(request, catalog);
        var reply = gemini.generate(payload);
        return catalogService.toResponse(reply, catalog);
    }
}
