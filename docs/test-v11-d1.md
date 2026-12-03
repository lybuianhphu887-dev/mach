# Kiểm thử hồi quy — v1.7.0 (đề v11 Đợt 1)

Ngày 3/12/2026 · localhost:8765 (devserver gửi đủ header của `_headers`) + nep-ember.pages.dev bản 1.7.0.
Chạy thật: CLI (node/python), trình duyệt (Browser pane, bắt `error` / `unhandledrejection` / `securitypolicyviolation`), click và phím thật.

**Tổng: 27 / 28 mục PASS** (1 mục cần duyệt: chữ "streak" ở EN) sau khi sửa 4 lỗi tìm thấy trong lúc test (bảng cuối). Lỗi Console: **0** ở lần chạy cuối.
Cảnh báo CSP: **0 từ code của Nếp**; 2 từ script Google Sign-In (xem `csp-report.md`).

## Tầng 1 · Tĩnh

| Mục | Kết quả |
| --- | --- |
| Cú pháp 44 file JS + 3 .mjs, 164 import tương đối, tên được export | PASS |
| `APP_VERSION` = `CACHE_VERSION` = `changelog[0]` = 1.7.0 | PASS |
| 55 mục SHELL của sw.js có trên đĩa; 32 module tới được từ app.js đều có trong SHELL (gồm boot.js, privacy.css) | PASS |
| i18n: 616 = 616 khoá, placeholder khớp, 0 khoá chết, `lint_i18n.py` 0 vi phạm | PASS |
| Từ cấm VI (`bạn`, `Chúc mừng`, `!`, `khối`) | PASS — chỉ `Bạn cùng bàn` (tên giọng, đã miễn trừ có chủ đích) |
| Từ cấm EN (`streak`, `block`, …) | **CẦN DUYỆT** — xem "Chưa sửa" |
| SQL Worker: 73 `prepare()`, 0 nối chuỗi, 0 `.exec()` D1 | PASS |
| `esc()`: mọi chữ người dùng (tên nếp/việc/ghi chú/phòng/thành viên/kèo) vào innerHTML đều qua `esc()` hoặc textContent/fillText | PASS |

## Tầng 2 · Logic

| Mục | Kết quả |
| --- | --- |
| Test engine | PASS 42/42 |
| Nếp `keeping` không đổi E/W/H, điểm, pin | PASS 5/5 |
| Đếm số: chạm mục tiêu → done · dưới → progress · 0 → xoá log (cả test node lẫn bấm thật 1→20→19→0) | PASS |
| Tường lửa Phòng: phiên `manual` và `importedAt` bị loại, trần 60 phút/phiên | PASS 5/5 |
| Nghỉ không ghi gì (chỉ RAM): sau Màn Nghỉ chỉ có đúng 1 focusSession, không log | PASS |
| Lùi nhịp + cầu dao (sync.js thật, fetch giả): 429+Retry-After · 503 · 5 lần mất mạng · 400/401 không tính · thành công reset · `online` · tab ẩn | PASS 25/25 |

## Tầng 3 · Trình duyệt

| Màn / luồng | Kết quả |
| --- | --- |
| Hôm nay: tick / bỏ tick / Làm gọn / đếm / Hoàn tác | PASS |
| Menu ⋯: Sửa · chuyển tầng hai chiều · Lên/Xuống + về tự xếp · Tạm gác · Cất đi + Lấy lại · Xoá hẳn (hộp nói số ngày mất) + Hoàn tác | PASS |
| Thêm việc Enter ×3 trường hợp (mặc định · Chọn ngày · ô phút) · bước nhỏ Enter · gắn nếp · sửa tên tại chỗ · xoá việc cha kéo việc con + Hoàn tác trả đủ | PASS |
| Lưới: Cả ngày / Từng nếp, đủ lớp ô (rỗng, mực, nửa ô, xanh đá, nghỉ), vạch tháng, mốc, dẫn hướng, ghim ngày, ← Hôm qua | PASS |
| Ghi chú "Đã lưu" · Khoá sổ (giả giờ 21:00) → con dấu `closed · 42` | PASS |
| Tập trung: từ topbar · ▾ Chuẩn bị phiên · việc có phút (15m) · Thử 2 phút · Space tạm dừng/tiếp · Bãi đỗ → vào Kho · sang Màn Nghỉ (đếm lùi, không tự chạy tiếp) | PASS |
| Hộp phiên: xoá + Hoàn tác (hàng hiện lại) · ghi bù 30 phút → `manual`, tự đánh dấu nếp `auto` | PASS |
| Nhìn lại: 4 tháng / Cả năm / Trước–Sau · lưới từng nếp · ô số không cắt chữ · Kệ (có thẻ mờ) · tìm ghi chú không dấu → có dấu + tô | PASS |
| Kho & Cài đặt: sức chứa · Tạm gác thêm/xoá · Sáng/Tối/Theo máy · VI↔EN (bánh răng đổi `Cài đặt`/`Settings`) · 90→135% · Gọn/Thoáng · xuất `nep-2026-12-03.json` · xem trước nhập | PASS |
| Phòng: trạng thái trống có Bé Than Hồng · thẻ PNG (dữ liệu giả, tên 40 + kèo 80 ký tự) | PASS (sau sửa) |
| Mới: `_headers` lên đúng trên Pages · `/health` → `{"ok":true,"db":"up","version":"1.7.0"}`, cache 30s · dải "Chưa đồng bộ được" khi 503, không gọi lại, tick vẫn ghi IndexedDB | PASS |
| Mới: 5 tiểu tiết — 320px chạy đồng hồ: pill `0′`, không tràn · hover tắt trên cảm ứng · Nhìn lại 2 cột từ 1024px · bo góc · CSS chết | PASS |
| Ma trận 390×844 + 1280×800 × Sáng/Tối × 125/135%: `scrollWidth ≤ innerWidth` cả 5 màn · nút topbar 44px · không vân giấy ở Tối | PASS (sau sửa) |

## Lỗi tìm thấy trong lúc test

| Lỗi | Nguyên nhân | Sửa |
| --- | --- | --- |
| Bấm +/− trên nếp đếm số ném `Cannot read properties of null (reading 'style')` | **Hồi quy của chính đợt này**: thanh tiến độ đổi sang SVG nhưng `patchNextCard` vẫn tìm `.progress i` | `ui/shelf.js` cập nhật `width` của `<rect>` |
| Thẻ PNG Phòng: tên phòng 40 ký tự / kèo 80 ký tự tràn khỏi mép phải; tên thành viên cắt cứng 16 ký tự | Có từ trước: `fillText` không đo bề rộng | `ui/room.js` thêm `fit()`: thu cỡ chữ tới sàn rồi mới cắt `…` |
| Kho tràn ngang ở 1280px khi cỡ chữ 125–135% (1348/1280) | Có từ trước: ô sửa tên việc có bề rộng nội tại ~20 ký tự trong cột `1fr` | `style.css`: `minmax(0,1fr)` + `min-width:0` |
| Lùi nhịp: lần thử lại bị ghi đè 500ms khi có lượt sync chồng; mở lại tab sau khi cầu dao hết hạn phải chờ tới 5 phút | Hồi quy của đợt này (subagent tìm ra) | `sync.js`: giữ hẹn lùi nhịp; nhánh cầu dao mở hẹn đúng lúc cầu dao đóng |

## Chưa sửa — cần duyệt

- **EN dùng chữ "streak"** ở 11 khoá (`strip.streak`, `stat.streak`, `legend.streak`, `vault.pauseNote`, `break.line1`, `detail.idleHabit`,
  `tier.help`, `habit.miniFallback`, `keeping.streak`, `del.body`, `cap.keepingLine`). Có từ trước, `lint_i18n.py` không cấm.
  Nếu "streak" thật sự là từ cấm thì đây là việc rà câu chữ của Đợt 5 (§6.2) — cần chọn từ thay ("run"? "chain"?).
- Ghi chú đề §2.1: `.vault > section > .primary` **không phải CSS chết** (nút *Thêm nếp* ở Kho dùng nó) — giữ.
  `#btn-settings` đã đọc `aria-label`/`title` từ i18n lúc chạy (`app.js:105`); chữ trong `index.html` chỉ là dự phòng trước khi JS chạy.

## Chưa tự test được bằng máy

- [ ] Đăng nhập Google thật trên nep-ember.pages.dev (popup + COOP `same-origin-allow-popups`), rồi đồng bộ.
- [ ] Tạo/vào phòng thật, chép mã mời, đổi bảng T2…CN với dữ liệu phòng thật, lưu thẻ PNG thật.
- [ ] Đồng bộ chéo 2 thiết bị thật (sửa ở máy A → thấy ở máy B).
- [ ] Safari iPhone: cài PWA, chạy phiên Tập trung, đổi theme.
- [ ] UptimeRobot: tạo monitor HTTP(s) 5 phút cho `https://nep-ember.pages.dev/health`, keyword `"ok":true`.
