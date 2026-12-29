# 12A7 — Giai đoạn 02.04: Notice Center

## Phạm vi
- Nâng cấp trực tiếp trang `thongbao.html` hiện có.
- Giữ nguyên đăng nhập Firebase Authentication, trạng thái đã đọc trong Firebase Realtime Database và Member API hiện tại.
- Giữ nguyên Google Sheets thông báo GID `278890008` và cấu trúc 4 cột hiện tại: số thứ tự, người gửi, người nhận, nội dung.
- Không thêm tab Google Sheets, không tạo hệ thống tài khoản mới và không thay đổi API/Firebase rules.

## Cải tiến
- Tìm kiếm tức thời theo số thông báo, người gửi, người nhận và nội dung.
- Tìm kiếm không phân biệt dấu tiếng Việt.
- Lọc Tất cả / Chưa đọc / Đã đọc.
- Hiển thị số kết quả phù hợp trên tổng số thông báo.
- Giữ nguyên thao tác đánh dấu từng thông báo và đánh dấu tất cả đã đọc.
- Giữ nguyên thống kê tổng/chưa đọc/đã đọc, nhật ký hoạt động và lựa chọn quyền riêng tư.

## Tệp cập nhật
- `thongbao.html`
- `public/thongbao.html`

Hai bản HTML được đồng bộ giống hệt nhau. Không cần thay `assets/app.js`, Firebase config hoặc Member API.

## Kiểm tra
- Kiểm tra cú pháp JavaScript nội tuyến bằng Node.js.
- Kiểm tra hai bản root/public giống hệt nhau.
- Cần kiểm thử dữ liệu thông báo thật và trạng thái đọc trên website sau khi deploy.

## Triển khai
1. Sao lưu repository hiện tại.
2. Giải nén gói và chép hai tệp theo đúng cấu trúc, cho phép ghi đè.
3. Commit và push lên nhánh đang dùng.
4. Deploy theo cấu hình Render hiện tại.
5. Đăng nhập tài khoản 12A7, kiểm tra tìm kiếm, ba bộ lọc, đánh dấu đã đọc và badge chuông trên thanh điều hướng.
