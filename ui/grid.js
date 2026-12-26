// ui/grid.js — lưới mini kiểu biểu đồ đóng góp: cột = tuần, hàng = thứ (T2 trên → CN dưới).
// MỘT kênh, HAI chế độ (v6):
//   · Cả ngày        → nền ô = độ đỉnh của ngày (thang vàng → đỏ rượu)
//   · Một thói quen  → nền ô = trạng thái của đúng thói quen đó (đã làm · làm gọn · ngày đệm · dở dang · nghỉ · bỏ lỡ)
// Chuỗi đọc bằng các ô liền nhau, không bằng nét vẽ. Ngày tương lai và ngày trước khi có thói quen: không vẽ ô.
// renderMini() dùng chung cho Hôm nay (14 tuần) và Nhìn lại (4 tháng / cả năm). patchMini() cập nhật tại chỗ.
import { store, intensityOf, logOf, activeHabits } from '../store.js';
import { milestoneHits } from './shelf.js';
import { addDays, weekStart, daysBetween } from '../engine/dates.js';
import { BACKFILL_DAYS, SHIELD_EVERY } from '../constants.js';
import { esc, icon, fmtDay } from './util.js';
import { t, getLocale } from '../i18n.js';

// TH chừa hai tầng: nhãn tháng ở trên, vệt mốc đỏ ở dưới — không đè nhau. EDGE: chỗ cho viền ô hôm nay ở cột cuối, khung cuộn ngang trên điện thoại không xén mất
const CELL = 24, GAP = 4, STEP = CELL + GAP, LW = 24, TH = 20, EDGE = 2;

/** Ngày này có điền bù được cho thói quen này không. */
export function isEditable(habit, k) {
  const s = habit ? store.streaks.get(habit.id)?.days[k] : null;
  return !!(s && s.status !== 'before' && k <= store.today && daysBetween(k, store.today) <= BACKFILL_DAYS);
}

/** Class cho một ngày theo chế độ (đề v9.1 §3.5). null = không vẽ ô. half = vẽ thêm nửa ô chia chéo (Làm gọn).
 *  Cả ngày: bậc 0 có fill · 1 · 2 · 3 (Ngày Đỉnh, đỏ). Một nếp: cùng thang ấm — đang dở = vàng, làm gọn = nửa chéo vàng, làm đủ = vàng đậm (không tô mực đen; đỏ để dành cho Ngày Đỉnh / mốc / viền hôm nay).
 *  "Chưa làm" (giấy trống có khung) và "bỏ lỡ" (hõm trống, không khung) khác nhau bằng HÌNH — đọc được cả khi mù màu. */
function cellState(k, habit) {
  if (k > store.today) return null;
  if (!habit) return { cls: `c-${intensityOf(k).band}` };
  if (k < habit.startDate) return null;
  const s = store.streaks.get(habit.id)?.days[k];
  if (!s || s.status === 'before') return null;
  const prog = logOf(habit.id, k)?.status === 'progress';
  switch (s.status) {
    case 'done': return { cls: 'h-done' };
    case 'mini': return { cls: 'h-mini', half: true };
    case 'patched': return { cls: 'c-grace' };
    case 'rest': case 'paused': return { cls: 'c-rest' };
    case 'open': case 'flex': return { cls: prog ? 'h-prog' : 'h-open' };
    default: return { cls: prog ? 'h-prog' : 'h-miss' };
  }
}
/** Nửa ô chia chéo góc dưới-trái (khớp MINI_WEIGHT = 0.5). */
const halfPath = (x, y) => `<path class="half" d="M${x + 1} ${y + CELL - 1}V${y + 2.5}L${x + CELL - 2.5} ${y + CELL - 1}z"/>`;

const monthLabel = (m) => (getLocale() === 'vi' ? `Th${m}` : new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(2026, m - 1, 1)));

/** from/to: khoảng ngày được vẽ (ngày > hôm nay tự bỏ). */
export function renderMini({ from, to, habit, cls = '' }) {
  const col0 = weekStart(from);
  const cols = Math.floor(daysBetween(col0, weekStart(to)) / 7) + 1;
  const W = LW + cols * STEP - GAP + EDGE, H = TH + 7 * STEP - GAP + EDGE;
  const cells = [], halves = [], months = [], mdiv = [];
  const X = (c) => LW + c * STEP - GAP / 2, Y = (r) => TH + r * STEP - GAP / 2, BOT = Y(7);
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
      // D1 · vạch chia tháng: bậc thang nằm trong khe giữa các ô, không đè ô nào
      if (k.endsWith('-01') && addDays(k, -1) >= from) mdiv.push(`M${X(c)} ${BOT}V${Y(r)}${r > 0 ? `H${X(c + 1)}${c + 1 < cols ? `V${Y(0)}` : ''}` : ''}`);
      const st = cellState(k, habit);
      if (!st) continue;
      const x = LW + c * STEP, y = TH + r * STEP;
      const extra = (k === store.today ? ' today' : '') + (k === store.pinnedDate ? ' pinned' : '');
      cells.push(`<rect class="cell ${st.cls}${extra}" data-date="${k}" data-act="day-open" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3"${k === store.today ? ` tabindex="0" role="button" aria-label="${esc(`${t('strip.today')}: ${fmtDay(k)}`)}"` : ''}/>`);
      if (st.half) halves.push(halfPath(x, y));
    }
  }
  // D3 · vệt mốc: gạch đỏ 6×2 trên cột tuần có mốc rơi vào; rê vào hiện tên mốc (title)
  const byCol = new Map();
  for (const x of milestoneHits(habit ? [habit] : activeHabits())) {
    if (x.date < from || x.date > to) continue;
    const c = Math.floor(daysBetween(col0, weekStart(x.date)) / 7);
    byCol.set(c, [...(byCol.get(c) || []), `${x.m} · ${t('ms.' + x.m)} — ${x.name}`]); // esc-ok: esc khi ghép vào <title>
  }
  const ticks = [...byCol].map(([c, names]) => `<g class="ms-tick"><title>${esc(names.join('\n'))}</title><rect class="ms-hit" x="${LW + c * STEP}" y="${TH - 9}" width="${CELL}" height="9"/><rect class="ms-bar" x="${LW + c * STEP + (CELL - 6) / 2}" y="${TH - 3}" width="6" height="2"/></g>`).join('');
  const wd = [1, 3, 5].map((r) => `<text class="wl" x="${LW - 5}" text-anchor="end" y="${TH + r * STEP + 16}">${t('wd.' + ((r + 1) % 7))}</text>`).join('');
  return `<svg class="mini ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('grid.aria', { n: cols }))}">
    <g class="labels">${months.join('')}${wd}</g>
    ${mdiv.length ? `<path class="mdiv" d="${mdiv.join('')}"/>` : ''}
    <g class="cells">${cells.join('')}</g>
    <g class="halves">${halves.join('')}</g>
    ${ticks ? `<g class="ms-ticks">${ticks}</g>` : ''}
  </svg>`;
}

/** D2 · dẫn hướng: làm sáng nhạt cả hàng và cột của ô đang rê/ghim — dải nền --desk NẰM DƯỚI ô (không đổi màu ô = không đổi dữ liệu).
 *  Đề v11 §5.2: HAI thanh HTML cố định nằm dưới SVG, chỉ dịch bằng translate3d → không tạo nút, không Layout khi rê.
 *  Kích thước + vị trí SVG đo một lần rồi nhớ; đo lại khi đổi SVG (vẽ lại) hoặc khi cửa sổ đổi cỡ. */
let xhGeo = null;
const xhWatch = 'ResizeObserver' in self ? new ResizeObserver(() => { xhGeo = null; }) : null; // đổi cỡ thì đo lại; rê chuột không phải hỏi bố cục
addEventListener('resize', () => { xhGeo = null; });
export function crosshair(svg, cell) {
  const wrap = svg?.parentElement;
  if (!wrap) return;
  let xh = wrap.querySelector(':scope > .xh');
  if (!cell) { if (xh) { xh.hidden = true; xh.classList.remove('on'); } return; }
  if (!xh) {
    xh = document.createElement('div');
    xh.className = 'xh'; xh.setAttribute('aria-hidden', 'true');
    xh.innerHTML = '<i class="xh-c"></i><i class="xh-r"></i>';
    wrap.prepend(xh);
    xhGeo = null;
  }
  if (!xhGeo || xhGeo.svg !== svg || (!xhWatch && xhGeo.w !== svg.clientWidth)) {
    if (xhGeo?.svg !== svg) { xhWatch?.disconnect(); xhWatch?.observe(svg); }
    const vb = svg.viewBox.baseVal, k = svg.clientWidth / vb.width;
    const sr = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect(); // SVG không có offsetLeft — đo một lần, nhớ lại
    xhGeo = { svg, w: svg.clientWidth, k, left: sr.left - wr.left - wrap.clientLeft + wrap.scrollLeft, top: sr.top - wr.top - wrap.clientTop + wrap.scrollTop };
    const [c, r] = xh.children;
    c.style.width = `${STEP * k}px`; c.style.height = `${7 * STEP * k}px`;
    r.style.width = `${(vb.width - EDGE - LW + GAP) * k}px`; r.style.height = `${STEP * k}px`;
  }
  const { k, left, top } = xhGeo;
  const x = +cell.getAttribute('x'), y = +cell.getAttribute('y');
  xh.children[0].style.transform = `translate3d(${left + (x - GAP / 2) * k}px, ${top + (TH - GAP / 2) * k}px, 0)`;
  xh.children[1].style.transform = `translate3d(${left + (LW - GAP / 2) * k}px, ${top + (y - GAP / 2) * k}px, 0)`;
  if (xh.hidden) { xh.hidden = false; xh.classList.add('on'); }
}

/** Cập nhật tại chỗ: chỉ đổi class ô nào thực sự đổi; vẽ lại lớp nửa ô. */
export function patchMini(svg, habit) {
  if (!svg) return;
  const halves = [];
  for (const el of svg.querySelectorAll('rect[data-date]')) {
    const k = el.dataset.date;
    const st = cellState(k, habit);
    if (!st) { if (el.getAttribute('class') !== 'cell gone') el.setAttribute('class', 'cell gone'); continue; }
    const want = `cell ${st.cls}${k === store.today ? ' today' : ''}${k === store.pinnedDate ? ' pinned' : ''}${el.classList.contains('hover') ? ' hover' : ''}`;
    if (el.getAttribute('class') !== want) el.setAttribute('class', want);
    if (st.half) halves.push(halfPath(+el.getAttribute('x'), +el.getAttribute('y')));
  }
  svg.querySelector('.halves').innerHTML = halves.join('');
}

/** Thanh chuyển chế độ: tab vuông nhỏ, không pill. Tab đang chọn hiện rõ — thay cho nhãn "đang xem". */
export function modeTabs(habits) {
  if (!habits.length) return ''; // chưa có thói quen: không có gì để chuyển chế độ
  const cur = store.gridMode;
  const tab = (id, label) => `<button type="button" role="tab" class="mtab ${cur === id ? 'on' : ''}" aria-selected="${cur === id}" data-act="grid-mode" data-id="${id}">${label}</button>`;
  // Đề v9.1 §3.7·4: Cả ngày + tối đa 5 nếp Đang gây dựng, rồi một nút "Đang giữ ▾" mở danh sách nếp Đang giữ
  const building = habits.filter((h) => h.tier !== 'keeping');
  const keeping = habits.filter((h) => h.tier === 'keeping');
  const curKeep = keeping.find((h) => h.id === cur);
  const more = keeping.length ? `<button type="button" class="mtab mtab-keep" data-act="grid-keeping" aria-haspopup="menu" aria-expanded="false">${t('tier.keeping')}${icon.chevronDown}</button>` : '';
  return `<div class="mtabs" role="tablist" aria-label="${esc(t('grid.modes'))}">${tab('day', t('grid.allDay'))}${building.map((h) => tab(h.id, esc(h.name))).join('')}${curKeep ? tab(curKeep.id, esc(curKeep.name)) : ''}${more}</div>`;
}

/** Chú giải chân lưới — đổi theo chế độ, để màu luôn được khai báo đúng nghĩa ngay lúc đang nhìn. */
export function legendHtml(habit) {
  const sw = (c) => `<i class="sw ${c}"></i>`;
  if (!habit) {
    // Bộ ngôn ngữ chốt (đợt 7) · đề v12 §4.5: câu nhân-quả còn thiếu — ô đậm theo BA thứ, không phải một
    return `<span></span><span class="scale">${t('legend.less')} ${sw('c-0')}${sw('c-1')}${sw('c-2')}${sw('c-3')} ${t('legend.more')}</span>
      <small class="lg-hint">${t('legend.dayHint')}</small><small class="lg-tap">${t('legend.tapHint')}</small>`;
  }
  const st = store.streaks.get(habit.id);
  const counter = habit.kind === 'counter';
  const rule = t('legend.graceRule', { n: SHIELD_EVERY });
  const item = (c, k) => `<span class="lg-i">${sw(c)} ${t(k)}</span>`;
  return `<span title="${esc(rule)}">${t('legend.shields')} ${sw('c-grace')} × ${st?.shields ?? 0} <small class="rule">· ${rule}</small></span>
    <span class="scale">${item('h-done', 'legend.done')}${item('h-mini', 'legend.mini')}${item('c-grace', 'legend.shield')}${counter ? item('h-prog', 'legend.progress') : ''}${item('h-open', 'legend.open')}${item('h-miss', 'legend.miss')}</span>
    <small class="lg-tap">${t('legend.tapHint')}</small>`;
}
