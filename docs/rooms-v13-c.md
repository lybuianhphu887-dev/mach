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

## Chưa làm (Đợt D)

- Client chưa gửi `roomFacets`, vì còn chờ `tasks.roomRef` và chip `⌾ Chung` ở ô Thêm việc. Trong lúc đó thẻ Mục tiêu chung hiện 0 phút ở mọi nhánh.
- Dòng quyền riêng tư §2.6 sẽ thêm vào `privacy.html` cùng Đợt D, đúng lúc dữ liệu bắt đầu được gửi đi.
