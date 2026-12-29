# 12A7 — Giai đoạn 02.03: Digital Library

## Phạm vi
- Nâng cấp trực tiếp `hoctap.html` thành thư viện học liệu số.
- Giữ nguyên khu vực thời khóa biểu và ảnh `tkb.png`.
- Giữ nguyên nguồn Google Sheets hiện tại: `A7.GIDS.docs` (GID `782348969`).
- Giữ nguyên cấu trúc dữ liệu 2 cột: mô tả tài liệu và URL. Không yêu cầu thêm cột hoặc tạo dữ liệu giả.
- Không thay đổi Firebase, Member API, xác thực, `assets/app.js` hoặc các trang khác.

## Tính năng
- Giao diện Digital Library theo nhận diện navy/champagne của website.
- Thống kê tổng tài liệu, liên kết Google Drive và URL PDF nhận diện được.
- Tìm kiếm không phân biệt dấu.
- Lọc Tất cả / Google Drive / PDF / Khác dựa trên URL thực tế.
- Mở liên kết tài liệu gốc ở tab mới; chỉ chấp nhận HTTP/HTTPS.
- Nút tải lại dữ liệu, trạng thái tải và lỗi rõ ràng.
- Responsive desktop/mobile và hỗ trợ reduced motion.

## Tệp cập nhật
- `hoctap.html` và `public/hoctap.html`
- `assets/digital-library.css`, `assets/digital-library.js`
- `public/assets/digital-library.css`, `public/assets/digital-library.js`

## Triển khai
Giải nén và chép đúng cấu trúc vào repository, commit/push rồi deploy theo cấu hình Render hiện tại. Sau deploy, kiểm tra `hoctap.html`, tìm kiếm, từng bộ lọc, liên kết mở tài liệu và thời khóa biểu. Môi trường đóng gói không gọi trực tiếp Google Sheets nên cần xác nhận dữ liệu thật sau deploy.
