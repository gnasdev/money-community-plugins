# Plugin chạm được những gì

Plugin chạy ngay trong trang của money, giống Obsidian. API `gnas` không đưa token hay hàm ghi, nhưng đó **không phải hàng rào**. Khi trang đang mở, mã plugin có thể:

- làm thay bạn mọi việc bạn làm được trong ứng dụng, kể cả xoá dữ liệu hoặc xoá tài khoản;
- đọc và sửa mọi thứ trên màn hình, `localStorage` và IndexedDB của ứng dụng;
- gửi dữ liệu ra mạng;
- hiện hộp đăng nhập giả hoặc gọi hộp đăng nhập Google.

Trên web, token đăng nhập nằm trong cookie `HttpOnly`: mã trong trang không đọc được và máy chủ không trả token cho trang. Quyền quản trị không dùng được từ trang ứng dụng. Plugin cũng không chạm được secret phía server.

Những gì đang bảo vệ người dùng: chế độ hạn chế bật mặc định, cảnh báo trước khi bật, duyệt tay từng phiên bản, ghim SHA-256, blocklist thu hồi từ xa, plugin tắt trên bản di động. Duyệt mã không bảo đảm phát hiện mọi mã xấu.

Người dùng gặp sự cố: mở app với `?restricted=1` rồi gỡ plugin. Nếu nghi plugin độc, đăng xuất và xoá dữ liệu trang của trình duyệt.

Báo lỗ hổng: dùng **Security → Report a vulnerability** của repo này.
