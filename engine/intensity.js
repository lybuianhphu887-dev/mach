// engine/intensity.js — Độ đỉnh của ngày.
// LUẬT CỨNG (Q11): chỉ import ./dates.js. KHÔNG biết chuỗi, KHÔNG biết độ bền, KHÔNG import streak.

import { dayRole } from './dates.js';
import {
  HABIT_MAX, FOCUS_CAP, TASK_CAP, BANDS, FOCUS_MINUTES_PER_POINT, TASK_POINTS_EACH,
  MINI_WEIGHT,
} from '../constants.js';

/** band = số ngưỡng nhỏ hơn hẳn điểm → 0 | 1 | 2 | 3 */
export function bandOf(score, bands = BANDS) {
  return bands.filter((b) => score > b).length;
}

/**
 * Điểm ngày = 30·W/E + min(F, 48) + min(T, 10)
 *  E = số habit 'building' ở diện chờ hôm đó · W = trọng số đã làm (done 1, mini 0,5)
 *  v2: nếp 'keeping' (Đang giữ) không vào E, không vào W — vẫn có chuỗi, ngày đệm, mốc
 *  F = phút focus / 5 · T = số task CHA xong × 2
 */
export function computeDailyIntensity(date, data) {
  const { habits = [], logs = [], tasks = [], sessions = [], pauses = [] } = data;
  // Index theo ngày (nếu có) → O(1) mỗi ngày thay vì quét toàn bộ mảng. Không có thì lọc mảng (unit test).
  const dayLogs = data.logsByDate ? (data.logsByDate.get(date) || []) : logs.filter((l) => l.date === date);
  const daySessions = data.sessionsByDate ? (data.sessionsByDate.get(date) || []) : sessions.filter((s) => s.date === date);
  const dayTasks = data.tasksDoneByDate ? (data.tasksDoneByDate.get(date) || []) : tasks.filter((t) => t.completedDate === date);
  let E = 0, W = 0, H = 0;
  for (const h of habits) {
    if (h.deletedAt || h.tier === 'keeping') continue;
    const role = dayRole(h, date, pauses);
    // 'progress' (đếm số chưa đủ) không cộng gì — counter không tính điểm theo phân số
    const log = dayLogs.find((l) => l.habitId === h.id && !l.deletedAt && (l.status === 'done' || l.status === 'mini'));
    const weight = log ? (log.status === 'mini' ? MINI_WEIGHT : 1) : 0;
    if (role === 'expected') { E++; W += weight; if (log) H++; }
    // timesPerWeek: chỉ vào diện chờ vào ngày thật sự làm → không kéo điểm những ngày không tập
    else if (role === 'flex' && log) { E++; W += weight; H++; }
  }
  const habitPoints = E ? HABIT_MAX * Math.min(1, W / E) : 0;

  const focusMs = daySessions
    // Ngưỡng tối thiểu chỉ kiểm MỘT chỗ — lúc ghi (focus.js). Đã nằm trong bảng thì là phiên thật.
    .filter((s) => !s.deletedAt)
    .reduce((a, s) => a + s.focusedMs, 0);
  const focusPoints = Math.min(Math.floor(focusMs / 60000 / FOCUS_MINUTES_PER_POINT), FOCUS_CAP);

  const taskCount = dayTasks.filter((t) => !t.parentTaskId && !t.deletedAt).length;
  const taskPoints = Math.min(taskCount * TASK_POINTS_EACH, TASK_CAP);

  const totalScore = habitPoints + focusPoints + taskPoints;
  return { date, E, W, H, habitPoints, focusPoints, taskPoints, focusMs, taskCount, totalScore, band: bandOf(totalScore) };
}
