# Frontend Progress — Hệ thống Quản lý Sân Pickleball

> **AI chat 2026-12-15 [FE-036]:** Thêm AIChatBox trong Layout, gọi POST /chat/messages bằng JWT qua chatApi; câu trả lời văn bản, thẻ sân gợi ý, trạng thái chờ/lỗi/thử lại, lịch sử 5 lượt đã thành công, xóa theo tài khoản. Đã qua 5 unit tests, lint/build và kiểm tra trình duyệt với Gemini thật, mở sân gợi ý, giữ hội thoại khi chuyển trang, viewport 390px và đăng xuất. Xem `../backend/AI_CHAT.md` bước 7.

> **Discount 2026-12-14:** Đặt trên 5h giảm 10%, tối đa 50.000đ; cộng 20h đã thanh toán và chơi xong nhận 1 voucher 10%, tối đa 50.000đ, hạn 30 ngày. Có cộng dồn theo thứ tự giảm giờ dài rồi voucher. Form có báo giá backend và chọn voucher; trang Hồ sơ có tiến độ và danh sách voucher. Xem `../backend/DISCOUNTS.md`.

> **Cập nhật 2026-12-14:** Đã triển khai backend VNPAY Sandbox trên PostgreSQL và nối với UI hiện có: tạo payment URL, IPN GET có xác thực chữ ký/số tiền, giữ chỗ 10 phút, `expiresAt`/`paidAt`/`paymentRef`, trạng thái cần đối soát và chặn duyệt tay. Return URL đi qua backend để ánh xạ mã giao dịch sang booking; trang kết quả chỉ tin trạng thái từ API. Xem `../backend/PAYMENTS.md`. Kiểm thử cổng VNPAY end-to-end còn cần merchant sandbox và cấu hình IPN HTTPS công khai.

> **Single Source of Truth** cho toàn bộ quá trình phát triển Frontend (React + Vite).

> Tài liệu tham chiếu: [Pickleball Court Management System.md](../Pickleball%20Court%20Management%20System.md) (thư mục gốc repo).

## Quy tắc cho Agent

1. **Trước khi code:** luôn đọc `frontend_progress.md`, lấy task tiếp theo ở mục **7. Đang thực hiện (Current Focus)**.
2. **Mỗi lần chỉ làm một task** (hoặc một nhóm task nhỏ liên quan), không làm lan sang việc khác.
3. **Sau khi làm xong:** cập nhật checkbox, thêm dòng vào mục **8. Nhật ký thay đổi (Changelog)**, cập nhật mục **7. Đang thực hiện (Current Focus)**.
4. **Không tự đánh dấu `[x]`** nếu chưa chạy thử và đáp ứng đầy đủ tiêu chí hoàn thành của task.
5. **Không sửa phần BE.** Nếu cần BE thay đổi hoặc bổ sung, ghi vào mục **10. Câu hỏi còn mở**.
6. **Bám theo quy ước code** ở mục **2. Tech stack & quy ước**; tái sử dụng component dùng chung ở mục **5** trước khi tạo mới.
7. **Nếu phát hiện task thiếu hoặc sai,** cập nhật checklist và ghi rõ lý do vào **Changelog**.
8. **Khi gặp điều chưa rõ,** hỏi người dùng thay vì tự suy đoán.

---

## 1. Tổng quan dự án

- **Tên dự án:** Hệ thống quản lý sân Pickleball (Pickleball Court Management System).
- **Mục tiêu:** Xây dựng nền tảng web tập trung cho phép người chơi tìm kiếm, xem lịch trống, đặt khung giờ sân Pickleball trực tuyến và thanh toán qua cổng thanh toán (môi trường sandbox) để hệ thống tự động xác nhận trong vòng 10 phút; chủ sân quản lý nhiều cơ sở/sân và theo dõi danh sách/lịch sử đặt sân của riêng mình; quản trị viên quản lý tài khoản trên toàn hệ thống. Hệ thống đảm bảo ngăn đặt trùng giờ, phân quyền chặt chẽ giữa các chủ sân và cung cấp trải nghiệm UX đầy đủ (loading, empty, error, success, responsive).
- **Đối tượng người dùng & Vai trò (Roles):**
  - **Guest** _(chưa đăng nhập, không lưu trong DB)_: Xem danh sách/chi tiết sân & cơ sở, tìm kiếm/lọc/sắp xếp, xem lịch trống theo ngày, đăng ký, đăng nhập.
  - **USER** _(Người chơi)_: Toàn bộ quyền của Guest + đặt sân, thanh toán booking qua cổng thanh toán, xem chi tiết/lịch sử và hủy booking của mình khi còn `PENDING` (chưa hết hạn), cập nhật hồ sơ cá nhân, đổi mật khẩu.
  - **OWNER** _(Chủ sân, do Admin tạo hoặc nâng quyền)_: Toàn bộ quyền của USER (trừ đặt sân thuộc chính cơ sở mình) + CRUD cơ sở & sân của mình, xem danh sách và lịch sử đặt theo từng sân (chỉ xem, không duyệt/từ chối/hủy thủ công), xem thống kê (tùy chọn).
  - **ADMIN** _(Quản trị viên)_: Toàn bộ quyền của USER + quản lý tài khoản (tìm kiếm, lọc, tạo OWNER/USER, đổi role USER ↔ OWNER, khóa/mở khóa tài khoản), xem thống kê tài khoản (tùy chọn). Không thao tác trên cơ sở, sân hay booking của Owner.

---

## 2. Tech stack & quy ước

### 2.1 Tech stack (theo `frontend/package.json` & tài liệu dự án)

| Hạng mục            | Công nghệ / Phiên bản                                                    | Ghi chú                                                    |
| :------------------ | :----------------------------------------------------------------------- | :--------------------------------------------------------- |
| Framework           | React `^19.3.1` + Vite `^8.4.0`                                          | JavaScript (ES Modules, `.js` / `.jsx`)                    |
| UI & Styling        | Bootstrap `^5.3.9`, React-Bootstrap `^2.10.10`, Lucide React `^1.85.0`   | Responsive grid + component Bootstrap 5                    |
| Routing             | React Router DOM `^7.18.7`                                               | Hỗ trợ `ProtectedRoute` theo role                          |
| State Management    | React Context API (`AuthContext`) + Custom Hooks (`useAuth`, `useFetch`) | Không dùng Redux                                           |
| HTTP Client         | Axios `^1.21.1`                                                          | Kèm request/response interceptors                          |
| Form & Validation   | Formik `^2.4.9` + Yup `^1.7.1`                                           | Map lỗi validation theo field từ BE                        |
| Mock API            | `node mock/server.js` (`npm run mock`) & `json-server` `^1.0.0-beta.15` (`npm run mock:raw`) | Custom Node HTTP server mô phỏng 35 REST endpoint + trang giả lập cổng thanh toán `/mock-payment` đọc `mock/db.json`; `json-server` giữ làm chế độ raw |
| Toast & Date Picker | `react-toastify` `^11.2.0`, `react-datepicker` `^9.1.0`                  | Đã cài và cấu hình CSS + `<ToastContainer />`              |
| Biểu đồ             | `recharts` `^3.11.3`                                                     | Dùng cho trang thống kê `/owner/dashboard`                 |
| Sơ đồ cụm sân       | `konva` `^10.14.0`, `react-konva` `^19.3.2` _(tương thích React 19)_ | Dùng cho sơ đồ cụm sân tương tác trên `/facilities/:id` & `/owner/facilities/:id/map`, lazy-load qua `React.lazy` |
| Linting             | ESLint `^10.15.0` (flat config)                                          | `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` |

### 2.2 Cấu trúc thư mục FE (`frontend/src/`)

```text
frontend/
  .env                  # Biến môi trường local (không commit)
  .env.example          # Mẫu biến môi trường (VITE_API_URL=http://localhost:8080/api)
  src/
    api/                # axiosClient.js, authApi.js, courtApi.js, bookingApi.js, ownerApi.js, adminApi.js
    assets/             # Ảnh tĩnh, ảnh mặc định cho sân/cơ sở khi thiếu imageUrl
    components/         # Component dùng chung: Navbar, CourtCard, BookingForm, CountdownTimer, StatusBadge, ConfirmModal, Loading, EmptyState, ErrorMessage, PaginationBar, Layout...
      map/              # FacilityMapViewer, FacilityMapEditor, CourtShape, DecorationShape (react-konva, lazy-load)
      owner/            # FacilityFormModal, CourtFormModal
      admin/            # CreateUserModal
    context/            # AuthContext.jsx (user, token, role, isAuthenticated, loading, login, logout, refreshUser)
    hooks/              # useAuth.js, useFetch.js
    pages/              # Home, CourtDetail, FacilityDetail, Login, Register, Profile, MyBookings, PaymentResult, Forbidden (403), NotFound (404)
      owner/            # OwnerFacilities, OwnerFacilityMap, OwnerCourts, OwnerCourtBookings, OwnerBookings, OwnerDashboard
      admin/            # AdminUsers
    routes/             # AppRoutes.jsx, ProtectedRoute.jsx, GuestOnlyRoute.jsx
    utils/              # formatDate.js, formatCurrency.js, constants.js, validationSchemas.js, errorHelper.js, mapLayoutHelper.js
```

### 2.3 Quy ước đặt tên & Code

- **File & Thư mục:**
  - React Component & Page: `PascalCase.jsx` (ví dụ: `CourtCard.jsx`, `MyBookings.jsx`).
  - API, Hook, Utility, Context helper: `camelCase.js` (ví dụ: `courtApi.js`, `useFetch.js`, `formatCurrency.js`).
  - Thư mục: `lowercase` (ví dụ: `pages/owner/`, `pages/admin/`).
- **Biến, hàm, hằng số:**
  - Biến/hàm: `camelCase`. Hằng số toàn cục / Enum: `UPPER_SNAKE_CASE`.
  - CSS: ưu tiên utility classes của Bootstrap 5 và component của `react-bootstrap`; CSS tùy chỉnh đặt trong `index.css` hoặc CSS module/file riêng theo tên component, tránh ghi đè toàn cục gây xung đột.
- **Quy ước tổ chức & gọi API:**
  - Không gọi `axios` trực tiếp trong Page/Component; mọi request phải đi qua các hàm trong `src/api/*Api.js` dùng chung `axiosClient`.
  - Dữ liệu GET cho từng trang nên dùng hook `useFetch` (trả về `{ data, loading, error, refetch }`) để thống nhất xử lý 4 trạng thái UX.
  - Mọi form dùng `Formik` + `Yup` (schema gom trong `src/utils/validationSchemas.js`), có hàm map lỗi `errors: [{ field, message }]` từ BE vào `formik.setFieldError`.
- **Ngôn ngữ & Định dạng hiển thị:**
  - Giao diện 100% **tiếng Việt**.
  - Ngày hiển thị: `dd/MM/yyyy` (gửi lên BE định dạng `yyyy-MM-dd`).
  - Giờ hiển thị/gửi lên BE: `HH:mm` (bước 1 giờ, trong khung 06:00–22:00, múi giờ `Asia/Ho_Chi_Minh`).
  - Tiền tệ: số nguyên VND định dạng `150.000 ₫` (qua `formatCurrency`).
- **Lint & Build:**
  - Chạy `npm run lint` và `npm run build` không lỗi trước khi đánh dấu hoàn thành task.

---

## 3. Tích hợp BE

### 3.1 Cấu hình kết nối, Xác thực & Xử lý lỗi

- **Base URL:** Đọc từ `import.meta.env.VITE_API_URL` (mặc định local: `http://localhost:8080/api/v1` theo Spring Boot BE thực tế).
- **Cơ chế xác thực:**
  - Stateless JWT (RSA JWT, không dùng refresh token).
  - Lưu `accessToken` trong `localStorage` (có ghi chú rủi ro XSS chấp nhận ở mức mock project trong `README.md`).
  - Request interceptor tự động gắn header `Authorization: Bearer <token>` nếu có token, **trừ** các request đánh dấu `publicEndpoint: true` (API public của BE).
  - Khi khởi động app có sẵn token: gọi `GET /users/me` để đồng bộ `user`, `role`, `status` mới nhất từ DB (BR25). Nếu lỗi `401`, xóa token và chuyển về `/login` kèm toast.
- **Định dạng response phân trang (`PageResponse` / Spring `Page<T>`):**
  - BE trả Spring `Page<T>` (`number`, `size`, `totalElements`, `totalPages`, `content`). `errorHelper.normalizePageResponse` chuẩn hóa `number` → `page` (0-indexed).
- **Định dạng lỗi chuẩn từ BE (`GlobalExceptionHandler`):**
  - BE thực tế trả `{ timestamp, status, error, message, path, validationErrors: { field: msg } }` (chưa trả trường `code`). `errorHelper.extractApiError` hỗ trợ đồng thời cả format spec `{ code, errors: [] }` và format Spring Boot (`validationErrors` Map), đồng thời tự suy luận `code` (`EMAIL_EXISTS`, `BOOKING_OVERLAP`, `COURT_NOT_BOOKABLE`, `BOOKING_EXPIRED`, `INVALID_BOOKING_STATE`, `BAD_CREDENTIALS`, `ACCOUNT_LOCKED`, `NOT_OWNER`, `ROLE_FORBIDDEN`, `NOT_FOUND`).
- **Quy tắc xử lý lỗi theo HTTP status & `code`:**
  - `400` (`VALIDATION_FAILED`): Map `errors` vào field của Formik; hiển thị `message` nếu lỗi chung.
  - `400` (`INVALID_PAYMENT_SIGNATURE`): Chữ ký webhook/callback từ cổng thanh toán không hợp lệ.
  - `401` (`TOKEN_INVALID`): Interceptor xóa token/state, chuyển hướng `/login` kèm toast thông báo phiên đăng nhập hết hạn.
  - `401` (`BAD_CREDENTIALS`): Hiển thị thông báo lỗi ngay trên form đăng nhập (không redirect).
  - `403` (`ACCOUNT_LOCKED`): Interceptor đăng xuất (xóa token), chuyển về `/login` và hiển thị thông báo rõ ràng tài khoản đã bị khóa.
  - `403` (`ROLE_FORBIDDEN`): Chuyển hướng sang trang `/403`.
  - `403` (`NOT_OWNER`): Hiển thị thông báo lỗi quyền sở hữu (toast hoặc trang 403 tùy ngữ cảnh).
  - `404` (`NOT_FOUND`): Hiển thị thông báo không tìm thấy tài nguyên / nút quay lại.
  - `409`: Phân biệt theo `code`:
    - `EMAIL_EXISTS`: Map vào field `email` của form đăng ký / tạo user.
    - `BOOKING_OVERLAP`: Thông báo trùng giờ và **tự động tải lại lịch trống** (`GET /courts/{id}/availability`).
    - `BOOKING_EXPIRED`: Thông báo đơn đặt sân đã quá hạn thanh toán 10 phút và tải lại danh sách / lịch trống.
    - `COURT_NOT_BOOKABLE`: Thông báo sân đang bảo trì hoặc cơ sở ngừng hoạt động và tải lại thông tin sân.
    - `TOO_MANY_PENDING`: Thông báo vượt quá giới hạn tối đa 2 booking đang chờ thanh toán (BR21).
    - `INVALID_BOOKING_STATE`: Thông báo trạng thái booking không còn hợp lệ (ví dụ không thể hủy booking đã `APPROVED`) và tải lại danh sách.
    - `HAS_BOOKINGS`: Thông báo không thể xóa cơ sở/sân đã có booking hoặc cơ sở còn sân, gợi ý chuyển sang `INACTIVE`/`MAINTENANCE`.
    - `OWNER_HAS_ACTIVE_DATA`: Thông báo không thể hạ quyền Owner khi còn cơ sở ACTIVE hoặc booking sắp tới.
  - `500` / Lỗi mạng: Hiển thị thông báo thân thiện kèm nút "Thử lại".

### 3.2 Bảng API (đối chiếu thực tế với Spring Boot BE `/api/v1/*`)

| Endpoint BE thực tế (`/api/v1/*`)      | Method | Mô tả / Mapping trong FE `src/api/*`                                                                                    | Trang / Component sử dụng                         | Trạng thái tích hợp |
| :------------------------------------- | :----- | :---------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------ | :------------------ |
| `/auth/register`                       | POST   | Đăng ký tài khoản (`authApi.register`, tự gán `role: USER`, `publicEndpoint`)                                           | `Register`                                        | Đã tích hợp `Register` |
| `/auth/login`                          | POST   | Đăng nhập, nhận `token`/`accessToken` & `user` (`publicEndpoint`, `skipAuthInterceptor`)                                | `Login`, `AuthContext`                            | Đã tích hợp `Login` & `AuthContext` |
| `/users/me`                            | GET    | Lấy hồ sơ & đồng bộ role/status hiện tại                                                                                | `AuthContext`, `Profile`                          | Đã tích hợp `AuthContext` & `Profile` |
| `/users/{id}`                          | PATCH  | Cập nhật hồ sơ (`fullName`, `phone`) — thay cho `PUT /users/me` ở spec                                                  | `Profile`                                         | Đã tích hợp `Profile` |
| `/users/{id}/change-password`          | PATCH  | Đổi mật khẩu (`oldPassword`, `newPassword`) — thay cho `PATCH /users/me/password`                                       | `Profile`                                         | Đã tích hợp `Profile` |
| `/court-types`                         | GET    | Danh sách loại sân (seed cố định)                                                                                       | `Home`, `OwnerCourts`                             | Đã tích hợp `Home` & `OwnerCourts` |
| `/facilities/search`                   | GET    | Danh sách cơ sở `ACTIVE` (`keyword`, `district`, `city`, `status`, `page`, `size`); cũng dùng suy luận danh sách quận   | `Home`, `OwnerFacilities`                         | Đã tích hợp `Home` & `OwnerFacilities` |
| `/facilities/{id}`                     | GET    | Chi tiết cơ sở (kèm `mapLayout` JSON string); ghép thêm `GET /courts/facility/{id}` ở `FacilityDetail`                  | `FacilityDetail`, `FacilityFormModal`, `OwnerFacilityMap` | Đã tích hợp |
| `/courts/search`                       | GET    | Danh sách sân (ghép với `/facilities/search?status=ACTIVE`, lọc `keyword`/`district` & loại bỏ `INACTIVE` phía client)  | `Home`                                            | Đã tích hợp `Home` |
| `/courts/{id}`                         | GET    | Chi tiết sân (ghép thêm `GET /facilities/{facilityId}`)                                                                 | `CourtDetail`, `CourtFormModal`, `OwnerCourtBookings` | Đã tích hợp |
| `/bookings/booked-slots?courtId=&date=` | GET   | Các khung giờ đã đặt (`PENDING`/`APPROVED`) của sân theo ngày                                                           | `CourtDetail` / `BookingForm`                     | Đã tích hợp `BookingForm` |
| `/bookings`                            | POST   | Tạo booking mới (`startTime`/`endTime` gửi `HH:mm:00`)                                                                  | `CourtDetail` / `BookingForm`                     | Đã tích hợp `BookingForm` |
| `/bookings/me`                         | GET    | Danh sách booking của mình (lọc `status`/`fromDate`/`toDate` phía client khi có bộ lọc)                                 | `MyBookings`                                      | Đã tích hợp `MyBookings` |
| `/bookings/{id}`                       | GET    | Chi tiết một booking của mình                                                                                           | `BookingDetailModal`, `PaymentResult`             | Đã tích hợp |
| `/bookings/{id}/pay`                   | POST   | Tạo URL VNPAY Sandbox đã ký, giá từ database; chỉ người đặt được thanh toán đơn còn hạn                                | `BookingForm`, `MyBookings`, `BookingDetailModal`, `PaymentResult` | Đã triển khai |
| `/bookings/{id}/cancel`                | PATCH  | Hủy booking của mình                                                                                                    | `MyBookings`, `BookingDetailModal`                | Đã tích hợp |
| `/payments/vnpay/ipn`, `/payments/webhook` | GET | IPN VNPAY xác thực chữ ký/số tiền và tự chuyển `APPROVED`; return riêng không duyệt đơn                               | Backend; `PaymentResult` đọc lại trạng thái        | Đã triển khai; cần cấu hình IPN HTTPS |
| `/facilities/me`                       | GET    | Danh sách cơ sở của Owner                                                                                               | `OwnerFacilities`, `OwnerCourts`, `OwnerBookings` | Đã tích hợp |
| `/facilities`                          | POST   | Tạo cơ sở mới (kèm `openTime`, `closeTime`)                                                                             | `FacilityFormModal`                               | Đã tích hợp |
| `/facilities/{id}`                     | PUT    | Cập nhật cơ sở của Owner (bảo toàn `mapLayout` khi sửa form; cũng dùng để lưu `mapLayout` từ `OwnerFacilityMap`)        | `FacilityFormModal`, `OwnerFacilityMap`           | Đã tích hợp |
| `/facilities/{id}`                     | DELETE | Ngừng hoạt động / xóa cơ sở (BE soft-delete sang `INACTIVE`)                                                            | `OwnerFacilities`                                 | Đã tích hợp |
| `/courts/facility/{facilityId}`        | GET    | Danh sách sân thuộc từng cơ sở của Owner (tổng hợp qua `/facilities/me` ở `ownerApi.getOwnerCourts`)                    | `OwnerCourts`, `OwnerBookings`                    | Đã tích hợp |
| `/courts`                              | POST   | Tạo sân mới thuộc cơ sở của Owner                                                                                       | `CourtFormModal`                                  | Đã tích hợp |
| `/courts/{id}`                         | PUT    | Cập nhật sân của Owner (hỗ trợ `ACTIVE`/`MAINTENANCE`/`INACTIVE`)                                                       | `CourtFormModal`                                  | Đã tích hợp |
| `/courts/{id}`                         | DELETE | Ngừng hoạt động / xóa sân (BE soft-delete sang `INACTIVE`)                                                              | `OwnerCourts`                                     | Đã tích hợp |
| `/bookings/owner`                      | GET    | Booking thuộc các sân của Owner (dùng cho `OwnerBookings`, lọc `courtId` cho `OwnerCourtBookings`, tự tổng hợp thống kê cho `OwnerDashboard`) | `OwnerBookings`, `OwnerCourtBookings`, `OwnerDashboard` | Đã tích hợp |
| `/users`, `/users/search`, `/users/role/{role}`, `/users/status/{status}` | GET | Danh sách tài khoản Admin (gọi thẳng server-side khi 0–1 bộ lọc, tổng hợp client khi kết hợp nhiều bộ lọc) | `AdminUsers` | Đã tích hợp |
| `/users`                               | POST   | Admin tạo tài khoản `OWNER` hoặc `USER`                                                                                 | `CreateUserModal`                                 | Đã tích hợp |
| `/users/{id}`                          | PATCH  | Admin đổi `role` (`USER` ↔ `OWNER`) hoặc đổi `status` (`ACTIVE` ↔ `LOCKED`)                                             | `AdminUsers`                                      | Đã tích hợp |
| `/admin/stats`                         | GET    | Thống kê tài khoản _(bỏ qua theo phạm vi đã chốt)_                                                                      | —                                                 | Không triển khai |

---

## 4. Danh sách trang & màn hình

| Trang                        | Route                        | Mô tả                                                                                                                               | Role truy cập                  | API cần dùng                                                                                                               | Trạng thái |
| :--------------------------- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :--------- |
| Trang chủ (Danh sách sân)    | `/`                          | Tìm kiếm theo từ khóa, lọc loại sân/quận/cơ sở/khoảng giá, sort giá/tên, grid 1/2/3 cột, phân trang                                 | Public (tất cả)                | `GET /courts`, `GET /court-types`, `GET /facilities/districts`, `GET /facilities`                                          | Hoàn thành |
| Chi tiết sân & Đặt sân       | `/courts/:id`                | Thông tin sân & cơ sở, lịch trống theo ngày (phân biệt `PENDING` còn hạn / `APPROVED`), form đặt sân, thông báo thanh toán + đếm ngược 10 phút sau khi đặt, cảnh báo sân MAINTENANCE | Public (đặt sân cần đăng nhập) | `GET /courts/{id}`, `GET /courts/{id}/availability`, `POST /bookings`, `POST /bookings/{id}/pay` | Hoàn thành |
| Chi tiết cơ sở               | `/facilities/:id`            | Thông tin cơ sở, sơ đồ cụm sân tương tác (`react-konva`, click sân → `/courts/:id`) và danh sách sân trực thuộc                     | Public (tất cả)                | `GET /facilities/{id}`                                                                                                     | Hoàn thành |
| Đăng nhập                    | `/login`                     | Form email/mật khẩu, redirect theo role hoặc quay lại trang trước (giữ ngày/giờ đặt sân)                                            | Chỉ Guest                      | `POST /auth/login`                                                                                                         | Hoàn thành |
| Đăng ký                      | `/register`                  | Form họ tên, email, SĐT, mật khẩu; tạo tài khoản `USER`                                                                             | Chỉ Guest                      | `POST /auth/register`                                                                                                      | Hoàn thành |
| Hồ sơ cá nhân                | `/profile`                   | Xem thông tin tài khoản, sửa họ tên & SĐT, form đổi mật khẩu                                                                        | `USER`, `OWNER`, `ADMIN`       | `GET /users/me`, `PUT /users/me`, `PATCH /users/me/password`                                                               | Hoàn thành |
| Lịch sử đặt sân của tôi      | `/my-bookings`               | Danh sách booking cá nhân (4 trạng thái, bỏ `REJECTED`), lọc trạng thái & khoảng ngày, modal chi tiết, đồng hồ đếm ngược, nút thanh toán (`canPay`) & hủy khi `PENDING` (`canCancel`) | `USER`, `OWNER`, `ADMIN`       | `GET /bookings/me`, `GET /bookings/{id}`, `POST /bookings/{id}/pay`, `PATCH /bookings/{id}/cancel`                         | Hoàn thành |
| Kết quả thanh toán           | `/payment/result`            | Trang nhận redirect từ cổng thanh toán sandbox: đồng bộ trạng thái booking từ BE, hiển thị kết quả thành công/thất bại và dẫn về `/my-bookings` | `USER`, `OWNER`, `ADMIN`       | `GET /bookings/{id}`                                                                                                       | Hoàn thành |
| Quản lý cơ sở (Owner)        | `/owner/facilities`          | Bảng cơ sở của Owner, modal thêm/sửa, xóa có xác nhận, cảnh báo BR19 khi chuyển INACTIVE, nút "Sơ đồ sân"                           | `OWNER`                        | `GET/POST /owner/facilities`, `GET/PUT/DELETE /owner/facilities/{id}`                                                      | Hoàn thành |
| Thiết kế sơ đồ cơ sở (Owner) | `/owner/facilities/:id/map`  | Trình thiết kế sơ đồ cụm sân MVP bằng `react-konva` (kéo thả snap-to-grid, xoay ngang/dọc, resize, đổi màu sân, khối tiện ích, gắn `courtId`, auto-layout) | `OWNER` | `GET /owner/facilities/{id}`, `GET /owner/courts`, `PUT /owner/facilities/{id}/map`                                       | Hoàn thành |
| Quản lý sân (Owner)          | `/owner/courts`              | Bảng sân của Owner, lọc cơ sở/tìm kiếm, modal thêm/sửa, xóa có xác nhận, nút "Xem lịch sử", cảnh báo BR19                           | `OWNER`                        | `GET/POST /owner/courts`, `GET/PUT/DELETE /owner/courts/{id}`, `GET /owner/facilities`, `GET /court-types`                 | Hoàn thành |
| Lịch sử đặt sân theo sân     | `/owner/courts/:id/bookings` | Tên sân/cơ sở ở đầu trang, bảng lịch sử mọi trạng thái, lọc trạng thái & khoảng ngày, thông tin người đặt (tên, SĐT)                | `OWNER`                        | `GET /owner/courts/{id}`, `GET /owner/courts/{id}/bookings`                                                                | Hoàn thành |
| Quản lý booking (Owner)      | `/owner/bookings`            | Bảng booking thuộc sân Owner (chỉ xem, mặc định mới nhất trước), lọc trạng thái/cơ sở/sân/ngày                                      | `OWNER`                        | `GET /owner/bookings`, `GET /owner/facilities`, `GET /owner/courts`                                                        | Hoàn thành |
| Dashboard Owner              | `/owner/dashboard`           | Thống kê lượt đặt theo ngày và doanh thu theo sân/cơ sở trong khoảng ngày chọn (biểu đồ `recharts` + thẻ tổng quan)                 | `OWNER`                        | `GET /owner/stats`                                                                                                         | Hoàn thành |
| Quản lý tài khoản (Admin)    | `/admin/users`               | Bảng user có tìm kiếm, lọc role/status, phân trang, modal tạo Owner/User, đổi role, khóa/mở khóa (vô hiệu hóa trên dòng chính mình) | `ADMIN`                        | `GET/POST /admin/users`, `PATCH /admin/users/{id}/role`, `PATCH /admin/users/{id}/status`                                  | Hoàn thành |
| Không đủ quyền               | `/403`                       | Thông báo không đủ quyền truy cập + nút quay về trang chủ                                                                           | Đã đăng nhập                   | —                                                                                                                          | Hoàn thành |
| Không tìm thấy trang         | `*`                          | Trang 404 thân thiện + nút quay về trang chủ                                                                                        | Public                         | —                                                                                                                          | Hoàn thành |

---

## 5. Danh sách component dùng chung

| Component        | Mục đích                                                                                                                                                                | Dùng ở đâu                                                                                                       | Trạng thái |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :--------- |
| `Navbar`         | Thanh điều hướng responsive theo role (Guest/User/Owner/Admin), nút đăng xuất (không còn badge đếm `PENDING` cho Owner)                                                 | `Layout` (toàn app)                                                                                              | Hoàn thành |
| `Layout`         | Khung trang chung gồm `Navbar`, container nội dung chính và footer                                                                                                      | Tất cả các trang chính                                                                                           | Hoàn thành |
| `ProtectedRoute` | Route guard kiểm tra đăng nhập và `allowedRoles`, chuyển `/login` hoặc `/403`                                                                                           | `AppRoutes`                                                                                                      | Hoàn thành |
| `GuestOnlyRoute` | Chặn user đã đăng nhập quay lại `/login`, `/register` (redirect theo role)                                                                                              | `AppRoutes`                                                                                                      | Hoàn thành |
| `CourtCard`      | Thẻ hiển thị tóm tắt sân (ảnh + fallback, tên, loại sân, cơ sở, quận, giá/giờ, badge MAINTENANCE)                                                                       | `Home`, `FacilityDetail`                                                                                         | Hoàn thành |
| `BookingForm`    | Form chọn ngày, lưới khung giờ trống (06:00–22:00), chọn giờ (1–3h), ước tính tổng tiền, ghi chú; hiển thị thông báo thanh toán + đếm ngược 10 phút sau khi đặt         | `CourtDetail`                                                                                                    | Hoàn thành |
| `CountdownTimer` | Đồng hồ đếm ngược thời hạn thanh toán từ `expiresAt` (`mm:ss`), tự gọi callback khi hết hạn                                                                             | `BookingForm`, `MyBookings`, `BookingDetailModal`                                                                | Hoàn thành |
| `StatusBadge`    | Hiển thị badge 4 trạng thái booking (`PENDING` Chờ thanh toán, `APPROVED` Đã xác nhận, `CANCELLED` Đã hủy, `EXPIRED` Hết hạn, và `Đã hoàn thành` nếu APPROVED đã qua giờ) / trạng thái sân, cơ sở, user | `MyBookings`, `OwnerBookings`, `OwnerCourtBookings`, `OwnerFacilities`, `OwnerCourts`, `AdminUsers`, `CourtCard` | Hoàn thành |
| `ConfirmModal`   | Hộp thoại xác nhận hành động (xóa, hủy booking `PENDING`, khóa/mở khóa, đổi role)                                                                                       | `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `AdminUsers`                                                     | Hoàn thành |
| `Loading`        | Hiển thị spinner hoặc skeleton khi đang tải dữ liệu                                                                                                                     | Mọi trang & modal có gọi API                                                                                     | Hoàn thành |
| `EmptyState`     | Hiển thị trạng thái rỗng thân thiện kèm icon, mô tả và nút hành động tiếp theo (CTA)                                                                                    | `Home`, `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `OwnerCourtBookings`, `OwnerBookings`, `AdminUsers`      | Hoàn thành |
| `ErrorMessage`   | Hiển thị thông báo lỗi tải dữ liệu kèm nút "Thử lại" (`onRetry`)                                                                                                        | Mọi trang có gọi API                                                                                             | Hoàn thành |
| `ErrorBoundary`  | Bắt lỗi runtime toàn ứng dụng tránh màn hình trắng, kèm nút "Tải lại trang" & "Về trang chủ"                                                                             | Toàn app (`App.jsx`)                                                                                             | Hoàn thành |
| `PaginationBar`  | Thanh phân trang dùng chung theo `PageResponse` (`page`, `totalPages`, `totalElements`)                                                                                 | `Home`, `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `OwnerCourtBookings`, `OwnerBookings`, `AdminUsers`      | Hoàn thành |
| `ToastContainer` | Hiển thị thông báo toast (success / error / warning / info) toàn ứng dụng (từ `react-toastify`)                                                                         | Toàn app (`App.jsx`)                                                                                             | Hoàn thành |
| `FacilityMapViewer` | Sơ đồ cụm sân chế độ xem (`react-konva`, lazy-load): hiển thị vị trí + trạng thái `ACTIVE`/`MAINTENANCE`, zoom/pan, hover tooltip, click chuyển `/courts/:id`       | `FacilityDetail`                                                                                                 | Hoàn thành |
| `FacilityMapEditor` | Trình thiết kế sơ đồ cụm sân MVP (`react-konva`, lazy-load): gắn sân thật theo `courtId`, kéo thả snap-to-grid, resize/xoay ngang-dọc, đổi màu sân, khối tiện ích, auto-layout | `OwnerFacilityMap`                                                                                         | Hoàn thành |

---

## 6. Checklist công việc

Quy ước trạng thái: `[ ]` chưa làm · `[~]` đang làm · `[x]` hoàn thành · `[!]` bị chặn.

### Giai đoạn 0: Khởi tạo & Hạ tầng cốt lõi

- [x] **[FE-001] Khởi tạo project React + Vite & khung thư mục cơ bản** — tạo template Vite + React 19, cài đặt các thư viện cốt lõi (`react-router-dom`, `axios`, `formik`, `yup`, `bootstrap`, `react-bootstrap`, `lucide-react`, `json-server`) và tạo các thư mục `src/api`, `context`, `components`, `hooks`, `pages`, `routes`, `utils`
  - Tiêu chí hoàn thành: `frontend/package.json` có đủ thư viện cơ bản, cấu trúc thư mục `src/*` đã tồn tại, dự án chạy được `npm run dev`.
  - Phụ thuộc: Không
  - File liên quan: `frontend/package.json`, `frontend/vite.config.js`, `frontend/eslint.config.js`

- [x] **[FE-002] Cấu hình môi trường (`.env`, `.env.example`), cài `react-toastify` & `react-datepicker`, Bootstrap CSS & `index.html`** — điền `VITE_API_URL=http://localhost:8080/api`, cài đặt `react-toastify` và `react-datepicker`, import CSS của Bootstrap + `react-toastify` + `react-datepicker` trong `main.jsx`, đặt `<ToastContainer />` toàn cục, đặt `lang="vi"` trong `index.html` và dọn bỏ template mẫu mặc định của Vite
  - Tiêu chí hoàn thành: `.env` và `.env.example` có biến `VITE_API_URL`; `react-toastify` và `react-datepicker` có trong `package.json`; Bootstrap style và `toast.success/error` hoạt động; `npm run build` không lỗi.
  - Phụ thuộc: `[FE-001]`
  - File liên quan: `frontend/package.json`, `frontend/.env`, `frontend/.env.example`, `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/index.css`, `frontend/src/App.jsx`

- [x] **[FE-003] Xây dựng tầng `utils` (format, constants trạng thái, validation schemas, error helper)** — tạo các hàm `formatDate` (`dd/MM/yyyy` & `yyyy-MM-dd`), `formatCurrency` (`150.000 ₫`), hằng số nhãn/màu cho 5 trạng thái booking + sân/cơ sở/user, helper xác định booking `APPROVED` đã qua giờ ("Đã hoàn thành"), Yup schemas theo mục 12 và helper map lỗi BE vào Formik
  - Tiêu chí hoàn thành: Toàn bộ helper export rõ ràng, đúng định dạng tiền/ngày tiếng Việt, đúng bảng nhãn & màu mục 9.9, validation khớp bảng mục 12; không lỗi lint.
  - Phụ thuộc: `[FE-001]`
  - File liên quan: `frontend/src/utils/formatDate.js`, `frontend/src/utils/formatCurrency.js`, `frontend/src/utils/constants.js`, `frontend/src/utils/validationSchemas.js`, `frontend/src/utils/errorHelper.js`

- [x] **[FE-004] Thiết lập `axiosClient.js` & Interceptors xử lý token/lỗi tập trung** — cấu hình `baseURL` từ `VITE_API_URL`, request interceptor gắn `Authorization: Bearer <token>`, response interceptor xử lý `401` (`TOKEN_INVALID` → xóa token, redirect `/login`, toast) và `403` (`ACCOUNT_LOCKED` → đăng xuất + thông báo rõ ràng; `ROLE_FORBIDDEN` → chuyển `/403`)
  - Tiêu chí hoàn thành: Request tự gắn Bearer token khi có trong `localStorage`; lỗi `401`/`403` theo `code` được điều hướng đúng mà không gây vòng lặp redirect ở `/login`.
  - Phụ thuộc: `[FE-002]`, `[FE-003]`
  - File liên quan: `frontend/src/api/axiosClient.js`

- [x] **[FE-005] Xây dựng hook `useFetch` & thiết lập Mock API bằng `json-server`** — viết hook `useFetch(fetcher, deps)` trả về `{ data, loading, error, refetch }` hỗ trợ hủy request khi unmount; tạo `db.json` + script `npm run mock` dùng `json-server` với dữ liệu mẫu bám sát mục 6.4 & 7.2 (3 loại sân, 3 cơ sở ACTIVE + 1 INACTIVE, 8 sân có 1 MAINTENANCE, 10 booking đủ 5 trạng thái, tài khoản Admin/Owner/User) để FE phát triển độc lập khi BE chưa xong
  - Tiêu chí hoàn thành: `useFetch` quản lý đủ loading/error/data/refetch; chạy `npm run mock` phục vụ được dữ liệu mock cho FE.
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/hooks/useFetch.js`, `frontend/mock/db.json`, `frontend/package.json`

- [x] **[FE-006] Xây dựng bộ UI component dùng chung cơ bản** — tạo `Loading`, `EmptyState`, `ErrorMessage`, `StatusBadge`, `ConfirmModal` (có tùy chọn ô nhập `decisionNote` bắt buộc khi cần), `PaginationBar`
  - Tiêu chí hoàn thành: Các component hoạt động độc lập, props rõ ràng, hiển thị đúng trên desktop & mobile, dùng bảng màu chuẩn từ `utils/constants.js`.
  - Phụ thuộc: `[FE-002]`, `[FE-003]`
  - File liên quan: `frontend/src/components/Loading.jsx`, `EmptyState.jsx`, `ErrorMessage.jsx`, `StatusBadge.jsx`, `ConfirmModal.jsx`, `PaginationBar.jsx`

### Giai đoạn 1: Xác thực, Phân quyền & Điều hướng

- [x] **[FE-007] Xây dựng `authApi.js`, `AuthContext` và hook `useAuth`** — cài đặt các hàm `register`, `login`, `getMe`, `updateMe`, `changePassword`; quản lý state `user`, `token`, `role`, `authLoading` trong `AuthContext`; khi mở app có token thì gọi `GET /users/me` để đồng bộ role/status (BR-26)
  - Tiêu chí hoàn thành: F5 tải lại trang giữ đúng phiên đăng nhập sau khi gọi `/users/me`; khi logout xóa sạch token & state; `useAuth()` dùng được ở mọi component.
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/authApi.js`, `frontend/src/context/authContext.js`, `frontend/src/context/AuthContext.jsx`, `frontend/src/hooks/useAuth.js`, `frontend/src/App.jsx`

- [x] **[FE-008] Xây dựng `AppRoutes`, `ProtectedRoute`, `GuestOnlyRoute`, trang `403` & `404`** — định nghĩa toàn bộ route theo mục 9.1; `ProtectedRoute` kiểm tra đăng nhập (lưu `location` để quay lại) và `allowedRoles` (sai role chuyển `/403`); `GuestOnlyRoute` chuyển user đã đăng nhập về trang mặc định theo role; hoàn thiện trang `/403` và `*` (404)
  - Tiêu chí hoàn thành: Truy cập route trái quyền bị chặn đúng theo role; Guest vào trang cần đăng nhập được chuyển sang `/login` kèm state quay lại; route không tồn tại hiển thị trang 404.
  - Phụ thuộc: `[FE-007]`
  - File liên quan: `frontend/src/routes/AppRoutes.jsx`, `ProtectedRoute.jsx`, `GuestOnlyRoute.jsx`, `frontend/src/pages/Forbidden.jsx`, `frontend/src/pages/NotFound.jsx`, `frontend/src/App.jsx`

- [x] **[FE-009] Xây dựng `Navbar` responsive theo role & `Layout` chung** — hiển thị menu đúng theo 4 vai trò (Guest, User, Owner, Admin) ở mục 9.1, thu gọn dạng hamburger trên mobile, hiển thị tên người dùng + nút đăng xuất; với Owner hiển thị badge số booking `PENDING`
  - Tiêu chí hoàn thành: Đổi role thay đổi menu chính xác theo bảng mục 9.1; hiển thị gọn đẹp trên mobile (<768px) và desktop; active link rõ ràng.
  - Phụ thuộc: `[FE-007]`, `[FE-008]`
  - File liên quan: `frontend/src/components/Navbar.jsx`, `frontend/src/components/Layout.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/index.css`

- [x] **[FE-010] Xây dựng trang Đăng ký (`/register`)** — form Formik + Yup (họ tên, email, SĐT, mật khẩu ≥ 6 ký tự, xác nhận mật khẩu), gọi `POST /auth/register`, map lỗi `VALIDATION_FAILED` và `EMAIL_EXISTS` vào đúng field, hiển thị toast thành công và chuyển sang `/login`
  - Tiêu chí hoàn thành: Validate đầy đủ phía client; map lỗi 400/409 từ BE vào đúng input; nút submit có trạng thái loading tránh bấm trùng.
  - Phụ thuộc: `[FE-003]`, `[FE-007]`, `[FE-009]`
  - File liên quan: `frontend/src/pages/Register.jsx`, `frontend/src/routes/AppRoutes.jsx`

- [x] **[FE-011] Xây dựng trang Đăng nhập (`/login`) & điều hướng theo role** — form Formik + Yup (email, mật khẩu), gọi `POST /auth/login`, xử lý lỗi `401 BAD_CREDENTIALS` và `403 ACCOUNT_LOCKED`; sau đăng nhập điều hướng `USER` → `/`, `OWNER` → `/owner/bookings`, `ADMIN` → `/admin/users` (ưu tiên quay lại `from` nếu Guest bị chuyển từ trang chi tiết sân, giữ ngày/giờ đã chọn)
  - Tiêu chí hoàn thành: Đăng nhập thành công lưu token + user và redirect đúng role hoặc đúng trang cũ; hiển thị thông báo rõ khi sai mật khẩu hoặc tài khoản bị khóa.
  - Phụ thuộc: `[FE-003]`, `[FE-007]`, `[FE-009]`
  - File liên quan: `frontend/src/pages/Login.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/routes/GuestOnlyRoute.jsx`

- [x] **[FE-012] Xây dựng trang Hồ sơ cá nhân & Đổi mật khẩu (`/profile`)** — hiển thị thông tin tài khoản (email, role, status ở chế độ chỉ đọc), form cập nhật `fullName` & `phone` (`PUT /users/me`) và form đổi mật khẩu `oldPassword`/`newPassword`/`confirmPassword` (`PATCH /users/me/password`), cập nhật lại `AuthContext` sau khi sửa hồ sơ
  - Tiêu chí hoàn thành: Không cho sửa email/role/status; sửa tên/SĐT thành công cập nhật ngay trên Navbar và hiện toast; đổi mật khẩu validate ≥ 6 ký tự và hiện lỗi nếu sai mật khẩu cũ.
  - Phụ thuộc: `[FE-003]`, `[FE-007]`, `[FE-009]`
  - File liên quan: `frontend/src/pages/Profile.jsx`, `frontend/src/routes/AppRoutes.jsx`

### Giai đoạn 2: Cơ sở & Sân công khai

- [x] **[FE-013] Xây dựng `courtApi.js`** — viết các hàm gọi API công khai: `getCourts(params)`, `getCourtById(id)`, `getCourtAvailability(id, date)`, `getCourtTypes()`, `getFacilities(params)`, `getFacilityById(id)`, `getDistricts()`
  - Tiêu chí hoàn thành: Truyền đúng query params (`keyword`, `typeId`, `facilityId`, `district`, `minPrice`, `maxPrice`, `sort`, `page`, `size`, `date`), lọc bỏ param rỗng trước khi gửi.
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/courtApi.js`

- [x] **[FE-014] Xây dựng component `CourtCard`** — hiển thị ảnh sân (kèm ảnh fallback nếu thiếu/lỗi URL), tên sân, loại sân, tên cơ sở, quận/huyện, giá/giờ (`formatCurrency`), badge "Đang bảo trì" nếu `status === 'MAINTENANCE'`, nút xem chi tiết dẫn tới `/courts/:id`
  - Tiêu chí hoàn thành: Card cân đối, ảnh không vỡ tỉ lệ, phân biệt rõ sân `ACTIVE` và `MAINTENANCE`.
  - Phụ thuộc: `[FE-003]`, `[FE-006]`
  - File liên quan: `frontend/src/components/CourtCard.jsx`, `frontend/src/index.css`

- [x] **[FE-015] Xây dựng Trang chủ / Danh sách sân (`/`)** — tích hợp thanh tìm kiếm từ khóa (debounce hoặc nút tìm), bộ lọc (loại sân, quận/huyện lấy từ API, cơ sở, khoảng giá min–max), sắp xếp (giá tăng/giảm, tên A–Z), grid responsive 1/2/3 cột, phân trang và đủ 4 trạng thái loading/empty/error/success; đồng bộ bộ lọc với URL query params (nếu cần) và có nút "Xóa bộ lọc"
  - Tiêu chí hoàn thành: Lọc/tìm/sắp xếp/phân trang hoạt động đúng; reset `page=0` khi đổi bộ lọc; hiển thị `EmptyState` khi không có sân phù hợp.
  - Phụ thuộc: `[FE-005]`, `[FE-006]`, `[FE-013]`, `[FE-014]`
  - File liên quan: `frontend/src/pages/Home.jsx`, `frontend/src/routes/AppRoutes.jsx`

- [x] **[FE-016] Xây dựng Trang chi tiết sân (`/courts/:id`) — phần thông tin sân & cơ sở** — gọi `GET /courts/{id}`, hiển thị ảnh lớn, mô tả, loại sân, mặt sân, giá/giờ, trạng thái sân, card thông tin cơ sở (tên, địa chỉ, quận, SĐT, liên kết tới `/facilities/:id`); xử lý loading, 404/error
  - Tiêu chí hoàn thành: Hiển thị đầy đủ thông tin sân và cơ sở; sân `MAINTENANCE` có banner cảnh báo rõ ràng; xử lý tốt trường hợp ID không tồn tại (404).
  - Phụ thuộc: `[FE-006]`, `[FE-013]`
  - File liên quan: `frontend/src/pages/CourtDetail.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/index.css`

- [x] **[FE-017] Xây dựng Trang chi tiết cơ sở (`/facilities/:id`)** — gọi `GET /facilities/{id}`, hiển thị thông tin cơ sở (ảnh, tên, địa chỉ, quận, SĐT, mô tả) và grid các `CourtCard` thuộc cơ sở đó
  - Tiêu chí hoàn thành: Hiển thị đúng thông tin cơ sở và danh sách sân trực thuộc; xử lý đủ loading/empty/error.
  - Phụ thuộc: `[FE-013]`, `[FE-014]`
  - File liên quan: `frontend/src/pages/FacilityDetail.jsx`, `frontend/src/routes/AppRoutes.jsx`

### Giai đoạn 3: Đặt sân & Lịch sử đặt sân (Booking Flow)

- [x] **[FE-018] Xây dựng `bookingApi.js`** — viết các hàm: `createBooking(data)`, `getMyBookings(params)`, `getBookingById(id)`, `cancelBooking(id)`
  - Tiêu chí hoàn thành: Khớp đúng endpoint, method và query params (`status`, `fromDate`, `toDate`, `sort`, `page`, `size`) trong mục 7.1.
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/bookingApi.js`

- [x] **[FE-019] Xây dựng `BookingForm` & lịch trống theo ngày trên `/courts/:id`** — chọn ngày (chặn ngày quá khứ), tự động gọi `GET /courts/{id}/availability?date=`, hiển thị rõ các khung giờ 06:00–22:00 (phân biệt Trống / Chờ duyệt `PENDING` / Đã duyệt `APPROVED` / Đã qua giờ nếu là hôm nay); chọn giờ bắt đầu & kết thúc (bước 1 giờ, thời lượng 1–3 giờ), ước tính tổng tiền, ô ghi chú (≤ 255 ký tự); vô hiệu hóa form nếu sân `MAINTENANCE` hoặc cơ sở `INACTIVE`; xử lý 409 (`BOOKING_OVERLAP`, `COURT_NOT_BOOKABLE`, `TOO_MANY_PENDING`) và tự tải lại lịch trống khi gặp 409
  - Tiêu chí hoàn thành: Không cho chọn ngày quá khứ, không cho chọn giờ đã qua của hôm nay, validate 1–3h trong 06:00–22:00; hiển thị tổng tiền ước tính đúng; khi đặt thành công hiện toast và chuyển tới `/my-bookings` (hoặc tải lại lịch trống); khi 409 reload availability ngay.
  - Phụ thuộc: `[FE-003]`, `[FE-016]`, `[FE-018]`
  - File liên quan: `frontend/src/components/BookingForm.jsx`, `frontend/src/pages/CourtDetail.jsx`

- [x] **[FE-020] Tích hợp luồng chuyển hướng Guest khi bấm Đặt sân** — khi Guest bấm "Đặt sân" trên `/courts/:id`, chuyển sang `/login` kèm `location.state` chứa đường dẫn `/courts/:id` và ngày/giờ/ghi chú đã chọn; sau khi đăng nhập thành công tự động quay lại `/courts/:id` và khôi phục lại lựa chọn đó
  - Tiêu chí hoàn thành: Guest chọn ngày & giờ → bấm Đặt sân → đăng nhập → quay lại đúng trang sân với ngày/giờ vẫn được điền sẵn.
  - Phụ thuộc: `[FE-011]`, `[FE-019]`
  - File liên quan: `frontend/src/components/BookingForm.jsx`, `frontend/src/pages/Login.jsx`

- [x] **[FE-021] Xây dựng Trang Lịch sử đặt sân của tôi (`/my-bookings`)** — gọi `GET /bookings/me`, có tab/dropdown lọc theo trạng thái (`Tất cả`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `EXPIRED`), bộ lọc khoảng ngày (`fromDate`, `toDate`, validate `fromDate <= toDate`), mặc định sắp xếp mới nhất trước, hiển thị `StatusBadge` (gồm "Đã hoàn thành" nếu `APPROVED` đã qua giờ theo BR-17), phân trang, đủ 4 trạng thái UX
  - Tiêu chí hoàn thành: Lọc trạng thái & khoảng ngày hoạt động chính xác; hiển thị đầy đủ tên sân, cơ sở, ngày, khung giờ, tổng tiền, trạng thái; `EmptyState` gợi ý đi tìm sân.
  - Phụ thuộc: `[FE-005]`, `[FE-006]`, `[FE-018]`
  - File liên quan: `frontend/src/pages/MyBookings.jsx`

- [x] **[FE-022] Xây dựng Modal/Drawer chi tiết booking & chức năng Hủy booking** — bấm vào dòng/nút "Chi tiết" trên `/my-bookings` gọi `GET /bookings/{id}` hiển thị modal/drawer đầy đủ (sân, cơ sở, địa chỉ, ngày giờ, tổng tiền, trạng thái, ghi chú, `decisionNote` nếu bị từ chối/hủy bởi Owner); nút "Hủy đặt sân" chỉ hiện khi `canCancel === true`, mở `ConfirmModal` rồi gọi `PATCH /bookings/{id}/cancel`, cập nhật danh sách và hiện toast
  - Tiêu chí hoàn thành: Không tạo route mới cho chi tiết booking; lý do từ chối/hủy từ Owner hiển thị rõ ràng; hủy xong cập nhật UI ngay, xử lý lỗi 409 `INVALID_BOOKING_STATE`.
  - Phụ thuộc: `[FE-021]`
  - File liên quan: `frontend/src/pages/MyBookings.jsx`, `frontend/src/components/BookingDetailModal.jsx`

### Giai đoạn 3.5: Đồng bộ Giai đoạn 0–3 theo nghiệp vụ thanh toán tự động xác nhận _(Ưu tiên trước Giai đoạn 4)_

> **Lý do:** Tài liệu gốc đã đổi từ Owner duyệt thủ công sang hệ thống tự động xác nhận khi User thanh toán qua cổng thanh toán (sandbox) trong vòng 10 phút; bỏ trạng thái `REJECTED` & `decisionNote`; giữ quyền User hủy khi booking còn `PENDING` (chưa hết hạn). Cần đồng bộ hoàn toàn các phần đã xây ở Giai đoạn 0–3 trước khi bắt đầu Giai đoạn 4.

- [x] **[FE-022a] Đồng bộ tầng `utils` & Component dùng chung _(Giai đoạn 0: `[FE-003]`, `[FE-006]`)_** — cập nhật `constants.js` & `errorHelper.js` (bỏ `REJECTED`; đổi nhãn `PENDING` → *"Chờ thanh toán"*, `APPROVED` → *"Đã xác nhận"*, `EXPIRED` → *"Hết hạn"*; thêm mã lỗi `BOOKING_EXPIRED`, `INVALID_PAYMENT_SIGNATURE`; sửa thông báo `TOO_MANY_PENDING` tối đa 2 đơn theo BR21); xóa schema `decisionNote` trong `validationSchemas.js`; đồng bộ `StatusBadge.jsx` và dọn bỏ phần `requireReason`/`decisionNote` trong `ConfirmModal.jsx`
  - Tiêu chí hoàn thành: Không còn tham chiếu `REJECTED` hoặc `decisionNote` trong `utils/` và `components/`; bảng nhãn & màu khớp mục 9.9 tài liệu gốc; `npm run lint` & `npm run build` pass.
  - Phụ thuộc: `[FE-003]`, `[FE-006]`
  - File liên quan: `frontend/src/utils/constants.js`, `frontend/src/utils/errorHelper.js`, `frontend/src/utils/validationSchemas.js`, `frontend/src/components/StatusBadge.jsx`, `frontend/src/components/ConfirmModal.jsx`

- [x] **[FE-022b] Đồng bộ Mock API `mock/db.json` & `mock/server.js` _(Giai đoạn 0: `[FE-005]`)_** — cập nhật `db.json` (bỏ `REJECTED`, `decisionNote`; bổ sung `expiresAt`, `paidAt`, `paymentRef` cho `bookings`); cập nhật `server.js`: `POST /bookings` gán `expiresAt = min(now + 10 phút, startTime)` & giới hạn tối đa 2 `PENDING` còn hạn; kiểm tra trùng giờ & `/availability` chỉ tính `APPROVED` hoặc `PENDING` còn hạn (`expiresAt > now`) và tự chuyển `PENDING` quá hạn sang `EXPIRED`; `GET /bookings/me` & `GET /bookings/{id}` trả `expiresAt`, `paidAt`, `paymentRef`, `canPay`, `canCancel` (chỉ `true` khi `PENDING` còn hạn); `PATCH /bookings/{id}/cancel` chỉ cho hủy `PENDING` còn hạn (`APPROVED` → `409 INVALID_BOOKING_STATE`, quá hạn → `409 BOOKING_EXPIRED`); bổ sung `POST /bookings/{id}/pay` + trang/endpoint giả lập cổng thanh toán sandbox & `POST /payments/webhook` (cho bấm Thanh toán thành công/thất bại rồi tự chuyển `APPROVED` và redirect về `/payment/result`); xóa `PATCH /owner/bookings/{id}/status`
  - Tiêu chí hoàn thành: Chạy `npm run mock` mô phỏng trọn vẹn luồng đặt sân → giữ chỗ 10 phút → thanh toán qua cổng giả lập → tự động `APPROVED` / quá hạn `EXPIRED` / hủy khi `PENDING`; chặn hủy `APPROVED`.
  - Phụ thuộc: `[FE-022a]`
  - File liên quan: `frontend/mock/db.json`, `frontend/mock/server.js`

- [x] **[FE-022c] Dọn `Navbar` & bổ sung route `/payment/result` _(Giai đoạn 1: `[FE-008]`, `[FE-009]`)_** — gỡ bỏ badge đếm booking `PENDING` và custom event liên quan trên `Navbar.jsx` (vì Owner không còn duyệt đơn); đăng ký route `/payment/result` (bọc `ProtectedRoute`) trong `AppRoutes.jsx`
  - Tiêu chí hoàn thành: Navbar Owner gọn gàng đúng mục 9.1 mới, không còn code thừa đếm `PENDING`; route `/payment/result` được bảo vệ bởi `ProtectedRoute`; `npm run lint` & `npm run build` pass.
  - Phụ thuộc: `[FE-022a]`
  - File liên quan: `frontend/src/components/Navbar.jsx`, `frontend/src/routes/AppRoutes.jsx`

- [x] **[FE-022d] Cập nhật `bookingApi.js`, tạo `CountdownTimer` & cập nhật `BookingForm` _(Giai đoạn 3: `[FE-018]`, `[FE-019]`)_** — thêm `payBooking(id)` (`POST /bookings/{id}/pay`) vào `bookingApi.js`; tạo component `CountdownTimer.jsx` dùng chung (đếm ngược `mm:ss` từ `expiresAt`, tự báo khi hết hạn); cập nhật `BookingForm.jsx`: đổi nhãn slot (`Chờ thanh toán` / `Đã xác nhận`), sau khi `POST /bookings` trả `201` kèm `expiresAt` thì hiển thị thông báo yêu cầu thanh toán kèm `CountdownTimer`, nút **"Thanh toán ngay"** (gọi `payBooking` và chuyển hướng sang `paymentUrl`) và nút xem `/my-bookings`; xử lý lỗi `409 BOOKING_EXPIRED`
  - Tiêu chí hoàn thành: Đặt sân xong hiện đồng hồ đếm ngược 10 phút và nút Thanh toán ngay hoạt động với Mock API; đổi nhãn slot khớp tài liệu mới; `npm run lint` & `npm run build` pass.
  - Phụ thuộc: `[FE-022b]`, `[FE-022c]`
  - File liên quan: `frontend/src/api/bookingApi.js`, `frontend/src/components/CountdownTimer.jsx`, `frontend/src/components/BookingForm.jsx`, `frontend/src/pages/CourtDetail.jsx`

- [x] **[FE-022e] Cập nhật `MyBookings`, `BookingDetailModal` & xây dựng trang `/payment/result` _(Giai đoạn 3: `[FE-021]`, `[FE-022]`)_** — cập nhật `MyBookings.jsx` (bỏ tab `REJECTED`, thêm `CountdownTimer` + nút **"Thanh toán"** khi `canPay === true` + nút **"Hủy"** khi `canCancel === true`, tự cập nhật khi hết giờ và xử lý `409 BOOKING_EXPIRED`); cập nhật `BookingDetailModal.jsx` (bỏ `decisionNote`, hiển thị `expiresAt` + `CountdownTimer`, `paidAt`, `paymentRef`, nút Thanh toán & Hủy theo `canPay`/`canCancel`); xây dựng `PaymentResult.jsx` cho route `/payment/result` (đọc query params redirect từ cổng thanh toán, gọi `GET /bookings/{id}` đồng bộ trạng thái thật từ BE, có cơ chế thử lại ngắn nếu webhook về trễ, hiển thị kết quả thành công/thất bại và nút quay về `/my-bookings`)
  - Tiêu chí hoàn thành: Hoàn thiện toàn bộ luồng đặt sân → thanh toán cổng sandbox → `/payment/result` → `/my-bookings` (`APPROVED`, không còn nút hủy) và luồng tự hủy khi `PENDING` (giải phóng khung giờ ngay); `npm run lint` & `npm run build` pass.
  - Phụ thuộc: `[FE-022d]`
  - File liên quan: `frontend/src/pages/MyBookings.jsx`, `frontend/src/components/BookingDetailModal.jsx`, `frontend/src/pages/PaymentResult.jsx`, `frontend/src/routes/AppRoutes.jsx`

### Giai đoạn 4: Khu vực Chủ sân (Owner Portal)

- [x] **[FE-023] Xây dựng `ownerApi.js`** — viết toàn bộ hàm gọi API Owner: CRUD `facilities`, CRUD `courts`, `getCourtBookings(courtId, params)`, `getOwnerBookings(params)`, `getOwnerStats(params)` (không còn `updateBookingStatus`)
  - Tiêu chí hoàn thành: Bao phủ đủ 13 endpoint `/owner/*` trong mục 7.1, truyền tham số lọc/phân trang chuẩn xác.
  - Phụ thuộc: `[FE-004]`, `[FE-022b]`
  - File liên quan: `frontend/src/api/ownerApi.js`

- [x] **[FE-024] Xây dựng Trang Quản lý cơ sở (`/owner/facilities`)** — bảng cơ sở của Owner có phân trang (cuộn ngang trên mobile), modal Thêm/Sửa cơ sở (Formik + Yup; dropdown quận lấy từ `GET /facilities/districts`; trường `imageUrl`, `status` ACTIVE/INACTIVE), cảnh báo số booking sắp tới bị ảnh hưởng khi chuyển sang `INACTIVE` (BR-19), nút Xóa có `ConfirmModal` và xử lý lỗi `409 HAS_BOOKINGS`
  - Tiêu chí hoàn thành: Thêm/sửa/xóa cơ sở hoạt động mượt, danh sách tự refresh kèm toast; `EmptyState` gợi ý "Thêm cơ sở đầu tiên"; báo lỗi rõ khi xóa bị chặn 409.
  - Phụ thuộc: `[FE-006]`, `[FE-013]`, `[FE-023]`
  - File liên quan: `frontend/src/pages/owner/OwnerFacilities.jsx`, `frontend/src/components/owner/FacilityFormModal.jsx`

- [x] **[FE-025] Xây dựng Trang Quản lý sân (`/owner/courts`)** — bảng sân có lọc theo cơ sở của Owner, ô tìm kiếm từ khóa, phân trang; modal Thêm/Sửa sân (dropdown cơ sở chỉ gồm cơ sở của Owner, dropdown loại sân từ `GET /court-types`, mặt sân, giá/giờ > 0, `imageUrl`, trạng thái `ACTIVE`/`MAINTENANCE`); cảnh báo BR-19 khi chuyển `MAINTENANCE`; nút Xóa xử lý `409 HAS_BOOKINGS`; cột thao tác có nút **"Xem lịch sử"** dẫn tới `/owner/courts/:id/bookings`
  - Tiêu chí hoàn thành: CRUD sân hoạt động đầy đủ; điều hướng tới trang lịch sử sân chính xác; xử lý đủ 4 trạng thái UX.
  - Phụ thuộc: `[FE-024]`
  - File liên quan: `frontend/src/pages/owner/OwnerCourts.jsx`, `frontend/src/components/owner/CourtFormModal.jsx`

- [x] **[FE-026] Xây dựng Trang Lịch sử đặt sân của từng sân (`/owner/courts/:id/bookings`)** — gọi `GET /owner/courts/{id}` để hiển thị tên sân & cơ sở ở đầu trang và `GET /owner/courts/{id}/bookings` để hiển thị bảng lịch sử (mọi trạng thái, mặc định mới nhất trước), lọc theo trạng thái và khoảng ngày (`fromDate`, `toDate`), mỗi dòng hiển thị người đặt (họ tên, SĐT), ngày, khung giờ, tổng tiền, `StatusBadge`; trạng thái rỗng hiển thị đúng câu `"Sân này chưa có lượt đặt nào"`
  - Tiêu chí hoàn thành: Hiển thị đầy đủ thông tin người đặt (họ tên, SĐT), lọc hoạt động đúng, nút quay lại `/owner/courts`, xử lý 403/404 nếu sân không thuộc Owner.
  - Phụ thuộc: `[FE-025]`
  - File liên quan: `frontend/src/pages/owner/OwnerCourtBookings.jsx`

- [x] **[FE-027] Xây dựng Trang Quản lý booking của Owner (`/owner/bookings` — chỉ xem)** — bảng booking thuộc các sân của Owner (mặc định sắp xếp mới nhất trước), bộ lọc theo trạng thái (4 trạng thái: `PENDING`, `APPROVED`, `CANCELLED`, `EXPIRED`), cơ sở, sân (lọc theo cơ sở đã chọn), khoảng ngày; hiển thị thông tin người đặt (họ tên, SĐT), khung giờ, tổng tiền, `StatusBadge`; chỉ phục vụ theo dõi, không có nút duyệt, từ chối hay hủy
  - Tiêu chí hoàn thành: Lọc/phân trang hoạt động chính xác, đủ 4 trạng thái UX, responsive trên mobile/desktop.
  - Phụ thuộc: `[FE-022c]`, `[FE-023]`
  - File liên quan: `frontend/src/pages/owner/OwnerBookings.jsx`

- [x] **[FE-028] Xây dựng Trang Dashboard thống kê Owner (`/owner/dashboard`) với `recharts`** — cài đặt `recharts`, chọn khoảng thời gian (`fromDate`, `toDate`), gọi `GET /owner/stats`, hiển thị thẻ tổng quan doanh thu (`APPROVED`) và biểu đồ `recharts` (số lượt booking theo ngày, doanh thu theo sân/cơ sở, responsive qua `ResponsiveContainer`)
  - Tiêu chí hoàn thành: Cài `recharts` trong `package.json`; đổi khoảng ngày cập nhật đúng thẻ tổng quan & biểu đồ; định dạng tiền VND rõ ràng trên tooltip/trục; đủ loading/empty/error và responsive trên mobile/desktop.
  - Phụ thuộc: `[FE-023]`
  - File liên quan: `frontend/package.json`, `frontend/src/pages/owner/OwnerDashboard.jsx`

### Giai đoạn 4.5: Sơ đồ cụm sân tương tác (Facility Court Map — MVP với `react-konva`)

> **Phạm vi MVP đã chốt (2026-12-10):**
> - **Mức tùy biến:** Thực tế (MVP) — sân Pickleball chữ nhật (kéo thả snap-to-grid, xoay ngang/dọc 0°/90°, resize, đổi màu mặt sân) + các khối tiện ích kéo thả (bãi giữ xe, quầy lễ tân, WC/phòng thay đồ, lối đi, hàng rào/cổng, nhãn chữ).
> - **Dữ liệu & API:** Trước mắt triển khai trên Mock API (`mock/db.json` & `mock/server.js`) bằng trường JSON `mapLayout` (chỉ lưu `courtId` và thông số hình học/hiển thị; tên sân, giá, trạng thái ghép động từ danh sách `courts`); đồng bộ với BE khi team BE bổ sung cột `map_layout` (`TEXT`/`JSONB`) trong bảng `facilities`.
> - **Trang `/facilities/:id`:** Hiển thị vị trí + trạng thái `ACTIVE`/`MAINTENANCE`, hover xem thông tin nhanh, click vào sân chuyển hướng sang `/courts/:id` (chưa làm tô màu lịch trống theo khung giờ).
> - **Có thể triển khai ngay sau `[FE-025]`** hoặc ngay sau khi hoàn tất Giai đoạn 4 (`[FE-028]`).

- [x] **[FE-028a] Cài `react-konva` (React 19), chuẩn hóa schema `mapLayout` & mở rộng Mock API** — cài đặt `konva` và `react-konva` (phiên bản v19+ tương thích React `^19.3.1`); tạo `src/utils/mapLayoutHelper.js` định nghĩa schema JSON `mapLayout` (`version`, `canvas`, `boundary`, `courts`, `decorations`), hàm parse/validate an toàn, hàm ghép động dữ liệu sân (`name`, `pricePerHour`, `status`, `courtType`) theo `courtId` và hàm `generateAutoLayout(courts)` xếp lưới tự động; cập nhật `frontend/mock/db.json` (thêm `mapLayout` mẫu cho cơ sở demo), `frontend/mock/server.js` (trả `mapLayout` ở `GET /facilities/{id}` & `GET /owner/facilities/{id}`, thêm `PUT /owner/facilities/{id}/map` kiểm tra quyền sở hữu Owner) và bổ sung `updateFacilityMap(id, mapLayout)` trong `ownerApi.js`
  - Tiêu chí hoàn thành: Cài `konva`/`react-konva` không lỗi peer dependency; `npm run lint` & `npm run build` pass; gọi thử Mock API đọc/lưu `mapLayout` thành công và chặn 403 khi Owner khác sửa.
  - Phụ thuộc: `[FE-023]`
  - File liên quan: `frontend/package.json`, `frontend/src/utils/mapLayoutHelper.js`, `frontend/src/api/ownerApi.js`, `frontend/mock/db.json`, `frontend/mock/server.js`

- [x] **[FE-028b] Xây dựng lõi đồ họa sân Pickleball & `FacilityMapViewer` tích hợp `/facilities/:id`** — tạo bộ shape dùng chung trong `src/components/map/` (`CourtShape.jsx` vẽ mặt sân Pickleball gồm khung sân, khu kitchen, vạch lưới, ô giao bóng và badge số/tên sân; `DecorationShape.jsx` vẽ bãi xe, lễ tân, WC, lối đi, hàng rào/cổng, nhãn chữ); xây dựng `FacilityMapViewer.jsx` (lazy-load qua `React.lazy` + `Suspense`) hỗ trợ zoom/pan, nút "Căn vừa màn hình", co giãn responsive theo container, phân biệt rõ sân `ACTIVE` vs `MAINTENANCE`, tooltip nổi khi hover (tên sân, loại sân, giá/giờ, trạng thái) và click sân chuyển hướng `/courts/:id`; tích hợp vào `FacilityDetail.jsx` (chỉ hiển thị khung sơ đồ khi cơ sở có `mapLayout`, vẫn giữ danh sách `CourtCard` bên dưới)
  - Tiêu chí hoàn thành: Mở `/facilities/:id` cơ sở có `mapLayout` thấy sơ đồ rõ nét, hover hiện thông tin đúng, sân `MAINTENANCE` hiển thị trực quan, click vào sân chuyển đúng `/courts/:id`; cơ sở chưa có `mapLayout` vẫn hiển thị bình thường; không làm phình chunk trang chủ `/`.
  - Phụ thuộc: `[FE-028a]`
  - File liên quan: `frontend/src/components/map/CourtShape.jsx`, `frontend/src/components/map/DecorationShape.jsx`, `frontend/src/components/map/FacilityMapViewer.jsx`, `frontend/src/pages/FacilityDetail.jsx`

- [x] **[FE-028c] Xây dựng `FacilityMapEditor` & trang Thiết kế sơ đồ cơ sở (`/owner/facilities/:id/map`)** — tạo trang `OwnerFacilityMap.jsx` + đăng ký route `/owner/facilities/:id/map` (bọc `ProtectedRoute` role `OWNER`) trong `AppRoutes.jsx` và gắn nút **"Sơ đồ sân"** trên từng dòng bảng `/owner/facilities` (`[FE-024]`); xây dựng `FacilityMapEditor.jsx` (lazy-load qua `React.lazy`) gồm: sidebar danh sách sân của cơ sở (gắn/thêm sân vào map theo `courtId`, chống gắn trùng), kéo thả có bật/tắt Snap-to-Grid, `Konva.Transformer` hỗ trợ resize & xoay ngang/dọc (0°/90°), thanh thuộc tính đổi màu mặt sân / kích thước / góc xoay / nhãn, thư viện kéo-thả khối tiện ích (bãi xe, lễ tân, WC, lối đi, hàng rào, nhãn chữ), nút **"Tự động xếp lưới"**, nút Xóa phần tử / Reset và nút **Lưu sơ đồ** gọi `PUT /owner/facilities/{id}/map` kèm toast, xử lý 403/404 và cảnh báo khi rời trang chưa lưu
  - Tiêu chí hoàn thành: Owner thiết kế/chỉnh sửa sơ đồ trực quan, lưu xong mở `/facilities/:id` thấy ngay bố cục mới và click từng sân sang đúng `/courts/:id`; xử lý đầy đủ 4 trạng thái UX; `npm run lint` và `npm run build` pass.
  - Phụ thuộc: `[FE-024]`, `[FE-025]`, `[FE-028b]`
  - File liên quan: `frontend/src/components/map/FacilityMapEditor.jsx`, `frontend/src/pages/owner/OwnerFacilityMap.jsx`, `frontend/src/pages/owner/OwnerFacilities.jsx`, `frontend/src/routes/AppRoutes.jsx`

### Giai đoạn 5: Khu vực Quản trị viên (Admin Portal)

- [x] **[FE-029] Xây dựng `adminApi.js`** — viết các hàm: `getUsers(params)`, `createUser(data)`, `updateUserRole(id, role)`, `updateUserStatus(id, status)`
  - Tiêu chí hoàn thành: Khớp đủ 4 endpoint `/admin/users*` trong mục 7.1 (bỏ qua `/admin/stats` theo phạm vi đã chốt).
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/adminApi.js`

- [x] **[FE-030] Xây dựng Trang Quản lý tài khoản (`/admin/users`)** — bảng user có ô tìm kiếm (tên, email), lọc theo `role` (`USER`, `OWNER`, `ADMIN`) và `status` (`ACTIVE`, `LOCKED`), phân trang; modal Tạo tài khoản `OWNER`/`USER` (họ tên, email, SĐT, mật khẩu khởi tạo ≥ 6 ký tự, role — map lỗi `EMAIL_EXISTS`); nút Đổi role (`USER` ↔ `OWNER`) và nút Khóa/Mở khóa có `ConfirmModal`; **vô hiệu hóa** các nút thao tác trên dòng của chính Admin hiện tại; hiển thị thông báo rõ khi gặp `409 OWNER_HAS_ACTIVE_DATA`
  - Tiêu chí hoàn thành: Tạo Owner, đổi role, khóa/mở khóa chạy đúng, tự refresh bảng + hiện toast; dòng của chính Admin không bấm khóa/đổi role được; bảng cuộn ngang tốt trên mobile.
  - Phụ thuộc: `[FE-006]`, `[FE-029]`
  - File liên quan: `frontend/src/pages/admin/AdminUsers.jsx`, `frontend/src/components/admin/CreateUserModal.jsx`

- ~~**[FE-031] Bổ sung thẻ thống kê tài khoản Admin trên `/admin/users` _(Bỏ qua — ngoài phạm vi đã chốt)_**~~ — không triển khai `/admin/stats` theo quyết định chốt phạm vi ngày 2026-12-04.

### Giai đoạn 6: Tích hợp BE, Hoàn thiện UX, Responsive & Bàn giao

- [x] **[FE-032] Tích hợp end-to-end với Spring Boot Backend & tắt chế độ Mock** — chuyển `VITE_API_URL` sang BE thật (`/api/v1`), đồng bộ xử lý lỗi `GlobalExceptionHandler`/DTO/validation, sửa chuẩn hóa phân trang Spring Boot 4 (`VIA_DTO` `{ content, page: { number, size, totalElements, totalPages } }`) và kiểm thử E2E thành công 9/9 kịch bản (8 bước demo mục 18 + FE dev server; phần `/bookings/{id}/pay` có fallback 404 thân thiện chờ BE bổ sung)
  - Tiêu chí hoàn thành: Tất cả 8 bước chính trong kịch bản demo mục 18 chạy thông suốt end-to-end không lỗi console.
  - Phụ thuộc: `[FE-010]`..`[FE-030]`, Backend sẵn sàng
  - File liên quan: `frontend/.env`, `frontend/src/api/*`

- [x] **[FE-033] Rà soát 4 trạng thái UX, Validation & xử lý mã lỗi toàn app** — kiểm tra mọi trang dữ liệu đều có loading, empty, error (có nút thử lại), success toast; kiểm tra map lỗi field từ 400/409 vào Formik; kiểm tra tài khoản bị khóa giữa chừng bị đăng xuất ngay khi gọi API (`403 ACCOUNT_LOCKED`)
  - Tiêu chí hoàn thành: Không có trang nào bị màn hình trắng hoặc crash khi API lỗi/rỗng; các mã lỗi ở mục 7.3 đều được xử lý rõ ràng bằng tiếng Việt.
  - Phụ thuộc: `[FE-032]`
  - File liên quan: Toàn bộ `frontend/src/pages/*`, `frontend/src/components/*`

- [x] **[FE-034] Kiểm tra Responsive (mobile/tablet/desktop) & dọn dẹp Lint/Build** — test giao diện ở các mốc 375px (mobile), 768px (tablet), 1280px+ (desktop); kiểm tra bảng Owner/Admin cuộn ngang, Navbar mobile, modal không tràn màn hình; chạy `npm run lint` và `npm run build` sạch cảnh báo/lỗi
  - Tiêu chí hoàn thành: Giao diện hiển thị gọn đẹp trên cả 3 kích thước màn hình; `npm run lint` và `npm run build` pass 100%.
  - Phụ thuộc: `[FE-033]`
  - File liên quan: Toàn bộ `frontend/src/*`

- [x] **[FE-035] Cập nhật `frontend/README.md`** — viết hướng dẫn cài đặt (`npm install`), cấu hình `.env` từ `.env.example`, chạy dev/build/lint, danh sách tài khoản demo, và ghi chú bảo mật về việc lưu JWT ở `localStorage` theo yêu cầu mục 9.3 & 17
  - Tiêu chí hoàn thành: Người khác clone repo và chạy được FE chỉ bằng cách làm theo `README.md`.
  - Phụ thuộc: `[FE-034]`
  - File liên quan: `frontend/README.md`, `frontend/.env.example`

---

### Giai đoạn 7: AI chat box (bổ sung theo yêu cầu người dùng)

- [x] **[FE-036]** Nút chat dùng chung trong Layout; ô nhập và lịch sử giới hạn; gửi câu hỏi qua API có JWT; hiển thị câu trả lời và thẻ sân từ backend; xử lý pending/error/retry và xóa hội thoại; responsive, bàn phím và reset khi đổi tài khoản.

## 7. Đang thực hiện (Current Focus)

- **Đang làm:** Đã hoàn tất lộ trình `[FE-001]`–`[FE-035]` và phần AI chat `[FE-036]`. Tiếp tục cùng người dùng kiểm tra và điều chỉnh trải nghiệm theo nhu cầu.
- **Theo dõi sau bàn giao:**
  - VNPAY đang chờ hỗ trợ kỹ thuật kiểm tra IPN của tài khoản Sandbox; xem `../PROJECT_STATUS.md`. Không xác nhận thanh toán dựa vào Return URL hoặc chat AI.

### Ghi chú phiên hiện tại (2026-12-12)

- **Đã hoàn thành `[FE-035]`:**
  - Viết hoàn chỉnh `frontend/README.md` theo đúng Mục 9.3 & Mục 17 tài liệu gốc: tech stack, yêu cầu môi trường, hướng dẫn cài đặt `npm install`, tạo `.env` từ `.env.example` (PowerShell & macOS/Linux), bảng lệnh `dev`/`build`/`preview`/`lint`, danh sách tài khoản demo theo seed BE (`123456`), cấu trúc thư mục & tuyến trang theo 4 vai trò, và ghi chú bảo mật lưu JWT ở `localStorage` (rủi ro XSS chấp nhận ở mức mock project).
  - Xác nhận `frontend/.env.example` khớp `VITE_API_URL=http://localhost:8080/api/v1`.
  - Pass ESLint (0 lỗi/0 cảnh báo) & Vite build (0 lỗi/0 cảnh báo).

---

## 8. Nhật ký thay đổi (Changelog)

- **2026-12-15 [FE-036]:** Thêm `AIChatBox.jsx`, `ChatCourtCard.jsx`, `chatApi.js`, `chatUtils.js`, CSS responsive và 5 unit tests; nối Gemini backend, kiểm tra lỗi kết nối/thử lại thực tế, hội thoại tiếp nối, sân #1/#2, chuyển trang và xóa dữ liệu sau đăng xuất. Sửa chiều rộng khung chat để không tràn do thanh cuộn trên viewport 390px. Không thêm thư viện.

| Ngày       | Task ID    | Đã làm gì                                                                                                                                                                                                                                                                                                                                                                       | File đã đổi                                                                                                                                                                                 | Ghi chú                                                           |
| :--------- | :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------- |
| 2026-12-02 | `[FE-001]` | Khởi tạo project React + Vite, cài dependencies (`axios`, `bootstrap`, `react-bootstrap`, `formik`, `yup`, `react-router-dom`, `lucide-react`, `json-server`), tạo khung thư mục `src/*`                                                                                                                                                                                        | `frontend/package.json`, `frontend/src/*`                                                                                                                                                   | Đã có sẵn trong repo (branch `dev-nam`)                           |
| 2026-12-02 | —          | Phân tích tài liệu dự án & codebase hiện tại, tạo file theo dõi tiến độ `frontend_progress.md`                                                                                                                                                                                                                                                                                  | `frontend/frontend_progress.md`                                                                                                                                                             | Chưa code tính năng                                               |
| 2026-12-02 | —          | Chốt quyết định dùng `json-server` làm mock API và cài thêm `react-toastify` + `react-datepicker`                                                                                                                                                                                                                                                                               | `frontend/frontend_progress.md`                                                                                                                                                             | Cập nhật mục 2, 5, 6, 9, 10                                       |
| 2026-12-03 | `[FE-002]` | Cấu hình `.env` & `.env.example` (`VITE_API_URL`), cài `react-toastify` & `react-datepicker`, import Bootstrap/Toastify/DatePicker CSS trong `main.jsx`, đặt `lang="vi"` trong `index.html`, dọn template Vite và gắn `<ToastContainer />` trong `App.jsx`                                                                                                                      | `frontend/package.json`, `frontend/.env`, `frontend/.env.example`, `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/index.css`, `frontend/src/App.css`, `frontend/src/App.jsx` | Pass `npm run lint` và `npm run build`                            |
| 2026-12-03 | `[FE-003]` | Xây dựng tầng `utils`: định dạng ngày/giờ + helper `isBookingCompleted` (BR-17), định dạng tiền VND, hằng số role/trạng thái/mã lỗi, toàn bộ Yup validation schemas (mục 12) và `errorHelper` map lỗi BE vào Formik                                                                                                                                                             | `frontend/src/utils/formatDate.js`, `formatCurrency.js`, `constants.js`, `validationSchemas.js`, `errorHelper.js`                                                                           | Pass smoke test, `npm run lint` và `npm run build`                |
| 2026-12-03 | `[FE-004]` | Thiết lập `axiosClient.js` (`baseURL` từ `VITE_API_URL`), request interceptor tự gắn `Authorization: Bearer <token>`, response interceptor xử lý tập trung `401` (`TOKEN_INVALID`, bỏ qua `BAD_CREDENTIALS`) và `403` (`ACCOUNT_LOCKED`, `ROLE_FORBIDDEN`), chống lặp redirect và hỗ trợ `registerAuthHandlers` cho `AuthContext`                                               | `frontend/src/api/axiosClient.js`                                                                                                                                                           | Pass smoke test, `npm run lint` và `npm run build`                |
| 2026-12-03 | `[FE-005]` | Xây dựng hook `useFetch(fetcher, deps, options)` trả về `{ data, loading, error, refetch, setData }` hỗ trợ `AbortController` hủy request khi unmount; tạo `frontend/mock/db.json` bám sát mục 6.4 & 7.2 (6 user, 3 loại sân, 5 quận, 3 cơ sở ACTIVE + 1 INACTIVE, 8 sân gồm 1 MAINTENANCE, 10 booking đủ 5 trạng thái) và thêm script `npm run mock` (`json-server` cổng 8080) | `frontend/src/hooks/useFetch.js`, `frontend/mock/db.json`, `frontend/package.json`                                                                                                          | Đã chạy thử `json-server`, pass `npm run lint` và `npm run build` |
| 2026-12-03 | `[FE-006]` | Xây dựng bộ 6 UI component dùng chung: `Loading`, `EmptyState`, `ErrorMessage`, `StatusBadge` (hỗ trợ 4 loại + BR-17 "Đã hoàn thành"), `ConfirmModal` (hỗ trợ `requireReason` cho `decisionNote`, chống bấm trùng), `PaginationBar` (0-indexed theo `PageResponse`, có dấu `...` khi nhiều trang)                                                                               | `frontend/src/components/Loading.jsx`, `EmptyState.jsx`, `ErrorMessage.jsx`, `StatusBadge.jsx`, `ConfirmModal.jsx`, `PaginationBar.jsx`                                                     | Hoàn tất Giai đoạn 0; pass `npm run lint` và `npm run build`      |
| 2026-12-04 | —          | Chốt phạm vi các màn hình tùy chọn (câu hỏi 1 mục 10): triển khai `/facilities/:id` (`[FE-017]`) và `/owner/dashboard` (`[FE-028]`) dùng thư viện biểu đồ `recharts`; bỏ qua thẻ thống kê `/admin/stats` (`[FE-031]`)                                                                                                                                                           | `frontend/frontend_progress.md`                                                                                                                                                             | Cập nhật mục 2.1, 3.2, 4, 6, 9.2, 10                              |
| 2026-12-04 | `[FE-007]` | Xây dựng `authApi.js` (`register`, `login`, `getMe`, `updateMe`, `changePassword`), `AuthContext` (`AuthProvider` tự đồng bộ `GET /users/me` khi khởi động theo BR-26, lắng nghe `AUTH_LOGOUT_EVENT` từ `axiosClient`, quản lý `user`/`token`/`role`/`isAuthenticated`/`authLoading`/`login`/`logout`/`refreshUser`/`updateUser`), hook `useAuth` và bọc `<AuthProvider>` trong `App.jsx` | `frontend/src/api/authApi.js`, `frontend/src/context/authContext.js`, `frontend/src/context/AuthContext.jsx`, `frontend/src/hooks/useAuth.js`, `frontend/src/App.jsx`                       | Pass `npm run lint` và `npm run build`                            |
| 2026-12-04 | `[FE-008]` | Xây dựng `ProtectedRoute` (lưu `from` khi chuyển `/login`, kiểm tra `allowedRoles` chuyển `/403`), `GuestOnlyRoute` (chuyển theo `ROLE_DEFAULT_ROUTE`), trang `Forbidden` (`/403`) & `NotFound` (`*`), `AppRoutes` định nghĩa đủ 15 route theo mục 9.1 kèm đăng ký `onNavigate` cho `axiosClient`, và gắn `<BrowserRouter>` trong `App.jsx` | `frontend/src/routes/ProtectedRoute.jsx`, `frontend/src/routes/GuestOnlyRoute.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/pages/Forbidden.jsx`, `frontend/src/pages/NotFound.jsx`, `frontend/src/App.jsx` | Pass `npm run lint` và `npm run build`                            |
| 2026-12-04 | `[FE-009]` | Xây dựng `Navbar` responsive theo 4 vai trò mục 9.1 (tự đóng menu mobile khi chọn link, highlight active link, hiển thị tên + role + nút Đăng xuất, sẵn UI badge đếm `PENDING` cho Owner qua prop & custom event chờ nối `ownerApi` ở `[FE-027]`), `Layout` chung (Navbar + nội dung + footer) và bọc `Layout` trong `AppRoutes` | `frontend/src/components/Navbar.jsx`, `frontend/src/components/Layout.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/index.css` | Pass `npm run lint` và `npm run build`                            |
| 2026-12-04 | `[FE-010]` | Xây dựng trang Đăng ký (`/register`) dùng Formik + `registerSchema` (họ tên, email chuẩn hóa lowercase/trim, SĐT tùy chọn, mật khẩu ≥ 8 ký tự, xác nhận mật khẩu có nút ẩn/hiện), gọi `authApi.register`, map lỗi `400 VALIDATION_FAILED` & `409 EMAIL_EXISTS` vào đúng field qua `mapApiErrorsToFormik`, hiện toast thành công và chuyển sang `/login` | `frontend/src/pages/Register.jsx`, `frontend/src/routes/AppRoutes.jsx`                                                                           | Pass `npm run lint` và `npm run build`                            |
| 2026-12-04 | `[FE-011]` | Xây dựng trang Đăng nhập (`/login`) dùng Formik + `loginSchema` (email chuẩn hóa lowercase/trim, mật khẩu có nút ẩn/hiện), gọi `useAuth().login`, xử lý `401 BAD_CREDENTIALS`, `403 ACCOUNT_LOCKED`, `400 VALIDATION_FAILED`; điều hướng theo role (`USER` → `/`, `OWNER` → `/owner/bookings`, `ADMIN` → `/admin/users`) hoặc ưu tiên quay lại `location.state.from` kèm `bookingDraft`; cập nhật `GuestOnlyRoute` tránh ghi đè `from` khi vừa đăng nhập | `frontend/src/pages/Login.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/routes/GuestOnlyRoute.jsx`                                   | Pass `npm run lint` và `npm run build`                            |
| 2026-12-04 | `[FE-012]` | Xây dựng trang Hồ sơ cá nhân & Đổi mật khẩu (`/profile`): tải dữ liệu mới nhất qua `useFetch` + `authApi.getMe`, hiển thị thông tin tài khoản chỉ đọc (email, role, `StatusBadge` status, ngày tạo), form cập nhật `fullName`/`phone` (`PUT /users/me`, đồng bộ ngay `AuthContext` & `Navbar`) và form đổi mật khẩu (`PATCH /users/me/password`, validate `changePasswordSchema`, map lỗi BE vào Formik) | `frontend/src/pages/Profile.jsx`, `frontend/src/routes/AppRoutes.jsx`                                                                            | Hoàn tất Giai đoạn 1; pass `npm run lint` và `npm run build`      |
| 2026-12-04 | `[FE-005]` | Thiết kế lại `frontend/mock/db.json` bám sát 100% schema 5 bảng mục 6.1 & dữ liệu mẫu mục 6.4: xóa bảng thừa `districts`, bổ sung `passwordHash` (BCrypt) và `updatedAt` cho `users`, bổ sung `city`/`createdAt`/`updatedAt` cho `facilities`, chuẩn hóa khóa ngoại kiểu chuỗi đồng bộ với `json-server`, loại bỏ các cột denormalized thừa khỏi `courts` và `bookings` | `frontend/mock/db.json`, `frontend/frontend_progress.md` | Khớp đúng 5 bảng (`users`, `court-types`, `facilities`, `courts`, `bookings`) trong tài liệu gốc |
| 2026-12-04 | `[FE-005]` | Xây dựng `frontend/mock/server.js` (Node HTTP thuần đọc `mock/db.json`) mô phỏng đủ 34 endpoint REST API chuẩn Spring Boot (`/api/auth/*`, `/api/users/me*`, `/api/courts*`, `/api/facilities*`, `/api/bookings*`, `/api/owner/*`, `/api/admin/*`) kèm JWT giả, phân quyền, kiểm tra trùng giờ, tính `canCancel`, `PageResponse` và định dạng lỗi mục 7.3; cập nhật `npm run mock` & `eslint.config.js` | `frontend/mock/server.js`, `frontend/package.json`, `frontend/eslint.config.js`, `frontend/frontend_progress.md` | Mật khẩu demo cho tài khoản seed: `Password123` (chạy cổng 8080 hoặc `MOCK_PORT=8080`) |
| 2026-12-04 | `[FE-013]` | Xây dựng `courtApi.js` với đủ 7 hàm API công khai (`getCourts`, `getCourtById`, `getCourtAvailability`, `getCourtTypes`, `getFacilities`, `getFacilityById`, `getDistricts`) dùng `axiosClient`, hỗ trợ `config` (`signal`) cho `useFetch`, tự lọc bỏ query param rỗng (giữ nguyên `0`) và chuẩn hóa `Date` sang `yyyy-MM-dd` cho `date` | `frontend/src/api/courtApi.js`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-04 | `[FE-014]` | Xây dựng component `CourtCard` hiển thị ảnh tỉ lệ 16:10 (kèm fallback khi thiếu/lỗi URL), tên sân, loại sân, cơ sở (có prop `showFacility`), quận/huyện, mặt sân, giá/giờ (`formatCurrency`), badge `StatusBadge` + cảnh báo rõ cho sân `MAINTENANCE` và nút dẫn tới `/courts/:id` | `frontend/src/components/CourtCard.jsx`, `frontend/src/index.css`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-04 | `[FE-015]` | Xây dựng Trang chủ / Danh sách sân (`/`): tích hợp `GET /courts`, `/court-types`, `/facilities/districts`, `/facilities` qua `useFetch`, tìm kiếm debounce + nút tìm, lọc loại sân/quận/cơ sở (tự lọc cơ sở theo quận)/khoảng giá min–max (có kiểm tra `min <= max`), sắp xếp tên & giá, đồng bộ URL query params + tự reset `page=0` khi đổi bộ lọc, nút "Xóa bộ lọc", grid responsive 1/2/3 cột (`CourtCard`), `PaginationBar` và đủ 4 trạng thái UX | `frontend/src/pages/Home.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-04 | `[FE-016]` | Xây dựng Trang chi tiết sân (`/courts/:id`) — phần thông tin sân & cơ sở: gọi `GET /courts/{id}` qua `useFetch`, hiển thị breadcrumb, ảnh lớn 16:9 kèm fallback, tên/loại sân/mặt sân/giá/mô tả/`StatusBadge`, banner cảnh báo khi sân `MAINTENANCE` hoặc cơ sở `INACTIVE`, card thông tin cơ sở có liên kết `/facilities/:id` & SĐT `tel:`, khung chờ cho `BookingForm` (`[FE-019]`), xử lý đầy đủ loading, 404 và lỗi mạng | `frontend/src/pages/CourtDetail.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/index.css`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-04 | `[FE-017]` | Xây dựng Trang chi tiết cơ sở (`/facilities/:id`): gọi `GET /facilities/{id}` qua `useFetch`, hiển thị breadcrumb, card thông tin cơ sở (ảnh kèm fallback, tên, `StatusBadge`, địa chỉ, SĐT `tel:`, giờ mở cửa, mô tả) và grid 1/2/3 cột các `CourtCard` trực thuộc (`showFacility={false}`), xử lý đầy đủ loading, 404, lỗi mạng và trạng thái chưa có sân | `frontend/src/pages/FacilityDetail.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 2; pass `npm run lint` và `npm run build` |
| 2026-12-04 | —          | Đồng bộ `frontend_progress.md` theo thực tế `package.json` (`npm run mock` chạy `node mock/server.js`, `npm run mock:raw` chạy `json-server`) và chốt màu badge `"Đã hoàn thành"` (BR-17) theo `constants.js` (`bg: 'info', text: 'dark'`) | `frontend/frontend_progress.md` | Cập nhật mục 2.1, 9.1, 9.2, 10 |
| 2026-12-06 | `[FE-018]` | Xây dựng `bookingApi.js` với đủ 4 hàm API (`createBooking`, `getMyBookings`, `getBookingById`, `cancelBooking`) bám sát mục 7.1 & 7.2, hỗ trợ `config` (`signal`) cho `useFetch`, tự lọc bỏ query param rỗng (giữ nguyên `0`), chuẩn hóa `Date` sang `yyyy-MM-dd` và trim `note` | `frontend/src/api/bookingApi.js`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-06 | `[FE-019]` | Xây dựng component `BookingForm` tích hợp vào `/courts/:id`: `react-datepicker` chặn ngày quá khứ, tự tải `GET /courts/{id}/availability?date=` qua `useFetch`, lưới 16 khung giờ 06:00–22:00 phân biệt Trống / Đang chọn / Chờ duyệt (`PENDING`) / Đã duyệt (`APPROVED`) / Đã qua giờ (cho phép click chọn trực tiếp hoặc chọn dropdown), validate Formik + `bookingSchema` (1–3 giờ, chặn giờ đã qua của hôm nay), ước tính tổng tiền theo `formatCurrency`, ghi chú ≤ 255 ký tự, khóa form khi sân `MAINTENANCE` hoặc cơ sở `INACTIVE`, xử lý 409 (`BOOKING_OVERLAP`, `COURT_NOT_BOOKABLE`, `TOO_MANY_PENDING`) kèm tự tải lại lịch trống và điều hướng `/my-bookings` khi đặt thành công | `frontend/src/components/BookingForm.jsx`, `frontend/src/pages/CourtDetail.jsx`, `frontend/src/index.css`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-06 | `[FE-020]` | Tích hợp luồng chuyển hướng Guest khi bấm Đặt sân: trong `BookingForm`, khi Guest bấm submit sẽ chuyển sang `/login` kèm `location.state` (`from` + `bookingDraft` gồm `courtId`, `bookingDate`, `startTime`, `endTime`, `note`); sau khi đăng nhập (kể cả qua `/register` → `/login`) tự quay lại `/courts/:id`, khôi phục ngày/giờ/ghi chú vào form, xóa `bookingDraft` khỏi history state để tránh lặp khi F5 và hiện thông báo đã khôi phục; bổ sung thông báo giữ lựa chọn trên `Login.jsx` | `frontend/src/components/BookingForm.jsx`, `frontend/src/pages/Login.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-06 | `[FE-021]` | Xây dựng Trang Lịch sử đặt sân của tôi (`/my-bookings`) và gắn vào `AppRoutes`: tích hợp `GET /bookings/me` qua `useFetch`, tab lọc trạng thái (`Tất cả`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `EXPIRED`), lọc khoảng ngày `fromDate`/`toDate` (validate `fromDate <= toDate` và ≤ 366 ngày), sắp xếp mặc định mới nhất trước (`bookingDate,desc`), đồng bộ URL query params + tự reset `page=0` khi đổi bộ lọc, hiển thị bảng responsive kèm `StatusBadge` (gồm "Đã hoàn thành" theo BR-17), `PaginationBar` và đủ 4 trạng thái UX (`EmptyState` gợi ý đi tìm sân) | `frontend/src/pages/MyBookings.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-06 | `[FE-022]` | Xây dựng `BookingDetailModal` (gọi `GET /bookings/{id}` qua `useFetch`, hiển thị đầy đủ sân, cơ sở, địa chỉ, SĐT, ngày giờ, tổng tiền, `StatusBadge`, ghi chú và nổi bật `decisionNote` nếu bị từ chối/hủy bởi Owner, nút "Hủy đặt sân" chỉ hiện khi `canCancel === true`) và tích hợp cột thao tác ("Chi tiết", "Hủy") cùng luồng xác nhận `ConfirmModal` + `PATCH /bookings/{id}/cancel` vào `MyBookings.jsx` (cập nhật danh sách ngay, toast thành công, xử lý `409 INVALID_BOOKING_STATE` kèm refetch) | `frontend/src/components/BookingDetailModal.jsx`, `frontend/src/pages/MyBookings.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 3; pass `npm run lint` và `npm run build` |
| 2026-12-09 | —          | Rà soát và đồng bộ toàn bộ `Pickleball Court Management System.md` & `frontend_progress.md` theo nghiệp vụ mới (cổng thanh toán thật sandbox tự động xác nhận trong 10 phút, User được hủy khi `PENDING`, Owner chỉ xem booking, bỏ `REJECTED` & `decisionNote`); bổ sung **Giai đoạn 3.5 (`[FE-022a]`–`[FE-022e]`)** để sửa đồng bộ Giai đoạn 0–3 trước khi sang Giai đoạn 4 | `Pickleball Court Management System.md`, `frontend/frontend_progress.md` | Cập nhật mục 1, 2.2, 3, 4, 5, 6, 7, 9.2, 10; sẵn sàng bắt đầu `[FE-022a]` |
| 2026-12-09 | `[FE-022a]` | Đồng bộ tầng `utils` & Component dùng chung theo nghiệp vụ mới: bỏ `REJECTED`, cập nhật nhãn trạng thái booking (`Chờ thanh toán`, `Đã xác nhận`, `Hết hạn`), cập nhật `MAX_PENDING_BOOKINGS = 2` (BR21) & thêm `PAYMENT_HOLD_MINUTES = 10` (BR17), bổ sung mã lỗi `BOOKING_EXPIRED` và `INVALID_PAYMENT_SIGNATURE` trong `constants.js` & `errorHelper.js`; xóa `decisionNoteSchema` trong `validationSchemas.js`; kiểm tra `StatusBadge.jsx` đã đồng bộ tự động qua `BOOKING_STATUS_CONFIG`; dọn bỏ `requireReason`/`decisionNote` trong `ConfirmModal.jsx` | `frontend/src/utils/constants.js`, `frontend/src/utils/errorHelper.js`, `frontend/src/utils/validationSchemas.js`, `frontend/src/components/ConfirmModal.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-09 | `[FE-022b]` | Đồng bộ Mock API (`mock/db.json` & `mock/server.js`) theo nghiệp vụ thanh toán tự động xác nhận: làm sạch dữ liệu seed 10 booking đủ 4 trạng thái (bỏ `REJECTED`/`decisionNote`, thêm `expiresAt`, `paidAt`, `paymentRef`); tự động hết hạn `PENDING` quá `expiresAt` sang `EXPIRED`; cập nhật `POST /bookings` (`expiresAt = min(now + 10 phút, startTime)`, giới hạn tối đa 2 `PENDING` còn hạn), `/availability`, `GET /bookings/me` & `/bookings/{id}` (`canPay`, `canCancel`), `PATCH /bookings/{id}/cancel` (chỉ hủy `PENDING` còn hạn); bổ sung `POST /bookings/{id}/pay`, trang giả lập cổng thanh toán `GET /mock-payment` và `POST /payments/webhook` (xác thực HMAC, idempotent); xóa `PATCH /owner/bookings/{id}/status`; bổ sung xử lý BR14 khi khóa USER/OWNER | `frontend/mock/db.json`, `frontend/mock/server.js`, `frontend/frontend_progress.md` | Pass 11/11 smoke test mock API, `npm run lint` và `npm run build` |
| 2026-12-09 | `[FE-022c]` | Dọn bỏ badge đếm booking `PENDING` và custom event `owner:pending-bookings-updated` trong `Navbar.jsx` khớp mục 9.1 mới; đăng ký route `/payment/result` (bọc `ProtectedRoute`, tạm dùng `RoutePlaceholder` chờ `[FE-022e]`) trong `AppRoutes.jsx` | `frontend/src/components/Navbar.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-09 | `[FE-022d]` | Bổ sung `payBooking(id)` (`POST /bookings/{id}/pay`) vào `bookingApi.js`; tạo component `CountdownTimer.jsx` dùng chung (đếm ngược `mm:ss` / `hh:mm:ss` từ `expiresAt`, tự đổi màu cảnh báo ≤ 2 phút và gọi `onExpire` khi hết giờ); cập nhật `BookingForm.jsx` (đổi nhãn slot `Chờ thanh toán` / `Đã xác nhận`, hiển thị panel yêu cầu thanh toán + `CountdownTimer` + nút **Thanh toán ngay** gọi `payBooking` chuyển hướng `paymentUrl` + nút xem `/my-bookings` sau khi `POST /bookings` trả `201`, xử lý `409 BOOKING_EXPIRED` và tự làm mới lịch trống khi hết hạn) | `frontend/src/api/bookingApi.js`, `frontend/src/components/CountdownTimer.jsx`, `frontend/src/components/BookingForm.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-09 | `[FE-022e]` | Cập nhật `BookingDetailModal.jsx` (bỏ `decisionNote`/`REJECTED`, hiển thị hạn thanh toán + `CountdownTimer`, `paidAt`, `paymentRef`, nút Thanh toán ngay & Hủy theo `canPay`/`canCancel`); cập nhật `MyBookings.jsx` (bỏ tab `REJECTED`, đổi nhãn tab khớp mục 9.9, thêm `CountdownTimer`, nút Thanh toán gọi `payBooking` và tự refetch khi hết hạn/gặp `409 BOOKING_EXPIRED`); xây dựng trang `PaymentResult.jsx` và gắn vào route `/payment/result` trong `AppRoutes.jsx` (đồng bộ trạng thái thật từ `GET /bookings/{id}`, tự retry tối đa 3 lần khi webhook về trễ, hiển thị kết quả thành công/chưa hoàn tất/hết hạn kèm nút thanh toán lại & dẫn về `/my-bookings`) | `frontend/src/components/BookingDetailModal.jsx`, `frontend/src/pages/MyBookings.jsx`, `frontend/src/pages/PaymentResult.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 3.5; pass `npm run lint` và `npm run build` |
| 2026-12-10 | —          | Bổ sung lộ trình **Giai đoạn 4.5 (`[FE-028a]`–`[FE-028c]`)** cho tính năng Sơ đồ cụm sân tương tác (MVP với `react-konva` trên `/facilities/:id` và `/owner/facilities/:id/map`, lưu JSON `mapLayout` trên Mock API trước khi BE bổ sung cột `map_layout`) | `frontend/frontend_progress.md` | Chưa code; cập nhật mục 2, 3.2, 4, 5, 6, 7, 9.2, 10 |
| 2026-12-10 | `[FE-023]` | Xây dựng `ownerApi.js` bao phủ đủ 13 endpoint `/owner/*` mục 7.1 (`getOwnerFacilities`, `getOwnerFacilityById`, `createFacility`, `updateFacility`, `deleteFacility`, `getOwnerCourts`, `getOwnerCourtById`, `createCourt`, `updateCourt`, `deleteCourt`, `getCourtBookings`, `getOwnerBookings`, `getOwnerStats`; không có `updateBookingStatus`), tự lọc query param rỗng (giữ `0`), chuẩn hóa `Date` sang `yyyy-MM-dd`, chuẩn hóa payload và hỗ trợ `config` (`signal`) cho `useFetch` | `frontend/src/api/ownerApi.js`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-024]` | Xây dựng Trang Quản lý cơ sở (`/owner/facilities`) và `FacilityFormModal`: bảng responsive có phân trang (`GET /owner/facilities`), modal thêm/sửa dùng Formik + `facilitySchema` (tải chi tiết `GET /owner/facilities/{id}`, dropdown quận từ `GET /facilities/districts`, `imageUrl`, `status`), cảnh báo chung BR19 khi chuyển `ACTIVE` → `INACTIVE`, nút xóa dùng `ConfirmModal` xử lý `409 HAS_BOOKINGS`, `EmptyState` gợi ý "Thêm cơ sở đầu tiên" và gắn route vào `AppRoutes.jsx` | `frontend/src/components/owner/FacilityFormModal.jsx`, `frontend/src/pages/owner/OwnerFacilities.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-025]` | Xây dựng Trang Quản lý sân (`/owner/courts`) và `CourtFormModal`: bảng responsive có lọc theo cơ sở của Owner, tìm kiếm tên sân, phân trang (`GET /owner/courts`), modal thêm/sửa dùng Formik + `courtSchema` (tải chi tiết `GET /owner/courts/{id}`, dropdown cơ sở của Owner & loại sân từ `GET /court-types`, mặt sân, giá/giờ > 0 kèm preview VND, `imageUrl`, `status` `ACTIVE`/`MAINTENANCE`), cảnh báo chung BR19 khi chuyển `ACTIVE` → `MAINTENANCE`, nút xóa dùng `ConfirmModal` xử lý `409 HAS_BOOKINGS`, nút **"Xem lịch sử"** dẫn tới `/owner/courts/:id/bookings`, đủ 4 trạng thái UX và gắn route vào `AppRoutes.jsx` | `frontend/src/components/owner/CourtFormModal.jsx`, `frontend/src/pages/owner/OwnerCourts.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-026]` | Xây dựng Trang Lịch sử đặt sân của từng sân (`/owner/courts/:id/bookings`): gọi `GET /owner/courts/{id}` hiển thị thông tin sân/cơ sở ở đầu trang (xử lý 403/404 kèm nút quay lại `/owner/courts`) và `GET /owner/courts/{id}/bookings` (mặc định `bookingDate,desc`), tab lọc 4 trạng thái, lọc khoảng ngày `DatePicker` (validate `fromDate <= toDate` & ≤ 366 ngày), sắp xếp mới/cũ nhất, đồng bộ URL query params, bảng responsive hiển thị người đặt (tên, SĐT `tel:`), ngày/khung giờ, tổng tiền, `StatusBadge` (gồm "Đã hoàn thành" BR17), ghi chú, `PaginationBar` và `EmptyState` đúng câu `"Sân này chưa có lượt đặt nào"` | `frontend/src/pages/owner/OwnerCourtBookings.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-027]` | Xây dựng Trang Quản lý booking của Owner (`/owner/bookings` — chỉ xem): tích hợp `GET /owner/bookings`, `GET /owner/facilities`, `GET /owner/courts`, tab lọc 4 trạng thái, lọc cơ sở/sân (dropdown sân tự lọc theo cơ sở đang chọn và reset khi đổi cơ sở), lọc khoảng ngày `DatePicker` (validate `fromDate <= toDate` & ≤ 366 ngày), đồng bộ URL query params, bảng responsive hiển thị sân (kèm link tới `/owner/courts/:id/bookings`), cơ sở, người đặt (họ tên, SĐT `tel:`), ngày/khung giờ, tổng tiền, `StatusBadge`, ghi chú, `PaginationBar` và đủ 4 trạng thái UX (không có nút duyệt/từ chối/hủy) | `frontend/src/pages/owner/OwnerBookings.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-028]` | Cài đặt `recharts` (`^3.11.3`) và xây dựng Trang Dashboard thống kê Owner (`/owner/dashboard`): chọn khoảng ngày `DatePicker` kèm preset nhanh (7 ngày, 30 ngày, Tháng này, Năm nay; validate `fromDate <= toDate` & ≤ 366 ngày; đồng bộ URL query params), gọi `GET /owner/stats`, hiển thị 4 thẻ tổng quan KPI (`APPROVED`), 2 biểu đồ cột `recharts` responsive (`ResponsiveContainer`: lượt đặt theo ngày & doanh thu theo sân định dạng VND trên trục/tooltip), bảng chi tiết tỉ trọng doanh thu theo sân có link tới `/owner/courts/:id/bookings`, đủ 4 trạng thái UX và gắn route vào `AppRoutes.jsx` | `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/pages/owner/OwnerDashboard.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 4; pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-028a]` | Cài đặt `konva` (`^10.14.0`) & `react-konva` (`^19.3.2`) tương thích React 19; tạo `src/utils/mapLayoutHelper.js` (schema `mapLayout` với `version`/`canvas`/`boundary`/`courts`/`decorations`, preset màu sân & khối tiện ích, `parseMapLayout`, `validateMapLayout`, `serializeMapLayout`, `mergeCourtsIntoMapLayout`, `generateAutoLayout`, `hasRenderableMapLayout`, `snapToGrid`); thêm `updateFacilityMap(id, mapLayout)` vào `ownerApi.js`; bổ sung dữ liệu `mapLayout` mẫu cho cơ sở 1 & 2 trong `mock/db.json` và mở rộng `mock/server.js` (trả `mapLayout` trong `toFacilityDto`, thêm `PUT /api/owner/facilities/:id/map` có kiểm tra quyền `NOT_OWNER` 403 & validate 400) | `frontend/package.json`, `frontend/package-lock.json`, `frontend/src/utils/mapLayoutHelper.js`, `frontend/src/api/ownerApi.js`, `frontend/mock/db.json`, `frontend/mock/server.js`, `frontend/frontend_progress.md` | Pass smoke test helper + Mock API (GET public/owner, PUT 200/400/403), `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-028b]` | Xây dựng lõi đồ họa Konva dùng chung (`CourtShape.jsx` vẽ sân Pickleball gồm khung sân, khu kitchen, ô giao bóng, vạch lưới, badge tên sân & trạng thái `MAINTENANCE`; `DecorationShape.jsx` vẽ 6 khối tiện ích `PARKING`/`RECEPTION`/`RESTROOM`/`WALKWAY`/`GATE`/`LABEL`); xây dựng `FacilityMapViewer.jsx` hỗ trợ zoom (+/−/cuộn chuột), kéo pan, nút "Căn vừa màn hình", co giãn responsive theo container (`ResizeObserver`), chú thích trạng thái, tooltip nổi khi hover (tên sân, loại sân, giá/giờ, `StatusBadge`) và click sân chuyển `/courts/:id`; tích hợp lazy-load (`React.lazy` + `Suspense`) vào `FacilityDetail.jsx` (chỉ hiện khi cơ sở có `mapLayout`, giữ nguyên danh sách `CourtCard` bên dưới) | `frontend/src/components/map/CourtShape.jsx`, `frontend/src/components/map/DecorationShape.jsx`, `frontend/src/components/map/FacilityMapViewer.jsx`, `frontend/src/pages/FacilityDetail.jsx`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build`; tách chunk riêng `FacilityMapViewer` (~340 kB, gzip ~105 kB) không phình chunk trang chủ |
| 2026-12-10 | `[FE-028c]` | Xây dựng `FacilityMapEditor.jsx` (lazy-load qua `React.lazy`) và trang `OwnerFacilityMap.jsx` (`/owner/facilities/:id/map`): sidebar danh sách sân của cơ sở (gắn theo `courtId`, chống gắn trùng), thư viện 6 khối tiện ích, canvas Konva có bật/tắt Snap-to-Grid + lưới nền, `Konva.Transformer` hỗ trợ resize & xoay 0°/90°, thanh thuộc tính (đổi nhãn, bảng màu sân, kích thước, hướng ngang/dọc, xóa phần tử + phím `Delete`), nút "Tự động xếp lưới", "Xóa trắng" & "Lưu sơ đồ" (`PUT /owner/facilities/{id}/map`), cảnh báo rời trang khi chưa lưu (`beforeunload` + `ConfirmModal`), xử lý 403/404; đăng ký route trong `AppRoutes.jsx` và gắn nút **"Sơ đồ sân"** trên bảng `OwnerFacilities.jsx` | `frontend/src/components/map/FacilityMapEditor.jsx`, `frontend/src/pages/owner/OwnerFacilityMap.jsx`, `frontend/src/pages/owner/OwnerFacilities.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 4.5; pass `npm run lint` (0 cảnh báo) và `npm run build` |
| 2026-12-10 | `[FE-029]` | Xây dựng `adminApi.js` bao phủ đủ 4 endpoint `/admin/users*` mục 7.1 (`getUsers`, `createUser`, `updateUserRole`, `updateUserStatus`; bỏ qua `/admin/stats` theo phạm vi đã chốt), tự lọc query param rỗng (giữ `0`), chuẩn hóa payload tạo tài khoản (trim `fullName`/`phone`/`role`, lowercase/trim `email`, giữ nguyên `password`) và hỗ trợ `config` (`signal`) cho `useFetch` | `frontend/src/api/adminApi.js`, `frontend/frontend_progress.md` | Pass `npm run lint` và `npm run build` |
| 2026-12-10 | `[FE-030]` | Xây dựng `CreateUserModal.jsx` (Formik + `adminCreateUserSchema`, tạo tài khoản `OWNER`/`USER`, ẩn/hiện mật khẩu, map lỗi `400 VALIDATION_FAILED` & `409 EMAIL_EXISTS` vào field) và Trang Quản lý tài khoản `AdminUsers.jsx` (`/admin/users`: tìm kiếm debounce tên/email, lọc `role`/`status`, đồng bộ URL query params, bảng responsive có phân trang, đổi role `USER` ↔ `OWNER` & khóa/mở khóa qua `ConfirmModal` kèm lưu ý BR14/BR20, vô hiệu hóa thao tác trên dòng chính Admin & đổi role trên `ADMIN`, xử lý `409 OWNER_HAS_ACTIVE_DATA`, đủ 4 trạng thái UX); gắn route vào `AppRoutes.jsx` và gỡ bỏ `RoutePlaceholder` | `frontend/src/components/admin/CreateUserModal.jsx`, `frontend/src/pages/admin/AdminUsers.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/frontend_progress.md` | Hoàn tất Giai đoạn 5; pass `npm run lint` và `npm run build` |
| 2026-12-11 | `[FE-032]` _(đang tiến hành — Phương án B)_ | Tích hợp tầng API Frontend sang Spring Boot Backend thật (`/api/v1/*`): đổi `VITE_API_URL`, cập nhật `axiosClient.js` (`publicEndpoint`), `errorHelper.js` (`validationErrors` Map + `normalizePageResponse`), `constants.js`/`validationSchemas.js` (`COURT_STATUS.INACTIVE`), chuyển đổi 5 module `src/api/*` khớp endpoint BE (gồm `mapLayout` qua `PUT /facilities/{id}` và thống kê Owner từ `/bookings/owner`), bổ sung `openTime`/`closeTime` vào `FacilityFormModal.jsx`, giữ nguyên UI thanh toán sẵn sàng đón API `/pay` từ BE | `frontend/.env`, `frontend/.env.example`, `frontend/src/api/*`, `frontend/src/utils/errorHelper.js`, `constants.js`, `validationSchemas.js`, `frontend/src/pages/Profile.jsx`, `frontend/src/components/BookingForm.jsx`, `frontend/src/components/owner/FacilityFormModal.jsx`, `CourtFormModal.jsx`, `frontend/frontend_progress.md` | Đang kiểm thử E2E; phần thanh toán chờ BE bổ sung `/bookings/{id}/pay` & webhook |
| 2026-12-12 | `[FE-032]` | Hoàn tất tích hợp & kiểm thử E2E với Spring Boot BE thật (`/api/v1/*`): đối chiếu `GlobalExceptionHandler.java` & 4 `ServiceImpl` (mở rộng `inferErrorCode` trong `errorHelper.js`), sửa lỗi phân trang Spring Boot 4 `VIA_DTO` (`{ content, page: { number, size, totalElements, totalPages } }`) trong `normalizePageResponse`, thêm fallback hiển thị tiếng Việt (`"Đã từ chối"`) cho `REJECTED` trong `StatusBadge.jsx`, xử lý UI gọn khi thiếu `expiresAt` trong `BookingForm.jsx`, bổ sung validate `openTime < closeTime` trong `validationSchemas.js` & `FacilityFormModal.jsx`; pass 9/9 kiểm thử E2E live (8 bước demo mục 18 + FE dev server), đồng bộ Mục 3, 6, 7, 10 trong `frontend_progress.md` | `frontend/src/utils/errorHelper.js`, `frontend/src/components/StatusBadge.jsx`, `frontend/src/components/BookingForm.jsx`, `frontend/src/utils/validationSchemas.js`, `frontend/src/components/owner/FacilityFormModal.jsx`, `frontend/frontend_progress.md` | Chốt `[x]` cho `[FE-032]`; pass ESLint (0 lỗi) & Vite build; phần `/pay` giữ fallback 404 chờ BE |
| 2026-12-12 | `[FE-033]` | Rà soát 4 trạng thái UX, Validation (mục 12) & 16 mã lỗi (mục 7.3) toàn app: tạo `ErrorBoundary.jsx` bọc `App.jsx` chống trắng trang; bổ sung chặn đặt sân `COURT_STATUS.INACTIVE` trên `CourtDetail.jsx` & `BookingForm.jsx`; cải thiện `getErrorMessage` (ưu tiên thông điệp tiếng Việt chuẩn `ERROR_MESSAGES_VI` khi BE trả message tiếng Anh kèm mã `code`) & `mapApiErrorsToFormik` trong `errorHelper.js`; xác minh đủ `Loading`/`EmptyState`/`ErrorMessage`/`toast` trên toàn bộ 12 trang dữ liệu & 7 form/modal và luồng tự đăng xuất khi `403 ACCOUNT_LOCKED` | `frontend/src/components/ErrorBoundary.jsx`, `frontend/src/App.jsx`, `frontend/src/pages/CourtDetail.jsx`, `frontend/src/components/BookingForm.jsx`, `frontend/src/utils/errorHelper.js`, `frontend/frontend_progress.md` | Pass smoke test 16 mã lỗi, ESLint (0 lỗi) & Vite build |
| 2026-12-12 | `[FE-034]` | Kiểm tra Responsive (mục 9.8), áp dụng code-splitting & dọn sạch cảnh báo Lint/Build: xác nhận grid 1/2/3 cột (`Home`, `FacilityDetail`), 7 bảng `.table-responsive`, `Navbar` `expand="lg"`; thêm `scrollable` cho 4 modal (`BookingDetailModal`, `FacilityFormModal`, `CourtFormModal`, `CreateUserModal`) chống tràn trên mobile 375px; thêm `overflow-x: clip` & `.react-datepicker-popper` z-index trong `index.css`; lazy-load các route thứ cấp/Owner/Admin trong `AppRoutes.jsx` và tách vendor chunk bằng Rolldown `codeSplitting` trong `vite.config.js` (giảm `index-*.js` từ 1.326 kB xuống 68,95 kB) | `frontend/src/components/BookingDetailModal.jsx`, `frontend/src/components/owner/FacilityFormModal.jsx`, `frontend/src/components/owner/CourtFormModal.jsx`, `frontend/src/components/admin/CreateUserModal.jsx`, `frontend/src/index.css`, `frontend/src/routes/AppRoutes.jsx`, `frontend/vite.config.js`, `frontend/frontend_progress.md` | Pass ESLint (0 lỗi/0 cảnh báo) & Vite build (0 lỗi/0 cảnh báo) |
| 2026-12-12 | `[FE-035]` | Viết hoàn chỉnh `frontend/README.md` theo Mục 9.3 & 17 tài liệu gốc (công nghệ, yêu cầu môi trường, `npm install`, sao chép `.env` từ `.env.example`, lệnh `dev`/`build`/`preview`/`lint`, danh sách tài khoản demo theo seed BE, cấu trúc thư mục & tuyến trang theo vai trò, ghi chú bảo mật lưu JWT ở `localStorage`) | `frontend/README.md`, `frontend/frontend_progress.md` | Hoàn tất toàn bộ Giai đoạn 6 & 100% checklist FE; pass ESLint & Vite build |

---

## 9. Vấn đề & quyết định

### 9.1 Vấn đề / Tech debt hiện tại

- **Thanh toán VNPAY:** Backend và frontend đã nối luồng thanh toán, thời hạn giữ chỗ và xử lý giao dịch cần đối soát. Kiểm thử thực tế với VNPAY còn phụ thuộc thông tin merchant và IPN HTTPS công khai. Backend trả lỗi 503 thân thiện nếu cổng thanh toán chưa được bật/cấu hình.

### 9.2 Quyết định thiết kế

- **UI Framework:** Dùng **Bootstrap 5 + React-Bootstrap + Lucide React** (đã được cài sẵn trong `package.json`), không cài thêm Tailwind để tránh xung đột style.
- **Toast & Date Picker:** Cài và sử dụng **`react-toastify`** (thông báo toast toàn cục) và **`react-datepicker`** (chọn ngày đặt sân & bộ lọc khoảng ngày).
- **Mock API:** Sử dụng custom Node HTTP server `frontend/mock/server.js` (`npm run mock`, cổng `8080`, đọc `frontend/mock/db.json`) mô phỏng 35 REST endpoint chuẩn Spring Boot + trang giả lập cổng thanh toán `/mock-payment` khi BE chưa hoàn thiện; giữ `json-server` ở script `npm run mock:raw`.
- **Lưu trữ JWT:** Lưu ở `localStorage` theo mục 9.3 của tài liệu; chấp nhận rủi ro XSS ở phạm vi mock project và ghi chú rõ trong `README.md`.
- **Tổ chức tầng API:** Tách thành 5 module (`authApi`, `courtApi`, `bookingApi`, `ownerApi`, `adminApi`) cùng dùng chung `axiosClient.js` để dễ đối chiếu với API contract và dễ chuyển đổi từ Mock API sang BE thật.
- **Biểu đồ:** Sử dụng **`recharts` `^3.11.3`** cho trang thống kê `/owner/dashboard` (đã cài đặt ở `[FE-028]`).
- **Cảnh báo BR19 khi ngừng hoạt động/bảo trì (đã chốt ngày 2026-12-10):** Hiển thị cảnh báo chung trong `FacilityFormModal` và `CourtFormModal` khi chuyển `ACTIVE` → `INACTIVE`/`MAINTENANCE`, không gọi thêm API đếm số lượng booking sắp tới ở FE.
- **Phạm vi các màn hình tùy chọn (đã chốt ngày 2026-12-04):** Triển khai **`/facilities/:id`** (`[FE-017]`) và **`/owner/dashboard`** (`[FE-028]`, dùng `recharts`); **không triển khai** thẻ thống kê `/admin/stats` (`[FE-031]`). Vẫn giữ thứ tự ưu tiên theo mục 14 (hoàn thiện luồng lõi ổn định rồi hoàn thiện dashboard).
- **Badge `"Đã hoàn thành"` (BR17, đã chốt ngày 2026-12-04):** Dùng đúng cấu hình trong `src/utils/constants.js` (`bg: 'info'`, `text: 'dark'`) để phân biệt với `"Đã xác nhận"` (`bg: 'success'`).
- **Luồng thanh toán & hủy booking (đã chốt ngày 2026-12-09):** Tích hợp **cổng thanh toán thật (môi trường sandbox)** với thời hạn giữ chỗ 10 phút (`expires_at = min(created_at + 10 phút, thời điểm bắt đầu)`), hệ thống tự chuyển `APPROVED` khi nhận webhook hợp lệ; cho phép User hủy khi booking còn `PENDING` (chưa hết hạn), khóa hủy sau khi `APPROVED`; trang Owner chỉ xem booking.
- **Sơ đồ cụm sân tương tác — MVP (đã chốt ngày 2026-12-10):** Sử dụng `konva` + `react-konva` (bản v19+ tương thích React 19), tải lười bằng `React.lazy()` để không tăng chunk trang chủ. Lưu bố cục dưới dạng JSON `mapLayout` (chỉ chứa `courtId` và thông số hình học/hiển thị; tên, giá, trạng thái sân ghép động từ danh sách `courts`). Giai đoạn đầu mô phỏng trên Mock API (`PUT /owner/facilities/{id}/map`), chế độ xem trên `/facilities/:id` hiển thị vị trí + trạng thái `ACTIVE`/`MAINTENANCE` và click chuyển sang `/courts/:id`.

---

## 10. Câu hỏi còn mở & Đề xuất cho team BE

1. **Cảnh báo số booking sắp tới bị ảnh hưởng (BR19 — hỏi team BE):** Mục 9.6 yêu cầu khi Owner chuyển sân sang `MAINTENANCE` hoặc cơ sở sang `INACTIVE`, giao diện cảnh báo số booking sắp tới bị ảnh hưởng. Hiện FE đã chốt hiển thị **cảnh báo chung**; ghi nhận để hỏi team BE xem có bổ sung `upcomingBookingsCount` vào DTO về sau hay không.
2. **Cổng thanh toán sandbox & tham số redirect `/payment/result` (chờ team BE):** BE hiện chưa triển khai `POST /api/v1/bookings/{id}/pay`, `POST /api/v1/payments/webhook`, các trường `expiresAt`/`paidAt`/`paymentRef` trong `BookingResponse` và job tự động chuyển `EXPIRED`. Cần chốt cổng thanh toán sandbox (VNPay / MoMo / SePay) và query params trả về `/payment/result` (`bookingId`, `vnp_ResponseCode`, `resultCode`...).
3. **Exception 404 trả về 500 ở một số `ServiceImpl` (góp ý team BE):** Hiện `findFacilityOrThrow`, `findCourtOrThrow`, `findBookingOrThrow`, `findUserEntityById` đang ném `RuntimeException` thay vì `ResourceNotFoundException`, khiến `GlobalExceptionHandler` trả HTTP `500` thay vì `404` khi truy cập ID không tồn tại.
4. **Cơ chế chặn token của tài khoản vừa bị khóa (BR25 — góp ý team BE):** Cần xác nhận BE kiểm tra `UserStatus.LOCKED` ở mỗi request JWT (không chỉ lúc login) để trả `403` (`DisabledException`), giúp FE tự động đăng xuất ngay khi tài khoản bị khóa giữa chừng.
5. ~~**Cấu trúc DTO `CourtResponse` & `mapLayout`:**~~ _(Đã chốt theo code BE thực tế: `CourtResponse` đã trả `facilityId`/`courtTypeId`; `map_layout` lưu dạng chuỗi JSON và cập nhật qua `PUT /api/v1/facilities/{id}`.)_
