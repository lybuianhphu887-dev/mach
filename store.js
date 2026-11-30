// Mạch — store.js: trạng thái trong bộ nhớ + dẫn xuất. Log là sự thật; mọi thứ ở đây tính lại được.
import { loadAll, db, patch } from './db.js';
import { dayKey, addDays, weekStart, daysBetween, pausedDaysBetween, rangeKeys, dayRole } from './engine/dates.js';
import { computeHabitStreak, weekProgress } from './engine/streak.js';
import { computeDailyIntensity } from './engine/intensity.js';
import { sealDay, isSealable, dayIntensity } from './engine/summary.js';
import { PEAK_LOOKBACK_DAYS, MAX_HABITS } from './constants.js';

export const store = {
  data: null,
  today: dayKey(),
  streaks: new Map(),   // habitId → kết quả computeHabitStreak
  intensityCache: new Map(),
  selectedHabitId: null,
};

const SEL_KEY = 'mach.selectedHabit';
try { store.selectedHabitId = localStorage.getItem(SEL_KEY); } catch { /* bỏ qua */ }

export function selectHabit(id) {
  store.selectedHabitId = id;
  try { localStorage.setItem(SEL_KEY, id); } catch { /* bỏ qua */ }
}

/** Habit đang hoạt động (chưa lưu trữ), tối đa MAX_HABITS. */
export function activeHabits() {
  return (store.data?.habits || []).filter((h) => !h.archivedAt).slice(0, MAX_HABITS);
}

export function selectedHabit() {
  const hs = activeHabits();
  return hs.find((h) => h.id === store.selectedHabitId) || hs[0] || null;
}

export function engineData() {
  const d = store.data;
  return { habits: d.habits, logs: d.logs, tasks: d.tasks, sessions: d.sessions, pauses: d.pauses };
}

/** Bậc độ đỉnh của một ngày (đã seal → đọc summary; còn mở → tính sống). */
export function intensityOf(date) {
  if (!store.intensityCache.has(date)) {
    store.intensityCache.set(date, dayIntensity(date, store.today, engineData(), store.data.summaries));
  }
  return store.intensityCache.get(date);
}

export function logOf(habitId, date) {
  return store.data.logs.find((l) => l.habitId === habitId && l.date === date);
}

/* ---------- Tasks ---------- */
export function daysPending(task) {
  const from = task.originalDueDate || task.dueDate;
  return Math.max(0, daysBetween(from, store.today) - pausedDaysBetween(from, store.today, store.data.pauses));
}

export function openTasks() {
  return store.data.tasks
    .filter((t) => !t.completedAt && !t.parentTaskId)
    .sort((a, b) => (a.sortOrder ?? a.createdAt) - (b.sortOrder ?? b.createdAt));
}
export function doneTodayTasks() {
  return store.data.tasks.filter((t) => t.completedDate === store.today && !t.parentTaskId);
}

/* ---------- Focus ---------- */
export function focusMsOn(date, filter = () => true) {
  return store.data.sessions.filter((s) => s.date === date && filter(s)).reduce((a, s) => a + s.focusedMs, 0);
}

/** Phút focus dồn cho một habit: phiên chạy thẳng trên habit + phiên chạy trên task gắn với habit đó. */
export function habitFocusMs(habitId, date) {
  const linked = new Set(store.data.tasks.filter((x) => x.linkedHabitId === habitId).map((x) => x.id));
  return focusMsOn(date, (s) => (s.targetType === 'habit' && s.targetId === habitId) || (s.targetType === 'task' && linked.has(s.targetId)));
}

/* ---------- Nạp lại + dẫn xuất ---------- */
export async function reload() {
  store.today = dayKey();
  store.data = await loadAll();
  await rollover();
  await sealPending();
  derive();
}

/** Task chưa xong của ngày cũ → chuyển sang hôm nay. Một bản ghi, chỉ đổi dueDate. */
async function rollover() {
  const stale = store.data.tasks.filter((t) => !t.completedAt && t.dueDate < store.today);
  for (const t of stale) {
    await patch('tasks', t.id, { dueDate: store.today });
    t.dueDate = store.today;
  }
}

/** Đóng dấu mọi ngày đã qua cửa sổ điền bù mà chưa có summary. */
async function sealPending() {
  const d = store.data;
  const starts = [
    ...d.habits.map((h) => h.startDate),
    ...d.sessions.map((s) => s.date),
    ...d.tasks.map((t) => t.completedDate).filter(Boolean),
  ].filter(Boolean).sort();
  if (!starts.length) return;
  const last = addDays(store.today, -1);
  const fresh = [];
  for (const k of rangeKeys(starts[0], last)) {
    if (!isSealable(k, store.today) || d.summaries.has(k)) continue;
    const s = sealDay(k, engineData(), null);
    d.summaries.set(k, s);
    fresh.push(s);
  }
  if (fresh.length) await db.dailySummary.bulkPut(fresh);
}

function derive() {
  store.intensityCache = new Map();
  store.streaks = new Map();
  const d = store.data;
  d.habits.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  for (const h of d.habits) {
    store.streaks.set(h.id, computeHabitStreak(h, d.logs, d.pauses, store.today));
  }
}

/** Tổng ngày: số ngày có ít nhất một thói quen được đánh dấu. Không bao giờ giảm theo thời gian. */
export function totalDays() {
  return new Set(store.data.logs.map((l) => l.date)).size;
}

/** Thông tin đầy đủ một ngày cho thanh chi tiết (số liệu đếm luôn tính sống; điểm lấy bản đã chốt nếu có). */
export function dayDetail(date) {
  const live = computeDailyIntensity(date, engineData());
  return { score: intensityOf(date).totalScore, H: live.H, E: live.E, focusMs: live.focusMs, taskCount: live.taskCount };
}

/**
 * Mọi thói quen ở diện chờ hôm nay đã xong / làm gọn / nghỉ.
 * Thói quen N buổi/tuần còn thiếu buổi trong tuần VẪN là đang chờ (không được nuốt mất).
 */
export function habitsSettled() {
  const hs = activeHabits();
  if (!hs.length || !store.data.logs.some((l) => l.date === store.today)) return false;
  return hs.every((h) => {
    if (logOf(h.id, store.today)) return true;
    const role = dayRole(h, store.today, store.data.pauses);
    if (role === 'rest' || role === 'paused' || role === 'before') return true;
    if (role === 'flex') { const p = weekProgress(h, store.data.logs, store.today); return p.done >= p.target; }
    return false;
  });
}

/** Ghi chú theo thời gian, mới nhất trước. */
export function notesNewestFirst() {
  return [...store.data.notes.values()].filter((n) => n.text).sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Việc đã xong trong một ngày (cho thanh chi tiết khi bấm ô). */
export function tasksDoneOn(date) {
  return store.data.tasks.filter((x) => x.completedDate === date && !x.parentTaskId);
}

/** Câu "Ba tuần nay chưa có ngày nào đậm như hôm nay." — chỉ trả về true khi đúng sự thật. */
export function isPeakOfWeeks() {
  const t = intensityOf(store.today);
  if (t.band < 3) return false;
  const d = store.data;
  const earliest = d.habits.map((h) => h.startDate).sort()[0];
  if (!earliest || daysBetween(earliest, store.today) < PEAK_LOOKBACK_DAYS) return false;
  for (let i = 1; i <= PEAK_LOOKBACK_DAYS; i++) {
    if (intensityOf(addDays(store.today, -i)).totalScore >= t.totalScore) return false;
  }
  return true;
}

/** Thứ tự habit trong hàng check: theo giờ thường làm (trung vị checkedAt, tính từ mốc 4:00). */
export function habitsByUsualTime() {
  const hs = activeHabits();
  const med = new Map();
  for (const h of hs) {
    const mins = store.data.logs
      .filter((l) => l.habitId === h.id && l.checkedAtUtc)
      .slice(-30)
      .map((l) => { const x = new Date(l.checkedAtUtc); return ((x.getHours() - 4 + 24) % 24) * 60 + x.getMinutes(); })
      .sort((a, b) => a - b);
    med.set(h.id, mins.length ? mins[Math.floor(mins.length / 2)] : null);
  }
  return [...hs].sort((a, b) => (med.get(a.id) ?? 1e9) - (med.get(b.id) ?? 1e9) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export { weekStart, addDays };
