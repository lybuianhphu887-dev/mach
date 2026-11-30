// ui/grid.js — lưới-chuỗi. Bốn kênh, bốn việc:
//  nét nối = mạch (habit đang chọn, màu rượu vang) · nền ô = độ đỉnh (cả ngày, thang Y6)
//  chấm = bản tối giản · viền = trạng thái đặc biệt (hôm nay · nghỉ · tạm nghỉ dài)
import { store, intensityOf } from '../store.js';
import { addDays, weekStart, daysBetween } from '../engine/dates.js';
import { BACKFILL_DAYS } from '../constants.js';
import { fmtDay, fmtNum } from './util.js';
import { t } from '../i18n.js';

const CELL = 36, GAP = 12, STEP = CELL + GAP;

export function renderGrid(habit, weeks, { label = '' } = {}) {
  const today = store.today;
  const first = addDays(weekStart(today), -(weeks - 1) * 7);
  const streak = habit ? store.streaks.get(habit.id) : null;
  const sd = streak?.days || {};
  const W = 7 * STEP - GAP, H = weeks * STEP - GAP + 8;

  const cells = [], thread = [], marks = [];
  const n = weeks * 7;
  for (let i = 0; i < n; i++) {
    const k = addDays(first, i);
    const col = i % 7, row = Math.floor(i / 7);
    const x = col * STEP, y = row * STEP;
    const future = k > today;
    const s = sd[k];

    if (future) {
      cells.push(`<rect class="cell future" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="8"/>`);
      continue;
    }
    const inten = intensityOf(k);
    // Trước khi habit tồn tại và ngày trống trơn: ô rỗng, không giả vờ là một "ngày trống"
    const voidDay = (!s || s.status === 'before') && inten.totalScore === 0;
    const cls = ['cell', voidDay ? 'void' : `b${inten.band}`];
    // Habit N lần/tuần: ngày không tập không phải "ngày nghỉ định kỳ" → không vẽ viền, nét vẫn xuyên qua
    if (s?.status === 'rest' && habit.schedule?.type !== 'timesPerWeek') cls.push('rest');
    if (s?.status === 'paused') cls.push('paused');
    if (k === today) cls.push('today');
    const editable = habit && s && s.status !== 'before' && daysBetween(k, today) <= BACKFILL_DAYS;
    const tip = `${fmtDay(k, { weekday: 'short', day: 'numeric', month: 'numeric' })} · ${t('grid.score', { n: fmtNum(inten.totalScore, 1) })}${s ? ' · ' + t('status.' + s.status) : ''}`;
    cells.push(
      `<rect class="${cls.join(' ')}" ${k === today ? 'id="cell-today"' : ''} x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="8"` +
      (editable ? ` data-act="grid-toggle" data-date="${k}" tabindex="0" role="button"` : '') +
      `><title>${tip}</title></rect>`
    );
    if (s?.status === 'mini') {
      marks.push(`<circle class="dot ${inten.band >= 2 ? 'on-dark' : ''}" cx="${x + CELL / 2}" cy="${y + CELL / 2}" r="4"/>`);
    }

    // Nét nối: đi xuyên qua ô nghỉ khi mạch còn sống
    if ((s?.status === 'rest' || s?.status === 'paused') && s.inStreak) {
      thread.push(seg(x + 4, x + CELL - 4, y + CELL / 2, 'through', i));
    }
    // Nối sang ô kế bên cùng hàng
    if (col < 6) {
      const k2 = addDays(k, 1);
      const s2 = sd[k2];
      if (k2 <= today && s?.inStreak && s2?.inStreak) {
        const dashed = s.status === 'patched' || s2.status === 'patched';
        thread.push(seg(x + CELL, x + STEP, y + CELL / 2, dashed ? 'patched' : 'solid', i));
      }
    }
  }

  // Chặng Bắt Lại: nét mực mảnh chạy dưới ba ô
  for (const rec of streak?.recoveries || []) {
    const keys = [...rec.keys, ...(rec.pendingToday && rec.result === 'active' ? [rec.pendingToday] : [])];
    for (const k of keys) {
      const i = daysBetween(first, k);
      if (i < 0 || i >= n) continue;
      const x = (i % 7) * STEP, y = Math.floor(i / 7) * STEP;
      marks.push(`<line class="recovery" x1="${x + 2}" x2="${x + CELL - 2}" y1="${y + CELL + 4}" y2="${y + CELL + 4}"/>`);
    }
  }

  return `<svg class="grid" viewBox="-3 -3 ${W + 6} ${H + 6}" role="img" aria-label="${label}">
    <g class="cells">${cells.join('')}</g>
    <g class="marks">${marks.join('')}</g>
    <g class="thread" data-habit="${habit?.id || ''}">${thread.join('')}</g>
  </svg>`;
}

function seg(x1, x2, y, kind, i) {
  return `<line class="seg ${kind}" style="--i:${i}" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;
}

/** Nhãn thứ trong tuần phía trên lưới. */
export function weekdayHeader() {
  const base = weekStart(store.today);
  return `<div class="grid-head">${[0, 1, 2, 3, 4, 5, 6]
    .map((i) => `<span>${fmtDay(addDays(base, i), { weekday: 'narrow' })}</span>`).join('')}</div>`;
}
