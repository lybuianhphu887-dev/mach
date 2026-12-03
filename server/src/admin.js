// admin.js — đề v11 §4.7 · GET /admin/status cho chủ dự án. Khoá theo Google sub (ADMIN_SUBS, đặt bằng `wrangler secret put`), không theo email.
// COUNT(*) vài lượt mỗi ngày — so với 5 triệu dòng đọc/ngày của gói free là không đáng kể.
import { HttpError } from './util.js';

// Trần gói free Cloudflare (kiểm lại trên dashboard — gói free đổi theo thời gian).
const FREE = { dbBytes: 500 * 1024 * 1024, rowsWrittenPerDay: 100000, requestsPerDay: 100000 };
const TABLES = ['users', 'sessions', 'records', 'rooms', 'room_members', 'room_days', 'room_day', 'room_day_facet', 'knocks', 'remind_days', 'push_subs', 'presence', 'join_fail'];
const COUNT_SQL = Object.fromEntries(TABLES.map((tb) => [tb, 'SELECT COUNT(*) AS n FROM ' + tb]));
const pct = (n, of) => Math.round((n / of) * 10000) / 100;

export async function adminStatus(env, user) {
  const admins = String(env.ADMIN_SUBS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!admins.includes(user.id)) throw new HttpError(403, 'forbidden');
  const DB = env.DB;
  const now = Date.now();
  const utcDay = new Date(now).toISOString().slice(0, 10);
  const cutoff = new Date(now - 14 * 86400000).toISOString().slice(0, 10);
  // Mỗi bảng một câu SQL viết sẵn (không nối chuỗi — chốt CI check-sql.sh bắt mọi `${` trong prepare()).
  const counts = await DB.batch(TABLES.map((tb) => DB.prepare(COUNT_SQL[tb])));
  const rows = Object.fromEntries(TABLES.map((tb, i) => [tb, counts[i].results[0].n]));
  const active = await DB.prepare(`SELECT COUNT(DISTINCT m.room_id) AS n FROM room_members m
    WHERE EXISTS (SELECT 1 FROM room_days d WHERE d.user_id = m.user_id AND d.date >= ?1)
       OR EXISTS (SELECT 1 FROM room_day x WHERE x.room_id = m.room_id AND x.date >= ?1)`).bind(cutoff).first();
  const syncs = await DB.prepare('SELECT COALESCE(SUM(sync_count), 0) AS n, COUNT(*) AS u FROM users WHERE sync_day = ?1').bind(utcDay).first();
  const probe = await DB.prepare('SELECT 1').run();
  const size = probe.meta?.size_after ?? null;
  return {
    at: new Date(now).toISOString(),
    users: rows.users,
    rooms: { total: rows.rooms, active: active.n, dormant: rows.rooms - active.n },
    rows,
    today: { syncs: syncs.n, syncingUsers: syncs.u, syncsPctOfFreeRequests: pct(syncs.n, FREE.requestsPerDay) },
    db: { bytes: size, pctOfFree: size == null ? null : pct(size, FREE.dbBytes) },
    lastExport: null, // sao lưu chạy trên máy chủ dự án (scripts/backup-d1.sh) — Worker không thấy được
    note: 'Lưu lượng theo giờ: Cloudflare dashboard → Workers & Pages → nep-api → Metrics.',
  };
}
