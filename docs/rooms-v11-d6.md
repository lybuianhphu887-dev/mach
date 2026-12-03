# Phòng Kèm cặp + vòng đời phòng — v1.8.0 (đề v11 Đợt 6 · đề v12 §7.3)

## Dữ liệu (D1, `server/migrations/v12.sql`)

| Bảng | Ai ghi | Nội dung |
| --- | --- | --- |
| `room_task` | **chỉ chủ phòng** | việc giao: tiêu đề ≤120, phút dự kiến, hạn, người nhận (`NULL` = cả phòng trừ chủ phòng), `parent_id` (bước nhỏ, một tầng), `withdrawn_at` (rút việc — **không xoá dòng**) |
| `room_task_state` | **chỉ chính thành viên** (`user_id` = phiên đăng nhập) | `done_at`, `focused_ms` (phút vào ĐÚNG việc đó) |

Chủ phòng ĐỌC `room_task_state` của phòng mình, không bao giờ ghi. Quyền kiểm trong Worker (`server/src/tasks.js`), không tin client.
`rooms` thêm `state` (`active`/`dormant`), `kept_at`, `peak_members`. `room_members` thêm `hide_tasks`.

## API

| Route | Ai | Ghi chú |
| --- | --- | --- |
| `POST /rooms/:id/tasks` | chủ phòng | `{ title, plannedMin?, dueDate?, assigneeId?, parentId? }` · ≤40 việc mở/phòng · ≤12 bước/việc · người nhận phải là thành viên, không phải chủ phòng |
| `PATCH /rooms/:id/tasks/:tid` | chủ phòng | `{ title?, plannedMin?, dueDate?, withdrawn? }` · rút/giao lại lan xuống bước nhỏ |
| `PUT /rooms/:id/tasks/:tid/state` | người được giao | `{ done?, focusedMs? }` · chủ phòng → 403 · việc đã rút → 409 · phút không tăng nhanh hơn giờ thật (+2 phút), trần 12 giờ |
| `POST /rooms/:id/keep` | mọi thành viên | "Giữ phòng" / đánh thức phòng ngủ |
| `PATCH /rooms/:id/me` | mình | thêm `hideTasks` |
| `GET /rooms` | — | mỗi phòng thêm `tasks`, `idleDays`, `dormantAfter`; thêm danh sách `dormant` |

Thành viên chỉ nhận việc giao cho mình hoặc cả phòng, kèm `mine`. Chủ phòng nhận mọi việc kèm `states` từng người — đúng ba thứ: xong lúc nào, bước nhỏ, phút vào việc đó.

## Vòng đời (cron tuần `0 20 * * SUN`)

- Hoạt động = max(tạo phòng, Giữ phòng, phút phòng > 0, ngày tròn nếp, việc giao đổi, tiến độ đổi). Tính tại chỗ, không cột riêng.
- **45 ngày** im: dải cảnh báo trong phòng + nút "Giữ phòng" (hiện tới ngày 59, nên ngày 55 vẫn thấy).
- **60 ngày** im → `dormant`: chỉ đọc (ghi trả 409 `room_dormant`, không nhận phút mới), ẩn khỏi danh sách, hiện ở mục "Phòng đang ngủ" với nút Đánh thức.
- Xoá thật chỉ 3 trường hợp: 0 người (xoá **ngay** khi người cuối rời — chặt hơn mốc 7 ngày của đề; cron là lưới an toàn) · lập xong 14 ngày mà chưa ai từng vào (`peak_members ≤ 1`, không phút, không việc) · chủ phòng xoá.
- Giữ 8 tuần: việc giao + tiến độ quá 8 tuần không ai chạm thì xoá. Rời phòng xoá sạch dòng tiến độ của mình. Xoá tài khoản xoá sạch tất cả (việc mình giao, tiến độ của mình; phòng mình làm chủ chuyển cho người vào sớm nhất).

## Máy khách

- `roomtasks.js`: bản sao việc giao trên máy (`mach.rooms.tasks`), ghi đè mỗi lần tải phòng → Hôm nay hiện được khi mất mạng. Tick/bỏ tick là lạc quan, lỗi thì hoàn tác.
- **Hôm nay**: nhóm riêng dưới việc của mình (nhãn phòng, đường kẻ chia), **trần riêng 5**, không tính vào `TASK_DISPLAY_CAP`. Không hiện phòng mình làm chủ, không hiện phòng đã bật "Ẩn việc của phòng này".
- **Việc đã rút không biến mất khỏi màn đang mở**: ở tab Phòng hiện mờ 14 ngày; ở Hôm nay, lần đầu máy thấy việc bị rút (trước đó còn mở) thì giữ dòng mờ "Chủ phòng đã rút việc này" tới hết ngày.
- **Độ Đỉnh**: việc cha giao cho mình, mình đã xong → dòng giả `roomTask` trong `tasksDoneByDate`, cộng T như việc thường (`TASK_CAP` 10 vẫn chặn). Pin và danh sách việc xong chỉ đo việc của mình (`doneTodayTasks` lọc `roomTask`).
- Tập trung vào việc giao: `targetType: 'rtask'`, `targetId: 'roomId/taskId'`. Xong phiên → tổng phiên trên máy có đúng mục tiêu đó → `PUT focusedMs`.
- Tab Phòng (v12 §7.3): menu ⋯ góc phải thẻ đầu (Tên hiển thị & nối nếp mục tiêu · Đổi mã mời *(chủ)* · Ẩn việc của phòng này *(thành viên)* · Rời phòng / Xoá phòng, đỏ, sau vạch) · `.rm-week` nằm trong đầu thẻ bảng tuần, thẻ có vân giấy · ≥1024px chia hai cột 58/42 **chỉ khi phòng có việc giao** · chủ phòng thấy ô giao việc nhanh dù chưa có việc (một cột) · dòng đồng ý cố định: "Chủ phòng thấy: tiến độ bài giao · phút tập trung vào bài giao."
- `privacy.html`: thêm đoạn **Phòng Kèm cặp** + vòng đời (VI + EN).

## Đã kiểm (3/12/2026)

- Worker local: `t14/rooms6_test.mjs` 45/45 (quyền host/member, hiển thị, state, rút việc, ẩn việc, rời phòng, idleDays, cron ngủ, đánh thức, giữ 8 tuần, xoá phòng một mình, xoá phòng).
- Sandbox (`room.stub.js` có đủ route việc giao): giao việc, thêm bước, rút việc, menu ⋯ hai vai, bảng tên hiển thị, Giữ phòng, Đánh thức, Ẩn việc → Hôm nay hết nhóm; tick việc giao → Hôm nay gạch ngang, "Việc xong" tuần +1, T Độ Đỉnh +2; việc vừa rút → Hôm nay hiện mờ kèm dòng rút. 0 lỗi console.
