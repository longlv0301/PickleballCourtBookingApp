# Nhận tiền thật bằng MB + SePay

## Điều kiện và kích hoạt

1. Dùng tài khoản SePay của chính dự án tại https://my.sepay.vn; liên kết tài khoản **MB chính chủ bằng API ngân hàng**, hoàn tất các bước xác thực/đồng ý trên ngân hàng. QR tĩnh đơn thuần chưa đủ để web xác minh tiền vào. Kiểm tra điều kiện/gói dịch vụ đang áp dụng trên SePay trước khi liên kết.
2. Tắt **Test Mode**, vào **Cấu hình Công ty → API Access**, tạo API token Production. SePay hiện cấp token với quyền API rộng (tài khoản/giao dịch và các tính năng API khác); giữ token ở backend. Không gửi token, mật khẩu MB, CCCD hoặc OTP qua chat.
3. Mở PowerShell tại `backend`, chạy `./scripts/Configure-SePay.ps1`. Script nhận token bằng ô nhập ẩn, chỉ GET danh sách tài khoản từ API Production, chọn đúng tài khoản MB đã liên kết, hiển thị người nhận và xin xác nhận trước khi lưu `.env`. Script không liên kết ngân hàng hay chuyển tiền thay người dùng.
4. Khởi động lại backend. Tạo **đơn mới** để nhận link `/payment/bank/SP...`. Booking có giao dịch của phương thức cũ sẽ không được chuyển sang nhà cung cấp khác để tránh ghi nhận hai lần.

Các biến backend:

```properties
SEPAY_ENABLED=true
SEPAY_API_TOKEN=<token Production, không đưa vào frontend/Git>
SEPAY_BANK_ACCOUNT_ID=<ID tài khoản MB do API v2 trả về; giữ nguyên cả tiền tố nếu có>
SEPAY_ACCOUNT_NUMBER=<số tài khoản nhận>
SEPAY_ACCOUNT_NAME=<tên chủ tài khoản do SePay trả về>
SEPAY_CHECKOUT_URL=http://localhost:5173/payment/bank
```

Mặc định `SEPAY_ENABLED=false`: checkout trả 503 cho đến khi cấu hình SePay hợp lệ. Khi SePay được chọn nhưng cấu hình thiếu, checkout trả `503 PAYMENT_NOT_CONFIGURED`, không hiển thị QR nhận tiền. Cấu hình hiện áp dụng **một tài khoản MB nhận tiền chung cho ứng dụng**, chưa hỗ trợ chia tiền cho từng chủ sân.

## Luồng và xác nhận

- `POST /api/v1/bookings/{id}/pay`: JWT người đặt, kiểm tra tài khoản ACTIVE, hạn giữ chỗ/voucher, lấy giá từ database và tạo mã `SP` + 24 ký tự. Gọi lại dùng cùng attempt đang chờ, không kéo dài hạn.
- `GET /api/v1/payments/sepay/{reference}`: JWT đúng người đặt, trả thông tin người nhận, tiền, nội dung và URL QR. QR dùng dịch vụ `https://vietqr.app/img` của SePay; dịch vụ nhận số tài khoản, số tiền và mã đơn để tạo ảnh. Không gửi API token tới dịch vụ ảnh hoặc trình duyệt.
- `POST /api/v1/payments/sepay/{reference}/sync`: JWT đúng người đặt; backend tự GET `https://userapi.sepay.vn/v2/transactions` qua TLS + Bearer token. Client không thể truyền số tiền, trạng thái thành công hay chứng từ để duyệt đơn.
- Backend kiểm tra tiền vào tự động mỗi 15 giây khi có giao dịch SePay của ứng dụng trong 24 giờ gần nhất. Thao tác kiểm tra trên giao diện dùng chung giới hạn tối đa một lượt truy vấn provider mỗi 15 giây. Không cần IPN hoặc public tunnel cho cách truy vấn này; backend phải chạy và truy cập Internet.
- Chỉ xác nhận khi khớp ID tài khoản ngân hàng, số tài khoản nhận, mã nội dung đầy đủ và duy nhất, số tiền, loại giao dịch tiền vào, thời gian hợp lệ. ID do SePay cấp được giữ nguyên (UUID hoặc mã có tiền tố), không tự đổi sang ID khác. Khóa booking và mã chứng từ duy nhất chống ghi nhận lặp. Lưu `SEPAY-<ID giao dịch>` vào `paymentRef`.
- Chuyển thiếu/thừa tiền, sau hủy/hết hạn, tài khoản bị khóa, voucher không còn hợp lệ hoặc chuyển thêm lần nữa: `REVIEW_REQUIRED`, không tự giành lại sân. Chủ sân phải đối soát với dữ liệu ngân hàng; chưa có chức năng hoàn tiền tự động.
- Trang thanh toán hiển thị thông tin đơn liên tục; kiểm tra tiền vào ở nền. Khi backend xác nhận `APPROVED`, chuyển sang trang kết quả ngay. Không dựa vào lời khai “đã chuyển” hoặc ảnh chụp chuyển khoản để duyệt đơn.

## Kiểm tra tiền thật cuối cùng

Chỉ thực hiện sau khi hoàn tất liên kết và xác minh đúng người nhận. Người dùng tự xác nhận giao dịch chuyển tiền trong ứng dụng ngân hàng; Codex không thực hiện giao dịch ngân hàng thật. Tạo booking còn hạn, chuyển đúng số tiền và giữ nguyên mã `SP...`; đối chiếu trang kết quả, booking `APPROVED`, `paidAt` và `paymentRef` trong database. Đến khi thấy đủ bằng chứng, không coi luồng tiền thật đã pass.

Với chuyển khoản đến sau 24 giờ, app tắt lâu, hoặc SePay chưa đồng bộ lịch sử, cần kiểm tra/đối soát bổ sung. Đây là cửa sổ kiểm tra tự động phục vụ thanh toán trong hạn 10 phút, không thay thế đối soát ngân hàng dài hạn.

## Tài liệu chính thức

- Ngân hàng hỗ trợ: https://developer.sepay.vn/vi/sepay-webhooks/tai-khoan-ngan-hang
- API v2 và token: https://developer.sepay.vn/vi/sepay-api/v2/bat-dau-nhanh
- Giao dịch v2: https://developer.sepay.vn/vi/sepay-api/v2/giao-dich/danh-sach
- Quyền token: https://docs.sepay.vn/tao-api-token.html
- VietQR: https://docs.sepay.vn/tao-qr-code-vietqr-dong.html
