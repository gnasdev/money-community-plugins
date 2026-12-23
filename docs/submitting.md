# Gửi plugin vào danh mục

1. Repo plugin public, có `README.md`, `LICENSE`, `manifest.json`.
2. Tạo GitHub release có tag **đúng bằng** `version` (không có `v`), đính kèm `manifest.json`, `main.js`, `styles.css` (nếu có). Đừng sửa file của release đã gửi: hash sẽ lệch và app từ chối.
3. Tính hash: `shasum -a 256 manifest.json main.js styles.css`.
4. Mở pull request vào repo này:
   - thêm một mục vào `community-plugins.json`;
   - thêm bản ghim vào `community-plugin-versions.json`.
5. CI chạy `scripts/validate.mjs`. Chủ repo đọc mã rồi gộp.

Phiên bản mới cũng đi bằng pull request: chỉ thêm bản ghim mới. Bản ghim đã gộp không được sửa.

## Luật

- Mã đọc được. Không làm rối mã.
- Không đọc token, cookie, `localStorage` hay IndexedDB của ứng dụng.
- Không gửi dữ liệu người dùng ra ngoài. Nếu plugin cần gọi mạng, ghi rõ trong README máy chủ nào và gửi gì.
- Không tải thêm mã để chạy, không tự cập nhật, không quảng cáo, không đo đạc ngầm.

Vi phạm thì plugin bị gỡ khỏi danh mục và vào blocklist.
