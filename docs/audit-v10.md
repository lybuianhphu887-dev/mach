# Kiểm toán v10 — Nếp / Ember 1.6.1

Ngày 2/12/2026 · phạm vi: toàn bộ client (`mach/`) + Worker `server/src` · 8 trục theo brief.
Ràng buộc giữ nguyên: vanilla JS, không thư viện mới, offline-first, ₫0; `engine/` thuần; FORMULA_VERSION không đổi;
tường lửa Phòng; Pomodoro theo thời gian; nghỉ chỉ sống trong RAM; xoá bằng bia mộ; không tự tải lại khi SW cập nhật.

Trạng thái: **mọi P0/P1/P2 đã sửa trong 1.5.0–1.6.1; Batch A–C chạy xong ở 1.6.2.** P3-8 đã chốt và làm ở 1.6.3 — không còn mục mở.

## Tóm tắt

| Mức | Số | Đã sửa |
| --- | --- | --- |
| P0 · mất dữ liệu / lủng tường lửa | 0 | — |
| P1 · sai điểm / sai trạng thái | 3 | 3 |
| P2 · vỡ trải nghiệm / a11y | 5 | 5 |
| P3 · vệ sinh | 9 | 9 |

## P1

| # | Trục | Chỗ | Lỗi | Sửa |
| --- | --- | --- | --- | --- |
| P1-1 | 4 · Tường lửa | `daysum.js` `roomDaySummaries()` | Phòng Cày **đếm phiên đi vào bằng file nhập**. Sửa JSON xuất (bỏ cờ `manual`, hoặc bịa phiên tuần này) rồi nhập lại → phút tự khai lọt vào điểm phòng. Phòng Nếp đã có cờ `imported`, Phòng Cày thì chưa. | Bỏ qua `s.manual \|\| s.importedAt` — cùng luật với Phòng Nếp. (1.6.1) |
| P1-2 | 2 · Đa tab | `focus.js` `finishInner()` + `initFocus()` | Kết thúc phiên ở tab A chỉ phát `'changed'`; tab B chỉ đồng bộ phiên khi nghe `'focus'` → tab B **đếm giờ ma mãi** (pill + tiêu đề tab) cho tới khi tải lại. Có từ trước v10. | Phát thêm `post('focus')` ở cả hai đường kết thúc. Đã thử hai tab thật. (1.6.1) |
| P1-3 | 2 · Trạng thái | `ui/dialog.js` `toast()` | Toast gắn vào `body`; khi hộp thoại modal đang mở, phần còn lại của trang bị **inert** → nút *Hoàn tác* xoá phiên không bấm được. | Toast gắn vào `dialog[open]` nếu có. (1.5.0) |

## P2

| # | Trục | Chỗ | Lỗi | Sửa |
| --- | --- | --- | --- | --- |
| P2-1 | 5 · Nhập file | `db.js` `previewImport` / `importData` | Không kiểm từng dòng: dòng không phải object, thiếu `id`, ngày sai dạng, `tasks` không phải mảng… được ghi thẳng vào Dexie rồi làm vỡ màn hình ở lần vẽ sau. | `validRow()` + `rowsOf()` lọc trước khi xem trước và trước khi ghi. Thử: bản xuất thật giữ đủ 100%, file rác bị lọc. (1.6.1) |
| P2-2 | 6 · Responsive | `app.js` `pin-yesterday` | Cuộn tới `#grid` — id không tồn tại → trên điện thoại ghim xong không cuộn tới lưới. | Cuộn tới `.today .grid-host`. (1.6.1) |
| P2-3 | 6 · a11y | `style.css` cụm `.actions` | Bốn nút topbar trên điện thoại cao 27–30px (riêng bánh răng 43px). | ≤767px: `min-width/min-height: 44px`. Đo lại: 43–45px, không tràn ngang ở 375px. (1.6.1) |
| P2-4 | 6 · Cỡ chữ 135% | `.notes-head` | Tiêu đề *Ghi chú* gãy hai dòng khi thêm ô tìm. | `flex-wrap` + `nowrap` cho tiêu đề. (1.6.1) |
| P2-5 | 6 · Bố cục | `.review2 … span4` | Nhìn lại · 4 tháng: cột lưới là `auto` nên SVG co về cỡ gốc, bốn ô số chiếm gần hết bề ngang — lưới (chuỗi, thứ giữ động lực) trông nhỏ xíu. | Lưới `2fr`, ô số `minmax(250px, 1fr)`, số nhỏ lại 20%. (1.6.1) |

## P3

| # | Chỗ | Ghi chú | Trạng thái |
| --- | --- | --- | --- |
| P3-1 | `style.css` | CSS chết: `.big-btn`, `.tier-help`, `.welcome-name` | Đã xoá |
| P3-2 | `backup.js:84` | Tên file sao lưu theo ngày UTC (0–7 giờ sáng ở VN ra ngày hôm trước) | Đã đổi sang `dayKey()` |
| P3-3 | `store.js` `habitsByUsualTime` | Mốc `4` viết cứng | Đã dùng `DAY_BOUNDARY_HOUR` |
| P3-4 | `app.js` `session-del` | Xoá hàng xong focus rơi về body | Đã chuyển focus sang nút kế tiếp / nút Đóng |
| P3-5 | `ui/today.js` `refreshNoteArea` | `change` bắn khi ô còn focus → con dấu D4 không hiện | Đã cập nhật con dấu tại chỗ |
| P3-6 | export không dùng | `REVIEW_WEEKS`, `getBreak`, `LOCALES`, `reachedMilestone`, `roomCount` | Đã xoá (1.6.2, Batch A); bỏ luôn khoá localStorage `mach.rooms` không ai đọc |
| P3-7 | hộp Phiên tập trung | Bấm *Hoàn tác* xong, danh sách trong hộp không hiện lại hàng vừa khôi phục (dữ liệu đúng) | Đã sửa (1.6.2, Batch B) |
| P3-8 | xoá phiên | Phiên đã tự đánh dấu nếp thời lượng: xoá phiên thì log `done` vẫn còn (người dùng tự bỏ được) | Đã chốt: gỡ. Dấu do phiên tự đánh mang cờ `auto: true`; xoá phiên mà không còn đủ phút → bỏ đánh dấu, toast nói rõ, Hoàn tác trả cả dấu. Dấu bấm tay không bao giờ bị đụng. (1.6.3) |
| P3-9 | `server/src/sync.js` | `sessions` của `roomDays` không làm tròn (`2.5` lọt qua; trần 50 vẫn giữ) | Đã sửa + deploy Worker (1.6.2, Batch C) |

## Đã soát, không thấy lỗi

- **XSS:** mọi tên nếp/việc/ghi chú/tên phòng/tên thành viên đi qua `esc()`; `ask()` tự escape `title`/`body`; thẻ PNG vẽ bằng `fillText`.
- **Mốc 4:00:** `dayKey()` là nguồn duy nhất; phiên lấy ngày theo lúc **bắt đầu**; ghi bù ngày cũ đặt lúc 12:00 địa phương. 42/42 test engine qua.
- **T3 (`manual` qua Worker):** client gửi nguyên bản ghi (`{ syncedHlc, ...data }`), server lưu chuỗi JSON nguyên văn, kéo về `put` nguyên → cờ sống sót.
- **Tường lửa phía server:** Worker kẹp `minutes ≤ 360`, kiểm thành viên phòng, ≤21 ngày. Server **không thể** kiểm phút thật (luật C6: `rooms.js` không đọc `records`) — đây là đánh đổi đã chốt từ v9.1, không phải lỗi.
- **i18n:** không có chuỗi giao diện viết cứng; 614 = 614 khoá; lint 0 vi phạm (đã thêm `uổng`, `toang`).
- **Hiệu năng:** `milestoneHits` và `renderShelf` nhớ theo `store.rev`; lời nhắn phiên chỉ đổi DOM khi đổi key; ô tìm ghi chú chỉ vẽ lại danh sách.

## Batch cho Claude Code (P3 còn mở)

```
Batch A — dọn export chết (P3-6). Chỉ xoá; không đổi hành vi.
Xoá: REVIEW_WEEKS (constants.js), getBreak (focus.js), LOCALES (i18n.js),
reachedMilestone (engine/streak.js — kiểm tests/ trước), roomCount (ui/room.js).
Chạy tests/index.html phải 42/42; python -I tools/lint_i18n.py phải 0 vi phạm.
```

```
Batch B — hộp Phiên tập trung vẽ lại sau Hoàn tác (P3-7).
Trong app.js action 'session-del': run của toast gọi lại sessionsDialog(date)
nếu hộp đang mở đúng ngày đó. Không đổi luật xoá mềm, không đổi 8 giây.
```

```
Batch C — server làm tròn sessions (P3-9).
server/src/sync.js: sessions: Math.max(0, Math.min(50, Math.round(Number(d.sessions) || 0))).
Không đổi schema. Deploy: cd server; npx wrangler deploy.
```

## Smoke test hồi quy (13 bước)

1. Mở app → không lỗi console; thẻ *Có bản mới* hiện, **không tự tải lại**.
2. Thêm việc, bật chip *Chọn ngày*, bấm Enter → việc được thêm.
3. Bấm ô hôm nay trên lưới → dòng *N phiên* → ghi bù 30 phút cho một nếp thời lượng 25 phút → nếp tự đánh dấu, có toast.
4. Mở lại hộp → xoá phiên ghi tay → bấm *Hoàn tác* ngay trong hộp → phiên quay lại.
5. Phòng Cày (nếu có): phút ghi tay và phiên nhập từ file **không** cộng vào điểm.
6. Bấm pill *Tập trung* trên topbar → chạy với cấu hình lần trước; 5 giây đầu là gợi ý phím cách, sau đó là lời nhắn theo chặng.
7. Mở tab thứ hai → pill hiện đồng hồ; dừng phiên ở tab một → tab hai về *Tập trung* ngay.
8. Nếp có hôm qua chưa làm → nút *← Hôm qua* hiện; điền bù xong → nút tự mất.
9. ⋯ của nếp → *Lên trên* → dòng *Đang xếp tay* hiện; bấm link → về tự xếp.
10. Nhìn lại → Ghi chú → gõ không dấu (`doc sach`) → ra ghi chú có dấu, đoạn khớp được tô.
11. Cài đặt → đổi giọng *Bạn cùng bàn* → dòng ví dụ đổi; tắt *Lời nhắn* → phiên chỉ còn gợi ý phím.
12. Sau giờ khoá sổ: *Khoá sổ hôm nay* → viết ghi chú → con dấu *đã khoá · N* hiện.
13. Điện thoại 375px, bản tối, cỡ chữ 135%: không tràn ngang; bốn nút topbar ≥44px; Nhìn lại 4 tháng lưới là phần lớn nhất.
