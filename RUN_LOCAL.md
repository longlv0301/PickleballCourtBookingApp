# Chạy local và demo HTTPS bằng Cloudflare

Hướng dẫn cho máy Windows đang dùng dự án tại `D:\PickleballCourtBookingApp`. Các cấu hình DB/Gemini/VNPAY thật nằm trong `backend/.env`, không đưa lên Git. Không chép đè file `.env` hiện có bằng file mẫu.

**VNPAY vẫn đang chờ hỗ trợ kỹ thuật kiểm tra IPN.** Chat Gemini đã chạy và kiểm thử thực tế; việc mở tunnel không tự giải quyết cấu hình merchant bên VNPAY. Xem [PROJECT_STATUS.md](PROJECT_STATUS.md), [thanh toán](backend/PAYMENTS.md) và [AI chat](backend/AI_CHAT.md).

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

## 2. HTTPS cho backend và IPN — frontend vẫn mở local

Giữ Terminal 1/2 đang chạy. Trong Terminal 3:

```powershell
cloudflared tunnel --url http://127.0.0.1:8080
```

cloudflared in một URL như `https://backend-demo.trycloudflare.com`. Đây chỉ là ví dụ: lấy **URL thật vừa in trên terminal**, không dùng hostname cũ trong lịch sử chat.

Trong `backend/.env`, sửa riêng các dòng URL:

```dotenv
VNPAY_RETURN_URL=https://backend-demo.trycloudflare.com/api/v1/payments/vnpay/return
FRONTEND_PAYMENT_RETURN_URL=http://localhost:5173/payment/result
```

Sau đó khởi động lại backend ở Terminal 1. Return URL là đường trình duyệt quay về; frontend local chỉ dùng được trên máy đang chạy app.

**IPN URL cần VNPAY cấu hình/kiểm tra trên đúng merchant:**

```text
https://backend-demo.trycloudflare.com/api/v1/payments/vnpay/ipn
```

Kiểm tra đường đi HTTPS bằng yêu cầu không có chữ ký:

```powershell
Invoke-RestMethod 'https://backend-demo.trycloudflare.com/api/v1/payments/vnpay/ipn'
```

Kết quả dự kiến `RspCode=97` (Invalid signature): tunnel đã tới endpoint, không phải xác nhận thanh toán. Không đặt trang đăng nhập/email PIN/CAPTCHA trước IPN vì VNPAY gọi server-to-server. Việc merchant chưa nhận IPN đang chờ hỗ trợ kỹ thuật; không tự sửa booking thành APPROVED từ Return URL hoặc lời trả lời AI.

## 3. Chia sẻ cả giao diện để người khác demo

Muốn mở từ điện thoại/máy khác qua Internet thì cần **hai tunnel**, không chỉ tunnel backend. Trình duyệt người xem không thể gọi localhost:8080 trên máy bạn.

1. Giữ tunnel backend ở Terminal 3. Sửa `frontend/.env` sang backend HTTPS thật:

   ```dotenv
   VITE_API_URL=https://backend-demo.trycloudflare.com/api/v1
   ```

2. Khởi động lại frontend ở Terminal 2. Trong Terminal 4, mở tunnel cho giao diện:

   ```powershell
   cloudflared tunnel --url http://127.0.0.1:5173
   ```

3. Lấy URL frontend mới, ví dụ `https://frontend-demo.trycloudflare.com`. Dừng frontend bằng Ctrl+C ở Terminal 2 rồi chạy lại tại chính terminal đó, chỉ cho phép hostname vừa cấp:

   ```powershell
   $env:__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS = 'frontend-demo.trycloudflare.com'
   npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
   ```

   Thay bằng hostname thật, không có `https://` hoặc đường dẫn. Không cần sửa vite.config.js hay đặt allowedHosts=true. Tunnel ở Terminal 4 vẫn giữ nguyên khi frontend khởi động lại.

4. Trong `backend/.env`, đặt đường kết quả về frontend công khai:

   ```dotenv
   VNPAY_RETURN_URL=https://backend-demo.trycloudflare.com/api/v1/payments/vnpay/return
   FRONTEND_PAYMENT_RETURN_URL=https://frontend-demo.trycloudflare.com/payment/result
   ```

   Khởi động lại backend sau khi sửa. IPN vẫn dùng URL backend ở mục 2, không dùng URL frontend.

5. Chia sẻ **URL frontend**. Người xem đăng nhập app để dùng chat; backend gọi Gemini bằng khóa server. Không chia sẻ file `.env`.

Nếu quay lại chạy hoàn toàn local, đổi frontend/.env về `http://localhost:8080/api/v1`, đổi FRONTEND_PAYMENT_RETURN_URL về `http://localhost:5173/payment/result`, rồi restart các tiến trình liên quan.

## 4. Các tình huống thường gặp

| Hiện tượng | Xử lý |
| --- | --- |
| Cổng 8080/5173 đang dùng | Dùng phiên đã chạy hoặc dừng đúng phiên cũ trước; không mở thêm một server cùng cổng |
| Backend báo connection refused | Kiểm tra PostgreSQL đang chạy, cổng 5434 và cấu hình DB_URL |
| Vite báo Blocked request / host not allowed | Thêm đúng hostname frontend vào biến __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS rồi restart frontend |
| Frontend HTTPS không tải được API | Kiểm tra VITE_API_URL trỏ backend HTTPS thật, không để localhost hoặc HTTP; restart frontend |
| Tunnel trả 502 | Backend/frontend tương ứng chưa chạy hoặc tunnel trỏ sai cổng |
| Sửa .env nhưng app chưa đổi | Backend/Vite đọc cấu hình lúc khởi động; cần restart tiến trình tương ứng |
| Chat báo hết hạn mức | Đợi cửa sổ rate limit hoặc quota Free Tier; không tự nâng billing để chữa lỗi |
| VNPAY Return code 00 nhưng vẫn chờ | Kiểm tra IPN với kỹ thuật VNPAY; trạng thái thanh toán phải do backend xác nhận hợp lệ |

Nếu backend đang được chạy nền bởi phiên Codex trước, thay vì terminal hiện tại, có thể dừng **đúng tiến trình đã xác minh** từ gốc repo:

```powershell
cd D:\PickleballCourtBookingApp
$localBackendProcessId = [int](Get-Content '.\.local\postgres-backend.pid')
$localBackendProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$localBackendProcessId"
$expectedBackendJar = Join-Path (Get-Location) 'backend\target\mock-0.0.1-SNAPSHOT.jar'
if ($localBackendProcess -and $localBackendProcess.CommandLine.Contains($expectedBackendJar)) {
    Stop-Process -Id $localBackendProcessId
} else {
    Write-Host 'PID đã thay đổi hoặc không phải backend này; không dừng tiến trình.'
}
```

Với frontend, dừng bằng Ctrl+C ở terminal đã mở Vite. Không dùng lệnh dừng toàn bộ java.exe/node.exe vì có thể ảnh hưởng ứng dụng khác. Dừng backend JAR trước khi chạy clean/package trên Windows để tránh file JAR đang bị khóa.

Quick Tunnel phục vụ thử nghiệm, hostname đổi khi mở phiên tunnel mới và hết hiệu lực khi tắt cloudflared. Mỗi lần đổi URL cần cập nhật URL trong `.env`, allowed host của frontend và IPN phía VNPAY nếu có thay đổi. Chat hiện dùng JSON thông thường, không dùng SSE.

Nguồn: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [Vite allowedHosts](https://vite.dev/config/server-options.html#server-allowedhosts).
