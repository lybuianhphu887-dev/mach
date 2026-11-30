// engine/intensity.js — Độ đỉnh của ngày.
// LUẬT CỨNG (Q11): chỉ import ./dates.js. KHÔNG biết mạch, KHÔNG biết độ bền, KHÔNG import streak.

import { dayRole } from './dates.js';
import {
  HABIT_MAX, FOCUS_CAP, TASK_CAP, BANDS, FOCUS_MINUTES_PER_POINT, TASK_POINTS_EACH,
  MINI_WEIGHT, MIN_SESSION_MS,
} from '../constants.js';

/** band = số ngưỡng nhỏ hơn hẳn điểm → 0 | 1 | 2 | 3 */
export function bandOf(score, bands = BANDS) {
  return bands.filter((b) => score > b).length;
}

/**
 * Điểm ngày = 30·W/E + min(F, 48) + min(T, 10)
 *  E = số habit ở diện chờ hôm đó · W = trọng số đã làm (done 1, mini 0,5)
 *  F = phút focus / 5 · T = số task CHA xong × 2
 */
export function computeDailyIntensity(date, { habits = [], logs = [], tasks = [], sessions = [], pauses = [] }) {
  let E = 0, W = 0, H = 0;
  for (const h of habits) {
    if (h.deletedAt) continue;
    const role = dayRole(h, date, pauses);
    const log = logs.find((l) => l.habitId === h.id && l.date === date && !l.deletedAt);
    const weight = log ? (log.status === 'mini' ? MINI_WEIGHT : 1) : 0;
    if (role === 'expected') { E++; W += weight; if (log) H++; }
    // timesPerWeek: chỉ vào diện chờ vào ngày thật sự làm → không kéo điểm những ngày không tập
    else if (role === 'flex' && log) { E++; W += weight; H++; }
  }
  const habitPoints = E ? HABIT_MAX * Math.min(1, W / E) : 0;

  const focusMs = sessions
    .filter((s) => s.date === date && !s.deletedAt && s.focusedMs >= MIN_SESSION_MS)
    .reduce((a, s) => a + s.focusedMs, 0);
  const focusPoints = Math.min(Math.floor(focusMs / 60000 / FOCUS_MINUTES_PER_POINT), FOCUS_CAP);

  const taskCount = tasks.filter((t) => t.completedDate === date && !t.parentTaskId && !t.deletedAt).length;
  const taskPoints = Math.min(taskCount * TASK_POINTS_EACH, TASK_CAP);

  const totalScore = habitPoints + focusPoints + taskPoints;
  return { date, E, W, H, habitPoints, focusPoints, taskPoints, focusMs, taskCount, totalScore, band: bandOf(totalScore) };
}
