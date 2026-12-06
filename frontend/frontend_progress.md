# Frontend Progress — Hệ thống Quản lý Sân Pickleball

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
- **Mục tiêu:** Xây dựng nền tảng web tập trung cho phép người chơi tìm kiếm, xem lịch trống và đặt khung giờ sân Pickleball trực tuyến; chủ sân quản lý nhiều cơ sở/sân, lịch sử đặt và duyệt booking của riêng mình; quản trị viên quản lý tài khoản trên toàn hệ thống. Hệ thống đảm bảo ngăn đặt trùng giờ, phân quyền chặt chẽ giữa các chủ sân và cung cấp trải nghiệm UX đầy đủ (loading, empty, error, success, responsive).
- **Đối tượng người dùng & Vai trò (Roles):**
  - **Guest** _(chưa đăng nhập, không lưu trong DB)_: Xem danh sách/chi tiết sân & cơ sở, tìm kiếm/lọc/sắp xếp, xem lịch trống theo ngày, đăng ký, đăng nhập.
  - **USER** _(Người chơi)_: Toàn bộ quyền của Guest + đặt sân, xem chi tiết/lịch sử và hủy booking của mình, cập nhật hồ sơ cá nhân, đổi mật khẩu.
  - **OWNER** _(Chủ sân, do Admin tạo hoặc nâng quyền)_: Toàn bộ quyền của USER (trừ đặt sân thuộc chính cơ sở mình) + CRUD cơ sở & sân của mình, xem lịch sử đặt theo từng sân, duyệt/từ chối/hủy booking thuộc sân của mình, xem thống kê (tùy chọn).
  - **ADMIN** _(Quản trị viên)_: Toàn bộ quyền của USER + quản lý tài khoản (tìm kiếm, lọc, tạo OWNER/USER, đổi role USER ↔ OWNER, khóa/mở khóa tài khoản), xem thống kê tài khoản (tùy chọn). Không duyệt booking và không sửa sân của Owner.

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
| Mock API            | `node mock/server.js` (`npm run mock`) & `json-server` `^1.0.0-beta.15` (`npm run mock:raw`) | Custom Node HTTP server mô phỏng 34 REST endpoint đọc `mock/db.json`; `json-server` giữ làm chế độ raw |
| Toast & Date Picker | `react-toastify` `^11.2.0`, `react-datepicker` `^9.1.0`                  | Đã cài và cấu hình CSS + `<ToastContainer />`              |
| Biểu đồ             | `recharts` _(chưa cài — cài khi làm `[FE-028]`)_                         | Dùng cho trang thống kê `/owner/dashboard`                 |
| Linting             | ESLint `^10.15.0` (flat config)                                          | `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` |

### 2.2 Cấu trúc thư mục FE (`frontend/src/`)

```text
frontend/
  .env                  # Biến môi trường local (không commit)
  .env.example          # Mẫu biến môi trường (VITE_API_URL=http://localhost:8080/api)
  src/
    api/                # axiosClient.js, authApi.js, courtApi.js, bookingApi.js, ownerApi.js, adminApi.js
    assets/             # Ảnh tĩnh, ảnh mặc định cho sân/cơ sở khi thiếu imageUrl
    components/         # Component dùng chung: Navbar, CourtCard, BookingForm, StatusBadge, ConfirmModal, Loading, EmptyState, ErrorMessage, PaginationBar, Layout...
    context/            # AuthContext.jsx (user, token, role, isAuthenticated, loading, login, logout, refreshUser)
    hooks/              # useAuth.js, useFetch.js
    pages/              # Home, CourtDetail, FacilityDetail, Login, Register, Profile, MyBookings, Forbidden (403), NotFound (404)
      owner/            # OwnerFacilities, OwnerCourts, OwnerCourtBookings, OwnerBookings, OwnerDashboard
      admin/            # AdminUsers
    routes/             # AppRoutes.jsx, ProtectedRoute.jsx, GuestOnlyRoute.jsx
    utils/              # formatDate.js, formatCurrency.js, constants.js, validationSchemas.js, errorHelper.js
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

- **Base URL:** Đọc từ `import.meta.env.VITE_API_URL` (mặc định local: `http://localhost:8080/api`).
- **Cơ chế xác thực:**
  - Stateless JWT (hết hạn 24 giờ, không dùng refresh token).
  - Lưu `accessToken` trong `localStorage` (có ghi chú rủi ro XSS chấp nhận ở mức mock project trong `README.md`).
  - Request interceptor tự động gắn header `Authorization: Bearer <token>` nếu có token.
  - Khi khởi động app có sẵn token: gọi `GET /users/me` để đồng bộ `user`, `role`, `status` mới nhất từ DB (BR-26). Nếu lỗi `401`, xóa token và chuyển về `/login` kèm toast.
- **Định dạng response phân trang (`PageResponse`):**
  - `{ content: [], page: 0, size: 9|10, totalElements: 0, totalPages: 0 }` (`page` bắt đầu từ `0`, `size` tối đa `50`).
- **Định dạng lỗi chuẩn từ BE:**
  - `{ status, code, message, errors: [{ field, message }] }`
- **Quy tắc xử lý lỗi theo HTTP status & `code`:**
  - `400` (`VALIDATION_FAILED`): Map `errors` vào field của Formik; hiển thị `message` nếu lỗi chung.
  - `401` (`TOKEN_INVALID`): Interceptor xóa token/state, chuyển hướng `/login` kèm toast thông báo phiên đăng nhập hết hạn.
  - `401` (`BAD_CREDENTIALS`): Hiển thị thông báo lỗi ngay trên form đăng nhập (không redirect).
  - `403` (`ACCOUNT_LOCKED`): Interceptor đăng xuất (xóa token), chuyển về `/login` và hiển thị thông báo rõ ràng tài khoản đã bị khóa.
  - `403` (`ROLE_FORBIDDEN`): Chuyển hướng sang trang `/403`.
  - `403` (`NOT_OWNER`): Hiển thị thông báo lỗi quyền sở hữu (toast hoặc trang 403 tùy ngữ cảnh).
  - `404` (`NOT_FOUND`): Hiển thị thông báo không tìm thấy tài nguyên / nút quay lại.
  - `409`: Phân biệt theo `code`:
    - `EMAIL_EXISTS`: Map vào field `email` của form đăng ký / tạo user.
    - `BOOKING_OVERLAP`: Thông báo trùng giờ và **tự động tải lại lịch trống** (`GET /courts/{id}/availability`).
    - `COURT_NOT_BOOKABLE`: Thông báo sân đang bảo trì hoặc cơ sở ngừng hoạt động và tải lại thông tin sân.
    - `TOO_MANY_PENDING`: Thông báo vượt quá giới hạn tối đa 5 booking đang chờ duyệt.
    - `INVALID_BOOKING_STATE`: Thông báo trạng thái booking không còn hợp lệ (ví dụ đã qua giờ) và tải lại danh sách.
    - `HAS_BOOKINGS`: Thông báo không thể xóa cơ sở/sân đã có booking hoặc cơ sở còn sân, gợi ý chuyển sang `INACTIVE`/`MAINTENANCE`.
    - `OWNER_HAS_ACTIVE_DATA`: Thông báo không thể hạ quyền Owner khi còn cơ sở ACTIVE hoặc booking sắp tới.
  - `500` / Lỗi mạng: Hiển thị thông báo thân thiện kèm nút "Thử lại".

### 3.2 Bảng API (35 endpoints theo mục 7.1)

| Endpoint                          | Method | Mô tả                                                                                                                            | Trang / Component sử dụng                         | Trạng thái tích hợp |
| :-------------------------------- | :----- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------ | :------------------ |
| `/auth/register`                  | POST   | Đăng ký tài khoản (role `USER`)                                                                                                  | `Register`                                        | Đã tích hợp `Register`    |
| `/auth/login`                     | POST   | Đăng nhập, nhận JWT & thông tin user                                                                                             | `Login`, `AuthContext`                            | Đã tích hợp `Login` & `AuthContext` |
| `/users/me`                       | GET    | Lấy hồ sơ & đồng bộ role/status hiện tại                                                                                         | `AuthContext`, `Profile`                          | Đã tích hợp `AuthContext` & `Profile` |
| `/users/me`                       | PUT    | Cập nhật hồ sơ (`fullName`, `phone`)                                                                                             | `Profile`                                         | Đã tích hợp `Profile`     |
| `/users/me/password`              | PATCH  | Đổi mật khẩu (`oldPassword`, `newPassword`)                                                                                      | `Profile`                                         | Đã tích hợp `Profile`     |
| `/court-types`                    | GET    | Danh sách loại sân (seed cố định)                                                                                                | `Home`, `OwnerCourts`                             | Đã tích hợp `Home`  |
| `/facilities`                     | GET    | Danh sách cơ sở ACTIVE (`keyword`, `district`, `page`, `size`)                                                                   | `Home` (dropdown lọc cơ sở)                       | Đã tích hợp `Home`  |
| `/facilities/districts`           | GET    | Danh sách quận/huyện chuẩn hóa                                                                                                   | `Home`, `OwnerFacilities`                         | Đã tích hợp `Home`  |
| `/facilities/{id}`                | GET    | Chi tiết cơ sở kèm danh sách sân                                                                                                 | `FacilityDetail`                                  | Đã tích hợp `FacilityDetail` |
| `/courts`                         | GET    | Danh sách sân thuộc cơ sở ACTIVE (`keyword`, `typeId`, `facilityId`, `district`, `minPrice`, `maxPrice`, `sort`, `page`, `size`) | `Home`                                            | Đã tích hợp `Home`  |
| `/courts/{id}`                    | GET    | Chi tiết sân & thông tin cơ sở                                                                                                   | `CourtDetail`                                     | Đã tích hợp `CourtDetail` |
| `/courts/{id}/availability?date=` | GET    | Các khung giờ đã đặt (PENDING/APPROVED) của sân theo ngày                                                                        | `CourtDetail` / `BookingForm`                     | Đã tích hợp `BookingForm` |
| `/bookings`                       | POST   | Tạo booking mới                                                                                                                  | `CourtDetail` / `BookingForm`                     | Đã tích hợp `BookingForm` |
| `/bookings/me`                    | GET    | Danh sách booking của mình (`status`, `fromDate`, `toDate`, `sort`, `page`, `size`)                                              | `MyBookings`                                      | Đã tích hợp `MyBookings` |
| `/bookings/{id}`                  | GET    | Chi tiết một booking của mình                                                                                                    | `MyBookings` (Modal/Drawer)                       | Đã tích hợp `BookingDetailModal` |
| `/bookings/{id}/cancel`           | PATCH  | Hủy booking của mình                                                                                                             | `MyBookings`                                      | Đã tích hợp `MyBookings` |
| `/owner/facilities`               | GET    | Danh sách cơ sở của Owner                                                                                                        | `OwnerFacilities`, `OwnerCourts`, `OwnerBookings` | Chưa tích hợp       |
| `/owner/facilities/{id}`          | GET    | Chi tiết một cơ sở của Owner (kể cả INACTIVE)                                                                                    | `OwnerFacilities` (Modal sửa)                     | Chưa tích hợp       |
| `/owner/facilities`               | POST   | Tạo cơ sở mới                                                                                                                    | `OwnerFacilities`                                 | Chưa tích hợp       |
| `/owner/facilities/{id}`          | PUT    | Cập nhật cơ sở của Owner                                                                                                         | `OwnerFacilities`                                 | Chưa tích hợp       |
| `/owner/facilities/{id}`          | DELETE | Xóa cơ sở (chặn 409 `HAS_BOOKINGS`)                                                                                              | `OwnerFacilities`                                 | Chưa tích hợp       |
| `/owner/courts`                   | GET    | Danh sách sân thuộc cơ sở của Owner (`facilityId`, `keyword`, `page`, `size`)                                                    | `OwnerCourts`, `OwnerBookings`                    | Chưa tích hợp       |
| `/owner/courts/{id}`              | GET    | Chi tiết sân của Owner (gồm MAINTENANCE)                                                                                         | `OwnerCourts`, `OwnerCourtBookings`               | Chưa tích hợp       |
| `/owner/courts`                   | POST   | Tạo sân mới thuộc cơ sở của Owner                                                                                                | `OwnerCourts`                                     | Chưa tích hợp       |
| `/owner/courts/{id}`              | PUT    | Cập nhật sân của Owner                                                                                                           | `OwnerCourts`                                     | Chưa tích hợp       |
| `/owner/courts/{id}`              | DELETE | Xóa sân (chặn 409 `HAS_BOOKINGS`)                                                                                                | `OwnerCourts`                                     | Chưa tích hợp       |
| `/owner/courts/{id}/bookings`     | GET    | Lịch sử booking của một sân (`status`, `fromDate`, `toDate`, `sort`, `page`, `size`)                                             | `OwnerCourtBookings`                              | Chưa tích hợp       |
| `/owner/bookings`                 | GET    | Booking thuộc các sân của Owner (`status`, `facilityId`, `courtId`, `fromDate`, `toDate`, `page`, `size`)                        | `OwnerBookings`, `Navbar` (đếm PENDING)           | Chưa tích hợp       |
| `/owner/bookings/{id}/status`     | PATCH  | Duyệt (`APPROVED`), từ chối (`REJECTED`) hoặc hủy (`CANCELLED`) kèm `decisionNote`                                               | `OwnerBookings`                                   | Chưa tích hợp       |
| `/owner/stats`                    | GET    | Thống kê doanh thu & lượt đặt theo ngày/sân (`fromDate`, `toDate`)                                                               | `OwnerDashboard`                                  | Chưa tích hợp       |
| `/admin/users`                    | GET    | Danh sách tài khoản (`keyword`, `role`, `status`, `page`, `size`)                                                                | `AdminUsers`                                      | Chưa tích hợp       |
| `/admin/users`                    | POST   | Tạo tài khoản `OWNER` hoặc `USER`                                                                                                | `AdminUsers`                                      | Chưa tích hợp       |
| `/admin/users/{id}/role`          | PATCH  | Đổi role `USER` ↔ `OWNER`                                                                                                        | `AdminUsers`                                      | Chưa tích hợp       |
| `/admin/users/{id}/status`        | PATCH  | Khóa (`LOCKED`) hoặc mở khóa (`ACTIVE`)                                                                                          | `AdminUsers`                                      | Chưa tích hợp       |
| `/admin/stats`                    | GET    | Thống kê tài khoản theo role và trạng thái _(bỏ qua theo phạm vi đã chốt)_                                                       | —                                                 | Không triển khai    |

---

## 4. Danh sách trang & màn hình

| Trang                        | Route                        | Mô tả                                                                                                                               | Role truy cập                  | API cần dùng                                                                                                               | Trạng thái |
| :--------------------------- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :--------- |
| Trang chủ (Danh sách sân)    | `/`                          | Tìm kiếm theo từ khóa, lọc loại sân/quận/cơ sở/khoảng giá, sort giá/tên, grid 1/2/3 cột, phân trang                                 | Public (tất cả)                | `GET /courts`, `GET /court-types`, `GET /facilities/districts`, `GET /facilities`                                          | Hoàn thành |
| Chi tiết sân & Đặt sân       | `/courts/:id`                | Thông tin sân & cơ sở, lịch trống theo ngày (phân biệt PENDING/APPROVED), form đặt sân, cảnh báo sân MAINTENANCE                    | Public (đặt sân cần đăng nhập) | `GET /courts/{id}`, `GET /courts/{id}/availability`, `POST /bookings`                                                      | Hoàn thành |
| Chi tiết cơ sở               | `/facilities/:id`            | Thông tin cơ sở và danh sách sân trực thuộc                                                                                         | Public (tất cả)                | `GET /facilities/{id}`                                                                                                     | Hoàn thành |
| Đăng nhập                    | `/login`                     | Form email/mật khẩu, redirect theo role hoặc quay lại trang trước (giữ ngày/giờ đặt sân)                                            | Chỉ Guest                      | `POST /auth/login`                                                                                                         | Hoàn thành |
| Đăng ký                      | `/register`                  | Form họ tên, email, SĐT, mật khẩu; tạo tài khoản `USER`                                                                             | Chỉ Guest                      | `POST /auth/register`                                                                                                      | Hoàn thành |
| Hồ sơ cá nhân                | `/profile`                   | Xem thông tin tài khoản, sửa họ tên & SĐT, form đổi mật khẩu                                                                        | `USER`, `OWNER`, `ADMIN`       | `GET /users/me`, `PUT /users/me`, `PATCH /users/me/password`                                                               | Hoàn thành |
| Lịch sử đặt sân của tôi      | `/my-bookings`               | Danh sách booking cá nhân, lọc trạng thái & khoảng ngày, modal/drawer chi tiết, nút hủy (`canCancel`)                               | `USER`, `OWNER`, `ADMIN`       | `GET /bookings/me`, `GET /bookings/{id}`, `PATCH /bookings/{id}/cancel`                                                    | Hoàn thành |
| Quản lý cơ sở (Owner)        | `/owner/facilities`          | Bảng cơ sở của Owner, modal thêm/sửa, xóa có xác nhận, cảnh báo BR-19 khi chuyển INACTIVE                                           | `OWNER`                        | `GET/POST /owner/facilities`, `GET/PUT/DELETE /owner/facilities/{id}`                                                      | Chưa làm   |
| Quản lý sân (Owner)          | `/owner/courts`              | Bảng sân của Owner, lọc cơ sở/tìm kiếm, modal thêm/sửa, xóa có xác nhận, nút "Xem lịch sử", cảnh báo BR-19                          | `OWNER`                        | `GET/POST /owner/courts`, `GET/PUT/DELETE /owner/courts/{id}`, `GET /owner/facilities`, `GET /court-types`                 | Chưa làm   |
| Lịch sử đặt sân theo sân     | `/owner/courts/:id/bookings` | Tên sân/cơ sở ở đầu trang, bảng lịch sử mọi trạng thái, lọc trạng thái & khoảng ngày, thông tin người đặt (tên, SĐT)                | `OWNER`                        | `GET /owner/courts/{id}`, `GET /owner/courts/{id}/bookings`                                                                | Chưa làm   |
| Quản lý booking (Owner)      | `/owner/bookings`            | Bảng booking thuộc sân Owner (mặc định PENDING lên đầu), lọc trạng thái/cơ sở/sân/ngày, Approve/Reject/Hủy kèm lý do                | `OWNER`                        | `GET /owner/bookings`, `PATCH /owner/bookings/{id}/status`, `GET /owner/facilities`, `GET /owner/courts`                   | Chưa làm   |
| Dashboard Owner              | `/owner/dashboard`           | Thống kê lượt đặt theo ngày và doanh thu theo sân/cơ sở trong khoảng ngày chọn (biểu đồ `recharts` + thẻ tổng quan)                 | `OWNER`                        | `GET /owner/stats`                                                                                                         | Chưa làm   |
| Quản lý tài khoản (Admin)    | `/admin/users`               | Bảng user có tìm kiếm, lọc role/status, phân trang, modal tạo Owner/User, đổi role, khóa/mở khóa (vô hiệu hóa trên dòng chính mình) | `ADMIN`                        | `GET/POST /admin/users`, `PATCH /admin/users/{id}/role`, `PATCH /admin/users/{id}/status`                                  | Chưa làm   |
| Không đủ quyền               | `/403`                       | Thông báo không đủ quyền truy cập + nút quay về trang chủ                                                                           | Đã đăng nhập                   | —                                                                                                                          | Hoàn thành |
| Không tìm thấy trang         | `*`                          | Trang 404 thân thiện + nút quay về trang chủ                                                                                        | Public                         | —                                                                                                                          | Hoàn thành |

---

## 5. Danh sách component dùng chung

| Component        | Mục đích                                                                                                                                                                | Dùng ở đâu                                                                                                       | Trạng thái |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- | :--------- |
| `Navbar`         | Thanh điều hướng responsive theo role (Guest/User/Owner/Admin), hiển thị badge số booking PENDING cho Owner, nút đăng xuất                                              | `Layout` (toàn app)                                                                                              | Hoàn thành |
| `Layout`         | Khung trang chung gồm `Navbar`, container nội dung chính và footer                                                                                                      | Tất cả các trang chính                                                                                           | Hoàn thành |
| `ProtectedRoute` | Route guard kiểm tra đăng nhập và `allowedRoles`, chuyển `/login` hoặc `/403`                                                                                           | `AppRoutes`                                                                                                      | Hoàn thành |
| `GuestOnlyRoute` | Chặn user đã đăng nhập quay lại `/login`, `/register` (redirect theo role)                                                                                              | `AppRoutes`                                                                                                      | Hoàn thành |
| `CourtCard`      | Thẻ hiển thị tóm tắt sân (ảnh + fallback, tên, loại sân, cơ sở, quận, giá/giờ, badge MAINTENANCE)                                                                       | `Home`, `FacilityDetail`                                                                                         | Hoàn thành |
| `BookingForm`    | Form chọn ngày, hiển thị timeline/lưới khung giờ trống (06:00–22:00), chọn giờ bắt đầu/kết thúc (1–3h), ước tính tổng tiền, ghi chú                                     | `CourtDetail`                                                                                                    | Hoàn thành |
| `StatusBadge`    | Hiển thị badge trạng thái booking (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `EXPIRED`, và `Đã hoàn thành` nếu APPROVED đã qua giờ) / trạng thái sân, cơ sở, user | `MyBookings`, `OwnerBookings`, `OwnerCourtBookings`, `OwnerFacilities`, `OwnerCourts`, `AdminUsers`, `CourtCard` | Hoàn thành |
| `ConfirmModal`   | Hộp thoại xác nhận hành động (xóa, hủy, khóa/mở khóa, đổi role, duyệt); hỗ trợ chế độ nhập lý do bắt buộc (`decisionNote`) cho Owner Reject/Cancel                      | `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `OwnerBookings`, `AdminUsers`                                    | Hoàn thành |
| `Loading`        | Hiển thị spinner hoặc skeleton khi đang tải dữ liệu                                                                                                                     | Mọi trang & modal có gọi API                                                                                     | Hoàn thành |
| `EmptyState`     | Hiển thị trạng thái rỗng thân thiện kèm icon, mô tả và nút hành động tiếp theo (CTA)                                                                                    | `Home`, `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `OwnerCourtBookings`, `OwnerBookings`, `AdminUsers`      | Hoàn thành |
| `ErrorMessage`   | Hiển thị thông báo lỗi tải dữ liệu kèm nút "Thử lại" (`onRetry`)                                                                                                        | Mọi trang có gọi API                                                                                             | Hoàn thành |
| `PaginationBar`  | Thanh phân trang dùng chung theo `PageResponse` (`page`, `totalPages`, `totalElements`)                                                                                 | `Home`, `MyBookings`, `OwnerFacilities`, `OwnerCourts`, `OwnerCourtBookings`, `OwnerBookings`, `AdminUsers`      | Hoàn thành |
| `ToastContainer` | Hiển thị thông báo toast (success / error / warning / info) toàn ứng dụng (từ `react-toastify`)                                                                         | Toàn app (`App.jsx`)                                                                                             | Hoàn thành |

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

- [x] **[FE-010] Xây dựng trang Đăng ký (`/register`)** — form Formik + Yup (họ tên, email, SĐT, mật khẩu ≥ 8 ký tự, xác nhận mật khẩu), gọi `POST /auth/register`, map lỗi `VALIDATION_FAILED` và `EMAIL_EXISTS` vào đúng field, hiển thị toast thành công và chuyển sang `/login`
  - Tiêu chí hoàn thành: Validate đầy đủ phía client; map lỗi 400/409 từ BE vào đúng input; nút submit có trạng thái loading tránh bấm trùng.
  - Phụ thuộc: `[FE-003]`, `[FE-007]`, `[FE-009]`
  - File liên quan: `frontend/src/pages/Register.jsx`, `frontend/src/routes/AppRoutes.jsx`

- [x] **[FE-011] Xây dựng trang Đăng nhập (`/login`) & điều hướng theo role** — form Formik + Yup (email, mật khẩu), gọi `POST /auth/login`, xử lý lỗi `401 BAD_CREDENTIALS` và `403 ACCOUNT_LOCKED`; sau đăng nhập điều hướng `USER` → `/`, `OWNER` → `/owner/bookings`, `ADMIN` → `/admin/users` (ưu tiên quay lại `from` nếu Guest bị chuyển từ trang chi tiết sân, giữ ngày/giờ đã chọn)
  - Tiêu chí hoàn thành: Đăng nhập thành công lưu token + user và redirect đúng role hoặc đúng trang cũ; hiển thị thông báo rõ khi sai mật khẩu hoặc tài khoản bị khóa.
  - Phụ thuộc: `[FE-003]`, `[FE-007]`, `[FE-009]`
  - File liên quan: `frontend/src/pages/Login.jsx`, `frontend/src/routes/AppRoutes.jsx`, `frontend/src/routes/GuestOnlyRoute.jsx`

- [x] **[FE-012] Xây dựng trang Hồ sơ cá nhân & Đổi mật khẩu (`/profile`)** — hiển thị thông tin tài khoản (email, role, status ở chế độ chỉ đọc), form cập nhật `fullName` & `phone` (`PUT /users/me`) và form đổi mật khẩu `oldPassword`/`newPassword`/`confirmPassword` (`PATCH /users/me/password`), cập nhật lại `AuthContext` sau khi sửa hồ sơ
  - Tiêu chí hoàn thành: Không cho sửa email/role/status; sửa tên/SĐT thành công cập nhật ngay trên Navbar và hiện toast; đổi mật khẩu validate ≥ 8 ký tự và hiện lỗi nếu sai mật khẩu cũ.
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

### Giai đoạn 4: Khu vực Chủ sân (Owner Portal)

- [ ] **[FE-023] Xây dựng `ownerApi.js`** — viết toàn bộ hàm gọi API Owner: CRUD `facilities`, CRUD `courts`, `getCourtBookings(courtId, params)`, `getOwnerBookings(params)`, `updateBookingStatus(id, body)`, `getOwnerStats(params)`
  - Tiêu chí hoàn thành: Bao phủ đủ 14 endpoint `/owner/*` trong mục 7.1, truyền tham số lọc/phân trang chuẩn xác.
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/ownerApi.js`

- [ ] **[FE-024] Xây dựng Trang Quản lý cơ sở (`/owner/facilities`)** — bảng cơ sở của Owner có phân trang (cuộn ngang trên mobile), modal Thêm/Sửa cơ sở (Formik + Yup; dropdown quận lấy từ `GET /facilities/districts`; trường `imageUrl`, `status` ACTIVE/INACTIVE), cảnh báo số booking sắp tới bị ảnh hưởng khi chuyển sang `INACTIVE` (BR-19), nút Xóa có `ConfirmModal` và xử lý lỗi `409 HAS_BOOKINGS`
  - Tiêu chí hoàn thành: Thêm/sửa/xóa cơ sở hoạt động mượt, danh sách tự refresh kèm toast; `EmptyState` gợi ý "Thêm cơ sở đầu tiên"; báo lỗi rõ khi xóa bị chặn 409.
  - Phụ thuộc: `[FE-006]`, `[FE-013]`, `[FE-023]`
  - File liên quan: `frontend/src/pages/owner/OwnerFacilities.jsx`, `frontend/src/components/owner/FacilityFormModal.jsx`

- [ ] **[FE-025] Xây dựng Trang Quản lý sân (`/owner/courts`)** — bảng sân có lọc theo cơ sở của Owner, ô tìm kiếm từ khóa, phân trang; modal Thêm/Sửa sân (dropdown cơ sở chỉ gồm cơ sở của Owner, dropdown loại sân từ `GET /court-types`, mặt sân, giá/giờ > 0, `imageUrl`, trạng thái `ACTIVE`/`MAINTENANCE`); cảnh báo BR-19 khi chuyển `MAINTENANCE`; nút Xóa xử lý `409 HAS_BOOKINGS`; cột thao tác có nút **"Xem lịch sử"** dẫn tới `/owner/courts/:id/bookings`
  - Tiêu chí hoàn thành: CRUD sân hoạt động đầy đủ; điều hướng tới trang lịch sử sân chính xác; xử lý đủ 4 trạng thái UX.
  - Phụ thuộc: `[FE-024]`
  - File liên quan: `frontend/src/pages/owner/OwnerCourts.jsx`, `frontend/src/components/owner/CourtFormModal.jsx`

- [ ] **[FE-026] Xây dựng Trang Lịch sử đặt sân của từng sân (`/owner/courts/:id/bookings`)** — gọi `GET /owner/courts/{id}` để hiển thị tên sân & cơ sở ở đầu trang và `GET /owner/courts/{id}/bookings` để hiển thị bảng lịch sử (mọi trạng thái, mặc định mới nhất trước), lọc theo trạng thái và khoảng ngày (`fromDate`, `toDate`), mỗi dòng hiển thị người đặt (họ tên, SĐT), ngày, khung giờ, tổng tiền, `StatusBadge`; trạng thái rỗng hiển thị đúng câu `"Sân này chưa có lượt đặt nào"`
  - Tiêu chí hoàn thành: Hiển thị đầy đủ thông tin người đặt (họ tên, SĐT), lọc hoạt động đúng, nút quay lại `/owner/courts`, xử lý 403/404 nếu sân không thuộc Owner.
  - Phụ thuộc: `[FE-025]`
  - File liên quan: `frontend/src/pages/owner/OwnerCourtBookings.jsx`

- [ ] **[FE-027] Xây dựng Trang Quản lý booking của Owner (`/owner/bookings`) & cập nhật badge PENDING** — bảng booking thuộc các sân của Owner (mặc định hiển thị/lọc `PENDING` lên đầu), bộ lọc theo trạng thái, cơ sở, sân (lọc theo cơ sở đã chọn), khoảng ngày; thao tác **Duyệt** (`APPROVED`, có xác nhận), **Từ chối** (`REJECTED`, bắt buộc nhập `decisionNote`), **Hủy** booking `APPROVED` sắp tới (`CANCELLED`, bắt buộc nhập `decisionNote`); cập nhật trạng thái ngay trên bảng và cập nhật lại số badge `PENDING` trên Navbar
  - Tiêu chí hoàn thành: Approve/Reject/Cancel cập nhật bảng & hiện toast; không cho gửi Reject/Cancel nếu thiếu lý do; xử lý lỗi `409 INVALID_BOOKING_STATE` khi booking đã qua giờ bắt đầu.
  - Phụ thuộc: `[FE-009]`, `[FE-023]`
  - File liên quan: `frontend/src/pages/owner/OwnerBookings.jsx`, `frontend/src/components/Navbar.jsx`

- [ ] **[FE-028] Xây dựng Trang Dashboard thống kê Owner (`/owner/dashboard`) với `recharts`** — cài đặt `recharts`, chọn khoảng thời gian (`fromDate`, `toDate`), gọi `GET /owner/stats`, hiển thị thẻ tổng quan doanh thu (`APPROVED`) và biểu đồ `recharts` (số lượt booking theo ngày, doanh thu theo sân/cơ sở, responsive qua `ResponsiveContainer`)
  - Tiêu chí hoàn thành: Cài `recharts` trong `package.json`; đổi khoảng ngày cập nhật đúng thẻ tổng quan & biểu đồ; định dạng tiền VND rõ ràng trên tooltip/trục; đủ loading/empty/error và responsive trên mobile/desktop.
  - Phụ thuộc: `[FE-023]`
  - File liên quan: `frontend/package.json`, `frontend/src/pages/owner/OwnerDashboard.jsx`

### Giai đoạn 5: Khu vực Quản trị viên (Admin Portal)

- [ ] **[FE-029] Xây dựng `adminApi.js`** — viết các hàm: `getUsers(params)`, `createUser(data)`, `updateUserRole(id, role)`, `updateUserStatus(id, status)`
  - Tiêu chí hoàn thành: Khớp đủ 4 endpoint `/admin/users*` trong mục 7.1 (bỏ qua `/admin/stats` theo phạm vi đã chốt).
  - Phụ thuộc: `[FE-004]`
  - File liên quan: `frontend/src/api/adminApi.js`

- [ ] **[FE-030] Xây dựng Trang Quản lý tài khoản (`/admin/users`)** — bảng user có ô tìm kiếm (tên, email), lọc theo `role` (`USER`, `OWNER`, `ADMIN`) và `status` (`ACTIVE`, `LOCKED`), phân trang; modal Tạo tài khoản `OWNER`/`USER` (họ tên, email, SĐT, mật khẩu khởi tạo ≥ 8 ký tự, role — map lỗi `EMAIL_EXISTS`); nút Đổi role (`USER` ↔ `OWNER`) và nút Khóa/Mở khóa có `ConfirmModal`; **vô hiệu hóa** các nút thao tác trên dòng của chính Admin hiện tại; hiển thị thông báo rõ khi gặp `409 OWNER_HAS_ACTIVE_DATA`
  - Tiêu chí hoàn thành: Tạo Owner, đổi role, khóa/mở khóa chạy đúng, tự refresh bảng + hiện toast; dòng của chính Admin không bấm khóa/đổi role được; bảng cuộn ngang tốt trên mobile.
  - Phụ thuộc: `[FE-006]`, `[FE-029]`
  - File liên quan: `frontend/src/pages/admin/AdminUsers.jsx`, `frontend/src/components/admin/CreateUserModal.jsx`

- ~~**[FE-031] Bổ sung thẻ thống kê tài khoản Admin trên `/admin/users` _(Bỏ qua — ngoài phạm vi đã chốt)_**~~ — không triển khai `/admin/stats` theo quyết định chốt phạm vi ngày 2026-12-04.

### Giai đoạn 6: Tích hợp BE, Hoàn thiện UX, Responsive & Bàn giao

- [ ] **[FE-032] Tích hợp end-to-end với Spring Boot Backend & tắt chế độ Mock** — chuyển `VITE_API_URL` sang BE thật, kiểm thử toàn bộ kịch bản demo mục 18 (Guest xem/lọc sân → Register/Login → Đặt sân + test trùng giờ 409 → Admin tạo Owner & khóa/mở khóa → Owner duyệt/từ chối/hủy booking & CRUD cơ sở/sân → User xem My Bookings & hủy → Owner xem lịch sử sân → test phân quyền 403)
  - Tiêu chí hoàn thành: Tất cả 8 bước chính trong kịch bản demo mục 18 chạy thông suốt end-to-end không lỗi console.
  - Phụ thuộc: `[FE-010]`..`[FE-030]`, Backend sẵn sàng
  - File liên quan: `frontend/.env`, `frontend/src/api/*`

- [ ] **[FE-033] Rà soát 4 trạng thái UX, Validation & xử lý mã lỗi toàn app** — kiểm tra mọi trang dữ liệu đều có loading, empty, error (có nút thử lại), success toast; kiểm tra map lỗi field từ 400/409 vào Formik; kiểm tra tài khoản bị khóa giữa chừng bị đăng xuất ngay khi gọi API (`403 ACCOUNT_LOCKED`)
  - Tiêu chí hoàn thành: Không có trang nào bị màn hình trắng hoặc crash khi API lỗi/rỗng; các mã lỗi ở mục 7.3 đều được xử lý rõ ràng bằng tiếng Việt.
  - Phụ thuộc: `[FE-032]`
  - File liên quan: Toàn bộ `frontend/src/pages/*`, `frontend/src/components/*`

- [ ] **[FE-034] Kiểm tra Responsive (mobile/tablet/desktop) & dọn dẹp Lint/Build** — test giao diện ở các mốc 375px (mobile), 768px (tablet), 1280px+ (desktop); kiểm tra bảng Owner/Admin cuộn ngang, Navbar mobile, modal không tràn màn hình; chạy `npm run lint` và `npm run build` sạch cảnh báo/lỗi
  - Tiêu chí hoàn thành: Giao diện hiển thị gọn đẹp trên cả 3 kích thước màn hình; `npm run lint` và `npm run build` pass 100%.
  - Phụ thuộc: `[FE-033]`
  - File liên quan: Toàn bộ `frontend/src/*`

- [ ] **[FE-035] Cập nhật `frontend/README.md`** — viết hướng dẫn cài đặt (`npm install`), cấu hình `.env` từ `.env.example`, chạy dev/build/lint, danh sách tài khoản demo, và ghi chú bảo mật về việc lưu JWT ở `localStorage` theo yêu cầu mục 9.3 & 17
  - Tiêu chí hoàn thành: Người khác clone repo và chạy được FE chỉ bằng cách làm theo `README.md`.
  - Phụ thuộc: `[FE-034]`
  - File liên quan: `frontend/README.md`, `frontend/.env.example`

---

## 7. Đang thực hiện (Current Focus)

- **Đang làm:** Chưa bắt đầu task mới (vừa hoàn tất `[FE-022]` — xong toàn bộ **Giai đoạn 3: Đặt sân & Lịch sử đặt sân**).
- **Task tiếp theo theo thứ tự ưu tiên (Giai đoạn 4: Khu vực Chủ sân — Owner Portal):**
  1. `[FE-023]` Xây dựng `ownerApi.js`
  2. `[FE-024]` Xây dựng Trang Quản lý cơ sở (`/owner/facilities`)
  3. `[FE-025]` Xây dựng Trang Quản lý sân (`/owner/courts`)

### Ghi chú phiên trước (2026-12-06)

- **Việc dở dang:** Không có task code nào đang làm dở (`[FE-018]` → `[FE-022]` đã hoàn tất và đều pass `npm run lint` & `npm run build`). Lưu ý: toàn bộ thay đổi của **Giai đoạn 3** hiện **chưa commit** trên branch `dev-nam` (kèm thay đổi ngoài phiên ở `frontend/README.md`, `frontend/mock/db.json`, `frontend/src/assets/`).
- **Quyết định mới:**
  - Đồng bộ tài liệu theo `package.json`: `npm run mock` chạy `node mock/server.js --port 8080`, còn `json-server` chạy qua `npm run mock:raw`.
  - Chốt màu badge `"Đã hoàn thành"` (BR-17) theo `src/utils/constants.js` (`bg: 'info'`, `text: 'dark'`).
  - Đã tạo thư mục `backend/` rỗng ở root repo.
- **Lỗi / lưu ý đã biết:**
  - Không có lỗi lint/build. Vite có cảnh báo nhẹ kích thước chunk JS (~777 kB > 500 kB), có thể xem xét code-splitting ở `[FE-034]`.
  - Trước khi triển khai `[FE-024]`–`[FE-027]` (Giai đoạn 4), lưu ý 3 câu hỏi mở với team BE ở mục 10 (BR-19 đếm booking sắp tới, cách lấy số badge `PENDING` trên Navbar Owner, và các trường ID trong DTO `GET /owner/courts/{id}`).

---

## 8. Nhật ký thay đổi (Changelog)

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

---

## 9. Vấn đề & quyết định

### 9.1 Vấn đề / Tech debt hiện tại

- **Thư mục `backend/` hiện đang trống:** Chưa có Spring Boot code hay Swagger UI chạy thật → FE đã có custom Mock API server (`npm run mock` chạy `node mock/server.js --port 8080`, và `npm run mock:raw` chạy `json-server`) để phát triển độc lập cho đến khi BE sẵn sàng.

### 9.2 Quyết định thiết kế

- **UI Framework:** Dùng **Bootstrap 5 + React-Bootstrap + Lucide React** (đã được cài sẵn trong `package.json`), không cài thêm Tailwind để tránh xung đột style.
- **Toast & Date Picker:** Cài và sử dụng **`react-toastify`** (thông báo toast toàn cục) và **`react-datepicker`** (chọn ngày đặt sân & bộ lọc khoảng ngày).
- **Mock API:** Sử dụng custom Node HTTP server `frontend/mock/server.js` (`npm run mock`, cổng `8080`, đọc `frontend/mock/db.json`) mô phỏng đủ 34 REST endpoint chuẩn Spring Boot khi BE chưa hoàn thiện; giữ `json-server` ở script `npm run mock:raw`.
- **Lưu trữ JWT:** Lưu ở `localStorage` theo mục 9.3 của tài liệu; chấp nhận rủi ro XSS ở phạm vi mock project và ghi chú rõ trong `README.md`.
- **Tổ chức tầng API:** Tách thành 5 module (`authApi`, `courtApi`, `bookingApi`, `ownerApi`, `adminApi`) cùng dùng chung `axiosClient.js` để dễ đối chiếu với API contract và dễ chuyển đổi từ Mock API sang BE thật.
- **Biểu đồ:** Sử dụng **`recharts`** cho trang thống kê `/owner/dashboard` (sẽ cài đặt khi triển khai `[FE-028]`).
- **Phạm vi các màn hình tùy chọn (đã chốt ngày 2026-12-04):** Triển khai **`/facilities/:id`** (`[FE-017]`) và **`/owner/dashboard`** (`[FE-028]`, dùng `recharts`); **không triển khai** thẻ thống kê `/admin/stats` (`[FE-031]`). Vẫn giữ thứ tự ưu tiên theo mục 14 (hoàn thiện luồng lõi ổn định rồi hoàn thiện dashboard).
- **Badge `"Đã hoàn thành"` (BR-17, đã chốt ngày 2026-12-04):** Dùng đúng cấu hình trong `src/utils/constants.js` (`bg: 'info'`, `text: 'dark'`) để phân biệt với `"Đã duyệt"` (`bg: 'success'`).

---

## 10. Câu hỏi còn mở

1. **Cảnh báo số booking sắp tới bị ảnh hưởng (BR-19 — hỏi team BE):** Mục 9.6 yêu cầu khi Owner chuyển sân sang `MAINTENANCE` hoặc cơ sở sang `INACTIVE`, giao diện cảnh báo số booking sắp tới bị ảnh hưởng. Tuy nhiên, API mục 7.1 chưa có trường `upcomingBookingsCount` trong response của `GET /owner/facilities` / `GET /owner/courts`. Team BE có bổ sung trường này vào DTO không, hay FE phải tự gọi `GET /owner/bookings` để đếm?
2. **Đếm số booking `PENDING` trên Navbar Owner (hỏi team BE):** Để hiển thị badge số booking `PENDING` trên Navbar Owner, FE sẽ gọi `GET /owner/bookings?status=PENDING&page=0&size=1` rồi lấy `totalElements`, hay team BE sẽ cung cấp endpoint đếm riêng?
3. **Cấu trúc DTO chi tiết cho các endpoint chưa có ví dụ JSON (hỏi team BE):** Mục 7.2 chưa có JSON mẫu cho `GET /users/me`, `PUT /users/me`, `GET /bookings/{id}`, `GET /facilities/{id}`, `GET /owner/facilities/{id}`, `GET /owner/courts/{id}`, `GET /admin/users`. Đặc biệt cần xác nhận `GET /owner/courts/{id}` có trả về `facilityId` và `courtTypeId` (dạng ID số) để bind vào dropdown form sửa sân hay không.
