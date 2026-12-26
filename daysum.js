// daysum.js — tóm tắt ngày gửi lên server (chỉ cờ, không tên, không ghi chú, không điểm Độ Đỉnh).
// · days   → phòng đua (C): { date, tron, patched, imported, paused } cho 21 ngày gần nhất
// · remind → nhắc buổi tối (D): { date, left } cho hôm nay + 7 ngày tới
// · roomDays → Phòng Lửa (đề v9.1 §9.4): { roomId, date, minutes|null, sessions } — lọc theo mục tiêu + áp trần NGAY TRÊN MÁY.
// · roomFacets → phút theo nhánh (đề v13 §2.5): { roomId, date, g, f, minutes } — chỉ chỉ số nhánh, không tên việc.
//   Bản đồ trỏ nếp ↔ mục tiêu chỉ nằm trong localStorage, không bao giờ gửi đi. Server chỉ biết đếm.
import { goalNamesOf, goalSetsOf } from './ui/util.js';
import { store, activeHabits, logOf } from './store.js';
import { addDays, dayKey, dayRole } from './engine/dates.js';
import { BACKFILL_DAYS, ROOM_SESSION_CAP_MIN, ROOM_DAY_CAP_MIN } from './constants.js';

const ROOM_DAYS = 21;
const REMIND_AHEAD = 7;

export function daySummaries() {
  if (!store.data) return { days: [], remind: [] };
  const today = store.today;
  const hs = activeHabits();
  const days = [];
  let leftToday = 0;
  for (let i = ROOM_DAYS - 1; i >= 0; i--) {
    const k = addDays(today, -i);
    let expected = 0, done = 0, patched = false, imported = false, paused = false, late = false, mini = false;
    for (const h of hs) {
      const st = store.streaks.get(h.id)?.days[k]?.status;
      if (!st || st === 'before' || st === 'rest' || st === 'flex') continue; // không được kỳ vọng hôm đó
      if (st === 'paused') { paused = true; continue; }
      if (st === 'open' && h.schedule?.type === 'timesPerWeek') continue;     // N lần/tuần: hôm nay chưa bắt buộc
      expected++;
      if (st === 'done' || st === 'mini') {
        done++;
        if (st === 'mini') mini = true;
        const log = logOf(h.id, k);
        if (log?.importedAt) imported = true;
        // Điền bù quá hạn (sau khi ngày đã khoá sổ) không tính vào điểm đua
        if (log?.checkedAtUtc && dayKey(log.checkedAtUtc) > addDays(k, BACKFILL_DAYS)) late = true;
      }
      if (st === 'patched') patched = true;
    }
    if (k === today) leftToday = Math.max(0, expected - done);
    const tron = expected > 0 && done === expected && !late;
    days.push({ date: k, tron, full: tron && !mini, patched, imported, paused: expected === 0 && paused });
  }
  const remind = [{ date: today, left: leftToday }];
  for (let i = 1; i <= REMIND_AHEAD; i++) {
    const k = addDays(today, i);
    remind.push({ date: k, left: hs.filter((h) => dayRole(h, k, store.data.pauses) === 'expected').length });
  }
  return { days, remind };
}

/* ---------- Phòng: danh sách phòng (chỉ id, thước, mục tiêu) + bản đồ trỏ mục tiêu — cả hai chỉ ở máy này ---------- */
const LS_META = 'mach.rooms.meta';
const LS_GOALMAP = 'mach.rooms.goalMap';
const lsRead = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const lsWrite = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } };

/** Lưu lại thước + mục tiêu + nhánh từng phòng để lần đồng bộ sau tính phút mà không cần tải phòng (chỉ trên máy này). */
export function rememberRooms(rooms) {
  lsWrite(LS_META, (rooms || []).map((r) => ({ id: r.id, name: r.name || '', kind: r.kind, goals: goalNamesOf(r),
    sets: goalSetsOf(r).map((g) => ({ name: g.name, facets: g.facets })), presence: !!r.members?.find((m) => m.me)?.settings?.showPresence })));
}
let metaRaw = null, metaVal = [];
/** Mỗi dòng việc chung đều hỏi → chỉ đọc lại JSON khi chuỗi đã đổi. */
export function roomMeta() {
  let raw = null;
  try { raw = localStorage.getItem(LS_META); } catch { /* bỏ qua */ }
  if (raw !== metaRaw) { metaRaw = raw; metaVal = lsRead(LS_META, []); }
  return metaVal;
}
/** { [roomId]: habitId[] } — nếp của tôi ứng với mục tiêu phòng. */
export const goalMapOf = (roomId) => lsRead(LS_GOALMAP, {})[roomId] || [];
export function setGoalMap(roomId, habitIds) {
  const all = lsRead(LS_GOALMAP, {});
  if (habitIds?.length) all[roomId] = habitIds; else delete all[roomId];
  lsWrite(LS_GOALMAP, all);
}
export const wantsPresence = () => roomMeta().some((r) => r.presence);

/* ---------- Đề v13 §2.3 · Việc chung: task.roomRef = { roomId, goalIdx, facetIdx } | null ----------
   Mục tiêu chung là PHÂN LOẠI, không phải việc. Nhãn trên dòng việc suy ra từ roomRef + meta phòng, không lưu. */
/** Mọi nhánh đang mở ở các Phòng Lửa của tôi — danh sách phẳng cho chip ⌾ Chung. Không ở phòng nào có nhánh → []. */
export function sharedTargets() {
  const out = [];
  for (const r of roomMeta()) {
    if (r.kind !== 'cay') continue;
    const sets = r.sets || [];
    sets.forEach((g, gi) => (g.facets || []).forEach((f, fi) => {
      if (f) out.push({ roomId: r.id, roomName: r.name, goalIdx: gi, facetIdx: fi, goal: g.name, facet: f, twoGoals: sets.length > 1 });
    }));
  }
  return out;
}
/** roomRef còn hiệu lực (phòng còn trong danh sách của tôi, là Phòng Lửa) → { roomName, goal, facet }; không thì null. */
export function sharedInfo(ref) {
  if (!ref?.roomId) return null;
  const r = roomMeta().find((x) => x.id === ref.roomId && x.kind === 'cay');
  if (!r) return null;
  const g = r.sets?.[ref.goalIdx];
  return { roomName: r.name, goal: g?.name || '', facet: g?.facets?.[ref.facetIdx] || '' };
}
/** roomRef của một việc: của chính nó, không có thì của việc cha (bước nhỏ đi theo cha). */
export function roomRefOf(task) {
  if (!task) return null;
  if (task.roomRef?.roomId) return task.roomRef;
  const parent = task.parentTaskId && store.data.tasks.find((x) => x.id === task.parentTaskId);
  return parent?.roomRef?.roomId ? parent.roomRef : null;
}

/** Nếp mà một phiên thuộc về: phiên nếp → nếp đó; phiên việc → nếp mà việc (hoặc việc cha) trỏ tới. Phiên tự do → null. */
function habitOfSession(s) {
  if (s.targetType === 'habit') return s.targetId;
  if (s.targetType !== 'task') return null;
  const task = store.data.tasks.find((x) => x.id === s.targetId);
  if (!task) return null;
  if (task.linkedHabitId) return task.linkedHabitId;
  const parent = task.parentTaskId && store.data.tasks.find((x) => x.id === task.parentTaskId);
  return parent?.linkedHabitId || null;
}
/** Phòng mà một phiên thuộc về (đề v13 §2.5 luật 2: một phiên chỉ tính cho MỘT phòng):
 *  bài giao → phòng giao · việc chung → phòng của roomRef (kèm nhánh) · còn lại → null (theo luật cũ). */
function roomOfSession(s) {
  if (s.targetType === 'rtask') { const id = String(s.targetId || '').split('/')[0]; return id ? { roomId: id } : null; }
  if (s.targetType !== 'task') return null;
  return roomRefOf(store.data.tasks.find((x) => x.id === s.targetId));
}

/** Điểm ngày Phòng Lửa + phút theo nhánh cho mọi Phòng Lửa của tôi, 22 ngày gần nhất. Lọc + áp trần NGAY TRÊN MÁY. */
function roomSummaries() {
  if (!store.data) return { days: [], facets: [] };
  const rooms = roomMeta().filter((r) => r.kind === 'cay');
  if (!rooms.length) return { days: [], facets: [] };
  const mine = new Set(rooms.map((r) => r.id));
  const sessions = [];
  for (let i = 21; i >= 0; i--) sessions.push(...(store.data.idx.sessionsByDate.get(addDays(store.today, -i)) || []));
  const days = [], facets = [];
  for (const r of rooms) {
    const hasGoals = (r.goals || []).length > 0;
    const mapped = new Set(goalMapOf(r.id));
    const byDay = new Map();
    const byFacet = new Map(); // `${date}|${g}|${f}` → phút
    for (const s of sessions) {
      if (s.manual || s.importedAt) continue; // phút tự khai / đi vào bằng file nhập: không ai kiểm được → không vào Phòng (đề v10 §5.1, v13 §2.5 luật 3)
      const ref = roomOfSession(s);
      const own = ref && mine.has(ref.roomId) ? ref : null;
      if (own) { if (own.roomId !== r.id) continue; }           // việc chung / bài giao: chỉ về đúng phòng của nó
      else if (hasGoals && !mapped.has(habitOfSession(s))) continue; // luật cũ: có mục tiêu thì chỉ phiên của nếp đã trỏ
      const min = Math.min(Math.floor(s.focusedMs / 60000), ROOM_SESSION_CAP_MIN);
      const d = byDay.get(s.date) || { min: 0, n: 0 };
      d.min += min; d.n++;
      byDay.set(s.date, d);
      if (own && Number.isInteger(own.goalIdx) && Number.isInteger(own.facetIdx)) {
        const k = `${s.date}|${own.goalIdx}|${own.facetIdx}`;
        byFacet.set(k, (byFacet.get(k) || 0) + min);
      }
    }
    // Có mục tiêu mà chưa trỏ nếp nào VÀ chưa có phút nào qua việc chung / bài giao → null ("—"), không phải 0
    const none = hasGoals && !mapped.size && !byDay.size;
    for (let i = 21; i >= 0; i--) {
      const k = addDays(store.today, -i);
      const d = byDay.get(k);
      if (none) { days.push({ roomId: r.id, date: k, minutes: null, sessions: 0 }); continue; }
      days.push({ roomId: r.id, date: k, minutes: d ? Math.min(d.min, ROOM_DAY_CAP_MIN) : 0, sessions: d?.n || 0 });
    }
    // Phút theo nhánh: gửi đủ mọi ô nhánh đang mở (kể cả 0) để bỏ gắn / xoá việc thì phút trên server cũng giảm
    (r.sets || []).forEach((g, gi) => (g.facets || []).forEach((f, fi) => {
      if (!f) return;
      for (let i = 21; i >= 0; i--) {
        const k = addDays(store.today, -i);
        facets.push({ roomId: r.id, date: k, g: gi, f: fi, minutes: Math.min(byFacet.get(`${k}|${gi}|${fi}`) || 0, ROOM_DAY_CAP_MIN) });
      }
    }));
  }
  return { days, facets };
}
export const roomDaySummaries = () => roomSummaries().days;
export const roomFacetSummaries = () => roomSummaries().facets;

/** Tên thói quen — chỉ gửi khi chính người dùng bật "cho phòng thấy tên thói quen". */
export const habitNames = () => activeHabits().map((h) => h.name);
