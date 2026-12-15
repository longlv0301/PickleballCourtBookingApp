# Tiến độ và việc đang chờ

Cập nhật ngày 15/12/2026 (Asia/Ho_Chi_Minh).

## Đã triển khai

- Backend dùng PostgreSQL; migration có backup và giữ dữ liệu hiện có.
- Luồng VNPAY Sandbox, giữ chỗ, kiểm tra chữ ký IPN, đối soát callback muộn.
- Booking trên 5 giờ giảm 10%, tối đa 50.000đ. Mỗi 20 giờ đã thanh toán và chơi xong nhận voucher 10%, tối đa 50.000đ, hạn 30 ngày. Hai ưu đãi cộng dồn theo thứ tự giảm thời lượng rồi một voucher.
- Kiểm thử backend: 33 bài qua; frontend lint/build qua và đã kiểm tra giao diện.
- Chỉ trên database local: tài khoản `demo20h@example.test` / `123456` có 25 giờ tích lũy (20h ban đầu + 5h bổ sung), đã cấp một voucher. Dữ liệu này không tự seed khi khởi động.

## VNPAY — đang chờ hỗ trợ kỹ thuật

- Người dùng đang chờ VNPAY kiểm tra cấu hình IPN của tài khoản Sandbox mới. Đầu mối trong email đăng ký: `kythuatctt@vnpay.vn`.
- Giao dịch thử booking #61 trả về trình duyệt `resultCode=00` nhưng backend chưa nhận IPN; đơn đã hết hạn. Không tự chuyển đơn sang APPROVED từ Return URL.
- Endpoint IPN qua HTTPS đã kiểm tra truy cập được, trả mã 97 đúng khi không có chữ ký. Chưa xác nhận được URL IPN thực tế đang gắn với terminal trên phía VNPAY.
- API truy vấn giao dịch đã thử chỉ đọc nhưng trả mã 99, chưa đủ căn cứ xác nhận thanh toán.
- Sau khi hỗ trợ phản hồi: kiểm tra URL tunnel hiện tại, đăng ký lại IPN nếu cần, thử booking mới, xác nhận IPN hợp lệ, đúng số tiền và trạng thái trong PostgreSQL.
- Quick Tunnel đổi URL khi mở phiên mới; đối chiếu cấu hình đang chạy, không lấy URL cũ trong lịch sử làm mặc định.
- Không lưu khóa bí mật vào Git. Chi tiết vận hành: [backend/PAYMENTS.md](backend/PAYMENTS.md).

## Đang chuyển sang

AI chat box được làm cùng người dùng từng bước để hiểu luồng hoạt động.
- Đã chọn Gemini API Free Tier để chạy thử miễn phí trong hạn mức. Phạm vi: tư vấn sân theo nhu cầu, hướng dẫn thanh toán và giải thích ưu đãi.
- Bước 1: thêm biến cấu hình backend và hướng dẫn API key; cờ AI mặc định tắt.
- Bước 2: thêm ChatRequest/ChatResponse, giới hạn nội dung và lịch sử, kiểm tra vai trò tin nhắn; chưa có endpoint/gọi Gemini.
- Bước 3: thêm POST /api/v1/chat/messages, xác thực JWT, validation và kiểm tra tài khoản ACTIVE. Khi AI tắt trả 503 CHAT_DISABLED; khi bật trả 503 CHAT_NOT_READY vì chưa nối Gemini.
- Đã qua 12 bài kiểm thử chat; backend local đã chạy bản endpoint mới và xác minh HTTP 401/400/503. Tài khoản demo vẫn có 25 giờ tích lũy.
- Bước 4: thêm truy vấn PostgreSQL lấy thông tin sân/cơ sở ACTIVE vào DTO công khai, giới hạn 50 sân và mô tả 300 ký tự, đánh dấu danh mục bị cắt. ChatService đã nối bước đọc dữ liệu trước phần tạo câu trả lời; chưa gọi Gemini.
- Đã qua 20 bài kiểm thử chat, gồm lọc trạng thái sân/cơ sở, ánh xạ dữ liệu thực PostgreSQL, giới hạn danh mục và mô tả.
- Bước 5: thêm ChatPromptBuilder và ai/chat-system.txt để tạo systemInstruction cùng contents JSON chứa câu hỏi, lịch sử, ngày server và danh mục sân. Chính sách ưu đãi/tư vấn/thanh toán được đặt ở hướng dẫn server; chưa gọi Gemini.
- Đã qua 26 bài kiểm thử chat và đóng gói/khởi động backend với prompt builder mới. Payload giả lập để học nằm ở backend/target/chat-prompt-example.json (build artifact, không đưa vào Git).
- Bước 6: thêm GeminiChatClient, decoder JSON, giới hạn 5 lượt/tài khoản/phút và 2 lời gọi đồng thời. Backend kiểm tra mã sân trong snapshot rồi đọc lại dữ liệu ACTIVE trước khi trả ChatResponse; chưa có giao diện chat.
- Đã qua 44 bài kiểm thử chat/Gemini. Đã bật AI_CHAT_ENABLED trong .env local và khởi động backend mới.
- Kiểm tra Gemini thật ngày 15/12/2026: câu hỏi ưu đãi trả HTTP 200 khoảng 4 giây, tính đúng 600.000đ → 550.000đ → 500.000đ; câu hỏi chọn sân trả HTTP 200 khoảng 6,3 giây, gợi ý sân #1/#2 giá 180.000đ/giờ được đối chiếu lại PostgreSQL. Tài khoản demo vẫn có 25 giờ tích lũy.
- Bước 7: đã thêm giao diện AIChatBox ở góc dưới màn hình, chatApi dùng JWT, câu trả lời văn bản và thẻ sân gợi ý. Có trạng thái chờ/lỗi/thử lại, tối đa 5 lượt hỏi–đáp thành công gửi làm lịch sử, giữ hội thoại khi chuyển trang và xóa khi đăng xuất/đổi tài khoản.
- Frontend: 5 unit tests qua, lint/build qua, kiểm tra Gemini thật qua UI. Thử lại lỗi kết nối thành công; câu hỏi nối tiếp hiểu ngữ cảnh; mở đúng sân #1 từ thẻ; viewport 390px nằm trọn màn hình. Dữ liệu hội thoại chỉ ở RAM, không lưu database/localStorage.
- Hướng dẫn chạy local và mở HTTPS bằng Cloudflare: [RUN_LOCAL.md](RUN_LOCAL.md). Bao gồm backend/IPN và phương án hai tunnel để chia sẻ cả frontend.
- Tiếp theo: cùng người dùng rà soát câu hỏi và cải thiện trải nghiệm nếu cần.
- VNPAY tiếp tục chờ hỗ trợ kỹ thuật như ghi chú phía trên.
