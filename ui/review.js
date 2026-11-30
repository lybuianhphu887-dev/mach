// ui/review.js — màn Mạch: "T đã đi được tới đâu?"
import { store, selectedHabit, activeHabits, focusMsOn, notesNewestFirst } from '../store.js';
import { habitIcon } from './icons.js';
import { dayLabel, detailBlockHtml } from './detail.js';
import { addDays, weekStart, rangeKeys } from '../engine/dates.js';
import { renderGrid, weekdayHeader } from './grid.js';
import { renderShelf } from './shelf.js';
import { esc, fmtNum, icon, minutes } from './util.js';
import { t } from '../i18n.js';
import { REVIEW_WEEKS, MAX_SHIELDS } from '../constants.js';

export function renderReview() {
  const sel = selectedHabit();
  if (!sel) return `<div class="page"><p class="quiet">${t('review.empty')}</p></div>`;
  const st = store.streaks.get(sel.id);
  const wk = rangeKeys(weekStart(store.today), store.today);
  const focusWeek = minutes(wk.reduce((a, k) => a + focusMsOn(k), 0));
  const tasksWeek = store.data.tasks.filter((x) => x.completedDate && x.completedDate >= wk[0] && !x.parentTaskId).length;

  return `<div class="page review">
    <div class="review-main">
      <div class="switcher" role="tablist">
        ${activeHabits().map((h) => `<button type="button" role="tab" class="pill-btn ${h.id === sel.id ? 'on' : ''}"
          aria-selected="${h.id === sel.id}" data-act="select-habit" data-id="${h.id}">${habitIcon(h.iconKey)}${esc(h.name)}</button>`).join('')}
      </div>
      <div class="hero">
        <div class="hero-num ${st.current === 0 ? 'zero' : ''}">${st.current}</div>
        <p class="hero-label">${t('today.heroUnit')} · <strong>${esc(sel.name)}</strong></p>
      </div>
      <div class="grid-host">
        <div class="grid-wrap long">${weekdayHeader()}${renderGrid(sel, REVIEW_WEEKS)}</div>
        ${detailBlockHtml()}
      </div>
      ${legend()}
    </div>
    <aside class="review-side">
      <dl class="stats">
        <div><dt>${t('stat.streak')}</dt><dd>${st.current}</dd></div>
        <div><dt>${t('stat.best')}</dt><dd>${st.best}</dd></div>
        <div><dt>${t('stat.total')}</dt><dd>${st.total}</dd></div>
        <div><dt>${t('stat.resilience')}</dt><dd>${st.resilience == null ? '—' : fmtNum(st.resilience * 100) + '%'}</dd></div>
        <div><dt>${t('stat.shields')}</dt><dd class="shields">${Array.from({ length: MAX_SHIELDS }, (_, i) => (i < st.shields ? icon.shield : icon.shieldEmpty)).join('')}</dd></div>
      </dl>
      ${renderShelf(sel)}
      <h2 class="col-title">${t('review.thisWeek')}</h2>
      <p class="week-line">${t('review.weekFocus', { n: focusWeek })} · ${t('review.weekTasks', { n: tasksWeek })}</p>
      <h2 class="col-title">${t('review.allHabits')}</h2>
      <table class="habit-table">
        <thead><tr><th></th><th>${t('stat.streak')}</th><th>${t('stat.best')}</th><th>${t('stat.total')}</th></tr></thead>
        <tbody>${activeHabits().map((h) => {
          const s = store.streaks.get(h.id);
          return `<tr><td>${esc(h.name)}</td><td>${s.current}</td><td>${s.best}</td><td>${s.total}</td></tr>`;
        }).join('')}</tbody>
      </table>
      ${notesSection()}
    </aside>
  </div>`;
}

/** Ghi chú một dòng, đọc lại theo thời gian — mới nhất trước. */
function notesSection() {
  const notes = notesNewestFirst();
  return `<h2 class="col-title">${t('review.notes')}</h2>
    ${notes.length ? `<ul class="notes-list">${notes.map((n) => `<li><span class="when">${esc(dayLabel(n.date))}</span><span class="txt">${esc(n.text)}</span></li>`).join('')}</ul>`
      : `<p class="quiet small">${t('review.noNotes')}</p>`}`;
}

function legend() {
  return `<div class="legend">
    <span><i class="sw b0"></i><i class="sw b1"></i><i class="sw b2"></i><i class="sw b3"></i> ${t('legend.bands')}</span>
    <span><i class="ln solid"></i> ${t('legend.streak')}</span>
    <span><i class="ln patched"></i> ${t('legend.patched')}</span>
    <span><i class="sw dotted"></i> ${t('legend.mini')}</span>
    <span><i class="sw restbox"></i> ${t('legend.rest')}</span>
  </div>`;
}

export { addDays };
