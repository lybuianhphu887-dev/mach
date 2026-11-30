// ui/today.js — màn Hôm nay (v6: sổ tay Nhật, lưới mini, cục pin, việc con).
// renderToday() vẽ lần đầu (đổi route). patchToday() cập nhật tại chỗ sau thao tác nóng
// (dữ liệu đã đổi sẵn trên RAM qua store.apply*), để transition chạy và phản hồi < 16ms.
import {
  store, selectedHabit, gridHabit, habitsByUsualTime, activeHabits, logOf, intensityOf, isPeakOfWeeks,
  openTasks, doneTodayTasks, daysPending, focusMsOn, habitFocusMs, totalDays, dayDetail, habitsSettled, isFlexOpen,
  subtasksOf, battery,
} from '../store.js';
import { addDays, weekStart, dayRole } from '../engine/dates.js';
import { weekProgress } from '../engine/streak.js';
import { renderMini, patchMini, modeTabs, legendHtml } from './grid.js';
import { detailBlockHtml, showDetail } from './detail.js';
import { nextCardHtml, patchNextCard, recentMilestone, stamp } from './shelf.js';
import { habitIcon } from './icons.js';
import { esc, fmtDay, icon, minutes } from './util.js';
import { t, getLocale } from '../i18n.js';
import { MAX_SHIELDS, TASK_DISPLAY_CAP, PENDING_DOT_DAYS, PENDING_ASK_DAYS, NOTE_MAX, DAY_BOUNDARY_HOUR } from '../constants.js';

const GRID_WEEKS = 14;
const COLLAPSE_DELAY_MS = 600;
const LOCK_HOUR = 20;

// Trạng thái giao diện trong phiên (không phải dữ liệu)
const ui = {
  reopenedOn: null,     // "Mở lại" sau khi thu gọn — theo ngày
  lockOpen: false,      // đang khoá sổ
  expanded: new Set(),  // id việc cha đang bung việc con
  hideDone: false,      // thu gọn việc đã xong
  due: 'today',         // ô thêm việc: 'today' | 'tomorrow' | 'pick'
  dueDate: null,
};
let collapseTimer = null;
let lastBand = null;

export const todayUi = ui;
export function reopenHabits() { ui.reopenedOn = store.today; patchHabits(true); }
export function toggleExpand(id, force) {
  const open = force ?? !ui.expanded.has(id);
  if (open) ui.expanded.add(id); else ui.expanded.delete(id);
  document.querySelector(`.task[data-tid="${id}"] > .subs`)?.classList.toggle('open', open);
  const tg = document.querySelector(`.task[data-tid="${id}"] .sub-toggle`);
  tg?.setAttribute('aria-expanded', String(open));
  return open;
}

/* ================= Vẽ lần đầu ================= */
export function renderToday(settings) {
  const gh = gridHabit();
  return `<div class="today">
    <section class="a-strip">${stripHtml()}</section>
    <section class="a-left">
      <h2 class="sec-title">${t('today.habitsTitle')}</h2>
      <div id="habits-area">${habitsBlock()}</div>
      <div class="grid-host">
        <div id="mtabs-host">${modeTabs(activeHabits())}</div>
        <div class="mini-wrap" id="mini-wrap">${miniHtml(gh)}</div>
        <div class="legend-bar" id="legend-bar">${legendHtml(gh)}</div>
        ${detailBlockHtml()}
      </div>
      <div class="flash" id="flash">${flashHtml()}</div>
      ${noteArea()}
    </section>
    <section class="a-right" id="out">${output(settings)}</section>
  </div>`;
}

function miniHtml(habit) {
  return renderMini({ from: addDays(weekStart(store.today), -(GRID_WEEKS - 1) * 7), to: store.today, habit, cls: 'today-grid' });
}

/* ---------- Dải Thành Quả ---------- */
/** "Thứ Hai, 30 Tháng 11" — tiêu đề mở trang sổ. */
function pageDate(k) {
  const wd = fmtDay(k, { weekday: 'long' });
  const W = wd.charAt(0).toUpperCase() + wd.slice(1);
  const d = Number(k.slice(8)), m = Number(k.slice(5, 7));
  if (getLocale() === 'vi') return `${W}, ${d} Tháng ${m}`;
  return `${W}, ${d} ${new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(new Date(2026, m - 1, 1))}`;
}

const stripHabit = () => gridHabit() || selectedHabit();

function stripHtml() {
  const total = totalDays();
  const date = `<p class="strip-date">${esc(pageDate(store.today))}</p>`;
  if (total === 0) return `<div class="strip invite" id="strip" data-mode="invite">${date}<p class="lead">${t('strip.invite')}</p></div>`;
  const sel = stripHabit();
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
  return `${esc(sel.name)} <span class="shields" aria-label="${t('strip.shields', { n: st.shields })}">${shields}</span>`;
}

function dayIndicator() {
  const band = intensityOf(store.today).band;
  // Chỉ báo bậc ĐANG đạt — không bao giờ hiện khoảng cách tới Ngày Đỉnh
  return `<span class="dots" id="s-dots" aria-hidden="true">${[1, 2, 3].map((b) => `<i class="b${b} ${b <= band ? 'on' : ''}"></i>`).join('')}</span><span class="lbl ${band === 3 ? 'peak' : ''}" id="s-lbl">${t('band.' + band)}</span>`;
}

function metaText() {
  return t('strip.meta', { m: minutes(focusMsOn(store.today)), n: intensityOf(store.today).taskCount });
}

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

function flashHtml() {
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
    </div>`;
  }
  return `<div class="habits-block ${wantCollapsed() ? 'collapsed' : ''}" id="habits-block">
    <div class="all-done" id="all-done">
      <p class="serif">${t('habits.allDone')}</p>${stamp(t('stamp.allDone'))}
      <div class="names" id="collapsed-names" aria-label="${t('habits.names')}">${namesHtml()}</div>
      <div><button type="button" class="text-btn" data-act="habits-reopen">${t('habits.reopen')}</button></div>
    </div>
    <ul class="habit-rows">${habitsByUsualTime().map(habitRow).join('')}</ul>
    <a class="manage-link" href="#/vault">${t('habits.manage')}</a>
  </div>`;
}

function namesHtml() {
  const cur = store.gridMode;
  return activeHabits().map((h) => `<button type="button" class="pill-btn ${h.id === cur ? 'on' : ''}" data-act="select-habit" data-id="${h.id}"
    ${h.id === cur ? 'aria-current="true"' : ''}>${habitIcon(h.iconKey)}${esc(h.name)}</button>`).join('');
}

function lockAvailable() {
  const hour = new Date().getHours();
  return (hour >= LOCK_HOUR || hour < DAY_BOUNDARY_HOUR) && !store.data.notes.get(store.today)?.text;
}

function noteArea() {
  const note = store.data.notes.get(store.today)?.text || '';
  const d = ui.lockOpen ? dayDetail(store.today) : null;
  return `<div id="note-area">
    ${ui.lockOpen ? `<p class="lock-summary">${t('lock.summary', { h: d.H, e: d.E, m: minutes(d.focusMs), n: d.taskCount })}</p>` : ''}
    <div class="note-wrap">
      <input class="note-input" data-edit="note" maxlength="${NOTE_MAX}" value="${esc(note)}"
        placeholder="${t('note.placeholder')}" aria-label="${t('note.aria')}" autocomplete="off">
      <span class="saved-hint" id="saved-hint" aria-live="polite">${t('note.saved')}</span>
    </div>
    ${lockAvailable() && !ui.lockOpen ? `<button type="button" class="text-btn lock-day" data-act="lock-day">${t('lock.cta')}</button>` : ''}
  </div>`;
}

export function openLock() {
  ui.lockOpen = true;
  const area = document.getElementById('note-area');
  if (area) area.outerHTML = noteArea();
  document.querySelector('#note-area .note-input')?.focus();
}
export function refreshNoteArea() {
  if (store.data.notes.get(store.today)?.text) ui.lockOpen = false;
  const area = document.getElementById('note-area');
  if (area && !area.contains(document.activeElement)) area.outerHTML = noteArea();
}
/** "Đã lưu" mờ dần 1.2s ở góc ô ghi chú. */
export function flashSaved(scope = document) {
  const el = scope.querySelector('.saved-hint') || document.getElementById('saved-hint');
  if (!el) return;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

const wantCollapsed = () => habitsSettled() && ui.reopenedOn !== store.today;

function rowState(h) {
  const log = logOf(h.id, store.today);
  const role = dayRole(h, store.today, store.data.pauses);
  const status = log && (log.status === 'done' || log.status === 'mini') ? log.status : 'none';
  const parts = [];
  if (role === 'paused') parts.push(t('habit.pausedToday'));
  else if (role === 'rest') parts.push(t('habit.restToday'));
  else if (h.schedule?.type === 'timesPerWeek') { const p = weekProgress(h, store.data.logs, store.today); parts.push(t('habit.weekProgress', { done: p.done, n: p.target })); }
  if (h.kind === 'counter' && h.countTarget) parts.push(t('counter.progress', { n: log?.count || 0, target: h.countTarget, unit: h.countUnit || '' }));
  if (h.kind === 'duration' && h.durationTargetMs) {
    const got = minutes(habitFocusMs(h.id, store.today)), goal = minutes(h.durationTargetMs);
    parts.push(got ? t('habit.durationProgress', { got, goal }) : t('habit.duration', { goal }));
  }
  const selected = store.gridMode === h.id;
  if (selected && h.miniLabel) parts.push(t('habit.miniIs', { def: h.miniLabel }));
  const cls = `habit-row s-${status} ${role === 'rest' || role === 'paused' ? 'resting' : ''} ${selected ? 'selected' : ''} ${isFlexOpen(h) ? 'flex-open' : ''}`;
  const label = status === 'done' ? t('habit.done') : status === 'mini' ? t('habit.mini') : t('habit.notDone');
  return { status, meta: parts.join(' · '), cls, selected, label, count: log?.count || 0 };
}

function counterCtl(h, count) {
  if (h.kind !== 'counter' || !h.countTarget) return '';
  return `<button type="button" class="cnt-btn" data-act="count" data-id="${h.id}" data-d="-1" aria-label="${t('counter.minus')}" ${count > 0 ? '' : 'hidden'}>−1</button>
    <button type="button" class="cnt-btn" data-act="count" data-id="${h.id}" data-d="1" aria-label="${t('counter.plus')}">+1</button>`;
}

function habitRow(h) {
  const r = rowState(h);
  return `<li class="${r.cls}" data-hid="${h.id}" data-act="select-habit" data-id="${h.id}" ${r.selected ? 'aria-current="true"' : ''}>
    <button type="button" class="check" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${r.status !== 'none'}" aria-label="${esc(h.name)}: ${r.label}">
      <svg viewBox="0 0 28 28" aria-hidden="true">
        <circle class="c-ring" cx="14" cy="14" r="12"/>
        <path class="c-half" d="M14 2a12 12 0 0 0 0 24z"/>
        <circle class="c-fill" cx="14" cy="14" r="12"/>
        <path class="c-tick" d="M8.5 14.5l3.5 3.5 7.5-8"/>
      </svg>
    </button>
    <div class="habit-main"><span class="name">${habitIcon(h.iconKey)}${esc(h.name)}</span><span class="meta">${esc(r.meta)}</span></div>
    <div class="row-ctl">
      <span class="cnt-host">${counterCtl(h, r.count)}</span>
      <button type="button" class="mini-btn ${r.status === 'mini' ? 'on' : ''}" data-act="habit-mini" data-id="${h.id}" aria-pressed="${r.status === 'mini'}">${icon.half}<span>${t('habit.miniShort')}</span></button>
      ${h.kind === 'duration' ? `<button type="button" class="ghost-btn" data-act="focus-habit" data-id="${h.id}" aria-label="${t('focus.forHabit')}">${icon.play}<span>${minutes(h.durationTargetMs || 1500000)}′</span></button>` : ''}
    </div>
  </li>`;
}

/* ---------- Cột phải: Việc hôm nay · Tập trung · Thẻ mốc ---------- */
function batteryHtml() {
  const b = battery();
  const peak = intensityOf(store.today).band === 3;
  const segs = [0, 1, 2, 3, 4].map((i) => `<rect class="seg" x="${4 + i * 6.6}" y="4" width="5.6" height="12" rx="1" style="transform:scaleX(${segFill(b.pct, i)})"/>`).join('');
  const txt = b.pct == null
    ? `<span class="b-pct">—</span><span class="b-sub">· ${t('battery.ready')}</span>`
    : `<span class="b-pct">${roll(Math.round(b.pct * 100), 'b-num')}%</span><span class="b-sub">· ${b.pct >= 1 ? t('battery.full') : t('battery.count', { done: b.done, total: b.total })}</span>`;
  // Con dấu Ngày Đỉnh: cộp ĐÚNG MỘT nơi — trên cục pin, sau khi đã xảy ra. Pin đầy ngày thường: không dấu.
  return `<div class="battery ${b.pct == null ? 'idle' : ''}" id="battery" role="img" aria-label="${esc(b.pct == null ? t('battery.ready') : t('battery.aria', { pct: Math.round(b.pct * 100), done: b.done, total: b.total }))}">
    <svg viewBox="0 0 46 20" aria-hidden="true"><rect class="b-body" x="1" y="1" width="39" height="18" rx="3"/><rect class="b-tip" x="41" y="6.5" width="3.5" height="7" rx="1"/><g class="segs">${segs}</g></svg>
    <span class="b-txt" id="b-txt">${txt}</span>
    <span id="b-stamp">${peak ? stamp(t('stamp.peak')) : ''}</span>
  </div>`;
}
const segFill = (pct, i) => (pct == null ? 0 : Math.max(0, Math.min(1, pct * 5 - i))).toFixed(3);

function output(settings) {
  const open = openTasks();
  const shown = open.slice(0, TASK_DISPLAY_CAP);
  const rest = open.length - shown.length;
  const done = doneTodayTasks();
  const presets = settings.pomodoroPresets || [25, 50];
  const tomorrow = addDays(store.today, 1);
  return `
    <h2 class="sec-title">${t('today.tasks')}</h2>
    ${batteryHtml()}
    <ul class="tasks ${ui.hideDone ? 'hide-done' : ''}" id="tasks">
      ${shown.map((x) => taskRow(x, false)).join('')}
      ${done.map((x) => taskRow(x, true)).join('')}
    </ul>
    ${!open.length && !done.length ? `<p class="empty-note">${t('today.noTasks')}</p>` : ''}
    ${rest > 0 ? `<p class="more"><a href="#/vault">${t('today.moreTasks', { n: rest })}</a></p>` : ''}
    ${done.length >= 3 ? `<button type="button" class="text-btn done-toggle" data-act="toggle-done">${ui.hideDone ? t('done.show', { n: done.length }) : t('done.hide', { n: done.length })}</button>` : ''}
    <form class="quick-add" data-form="add-task" autocomplete="off">
      <input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}">
      <div class="due-chips" role="radiogroup" aria-label="${t('add.when')}">
        <button type="button" role="radio" class="${ui.due === 'today' ? 'on' : ''}" aria-checked="${ui.due === 'today'}" data-act="due" data-v="today">${t('add.today')}</button>
        <button type="button" role="radio" class="${ui.due === 'tomorrow' ? 'on' : ''}" aria-checked="${ui.due === 'tomorrow'}" data-act="due" data-v="tomorrow">${t('add.tomorrow')}</button>
        <button type="button" role="radio" class="${ui.due === 'pick' ? 'on' : ''}" aria-checked="${ui.due === 'pick'}" data-act="due" data-v="pick">${t('add.pick')}</button>
        ${ui.due === 'pick' ? `<input type="date" name="due" min="${tomorrow}" value="${ui.dueDate || tomorrow}" aria-label="${t('add.pick')}">` : ''}
      </div>
    </form>
    <hr class="out-rule">
    <h2 class="sec-title">${t('focus.title')}</h2>
    <div class="focus-start">
      <button type="button" class="primary big-btn" data-act="focus-start" data-min="${presets[0]}">${icon.play} ${t('focus.start')} · ${presets[0]}′</button>
      ${presets[1] ? `<button type="button" class="link-btn" data-act="focus-start" data-min="${presets[1]}">${presets[1]}′</button>` : ''}
      <button type="button" class="link-btn" data-act="focus-try">${t('focus.try2')}</button>
      <form class="focus-custom" data-form="focus-custom" autocomplete="off">
        <input type="number" name="min" min="5" max="180" step="1" inputmode="numeric" placeholder="40" aria-label="${t('focus.custom')}">
        <span>${t('focus.minUnit')}</span>
        <button type="submit" aria-label="${t('focus.customGo')}">${icon.play}</button>
      </form>
    </div>
    ${nextCardHtml(gridHabit())}`;
}

function subMeta(task) {
  const subs = subtasksOf(task.id);
  const n = subs.filter((x) => x.completedAt).length;
  return { subs, n, total: subs.length, ready: !task.completedAt && subs.length > 0 && n === subs.length };
}

function taskRow(task, done) {
  const pending = done ? 0 : daysPending(task);
  const askNow = !done && pending >= PENDING_ASK_DAYS && !task.promptedAt;
  const sm = subMeta(task);
  const open = ui.expanded.has(task.id) && !task.completedAt;
  return `<li class="task ${done ? 'done' : ''}" data-tid="${task.id}">
    <div class="trow">
      <button type="button" class="tcheck" data-act="task-toggle" data-id="${task.id}" aria-pressed="${done}" aria-label="${esc(task.title)}"><svg viewBox="0 0 18 18" aria-hidden="true"><path class="t-tick" d="M4.5 9.5l3 3 6-6.5"/></svg></button>
      <span class="ttitle" data-dbl="task-rename" data-id="${task.id}">${esc(task.title)}</span>
      ${pending >= PENDING_DOT_DAYS ? `<span class="pending">${t('task.pending', { n: pending })}</span>` : ''}
      <span class="ready" ${sm.ready ? '' : 'hidden'}>${t('sub.ready')}</span>
      ${sm.total ? `<button type="button" class="sub-toggle" data-act="sub-toggle" data-id="${task.id}" aria-expanded="${open}" aria-label="${t('sub.toggle')}">${sm.n}/${sm.total}</button>` : ''}
      <span class="row-tools">
        ${!sm.total && !done ? `<button type="button" class="icon-btn" data-act="sub-toggle" data-id="${task.id}" aria-label="${t('sub.add')}">${t('sub.add')}</button>` : ''}
        ${!done ? `<button type="button" class="icon-btn" data-act="task-up" data-id="${task.id}" aria-label="${t('vault.up')}">${icon.up}</button>
        <button type="button" class="icon-btn" data-act="task-down" data-id="${task.id}" aria-label="${t('vault.down')}">${icon.down}</button>` : ''}
        <button type="button" class="icon-btn" data-act="task-rename" data-id="${task.id}" aria-label="${t('task.edit')}">${icon.pencil}</button>
        ${!done ? `<button type="button" class="icon-btn" data-act="focus-task" data-id="${task.id}" aria-label="${t('focus.forTask')}">${icon.play}</button>` : ''}
        <button type="button" class="icon-btn" data-act="task-delete" data-id="${task.id}" aria-label="${t('task.delete')}">${icon.x}</button>
      </span>
    </div>
    ${askNow ? `<div class="task-ask"><span>${t('task.ask7', { n: pending })}</span>
      <button type="button" data-act="task-keep" data-id="${task.id}">${t('task.doToday')}</button>
      <button type="button" data-act="task-drop" data-id="${task.id}">${t('task.drop')}</button></div>` : ''}
    ${done ? '' : `<div class="subs ${open ? 'open' : ''}"><div class="subs-in">
      <ul class="sub-list">${sm.subs.map(subRow).join('')}</ul>
      <form class="sub-add" data-form="add-sub" data-pid="${task.id}" autocomplete="off"><input name="title" maxlength="200" placeholder="${t('sub.placeholder')}" aria-label="${t('sub.placeholder')}"></form>
    </div></div>`}
  </li>`;
}

function subRow(x) {
  return `<li class="sub ${x.completedAt ? 'done' : ''}" data-sid="${x.id}">
    <button type="button" class="tcheck" data-act="task-toggle" data-id="${x.id}" aria-pressed="${!!x.completedAt}" aria-label="${esc(x.title)}"><svg viewBox="0 0 18 18" aria-hidden="true"><path class="t-tick" d="M4.5 9.5l3 3 6-6.5"/></svg></button>
    <span class="ttitle">${esc(x.title)}</span>
    <button type="button" class="icon-btn" data-act="task-delete" data-id="${x.id}" aria-label="${t('task.delete')}">${icon.x}</button>
  </li>`;
}

/* ================= Cập nhật tại chỗ ================= */
function patchStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  const wantMode = totalDays() === 0 ? 'invite' : 'full';
  const hasStreak = !!el.querySelector('.strip-streak');
  if (el.dataset.mode !== wantMode || (wantMode === 'full' && hasStreak !== !!stripHabit())) { el.outerHTML = stripHtml(); return; }
  if (wantMode === 'invite') return;
  setRoll(document.getElementById('s-total'), totalDays());
  const sel = stripHabit();
  if (sel) {
    const st = store.streaks.get(sel.id);
    const r = document.getElementById('s-streak');
    setRoll(r, st.current);
    r.classList.toggle('zero', st.current === 0);
    document.getElementById('s-who').innerHTML = whoHtml(sel, st);
  }
  const band = intensityOf(store.today).band;
  document.querySelectorAll('#s-dots i').forEach((d, i) => d.classList.toggle('on', i + 1 <= band));
  const lbl = document.getElementById('s-lbl');
  lbl.textContent = t('band.' + band);
  lbl.classList.toggle('peak', band === 3);
  document.getElementById('s-meta').textContent = metaText();
}

const pop = (el) => { if (!el) return; el.classList.remove('pop'); void el.getBoundingClientRect(); el.classList.add('pop'); };

export function patchHabits(immediate = false) {
  const block = document.getElementById('habits-block');
  if (!block) return;
  for (const h of activeHabits()) {
    const li = block.querySelector(`li[data-hid="${h.id}"]`);
    if (!li) continue;
    const r = rowState(h);
    const wasDone = li.classList.contains('s-done');
    if (li.className !== r.cls) li.className = r.cls;
    if (!wasDone && r.status === 'done') pop(li.querySelector('.check svg'));
    if (r.selected) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    const btn = li.querySelector('.check');
    btn.setAttribute('aria-pressed', String(r.status !== 'none'));
    btn.setAttribute('aria-label', `${h.name}: ${r.label}`);
    li.querySelector('.meta').textContent = r.meta;
    const mini = li.querySelector('.mini-btn');
    mini.classList.toggle('on', r.status === 'mini');
    mini.setAttribute('aria-pressed', String(r.status === 'mini'));
    const minus = li.querySelector('.cnt-btn[data-d="-1"]');
    if (minus) minus.hidden = !(r.count > 0);
  }
  const names = document.getElementById('collapsed-names');
  if (names) names.innerHTML = namesHtml();
  clearTimeout(collapseTimer);
  if (!wantCollapsed()) block.classList.remove('collapsed');
  else if (!block.classList.contains('collapsed')) {
    const collapse = () => {
      if (!wantCollapsed()) return;
      block.classList.add('collapsed');
      // Con dấu "xong hết thói quen" — chỉ cộp khi vừa xảy ra
      if (!immediate) block.querySelector('#all-done .stamp')?.classList.add('fresh');
    };
    if (immediate) collapse(); else collapseTimer = setTimeout(collapse, COLLAPSE_DELAY_MS);
  }
}

function patchBattery() {
  const el = document.getElementById('battery');
  if (!el) return;
  const b = battery();
  const idle = b.pct == null;
  if (idle !== el.classList.contains('idle')) { el.outerHTML = batteryHtml(); return; }
  el.querySelectorAll('.seg').forEach((s, i) => { s.style.transform = `scaleX(${segFill(b.pct, i)})`; });
  if (!idle) {
    setRoll(document.getElementById('b-num'), Math.round(b.pct * 100));
    el.querySelector('.b-sub').textContent = `· ${b.pct >= 1 ? t('battery.full') : t('battery.count', { done: b.done, total: b.total })}`;
    el.setAttribute('aria-label', t('battery.aria', { pct: Math.round(b.pct * 100), done: b.done, total: b.total }));
  }
  const host = document.getElementById('b-stamp');
  const peak = intensityOf(store.today).band === 3;
  if (peak && !host.firstChild) host.innerHTML = stamp(t('stamp.peak'), true);
  if (!peak && host.firstChild) host.innerHTML = '';
}

function patchParentMeta(pid) {
  const li = document.querySelector(`.task[data-tid="${pid}"]`);
  const x = store.data.tasks.find((k) => k.id === pid);
  if (!li || !x) return false;
  const sm = subMeta(x);
  const tg = li.querySelector('.trow > .sub-toggle');
  if (!!tg !== !!sm.total) return false; // lần đầu có / vừa hết việc con → vẽ lại dòng
  if (tg) tg.textContent = `${sm.n}/${sm.total}`;
  li.querySelector('.ready').hidden = !sm.ready;
  return true;
}

function patchTasks(taskId) {
  const x = store.data.tasks.find((k) => k.id === taskId);
  // Việc con: chỉ đổi dòng đó + nhãn tiến độ của cha
  if (x?.parentTaskId) {
    const li = document.querySelector(`.sub[data-sid="${taskId}"]`);
    if (!li || !patchParentMeta(x.parentTaskId)) { rerenderOut(); return; }
    const was = li.classList.contains('done');
    li.classList.toggle('done', !!x.completedAt);
    li.querySelector('.tcheck').setAttribute('aria-pressed', String(!!x.completedAt));
    if (!was && x.completedAt) pop(li.querySelector('.tcheck'));
    return;
  }
  const open = openTasks();
  const list = document.getElementById('tasks');
  const li = taskId && list?.querySelector(`.task[data-tid="${taskId}"]`);
  const shownOpen = list ? list.querySelectorAll(':scope > .task:not(.done)').length : 0;
  const expected = Math.min(open.length, TASK_DISPLAY_CAP);
  if (!li || !x || (x.completedAt ? shownOpen - 1 : shownOpen + 1) !== expected) { rerenderOut(); return; }
  // Việc đã xong ≥ 3 làm hiện nút thu gọn → vẽ lại để nút xuất hiện đúng lúc
  if (doneTodayTasks().length === 3 || doneTodayTasks().length === 2) { rerenderOut(); return; }
  const done = !!x.completedAt;
  li.classList.toggle('done', done);
  li.querySelector('.trow > .tcheck').setAttribute('aria-pressed', String(done));
  if (done) { pop(li.querySelector('.trow > .tcheck')); li.querySelector('.task-ask')?.remove(); toggleExpand(x.id, false); }
}

export function rerenderOut() {
  const out = document.getElementById('out');
  if (!out) return;
  const active = document.activeElement;
  const form = active?.closest?.('form');
  const key = form ? (form.dataset.pid ? `form[data-pid="${form.dataset.pid}"]` : `form[data-form="${form.dataset.form}"]`) : null;
  out.innerHTML = output(store.data.settings);
  if (key) out.querySelector(`${key} input`)?.focus();
}

/** Đổi chế độ lưới: chỉ vẽ lại lưới + chú giải + tab (không đụng cột phải trừ thẻ mốc). */
export function patchGridMode() {
  const gh = gridHabit();
  const wrap = document.getElementById('mini-wrap');
  if (wrap) wrap.innerHTML = miniHtml(gh);
  const tabs = document.getElementById('mtabs-host');
  if (tabs) tabs.innerHTML = modeTabs(activeHabits());
  const legend = document.getElementById('legend-bar');
  if (legend) legend.innerHTML = legendHtml(gh);
  patchStrip();
  patchHabits();
  showDetail(null);
  patchNextCard(gh);
}

/**
 * Cập nhật tại chỗ sau một thao tác nóng.
 * @param {{ taskId?: string|null, hoverDate?: string|null, full?: boolean }} opts
 */
export function patchToday({ taskId = null, hoverDate = null } = {}) {
  const gh = gridHabit();
  patchStrip();
  patchHabits();
  patchMini(document.querySelector('.grid-host svg.mini'), gh);
  const legend = document.getElementById('legend-bar');
  if (legend) legend.innerHTML = legendHtml(gh);
  if (taskId !== null) patchTasks(taskId);
  patchBattery();
  showDetail(hoverDate);
  const flash = document.getElementById('flash');
  if (flash) flash.innerHTML = flashHtml();
  patchNextCard(gh);
  checkPeak();
}

/** Vừa vượt ngưỡng Ngày Đỉnh: ô hôm nay nảy nhẹ một lần (chỉ transform). */
export function checkPeak() {
  const band = intensityOf(store.today).band;
  if (lastBand !== null && lastBand < 3 && band === 3) {
    pop(document.querySelector('.grid-host .mini rect.today'));
    navigator.vibrate?.([12, 60, 12]);
  }
  lastBand = band;
}
