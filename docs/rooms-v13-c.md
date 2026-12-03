# Đề v13 Đợt C · Mục tiêu chung có nhánh (bản 1.10.0)

## Dữ liệu

- `rooms.goals` (JSON) nhận cả dạng cũ `string[]` lẫn dạng mới `{ name, facets }[]`.
  **Không viết lại** dữ liệu cũ: hai đầu luôn đọc qua `asGoals()`
  (`server/src/util.js` và `ui/util.js`, hai bản trùng nhau). Dòng nào chủ phòng sửa thì mới được ghi theo dạng mới.
- Nhánh giữ **vị trí cố định**, tối đa 6 nhánh, mỗi nhánh ≤ 24 ký tự. Muốn bỏ một nhánh thì để ô trống `""`, các nhánh sau không dồn lên.
  Lý do: phút theo nhánh lưu bằng chỉ số (`facet_idx`).
- Không xoá được mục tiêu đã có. Gửi tên trống thì server giữ tên cũ.
- Bảng mới `room_day_facet (room_id, user_id, date, goal_idx, facet_idx, minutes, updated_at)` nằm ở `migrations/v13.sql`.
  Bảng này chỉ lưu chỉ số nhánh, không lưu tên việc.
  Luật chống thổi phút giống `room_day`. Cron xoá dòng cũ hơn 8 tuần. Rời phòng, xoá phòng hay xoá tài khoản đều xoá luôn các dòng này.

## API

- `GET /rooms` trả về hai trường:
  - `goals`: chỉ là mảng tên, giữ nguyên cho bản app cũ chưa cập nhật.
  - `goalSets: [{ name, facets, facetMin }]`: `facetMin` là tổng phút của **cả phòng** theo từng nhánh trong tuần đang xem, không chia theo người.
- `PATCH /rooms/:id { goals }`: chỉ chủ phòng, chỉ Phòng Lửa. Phòng Nếp gửi lên thì nhận `400 no_goals`.
- `POST /sync { roomFacets: [{ roomId, date, g, f, minutes }] }`: chỉ ghi được vào Phòng Lửa đang thức mà người gửi là thành viên.
  Mỗi lần gửi tối đa 600 dòng, ngày ≤ 21 ngày trước, `g` < 2, `f` < 6.

## Giao diện

- Thẻ **Mục tiêu chung** ở cột phải (Phòng Lửa có mục tiêu), mỗi nhánh một thanh `<progress>`. Thẻ này không dùng inline style.
- Chủ phòng có nút **Sửa nhánh**: hộp thoại với 6 ô cố định cho mỗi mục tiêu.
- Hộp thoại Tạo phòng có thêm ô nhánh cho từng mục tiêu, nhập cách nhau bằng dấu phẩy.
- Trang chia hai cột khi có bài giao **hoặc** có thẻ Mục tiêu chung.

## Đợt C để lại cho Đợt D (đã làm ở 1.11.0)

- Client chưa gửi `roomFacets`, vì còn chờ `tasks.roomRef` và chip `⌾ Chung` ở ô Thêm việc. Trong lúc đó thẻ Mục tiêu chung hiện 0 phút ở mọi nhánh.
- Dòng quyền riêng tư §2.6 sẽ thêm vào `privacy.html` cùng Đợt D, đúng lúc dữ liệu bắt đầu được gửi đi.

## Đợt D (bản 1.11.0) · Việc chung

- `task.roomRef = { roomId, goalIdx, facetIdx } | null`: trường nullable, không có index, `db.version` giữ nguyên. Bước nhỏ dùng `roomRef` của việc cha.
- Ô Thêm việc có thêm chip **⌾ Chung**, mở ra danh sách phẳng dạng `Phòng › nhánh`.
  Chip chỉ hiện khi người dùng đang ở một Phòng Lửa có nhánh.
- Dòng việc có nhãn `Chung · {phòng} · {nhánh}`. Nhãn suy ra từ `roomRef` cùng thông tin phòng lưu trên máy, không lưu trong việc. Rời phòng thì nhãn mất.
- Cách tính phút (`daysum.js`, theo luật 2 ở §2.5: một phiên chỉ tính cho một phòng):
  - Phiên của bài giao (`rtask`) chỉ tính cho phòng giao bài.
  - Phiên của việc chung chỉ tính cho phòng ghi trong `roomRef`, và cộng vào nhánh của nó.
  - Mọi phiên khác theo luật cũ: phòng có mục tiêu thì chỉ tính phiên của nếp đã trỏ, phòng không có mục tiêu thì tính mọi phiên.
  - Phút tự khai (`manual`) và phút từ file nhập không bao giờ được tính.
- Mỗi lần đồng bộ gửi `roomFacets` cho đủ mọi ô nhánh đang mở trong 22 ngày gần nhất, kể cả ô 0 phút, để khi bỏ gắn hay xoá việc thì phút trên server cũng giảm theo.
- Phòng có mục tiêu chỉ bị đánh dấu "—" khi vừa chưa trỏ nếp nào **vừa** chưa có phút nào qua việc chung hay bài giao.
- `privacy.html` có thêm dòng §2.6 (VI và EN).

## Đợt E (bản 1.12.0) · Xoá, Rút hay Sửa bài giao

- `DELETE /rooms/:id/tasks/:tid` dành cho chủ phòng và chỉ nhận việc cha; bước nhỏ bị xoá theo. Kết quả trả về là `{ deleted }`.
  - Việc chỉ bị xoá hẳn khi **chưa ai đụng**: chưa ai xong, chưa bước nhỏ nào được tick, chưa có phút tập trung nào.
  - Lệnh xoá là một lô D1 (một giao dịch) gồm hai câu, dùng chung một điều kiện `NOT EXISTS`. Hoặc cả việc lẫn state rỗng đều bị xoá, hoặc không gì bị xoá.
  - `deleted: false` nghĩa là đã có người đụng tới, có thể đúng vào lúc chủ phòng bấm. Khi đó client gửi lệnh Rút việc và hiện một câu thông báo, không báo lỗi.
- `PUT …/state` giờ chỉ ghi **khi việc còn sống** (dùng `INSERT … SELECT … WHERE EXISTS`). Nếu chủ phòng xoá chen vào giữa, thành viên nhận `404` và không có dòng state mồ côi nào được tạo.
  Đã kiểm 12 lần bấm Xoá đúng lúc thành viên tick: lần nào cũng ra đúng một trong hai kết cục hợp lệ.
- Nút Xoá ở client hiện theo state client đang biết. Đó chỉ là gợi ý, server mới là bên quyết định, nên nút Rút việc không bao giờ bị ẩn.
  Việc đã rút mà chưa ai đụng (ví dụ bản giao nhầm hai lần) vẫn xoá hẳn được.
- Nút **Sửa** mở hộp thoại sửa tên, thời lượng và hạn ngay tại chỗ, không phải xoá rồi tạo lại.
- Nút gập **Ẩn việc đã rút (n)** nằm ở cuối danh sách bài giao. Lựa chọn này nhớ trên máy, khoá `mach.rooms.hideWithdrawn`.
