// ui/detail.js — thanh chi tiết dưới lưới, dùng chung cho Hôm nay và Nhìn lại.
// Tìm theo .grid-host (không hardcode id của màn Hôm nay) → lưới 12 tuần ở Nhìn lại bấm được.
// Rê chuột: chỉ cập nhật chữ trong 2 thẻ có sẵn (.d-stats, .d-note). Bấm ô: mở rộng (dựng lại một lần).
import { store, dayDetail, logOf, selectedHabit, tasksDoneOn } from '../store.js';
import { daysBetween } from '../engine/dates.js';
import { isEditable } from './grid.js';
import { esc, fmtDay, fmtNum, minutes } from './util.js';
import { t } from '../i18n.js';
import { BACKFILL_DAYS, NOTE_MAX } from '../constants.js';

export function dayLabel(k) {
  const wd = fmtDay(k, { weekday: 'long' });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} · ${Number(k.slice(8))}.${Number(k.slice(5, 7))}`;
}

const host = () => document.querySelector('.grid-host');
export const getPinned = () => store.pinnedDate || null;

function statsHtml(date) {
  const d = dayDetail(date);
  const p = { day: `<strong>${esc(dayLabel(date))}</strong>`, score: fmtNum(d.score, 1), h: d.H, e: d.E, m: minutes(d.focusMs), n: d.taskCount };
  return d.E ? t('grid.detail', p) : t('grid.detailNoHabit', p);
}
const noteText = (date) => store.data.notes.get(date)?.text || '';

function inner(date, open) {
  const note = noteText(date);
  let more = '';
  if (open) {
    const tasks = tasksDoneOn(date).map((x) => esc(x.title));
    const h = selectedHabit();
    const st = h && logOf(h.id, date)?.status;
    const noteEditable = date !== store.today && date <= store.today && daysBetween(date, store.today) <= BACKFILL_DAYS;
    more = `<div class="d-more">
      <p class="d-tasks">${tasks.length ? t('detail.tasks', { list: tasks.join(' · ') }) : t('detail.noTasks')}</p>
      <div class="d-marks">
        ${h && isEditable(h, date) ? `<span>${esc(h.name)}:</span>
          <button type="button" data-act="day-mark" data-v="done" data-date="${date}" aria-pressed="${st === 'done'}">${t('detail.done')}</button>
          <button type="button" data-act="day-mark" data-v="mini" data-date="${date}" aria-pressed="${st === 'mini'}">${t('detail.mini')}</button>` : ''}
        <button type="button" class="text-btn d-close" data-act="day-close">${t('detail.close')}</button>
      </div>
      ${noteEditable ? `<input class="note-input" data-edit="note" data-date="${date}" maxlength="${NOTE_MAX}" value="${esc(note)}"
        placeholder="${t('detail.notePh')}" aria-label="${t('note.aria')}" autocomplete="off">` : ''}
    </div>`;
  }
  return `<p class="d-stats">${statsHtml(date)}</p>
    <p class="d-note">${note ? esc(note) : '&nbsp;'}</p>
    <p class="d-hint">${t('detail.hint')}</p>${more}`;
}

export function detailBlockHtml() {
  const p = getPinned();
  return `<div class="detail ${p ? 'open' : ''}" id="detail" aria-live="polite">${inner(p || store.today, !!p)}</div>`;
}

/** Rê chuột (khi chưa ghim): chỉ thay chữ trong thẻ có sẵn. */
export function showDetail(date) {
  const el = host()?.querySelector('.detail');
  if (!el) return;
  const p = getPinned();
  if (p) { el.classList.add('open'); el.innerHTML = inner(p, true); return; }
  if (el.classList.contains('open') || !el.querySelector('.d-stats')) { el.classList.remove('open'); el.innerHTML = inner(date || store.today, false); return; }
  const k = date || store.today;
  el.querySelector('.d-stats').innerHTML = statsHtml(k);
  const n = noteText(k);
  el.querySelector('.d-note').textContent = n || ' ';
}

/** Bấm ô: ghim / bỏ ghim. Khi đang ghim, tắt hẳn viền hover ở các ô khác. */
export function pinDay(date) {
  store.pinnedDate = getPinned() === date ? null : date;
  const svg = host()?.querySelector('svg.grid');
  svg?.querySelectorAll('rect.pinned, rect.hover').forEach((r) => r.classList.remove('pinned', 'hover'));
  if (store.pinnedDate) svg?.querySelector(`rect[data-date="${store.pinnedDate}"]`)?.classList.add('pinned');
  showDetail(null);
}
export function clearPin() { store.pinnedDate = null; }
