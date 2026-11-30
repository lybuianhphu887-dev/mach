// ui/shelf.js — Kệ Kỷ Niệm + Thẻ mốc sắp tới. Họ hình: SỔ TAY & ÁNH LỬA.
// nét → dấu → nếp → trang → đèn → than → lửa → trọn năm. Mốc đã đạt được cộp con dấu triện đỏ.
// Mốc là mục tiêu công khai nên được hiện khoảng cách — khác Ngày Đỉnh (không bao giờ).
import { store, intensityOf, activeHabits } from '../store.js';
import { addDays } from '../engine/dates.js';
import { isDoneStatus } from '../engine/streak.js';
import { esc, fmtDay } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES } from '../constants.js';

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
  return `<h2 class="sec-title">${t('shelf.title')}</h2>${cards.length ? `<div class="shelf">${cards.join('')}</div>` : `<p class="quiet small">${t('shelf.empty')}</p>`}`;
}

/** 14 ngày kết thúc ở ngày đạt mốc — cùng ngôn ngữ ô vuông của lưới (chế độ thói quen). */
function slice(end, st) {
  const C = 9, G = 3, S = C + G;
  const cells = [];
  for (let i = 0; i < SLICE_DAYS; i++) {
    const k = addDays(end, i - SLICE_DAYS + 1);
    const s = st.days[k]?.status;
    const c = s === 'done' ? 'c-3' : s === 'mini' ? 'c-2' : s === 'patched' ? 'c-shield' : s === 'rest' || s === 'paused' ? 'c-rest' : s === 'miss' ? 'c-miss' : s ? 'c-0' : '';
    if (c) cells.push(`<rect class="cell ${c}" x="${i * S}" y="0" width="${C}" height="${C}" rx="2"/>`);
  }
  return `<svg class="slice" viewBox="-1 -1 ${SLICE_DAYS * S - G + 2} ${C + 2}" aria-hidden="true">${cells.join('')}</svg>`;
}

/* ================= Thẻ mốc sắp tới (đáy cột phải) =================
   Thứ tự: tên thói quen → "5 / 7 ngày" → thanh 2px → hình vẽ dở → tên mốc (mờ). */
export function nextCardHtml(habit, fresh = false) {
  const { just, next, habit: h } = cardTarget(habit);
  const n = just ? { m: just.m, total: just.m } : next;
  if (!n || !h) return '';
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
  const el = document.getElementById('next-card');
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = nextCardHtml(habit, true);
  const fresh = tmp.firstElementChild;
  if (!fresh) { el.remove(); return; }
  if (fresh.dataset.m !== el.dataset.m || fresh.dataset.h !== el.dataset.h || (fresh.dataset.state === 'todo' && el.dataset.state === 'done')) {
    fresh.querySelector('.stamp')?.classList.remove('fresh');
    el.replaceWith(fresh);
    return;
  }
  const a = el.querySelectorAll('.ill .st'), b = fresh.querySelectorAll('.ill .st');
  a.forEach((p, i) => p.classList.toggle('todo', b[i]?.classList.contains('todo')));
  for (const sel of ['.who', '.count', '.ms-name']) el.querySelector(sel).innerHTML = fresh.querySelector(sel).innerHTML;
  el.querySelector('.progress i').style.transform = fresh.querySelector('.progress i').style.transform;
  if (fresh.dataset.state === 'done' && !el.querySelector('.stamp')) el.insertAdjacentHTML('afterbegin', fresh.querySelector('.stamp').outerHTML);
  el.dataset.state = fresh.dataset.state;
}

/* ================= Minh hoạ: viewBox 64, nét 1.6, tối đa 12 đoạn path =================
   Mỗi hình = nền (luôn vẽ) + các nét đếm được. Chưa đạt: nét đứt mờ. */
const PAGE = '<path d="M16 8h28l6 6v42H16z"/>';
const ILL = {
  // 3 — Nét đầu: một nét mực ngắn vừa đặt xuống trang
  3: { base: PAGE, strokes: ['<path d="M23 24c4-1 8-1 12 0"/>', '<circle cx="38" cy="24" r="0.8"/>'] },
  // 7 — Bảy dấu: bảy vạch nhỏ xếp hàng ở lề trang
  7: { base: PAGE + '<path d="M22 8v48"/>', strokes: [16, 21, 26, 31, 36, 41, 46].map((y) => `<path d="M26 ${y}h6"/>`) },
  // 14 — Nếp mới: một nếp gấp mới chạy dọc trang giấy
  14: { base: '<path d="M10 10h44v44H10z"/>', strokes: ['<path d="M32 10v15"/>', '<path d="M32 25v15"/>', '<path d="M32 40v14"/>', '<path d="M32 10l4 3v41l-4-3"/>'] },
  // 21 — Trang gấp: góc trang gập lại đánh dấu
  21: { base: '<path d="M14 8h26l10 10v38H14z"/>', strokes: ['<path d="M40 8v10h10"/>', '<path d="M40 18l-6-6"/>', '<path d="M20 28h22"/>', '<path d="M20 35h22"/>', '<path d="M20 42h14"/>'] },
  // 30 — Đầy trang: một trang kín nét, lề còn trắng
  30: { base: '<path d="M14 8h36v48H14z"/>', strokes: [16, 22, 28, 34, 40, 46].map((y, i) => `<path d="M20 ${y}h${i === 5 ? 14 : 24}"/>`) },
  // 66 — Ngọn đèn: ngọn đèn dầu nhỏ, quầng sáng một vòng
  66: { base: '<path d="M22 48h20l-3 6H25z"/><path d="M26 48c0-5 2-8 6-8s6 3 6 8"/>',
        strokes: ['<path d="M32 40c-3-4-3-8 0-12 3 4 3 8 0 12z"/>', '<path d="M18 30a14 14 0 0 1 8-12"/>', '<path d="M38 18a14 14 0 0 1 8 12"/>', '<path d="M46 34a14 14 0 0 1-2 6"/>', '<path d="M20 40a14 14 0 0 1-2-6"/>'] },
  // 100 — Than hồng: một cục than còn đỏ trong tro
  100: { base: '<path d="M8 50c6-6 14-8 24-8s18 2 24 8z"/>',
         strokes: ['<path d="M24 44c0-6 4-10 9-10s8 4 7 10"/>', '<path d="M30 40l3-2"/>', '<path d="M28 26l1-4"/>', '<path d="M36 25l1-4"/>', '<path d="M43 30l3-3"/>'] },
  // 180 — Giữ lửa: bàn tay che ngọn lửa trước gió
  180: { base: '',
         // ngọn lửa · lòng bàn tay khum từ dưới lên bên phải · hai ngón che · gió thổi từ trái
         strokes: ['<path d="M29 44c-5-5-5-12 1-19 1 5 6 7 6 12s-3 6-7 7z"/>', '<path d="M18 49c8 5 22 5 30-4"/>', '<path d="M48 45c4-6 4-14 1-21"/>', '<path d="M49 24c-1-4-3-6-5-6s-3 2-2 6"/>', '<path d="M43 26c-1-3-2-5-4-5"/>', '<path d="M4 28h9"/>', '<path d="M6 36h7"/>'] },
  // 365 — Trọn năm: cuốn sổ đóng lại, có dây buộc
  365: { base: '<path d="M16 8h32v48H16z"/>',
         strokes: ['<path d="M20 8v48"/>', '<path d="M16 32h32"/>', '<path d="M48 32c4 1 6 4 6 8"/>', '<path d="M48 32c4-1 7 0 9 3"/>', '<path d="M48 12h3v40h-3"/>'] },
};

/** progress ∈ [0,1]: phần nét đã vẽ. Bỏ trống = vẽ hoàn chỉnh. */
export function illustration(m, progress = 1) {
  const I = ILL[m] || ILL[7];
  const k = Math.max(0, Math.min(I.strokes.length, Math.floor(I.strokes.length * progress + 1e-9)));
  const base = I.base ? I.base.replace(/<(path|rect|circle|ellipse)(\s)/g, '<$1 class="ln"$2') : '';
  const strokes = I.strokes.map((s, i) => s.replace(/^<(\w+)/, `<$1 class="ln st${i < k ? '' : ' todo'}"`)).join('');
  return `<svg class="ill" viewBox="0 0 64 64" aria-hidden="true">${base}${strokes}</svg>`;
}
