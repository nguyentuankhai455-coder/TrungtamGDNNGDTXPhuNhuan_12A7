# 12A7 — Bản sửa lỗi kết nối Google Sheets cho Lịch 02.01

## Nguyên nhân

Bản trước tải trực tiếp URL `pub?...&output=tsv` bằng `fetch()`. Trên trình duyệt người dùng, yêu cầu có thể bị chặn ở tầng mạng/CORS và trả về `TypeError: Failed to fetch`. Đây là lỗi kết nối trước khi bộ phân tích tiêu đề TSV được chạy.

## Cách sửa

- Bỏ `fetch()` trực tiếp tới URL TSV.
- Dùng lại `window.A7.loadGViz()` đã có trong `assets/app.js` của website 12A7. Bộ kết nối này tải Google Visualization qua JSONP, không yêu cầu `fetch()` cross-origin.
- Gắn GID của tab lịch: `1586247657`.
- Giữ nguyên giao diện, bộ lọc, chế độ tháng/tuần/danh sách và bộ xử lý sự kiện.
- Đồng bộ bản root và `public/`; cập nhật query version thành `02.01-gviz2` để tránh cache mã JavaScript cũ.

## Tệp cần thay thế khi deploy

Với Render Node Web Service phục vụ từ `public/`, tối thiểu cần có:

- `public/lich.html`
- `public/assets/calendar.js`
- `public/assets/calendar.css`

Tuy nhiên, nên giữ cả bản root và `public/` đồng bộ như trong gói này. `assets/app.js` hiện hữu phải được giữ nguyên vì lịch dùng `window.A7.loadGViz()` từ tệp đó. Không thay thế `app.js` bằng bản khác.

## Triển khai

1. Giải nén gói ZIP.
2. Sao chép các tệp trong gói vào thư mục dự án, giữ nguyên cấu trúc thư mục và cho phép ghi đè.
3. Không ghi đè hoặc xóa `assets/app.js` / `public/assets/app.js`.
4. Commit và push bằng GitHub Desktop để Render deploy.
5. Mở `https://trungtamgdnngdtxquanphunhuan-12a7.onrender.com/lich.html`, nhấn `Ctrl + F5` để tải lại không dùng cache.

## Kiểm thử

Đã kiểm tra cú pháp JavaScript và đồng bộ hai bản calendar.js. Cần kiểm tra thêm trên website sau deploy để xác nhận quyền truy cập thực tế vào tab Google Sheets và dữ liệu trả về. Nếu có lỗi sau sửa, thông báo mới sẽ phân biệt lỗi kết nối Google Sheets với lỗi định dạng hàng tiêu đề.
