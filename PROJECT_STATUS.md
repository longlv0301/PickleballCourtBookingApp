# Tiến độ và việc đang chờ

Cập nhật ngày 14/12/2026 (Asia/Ho_Chi_Minh).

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

AI chat box tích hợp giao diện hiện có; cần chốt nhà cung cấp và cấu hình API key ở backend.
