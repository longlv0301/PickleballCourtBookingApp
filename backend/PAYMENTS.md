# Thanh toán VNPAY Sandbox

## Cấu hình

Giữ nguyên các biến PostgreSQL trong `backend/.env`, điền thông tin sandbox do VNPAY cấp:

```properties
VNPAY_ENABLED=true
VNPAY_TMN_CODE=<TmnCode sandbox>
VNPAY_HASH_SECRET=<HashSecret sandbox>
VNPAY_PAYMENT_URL=https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html
VNPAY_RETURN_URL=http://localhost:8080/api/v1/payments/vnpay/return
FRONTEND_PAYMENT_RETURN_URL=http://localhost:5173/payment/result
BOOKING_HOLD_DURATION=10m
```

Không đưa HashSecret vào biến `VITE_*`, frontend hoặc Git. Nếu thiếu thông tin hoặc chưa bật `VNPAY_ENABLED`, backend vẫn chạy, còn API tạo thanh toán trả `503 PAYMENT_NOT_CONFIGURED`.
Sau mỗi lần đổi `.env`, khởi động lại backend để đọc cấu hình mới.
URL thanh toán phải theo email cấp thông tin của đúng tài khoản. Tài khoản mới đăng ký qua `pay.vnpaytest.vn/dev-registration` trong phiên này được VNPAY cấp URL ở domain `sandbox.vnpaytest.vn`; không trộn với endpoint của môi trường sandbox khác.

Chạy từ thư mục `backend`:

```powershell
./scripts/Initialize-Postgres.ps1
./mvnw.cmd clean verify
./mvnw.cmd spring-boot:run
```

Script tạo backup trước migration, bổ sung các cột thanh toán và bảng `payment_transactions`, không xóa bảng hay nạp lại seed khi đã có dữ liệu. Booking `PENDING` có sẵn được tính hạn từ **thời điểm tạo ban đầu**, tối đa 10 phút hoặc trước giờ chơi; các đơn quá hạn sẽ chuyển `EXPIRED` khi backend chạy. Booking đã xác nhận và các cột dữ liệu cũ được giữ lại. Không suy diễn `paid_at` cho booking cũ chưa có chứng từ thanh toán.

Frontend dùng `VITE_API_URL=http://localhost:8080/api/v1` như hiện tại. Chạy `npm run dev` từ `frontend`.

## Luồng và API

1. `POST /api/v1/bookings`: tính giá từ database, khóa sân để kiểm tra trùng, tạo `PENDING` với `expiresAt = min(now + 10 phút, giờ bắt đầu)`. Mỗi tài khoản tối đa 2 đơn còn hạn đang chờ thanh toán.
2. `POST /api/v1/bookings/{id}/pay` (JWT của người đặt): trả `{ paymentUrl, transactionRef, expiresAt }`. Frontend chuyển sang VNPAY. Lần gọi lại khi giao dịch đang chờ dùng cùng mã tham chiếu; một giao dịch đã thất bại có thể tạo lần thử mới, không gia hạn giữ chỗ.
3. `GET /api/v1/payments/vnpay/ipn` (VNPAY gọi, không cần JWT): kiểm tra HMAC-SHA512, TmnCode, mã tham chiếu, số tiền và kết quả giao dịch. Chỉ khi **cả** `vnp_ResponseCode` và `vnp_TransactionStatus` bằng `00`, booking còn hạn và còn `PENDING`, hệ thống mới chuyển `APPROVED`, lưu `paidAt` và `paymentRef`.
4. `GET /api/v1/payments/vnpay/return`: xác thực dữ liệu trả về, ánh xạ `vnp_TxnRef` sang `bookingId` rồi chuyển đến `/payment/result`. Return URL **không cập nhật trạng thái thanh toán**. Trang kết quả đọc trạng thái thật từ backend và thử đồng bộ IPN tối đa 10 lần.
5. `PATCH /api/v1/bookings/{id}/cancel`: chỉ người đặt được hủy đơn `PENDING` còn hạn. Đơn đã thanh toán không thể hủy qua API này. API duyệt tay cũ bị chặn để không bỏ qua thanh toán.
6. Job chạy mỗi 30 giây chuyển đơn chưa thanh toán quá hạn sang `EXPIRED`. Truy vấn lịch trống và tạo booking bỏ qua đơn quá hạn ngay cả trước khi job chạy.

`GET /api/v1/payments/webhook` là alias của IPN. VNPAY dùng **GET** với query parameters; không đăng ký IPN thành POST.

IPN trả JSON theo giao thức VNPAY: `RspCode=00` đã ghi nhận, `02` đã xử lý, `01` không thấy đơn, `04` sai số tiền, `97` sai chữ ký/tham số trùng, `99` cần thử lại. Khóa dòng booking giúp IPN lặp hoặc đồng thời với thao tác hủy không ghi nhận thanh toán hai lần.

Backend ghi log `VNPAY IPN received` kèm mã kết quả và 8 ký tự cuối của tham chiếu để phân biệt callback đã tới nhưng bị từ chối với callback chưa được ghi nhận. Log `VNPAY browser return` chỉ thể hiện lượt trình duyệt quay về. Không log toàn bộ query string, chữ ký hoặc HashSecret. Email cấp thông tin tài khoản mới trong phiên này không liệt kê lại IPN đã đăng ký; cấu hình `.env` và kiểm tra tunnel không đủ chứng minh IPN đang lưu phía VNPAY. Nếu không có nơi xem cấu hình, cần nhờ kênh hỗ trợ kỹ thuật trong email xác nhận theo TmnCode.

## Chạy thử toàn bộ luồng bằng HTTPS trên Windows

### 1. Cài và chạy Cloudflare Quick Tunnel

Trong PowerShell:

```powershell
winget install --exact --id Cloudflare.cloudflared
```

Sau khi cài xong, mở PowerShell mới để cập nhật PATH và chạy:

```powershell
cloudflared --version
cloudflared tunnel --url http://127.0.0.1:8080
```

Giữ cửa sổ này chạy trong suốt buổi test. Cloudflare in ra URL HTTPS dạng `https://<random-name>.trycloudflare.com`. Các ví dụ dưới đây dùng `https://abc-example.trycloudflare.com`; **thay bằng URL thật được in ra**, không dùng nguyên URL ví dụ.

Quick Tunnel không cần tài khoản Cloudflare hoặc domain riêng. URL chỉ hoạt động khi tiến trình tunnel đang chạy và thay đổi mỗi lần tạo tunnel mới. Tunnel mở backend local ra Internet; dùng cho kiểm thử và dừng bằng `Ctrl+C` khi kết thúc. Không thêm màn hình xác thực email/Cloudflare Access trước IPN vì server VNPAY không đăng nhập tương tác được.

Nếu máy không có `winget`, tải cloudflared cho Windows theo trang tải chính thức của Cloudflare. Không cần tạo tunnel cho frontend hoặc PostgreSQL.

### 2. Điền backend/.env

Lấy `vnp_TmnCode` và `vnp_HashSecret` trong thông tin tích hợp sandbox VNPAY đã cấp cho bạn (email hoặc portal merchant). Đây là thông tin của đúng terminal đang test, không phải email/mật khẩu đăng nhập merchant.

Giữ nguyên `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`; cập nhật:

```properties
VNPAY_ENABLED=true
VNPAY_TMN_CODE=DIEN_TMN_CODE_SANDBOX
VNPAY_HASH_SECRET=DIEN_HASH_SECRET_SANDBOX
VNPAY_PAYMENT_URL=https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html
VNPAY_RETURN_URL=https://abc-example.trycloudflare.com/api/v1/payments/vnpay/return
FRONTEND_PAYMENT_RETURN_URL=http://localhost:5173/payment/result
BOOKING_HOLD_DURATION=10m
```

Thay hai giá trị `DIEN_...` bằng thông tin thật, không thêm dấu nháy hoặc khoảng trắng thừa. Không gửi HashSecret qua chat và không điền vào frontend. Khi bắt đầu test, luôn mở frontend tại đúng `http://localhost:5173` để giữ cùng origin với địa chỉ redirect sau thanh toán.

### 3. Đăng ký IPN trong VNPAY Sandbox

Với form mới tại `https://pay.vnpaytest.vn/dev-registration`, nhập IPN URL ngay khi đăng ký. Nếu đã nhập đúng URL dưới đây, không cần khai lại qua portal merchant cũ:

```text
https://abc-example.trycloudflare.com/api/v1/payments/vnpay/ipn
```

Nếu cần thay đổi URL, dùng đường dẫn quản trị/kiểm thử dành cho đúng tài khoản trong email cấp thông tin (nếu có). Không mặc định dùng portal `sandbox.vnpayment.vn/merchantv2/` cho tài khoản mới. Nếu email không cung cấp nơi sửa IPN, dùng kênh hỗ trợ kỹ thuật trong email để yêu cầu cập nhật.

Return URL là `https://abc-example.trycloudflare.com/api/v1/payments/vnpay/return`, được backend gửi trong URL checkout. Nếu portal có trường Return URL thì điền cùng địa chỉ. IPN dùng **GET** và phải truy cập được trực tiếp, không có trang đăng nhập, CAPTCHA hoặc bước xác nhận trung gian.

Không cần thêm `VNPAY_IPN_URL` vào `.env`: IPN là cấu hình phía VNPAY. Máy chủ VNPAY không gọi được `localhost` của bạn. Mỗi lần đổi tunnel, cập nhật lại IPN trên portal, `VNPAY_RETURN_URL` trong `.env` và khởi động lại backend trước khi tạo giao dịch mới.

### 4. Khởi động lại backend và kiểm tra đường truyền

Dừng backend đang chạy trước khi khởi động phiên mới. Nếu là tiến trình JAR nền do Codex khởi chạy, có thể dùng PowerShell dưới đây; kiểm tra command line để tránh dừng nhầm tiến trình khi PID đã được tái sử dụng:

```powershell
$backendPidFile = 'D:/PickleballCourtBookingApp/.local/postgres-backend.pid'
if (Test-Path -LiteralPath $backendPidFile) {
    $backendProcessId = [int](Get-Content -LiteralPath $backendPidFile)
    $backendProcessInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $backendProcessId"
    if ($backendProcessInfo.CommandLine -like '*PickleballCourtBookingApp*mock-0.0.1-SNAPSHOT.jar*') {
        Stop-Process -Id $backendProcessId
    }
}
Set-Location D:/PickleballCourtBookingApp/backend
$env:JAVA_HOME = 'C:/Program Files/Java/jdk-17'
./mvnw.cmd spring-boot:run
```

Nếu backend chạy từ IDE hoặc một terminal khác, dừng bằng Stop hoặc `Ctrl+C` trong phiên đó. Không cần chạy lại seed/migration để đổi merchant hoặc URL. PostgreSQL phải đang chạy.

Frontend đã cấu hình gọi API local `http://localhost:8080/api/v1`. Nếu frontend chưa chạy, mở PowerShell khác:

```powershell
Set-Location D:/PickleballCourtBookingApp/frontend
npm run dev
```

Kiểm tra IPN qua HTTPS trong PowerShell khác, với URL tunnel thật:

```powershell
Invoke-RestMethod 'https://abc-example.trycloudflare.com/api/v1/payments/vnpay/ipn'
```

Kết quả dự kiến là JSON `RspCode: 97`, `Message: Invalid signature`. Ở phép thử không có chữ ký này, `97` cho thấy request đã đi qua HTTPS đến đúng backend và bị từ chối đúng cách. `404` là sai đường dẫn; `502` thường là backend chưa chạy hoặc tunnel trỏ sai cổng. Trang đăng nhập hoặc CAPTCHA trên đường IPN sẽ ngăn VNPAY cập nhật giao dịch.

### 5. Thanh toán thử từ frontend

1. Mở http://localhost:5173, đăng nhập tài khoản demo `user1@gmail.com` / `123456`.
2. Tạo booking mới ở một khung giờ trống trong tương lai và chọn **Thanh toán qua VNPAY**. Hoàn tất trước hạn giữ chỗ 10 phút.
3. Trên VNPAY Sandbox, chọn **Thẻ ATM / tài khoản nội địa → NCB** và dùng thẻ test chính thức:

   | Trường | Giá trị |
   | --- | --- |
   | Số thẻ | `9704198526191432198` |
   | Tên chủ thẻ | `NGUYEN VAN A` |
   | Ngày phát hành | `07/15` |
   | OTP | `123456` |

4. Sau khi hoàn tất, trình duyệt đi qua Return URL và trở về frontend. Kết quả cần thấy: booking `APPROVED`, có mã giao dịch và thời điểm thanh toán, không còn nút thanh toán/hủy.
5. Nếu trang báo đang chờ xác nhận, kiểm tra IPN được cấu hình trên **đúng TmnCode** và tunnel còn chạy. Return thành công không thay thế IPN.

Nếu cần đối chiếu PostgreSQL, dùng truy vấn chỉ đọc sau với ID booking vừa tạo:

```sql
SELECT id, status, expires_at, paid_at, payment_ref, payment_review_required
FROM bookings WHERE id = <booking_id>;

SELECT reference, amount, status, gateway_transaction_no, paid_at
FROM payment_transactions WHERE booking_id = <booking_id>;
```

### Các lỗi thường gặp

| Hiện tượng | Kiểm tra |
| --- | --- |
| API `/pay` trả 503 | `VNPAY_ENABLED=true`, đủ TmnCode/HashSecret, backend đã khởi động lại |
| VNPAY báo sai chữ ký hoặc IPN thật trả 97 | TmnCode/HashSecret cùng một terminal sandbox; không có dấu nháy/khoảng trắng thừa |
| VNPAY báo thành công nhưng booking còn chờ | URL IPN trên portal, tunnel, HTTPS và phản hồi IPN; Return URL chỉ hiển thị |
| IPN trả 04 | Số tiền không khớp; kiểm tra giao dịch, không sửa số tiền trong URL checkout |
| Booking EXPIRED hoặc REVIEW_REQUIRED | Quá hạn giữ chỗ hoặc đã hủy; tạo booking mới để test tiếp, không tự sửa trạng thái thành APPROVED |
| Backend báo cổng 8080 đang dùng | Dừng phiên backend cũ trước khi chạy phiên mới |

Nguồn:
- Tài liệu VNPAY theo email tài khoản mới: https://sandbox.vnpaytest.vn/apis/docs/gioi-thieu/
- Thẻ test theo email tài khoản mới: https://sandbox.vnpaytest.vn/apis/vnpay-demo/
- Cloudflare Quick Tunnels: https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- Tải cloudflared: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/

## Giao dịch cần đối soát

Nếu tiền được báo thành công sau khi booking đã hết hạn, đã hủy, đã thanh toán qua lần thử khác hoặc tài khoản bị khóa, giao dịch được lưu `REVIEW_REQUIRED` và booking có `paymentReviewRequired=true`. Hệ thống không lấy lại khung giờ có thể đã được người khác đặt, không tự xác nhận lại hoặc tự hoàn tiền. Trang kết quả thông báo liên hệ hỗ trợ; nhân sự vận hành cần kiểm tra và xử lý với VNPAY.

Truy vấn đối soát chỉ đọc:

```sql
SELECT id, booking_id, reference, amount, gateway_transaction_no, paid_at, status
FROM payment_transactions
WHERE status = 'REVIEW_REQUIRED'
ORDER BY created_at DESC;
```

## Kiểm thử

`mvnw.cmd verify` kiểm tra chữ ký, tham số bị sửa, sai số tiền/merchant, IPN lặp, callback thất bại rồi thử lại, thanh toán muộn, hủy, hết hạn, giới hạn giữ chỗ và các tình huống đồng thời. Test dùng thông tin merchant giả chỉ trong test và rollback hoặc dọn đúng fixture riêng; không gửi giao dịch đến VNPAY.

Sau khi điền merchant thật của sandbox và có IPN HTTPS, cần chạy thêm giao dịch sandbox end-to-end qua trang VNPAY để xác nhận cấu hình của tài khoản nhà cung cấp. Build/test local không thay thế bước này.
