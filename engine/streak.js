// engine/streak.js — Chuỗi Mềm: chuỗi, độ bền, ngày đệm, kỷ lục, Chặng Bắt Lại.
// LUẬT CỨNG (Q11): chỉ import ./dates.js. KHÔNG biết tasks, KHÔNG biết focus, KHÔNG import intensity.

import { addDays, rangeKeys, weekStart, dayRole, isPaused, daysBetween } from './dates.js';
import {
  SHIELD_EVERY, MAX_SHIELDS, RECOVERY_DAYS, RESILIENCE_WINDOW, FIRST_DAY_OF_WEEK,
} from '../constants.js';

/**
 * Trạng thái mỗi ngày:
 *  done | mini     — đã làm (đầy đủ / tối giản)
 *  patched         — trượt nhưng được ngày đệm vá (nét nối đứt đoạn)
 *  miss            — trượt, chuỗi ngắt hẳn
 *  rest | paused   — không cần làm (nét nối xuyên qua nếu chuỗi còn sống)
 *  open            — hôm nay, chưa làm (chưa kết luận gì)
 *  before          — ngoài vòng đời habit
 *
 * @returns {{
 *   current:number, best:number, total:number, shields:number, resilience:number|null,
 *   days: Record<string,{status:string, inStreak:boolean}>,
 *   recoveries: {keys:string[], done:number, result:'active'|'won'|'lost'}[],
 *   lastBreak: {date:string, length:number}|null,
 * }}
 */
/** Trạng thái log được tính là đã làm. Mọi hàm tính toán chỉ đếm hai giá trị này. */
export const isDoneStatus = (st) => st === 'done' || st === 'mini';

export function computeHabitStreak(habit, logs, pauses, today, opts = {}) {
  const firstDay = opts.firstDayOfWeek ?? FIRST_DAY_OF_WEEK;
  const byDate = new Map();
  for (const l of logs) {
    // Chỉ 'done' / 'mini' là đã làm. 'progress' (thói quen đếm số chưa đủ) KHÔNG nối chuỗi.
    if (l.habitId === habit.id && !l.deletedAt && isDoneStatus(l.status)) byDate.set(l.date, l.status);
  }

  const empty = { current: 0, best: 0, total: 0, shields: 0, resilience: null, days: {}, recoveries: [], lastBreak: null };
  if (!habit.startDate || habit.startDate > today) return empty;

  const keys = rangeKeys(habit.startDate, today);
  const status = {};

  // Bước 1 — trạng thái thô
  for (const k of keys) {
    const role = dayRole(habit, k, pauses);
    const log = byDate.get(k);
    if (role === 'before') status[k] = 'before';
    else if (log === 'done' || log === 'mini') status[k] = log;
    else if (role === 'paused' || role === 'rest') status[k] = role;
    else if (k === today) status[k] = 'open';
    else status[k] = role === 'flex' ? 'flex' : 'miss';
  }

  // Bước 2 — habit N lần/tuần: tuần quyết định ngày nào là trượt
  if (habit.schedule?.type === 'timesPerWeek') {
    resolveWeeks(habit, keys, status, pauses, today, firstDay);
  }

  // Bước 3 — phát lại theo thời gian
  let streak = 0, best = 0, total = 0, shields = 0, lastBreak = null;
  let rec = null;
  const recoveries = [];
  const days = {};

  for (const k of keys) {
    let s = status[k];
    if (s === 'done' || s === 'mini') {
      streak++; total++;
      if (streak % SHIELD_EVERY === 0) shields = Math.min(MAX_SHIELDS, shields + 1);
      if (rec) {
        rec.keys.push(k); rec.done++;
        if (rec.keys.length === RECOVERY_DAYS) {
          rec.result = rec.done === RECOVERY_DAYS ? 'won' : 'lost';
          if (rec.result === 'won') shields = Math.min(MAX_SHIELDS, shields + 1);
          rec = null;
        }
      }
    } else if (s === 'miss') {
      if (shields > 0 && streak > 0) {
        shields--; s = 'patched';
        if (rec) { rec.keys.push(k); rec.result = 'lost'; rec = null; }
      } else {
        if (rec) { rec.keys.push(k); rec.result = 'lost'; rec = null; }
        if (streak > 0) {
          lastBreak = { date: k, length: streak };
          rec = { keys: [], done: 0, result: 'active' };
          recoveries.push(rec);
        }
        streak = 0;
      }
    } else if (s === 'open' && rec) {
      rec.pendingToday = k;
    }
    best = Math.max(best, streak);
    const alive = streak > 0 && s !== 'miss' && s !== 'before' && s !== 'open';
    days[k] = { status: s, inStreak: alive };
  }

  return {
    current: streak, best, total, shields,
    resilience: resilience(keys, days, today),
    days, recoveries, lastBreak,
  };
}

function resolveWeeks(habit, keys, status, pauses, today, firstDay) {
  const n = habit.schedule.n || 1;
  const weeks = new Map();
  for (const k of keys) {
    const w = weekStart(k, firstDay);
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(k);
  }
  for (const [w, wk] of weeks) {
    const end = addDays(w, 6);
    // Ngày hoạt động của cả tuần (kể cả tương lai), trừ before/paused
    let activeAll = 0;
    for (let k = w; k <= end; k = addDays(k, 1)) {
      if (k < habit.startDate) continue;
      if (!isPaused(habit.id, k, pauses)) activeAll++;
    }
    const nEff = Math.min(n, activeAll);
    const doneCount = wk.filter((k) => status[k] === 'done' || status[k] === 'mini').length;
    const need = nEff - doneCount;
    const flex = wk.filter((k) => status[k] === 'flex');
    let missCount = 0;
    if (need > 0) {
      if (end < today) {
        missCount = need;
      } else {
        // tuần hiện tại: chỉ những lần trượt đã KHÔNG THỂ tránh mới là trượt
        let remaining = 0;
        for (let k = today; k <= end; k = addDays(k, 1)) {
          if (!isPaused(habit.id, k, pauses) && status[k] !== 'done' && status[k] !== 'mini') remaining++;
        }
        missCount = Math.max(0, need - remaining);
      }
    }
    flex.forEach((k, i) => {
      status[k] = i >= flex.length - missCount ? 'miss' : 'rest';
    });
  }
}

function resilience(keys, days, today) {
  const from = addDays(today, -(RESILIENCE_WINDOW - 1));
  let expected = 0, done = 0;
  for (const k of keys) {
    if (k < from) continue;
    const s = days[k].status;
    if (s === 'done' || s === 'mini') { expected++; done++; }
    else if (s === 'miss' || s === 'patched') expected++;
  }
  return expected ? done / expected : null;
}

/** Số lần đã làm trong tuần chứa `today` (cho dòng "2/4 tuần này"). */
export function weekProgress(habit, logs, today, firstDay = FIRST_DAY_OF_WEEK) {
  const w = weekStart(today, firstDay);
  const end = addDays(w, 6);
  const done = logs.filter((l) => l.habitId === habit.id && !l.deletedAt && isDoneStatus(l.status) && l.date >= w && l.date <= end).length;
  return { done, target: habit.schedule?.n || 0 };
}

/** Mốc Tổng ngày gần nhất đã đạt — Tổng không bao giờ giảm nên mốc cũng không bao giờ mất. */
export function reachedMilestone(total, milestones) {
  let m = null;
  for (const x of milestones) if (total >= x) m = x;
  return m;
}

export { daysBetween };

/**
 * Số "ngày cần làm" của một nếp trong chặng [from, to] (đề v9.1 §8.2).
 *  · daily / weekdays: số ngày dayRole === 'expected' (đã trừ rest, paused, trước ngày bắt đầu)
 *  · timesPerWeek(n): n × (số ngày khả dụng trong mỗi tuần giao với chặng / 7), cộng lại rồi làm tròn
 */
export function expectedDaysIn(habit, from, to, pauses = []) {
  const start = habit.startDate && habit.startDate > from ? habit.startDate : from;
  if (!habit.startDate || start > to) return 0;
  if (habit.schedule?.type === 'timesPerWeek') {
    const n = habit.schedule.n || 1;
    let total = 0;
    for (let wk = weekStart(start, 1); wk <= to; wk = addDays(wk, 7)) {
      let avail = 0;
      for (let k = wk < start ? start : wk, end = addDays(wk, 6) > to ? to : addDays(wk, 6); k <= end; k = addDays(k, 1)) {
        const role = dayRole(habit, k, pauses);
        if (role !== 'paused' && role !== 'rest' && role !== 'before') avail++;
      }
      total += (n * avail) / 7;
    }
    return Math.round(total);
  }
  let c = 0;
  for (let k = start; k <= to; k = addDays(k, 1)) if (dayRole(habit, k, pauses) === 'expected') c++;
  return c;
}
