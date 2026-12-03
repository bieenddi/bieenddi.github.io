# Những tấm lòng nhân ái – Sách lật online

Kỷ yếu **10 năm Hội Bảo trợ người khuyết tật và trẻ mồ côi tỉnh Tuyên Quang (2015–2025)** dưới dạng sách lật trên web.

Xem online: <https://bieenddi.github.io/>

## Tính năng

- Lật trang 3D trên màn hình ngang; xem từng trang trên điện thoại / màn hình dọc.
- Sau trang cuối, lật thêm một lần để gập sách lại và hiện bìa sau (`#bia-sau`). Nội dung bìa sau nằm trong `<template id="back_cover_art">` ở `index.html`.
- Điều hướng: bấm vào nửa phải / trái của sách, vuốt, phím ← → (PageUp/PageDown, Space, Home, End), thanh công cụ có nhập số trang.
- Phóng to trang đang xem (phím `Z`), toàn màn hình (phím `F`), giao diện sáng / tối.
- Link giữ đúng trang, ví dụ `https://bieenddi.github.io/#trang=12`. Xoay máy không bị mất trang.
- Tải trang đang xem trước, rồi tải dần 10 trang kế tiếp và phần còn lại của sách ở chế độ nền (bỏ qua khi máy bật tiết kiệm dữ liệu). Trang dùng ảnh 1000px (~80 KB); ảnh gốc chỉ tải khi phóng to.
- Icon nhúng SVG ([Remix Icon](https://remixicon.com), Apache-2.0), không tải font ngoài.

## Cấu trúc

| File / thư mục                 | Nội dung                                                      |
| ------------------------------ | ------------------------------------------------------------- |
| `index.html`                   | Khung trang, thẻ chia sẻ (Open Graph), thanh công cụ          |
| `style.css`                    | Giao diện, hiệu ứng lật trang                                 |
| `script.js`                    | Toàn bộ logic: tạo trang, điều hướng, tải ảnh, phóng to       |
| `assets/images/pages/`         | Ảnh gốc từng trang `page1.webp` … `page74.webp` (1929×1614)   |
| `assets/images/pages/sm/`      | Bản thu nhỏ 1000px của từng trang                              |
| `assets/images/og-cover.jpg`   | Ảnh xem trước khi chia sẻ link                                |

## Chạy trên máy

```bash
python -m http.server 8000
```

Rồi mở <http://localhost:8000>. Hoặc dùng extension **Live Server** của VS Code.

## Thay nội dung sách

1. Đặt ảnh các trang vào `assets/images/pages/` theo tên `page1.webp`, `page2.webp`, … (trang 1 là bìa).
2. Tạo bản thu nhỏ rộng 1000px cùng tên trong `assets/images/pages/sm/`.
3. Sửa `TOTAL_PAGES` ở đầu `script.js`. Nếu tỉ lệ ảnh khác 1929×1614, sửa `--page-ratio` trong `style.css`.

## Nguồn

Giao diện sách lật dựa trên dự án [web-flip_book](https://github.com/fchavonet/web-flip_book) của Fabien Chavonet ([@fchavonet](https://github.com/fchavonet)).
