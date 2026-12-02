// tests/engine.test.js — bảng tình huống cho 4 module engine. Mở tests/index.html qua http để chạy.
import { dayKey, addDays, daysBetween, weekStart, dayRole, isPaused, pausedDaysBetween, expectedDates } from '../engine/dates.js';
import { computeHabitStreak } from '../engine/streak.js';
import { computeDailyIntensity, bandOf } from '../engine/intensity.js';
import { sealDay, isSealable, dayIntensity } from '../engine/summary.js';

export const results = [];
function test(group, name, fn) {
  try { fn(); results.push({ group, name, ok: true }); }
  catch (e) { results.push({ group, name, ok: false, err: e.message }); }
}
function eq(a, b, msg = '') {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} — nhận ${A}, mong ${B}`);
}

/* ---------- helpers ---------- */
const H = (over = {}) => ({ id: 'h1', name: 'H', startDate: '2026-01-01', schedule: { type: 'daily', restDays: [] }, ...over });
const L = (date, status = 'done', habitId = 'h1') => ({ id: `${habitId}-${date}`, habitId, date, status });
const doneRange = (from, n, habitId = 'h1', status = 'done') =>
  Array.from({ length: n }, (_, i) => L(addDays(from, i), status, habitId));
const S = (date, minutes) => ({ id: `s-${date}-${minutes}`, date, focusedMs: minutes * 60000 });
const T = (date, i, parent = null) => ({ id: `t${date}${i}${parent || ''}`, completedDate: date, parentTaskId: parent });

/* ================= dates ================= */
test('dates', '3:59 vẫn là hôm qua', () => eq(dayKey(new Date(2026, 0, 2, 3, 59)), '2026-01-01'));
test('dates', '4:01 là hôm nay', () => eq(dayKey(new Date(2026, 0, 2, 4, 1)), '2026-01-02'));
test('dates', 'đúng 4:00 là hôm nay', () => eq(dayKey(new Date(2026, 0, 2, 4, 0)), '2026-01-02'));
test('dates', 'qua năm, qua tháng 2 năm nhuận', () => {
  eq(addDays('2026-12-31', 1), '2027-01-01');
  eq(addDays('2028-02-28', 1), '2028-02-29');
  eq(daysBetween('2026-01-01', '2027-01-01'), 365);
});
test('dates', 'đổi múi giờ: khoá ngày là chuỗi thuần, phép cộng ngày không phụ thuộc múi giờ', () => {
  // Khoá đã ghi không bao giờ bị viết lại khi máy đổi múi giờ; chỉ "hôm nay" mới thay đổi.
  eq(addDays('2026-03-29', 1), '2026-03-30'); // ngày đổi giờ mùa hè ở châu Âu
  eq(daysBetween('2026-10-24', '2026-10-26'), 2);
});
test('dates', 'tuần bắt đầu thứ Hai', () => eq(weekStart('2026-11-30'), '2026-11-30') || eq(weekStart('2026-12-06'), '2026-11-30'));
test('dates', 'tạm nghỉ dài chồng lên ngày nghỉ định kỳ → paused thắng', () => {
  const h = H({ schedule: { type: 'daily', restDays: [0] } }); // nghỉ Chủ nhật
  const pauses = [{ id: 'p', habitId: null, fromDate: '2026-01-03', toDate: '2026-01-05' }];
  eq(dayRole(h, '2026-01-04', pauses), 'paused'); // 04/01/2026 là Chủ nhật
  eq(dayRole(h, '2026-01-11', pauses), 'rest');
});
test('dates', 'pause theo habit không ảnh hưởng habit khác', () => {
  const pauses = [{ id: 'p', habitId: 'h2', fromDate: '2026-01-03', toDate: '2026-01-05' }];
  eq(isPaused('h1', '2026-01-04', pauses), false);
  eq(isPaused('h2', '2026-01-04', pauses), true);
});
test('dates', 'weekdays: T7, CN là ngày nghỉ', () => {
  eq(expectedDates(H({ schedule: { type: 'weekdays' } }), '2026-11-30', '2026-12-06', []).length, 5);
});
test('dates', 'daysPending trừ ngày tạm nghỉ toàn cục', () => {
  const pauses = [{ id: 'p', habitId: null, fromDate: '2026-01-03', toDate: '2026-01-07' }];
  eq(daysBetween('2026-01-01', '2026-01-10') - pausedDaysBetween('2026-01-01', '2026-01-10', pauses), 4);
});

/* ================= streak ================= */
test('streak', '10 ngày liền → chuỗi 10, 1 ngày đệm', () => {
  const r = computeHabitStreak(H(), doneRange('2026-01-01', 10), [], '2026-01-10');
  eq([r.current, r.shields, r.total], [10, 1, 10]);
});
test('streak', 'hôm nay chưa làm không làm đứt chuỗi', () => {
  const r = computeHabitStreak(H(), doneRange('2026-01-01', 5), [], '2026-01-06');
  eq([r.current, r.days['2026-01-06'].status], [5, 'open']);
});
test('streak', 'trượt đúng ngày nghỉ định kỳ → không đứt, nét xuyên qua', () => {
  const h = H({ schedule: { type: 'daily', restDays: [0] } });
  // 01–03/01 làm, 04 (CN) nghỉ, 05–06 làm
  const logs = [...doneRange('2026-01-01', 3), ...doneRange('2026-01-05', 2)];
  const r = computeHabitStreak(h, logs, [], '2026-01-06');
  eq([r.current, r.days['2026-01-04'].status, r.days['2026-01-04'].inStreak], [5, 'rest', true]);
});
test('streak', 'trượt 2 ngày với 1 ngày đệm → vá 1, đứt ở ngày thứ 2', () => {
  const logs = [...doneRange('2026-01-01', 10), ...doneRange('2026-01-13', 2)];
  const r = computeHabitStreak(H(), logs, [], '2026-01-14');
  eq([r.days['2026-01-11'].status, r.days['2026-01-12'].status, r.lastBreak, r.current],
    ['patched', 'miss', { date: '2026-01-12', length: 10 }, 2]);
});
test('streak', 'điền bù nối lại hai chuỗi', () => {
  const logs = [...doneRange('2026-01-01', 3), ...doneRange('2026-01-05', 3)];
  eq(computeHabitStreak(H(), logs, [], '2026-01-07').current, 3);
  eq(computeHabitStreak(H(), [...logs, L('2026-01-04')], [], '2026-01-07').current, 7);
});
test('streak', 'Chặng Bắt Lại đủ 3/3 → nhận 1 ngày đệm', () => {
  const logs = [...doneRange('2026-01-01', 4), ...doneRange('2026-01-06', 3)];
  const r = computeHabitStreak(H(), logs, [], '2026-01-08');
  eq([r.recoveries[0].result, r.shields, r.current], ['won', 1, 3]);
});
test('streak', 'Chặng Bắt Lại hụt → không mất gì thêm', () => {
  const logs = [...doneRange('2026-01-01', 4), L('2026-01-06'), L('2026-01-08')];
  const r = computeHabitStreak(H(), logs, [], '2026-01-08');
  eq([r.recoveries[0].result, r.shields, r.total], ['lost', 0, 6]);
});
test('streak', 'habit đã lưu trữ: dừng tính ở ngày lưu trữ', () => {
  const h = H({ archivedAt: new Date(2026, 0, 5, 12).getTime() });
  const r = computeHabitStreak(h, doneRange('2026-01-01', 5), [], '2026-01-20');
  eq([r.current, r.days['2026-01-15'].status], [5, 'before']);
});
test('streak', 'Tổng không bao giờ giảm khi đứt chuỗi', () => {
  const logs = [...doneRange('2026-01-01', 8), ...doneRange('2026-01-12', 1)];
  const r = computeHabitStreak(H(), logs, [], '2026-01-12');
  eq([r.total, r.best, r.current], [9, 8, 1]);
});
test('streak', 'tạm nghỉ dài 4 ngày (ốm) → chuỗi đi xuyên qua', () => {
  const pauses = [{ id: 'p', habitId: null, fromDate: '2026-01-04', toDate: '2026-01-07' }];
  const logs = [...doneRange('2026-01-01', 3), ...doneRange('2026-01-08', 2)];
  const r = computeHabitStreak(H(), logs, pauses, '2026-01-09');
  eq([r.current, r.days['2026-01-05'].status], [5, 'paused']);
});
test('streak', 'timesPerWeek 4: tuần đủ 4 → ngày trống là nghỉ', () => {
  const h = H({ startDate: '2026-11-30', schedule: { type: 'timesPerWeek', n: 4 } });
  const logs = ['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05'].map((d) => L(d));
  const r = computeHabitStreak(h, logs, [], '2026-12-07');
  eq([r.current, r.days['2026-12-02'].status, r.days['2026-12-06'].status], [4, 'rest', 'rest']);
});
test('streak', 'timesPerWeek 4: tuần chỉ 3 → 1 ngày trượt', () => {
  const h = H({ startDate: '2026-11-30', schedule: { type: 'timesPerWeek', n: 4 } });
  const logs = ['2026-11-30', '2026-12-01', '2026-12-03'].map((d) => L(d));
  const r = computeHabitStreak(h, logs, [], '2026-12-07');
  eq([r.days['2026-12-06'].status, r.current], ['miss', 0]);
});
test('streak', 'timesPerWeek giữa tuần: còn kịp thì chưa trượt', () => {
  const h = H({ startDate: '2026-11-30', schedule: { type: 'timesPerWeek', n: 4 } });
  const r = computeHabitStreak(h, [L('2026-11-30')], [], '2026-12-03'); // thứ Năm, còn 4 ngày, cần 3
  eq([r.days['2026-12-01'].status, r.current], ['rest', 1]);
});
test('streak', 'log progress không nối chuỗi và không tăng Tổng', () => {
  const logs = [...doneRange('2026-01-01', 3), L('2026-01-04', 'progress')];
  const r = computeHabitStreak(H(), logs, [], '2026-01-05');
  eq([r.days['2026-01-04'].status, r.total, r.current], ['miss', 3, 0]);
});
test('streak', 'Độ bền: 3 làm / 4 cần làm = 75%', () => {
  const logs = [L('2026-01-01'), L('2026-01-02'), L('2026-01-04')];
  eq(computeHabitStreak(H(), logs, [], '2026-01-04').resilience, 0.75);
});

/* ================= intensity ================= */
const habits4 = ['a', 'b', 'c', 'd'].map((id) => H({ id }));
const all4 = (date, n = 4) => ['a', 'b', 'c', 'd'].slice(0, n).map((id) => L(date, 'done', id));
const D = '2026-01-10';
test('intensity', '4/4 habit, 0 task, 0 focus → 30, bậc 2', () => {
  const r = computeDailyIntensity(D, { habits: habits4, logs: all4(D) });
  eq([r.totalScore, r.band], [30, 2]);
});
test('intensity', '4/4 habit, 5 task, 75 phút → 55, bậc 3', () => {
  const r = computeDailyIntensity(D, { habits: habits4, logs: all4(D), tasks: [0, 1, 2, 3, 4].map((i) => T(D, i)), sessions: [S(D, 75)] });
  eq([r.totalScore, r.band], [55, 3]);
});
test('intensity', '3/4 habit, 8 task, 4 giờ → 80,5', () => {
  const r = computeDailyIntensity(D, { habits: habits4, logs: all4(D, 3), tasks: [...Array(8)].map((_, i) => T(D, i)), sessions: [S(D, 240)] });
  eq(r.totalScore, 80.5);
});
test('intensity', 'E = 0 (toàn ngày nghỉ), 2 giờ focus, 3 task → 30', () => {
  const restAll = habits4.map((h) => ({ ...h, schedule: { type: 'daily', restDays: [0, 1, 2, 3, 4, 5, 6] } }));
  const r = computeDailyIntensity(D, { habits: restAll, tasks: [0, 1, 2].map((i) => T(D, i)), sessions: [S(D, 120)] });
  eq([r.E, r.habitPoints, r.totalScore, r.band], [0, 0, 30, 2]);
});
test('intensity', 'chạm trần focus: 5 giờ → vẫn 48', () => {
  eq(computeDailyIntensity(D, { sessions: [S(D, 300)] }).focusPoints, 48);
});
test('intensity', '10 subtask → 0 điểm', () => {
  const tasks = [...Array(10)].map((_, i) => T(D, i, 'parent'));
  eq(computeDailyIntensity(D, { tasks }).taskPoints, 0);
});
test('intensity', 'ngày quên habit nhưng đủ focus → điểm cao, habit 0', () => {
  const r = computeDailyIntensity(D, { habits: habits4, sessions: [S(D, 240)] });
  eq([r.habitPoints, r.focusPoints, r.band], [0, 48, 3]);
});
test('intensity', 'ngưỡng 5 phút chỉ lọc lúc ghi: phiên đã có trong bảng thì cộng phút', () => {
  const r = computeDailyIntensity(D, { sessions: [S(D, 2)] });
  eq([r.focusMs, r.focusPoints], [120000, 0]);
});
test('intensity', 'log progress (đếm số chưa đủ) không cộng điểm', () => {
  const r = computeDailyIntensity(D, { habits: habits4.slice(0, 1), logs: [L(D, 'progress', 'a')] });
  eq([r.E, r.W, r.habitPoints], [1, 0, 0]);
});
test('intensity', 'bản tối giản = 0,5', () => {
  const r = computeDailyIntensity(D, { habits: habits4.slice(0, 2), logs: [L(D, 'done', 'a'), L(D, 'mini', 'b')] });
  eq(r.habitPoints, 22.5);
});
test('intensity', 'timesPerWeek không kéo điểm ngày không tập', () => {
  const gym = H({ id: 'g', schedule: { type: 'timesPerWeek', n: 4 } });
  const r = computeDailyIntensity(D, { habits: [gym, H({ id: 'a' })], logs: [L(D, 'done', 'a')] });
  eq([r.E, r.habitPoints], [1, 30]);
});
test('intensity', 'ngưỡng bậc', () => eq([0, 0.5, 20, 20.5, 45, 46].map((s) => bandOf(s)), [0, 1, 1, 2, 2, 3]));

/* ================= summary ================= */
test('summary', 'ngày mở: today, today-1, today-2; seal từ today-3', () => {
  eq([isSealable('2026-01-10', '2026-01-12'), isSealable('2026-01-09', '2026-01-12')], [false, true]);
});
test('summary', 'seal hai lần cùng ngày → bất biến', () => {
  const data = { habits: habits4, logs: all4(D) };
  const a = sealDay(D, data, null, 1000);
  const b = sealDay(D, { ...data, sessions: [S(D, 240)] }, a, 2000);
  eq([b.totalScore, b.sealedAt], [30, 1000]);
});
test('summary', 'đổi formulaVersion → ngày cũ không đổi', () => {
  const old = sealDay(D, { habits: habits4, logs: all4(D) }, null, 1000, 1);
  const again = sealDay(D, { habits: habits4, logs: all4(D) }, old, 2000, 2);
  eq([again.formulaVersion, again.band], [1, 2]);
});
test('summary', 'ngày đã seal đọc từ summary, ngày mở tính sống', () => {
  const summaries = new Map([[D, { date: D, band: 1, totalScore: 5 }]]);
  eq(dayIntensity(D, '2026-01-20', {}, summaries).band, 1);
  eq(dayIntensity(D, '2026-01-11', { habits: habits4, logs: all4(D) }, summaries).band, 2);
});

test('intensity', 'v2: nếp Đang giữ không vào E, không vào W', () => {
  const day = '2026-03-02';
  const habits = [
    { id: 'a', startDate: '2026-01-01', schedule: { type: 'daily' } },
    { id: 'b', startDate: '2026-01-01', schedule: { type: 'daily' }, tier: 'keeping' },
  ];
  const logs = [{ habitId: 'b', date: day, status: 'done' }];
  const r = computeDailyIntensity(day, { habits, logs });
  eq(r.E, 1); eq(r.W, 0); eq(r.habitPoints, 0);
  const r2 = computeDailyIntensity(day, { habits, logs: [{ habitId: 'a', date: day, status: 'done' }] });
  eq(r2.habitPoints, 30);
});
