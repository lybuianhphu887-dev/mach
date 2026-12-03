# Khoá Worker — v1.7.2 (đề v11 Đợt 3 · §4)

Ngày 3/12/2026 · Worker `nep-api` (phiên bản 423bfcb4) + D1 `nep-db` + Pages Function `/api`.
Thứ tự đã chạy: sao lưu D1 (`backup/nep-d1-2026-12-03.sql`) → migration `server/migrations/v11.sql` → `wrangler deploy` → đẩy client 1.7.2.

## Đã làm

| Mục đề | Chỗ | Làm gì |
| --- | --- | --- |
| 4.1 Đăng nhập | `server/src/auth.js` | Gặp `kid` lạ → tải lại JWKS **một** lần (tối đa 1 lần/phút, dồn kid rác không làm tải liên tục) · bắt buộc `iat`, từ chối `iat` > bây giờ + 5 phút · mọi 401 trả đúng `{"error":"unauthorized"}`, lý do chỉ vào log Worker |
| 4.2 Phòng | `server/src/rooms.js` | `room_id` (96 bit ngẫu nhiên) vẫn tách khỏi mã mời · mã sai → 404 (không 403) · **10 lần sai / 1 giờ → khoá join 1 giờ** (bảng `join_fail`, chỉ ghi khi sai; lúc khoá thì mã đúng cũng bị từ chối) · mã mời **hết hạn sau 30 ngày** (410 `code_expired`; thành viên cũ vẫn vào lại được) · `POST /rooms/:id/code`: chủ phòng đổi mã, mã cũ chết ngay |
| 4.3 Đầu vào | `server/src/util.js` `readJson` + `clip` | Body ≤ 64 KB (`/sync` ≤ 2 MB), chặn theo `content-length` trước khi đọc **và** kiểm lại sau khi đọc → 413 · mọi chữ người dùng: NFC, bỏ ký tự điều khiển C0/C1 + zero-width + ký tự đảo chiều bidi, trim, cắt độ dài |
| 4.4 Giới hạn | `index.js`, `functions/api/[[path]].js`, `sync.js` | `Origin` lạ → 403 ngay dòng đầu ở **cả** Pages Function lẫn Worker (không Origin → qua) · Pages Function chặn body quá cỡ trước khi gọi Worker · **600 sync/người/ngày** đếm bằng cột `users.sync_day/sync_count` ăn ké câu `UPDATE users` có sẵn (0 dòng ghi thêm); vượt → 429 `rate_limited` + `Retry-After` tới 0:00 UTC |
| 4.5 Chốt CI | `scripts/check-sql.sh`, `scripts/check-esc.sh`, `docs/ci/checks.yml` (mẫu, xem mục 3) | SQL: fail nếu `prepare()/exec()` dùng template có `${` (bắt cả câu nhiều dòng) — hiện 80 `prepare`, 0 nối chuỗi · esc(): cảnh báo 302 nội suy để rà tay (heuristic, không fail) · workflow chạy thêm `node --check` + `lint_i18n.py` |
| 4.6 Trần phút | `server/src/sync.js` | Phòng Cày: phút ≤ 360 · ≤ 60 × số phiên · hôm nay ≤ số phút từ mốc 4:00 · dòng đã có: không tăng nhanh hơn thời gian thật từ lần ghi trước (+2 phút lệch giờ); giảm thì luôn được |
| 4.7 `/admin/status` | `server/src/admin.js` | Cần đăng nhập + `sub` nằm trong `ADMIN_SUBS` (403 nếu không) · số user, phòng active/dormant (14 ngày), số dòng từng bảng, dung lượng D1 và % so với 500 MB, số sync hôm nay |
| Client | `app.js`, `ui/room.js`, `sync.js`, `i18n.js` | Nút **Đổi mã mời** (chủ phòng, có hỏi lại) · thẻ mã hiện "hạn tới dd/mm" · toast cho mã hết hạn / bị khoá · **sửa lỗi có từ Đợt 1**: 429 "nghiệp vụ" (`knocked_today`, `join_locked`) từng mở cầu dao đồng bộ 15 phút–1 giờ, giờ không còn |

## Kiểm

- **Worker local** (`wrangler dev --local`, D1 local dựng từ schema cũ rồi chạy `v11.sql`): **39/39** — Origin, preflight, 401 chung, 413, clip, mã đúng/sai/hết hạn/đổi mã, khoá sau 10 lần, quyền chủ phòng, ba trần phút, 600 sync/ngày + sang ngày mới, `/admin/status`, route cũ.
- Trần "hôm nay" ở sát mốc: múi giờ 04:50 sáng → 300 phút bị kẹp còn 51.
- **Xác minh token** (khoá RSA tự sinh, JWKS giả): **12/12** — xoay khoá, kid rác, `iat`, `aud`, `exp`, chữ ký giả, `alg: none`.
- **Client:** engine 42/42 · sync 19/19 (thêm 3 ca 429) · sync online 9/9 · i18n 623 = 623, 0 vi phạm.
- **Trình duyệt** (fetch giả trả đúng dạng server mới): đổi mã → hộp hỏi → toast "New invite code: …", thẻ cập nhật · join mã hết hạn / bị khoá → đúng toast, cầu dao vẫn đóng · 0 lỗi console.
- **Production:** migration chạy xong (1 phòng có sẵn nhận hạn 30 ngày, bảng `join_fail` có), Worker deploy, `/health` xem bên dưới.

## Việc của chủ dự án

1. **Bật `/admin/status`:** đặt `ADMIN_SUBS` = Google `sub` của mình (cột `users.id`), nhiều người thì cách nhau dấu phẩy:
   ```
   cd server
   npx wrangler secret put ADMIN_SUBS
   ```
   Rồi mở `https://nep-ember.pages.dev/api/admin/status` khi đã đăng nhập (gửi kèm `Authorization: Bearer <token>` — token nằm ở `localStorage['mach.sync.token']`).
2. **Rate Limiting Rule ở edge (đề §4.4-1):** `nep-ember.pages.dev` là tên miền của Cloudflare, không phải zone của mình → không gắn được rule. Chỉ làm được khi có tên miền riêng trỏ vào Pages. Hiện đã có khoá trong Worker (join 10 lần sai, 600 sync/ngày) + chặn Origin/cỡ body ở Pages Function.
3. **GitHub Actions:** push bị GitHub từ chối vì đăng nhập git hiện tại thiếu quyền `workflow`, nên workflow đang nằm ở `docs/ci/checks.yml`. Muốn bật: chạy `gh auth refresh -s workflow`, rồi chép file vào `.github/workflows/`. Actions chạy miễn phí khi repo công khai; nếu chuyển repo sang riêng tư thì còn 2.000 phút/tháng miễn phí — workflow này dùng chưa tới 1 phút mỗi lần.

## Đánh đổi đã biết

- Trần "không tăng nhanh hơn thời gian thật" so với **lần ghi trước** của dòng đó: nếu máy A đã đẩy phút hôm nay rồi máy B (offline cả buổi) mới đẩy phần của nó, số phút phòng của hôm đó sẽ leo dần theo thời gian thực qua các lần sync sau thay vì nhảy ngay. Sổ cá nhân không bị ảnh hưởng.
- `room_id` là 12 byte ngẫu nhiên (96 bit) chứ không phải UUID v4 (122 bit) — đủ để không dò được, và không bao giờ hiện cho người dùng; không đổi để khỏi migration id.
