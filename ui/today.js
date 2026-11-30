// ui/today.js — màn Hôm nay (v3): thành quả lên trước.
// renderToday() vẽ lần đầu (đổi route). patchToday() cập nhật tại chỗ cho các thao tác nóng,
// để transition CSS (nét tích 180ms, ô lưới 240ms, số lăn 220ms) thật sự chạy được.
import {
  store, selectedHabit, habitsByUsualTime, activeHabits, logOf, intensityOf, isPeakOfWeeks,
  openTasks, doneTodayTasks, daysPending, focusMsOn, habitFocusMs, totalDays, dayDetail, allExpectedDone,
} from '../store.js';
import { dayRole } from '../engine/dates.js';
import { weekProgress } from '../engine/streak.js';
import { renderGrid, patchGrid, weekdayHeader } from './grid.js';
import { esc, fmtDay, fmtNum, icon, minutes } from './util.js';
import { t } from '../i18n.js';
import { GRID_WEEKS, MAX_SHIELDS, TASK_DISPLAY_CAP, PENDING_DOT_DAYS, PENDING_ASK_DAYS, NOTE_MAX } from '../constants.js';

/** "Mở lại" sau khi danh sách thu gọn — chỉ giữ trong phiên, theo ngày. */
let reopenedOn = null;
export function reopenHabits() { reopenedOn = store.today; patchHabits(); }

/* ================= Vẽ lần đầu ================= */
export function renderToday(settings) {
  return `<div class="today">
    <section class="a-strip">${stripHtml()}</section>
    <section class="a-grid">${gridBlock()}</section>
    <section class="a-habits">${habitsBlock()}</section>
    <section class="a-out" id="out">${output(settings)}</section>
  </div>`;
}

/* ---------- Dải Thành Quả ---------- */
function stripHtml() {
  const total = totalDays();
  // Ngày đầu tiên: không có con số lớn nào. Lưới trống mới là thứ lớn nhất màn hình.
  if (total === 0) return `<div class="strip invite" id="strip" data-mode="invite"><p>${t('strip.invite')}</p></div>`;
  const sel = selectedHabit();
  const st = sel ? store.streaks.get(sel.id) : null;
  return `<div class="strip" id="strip" data-mode="full">
    <div class="strip-total"><p class="cell-k">${t('strip.total')}</p>${roll(total, 's-total')}</div>
    ${sel ? `<div class="strip-streak"><p class="cell-k">${t('strip.streak')}</p>${roll(st.current, 's-streak')}<span class="who" id="s-who">${whoHtml(sel, st)}</span></div>` : ''}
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
function roll(v, id) {
  return `<span class="roll" id="${id}" data-v="${v}">${String(v).split('').map((c) => `<span class="d"><span>${c}</span></span>`).join('')}</span>`;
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

/* ---------- Lưới ---------- */
function gridBlock() {
  return `<div class="grid-wrap" id="grid-wrap">${weekdayHeader()}${renderGrid(selectedHabit(), GRID_WEEKS)}</div>
    <p class="detail-bar" id="detail-bar">${detailHtml(store.today)}</p>
    <p class="truth" id="truth">${isPeakOfWeeks() ? t('today.peak') : ''}</p>`;
}

export function detailHtml(date) {
  const d = dayDetail(date);
  const day = `${fmtDay(date, { weekday: 'long' })} ${Number(date.slice(8))}.${Number(date.slice(5, 7))}`;
  const p = { day: `<strong>${esc(day)}</strong>`, score: fmtNum(d.score, 1), h: d.H, e: d.E, m: minutes(d.focusMs), n: d.taskCount };
  return d.E ? t('grid.detail', p) : t('grid.detailNoHabit', p);
}
export function showDetail(date) {
  const el = document.getElementById('detail-bar');
  if (el) el.innerHTML = detailHtml(date || store.today);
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
    </div>${noteInput()}`;
  }
  return `<div class="habits-block ${isCollapsed() ? 'collapsed' : ''}" id="habits-block">
    <ul class="habit-rows">${habitsByUsualTime().map(habitRow).join('')}</ul>
    <div class="all-done"><p>${t('habits.allDone')}</p><button type="button" data-act="habits-reopen">${t('habits.reopen')}</button></div>
    ${noteInput()}
  </div>`;
}

function noteInput() {
  const note = store.data.notes.get(store.today)?.text || '';
  return `<input class="note-input" data-edit="note" maxlength="${NOTE_MAX}" value="${esc(note)}"
    placeholder="${t('note.placeholder')}" aria-label="${t('note.aria')}" autocomplete="off">`;
}

const isCollapsed = () => allExpectedDone() && reopenedOn !== store.today;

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
    <div class="habit-main"><span class="name">${esc(h.name)}</span><span class="meta">${esc(r.meta)}</span></div>
    <button type="button" class="mini-btn ${r.status === 'mini' ? 'on' : ''}" data-act="habit-mini" data-id="${h.id}"
      title="${esc(t('habit.miniTitle', { def: h.miniLabel || '—' }))}">${t('habit.miniShort')}</button>
    ${h.kind === 'duration' ? `<button type="button" class="ghost-btn" data-act="focus-habit" data-id="${h.id}"
      title="${t('focus.forHabit')}">${icon.play}<span>${minutes(h.durationTargetMs || 1500000)}′</span></button>` : ''}
  </li>`;
}

/* ---------- Cột việc ---------- */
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
    ${!open.length && !done.length ? `<p class="quiet">${t('today.noTasks')}</p>` : ''}
    ${rest > 0 ? `<p class="more"><a href="#/vault">${t('today.moreTasks', { n: rest })}</a></p>` : ''}
    <form class="quick-add" data-form="add-task" autocomplete="off">
      <input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}">
    </form>
    <div class="focus-start">
      <button type="button" class="primary big-btn" data-act="focus-start" data-min="${presets[0]}">${icon.play} ${t('focus.start')} · ${presets[0]}′</button>
      ${presets[1] ? `<button type="button" class="ghost-btn" data-act="focus-start" data-min="${presets[1]}">${presets[1]}′</button>` : ''}
      <form class="focus-custom" data-form="focus-custom" autocomplete="off">
        <input type="number" name="min" min="5" max="180" step="1" inputmode="numeric" placeholder="40" aria-label="${t('focus.custom')}" title="${t('focus.custom')}">
        <span>${t('focus.minUnit')}</span>
      </form>
    </div>
    <p class="focus-today" id="out-meta">${metaText()}</p>`;
}

function taskRow(task, done) {
  const pending = done ? 0 : daysPending(task);
  const askNow = !done && pending >= PENDING_ASK_DAYS && !task.promptedAt;
  return `<li class="task ${done ? 'done' : ''}" data-tid="${task.id}">
    <button type="button" class="tcheck" data-act="task-toggle" data-id="${task.id}" aria-pressed="${done}"
      aria-label="${esc(task.title)}"></button>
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
let lastBand = null;

function patchStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  const wantMode = totalDays() === 0 ? 'invite' : 'full';
  const hasStreak = !!el.querySelector('.strip-streak');
  if (el.dataset.mode !== wantMode || hasStreak !== !!selectedHabit()) { el.outerHTML = stripHtml(); return; }
  if (wantMode === 'invite') return;
  setRoll(document.getElementById('s-total'), totalDays());
  const sel = selectedHabit();
  if (sel) {
    const st = store.streaks.get(sel.id);
    setRoll(document.getElementById('s-streak'), st.current);
    document.getElementById('s-who').innerHTML = whoHtml(sel, st);
  }
  const band = intensityOf(store.today).band;
  document.querySelectorAll('#s-dots i').forEach((d, b) => d.classList.toggle('on', b <= band));
  const lbl = document.getElementById('s-lbl');
  lbl.textContent = t('band.' + band);
  lbl.classList.toggle('peak', band === 3);
  document.getElementById('s-meta').textContent = metaText();
}

export function patchHabits() {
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
    li.querySelector('.mini-btn').classList.toggle('on', r.status === 'mini');
  }
  block.classList.toggle('collapsed', isCollapsed());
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
  document.getElementById('out-meta').textContent = metaText();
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
  if (taskId !== null) patchTasks(taskId);
  else { const m = document.getElementById('out-meta'); if (m) m.textContent = metaText(); }
  showDetail(hoverDate);
  const truth = document.getElementById('truth');
  if (truth) truth.textContent = isPeakOfWeeks() ? t('today.peak') : '';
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
