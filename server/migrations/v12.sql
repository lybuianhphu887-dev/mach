-- Đề v11 Đợt 6 · Phòng Kèm cặp + vòng đời phòng (bản app 1.8.0)
-- Chạy: npx wrangler d1 execute nep-db --remote --file=migrations/v12.sql   (sao lưu trước)

-- 7.1 · Hai bảng — host và member KHÔNG BAO GIỜ ghi cùng chỗ.
CREATE TABLE IF NOT EXISTS room_task (            -- chỉ HOST ghi
  id          TEXT PRIMARY KEY,
  room_id     TEXT NOT NULL,
  assigner_id TEXT NOT NULL,
  assignee_id TEXT,                               -- NULL = cả phòng (trừ chủ phòng)
  title       TEXT NOT NULL,                      -- ≤120, esc() khi render
  planned_min INTEGER,
  due_date    TEXT,
  parent_id   TEXT,                               -- bước nhỏ → id việc cha (một tầng)
  sort_order  INTEGER,
  updated_at  INTEGER NOT NULL,
  withdrawn_at INTEGER,                           -- host rút: KHÔNG xoá dòng
  deleted_at  INTEGER
);
CREATE INDEX IF NOT EXISTS ix_rt_room ON room_task(room_id, updated_at);

CREATE TABLE IF NOT EXISTS room_task_state (      -- chỉ MEMBER ghi (user_id = người đăng nhập)
  task_id    TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  done_at    INTEGER,
  focused_ms INTEGER NOT NULL DEFAULT 0,          -- CHỈ phút vào đúng việc này
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (task_id, user_id)
);
CREATE INDEX IF NOT EXISTS ix_rts_user ON room_task_state(user_id);

-- 7.5 · Vòng đời: active → dormant (60 ngày im), "Giữ phòng" đặt lại đồng hồ; peak_members để biết "chưa ai từng vào".
ALTER TABLE rooms ADD COLUMN state TEXT NOT NULL DEFAULT 'active';
ALTER TABLE rooms ADD COLUMN kept_at INTEGER;
ALTER TABLE rooms ADD COLUMN peak_members INTEGER NOT NULL DEFAULT 1;
UPDATE rooms SET peak_members = MAX(1, (SELECT COUNT(*) FROM room_members m WHERE m.room_id = rooms.id));

-- 7.3 · "Ẩn việc của phòng này" — theo người, theo phòng
ALTER TABLE room_members ADD COLUMN hide_tasks INTEGER NOT NULL DEFAULT 0;
