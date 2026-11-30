// ui/shelf.js — Kệ Kỷ Niệm + Thẻ mốc sắp tới. Cùng một bộ hình, như cùng một hoạ sĩ.
// Mốc là mục tiêu công khai nên được hiện khoảng cách ("còn N ngày") — khác với Ngày Đỉnh.
import { store, intensityOf } from '../store.js';
import { addDays } from '../engine/dates.js';
import { esc, fmtDay } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES } from '../constants.js';

const SLICE_DAYS = 14;
const DAY_MS = 86400000;

/* ================= Dữ liệu mốc ================= */
function doneDates(habitId) {
  return store.data.logs.filter((l) => l.habitId === habitId).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Mốc vừa chạm trong 24 giờ qua (theo lúc đánh dấu lần thứ N), nếu có. */
export function recentMilestone(habit) {
  const st = store.streaks.get(habit.id);
  const logs = doneDates(habit.id);
  for (const m of [...MILESTONES].reverse()) {
    if (st.total < m || !logs[m - 1]) continue;
    const at = logs[m - 1].checkedAtUtc || 0;
    return Date.now() - at < DAY_MS ? { m, at, habit } : null;
  }
  return null;
}

export function nextMilestone(habit) {
  const total = store.streaks.get(habit.id).total;
  const m = MILESTONES.find((x) => x > total);
  return m ? { m, total, left: m - total } : null;
}

/* ================= Kệ Kỷ Niệm (tab Nhìn lại) ================= */
export function renderShelf(habit) {
  const st = store.streaks.get(habit.id);
  const logs = doneDates(habit.id);
  const reached = MILESTONES.filter((m) => st.total >= m);
  const next = MILESTONES.find((m) => st.total < m);
  const cards = reached.map((m) => card(habit, m, logs[0]?.date || habit.startDate, logs[m - 1]?.date || store.today, st));
  if (next) cards.push(todoCard(habit, next, st.total, reached[reached.length - 1] || 0));
  return `<h2 class="col-title">${t('shelf.title')}</h2><div class="shelf">${cards.join('')}</div>`;
}

const short = (k) => fmtDay(k, { day: 'numeric', month: 'numeric', year: '2-digit' });

function card(habit, m, from, to, st) {
  return `<article class="keepsake">
    ${illustration(m)}
    <span class="num">${m}</span>
    <span class="ms-name">${t('ms.' + m)}</span>
    <span class="who">${esc(habit.name)}</span>
    <span class="when">${t('shelf.range', { from: short(from), to: short(to) })}</span>
    ${slice(to, st)}
  </article>`;
}

function todoCard(habit, m, total, prev) {
  const pct = Math.max(4, Math.round(((total - prev) / (m - prev)) * 100));
  return `<article class="keepsake todo">
    ${illustration(m, total / m)}
    <span class="num">${m}</span>
    <span class="ms-name">${t('ms.' + m)}</span>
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

/* ================= Thẻ mốc sắp tới (đáy cột phải, màn Hôm nay) ================= */
export function nextCardHtml(habit) {
  if (!habit) return '';
  const just = recentMilestone(habit);
  if (just) {
    return `<aside class="next-card" id="next-card" data-m="${just.m}" data-state="done">
      ${illustration(just.m, 1)}
      <span class="k">${t('milestone.reached', { n: just.m })}</span>
      <span class="name">${t('ms.' + just.m)}</span>
      <span class="left"><a href="#/review">${t('milestone.viewCard')}</a></span>
    </aside>`;
  }
  const n = nextMilestone(habit);
  if (!n) return '';
  return `<aside class="next-card" id="next-card" data-m="${n.m}" data-state="todo">
    ${illustration(n.m, n.total / n.m)}
    <span class="k">${t('milestone.next', { n: n.m, name: esc(habit.name) })}</span>
    <span class="name">${t('ms.' + n.m)}</span>
    <span class="left">${t('milestone.left', { n: n.left })}</span>
  </aside>`;
}

/** Cập nhật tại chỗ: cùng mốc thì chỉ đổi nét (transition 600ms); khác mốc thì thay thẻ. */
export function patchNextCard(habit) {
  const el = document.getElementById('next-card');
  const html = nextCardHtml(habit);
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const fresh = tmp.firstElementChild;
  if (!fresh) { el.remove(); return; }
  if (fresh.dataset.m !== el.dataset.m) { el.replaceWith(fresh); return; }
  const a = el.querySelectorAll('.ill .st'), b = fresh.querySelectorAll('.ill .st');
  a.forEach((p, i) => p.classList.toggle('todo', b[i]?.classList.contains('todo')));
  el.dataset.state = fresh.dataset.state;
  for (const sel of ['.k', '.name', '.left']) el.querySelector(sel).innerHTML = fresh.querySelector(sel).innerHTML;
}

/* ================= Minh hoạ nét mảnh =================
   Mỗi hình = nền (luôn vẽ) + các nét đếm được. Vẽ dở: nét đã đạt liền, nét chưa đạt đứt + mờ.
   Không cúp, không huy chương, không ngọn lửa. */
const ring = (n, r1, r2) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * Math.PI - Math.PI / 2;
  const p = (r) => `${(60 + Math.cos(a) * r).toFixed(1)} ${(32 + Math.sin(a) * r).toFixed(1)}`;
  return `<path d="M${p(r1)} L${p(r2)}"/>`;
});

const ILL = {
  // 7 — bảy mũi khâu kéo căng trên một đường vải
  7: { blk: '<rect class="blk" x="14" y="26" width="96" height="26" rx="4"/>',
       base: '<path d="M8 40 Q60 34 112 40"/>',
       strokes: [0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${18 + i * 14} 31 L${24 + i * 14} 47"/>`) },
  // 21 — ba nút thắt trên một sợi dây
  21: { blk: '<rect class="blk" x="20" y="22" width="88" height="28" rx="4"/>',
        base: '<path d="M6 36 C30 26 40 46 60 36 S90 26 114 36"/>',
        strokes: [30, 60, 90].map((x) => `<circle cx="${x}" cy="${x === 60 ? 36 : 32}" r="4.5"/>`) },
  // 30 — một sợi dây quấn đủ trọn một vòng quanh trục
  30: { blk: '<rect class="blk" x="40" y="12" width="44" height="46" rx="4"/>',
        base: '<path d="M56 6 V58 M64 6 V58"/>',
        strokes: ['<path d="M86 32 A26 8 0 0 1 60 40"/>', '<path d="M60 40 A26 8 0 0 1 34 32"/>',
          '<path d="M34 32 A26 8 0 0 1 60 24"/>', '<path d="M60 24 A26 8 0 0 1 86 32"/>',
          '<path d="M86 32 C96 34 100 44 108 50"/>'] },
  // 66 — một mảnh vải dệt ô vuông
  66: { blk: '<rect class="blk" x="44" y="14" width="42" height="42" rx="3"/>',
        base: '<rect x="40" y="10" width="40" height="40" rx="2"/>',
        strokes: ['M40 20 H80', 'M50 10 V50', 'M40 30 H80', 'M60 10 V50', 'M40 40 H80', 'M70 10 V50'].map((d) => `<path d="${d}"/>`) },
  // 100 — một chồng đá xếp cân bằng
  100: { blk: '<rect class="blk" x="38" y="18" width="50" height="42" rx="6"/>',
         base: '<path d="M26 59 H94"/>',
         strokes: ['<ellipse cx="60" cy="52" rx="26" ry="6"/>', '<ellipse cx="57" cy="40" rx="19" ry="5"/>',
           '<ellipse cx="62" cy="30" rx="13" ry="4.5"/>', '<ellipse cx="59" cy="21" rx="7" ry="3.5"/>'] },
  // 200 — một ống chỉ quấn đầy
  200: { blk: '<rect class="blk" x="44" y="14" width="40" height="44" rx="4"/>',
         base: '<path d="M38 10 H82 M38 54 H82 M46 10 V54 M74 10 V54"/>',
         strokes: [48, 42, 36, 30, 24, 18].map((y) => `<path d="M46 ${y} H74"/>`) },
  // 365 — một vòng khâu khép kín đủ một năm
  365: { blk: '<rect class="blk" x="40" y="14" width="46" height="46" rx="23"/>',
         base: '<circle cx="60" cy="32" r="20"/>',
         strokes: ring(12, 16, 24) },
  // 500 — một bím tóc hai sợi
  500: { blk: '<rect class="blk" x="18" y="22" width="90" height="28" rx="4"/>',
         base: '',
         strokes: ['<path d="M10 32 C25 20 35 44 50 32"/>', '<path d="M10 32 C25 44 35 20 50 32"/>',
           '<path d="M50 32 S75 20 90 32"/>', '<path d="M50 32 S75 44 90 32"/>',
           '<path d="M90 32 S105 44 112 38"/>', '<path d="M90 32 S105 20 112 26"/>'] },
  // 1000 — một tấm chăn chần gấp ba
  1000: { blk: '<rect class="blk" x="34" y="18" width="58" height="40" rx="4"/>',
          base: '',
          strokes: ['<rect x="30" y="36" width="60" height="14" rx="3"/>', '<rect x="34" y="24" width="52" height="12" rx="3"/>',
            '<rect x="38" y="12" width="44" height="12" rx="3"/>', '<path d="M36 43 H84" stroke-dasharray="3 3"/>'] },
};

/** progress ∈ [0,1]: phần nét đã vẽ. Bỏ trống = vẽ hoàn chỉnh. */
export function illustration(m, progress = 1) {
  const I = ILL[m] || ILL[7];
  const k = Math.max(0, Math.min(I.strokes.length, Math.floor(I.strokes.length * progress + 1e-9)));
  const strokes = I.strokes.map((s, i) => s.replace(/^<(\w+)/, `<$1 class="ln st${i < k ? '' : ' todo'}"`)).join('');
  return `<svg class="ill" viewBox="0 0 120 64" aria-hidden="true">${I.blk}${baseFix(I.base)}${strokes}</svg>`;
}
function baseFix(b) {
  // Gắn class "ln" cho mọi phần tử của phần nền
  return b ? b.replace(/<(path|rect|circle|ellipse)(\s)/g, '<$1 class="ln"$2') : '';
}
