// ui/grid.js — lưới mini kiểu biểu đồ đóng góp: cột = tuần, hàng = thứ (T2 trên → CN dưới).
// MỘT kênh, HAI chế độ (v6):
//   · Cả ngày        → nền ô = độ đỉnh của ngày (thang vàng → đỏ rượu)
//   · Một thói quen  → nền ô = trạng thái của đúng thói quen đó (đã làm · làm gọn · ngày đệm · dở dang · nghỉ · bỏ lỡ)
// Chuỗi đọc bằng các ô liền nhau, không bằng nét vẽ. Ngày tương lai và ngày trước khi có thói quen: không vẽ ô.
// renderMini() dùng chung cho Hôm nay (14 tuần) và Nhìn lại (4 tháng / cả năm). patchMini() cập nhật tại chỗ.
import { store, intensityOf, logOf } from '../store.js';
import { addDays, weekStart, daysBetween } from '../engine/dates.js';
import { BACKFILL_DAYS, SHIELD_EVERY } from '../constants.js';
import { esc } from './util.js';
import { t, getLocale } from '../i18n.js';

const CELL = 24, GAP = 4, STEP = CELL + GAP, LW = 24, TH = 16;

/** Ngày này có điền bù được cho thói quen này không. */
export function isEditable(habit, k) {
  const s = habit ? store.streaks.get(habit.id)?.days[k] : null;
  return !!(s && s.status !== 'before' && k <= store.today && daysBetween(k, store.today) <= BACKFILL_DAYS);
}

/** Class + chấm cho một ngày theo chế độ. null = không vẽ ô. */
function cellState(k, habit) {
  if (k > store.today) return null;
  if (!habit) return { cls: `c-${intensityOf(k).band}`, dot: false };
  if (k < habit.startDate) return null;
  const s = store.streaks.get(habit.id)?.days[k];
  if (!s || s.status === 'before') return null;
  const prog = logOf(habit.id, k)?.status === 'progress';
  switch (s.status) {
    case 'done': return { cls: 'c-3', dot: false };
    case 'mini': return { cls: 'c-2', dot: true };
    case 'patched': return { cls: 'c-grace', dot: false };
    case 'rest': case 'paused': return { cls: 'c-rest', dot: false };
    case 'open': return { cls: prog ? 'c-1' : 'c-0', dot: false };
    default: return { cls: prog ? 'c-1' : 'c-miss', dot: false }; // bỏ lỡ: không bao giờ tô đỏ
  }
}

const monthLabel = (m) => (getLocale() === 'vi' ? `Th${m}` : new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(2026, m - 1, 1)));

/** from/to: khoảng ngày được vẽ (ngày > hôm nay tự bỏ). */
export function renderMini({ from, to, habit, cls = '' }) {
  const col0 = weekStart(from);
  const cols = Math.floor(daysBetween(col0, weekStart(to)) / 7) + 1;
  const W = LW + cols * STEP - GAP, H = TH + 7 * STEP - GAP;
  const cells = [], dots = [], months = [];
  let lastLabelCol = -9;
  // Cột đầu chỉ mang nhãn tháng khi trong 2 cột kế tiếp không có ngày mùng 1 (không để nhãn đầu nuốt nhãn thật)
  const firstMonthCol = (() => { for (let c = 0; c < Math.min(cols, 3); c++) for (let r = 0; r < 7; r++) { const k = addDays(col0, c * 7 + r); if (k.endsWith('-01') && k >= from && k <= to) return c; } return 99; })();
  for (let c = 0; c < cols; c++) {
    const wk = addDays(col0, c * 7);
    for (let r = 0; r < 7; r++) {
      const k = addDays(wk, r);
      if ((k.endsWith('-01') || (c === 0 && k === from && firstMonthCol > 2)) && k >= from && k <= to && c - lastLabelCol >= 3) {
        months.push(`<text class="ml" x="${LW + c * STEP}" y="12">${monthLabel(Number(k.slice(5, 7)))}</text>`);
        lastLabelCol = c;
        break;
      }
    }
    for (let r = 0; r < 7; r++) {
      const k = addDays(wk, r);
      if (k < from || k > to) continue;
      const st = cellState(k, habit);
      if (!st) continue;
      const x = LW + c * STEP, y = TH + r * STEP;
      const extra = (k === store.today ? ' today' : '') + (k === store.pinnedDate ? ' pinned' : '');
      cells.push(`<rect class="cell ${st.cls}${extra}" data-date="${k}" data-act="day-open" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3"${k === store.today ? ' tabindex="0" role="button"' : ''}/>`);
      if (st.dot) dots.push(`<circle class="dot" cx="${x + CELL - 5}" cy="${y + CELL - 5}" r="2.6"/>`);
    }
  }
  const wd = [1, 3, 5].map((r) => `<text class="wl" x="${LW - 6}" text-anchor="end" y="${TH + r * STEP + 16}">${t('wd.' + ((r + 1) % 7))}</text>`).join('');
  return `<svg class="mini ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('grid.aria', { n: cols }))}">
    <g class="labels">${months.join('')}${wd}</g>
    <g class="cells">${cells.join('')}</g>
    <g class="dots">${dots.join('')}</g>
  </svg>`;
}

/** Cập nhật tại chỗ: chỉ đổi class ô nào thực sự đổi; vẽ lại lớp chấm. */
export function patchMini(svg, habit) {
  if (!svg) return;
  const dots = [];
  for (const el of svg.querySelectorAll('rect[data-date]')) {
    const k = el.dataset.date;
    const st = cellState(k, habit);
    if (!st) { if (el.getAttribute('class') !== 'cell gone') el.setAttribute('class', 'cell gone'); continue; }
    const want = `cell ${st.cls}${k === store.today ? ' today' : ''}${k === store.pinnedDate ? ' pinned' : ''}${el.classList.contains('hover') ? ' hover' : ''}`;
    if (el.getAttribute('class') !== want) el.setAttribute('class', want);
    if (st.dot) {
      const x = +el.getAttribute('x'), y = +el.getAttribute('y');
      dots.push(`<circle class="dot" cx="${x + CELL - 5}" cy="${y + CELL - 5}" r="2.6"/>`);
    }
  }
  svg.querySelector('.dots').innerHTML = dots.join('');
}

/** Thanh chuyển chế độ: tab vuông nhỏ, không pill. Tab đang chọn hiện rõ — thay cho nhãn "đang xem". */
export function modeTabs(habits) {
  if (!habits.length) return ''; // chưa có thói quen: không có gì để chuyển chế độ
  const cur = store.gridMode;
  const tab = (id, label) => `<button type="button" role="tab" class="mtab ${cur === id ? 'on' : ''}" aria-selected="${cur === id}" data-act="grid-mode" data-id="${id}">${label}</button>`;
  return `<div class="mtabs" role="tablist" aria-label="${esc(t('grid.modes'))}">${tab('day', t('grid.allDay'))}${habits.map((h) => tab(h.id, esc(h.name))).join('')}</div>`;
}

/** Chú giải chân lưới — đổi theo chế độ, để màu luôn được khai báo đúng nghĩa ngay lúc đang nhìn. */
export function legendHtml(habit) {
  const sw = (c, dot = false) => `<i class="sw ${c}">${dot ? '<b></b>' : ''}</i>`;
  if (!habit) {
    return `<span></span><span class="scale">${t('legend.less')} ${sw('c-0')}${sw('c-1')}${sw('c-2')}${sw('c-3')} ${t('legend.more')}</span>`;
  }
  const st = store.streaks.get(habit.id);
  const counter = habit.kind === 'counter';
  const rule = t('legend.graceRule', { n: SHIELD_EVERY });
  return `<span title="${esc(rule)}">${t('legend.shields')} ${sw('c-grace')} × ${st?.shields ?? 0} <small class="rule">· ${rule}</small></span>
    <span class="scale">${t('legend.done')} ${sw('c-3')} · ${t('legend.mini')} ${sw('c-2', true)} · ${t('legend.shield')} ${sw('c-grace')}${counter ? ` · ${t('legend.progress')} ${sw('c-1')}` : ''} · ${t('legend.miss')} ${sw('c-miss')}</span>`;
}
