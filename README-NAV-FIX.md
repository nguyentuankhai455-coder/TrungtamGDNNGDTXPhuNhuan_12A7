# 12A7 – Universal Navigation Fix

Bản sửa lần này không chỉ tăng z-index/khai báo sticky. Script tạo placeholder giữ đúng vị trí menu và chuyển menu sang fixed khi người dùng cuộn qua vị trí ban đầu; nhờ vậy tránh lỗi sticky do ngữ cảnh cuộn/overflow của một số trang. Khi cuộn ngược lên, menu trở lại đúng vị trí trong luồng trang.

## Cài đặt
1. Sao lưu thư mục `assets` hiện tại.
2. Chép đè đúng 4 file trong ZIP: `assets/site.css`, `assets/app.js`, `public/assets/site.css`, `public/assets/app.js`.
3. Mở lại trang bằng Ctrl+F5.

Không thay đổi dữ liệu Google Sheets, Firebase Auth/Realtime Database hoặc Member API.
