# Viết plugin

Mô hình lấy theo Obsidian. Một plugin gồm ba file đính kèm trong GitHub release:

| File | Bắt buộc | Nội dung |
| --- | --- | --- |
| `manifest.json` | có | Thông tin plugin |
| `main.js` | có | Một file CommonJS, `require("gnas")`, `module.exports = class extends Plugin` |
| `styles.css` | không | CSS, được gỡ khi plugin tắt |

## manifest.json

```json
{
  "id": "my-report",
  "name": "Báo cáo của tôi",
  "version": "1.0.0",
  "minAppVersion": "1.0.0",
  "author": "Tên bạn",
  "description": "Một câu mô tả.",
  "apps": ["money"]
}
```

Bắt buộc có đủ các trường trên:

- `id`: chữ thường, số và dấu gạch nối; tối đa 64 ký tự; không kết thúc bằng `plugin`.
- `name`, `author`, `description`: tối đa 60, 80 và 300 ký tự.
- `version`, `minAppVersion`: dạng `x.y.z`, không có số 0 đứng đầu. `minAppVersion` là phiên bản API plugin, hiện là `1.0.0`.
- `apps`: phải có `money`; giá trị hợp lệ là `engreel` và `money`.

Tuỳ chọn: `authorUrl`, `fundingUrl` (địa chỉ `https://`, tối đa 300 ký tự).

Giới hạn cỡ file: `manifest.json` 4 KiB, `main.js` 1 MiB, `styles.css` 200 KiB.

## API

Xem [`types/gnas.d.ts`](../types/gnas.d.ts). Chỉ có module `gnas`; không import được gói npm, hãy đóng gói chúng vào `main.js`.

- Đăng ký mọi thứ trong `onload`; chạy quá 10 giây bị coi là lỗi. Dùng `register`, `registerDomEvent`, `registerInterval` để được dọn khi tắt.
- Dữ liệu app (`app.money`) chỉ đọc.
- `loadData`/`saveData` lưu trên trình duyệt của người dùng, không đồng bộ giữa thiết bị.
- Không dùng `innerHTML` với dữ liệu người dùng.
- Plugin chỉ chạy trên web, không chạy trong app iOS và Android.

## Thử trước khi gửi

Chép ba file vào một release trên repo của bạn rồi làm theo [submitting.md](submitting.md). Chưa có cách nạp plugin từ máy vào app production.
