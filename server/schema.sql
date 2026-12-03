-- Nếp · Ember — D1 schema (đề v8 · Phần B–D)
-- Luật: mọi truy vấn khoá theo user_id lấy từ phiên đã xác minh. Phòng đua chỉ đọc bảng room_days (ranh giới cứng, C6).

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,          -- Google sub
  email         TEXT,
  name          TEXT,
  tz            TEXT DEFAULT 'Asia/Ho_Chi_Minh',
  locale        TEXT DEFAULT 'vi',
  seq           INTEGER NOT NULL DEFAULT 0,  -- server_seq cấp riêng cho từng người
  remind_at     TEXT,                      -- 'HH:MM' giờ địa phương, NULL = tắt nhắc
  last_reminded TEXT,                      -- ngày Nếp đã nhắc gần nhất
  created_at    INTEGER,
  sync_day      TEXT,                      -- đề v11 §4.4: ngày UTC của bộ đếm sync
  sync_count    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  created_at INTEGER,
  expires_at INTEGER
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

-- B · Sổ cá nhân: một dòng / bản ghi. server_seq để KÉO, hlc để PHÂN XỬ.
CREATE TABLE IF NOT EXISTS records (
  user_id    TEXT NOT NULL,
  tbl        TEXT NOT NULL,
  rid        TEXT NOT NULL,
  data       TEXT,
  hlc        TEXT NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  day        TEXT,                         -- ngày của bản ghi (logs/notes) để khoá sổ
  server_seq INTEGER NOT NULL,
  PRIMARY KEY (user_id, tbl, rid)
);
CREATE INDEX IF NOT EXISTS records_seq ON records(user_id, server_seq);

-- C · Bảng tóm tắt ngày dành riêng cho phòng: không tên việc, không ghi chú, không điểm.
CREATE TABLE IF NOT EXISTS room_days (
  user_id  TEXT NOT NULL,
  date     TEXT NOT NULL,
  tron     INTEGER NOT NULL DEFAULT 0,
  patched  INTEGER NOT NULL DEFAULT 0,
  imported INTEGER NOT NULL DEFAULT 0,
  paused   INTEGER NOT NULL DEFAULT 0,
  full     INTEGER NOT NULL DEFAULT 0,   -- ngày sạch: tròn nếp, không nếp nào phải làm gọn (bậc phân định Phòng Nếp)
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS rooms (
  id         TEXT PRIMARY KEY,
  code       TEXT UNIQUE NOT NULL,
  name       TEXT,
  stake      TEXT,
  owner_id   TEXT NOT NULL,
  created_at INTEGER,
  kind       TEXT NOT NULL DEFAULT 'nep',  -- 'nep' | 'cay' (đề v9.1 §9.2)
  goals      TEXT,                         -- JSON, tối đa 2 mục tiêu chung (Phòng Cày)
  code_expires_at INTEGER,                 -- đề v11 §4.2: mã mời hết hạn sau 30 ngày, chủ phòng đổi được
  state      TEXT NOT NULL DEFAULT 'active', -- đề v11 §7.5: 'active' | 'dormant' (60 ngày im → chỉ đọc, ẩn)
  kept_at    INTEGER,                      -- bấm "Giữ phòng" / đánh thức: đặt lại đồng hồ 60 ngày
  peak_members INTEGER NOT NULL DEFAULT 1  -- số thành viên lớn nhất từng có (1 = chưa ai từng vào)
);

-- Dò mã mời: 10 lần sai / 1 giờ → khoá join 1 giờ (chỉ ghi khi sai)
CREATE TABLE IF NOT EXISTS join_fail (
  user_id      TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  first_at     INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS room_members (
  room_id      TEXT NOT NULL,
  user_id      TEXT NOT NULL,
  display_name TEXT,
  joined_at    INTEGER,
  accept_knock INTEGER NOT NULL DEFAULT 0,
  show_habits  INTEGER NOT NULL DEFAULT 0,
  habit_names  TEXT,
  show_presence INTEGER NOT NULL DEFAULT 0,
  hide_tasks   INTEGER NOT NULL DEFAULT 0,  -- đề v11 §7.3: ẩn việc giao của phòng này
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS members_user ON room_members(user_id);

CREATE TABLE IF NOT EXISTS knocks (
  from_id    TEXT NOT NULL,
  date       TEXT NOT NULL,                -- 1 lần / ngày / người gõ
  room_id    TEXT,
  to_id      TEXT,
  created_at INTEGER,
  seen       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (from_id, date)
);
CREATE INDEX IF NOT EXISTS knocks_to ON knocks(to_id, date);

-- D · Nhắc buổi tối: số nếp còn lại theo ngày (hôm nay + vài ngày tới), không tên.
CREATE TABLE IF NOT EXISTS remind_days (
  user_id    TEXT NOT NULL,
  date       TEXT NOT NULL,
  left_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS push_subs (
  endpoint   TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  created_at INTEGER
);
CREATE INDEX IF NOT EXISTS push_user ON push_subs(user_id);

-- v9.1 · phút tập trung theo phòng (client đã lọc + áp trần) · hiện diện 2 request/phiên
CREATE TABLE IF NOT EXISTS room_day (
  room_id TEXT NOT NULL, user_id TEXT NOT NULL, date TEXT NOT NULL,
  minutes INTEGER, sessions INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, user_id, date)
);
CREATE TABLE IF NOT EXISTS presence ( user_id TEXT PRIMARY KEY, until INTEGER NOT NULL );
-- v13 Đợt C · phút theo nhánh của mục tiêu chung (chỉ chỉ số nhánh, không tên việc)
CREATE TABLE IF NOT EXISTS room_day_facet (
  room_id TEXT NOT NULL, user_id TEXT NOT NULL, date TEXT NOT NULL,
  goal_idx INTEGER NOT NULL, facet_idx INTEGER NOT NULL, minutes INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (room_id, user_id, date, goal_idx, facet_idx)
);
CREATE INDEX IF NOT EXISTS ix_rdf_room_date ON room_day_facet(room_id, date);

-- v11 Đợt 6 · Phòng Kèm cặp: host ghi room_task, member ghi room_task_state — không bao giờ cùng chỗ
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
