// engine/summary.js — đóng dấu ngày. Ngoại lệ có chủ đích duy nhất của "log là sự thật".
// Ngày d được đóng dấu khi d < today − BACKFILL_DAYS (suy ra từ hằng số, không viết số riêng).

import { daysBetween } from './dates.js';
import { computeDailyIntensity } from './intensity.js';
import { BACKFILL_DAYS, FORMULA_VERSION } from '../constants.js';

export function isSealable(date, today) {
  return daysBetween(date, today) > BACKFILL_DAYS;
}

/** Bất biến: đã có bản đóng dấu thì trả nguyên bản đó, không tính lại. */
export function sealDay(date, data, existing, now = Date.now(), version = FORMULA_VERSION) {
  if (existing) return existing;
  const r = computeDailyIntensity(date, data);
  return {
    id: date, date,
    habitPoints: r.habitPoints, focusPoints: r.focusPoints, taskPoints: r.taskPoints,
    totalScore: r.totalScore, band: r.band,
    formulaVersion: version, sealedAt: now, updatedAt: now,
  };
}

/** Bậc của một ngày: đã đóng dấu → đọc từ summary; còn mở → tính sống. */
export function dayIntensity(date, today, data, summaries) {
  const sealed = summaries?.get?.(date);
  if (sealed && isSealable(date, today)) return { ...sealed, sealed: true };
  return { ...computeDailyIntensity(date, data), sealed: false };
}
