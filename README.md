# Trang Quản Trị Ngân Hàng

Bản dựng lại giao diện trang quản trị ngân hàng (Techcombank) bằng HTML, CSS và JavaScript thuần.
Toàn bộ thư viện, font chữ và hình ảnh đều được lưu cục bộ — không cần mạng, không cần bước build.

![Tổng quan](docs/preview-dashboard.png)

![Quản lý khách hàng](docs/preview-customers.png)

![Thêm khách hàng mới](docs/preview-add-customer.png)

![Thêm giao dịch mới](docs/preview-add-transaction.png)

![Báo cáo & Thống kê](docs/preview-reports.png)

## Cách chạy

**Cách 1 — mở trực tiếp**

Mở tệp `index.html` bằng trình duyệt (Chrome, Edge, Firefox hoặc Safari bản mới).

**Cách 2 — chạy máy chủ tĩnh (khuyến nghị khi phát triển)**

```bash
cd bank-admin
python -m http.server 8080
```

Sau đó mở http://localhost:8080.

## Chia sẻ link cho máy khác

Máy chủ tĩnh kèm nén gzip (cần Node.js):

```bash
cd bank-admin
node tools/serve.js . 8088
```

- **Cùng mạng LAN**: mở `http://<IP-máy-chủ>:8088` (ví dụ `http://192.168.1.203:8088`).
  Nếu không vào được, kiểm tra tường lửa Windows cho cổng 8088.
- **Link công khai**: tạo đường hầm tạm thời bằng SSH:
  `ssh -T -R 80:127.0.0.1:8088 nokey@localhost.run` — lệnh sẽ in ra địa chỉ `https://…lhr.life`.
  Đường hầm chỉ tồn tại khi máy chủ và tiến trình SSH còn chạy.


## Đồng bộ dữ liệu giữa các thiết bị

Dữ liệu thêm mới được lưu trên **Supabase** (Postgres + REST API) nên mọi thiết bị mở trang đều
đọc/ghi cùng một nguồn — miễn phí, không cần máy chủ riêng:

- Không cần đăng nhập hay token trên từng máy; publishable key nằm trong `assets/js/sync.js`
  (khoá công khai, bảo vệ bằng Row Level Security).
- Ba bảng dữ liệu: `synced_transactions`, `synced_customers`, `removed_customers`
  (xem [supabase-schema.sql](supabase-schema.sql)).
- Máy khác đang mở sẵn: bấm **Đồng bộ → Tải dữ liệu mới** để cập nhật mà không cần tải lại trang.
- Gói miễn phí: 500 MB database; project tự tạm dừng sau ~1 tuần không hoạt động
  (vào dashboard bấm *Restore* là chạy lại, dữ liệu vẫn còn).
- Lưu ý: chính sách RLS đang cho phép ghi công khai — phù hợp bản demo, không dùng cho dữ liệu thật
  khi chưa bổ sung đăng nhập.

![Đồng bộ dữ liệu](docs/preview-sync.png)

## Cấu trúc thư mục

```
bank-admin/
├── index.html                 # Khung giao diện: sidebar, header, modal
├── supabase-schema.sql        # Câu lệnh tạo bảng Supabase cho phần đồng bộ
├── assets/
│   ├── css/
│   │   ├── app.css            # Thành phần riêng: sidebar, modal, bảng, toast
│   │   └── fonts.css          # @font-face của Inter (đã lưu cục bộ)
│   ├── js/
│   │   ├── data.js            # Sinh dữ liệu mẫu (khách hàng, giao dịch, số liệu)
│   │   └── app.js             # Điều hướng, bảng, phân trang, modal, sự kiện
│   ├── img/                   # Logo, ảnh đại diện, favicon
│   ├── fonts/                 # Inter woff2 (latin, latin-ext, vietnamese)
│   └── vendor/                # Tailwind, Lucide, Chart.js (bản cục bộ)
└── docs/                      # Ảnh chụp giao diện
```

## Tính năng

- **Tổng quan**: 4 thẻ số liệu 9 tháng đầu năm 2026 (khách hàng, dư nợ tín dụng, tiền gửi, tổng tài sản),
  biểu đồ cơ cấu tín dụng/tiền gửi (Chart.js) và danh sách giao dịch gần đây.
- **Quản lý khách hàng**: 1.000 khách hàng, tìm kiếm theo tên/ID/số tài khoản (có hiệu ứng tải), phân trang 7 dòng/trang,
  xem dữ liệu tài chính, thêm khách hàng mới, xóa khách hàng kèm hộp thoại xác nhận.
- **Thêm khách hàng**: biểu mẫu tự sinh ID kế tiếp, kiểm tra tên/số tài khoản/số dư, chặn ID trùng; khách hàng mới
  xuất hiện đầu danh sách và được tính vào tổng số khách hàng.
- **Dữ liệu tài chính**: hộp thoại hiển thị số dư, thuế, tiến độ giải ngân/đồng bộ… Nhấn vào dòng **Số dư hiện tại**
  để mở khối hạn mức giao dịch.
- **Quản lý giao dịch**: 1.000 giao dịch, lọc theo ngày/loại/trạng thái, phân trang, xem chi tiết và thêm giao dịch mới
  (ID gợi ý sẵn và có thể sửa, kiểm tra trùng ID/số tiền/thời gian, tự nhận diện ghi nợ hay ghi có).
- **Tài khoản & Bảo mật**: hồ sơ quản trị, đổi mật khẩu có kiểm tra dữ liệu và danh sách phiên đăng nhập gần đây.
- **Phân quyền Chi nhánh**: danh sách chi nhánh và ma trận phân quyền theo vai trò.
- **Quảng cáo**: thống kê chiến dịch, bật/tắt từng chiến dịch trực tiếp trên bảng.
- **Yêu cầu**: duyệt hoặc từ chối yêu cầu, số đếm trạng thái cập nhật ngay.
- **Báo cáo & Thống kê**: chỉ số quý và hai biểu đồ (doanh thu theo chi nhánh, cơ cấu sản phẩm).
- **Cài đặt hệ thống**: cấu hình thông tin, tuỳ chọn thông báo và đăng xuất khỏi mọi thiết bị.
- **Điều hướng**: dùng hash (`#/tong_quan`, `#/quan_ly_khach_hang`, `#/giao_dich`), hỗ trợ Back/Forward và tải lại trang.
- **Giao diện**: sidebar trượt trên mobile, bảng cuộn ngang, hộp thoại cuộn được trên màn hình thấp,
  hỗ trợ bàn phím (Esc đóng, Tab giữ focus trong hộp thoại), có thông báo nổi (toast).

## Ghi chú kỹ thuật

- Không có bước build: Tailwind Play CDN (`assets/vendor/tailwind-play.js`) tạo CSS trực tiếp trong trình duyệt,
  bao gồm cả các lớp được chèn động bằng JavaScript.
- Biểu tượng dùng Lucide với thuộc tính `data-lucide`; sau khi chuyển thành SVG, thuộc tính được gỡ bỏ để tránh xử lý lặp.
- Dữ liệu mẫu sinh bằng bộ sinh số giả ngẫu nhiên có hạt giống cố định, nên mỗi lần tải lại cho cùng kết quả.
  Các mục thêm/xoá được lưu trên Supabase nên giữ nguyên khi tải lại và đồng bộ giữa các thiết bị.
- Bốn thẻ số liệu ở trang Tổng quan lấy theo công bố kết quả 9 tháng đầu năm 2026 của Techcombank
  (19,1 triệu khách hàng; dư nợ tín dụng 961,4 nghìn tỷ; tiền gửi 692,1 nghìn tỷ; tổng tài sản 1,3 triệu tỷ đồng).
  Các bảng khách hàng/giao dịch vẫn là dữ liệu mô phỏng.
- Dữ liệu mẫu sinh trong trình duyệt; riêng khách hàng/giao dịch do người dùng thêm được lưu trên Supabase
  nên không mất khi tải lại trang và đồng bộ giữa các thiết bị.

## Khác biệt so với trang tham chiếu

- Sửa lỗi biểu tượng: bản gốc khai báo `<i lucide="...">` nhưng Lucide đọc thuộc tính `data-lucide`,
  nên toàn bộ icon không hiển thị. Bản này dùng đúng thuộc tính để icon hoạt động.
- Bảo đảm 1.000 khách hàng có ID duy nhất (bản gốc sinh trùng một số mã như `KH00300`).
- Bảng khách hàng vừa khung màn hình desktop; trước đây cột “Hành Động” bị khuất.
- Đã bỏ banner “Thông báo bảo trì hệ thống” ở đầu trang và mở khóa chức năng **Thêm Khách Hàng Mới**.
- Toàn bộ mục trong nhóm “Hệ Thống & Vận Hành” đã bỏ trạng thái vô hiệu hóa và được xây dựng thành trang chức năng
  (trước đây chỉ hiện thông báo bảo trì).
- Bổ sung xác nhận trước khi xóa, hộp thoại chi tiết giao dịch và luồng đăng xuất/đăng nhập lại.
- Thêm biểu mẫu **Thêm Giao Dịch** với ID gợi ý sẵn (có thể nhập tay), kiểm tra dữ liệu và cập nhật ngay vào bảng.
