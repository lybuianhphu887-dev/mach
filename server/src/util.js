// util.js — tiện ích dùng chung cho Worker.

export class HttpError extends Error {
  constructor(status, code, headers = {}) { super(code); this.status = status; this.code = code; this.headers = headers; }
}

export const json = (data, status = 200, headers = {}) =>
  // no-store: câu trả lời nào cũng là sổ của một người → không trình duyệt, không trạm trung gian nào được giữ lại
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });

export const b64u = {
  enc(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  },
  encStr(str) { return b64u.enc(new TextEncoder().encode(str)); },
  decStr(str) { return new TextDecoder().decode(b64u.dec(str)); },
};

export async function sha256hex(str) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Mã của một người TRONG một phòng. Bạn cùng phòng chỉ thấy mã này, không bao giờ thấy id tài khoản Google; khác phòng là khác mã. */
export const memberId = async (roomId, userId) => (await sha256hex(`${roomId}|${userId}`)).slice(0, 20);
/** Nhiều mã một lượt: [[phòng, người], …] → Map(phòng → Map(người → mã)). Mỗi người chỉ băm MỘT lần:
 *  lớp đông có hàng nghìn dòng tiến độ, băm theo từng dòng thì một lượt mở Phòng vượt trần 10 ms CPU của gói miễn phí. */
export async function memberIds(pairs) {
  const out = new Map();
  for (const [roomId, userId] of pairs) {
    if (!out.has(roomId)) out.set(roomId, new Map());
    out.get(roomId).set(userId, null);
  }
  await Promise.all([...out].flatMap(([roomId, m]) => [...m.keys()].map(async (userId) => { m.set(userId, await memberId(roomId, userId)); })));
  return out;
}

/** Id thật của người mang mã `ref` trong phòng này (null = không có). Nhận cả id cũ: bản app chưa cập nhật còn giữ danh sách kiểu cũ. */
export async function resolveMember(env, roomId, ref) {
  const rows = (await env.DB.prepare('SELECT user_id FROM room_members WHERE room_id = ?1').bind(roomId).all()).results;
  for (const r of rows) if (r.user_id === ref || (await memberId(roomId, r.user_id)) === ref) return r.user_id;
  return null;
}

export function randomToken(bytes = 32) {
  return b64u.enc(crypto.getRandomValues(new Uint8Array(bytes)));
}

export const DAY_BOUNDARY_HOUR = 4; // giống constants.js của app: 3:59 vẫn là hôm qua
export const BACKFILL_DAYS = 2;

export function safeTz(tz) {
  try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return tz; } catch { return 'Asia/Ho_Chi_Minh'; }
}
/** Dựng một bộ định dạng Intl tốn ~40 µs, dùng nó chỉ ~1 µs. Một lượt đồng bộ hỏi "ngày nào" tới 300 lần, gói free chỉ có 10 ms CPU → mỗi múi giờ dựng một lần. */
const clocks = new Map();
function clockOf(tz) {
  let c = clocks.get(tz);
  if (!c) {
    const timeZone = safeTz(tz);
    c = { day: new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }), time: new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) };
    if (clocks.size > 100) clocks.clear(); // múi giờ do máy khách gửi lên: đừng để bảng này phình mãi
    clocks.set(tz, c);
  }
  return c;
}

/** Ngày Nếp (YYYY-MM-DD) của thời điểm ms theo múi giờ tz, có giờ sang ngày. */
export const localDayKey = (ms, tz) => clockOf(tz).day.format(new Date(ms - DAY_BOUNDARY_HOUR * 3600000));

/** Phút trong ngày (giờ đồng hồ thật, không trừ giờ sang ngày) theo tz. */
export function localMinutes(ms, tz) {
  const [h, m] = clockOf(tz).time.format(new Date(ms)).split(':').map(Number);
  return h * 60 + m;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function weekStartMon(key) {
  const [y, m, d] = key.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = CN
  return addDays(key, -((wd + 6) % 7));
}

export const isDayKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** Chữ người dùng (đề v11 §4.3): chuẩn hoá NFC, bỏ ký tự điều khiển (kể cả xuống dòng), trim, cắt độ dài. */
const CTRL_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;
export const clip = (s, n) => (typeof s === 'string' ? s.normalize('NFC').replace(CTRL_RE, '').trim().slice(0, n) : '');

/** Đọc body JSON có trần (đề v11 §4.3): chặn theo content-length TRƯỚC khi đọc, rồi kiểm lại sau khi đọc (content-length nói dối được).
 *  Body rỗng / hỏng → {} (các route tự kiểm từng trường). */
export const MAX_BODY = 64 * 1024;
export async function readJson(req, max = MAX_BODY) {
  if (Number(req.headers.get('content-length') || 0) > max) throw new HttpError(413, 'too_large');
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, 'too_large');
  try { const v = JSON.parse(text || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}

/* ---------- Đề v13 §2.4 · Mục tiêu chung có nhánh ----------
   rooms.goals: string[] (cũ) hoặc { name, facets }[] (mới) — cùng sống, LUÔN đọc qua asGoals().
   Nhánh giữ vị trí cố định (xoá nhánh = để ô trống ""), vì phút theo nhánh lưu bằng chỉ số. */
export const GOAL_MAX = 2, FACET_MAX = 6, FACET_LEN = 24;
export function asGoals(g) {
  let a = g;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch { a = []; } }
  if (!Array.isArray(a)) return [];
  const out = [];
  for (const x of a.slice(0, GOAL_MAX)) {
    const goal = typeof x === 'string' ? { name: x, facets: [] }
      : { name: String(x?.name ?? ''), facets: Array.isArray(x?.facets) ? x.facets.slice(0, FACET_MAX).map((f) => String(f ?? '')) : [] };
    if (!goal.name) break; // không bao giờ dồn chỉ số mục tiêu
    out.push(goal);
  }
  return out;
}
/** Làm sạch mục tiêu gửi lên. prev = mục tiêu đang có: tên trống thì giữ tên cũ (không xoá được mục tiêu), chuỗi trần thì giữ nhánh cũ. */
export function cleanGoals(g, prev = []) {
  const old = asGoals(prev);
  const src = Array.isArray(g) ? g.slice(0, GOAL_MAX) : [];
  const out = [];
  for (let i = 0; i < Math.min(GOAL_MAX, Math.max(src.length, old.length)); i++) {
    const x = src[i], o = old[i];
    const name = clip(typeof x === 'string' ? x : x?.name, 40) || o?.name || '';
    if (!name) break;
    const raw = x && typeof x === 'object' && Array.isArray(x.facets) ? x.facets : (o?.facets || []);
    const facets = raw.slice(0, FACET_MAX).map((f) => clip(String(f ?? ''), FACET_LEN));
    while (facets.length && !facets[facets.length - 1]) facets.pop();
    out.push({ name, facets });
  }
  return out;
}
