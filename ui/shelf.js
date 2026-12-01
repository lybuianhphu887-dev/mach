// ui/shelf.js — Kệ Kỷ Niệm + Thẻ mốc sắp tới. Họ hình (v7): LỬA.
// tia → bén → nến → vào đà → đèn → bếp → than hồng → đèn lồng → mặt trời đỏ. Mốc đã đạt được cộp con dấu triện đỏ.
// Mốc là mục tiêu công khai nên được hiện khoảng cách — khác Ngày Đỉnh (không bao giờ).
import { store, intensityOf, activeHabits } from '../store.js';
import { addDays } from '../engine/dates.js';
import { isDoneStatus } from '../engine/streak.js';
import { esc, fmtDay } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES } from '../constants.js';
import { mascot } from './mascot.js';

const SLICE_DAYS = 14;
const DAY_MS = 86400000;

/* ================= Dữ liệu mốc ================= */
function doneLogs(habitId) {
  return store.data.logs.filter((l) => l.habitId === habitId && isDoneStatus(l.status)).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Mốc vừa chạm trong 24 giờ qua (theo lúc đánh dấu lần thứ N), nếu có. */
export function recentMilestone(habit) {
  const st = store.streaks.get(habit.id);
  if (!st) return null;
  const logs = doneLogs(habit.id);
  for (const m of [...MILESTONES].reverse()) {
    if (st.total < m || !logs[m - 1]) continue;
    const at = logs[m - 1].checkedAtUtc || 0;
    return Date.now() - at < DAY_MS ? { m, at, habit } : null;
  }
  return null;
}

function nextFor(habit) {
  const total = store.streaks.get(habit.id)?.total || 0;
  const m = MILESTONES.find((x) => x > total);
  return m ? { m, total, left: m - total, habit } : null;
}

/** Thói quen cho thẻ mốc: chế độ một thói quen → chính nó; Cả ngày → mốc gần chạm nhất trong mọi thói quen. */
function cardTarget(habit) {
  if (habit) return { just: recentMilestone(habit), next: nextFor(habit), habit };
  const hs = activeHabits();
  const just = hs.map(recentMilestone).find(Boolean);
  if (just) return { just, habit: just.habit };
  const nexts = hs.map(nextFor).filter(Boolean).sort((a, b) => a.left - b.left || b.total / b.m - a.total / a.m);
  return { next: nexts[0] || null, habit: nexts[0]?.habit || null };
}

/** Con dấu triện: vuông bo 4px, viền 1.6px đỏ, xoay -4deg. Chỉ ở ba nơi. `fresh` = vừa cộp (có hiệu ứng). */
export const stamp = (text, fresh = false) => `<span class="stamp${fresh ? ' fresh' : ''}" aria-hidden="true">${text}</span>`;
const short = (k) => fmtDay(k, { day: 'numeric', month: 'numeric', year: '2-digit' });

/* ================= Kệ Kỷ Niệm (tab Nhìn lại) ================= */
const shelfMemo = { key: '', html: '' };
export function renderShelf(habit) {
  // Nhớ theo phiên bản dữ liệu: đổi chặng/đổi trang Nhìn lại không phải dựng lại ~20 thẻ
  const key = `${store.rev}|${habit?.id || 'day'}|${t('app.name')}`;
  if (shelfMemo.key === key) return shelfMemo.html;
  shelfMemo.html = renderShelfInner(habit);
  shelfMemo.key = key;
  return shelfMemo.html;
}
function renderShelfInner(habit) {
  const hs = habit ? [habit] : activeHabits();
  const reached = [];
  let todo = null;
  for (const h of hs) {
    const st = store.streaks.get(h.id);
    if (!st) continue;
    const logs = doneLogs(h.id);
    for (const m of MILESTONES) {
      if (st.total >= m) reached.push({ h, m, st, from: logs[0]?.date || h.startDate, to: logs[m - 1]?.date || store.today });
    }
    if (habit) { const n = nextFor(h); if (n) todo = n; }
  }
  reached.sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : b.m - a.m)); // mới nhất trước
  const cards = reached.map(({ h, m, st, from, to }) => `<article class="keepsake">
      ${stamp(m)}
      ${illustration(m)}
      <span class="num">${m}</span>
      <span class="ms-name">${t('ms.' + m)}</span>
      <span class="who">${esc(h.name)}</span>
      <span class="when">${t('shelf.range', { from: short(from), to: short(to) })}</span>
      ${slice(to, st)}
    </article>`);
  if (todo) {
    cards.push(`<article class="keepsake todo">
      ${illustration(todo.m, todo.total / todo.m)}
      <span class="num">${todo.m}</span>
      <span class="ms-name">${t('ms.' + todo.m)}</span>
      <span class="who">${esc(todo.habit.name)}</span>
      <span class="when">${t('shelf.left', { n: todo.left })}</span>
      <div class="progress"><i style="transform:scaleX(${Math.max(0.03, todo.total / todo.m).toFixed(3)})"></i></div>
    </article>`);
  }
  const glow = reached.length ? mascot('glow', { iconKey: (habit || reached[0].h).iconKey, cls: 'mc-shelf' }) : '';
  return `<div class="shelf-head"><h2 class="sec-title">${t('shelf.title')}</h2>${glow}</div>${cards.length ? `<div class="shelf">${cards.join('')}</div>` : `<p class="quiet small">${t('shelf.empty', { n: MILESTONES[0] })}</p>`}`;
}

/** 14 ngày kết thúc ở ngày đạt mốc — cùng ngôn ngữ ô vuông của lưới (chế độ thói quen). */
function slice(end, st) {
  const C = 9, G = 3, S = C + G;
  const cells = [];
  for (let i = 0; i < SLICE_DAYS; i++) {
    const k = addDays(end, i - SLICE_DAYS + 1);
    const s = st.days[k]?.status;
    const c = s === 'done' ? 'c-3' : s === 'mini' ? 'c-2' : s === 'patched' ? 'c-grace' : s === 'rest' || s === 'paused' ? 'c-rest' : s === 'miss' ? 'c-miss' : s ? 'c-0' : '';
    if (c) cells.push(`<rect class="cell ${c}" x="${i * S}" y="0" width="${C}" height="${C}" rx="2"/>`);
  }
  return `<svg class="slice" viewBox="-1 -1 ${SLICE_DAYS * S - G + 2} ${C + 2}" aria-hidden="true">${cells.join('')}</svg>`;
}

/* ================= Thẻ mốc sắp tới (đáy cột phải) =================
   Thứ tự: tên thói quen → "5 / 7 ngày" → thanh 2px → hình vẽ dở → tên mốc (mờ). */
export const NEXT_CARD_DAYS = 2; // v7: thẻ chỉ hiện ở Hôm nay khi còn 1–2 ngày, hoặc vừa đạt mốc trong 24 giờ
export function nextCardHtml(habit, fresh = false) {
  const { just, next, habit: h } = cardTarget(habit);
  const n = just ? { m: just.m, total: just.m } : next;
  if (!n || !h) return '';
  if (!just && next.left > NEXT_CARD_DAYS) return '';
  const frac = Math.max(0.03, n.total / n.m);
  return `<aside class="next-card" id="next-card" data-m="${n.m}" data-h="${h.id}" data-state="${just ? 'done' : 'todo'}">
    ${just ? stamp(n.m, fresh) : ''}
    <span class="who">${esc(h.name)}</span>
    <span class="count">${n.total} <small>/ ${t('milestone.days', { n: n.m })}</small></span>
    <div class="progress"><i style="transform:scaleX(${frac.toFixed(3)})"></i></div>
    ${illustration(n.m, just ? 1 : n.total / n.m)}
    <span class="ms-name">${t('ms.' + n.m)}${just ? ` · <a href="#/review">${t('milestone.viewCard')}</a>` : ''}</span>
  </aside>`;
}

/** Cập nhật tại chỗ: cùng mốc thì chỉ đổi nét (transition) + số; vừa chạm mốc thì cộp dấu (có hiệu ứng). */
export function patchNextCard(habit) {
  const host = document.getElementById('next-host');
  if (!host) return;
  const el = document.getElementById('next-card');
  const tmp = document.createElement('div');
  tmp.innerHTML = nextCardHtml(habit, true);
  const fresh = tmp.firstElementChild;
  if (!fresh) { el?.remove(); return; }
  if (!el) { host.appendChild(fresh); return; }
  if (fresh.dataset.m !== el.dataset.m || fresh.dataset.h !== el.dataset.h || (fresh.dataset.state === 'todo' && el.dataset.state === 'done')) {
    fresh.querySelector('.stamp')?.classList.remove('fresh');
    el.replaceWith(fresh);
    return;
  }
  const a = el.querySelectorAll('.ill .ln'), b = fresh.querySelectorAll('.ill .ln');
  a.forEach((p, i) => { if (b[i]) p.setAttribute('class', b[i].getAttribute('class')); });
  for (const sel of ['.who', '.count', '.ms-name']) el.querySelector(sel).innerHTML = fresh.querySelector(sel).innerHTML;
  el.querySelector('.progress i').style.transform = fresh.querySelector('.progress i').style.transform;
  if (fresh.dataset.state === 'done' && !el.querySelector('.stamp')) el.insertAdjacentHTML('afterbegin', fresh.querySelector('.stamp').outerHTML);
  el.dataset.state = fresh.dataset.state;
}

/* ================= Minh hoạ (v7): HỌ LỬA — viewBox 64, nét 1.6 tròn, ≤ 12 path =================
   Mỗi hình = nền (luôn vẽ) + nét đếm được + MỘT điểm nhấn (acc) tô --cell-2 / --red khi đã đạt.
   Chưa đạt: nét đứt mờ, điểm nhấn để trống, không con dấu. 100 · Than hồng là hình quan trọng nhất. */
const ILL = {
  // 3 · Tia đầu — một tia sáng bốn cánh vừa bật lên trên trang
  3: { base: '<path d="M14 52h36"/>',
       strokes: ['<path d="M32 19v-7"/>', '<path d="M32 37v7"/>', '<path d="M23 28h-7"/>', '<path d="M41 28h7"/>'],
       acc: '<path d="M32 22c1 3.5 2.5 5 6 6-3.5 1-5 2.5-6 6-1-3.5-2.5-5-6-6 3.5-1 5-2.5 6-6z"/>' },
  // 7 · Bén lửa — que diêm vừa bắt lửa
  7: { base: '<path d="M16 54l19-21"/>',
       strokes: ['<path d="M34 35c-1.5-3 .5-6.5 4-6.5s4.5 3.5 2.5 6.5c-1.5 2-4.5 2-6.5 0z"/>', '<path d="M39 28c-4.5-4-3.5-10 2-15.5 1 4.5 5.5 6.5 4.5 11.5-.8 3-3.2 4-6.5 4z"/>', '<path d="M48 13l2-3"/>', '<path d="M50 20l3-1"/>'],
       acc: '<path d="M40.5 26c-1.2-2-.3-5 1.8-7 1.2 2 2.2 4 1.2 6-.7 1.2-1.8 1.2-3 1z"/>' },
  // 14 · Giữ sáng — một ngọn nến đứng yên
  14: { base: '<path d="M26 30h12v24H26z"/><path d="M18 54h28"/>',
        strokes: ['<path d="M32 30v-4"/>', '<path d="M32 26c-4-4-4-9 0-14 4 5 4 10 0 14z"/>', '<path d="M38 34v5"/>', '<path d="M21 19a12 12 0 0 1 5-6"/>', '<path d="M38 13a12 12 0 0 1 5 6"/>'],
        acc: '<path d="M32 24c-1.6-2-1.6-4.2 0-6.4 1.6 2.2 1.6 4.4 0 6.4z"/>' },
  // 21 · Vào đà — ngọn lửa vươn lên, tàn bay ngược gió
  21: { base: '<path d="M16 55h32"/>',
        strokes: ['<path d="M32 53c-9 0-13-7-11-14 1-5 5-7 5-13 4 3 5 7 5 10 2-4 5-6 4-12 6 5 10 12 9 19-1 6-6 10-12 10z"/>', '<path d="M21 22l-2-4"/>', '<path d="M45 16l2-4"/>', '<path d="M38 10l1-4"/>', '<path d="M51 31v-6"/>', '<path d="M13 35v-5"/>'],
        acc: '<path d="M32 51c-4 0-6-3-5-7 .8-3 3-4 4-7 3 3 6 6 5 10-.8 3-2 4-4 4z"/>' },
  // 30 · Đèn đêm — đèn dầu có bóng thuỷ tinh
  30: { base: '<path d="M22 54h20"/><path d="M24 54c0-6 3-9 8-9s8 3 8 9"/>',
        strokes: ['<path d="M26 45c-3-6-3-14 2-20h8c5 6 5 14 2 20"/>', '<path d="M28 25v-4h8v4"/>', '<path d="M40 50c6 0 8-4 6-8"/>', '<path d="M15 32H9"/>', '<path d="M49 32h6"/>', '<path d="M17 19l-3-3"/>', '<path d="M47 19l3-3"/>'],
        acc: '<path d="M32 41c-3-3-3-7 0-10.5 3 3.5 3 7.5 0 10.5z"/>' },
  // 66 · Đỏ lửa — bếp củi trong lòng lò
  66: { base: '<path d="M18 52l28-8"/><path d="M18 44l28 8"/>',
        strokes: ['<path d="M26 44c-4-4-3-9 1-13 1 3 3 4 3 7"/>', '<path d="M32 46c-6-5-5-14 0-22 5 8 6 17 0 22z"/>', '<path d="M38 44c4-4 3-9-1-13-1 3-3 4-3 7"/>', '<path d="M10 56V32c0-12 10-20 22-20s22 8 22 20v24"/>', '<path d="M24 19l-1-3"/>', '<path d="M41 18l1-3"/>'],
        acc: '<path d="M32 43c-2.5-2.5-2.5-7 0-11 2.5 4 2.5 8.5 0 11z"/>' },
  // 100 · Than hồng — cục than còn đỏ lõi nằm trong tro, hơi ấm bốc lên, hai đốm tàn
  100: { base: '<path d="M6 52c6-7 15-10 26-10s20 3 26 10z"/>',
         strokes: ['<path d="M19 46c-1-8 5-14 13-14s14 6 13 14"/>', '<path d="M26 39l4 2 3-3"/>', '<path d="M36 43l3-3"/>', '<path d="M26 28c-2.5-3 2.5-5 0-8.5"/>', '<path d="M38 27c-2.5-3 2.5-5 0-8.5"/>', '<circle cx="47" cy="21" r="1"/>', '<circle cx="17" cy="23" r="0.8"/>', '<path d="M12 50h3"/>', '<path d="M48 50h4"/>'],
         acc: '<path d="M24.5 46c0-4.5 3.4-7.5 7.5-7.5s7.5 3 7.5 7.5z"/>', red: true },
  // 180 · Đèn lồng — đèn lồng giấy treo, có tua
  180: { base: '<path d="M32 4v8"/>',
         strokes: ['<path d="M26 12h12v3H26z"/>', '<path d="M32 15c-12 0-18 8-18 17s6 17 18 17 18-8 18-17-6-17-18-17z"/>', '<path d="M32 15c-6 4-8 10-8 17s2 13 8 17"/>', '<path d="M32 15c6 4 8 10 8 17s-2 13-8 17"/>', '<path d="M27 49h10v3H27z"/>', '<path d="M32 52v7"/>', '<path d="M29.5 60h5"/>'],
         acc: '<path d="M32 27c-3 0-5 2.5-5 5s2 5 5 5 5-2.5 5-5-2-5-5-5z"/>' },
  // 365 · Trọn năm — mặt trời đỏ ngồi trên đường chân trời
  365: { base: '<path d="M6 46h52"/>',
         strokes: ['<path d="M32 16v-6"/>', '<path d="M19 21l-4-4"/>', '<path d="M45 21l4-4"/>', '<path d="M14 34H8"/>', '<path d="M50 34h6"/>', '<path d="M18 52h28"/>', '<path d="M24 58h16"/>'],
         acc: '<path d="M20 46a12 12 0 0 1 24 0z"/>', red: true },
};

/** progress ∈ [0,1]: phần nét đã vẽ. Bỏ trống = vẽ hoàn chỉnh (đã đạt → điểm nhấn được tô). */
export function illustration(m, progress = 1) {
  const I = ILL[m] || ILL[7];
  const k = Math.max(0, Math.min(I.strokes.length, Math.floor(I.strokes.length * progress + 1e-9)));
  const done = progress >= 1;
  const base = I.base ? I.base.replace(/<(path|rect|circle|ellipse)(\s)/g, `<$1 class="ln${done ? '' : ' faint'}"$2`) : '';
  const strokes = I.strokes.map((s, i) => s.replace(/^<(\w+)/, `<$1 class="ln st${i < k ? '' : ' todo'}"`)).join('');
  const acc = I.acc.replace(/<(path|circle)(\s)/g, `<$1 class="ln acc${I.red ? ' red' : ''}${done ? ' on' : ' todo'}"$2`);
  return `<svg class="ill" viewBox="0 0 64 64" aria-hidden="true">${base}${strokes}${acc}</svg>`;
}
