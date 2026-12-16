# Backend — PostgreSQL

Backend dùng Java 17, Spring Boot và PostgreSQL. Các entity và `src/main/resources/data.sql` được dùng lại từ code của team.

Hướng dẫn chạy hằng ngày trên máy hiện tại và demo HTTPS: [RUN_LOCAL.md](../RUN_LOCAL.md). AI chat Gemini: [AI_CHAT.md](AI_CHAT.md). Thanh toán MB/SePay đã kiểm thử tiền thật; xem [báo cáo E2E](../docs/SEPAY_E2E_2026-12-17.md).md](../PROJECT_STATUS.md).

Luồng thanh toán MB/SePay và hướng dẫn xác minh giao dịch: [PAYMENTS.md](./PAYMENTS.md).
Ưu đãi booking trên 5 giờ, tích lũy 20 giờ và voucher: [DISCOUNTS.md](./DISCOUNTS.md).

## Cấu hình và chạy

1. Tạo database PostgreSQL nếu chưa có. Với database đang dùng, giữ nguyên địa chỉ và tài khoản hiện tại.
2. Sao chép `.env.example` thành `.env` **chỉ khi chưa có `.env`**, rồi điền `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`. Không commit mật khẩu. Ứng dụng tự đọc `.env` khi chạy từ thư mục `backend` hoặc gốc repo; biến môi trường được ưu tiên.
3. Chạy từ thư mục `backend` bằng PowerShell:

   ```powershell
   ./scripts/Initialize-Postgres.ps1
   ./mvnw.cmd spring-boot:run
   ```

   Nếu client PostgreSQL chưa nằm trong PATH, truyền `-PostgresBin 'C:/Program Files/PostgreSQL/18/bin'` cho script. Có thể dùng `-EnvFile` để chỉ định file cấu hình khác.
   Maven cần `JAVA_HOME` trỏ đến JDK 17. Sau khi đổi nhánh hoặc bỏ code cũ, chạy `./mvnw.cmd clean verify` một lần để loại cấu hình còn sót trong `target` và chạy kiểm thử. Các fixture của test truy vấn được rollback sau mỗi test.

## Bảo toàn dữ liệu

- Backend dùng `ddl-auto=validate` và `spring.sql.init.mode=never`: khởi động bình thường chỉ kiểm tra schema, không tạo lại bảng hay nạp seed.
- Script tạo bản sao lưu PostgreSQL dạng custom trong `.local/backups/` trước khi sửa schema. Lưu bản sao này ở nơi riêng tư vì có dữ liệu người dùng và password hash.
- Thay đổi schema và nạp seed nằm trong cùng một transaction; có lỗi thì rollback. Script bổ sung `facilities.map_layout`, `bookings.decision_note`, giữ nguyên các cột cũ và giá trị đang có. Các cột cũ không còn được entity của team sử dụng (`latitude`, `longitude`, `price_per_hour`, `hold_expires_at`) được cho phép NULL để code team có thể tạo bản ghi mới.
- Chỉ nạp nguyên dữ liệu mẫu của team khi **cả 5 bảng đều trống**. Nếu bất kỳ bảng nào có dữ liệu, bỏ qua toàn bộ seed để tránh trùng email, ID, khóa ngoại và courtId trong sơ đồ sân. Chạy lại script không nhân đôi dữ liệu.
- Nếu còn booking mang trạng thái cũ như `AWAITING_PAYMENT` hoặc `CONFIRMED`, script dừng và rollback để team thống nhất cách chuyển trạng thái trước; không tự sửa bản ghi cũ.
- Dữ liệu mẫu giữ nguyên ngày booking của team trong tháng 12/2026; không tự dời lịch.

## Khôi phục bản sao lưu

Dùng `pg_restore` để khôi phục file `.dump` vào một database trống riêng, kiểm tra dữ liệu trước khi đổi `DB_URL`. Không dùng tùy chọn xóa bảng trên database đang làm việc.
