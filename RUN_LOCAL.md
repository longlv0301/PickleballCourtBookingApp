# Chạy local và demo HTTPS bằng Cloudflare

**Nhận tiền thật qua MB:** xem [backend/SEPAY.md](backend/SEPAY.md). Phương án SePay API v2 không cần tunnel callback; cần tài khoản SePay đã liên kết MB và cấu hình backend bằng [Configure-SePay.ps1](backend/scripts/Configure-SePay.ps1).

Hướng dẫn cho máy Windows đang dùng dự án tại `D:\PickleballCourtBookingApp`. Các cấu hình DB/Gemini/SePay thật nằm trong `backend/.env`, không đưa lên Git. Không chép đè file `.env` hiện có bằng file mẫu.

Thanh toán MB qua SePay đã kiểm thử tiền thật thành công. Xem [hướng dẫn thanh toán](backend/PAYMENTS.md) và [báo cáo E2E](docs/SEPAY_E2E_2026-12-17.md).

## 1. Chạy trên máy hiện tại

Nếu `http://localhost:5173` đã mở được ứng dụng thì không cần khởi động thêm một phiên backend/frontend. Chỉ chạy các bước dưới khi dịch vụ chưa chạy.

### PostgreSQL

Máy hiện tại có cluster riêng tại `.local/postgres18/data`, cổng **5434**. Cluster và dữ liệu không được commit. Kiểm tra từ gốc repo:

```powershell
cd D:\PickleballCourtBookingApp
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' status -D '.\.local\postgres18\data'
```

Nếu pg_ctl báo server chưa chạy, khởi động cluster hiện có:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' start -D '.\.local\postgres18\data' -l '.\.local\postgres18\server.log'
```

Giữ nguyên DB_URL/DB_USERNAME/DB_PASSWORD trong `backend/.env`. DB_URL của cluster này trỏ `127.0.0.1:5434/pickleball_db`. Không chạy initdb hoặc xóa/nạp lại database để khởi động hằng ngày.

Máy mới hoặc database khác: cài/tạo PostgreSQL của bạn, điền cấu hình riêng rồi xem [backend/README.md](backend/README.md). Tài khoản `demo20h@example.test` có 25 giờ chỉ có trên database local hiện tại, không tự xuất hiện sau git clone/pull.

### Terminal 1 — backend

```powershell
cd D:\PickleballCourtBookingApp\backend
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
.\mvnw.cmd spring-boot:run
```

Backend dùng cổng **8080**. Trong `.env`, giữ GEMINI_API_KEY đã điền và `AI_CHAT_ENABLED=true` để dùng chat. Không cần tunnel để chat hoạt động local.

Chỉ khi lần đầu tạo schema hoặc kéo code có migration mới, chạy trước khi mở backend:

```powershell
.\scripts\Initialize-Postgres.ps1 -PostgresBin 'C:\Program Files\PostgreSQL\18\bin'
```

Script tạo backup rồi cập nhật schema; bỏ seed khi có dữ liệu. Không cần chạy mỗi lần mở app.

### Terminal 2 — frontend

`frontend/.env` cho chế độ local:

```dotenv
VITE_API_URL=http://localhost:8080/api/v1
```

```powershell
cd D:\PickleballCourtBookingApp\frontend
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Nếu chưa có node_modules hoặc vừa cập nhật package-lock.json, chạy `npm ci` trước. `--strictPort` giúp dừng rõ ràng khi cổng đang bận, tránh Vite tự đổi cổng và tunnel trỏ nhầm.

Mở **http://localhost:5173**. Đăng nhập tài khoản demo local `demo20h@example.test` / `123456`, bấm **Trợ lý AI** góc dưới bên phải. Tài khoản seed chung của team có `user1@gmail.com` / `123456`.

### Kiểm tra nhanh

```powershell
Invoke-RestMethod 'http://localhost:8080/api/v1/courts?page=0&size=1'
```

Backend trả danh sách sân JSON là đã kết nối được. Mở thẳng `/` của backend có thể trả 404 vì đây là API server; giao diện nằm ở cổng 5173.

Chat có tối đa 5 yêu cầu/tài khoản/phút; quota Google có thể giới hạn thêm. Hội thoại giữ trong RAM của phiên trang và xóa khi reload/đăng xuất/đổi tài khoản.

## 2. Bật thanh toán MB qua SePay

Sau khi liên kết MB trên tài khoản SePay của dự án, chạy từ `backend`:

```powershell
./scripts/Configure-SePay.ps1
```

Nhập token Production ẩn, chọn người nhận và xác nhận. Khởi động lại backend để đọc `.env`. `POST /api/v1/bookings/{id}/pay` trả trang `/payment/bank/SP...` với QR, số tiền và mã chuyển khoản do server tạo. Backend kiểm tra API SePay mỗi 15 giây, tự xác nhận khi khớp chứng từ. Không cần public callback cho thanh toán local.

Trang kết quả `/payment/result?bookingId=...` đọc trạng thái database bằng JWT. Không nhập token vào biến `VITE_*` hoặc đưa `.env` vào Git. Backend phải chạy và có Internet trong lúc chờ tiền vào. Xem [PAYMENTS.md](backend/PAYMENTS.md) về sai số tiền, hết hạn và đối soát.

## 3. Chia sẻ ứng dụng qua HTTPS

Khi cần chia sẻ cho máy khác, triển khai backend/frontend trên host có HTTPS hoặc dùng tunnel thử nghiệm theo cấu hình của bạn. Frontend đặt `VITE_API_URL=https://<backend>/api/v1`; backend đặt `SEPAY_CHECKOUT_URL=https://<frontend>/payment/bank`. Khởi động lại dịch vụ sau khi đổi cấu hình và kiểm tra allowed hosts trong Vite. Token SePay chỉ nằm trên backend.

SePay dùng truy vấn API từ backend, không cần đăng ký callback khi thay hostname. URL Quick Tunnel có thể thay đổi khi khởi động lại. Không công khai PostgreSQL hoặc file `.env`.

## 4. Kiểm tra

```powershell
cd backend
./mvnw.cmd clean verify
cd ../frontend
npm test
npm run lint
npm run build
```

Test tự động không chạy lịch kiểm tra ngân hàng Production. Người dùng tự xác nhận mọi giao dịch tiền thật trong ứng dụng ngân hàng. Không thanh toán lại khi đã chuyển tiền mà chưa được đối soát.
