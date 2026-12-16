# AI chat box — thực hiện từng bước

Trạng thái hiện tại (bước 7, ngày 15/12/2026): đã có giao diện chat trên frontend nối với Gemini backend. Các mô tả CHAT_NOT_READY ở bước 3–5 là trạng thái tại mốc học đó, đã được thay bằng lời gọi Gemini ở bước 6.

## Mục tiêu

Tư vấn chọn sân từ dữ liệu dự án, hướng dẫn đặt sân/thanh toán và giải thích ưu đãi. Nhà cung cấp: Gemini API, dùng Free Tier để chạy thử trong hạn mức. Người dùng cùng triển khai và tìm hiểu từng bước.

Luồng dự kiến: frontend gửi câu hỏi → backend kiểm tra → đọc thông tin sân từ PostgreSQL → gửi câu hỏi, dữ liệu cần thiết và quy tắc tới Gemini → kiểm tra câu trả lời → frontend hiển thị kết quả.

## Bước 1 — cấu hình backend

Trong `backend/.env`:

```dotenv
AI_CHAT_ENABLED=false
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
```

- `AI_CHAT_ENABLED`: công tắc dành cho chức năng chat sẽ viết ở bước sau; giữ `false` trong bước chuẩn bị này.
- `GEMINI_API_KEY`: người dùng tự điền khóa Gemini API sau dấu `=`. Không gửi khóa qua chat hoặc đưa vào frontend.
- `GEMINI_MODEL`: tên model backend sẽ sử dụng. `gemini-3.1-flash-lite` có Free Tier cho đầu vào/đầu ra văn bản theo bảng giá ngày 14/12/2026; quyền truy cập và quota thực tế phụ thuộc project/tài khoản.

`application.properties` ánh xạ các biến này thành `ai.chat.enabled`, `ai.chat.api-key`, `ai.chat.model`. Ví dụ `${GEMINI_API_KEY:}` lấy biến `GEMINI_API_KEY`, mặc định chuỗi rỗng khi chưa có giá trị. Dự án đã có cấu hình import `.env`; khi backend chạy lại, Spring đọc các giá trị này. File `.env` được Git bỏ qua; `.env.example` chỉ chứa mẫu trống để chia sẻ trong team.

Bước này chỉ chuẩn bị cấu hình. API chat và giao diện chưa được triển khai; chưa có lời gọi tới Gemini.

Tạo khóa trong [Google AI Studio](https://aistudio.google.com/apikey), chọn/tạo project và kiểm tra Usage tier là Free Tier. Nếu giao diện yêu cầu xác minh project để dùng Free Tier, làm theo bước xác minh thay vì bật billing. Giữ project ở Free Tier để chạy thử miễn phí, không nâng cấp sang Paid Tier.

Free Tier có giới hạn lượt gọi/token và nội dung gửi lên có thể được Google dùng để cải thiện sản phẩm; chỉ đưa thông tin sân công khai và câu hỏi cần thiết, không đưa thông tin định danh khách, khóa bí mật hoặc dữ liệu thanh toán vào prompt.

Tham khảo [hướng dẫn API key](https://aistudio.google.com/docs/api-key), [bảng giá Free Tier](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite) và [model đang cấu hình](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite).

## Bước 2 — dữ liệu gửi và nhận (DTO)

DTO là lớp mô tả dữ liệu trao đổi giữa frontend và backend. Hai file mới: `dto/request/ChatRequest.java` và `dto/response/ChatResponse.java`.

Endpoint là `POST /api/v1/chat/messages` (được thêm ở bước 3). Các ví dụ dưới đây mô tả hợp đồng dữ liệu; response thành công sẽ được sử dụng khi bước kết nối Gemini hoàn tất.

Frontend gửi câu hỏi đầu tiên:

```json
{
  "message": "Tôi muốn tìm sân trong nhà ở Hà Nội dưới 200.000đ/giờ",
  "history": []
}
```

Khi trò chuyện tiếp, frontend gửi thêm các tin trước (không lặp câu hỏi hiện tại trong history):

```json
{
  "message": "Tôi muốn chơi ở Hà Nội, dưới 200.000đ/giờ",
  "history": [
    { "role": "user", "content": "Tôi muốn tìm sân trong nhà" },
    { "role": "assistant", "content": "Bạn muốn chơi ở đâu và ngân sách bao nhiêu?" }
  ]
}
```

- `message`: câu hỏi hiện tại, bắt buộc, không chỉ có khoảng trắng, tối đa 2.000 ký tự.
- `history`: tối đa 10 tin nhắn gần nhất, mỗi tin tối đa 2.000 ký tự; bỏ qua hoặc null được coi là danh sách trống.
- `role`: chỉ `user` (khách) hoặc `assistant` (trợ lý). Client không được gửi vai trò system/developer. Ở bước 5, lịch sử được giữ dưới dạng dữ liệu JSON tham khảo trong một tin nhắn user, không nâng thành chỉ dẫn hệ thống hoặc tin nhắn model do backend xác nhận nguồn gốc.
- History vẫn là dữ liệu không đáng tin từ client, không phải bằng chứng thanh toán, quyền hạn hoặc nguồn chính sách. Ở bước sau, backend cung cấp lại dữ liệu/quy tắc từ server trong mỗi yêu cầu.
- Giới hạn giúp kiểm soát lượng dữ liệu gửi tới Gemini. Annotation chỉ được thực thi ở HTTP khi controller bước sau dùng `@Valid`.

Backend trả về `answer` và `recommendedCourts`. Ví dụ minh họa cấu trúc, không phải kết quả truy vấn thực tế:

```json
{
  "answer": "Bạn có thể tham khảo sân trong nhà dưới đây. Hãy chọn ngày, giờ để kiểm tra chỗ trống.",
  "recommendedCourts": [
    {
      "id": 1,
      "name": "Sân minh họa",
      "facilityName": "Cơ sở minh họa",
      "city": "Hà Nội",
      "courtType": "Trong nhà",
      "pricePerHour": 180000
    }
  ]
}
```

Frontend dùng `id` để dẫn tới `/courts/1`, không cần đọc tên sân từ câu trả lời để đoán link. Khi chỉ hỏi thanh toán/ưu đãi, `recommendedCourts` là `[]`. Giá và thông tin sân sẽ do backend lấy từ PostgreSQL sau khi kiểm tra mã sân được gợi ý. Response không có trường khẳng định sân còn trống.

Không có `apiKey`, thông tin xác thực, giá do khách tự đặt hoặc lệnh thay đổi booking trong request chat. Bước này chưa gọi Gemini, chưa ghi database và chưa thêm giao diện.

## Bước 3 — endpoint nhận câu hỏi

Đã thêm `controller/ChatController.java` và `service/ChatService.java`. Endpoint yêu cầu đăng nhập, sử dụng Bearer JWT giống các API đặt sân của dự án.

Luồng hiện tại:

```text
POST /api/v1/chat/messages + Bearer token
  → Spring Security xác thực JWT
  → @RequestBody chuyển JSON thành ChatRequest
  → @Valid kiểm tra câu hỏi và lịch sử
  → @AuthenticationPrincipal lấy danh tính từ JWT
  → ChatService kiểm tra tài khoản trong database và cờ AI
  → GlobalExceptionHandler chuyển lỗi thành JSON theo chuẩn của dự án
```

### Các phần trong controller

- `@RestController`: lớp nhận HTTP request và trả dữ liệu JSON.
- `@RequestMapping("/api/v1/chat")` ghép với `@PostMapping("/messages")` tạo đường dẫn đầy đủ. POST phù hợp cho nội dung câu hỏi được gửi trong body.
- `@RequiredArgsConstructor`: Lombok tạo constructor để Spring đưa ChatService vào controller (dependency injection).
- `@PreAuthorize("isAuthenticated()")`: chỉ tài khoản đã xác thực được gọi. SecurityConfiguration hiện có cũng yêu cầu xác thực với các đường dẫn không public, nên không cần mở public endpoint này.
- `@Valid @RequestBody ChatRequest request`: đọc body và thực thi các giới hạn đã đặt ở bước 2. Sai dữ liệu trả HTTP 400 trước khi gọi service.
- `@AuthenticationPrincipal Jwt jwt`: lấy token đã xác minh từ Spring Security, không tự đọc/giải mã chuỗi Authorization. `jwt.getSubject()` là email đăng nhập theo cách dự án đang phát hành JWT.
- `chatService.sendMessage(...)`: chuyển câu hỏi và danh tính sang lớp xử lý. Controller không đọc API key, không viết prompt và không gọi Gemini trực tiếp.

### Service làm gì ở bước này?

Service kiểm tra tài khoản còn tồn tại và trạng thái ACTIVE, rồi đọc `ai.chat.enabled` qua `@Value`. Token còn hạn không giúp tài khoản đã bị khóa tiếp tục sử dụng chức năng.

Phần gọi Gemini chưa được triển khai trong bước này, vì vậy service trả trạng thái lỗi rõ ràng thay vì trả câu trả lời AI giả lập:

| Tình huống | HTTP | Kết quả |
| --- | --- | --- |
| Không có JWT, JWT sai/hết hạn, hoặc tài khoản không còn tồn tại | 401 | Cần đăng nhập lại |
| Tài khoản bị khóa | 403 | `ACCOUNT_LOCKED` |
| Câu hỏi/lịch sử sai giới hạn, JSON lỗi | 400 | Lỗi dữ liệu đầu vào |
| Dữ liệu hợp lệ, `AI_CHAT_ENABLED=false` | 503 | `CHAT_DISABLED` |
| Dữ liệu hợp lệ, `AI_CHAT_ENABLED=true` | 503 | `CHAT_NOT_READY` |

Ví dụ response khi cờ AI tắt (các trường timestamp/error/path do GlobalExceptionHandler bổ sung):

```json
{
  "status": 503,
  "code": "CHAT_DISABLED",
  "message": "Trợ lý AI hiện chưa được bật.",
  "path": "/api/v1/chat/messages"
}
```

HTTP 503 ở hai trường hợp cuối là kết quả dự kiến của giai đoạn hiện tại, không phải kết luận API key sai hoặc hết quota. Bật cờ chưa thể tạo câu trả lời cho tới khi service kết nối Gemini được viết ở bước tiếp theo. Giữ `AI_CHAT_ENABLED=false` ở bước này.

### Thử với Postman

Sau khi khởi động lại backend với code mới:

1. Đăng nhập qua `POST http://localhost:8080/api/v1/auth/login` bằng tài khoản demo để lấy accessToken.
2. Tạo request `POST http://localhost:8080/api/v1/chat/messages`.
3. Authorization chọn Bearer Token và điền accessToken của bước 1 (không dùng Gemini API key làm token này).
4. Body chọn raw / JSON, nhập `{"message":"Đặt 6 giờ được giảm thế nào?","history":[]}`.
5. Kết quả dự kiến là 503 CHAT_DISABLED. Thử câu hỏi chỉ có khoảng trắng sẽ được 400; bỏ Authorization sẽ được 401.

Kiểm thử tự động chạy bằng Maven: `-Dtest=ChatRequestTests,ChatControllerTests test`. Các bài endpoint đi qua Spring Security và MockMvc, dùng tài khoản fixture riêng trong transaction được rollback sau mỗi bài, không thay đổi bản ghi người dùng hiện có và không gọi Gemini.

## Bước 4 — đọc danh mục sân từ PostgreSQL

Luồng được bổ sung: `ChatService → ChatCatalogService → CourtRepository → PostgreSQL → ChatCourtCatalog → bước tạo câu trả lời`.

### Các file tham gia

- `dto/chat/ChatCourtInfo.java`: một bản ghi thông tin công khai của một sân, dành riêng cho dữ liệu chuẩn bị gửi Gemini.
- `dto/chat/ChatCourtCatalog.java`: danh sách sân và cờ `truncated` báo còn sân ngoài giới hạn. Không phải response của API chat.
- `repository/CourtRepository.java`: thêm `findChatCatalog(Pageable)` dùng JPQL để nối Court, Facility, CourtType và chọn thẳng các trường vào DTO.
- `service/ChatCatalogService.java`: chạy truy vấn đọc, giới hạn số sân và độ dài mô tả, trả danh mục cho ChatService.
- `service/ChatService.java`: sau khi kiểm tra tài khoản và cờ AI, gọi `catalogService.loadCatalog()`, rồi chuyển câu hỏi cùng danh mục cho `generateReply(...)`.

### Truy vấn lấy gì?

Điều kiện là **cả sân và cơ sở đều ACTIVE**. Sân bảo trì/INACTIVE hoặc sân thuộc cơ sở INACTIVE không được đưa vào danh mục. JOIN dựa trên quan hệ entity: `c.facility` và `c.courtType`. Cú pháp `SELECT new ...ChatCourtInfo(...)` chỉ tạo DTO từ kết quả đọc, không INSERT vào database.

Thông tin gồm mã sân/cơ sở, tên sân/cơ sở, địa chỉ, quận, thành phố, loại sân, bề mặt, mô tả công khai, giá mỗi giờ và giờ hoạt động. Query không lấy user/owner entity, email, mật khẩu, số điện thoại, lịch sử booking hoặc giao dịch thanh toán. DTO phẳng không mang theo quan hệ LAZY cần truy vấn thêm khi chuẩn bị JSON.

Ví dụ minh họa một mục trong `ChatCourtCatalog` (giá vẫn là giá mỗi giờ trước các ưu đãi, không phải số tiền checkout):

```json
{
  "courts": [
    {
      "id": 1,
      "facilityId": 1,
      "name": "Sân minh họa",
      "facilityName": "Cơ sở minh họa",
      "address": "Địa chỉ công khai",
      "district": "Quận minh họa",
      "city": "Hà Nội",
      "courtType": "Trong nhà",
      "surface": "Acrylic",
      "description": "Mô tả sân",
      "facilityDescription": "Mô tả cơ sở",
      "pricePerHour": 180000,
      "openTime": "06:00:00",
      "closeTime": "22:00:00"
    }
  ],
  "truncated": false
}
```

### Vì sao có giới hạn?

`PageRequest.of(0, 50)` lấy trang đầu, tối đa 50 sân theo mã sân tăng dần. `Slice` đọc thêm một dòng để biết còn trang sau hay không mà không cần COUNT toàn bảng. Mỗi mô tả sân/cơ sở được bỏ khoảng trắng đầu cuối và giới hạn 300 ký tự Unicode, không cắt giữa một emoji.

Nếu `truncated=true`, danh sách chỉ là một phần danh mục, không được dùng để kết luận đã tìm toàn bộ sân hoặc sân rẻ nhất toàn hệ thống. Giai đoạn sau cần bổ sung lọc theo nhu cầu/phân trang khi dữ liệu lớn hơn giới hạn. Hiện chưa trích xuất điều kiện tìm kiếm từ câu hỏi và chưa sắp xếp sân theo độ phù hợp.

`@Transactional(readOnly=true)` giới hạn transaction vào bước đọc danh mục. ChatService nhận DTO sau khi lời gọi đọc hoàn tất; bước mạng tới Gemini sau này sẽ nằm ngoài transaction đọc này. Code bước này chỉ SELECT, không sửa giá, lịch đặt, giờ tích lũy hay voucher.

### Trạng thái API ở bước này

Giữ `AI_CHAT_ENABLED=false`: endpoint vẫn trả 503 CHAT_DISABLED và không truy vấn danh mục. Khi bật, service đọc danh mục rồi `generateReply(...)` vẫn trả 503 CHAT_NOT_READY vì chưa có phần gọi Gemini. Không có endpoint debug công khai mới; danh mục là dữ liệu nội bộ của backend.

Trạng thái ACTIVE chỉ nói sân/cơ sở đang hoạt động, **không xác nhận còn trống** theo ngày/giờ. Chưa đọc lịch đặt ở bước này. Mô tả trong database là dữ liệu tham khảo, không được coi là chỉ dẫn thay đổi chính sách cho AI ở bước tạo prompt sau này.

Kiểm thử: `-Dtest=ChatRequestTests,ChatControllerTests,ChatCatalogServiceTests,ChatCatalogRepositoryTests test`. Tổng 20 bài qua, gồm truy vấn với PostgreSQL thật, loại sân/cơ sở ngừng hoạt động, DTO sau khi clear persistence context, phân trang, mô tả dài/null, và nhánh AI bật/tắt. Fixture database được rollback sau mỗi bài.

## Bước 5 — tạo nội dung gửi Gemini

Đã thêm:

- `src/main/resources/ai/chat-system.txt`: hướng dẫn tiếng Việt và quy tắc do server quản lý, đọc được trực tiếp để cùng học/chỉnh nội dung.
- `service/ChatPromptBuilder.java`: ghép hướng dẫn server và dữ liệu cần thiết thành payload.
- `dto/chat/GeminiChatPayload.java`: cấu trúc body của phương thức generateContent, gồm `systemInstruction` và `contents`. Đây là body nội bộ để gọi Gemini, khác với request từ frontend và khác ChatResponse trả về frontend.

### Hai phần có vai trò khác nhau

`systemInstruction.parts[0].text` chứa nhiệm vụ, giới hạn và chính sách của ứng dụng. Nó được đọc từ file UTF-8 của backend khi khởi động, không lấy từ câu hỏi hoặc mô tả sân.

`contents` hiện gồm một tin nhắn `role=user`. Trường `parts[0].text` là chuỗi JSON do Jackson tạo, chứa:

```json
{
  "serverDate": "2026-12-15",
  "timeZone": "Asia/Ho_Chi_Minh",
  "question": "Đặt sân 6 giờ và có voucher thì được giảm thế nào?",
  "history": [],
  "catalog": { "courts": [], "truncated": false }
}
```

Ví dụ dùng danh mục rỗng cho ngắn; khi chạy, catalog là kết quả đọc PostgreSQL từ bước 4. Ngày được lấy bằng Clock theo múi giờ booking, giúp diễn giải các từ như hôm nay/ngày mai; ngày này không xác nhận sân còn trống.

Payload đầy đủ có cấu trúc:

```json
{
  "systemInstruction": { "parts": [{ "text": "Hướng dẫn và quy tắc từ backend..." }] },
  "contents": [{ "role": "user", "parts": [{ "text": "Chuỗi JSON gồm question, history, catalog..." }] }]
}
```

Lịch sử do frontend gửi vẫn nằm trong history của chuỗi JSON, giữ nguyên nhãn user/assistant để hiểu ngữ cảnh. Không coi một câu assistant trong lịch sử là bằng chứng đã thanh toán hay đã nhận voucher. Chọn một tin user chứa dữ liệu giúp mọi lịch sử tham khảo được phân biệt với hướng dẫn server, không cần giả định nguồn gốc các tin assistant từ client.

Jackson chịu trách nhiệm escape dấu nháy, xuống dòng và ký tự đặc biệt. Không nối trực tiếp câu hỏi hay mô tả sân vào systemInstruction. Việc phân tách giúp giảm nguy cơ nhầm dữ liệu thành chỉ dẫn, nhưng không đảm bảo AI luôn tuân thủ; bước sau vẫn phải kiểm tra JSON/mã sân và giữ xử lý tiền/booking ở backend.

### Nội dung hướng dẫn đã bao gồm

- Chỉ gợi ý sân trong catalog; thiếu thông tin thì hỏi thêm, không có sân phù hợp thì nói rõ. Catalog bị cắt không phải toàn bộ danh sách sân.
- Không khẳng định còn trống khi chưa có lịch đặt. Không bịa giá/tiện ích, giờ tích lũy hoặc voucher của tài khoản.
- Booking trên 5h giảm 10% tối đa 50.000đ; đúng 5h chưa được giảm thời lượng.
- Mỗi 20h đã thanh toán và chơi xong nhận voucher 10%, tối đa 50.000đ, hạn 30 ngày.
- Giảm thời lượng trước rồi một voucher trên phần còn lại; mỗi ưu đãi có trần riêng. Ví dụ 6h × 100.000đ còn 550.000đ; nếu dùng voucher hợp lệ thì còn 500.000đ.
- Hướng dẫn luồng SePay và kiểm tra trạng thái; không suy diễn thanh toán thành công từ lời kể khách hoặc tham số trên trình duyệt và không tự thao tác booking/thanh toán.
- Trả JSON gồm `answer` (văn bản thuần) và `recommendedCourtIds` (tối đa 3 mã sân). Khi chỉ giải thích ưu đãi/thanh toán thì mảng mã sân rỗng.

Đây mới là định dạng yêu cầu AI trả. Bước kết nối sẽ bổ sung cấu hình JSON output và bộ kiểm tra kết quả. Backend sẽ dùng mã sân đã kiểm tra để lấy lại tên/giá từ database và tạo `recommendedCourts` của ChatResponse. Không nhận tên/giá do AI tự viết làm dữ liệu chính thức.

Các chính sách trong file hướng dẫn cần được cập nhật đồng bộ với BookingPricing/LoyaltyService khi quy tắc nghiệp vụ thay đổi. File prompt không quyết định giá thực tế.

### Cách ghép vào luồng chat

```java
ChatCourtCatalog catalog = catalogService.loadCatalog();
GeminiChatPayload payload = promptBuilder.build(request, catalog);
return generateReply(payload);
```

`generateReply` vẫn trả CHAT_NOT_READY ở bước này. Không đọc Gemini API key trong builder, không đưa access token/email đăng nhập vào payload, không gửi HTTP và không ghi/log nội dung trò chuyện thật.

Kiểm thử tạo `target/chat-prompt-example.json` từ câu hỏi và sân giả lập để có thể mở xem payload (không chứa khóa/dữ liệu hội thoại thật). Chạy Maven với `-Dtest=ChatRequestTests,ChatControllerTests,ChatCatalogServiceTests,ChatCatalogRepositoryTests,ChatPromptBuilderTests test`.

Nguồn định dạng payload: [Gemini generateContent](https://aistudio.google.com/api-reference/generate-content/generate-content), phần systemInstruction và contents.

## Bước 6 — gửi HTTP tới Gemini và xử lý câu trả lời

Luồng đầy đủ của backend:

```text
JWT + ChatRequest hợp lệ
→ kiểm tra tài khoản và cấu hình
→ giới hạn lượt hỏi
→ đọc danh mục PostgreSQL
→ tạo payload
→ GeminiChatClient gửi HTTP tới Google
→ GeminiReplyDecoder đọc và kiểm tra JSON
→ kiểm tra mã sân trong danh mục đã gửi
→ đọc lại sân còn ACTIVE, đối chiếu dữ liệu
→ ChatResponse cho frontend
```

### 1. Cấu hình — AiChatProperties

Lớp này gom cấu hình `ai.chat.*` thành đối tượng để Spring truyền vào service/client. API key được ẩn khi gọi toString; model chỉ nhận tên hợp lệ, không được chứa đường dẫn/URL tùy ý. Host Google HTTPS được cố định trong code production.

Khi sẵn sàng thử, `backend/.env` dùng:

```dotenv
AI_CHAT_ENABLED=true
GEMINI_API_KEY=khóa_do_bạn_tự_điền
GEMINI_MODEL=gemini-3.1-flash-lite
GEMINI_TIMEOUT=25s
GEMINI_MAX_OUTPUT_TOKENS=2048
```

File mẫu trong Git vẫn mặc định tắt và để khóa trống. Backend đọc cấu hình khi khởi động; cần khởi động lại sau khi đổi `.env`. Không có thao tác bật billing hoặc nâng hạng Google project trong code.

### 2. Gửi yêu cầu — GeminiChatClient

Client dùng Spring RestClient với `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`. Header `x-goog-api-key` mang khóa, không đưa khóa vào query URL hoặc payload. Access token đăng nhập của ứng dụng không gửi cho Google.

Body giữ systemInstruction/contents đã chuẩn bị và thêm generationConfig:
- `responseMimeType=application/json`.
- `responseJsonSchema` yêu cầu đối tượng có answer và recommendedCourtIds, tối đa 3 mã nguyên dương, không thêm trường khác.
- `maxOutputTokens=2048` mặc định và một candidate.

Client có connect timeout 5 giây và read timeout theo GEMINI_TIMEOUT (mặc định 25 giây), đọc tối đa 128 KiB response. Không tự retry để tránh tiêu tốn quota ngoài dự kiến. Tối đa 2 lời gọi đang chạy đồng thời trên một backend; lượt mới khi đủ 2 được báo bận.

### 3. Đọc kết quả — GeminiReplyDecoder

Response Google có lớp bao candidates/content/parts, trong phần text mới là JSON câu trả lời của model. Decoder đọc cả hai lớp, chỉ chấp nhận kết thúc STOP. Không hiển thị nội dung thought; response bị chặn/cắt vì hết token được xử lý bằng lỗi phù hợp.

JSON bên trong phải có đúng answer (không rỗng, tối đa 6.000 ký tự) và recommendedCourtIds (mảng tối đa 3 mã nguyên dương khác nhau). Sai kiểu dữ liệu, markdown bao JSON, dữ liệu nối sau JSON hoặc trường thừa đều bị từ chối. Lỗi parser không trả nguyên body Google về frontend.

### 4. Kiểm tra lại database — ChatCatalogService.toResponse

Mọi mã được gợi ý phải nằm trong danh mục đã gửi. Backend truy vấn lại các mã đó với cùng điều kiện sân/cơ sở ACTIVE. Dữ liệu công khai được đối chiếu với snapshot trước khi gọi Gemini; nếu giá, tên, trạng thái hoặc dữ liệu sân thay đổi thì trả CHAT_CATALOG_CHANGED để hỏi lại, tránh dùng câu tư vấn cũ.

Frontend nhận recommendedCourts với tên/giá từ database, không lấy các trường này do model tự viết. Thứ tự gợi ý được giữ nguyên. Nếu không gợi ý sân thì mảng rỗng và không cần truy vấn lại.

Việc kiểm tra cấu trúc/mã sân không đảm bảo mọi câu văn AI đều đúng về mặt ngữ nghĩa. Số tiền checkout vẫn phải dùng API báo giá của ứng dụng; chat không có quyền đổi booking, thanh toán hay voucher.

### 5. Giới hạn lượt — ChatRequestLimiter

Mỗi tài khoản tối đa 5 yêu cầu trong cửa sổ 60 giây, kiểm tra trước khi gọi Gemini. Tài khoản bị khóa hoặc chức năng tắt không đi đến bước dùng quota. Yêu cầu đã đi vào xử lý nhưng provider lỗi vẫn tính lượt để tránh vòng lặp gọi lỗi liên tục.

Bộ đếm nằm trong RAM của một backend, dọn cửa sổ hết hạn và giới hạn số tài khoản lưu. Khởi động lại sẽ reset bộ đếm; nếu triển khai nhiều backend cần bộ đếm dùng chung. Đây không thay thế hạn mức của Google project.

### 6. Kết quả HTTP

| HTTP | Mã/kết quả | Ý nghĩa |
| --- | --- | --- |
| 200 | answer + recommendedCourts | Câu trả lời đã qua kiểm tra cấu trúc và mã sân |
| 400/401/403 | Lỗi dữ liệu/đăng nhập/tài khoản | Như các bước trước |
| 409 | CHAT_CATALOG_CHANGED | Thông tin sân đổi trong lúc AI xử lý |
| 422 | CHAT_BLOCKED | Provider chặn nội dung |
| 429 | CHAT_RATE_LIMITED / CHAT_BUSY | Vượt lượt hỏi hoặc backend bận |
| 502 | CHAT_RESPONSE_INVALID / CHAT_RESPONSE_INCOMPLETE | Nội dung AI sai định dạng hoặc bị cắt |
| 503 | CHAT_DISABLED / CHAT_NOT_CONFIGURED | Tắt tính năng hoặc thiếu khóa |
| 503 | CHAT_PROVIDER_AUTH / CHAT_MODEL_UNAVAILABLE | Google từ chối truy cập hoặc model chưa khả dụng |
| 503 | CHAT_QUOTA_EXCEEDED / CHAT_PROVIDER_UNAVAILABLE | Google trả 429 hoặc lỗi dịch vụ/kết nối |
| 504 | CHAT_TIMEOUT | Provider phản hồi quá lâu |

Không trả nguyên thông báo Google vì nó có thể chứa thông tin cấu hình. Chưa lưu hội thoại vào PostgreSQL.

### Thử qua Postman

POST `http://localhost:8080/api/v1/chat/messages`, Authorization Bearer accessToken đăng nhập ứng dụng, Body raw JSON:

```json
{
  "message": "Đặt sân 6 giờ, giá 100.000đ/giờ và có voucher hợp lệ thì thanh toán bao nhiêu?",
  "history": []
}
```

Khi khóa/model/quota hợp lệ, kết quả dự kiến là 200, giải thích giảm 50.000đ theo thời lượng rồi 50.000đ từ voucher, còn 500.000đ; recommendedCourts rỗng. Đây chỉ là ví dụ tính giá, không tạo booking. Hỏi tiếp câu chọn sân để thử thẻ gợi ý sau khi đã xem kết quả đầu tiên.

Kiểm thử tự động: `-Dtest=*Chat*,Gemini* test`. Provider được giả lập trong tests, không dùng khóa thật; fixture PostgreSQL được rollback. Các case gồm header/payload, HTTP provider lỗi, timeout, response quá lớn, JSON sai, mã sân không tồn tại, dữ liệu đổi và rate limit.

Nguồn: [generateContent](https://aistudio.google.com/api-reference/generate-content/generate-content), [structured output](https://aistudio.google.com/docs/structured-output).

### Kết quả đã xác minh ngày 15/12/2026

- 44 bài kiểm thử chat/Gemini qua; provider giả lập trong tests, không dùng API key thật.
- Backend local đã bật AI_CHAT_ENABLED và chạy bản mới. Một câu hỏi ưu đãi gửi Gemini thật trả HTTP 200 trong khoảng 4 giây, tính đúng hai trần giảm 50.000đ và số tiền còn 500.000đ từ giá gốc 600.000đ.
- Câu hỏi chọn sân trong nhà tại Mỹ Đình, Hà Nội dưới 200.000đ/giờ trả HTTP 200 trong khoảng 6,3 giây. Mã #1/#2 được kiểm tra lại và frontend nhận tên/giá thật từ PostgreSQL, mỗi sân 180.000đ/giờ. Không khẳng định còn trống.
- Hai lời gọi thực không tạo booking hoặc giao dịch, tài khoản demo vẫn có 25 giờ tích lũy. Kết quả thử lưu riêng trong `.local/gemini-live-discount.json` và `.local/gemini-live-courts.json`, không đưa vào Git. Thời gian/quota thực tế có thể khác ở các lần gọi sau.

## Bước 7 — giao diện chat và sân gợi ý

### Cách sử dụng

Mở frontend `http://localhost:5173`, bấm **Trợ lý AI** góc dưới bên phải. Khách chưa đăng nhập thấy hướng dẫn đăng nhập; sau đăng nhập có thể nhập câu hỏi hoặc chọn một câu gợi ý rồi bấm Gửi. Enter gửi, Shift+Enter xuống dòng, Escape thu gọn chat.

Phản hồi AI là văn bản có xuống dòng. Nếu có sân gợi ý, mỗi thẻ hiển thị tên sân, cơ sở, thành phố, loại sân và giá mỗi giờ; nút **Xem sân** mở `/courts/:id` để kiểm tra ngày/giờ và đặt qua luồng hiện có. Chat không tạo booking hoặc gọi thanh toán.

### Phân chia code frontend

- `src/components/AIChatBox.jsx`: ChatSession giữ open/input/turns/sending. Mỗi lượt có câu hỏi, câu trả lời/thẻ sân và trạng thái pending/done/error. Component được gắn vào Layout nên chuyển trang vẫn giữ hội thoại; session được key bằng user.id để reset khi logout/đổi tài khoản.
- `src/api/chatApi.js`: POST `/chat/messages` qua axiosClient hiện có. JWT được interceptor gắn tự động; timeout riêng 75 giây để không bị giới hạn Axios mặc định 15 giây trước backend. Gemini API key không có ở frontend.
- `src/utils/chatUtils.js`: lấy tối đa 5 lượt hỏi–đáp đã thành công làm history (10 tin), cắt mỗi nội dung tới giới hạn 2.000 ký tự của backend và không cắt giữa emoji. Lượt đang chờ/lỗi không gửi lại thành history; câu hỏi hiện tại gửi riêng trong message.
- `src/components/ChatCourtCard.jsx`: thẻ sân gọn; dùng id hợp lệ từ backend để tạo đường dẫn nội bộ. Không lấy link từ văn bản AI.
- `src/index.css`: khung cố định, cuộn riêng phần hội thoại, ô nhập ở dưới; responsive, bao gồm xử lý chiều rộng không tính nhầm thanh cuộn.

`sendChatMessage` chuẩn hóa response, chỉ giữ tối đa 3 thẻ có mã nguyên dương an toàn, thông tin/giá hợp lệ. Nội dung được render bằng `{turn.answer}` của React và white-space: pre-wrap, không dùng dangerouslySetInnerHTML/HTML từ model.

### Chờ, lỗi và vòng đời

Khi gửi, giao diện thêm ngay câu hỏi và hiển thị Đang tìm câu trả lời; nút gửi tắt để tránh gửi đôi. Có thể thu gọn chat trong lúc chờ rồi mở lại. Lỗi quota/timeout/kết nối/thay đổi danh mục được hiển thị bằng thông báo tiếng Việt, không làm mất câu hỏi.

Nút **Thử lại câu hỏi** cập nhật đúng lượt lỗi cuối, không thêm bản sao câu hỏi. Mỗi lần retry vẫn tính một lượt theo rate limit backend. Có thể hỏi câu khác thay vì retry.

Nút **+** bắt đầu cuộc trò chuyện mới, xóa nội dung/draft và hủy chờ phía frontend. AbortController cũng được hủy khi session unmount/logout; mọi phản hồi cũ được bỏ qua nếu request không còn là request hiện tại. Hủy trên giao diện không bảo đảm dừng lời gọi Google đã bắt đầu ở backend, lượt đó có thể vẫn tính quota.

Frontend giữ tối đa 20 lượt gần nhất trong RAM. Thu gọn/mở lại và chuyển trang giữ state; reload trang, logout hoặc đổi tài khoản xóa hội thoại. Không lưu nội dung vào localStorage hoặc PostgreSQL. Khung chat có role dialog/log, nhãn ô nhập/nút, trạng thái được thông báo, hỗ trợ bàn phím và reduced motion.

### Đã kiểm tra

- 5 bài unit frontend bằng `npm test`: giới hạn lịch sử, loại lượt lỗi/pending, cắt nội dung đúng giới hạn, xử lý response/link và thông báo lỗi.
- `npm run lint` và `npm run build` qua; không thêm thư viện.
- Trình duyệt với Gemini thật: câu hỏi 6h × 100.000đ có voucher trả 500.000đ; hỏi tiếp không dùng voucher trả 550.000đ. Lỗi kết nối ban đầu hiển thị đúng và retry thành công trên cùng lượt.
- Có hai thẻ sân #1/#2 giá 180.000đ/giờ; Xem sân mở đúng `/courts/1`, mở lại chat còn hội thoại.
- Viewport 390×844: khung chat/ô nhập/nút gửi nằm trong màn hình; đã sửa lỗi width dùng vw có tính thanh cuộn.
- Shift+Enter thêm xuống dòng không gửi; Escape đóng chat; logout xóa hội thoại và chỉ còn lời mời đăng nhập.
- Không tạo booking hay thay đổi dữ liệu khi kiểm tra giao diện. Tab kiểm thử dùng tài khoản demo riêng với trình duyệt in-app.

## Các bước tiếp theo

1. Cùng người dùng thử thêm nhu cầu thực tế và điều chỉnh trải nghiệm nếu cần.
2. Nếu mở rộng tính năng xác nhận lịch trống trong chat, cần truy vấn lịch theo ngày/giờ cụ thể; ACTIVE không đồng nghĩa còn trống.

## Quy tắc nghiệp vụ cần giữ

- Booking trên 5 giờ: giảm 10%, tối đa 50.000đ; đúng 5 giờ chưa được giảm.
- Mỗi 20 giờ đã thanh toán và chơi xong: một voucher 10%, tối đa 50.000đ, hạn 30 ngày.
- Giảm thời lượng trước, rồi áp dụng một voucher; số tiền chính thức do backend tính.
- AI tư vấn và hướng dẫn, không tự xác nhận thanh toán. Thanh toán MB/SePay đã kiểm thử tiền thật; xem [báo cáo E2E](../docs/SEPAY_E2E_2026-12-17.md)../PROJECT_STATUS.md`.
