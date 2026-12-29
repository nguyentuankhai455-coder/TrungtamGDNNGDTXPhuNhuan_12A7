# 12A7 — Giai đoạn 02.05: Homepage 2.0

## Phạm vi cập nhật
- Nâng cấp trực tiếp `index.html` và `public/index.html`.
- Bổ sung khu vực Trung tâm điều hướng với liên kết đến Báo bài, Góc học tập/Thư viện số, Thông báo và Thành viên.
- Bổ sung phần giới thiệu ngắn về không gian học tập 12A7.
- Responsive cho desktop, tablet và điện thoại; có trạng thái hover/focus tự nhiên, dùng semantic links.

## Tương thích
- Không thay đổi `assets/app.js`, Google Sheets GID, Firebase Auth/Realtime Database, Member API hoặc logic tải tin tức.
- Giữ nguyên banner, hero, danh sách tin tức và các liên kết hiện có.
- CSS được nhúng trong hai trang chủ để patch độc lập, không cần thay stylesheet dùng chung.
- Hai bản root/public được cập nhật cùng một cấu trúc.

## Triển khai
1. Sao lưu repository.
2. Giải nén patch và chép `index.html` vào thư mục gốc, `public/index.html` vào `public/`.
3. Commit và push lên nhánh đang triển khai.
4. Render Static Site → Manual Deploy → Deploy latest commit.
5. Mở trang chủ và hard refresh (Ctrl+F5).

## Kiểm thử
Đã kiểm tra cấu trúc HTML cơ bản, các liên kết nội bộ được tham chiếu trong patch và sự hiện diện của các thành phần 02.05. Chưa xác nhận deploy hoặc dữ liệu runtime trên Render.
