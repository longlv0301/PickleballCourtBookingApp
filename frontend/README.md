# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


```text
frontend/
├── public/                 # Tài nguyên tĩnh (favicon, ảnh mặc định)
├── src/
│   ├── api/                # Cấu hình Axios (axiosClient.js) và các file gọi API (authApi.js, courtApi.js, bookingApi.js)
│   ├── components/         # Các UI component dùng chung (Navbar, CourtCard, BookingForm, StatusBadge, ConfirmModal, Loading, EmptyState, ErrorMessage)
│   ├── context/            # Quản lý state toàn cục (AuthContext.jsx lưu trữ user, token, hàm login/logout)
│   ├── hooks/              # Custom hooks tái sử dụng (useAuth.js, useFetch.js)
│   ├── pages/              # Các trang chính của ứng dụng
│   │   ├── admin/          # Các trang dành riêng cho Chủ sân (AdminCourts, AdminCourtTypes, AdminBookings, Dashboard)
│   │   ├── Home.jsx        # Trang chủ, danh sách sân, tìm kiếm/lọc
│   │   ├── CourtDetail.jsx # Chi tiết sân, xem lịch trống và form đặt sân
│   │   ├── Login.jsx       # Trang đăng nhập
│   │   ├── Register.jsx    # Trang đăng ký
│   │   ├── Profile.jsx     # Quản lý hồ sơ cá nhân
│   │   └── MyBookings.jsx  # Lịch sử đặt sân và hủy lịch của người chơi
│   ├── routes/             # Định tuyến (AppRoutes.jsx) và bảo vệ route theo role (ProtectedRoute.jsx)
│   ├── utils/              # Các hàm tiện ích (formatDate.js, formatCurrency.js, validationSchemas.js)
│   ├── App.jsx             # Component gốc
│   └── main.jsx            # Entry point của ứng dụng React
├── .env                    # Biến môi trường thực tế (VITE_API_URL=http://localhost:8080/api) - không commit
├── .env.example            # File mẫu biến môi trường
└── package.json            # Khai báo thư viện (axios, react-router-dom, formik, yup...)
```