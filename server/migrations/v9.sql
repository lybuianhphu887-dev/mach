-- Đề v9.1 §9 · Phòng Nếp / Phòng Cày, mục tiêu chung, thước phút, hiện diện.
-- Chạy MỘT lần trên DB đã có (ALTER không chạy lại được):  npx wrangler d1 execute nep-db --remote --file=migrations/v9.sql
ALTER TABLE rooms ADD COLUMN kind TEXT NOT NULL DEFAULT 'nep';   -- 'nep' | 'cay' — chọn lúc tạo, không đổi được
ALTER TABLE rooms ADD COLUMN goals TEXT;                          -- JSON, tối đa 2 mục tiêu (chỉ Phòng Cày)
ALTER TABLE room_days ADD COLUMN full INTEGER NOT NULL DEFAULT 0;  -- ngày sạch (bậc phân định thứ hai của Phòng Nếp)
ALTER TABLE room_members ADD COLUMN show_presence INTEGER NOT NULL DEFAULT 0;  -- "Đang ngồi học": tự nguyện, mặc định tắt

-- Phút tập trung theo phòng: CLIENT đã lọc theo mục tiêu + áp hai trần (60/phiên, 360/ngày) rồi mới gửi.
-- minutes NULL = người này chưa trỏ nếp nào vào mục tiêu của phòng (hiện "—", không phải 0).
CREATE TABLE IF NOT EXISTS room_day (
  room_id    TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  date       TEXT NOT NULL,
  minutes    INTEGER,
  sessions   INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, user_id, date)
);
-- Hiện diện: ghi đúng 2 lần mỗi phiên (bắt đầu / kết thúc), không heartbeat; tab chết thì until tự hết hạn.
CREATE TABLE IF NOT EXISTS presence (
  user_id TEXT PRIMARY KEY,
  until   INTEGER NOT NULL
);
