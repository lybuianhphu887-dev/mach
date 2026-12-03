-- Đề v13 Đợt C · Mục tiêu chung có nhánh (bản app 1.10.0)
-- Chạy: npx wrangler d1 execute nep-db --remote --file=migrations/v13.sql   (sao lưu trước)
--
-- rooms.goals KHÔNG viết lại: cột vẫn là JSON. Dữ liệu cũ (mảng chuỗi) và mới ({ name, facets }[]) cùng sống,
-- hai đầu luôn đọc qua asGoals(). Dòng nào được chủ phòng sửa thì mới ghi dạng mới → không cần kế hoạch rollback cho cột này.
--
-- Phút theo nhánh: client đã lọc + áp trần, server chỉ cộng. Không có tên việc, chỉ chỉ số nhánh (đề v13 §2.6).
-- Lớn nhất ≈ 2 mục tiêu × 6 nhánh × 8 người × 56 ngày / phòng (cron xoá sau 8 tuần như room_day).
CREATE TABLE IF NOT EXISTS room_day_facet (
  room_id   TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  date      TEXT NOT NULL,
  goal_idx  INTEGER NOT NULL,                     -- 0 | 1
  facet_idx INTEGER NOT NULL,                     -- 0..5 (vị trí cố định: xoá nhánh để lại ô trống, không dồn)
  minutes   INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, user_id, date, goal_idx, facet_idx)
);
CREATE INDEX IF NOT EXISTS ix_rdf_room_date ON room_day_facet(room_id, date);
