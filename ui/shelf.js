// ui/shelf.js — Kệ Kỷ Niệm. Mỗi mốc Tổng ngày đã đạt là một thẻ, kèm một lát cắt THẬT của lưới.
// Mốc là mục tiêu công khai nên được hiện khoảng cách ("còn N ngày") — khác với Ngày Đỉnh.
import { store, intensityOf } from '../store.js';
import { addDays } from '../engine/dates.js';
import { esc, fmtDay } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES } from '../constants.js';

const SLICE_DAYS = 14;

export function renderShelf(habit) {
  const st = store.streaks.get(habit.id);
  const dates = store.data.logs.filter((l) => l.habitId === habit.id).map((l) => l.date).sort();
  const reached = MILESTONES.filter((m) => st.total >= m);
  const next = MILESTONES.find((m) => st.total < m);
  const cards = reached.map((m) => card(habit, m, dates[0] || habit.startDate, dates[m - 1] || store.today, st));
  if (next) cards.push(todo(habit, next, st.total, reached[reached.length - 1] || 0));
  return `<h2 class="col-title">${t('shelf.title')}</h2><div class="shelf">${cards.join('')}</div>`;
}

const short = (k) => fmtDay(k, { day: 'numeric', month: 'numeric', year: '2-digit' });

function card(habit, m, from, to, st) {
  return `<article class="keepsake">
    ${illustration(m)}
    <span class="num">${m}</span>
    <span class="who">${esc(habit.name)}</span>
    <span class="when">${t('shelf.range', { from: short(from), to: short(to) })}</span>
    ${slice(to, st)}
  </article>`;
}

function todo(habit, m, total, prev) {
  const pct = Math.max(4, Math.round(((total - prev) / (m - prev)) * 100));
  return `<article class="keepsake todo">
    ${illustration(m)}
    <span class="num">${m}</span>
    <span class="who">${esc(habit.name)}</span>
    <span class="when">${t('shelf.left', { n: m - total })}</span>
    <div class="bar"><i style="width:${pct}%"></i></div>
  </article>`;
}

/** 14 ngày kết thúc ở ngày đạt mốc: nền = nhiệt của ngày, sợi = mạch của thói quen. */
function slice(end, st) {
  const C = 9, G = 3, S = C + G;
  const cells = [], segs = [];
  for (let i = 0; i < SLICE_DAYS; i++) {
    const k = addDays(end, i - SLICE_DAYS + 1);
    const b = intensityOf(k).band;
    const x = i * S;
    cells.push(`<rect class="c${b}" x="${x}" y="0" width="${C}" height="${C}" rx="2"/>`);
    const a = st.days[k], n = st.days[addDays(k, 1)];
    if (i < SLICE_DAYS - 1 && a?.inStreak && n?.inStreak) segs.push([x + C, x + S]);
  }
  const ln = (cls) => segs.map(([a, b]) => `<line class="${cls}" x1="${a}" x2="${b}" y1="4.5" y2="4.5"/>`).join('');
  return `<svg class="slice" viewBox="-1 -1 ${SLICE_DAYS * S - G + 2} ${C + 2}" aria-hidden="true">${cells.join('')}${ln('casing')}${ln('seg')}</svg>`;
}

/* ---------- Minh hoạ nét mảnh: không cúp, không huy chương, không ngọn lửa ---------- */
const P = {
  // 7 — bảy mũi khâu kéo căng trên một đường vải
  7: `<rect class="blk" x="14" y="26" width="96" height="26" rx="4"/>
      <path class="ln" d="M8 40 Q60 34 112 40"/>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path class="ln" d="M${18 + i * 14} 31 L${24 + i * 14} 47"/>`).join('')}`,
  // 21 — ba nút thắt trên một sợi dây
  21: `<rect class="blk" x="20" y="22" width="88" height="28" rx="4"/>
       <path class="ln" d="M6 36 C30 26 40 46 60 36 S90 26 114 36"/>
       ${[30, 60, 90].map((x) => `<circle class="ln" cx="${x}" cy="${x === 60 ? 36 : 32}" r="4.5"/>`).join('')}`,
  // 30 — một sợi dây quấn đủ trọn một vòng quanh trục
  30: `<rect class="blk" x="40" y="12" width="44" height="46" rx="4"/>
       <path class="ln" d="M56 6 V58 M64 6 V58"/>
       <ellipse class="ln" cx="60" cy="32" rx="26" ry="8"/>
       <path class="ln" d="M86 32 C96 34 100 44 108 50"/>`,
  // 66 — một mảnh vải dệt ô vuông
  66: `<rect class="blk" x="44" y="14" width="42" height="42" rx="3"/>
       <rect class="ln" x="40" y="10" width="40" height="40" rx="2"/>
       <path class="ln" d="M40 20 H80 M40 30 H80 M40 40 H80 M50 10 V50 M60 10 V50 M70 10 V50"/>`,
  // 100 — một chồng đá xếp cân bằng
  100: `<rect class="blk" x="38" y="18" width="50" height="42" rx="6"/>
        <ellipse class="ln" cx="60" cy="52" rx="26" ry="6"/>
        <ellipse class="ln" cx="57" cy="40" rx="19" ry="5"/>
        <ellipse class="ln" cx="62" cy="30" rx="13" ry="4.5"/>
        <ellipse class="ln" cx="59" cy="21" rx="7" ry="3.5"/>`,
  // 200 — một ống chỉ quấn đầy
  200: `<rect class="blk" x="44" y="14" width="40" height="44" rx="4"/>
        <path class="ln" d="M38 10 H82 M38 54 H82 M46 10 V54 M74 10 V54"/>
        ${[18, 24, 30, 36, 42, 48].map((y) => `<path class="ln" d="M46 ${y} H74"/>`).join('')}`,
  // 365 — một vòng khâu khép kín đủ một năm
  365: `<rect class="blk" x="40" y="14" width="46" height="46" rx="23"/>
        <circle class="ln" cx="60" cy="32" r="20"/>
        ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI; return `<path class="ln" d="M${(60 + Math.cos(a) * 16).toFixed(1)} ${(32 + Math.sin(a) * 16).toFixed(1)} L${(60 + Math.cos(a) * 24).toFixed(1)} ${(32 + Math.sin(a) * 24).toFixed(1)}"/>`; }).join('')}`,
  // 500 — một bím tóc ba sợi
  500: `<rect class="blk" x="18" y="22" width="90" height="28" rx="4"/>
        <path class="ln" d="M10 32 C25 20 35 44 50 32 S75 20 90 32 S105 44 112 38"/>
        <path class="ln" d="M10 32 C25 44 35 20 50 32 S75 44 90 32 S105 20 112 26"/>`,
  // 1000 — một tấm chăn chần gấp ba
  1000: `<rect class="blk" x="34" y="18" width="58" height="40" rx="4"/>
         <rect class="ln" x="30" y="36" width="60" height="14" rx="3"/>
         <rect class="ln" x="34" y="24" width="52" height="12" rx="3"/>
         <rect class="ln" x="38" y="12" width="44" height="12" rx="3"/>
         <path class="ln" d="M36 43 H84" stroke-dasharray="3 3"/>`,
};

function illustration(m) {
  return `<svg class="ill" viewBox="0 0 120 64" aria-hidden="true">${P[m] || P[7]}</svg>`;
}
