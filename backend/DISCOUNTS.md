# Giảm giá và voucher giờ chơi

## Quy tắc đã chốt

- **Đặt trên 5 giờ trong một booking:** giảm 10% tiền giờ của toàn booking, tối đa **50.000đ**. Đúng 5 giờ không được giảm. Các booking ngắn không cộng lại để đạt ngưỡng này.
- **Giờ tích lũy:** chỉ cộng thời lượng của booking `APPROVED`, có `paid_at` xác nhận thanh toán và đã qua thời điểm kết thúc theo `Asia/Ho_Chi_Minh`. Lưu bằng phút để không làm tròn mất các phần giờ.
- **Mỗi 20 giờ tích lũy:** nhận 1 voucher giảm 10%, tối đa **50.000đ**, hiệu lực 30 ngày từ lúc phát hành. Mốc 40 giờ nhận voucher tiếp theo, tổng giờ tích lũy không bị trừ khi dùng voucher.
- **Cộng dồn:** giảm ưu đãi trên 5 giờ trước, sau đó tính 1 voucher trên giá còn lại. Mỗi ưu đãi có trần 50.000đ riêng. Làm tròn từng khoản tới đồng VND theo HALF_UP.

| Booking, đơn giá | Giảm trên 5 giờ | Voucher | Thanh toán |
| --- | ---: | ---: | ---: |
| 5h × 100.000đ, không voucher | 0đ | 0đ | 500.000đ |
| 6h × 100.000đ, không voucher | 50.000đ | 0đ | 550.000đ |
| 6h × 100.000đ, có voucher | 50.000đ | 50.000đ | 500.000đ |
| 6h × 10.000đ, có voucher | 6.000đ | 5.400đ | 48.600đ |

Frontend đã mở thời lượng dài hơn 3 giờ, giới hạn theo khung lựa chọn 06:00–22:00 và các giờ còn trống. Backend tiếp tục kiểm tra giờ hoạt động thực tế của cơ sở và chặn đặt trùng.

## Sử dụng

1. Vào **Hồ sơ → Giờ tích lũy & Voucher** để xem số giờ, tiến độ mốc 20 giờ, mã voucher, hạn dùng và trạng thái.
2. Trong form đặt sân, chọn ngày, giờ và một voucher khả dụng nếu có. Bảng giá hiển thị giá gốc, từng khoản giảm và thành tiền do server báo giá.
3. Khi tạo booking, server khóa dữ liệu, tính lại giá và giữ voucher cho đơn trong thời hạn thanh toán. Nếu voucher hết hạn sớm hơn 10 phút, thời hạn giữ chỗ được rút ngắn tới hạn voucher.
4. API thanh toán SePay lấy **thành tiền đã giảm từ database**. Không nhận giá hoặc phần trăm giảm từ frontend. Đổi giá sân sau khi tạo đơn không đổi giá của đơn đã tạo.
5. Thanh toán được xác nhận hợp lệ mới chuyển voucher sang `USED`. Thanh toán thất bại vẫn giữ voucher để thử lại trong hạn; hủy/hết hạn booking giải phóng voucher nếu voucher vẫn còn hiệu lực.
6. Giao dịch thành công đến sau khi đơn hủy/hết hạn được đưa vào đối soát, không đốt voucher đã giải phóng hoặc được giữ cho một đơn khác.

Job cộng giờ chạy mỗi 30 giây. Mở trang Hồ sơ cũng đồng bộ các booking đã đủ điều kiện. Mỗi booking chỉ được cộng một lần và mỗi mốc chỉ phát hành một voucher, kể cả khi nhiều request/job chạy đồng thời. Voucher vừa nhận được dành cho các booking tạo sau đó; không tự tính lại đơn đã có.

## API

- `GET /api/v1/discounts/me` (JWT): tổng phút/giờ, mốc tiếp theo và danh sách voucher của chính tài khoản.
- `POST /api/v1/bookings/quote` (JWT): body giống tạo booking, thêm `voucherCode` tùy chọn; chỉ báo giá, không giữ chỗ hoặc giữ voucher.
- `POST /api/v1/bookings`: có thể gửi `voucherCode`; server kiểm tra chủ sở hữu, hạn dùng, trạng thái và khóa voucher khi giữ cho booking.
- Booking DTO bổ sung `basePricePerHour`, `originalPrice`, `bulkDiscount`, `voucherDiscount`, `voucherCode`, `loyaltyCreditedAt`, `loyaltyEarnedMinutes`.

## PostgreSQL và dữ liệu cũ

Chạy `scripts/Initialize-Postgres.ps1` từ thư mục backend. Script tạo backup trước, chạy `discounts.sql` trong cùng transaction với các migration khác. Không xóa bảng, booking hoặc sửa tổng tiền cũ; chỉ bổ sung cột, bảng và ràng buộc.

Các booking cũ giữ nguyên số tiền đã lưu và không được giảm giá hồi tố. Booking chỉ có trạng thái `APPROVED` nhưng không có `paid_at` không được tự suy diễn đã thanh toán để cộng điểm. Booking đã có chứng từ thanh toán và chơi xong được cộng theo cùng quy tắc, không cần nạp lại seed.

Voucher không thể chuyển sang tài khoản khác hoặc giữ cho hai booking đồng thời. Lịch sử voucher giữ liên kết tới booking đã sử dụng; giữ chỗ/hủy và callback thanh toán được cập nhật trong transaction để tránh dùng hai lần.

## Kiểm thử

`mvnw.cmd verify` kiểm tra mốc đúng 5h/trên 5h, hai trần 50.000đ, thứ tự cộng dồn, giá snapshot, cộng giờ sau khi chơi, các mốc 20h/40h, phần giờ lẻ, voucher hết hạn/khác chủ/đã dùng, giữ–hủy–hết hạn, thanh toán thất bại hoặc muộn và các tình huống đồng thời.

Các fixture được rollback hoặc chỉ dọn đúng dữ liệu kiểm thử riêng. Không tạo thanh toán thật trên SePay để chạy test.
