# Hiệu năng — v1.7.3 (đề v11 Đợt 4 · §5)

Ngày 3/12/2026 · localhost:8765, Chrome trong Browser pane của Claude Code, màn hình 120 Hz (khung ≈ 8,3 ms).

**Giới hạn của lần đo này:** Browser pane không có DevTools Performance và không throttle CPU 4× được. Số dưới đây đo **trong trang**:
khoảng cách giữa các khung (rAF), `long-animation-frame` / `longtask`, thời gian handler + ép style/layout (`offsetHeight`), số lần đổi DOM
(MutationObserver), và loại hoạt ảnh đang chạy (`getAnimations()`). Máy không throttle nên số tuyệt đối thấp; cái đáng tin là **chênh lệch trước/sau**.
Bài đo nằm ở `scratchpad/t13/perf_harness.js` (không vào repo). Phần cần DevTools thật để ở cuối.

## Trước / sau

| Bài | Đo | Trước (1.7.2) | Sau (1.7.3) | Ngưỡng đề |
| --- | --- | --- | --- | --- |
| **A · Cuộn** Nhìn lại → Cả năm, xuống hết rồi lên | khung > 17,5 ms | 0 / 64 | 0 / 68 | 0 |
| | khung dài ≥ 50 ms · long task | 0 · 0 | 0 · 0 | — |
| **B · Rê lưới** 51 ô × 3 lượt | crosshair mỗi lần đổi ô (gồm ép layout) | 0,22 ms (`innerHTML` 2 `<rect>` trong SVG) | **0,016 ms** (2 thanh HTML, `translate3d`) | Layout = 0 |
| | cả lượt rê (crosshair + ô hover + chữ thanh chi tiết) | ~1,0 ms/ô | ~1,0 ms/ô | 0 khung > 16,7 ms |
| **C · Đổi tab** Hôm nay → Nhìn lại → Kho → Phòng → Hôm nay | tới khung đầu (trung vị 6 lần) | 25 · 28 · 8 · 28 ms | 22 · 15 · 8 · 29 ms | < 100 ms |
| | long task > 50 ms | 0 | 0 | 0 |
| **D · Đồng hồ** phiên đang chạy, 6 giây | hoạt ảnh đang chạy | `stroke-dashoffset` (transition 1 s nối nhau → **vẽ lại SVG mỗi khung**) + `transform` | 3 × CSS animation chỉ `transform`/`opacity` → **compositor** | JS mỗi khung ≈ 0 |
| | JS hẹn giờ | `setInterval` 250 ms (4 lần/giây) | `setTimeout` canh đúng mốc giây (1 lần/giây) | 1 lần/giây |
| | đổi DOM / giây | 5,5 | 1,5 | — |
| **Ghi chú dài** 600 dòng (dữ liệu giả) | chèn + layout | 105 ms | **27 ms** (`content-visibility: auto`) | — |

`contain: layout style paint` trên thẻ: đo A/B xen kẽ 6 lần — trung tính tới nhỉnh hơn một chút (Nhìn lại 24 → 22 ms). Giữ vì nó giới hạn vùng vẽ lại của vân giấy (§5.5).

## Đã làm

- **§5.1 Đồng hồ** (`focus.js`, `style.css`): vòng chia hai cung 180°, mỗi cung quay trong một khung cắt nửa bề ngang; ngòi bút là lớp quay riêng.
  Vị trí = `animation-delay` âm tính từ `startedAt` + `pauses` → mở lại tab / khôi phục phiên tự nhảy đúng chỗ (đo: lệch 13 ms sau khi tải lại).
  Tạm dừng = `animation-play-state: paused`. Kéo lại chỉ khi đổi thang / tạm dừng hoặc lệch > 400 ms (đo: 0 lần khởi động lại trong 4 giây).
  *Thử 2 phút* → thang thật: vòng + ngòi bút vẫn **lùi** 400 ms ease-out (Web Animations đè lên CSS animation).
  Màn Nghỉ dùng cùng cơ chế, chạy ngược (cạn dần); *Thêm 5 phút* kéo lại thang ngay.
  Giảm chuyển động: CSS tắt mọi animation → đặt góc tĩnh mỗi giây như trước.
  Nguồn sự thật không đổi (luật v9.1): hết phiên vẫn do `elapsedOf()` quyết, `setTimeout` hẹn đúng lúc chạm `plannedMs`.
- **§5.2 Crosshair** (`ui/grid.js`, `app.js`): hai thanh HTML nằm dưới SVG, chỉ dịch bằng `translate3d`, vị trí tính bằng số học từ `x/y` của ô;
  kích thước và gốc SVG đo một lần rồi nhớ (đo lại khi vẽ lại lưới hoặc đổi cỡ cửa sổ). `will-change` chỉ bật khi thanh đang hiện.
  Rê chỉ chạy với chuột thật (`hover: hover` + `pointer: fine`); màn cảm ứng chỉ hiện dẫn hướng khi ghim ô (đã thử ở 390 px).
- **§5.3** `.notes-list > li { content-visibility: auto; contain-intrinsic-size: auto 72px }`.
- **§5.4** `contain: layout style paint` cho mọi thẻ giấy. Đã soát: menu ⋯ và hộp *Chuẩn bị phiên* gắn vào `body` / là `<dialog>`, không bị cắt;
  quét 5 màn ở 1280 px và 390 px + chữ 135%: không phần tử nào thò ra ngoài thẻ, không tràn ngang.
- **§5.6** Đổi tab đã là fade 120 ms chỉ bằng `opacity` (`page-in`) — giữ nguyên.

## Chưa đạt / không đổi

- **Bài B, "Layout = 0 khi rê":** crosshair không còn gây layout (0,016 ms), nhưng mỗi lần đổi ô vẫn đổi **chữ** trong thanh chi tiết
  (ngày, trạng thái) — đổi chữ thì phải layout dòng đó. Thử `contain` cho thanh chi tiết: không khác biệt đo được (0,46 → 0,42 ms), nên không thêm.
- Vòng có đầu **bằng** ở 12 giờ (trước đây đầu tròn) vì cung bị khung cắt đúng mép — chỉ thấy khi phóng to.
- **§5.5 Vân giấy:** không gỡ (đúng đề). Cần Paint flashing để kiểm thêm — xem dưới.

## Cần kiểm bằng DevTools thật (chủ dự án)

Chrome → DevTools → Performance, CPU 4×, profile không extension:
1. Bài A–D ở bảng trên, ghi 6 giây mỗi bài; ngưỡng như cột cuối. Bài D: mở phiên, xem track **Main** gần như trống, chỉ một nhịp mỗi giây.
2. Rendering → **Layer borders**: lúc chạy phiên chỉ ba lớp của vòng (+ ngòi bút) có viền; lúc rê lưới thêm hai thanh crosshair. Thẻ không được có viền lớp.
3. Rendering → **Paint flashing**: cuộn Nhìn lại một vòng — thẻ không nháy xanh. Lúc chạy phiên, vùng đồng hồ chỉ nháy ở chữ số mỗi giây.
4. Điện thoại Android tầm trung thật (Remote Debugging): bài A và B.

---

# Hiệu năng & khoá — v1.13.2 (đề v13-4 Prompt 4)

Ngày 3/12/2026 · localhost:8765, sandbox với kịch bản **chuỗi 365 ngày** (337 ô ở chế độ 1 năm), Chrome trong Browser pane.
Cùng giới hạn như trên: **không throttle CPU 4× được** (không có DevTools), nên số tuyệt đối thấp; đáng tin là chênh lệch trước/sau
trên cùng máy, cùng dữ liệu. Trung vị 6 lần mỗi bài. Bài đo: `scratchpad/t17/perf4.js` (không vào repo).

| Bài | Trước (1.13.1) | Sau (1.13.2) | Ghi chú |
| --- | --- | --- | --- |
| Tick một nếp (handler + vẽ tại chỗ + ép layout) | 3,5 ms · bỏ tick 3,75 ms | 2,85 ms · 3,55 ms | Không đổi code đường này (đã là RAM trước, vẽ tại chỗ, ghi đĩa ngay) — chênh lệch là nhiễu |
| Đổi Nhìn lại sang 1 năm (vẽ 337 ô) | 5,45 ms | 5,05 ms | Nhiễu |
| Rê lưới 4 tháng, mỗi lần đổi ô | 0,57 ms | **0,29 ms** | A/B xen kẽ 4 lượt trong cùng phiên: `:has()` 0,53–0,69 ms · class `.is-span4` 0,28–0,33 ms |
| Rê lưới 1 năm, mỗi lần đổi ô | 0,96 ms (một lượt, có vẻ nhiễu lượt đầu) | 0,37–0,39 ms | Chế độ 1 năm không dính `:has()` → không kết luận |
| Đổi tab về Hôm nay | 10,7 ms | 10,8 ms | Không đổi |
| Font tải sẵn khi cài (precache SW) | 12 file · 232 760 B | **7 file · 144 668 B** (−88 KB, −38 %) | Bản chạy thật tải font theo `unicode-range`, nhưng service worker tải sẵn **mọi** file khi cài → đây là khoản lời thật cho mọi máy |
| Bản một file (`dist/nep.html`) | 1 129 411 B | **1 012 903 B** (−116 KB) | Base64 của 5 khối font đã bỏ |

## Đã làm

- **A1 · Font:** bỏ 4 khối latin-ext (Lexend + Be Vietnam Pro 600/700/800) và khối vietnamese của Be Vietnam Pro 800 — khỏi `style.css`,
  khỏi danh sách precache của `sw.js`, xoá luôn 5 file. Dải vietnamese + latin phủ đủ chữ Việt và tiếng Anh (`document.fonts.check` đúng cho
  "Thứ Năm ạ ữ đ" ở cả Lexend 400 và Be Vietnam Pro 700, 0 font lỗi). Bản 800 chỉ còn dải latin vì chỉ dùng cho chữ số
  (`.strip-total .roll`, `.ms-num`); lỡ có chữ Việt ở cỡ 800 thì trình duyệt lấy khuôn 700 đã có.
- **A2 · `:has()` → class:** `.grid-host.is-span4` gắn khi vẽ (`ui/review.js`) và khi đổi 4 tháng / 1 năm (`patchReviewRange`).
  10 selector đổi theo, giữ nguyên cách sửa grid-row của Prompt 1 (mỗi con một hàng tường minh, `.detail` ở hàng 4).
- **A3 · Optimistic UI + gom ghi đĩa:** **đã có từ trước** (`quick()` trong `app.js`: RAM → vẽ tại chỗ → `persist()` ghi IndexedDB **ngay**,
  tuần tự). Không thêm debounce: debounce tạo ra đúng cái cửa sổ mất dữ liệu mà đề cảnh báo, còn IndexedDB không bảo đảm xong giao dịch
  mở trong `pagehide`. Lỗ hở thật duy nhất tìm thấy: **ghi chú gõ dở chưa rời ô** (chưa có sự kiện `change`) mà đóng tab → mất.
  Đã thêm `flushEditing()` trên `pagehide` + `visibilitychange: hidden`.
  Kiểm: tick rồi tải lại trang sau **20 ms** → tick còn, **5/5**. Gõ ghi chú, không rời ô, `pagehide` rồi tải lại sau 20 ms → ghi chú còn.
- **A4 · Ủy quyền sự kiện:** **đã có** — một listener `click` + `mouseover`/`mouseout` trên `document` cho cả app; crosshair tính bằng số học (v11 §5.2).
- **A5 · Không vẽ lại cả cột khi tick:** **đã có** — `patchHabits` / `patchTasks` chỉ đổi đúng `<li>` và ô hôm nay; Prompt 1 thêm phần
  dời node (giữ focus bàn phím) thay cho CSS `order`.
- **B1 · XSS:** rà tay 4 nguồn chữ của người khác (tên phòng, biệt danh thành viên, tên bài giao, tên mục tiêu / nhánh, kèo):
  mọi chỗ đều qua `esc()` hoặc `textContent` (toast, menu ⋯ và `ask({ body })` tự `esc`). `scripts/check-esc.sh` giờ có tầng **cứng**
  (exit 1) cho trường chữ người dùng nội suy thô; 5 dòng an toàn có lý do (canvas, `setAttribute`, esc ở dòng ghép) ghi `esc-ok`.
  Kiểm: sandbox đặt tên phòng, kèo, tên thành viên, tên bài giao, mục tiêu và nhánh là `<img src=x onerror=…>` → 0 thẻ `<img>`, 0 lần chạy,
  chuỗi hiện ra dạng chữ (4 chỗ).
- **B2 · Kiểm file nhập:** `checkImport()` trong `db.js`, gọi ở cả bước xem trước lẫn ngay trước khi ghi. Sai một chỗ là từ chối **cả file**:
  khoá `__proto__` / `constructor` / `prototype` ở mọi tầng, độ sâu > 8, chuỗi > 20 000 ký tự, tên khoá > 64, quá số bản ghi mỗi bảng
  (nếp 500, log 200 000, việc 50 000, phiên 100 000…), hoặc một dòng sai dạng (trước đây dòng hỏng bị lọc lặng lẽ). File > 25 MB bị từ chối
  trước khi đọc. Kiểm: 7 file độc / sai đều bị từ chối, `({}).polluted` vẫn sạch; bản xuất thật (nếp, log, việc, phiên) vẫn nhận.
  Không dùng `Object.create(null)` cho từng dòng: đã chặn khoá nguy hiểm từ đầu, và đối tượng không prototype đi qua structured clone
  của IndexedDB cũng thành object thường.

## Cần chủ dự án kiểm thêm

- Đo lại với DevTools thật, CPU 4×, như mục trên.
- B1 trên hai máy thật: tạo phòng tên `<img src=x onerror=alert(1)>` ở máy A, vào bằng máy B.
- B2: thử nhập lại một file `nep.json` **thật** đã xuất từ bản cũ. Nếu bị từ chối thì báo ngay, vì nghĩa là có dòng dữ liệu cũ sai dạng mà
  trước đây được lọc lặng lẽ.
