// store.js — trạng thái trong bộ nhớ + dẫn xuất. Log là sự thật; mọi thứ ở đây tính lại được.
//
// Hiệu năng (v5):
//  · Index theo ngày (logsByDate, sessionsByDate, tasksDoneByDate, logByKey) → tra cứu O(1).
//  · Thao tác nóng (tick, việc, ghi chú) cập nhật THẲNG trên RAM qua apply*(): chỉ tính lại đúng
//    thói quen vừa đổi và xoá cache đúng ngày vừa đổi. Không đọc lại 8 bảng IndexedDB mỗi cú bấm.
//  · reload() (đọc toàn bộ + rollover + đóng dấu) chỉ chạy khi: khởi động · qua 4:00 · nhập/tính lại · tab khác đổi.
import { loadAll, db, getRuntime, setRuntime } from './db.js';
import { dayKey, addDays, weekStart, daysBetween, pausedDaysBetween, rangeKeys, dayRole } from './engine/dates.js';
import { computeHabitStreak, weekProgress, isDoneStatus } from './engine/streak.js';
import { computeDailyIntensity } from './engine/intensity.js';
import { sealDay, isSealable, dayIntensity } from './engine/summary.js';
import { PEAK_LOOKBACK_DAYS, MAX_HABITS, DAY_BOUNDARY_HOUR } from './constants.js';
import { roomTasksDone, onRoomTasksChange } from './roomtasks.js';

export const store = {
  data: null,
  today: dayKey(),
  streaks: new Map(),        // habitId → kết quả computeHabitStreak
  intensityCache: new Map(), // date → bậc/điểm (đã chốt hoặc tính sống)
  detailCache: new Map(),    // date → số liệu đếm sống cho thanh chi tiết
  selectedHabitId: null,
  rev: 0,                   // tăng mỗi lần dữ liệu đổi — để nhớ kết quả vẽ tốn kém (Kệ Kỷ Niệm)
  gridMode: 'day',           // 'day' (Cả ngày) | habitId — chế độ của lưới mini
  pinnedDate: null,
};

const SEL_KEY = 'mach.selectedHabit';
const MODE_KEY = 'mach.gridMode';
try {
  store.selectedHabitId = localStorage.getItem(SEL_KEY);
  store.gridMode = localStorage.getItem(MODE_KEY) || 'day';
} catch { /* bỏ qua */ }

/** Chọn một thói quen = lưới chuyển sang chế độ của thói quen đó. */
export function selectHabit(id) {
  store.selectedHabitId = id;
  setGridMode(id);
  try { localStorage.setItem(SEL_KEY, id); } catch { /* bỏ qua */ }
}
export function setGridMode(mode) {
  store.gridMode = mode || 'day';
  try { localStorage.setItem(MODE_KEY, store.gridMode); } catch { /* bỏ qua */ }
}
/** Thói quen của chế độ lưới hiện tại (null = Cả ngày). */
export function gridHabit() {
  if (store.gridMode === 'day') return null;
  return activeHabits().find((h) => h.id === store.gridMode) || null;
}

/** Tầng của nếp (đề v9.1 §5): mặc định 'building'. */
export const tierOf = (h) => (h?.tier === 'keeping' ? 'keeping' : 'building');
/** Nếp sống (chưa cất): Đang gây dựng trước, Đang giữ sau — tối đa MAX_HABITS (5 + 7). */
export function activeHabits() {
  const live = (store.data?.habits || []).filter((h) => !h.archivedAt);
  return [...live.filter((h) => tierOf(h) === 'building'), ...live.filter((h) => tierOf(h) === 'keeping')].slice(0, MAX_HABITS);
}
export const buildingHabits = () => activeHabits().filter((h) => tierOf(h) === 'building');
export const keepingHabits = () => activeHabits().filter((h) => tierOf(h) === 'keeping');

export function selectedHabit() {
  const hs = activeHabits();
  return hs.find((h) => h.id === store.selectedHabitId) || hs[0] || null;
}

export function engineData() {
  const d = store.data;
  return {
    habits: d.habits, logs: d.logs, tasks: d.tasks, sessions: d.sessions, pauses: d.pauses,
    logsByDate: d.idx.logsByDate, sessionsByDate: d.idx.sessionsByDate, tasksDoneByDate: d.idx.tasksDoneByDate,
  };
}

/* ================= Index ================= */
const key = (habitId, date) => `${habitId}|${date}`;
function push(map, k, v) { const a = map.get(k); if (a) a.push(v); else map.set(k, [v]); }
function pull(map, k, pred) {
  const a = map.get(k);
  if (!a) return;
  const i = a.findIndex(pred);
  if (i >= 0) a.splice(i, 1);
  if (!a.length) map.delete(k);
}

function buildIndex() {
  const d = store.data;
  const idx = { logByKey: new Map(), logsByDate: new Map(), sessionsByDate: new Map(), tasksDoneByDate: new Map() };
  for (const l of d.logs) { idx.logByKey.set(key(l.habitId, l.date), l); push(idx.logsByDate, l.date, l); }
  for (const s of d.sessions) push(idx.sessionsByDate, s.date, s);
  for (const x of d.tasks) if (x.completedDate) push(idx.tasksDoneByDate, x.completedDate, x);
  // Đề v11 Đợt 6: việc chủ phòng giao, mình đã xong → cộng T như việc thường (dòng giả, cờ roomTask, không vào danh sách việc của mình)
  for (const x of roomTasksDone()) push(idx.tasksDoneByDate, x.completedDate, x);
  d.idx = idx;
}

/** Bản sao việc giao đổi → thay các dòng giả trong index, xoá cache đúng những ngày bị chạm. */
onRoomTasksChange(() => {
  const d = store.data;
  if (!d?.idx) return;
  const touched = new Set();
  for (const [k, a] of d.idx.tasksDoneByDate) {
    if (!a.some((x) => x.roomTask)) continue;
    touched.add(k);
    const keep = a.filter((x) => !x.roomTask);
    if (keep.length) d.idx.tasksDoneByDate.set(k, keep); else d.idx.tasksDoneByDate.delete(k);
  }
  for (const x of roomTasksDone()) { push(d.idx.tasksDoneByDate, x.completedDate, x); touched.add(x.completedDate); }
  for (const k of touched) invalidate(k);
});

function invalidate(date) {
  store.rev++;
  if (!date) return;
  store.intensityCache.delete(date);
  store.detailCache.delete(date);
}

/* ================= Tra cứu ================= */
/** Bậc độ đỉnh của một ngày (đã chốt → đọc bản chốt; còn mở → tính sống). Có cache. */
export function intensityOf(date) {
  let v = store.intensityCache.get(date);
  if (!v) { v = dayIntensity(date, store.today, engineData(), store.data.summaries); store.intensityCache.set(date, v); }
  return v;
}

/** Log bất kỳ (kể cả 'progress' của thói quen đếm số). */
export function logOf(habitId, date) {
  return store.data.idx.logByKey.get(key(habitId, date));
}
/** Log đã làm ('done' | 'mini') — mọi phép tính chỉ dùng hàm này. */
export function doneLogOf(habitId, date) {
  const l = logOf(habitId, date);
  return l && isDoneStatus(l.status) ? l : null;
}

/** Nhớ kết quả của một phép quét cho tới khi dữ liệu đổi (store.rev) hoặc sổ được nạp lại. Kết quả là đồ dùng chung: chỉ đọc. */
function perRev(compute) {
  let rev = -1, data = null, out;
  return () => {
    if (rev !== store.rev || data !== store.data) { out = compute(); rev = store.rev; data = store.data; }
    return out;
  };
}

/** Log của từng nếp, xếp theo ngày. Gom một lần lúc nạp sổ; mỗi cú đánh dấu chỉ xếp lại đúng nếp đó (applyLog), không quét cả sổ. */
const byHabit = { data: null, all: new Map(), done: new Map() };
const NONE = [];
const byDay = (x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
function setHabitLogs(id, a) { byHabit.all.set(id, a); byHabit.done.set(id, a.filter((l) => isDoneStatus(l.status))); }
function habitLogs(which, habitId) {
  if (byHabit.data !== store.data) {
    byHabit.data = store.data; byHabit.all = new Map(); byHabit.done = new Map();
    const all = new Map();
    for (const l of store.data.logs) push(all, l.habitId, l);
    for (const [id, a] of all) setHabitLogs(id, a.sort(byDay));
  }
  return byHabit[which].get(habitId) || NONE;
}
/** Mọi log của một nếp, cũ trước. Chỉ đọc. */
export const logsOf = (habitId) => habitLogs('all', habitId);
/** Mọi lần đã làm ('done' | 'mini') của một nếp, cũ trước. Chỉ đọc. */
export const doneLogs = (habitId) => habitLogs('done', habitId);

export function daysPending(task) {
  const from = task.originalDueDate || task.dueDate;
  return Math.max(0, daysBetween(from, store.today) - pausedDaysBetween(from, store.today, store.data.pauses));
}

const bySort = (a, b) => (a.sortOrder ?? a.createdAt) - (b.sortOrder ?? b.createdAt);
/** Việc CHA chưa xong, đến hạn tới hôm nay (việc hẹn tương lai nằm trong Kho tới đúng ngày). */
export const openTasks = perRev(() => store.data.tasks.filter((t) => !t.completedAt && !t.parentTaskId && t.dueDate <= store.today).sort(bySort));
/** Việc CHA hẹn ngày tương lai. */
export function futureTasks() {
  return store.data.tasks.filter((t) => !t.completedAt && !t.parentTaskId && t.dueDate > store.today)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : bySort(a, b)));
}
/** Việc con của một việc cha (đúng một cấp). Mỗi dòng việc đều hỏi → gom một lần. */
const children = perRev(() => {
  const m = new Map();
  for (const x of store.data.tasks) if (x.parentTaskId) push(m, x.parentTaskId, x);
  for (const a of m.values()) a.sort(bySort);
  return m;
});
export const subtasksOf = (parentId) => children().get(parentId) || NONE;

/**
 * Cục pin: chỉ đo danh sách việc của chính mình — KHÔNG lấy từ điểm độ đỉnh.
 * Mẫu số = việc CHA đến hạn chưa xong + việc CHA xong hôm nay (kể cả việc thứ 6 trở đi trong Kho).
 * Việc con góp tiến độ lẻ trong đúng suất của việc cha đó (2/4 bước = 0,5 suất).
 */
export function battery() {
  const open = openTasks();
  const done = doneTodayTasks();
  const total = open.length + done.length;
  if (!total) return { total: 0, done: 0, units: 0, pct: null };
  let units = done.length;
  for (const p of open) {
    const subs = subtasksOf(p.id);
    if (subs.length) units += subs.filter((x) => x.completedAt).length / subs.length;
  }
  return { total, done: done.length, units, pct: units / total };
}

/** Việc đã xong trong một ngày. */
export function tasksDoneOn(date) {
  return (store.data.idx.tasksDoneByDate.get(date) || []).filter((x) => !x.parentTaskId);
}
/** Việc của CHÍNH MÌNH xong hôm nay (không gồm việc phòng giao — pin và danh sách chỉ đo việc của mình). */
export const doneTodayTasks = () => tasksDoneOn(store.today).filter((x) => !x.roomTask);

export function focusMsOn(date, filter = null) {
  const a = store.data.idx.sessionsByDate.get(date) || [];
  return a.reduce((s, x) => s + (!filter || filter(x) ? x.focusedMs : 0), 0);
}

/** Phút tập trung dồn cho một thói quen: phiên trên thói quen + phiên trên việc gắn với thói quen đó. */
const linkOf = perRev(() => new Map(store.data.tasks.filter((x) => x.linkedHabitId).map((x) => [x.id, x.linkedHabitId])));
export function habitFocusMs(habitId, date) {
  return focusMsOn(date, (s) => (s.targetType === 'habit' && s.targetId === habitId) || (s.targetType === 'task' && linkOf().get(s.targetId) === habitId));
}

/** Tổng ngày: số ngày có ít nhất một thói quen được đánh dấu. */
export const totalDays = perRev(() => {
  let n = 0;
  for (const a of store.data.idx.logsByDate.values()) if (a.some((l) => isDoneStatus(l.status))) n++;
  return n;
});

/** Số liệu cho thanh chi tiết — điểm lấy bản đã chốt nếu có; số đếm tính sống, có cache theo ngày. */
export function dayDetail(date) {
  let live = store.detailCache.get(date);
  if (!live) {
    const i = intensityOf(date);
    live = i.sealed ? computeDailyIntensity(date, engineData()) : i;
    store.detailCache.set(date, live);
  }
  return { score: intensityOf(date).totalScore, H: live.H, E: live.E, focusMs: live.focusMs, taskCount: live.taskCount };
}

/* ================= Cập nhật thẳng trên RAM ================= */
/** Đặt (hoặc bỏ, rec = null) log của một thói quen trong một ngày. */
export function applyLog(habitId, date, rec) {
  const d = store.data;
  const k = key(habitId, date);
  const old = d.idx.logByKey.get(k);
  const mine = logsOf(habitId).filter((l) => l !== old);
  if (old) {
    const i = d.logs.indexOf(old);
    if (i >= 0) d.logs.splice(i, 1);
    pull(d.idx.logsByDate, date, (l) => l === old);
    d.idx.logByKey.delete(k);
  }
  if (rec) { d.logs.push(rec); d.idx.logByKey.set(k, rec); push(d.idx.logsByDate, date, rec); mine.push(rec); mine.sort(byDay); }
  setHabitLogs(habitId, mine);
  const h = d.habits.find((x) => x.id === habitId);
  if (h) store.streaks.set(h.id, computeHabitStreak(h, mine, d.pauses, store.today));
  invalidate(date);
}

/** Thêm / sửa / bỏ (rec = null) một việc. */
export function applyTask(id, rec) {
  store.rev++;
  const d = store.data;
  const i = d.tasks.findIndex((x) => x.id === id);
  const old = i >= 0 ? d.tasks[i] : null;
  if (old?.completedDate) { pull(d.idx.tasksDoneByDate, old.completedDate, (x) => x === old); invalidate(old.completedDate); }
  if (!rec) { if (i >= 0) d.tasks.splice(i, 1); return; }
  if (i >= 0) d.tasks[i] = rec; else d.tasks.push(rec);
  if (rec.completedDate) { push(d.idx.tasksDoneByDate, rec.completedDate, rec); invalidate(rec.completedDate); }
}

export function applyNote(date, text, locked = false) {
  store.rev++;
  store.data.notes.set(date, { id: date, date, text, locked });
}

/* ================= Nạp lại toàn bộ (hiếm) ================= */
export async function reload() {
  store.today = dayKey();
  store.data = await loadAll();
  buildIndex();
  await rollover();
  await sealPending();
  derive();
}

/**
 * Việc chưa xong của ngày cũ → chuyển sang hôm nay. Một bản ghi, chỉ đổi dueDate.
 * 1.14: đây là việc máy tự dẫn xuất, không phải người sửa → KHÔNG đóng mốc đồng bộ. Trước đây tab mở qua đêm dời một việc
 * mà máy kia đã làm xong, mốc của nó mới hơn nên xoá mất dấu xong ở cả hai máy.
 */
async function rollover() {
  // Chỉ dời việc CHA; việc con giữ nguyên trạng thái (hai bước đã tick vẫn là đã tick)
  const stale = store.data.tasks.filter((t) => !t.completedAt && !t.parentTaskId && t.dueDate < store.today);
  if (!stale.length) return;
  await db.transaction('rw', db.tasks, async (tx) => {
    tx.__fromSync = true;
    for (const t of stale) await db.tasks.update(t.id, { dueDate: store.today });
  });
  for (const t of stale) t.dueDate = store.today;
}

/** Đóng dấu mọi ngày đã qua cửa sổ điền bù mà chưa có summary. */
async function sealPending() {
  const d = store.data;
  await dropBadSeals(d);
  const starts = [
    ...d.habits.map((h) => h.startDate),
    ...d.sessions.map((s) => s.date),
    ...d.tasks.map((t) => t.completedDate).filter(Boolean),
  ].filter(Boolean).sort();
  if (!starts.length) return;
  const last = addDays(store.today, -1);
  const fresh = [];
  const data = engineData();
  for (const k of rangeKeys(starts[0], last)) {
    if (!isSealable(k, store.today) || d.summaries.has(k)) continue;
    const s = sealDay(k, data, null);
    d.summaries.set(k, s);
    fresh.push(s);
  }
  if (fresh.length) await db.dailySummary.bulkPut(fresh);
}

const SEAL_REPAIR = 'sealRepair';
/**
 * Bản đóng dấu sai (1.14):
 *  · Đóng SỚM, vì có lúc đồng hồ máy chạy trước vài ngày: ngày còn mở thì chưa được có bản đóng dấu nào.
 *  · Đóng HỤT: trước 1.14, máy để lâu mới mở khoá sổ các ngày cũ rồi mới kéo dữ liệu về, nên phiên, việc, tick của máy kia thành 0 điểm
 *    mãi mãi. Soát lại đúng MỘT lần; chỉ bỏ dấu ngày mà trong sổ có nhiều hơn số đã đóng. Ngày đóng đúng giữ nguyên.
 */
async function dropBadSeals(d) {
  const bad = [...d.summaries.keys()].filter((k) => !isSealable(k, store.today));
  if (!(await getRuntime(SEAL_REPAIR))) {
    const data = engineData();
    for (const s of d.summaries.values()) {
      const live = computeDailyIntensity(s.date, data);
      if (live.focusPoints > s.focusPoints || live.taskPoints > s.taskPoints || (live.habitPoints > 0 && !s.habitPoints)) bad.push(s.date);
    }
    await setRuntime(SEAL_REPAIR, 1);
  }
  if (!bad.length) return;
  for (const k of bad) d.summaries.delete(k);
  await db.dailySummary.bulkDelete(bad);
}

function derive() {
  store.rev++;
  store.intensityCache = new Map();
  store.detailCache = new Map();
  store.streaks = new Map();
  const d = store.data;
  d.habits.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  for (const h of d.habits) store.streaks.set(h.id, computeHabitStreak(h, logsOf(h.id), d.pauses, store.today));
}

/* ================= Dẫn xuất cho giao diện ================= */
/**
 * Mọi thói quen hằng ngày / ngày thường của hôm nay đã xong (hoặc nghỉ).
 * Thói quen N buổi/tuần KHÔNG tham gia: nó không có khái niệm "xong hôm nay".
 */
export function habitsSettled() {
  const daily = activeHabits().filter((h) => h.schedule?.type !== 'timesPerWeek');
  const waiting = daily.filter((h) => dayRole(h, store.today, store.data.pauses) === 'expected');
  if (!waiting.length) return false;
  return waiting.every((h) => doneLogOf(h.id, store.today));
}

/** Thói quen N buổi/tuần còn thiếu buổi trong tuần và hôm nay chưa tập — vẫn giữ mở khi danh sách thu gọn. */
export function isFlexOpen(h) {
  if (h.schedule?.type !== 'timesPerWeek' || doneLogOf(h.id, store.today)) return false;
  if (dayRole(h, store.today, store.data.pauses) !== 'flex') return false;
  const p = weekProgress(h, logsOf(h.id), store.today);
  return p.done < p.target;
}

/** Ghi chú theo thời gian, mới nhất trước. */
export function notesNewestFirst() {
  return [...store.data.notes.values()].filter((n) => n.text).sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Câu "Ba tuần nay chưa có ngày nào đậm như hôm nay." — chỉ trả về true khi đúng sự thật. */
export function isPeakOfWeeks() {
  const t = intensityOf(store.today);
  if (t.band < 3) return false;
  const earliest = store.data.habits.map((h) => h.startDate).sort()[0];
  if (!earliest || daysBetween(earliest, store.today) < PEAK_LOOKBACK_DAYS) return false;
  for (let i = 1; i <= PEAK_LOOKBACK_DAYS; i++) {
    if (intensityOf(addDays(store.today, -i)).totalScore >= t.totalScore) return false;
  }
  return true;
}

/** Thứ tự thói quen: theo giờ thường làm (trung vị checkedAt, tính từ mốc 4:00).
 *  Đề v10 §5.3: settings.habitOrder = 'manual' (bật khi người dùng bấm Lên/Xuống) → chỉ theo sortOrder. */
export const habitOrderManual = () => store.data.settings.habitOrder === 'manual';
const usual = new WeakMap(); // mảng log của một nếp → trung vị. Nếp có log mới thì có mảng mới, nên không bao giờ đọc nhầm số cũ
function usualTime(id) {
  const logs = logsOf(id);
  if (!usual.has(logs)) {
    const mins = logs
      .filter((l) => l.checkedAtUtc)
      .slice(-30) // 30 lần gần nhất
      .map((l) => { const x = new Date(l.checkedAtUtc); return ((x.getHours() - DAY_BOUNDARY_HOUR + 24) % 24) * 60 + x.getMinutes(); })
      .sort((a, b) => a - b);
    usual.set(logs, mins.length ? mins[Math.floor(mins.length / 2)] : null);
  }
  return usual.get(logs);
}
export function habitsByUsualTime() {
  const hs = activeHabits();
  if (habitOrderManual()) return [...hs].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return [...hs].sort((a, b) => (usualTime(a.id) ?? 1e9) - (usualTime(b.id) ?? 1e9) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export { weekStart, addDays };
