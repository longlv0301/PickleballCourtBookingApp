# Tích hợp nhận tiền thật MB + SePay — 16/12/2026

## Đã triển khai

- Checkout chuyển khoản MB/VietQR theo booking, có số tiền từ database và nội dung `SP...` duy nhất.
- Backend truy vấn SePay API v2 Production, không phụ thuộc IPN/public tunnel. Lịch kiểm tra nền 15 giây và API kiểm tra tiền vào chỉ dành cho đúng người đặt.
- Đối chiếu tài khoản, mã chuyển khoản, tiền vào, số tiền và thời gian; khóa booking, lưu chứng từ `SEPAY-<UUID>` và chống lặp.
- Thiếu/thừa tiền, sau hủy/hết hạn và chuyển thêm được đánh dấu đối soát. Không duyệt đơn bằng lời khai khách hoặc tham số thành công trên trình duyệt.
- Trang kết quả hiển thị thông tin đơn trong lúc kiểm tra; bỏ màn hình loading toàn trang trong suốt chu kỳ chờ SePay.
- Script cấu hình token bằng ô nhập ẩn và chọn tài khoản MB từ API v2; chỉ bật sau khi người dùng xác nhận người nhận. Hướng dẫn: [backend/SEPAY.md](../backend/SEPAY.md).

## Kiểm tra

- 93 kiểm thử backend trong lần chạy 23:43–23:44: 0 failures, 0 errors. Trong đó 31 kiểm thử thanh toán, 16 kiểm thử SePay mới. Các dữ liệu ngân hàng trong test là fixture giả, không chuyển tiền.
- Frontend: build, ESLint và 5 kiểm thử hiện có đều pass.
- Lần `verify` chạy xong test nhưng đóng gói gặp khóa JAR do backend Windows đang chạy; đã dừng đúng tiến trình local và đóng gói lại bằng `mvnw -DskipTests package` thành công. Không cần chạy lặp toàn bộ test đã pass.
- Đã khởi động JAR mới: `.local/sepay-backend.log`. Kiểm tra API chuyển khoản không JWT trả 401; có JWT khi chưa cấu hình SePay trả 503 `PAYMENT_NOT_CONFIGURED`. Giao diện cũng hiển thị thông báo cần liên kết/cấu hình, không hiện QR nhận tiền.
- API SePay Production truy cập được (401 với yêu cầu không token); HEAD dịch vụ ảnh QR với dữ liệu mẫu trả 200.

## Trạng thái chưa hoàn tất

Người dùng đã đăng ký SePay và liên kết MB. Đã kiểm tra trực tiếp trang Ngân hàng SePay: tài khoản MB báo **Đã kết nối API**, Test mode đang tắt. Trang API Access chưa có API key; đã mở trang và cửa sổ nhập token ẩn để người dùng tự tạo token Production rồi chọn tài khoản nhận tiền.

Đã cập nhật xử lý ID SePay để giữ nguyên cả ID có tiền tố (không ép UUID theo ví dụ tài liệu). 17 kiểm thử SePay sau thay đổi này đều pass; JAR đã đóng gói và khởi động lại.

Đã hoàn tất cấu hình và kiểm thử tiền thật ngày 17/12/2026: booking #271 nhận 2.000 VND qua MB, SePay Production xác nhận đúng chứng từ; booking tự chuyển APPROVED và giao diện thành công. Đồng bộ lặp không ghi nhận thêm. Xem [báo cáo E2E](SEPAY_E2E_2026-12-17.md) cho bằng chứng và phạm vi kết luận. `SEPAY_ENABLED=true` ở cấu hình local riêng, không đưa khóa vào Git.

Sau khi người dùng liên kết MB, chạy `backend/scripts/Configure-SePay.ps1` trên máy để chọn đúng tài khoản, rồi khởi động lại backend và tạo booking mới. Người dùng tự xác nhận chuyển tiền trong ứng dụng ngân hàng; chỉ coi thành công khi chứng từ provider khớp và booking thực tế `APPROVED`.
