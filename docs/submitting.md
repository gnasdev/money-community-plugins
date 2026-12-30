# Gửi plugin vào danh mục

1. Repo plugin public, có `README.md`, `LICENSE`, `manifest.json`.
2. Tạo GitHub release đính kèm `manifest.json`, `main.js`, `styles.css` (nếu có). Tag là `version` (không có `v`); tag khác thì phải ghi vào `tag` của bản ghim. Đừng sửa file của release đã gửi: hash sẽ lệch và app từ chối.
3. Tính hash: `shasum -a 256 manifest.json main.js styles.css`.
4. Mở pull request vào repo này, sửa hai file dưới đây.
5. CI chạy `scripts/validate.mjs`: tải file từ release, kiểm cỡ, hash và `manifest.json`. Chủ repo đọc mã rồi gộp.

Thêm một mục vào mảng trong `community-plugins.json`:

```json
{
  "id": "my-report",
  "name": "Báo cáo của tôi",
  "author": "Tên bạn",
  "description": "Một câu mô tả.",
  "repo": "ten-ban/my-report",
  "apps": ["money"]
}
```

`id` phải trùng `id` trong `manifest.json`. `apps` ở đây chỉ ghi `money`; plugin dùng cho cả engreel thì gửi thêm vào [engreel-community-plugins](https://github.com/gnasdev/engreel-community-plugins). App hiển thị `README.md` của repo; muốn file khác thì thêm `"readme": "đường/dẫn.md"`.

Thêm bản ghim vào `community-plugin-versions.json`, dưới khoá là `id`:

```json
"my-report": [
  {
    "version": "1.0.0",
    "tag": "1.0.0",
    "minAppVersion": "1.0.0",
    "reviewedAt": "2026-01-31",
    "files": {
      "manifest.json": "<sha256>",
      "main.js": "<sha256>",
      "styles.css": "<sha256>"
    }
  }
]
```

`version` và `minAppVersion` phải trùng `manifest.json`. Bỏ dòng `styles.css` nếu không có file này.

Phiên bản mới cũng đi bằng pull request: chỉ thêm bản ghim mới vào mảng. Bản ghim đã gộp không được sửa, và chỉ được xoá khi id (hoặc phiên bản) đã nằm trong `community-plugins-removed.json` hay `community-plugin-blocklist.json`. Đổi `repo` thì CI tải lại mọi bản ghim từ repo mới. Khi push lên `main`, CI so với commit trước đó; mỗi ngày CI tải lại và so hash mọi bản ghim.

Bộ kiểm áp cùng giới hạn với app: phiên bản `x.y.z` không có số 0 đứng đầu, `minAppVersion` không cao hơn API hiện có (`1.0.0`, sửa `API_VERSION` trong `scripts/validate.mjs` khi app tăng API), id tối đa 64 ký tự, `name` 60, `author` 80, `description` 300.

## Luật

- Mã đọc được. Không làm rối mã.
- Không đọc token, cookie, `localStorage` hay IndexedDB của ứng dụng.
- Không gửi dữ liệu người dùng ra ngoài. Nếu plugin cần gọi mạng, ghi rõ trong README máy chủ nào và gửi gì.
- Không tải thêm mã để chạy, không tự cập nhật, không quảng cáo, không đo đạc ngầm.

Vi phạm thì plugin bị gỡ khỏi danh mục và vào blocklist.
