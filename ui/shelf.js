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
import { milestoneIcon } from './icons.js';

const SLICE_DAYS = 14;
/** Kệ của mọi nếp gộp lại dễ lên tới vài chục thẻ: bày sẵn mấy thẻ mới nhất (hai hàng trên laptop), phần còn lại mở bằng một nút. */
const SHELF_FIRST = 6;
export const shelfUi = { all: false };
const DAY_MS = 86400000;

/* ================= Dữ liệu mốc ================= */
function doneLogs(habitId) {
  return store.data.logs.filter((l) => l.habitId === habitId && isDoneStatus(l.status)).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Đề v10 D3: các mốc đã đạt và NGÀY đạt (lần đánh dấu thứ m) — cùng luật với Kệ Kỷ Niệm. Nhớ theo store.rev. */
const hitsMemo = { key: '', list: [] };
export function milestoneHits(habits) {
  const key = `${store.rev}|${habits.map((h) => h.id).join(',')}`;
  if (hitsMemo.key === key) return hitsMemo.list;
  const list = [];
  for (const h of habits) {
    const st = store.streaks.get(h.id);
    if (!st) continue;
    const logs = doneLogs(h.id);
    for (const m of MILESTONES) if (st.total >= m && logs[m - 1]) list.push({ date: logs[m - 1].date, m, name: h.name });
  }
  hitsMemo.key = key; hitsMemo.list = list;
  return list;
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
  const key = `${store.rev}|${habit?.id || 'day'}|${t('app.name')}|${shelfUi.all}`;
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
  const fold = !habit && reached.length > SHELF_FIRST + 2; // thừa một hai thẻ thì bày luôn, khỏi thêm nút
  const cards = (fold && !shelfUi.all ? reached.slice(0, SHELF_FIRST) : reached).map(({ h, m, st, from, to }) => `<article class="keepsake">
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
      <svg class="progress" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(0.03, todo.total / todo.m).toFixed(3)}" height="1"/></svg>
    </article>`);
  }
  const glow = reached.length ? mascot('glow', { iconKey: (habit || reached[0].h).iconKey, cls: 'mc-shelf' }) : '';
  return `<div class="shelf-head"><h2 class="sec-title">${t('shelf.title')}</h2>${glow}</div>${cards.length ? `<div class="shelf">${cards.join('')}</div>` : ghostShelf()}
    ${fold ? `<button type="button" class="link-btn shelf-more" data-act="shelf-all" aria-expanded="${shelfUi.all}">${shelfUi.all ? t('shelf.less') : t('shelf.all', { n: reached.length })}</button>` : ''}`;
}

/** Kệ trống: ba thẻ mờ nét đứt của ba mốc đầu — một cái đích nhìn thấy được (đề v10 §4.4). */
function ghostShelf() {
  const first = MILESTONES.slice(0, 3);
  return `<div class="shelf ghost">${first.map((m) => `<article class="keepsake ghost">${illustration(m)}<span class="num">${m}</span><span class="ms-name">${t('ms.' + m)}</span></article>`).join('')}</div>
    <p class="quiet small">${t('shelf.ghostProgress', { n: 0, max: first.length })} · ${t('shelf.empty', { n: MILESTONES[0] })}</p>`;
}

/** 14 ngày kết thúc ở ngày đạt mốc — cùng ngôn ngữ ô vuông của lưới (chế độ thói quen). */
function slice(end, st) {
  const C = 9, G = 3, S = C + G;
  const cells = [];
  for (let i = 0; i < SLICE_DAYS; i++) {
    const k = addDays(end, i - SLICE_DAYS + 1);
    const s = st.days[k]?.status;
    const c = s === 'done' ? 'h-done' : s === 'mini' ? 'h-mini' : s === 'patched' ? 'c-grace' : s === 'rest' || s === 'paused' ? 'c-rest' : s === 'miss' ? 'h-miss' : s ? 'h-open' : '';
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
    <svg class="progress" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${frac.toFixed(3)}" height="1"/></svg>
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
  el.querySelector('.ms')?.replaceWith(fresh.querySelector('.ms'));
  for (const sel of ['.who', '.count', '.ms-name']) el.querySelector(sel).innerHTML = fresh.querySelector(sel).innerHTML;
  el.querySelector('.progress rect')?.setAttribute('width', fresh.querySelector('.progress rect')?.getAttribute('width') || '0');
  if (fresh.dataset.state === 'done' && !el.querySelector('.stamp')) el.insertAdjacentHTML('afterbegin', fresh.querySelector('.stamp').outerHTML);
  el.dataset.state = fresh.dataset.state;
}

/* ================= Hình mốc: 9 mốc Ember ở ui/icons.js (nguồn duy nhất) =================
   Đạt: nét --ink-soft, riêng 100 và 365 khối đỏ. Chưa đạt: nét đứt mờ, không con dấu. */
export function illustration(m, progress = 1) {
  return milestoneIcon(m, { locked: progress < 1 });
}
