// ui/today.js — màn Hôm nay. Cột trái 58% = bản sắc (habit). Cột phải 42% = sản lượng (task, focus).
import {
  store, selectedHabit, habitsByUsualTime, activeHabits, logOf, intensityOf, isPeakOfWeeks,
  openTasks, doneTodayTasks, daysPending, focusMsOn, habitFocusMs,
} from '../store.js';
import { dayRole } from '../engine/dates.js';
import { weekProgress } from '../engine/streak.js';
import { renderGrid, weekdayHeader } from './grid.js';
import { esc, fmtDay, fmtNum, icon, minutes } from './util.js';
import { t } from '../i18n.js';
import {
  GRID_WEEKS, MAX_SHIELDS, TASK_DISPLAY_CAP, PENDING_DOT_DAYS, PENDING_ASK_DAYS,
} from '../constants.js';

export function renderToday(settings) {
  const habits = activeHabits();
  return `<div class="today">
    <section class="col-identity">${habits.length ? identity() : emptyHabits()}</section>
    <section class="col-output">${output(settings)}</section>
  </div>`;
}

function emptyHabits() {
  return `<p class="pill">${esc(fmtDay(store.today))}</p>
    <div class="empty">
      <h1 class="empty-title">${t('today.emptyTitle')}</h1>
      <p>${t('today.emptyBody')}</p>
      <div class="row-actions">
        <button type="button" class="primary" data-act="seed-habits">${t('today.seed')}</button>
        <a class="btn" href="#/vault">${t('today.addOwn')}</a>
      </div>
    </div>`;
}

function identity() {
  const sel = selectedHabit();
  const st = store.streaks.get(sel.id);
  const shields = Array.from({ length: MAX_SHIELDS }, (_, i) => (i < st.shields ? icon.shield : icon.shieldEmpty)).join('');
  return `
    <p class="pill">${esc(fmtDay(store.today))}</p>
    <div class="hero">
      <div class="hero-num" aria-label="${t('today.heroAria', { n: st.current, name: esc(sel.name) })}">${st.current}</div>
      <p class="hero-label">${t('today.heroUnit')} · <strong>${esc(sel.name)}</strong>
        <span class="shields" title="${t('today.shields', { n: st.shields })}">${shields}</span></p>
    </div>
    <ul class="habit-rows">${habitsByUsualTime().map(habitRow).join('')}</ul>
    <div class="switcher" role="tablist" aria-label="${t('today.switcher')}">
      ${activeHabits().map((h) => `<button type="button" role="tab" class="pill-btn ${h.id === sel.id ? 'on' : ''}"
        aria-selected="${h.id === sel.id}" data-act="select-habit" data-id="${h.id}">${esc(h.name)}</button>`).join('')}
    </div>
    <div class="grid-wrap">${weekdayHeader()}${renderGrid(sel, GRID_WEEKS, { label: t('today.gridAria', { name: esc(sel.name) }) })}</div>
    <p class="truth">${isPeakOfWeeks() ? t('today.peak') : ''}</p>
    <dl class="trio">
      <div><dt>${t('stat.streak')}</dt><dd>${st.current}</dd></div>
      <div><dt>${t('stat.resilience')}</dt><dd>${st.resilience == null ? '—' : fmtNum(st.resilience * 100) + '%'}</dd></div>
      <div><dt>${t('stat.total')}</dt><dd>${st.total}</dd></div>
    </dl>`;
}

function habitRow(h) {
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
  const label = status === 'done' ? t('habit.done') : status === 'mini' ? t('habit.mini') : t('habit.notDone');
  return `<li class="habit-row s-${status} ${role === 'rest' || role === 'paused' ? 'resting' : ''}">
    <button type="button" class="check" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${status !== 'none'}"
      aria-label="${esc(h.name)}: ${label}">
      <svg viewBox="0 0 28 28" aria-hidden="true">
        <circle class="c-ring" cx="14" cy="14" r="12"/>
        <path class="c-half" d="M14 2a12 12 0 0 0 0 24z"/>
        <circle class="c-fill" cx="14" cy="14" r="12"/>
        <path class="c-tick" d="M8.5 14.5l3.5 3.5 7.5-8"/>
      </svg>
    </button>
    <div class="habit-main"><span class="name">${esc(h.name)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ''}</div>
    <button type="button" class="mini-btn ${status === 'mini' ? 'on' : ''}" data-act="habit-mini" data-id="${h.id}"
      title="${esc(t('habit.miniTitle', { def: h.miniLabel || '—' }))}">${t('habit.miniShort')}</button>
    ${h.kind === 'duration' ? `<button type="button" class="ghost-btn" data-act="focus-habit" data-id="${h.id}"
      title="${t('focus.forHabit')}">${icon.play}<span>${minutes(h.durationTargetMs || 1500000)}′</span></button>` : ''}
  </li>`;
}

function output(settings) {
  const open = openTasks();
  const shown = open.slice(0, TASK_DISPLAY_CAP);
  const rest = open.length - shown.length;
  const done = doneTodayTasks();
  const presets = settings.pomodoroPresets || [25, 50];
  const focusToday = minutes(focusMsOn(store.today));
  const inten = intensityOf(store.today);
  return `
    <h2 class="col-title">${t('today.tasks')}</h2>
    <ul class="tasks">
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
    </div>
    <p class="focus-today">${t('today.focusToday', { n: focusToday })}
      <span class="sep">·</span> ${t('today.tasksDone', { n: inten.taskCount })}</p>`;
}

function taskRow(task, done) {
  const pending = done ? 0 : daysPending(task);
  const askNow = !done && pending >= PENDING_ASK_DAYS && !task.promptedAt;
  return `<li class="task ${done ? 'done' : ''}">
    <button type="button" class="tcheck" data-act="task-toggle" data-id="${task.id}" aria-pressed="${done}"
      aria-label="${esc(task.title)}"></button>
    <span class="ttitle">${esc(task.title)}</span>
    ${pending >= PENDING_DOT_DAYS ? `<span class="ink-dot" title="${t('task.pending', { n: pending })}"></span>` : ''}
    ${done ? '' : `<button type="button" class="icon-btn" data-act="focus-task" data-id="${task.id}" title="${t('focus.forTask')}">${icon.play}</button>`}
    <button type="button" class="icon-btn" data-act="task-delete" data-id="${task.id}" title="${t('task.delete')}">${icon.x}</button>
    ${askNow ? `<div class="task-ask"><span>${t('task.ask7', { n: pending })}</span>
      <button type="button" data-act="task-keep" data-id="${task.id}">${t('task.doToday')}</button>
      <button type="button" data-act="task-drop" data-id="${task.id}">${t('task.drop')}</button></div>` : ''}
  </li>`;
}
