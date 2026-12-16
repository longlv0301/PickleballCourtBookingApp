# **Hệ thống quản lý sân Pickleball**

Tài liệu dự án · Mock Project · Nhóm 3 người (2 backend, 1 frontend) · Spring Boot \+ React

## **1\. Giới thiệu**

### **1.1 Tổng quan**

Hệ thống web quản lý sân pickleball:

* Khách có thể duyệt và tìm kiếm các sân.  
* Người dùng có thể đăng ký/đăng nhập để đặt sân, thanh toán trực tuyến và hủy đơn đang chờ thanh toán.  
* Chủ sân quản lý cơ sở và các sân (trong khu vực của mình), theo dõi danh sách và lịch sử đặt sân. Hệ thống tự động xác nhận đơn đặt sân khi người chơi thanh toán thành công trong vòng 10 phút (trạng thái: `PENDING` → `APPROVED`; người đặt có thể hủy khi còn `PENDING` → `CANCELLED`; quá 10 phút chưa thanh toán hệ thống tự chuyển `EXPIRED`; chi tiết ở mục 4).  
* Admin quản lý tài khoản: xem danh sách user, khóa/mở khóa, tạo hoặc cấp role OWNER, tìm kiếm và lọc theo role  
* Hệ thống sẽ kiểm tra sự trùng lặp thời gian khi thực hiện đặt sân.

Phần backend sử dụng Spring Boot (Java), phần frontend sử dụng React; cơ sở dữ liệu gồm 5 bảng: users (người dùng), facilities (cơ sở), court\_types (loại sân), courts (sân) và bookings (đơn đặt sân).

### **1.2 Mục đích**

Tài liệu này mô tả Hệ thống quản lý sân Pickleball với bốn vai trò (Guest, User, Owner, Admin; trong đó Guest là người chưa đăng nhập, không phải role lưu trong database): phạm vi nghiệp vụ, yêu cầu chức năng, kiến trúc, cơ sở dữ liệu, REST API, thiết kế frontend và quy trình làm việc nhóm. Đây là tài liệu tham chiếu chung cho cả nhóm.

### **1.3 Bài toán**

Người chơi không biết sân nào, khung giờ nào còn trống nên phải gọi điện hoặc nhắn tin cho chủ sân để đặt. Mỗi chủ sân có thể sở hữu nhiều cơ sở (cụm sân) và theo dõi lịch đặt thủ công, dẫn đến đặt trùng, thất thoát doanh thu và không có lịch sử rõ ràng. Nền tảng cần một nơi chung để người chơi tìm sân của nhiều chủ sân, để mỗi chủ sân tự quản lý cơ sở của mình, và để quản trị viên quản lý tài khoản người dùng.

### **1.4 Mục tiêu**

* Cho phép người chơi xem sân và đặt khung giờ trực tuyến.  
* Cho phép chủ sân (Owner) quản lý cơ sở, sân, giá và theo dõi lịch đặt, thống kê thuộc cơ sở của mình; hệ thống tự động xác nhận booking khi người chơi thanh toán thành công qua cổng thanh toán.  
* Cho phép quản trị viên (Admin) quản lý tài khoản: tạo chủ sân, đổi role, khóa/mở khóa.  
* Tự động ngăn đặt trùng giờ và ngăn chủ sân thao tác trên dữ liệu của chủ sân khác.  
* Đáp ứng đầy đủ yêu cầu bắt buộc của mock project: xác thực, CRUD chính, danh sách \+ trang chi tiết, search \+ filter/sort, phân quyền, validation cả hai phía, các trạng thái loading/empty/error/success và quy trình Git đúng chuẩn.

### **1.5 Phạm vi**

**Trong phạm vi:** quản lý tài khoản, quản lý cơ sở và sân, xem sân, đặt sân có kiểm tra trùng giờ, thanh toán online qua cổng thanh toán (môi trường sandbox) và tự động xác nhận booking.

**Ngoài phạm vi (có thể làm điểm cộng):** thông báo realtime, đăng ký chủ sân tự động có kiểm duyệt, ứng dụng mobile. Danh sách điểm cộng đầy đủ (bản đồ, đề xuất sân, đánh giá sân, hot pick, ...) được gom một chỗ ở mục 16\.

## **2\. Các vai trò và phân quyền**

| Vai trò | Mô tả | Quyền hạn chính |
| :---- | :---- | :---- |
| Guest | Chưa đăng nhập | Xem danh sách và chi tiết sân, cơ sở, search/filter/sort, xem lịch trống, đăng ký, đăng nhập |
| User (Người chơi) | Người chơi đã đăng ký | Mọi quyền của Guest, cộng thêm: tạo booking, thanh toán booking, xem và hủy booking đang PENDING của mình, sửa hồ sơ |
| Owner (Chủ sân) | Chủ một hoặc nhiều cơ sở, do Admin cấp | Mọi quyền của User, cộng thêm: CRUD cơ sở và sân của mình, xem danh sách và lịch sử booking thuộc sân của mình (chỉ xem), xem thống kê của mình |
| Admin (Quản trị) | Quản trị nền tảng | Mọi quyền của User, cộng thêm: quản lý tài khoản (xem, tìm kiếm, tạo Owner, đổi role, khóa/mở khóa). Không thao tác trên cơ sở, sân hay booking của Owner |

Trong database chỉ có 3 role: USER, OWNER, ADMIN. Guest là người chưa đăng nhập, không phải role được lưu.

**Ma trận chức năng**

| Chức năng | Guest | User | Owner | Admin |
| :---- | :---- | :---- | :---- | :---- |
| Xem, tìm kiếm, lọc sân | ✓ | ✓ | ✓ | ✓ |
| Đặt, thanh toán, xem, hủy (khi PENDING) booking của mình | — | ✓ | ✓ | ✓ |
| Xem danh sách & lịch sử booking | — | Của mình | Của mình; thêm booking theo sân của mình (chỉ xem) | Của mình |
| CRUD cơ sở và sân | — | — | Chỉ của mình | — |
| Quản lý tài khoản | — | — | — | ✓ |
| Thống kê | — | — | Của mình | Tổng quan (tùy chọn) |

## **3\. Yêu cầu chức năng**

### **3.1 Xác thực và tài khoản**

* FR-A1: Guest đăng ký bằng họ tên, email, số điện thoại và mật khẩu. Email phải là duy nhất (email được cắt khoảng trắng và chuẩn hóa chữ thường trước khi lưu). Tài khoản tạo qua đăng ký luôn có role USER.  
* FR-A2: Người dùng đăng nhập bằng email và mật khẩu, nhận về JWT. Sai thông tin đăng nhập trả 401 với thông báo chung, không cho biết email có tồn tại hay không. Tài khoản bị khóa (LOCKED) không đăng nhập được (trả 403, mã ACCOUNT\_LOCKED).  
* FR-A3: Người dùng đăng xuất (client xóa token).  
* FR-A4: Mật khẩu được lưu dưới dạng hash BCrypt, không bao giờ lưu plain text.  
* FR-A5: Người dùng đã đăng nhập xem và cập nhật hồ sơ của mình; chỉ được sửa họ tên và số điện thoại. Email, role, status không sửa qua chức năng này.  
* FR-A6: Sau khi đăng nhập, frontend chuyển hướng theo role: USER về trang chủ, OWNER về trang quản lý booking, ADMIN về trang quản lý tài khoản. Ngoại lệ: khi Guest bị chuyển sang trang đăng nhập từ một trang cụ thể (ví dụ bấm Đặt sân ở trang chi tiết sân), sau khi đăng nhập quay lại đúng trang đó.  
* FR-A7: Người dùng đổi mật khẩu bằng mật khẩu cũ và mật khẩu mới (tối thiểu 6 ký tự). Chức năng quên mật khẩu nằm ngoài phạm vi.

### **3.2 Cơ sở và sân (Court)**

* FR-C1: Ai cũng xem được danh sách sân thuộc cơ sở ACTIVE có phân trang. Danh sách gồm sân ACTIVE và sân MAINTENANCE (kèm trường status); sân thuộc cơ sở INACTIVE bị ẩn.  
* FR-C2: Tìm kiếm theo từ khóa (tên sân, tên cơ sở hoặc địa chỉ).  
* FR-C3: Lọc theo loại sân, quận/huyện (chọn từ danh sách quận do API trả về), cơ sở và khoảng giá.  
* FR-C4: Sắp xếp theo giá (tăng/giảm) và theo tên.  
* FR-C5: Ai cũng mở được trang chi tiết sân (mô tả, mặt sân, giá, ảnh, thông tin cơ sở: tên, địa chỉ, số điện thoại).  
* FR-C6: Ai cũng xem được các khung giờ đã đặt của một sân trong một ngày.  
* FR-C7 (Owner): Tạo, xem, sửa, xóa cơ sở của mình (tên, địa chỉ, quận/huyện, số điện thoại, mô tả, trạng thái ACTIVE/INACTIVE).  
* FR-C8 (Owner): Tạo, xem, sửa, xóa sân thuộc cơ sở của mình; đặt trạng thái ACTIVE hoặc MAINTENANCE. Việc chuyển sân sang MAINTENANCE hoặc cơ sở sang INACTIVE chỉ chặn đặt mới (BR-19).  
* FR-C9: Loại sân (court\_types) là dữ liệu cố định được seed sẵn, ứng dụng chỉ đọc. CRUD loại sân cho Admin là phần mở rộng tùy chọn.

### **3.3 Đặt sân (Booking)**

* FR-B1: User chọn sân, ngày, giờ bắt đầu, giờ kết thúc rồi gửi booking. Sau khi gửi, hệ thống hiển thị thông báo yêu cầu thanh toán kèm đồng hồ đếm ngược 10 phút. 
* FR-B2: Hệ thống từ chối booking nếu khung giờ trùng với booking PENDING (còn trong thời hạn thanh toán) hoặc APPROVED khác trên cùng sân và cùng ngày.
* FR-B3: Hệ thống tính tổng tiền bằng giá theo giờ nhân với số giờ.  
* FR-B4: Booking mới có trạng thái PENDING (chờ thanh toán) trong tối đa 10 phút kể từ lúc gửi (không vượt quá giờ bắt đầu chơi). Trong thời gian này, khung giờ được giữ chỗ cho user đó và không thể được đặt bởi người khác.
* FR-B5: User xem lịch sử đặt sân của mình (mọi trạng thái, gồm cả booking đã qua giờ), lọc theo trạng thái và khoảng ngày, sắp xếp mới nhất trước. Trạng thái gồm PENDING, APPROVED, CANCELLED (user hủy khi còn PENDING hoặc hệ thống hủy khi user bị khóa), EXPIRED (tự động hết hạn do quá hạn thanh toán). 
* FR-B6: Khi booking còn PENDING và chưa hết hạn, user có thể thanh toán qua cổng thanh toán để chuyển sang APPROVED, hoặc tự hủy (CANCELLED) để giải phóng khung giờ ngay. Khi đã APPROVED, không ai được hủy booking.
* FR-B7 (Owner): Xem các booking thuộc sân của cơ sở mình, lọc theo trạng thái, cơ sở, sân và ngày.  
* FR-B8: Hệ thống tự động xử lý trạng thái booking, Owner không duyệt hay từ chối thủ công:
  * Nếu user thanh toán thành công qua cổng thanh toán trước khi hết hạn: webhook/callback xác thực hợp lệ, booking tự động chuyển sang APPROVED, sân được đặt thành công.
  * Nếu quá hạn mà user chưa thanh toán: booking tự động chuyển sang EXPIRED, khung giờ trở lại trạng thái trống và có thể được đặt lại.
* FR-B9: User xem chi tiết một booking của mình (sân, cơ sở, địa chỉ, ngày giờ, tổng tiền, trạng thái, ghi chú, hạn thanh toán hoặc thời điểm/mã giao dịch thanh toán nếu có). Chi tiết hiển thị dạng modal hoặc drawer ngay trong trang My Bookings, không thêm route mới.  
* FR-B10 (Owner): Owner xem lịch sử đặt sân của từng sân thuộc cơ sở mình. Danh sách gồm mọi trạng thái, lọc theo trạng thái và khoảng ngày, sắp xếp theo ngày. Mỗi dòng hiển thị người đặt (họ tên, SĐT), khung giờ, tổng tiền, trạng thái.  

### **3.4 Quản lý tài khoản (Admin)**

* FR-U1: Xem danh sách tài khoản có tìm kiếm (tên, email), lọc theo role và trạng thái, phân trang.  
* FR-U2: Tạo tài khoản OWNER (hoặc USER) với mật khẩu khởi tạo.  
* FR-U3: Đổi role giữa USER và OWNER. Không đổi OWNER sang USER khi Owner còn dữ liệu đang hoạt động (BR-20).  
* FR-U4: Khóa hoặc mở khóa tài khoản (hệ quả với booking theo BR14).  
* FR-U5: Admin không thể khóa hoặc đổi role của chính mình.

### **3.5 Dashboard (tùy chọn)**

* FR-D1 (Owner): Số lượt booking theo ngày và doanh thu theo sân/cơ sở của mình trong khoảng thời gian chọn (tham số fromDate, toDate). Doanh thu chỉ tính booking APPROVED.  
* FR-D2 (Admin): Số tài khoản theo role và trạng thái.

### **3.6 Yêu cầu phi chức năng**

* Giao diện responsive cho desktop và mobile.  
* Mọi trang hiển thị đủ các trạng thái loading, empty, error, success.  
* Cấu hình nhạy cảm (mật khẩu DB, JWT secret) nằm trong biến môi trường, không commit lên Git.  
* API tuân theo chuẩn REST với HTTP method và status code đúng.  
* Người khác clone repository và chạy được dự án chỉ bằng README.  
* Có kiểm thử tự động cho các quy tắc quan trọng (xem mục 5.2).

## **4\. Quy tắc nghiệp vụ**

Các giá trị dưới đây là đề xuất, nhóm có thể điều chỉnh.

* BR1: Giờ mở cửa 06:00–22:00. Booking phải nằm trong khoảng này.
* BR2: Đặt theo block 1 giờ (bắt đầu và kết thúc đúng giờ chẵn). Tối thiểu 1 giờ, tối đa 3 giờ mỗi booking.
* BR3: Ngày đặt không được ở quá khứ; nếu là hôm nay thì giờ bắt đầu phải ở tương lai (theo múi giờ của BR-22).
* BR4: Giờ kết thúc phải sau giờ bắt đầu.
* BR5: Hai booking cùng sân, cùng ngày không được chồng lấn khi trạng thái là PENDING (còn trong thời hạn thanh toán) hoặc APPROVED. Booking EXPIRED và CANCELLED giải phóng khung giờ ngay khi chuyển trạng thái.
* BR6: Chỉ sân ACTIVE thuộc cơ sở ACTIVE mới đặt được. Sân MAINTENANCE (của cơ sở ACTIVE) vẫn hiển thị nhưng không đặt được; sân của cơ sở INACTIVE bị ẩn khỏi danh sách công khai.
* BR7: User chỉ xem, thanh toán và hủy (khi còn PENDING và chưa hết hạn) booking của chính mình. Booking đã APPROVED không thể hủy, nên không có quy tắc hoàn tiền trong hệ thống.
* BR8: Booking chuyển PENDING → APPROVED chỉ khi chủ booking thanh toán thành công trước thời điểm expires_at. Owner và Admin không duyệt hay từ chối booking.
* BR9: Tổng tiền do backend tính và lưu vào booking lúc tạo, nên việc đổi giá sau này không ảnh hưởng booking cũ.
* BR10: Owner chỉ thao tác trên cơ sở, sân và booking thuộc cơ sở của mình. Vi phạm trả về 403.
* BR11: Không xóa cơ sở hoặc sân đã có booking (trả 409); thay vào đó chuyển sang INACTIVE hoặc MAINTENANCE. Phạm vi chính xác của quy tắc này nêu ở BR-24.
* BR12: Đăng ký công khai chỉ tạo role USER. Tài khoản OWNER do Admin tạo hoặc nâng role.
* BR13: Tài khoản LOCKED không đăng nhập được và token cũ cũng ngừng hiệu lực (trạng thái được kiểm tra ở mỗi request, xem BR-25). Admin không được khóa hoặc đổi role của chính mình.
* BR14: Khóa Owner thì cơ sở của họ bị ẩn khỏi danh sách công khai, booking hiện có giữ nguyên (booking PENDING tự chuyển EXPIRED theo BR-17). Khóa User thì booking PENDING của họ chuyển CANCELLED (hủy bởi hệ thống), booking APPROVED giữ nguyên.
* BR15: Booking không bị xóa khỏi hệ thống. CANCELLED và EXPIRED vẫn được giữ trong lịch sử.
* BR16: Owner chỉ xem được lịch sử của sân thuộc cơ sở mình (sai thì trả 403). User chỉ xem lịch sử booking của chính mình.
* BR17: Khi tạo, booking PENDING có expires_at = min(created_at + 10 phút, thời điểm bắt đầu booking) (hằng số 10 phút cấu hình được, tính bằng Clock bean) để đảm bảo không thể thanh toán sau khi đã qua giờ bắt đầu.
  * Job chạy định kỳ (ví dụ 30 giây đến 1 phút một lần) chuyển PENDING quá hạn sang EXPIRED và giải phóng khung giờ.
  * Không chỉ dựa vào job: mọi truy vấn kiểm tra trùng giờ và mọi yêu cầu thanh toán/hủy đều coi booking có now ≥ expires_at là đã hết hạn. Thanh toán booking hết hạn trả 409, mã BOOKING_EXPIRED.
  * Booking APPROVED đã qua giờ không cần trạng thái mới; frontend hiển thị Đã hoàn thành dựa trên ngày giờ.
* BR18 (bỏ): Sau khi APPROVED, không ai (User, Owner, Admin) được hủy booking. Cột decision_note và ghi chú lý do từ chối/hủy không còn được dùng.
* BR19: Chuyển sân sang MAINTENANCE hoặc cơ sở sang INACTIVE chỉ chặn đặt mới; booking đã có giữ nguyên, booking PENDING còn hạn vẫn thanh toán được. Vì Owner không hủy được booking APPROVED, giao diện Owner cảnh báo số booking sắp tới bị ảnh hưởng và Owner tự liên hệ người đặt ngoài hệ thống.
* BR20: Không đổi role OWNER sang USER khi Owner còn cơ sở ACTIVE hoặc booking PENDING/APPROVED sắp tới thuộc sân của họ (trả 409, mã OWNER_HAS_ACTIVE_DATA).
* BR21: Owner không được đặt sân thuộc cơ sở của chính mình (403). Mỗi User tối đa 2 booking PENDING cùng lúc (trả 409, mã TOO_MANY_PENDING). Vì PENDING nay giữ chỗ thật, nên nên giảm từ 5; con số do nhóm chọn.
* BR22: Toàn hệ thống dùng múi giờ Asia/Ho_Chi_Minh (cấu hình Jackson, Hibernate và JVM). Mọi chỗ lấy thời gian hiện tại, gồm cả tính expires_at, đều đi qua một Clock bean để kiểm thử được.
* BR23: Kiểm tra trùng giờ bắt buộc chạy sau khi khóa pessimistic dòng court (hoặc dùng ràng buộc loại trừ trên PostgreSQL); phải có test hai request đồng thời, kỳ vọng một thành công, một trả 409. Thanh toán phải khóa dòng booking và kiểm tra status = PENDING và now < expires_at trong cùng transaction, để thanh toán và job hết hạn chạy đồng thời thì chỉ một bên thắng; cần test cho tình huống này.
* BR24: Không xóa cơ sở hoặc sân đã có bất kỳ booking nào, kể cả CANCELLED, EXPIRED (trả 409, mã HAS_BOOKINGS). Không xóa cơ sở còn sân. Nếu muốn xóa mềm, có thể bổ sung trạng thái ARCHIVED cho cơ sở và sân (nhóm quyết định; mặc định là xóa thật có chặn).
* BR25: Role và status của người dùng luôn được đọc từ database ở mỗi request, không tin claim trong token. Frontend gọi GET /users/me khi mở app để làm mới user và role.
* BR26: Thanh toán booking bằng chuyển khoản MB/VietQR, backend xác minh qua SePay API v2 Production trước khi tự xác nhận.
  * Endpoint tạo thanh toán trả về URL chuyển hướng sang cổng thanh toán với thời hạn khớp expires_at; số tiền thanh toán bằng đúng total_price của booking (BR9).
  * Khi cổng thanh toán gọi webhook/IPN xác nhận kết quả, backend bắt buộc xác thực chữ ký (signature/HMAC), kiểm tra số tiền, khóa dòng booking và kiểm tra status = PENDING, now < expires_at trong cùng transaction; nếu hợp lệ thì lưu mã giao dịch (payment_ref), paid_at và chuyển booking sang APPROVED.
  * Xử lý webhook phải idempotent: cổng thanh toán gửi lặp cùng mã giao dịch không tạo giao dịch thứ hai và không đổi kết quả.
  * Thanh toán thất bại hoặc bị hủy trên cổng thanh toán thì booking vẫn PENDING đến khi hết hạn (user có thể thử thanh toán lại hoặc tự hủy theo BR7).


**Vòng đời trạng thái booking**

| Từ | Sang | Do ai thực hiện |
| :---- | :---- | :---- |
| (mới) | PENDING | User tạo booking |
| PENDING | APPROVED | Hệ thống, sau khi webhook cổng thanh toán xác nhận thành công trước expires_at (BR8, BR26) |
| PENDING | EXPIRED | Hệ thống, khi quá hạn (now ≥ expires_at) mà User chưa thanh toán (BR17) |
| PENDING | CANCELLED | User tự hủy trước expires_at (BR7) |
| PENDING | CANCELLED | Hệ thống, khi User bị khóa (BR14) |

Enum BookingStatus gồm PENDING, APPROVED, CANCELLED, EXPIRED. EXPIRED và CANCELLED đều giải phóng khung giờ. APPROVED là trạng thái cuối: không ai được hủy (BR-18 đã bỏ), và booking đã qua giờ vẫn là APPROVED, frontend hiển thị Đã hoàn thành dựa trên ngày giờ. 

## **5\. Kiến trúc hệ thống**

\[ React SPA (Vite) \]  \--HTTPS/JSON--\>  \[ Spring Boot REST API \]  \--JPA--\>  \[ PostgreSQL \]  
   Router, Axios,                        Controller → Service → Repository  
   Formik \+ Yup                          Spring Security \+ JWT \+ kiểm tra quyền sở hữu

### **5.1 Công nghệ sử dụng**

| Tầng | Công nghệ |
| :---- | :---- |
| Frontend | React, Vite, React Router, Axios, Formik \+ Yup, Bootstrap hoặc Tailwind, date picker, thư viện toast |
| Backend | Java 17+, Spring Boot 3, Spring Web, Spring Data JPA (Hibernate), Spring Security \+ JWT, Bean Validation, Lombok, springdoc-openapi (Swagger UI), Maven, JUnit 5 \+ MockMvc (H2 hoặc Testcontainers), Flyway (hoặc ddl-auto chỉ dùng khi phát triển, chọn một cách quản lý schema) |
| Database | PostgreSQL |
| Công cụ | Git \+ GitHub, Postman hoặc Swagger UI (có thể kèm Postman collection), Figma hoặc Excalidraw để vẽ wireframe |
| Deploy (điểm cộng) | Frontend trên Vercel; backend \+ database trên Render hoặc Railway (Dockerfile cho backend) |

### **5.2 Kiểm thử**

Dùng JUnit 5 và MockMvc (với H2 hoặc Testcontainers). Các test bắt buộc:

* Trùng giờ booking (kể cả trường hợp chạm đầu mút, ví dụ 18:00 đến 20:00 và 20:00 đến 22:00 không trùng).  
* Hai request đặt cùng khung giờ chạy đồng thời: một thành công, một trả 409 (BR23).  
* Owner A truy cập cơ sở, sân, booking, lịch sử sân của Owner B: kỳ vọng 403\.  
* Token của tài khoản bị khóa bị từ chối ngay (BR13, BR25).  
* Hủy booking PENDING của chính mình thành công (giải phóng slot ngay); hủy booking APPROVED hoặc đã hết hạn bị từ chối (409); hủy/thanh toán booking của người khác bị từ chối (403).  
* Job hết hạn PENDING theo expires\_at (BR17 với Clock bean); webhook thanh toán (xác thực chữ ký, idempotent, quá hạn trả 409 BOOKING\_EXPIRED, và race condition giữa webhook thanh toán và job hết hạn theo BR23).  
* Validation ở các endpoint chính.

Test quyền sở hữu được viết ngay trong các giai đoạn 2 đến 4 (mục 14), không dồn vào cuối.

## **6\. Thiết kế cơ sở dữ liệu**

Hệ thống có 5 bảng: users, facilities, court\_types, courts, bookings.

### **6.1 Các bảng**

**users**

| Cột | Kiểu | Ràng buộc |
| :---- | :---- | :---- |
| id | BIGINT | PK, auto increment |
| full\_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(150) | NOT NULL, UNIQUE (lưu chữ thường) |
| password\_hash | VARCHAR(255) | NOT NULL |
| phone | VARCHAR(20) |  |
| role | VARCHAR(20) | NOT NULL, USER / OWNER / ADMIN |
| status | VARCHAR(20) | NOT NULL, ACTIVE hoặc LOCKED, mặc định ACTIVE |
| created\_at | DATETIME | NOT NULL, mặc định now |
| updated\_at | DATETIME | NOT NULL, mặc định now |

**facilities** (cơ sở / cụm sân thuộc một Owner)

| Cột | Kiểu | Ràng buộc |
| :---- | :---- | :---- |
| id | BIGINT | PK, auto increment |
| owner\_id | BIGINT | FK → users.id, NOT NULL (user có role OWNER) |
| name | VARCHAR(150) | NOT NULL |
| address | VARCHAR(255) | NOT NULL |
| district | VARCHAR(100) | NOT NULL (chọn từ danh sách quận, không gõ tự do) |
| city | VARCHAR(100) |  |
| phone | VARCHAR(20) |  |
| description | TEXT |  |
| image\_url | VARCHAR(255) |  |
| status | VARCHAR(20) | NOT NULL, ACTIVE hoặc INACTIVE |
| created\_at | DATETIME | NOT NULL, mặc định now |
| updated\_at | DATETIME | NOT NULL, mặc định now |

**court\_types**

| Cột | Kiểu | Ràng buộc |
| :---- | :---- | :---- |
| id | BIGINT | PK, auto increment |
| name | VARCHAR(100) | NOT NULL, UNIQUE (ví dụ Indoor, Outdoor, Premium) |
| description | VARCHAR(255) |  |

**courts**

| Cột | Kiểu | Ràng buộc |
| :---- | :---- | :---- |
| id | BIGINT | PK, auto increment |
| facility\_id | BIGINT | FK → facilities.id, NOT NULL |
| court\_type\_id | BIGINT | FK → court\_types.id, NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| description | TEXT |  |
| surface | VARCHAR(50) |  |
| price\_per\_hour | DECIMAL(10,0) | NOT NULL, lớn hơn 0 |
| image\_url | VARCHAR(255) |  |
| status | VARCHAR(20) | NOT NULL, ACTIVE hoặc MAINTENANCE |
| created\_at | DATETIME | NOT NULL, mặc định now |
| updated\_at | DATETIME | NOT NULL, mặc định now |

**bookings**

| Cột | Kiểu | Ràng buộc |
| :---- | :---- | :---- |
| id | BIGINT | PK, auto increment |
| user\_id | BIGINT | FK → users.id, NOT NULL (người đặt) |
| court\_id | BIGINT | FK → courts.id, NOT NULL |
| booking\_date | DATE | NOT NULL |
| start\_time | TIME | NOT NULL |
| end\_time | TIME | NOT NULL, CHECK end\_time \> start\_time |
| total\_price | DECIMAL(10,0) | NOT NULL |
| status | VARCHAR(20) | NOT NULL, PENDING / APPROVED / CANCELLED / EXPIRED |
| note | VARCHAR(255) |  |
| expires\_at | DATETIME | NOT NULL |
| paid\_at | DATETIME | NULL |
| payment\_ref  | VARCHAR(100) | NULL, UNIQUE |
| created\_at | DATETIME | NOT NULL, mặc định now |
| updated\_at | DATETIME | NOT NULL, mặc định now (thời điểm đổi trạng thái gần nhất) |

Địa chỉ nằm ở facilities, không lặp lại ở courts. Chủ của một booking được suy ra qua chuỗi booking → court → facility → owner, nên không cần cột owner\_id thừa trong bookings.

Ghi chú thiết kế:

* Mọi khóa ngoại dùng ON DELETE RESTRICT, khớp BR11 và BR24.  
* Email được cắt khoảng trắng và chuyển chữ thường trước khi lưu vì PostgreSQL phân biệt hoa thường.  
* image\_url chỉ nhập URL ảnh; thiếu thì dùng ảnh mặc định. Tải ảnh lên là điểm cộng.  
* Danh sách quận lấy qua GET /facilities/districts để bộ lọc và form chọn cùng một nguồn, tránh lệch tên (Quận 1, District 1, Q1).  
* Chọn một cách quản lý schema: Flyway, hoặc ddl-auto chỉ dùng khi phát triển.

### **6.2 Quan hệ**

users (OWNER) 1 ──\< n facilities 1 ──\< n courts n \>── 1 court\_types  
users (USER)  1 ──\< n bookings   n \>── 1 courts

* users 1 — n facilities (một Owner có nhiều cơ sở)  
* facilities 1 — n courts  
* court\_types 1 — n courts  
* courts 1 — n bookings  
* users 1 — n bookings (người đặt)

### **6.3 Index**

* UNIQUE index trên users.email.  
* Index trên facilities.owner\_id, courts.facility\_id và courts.court\_type\_id để lọc theo chủ sân, cơ sở và loại sân.  
* Composite index trên bookings (court\_id, booking\_date, status) để tăng tốc kiểm tra trùng giờ, truy vấn lịch trống và lịch sử của từng sân.  
* Composite index trên bookings (status, expires\_at) để tăng tốc job quét booking PENDING quá hạn.  
* Composite index trên bookings (user\_id, booking\_date) cho trang My Bookings.

### **6.4 Dữ liệu mẫu (để demo)**

* 1 tài khoản Admin, 2 tài khoản Owner và 2 tài khoản User (mật khẩu lưu dạng hash BCrypt; ghi tài khoản demo trong README). Có ít nhất một User dùng riêng để demo khóa tài khoản.  
* 3 loại sân: Indoor, Outdoor, Premium.  
* 3 cơ sở ACTIVE: Owner 1 có 2 cơ sở ở hai quận khác nhau, Owner 2 có 1 cơ sở; thêm 1 cơ sở INACTIVE để demo việc bị ẩn khỏi danh sách công khai.  
* 8 sân phân bổ vào các cơ sở với mức giá khác nhau, trong đó có 1 sân MAINTENANCE.  
* 10 booking với đủ các trạng thái (PENDING, APPROVED, CANCELLED, EXPIRED), thuộc nhiều sân của cả hai Owner, gồm vài booking đã qua ngày để demo trang lịch sử, trang Owner, bộ lọc và My Bookings (booking APPROVED mẫu có sẵn paid\_at và payment\_ref).  
* Ngày của booking mẫu được sinh theo ngày tương đối (hôm nay cộng n ngày), không ghi ngày cố định, để dữ liệu không thành quá khứ và bị job hết hạn xử lý.  
* Tên quận và địa chỉ trong dữ liệu seed dùng địa danh Việt Nam.

## **7\. Đặc tả REST API**

Base path: /api. Mọi body đều là JSON. Endpoint cần đăng nhập yêu cầu header Authorization: Bearer \<token\>.

### **7.1 Danh sách endpoint**

| Method | Endpoint | Quyền | Mô tả | Thành công |
| :---- | :---- | :---- | :---- | :---- |
| POST | /auth/register | Public | Đăng ký (role USER) | 201 |
| POST | /auth/login | Public | Đăng nhập, trả về JWT | 200 |
| GET | /users/me | Đã đăng nhập | Xem hồ sơ của mình | 200 |
| PUT | /users/me | Đã đăng nhập | Cập nhật hồ sơ (chỉ fullName, phone) | 200 |
| PATCH | /users/me/password | Đã đăng nhập | Đổi mật khẩu (oldPassword, newPassword) | 204 |
| GET | /court-types | Public | Danh sách loại sân | 200 |
| GET | /facilities | Public | Danh sách cơ sở ACTIVE (keyword, district, page, size) | 200 |
| GET | /facilities/districts | Public | Danh sách quận cho bộ lọc và form | 200 |
| GET | /facilities/{id} | Public | Chi tiết cơ sở kèm danh sách sân | 200 |
| GET | /courts | Public | Danh sách sân thuộc cơ sở ACTIVE, gồm sân ACTIVE và MAINTENANCE (keyword, typeId, facilityId, district, minPrice, maxPrice, sort, page, size) | 200 |
| GET | /courts/{id} | Public | Chi tiết sân | 200 |
| GET | /courts/{id}/availability?date= | Public | Các khung giờ đã đặt của sân trong một ngày | 200 |
| POST | /bookings | User, Owner, Admin | Tạo booking | 201 |
| GET | /bookings/me | User, Owner, Admin | Booking của mình (status, page, size, fromDate, toDate, sort) | 200 |
| GET | /bookings/{id} | Chủ booking | Chi tiết một booking của mình | 200 |
| POST | /bookings/{id}/pay | Chủ booking | Tạo URL thanh toán qua cổng thanh toán cho booking PENDING còn hạn | 200 |
| PATCH | /bookings/{id}/cancel | Chủ booking | Hủy booking của mình khi còn PENDING (chưa hết hạn) | 200 |
| GET | /payments/sepay/{reference} | Chủ booking (JWT) | Thông tin QR, người nhận, số tiền và trạng thái | 200 |
| POST | /payments/sepay/{reference}/sync | Chủ booking (JWT) | Backend truy vấn SePay và đối chiếu tiền vào, không body | 200 |
| GET | /owner/facilities | Owner | Cơ sở của mình | 200 |
| GET | /owner/facilities/{id} | Owner (của mình) | Chi tiết một cơ sở của mình (kể cả INACTIVE) | 200 |
| POST | /owner/facilities | Owner | Tạo cơ sở | 201 |
| PUT | /owner/facilities/{id} | Owner (của mình) | Sửa cơ sở | 200 |
| DELETE | /owner/facilities/{id} | Owner (của mình) | Xóa cơ sở (chặn nếu đã có booking hoặc còn sân, 409 HAS\_BOOKINGS) | 204 |
| GET | /owner/courts | Owner | Sân thuộc các cơ sở của mình (facilityId, keyword, page, size) | 200 |
| GET | /owner/courts/{id} | Owner (của mình) | Chi tiết một sân của mình, gồm sân MAINTENANCE | 200 |
| POST | /owner/courts | Owner | Tạo sân trong cơ sở của mình | 201 |
| PUT | /owner/courts/{id} | Owner (của mình) | Sửa sân | 200 |
| DELETE | /owner/courts/{id} | Owner (của mình) | Xóa sân (chặn nếu đã có bất kỳ booking nào, 409 HAS\_BOOKINGS) | 204 |
| GET | /owner/courts/{id}/bookings | Owner (của mình) | Lịch sử booking của một sân (status, fromDate, toDate, sort, page, size) | 200 |
| GET | /owner/bookings | Owner | Booking thuộc sân của mình (status, facilityId, courtId, page, size, fromDate, toDate) | 200 |
| GET | /owner/stats | Owner | Thống kê của mình (tùy chọn) | 200 |
| GET | /admin/users | Admin | Danh sách tài khoản (keyword, role, status, page, size) | 200 |
| POST | /admin/users | Admin | Tạo tài khoản OWNER hoặc USER | 201 |
| PATCH | /admin/users/{id}/role | Admin | Đổi role USER ↔ OWNER | 200 |
| PATCH | /admin/users/{id}/status | Admin | Khóa hoặc mở khóa | 200 |
| GET | /admin/stats | Admin | Thống kê tài khoản (tùy chọn) | 200 |

Quy ước tham số:

* Phân trang dùng một PageResponse chung (content, page, size, totalElements, totalPages); page bắt đầu từ 0, size mặc định 9 hoặc 10 và tối đa 50\.  
* sort chỉ nhận danh sách trường cho phép (price, name, bookingDate), mặc định bookingDate,desc; truyền trường khác trả 400 thay vì lỗi 500\.  
* fromDate và toDate theo định dạng yyyy-MM-dd; fromDate không được sau toDate và khoảng tối đa 366 ngày. Giờ theo định dạng HH:mm; tiền là số nguyên VND.  
* Nếu court id không thuộc Owner hiện tại, trả 403; nếu không tồn tại, trả 404\. Trả 403 cho tài nguyên của người khác tiết lộ rằng id đó tồn tại; đây là lựa chọn có chủ đích của nhóm (có thể đổi sang 404 nếu nhóm muốn).

### **7.2 Ví dụ request và response**

**POST /api/auth/login**

// Request  
{ "email": "user@example.com", "password": "Secret123" }

// Response 200  
{  
  "accessToken": "\<jwt\>",  
  "tokenType": "Bearer",  
  "user": { "id": 2, "fullName": "An Nguyễn", "email": "user@example.com", "role": "USER" }  
}  
**PATCH /api/users/me/password**

// Request  
{ "oldPassword": "Secret123", "newPassword": "NewSecret456" }

// Response 204 (không có body)  
**GET /api/courts?keyword=sân\&district=Quận 1\&sort=price,asc\&page=0\&size=9**

{  
  "content": \[  
    { "id": 3, "name": "Sân C3", "type": "Indoor", "pricePerHour": 150000, "status": "ACTIVE",  
      "facility": { "id": 1, "name": "Pickle Hub 1", "district": "Quận 1", "address": "12 Lê Lợi" } }  
  \],  
  "page": 0, "size": 9, "totalElements": 1, "totalPages": 1  
}  
**GET /api/courts/3**

{  
  "id": 3, "name": "Sân C3", "type": "Indoor", "surface": "Acrylic",  
  "description": "Sân trong nhà, có mái che", "pricePerHour": 150000,  
  "imageUrl": "https\://example.com/court-c3.jpg", "status": "ACTIVE",  
  "facility": { "id": 1, "name": "Pickle Hub 1", "address": "12 Lê Lợi", "district": "Quận 1", "phone": "0901234567" }  
}  
**GET /api/courts/3/availability?date=2026-12-05** (không trả thông tin người đặt)

{ "courtId": 3, "date": "2026-12-05",  
  "slots": \[  
    { "startTime": "18:00", "endTime": "20:00", "status": "APPROVED" },  
    { "startTime": "20:00", "endTime": "21:00", "status": "PENDING" }  
  \] }  
**POST /api/bookings**

// Request  
{ "courtId": 3, "bookingDate": "2026-12-05", "startTime": "18:00", "endTime": "20:00", "note": "Mang vợt riêng" }

// Response 201  
{ "id": 15, "courtId": 3, "courtName": "Sân C3", "bookingDate": "2026-12-05",  
  "startTime": "18:00", "endTime": "20:00", "totalPrice": 300000, "status": "PENDING",  
  "expiresAt": "2026-12-05T17:10:00+07:00" }  
**POST /api/v1/bookings/{id}/pay** (JWT chính chủ)

Không nhận số tiền từ client. Response 200:

```json
{"paymentUrl":"http://localhost:5173/payment/bank/SP0123456789ABCDEF01234567","transactionRef":"SP0123456789ABCDEF01234567","expiresAt":"2026-12-18T10:10:00+07:00"}
```

**GET /api/v1/payments/sepay/{reference}**: JWT chính chủ, trả `bookingId`, `reference`, `amount`, `bank`, `accountNumber`, `accountName`, `qrUrl`, `expiresAt`, `bookingStatus`, `paymentStatus`, `reviewRequired`.

**POST /api/v1/payments/sepay/{reference}/sync**: JWT chính chủ, không body; backend truy vấn SePay bằng token riêng, đối chiếu tiền vào và trả cùng DTO checkout. Không nhận callback/khẳng định đã trả tiền từ client. API token và lịch sử ngân hàng khác không gửi ra frontend.

Job kiểm tra nền mỗi 15 giây; chỉ APPROVED khi khớp tài khoản, số tiền, mã SP và thời hạn. Giao dịch cần đối soát không tự chiếm lại sân. Chi tiết ở `backend/PAYMENTS.md`.

**GET /api/bookings/me** (một phần tử trong content)

{ "id": 15, "courtName": "Sân C3", "facilityName": "Pickle Hub 1", "address": "12 Lê Lợi",  
  "bookingDate": "2026-12-05", "startTime": "18:00", "endTime": "20:00",  
  "totalPrice": 300000, "status": "PENDING", "expiresAt": "2026-12-05T17:10:00+07:00",  
  "paidAt": null, "canPay": true, "canCancel": true }  
Backend tính canPay và canCancel (chỉ true khi status = PENDING và now < expiresAt) để frontend không lặp lại quy tắc nghiệp vụ.

**POST /api/owner/facilities**

// Request  
{ "name": "Pickle Hub 2", "address": "88 Nguyễn Huệ", "district": "Quận 1", "phone": "0901234567" }

// Response 201  
{ "id": 5, "ownerId": 5, "name": "Pickle Hub 2", "district": "Quận 1", "status": "ACTIVE" }  
**GET /api/owner/bookings?status=PENDING\&page=0\&size=10**

{  
  "content": \[  
    { "id": 15, "courtId": 3, "courtName": "Sân C3", "facilityName": "Pickle Hub 1",  
      "bookingDate": "2026-12-05", "startTime": "18:00", "endTime": "20:00",  
      "totalPrice": 300000, "status": "PENDING", "note": "Mang vợt riêng",  
      "userFullName": "An Nguyễn", "userPhone": "0901234567" }  
  \],  
  "page": 0, "size": 10, "totalElements": 1, "totalPages": 1  
}  
**POST /api/admin/users**

// Request  
{ "fullName": "Bình Trần", "email": "owner3@example.com", "phone": "0900000000", "password": "Secret123", "role": "OWNER" }

// Response 201  
{ "id": 7, "fullName": "Bình Trần", "email": "owner3@example.com", "role": "OWNER", "status": "ACTIVE" }  
**PATCH /api/admin/users/7/status**

{ "status": "LOCKED" }  
**GET /api/owner/courts/3/bookings?status=APPROVED\&fromDate=2026-12-01\&toDate=2026-12-31\&sort=bookingDate,desc\&page=0\&size=10**

{  
  "content": \[  
    { "id": 15, "bookingDate": "2026-12-05", "startTime": "18:00", "endTime": "20:00",  
      "totalPrice": 300000, "status": "APPROVED",  
      "userFullName": "An Nguyễn", "userPhone": "0901234567" }  
  \],  
  "page": 0, "size": 10, "totalElements": 1, "totalPages": 1  
}  
Response này chỉ trả thông tin liên hệ cơ bản của người đặt (họ tên, số điện thoại) cho Owner của sân, không trả email hay password hash.

**GET /api/owner/stats?fromDate=2026-12-01\&toDate=2026-12-31** (tùy chọn; doanh thu chỉ tính booking APPROVED)

{ "fromDate": "2026-12-01", "toDate": "2026-12-31", "totalRevenue": 900000,  
  "bookingsByDate": \[ { "date": "2026-12-05", "count": 3 } \],  
  "revenueByCourt": \[ { "courtId": 3, "courtName": "Sân C3", "revenue": 900000 } \] }  
**GET /api/admin/stats** (tùy chọn)

{ "byRole": { "USER": 2, "OWNER": 2, "ADMIN": 1 }, "byStatus": { "ACTIVE": 5, "LOCKED": 0 } }

### **7.3 Định dạng response lỗi**

Mọi lỗi dùng chung một cấu trúc để frontend hiển thị thống nhất. Trường code là mã lỗi ổn định để frontend phân biệt các loại 403 và 409\.

{  
  "status": 400,  
  "code": "VALIDATION\_FAILED",  
  "message": "Validation failed",  
  "errors": \[ { "field": "endTime", "message": "End time must be after start time" } \]  
}

{ "status": 409, "code": "BOOKING\_OVERLAP", "message": "Time slot is already booked", "errors": \[\] }

| Status | Khi nào |
| :---- | :---- |
| 400 | Lỗi validation hoặc request sai định dạng |
| 401 | Thiếu, sai hoặc hết hạn token; sai thông tin đăng nhập |
| 403 | Không đủ quyền: gọi endpoint của role khác, tài khoản bị khóa, Owner thao tác trên cơ sở/sân/booking của Owner khác, xem/thanh toán/hủy booking của người khác |
| 404 | Không tìm thấy tài nguyên |
| 409 | Xung đột: trùng email, trùng giờ booking, xóa cơ sở/sân đã có booking |
| 500 | Lỗi server ngoài dự kiến (message không được lộ thông tin nội bộ) |

Bảng mã lỗi (code):

| code | Status | Khi nào |
| :---- | :---- | :---- |
| VALIDATION\_FAILED | 400 | Lỗi validation hoặc request sai định dạng (kèm errors theo field) |
| BAD\_CREDENTIALS | 401 | Sai email hoặc mật khẩu (thông báo chung, không lộ email có tồn tại hay không) |
| TOKEN\_INVALID | 401 | Thiếu, sai hoặc hết hạn token |
| ACCOUNT\_LOCKED | 403 | Tài khoản bị khóa, ở đăng nhập hoặc ở request có token |
| ROLE\_FORBIDDEN | 403 | Gọi endpoint của role khác |
| NOT\_OWNER | 403 | Owner thao tác trên cơ sở, sân, booking của Owner khác; người khác xem, thanh toán hoặc hủy booking không phải của mình |
| NOT\_FOUND | 404 | Không tìm thấy tài nguyên |
| EMAIL\_EXISTS | 409 | Trùng email (kèm errors với field email để Formik map vào form) |
| BOOKING\_OVERLAP | 409 | Trùng khung giờ |
| BOOKING\_EXPIRED | 409 | Booking đã quá hạn thanh toán (now ≥ expires\_at) |
| COURT\_NOT\_BOOKABLE | 409 | Sân MAINTENANCE hoặc cơ sở INACTIVE |
| TOO\_MANY\_PENDING | 409 | Vượt giới hạn booking PENDING |
| INVALID\_BOOKING\_STATE | 409 | Chuyển trạng thái không hợp lệ (ví dụ hủy booking đã APPROVED) |
| INVALID\_PAYMENT\_SIGNATURE | 400 | Chữ ký webhook/callback từ cổng thanh toán không hợp lệ |
| HAS\_BOOKINGS | 409 | Xóa cơ sở hoặc sân đã có booking, hoặc cơ sở còn sân |
| OWNER\_HAS\_ACTIVE\_DATA | 409 | Hạ role Owner khi còn dữ liệu đang hoạt động |

Frontend dựa vào code để quyết định: ACCOUNT\_LOCKED thì đăng xuất và báo rõ, BOOKING\_OVERLAP thì tải lại lịch trống, ROLE\_FORBIDDEN thì chuyển trang 403\.

## **8\. Bảo mật và phân quyền**

* Mật khẩu hash bằng BCrypt; hash không bao giờ được trả về trong bất kỳ response nào.  
* Xác thực stateless bằng JWT; secret và thời gian hết hạn cấu hình qua biến môi trường.  
* JWT filter kiểm tra token ở mọi request, nạp user từ database (role và status luôn lấy từ DB, không tin claim trong token) và từ chối nếu tài khoản LOCKED (khóa có hiệu lực ngay, không đợi token hết hạn).  
* Phân quyền: GET danh mục sân/cơ sở công khai; /api/v1/payments/sepay/** và booking yêu cầu JWT. Service kiểm tra chính chủ và tài khoản ACTIVE trước khi xem checkout hoặc truy vấn tiền vào. Endpoint quản trị và chủ sân giữ kiểm tra role/ownership tương ứng.
* Kiểm tra quyền sở hữu ở tầng service (lớp bảo vệ quan trọng nhất): Owner chỉ thao tác được trên cơ sở, sân và xem booking nếu facility.owner.id trùng user hiện tại, sai thì trả 403\. Mã Owner luôn lấy từ SecurityContext, không lấy từ request. Người chơi chỉ xem, thanh toán và hủy (khi còn PENDING) được booking của chính mình.  
* Hệ thống chỉ có Admin từ seed; Admin không thể khóa hoặc đổi role của chính mình.  
* CORS chỉ cho phép origin của frontend (http\://localhost:5173 khi phát triển, URL đã deploy khi chạy thật) và cho phép header Authorization.  
* Swagger UI cấu hình nút Authorize bằng Bearer token; khi deploy công khai nên tắt hoặc bảo vệ Swagger UI. Giới hạn số lần đăng nhập sai nằm ngoài phạm vi.  
* .env và secret thật bị loại trừ bởi .gitignore; .env.example chỉ chứa giá trị mẫu.

## **9\. Thiết kế Frontend (React)**

### **9.1 Trang và route**

| Route | Quyền | Nội dung |
| :---- | :---- | :---- |
| / | Public | Danh sách sân với search, lọc loại sân, quận/huyện, cơ sở, sort giá, phân trang |
| /courts/:id | Public | Chi tiết sân, thông tin cơ sở, lịch trống theo ngày, form đặt sân (cần đăng nhập để gửi) |
| /facilities/:id | Public (tùy chọn) | Chi tiết cơ sở và các sân thuộc cơ sở |
| /login, /register | Chỉ Guest | Form xác thực có validation |
| /profile | Đã đăng nhập | Xem và sửa hồ sơ, đổi mật khẩu |
| /my-bookings | Đã đăng nhập | Lịch sử đặt sân: tab hoặc lọc theo trạng thái, lọc khoảng ngày, badge trạng thái, đồng hồ đếm ngược, nút thanh toán và nút hủy (khi PENDING), xem chi tiết (modal hoặc drawer) |
| /payment/result | Đã đăng nhập | Trang kết quả sau khi cổng thanh toán redirect về: đồng bộ trạng thái booking từ backend, hiển thị thành công/thất bại và dẫn về My Bookings |
| /owner/facilities | Owner | Bảng cơ sở của mình, thêm/sửa/xóa qua modal |
| /owner/courts | Owner | Bảng sân, lọc theo cơ sở, thêm/sửa/xóa |
| /owner/bookings | Owner | Booking thuộc sân của mình (chỉ xem), bộ lọc theo trạng thái, cơ sở, sân và ngày |
| /owner/dashboard | Owner (tùy chọn) | Thống kê của mình |
| /admin/users | Admin | Bảng tài khoản: tìm kiếm, lọc role/status, tạo Owner, đổi role, khóa/mở khóa |
| /owner/courts/:id/bookings | Owner | Lịch sử đặt sân của một sân: lọc trạng thái và khoảng ngày, thông tin người đặt. Mở từ nút "Xem lịch sử" trên bảng /owner/courts |
| /403 | Đã đăng nhập | Trang thông báo không đủ quyền truy cập |
| \* | Public | Trang 404 |

Sau khi đăng nhập, chuyển hướng theo role: USER về /, OWNER về /owner/bookings, ADMIN về /admin/users. Ngoại lệ: nếu Guest bấm Đặt sân và bị chuyển sang đăng nhập, hệ thống lưu địa chỉ trang hiện tại và sau đăng nhập quay lại đúng /courts/:id, giữ ngày giờ đã chọn nếu có. Navbar hiển thị menu khác nhau cho từng role:

| Role | Menu |
| :---- | :---- |
| Guest | Trang chủ, Đăng nhập, Đăng ký |
| User | Trang chủ, Lịch sử đặt sân, Hồ sơ |
| Owner | Booking, Cơ sở, Sân, Dashboard, Lịch sử đặt sân của tôi (booking của Owner với tư cách người chơi), Hồ sơ |
| Admin | Tài khoản, Hồ sơ |

### **9.2 Cấu trúc thư mục**

src/  
  api/          axiosClient.js (baseURL, interceptors), authApi, courtApi, bookingApi, ownerApi, adminApi  
  context/      AuthContext (user, token, role, login, logout)  
  components/   Navbar, CourtCard, BookingForm, StatusBadge, ConfirmModal, Loading, EmptyState, ErrorMessage  
  pages/        Home, CourtDetail, Login, Register, Profile, MyBookings, owner/\*, admin/\*  
  routes/       AppRoutes, ProtectedRoute (nhận allowedRoles)  
  hooks/        useAuth, useFetch  
  utils/        formatDate, formatCurrency, validation schemas, hằng số nhãn và màu trạng thái booking (dùng chung cho StatusBadge)

### **9.3 State, dữ liệu và route guard**

* State xác thực nằm trong AuthContext; token lưu ở localStorage và được khôi phục khi mở app. Khi mở app có token thì gọi GET /users/me để làm mới user và role; nếu lỗi 401 thì xóa token, chuyển về /login kèm toast.  
* JWT hết hạn sau 24 giờ, không dùng refresh token. Ghi chú trong README rằng lưu token ở localStorage có rủi ro XSS và được chấp nhận ở mức mock project.  
* ProtectedRoute allowedRoles={\['OWNER'\]} chặn người không đúng role và chuyển về trang phù hợp hoặc trang 403\. Ẩn menu theo role chỉ là UX; backend mới là nơi chặn quyền thật.  
* Request interceptor của Axios gắn token; response interceptor đăng xuất và chuyển về /login khi gặp 401\. Khi gặp 403, frontend dựa vào trường code: ACCOUNT\_LOCKED thì đăng xuất và hiển thị thông báo rõ ràng; ROLE\_FORBIDDEN thì chuyển trang 403\.  
* Dữ liệu từng trang được lấy bằng hook useFetch dùng lại được (data, loading, error, refetch).  
* Form dùng Formik \+ Yup; lỗi theo field từ backend được map ngược vào form.

### **9.4 Các trạng thái UX**

Mọi trang có dữ liệu đều xử lý bốn trạng thái: loading (spinner hoặc skeleton), empty (thông báo thân thiện kèm hành động tiếp theo, ví dụ Owner chưa có cơ sở thì gợi ý thêm cơ sở), error (thông báo kèm nút thử lại), success (toast sau khi tạo, sửa, thanh toán, hủy, khóa).

### **9.5 Form đặt sân**

* Date picker chặn ngày quá khứ; chọn giờ bắt đầu/kết thúc giới hạn trong giờ mở cửa, bước 1 giờ.  
* Sau khi chọn ngày, trang gọi API availability và vô hiệu hóa hoặc đánh dấu các khung giờ đã đặt. Khung giờ Đang giữ chỗ / Chờ thanh toán (PENDING còn hạn) và Đã xác nhận (APPROVED) được đánh dấu khác nhau.  
* Sân MAINTENANCE hoặc thuộc cơ sở INACTIVE thì hiển thị thông báo và vô hiệu hóa form đặt.  
* Tổng tiền hiển thị trực tiếp dưới dạng ước tính; giá trị từ backend mới là chính xác.  
* Khi nhận 409, hiển thị thông báo rõ ràng theo code và tải lại lịch trống.  
* Sau khi tạo booking thành công, hiển thị thông báo yêu cầu thanh toán kèm đồng hồ đếm ngược (dựa trên expiresAt) và nút Thanh toán ngay để chuyển hướng sang cổng thanh toán. Trong My Bookings, booking PENDING còn hạn hiển thị thời gian còn lại, nút Thanh toán (khi canPay là true) và nút Hủy có hộp xác nhận (khi canCancel là true); booking APPROVED không có nút hủy.

### **9.6 Các trang của Owner**

* Trang cơ sở và sân: bảng có phân trang, modal thêm/sửa, xác nhận trước khi xóa. Khi tạo sân, dropdown cơ sở chỉ liệt kê cơ sở của chính Owner; quận chọn từ danh sách. Khi chuyển sân sang MAINTENANCE hoặc cơ sở sang INACTIVE, giao diện cảnh báo còn bao nhiêu booking sắp tới bị ảnh hưởng (BR-19).  
* Trang booking: tab hoặc bộ lọc theo trạng thái, lọc theo cơ sở, sân và ngày; mặc định sắp xếp mới nhất trước. Trang chỉ phục vụ theo dõi booking, không có nút duyệt, từ chối hay hủy.  
* Bảng /owner/courts thêm cột thao tác "Xem lịch sử", dẫn tới /owner/courts/:id/bookings.  
* Trang lịch sử của sân hiển thị tên sân và cơ sở ở đầu trang, bảng booking có phân trang, mặc định sắp xếp mới nhất trước.  
* Trạng thái empty của trang này: "Sân này chưa có lượt đặt nào". Đủ loading, error, success như mục 9.4.

### **9.7 Trang quản lý tài khoản của Admin**

* Bảng user với ô tìm kiếm, lọc role/status, phân trang.  
* Nút Khóa/Mở khóa và đổi role có hộp xác nhận; các nút này bị vô hiệu hóa trên dòng của chính Admin. Khi đổi role bị chặn (OWNER\_HAS\_ACTIVE\_DATA), hiển thị thông báo lý do.  
* Form tạo tài khoản Owner (họ tên, email, số điện thoại, mật khẩu khởi tạo).

### **9.8 Responsive**

Court card dùng grid (1 cột trên mobile, 2 trên tablet, 3 trên desktop); các bảng của Owner và Admin cuộn ngang trên màn hình nhỏ; navbar thu gọn thành menu trên mobile.

### **9.9 Ngôn ngữ, định dạng và nhãn trạng thái**

Giao diện dùng tiếng Việt; ngày hiển thị dd/MM/yyyy, tiền dạng 150.000 ₫ (qua formatDate, formatCurrency). Nhãn và màu của StatusBadge đặt trong một file hằng số dùng chung:

| Trạng thái | Nhãn | Màu |
| :---- | :---- | :---- |
| PENDING | Chờ thanh toán | Vàng |
| APPROVED | Đã xác nhận | Xanh |
| CANCELLED | Đã hủy | Xám |
| EXPIRED | Hết hạn | Xám nhạt |

## **10\. Thiết kế Backend (Spring Boot)**

### **10.1 Cấu trúc package**

com.example.pickleball  
  controller/   REST endpoints (AuthController, CourtController, BookingController, PaymentController, OwnerFacilityController, OwnerCourtController, OwnerBookingController, AdminUserController, ...)  
  service/      business logic (BookingService: kiểm tra trùng giờ, tính tiền, quy tắc trạng thái; PaymentService: tạo URL thanh toán, đối chiếu giao dịch SePay API; OwnershipService: kiểm tra quyền sở hữu)
  repository/   Spring Data JPA interfaces  
  entity/       User, Facility, CourtType, Court, Booking, enums (Role, UserStatus, FacilityStatus, CourtStatus, BookingStatus)  
  dto/          request và response objects (không trả entity trực tiếp)  
  mapper/       chuyển đổi entity ↔ DTO  
  security/     JwtService, JwtAuthFilter, SecurityConfig, UserDetailsServiceImpl  
  exception/    custom exceptions \+ GlobalExceptionHandler (@RestControllerAdvice)  
  scheduler/    job chuyển booking PENDING quá giờ sang EXPIRED  
  config/       CORS, OpenAPI, Clock bean và múi giờ

### **10.2 Cấu hình (biến môi trường)**

| Biến | Mục đích |
| :---- | :---- |
| DB\_URL, DB\_USERNAME, DB\_PASSWORD | Kết nối database |
| JWT\_SECRET, JWT\_EXPIRATION\_MS | Ký token và thời hạn (mặc định 24 giờ) |
| CORS\_ALLOWED\_ORIGIN | Origin của frontend |
| SEPAY_ENABLED, SEPAY_API_TOKEN, SEPAY_BANK_ACCOUNT_ID | Bật tích hợp, token Production và ID tài khoản ngân hàng SePay |
| SEPAY_ACCOUNT_NUMBER, SEPAY_ACCOUNT_NAME, SEPAY_CHECKOUT_URL | Người nhận MB đã xác minh và URL https://<frontend>/payment/bank |
| VITE\_API\_URL (frontend) | Base URL của backend |

### **10.3 Phát hiện trùng giờ**

Hai khoảng thời gian chồng lấn khi newStart \< existingEnd AND newEnd \> existingStart. Hai khoảng chỉ chạm đầu mút không trùng: 18:00 đến 20:00 và 20:00 đến 22:00 là hợp lệ.

@Query("""  
  SELECT COUNT(b) \> 0 FROM Booking b  
  WHERE b.court.id \= :courtId  
    AND b.bookingDate \= :date  
    AND (b.status \= 'APPROVED' OR (b.status \= 'PENDING' AND b.expiresAt \> :now))  
    AND b.startTime \< :endTime  
    AND b.endTime \> :startTime  
""")  
boolean existsOverlap(@Param("courtId") Long courtId, @Param("date") LocalDate date,  
                      @Param("startTime") LocalTime startTime, @Param("endTime") LocalTime endTime,  
                      @Param("now") LocalDateTime now);  
Các tham số có tên cần @Param như trên hoặc bật cờ \-parameters khi biên dịch. Điều kiện `b.expiresAt > :now` đảm bảo booking PENDING đã quá hạn không còn chặn khung giờ ngay cả khi job quét hết hạn chưa kịp chạy (khớp BR17); truy vấn lịch trống (`GET /courts/{id}/availability`) cũng áp dụng cùng điều kiện này.

Kiểm tra rồi lưu trong cùng một transaction thường không đủ khi có nhiều request đồng thời: hai request cùng thấy khung giờ trống và cùng lưu thành công. Vì vậy (BR23) service bắt buộc khóa pessimistic dòng court trước khi kiểm tra trùng giờ, rồi mới gọi existsOverlap và lưu trong cùng transaction. Trên PostgreSQL có thể dùng thêm ràng buộc loại trừ (exclusion constraint) thay thế.

@Lock(LockModeType.PESSIMISTIC\_WRITE)  
@Query("SELECT c FROM Court c WHERE c.id \= :id")  
Optional\<Court\> findByIdForUpdate(@Param("id") Long id);  
Phải có test hai request đồng thời cho cùng khung giờ: một thành công, một trả 409\.

### **10.4 Kiểm tra quyền sở hữu của Owner**

Mọi thao tác của Owner đi qua một hàm kiểm tra chung. Thay vì đi qua chuỗi booking → court → facility → owner bằng nhiều lần truy cập lazy (dễ gây N+1 hoặc LazyInitializationException), hàm dùng một truy vấn duy nhất theo chủ sở hữu; nếu rỗng thì phân biệt không tồn tại (404) và không thuộc Owner (403). Mã Owner luôn lấy từ SecurityContext, không lấy từ request.

public Booking getBookingOfOwner(Long bookingId, Long ownerId) {  
    return bookingRepository.findByIdAndCourtFacilityOwnerId(bookingId, ownerId)  
        .orElseThrow(() \-\> bookingRepository.existsById(bookingId)  
            ? new ForbiddenException("You do not manage this court")  
            : new NotFoundException("Booking not found"));  
}  
Hàm tương tự áp dụng cho getFacilityOfOwner và getCourtOfOwner. Khi tạo sân, backend kiểm tra facilityId trong request thuộc về Owner hiện tại. Nên viết test cho trường hợp Owner A sửa sân hoặc xem booking/lịch sử sân của Owner B (kết quả mong đợi: 403).

### **10.5 Múi giờ và thời gian hiện tại**

Toàn hệ thống dùng múi giờ Asia/Ho\_Chi\_Minh (BR22): cấu hình cho Jackson, Hibernate và JVM, vì server deploy thường chạy UTC và sẽ lệch 7 giờ so với giờ Việt Nam. Mọi chỗ lấy thời gian hiện tại (ngày hôm nay, mốc đã qua giờ bắt đầu, tính và kiểm tra expires\_at) đều đi qua một Clock bean để test được.

### **10.6 Job hết hạn booking PENDING**

Một job định kỳ trong package scheduler (ví dụ 30 giây đến 1 phút một lần, dùng @Scheduled) chuyển booking PENDING đã quá hạn (expires\_at \<= now) sang EXPIRED và giải phóng khung giờ (BR17). Khi User bị khóa, các booking PENDING của họ được chuyển CANCELLED trong cùng thao tác khóa (BR14).

## **11\. Các luồng chính**

### **11.1 Đăng ký và đăng nhập**

1. User gửi form đăng ký; frontend validate rồi gọi POST /auth/register.  
2. Backend validate, chuẩn hóa email (cắt khoảng trắng, chữ thường), kiểm tra email duy nhất, hash mật khẩu bằng BCrypt, lưu user với role USER và status ACTIVE.  
3. User đăng nhập; backend xác minh thông tin (sai thì 401 với thông báo chung), từ chối bằng 403 mã ACCOUNT\_LOCKED nếu tài khoản LOCKED, ngược lại trả về JWT cùng thông tin user và role.  
4. Frontend lưu token vào AuthContext và localStorage, rồi chuyển hướng theo role (hoặc quay lại trang đang đặt sân dở nếu có).

### **11.2 Đặt sân và thanh toán tự động xác nhận (luồng chính)**

1. Người chơi tìm kiếm hoặc lọc sân và mở trang chi tiết.
2. Người chơi chọn ngày; trang tải lịch trống và đánh dấu các khung giờ đã đặt, gồm cả khung giờ đang được giữ chỗ bởi booking PENDING còn hạn (`now < expires_at`).
3. Người chơi chọn giờ bắt đầu, giờ kết thúc và gửi. Frontend validate dữ liệu.
4. POST /bookings: backend validate, kiểm tra sân và cơ sở đều ACTIVE, Owner không đặt sân của cơ sở mình, giới hạn booking PENDING của User (BR21), giờ mở cửa, thời lượng; sau đó khóa dòng court và kiểm tra trùng giờ (BR5, BR23).
5. Nếu trùng, trả 409. Nếu không, tính tổng tiền, lưu booking trạng thái PENDING kèm `expires_at = min(now + 10 phút, thời điểm bắt đầu booking)` và trả 201 (kèm `expiresAt`). Khung giờ được giữ chỗ cho User trong thời gian này.
6. Frontend hiển thị thông báo thanh toán kèm đồng hồ đếm ngược. Người chơi bấm Thanh toán → gọi `POST /bookings/{id}/pay`. Backend kiểm tra booking thuộc về User, `status = PENDING` và `now < expires_at` (nếu hết hạn trả 409, mã `BOOKING_EXPIRED`), sau đó tạo và trả về `paymentUrl` của checkout MB/SePay.
7. Người chơi quét VietQR MB và tự xác nhận chuyển đúng tiền, giữ nguyên nội dung SP. Backend truy vấn SePay API v2 Production mỗi 15 giây, đối chiếu tài khoản nhận, tiền vào, mã SP và thời hạn, khóa booking rồi lưu payment_ref, paid_at và APPROVED. UI chuyển tới /payment/result?bookingId=... khi backend xác nhận. Không có endpoint callback công khai hoặc xác nhận theo lời khai khách.
8. Nếu người chơi muốn hủy khi booking còn `PENDING` và chưa hết hạn, có thể gọi `PATCH /bookings/{id}/cancel` để chuyển sang `CANCELLED` và giải phóng khung giờ ngay (BR7). Nếu quá hạn mà chưa thanh toán, job định kỳ chuyển booking sang `EXPIRED` và giải phóng khung giờ (BR17); khung giờ có thể được đặt lại ngay.
9. Owner của cơ sở chứa sân đó thấy booking trong `/owner/bookings` (mọi trạng thái, chỉ để xem). Owner không duyệt, từ chối hay hủy booking. Owner khác không thấy booking này.
10. Người chơi thấy trạng thái mới trong My Bookings. Booking `PENDING` còn hạn hiển thị thời gian còn lại, nút thanh toán và nút hủy; booking `APPROVED` không thể hủy bởi User hay Owner.

### **11.3 Owner quản lý cơ sở và sân**

1. Owner mở /owner/facilities, tạo cơ sở bằng form trong modal.  
2. Owner mở /owner/courts, chọn một cơ sở của mình và thêm sân (loại sân, mặt sân, giá theo giờ).  
3. Backend validate, kiểm tra quyền sở hữu cơ sở, rồi lưu.  
4. Danh sách làm mới và hiện toast thành công. Xóa cơ sở hoặc sân đã có booking (bất kỳ trạng thái nào) hoặc cơ sở còn sân bị chặn (409); Owner chuyển sang INACTIVE hoặc MAINTENANCE thay thế, giao diện cảnh báo số booking sắp tới bị ảnh hưởng.

### **11.4 Admin quản lý tài khoản**

1. Admin mở /admin/users, tìm theo tên hoặc email, lọc theo role và status.  
2. Để tạo chủ sân, Admin dùng form tạo tài khoản OWNER; hoặc nâng role một User hiện có lên OWNER. Hạ role Owner bị chặn (409) khi Owner còn dữ liệu đang hoạt động (BR-20).  
3. Admin khóa một tài khoản: backend đặt status LOCKED, các request tiếp theo của tài khoản đó bị từ chối ở JWT filter. Khóa Owner thì cơ sở của họ bị ẩn khỏi danh sách công khai; khóa User thì booking PENDING của họ chuyển CANCELLED (BR14).  
4. Admin mở khóa để khôi phục truy cập. Nút khóa và đổi role không khả dụng trên tài khoản của chính Admin.

## **12\. Tóm tắt validation**

| Trường | Frontend (Yup) | Backend (Bean Validation) |
| :---- | :---- | :---- |
| email | bắt buộc, đúng định dạng | @NotBlank, @Email, cắt khoảng trắng và chuẩn hóa chữ thường, kiểm tra duy nhất |
| password | bắt buộc, tối thiểu 6 ký tự | @NotBlank, @Size(min \= 6\) |
| oldPassword / newPassword (đổi mật khẩu) | bắt buộc, newPassword tối thiểu 6 ký tự | @NotBlank, @Size(min \= 6\) cho newPassword, kiểm tra oldPassword đúng |
| fullName | bắt buộc, tối đa 100 | @NotBlank, @Size(max \= 100\) |
| phone | tùy chọn, chỉ chữ số, 9–11 ký tự | @Pattern |
| role (Admin tạo/đổi) | chỉ USER hoặc OWNER | enum hợp lệ, không phải ADMIN, không áp dụng cho chính mình |
| facility name / address / district | bắt buộc, tối đa 150 / 255 / 100; district chọn từ danh sách | @NotBlank, @Size |
| court name / surface | name bắt buộc, tối đa 100; surface tối đa 50 | @NotBlank, @Size |
| image\_url | đúng định dạng URL, tối đa 255 | @Size(max \= 255), kiểm tra URL |
| facilityId (khi tạo sân) | bắt buộc, chọn từ danh sách cơ sở của mình | @NotNull \+ kiểm tra quyền sở hữu ở service |
| pricePerHour | bắt buộc, lớn hơn 0 | @NotNull, @Positive |
| bookingDate | bắt buộc, không ở quá khứ | @NotNull, @FutureOrPresent |
| startTime / endTime | bắt buộc, kết thúc sau bắt đầu, trong giờ mở cửa, tròn giờ, thời lượng 1 đến 3 giờ | @NotNull \+ quy tắc ở service BR-1 đến BR-4 |
| note (booking) | tối đa 255 | @Size(max \= 255\) |
| đồng bộ SePay | JWT chính chủ | API token chỉ backend, khớp tài khoản nhận/mã SP/số tiền/thời hạn, chứng từ duy nhất và xử lý idempotent |
| page, size, sort, fromDate, toDate | size tối đa 50; fromDate không sau toDate | page bắt đầu từ 0, size tối đa 50, sort chỉ nhận trường cho phép (price, name, bookingDate), fromDate không sau toDate, khoảng tối đa 366 ngày, định dạng yyyy-MM-dd |

Validation ở backend là nguồn đúng cuối cùng; validation ở frontend chỉ để phản hồi nhanh.

## **13\. Tổ chức nhóm và quy trình Git**

### **13.1 Phân công**

| Thành viên | Phần việc | Công việc chính |
| :---- | :---- | :---- |
| Backend A | Auth, user, bảo mật, Admin | Entity user, đăng ký/đăng nhập, BCrypt, JWT filter có kiểm tra status (role và status đọc từ DB mỗi request), SecurityConfig theo 3 role, đổi mật khẩu, API quản lý tài khoản của Admin (danh sách, tạo Owner, đổi role, khóa/mở khóa), global exception handler (có trường code), seed users |
| Backend B | Cơ sở, sân, booking, thanh toán, Owner | Entity facility/court/booking, court types (seed), API công khai (danh sách, chi tiết, lịch trống), API đặt, thanh toán (tích hợp chuyển khoản MB qua SePay Production \+ SePay API v2, đối chiếu tiền vào và idempotent) và hủy khi PENDING của User, API /owner/\* (cơ sở, sân, xem danh sách và lịch sử booking), kiểm tra trùng giờ (có khóa pessimistic và test đồng thời), job hết hạn PENDING (10 phút), kiểm tra quyền sở hữu, seed cơ sở/sân/booking theo ngày tương đối. Thêm GET /bookings/{id}, GET /owner/courts/{id}/bookings, tham số fromDate/toDate/sort; kiểm tra quyền sở hữu sân bằng getCourtOfOwner; test Owner A xem lịch sử sân của Owner B (kỳ vọng 403\) |
| Frontend | Ứng dụng React | Tầng API, auth context và route guard theo role (USER, OWNER, ADMIN và Guest), trang công khai, trang User (đồng hồ đếm ngược 10 phút, chuyển hướng cổng thanh toán, trang /payment/result, hủy khi PENDING), nhóm trang Owner (chỉ xem booking), trang quản lý tài khoản của Admin, form và validation, trạng thái UX, responsive, README frontend. Thêm getMyBookings (có fromDate, toDate), getBookingById và getCourtBookings vào bookingApi/ownerApi; làm trang /owner/courts/:id/bookings và bộ lọc ngày ở /my-bookings |

### **13.2 Thỏa thuận làm việc**

* Thống nhất API contract, định dạng lỗi (kèm mã code) và danh sách role/status (enum, gồm BookingStatus có EXPIRED) trước khi code; backend công bố qua Swagger UI.  
* Hai backend thống nhất sớm cấu trúc entity User → Facility → Court → Booking vì Owner guard phụ thuộc vào chuỗi này.  
* Khi backend chưa xong, frontend làm việc với mock data theo đúng contract.  
* Tích hợp từng feature (Auth, rồi Courts, rồi Bookings, rồi Owner, rồi Admin) thay vì ghép hết vào cuối.

### **13.3 Quy tắc Git**

* Branch: main (ổn định), develop (tích hợp) và các feature branch như feature/auth-backend, feature/admin-users, feature/facility-court, feature/booking, feature/owner-api, feature/fe-auth, feature/fe-owner.  
* Mỗi thành viên commit đều đặn lên các feature branch của mình; không dồn push một lần vào cuối.  
* Merge qua pull request với ít nhất một người trong nhóm review.  
* Commit message: feat: add SePay receipt verification and auto-approve booking, fix: handle 401 in axios interceptor.
* Tên repository, branch và commit không chứa từ khóa liên quan đến công ty; coi đây là project nhóm độc lập.

## **14\. Tiến độ đề xuất**

| Giai đoạn | Nội dung | Kết quả | Thời lượng (đề xuất) | Phụ trách |
| :---- | :---- | :---- | :---- | :---- |
| 0\. Khởi tạo | Chốt phạm vi, ERD 5 bảng, API contract, wireframe, repo, kế hoạch seed data | Contract \+ ERD \+ project rỗng chạy được | 2–3 ngày | Cả nhóm |
| 1\. Auth | Đăng ký, đăng nhập, JWT, route guard theo role, navbar theo role | Đăng nhập chạy end-to-end, 3 role phân biệt được | 1 tuần | Backend A, Frontend |
| 2\. Cơ sở và sân | Facility và court CRUD (Owner), danh sách công khai, search/filter/sort, chi tiết; test quyền sở hữu cơ sở và sân | Owner quản lý được sân; Guest xem được | 1 tuần | Backend B, Frontend |
| 3\. Booking & Thanh toán | Lịch trống, form đặt, kiểm tra trùng giờ (có khóa và test đồng thời), tích hợp chuyển khoản MB qua SePay Production \+ SePay API tự động xác nhận, hủy khi PENDING, My Bookings, job hết hạn 10 phút | Người chơi đặt, thanh toán tự động xác nhận và hủy được khi PENDING | 1 tuần | Backend B, Frontend |
| 4\. Owner & Admin | Trang danh sách & lịch sử booking của Owner (chỉ xem), Owner guard, trang quản lý tài khoản của Admin; test quyền sở hữu booking | Hoàn thiện luồng Owner và Admin | 1 tuần | Backend A, Backend B, Frontend |
| 5\. Hoàn thiện | Validation, trạng thái UX, responsive, chạy lại toàn bộ bộ test, sửa lỗi, README, xuất ERD, tập demo | Bản gần hoàn chỉnh | 1 tuần | Cả nhóm |
| 6\. Điểm cộng | Tính năng AI và deploy, chỉ khi phần lõi đã ổn định | Tùy chọn | Tùy thời gian còn lại | Cả nhóm |

Số ngày và tuần ở trên là đề xuất, nhóm điều chỉnh theo thời gian thực tế. Test quyền sở hữu được viết ngay từ giai đoạn 2 đến 4\. Đặt mốc dừng thêm tính năng (feature freeze) trước buổi demo; sau mốc này chỉ sửa lỗi.

Nếu thiếu thời gian, ưu tiên luồng User đặt sân → thanh toán tự động xác nhận trước; trang Admin chỉ cần danh sách, tạo Owner và khóa/mở khóa.

## **15\. Sản phẩm bàn giao và checklist hoàn thành**

* ☐ Source code trên GitHub với commit của mọi thành viên  
* ☐ README.md: cài đặt, cấu hình .env, cách chạy frontend, backend và database, tài khoản demo  
* ☐ ERD / database schema (5 bảng)  
* ☐ .env.example cho backend và frontend (không chứa secret thật)  
* ☐ Seed data (script SQL hoặc loader khi khởi động) gồm Admin, 2 Owner, 2 User, cơ sở, sân và booking mẫu, phản ánh các ca biên (sân MAINTENANCE, cơ sở INACTIVE, đủ các trạng thái booking, booking đã qua ngày)  
* ☐ Swagger UI hoặc Postman collection mô tả đầy đủ API  
* ☐ Bộ test tự động (trùng giờ, đồng thời, quyền sở hữu, tài khoản bị khóa, thanh toán SePay & race condition, hủy booking PENDING, job hết hạn 10 phút) chạy qua
* ☐ Frontend → backend → database chạy end-to-end  
* ☐ Authentication và CRUD chính hoạt động  
* ☐ Có validation, xử lý lỗi và phân quyền cho 3 role (USER, OWNER, ADMIN) và Guest  
* ☐ Lịch sử đặt sân của User (My Bookings) và của Owner (theo từng sân) hoạt động, có lọc theo trạng thái và khoảng ngày  
* ☐ Owner không thao tác được trên cơ sở, sân, booking của Owner khác (trả 403\)  
* ☐ Tài khoản bị khóa không đăng nhập được  
* ☐ Có loading, empty, error, success trên mọi trang dữ liệu  
* ☐ Không có lỗi nghiêm trọng ở luồng chính (đăng ký → đăng nhập → xem sân → đặt → thanh toán tự động xác nhận)  
* ☐ Người khác clone repo và chạy được chỉ bằng README  
* ☐ Mỗi thành viên chuẩn bị phần trình bày ngắn về phần mình làm

## **16\. Ý tưởng điểm cộng**

Đây là danh sách điểm cộng duy nhất của dự án (mục 1.5 chỉ tham chiếu về đây).

* **AI chatbot:** trả lời các câu như 'Sân outdoor nào còn trống ngày mai lúc 6 giờ tối dưới 150k?' bằng cách gọi endpoint lịch trống và tóm tắt kết quả.  
* **AI tạo nội dung:** Owner nhập vài từ khóa, hệ thống soạn sẵn mô tả cơ sở hoặc sân.  
* **Semantic search:** tìm sân bằng mô tả ngôn ngữ tự nhiên.  
* **Đăng ký Owner có kiểm duyệt:** User gửi yêu cầu trở thành chủ sân, Admin duyệt.  
* **Deploy công khai:** frontend trên Vercel, backend và database trên Render hoặc Railway, cấu hình biến môi trường trên từng nền tảng.  
* **Bản đồ (Map):** hiển thị vị trí của từng sân/cơ sở.  
* **Đề xuất (Recommend):** gợi ý các sân cùng khu vực cho người dùng.  
* **Đánh giá sân:** người dùng đánh giá sân, hỗ trợ Upvote/Downvote. Chức năng này cần thêm bảng reviews, ngoài 5 bảng đã chốt ở mục 6\.  
* **Hot pick:** đề xuất các sân nổi bật.  
* **Tải ảnh lên** cho cơ sở và sân (phần lõi chỉ nhập URL ảnh).

## **17\. Hướng dẫn chạy local (cho README)**

1. Clone repository và cài các công cụ cần thiết: JDK 17+, Maven, Node.js 18+, PostgreSQL.  
2. Tạo database rỗng (ví dụ pickleball\_db).
3. Backend: sao chép .env.example thành .env, điền thông tin database và JWT, rồi chạy ./mvnw spring-boot:run. Swagger UI có tại /swagger-ui.html. Chạy kiểm thử bằng ./mvnw test.  
4. Frontend: trong thư mục frontend chạy npm install, sao chép .env.example thành .env, đặt VITE\_API\_URL=http\://localhost:8080/api, rồi chạy npm run dev.  
5. Mở http\://localhost:5173 và đăng nhập bằng các tài khoản demo (Admin, Owner, User) ghi trong README.

## **18\. Kịch bản demo**

1. Với vai trò Guest: xem sân, tìm kiếm, lọc theo loại và quận, sort theo giá, mở chi tiết một sân.  
2. Đăng ký tài khoản mới và đăng nhập (role USER).  
3. Đặt một sân (nhận đồng hồ đếm ngược 10 phút), thử đặt khung giờ trùng để minh họa xử lý xung đột (409), sau đó thanh toán qua chuyển khoản MB qua SePay Production để hệ thống tự động chuyển sang APPROVED.
4. Đăng nhập Admin: tạo tài khoản Owner mới (chỉ để chứng minh Admin tạo được tài khoản), thử khóa rồi mở khóa một tài khoản, chứng minh tài khoản bị khóa không đăng nhập được.  
5. Đăng nhập Owner có sẵn trong seed, là chủ cơ sở chứa sân đã đặt ở bước 3: mở `/owner/bookings` để thấy booking vừa được hệ thống tự động xác nhận (chỉ xem); tạo cơ sở mới và thêm sân.  
6. Quay lại User: My Bookings hiển thị booking đã APPROVED (không có nút hủy); đặt thêm một booking khác rồi tự hủy khi còn PENDING (chứng minh giải phóng khung giờ ngay); xem lịch sử và lọc theo khoảng ngày.  
7. Đăng nhập Owner: mở lịch sử đặt sân của từng sân.  
8. Chứng minh phân quyền: User không vào được trang Owner/Admin; Owner A không sửa được sân hay xem được booking/lịch sử sân của Owner B (403).  
9. (Tùy chọn) Minh họa chống đặt trùng đồng thời: hai người cùng đặt một khung giờ, một người thành công, người kia nhận 409\.  
10. Mỗi thành viên trình bày phần mình làm (auth và quản lý tài khoản, cơ sở/sân/booking, frontend).

