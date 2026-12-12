-- =============================================================================
-- 1. SEED DATA: USERS (Mật khẩu chung cho tất cả tài khoản: 123456)
-- =============================================================================
INSERT INTO users (full_name, email, password_hash, phone, role, status, created_at, updated_at)
VALUES
    ('Quản Trị Viên Hệ Thống', 'admin@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0901000001', 'ADMIN', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Nguyễn Văn Chủ Sân', 'owner1@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0902000002', 'OWNER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Trần Thị Bích Ngọc', 'owner2@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0902000003', 'OWNER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Lê Minh Khách Hàng', 'user1@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000004', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Phạm Hoàng Nam', 'user2@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000005', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Đặng Quốc Bảo', 'owner3@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0902000006', 'OWNER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Vũ Thanh Thảo', 'user3@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000007', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Hoàng Đức Anh', 'user4@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000008', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Nguyễn Mai Linh', 'user5@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000009', 'USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('Bùi Văn Khóa', 'locked@gmail.com', '$2a$12$4CG92vtY0gW0AaMnEDOuzOgfyRRlhZ44SytKsxKJJh8T1JZ69pBG2', '0903000010', 'USER', 'LOCKED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- =============================================================================
-- 2. SEED DATA: COURT_TYPES (Danh mục loại sân Pickleball)
-- =============================================================================
INSERT INTO court_types (name, description)
VALUES
    ('Pickleball Trong nhà (Indoor)', 'Sân có mái che kín, hệ thống thông gió và chiếu sáng tiêu chuẩn, không chịu ảnh hưởng bởi thời tiết'),
    ('Pickleball Ngoài trời (Outdoor)', 'Sân ngoài trời thoáng đãng, mặt sơn Acrylic chống trơn trượt, có đèn LED chống chói chơi buổi tối'),
    ('Pickleball Có mái che (Covered)', 'Sân bán ngoài trời có mái che nắng mưa cao thoáng, lưu thông không khí tự nhiên'),
    ('Pickleball VIP / Thi đấu (Pro)', 'Sân đạt chuẩn thi đấu USAPA, mặt sân Acrylic 7 lớp đệm giảm chấn, có khu vực khán đài và phòng chờ riêng');

-- =============================================================================
-- 3. SEED DATA: FACILITIES (6 cụm sân Pickleball với map_layout chuẩn schema Konva)
--    owner1 (id=2): facility 1, 2
--    owner2 (id=3): facility 3, 4
--    owner3 (id=6): facility 5, 6
-- =============================================================================
INSERT INTO facilities (owner_id, name, address, district, city, phone, open_time, close_time, description, image_url, map_layout, status, created_at, updated_at)
VALUES
    (
        2,
        'Mỹ Đình Pickleball Club',
        'Số 18 Lê Đức Thọ',
        'Nam Từ Liêm',
        'Hà Nội',
        '0243888999',
        '06:00:00',
        '22:00:00',
        'Tổ hợp Pickleball hiện đại hàng đầu khu vực Mỹ Đình gồm sân trong nhà, ngoài trời và sân thi đấu VIP. Có dịch vụ cho thuê vợt carbon, bóng chuẩn USAPA và bãi đỗ ô tô rộng rãi.',
        'https://images.pexels.com/photos/29439346/pexels-photo-29439346/free-photo-of-woman-playing-pickleball-in-hanoi-vietnam.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-1","courtId":1,"label":"Sân Indoor A1","x":60,"y":80,"width":180,"height":90,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"},{"id":"court-item-2","courtId":2,"label":"Sân Indoor A2","x":280,"y":80,"width":180,"height":90,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"},{"id":"court-item-3","courtId":3,"label":"Sân Outdoor B1","x":520,"y":80,"width":180,"height":90,"rotation":0,"fillColor":"#15803d","kitchenColor":"#16a34a"},{"id":"court-item-4","courtId":4,"label":"Sân VIP Center","x":720,"y":80,"width":180,"height":90,"rotation":0,"fillColor":"#6d28d9","kitchenColor":"#7c3aed"}],"decorations":[{"id":"dec-label-1","type":"LABEL","label":"KHU SÂN TRONG NHÀ","x":60,"y":36,"width":400,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#1e3a8a"},{"id":"dec-label-2","type":"LABEL","label":"KHU SÂN NGOÀI TRỜI & VIP","x":520,"y":36,"width":380,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#14532d"},{"id":"dec-walkway-1","type":"WALKWAY","label":"Lối đi trung tâm","x":60,"y":210,"width":840,"height":40,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-reception-1","type":"RECEPTION","label":"Quầy lễ tân & Thuê vợt","x":60,"y":290,"width":200,"height":76,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-1","type":"RESTROOM","label":"WC & Phòng thay đồ","x":300,"y":290,"width":180,"height":76,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-parking-1","type":"PARKING","label":"Bãi giữ xe ô tô & xe máy","x":540,"y":290,"width":360,"height":110,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-gate-1","type":"GATE","label":"Cổng vào Lê Đức Thọ","x":380,"y":530,"width":200,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        2,
        'Cầu Giấy Pickleball Arena',
        'Ngõ 68 Dịch Vọng Hậu',
        'Cầu Giấy',
        'Hà Nội',
        '0243777666',
        '06:00:00',
        '22:00:00',
        'Cụm 4 sân Pickleball có mái che cao thoáng ngay trung tâm Cầu Giấy. Hệ thống đèn LED 500 lux không lóa mắt, khu vực nghỉ chờ mát mẻ, phù hợp giao lưu nhóm và tập luyện.',
        'https://images.pexels.com/photos/32975182/pexels-photo-32975182/free-photo-of-woman-playing-pickleball-in-indoor-court.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-5","courtId":5,"label":"Sân Mái Che C1","x":60,"y":80,"width":200,"height":100,"rotation":0,"fillColor":"#0f766e","kitchenColor":"#0d9488"},{"id":"court-item-6","courtId":6,"label":"Sân Mái Che C2","x":300,"y":80,"width":200,"height":100,"rotation":0,"fillColor":"#0f766e","kitchenColor":"#0d9488"},{"id":"court-item-7","courtId":7,"label":"Sân Mái Che C3","x":60,"y":280,"width":200,"height":100,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"},{"id":"court-item-8","courtId":8,"label":"Sân Mái Che C4","x":300,"y":280,"width":200,"height":100,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"}],"decorations":[{"id":"dec-label-3","type":"LABEL","label":"KHU 4 SÂN MÁI CHE TIÊU CHUẨN","x":60,"y":36,"width":440,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#0f766e"},{"id":"dec-walkway-2","type":"WALKWAY","label":"Lối đi nội bộ","x":60,"y":210,"width":440,"height":40,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-reception-2","type":"RECEPTION","label":"Quầy lễ tân","x":580,"y":80,"width":160,"height":70,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-2","type":"RESTROOM","label":"WC / Thay đồ","x":760,"y":80,"width":140,"height":70,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-parking-2","type":"PARKING","label":"Bãi giữ xe có mái che","x":580,"y":200,"width":320,"height":130,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-gate-2","type":"GATE","label":"Cổng vào Ngõ 68","x":640,"y":530,"width":180,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        3,
        'Thảo Điền Pickleball Hub',
        'Số 45 Xuân Thủy, Thảo Điền',
        'Thủ Đức',
        'Hồ Chí Minh',
        '0283555444',
        '06:00:00',
        '22:00:00',
        'Không gian Pickleball chuẩn quốc tế tại Thảo Điền với 2 sân thi đấu Pro và 2 sân ngoài trời xanh mát. Đầy đủ Clubhouse, phòng tắm nóng lạnh, quầy nước điện giải và cửa hàng phụ kiện.',
        'https://images.pexels.com/photos/35775691/pexels-photo-35775691/free-photo-of-woman-playing-pickleball-at-night-in-scottsdale.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-9","courtId":9,"label":"Sân Pro 01","x":60,"y":80,"width":200,"height":100,"rotation":0,"fillColor":"#6d28d9","kitchenColor":"#7c3aed"},{"id":"court-item-10","courtId":10,"label":"Sân Pro 02","x":60,"y":220,"width":200,"height":100,"rotation":0,"fillColor":"#6d28d9","kitchenColor":"#7c3aed"},{"id":"court-item-11","courtId":11,"label":"Sân Outdoor 03","x":380,"y":80,"width":200,"height":100,"rotation":0,"fillColor":"#15803d","kitchenColor":"#16a34a"},{"id":"court-item-12","courtId":12,"label":"Sân Outdoor 04","x":380,"y":220,"width":200,"height":100,"rotation":0,"fillColor":"#15803d","kitchenColor":"#16a34a"}],"decorations":[{"id":"dec-label-4","type":"LABEL","label":"KHU SÂN THI ĐẤU PRO","x":60,"y":36,"width":200,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#5b21b6"},{"id":"dec-label-5","type":"LABEL","label":"KHU SÂN NGOÀI TRỜI","x":380,"y":36,"width":200,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#166534"},{"id":"dec-walkway-3","type":"WALKWAY","label":"Lối đi","x":290,"y":80,"width":60,"height":340,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-reception-3","type":"RECEPTION","label":"Clubhouse & Lễ tân","x":640,"y":80,"width":260,"height":80,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-3","type":"RESTROOM","label":"Phòng tắm & Locker","x":640,"y":190,"width":260,"height":70,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-parking-3","type":"PARKING","label":"Bãi đỗ xe Thảo Điền","x":640,"y":290,"width":260,"height":120,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-gate-3","type":"GATE","label":"Cổng Xuân Thủy","x":380,"y":530,"width":200,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        3,
        'Quận 7 Riverside Pickleball',
        'Số 102 Nguyễn Lương Bằng',
        'Quận 7',
        'Hồ Chí Minh',
        '0283666777',
        '06:00:00',
        '22:00:00',
        'Cụm sân Pickleball ven sông Phú Mỹ Hưng với không khí trong lành, kết hợp sân ngoài trời thoáng mát và sân trong nhà điều hòa. Có Pro Shop bán bóng, cuốn cán và vợt chính hãng.',
        'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-13","courtId":13,"label":"Sân Ven Sông 1","x":60,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#0f766e","kitchenColor":"#0d9488"},{"id":"court-item-14","courtId":14,"label":"Sân Ven Sông 2","x":280,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#0f766e","kitchenColor":"#0d9488"},{"id":"court-item-15","courtId":15,"label":"Sân Indoor VIP 1","x":500,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"},{"id":"court-item-16","courtId":16,"label":"Sân Indoor VIP 2","x":720,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"}],"decorations":[{"id":"dec-label-6","type":"LABEL","label":"DÃY SÂN VEN SÔNG & INDOOR VIP","x":260,"y":36,"width":440,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#0f172a"},{"id":"dec-walkway-4","type":"WALKWAY","label":"Hành lang ven sông & Khu nghỉ mát","x":60,"y":210,"width":850,"height":40,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-reception-4","type":"RECEPTION","label":"Quầy lễ tân & Pro Shop","x":60,"y":290,"width":220,"height":80,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-4","type":"RESTROOM","label":"WC & Phòng thay đồ","x":310,"y":290,"width":170,"height":80,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-parking-4","type":"PARKING","label":"Bãi giữ xe Riverside","x":520,"y":290,"width":390,"height":110,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-gate-4","type":"GATE","label":"Cổng Nguyễn Lương Bằng","x":370,"y":530,"width":220,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        6,
        'Sơn Trà Beach Pickleball',
        'Số 28 Võ Nguyên Giáp',
        'Sơn Trà',
        'Đà Nẵng',
        '02363888555',
        '06:00:00',
        '22:00:00',
        'Cụm sân Pickleball gần biển Mỹ Khê với gió biển tự nhiên thoáng mát. Mặt sân Acrylic chống trượt độ nảy chuẩn, có phòng tắm tráng miễn phí và khu giải khát.',
        'https://images.pexels.com/photos/34618470/pexels-photo-34618470/free-photo-of-young-man-playing-pickleball-outdoors.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-17","courtId":17,"label":"Sân Biển 1","x":60,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#b45309","kitchenColor":"#d97706"},{"id":"court-item-18","courtId":18,"label":"Sân Biển 2","x":290,"y":80,"width":190,"height":95,"rotation":0,"fillColor":"#b45309","kitchenColor":"#d97706"},{"id":"court-item-19","courtId":19,"label":"Sân Mái Che 3","x":60,"y":220,"width":190,"height":95,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"},{"id":"court-item-20","courtId":20,"label":"Sân Mái Che 4","x":290,"y":220,"width":190,"height":95,"rotation":0,"fillColor":"#1d4ed8","kitchenColor":"#0284c7"}],"decorations":[{"id":"dec-label-7","type":"LABEL","label":"KHU SÂN PICKLEBALL SƠN TRÀ","x":60,"y":36,"width":420,"height":32,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#9a3412"},{"id":"dec-reception-5","type":"RECEPTION","label":"Lễ tân & Quầy nước","x":540,"y":80,"width":180,"height":75,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-5","type":"RESTROOM","label":"Tắm tráng & WC","x":740,"y":80,"width":160,"height":75,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-parking-5","type":"PARKING","label":"Bãi giữ xe miễn phí","x":540,"y":200,"width":360,"height":115,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-walkway-5","type":"WALKWAY","label":"Lối đi hướng biển Mỹ Khê","x":60,"y":360,"width":840,"height":40,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-gate-5","type":"GATE","label":"Cổng Võ Nguyên Giáp","x":380,"y":530,"width":200,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        6,
        'Tây Hồ Sunset Pickleball',
        'Số 12 Quảng An',
        'Tây Hồ',
        'Hà Nội',
        '0243999111',
        '06:00:00',
        '22:00:00',
        'Cụm sân Pickleball phong cách boutique ngay ven Hồ Tây với tầm nhìn hoàng hôn cực đẹp. Sân rộng rãi, ánh sáng chuẩn và tích hợp khu café thư giãn sau trận đấu.',
        'https://images.pexels.com/photos/20519123/pexels-photo-20519123/free-photo-of-balls-and-paddles.jpeg?auto=compress&cs=tinysrgb&w=1200',
        '{"version":1,"canvas":{"width":960,"height":600,"gridSize":20,"backgroundColor":"#f8fafc"},"boundary":{"x":20,"y":20,"width":920,"height":560,"fillColor":"#ffffff","strokeColor":"#cbd5e1"},"courts":[{"id":"court-item-21","courtId":21,"label":"Sân Sunset VIP 1","x":80,"y":100,"width":240,"height":120,"rotation":0,"fillColor":"#6d28d9","kitchenColor":"#7c3aed"},{"id":"court-item-22","courtId":22,"label":"Sân Sunset 2","x":380,"y":100,"width":240,"height":120,"rotation":0,"fillColor":"#0f766e","kitchenColor":"#0d9488"}],"decorations":[{"id":"dec-label-8","type":"LABEL","label":"KHU SÂN VIEW HỒ TÂY","x":80,"y":46,"width":540,"height":34,"rotation":0,"fillColor":"transparent","strokeColor":"transparent","textColor":"#5b21b6"},{"id":"dec-reception-6","type":"RECEPTION","label":"Lễ tân & Café Sunset","x":680,"y":100,"width":220,"height":80,"rotation":0,"fillColor":"#fef3c7","strokeColor":"#d97706","textColor":"#92400e"},{"id":"dec-restroom-6","type":"RESTROOM","label":"WC & Locker","x":680,"y":210,"width":220,"height":70,"rotation":0,"fillColor":"#e0f2fe","strokeColor":"#0284c7","textColor":"#075985"},{"id":"dec-walkway-6","type":"WALKWAY","label":"Lối đi dạo ngắm hoàng hôn","x":80,"y":260,"width":540,"height":40,"rotation":0,"fillColor":"#f1f5f9","strokeColor":"#94a3b8","textColor":"#475569"},{"id":"dec-parking-6","type":"PARKING","label":"Bãi giữ xe Tây Hồ","x":80,"y":340,"width":380,"height":110,"rotation":0,"fillColor":"#e2e8f0","strokeColor":"#64748b","textColor":"#1e293b"},{"id":"dec-gate-6","type":"GATE","label":"Cổng Quảng An","x":540,"y":530,"width":180,"height":34,"rotation":0,"fillColor":"#dcfce7","strokeColor":"#16a34a","textColor":"#166534"}]}',
        'ACTIVE',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    );

-- =============================================================================
-- 4. SEED DATA: COURTS (22 sân Pickleball khớp chính xác courtId trên map_layout)
-- =============================================================================
INSERT INTO courts (facility_id, court_type_id, name, description, surface, price_per_hour, image_url, status, created_at, updated_at)
VALUES
    -- Facility 1: Mỹ Đình Pickleball Club (id 1..4)
    (1, 1, 'Sân Indoor A1', 'Sân trong nhà trần cao 10m, mặt sơn Acrylic 5 lớp êm chân, độ nảy bóng chuẩn thi đấu', 'Acrylic 5 lớp', 180000, 'https://images.pexels.com/photos/32975182/pexels-photo-32975182/free-photo-of-woman-playing-pickleball-in-indoor-court.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (1, 1, 'Sân Indoor A2', 'Sân trong nhà thoáng mát, đèn LED chống chói, không gian khoảng lùi cuối sân rộng rãi', 'Acrylic 5 lớp', 180000, 'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (1, 2, 'Sân Outdoor B1', 'Sân ngoài trời tiêu chuẩn, lưới thi đấu căng chuẩn 34 inch ở giữa, đèn sáng rõ ban đêm', 'Acrylic ngoài trời', 140000, 'https://images.pexels.com/photos/34618470/pexels-photo-34618470/free-photo-of-young-man-playing-pickleball-outdoors.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (1, 4, 'Sân VIP Center', 'Sân trung tâm chuẩn USAPA, mặt sân Acrylic 7 lớp đệm Cushion, có ghế khán giả và bảng điểm', 'Acrylic 7 lớp Cushion', 250000, 'https://images.pexels.com/photos/29439346/pexels-photo-29439346/free-photo-of-woman-playing-pickleball-in-hanoi-vietnam.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Facility 2: Cầu Giấy Pickleball Arena (id 5..8)
    (2, 3, 'Sân Mái Che C1', 'Sân có mái che chống nắng mưa, vạch kẻ sắc nét, khoảng cách giữa các sân rộng an toàn', 'Acrylic 5 lớp', 160000, 'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 3, 'Sân Mái Che C2', 'Sân có mái che thoáng gió, phù hợp đánh đôi 4 người và các buổi social game cuối tuần', 'Acrylic 5 lớp', 160000, 'https://images.pexels.com/photos/20519123/pexels-photo-20519123/free-photo-of-balls-and-paddles.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 3, 'Sân Mái Che C3', 'Sân gần quầy lễ tân, ánh sáng đồng đều không bóng đổ, mặt sân bám giày tốt', 'Acrylic 5 lớp', 160000, 'https://images.pexels.com/photos/32975182/pexels-photo-32975182/free-photo-of-woman-playing-pickleball-in-indoor-court.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 3, 'Sân Mái Che C4', 'Đang bảo trì sơn lại lớp phủ chống trượt và thay mới trụ lưới tiêu chuẩn', 'Acrylic 5 lớp', 160000, 'https://images.pexels.com/photos/35775691/pexels-photo-35775691/free-photo-of-woman-playing-pickleball-at-night-in-scottsdale.jpeg?auto=compress&cs=tinysrgb&w=1200', 'MAINTENANCE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Facility 3: Thảo Điền Pickleball Hub (id 9..12)
    (3, 4, 'Sân Pro 01', 'Sân thi đấu chuẩn PPA/USAPA, có hàng rào lưới bao quanh riêng biệt, mặt đệm giảm chấn đầu gối', 'Acrylic 7 lớp Cushion', 260000, 'https://images.pexels.com/photos/35775691/pexels-photo-35775691/free-photo-of-woman-playing-pickleball-at-night-in-scottsdale.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 4, 'Sân Pro 02', 'Sân thi đấu chuyên nghiệp dành cho giải đấu câu lạc bộ và các trận giao hữu trình độ cao', 'Acrylic 7 lớp Cushion', 260000, 'https://images.pexels.com/photos/29439346/pexels-photo-29439346/free-photo-of-woman-playing-pickleball-in-hanoi-vietnam.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 2, 'Sân Outdoor 03', 'Sân ngoài trời nhiều cây xanh xung quanh, có mái che nhỏ cho khu vực ghế ngồi chờ', 'Acrylic ngoài trời', 170000, 'https://images.pexels.com/photos/34618470/pexels-photo-34618470/free-photo-of-young-man-playing-pickleball-outdoors.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (3, 2, 'Sân Outdoor 04', 'Sân ngoài trời mặt xanh dương - xanh lá tương phản cao giúp dễ quan sát bóng', 'Acrylic ngoài trời', 170000, 'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Facility 4: Quận 7 Riverside Pickleball (id 13..16)
    (4, 2, 'Sân Ven Sông 1', 'Sân hướng sông gió mát quanh năm, đèn LED cao áp chuẩn chơi tối từ 17h đến 22h', 'Acrylic ngoài trời', 160000, 'https://images.pexels.com/photos/34618470/pexels-photo-34618470/free-photo-of-young-man-playing-pickleball-outdoors.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 2, 'Sân Ven Sông 2', 'Sân ngoài trời rộng thoáng, vạch kitchen rõ nét, có sẵn ghế băng và thùng đá uống nước', 'Acrylic ngoài trời', 160000, 'https://images.pexels.com/photos/20519123/pexels-photo-20519123/free-photo-of-balls-and-paddles.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 1, 'Sân Indoor VIP 1', 'Sân trong nhà có điều hòa mát mẻ, cách âm tốt, thích hợp chơi vào khung giờ trưa nắng', 'Acrylic 7 lớp Cushion', 220000, 'https://images.pexels.com/photos/32975182/pexels-photo-32975182/free-photo-of-woman-playing-pickleball-in-indoor-court.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (4, 1, 'Sân Indoor VIP 2', 'Sân trong nhà tiêu chuẩn cao, có camera ghi hình trận đấu hỗ trợ xem lại kỹ thuật', 'Acrylic 7 lớp Cushion', 220000, 'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Facility 5: Sơn Trà Beach Pickleball (id 17..20)
    (5, 2, 'Sân Biển 1', 'Sân ngoài trời tông màu đất nện nổi bật, mặt sân thoát nước nhanh sau mưa', 'Acrylic chống trượt', 130000, 'https://images.pexels.com/photos/34618470/pexels-photo-34618470/free-photo-of-young-man-playing-pickleball-outdoors.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 2, 'Sân Biển 2', 'Sân ngoài trời thoáng gió biển, phù hợp cho cả người mới tập và nhóm du lịch', 'Acrylic chống trượt', 130000, 'https://images.pexels.com/photos/20519123/pexels-photo-20519123/free-photo-of-balls-and-paddles.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 3, 'Sân Mái Che 3', 'Sân có mái che cách nhiệt tốt, lưới ngăn riêng giữa các sân hạn chế bóng bay sang sân bên', 'Acrylic 5 lớp', 150000, 'https://images.pexels.com/photos/32975182/pexels-photo-32975182/free-photo-of-woman-playing-pickleball-in-indoor-court.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 3, 'Sân Mái Che 4', 'Sân có mái che hiện đại, đèn chiếu sáng tiêu chuẩn, có sẵn dịch vụ cho thuê vợt và bóng', 'Acrylic 5 lớp', 150000, 'https://images.pexels.com/photos/35775691/pexels-photo-35775691/free-photo-of-woman-playing-pickleball-at-night-in-scottsdale.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Facility 6: Tây Hồ Sunset Pickleball (id 21..22)
    (6, 4, 'Sân Sunset VIP 1', 'Sân VIP view trực diện Hồ Tây, mặt sân giảm chấn cao cấp, lý tưởng cho khung giờ hoàng hôn', 'Acrylic 7 lớp Cushion', 240000, 'https://images.pexels.com/photos/29439346/pexels-photo-29439346/free-photo-of-woman-playing-pickleball-in-hanoi-vietnam.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (6, 3, 'Sân Sunset 2', 'Sân có mái che thanh lịch, không gian yên tĩnh, liền kề khu vực quầy café thư giãn', 'Acrylic 5 lớp', 190000, 'https://images.pexels.com/photos/17299530/pexels-photo-17299530/free-photo-of-ping-pong-paddle-and-ball-next-to-net.jpeg?auto=compress&cs=tinysrgb&w=1200', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- =============================================================================
-- 5. SEED DATA: BOOKINGS (Khớp Enum BookingStatus: PENDING, APPROVED, REJECTED, CANCELLED, EXPIRED)
-- =============================================================================
INSERT INTO bookings (user_id, court_id, booking_date, start_time, end_time, total_price, status, note, decision_note, created_at, updated_at)
VALUES
    -- Các đơn đã hoàn thành (quá khứ so với 2026-12-11, trạng thái APPROVED)
    (4, 1, '2026-12-08', '18:00:00', '20:00:00', 360000, 'APPROVED', 'Đánh đôi 4 người, thuê thêm 2 vợt carbon', 'Đã thanh toán và xác nhận giữ sân', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 4, '2026-12-09', '17:00:00', '19:00:00', 500000, 'APPROVED', 'Giao lưu CLB Pickleball Mỹ Đình', 'Đã xác nhận', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 9, '2026-12-10', '19:00:00', '21:00:00', 520000, 'APPROVED', 'Tập luyện chuẩn bị giải phong trào', 'Đã thanh toán VNPay', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 17, '2026-12-10', '07:00:00', '09:00:00', 260000, 'APPROVED', 'Đánh sáng sớm mát mẻ', 'Đã xác nhận', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Các đơn sắp tới: APPROVED
    (4, 1, '2026-12-12', '18:00:00', '20:00:00', 360000, 'APPROVED', 'Đặt lịch cố định cuối tuần, mượn thêm 3 quả bóng Franklin X-40', 'Đã xác nhận giữ sân', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (5, 5, '2026-12-12', '08:00:00', '10:00:00', 320000, 'APPROVED', 'Nhóm công ty 6 người đánh xoay vòng', 'Đã thanh toán', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 13, '2026-12-13', '17:00:00', '19:00:00', 320000, 'APPROVED', 'Đánh đôi nam nữ ven sông', 'Đã xác nhận giữ sân', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 21, '2026-12-14', '16:00:00', '18:00:00', 480000, 'APPROVED', 'Chơi khung giờ ngắm hoàng hôn Hồ Tây', 'Đã thanh toán', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Các đơn đang chờ thanh toán / duyệt: PENDING
    (4, 2, '2026-12-15', '19:00:00', '21:00:00', 360000, 'PENDING', 'Đặt khung giờ tối sau giờ làm', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 10, '2026-12-15', '18:00:00', '20:00:00', 520000, 'PENDING', 'Thi đấu giao hữu 2 đội', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (9, 15, '2026-12-16', '12:00:00', '14:00:00', 440000, 'PENDING', 'Đặt sân trong nhà điều hòa buổi trưa', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),

    -- Các đơn đã hủy / hết hạn / từ chối
    (5, 3, '2026-12-16', '07:00:00', '09:00:00', 280000, 'CANCELLED', 'Đặt tập kỹ thuật dink buổi sáng', 'Khách hủy do có lịch công tác đột xuất', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (7, 6, '2026-12-14', '19:00:00', '21:00:00', 320000, 'EXPIRED', 'Đặt sân tối Chủ nhật', 'Hết thời gian giữ chỗ thanh toán', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (8, 19, '2026-12-17', '17:00:00', '19:00:00', 300000, 'REJECTED', 'Đặt sân tổ chức mini tournament', 'Sân đã được giữ cho lịch bảo trì định kỳ', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
