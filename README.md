# Mạch

Sổ nhật trình thói quen cá nhân. Web tĩnh, không build step, chạy offline sau lần mở đầu tiên.
Thiết kế đầy đủ: [`docs/blueprint-v2.1.md`](docs/blueprint-v2.1.md).

**Trạng thái: Chặng 0 — nền đã dựng.** Chưa có logic, chưa có schema.

---

## 3 habit dogfood (Chặng 6 · 21 ngày)

| Habit | Loại (`kind`) | Lịch | Bản đầy đủ | Bản tối giản (chấm nhỏ trong ô) |
| --- | --- | --- | --- | --- |
| **Đi tập** | `binary` | `timesPerWeek` · 4 | Một buổi tập đủ giáo án | ≥ 15 phút vận động tại nhà |
| **Đọc sách** | `duration` · 25 phút | `daily` | ≥ 25 phút (auto-tick từ Pomodoro) | ≥ 5 phút, hoặc đọc 1 trang |
| **HSK** | `binary` (MVP) → `counter` (V1.5) | `daily` | Một bài học / phiên ôn đầy đủ | Ôn 5 từ cũ |

Ba habit này phủ đủ ba nhánh lịch của engine: `timesPerWeek` · `daily` + thời lượng · `daily` + binary.

> Cột **Bản tối giản** là đề xuất để bắt đầu — sửa thẳng ở đây nếu chưa đúng ý. Luật: định nghĩa phải
> chốt **trước** ngày dogfood đầu tiên và không được nới giữa chừng.

### Hai habit vào ở Chặng 7

| Habit | Loại | Lịch | Bản đầy đủ | Bản tối giản |
| --- | --- | --- | --- | --- |
| **Phiên dịch báo** | `duration` · 15 phút | `weekdays` | ≥ 15 phút | 1 đoạn |
| **IELTS Writing & Speaking** | `duration` · 20 phút | `timesPerWeek` · 3 | Cả 2 kỹ năng, mỗi kỹ năng ≥ 20 phút | 1 trong 2 kỹ năng, ≥ 20 phút |

### Hai điểm mở của v2 — đã chốt (v2.1)

1. **"Đọc sách"** bị gõ lặp — chỉ là **1 habit**.
2. **"IELTS Writing & Speaking"** giữ gộp làm 1 habit (không vượt trần 5), nhưng định nghĩa chặt:
   2 kỹ năng mới là bản đầy đủ; 1 kỹ năng ≥ 20 phút chỉ là bản tối giản.

---

## Chạy

**Đừng mở `index.html` bằng double-click.** Trên `file://` IndexedDB và service worker không chạy.

- **Dùng thật:** GitHub Pages → cài thành app (PWA).
- **Thử trên máy:** trong thư mục `mach`, chạy `python -m http.server 8000` rồi mở `http://localhost:8000`.

## Cấu trúc

```
mach/
├── index.html        trang duy nhất
├── style.css         6 biến màu Y6 + khối dark + @font-face Lexend
├── app.js            khởi động: theme, ngôn ngữ, đăng ký service worker
├── constants.js      mọi hằng số — nguồn sự thật duy nhất
├── i18n.js           { vi, en } + t(key) — mọi chữ trên màn hình đi qua đây
├── manifest.json     khai báo PWA
├── sw.js             service worker: precache + cache-first
├── engine/           4 module thuần (Chặng 2). streak ↮ intensity: KHÔNG import lẫn nhau
│   ├── dates.js  streak.js  intensity.js  summary.js
├── icons/            icon PWA (svg + png 192/512 + maskable)
├── vendor/           không CDN — mọi thứ nằm trong repo
│   ├── dexie.mjs     Dexie 4.4.7 (Apache-2.0)
│   └── fonts/        Lexend variable woff2: latin, latin-ext, vietnamese (OFL)
└── docs/blueprint-v2.1.md
```

## Luật khi sửa code

- **Mỗi lần đẩy bản mới:** tăng `VERSION` trong `sw.js`. Quên → máy đã cài chạy mãi bản cũ.
- **Thêm file mới:** thêm vào mảng `SHELL` trong `sw.js`, nếu không file đó không có khi offline.
- **Không request ra ngoài.** Không CDN, không Google Fonts, icon vẽ bằng SVG inline.
- **Màu:** chỉ dùng 6 biến `--y6-*`. Dark mode chỉ định nghĩa lại đúng 6 biến đó.
- **Chữ:** chỉ qua `t(key)`.
- **Hằng số:** chỉ trong `constants.js`. Ngày seal = `today − BACKFILL_DAYS`, không viết số riêng.

## Giả định cần Phú xem lại

- **Màu thứ 6 của Y6 (`--y6-accent`, viền "hôm nay")**: blueprint chỉ ghi 5 mã màu (`#F8F7F3`, `#E5DCCB`,
  `#8DA9B5`, `#4D6D82`, `#22333F`) và nói "viền accent" mà không cho mã. Tạm chọn đất nung `#B5643C`
  (tối: `#D98A5F`). Nếu bản v1 có mã accent khác, đổi ở `style.css`.
- **Bảng màu dark** là đề xuất: thang 4 bậc tự đảo (bậc 3 sáng nhất trên nền tối).

## Nghiệm thu Chặng 0

1. Mở URL GitHub Pages trên Chrome/Edge laptop, đợi bảng tự kiểm hiện **✓ Service worker · sẵn sàng offline**.
2. Bấm biểu tượng **Cài đặt** trên thanh địa chỉ → cài Mạch thành app.
3. **Tắt wifi**, mở app từ icon trên desktop.
4. Thấy **"Xin chào"** bằng **font Lexend** (✓ Font Lexend) → bấm **Tối / Sáng** đổi được → bấm **EN** thấy "Hello".

Nếu chữ về font hệ thống: `@font-face` hoặc đường dẫn trong `sw.js` sai — sửa ngay ở Chặng 0.
