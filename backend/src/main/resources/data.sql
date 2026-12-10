-- =============================================================================
-- 1. SEED DATA: USERS (Mật khẩu chung cho tất cả tài khoản: 123456)
-- =============================================================================
INSERT INTO users (full_name, email, password_hash, phone, role, status, created_at, updated_at)
VALUES
    ('Quản Trị Viên Hệ Thống', 'admin@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0901000001', 'ADMIN', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Nguyễn Văn Chủ Sân', 'owner1@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0902000002', 'OWNER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Trần Thị Bích Ngọc', 'owner2@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0902000003', 'OWNER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Lê Minh Khách Hàng', 'user1@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000004', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Phạm Hoàng Nam', 'user2@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000005', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- =============================================================================
-- 2. SEED DATA: COURT_TYPES (Danh mục loại sân)
-- =============================================================================
INSERT INTO court_types (name, description)
VALUES
    ('Bóng đá 5 người', 'Sân cỏ nhân tạo tiêu chuẩn 5v5'),
    ('Bóng đá 7 người', 'Sân cỏ nhân tạo tiêu chuẩn 7v7'),
    ('Cầu lông', 'Sân thảm PVC hoặc sàn gỗ trong nhà'),
    ('Pickleball', 'Sân tiêu chuẩn ngoài trời hoặc có mái che');

-- =============================================================================
-- 3. SEED DATA: FACILITIES (Cơ sở sân - gắn với owner1 id=2 và owner2 id=3)
-- =============================================================================
INSERT INTO facilities (owner_id, name, address, district, city, phone, open_time, close_time, description, image_url, map_layout, status, created_at, updated_at)
VALUES
    (2, 'Tổ hợp Thể thao Mỹ Đình', 'Số 18 Lê Đức Thọ', 'Nam Từ Liêm', 'Hà Nội', '0243888999', '06:00:00', '23:00:00', 'Cụm sân bóng đá cỏ nhân tạo và cầu lông chất lượng cao khu vực Mỹ Đình', 'https://example.com', '{"rows":2,"cols":3}', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'Sân Cầu Lông & Pickleball Cầu Giấy', 'Ngõ 68 Dịch Vọng Hậu', 'Cầu Giấy', 'Hà Nội', '0243777666', '05:30:00', '22:30:00', 'Hệ thống sân thảm đạt chuẩn thi đấu, có bãi đỗ ô tô rộng rãi', 'https://example.com', '{"rows":1,"cols":4}', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 'Khu Thể Thao Thảo Điền Arena', 'Số 45 Xuân Thủy', 'Thủ Đức', 'Hồ Chí Minh', '0283555444', '06:00:00', '23:30:00', 'Không gian thoáng mát, đầy đủ dịch vụ nước uống và cho thuê dụng cụ', 'https://example.com', '{"rows":2,"cols":2}', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- =============================================================================
-- 4. SEED DATA: COURTS (Sân con thuộc các cơ sở trên)
-- =============================================================================
INSERT INTO courts (facility_id, court_type_id, name, description, surface, price_per_hour, image_url, status, created_at, updated_at)
VALUES
    (1, 1, 'Sân Bóng 5A', 'Sân cỏ mới thay, đèn LED chống chói', 'Cỏ nhân tạo', 300000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (1, 1, 'Sân Bóng 5B', 'Sân cỏ nhân tạo góc thoáng', 'Cỏ nhân tạo', 300000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (1, 2, 'Sân Bóng 7A', 'Sân 7 người tiêu chuẩn, có khán đài nhỏ', 'Cỏ nhân tạo', 600000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 3, 'Sân Cầu Lông Số 1', 'Thảm Yonex xanh tiêu chuẩn', 'Thảm PVC', 100000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 4, 'Sân Pickleball VIP 1', 'Sân sơn Acrylic 5 lớp ngoài trời', 'Sơn Acrylic', 150000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 3, 'Sân Cầu Lông A1', 'Trần cao 12m, ánh sáng đạt chuẩn', 'Sàn gỗ', 120000, 'https://example.com', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- =============================================================================
-- 5. SEED DATA: BOOKINGS (Khớp Enum BookingStatus: PENDING, APPROVED, REJECTED, CANCELLED, EXPIRED)
-- =============================================================================
INSERT INTO bookings (user_id, court_id, booking_date, start_time, end_time, total_price, status, note, decision_note, created_at, updated_at)
VALUES
    (4, 1, '2026-12-15', '17:30:00', '19:00:00', 450000, 'APPROVED', 'Đặt đá giao hữu công ty, mượn thêm 2 áo bib', 'Đã xác nhận giữ sân', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 1, '2026-12-15', '19:00:00', '20:30:00', 450000, 'PENDING', 'Đặt khung giờ tối', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 4, '2026-12-16', '18:00:00', '20:00:00', 200000, 'PENDING', 'Đánh đôi 4 người', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 5, '2026-12-16', '08:00:00', '10:00:00', 300000, 'CANCELLED', 'Đặt tập buổi sáng', 'Khách hủy: Đội bận đột xuất', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
