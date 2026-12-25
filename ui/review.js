// ui/review.js — tab Nhìn lại (v6). Không lặp lại lưới 14 tuần của màn Hôm nay:
// lưới lịch sử nhiều tháng (4 tháng | cả năm, Trước / Sau / Hiện tại) + dải tóm tắt của đúng chặng đang xem,
// rồi Kệ Kỷ Niệm · bảng tổng hợp · sổ ghi chú (lọc theo tháng).
import { store, activeHabits, gridHabit, intensityOf, notesNewestFirst } from '../store.js';
import { isDoneStatus, expectedDaysIn } from '../engine/streak.js';
import { renderMini, modeTabs, legendHtml } from './grid.js';
import { dayLabel, detailBlockHtml } from './detail.js';
import { renderShelf } from './shelf.js';
import { morph } from './morph.js';
import { esc, fmtNum, icon, fmtDur, fmtDay } from './util.js';
import { t, getLocale } from '../i18n.js';
import { sheet, cornerInRest } from './art.js';

/** Trạng thái điều khiển của tab (trong phiên). offset tính theo đơn vị "một chặng". */
export const reviewUi = { span: 4, offset: 0, noteMonth: '', noteQuery: '' };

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

/** Hàng 4 ô thống kê của đúng chặng đang mở (đề v9.1 §8.1). Cả ngày / một nếp có bộ ô khác nhau. */
function summary(r) {
  const idx = store.data.idx;
  let days = 0, peaks = 0, ms = 0, habitDays = 0, tasks = 0, span = 0;
  const gh = gridHabit();
  for (let k = r.from; k <= r.to; k = nextDay(k)) {
    span++;
    const logs = idx.logsByDate.get(k);
    if (logs?.some((l) => isDoneStatus(l.status))) days++;
    if (gh && logs?.some((l) => l.habitId === gh.id && isDoneStatus(l.status))) habitDays++;
    if (intensityOf(k).band === 3) peaks++;
    for (const s of idx.sessionsByDate.get(k) || []) ms += s.focusedMs;
    tasks += (idx.tasksDoneByDate.get(k) || []).filter((x) => !x.parentTaskId).length;
  }
  const tile = (label, value, sub = '') => `<div class="stat"><p class="stat-k">${label}</p><p class="stat-v">${value}</p>${sub ? `<p class="stat-s">${sub}</p>` : ''}</div>`;
  const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
  let tiles;
  if (!gh) {
    tiles = tile(t('stat.present'), `${days}/${span}`, pct(days, span))
      + tile(t('stat.peaks'), String(peaks))
      + tile(t('stat.focus'), esc(fmtDur(ms)), esc(t('stat.avgPerDay', { v: fmtDur(span ? ms / span : 0) })))
      + tile(t('stat.tasks'), String(tasks), esc(t('stat.avgPerDay', { v: fmtNum(span ? tasks / span : 0, 1) })));
  } else {
    const st = store.streaks.get(gh.id) || {};
    const need = expectedDaysIn(gh, r.from, r.to, store.data.pauses);
    tiles = tile(t('stat.rate'), need ? pct(Math.min(habitDays, need), need) : '—', esc(t('stat.rateSub', { done: habitDays, need })))
      + tile(t('stat.streak'), esc(t('stat.days', { n: st.current ?? 0 })), esc(t('stat.graceLeft', { n: st.shields ?? 0 })))
      + tile(t('stat.best'), esc(t('stat.days', { n: st.best ?? 0 })))
      + tile(t('stat.total'), esc(t('stat.days', { n: st.total ?? 0 })), esc(t('stat.since', { date: fmtDay(gh.startDate, { day: 'numeric', month: 'numeric' }) })));
  }
  return `<span class="rng">${esc(rangeLabel(r))}</span><div class="stats">${tiles}</div>`;
}
function nextDay(k) {
  const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function renderReview() {
  const hs = activeHabits();
  if (!hs.length) return `<div class="page blank">${sheet()}
    <p class="quiet">${t(store.data.habits.length ? 'review.empty' : 'review.emptyFirst')}</p>
    <button type="button" data-act="habit-new">${t('today.addOwn')}</button></div>`;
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
    <div class="grid-host ${span === 4 ? 'is-span4' : ''}">
      ${modeTabs(hs)}
      <div class="hist-wrap span${span}" id="hist-wrap">${renderMini({ from: r.from, to: r.to, habit: gh, cls: 'hist' })}</div>
      <div class="legend-bar">${legendHtml(gh)}</div>
      <div class="rv-side"><div class="rv-summary" id="rv-summary">${summary(r)}</div>${cornerInRest('goc-nhin-lai')}</div>
      ${detailBlockHtml(true)}
    </div>
    <div class="rv-lower">
      <div>${renderShelf(gh)}</div>
      <div>
        <h2 class="sec-title">${t('review.allHabits')}</h2>
        <div class="table-scroll"><table class="habit-table">
          <thead><tr><th></th><th>${t('stat.streak')}</th><th>${t('stat.best')}</th><th>${t('stat.total')}</th></tr></thead>
          <tbody>${hs.map((h) => { const s = store.streaks.get(h.id); return `<tr><td>${esc(h.name)}</td><td>${s.current}</td><td>${s.best}</td><td>${s.total}</td></tr>`; }).join('')}</tbody>
        </table></div>
        ${notesSection()}
      </div>
    </div>
  </div>`;
}

function navHtml() {
  return `<button type="button" class="link-btn" data-act="rv-prev">${icon.chevronLeft}${t('rv.prev')}</button>
    <button type="button" class="link-btn" data-act="rv-next" ${reviewUi.offset === 0 ? 'disabled' : ''}>${t('rv.next')}${icon.chevronRight}</button>
    ${reviewUi.offset > 0 ? `<button type="button" data-act="rv-now">${t('rv.now')}</button>` : ''}`;
}

/** Đổi chặng (Trước / Sau / Hiện tại / 4 tháng ↔ cả năm): chỉ vẽ lại lưới + dải tóm tắt + nút điều hướng. */
export function patchReviewRange() {
  const wrap = document.getElementById('hist-wrap');
  if (!wrap) return false;
  const r = reviewRange();
  wrap.className = `hist-wrap span${reviewUi.span}`;
  wrap.parentElement?.classList.toggle('is-span4', reviewUi.span === 4); // đề v13-4 P4 A2: class thay cho :has() lặp 9 lần
  wrap.innerHTML = renderMini({ from: r.from, to: r.to, habit: gridHabit(), cls: 'hist' });
  document.getElementById('rv-summary').innerHTML = summary(r);
  const nav = document.getElementById('rv-nav'), had = nav.contains(document.activeElement);
  morph(nav, navHtml()); // giữ nguyên nút đang đứng: bấm phím "Trước" được liên tiếp
  if (had && !nav.querySelector(':focus:enabled')) nav.querySelector('[data-act="rv-prev"]').focus(); // nút vừa bấm đã tắt hoặc biến mất
  document.querySelectorAll('[data-act="rv-span"]').forEach((b) => { const on = Number(b.dataset.v) === reviewUi.span; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  return true;
}

/** Sổ ghi chú — mới nhất trước, lọc nhanh theo tháng. */
function notesSection() {
  const all = notesNewestFirst();
  const months = [...new Set(all.map((n) => n.date.slice(0, 7)))];
  const cur = months.includes(reviewUi.noteMonth) ? reviewUi.noteMonth : '';
  const { notes, q } = filteredNotes();
  const mLabel = (ym) => (getLocale() === 'vi' ? `Th${Number(ym.slice(5))}/${ym.slice(0, 4)}` : new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(new Date(`${ym}-15`)));
  return `<div class="notes-head"><h2 class="sec-title">${t('review.notes')}</h2>
      <div class="notes-tools">${all.length ? `<label class="note-search">${icon.search}<input type="search" data-input="notes-q" value="${esc(reviewUi.noteQuery || '')}" placeholder="${esc(t('rv.noteSearch'))}" aria-label="${esc(t('rv.noteSearch'))}"></label>` : ''}
      ${months.length > 1 ? `<select data-edit="notes-month" aria-label="${t('rv.noteMonth')}"><option value="">${t('rv.allMonths')}</option>
        ${months.map((m) => `<option value="${m}" ${m === cur ? 'selected' : ''}>${mLabel(m)}</option>`).join('')}</select>` : ''}</div></div>
    <div id="notes-body">${notesBody(notes, q)}</div>`;
}
export function notesBody(notes, q) {
  return notes.length ? `<ul class="notes-list">${notes.map((n) => `<li><span class="when">${esc(dayLabel(n.date))}</span><span class="txt">${markHits(n.text, q)}</span></li>`).join('')}</ul>`
    : `<p class="quiet small">${q ? t('rv.noteNoHit') : t('review.noNotes')}</p>`;
}
/** Bỏ dấu để so (đề v10 §5.4): NFD rồi xoá dấu kết hợp; đ/Đ không tách được bằng NFD nên đổi tay. Giữ nguyên độ dài từng ký tự gốc. */
const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
function markHits(text, q) {
  if (!q) return esc(text);
  // Ánh xạ vị trí: fold từng ký tự gốc (mỗi ký tự gốc → đúng 1 ký tự sau khi fold, với chữ Việt/Latin)
  const chars = [...text], folded = chars.map((c) => fold(c)), flat = folded.join('');
  if (flat.length !== chars.length) return esc(text); // ký tự lạ (ligature…) → không đánh dấu, vẫn lọc đúng
  let out = '', i = 0, k;
  while ((k = flat.indexOf(q, i)) !== -1) {
    out += esc(chars.slice(i, k).join('')) + `<mark>${esc(chars.slice(k, k + q.length).join(''))}</mark>`;
    i = k + q.length;
  }
  return out + esc(chars.slice(i).join(''));
}
export function filteredNotes() {
  const all = notesNewestFirst();
  const cur = reviewUi.noteMonth || '';
  const q = fold(reviewUi.noteQuery || '').trim();
  return { notes: (cur ? all.filter((n) => n.date.startsWith(cur)) : all).filter((n) => !q || fold(n.text).includes(q)), q };
}
