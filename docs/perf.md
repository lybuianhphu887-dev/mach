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
