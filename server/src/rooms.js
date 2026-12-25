// rooms.js — C · Phòng đua bạn bè. Không có đua toàn cầu. 2–8 người, mã mời 6 ký tự.
// Không tính: ngày vá bằng ngày đệm, dữ liệu nhập từ file.
// Ngày Tạm gác: không tính điểm và KHÔNG lộ ra (bạn bè chỉ thấy ô trống).
// RANH GIỚI CỨNG (C6): file này chỉ đọc room_days / room_day / room_members / rooms / knocks / presence — không bao giờ đọc records.
// Đề v9.1 §9: hai thước chọn lúc tạo, không đổi được — Phòng Nếp (ngày tròn nếp 0–7) · Phòng Cày (phút tập trung, client đã lọc theo mục tiêu + áp trần).
// TƯỜNG LỬA §9.1: phòng không bao giờ chảy ngược vào sổ — không sinh điểm Độ Đỉnh, chuỗi, ngày đệm, mốc.
import { HttpError, localDayKey, addDays, weekStartMon, isDayKey, clip, BACKFILL_DAYS, randomToken, readJson, asGoals, cleanGoals, memberIds, resolveMember } from './util.js';
import { pushToUser, TEXT } from './push.js';
import { tasksForRooms } from './tasks.js';

const MAX_MEMBERS = 8;
const MAX_ROOMS = 20;              // mỗi người ở tối đa chừng này phòng (gói free: 100.000 dòng ghi / ngày cho cả app)
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const STEADY_MIN = 5; // Giữ lửa tập thể: ai cũng ≥ 5/7
const CODE_TTL = 30 * 86400000;   // đề v11 §4.2: mã mời sống 30 ngày, chủ phòng đổi được bất cứ lúc nào
const JOIN_FAIL_MAX = 10;          // 10 lần sai trong 1 giờ → khoá join 1 giờ
const JOIN_LOCK_MS = 3600000;
const DAY_MS = 86400000;
const DORMANT_DAYS = 60;           // đề v11 §1.1/§7.5: 60 ngày im → ngủ (chỉ đọc, ẩn, một chạm sống lại). KHÔNG xoá vì không hoạt động.
const LONELY_DAYS = 14;            // tạo rồi chưa ai từng vào → xoá sau 14 ngày

/** Lần hoạt động gần nhất của từng phòng (ms): tạo / Giữ phòng · phút phòng · ngày tròn nếp của thành viên · việc giao / tiến độ việc giao.
 *  ?1 = JSON mảng id phòng, hoặc NULL = mọi phòng. Dùng chung cho listRooms (dải cảnh báo) và cron (chuyển sang ngủ). */
const ACTIVITY_SQL = `SELECT r.id, MAX(COALESCE(r.kept_at, 0), COALESCE(r.created_at, 0),
    COALESCE((SELECT MAX(d.updated_at) FROM room_day d WHERE d.room_id = r.id AND d.minutes > 0), 0),
    COALESCE((SELECT MAX(unixepoch(x.date) * 1000) FROM room_days x JOIN room_members m ON m.user_id = x.user_id WHERE m.room_id = r.id AND x.tron = 1), 0),
    COALESCE((SELECT MAX(t.updated_at) FROM room_task t WHERE t.room_id = r.id), 0),
    COALESCE((SELECT MAX(s.updated_at) FROM room_task_state s JOIN room_task t ON t.id = s.task_id WHERE t.room_id = r.id), 0)) AS last_at
  FROM rooms r WHERE ?1 IS NULL OR r.id IN (SELECT value FROM json_each(?1))`;

/** Phòng đang ngủ thì chỉ đọc: mọi lệnh ghi (trừ Giữ phòng / rời / xoá) trả 409. */
function assertActive(m) { if (m.state === 'dormant') throw new HttpError(409, 'room_dormant'); }

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return [...b].map((x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}

async function membership(env, roomId, userId) {
  const m = await env.DB.prepare('SELECT m.*, r.owner_id, r.state FROM room_members m JOIN rooms r ON r.id = m.room_id WHERE m.room_id = ?1 AND m.user_id = ?2')
    .bind(roomId, userId).first();
  if (!m) throw new HttpError(404, 'not_member');
  return m;
}

async function assertRoomQuota(env, userId) {
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_members WHERE user_id = ?1').bind(userId).first();
  if (n.n >= MAX_ROOMS) throw new HttpError(409, 'too_many_rooms');
}

const displayOf = (user, b) => clip(b.displayName, 40) || clip((user.name || '').split(' ').slice(-1)[0], 40) || 'Bạn';

/** POST /rooms { name, stake, displayName, kind: 'nep'|'cay', goals?: (string | { name, facets })[] } */
export async function createRoom(req, env, user) {
  const b = await readJson(req);
  await assertRoomQuota(env, user.id);
  const kind = b.kind === 'cay' ? 'cay' : 'nep';
  const goals = kind === 'cay' ? cleanGoals(b.goals) : [];
  const id = randomToken(12);
  const now = Date.now();
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO rooms (id, code, name, stake, owner_id, created_at, kind, goals, code_expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)')
          .bind(id, code, clip(b.name, 40) || 'Phòng', clip(b.stake, 80), user.id, now, kind, goals.length ? JSON.stringify(goals) : null, now + CODE_TTL),
        env.DB.prepare('INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4)')
          .bind(id, user.id, displayOf(user, b), now),
      ]);
      return { id, code, codeExpiresAt: now + CODE_TTL };
    } catch (e) { if (!String(e.message).includes('UNIQUE')) throw e; }
  }
  throw new HttpError(500, 'code_collision');
}

/** Ghi một lần đoán sai mã. Cửa sổ 1 giờ tính từ lần sai đầu; tới 10 → khoá 1 giờ. Một câu upsert, chỉ chạy khi sai. */
async function joinFailed(env, userId, now) {
  await env.DB.prepare(`INSERT INTO join_fail (user_id, count, first_at, locked_until) VALUES (?1, 1, ?2, 0)
    ON CONFLICT (user_id) DO UPDATE SET
      count = CASE WHEN join_fail.first_at < ?2 - ?4 THEN 1 ELSE join_fail.count + 1 END,
      first_at = CASE WHEN join_fail.first_at < ?2 - ?4 THEN ?2 ELSE join_fail.first_at END,
      locked_until = CASE WHEN join_fail.first_at >= ?2 - ?4 AND join_fail.count + 1 >= ?3 THEN ?2 + ?4 ELSE join_fail.locked_until END`)
    .bind(userId, now, JOIN_FAIL_MAX, JOIN_LOCK_MS).run();
}

/** POST /rooms/join { code, displayName } */
export async function joinRoom(req, env, user) {
  const b = await readJson(req);
  const now = Date.now();
  const lock = await env.DB.prepare('SELECT locked_until FROM join_fail WHERE user_id = ?1').bind(user.id).first();
  if (lock && lock.locked_until > now) {
    throw new HttpError(429, 'join_locked', { 'Retry-After': String(Math.ceil((lock.locked_until - now) / 1000)) });
  }
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const room = code.length === 6 ? await env.DB.prepare('SELECT id, code_expires_at FROM rooms WHERE code = ?1').bind(code).first() : null;
  const already = room && await env.DB.prepare('SELECT 1 FROM room_members WHERE room_id = ?1 AND user_id = ?2').bind(room.id, user.id).first();
  if (already) return { id: room.id };
  // Mã sai và mã hết hạn đều tính là một lần đoán sai (người dò không được biết mã cũ từng có thật hay không qua số lần thử).
  if (!room) { await joinFailed(env, user.id, now); throw new HttpError(404, 'no_room'); }
  if (room.code_expires_at && room.code_expires_at < now) { await joinFailed(env, user.id, now); throw new HttpError(410, 'code_expired'); }
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_members WHERE room_id = ?1').bind(room.id).first();
  if (count.n >= MAX_MEMBERS) throw new HttpError(409, 'room_full');
  await assertRoomQuota(env, user.id);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(room.id, user.id, displayOf(user, b), now),
    // Có người mới vào = phòng sống: đánh thức nếu đang ngủ, ghi nhận số người lớn nhất từng có
    env.DB.prepare(`UPDATE rooms SET state = 'active', kept_at = ?2,
        peak_members = MAX(peak_members, (SELECT COUNT(*) FROM room_members WHERE room_id = ?1)) WHERE id = ?1`).bind(room.id, now),
  ]);
  return { id: room.id };
}

/** POST /rooms/:id/code — chủ phòng đổi mã mời (mã cũ chết ngay), hạn mới 30 ngày. */
export async function rotateCode(env, user, roomId) {
  const m = await membership(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  assertActive(m);
  const exp = Date.now() + CODE_TTL;
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    try {
      await env.DB.prepare('UPDATE rooms SET code = ?2, code_expires_at = ?3 WHERE id = ?1').bind(roomId, code, exp).run();
      return { code, codeExpiresAt: exp };
    } catch (e) { if (!String(e.message).includes('UNIQUE')) throw e; }
  }
  throw new HttpError(500, 'code_collision');
}

/** PATCH /rooms/:id { name?, stake?, goals? } — chủ phòng đặt dòng kèo · sửa mục tiêu và nhánh (đề v13 §2.2, chỉ Phòng Lửa). */
export async function updateRoom(req, env, user, roomId) {
  const m = await membership(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  assertActive(m);
  const b = await readJson(req);
  let goals = null;
  if (Array.isArray(b.goals)) {
    const r = await env.DB.prepare('SELECT kind, goals FROM rooms WHERE id = ?1').bind(roomId).first();
    if (r?.kind !== 'cay') throw new HttpError(400, 'no_goals');
    const g = cleanGoals(b.goals, r.goals);
    goals = g.length ? JSON.stringify(g) : null;
  }
  await env.DB.prepare('UPDATE rooms SET name = COALESCE(?2, name), stake = COALESCE(?3, stake), goals = COALESCE(?4, goals) WHERE id = ?1')
    .bind(roomId, typeof b.name === 'string' ? clip(b.name, 40) || 'Phòng' : null, typeof b.stake === 'string' ? clip(b.stake, 80) : null, goals).run();
  return { ok: true };
}

/** PATCH /rooms/:id/me { displayName?, acceptKnock?, showHabits?, habitNames?, showPresence?, hideTasks? } */
export async function updateMe(req, env, user, roomId) {
  await membership(env, roomId, user.id);
  const b = await readJson(req);
  const names = Array.isArray(b.habitNames) ? b.habitNames.slice(0, 5).map((s) => clip(String(s), 40)).filter(Boolean) : null;
  await env.DB.prepare(`UPDATE room_members SET
      display_name = COALESCE(?3, display_name),
      accept_knock = COALESCE(?4, accept_knock),
      show_habits  = COALESCE(?5, show_habits),
      show_presence = COALESCE(?7, show_presence),
      hide_tasks   = COALESCE(?8, hide_tasks),
      habit_names  = CASE WHEN COALESCE(?5, show_habits) = 1 THEN COALESCE(?6, habit_names) ELSE NULL END
    WHERE room_id = ?1 AND user_id = ?2`).bind(
    roomId, user.id,
    typeof b.displayName === 'string' ? clip(b.displayName, 40) || null : null,
    typeof b.acceptKnock === 'boolean' ? (b.acceptKnock ? 1 : 0) : null,
    typeof b.showHabits === 'boolean' ? (b.showHabits ? 1 : 0) : null,
    names ? JSON.stringify(names) : null,
    typeof b.showPresence === 'boolean' ? (b.showPresence ? 1 : 0) : null,
    typeof b.hideTasks === 'boolean' ? (b.hideTasks ? 1 : 0) : null,
  ).run();
  return { ok: true };
}

/** DELETE /rooms/:id/me — rời phòng. Chủ rời → chuyển chủ cho người vào sớm nhất; hết người → xoá phòng. */
export async function leaveRoom(env, user, roomId) {
  await membership(env, roomId, user.id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM room_members WHERE room_id = ?1 AND user_id = ?2').bind(roomId, user.id),
    env.DB.prepare('DELETE FROM room_day WHERE room_id = ?1 AND user_id = ?2').bind(roomId, user.id),
    env.DB.prepare('DELETE FROM room_day_facet WHERE room_id = ?1 AND user_id = ?2').bind(roomId, user.id),
    // Rời phòng là xoá sạch dòng của mình (§7.4): tiến độ việc giao của mình trong phòng này
    env.DB.prepare('DELETE FROM room_task_state WHERE user_id = ?2 AND task_id IN (SELECT id FROM room_task WHERE room_id = ?1)').bind(roomId, user.id),
    env.DB.prepare(`UPDATE rooms SET owner_id = COALESCE((SELECT user_id FROM room_members WHERE room_id = ?1 ORDER BY joined_at LIMIT 1), owner_id)
      WHERE id = ?1 AND owner_id = ?2`).bind(roomId, user.id),
    env.DB.prepare('DELETE FROM room_task_state WHERE task_id IN (SELECT id FROM room_task WHERE room_id = ?1) AND NOT EXISTS (SELECT 1 FROM room_members WHERE room_id = ?1)').bind(roomId),
    env.DB.prepare('DELETE FROM room_task WHERE room_id = ?1 AND NOT EXISTS (SELECT 1 FROM room_members WHERE room_id = ?1)').bind(roomId),
    env.DB.prepare('DELETE FROM rooms WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM room_members WHERE room_id = ?1)').bind(roomId),
  ]);
  return { ok: true };
}

/** POST /rooms/:id/keep — "Giữ phòng" (dải ngày 45/55) hoặc đánh thức phòng đang ngủ: đặt lại đồng hồ 60 ngày. Ai trong phòng cũng bấm được. */
export async function keepRoom(env, user, roomId) {
  await membership(env, roomId, user.id);
  await env.DB.prepare(`UPDATE rooms SET state = 'active', kept_at = ?2 WHERE id = ?1`).bind(roomId, Date.now()).run();
  return { ok: true };
}

/** DELETE /rooms/:id — chủ phòng xoá phòng. */
export async function deleteRoom(env, user, roomId) {
  const m = await membership(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM room_members WHERE room_id = ?1').bind(roomId),
    env.DB.prepare('DELETE FROM knocks WHERE room_id = ?1').bind(roomId),
    env.DB.prepare('DELETE FROM room_day WHERE room_id = ?1').bind(roomId),
    env.DB.prepare('DELETE FROM room_day_facet WHERE room_id = ?1').bind(roomId),
    env.DB.prepare('DELETE FROM room_task_state WHERE task_id IN (SELECT id FROM room_task WHERE room_id = ?1)').bind(roomId),
    env.DB.prepare('DELETE FROM room_task WHERE room_id = ?1').bind(roomId),
    env.DB.prepare('DELETE FROM rooms WHERE id = ?1').bind(roomId),
  ]);
  return { ok: true };
}

/* ---------- Chấm tuần ----------
   Phòng Nếp: điểm = ngày tròn nếp (không tính ngày vá bằng ngày đệm, dữ liệu nhập) → ngày sạch → chuỗi dài nhất trong tuần.
   Phòng Cày: điểm = phút (đã lọc + áp trần ở client) → số ngày có ít nhất một phiên → ngày tròn nếp.
   Ba bậc thì hoà thật thành hiếm; hoà thật → "Giữ lửa" cho cả hai. Không bao giờ "bét / thua". */
function scoreRow(kind, days, mins, dates, today) {
  const cells = [];
  let tron = 0, clean = 0, run = 0, longest = 0, broke = false, grit = 0, pausedToday = false;
  let minutes = 0, sessionDays = 0, unmapped = false;
  for (const date of dates) {
    const d = days.get(date);
    const m = mins.get(date);
    if (date > today) { cells.push('future'); continue; }
    if (date === today && d?.paused) pausedToday = true;
    const counts = !!(d && d.tron && !d.patched && !d.imported);
    if (counts) { tron++; run++; longest = Math.max(longest, run); if (broke) grit++; } else { run = 0; if (!d?.paused && date < today) broke = true; }
    if (counts && d.full) clean++; // ngày sạch: tròn nếp mà không nếp nào phải làm gọn
    if (m) {
      if (m.minutes == null) unmapped = true;
      else { minutes += m.minutes; if (m.sessions > 0) sessionDays++; }
    }
    // Phòng Cày: ô sáng khi hôm đó có phút được tính. Phòng Nếp: ô sáng khi tròn nếp. Tạm gác = ô trống, không lộ lý do.
    cells.push(kind === 'cay' ? (m && m.minutes > 0 ? 'tron' : 'none') : (counts ? 'tron' : 'none'));
  }
  if (kind === 'cay') {
    const score = unmapped ? null : minutes;
    return { cells, score, tuple: [score ?? -1, sessionDays, tron], pausedToday, grit: 0, steadyKey: score ?? -1, keepOk: sessionDays >= STEADY_MIN };
  }
  return { cells, score: tron, tuple: [tron, clean, longest], pausedToday, grit: broke ? grit : 0, steadyKey: tron, keepOk: tron >= STEADY_MIN };
}
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i]; return 0; };

function stamps(rows) {
  const out = new Map(rows.map((r) => [r.userId, []]));
  if (rows.length === 2) {
    const [a, b] = rows;
    const c = cmp(a.tuple, b.tuple);
    if (c === 0) { if (a.steadyKey > 0) { out.get(a.userId).push('keep'); out.get(b.userId).push('keep'); } }
    else out.get((c < 0 ? a : b).userId).push('stake');
  } else if (rows.length >= 3) {
    const max = Math.max(...rows.map((r) => r.steadyKey));
    if (max > 0) rows.filter((r) => r.steadyKey === max).forEach((r) => out.get(r.userId).push('steady'));
    const g = Math.max(...rows.map((r) => r.grit));
    if (g > 0) rows.filter((r) => r.grit === g).forEach((r) => out.get(r.userId).push('grit'));
    if (rows.every((r) => r.keepOk)) rows.forEach((r) => out.get(r.userId).push('keep'));
  }
  return out;
}

/** GET /rooms?week=YYYY-MM-DD → mọi phòng của tôi + tuần đang xem + lượt gõ bàn gửi tới tôi hôm nay. */
export async function listRooms(url, env, user) {
  const today = localDayKey(Date.now(), user.tz);
  const weekParam = url.searchParams.get('week');
  const from = weekStartMon(isDayKey(weekParam) ? weekParam : today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const to = dates[6];
  const final = today > addDays(to, BACKFILL_DAYS); // chốt thật khi Chủ Nhật đã khoá sổ

  const all = (await env.DB.prepare(`SELECT r.* FROM rooms r JOIN room_members m ON m.room_id = r.id WHERE m.user_id = ?1 ORDER BY m.joined_at`)
    .bind(user.id).all()).results;
  // Phòng đang ngủ: ẩn khỏi danh sách, chỉ trả tên để một chạm đánh thức (§1.1)
  const dormant = all.filter((r) => r.state === 'dormant').map((r) => ({ id: r.id, name: r.name, kind: r.kind === 'cay' ? 'cay' : 'nep' }));
  const rooms = all.filter((r) => r.state !== 'dormant');
  if (!rooms.length) return { rooms: [], dormant, knocks: [], today, week: { from, to, dates, final } };
  const ids = JSON.stringify(rooms.map((r) => r.id));
  const nowAct = Date.now();
  const lastAt = new Map((await env.DB.prepare(ACTIVITY_SQL).bind(ids).all()).results.map((x) => [x.id, x.last_at]));
  const tasksBy = await tasksForRooms(env, user, rooms);
  const members = (await env.DB.prepare(`SELECT room_id, user_id, display_name, joined_at, accept_knock, show_habits, habit_names, show_presence, hide_tasks
    FROM room_members WHERE room_id IN (SELECT value FROM json_each(?1)) ORDER BY joined_at`).bind(ids).all()).results;
  const minRows = (await env.DB.prepare(`SELECT room_id, user_id, date, minutes, sessions FROM room_day
    WHERE room_id IN (SELECT value FROM json_each(?1)) AND date BETWEEN ?2 AND ?3`).bind(ids, from, to).all()).results;
  // Đề v13 §3.1: tổng phút theo nhánh của CẢ phòng tuần này — chỉ chỉ số nhánh, không tên việc, không chia theo người
  const facetRows = (await env.DB.prepare(`SELECT room_id, goal_idx, facet_idx, SUM(minutes) AS m FROM room_day_facet
    WHERE room_id IN (SELECT value FROM json_each(?1)) AND date BETWEEN ?2 AND ?3 GROUP BY room_id, goal_idx, facet_idx`).bind(ids, from, to).all()).results;
  const facetMin = new Map(facetRows.map((x) => [`${x.room_id}|${x.goal_idx}|${x.facet_idx}`, x.m || 0]));
  const userIds = [...new Set(members.map((m) => m.user_id))];
  const dayRows = (await env.DB.prepare(`SELECT user_id, date, tron, patched, imported, paused, full FROM room_days
    WHERE user_id IN (SELECT value FROM json_each(?1)) AND date BETWEEN ?2 AND ?3`)
    .bind(JSON.stringify(userIds), from, to < today ? to : today).all()).results;
  const nowMs = Date.now();
  const atDesk = new Set((await env.DB.prepare(`SELECT user_id FROM presence WHERE until > ?2 AND user_id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(userIds), nowMs).all()).results.map((r) => r.user_id));
  const knockedToday = await env.DB.prepare('SELECT to_id FROM knocks WHERE from_id = ?1 AND date = ?2').bind(user.id, today).first();
  const knocks = (await env.DB.prepare(`SELECT k.from_id, k.room_id, m.display_name FROM knocks k
    JOIN room_members m ON m.room_id = k.room_id AND m.user_id = k.from_id
    WHERE k.to_id = ?1 AND k.date = ?2 AND k.seen = 0`).bind(user.id, today).all()).results;

  const midOf = await memberIds(members.map((m) => [m.room_id, m.user_id]));
  const daysByUser = new Map();
  for (const d of dayRows) {
    if (!daysByUser.has(d.user_id)) daysByUser.set(d.user_id, new Map());
    daysByUser.get(d.user_id).set(d.date, d);
  }
  const minsByRoomUser = new Map();
  for (const m of minRows) {
    const k = `${m.room_id}|${m.user_id}`;
    if (!minsByRoomUser.has(k)) minsByRoomUser.set(k, new Map());
    minsByRoomUser.get(k).set(m.date, m);
  }
  const outRooms = rooms.map((r) => {
    const kind = r.kind === 'cay' ? 'cay' : 'nep';
    const ms = members.filter((m) => m.room_id === r.id);
    const rows = ms.map((m) => ({ userId: m.user_id, ...scoreRow(kind, daysByUser.get(m.user_id) || new Map(), minsByRoomUser.get(`${r.id}|${m.user_id}`) || new Map(), dates, today), m }));
    const st = stamps(rows);
    // Xếp hạng theo thang phân định; hoà thật thì chung hạng. Không bao giờ có chữ "bét / thua".
    const sorted = [...rows].sort((a, b) => cmp(a.tuple, b.tuple) || a.m.joined_at - b.m.joined_at);
    let rank = 0, last = null;
    sorted.forEach((x, i) => { const key = x.tuple.join('|'); if (key !== last) { rank = i + 1; last = key; } x.rank = rank; });
    return {
      id: r.id, code: r.code, codeExpiresAt: r.code_expires_at || null, name: r.name, stake: r.stake || '', owner: r.owner_id === user.id,
      // goals: chỉ tên (giữ cho bản app cũ chưa cập nhật) · goalSets: dạng mới có nhánh + phút theo nhánh tuần đang xem
      kind, goals: asGoals(r.goals).map((g) => g.name),
      goalSets: kind === 'cay' ? asGoals(r.goals).map((g, gi) => ({ name: g.name, facets: g.facets, facetMin: g.facets.map((_, fi) => facetMin.get(`${r.id}|${gi}|${fi}`) || 0) })) : [],
      idleDays: Math.max(0, Math.floor((nowAct - (lastAt.get(r.id) || r.created_at || nowAct)) / DAY_MS)),
      dormantAfter: DORMANT_DAYS,
      tasks: tasksBy.get(r.id) || [],
      members: sorted.map((x) => ({
        me: x.userId === user.id,
        id: x.userId === user.id ? 'me' : midOf.get(r.id).get(x.userId),
        name: x.m.display_name,
        rank: x.rank,
        score: x.score,
        cells: x.cells,
        stamps: st.get(x.userId),
        habits: x.m.show_habits ? JSON.parse(x.m.habit_names || '[]') : null,
        atDesk: x.m.show_presence === 1 && atDesk.has(x.userId),
        canKnock: x.userId !== user.id && x.m.accept_knock === 1 && !x.pausedToday && !knockedToday,
        settings: x.userId === user.id ? { acceptKnock: !!x.m.accept_knock, showHabits: !!x.m.show_habits, showPresence: !!x.m.show_presence, hideTasks: !!x.m.hide_tasks } : undefined,
      })),
    };
  });
  return { rooms: outRooms, dormant, knocks: knocks.map((k) => ({ name: k.display_name, roomId: k.room_id })), today, week: { from, to, dates, final }, knockedToday: !!knockedToday };
}

/** POST /rooms/:id/knock { to } — 1 lần / ngày; người nhận phải tự bật; không gõ người đang Tạm gác. */
export async function knock(req, env, user, roomId) {
  const me = await membership(env, roomId, user.id);
  assertActive(me);
  const b = await readJson(req);
  const target = await env.DB.prepare(`SELECT m.user_id, m.accept_knock, u.tz, u.locale FROM room_members m JOIN users u ON u.id = m.user_id
    WHERE m.room_id = ?1 AND m.user_id = ?2`).bind(roomId, (await resolveMember(env, roomId, String(b.to || ''))) || '').first();
  if (!target || target.user_id === user.id || target.accept_knock !== 1) throw new HttpError(403, 'cannot_knock');
  const theirToday = localDayKey(Date.now(), target.tz);
  const paused = await env.DB.prepare('SELECT paused FROM room_days WHERE user_id = ?1 AND date = ?2').bind(target.user_id, theirToday).first();
  if (paused?.paused) throw new HttpError(403, 'cannot_knock'); // không nói lý do
  const today = localDayKey(Date.now(), user.tz);
  const r = await env.DB.prepare('INSERT OR IGNORE INTO knocks (from_id, date, room_id, to_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(user.id, today, roomId, target.user_id, Date.now()).run();
  if (!r.meta.changes) throw new HttpError(429, 'knocked_today');
  const tx = TEXT[target.locale === 'en' ? 'en' : 'vi'];
  await pushToUser(target.user_id, { ...tx.knock(me.display_name, theirToday), tag: 'knock' }, env).catch(() => null);
  return { ok: true };
}

/** POST /knocks/seen */
export async function knocksSeen(env, user) {
  const today = localDayKey(Date.now(), user.tz);
  await env.DB.prepare('UPDATE knocks SET seen = 1 WHERE to_id = ?1 AND date = ?2').bind(user.id, today).run();
  return { ok: true };
}

/** POST /presence { minutes } — "đang ngồi học": ghi MỘT lần lúc bắt đầu phiên (until = bây giờ + thời lượng). */
export async function presenceStart(req, env, user) {
  const b = await readJson(req);
  const min = Math.max(1, Math.min(240, Number(b.minutes) || 25));
  await env.DB.prepare('INSERT INTO presence (user_id, until) VALUES (?1, ?2) ON CONFLICT(user_id) DO UPDATE SET until = excluded.until')
    .bind(user.id, Date.now() + min * 60000).run();
  return { ok: true };
}
/** DELETE /presence — ghi lần thứ hai lúc kết thúc phiên. Không heartbeat. */
export async function presenceEnd(env, user) {
  await env.DB.prepare('DELETE FROM presence WHERE user_id = ?1').bind(user.id).run();
  return { ok: true };
}

const LONELY_SQL = `SELECT r.id FROM rooms r WHERE r.peak_members <= 1 AND r.created_at < ?1 AND COALESCE(r.kept_at, 0) < ?1
      AND (SELECT COUNT(*) FROM room_members m WHERE m.room_id = r.id) <= 1
      AND NOT EXISTS (SELECT 1 FROM room_day d WHERE d.room_id = r.id)
      AND NOT EXISTS (SELECT 1 FROM room_task t WHERE t.room_id = r.id)
    UNION SELECT r.id FROM rooms r WHERE NOT EXISTS (SELECT 1 FROM room_members m WHERE m.room_id = r.id)`;
// Câu hoàn chỉnh dựng MỘT lần lúc nạp module từ hằng — không có giá trị người dùng nào trong chuỗi (chốt check-sql)
const DORMANT_SQL = `UPDATE rooms SET state = 'dormant' WHERE state = 'active'
      AND id IN (SELECT id FROM (${ACTIVITY_SQL}) WHERE last_at < ?2)`;
const LONELY_DELETES = [
  `DELETE FROM room_day_facet WHERE room_id IN (${LONELY_SQL})`,
  `DELETE FROM room_task_state WHERE task_id IN (SELECT id FROM room_task WHERE room_id IN (${LONELY_SQL}))`,
  `DELETE FROM room_task WHERE room_id IN (${LONELY_SQL})`,
  `DELETE FROM knocks WHERE room_id IN (${LONELY_SQL})`,
  `DELETE FROM room_members WHERE room_id IN (${LONELY_SQL})`,
  `DELETE FROM rooms WHERE id IN (${LONELY_SQL})`,
];

/** Cron tuần (một tuần một lần, đề v11 §7.5):
 *  · giữ 8 tuần: room_day / room_days / việc giao + tiến độ việc giao · presence hết hạn
 *  · 60 ngày im → ngủ (KHÔNG xoá) · tạo rồi chưa ai từng vào → xoá sau 14 ngày · phòng 0 người → xoá (rời phòng đã xoá ngay, đây là lưới an toàn). */
export async function cleanupRooms(env, now = Date.now()) {
  const cutoff = new Date(now - 56 * DAY_MS).toISOString().slice(0, 10);
  const keepMs = now - 56 * DAY_MS;
  const lonelyCut = now - LONELY_DAYS * DAY_MS;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM room_day WHERE date < ?1').bind(cutoff),
    env.DB.prepare('DELETE FROM room_day_facet WHERE date < ?1 OR room_id NOT IN (SELECT id FROM rooms)').bind(cutoff),
    env.DB.prepare('DELETE FROM room_days WHERE date < ?1').bind(cutoff),
    env.DB.prepare('DELETE FROM presence WHERE until < ?1').bind(now),
    // Dữ liệu hết việc thì không giữ: phiên đăng nhập quá hạn, lượt gõ bàn cũ, bộ đếm dò mã đã hết khoá
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?1').bind(now),
    env.DB.prepare('DELETE FROM knocks WHERE date < ?1').bind(cutoff),
    env.DB.prepare('DELETE FROM join_fail WHERE first_at < ?1 AND locked_until < ?2').bind(now - DAY_MS, now),
    // Việc giao: giữ 8 tuần kể từ lần chạm cuối (của chủ phòng hoặc của ai đó làm nó)
    env.DB.prepare(`DELETE FROM room_task WHERE updated_at < ?1
      AND NOT EXISTS (SELECT 1 FROM room_task_state s WHERE s.task_id = room_task.id AND s.updated_at >= ?1)
      AND NOT EXISTS (SELECT 1 FROM room_task c WHERE c.parent_id = room_task.id AND c.updated_at >= ?1)`).bind(keepMs),
    env.DB.prepare('DELETE FROM room_task_state WHERE updated_at < ?1 OR task_id NOT IN (SELECT id FROM room_task)').bind(keepMs),
    // Chuyển sang ngủ
    env.DB.prepare(DORMANT_SQL).bind(null, now - DORMANT_DAYS * DAY_MS),
    // Xoá thật: chỉ hai trường hợp tự động (trường hợp ba là chủ phòng bấm xoá)
    ...LONELY_DELETES.map((q) => env.DB.prepare(q).bind(lonelyCut)),
  ]);
}
