# Frontend — Hệ thống Quản lý Sân Pickleball

Ứng dụng web Frontend (React + Vite) cho **Hệ thống Quản lý & Đặt Sân Pickleball**, kết nối với Spring Boot REST API (`/api/v1`).

Hướng dẫn chạy local và mở HTTPS bằng Cloudflare để demo: [RUN_LOCAL.md](../RUN_LOCAL.md).

Luồng thanh toán đã nối với MB/SePay ở backend/PostgreSQL. Cấu hình tài khoản MB, token Production và truy vấn API được mô tả tại [backend/PAYMENTS.md](../backend/PAYMENTS.md).
Giảm giá trên 5 giờ và voucher tích lũy đã có trong form đặt sân, chi tiết đơn và Hồ sơ. Quy tắc và API: [backend/DISCOUNTS.md](../backend/DISCOUNTS.md).
AI chat box Gemini đã tích hợp: nút **Trợ lý AI** góc dưới bên phải, hỏi–đáp về sân/ưu đãi/thanh toán và thẻ sân gợi ý dẫn tới trang chi tiết. Cần đăng nhập để gửi câu hỏi. Cấu hình và luồng xử lý: [backend/AI_CHAT.md](../backend/AI_CHAT.md).

> Theo dõi chi tiết tiến độ phát triển tại [frontend_progress.md](./frontend_progress.md).

---

## 1. Công nghệ sử dụng

- **Framework & Build:** React 19, Vite 8 (JavaScript / ES Modules)
- **UI & Styling:** Bootstrap 5, React-Bootstrap, Lucide React
- **Routing & Guard:** React Router DOM 7 (`ProtectedRoute`, `GuestOnlyRoute`)
- **State & Data Fetching:** React Context API (`AuthContext`) + Custom Hooks (`useAuth`, `useFetch`)
- **HTTP Client:** Axios (interceptors gắn JWT, xử lý 401/403 tập trung)
- **Form & Validation:** Formik + Yup (map lỗi theo field từ Backend)
- **Tiện ích & Trực quan hóa:** `react-toastify`, `react-datepicker`, `recharts` (Dashboard Owner), `konva` + `react-konva` (Sơ đồ cụm sân tương tác, lazy-load)

---

## 2. Yêu cầu môi trường

- **Node.js:** phiên bản `18+` (khuyến nghị Node.js `20 LTS` trở lên)
- **npm:** đi kèm Node.js
- **Backend:** Spring Boot API chạy tại `http://localhost:8080/api/v1` (xem hướng dẫn khởi chạy ở thư mục `../backend`)

---

## 3. Cài đặt & Cấu hình

### Bước 1: Cài đặt thư viện

```bash
cd frontend
npm install
```

### Bước 2: Tạo file `.env` từ `.env.example`

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux:**
  ```bash
  cp .env.example .env
  ```

Nội dung mặc định trong `.env`:

```env
VITE_API_URL=http://localhost:8080/api/v1
```

> Không commit file `.env` lên Git (đã được loại trừ trong `.gitignore`).

---

## 4. Các lệnh thường dùng

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy máy chủ phát triển tại `http://localhost:5173` |
| `npm run build` | Build bản production vào thư mục `dist/` (có tách chunk route & vendor) |
| `npm run preview` | Xem trước bản build production ở local |
| `npm run lint` | Kiểm tra quy tắc mã nguồn bằng ESLint |
| `npm test` | Kiểm thử xử lý lịch sử chat, dữ liệu trả về và thông báo lỗi bằng Node test runner |

*(Lưu ý: Script `npm run mock` / `npm run mock:raw` chỉ phục vụ giai đoạn phát triển độc lập ban đầu với hợp đồng `/api/*` cũ; hiện ứng dụng đã chuyển sang tích hợp trực tiếp với Spring Boot Backend `/api/v1/*`.)*

---

## 5. Tài khoản Demo (theo dữ liệu seed Backend)

Khi khởi chạy Spring Boot Backend với dữ liệu seed mặc định (`backend/src/main/resources/data.sql`), mật khẩu chung cho các tài khoản là **`123456`**:

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@gmail.com` | `123456` | Quản lý tài khoản tại `/admin/users` |
| **OWNER** | `owner1@gmail.com` | `123456` | Chủ các cơ sở & sân mẫu, quản lý tại `/owner/*` |
| **OWNER** | `owner2@gmail.com` | `123456` | Dùng kiểm thử phân quyền chéo giữa các chủ sân (403) |
| **USER** | `user1@gmail.com` | `123456` | Người chơi đặt sân & xem lịch sử `/my-bookings` |
| **USER (Bị khóa)** | `locked@gmail.com` | `123456` | Tài khoản `LOCKED` dùng kiểm thử chặn đăng nhập (403) |

---

## 6. Cấu trúc thư mục & Chức năng chính

```text
frontend/
├── .env.example          # Mẫu biến môi trường
├── vite.config.js        # Cấu hình Vite + code-splitting vendor
├── src/
│   ├── api/              # axiosClient & các module auth, court, booking, owner, admin, discount, chat
│   ├── components/       # UI dùng chung, ErrorBoundary, BookingForm, map/ (Konva), owner/, admin/
│   ├── context/          # AuthContext (đồng bộ phiên qua GET /users/me)
│   ├── hooks/            # useAuth, useFetch
│   ├── pages/            # Trang public, User, owner/ (6 trang), admin/ (AdminUsers)
│   ├── routes/           # AppRoutes (React.lazy), ProtectedRoute, GuestOnlyRoute
│   └── utils/            # formatDate, formatCurrency, constants, validationSchemas, errorHelper, mapLayoutHelper
```

**Các tuyến chính theo vai trò:**
- **Public (Guest):** `/` (tìm kiếm/lọc/sắp xếp sân), `/courts/:id` (chi tiết sân & lịch trống), `/facilities/:id` (chi tiết cơ sở & sơ đồ cụm sân), `/login`, `/register`.
- **USER / Đã đăng nhập:** `/profile` (cập nhật hồ sơ & đổi mật khẩu), `/my-bookings` (lịch sử, chi tiết, thanh toán, hủy đơn `PENDING`), `/payment/result`.
- **OWNER:** `/owner/facilities`, `/owner/facilities/:id/map` (thiết kế sơ đồ cụm sân), `/owner/courts`, `/owner/courts/:id/bookings`, `/owner/bookings`, `/owner/dashboard`.
- **ADMIN:** `/admin/users` (tìm kiếm, lọc, tạo `OWNER`/`USER`, đổi role, khóa/mở khóa tài khoản).

---

## 7. Ghi chú bảo mật

- **Lưu trữ JWT tại `localStorage`:** Ứng dụng lưu `accessToken` trong `localStorage` (stateless JWT, không dùng refresh token) và tự động đồng bộ thông tin/vai trò/trạng thái người dùng qua `GET /users/me` khi tải lại trang. Cách lưu này có rủi ro bị đọc token nếu xảy ra lỗ hổng **XSS** và **chỉ được chấp nhận trong phạm vi mock project**. Khi triển khai thực tế (production), nên chuyển sang lưu token trong **`HttpOnly; Secure; SameSite` cookie** kết hợp cơ chế chống CSRF.
- **Phân quyền:** Việc ẩn menu và bảo vệ route (`ProtectedRoute`) ở Frontend chỉ nhằm phục vụ trải nghiệm người dùng; Backend mới là lớp kiểm tra quyền và quyền sở hữu tài nguyên thực sự.
- **AI chat:** Gemini API key chỉ nằm trong backend. Frontend hiển thị câu trả lời bằng văn bản, không chèn HTML. Hội thoại chỉ giữ trong RAM phiên trang, xóa khi tải lại trang/đăng xuất/đổi tài khoản; không lưu vào localStorage hoặc database.
