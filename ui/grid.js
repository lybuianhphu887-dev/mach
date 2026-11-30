// ui/grid.js — lưới-chuỗi. Bốn kênh, bốn việc:
//  nét nối = mạch (thói quen đang chọn, đỏ sâu có viền bọc) · nền ô = nhiệt của ngày (cả ngày)
//  chấm = làm gọn · viền = trạng thái đặc biệt (hôm nay · nghỉ · tạm nghỉ dài)
// Có hai đường: renderGrid() vẽ lần đầu, patchGrid() cập nhật tại chỗ để transition chạy được.
import { store, intensityOf } from '../store.js';
import { addDays, weekStart, daysBetween } from '../engine/dates.js';
import { BACKFILL_DAYS } from '../constants.js';
import { fmtDay } from './util.js';
import { t } from '../i18n.js';

// Ô ~64px, khe 8px ở bề rộng 520px
const CELL = 64, GAP = 8, STEP = CELL + GAP, HOOK = 6;

const totalLogsToday = () => (store.data.idx.logsByDate.get(store.today) || []).length;

function firstDay(weeks) { return addDays(weekStart(store.today), -(weeks - 1) * 7); }

/** Trạng thái hiển thị của mọi ô + nét nối, dùng chung cho vẽ lần đầu và cập nhật tại chỗ. */
function model(habit, weeks) {
  const today = store.today;
  const first = firstDay(weeks);
  const streak = habit ? store.streaks.get(habit.id) : null;
  const sd = streak?.days || {};
  const flex = habit?.schedule?.type === 'timesPerWeek';
  const breathing = totalLogsToday() === 0 && store.data.habits.length > 0;
  let todayXY = null;
  const n = weeks * 7;
  const cells = [], marks = [], segs = [];

  for (let i = 0; i < n; i++) {
    const k = addDays(first, i);
    const col = i % 7, row = Math.floor(i / 7);
    const x = col * STEP, y = row * STEP;
    const s = sd[k];
    if (k > today) { cells.push({ k, x, y, cls: 'cell future', editable: false }); continue; }

    const inten = intensityOf(k);
    const voidDay = (!s || s.status === 'before') && inten.totalScore === 0;
    const cls = ['cell', voidDay ? 'void' : `b${inten.band}`];
    if (s?.status === 'rest' && !flex) cls.push('rest'); // N buổi/tuần: ngày không tập không phải ngày nghỉ cố định
    if (s?.status === 'paused') cls.push('paused');
    if (k === today) { cls.push('today'); todayXY = { x, y }; }
    const editable = !!(habit && s && s.status !== 'before' && daysBetween(k, today) <= BACKFILL_DAYS);
    cells.push({ k, x, y, cls: cls.join(' '), editable, band: inten.band, past: true });

    if (s?.status === 'mini') marks.push(`<circle class="dot ${inten.band === 3 ? 'on3' : ''}" cx="${x + CELL / 2}" cy="${y + CELL / 2}" r="5"/>`);

    // Nét đi xuyên qua ô nghỉ khi mạch còn sống
    if ((s?.status === 'rest' || s?.status === 'paused') && s.inStreak) segs.push([x + 8, x + CELL - 8, y + CELL / 2, 'solid', i]);

    const k2 = addDays(k, 1), s2 = sd[k2];
    if (k2 <= today && s?.inStreak && s2?.inStreak) {
      const kind = s.status === 'patched' || s2.status === 'patched' ? 'patched' : 'solid';
      if (col < 6) segs.push([x + CELL, x + STEP, y + CELL / 2, kind, i]);
      else if (i + 1 < n) {
        // Móc nối qua mép tuần: thoát ra mép phải hàng trên, vào mép trái hàng dưới
        segs.push([x + CELL, x + CELL + HOOK, y + CELL / 2, kind, i]);
        segs.push([-HOOK, 0, y + STEP + CELL / 2, kind, i + 1]);
      }
    }
  }

  for (const rec of streak?.recoveries || []) {
    const keys = [...rec.keys, ...(rec.pendingToday && rec.result === 'active' ? [rec.pendingToday] : [])];
    for (const k of keys) {
      const i = daysBetween(first, k);
      if (i < 0 || i >= n) continue;
      const x = (i % 7) * STEP, y = Math.floor(i / 7) * STEP;
      marks.push(`<line class="recovery" x1="${x + 2}" x2="${x + CELL - 2}" y1="${y + CELL + 4}" y2="${y + CELL + 4}"/>`);
    }
  }

  // Casing vẽ trước hết, sợi đè sau → viền bọc không che sợi kế bên
  const line = (cls, [x1, x2, y, kind, i]) => `<line class="${cls}${cls === 'seg' && kind === 'patched' ? ' patched' : ''}" style="--i:${i}" x1="${x1}" x2="${x2}" y1="${y}" y2="${y}"/>`;
  const thread = segs.map((s) => line('casing', s)).join('') + segs.map((s) => line('seg', s)).join('');
  return { cells, marks: marks.join(''), thread, breathing, todayXY };
}

function dayNumber(k) {
  const d = Number(k.slice(8));
  return d === 1 || d % 5 === 0 || k === store.today ? d : null;
}

/** Ngày này có điền bù được cho thói quen đang chọn không. */
export function isEditable(habit, k) {
  const s = habit ? store.streaks.get(habit.id)?.days[k] : null;
  return !!(s && s.status !== 'before' && k <= store.today && daysBetween(k, store.today) <= BACKFILL_DAYS);
}

export function renderGrid(habit, weeks) {
  const m = model(habit, weeks);
  const W = 7 * STEP - GAP, H = weeks * STEP - GAP + 8;
  const cells = m.cells.map((c) => {
    const dn = dayNumber(c.k);
    // Bấm ô = mở chi tiết ngày (điền bù làm trong thanh chi tiết, không tick nhầm khi chỉ muốn xem)
    return `<rect class="${c.cls}${c.k === store.pinnedDate ? ' pinned' : ''}" data-date="${c.k}" ${c.k === store.today ? 'id="cell-today"' : ''} x="${c.x}" y="${c.y}" width="${CELL}" height="${CELL}" rx="10"` +
      (c.past ? ` data-act="day-open" tabindex="0" role="button" aria-label="${fmtDay(c.k)}"` : '') + '/>' +
      (dn ? `<text class="dn ${c.k === store.today ? 't' : ''}" x="${c.x + 7}" y="${c.y + 16}">${dn}</text>` : '');
  }).join('');
  return `<svg class="grid ${m.breathing ? 'breathing' : ''}" viewBox="${-HOOK - 3} -3 ${W + 2 * HOOK + 6} ${H + 6}" role="img" aria-label="${t('grid.aria')}">
    <g class="cells">${cells}</g>
    <g class="marks">${m.marks}</g>
    <g class="thread">${m.thread}</g>
    ${overlay(m.todayXY)}
  </svg>`;
}

/** Lớp phủ ô hôm nay: nhịp thở + mực lan chỉ animate opacity/transform trên lớp riêng, không vẽ lại ô. */
function overlay(xy) {
  if (!xy) return '<g class="overlay"></g>';
  return `<g class="overlay">
    <rect class="today-pulse" x="${xy.x - 3}" y="${xy.y - 3}" width="${CELL + 6}" height="${CELL + 6}" rx="12"/>
    <rect class="bleed-ring" x="${xy.x}" y="${xy.y}" width="${CELL}" height="${CELL}" rx="10"/>
  </g>`;
}

/** Cập nhật tại chỗ: chỉ đổi class ô nào thực sự đổi (để transition 240ms chạy), vẽ lại sợi chỉ. */
export function patchGrid(svg, habit, weeks, { animate = false } = {}) {
  if (!svg) return;
  const m = model(habit, weeks);
  for (const c of m.cells) {
    const el = svg.querySelector(`rect[data-date="${c.k}"]`);
    if (!el) continue;
    const extra = (el.classList.contains('hover') ? ' hover' : '') + (c.k === store.pinnedDate ? ' pinned' : '');
    if (el.getAttribute('class') !== c.cls + extra) el.setAttribute('class', c.cls + extra);
  }
  svg.classList.toggle('breathing', m.breathing);
  svg.querySelector('.marks').innerHTML = m.marks;
  const th = svg.querySelector('.thread');
  th.classList.remove('animate');
  th.innerHTML = m.thread;
  if (animate) { void th.getBoundingClientRect(); th.classList.add('animate'); }
}

/** Nhãn thứ trong tuần phía trên lưới. */
export function weekdayHeader() {
  const base = weekStart(store.today);
  return `<div class="grid-head">${[0, 1, 2, 3, 4, 5, 6]
    .map((i) => `<span>${fmtDay(addDays(base, i), { weekday: 'narrow' })}</span>`).join('')}</div>`;
}
