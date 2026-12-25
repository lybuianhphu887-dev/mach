// ui/detail.js — thanh chi tiết dưới lưới, dùng chung cho Hôm nay và Nhìn lại (tìm theo .grid-host).
// Luôn hiện sẵn dữ liệu hôm nay — có sẵn thứ để đọc thì không cần câu mời.
// Rê chuột: chỉ đổi textContent của 3 node đã cache (không innerHTML). Bấm ô: ghim + mở rộng (điền bù, ghi chú).
import { store, dayDetail, logOf, activeHabits, gridHabit, tasksDoneOn, intensityOf, totalDays } from '../store.js';
import { daysBetween, addDays, weekStart } from '../engine/dates.js';
import { isDoneStatus } from '../engine/streak.js';
import { isEditable, crosshair } from './grid.js';
import { esc, fmtDay, fmtNum, minutes, fmtDur, icon } from './util.js';
import { t } from '../i18n.js';
import { BACKFILL_DAYS, NOTE_MAX, SHIELD_EVERY, GRID_WEEKS } from '../constants.js';

/** "Thứ Hai · 30.11" — nhãn ngắn cho thanh chi tiết và sổ ghi chú. */
export function dayLabel(k) {
  const wd = fmtDay(k, { weekday: 'long' });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} · ${Number(k.slice(8))}.${Number(k.slice(5, 7))}`;
}

const host = () => document.querySelector('.grid-host');
export const getPinned = () => store.pinnedDate || null;
const noteText = (date) => store.data.notes.get(date)?.text || '';

/** Phần chữ sau nhãn ngày (thuần text, để gán textContent). */
function statsText(date) {
  const d = dayDetail(date);
  const h = gridHabit();
  const log = h && logOf(h.id, date);
  let habitPart;
  if (h && h.kind === 'counter' && log?.status === 'progress') habitPart = t('counter.progress', { n: log.count || 0, target: h.countTarget || 0, unit: h.countUnit || '' });
  else habitPart = d.E ? t('detail.habits', { h: d.H, e: d.E }) : '';
  return [t('detail.score', { n: fmtNum(d.score, 1) }), habitPart, t('detail.focus', { m: minutes(d.focusMs) }), t('detail.tasksN', { n: d.taskCount })]
    .filter(Boolean).join(' · ');
}

function markRow(h, date) {
  const st = logOf(h.id, date)?.status;
  return `<div class="d-marks"><span class="d-who">${esc(h.name)}</span>
    <button type="button" data-act="day-mark" data-hid="${h.id}" data-v="done" data-date="${date}" aria-pressed="${st === 'done'}">${t('detail.done')}</button>
    <button type="button" data-act="day-mark" data-hid="${h.id}" data-v="mini" data-date="${date}" aria-pressed="${st === 'mini'}">${t('detail.mini')}</button></div>`;
}

function inner(date, open) {
  const note = noteText(date);
  let more = '';
  if (open) {
    const tasks = tasksDoneOn(date).map((x) => esc(x.title));
    const h = gridHabit();
    const habits = (h ? [h] : activeHabits()).filter((x) => isEditable(x, date));
    const noteEditable = date !== store.today && date <= store.today && daysBetween(date, store.today) <= BACKFILL_DAYS;
    more = `<div class="d-more">
      <p class="d-tasks">${tasks.length ? t('detail.tasks', { list: tasks.join(' · ') }) : t('detail.noTasks')}</p>
      ${sessionsLine(date)}
      ${habits.map((x) => markRow(x, date)).join('')}
      ${noteEditable ? `<input class="note-input" data-edit="note" data-date="${date}" maxlength="${NOTE_MAX}" value="${esc(note)}"
        placeholder="${t('detail.notePh')}" aria-label="${t('note.aria')}" autocomplete="off">` : ''}
      <button type="button" class="text-btn d-close" data-act="day-close">${t('detail.close')}</button>
    </div>`;
  }
  return `<p class="d-stats"><strong class="d-day">${esc(dayLabel(date))}</strong><span class="d-sep"> · </span><span class="d-rest">${esc(statsText(date))}</span></p>
    <p class="d-note">${esc(note)}</p>${more}`;
}

/** Quản lý phiên (đề v10 §5.1): chỉ trong cửa sổ điền bù — cùng luật với điền bù nếp. Ngày đã khoá sổ thì không. */
export const sessionsEditable = (date) => date <= store.today && daysBetween(date, store.today) <= BACKFILL_DAYS;
function sessionsLine(date) {
  if (!sessionsEditable(date)) return '';
  const ss = store.data.idx.sessionsByDate.get(date) || [];
  const ms = ss.reduce((a, s) => a + s.focusedMs, 0);
  return `<button type="button" class="link-btn d-sessions" data-act="sessions" data-date="${date}">${icon.clock}${ss.length ? t('sess.line', { n: ss.length, d: fmtDur(ms) }) : t('sess.lineNone')}</button>`;
}

/** v7 · trạng thái nghỉ: một dòng tóm tắt đúng chế độ lưới đang xem (màn Hôm nay). Nhìn lại có dải tóm tắt riêng → giữ dữ liệu hôm nay. */
const isReview = () => !!document.getElementById('hist-wrap');
function idleText() {
  if (totalDays() === 0) return t('detail.idleEmpty'); // ngày đầu: câu dẫn thay cho dãy số 0
  const h = gridHabit();
  if (h) {
    const st = store.streaks.get(h.id);
    return t('detail.idleHabit', { current: st?.current ?? 0, best: st?.best ?? 0, n: SHIELD_EVERY });
  }
  const idx = store.data.idx;
  let days = 0, peaks = 0;
  for (let k = addDays(weekStart(store.today), -(GRID_WEEKS - 1) * 7); k <= store.today; k = addDays(k, 1)) {
    if (idx.logsByDate.get(k)?.some((l) => isDoneStatus(l.status))) days++;
    if (intensityOf(k).band === 3) peaks++;
  }
  return t('detail.idleDay', { n: GRID_WEEKS, days, peaks });
}
function idleHtml() {
  return `<p class="d-stats d-idle"><strong class="d-day"></strong><span class="d-sep"> · </span><span class="d-rest">${esc(idleText())}</span></p><p class="d-note"></p>`;
}

export function detailBlockHtml(review = false) {
  const p = getPinned();
  const body = p ? inner(p, true) : review ? inner(store.today, false) : idleHtml();
  return `<div class="detail ${p ? 'open' : ''}" id="detail" aria-live="polite">${body}</div>`;
}

let cache = null; // { el, day, rest, note }
function nodes() {
  const el = host()?.querySelector('.detail');
  if (!el) return null;
  if (!cache || cache.el !== el || !el.contains(cache.day)) {
    cache = { el, day: el.querySelector('.d-day'), rest: el.querySelector('.d-rest'), note: el.querySelector('.d-note') };
  }
  return cache;
}

/** Rê chuột (khi chưa ghim): chỉ thay chữ trong 3 node có sẵn. */
export function showDetail(date) {
  const n = nodes();
  if (!n) return;
  const p = getPinned();
  if (p || n.el.classList.contains('open') || !n.day) {
    n.el.classList.toggle('open', !!p);
    n.el.innerHTML = p ? inner(p, true) : (date || isReview()) ? inner(date || store.today, false) : idleHtml();
    cache = null;
    return;
  }
  const idle = !date && !isReview();
  n.el.querySelector('.d-stats').classList.toggle('d-idle', idle);
  n.day.textContent = idle ? '' : dayLabel(date || store.today);
  n.rest.textContent = idle ? idleText() : statsText(date || store.today);
  n.note.textContent = idle ? '' : noteText(date || store.today); // chỗ trống giữ bằng min-height ở máy có chuột; màn chạm không cần giữ
}

/** Bấm ô: ghim / bỏ ghim. Khi đang ghim, tắt hẳn viền hover ở các ô khác. */
export function pinDay(date) {
  store.pinnedDate = getPinned() === date ? null : date;
  const svg = host()?.querySelector('svg.mini');
  svg?.querySelectorAll('rect.pinned, rect.hover').forEach((r) => r.classList.remove('pinned', 'hover'));
  const pr = store.pinnedDate ? svg?.querySelector(`rect[data-date="${store.pinnedDate}"]`) : null;
  pr?.classList.add('pinned');
  crosshair(svg, pr); // D2 · trên cảm ứng không có hover → dẫn hướng chạy lúc ghim
  showDetail(null);
}
export function clearPin() { store.pinnedDate = null; }
