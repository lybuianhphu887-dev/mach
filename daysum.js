// daysum.js — tóm tắt ngày gửi lên server (chỉ cờ, không tên, không ghi chú, không điểm Độ Đỉnh).
// · days   → phòng đua (C): { date, tron, patched, imported, paused } cho 21 ngày gần nhất
// · remind → nhắc buổi tối (D): { date, left } cho hôm nay + 7 ngày tới
import { store, activeHabits, logOf } from './store.js';
import { addDays, dayKey, dayRole } from './engine/dates.js';
import { BACKFILL_DAYS } from './constants.js';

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
    let expected = 0, done = 0, patched = false, imported = false, paused = false, late = false;
    for (const h of hs) {
      const st = store.streaks.get(h.id)?.days[k]?.status;
      if (!st || st === 'before' || st === 'rest' || st === 'flex') continue; // không được kỳ vọng hôm đó
      if (st === 'paused') { paused = true; continue; }
      if (st === 'open' && h.schedule?.type === 'timesPerWeek') continue;     // N lần/tuần: hôm nay chưa bắt buộc
      expected++;
      if (st === 'done' || st === 'mini') {
        done++;
        const log = logOf(h.id, k);
        if (log?.importedAt) imported = true;
        // Điền bù quá hạn (sau khi ngày đã khoá sổ) không tính vào điểm đua
        if (log?.checkedAtUtc && dayKey(log.checkedAtUtc) > addDays(k, BACKFILL_DAYS)) late = true;
      }
      if (st === 'patched') patched = true;
    }
    if (k === today) leftToday = Math.max(0, expected - done);
    days.push({ date: k, tron: expected > 0 && done === expected && !late, patched, imported, paused: expected === 0 && paused });
  }
  const remind = [{ date: today, left: leftToday }];
  for (let i = 1; i <= REMIND_AHEAD; i++) {
    const k = addDays(today, i);
    remind.push({ date: k, left: hs.filter((h) => dayRole(h, k, store.data.pauses) === 'expected').length });
  }
  return { days, remind };
}

/** Tên thói quen — chỉ gửi khi chính người dùng bật "cho phòng thấy tên thói quen". */
export const habitNames = () => activeHabits().map((h) => h.name);
