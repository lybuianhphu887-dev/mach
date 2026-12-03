# Nếp · Ember

> Tên cũ: Mạch. Tên hiển thị: **Nếp** (tiếng Việt) · **Ember** (tiếng Anh), đổi qua `app.name` trong `i18n.js`.
> Giữ nguyên chữ `mach` ở: tên database IndexedDB, khoá `localStorage`, repo và URL GitHub Pages — đổi bất kỳ cái nào là mất dữ liệu đã lưu hoặc hỏng bản PWA đã cài.

*Không cần cháy to, chỉ cần đừng tắt.* — *You don’t have to burn bright — just stay lit.*

Sổ nhật trình thói quen cá nhân. Web tĩnh, không build step, chạy offline sau lần mở đầu tiên.
Thiết kế đầy đủ: [`docs/blueprint-v2.1.md`](docs/blueprint-v2.1.md).

**Trạng thái: v1.2.2 — đại trùng tu (đề v7). Đóng băng tính năng, dùng thật.**
V1.5 (PiP, phím tắt, chế độ Giấy, habit định lượng, subtask…) cố ý **chưa làm**: theo blueprint, chỉ chọn từ sổ ma sát sau 21 ngày.

---

## 3 habit dogfood (Chặng 6 · 21 ngày)

Bấm **Tạo 3 habit dogfood** ở màn Hôm nay lần đầu mở app.

| Habit | Loại (`kind`) | Lịch | Bản đầy đủ | Bản tối giản (chấm nhỏ trong ô) |
| --- | --- | --- | --- | --- |
| **Đi tập** | `binary` | `timesPerWeek` · 4 | Một buổi tập đủ giáo án | ≥ 15 phút vận động tại nhà |
| **Đọc sách** | `duration` · 25 phút | `daily` | ≥ 25 phút (auto-tick từ Pomodoro) | ≥ 5 phút, hoặc đọc 1 trang |
| **HSK** | `binary` (MVP) → `counter` (V1.5) | `daily` | Một bài học / phiên ôn đầy đủ | Ôn 5 từ cũ |

> Cột **Bản tối giản** là đề xuất — sửa trong Kho → Sửa. Luật: chốt **trước** ngày dogfood đầu tiên, không nới giữa chừng.

### Hai habit vào ở Chặng 7

| Habit | Loại | Lịch | Bản đầy đủ | Bản tối giản |
| --- | --- | --- | --- | --- |
| **Phiên dịch báo** | `duration` · 15 phút | `weekdays` | ≥ 15 phút | 1 đoạn |
| **IELTS Writing & Speaking** | `duration` · 20 phút | `timesPerWeek` · 3 | Cả 2 kỹ năng, mỗi kỹ năng ≥ 20 phút | 1 trong 2 kỹ năng, ≥ 20 phút |

---

## Màu (v3): nhiệt và sắc độ

| Token | Sáng | Tối | Nghĩa |
| --- | --- | --- | --- |
| `--band1..3` | `#F8EBAB` `#F7D87F` `#F2A33A` | `#4A2E18` `#8A5415` `#E0922A` | **Nhiệt của ngày** (độ đỉnh) — nền ô lưới. Bậc 0 chỉ có viền |
| `--thread` | `#BE1A1A` | `#E8503A` | **Thành quả đã chốt** — sợi mạch, Tổng ngày, thẻ kỷ niệm |
| `--accent` | `#D0311E` | `#F2693F` | **Hành động** — nút chính, focus ring, nhãn Ngày Hồng |
| `--ink` / `--quiet` | `#2A1A14` / `#7A6A5E` | `#F3EADA` / `#A8968A` | Chữ chính / chữ phụ |

- Ngày Hồng dừng ở hổ phách, không phải đỏ — để sợi mạch luôn tách khỏi ô đậm.
- Sợi mạch có **viền bọc** (casing) bằng màu nền, nên nhìn rõ trên mọi bậc, cả hai chế độ.
- Không màu thành quả nào đặt lên thứ chưa đạt. Bỏ lỡ = *vắng* sợi, không tô đỏ. Màn đứt mạch vẫn tĩnh, một nút.

## v1.3.1 → v1.6.0 — đề v10

- **1.3.1** vá B1–B10 (Enter ở Thêm việc/Thêm bước, cụm nút mobile, vân giấy bản tối, Kho/Cài đặt hết bó 760px).
- **1.4.0** topbar ba vùng (bánh răng Cài đặt), Tạm gác từ ⋯, bố cục hai cột cho Kho / Cài đặt / Nhìn lại / Phòng.
- **1.5.0** quản lý phiên trong ngày (xoá có Hoàn tác 8s, ghi bù ≤240 phút/ngày, cờ `manual` — không vào Phòng); nút Tập trung một chạm trên topbar.
- **1.6.0** `← Hôm qua` (chỉ ghim, không đổi ngày làm việc) · `settings.habitOrder` auto/manual · tìm ghi chú bỏ dấu ·
  lời nhắn trong phiên hai giọng (`settings.focusNotes`, `settings.focusVoice`) · trang trí D1–D6.

**Luật giọng (đính chính v9.1 §11.2 · Luật 1, theo đề v10 §6.7).** VI dùng hai ẩn dụ, có phân công:
**giấy · mực · nét · nếp gấp** cho *hành động và tiến độ*; **lửa · than · bếp** cho *phần thưởng và cảm xúc*
(mốc, linh vật, slogan). Lỗi là khi một cái lấn sang việc của cái kia. EN chỉ có bếp lửa.
Bộ giọng chỉ chi phối sáu key `focus.note.<bộ>.*`, đúng sáu câu mỗi bộ, và cả hai bộ cùng chịu lint từ cấm
(thêm `uổng`, `toang`).

## v1.3.0 — đề v9.1 (bản sửa 2)

- **API qua `/api`**: Pages Function `functions/api/[[path]].js` chuyển tiếp sang Worker `nep-api` bằng service binding (`wrangler.toml` ở gốc). Worker tắt `workers_dev` — không còn địa chỉ công khai, client không chứa tên tài khoản, cùng origin nên không cần CORS.
- **Nền hình ảnh**: token v9.1 (`--desk`, `--paper`, `--cell-*`), phông tiêu đề **Be Vietnam Pro** (bỏ Lora), thang chữ `--fs-*`, khoảng `--s1..6`. Icon một nguồn (`ui/icons.js`), 9 mốc vẽ lại theo canvas. Lưới v9.1 (nửa ô cho "làm gọn").
- **Hai bậc nếp**: `tier` = `building` (≤ 5) / `keeping` (≤ 7), tổng ≤ 12. `FORMULA_VERSION = 2`: E/W chỉ đếm nếp đang xây. Menu ⋯ trên từng nếp (chuyển bậc, cất, xoá có hoàn tác). Gợi ý chuyển sang *Đang giữ* sau 100 ngày.
- **Hôm nay**: hàng nếp 3 ô cố định, khối *Đang giữ*, *TUẦN NÀY*, cục pin. Việc có số phút (10/25/45 hoặc tự gõ) và gắn được với nếp. Nhìn lại: 4 ô số.
- **Tập trung**: chuẩn bị phiên (đối tượng · phút · nghỉ), nghỉ sau phiên sống trong RAM, không tự chạy phiên tiếp.
- **Mốc**: màn khoảnh khắc + thẻ PNG.
- **Phòng (§9)**: hai thước chọn lúc tạo, không đổi được — *Phòng Nếp* (ngày tròn nếp, phân định: ngày không phải làm gọn → chuỗi dài nhất) · *Phòng Lửa* (`kind: 'cay'`) (phút: mỗi phiên ≤ 60, mỗi ngày ≤ 360; phân định: số ngày có phiên → ngày tròn nếp). Mục tiêu chung ≤ 2; mỗi người tự trỏ nếp của mình vào mục tiêu — bản đồ chỉ ở `localStorage`, client lọc rồi mới gửi phút (`room_day`). Chưa trỏ → `—`. "Đang ngồi học": tự bật, 2 request/phiên, không heartbeat (`presence`). Cron tuần (CN 20:00 UTC) xoá `room_day`/`room_days` cũ hơn 8 tuần. Phòng không ghi ngược vào sổ.
- **Thuật ngữ (đề v13 §0, bản EN chốt ở đợt 7):** `Ngày Hồng` / *Ember Day* · `Phòng Lửa` / *Hearth Room* (mã vẫn là `kind: 'cay'`). Giọng khoang Phòng (`room.nudge.*`) là giọng bạn cùng bàn, cố định — không phải bộ giọng chọn được (`focus.note.*`).
- *Chỗ lệch đề*: §9.5 nói bậc 2 Phòng Nếp là "ngày không dùng ngày đệm" — nhưng ngày dùng ngày đệm vốn đã không tính tròn nếp, nên bậc đó trùng bậc 1. Mình dùng **ngày sạch = tròn nếp mà không nếp nào phải làm gọn** (cờ `full` mới trong `room_days`).

## v1.2.2

- Thẻ "Có bản mới" không hiện nếu bản mới đang tải dở đúng lúc mở app — giờ theo dõi cả service worker đang cài.

## v1.2.1 — vá sau rà soát 1.2.0

- Tab **Phòng** luôn hiện trên thanh menu (Hôm nay · Nhìn lại · Kho · Phòng · Cài đặt); tạo / vào phòng ngay trong màn Phòng; Cài đặt → Giao diện có công tắc *Hiện tab Phòng*. Chưa vào phòng thì vẫn không gửi dữ liệu phòng. (Đổi so với đề v8 §C1: mặc định HIỆN thay vì ẩn.)
- Sửa vòng lặp tải lại vô hạn ở tab Phòng khi mất mạng / server lỗi — giờ hiện nút *Thử lại*.
- Nhập sổ *Thay toàn bộ* khi đang đồng bộ: bật cờ thay thế TRƯỚC khi ghi bảng; nhập lỗi thì gỡ cờ.
- Tên thói quen chia sẻ trong phòng: tự cập nhật mỗi lần đồng bộ khi đang bật; tắt thì server xoá sạch.
- Phòng chỉ đồng bộ trước khi tải khi có thay đổi chưa đẩy. Onboarding thẻ 3 mở thẳng nút Đăng nhập Google. Vùng chạm ô tick không lấn sang tên việc.

## v1.2.0 — đề v8 Phần B–D: đồng bộ · phòng đua · nhắc tối

Backend: **Cloudflare Worker `nep-api` + D1 `nep-db`**, gói free, không gắn thẻ (`server/`). Offline vẫn là mặc định đầy đủ — không đăng nhập thì không gì đi ra ngoài.

- **B · Đồng bộ nhiều máy** (Cài đặt → Đồng bộ nhiều máy): đăng nhập Google (`openid email profile`), ID token xác minh ở server. Mọi lần ghi được đóng mốc **HLC**; server **kéo** theo `server_seq`, **phân xử** theo `hlc` ngay trong câu SQL (bản sửa mới hơn thắng, không "ai gửi sau thắng"); mốc vượt giờ server > 2 phút bị kẹp; sửa đè ngày đã khoá sổ bị từ chối. Không đồng bộ `dailySummary`, phiên Pomodoro đang chạy, cài đặt hiển thị từng máy. Bật đồng bộ thì dải nhắc sao lưu tự tắt. Nút **Xoá tài khoản** xoá sạch trên server.
- **C · Phòng đua**: phòng 2–8 người, mã mời 6 ký tự, dòng kèo. Điểm = số ngày tròn nếp trong tuần (0–7); không tính ngày vá bằng ngày đệm, dữ liệu nhập từ file, điền bù quá hạn; ngày Tạm gác chỉ là ô trống. Hoà thì chung hạng. Tạm tính → chốt khi Chủ Nhật khoá sổ. Triện: Ăn kèo / Giữ lửa (2 người) · Bền nhất · Lì nhất · Giữ lửa tập thể (3–8 người). Gõ bàn 1 lần/ngày, người nhận tự bật. Thẻ PNG chốt tuần vẽ bằng Canvas. Phòng chỉ đọc bảng `room_days` (4 cờ / ngày) — ranh giới nằm ở server.
- **D · Nhắc buổi tối**: Web Push (VAPID + aes128gcm tự viết bằng WebCrypto, đã khớp ví dụ RFC 8291). Một cron mỗi 15 phút, ≤ 45 thông báo/lượt, theo giờ địa phương từng người; tròn nếp rồi thì im. iPhone: phải Thêm vào Màn hình chính. Chỉ xin quyền khi bấm *Bật nhắc*.

### Vận hành backend

```
cd server
npx wrangler deploy                                     # đẩy Worker
npx wrangler d1 execute nep-db --remote --file=schema.sql   # tạo bảng (chạy lại an toàn)
npx wrangler d1 execute nep-db --remote --file=migrations/v9.sql  # DB cũ lên v1.3.0 (chạy MỘT lần, đã chạy 02/12/2026)
node tools/set-vapid.mjs                                # tạo lại khoá VAPID (máy đã bật nhắc phải bật lại)
node tools/test-push-vector.mjs                         # kiểm mã hoá Web Push với RFC 8291
```

Google OAuth client: project *Nep Ember* trên Google Cloud, origin cho phép: `nep-ember.pages.dev`, `localhost:8765`, `lybuianhphu887-dev.github.io`.

## v1.1.0 — Mở cửa cho anh em (đề v8 · Phần A)

- **Hướng dẫn mở đầu 3 thẻ** (bỏ qua được ở mọi thẻ, mở lại ở Cài đặt → Phím tắt). Thẻ 3 chọn nút theo thiết bị: chọn file tự sao lưu (Chrome/Edge máy tính) hoặc tải bản sao (iPhone, Safari…).
- **Lưới an toàn sao lưu 3 nhịp**, dải nhỏ màu mực/hổ phách, không đỏ, mỗi lúc một dải: chạm mốc đầu mà chưa sao lưu · quyền ghi file bị tạm dừng · máy không tự ghi file được mà ≥ 14 ngày chưa tải bản sao. Tải bản sao giờ cũng tính là đã sao lưu.
- **Báo bản mới, không tự tải lại.** SW mới nằm chờ → thẻ "Có bản mới" góc dưới (Để sau / Cập nhật), chờ khi đang gõ, đang mở hộp thoại hay đang chạy Pomodoro. Sau khi cập nhật → thẻ "Có gì mới" một lần. Cài đặt → Phiên bản · Xem có gì mới.
- **Tab khác nâng schema DB** → tab cũ đóng DB, chỉ cho Tải lại.
- **Nhập sổ** xem trước "Sổ này có {n} ngày, {h} thói quen", bản ghi nhập được đánh dấu `importedAt`. Có `privacy.html`.
- Số luật trong lời hướng dẫn đọc từ `constants.js`, không gõ cứng trong i18n.

> **Đổi địa chỉ web thì xuất sổ rồi nhập lại một lần.** Dữ liệu gắn với địa chỉ trang: mở Nếp ở `*.pages.dev` là một sổ trắng cho tới khi nhập `nep.json` từ địa chỉ cũ.

## v1.0.1 — vá sau rà soát

Logo thanh menu nhúng thẳng (hết vỡ ảnh ở bản 1 file) · ô tick việc giữ 20px, vùng chạm 44px bằng lớp đệm · dòng Ngày đệm tự xuống dòng khi chữ to · chip hẹn ngày giữ trạng thái và tự về Hôm nay sau khi thêm · dọn chuỗi EN còn sót · tiêu đề tab dùng slogan ngắn · linh vật Pomodoro theo tỉ lệ vòng · `GRID_WEEKS = 14` dùng chung · ẩn tab chế độ khi chưa có thói quen · ngày đầu có câu dẫn thay cho số 0 · bậc 1 của lưới đậm hơn, nhãn tháng/thứ 10.5px.

## v1.0.0 — đại trùng tu (đề v7)

- **Ngôn ngữ:** slogan ở đúng 2 nơi (màn chào khi chưa có thói quen + `<title>`). "Phao" → **Ngày đệm** (EN *Grace*), biểu tượng mới: chấm than dưới vòng tro. Chú giải và dòng chi tiết luôn ghi luật "10 ngày liền → +1 ngày đệm" (lấy từ `SHIELD_EVERY`, không viết cứng). Dọn chữ cũ, sửa giọng, sửa bản tiếng Anh.
- **Cỡ chữ theo %:** 90 / 100 / 115 / 125 / 135, nút −/+ bước 5 (kẹp 85–140), nút *Mặc định*, ô xem trước. Đặt trước lần vẽ đầu; bản cũ `s/m/l` tự đổi thành 95/100/115.
- **Khung px, 5 dải responsive:** ≥1440 · 1024–1439 (45/55) · 768–1023 (hai cột đều) · 390–767 (một cột, vùng chạm 44px, lưới cuộn ngang tự về hôm nay) · 320–389 (không tràn ngang). Pomodoro co theo `dvh`, có safe-area.
- **Tinh gọn Hôm nay:** dải trên chỉ còn ngày · Tổng ngày · 3 chấm. Dòng dưới lưới khi nghỉ là tóm tắt đúng chế độ đang xem. Thẻ mốc chỉ hiện khi còn 1–2 ngày hoặc vừa đạt. Chip hẹn ngày chỉ hiện khi gõ việc. Gạch chân menu và thanh tiến độ bỏ màu đỏ.
- **Nhận diện:** logo con triện đỏ khoét ngọn lửa (favicon, icon PWA, logo nhỏ cạnh chữ Nếp). Linh vật **Bé Than Hồng** chỉ ở 4 chỗ: trang việc trống, cạnh vòng Pomodoro (mở mắt khi chạy, nhắm khi dừng), màn chuỗi tạm ngắt (tĩnh, không đỏ), Kệ Kỷ Niệm / lúc tròn nếp (có phụ kiện theo biểu tượng thói quen). **9 mốc họ Lửa:** Tia đầu · Bén lửa · Giữ sáng · Vào đà · Đèn đêm · Đỏ lửa · **Than hồng** · Đèn lồng · Trọn năm.

## v6 — lưới mini, sổ tay Nhật, pin tiến độ

- **Lưới mini 14 tuần** (cột = tuần, ô 24 khe 4), **một kênh, hai chế độ**: *Cả ngày* (độ đỉnh, thang vàng → đỏ rượu) / *từng thói quen* (đã làm · làm gọn · phao xanh đá · dở dang · nghỉ · bỏ lỡ). Bỏ sợi chỉ trên lưới; mạch đọc bằng chuỗi ô liền. Chú giải đổi theo chế độ. Cột `45/55`.
- **Sổ tay Nhật:** bo 4–6px (không còn 999px, trừ vòng tick), tiêu đề mục chữ hoa nhỏ, ngày hôm nay bằng Lora 1.65rem. Con dấu triện đỏ đúng 3 nơi: xong hết thói quen · Ngày Hồng (trên cục pin) · mốc đã đạt.
- **Cục pin** chỉ đo danh sách việc của mình (mẫu số = việc cha đến hạn + việc cha xong hôm nay); không bao giờ đo khoảng cách tới Ngày Hồng. Chưa có việc → `— · Sẵn sàng`.
- **Việc con** (một cấp, bung/thu bằng grid 0fr→1fr), góp tiến độ lẻ trong suất của việc cha; chỉ việc cha cộng điểm. Xoá cha xoá theo con; Hoàn tác khôi phục đúng các id vừa xoá.
- **Hẹn ngày** (Hôm nay · Ngày mai · Chọn ngày): việc tương lai nằm trong Kho có nhãn ngày. Đổi thứ tự ngay ở Hôm nay. Thu gọn việc đã xong.
- **Thói quen đếm số** (`countTarget`, `countUnit`, log `count`): `+1`/`−1`, chạm mục tiêu tự xong, xuống dưới tự bỏ. Log `progress` không nối mạch, không cộng điểm, không tăng Tổng ngày.
- **Tab Nhìn lại:** lưới lịch sử 4 tháng / cả năm, ‹ Trước · Sau › · Hiện tại, dải tóm tắt theo chặng, sổ ghi chú lọc theo tháng.
- **Chín mốc họ sổ tay & lửa:** Nét đầu · Bảy dấu · Nếp mới · Trang gấp · Đầy trang · Ngọn đèn · Than hồng · Giữ lửa · Trọn năm.
- **Vá:** "Thử 2 phút" chạy theo thang 02:00 rồi lùi 400ms sang thang preset, ngồi đủ 2 phút là được ghi; ngòi bút có transition 1s khớp vòng; nút theme menu ↔ Cài đặt đồng bộ; `MIN_SESSION_MS` chỉ kiểm lúc ghi.
- **Phím tắt:** `N` thêm việc · `F` tập trung · `0` lưới Cả ngày · `1–5` thói quen · `Esc` bỏ ghim.
- **Chuyển động & hiệu năng:** token `--ease-out/--ease-snap/--t-*`; chỉ transform/opacity/stroke-dashoffset; nút lún 0.97 khi nhấn; hover chỉ trên thiết bị có chuột; dialog/toast/đổi tab có nhịp nhẹ. Đổi chặng ở Nhìn lại chỉ vẽ lại lưới + tóm tắt (3–9ms); Kệ Kỷ Niệm nhớ theo phiên bản dữ liệu.
- **Dữ liệu mẫu 28 tuần** dùng chung: `tools/demo-seed.js`.

## v5 — chốt màu, đóng băng giao diện

**Từ bản này: đóng băng giao diện, chạy thật 21 ngày.**

- **Một màu đỏ, hai hình thức:** đỏ tô đặc = bấm được (nút chính, vạch tab, viền ô hôm nay, focus); đỏ dạng nét / con số = đã kiếm được (sợi mạch, Tổng ngày, số mốc, con dấu). Nút nguy hiểm = viền mảnh + chữ đỏ.
- **Chế độ tối làm lại:** than chì ấm `#171715`, thang giảm bão hoà (xám ấm → đồng), nút `#B8352A`, **không vân giấy**.
- **Cỡ chữ (Nhỏ/Vừa/Lớn) + độ thoáng (Gọn/Thoáng)** trong Cài đặt; mọi kích thước bố cục đã sang `rem`; áp trước lần vẽ đầu.
- **Thang chữ 6 bậc**, cột phải 3 cụm (Việc · Tập trung · Thẻ mốc), cụm Pomodoro 3 vai (đỏ đặc · chữ gạch chân · khung nhập có hậu tố `phút`).
- **Dễ dùng:** tiêu đề *Thói quen*, dòng chú giải dưới lưới, nhãn *đang xem*, nút *gọn* có chữ, *dời N ngày* hiện sẵn, icon bút chì (luôn hiện trên cảm ứng), *+ Quản lý*, thanh chi tiết luôn hiện kèm gợi ý.
- **Sáu lỗi đã vá:** lưới Nhìn lại bấm được · thói quen N buổi/tuần không chặn "giữ trọn mạch" (vẫn mở bên dưới) · chuông gỗ Web Audio + "Thử 2 phút" đếm tiến suốt · ghi chú cho hôm qua/hôm kia + "Bạn từng viết" khi Cất đi · dữ liệu mẫu có ghi chú và lý do bắt đầu · đang ghim thì tắt viền hover.
- **Bộ minh hoạ mốc mới — họ dòng nước** (3 · 7 · 14 · 21 · 30 · 66 · 100 · 180 · 365) + con dấu đỏ. Trạng thái trống: một gợn nước.
- **Hiệu năng:** vân giấy = PNG 128×128 sinh một lần bằng canvas (bỏ `feTurbulence`); tick/việc/ghi chú cập nhật thẳng trên RAM rồi mới ghi đĩa (đo được ~2 ms từ bấm tới DOM đổi); index theo ngày cho logs/tasks/sessions; rê chuột trên lưới chỉ sửa chữ, dùng cache; đồng hồ chỉ vẽ lại khi đổi giây, DOM cache sẵn; mực lan và nhịp thở chỉ animate `opacity`/`transform` trên lớp phủ riêng.

## v4 — chữa "khung bị trống"

- **Tỉ lệ:** lưới 520px (ô ~64px, khe 8px) lấp gần trọn cột trái; thẻ mốc sắp tới ở cột phải, ngay dưới nút tập trung.
- **Màu:** hành động = mực (`--accent`), đỏ cam (`--today-ring`) chỉ còn ở viền ô hôm nay và nút xác nhận xoá. Bậc 1 `#F4E296` + viền `#E8D27A`.
- **Chữ:** thêm **Lora** (vendor, subset Việt + Latin) cho 4 chỗ: nhãn ngày · ghi chú · tên mốc · "đã giữ trọn mạch". Con số vẫn Lexend.
- **Vân giấy** feTurbulence 120×120, opacity 0.025 (tối 0.015).
- **Thanh chi tiết:** rê chuột = 2 dòng (số liệu + ghi chú); bấm ô = mở rộng (ghi chú đủ, việc đã xong, nút *Đã làm / Làm gọn* để điền bù). Bấm ô không còn tick nhầm.
- **Danh sách sập:** chỉ khi mọi thói quen ở diện chờ đã xong (N buổi/tuần còn thiếu buổi vẫn là đang chờ), trễ 600ms, vẫn giữ hàng tên để chọn lưới.
- **Focus:** Tạm dừng/Tiếp tục là nút chính; Dừng là chữ mờ, quá nửa phiên thì hỏi lại và nói rõ phút vẫn được ghi; ngòi bút chạy ở đầu vòng.
- **Ba tính năng ẩn:** bãi đỗ suy nghĩ trong Focus (gõ phím → thành việc, đồng hồ không dừng) · nút *2′* (thử 2 phút rồi tự thành phiên thường) · *Khoá sổ hôm nay* sau 20:00.
- **Icon:** một bộ (viewBox 24, stroke 1.6) + 12 icon thói quen tuỳ chọn (`iconKey`).
- **Schema (chưa có UI):** `energy`, `missReason` trên log; `whyStarted` trên thói quen — hiện đúng một chỗ: màn đứt mạch.

## v3 — những gì đã đổi

- **Thành quả lên trước:** Dải Thành Quả (Tổng ngày · Mạch · 4 chấm hôm nay · phút/việc). Ngày đầu tiên không có số lớn nào.
- **Cập nhật tại chỗ:** tick / bỏ tick / đánh dấu trên lưới / tick việc không vẽ lại màn → nét tích vẽ ra, số lăn, ô đổi màu có chuyển sắc.
- **Bấm thân dòng thói quen = chọn cho lưới** (bỏ thanh chuyển). Xong hết việc cần làm → danh sách thu còn một dòng.
- **Lưới:** số ngày chọn lọc, móc nối qua mép tuần, thanh chi tiết thay tooltip, ô hôm nay thở nhẹ khi chưa đánh dấu gì.
- **Kệ Kỷ Niệm** ở Nhìn lại: thẻ mốc kèm lát cắt lưới thật và minh hoạ nét mảnh.
- **Hạt sạn:** việc thứ 6 có báo, bấm đúp sửa tên việc, ô số phút tự chọn, ghi chú một dòng (bảng `notes`, schema v2).
- **Tổng ngày** ở Dải Thành Quả = số ngày có ít nhất một thói quen được đánh dấu. Ở màn Nhìn lại, Tổng ngày là của riêng thói quen đang chọn.

---

## Chạy

**Đừng mở `index.html` bằng double-click.** Trên `file://` IndexedDB và service worker không chạy.

- **Dùng thật:** https://nep-ember.pages.dev/ (Cloudflare Pages, tự đăng mỗi lần push `main`) → cài thành app (PWA).
- **Địa chỉ cũ:** https://lybuianhphu887-dev.github.io/mach/ vẫn chạy. Chuyển sang địa chỉ mới: ở địa chỉ cũ bấm *Tải bản sao* (`nep.json`), sang `nep-ember.pages.dev` vào Cài đặt → *Nhập*.
- **Thử trên máy:** trong thư mục `mach`, chạy `python -m http.server 8000` rồi mở `http://localhost:8000`.
  Trên localhost service worker chạy "mạng trước" → sửa code thấy ngay, vẫn mở được khi tắt server.
- **Test engine:** mở `/tests/` (41 ca: dates · streak · intensity · summary).

### Lên Cloudflare Pages (miễn phí, không gắn thẻ)

1. Vào dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git**, chọn repo `mach`.
2. Framework preset: **None** · Build command: *để trống* · Build output directory: `/`.
3. Save and Deploy → được địa chỉ `https://<tên>.pages.dev`. Từ đó mỗi `git push` lên `main` là Pages tự đăng bản mới.
4. File `_headers` đã dặn Pages không cache `sw.js`, `changelog.json`, `manifest.json` — nhờ vậy máy đã cài thấy bản mới.

### Quy trình phát hành

1. Sửa xong → tăng **cùng một số** ở `APP_VERSION` (`constants.js`), `CACHE_VERSION` (`sw.js`) và thêm mục mới lên đầu `changelog.json` (tối đa 3 dòng, giọng người dùng). Lệch nhau → console báo đỏ khi chạy ở localhost.
2. `git push` → xem Pages báo Success.
3. Mở app trên máy đang chạy bản cũ, chuyển tab đi rồi quay lại → thẻ "Có bản mới" → Cập nhật → thẻ "Có gì mới" → dữ liệu còn nguyên.

**Quên bước 1 thì người dùng không bao giờ nhận được bản mới.**

## Cấu trúc

```
mach/
├── index.html · style.css · app.js     khung, điều hướng 4 màn, mọi hành động
├── store.js        trạng thái trong bộ nhớ + dẫn xuất (rollover task, đóng dấu ngày)
├── db.js           schema Dexie, ghi tombstone, export / import (Hợp nhất · Thay toàn bộ)
├── focus.js        Pomodoro timestamp-based, khôi phục phiên, Wake Lock, Notification
├── tabs.js         BroadcastChannel('mach') + ownerTabId
├── backup.js       storage.persist() + tự ghi file qua File System Access
├── constants.js    mọi hằng số — nguồn sự thật duy nhất
├── i18n.js         { vi, en } + t(key)
├── engine/         4 module thuần. streak ↮ intensity: KHÔNG import lẫn nhau
├── ui/             today · review · vault · settings · grid · dialog · util
├── tests/          bảng tình huống engine, chạy trong trình duyệt
├── vendor/         Dexie 4.4.7 + Lexend + Be Vietnam Pro woff2 (latin, vietnamese)
└── sw.js · manifest.json · icons/
```

## Những chỗ blueprint chưa nói rõ — mình đã chọn thế này

Blueprint v1 (chuỗi mềm 4 lớp — tên cũ "Mạch Mềm") không nằm trong repo, nên các luật dưới đây suy ra từ v2.1. Sửa ở `engine/streak.js` nếu khác ý.

- **Chuỗi** = số ngày *đã làm* liên tiếp; ngày nghỉ và tạm nghỉ đi xuyên qua, không cộng. Hôm nay chưa làm không làm đứt chuỗi.
- **Ngày đệm** (tên cũ: phao): cứ 10 ngày liền +1, giữ tối đa 2. Trượt một ngày cần làm mà còn ngày đệm → vá (nét đứt đoạn). Chặng Bắt Lại đủ 3/3 → +1 ngày đệm.
- **Độ bền** = đã làm / cần làm trong 30 ngày gần nhất. **Tổng** = tổng ngày đã làm, không bao giờ giảm.
- **N lần/tuần:** tuần quyết định. Tuần đã qua thiếu bao nhiêu buổi thì bấy nhiêu ngày trống cuối tuần thành trượt. Tuần đang chạy chỉ tính trượt khi không còn kịp.
  Với độ đỉnh, habit N lần/tuần chỉ vào diện chờ vào ngày thật sự tập → ngày không tập không bị kéo điểm.
- **Thời lượng:** phiên focus trên habit (hoặc trên task gắn với habit) cộng dồn trong ngày; đủ ngưỡng → tự tick (nâng cả bản tối giản lên đầy đủ).
- **Hỏi ở ngày thứ 7** chỉ một lần: lưu `promptedAt` trên task.

## Luật khi sửa code

- **Mỗi lần đẩy bản mới:** tăng `VERSION` trong `sw.js`. Thêm file → thêm vào `SHELL`.
- **Không request ra ngoài.** Không CDN, không Google Fonts, icon vẽ bằng SVG inline.
- **Màu:** chỉ dùng biến CSS. Dark mode chỉ định nghĩa lại đúng các biến đó.
- **Chữ:** chỉ qua `t(key)`. **Hằng số:** chỉ trong `constants.js`.
- **Đổi công thức độ đỉnh:** tăng `FORMULA_VERSION`. Ngày đã đóng dấu giữ nguyên; muốn tính lại thì Cài đặt → Tính lại toàn bộ lịch sử.

## Nghiệm thu

| Chặng | Điều kiện | Kết quả |
| --- | --- | --- |
| 0 | Tắt wifi → mở URL → "Xin chào" bằng Lexend → đổi Sáng/Tối | ✓ |
| 1 | Chuyển habit → chỉ sợi chỉ chạy lại, nền ô đứng yên | ✓ |
| 2 | Toàn bộ ca biên pass, gồm `E = 0` và seal/backfill | ✓ 39/39 |
| 3 | Dùng được ngay tối hôm đó | ✓ |
| 4 | Chạy 1 phiên, mở tab 2, đóng tab 1 → phút không mất, không ghi đè | ✓ |
| 5 | Rút wifi, mở app, tick → dữ liệu còn nguyên; file JSON tự cập nhật | ✓ offline · file sao lưu cần Phú chọn file một lần trong Cài đặt |
