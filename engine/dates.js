// engine/dates.js — lịch, mốc đổi ngày, ngày nghỉ, tạm nghỉ dài.
// Không biết habit làm gì, không biết task là gì.
// Mọi phép toán trên "khoá ngày" (YYYY-MM-DD) dùng UTC thuần → không bao giờ lệch vì múi giờ.

import { DAY_BOUNDARY_HOUR, FIRST_DAY_OF_WEEK } from '../constants.js';

const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, '0');

/** Khoá ngày địa phương của một thời điểm, có tính mốc đổi ngày 4:00. */
export function dayKey(ts = Date.now(), boundaryHour = DAY_BOUNDARY_HOUR) {
  const d = new Date(typeof ts === 'number' ? ts : ts.getTime());
  d.setMinutes(d.getMinutes() - Math.round(boundaryHour * 60)); // = setHours(h - 4) với giờ nguyên; nhận cả mốc lẻ phút (sandbox dời mốc)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toUtc(key) {
  return Date.UTC(+key.slice(0, 4), key.slice(5, 7) - 1, +key.slice(8, 10)); // chạy hàng nghìn lần mỗi lượt tính chuỗi: cắt thẳng, không tạo mảng
}
function fromUtc(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(key, n) { return fromUtc(toUtc(key) + n * DAY_MS); }
export function daysBetween(a, b) { return Math.round((toUtc(b) - toUtc(a)) / DAY_MS); }
/** 0 = Chủ nhật … 6 = thứ Bảy */
export function weekday(key) { return new Date(toUtc(key)).getUTCDay(); }

export function weekStart(key, firstDay = FIRST_DAY_OF_WEEK) {
  return addDays(key, -((weekday(key) - firstDay + 7) % 7));
}

/** Danh sách khoá ngày từ `from` tới `to`, gồm cả hai đầu. */
export function rangeKeys(from, to) {
  const out = [];
  for (let k = from, ms = toUtc(from); k <= to; k = fromUtc(ms += DAY_MS)) out.push(k);
  return out;
}

/** Ngày giữa (local noon) — để định dạng hiển thị bằng Intl. */
export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/* ---------- Tạm nghỉ dài ---------- */

/** habitId = null → chỉ xét pause áp cho TẤT CẢ habit. */
export function isPaused(habitId, key, pauses) {
  return !!pauses && pauses.some(
    (p) => !p.deletedAt && (p.habitId == null || p.habitId === habitId) && p.fromDate <= key && key <= p.toDate
  );
}

/** Số ngày trong khoảng (from, to] bị một pause toàn cục phủ. */
export function pausedDaysBetween(from, to, pauses) {
  let n = 0;
  for (let k = addDays(from, 1); k <= to; k = addDays(k, 1)) if (isPaused(null, k, pauses)) n++;
  return n;
}

/* ---------- Lịch habit ---------- */

/** Ngày nghỉ định kỳ theo lịch. weekdays = nghỉ T7 + CN. */
export function restDaysOf(schedule) {
  if (!schedule) return [];
  if (schedule.type === 'weekdays') return [0, 6];
  if (schedule.type === 'daily') return schedule.restDays || [];
  return [];
}

/**
 * Vai trò của một ngày với một habit:
 * 'before'   — trước khi tạo, hoặc sau khi lưu trữ
 * 'paused'   — nằm trong Tạm nghỉ dài (thắng cả ngày nghỉ định kỳ)
 * 'rest'     — ngày nghỉ định kỳ
 * 'expected' — ngày cần làm (lịch daily / weekdays)
 * 'flex'     — habit timesPerWeek: ngày nào cũng được, tuần quyết định
 */
export function dayRole(habit, key, pauses) {
  if (key < habit.startDate) return 'before';
  if (habit.archivedAt && key > dayKey(habit.archivedAt)) return 'before';
  if (isPaused(habit.id, key, pauses)) return 'paused';
  if (habit.schedule?.type === 'timesPerWeek') return 'flex';
  if (restDaysOf(habit.schedule).includes(weekday(key))) return 'rest';
  return 'expected';
}

/** Các ngày cần làm (chỉ lịch daily/weekdays) trong [from, to]. */
export function expectedDates(habit, from, to, pauses) {
  return rangeKeys(from, to).filter((k) => dayRole(habit, k, pauses) === 'expected');
}
