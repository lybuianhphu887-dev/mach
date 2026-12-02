// rooms.js — C · Phòng đua bạn bè. Không có đua toàn cầu. 2–8 người, mã mời 6 ký tự.
// Không tính: ngày vá bằng ngày đệm, dữ liệu nhập từ file.
// Ngày Tạm gác: không tính điểm và KHÔNG lộ ra (bạn bè chỉ thấy ô trống).
// RANH GIỚI CỨNG (C6): file này chỉ đọc room_days / room_day / room_members / rooms / knocks / presence — không bao giờ đọc records.
// Đề v9.1 §9: hai thước chọn lúc tạo, không đổi được — Phòng Nếp (ngày tròn nếp 0–7) · Phòng Cày (phút tập trung, client đã lọc theo mục tiêu + áp trần).
// TƯỜNG LỬA §9.1: phòng không bao giờ chảy ngược vào sổ — không sinh điểm Độ Đỉnh, chuỗi, ngày đệm, mốc.
import { HttpError, localDayKey, addDays, weekStartMon, isDayKey, clip, BACKFILL_DAYS, randomToken } from './util.js';
import { pushToUser, TEXT } from './push.js';

const MAX_MEMBERS = 8;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const STEADY_MIN = 5; // Giữ lửa tập thể: ai cũng ≥ 5/7

function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return [...b].map((x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}

async function membership(env, roomId, userId) {
  const m = await env.DB.prepare('SELECT m.*, r.owner_id FROM room_members m JOIN rooms r ON r.id = m.room_id WHERE m.room_id = ?1 AND m.user_id = ?2')
    .bind(roomId, userId).first();
  if (!m) throw new HttpError(404, 'not_member');
  return m;
}

const displayOf = (user, b) => clip(b.displayName, 40) || clip((user.name || '').split(' ').slice(-1)[0], 40) || 'Bạn';

const cleanGoals = (g) => (Array.isArray(g) ? g.map((x) => clip(String(x), 40)).filter(Boolean).slice(0, 2) : []);

/** POST /rooms { name, stake, displayName, kind: 'nep'|'cay', goals?: string[] } */
export async function createRoom(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const kind = b.kind === 'cay' ? 'cay' : 'nep';
  const goals = kind === 'cay' ? cleanGoals(b.goals) : [];
  const id = randomToken(12);
  const now = Date.now();
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO rooms (id, code, name, stake, owner_id, created_at, kind, goals) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)')
          .bind(id, code, clip(b.name, 40) || 'Phòng', clip(b.stake, 80), user.id, now, kind, goals.length ? JSON.stringify(goals) : null),
        env.DB.prepare('INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4)')
          .bind(id, user.id, displayOf(user, b), now),
      ]);
      return { id, code };
    } catch (e) { if (!String(e.message).includes('UNIQUE')) throw e; }
  }
  throw new HttpError(500, 'code_collision');
}

/** POST /rooms/join { code, displayName } */
export async function joinRoom(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const room = await env.DB.prepare('SELECT id FROM rooms WHERE code = ?1').bind(code).first();
  if (!room) throw new HttpError(404, 'no_room');
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_members WHERE room_id = ?1').bind(room.id).first();
  const already = await env.DB.prepare('SELECT 1 FROM room_members WHERE room_id = ?1 AND user_id = ?2').bind(room.id, user.id).first();
  if (!already && count.n >= MAX_MEMBERS) throw new HttpError(409, 'room_full');
  if (!already) {
    await env.DB.prepare('INSERT INTO room_members (room_id, user_id, display_name, joined_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(room.id, user.id, displayOf(user, b), Date.now()).run();
  }
  return { id: room.id };
}

/** PATCH /rooms/:id { name?, stake? } — chủ phòng đặt dòng kèo. */
export async function updateRoom(req, env, user, roomId) {
  const m = await membership(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  const b = await req.json().catch(() => ({}));
  await env.DB.prepare('UPDATE rooms SET name = COALESCE(?2, name), stake = COALESCE(?3, stake) WHERE id = ?1')
    .bind(roomId, typeof b.name === 'string' ? clip(b.name, 40) || 'Phòng' : null, typeof b.stake === 'string' ? clip(b.stake, 80) : null).run();
  return { ok: true };
}

/** PATCH /rooms/:id/me { displayName?, acceptKnock?, showHabits?, habitNames? } */
export async function updateMe(req, env, user, roomId) {
  await membership(env, roomId, user.id);
  const b = await req.json().catch(() => ({}));
  const names = Array.isArray(b.habitNames) ? b.habitNames.slice(0, 5).map((s) => clip(String(s), 40)).filter(Boolean) : null;
  await env.DB.prepare(`UPDATE room_members SET
      display_name = COALESCE(?3, display_name),
      accept_knock = COALESCE(?4, accept_knock),
      show_habits  = COALESCE(?5, show_habits),
      show_presence = COALESCE(?7, show_presence),
      habit_names  = CASE WHEN COALESCE(?5, show_habits) = 1 THEN COALESCE(?6, habit_names) ELSE NULL END
    WHERE room_id = ?1 AND user_id = ?2`).bind(
    roomId, user.id,
    typeof b.displayName === 'string' ? clip(b.displayName, 40) || null : null,
    typeof b.acceptKnock === 'boolean' ? (b.acceptKnock ? 1 : 0) : null,
    typeof b.showHabits === 'boolean' ? (b.showHabits ? 1 : 0) : null,
    names ? JSON.stringify(names) : null,
    typeof b.showPresence === 'boolean' ? (b.showPresence ? 1 : 0) : null,
  ).run();
  return { ok: true };
}

/** DELETE /rooms/:id/me — rời phòng. Chủ rời → chuyển chủ cho người vào sớm nhất; hết người → xoá phòng. */
export async function leaveRoom(env, user, roomId) {
  await membership(env, roomId, user.id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM room_members WHERE room_id = ?1 AND user_id = ?2').bind(roomId, user.id),
    env.DB.prepare('DELETE FROM room_day WHERE room_id = ?1 AND user_id = ?2').bind(roomId, user.id),
    env.DB.prepare(`UPDATE rooms SET owner_id = COALESCE((SELECT user_id FROM room_members WHERE room_id = ?1 ORDER BY joined_at LIMIT 1), owner_id)
      WHERE id = ?1 AND owner_id = ?2`).bind(roomId, user.id),
    env.DB.prepare('DELETE FROM rooms WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM room_members WHERE room_id = ?1)').bind(roomId),
  ]);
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

  const rooms = (await env.DB.prepare(`SELECT r.* FROM rooms r JOIN room_members m ON m.room_id = r.id WHERE m.user_id = ?1 ORDER BY m.joined_at`)
    .bind(user.id).all()).results;
  if (!rooms.length) return { rooms: [], knocks: [], today, week: { from, to, dates, final } };
  const ids = JSON.stringify(rooms.map((r) => r.id));
  const members = (await env.DB.prepare(`SELECT room_id, user_id, display_name, joined_at, accept_knock, show_habits, habit_names, show_presence
    FROM room_members WHERE room_id IN (SELECT value FROM json_each(?1)) ORDER BY joined_at`).bind(ids).all()).results;
  const minRows = (await env.DB.prepare(`SELECT room_id, user_id, date, minutes, sessions FROM room_day
    WHERE room_id IN (SELECT value FROM json_each(?1)) AND date BETWEEN ?2 AND ?3`).bind(ids, from, to).all()).results;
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
      id: r.id, code: r.code, name: r.name, stake: r.stake || '', owner: r.owner_id === user.id,
      kind, goals: r.goals ? JSON.parse(r.goals) : [],
      members: sorted.map((x) => ({
        me: x.userId === user.id,
        id: x.userId === user.id ? 'me' : x.userId,
        name: x.m.display_name,
        rank: x.rank,
        score: x.score,
        cells: x.cells,
        stamps: st.get(x.userId),
        habits: x.m.show_habits ? JSON.parse(x.m.habit_names || '[]') : null,
        atDesk: x.m.show_presence === 1 && atDesk.has(x.userId),
        canKnock: x.userId !== user.id && x.m.accept_knock === 1 && !x.pausedToday && !knockedToday,
        settings: x.userId === user.id ? { acceptKnock: !!x.m.accept_knock, showHabits: !!x.m.show_habits, showPresence: !!x.m.show_presence } : undefined,
      })),
    };
  });
  return { rooms: outRooms, knocks: knocks.map((k) => ({ name: k.display_name, roomId: k.room_id })), today, week: { from, to, dates, final }, knockedToday: !!knockedToday };
}

/** POST /rooms/:id/knock { to } — 1 lần / ngày; người nhận phải tự bật; không gõ người đang Tạm gác. */
export async function knock(req, env, user, roomId) {
  const me = await membership(env, roomId, user.id);
  const b = await req.json().catch(() => ({}));
  const target = await env.DB.prepare(`SELECT m.user_id, m.accept_knock, u.tz, u.locale FROM room_members m JOIN users u ON u.id = m.user_id
    WHERE m.room_id = ?1 AND m.user_id = ?2`).bind(roomId, String(b.to || '')).first();
  if (!target || target.user_id === user.id || target.accept_knock !== 1) throw new HttpError(403, 'cannot_knock');
  const theirToday = localDayKey(Date.now(), target.tz);
  const paused = await env.DB.prepare('SELECT paused FROM room_days WHERE user_id = ?1 AND date = ?2').bind(target.user_id, theirToday).first();
  if (paused?.paused) throw new HttpError(403, 'cannot_knock'); // không nói lý do
  const today = localDayKey(Date.now(), user.tz);
  const r = await env.DB.prepare('INSERT OR IGNORE INTO knocks (from_id, date, room_id, to_id, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(user.id, today, roomId, target.user_id, Date.now()).run();
  if (!r.meta.changes) throw new HttpError(429, 'knocked_today');
  const tx = TEXT[target.locale === 'en' ? 'en' : 'vi'];
  await pushToUser(target.user_id, { ...tx.knock(me.display_name), tag: 'knock' }, env).catch(() => 0);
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
  const b = await req.json().catch(() => ({}));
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

/** Cron tuần: room_day / room_days chỉ giữ 8 tuần gần nhất; presence hết hạn thì xoá. */
export async function cleanupRooms(env) {
  const cutoff = new Date(Date.now() - 56 * 86400000).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM room_day WHERE date < ?1').bind(cutoff),
    env.DB.prepare('DELETE FROM room_days WHERE date < ?1').bind(cutoff),
    env.DB.prepare('DELETE FROM presence WHERE until < ?1').bind(Date.now()),
  ]);
}
