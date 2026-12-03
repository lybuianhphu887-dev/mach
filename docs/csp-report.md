# CSP Report-Only — v1.7.0 (đề v11 Đợt 1 · đầu vào cho Đợt 2)

Ngày 3/12/2026 · nep-ember.pages.dev, bản 1.7.0 · Chrome (Browser pane của Claude Code).
Chính sách đang chạy Report-Only (header `Content-Security-Policy-Report-Only` trong `_headers`):

```
default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self' https://accounts.google.com;
img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://accounts.google.com;
frame-src https://accounts.google.com; worker-src 'self'; manifest-src 'self'; base-uri 'none';
form-action 'none'; object-src 'none'; frame-ancestors 'none'
```

**Khác đề §2.2 ở một chỗ có chủ ý:** bản trên Pages *đã* nạp module bằng file thật (`<script type="module" src="./app.js">`) — blob loader
(`_shell.html`) chỉ có ở bản một-file `dist/` dùng offline, không deploy. Nên Report-Only đặt luôn **chính sách đích** của Đợt 2
(không `blob:` trong `script-src`, không `'unsafe-inline'`): báo cáo dưới đây nói đúng thứ Đợt 2 sẽ chặn.

## Cách chạy

Mở `/?v=170` (SW mới) → bỏ qua giới thiệu → Hôm nay → Nhìn lại → Kho → Cài đặt → Phòng → bấm *Đăng nhập bằng Google*
(chỉ vẽ nút của Google, **không** đăng nhập). Bắt bằng `securitypolicyviolation` + đọc Console (`[Report Only]`).
Cùng vòng đó chạy ở localhost:8765 (devserver giờ gửi khối `/*` của `_headers`) qua toàn bộ luồng kiểm thử: tick, đếm, thêm việc,
Tập trung + Nghỉ, hộp phiên, nhập/xuất, đổi theme/ngôn ngữ/cỡ chữ.

## Kết quả

| # | Directive | Nguồn | Mẫu | Ghi chú |
| --- | --- | --- | --- | --- |
| 1 | `style-src-elem` | `https://accounts.google.com/gsi/client:441` | `<style>` inline | GSI tự chèn một thẻ `<style>` khi vẽ nút |
| 2 | `style-src-attr` | `https://accounts.google.com/gsi/client:232` | `style="…"` | GSI đặt thuộc tính style lên khung nút |

**Code của Nếp: 0 vi phạm** trên cả năm màn và mọi luồng ở trên.

Đã dọn trong Đợt 1 để đạt con số 0 (trước đó có 3 vi phạm `style-src-attr` + 1 script inline):
- `<script>` inline trong `<head>` (đặt theme/cỡ chữ trước lần vẽ đầu) → `boot.js` (script thường, vẫn chạy đồng bộ trước khi vẽ).
- `<style>` inline của `privacy.html` → `privacy.css`.
- `style="opacity:…"` ở icon pin (`ui/icons.js`) → thuộc tính trình bày SVG `opacity="…"`.
- `style="transform:scaleX(…)"` ở thanh tiến độ Kệ (`ui/shelf.js`) → `<svg class="progress"><rect width="…">`.
- Vân giấy gán `--grain` bằng `style.setProperty` (CSSOM) — CSP không chặn CSSOM, giữ nguyên như đề §3.3.

Không thấy vi phạm nào ở `connect-src`, `img-src`, `font-src`, `worker-src`, `manifest-src`, `frame-src`.
(Hai dòng `connect-src blob:` xuất hiện ở localhost là do **script kiểm thử** `fetch()` blob của file xuất — app không làm vậy.)

## Việc cho Đợt 2

1. **Google Sign-In cần nới `style-src`.** Hai lựa chọn, theo tài liệu CSP của Google Identity Services:
   - (a) `style-src 'self' https://accounts.google.com/gsi/style 'unsafe-inline'` — nút Google hiện đúng; giá là `'unsafe-inline'` cho style
     (rủi ro thấp hơn nhiều so với script: style inline không chạy được mã).
   - (b) Giữ `style-src 'self'` cứng và chấp nhận nút Google vẽ thiếu kiểu (vẫn bấm được, xấu). Hoặc bỏ nút `renderButton`, tự vẽ nút
     rồi gọi luồng popup — đổi luồng đăng nhập, cần thử thật.
   - Đề xuất: (a), vì `script-src` vẫn cứng — đó mới là chỗ chặn XSS.
2. Bật `Content-Security-Policy` (cứng) với chính sách trên + lựa chọn ở mục 1 + `upgrade-insecure-requests`.
3. Kiểm lại sau khi bật cứng: đăng nhập Google **thật** (popup + COOP `same-origin-allow-popups`), vào phòng, cài PWA.
4. Phần "tách 33 module thành file thật" của Đợt 2 **đã có sẵn** trên bản Pages; chỉ bản `dist/` một-file còn blob loader — bản đó không
   deploy nên không cần CSP. Đợt 2 thực chất chỉ còn mục 1–3.

---

## Đợt 2 · CSP cứng — v1.7.1 (3/12/2026)

Đã bật `Content-Security-Policy` (cứng), chọn phương án (a):

```
default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client;
style-src 'self' https://accounts.google.com/gsi/style 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';
connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; worker-src 'self';
manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests
```

- `script-src` cứng: chỉ file của Nếp + đúng một script của Google. Không `blob:`, không `'unsafe-inline'`, không `eval`.
- Nguồn Google thu hẹp về đường dẫn `/gsi/…` theo tài liệu CSP của Google Identity Services.
- `tests/index.html` tách style/script inline ra `test.css` + `run.js` (trang test chạy được dưới CSP: 42/42).
- Devserver bỏ `upgrade-insecure-requests` trên localhost (http), giữ nguyên phần còn lại.

**Kiểm (localhost + nep-ember.pages.dev bản 1.7.1): 0 vi phạm.** Năm màn · menu ⋯ + hộp thoại · phiên Tập trung → Màn Nghỉ ·
vân giấy (`--grain` data: URL) · 5 phông tải đủ · thẻ PNG Phòng · xem trước nhập file · nút Google vẽ đủ kiểu (iframe `accounts.google.com/gsi/button`) ·
thẻ *Có bản mới* hiện, không tự tải lại, bấm *Cập nhật* → cache `mach-v1.7.1`, SW điều khiển trang · manifest `standalone`, icon 192/512 ·
`privacy.html` · `tests/index.html`.

**Chưa kiểm được bằng máy:** bấm đăng nhập Google thật tới hết luồng popup (COOP `same-origin-allow-popups`) · cài PWA thật trên điện thoại.
