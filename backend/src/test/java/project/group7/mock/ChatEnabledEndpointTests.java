package project.group7.mock;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import project.group7.mock.dto.chat.GeminiChatReply;
import project.group7.mock.entity.User;
import project.group7.mock.entity.enums.Role;
import project.group7.mock.exception.custom.BusinessException;
import project.group7.mock.repository.UserRepository;
import project.group7.mock.service.GeminiChatClient;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"ai.chat.enabled=true", "ai.chat.api-key=not-a-real-key",
        "booking.expiration.enabled=false", "loyalty.accrual.enabled=false"})
@AutoConfigureMockMvc
@Transactional
class ChatEnabledEndpointTests {
    @Autowired MockMvc mvc;
    @Autowired JwtEncoder encoder;
    @Autowired UserRepository users;
    @MockitoBean GeminiChatClient gemini;
    private String authorization;

    @BeforeEach
    void isolatedUserAndFakeProvider() {
        var user = users.saveAndFlush(User.builder().fullName("Enabled chat test")
                .email("chat-enabled-" + UUID.randomUUID() + "@example.test")
                .passwordHash("unused-chat-test").role(Role.USER).build());
        var claims = JwtClaimsSet.builder().subject(user.getEmail()).issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300)).claim("scope", "ROLE_USER").build();
        authorization = "Bearer " + encoder.encode(JwtEncoderParameters.from(claims)).getTokenValue();
        when(gemini.generate(any())).thenReturn(new GeminiChatReply("Đặt trên 5 giờ giảm 10%, tối đa 50.000đ.", List.of()));
    }

    @Test
    void returnsSuccessfulAnswerThroughRealSecurityControllerAndCatalog() throws Exception {
        mvc.perform(request()).andExpect(status().isOk()).andExpect(jsonPath("answer").isString())
                .andExpect(jsonPath("recommendedCourts").isEmpty()).andExpect(jsonPath("apiKey").doesNotExist());
        verify(gemini).generate(any());
    }

    @Test
    void unknownModelRecommendationIsRejected() throws Exception {
        when(gemini.generate(any())).thenReturn(new GeminiChatReply("Sân không có thật", List.of(Long.MAX_VALUE)));
        mvc.perform(request()).andExpect(status().isBadGateway()).andExpect(jsonPath("code").value("CHAT_RESPONSE_INVALID"));
    }

    @Test
    void quotaErrorUsesApplicationErrorFormat() throws Exception {
        when(gemini.generate(any())).thenThrow(new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "CHAT_QUOTA_EXCEEDED", "Đã đạt giới hạn lượt dùng."));
        mvc.perform(request()).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("code").value("CHAT_QUOTA_EXCEEDED"));
    }

    @Test
    void sixthRequestIsRejectedBeforeProviderCall() throws Exception {
        for (int i = 0; i < 5; i++) mvc.perform(request()).andExpect(status().isOk());
        mvc.perform(request()).andExpect(status().isTooManyRequests()).andExpect(jsonPath("code").value("CHAT_RATE_LIMITED"));
        verify(gemini, times(5)).generate(any());
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request() {
        return post("/api/v1/chat/messages").header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"Ưu đãi thế nào?\",\"history\":[]}");
    }
}
