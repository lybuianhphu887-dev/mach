# Sandbox — v1.7.4 (đề v11 Đợt 5 · §6.3)

Mở bằng cách **gõ URL**: `https://nep-ember.pages.dev/sandbox` (máy dev: `http://localhost:8765/sandbox.html`). App thật không có link nào tới đây.

## Ba lớp cô lập — mỗi lớp đủ sức một mình

| Lớp | Chỗ | Cách |
| --- | --- | --- |
| Database | `db.js` | `new Dexie(IS_SANDBOX ? 'nep-sandbox' : 'mach')`, `IS_SANDBOX` đọc từ `location.pathname` (`/sandbox` hoặc `/sandbox.html`), không từ localStorage. Kênh BroadcastChannel cũng theo tên DB (`tabs.js`) → tab sandbox không giành quyền tab chủ phiên focus của sổ thật |
| Mạng | `sandbox.html` (import map) | `./sync.js` → `sandbox/sync.stub.js`: cùng bộ export, **không có dòng gọi mạng nào**. Lời gọi phòng đi vào `sandbox/room.stub.js`, dữ liệu nằm ở `runtime['sbx.rooms']` của DB sandbox |
| Mắt | `sandbox/sandbox.css` | Dải sọc cố định `SANDBOX · dữ liệu giả` (chỉ CSS, không nút đóng) · `--desk #E9E9E4` · `--red`/`--cell-3` `#2F6F8F` — thẻ PNG tuần cũng ra màu xanh |

Thêm:
- `sandbox/boot.js` gắn tiền tố `sbx:` cho mọi khoá localStorage → sandbox không thấy token đăng nhập, theme, cờ đã xem mốc… của sổ thật, và `clear()` chỉ xoá khoá `sbx:`.
- `sandbox/main.js` là **cổng**: chỉ khởi động app khi DB đang mở đúng là `nep-sandbox`. Nếu service worker của bản cũ còn phục vụ `db.js` cũ (chưa biết DB sandbox), app không chạy — trang chỉ hiện lời nhắc cập nhật.
- Mốc đổi ngày: import map trỏ `./constants.js` → `sandbox/constants.js` (giữ mọi hằng số, chỉ thay `DAY_BOUNDARY_HOUR`). `Date.now` không bị sửa. `engine/dates.js` nhận mốc lẻ phút (`setMinutes`, cho kết quả y hệt `setHours` với giờ nguyên).
- `sandbox.html` không nằm trong precache của `sw.js`, có `<meta name="robots" content="noindex, nofollow">`, không gắn manifest.
- CSP: hash duy nhất trong `script-src` của `_headers` là của import map — `python -I tools/csp_hash.py` tính lại và kiểm.
- Chốt CI: `bash scripts/check-sandbox.sh` (không mạng trong `sandbox/`, app thật không nhắc tới sandbox, không precache, có noindex, hash khớp).

## Kịch bản (nút "Kịch bản" góc dưới trái)

| Nút | Dữ liệu | Kết quả khi mở |
| --- | --- | --- |
| 3 · 7 · 14 · 21 · 30 · 66 · 100 · 365 | 1 nếp, N ngày liền tới hôm nay (hôm nay đánh dấu đúng lúc bấm) | Màn chạm mốc N |
| Ngày Hồng | 3 nếp đủ 21 ngày + hôm nay 90 phút tập trung (F 18) + 3 việc xong (T 6) → 54 điểm | Bậc Ngày Hồng, "ngày mạnh nhất 3 tuần" (kèm màn mốc 21) |
| Chuỗi tạm ngắt | 9 ngày liền, 2 ngày trống, 2 ngày làm lại | Màn chuỗi tạm ngắt ở 9 |
| 12 nếp (5 + 7) | 5 Đang gây dựng + 7 Đang giữ, 40 ngày lịch sử | Tab lưới gom nhóm, nhóm Đang giữ |
| Phòng giả | Phòng Nếp (mình làm chủ, đã giao 3 việc) + phòng Cày (người khác làm chủ, giao cho mình 2 việc, im 47 ngày) + 1 phòng đang ngủ | Tab Phòng đủ chức năng: gõ bàn, đổi mã, rời, thẻ PNG, giao việc / rút việc (chủ), tick + tập trung (thành viên), Giữ phòng, Đánh thức · Hôm nay có nhóm việc phòng giao |
| Qua 4:00 sau 1 phút | Dời mốc đổi ngày tới 1 phút nữa (dữ liệu giữ nguyên) | Đang là "hôm qua"; ≤ 30 giây sau mốc, sổ tự sang ngày mới |
| Về 4:00 | Bỏ mốc dời | — |
| Xoá sạch sandbox | `indexedDB.deleteDatabase('nep-sandbox')` + xoá khoá `sbx:` | Sandbox trắng như lần đầu |

Mỗi nút (trừ hai nút mốc) **thay toàn bộ** dữ liệu sandbox, giữ settings (ngôn ngữ, tên trên bìa sổ), rồi tải lại.

## Đã kiểm (localhost, 3/12/2026)

Mọi kịch bản trên chạy đúng như cột cuối · sau Xoá sạch: DB sổ thật và khoá `mach.*` không đổi · trang thật: không class `sandbox`, `--red` vẫn `#BE1A1A`, không link nào tới sandbox · 0 lỗi console.
