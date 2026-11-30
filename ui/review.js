// ui/review.js — tab Nhìn lại (v6). Không lặp lại lưới 14 tuần của màn Hôm nay:
// lưới lịch sử nhiều tháng (4 tháng | cả năm, Trước / Sau / Hiện tại) + dải tóm tắt của đúng chặng đang xem,
// rồi Kệ Kỷ Niệm · bảng tổng hợp · sổ ghi chú (lọc theo tháng).
import { store, activeHabits, gridHabit, intensityOf, notesNewestFirst } from '../store.js';
import { isDoneStatus } from '../engine/streak.js';
import { renderMini, modeTabs, legendHtml } from './grid.js';
import { dayLabel, detailBlockHtml } from './detail.js';
import { renderShelf } from './shelf.js';
import { esc, fmtNum } from './util.js';
import { t, getLocale } from '../i18n.js';

/** Trạng thái điều khiển của tab (trong phiên). offset tính theo đơn vị "một chặng". */
export const reviewUi = { span: 4, offset: 0, noteMonth: '' };

const pad = (n) => String(n).padStart(2, '0');
function monthAdd(y, m, n) { const t0 = y * 12 + (m - 1) + n; return [Math.floor(t0 / 12), (t0 % 12) + 1]; }
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Khoảng ngày của chặng đang xem. */
export function reviewRange() {
  const [ty, tm] = store.today.split('-').map(Number);
  const [ey, em] = monthAdd(ty, tm, -reviewUi.offset * reviewUi.span);
  const [sy, sm] = monthAdd(ey, em, -(reviewUi.span - 1));
  const from = `${sy}-${pad(sm)}-01`;
  const end = `${ey}-${pad(em)}-${pad(lastDay(ey, em))}`;
  return { from, to: end < store.today ? end : store.today, sy, sm, ey, em };
}

function rangeLabel({ sy, sm, ey, em }) {
  if (getLocale() === 'vi') return sy === ey ? `Th${sm} – Th${em}/${ey}` : `Th${sm}/${sy} – Th${em}/${ey}`;
  const f = (m) => new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(2026, m - 1, 1));
  return sy === ey ? `${f(sm)} – ${f(em)} ${ey}` : `${f(sm)} ${sy} – ${f(em)} ${ey}`;
}

/** Dải tóm tắt: số ngày có mặt · số Ngày Đỉnh · giờ tập trung — của đúng chặng đang mở. */
function summary(r) {
  const idx = store.data.idx;
  let days = 0, peaks = 0, ms = 0, habitDays = 0;
  const gh = gridHabit();
  for (let k = r.from; k <= r.to; k = nextDay(k)) {
    const logs = idx.logsByDate.get(k);
    if (logs?.some((l) => isDoneStatus(l.status))) days++;
    if (gh && logs?.some((l) => l.habitId === gh.id && isDoneStatus(l.status))) habitDays++;
    if (intensityOf(k).band === 3) peaks++;
    for (const s of idx.sessionsByDate.get(k) || []) ms += s.focusedMs;
  }
  const base = t('rv.summary', { range: `<span class="rng">${esc(rangeLabel(r))}</span>`, days, peaks, hours: fmtNum(ms / 3600000, 1) });
  return gh ? `${base} · ${t('rv.habitDays', { name: esc(gh.name), n: habitDays })}` : base;
}
function nextDay(k) {
  const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function renderReview() {
  const hs = activeHabits();
  if (!hs.length) return `<div class="page"><p class="quiet">${t('review.empty')}</p></div>`;
  const gh = gridHabit();
  const r = reviewRange();
  const span = reviewUi.span;
  return `<div class="page review2">
    <div class="rv-head">
      <div class="seg" role="radiogroup" aria-label="${t('rv.spanAria')}">
        <button type="button" role="radio" class="${span === 4 ? 'on' : ''}" aria-checked="${span === 4}" data-act="rv-span" data-v="4">${t('rv.span4')}</button>
        <button type="button" role="radio" class="${span === 12 ? 'on' : ''}" aria-checked="${span === 12}" data-act="rv-span" data-v="12">${t('rv.span12')}</button>
      </div>
      <div class="rv-nav" id="rv-nav">${navHtml()}</div>
    </div>
    <div class="grid-host">
      ${modeTabs(hs)}
      <div class="hist-wrap span${span}" id="hist-wrap">${renderMini({ from: r.from, to: r.to, habit: gh, cls: 'hist' })}</div>
      <div class="legend-bar">${legendHtml(gh)}</div>
      <p class="rv-summary" id="rv-summary">${summary(r)}</p>
      ${detailBlockHtml(true)}
    </div>
    <div class="rv-lower">
      <div>${renderShelf(gh)}</div>
      <div>
        <h2 class="sec-title">${t('review.allHabits')}</h2>
        <table class="habit-table">
          <thead><tr><th></th><th>${t('stat.streak')}</th><th>${t('stat.best')}</th><th>${t('stat.total')}</th></tr></thead>
          <tbody>${hs.map((h) => { const s = store.streaks.get(h.id); return `<tr><td>${esc(h.name)}</td><td>${s.current}</td><td>${s.best}</td><td>${s.total}</td></tr>`; }).join('')}</tbody>
        </table>
        ${notesSection()}
      </div>
    </div>
  </div>`;
}

function navHtml() {
  return `<button type="button" class="link-btn" data-act="rv-prev">${t('rv.prev')}</button>
    <button type="button" class="link-btn" data-act="rv-next" ${reviewUi.offset === 0 ? 'disabled' : ''}>${t('rv.next')}</button>
    ${reviewUi.offset > 0 ? `<button type="button" data-act="rv-now">${t('rv.now')}</button>` : ''}`;
}

/** Đổi chặng (Trước / Sau / Hiện tại / 4 tháng ↔ cả năm): chỉ vẽ lại lưới + dải tóm tắt + nút điều hướng. */
export function patchReviewRange() {
  const wrap = document.getElementById('hist-wrap');
  if (!wrap) return false;
  const r = reviewRange();
  wrap.className = `hist-wrap span${reviewUi.span}`;
  wrap.innerHTML = renderMini({ from: r.from, to: r.to, habit: gridHabit(), cls: 'hist' });
  document.getElementById('rv-summary').innerHTML = summary(r);
  document.getElementById('rv-nav').innerHTML = navHtml();
  document.querySelectorAll('[data-act="rv-span"]').forEach((b) => { const on = Number(b.dataset.v) === reviewUi.span; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  return true;
}

/** Sổ ghi chú — mới nhất trước, lọc nhanh theo tháng. */
function notesSection() {
  const all = notesNewestFirst();
  const months = [...new Set(all.map((n) => n.date.slice(0, 7)))];
  const cur = months.includes(reviewUi.noteMonth) ? reviewUi.noteMonth : '';
  const notes = cur ? all.filter((n) => n.date.startsWith(cur)) : all;
  const mLabel = (ym) => (getLocale() === 'vi' ? `Th${Number(ym.slice(5))}/${ym.slice(0, 4)}` : new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(new Date(`${ym}-15`)));
  return `<div class="notes-head"><h2 class="sec-title">${t('review.notes')}</h2>
      ${months.length > 1 ? `<select data-edit="notes-month" aria-label="${t('rv.noteMonth')}"><option value="">${t('rv.allMonths')}</option>
        ${months.map((m) => `<option value="${m}" ${m === cur ? 'selected' : ''}>${mLabel(m)}</option>`).join('')}</select>` : ''}</div>
    ${notes.length ? `<ul class="notes-list">${notes.map((n) => `<li><span class="when">${esc(dayLabel(n.date))}</span><span class="txt">${esc(n.text)}</span></li>`).join('')}</ul>`
      : `<p class="quiet small">${t('review.noNotes')}</p>`}`;
}
