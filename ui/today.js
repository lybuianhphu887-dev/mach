// ui/today.js — màn Hôm nay (v4).
// renderToday() vẽ lần đầu (đổi route). patchToday() cập nhật tại chỗ cho các thao tác nóng,
// để transition CSS (nét tích 180ms, ô lưới 240ms, số lăn 220ms, nét mốc 600ms) thật sự chạy.
import {
  store, selectedHabit, habitsByUsualTime, activeHabits, logOf, intensityOf, isPeakOfWeeks,
  openTasks, doneTodayTasks, daysPending, focusMsOn, habitFocusMs, totalDays, dayDetail, habitsSettled, tasksDoneOn,
} from '../store.js';
import { dayRole } from '../engine/dates.js';
import { weekProgress } from '../engine/streak.js';
import { renderGrid, patchGrid, weekdayHeader, isEditable } from './grid.js';
import { nextCardHtml, patchNextCard, recentMilestone } from './shelf.js';
import { habitIcon } from './icons.js';
import { esc, fmtDay, fmtNum, icon, minutes } from './util.js';
import { t } from '../i18n.js';
import {
  GRID_WEEKS, MAX_SHIELDS, TASK_DISPLAY_CAP, PENDING_DOT_DAYS, PENDING_ASK_DAYS, NOTE_MAX, DAY_BOUNDARY_HOUR,
} from '../constants.js';

const COLLAPSE_DELAY_MS = 600;
const LOCK_HOUR = 20;

let reopenedOn = null;   // "Mở lại" sau khi danh sách thu gọn — theo ngày, trong phiên
let lockOpen = false;    // đang khoá sổ (hiện dòng tóm tắt)
let pinnedDate = null;   // ô đang được bấm mở chi tiết
let collapseTimer = null;
let lastBand = null;

export function reopenHabits() { reopenedOn = store.today; patchHabits(true); }
export const getPinned = () => pinnedDate;

/* ================= Vẽ lần đầu ================= */
export function renderToday(settings) {
  return `<div class="today">
    <section class="a-strip">${stripHtml()}</section>
    <section class="a-grid">${gridBlock()}</section>
    <section class="a-habits" id="habits-area">${habitsBlock()}</section>
    <section class="a-out" id="out">${output(settings)}</section>
  </div>`;
}

/* ---------- Dải Thành Quả ---------- */
export function dayLabel(k) {
  const wd = fmtDay(k, { weekday: 'long' });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} · ${Number(k.slice(8))}.${Number(k.slice(5, 7))}`;
}

function stripHtml() {
  const total = totalDays();
  const date = `<p class="strip-date serif">${esc(dayLabel(store.today))}</p>`;
  // Ngày đầu tiên: không có con số lớn nào. Lưới trống mới là thứ lớn nhất màn hình.
  if (total === 0) return `<div class="strip invite" id="strip" data-mode="invite">${date}<p class="lead">${t('strip.invite')}</p></div>`;
  const sel = selectedHabit();
  const st = sel ? store.streaks.get(sel.id) : null;
  return `<div class="strip" id="strip" data-mode="full">
    ${date}
    <div class="strip-total"><p class="cell-k">${t('strip.total')}</p>${roll(total, 's-total')}</div>
    ${sel ? `<div class="strip-streak"><p class="cell-k">${t('strip.streak')}</p>${roll(st.current, 's-streak', st.current === 0)}<span class="who" id="s-who">${whoHtml(sel, st)}</span></div>` : ''}
    <div class="strip-day"><p class="cell-k">${t('strip.today')}</p>${dayIndicator()}</div>
    <div class="strip-meta" id="s-meta">${metaText()}</div>
  </div>`;
}

function whoHtml(sel, st) {
  const shields = Array.from({ length: MAX_SHIELDS }, (_, i) => (i < st.shields ? icon.shield : icon.shieldEmpty)).join('');
  return `${esc(sel.name)} <span class="shields" title="${t('strip.shields', { n: st.shields })}">${shields}</span>`;
}

function dayIndicator() {
  const band = intensityOf(store.today).band;
  // Chỉ báo bậc ĐANG đạt — không bao giờ hiện khoảng cách tới Ngày Đỉnh
  return `<span class="dots" id="s-dots" aria-hidden="true">${[0, 1, 2, 3].map((b) => `<i class="b${b} ${b <= band ? 'on' : ''}"></i>`).join('')}</span><span class="lbl ${band === 3 ? 'peak' : ''}" id="s-lbl">${t('band.' + band)}</span>`;
}

function metaText() {
  return t('strip.meta', { m: minutes(focusMsOn(store.today)), n: intensityOf(store.today).taskCount });
}

/** Số lăn: mỗi chữ số một span; chỉ chữ số thay đổi mới trượt vào. */
function roll(v, id, zero = false) {
  return `<span class="roll ${zero ? 'zero' : ''}" id="${id}" data-v="${v}">${String(v).split('').map((c) => `<span class="d"><span>${c}</span></span>`).join('')}</span>`;
}
function setRoll(el, v) {
  if (!el || el.dataset.v === String(v)) return;
  const oldS = el.dataset.v || '', newS = String(v);
  const pad = Math.max(oldS.length, newS.length);
  const o = oldS.padStart(pad, ' '), n = newS.padStart(pad, ' ');
  el.innerHTML = newS.split('').map((c, i) => {
    const j = i + (pad - newS.length);
    return `<span class="d ${o[j] !== n[j] ? 'in' : ''}"><span>${c}</span></span>`;
  }).join('');
  el.dataset.v = newS;
}

/* ---------- Lưới + thanh chi tiết ---------- */
function gridBlock() {
  return `<div class="grid-wrap" id="grid-wrap">${weekdayHeader()}${renderGrid(selectedHabit(), GRID_WEEKS)}</div>
    <div class="detail ${pinnedDate ? 'open' : ''}" id="detail">${detailInner(pinnedDate || store.today, !!pinnedDate)}</div>
    <div class="flash" id="flash">${flashHtml()}</div>`;
}

function detailInner(date, open) {
  const d = dayDetail(date);
  const p = { day: `<strong>${esc(dayLabel(date))}</strong>`, score: fmtNum(d.score, 1), h: d.H, e: d.E, m: minutes(d.focusMs), n: d.taskCount };
  const note = store.data.notes.get(date)?.text || '';
  let more = '';
  if (open) {
    const tasks = tasksDoneOn(date).map((x) => esc(x.title));
    const h = selectedHabit();
    const st = h && logOf(h.id, date)?.status;
    more = `<div class="d-more">
      <p class="d-tasks">${tasks.length ? t('detail.tasks', { list: tasks.join(' · ') }) : t('detail.noTasks')}</p>
      <div class="d-marks">
        ${h && isEditable(h, date) ? `<span>${esc(h.name)}:</span>
          <button type="button" data-act="day-mark" data-v="done" data-date="${date}" aria-pressed="${st === 'done'}">${t('detail.done')}</button>
          <button type="button" data-act="day-mark" data-v="mini" data-date="${date}" aria-pressed="${st === 'mini'}">${t('detail.mini')}</button>` : ''}
        <button type="button" class="text-btn d-close" data-act="day-close">${t('detail.close')}</button>
      </div>
    </div>`;
  }
  return `<p class="d-stats">${d.E ? t('grid.detail', p) : t('grid.detailNoHabit', p)}</p>
    <p class="d-note">${note ? esc(note) : '&nbsp;'}</p>${more}`;
}

/** Rê chuột: thanh 2 dòng cố định. Bấm ô: mở rộng (ghi chú đủ + việc đã xong + điền bù). */
export function showDetail(date) {
  const el = document.getElementById('detail');
  if (!el) return;
  const k = pinnedDate || date || store.today;
  el.classList.toggle('open', !!pinnedDate);
  el.innerHTML = detailInner(k, !!pinnedDate);
}
export function pinDay(date) {
  pinnedDate = pinnedDate === date ? null : date;
  document.querySelectorAll('#grid-wrap rect.pinned').forEach((r) => r.classList.remove('pinned'));
  if (pinnedDate) document.querySelector(`#grid-wrap rect[data-date="${pinnedDate}"]`)?.classList.add('pinned');
  showDetail(pinnedDate);
}

function flashHtml() {
  // Chạm mốc: một dòng tĩnh giữ 24 giờ. Không popup, không confetti.
  const hit = activeHabits().map(recentMilestone).find(Boolean);
  const ms = hit ? `<p>${t('milestone.just', { n: hit.m, name: esc(hit.habit.name) })} · <a href="#/review">${t('milestone.view')}</a></p>` : '';
  const peak = isPeakOfWeeks() ? `<p>${t('today.peak')}</p>` : '';
  return ms + peak;
}

/* ---------- Thói quen ---------- */
function habitsBlock() {
  const hs = activeHabits();
  if (!hs.length) {
    return `<div class="empty">
      <h2 class="empty-title">${t('today.emptyTitle')}</h2>
      <p class="quiet">${t('today.emptyBody')}</p>
      <div class="row-actions">
        <button type="button" class="primary" data-act="seed-habits">${t('today.seed')}</button>
        <a class="btn" href="#/vault">${t('today.addOwn')}</a>
      </div>
    </div>${noteArea()}`;
  }
  return `<div class="habits-block ${wantCollapsed() ? 'collapsed' : ''}" id="habits-block">
    <ul class="habit-rows">${habitsByUsualTime().map(habitRow).join('')}</ul>
    <div class="all-done">
      <p class="serif">${t('habits.allDone')}</p>
      <div class="names" id="collapsed-names" aria-label="${t('habits.names')}">${namesHtml()}</div>
      <div><button type="button" class="text-btn" data-act="habits-reopen">${t('habits.reopen')}</button></div>
    </div>
    ${noteArea()}
  </div>`;
}

/** Trạng thái sập vẫn giữ một hàng tên thói quen làm nút chọn lưới. */
function namesHtml() {
  const sel = selectedHabit();
  return activeHabits().map((h) => `<button type="button" class="pill-btn ${h.id === sel?.id ? 'on' : ''}" data-act="select-habit" data-id="${h.id}"
    ${h.id === sel?.id ? 'aria-current="true"' : ''}>${habitIcon(h.iconKey)}${esc(h.name)}</button>`).join('');
}

function lockAvailable() {
  const hour = new Date().getHours();
  const late = hour >= LOCK_HOUR || hour < DAY_BOUNDARY_HOUR;
  return late && !store.data.notes.get(store.today)?.text;
}

function lockSummary() {
  const d = dayDetail(store.today);
  return t('lock.summary', { h: d.H, e: d.E, m: minutes(d.focusMs), n: d.taskCount });
}

function noteArea() {
  const note = store.data.notes.get(store.today)?.text || '';
  return `<div id="note-area">
    ${lockOpen ? `<p class="lock-summary" id="lock-summary">${lockSummary()}</p>` : ''}
    <input class="note-input" data-edit="note" maxlength="${NOTE_MAX}" value="${esc(note)}"
      placeholder="${t('note.placeholder')}" aria-label="${t('note.aria')}" autocomplete="off">
    ${lockAvailable() && !lockOpen ? `<button type="button" class="text-btn lock-day" data-act="lock-day">${t('lock.cta')}</button>` : ''}
  </div>`;
}

/** Khoá sổ: không modal, không nhiều bước — focus sẵn ô ghi chú kèm một dòng tóm tắt tĩnh. */
export function openLock() {
  lockOpen = true;
  const area = document.getElementById('note-area');
  if (area) area.outerHTML = noteArea();
  document.querySelector('.note-input')?.focus();
}
export function refreshNoteArea() {
  if (store.data.notes.get(store.today)?.text) lockOpen = false;
  const area = document.getElementById('note-area');
  if (area && document.activeElement?.closest('#note-area') == null) area.outerHTML = noteArea();
}

const wantCollapsed = () => habitsSettled() && reopenedOn !== store.today;

function rowState(h) {
  const log = logOf(h.id, store.today);
  const role = dayRole(h, store.today, store.data.pauses);
  const status = log?.status || 'none';
  let meta = '';
  if (role === 'paused') meta = t('habit.pausedToday');
  else if (role === 'rest') meta = t('habit.restToday');
  else if (h.schedule?.type === 'timesPerWeek') {
    const p = weekProgress(h, store.data.logs, store.today);
    meta = t('habit.weekProgress', { done: p.done, n: p.target });
  }
  if (h.kind === 'duration' && h.durationTargetMs) {
    const got = minutes(habitFocusMs(h.id, store.today));
    const goal = minutes(h.durationTargetMs);
    meta = [meta, got ? t('habit.durationProgress', { got, goal }) : t('habit.duration', { goal })].filter(Boolean).join(' · ');
  }
  const selected = selectedHabit()?.id === h.id;
  const cls = `habit-row s-${status} ${role === 'rest' || role === 'paused' ? 'resting' : ''} ${selected ? 'selected' : ''}`;
  const label = status === 'done' ? t('habit.done') : status === 'mini' ? t('habit.mini') : t('habit.notDone');
  return { status, meta, cls, selected, label };
}

function habitRow(h) {
  const r = rowState(h);
  return `<li class="${r.cls}" data-hid="${h.id}" data-act="select-habit" data-id="${h.id}" ${r.selected ? 'aria-current="true"' : ''}
      title="${esc(t('habits.select', { name: h.name }))}">
    <button type="button" class="check" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${r.status !== 'none'}"
      aria-label="${esc(h.name)}: ${r.label}">
      <svg viewBox="0 0 28 28" aria-hidden="true">
        <circle class="c-ring" cx="14" cy="14" r="12"/>
        <path class="c-half" d="M14 2a12 12 0 0 0 0 24z"/>
        <circle class="c-fill" cx="14" cy="14" r="12"/>
        <path class="c-tick" d="M8.5 14.5l3.5 3.5 7.5-8"/>
      </svg>
    </button>
    <div class="habit-main"><span class="name">${habitIcon(h.iconKey)}${esc(h.name)}</span><span class="meta">${esc(r.meta)}</span></div>
    <button type="button" class="mini-btn ${r.status === 'mini' ? 'on' : ''}" data-act="habit-mini" data-id="${h.id}"
      aria-pressed="${r.status === 'mini'}" aria-label="${esc(t('habit.miniTitle', { def: h.miniLabel || '—' }))}"
      title="${esc(t('habit.miniTitle', { def: h.miniLabel || '—' }))}">${icon.half}</button>
    ${h.kind === 'duration' ? `<button type="button" class="ghost-btn" data-act="focus-habit" data-id="${h.id}"
      title="${t('focus.forHabit')}">${icon.play}<span>${minutes(h.durationTargetMs || 1500000)}′</span></button>` : ''}
  </li>`;
}

/* ---------- Cột việc ---------- */
const EMPTY_PAGE = `<svg viewBox="0 0 84 64" aria-hidden="true" class="ic" style="width:84px;height:64px;stroke-width:1.4">
  <rect x="14" y="6" width="40" height="52" rx="3" fill="color-mix(in srgb, var(--band1) 20%, transparent)" stroke="none"/>
  <path d="M10 4h34l8 8v46H10z"/><path d="M44 4v8h8"/>
  <path d="M24 46l40-14 6 2-2 5-40 14-5-1z"/><path d="M64 32l4 7"/><path d="M23 52l-2 3 3-1"/>
</svg>`;

function output(settings) {
  const open = openTasks();
  const shown = open.slice(0, TASK_DISPLAY_CAP);
  const rest = open.length - shown.length;
  const done = doneTodayTasks();
  const presets = settings.pomodoroPresets || [25, 50];
  return `
    <h2 class="col-title">${t('today.tasks')}</h2>
    <ul class="tasks" id="tasks">
      ${shown.map((x) => taskRow(x, false)).join('')}
      ${done.map((x) => taskRow(x, true)).join('')}
    </ul>
    ${!open.length && !done.length ? `<div class="empty-page">${EMPTY_PAGE}<p>${t('today.noTasks')}</p></div>` : ''}
    ${rest > 0 ? `<p class="more"><a href="#/vault">${t('today.moreTasks', { n: rest })}</a></p>` : ''}
    <form class="quick-add" data-form="add-task" autocomplete="off">
      <input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}">
    </form>
    <div class="focus-start">
      <button type="button" class="primary big-btn" data-act="focus-start" data-min="${presets[0]}" title="${t('focus.startTitle')}">${icon.play} ${t('focus.start')} · ${presets[0]}′</button>
      ${presets[1] ? `<button type="button" class="ghost-btn" data-act="focus-start" data-min="${presets[1]}">${presets[1]}′</button>` : ''}
      <button type="button" class="ghost-btn" data-act="focus-try" title="${esc(t('focus.tryTitle', { n: presets[0] }))}">2′</button>
      <form class="focus-custom" data-form="focus-custom" autocomplete="off">
        <input type="number" name="min" min="5" max="180" step="1" inputmode="numeric" placeholder="40" aria-label="${t('focus.custom')}" title="${t('focus.custom')}">
        <button type="submit" aria-label="${t('focus.customGo')}" title="${t('focus.customGo')}">${icon.play}</button>
      </form>
    </div>
    ${nextCardHtml(selectedHabit())}`;
}

function taskRow(task, done) {
  const pending = done ? 0 : daysPending(task);
  const askNow = !done && pending >= PENDING_ASK_DAYS && !task.promptedAt;
  return `<li class="task ${done ? 'done' : ''}" data-tid="${task.id}">
    <button type="button" class="tcheck" data-act="task-toggle" data-id="${task.id}" aria-pressed="${done}"
      aria-label="${esc(task.title)}"><svg viewBox="0 0 18 18" aria-hidden="true"><path class="t-tick" d="M4.5 9.5l3 3 6-6.5"/></svg></button>
    <span class="ttitle" data-dbl="task-rename" data-id="${task.id}" title="${t('task.edit')}">${esc(task.title)}</span>
    ${pending >= PENDING_DOT_DAYS ? `<span class="ink-dot" title="${t('task.pending', { n: pending })}"></span>` : '<span></span>'}
    <button type="button" class="icon-btn" data-act="focus-task" data-id="${task.id}" title="${t('focus.forTask')}" ${done ? 'hidden' : ''}>${icon.play}</button>
    <button type="button" class="icon-btn" data-act="task-delete" data-id="${task.id}" title="${t('task.delete')}">${icon.x}</button>
    ${askNow ? `<div class="task-ask"><span>${t('task.ask7', { n: pending })}</span>
      <button type="button" data-act="task-keep" data-id="${task.id}">${t('task.doToday')}</button>
      <button type="button" data-act="task-drop" data-id="${task.id}">${t('task.drop')}</button></div>` : ''}
  </li>`;
}

/* ================= Cập nhật tại chỗ ================= */
function patchStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  const wantMode = totalDays() === 0 ? 'invite' : 'full';
  const hasStreak = !!el.querySelector('.strip-streak');
  if (el.dataset.mode !== wantMode || (wantMode === 'full' && hasStreak !== !!selectedHabit())) { el.outerHTML = stripHtml(); return; }
  if (wantMode === 'invite') return;
  setRoll(document.getElementById('s-total'), totalDays());
  const sel = selectedHabit();
  if (sel) {
    const st = store.streaks.get(sel.id);
    const r = document.getElementById('s-streak');
    setRoll(r, st.current);
    r.classList.toggle('zero', st.current === 0);
    document.getElementById('s-who').innerHTML = whoHtml(sel, st);
  }
  const band = intensityOf(store.today).band;
  document.querySelectorAll('#s-dots i').forEach((d, b) => d.classList.toggle('on', b <= band));
  const lbl = document.getElementById('s-lbl');
  lbl.textContent = t('band.' + band);
  lbl.classList.toggle('peak', band === 3);
  document.getElementById('s-meta').textContent = metaText();
}

export function patchHabits(immediate = false) {
  const block = document.getElementById('habits-block');
  if (!block) return;
  for (const h of activeHabits()) {
    const li = block.querySelector(`li[data-hid="${h.id}"]`);
    if (!li) continue;
    const r = rowState(h);
    if (li.className !== r.cls) li.className = r.cls;
    if (r.selected) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    const btn = li.querySelector('.check');
    btn.setAttribute('aria-pressed', String(r.status !== 'none'));
    btn.setAttribute('aria-label', `${h.name}: ${r.label}`);
    li.querySelector('.meta').textContent = r.meta;
    const mini = li.querySelector('.mini-btn');
    mini.classList.toggle('on', r.status === 'mini');
    mini.setAttribute('aria-pressed', String(r.status === 'mini'));
  }
  const names = document.getElementById('collapsed-names');
  if (names) names.innerHTML = namesHtml();
  // Sập chậm 600ms sau cú tick cuối để nét tích kịp vẽ xong; mở ra thì ngay lập tức
  clearTimeout(collapseTimer);
  if (!wantCollapsed()) block.classList.remove('collapsed');
  else if (!block.classList.contains('collapsed')) {
    if (immediate) block.classList.add('collapsed');
    else collapseTimer = setTimeout(() => { if (wantCollapsed()) block.classList.add('collapsed'); }, COLLAPSE_DELAY_MS);
  }
}

function patchTasks(taskId) {
  const open = openTasks();
  const list = document.getElementById('tasks');
  const li = taskId && list?.querySelector(`li[data-tid="${taskId}"]`);
  const x = taskId && store.data.tasks.find((k) => k.id === taskId);
  // Việc mới lộ ra từ Kho (vượt trần 5) → vẽ lại riêng cột việc, không đụng cột trái
  const shownOpen = list ? list.querySelectorAll('li.task:not(.done)').length : 0;
  const expected = Math.min(open.length, TASK_DISPLAY_CAP);
  if (!li || !x || (x.completedAt ? shownOpen - 1 : shownOpen + 1) !== expected) { rerenderOut(); return; }
  const done = !!x.completedAt;
  li.classList.toggle('done', done);
  li.querySelector('.tcheck').setAttribute('aria-pressed', String(done));
  li.querySelector('[data-act="focus-task"]').hidden = done;
  if (done) li.querySelector('.task-ask')?.remove();
}

export function rerenderOut() {
  const out = document.getElementById('out');
  if (!out) return;
  const focused = document.activeElement?.closest?.('form')?.dataset.form;
  out.innerHTML = output(store.data.settings);
  if (focused) out.querySelector(`form[data-form="${focused}"] input`)?.focus();
}

/**
 * Cập nhật tại chỗ sau một thao tác nóng.
 * @param {{ taskId?: string, animateThread?: boolean, hoverDate?: string|null }} opts
 */
export function patchToday({ taskId = null, animateThread = false, hoverDate = null } = {}) {
  patchStrip();
  patchHabits();
  patchGrid(document.querySelector('#grid-wrap svg'), selectedHabit(), GRID_WEEKS, { animate: animateThread });
  if (pinnedDate) document.querySelector(`#grid-wrap rect[data-date="${pinnedDate}"]`)?.classList.add('pinned');
  if (taskId !== null) patchTasks(taskId);
  showDetail(hoverDate);
  const flash = document.getElementById('flash');
  if (flash) flash.innerHTML = flashHtml();
  patchNextCard(selectedHabit());
  checkBleed();
}

/** Mực lan: một lần duy nhất, lúc vượt ngưỡng bậc 3. */
export function checkBleed() {
  const band = intensityOf(store.today).band;
  if (lastBand !== null && lastBand < 3 && band === 3) {
    const cell = document.getElementById('cell-today');
    if (cell) { cell.classList.remove('bleed'); void cell.getBoundingClientRect(); cell.classList.add('bleed'); }
    navigator.vibrate?.([12, 60, 12]);
  }
  lastBand = band;
}
