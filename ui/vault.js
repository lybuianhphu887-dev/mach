// ui/vault.js — màn Kho: việc còn nợ, habit, tạm nghỉ dài.
import { store, openTasks, futureTasks, subtasksOf, activeHabits, daysPending } from '../store.js';
import { esc, fmtDay, icon } from './util.js';
import { habitIcon, HABIT_ICON_KEYS } from './icons.js';
import { t } from '../i18n.js';
import { MAX_HABITS, PENDING_DOT_DAYS } from '../constants.js';

export function renderVault() {
  const open = openTasks();
  const future = futureTasks();
  const habits = store.data.habits;
  const active = activeHabits();
  const archived = habits.filter((h) => h.archivedAt);
  const pauses = [...store.data.pauses].sort((a, b) => (a.fromDate < b.fromDate ? 1 : -1));

  return `<div class="page vault">
    <section>
      <h2 class="sec-title">${t('vault.tasks', { n: open.length })}</h2>
      <ul class="vault-tasks">${open.map((x, i) => taskLi(x, i, open, active)).join('')}</ul>
      ${!open.length ? `<p class="quiet">${t('vault.noTasks')}</p>` : ''}
      <form class="quick-add" data-form="add-task" autocomplete="off">
        <input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}">
      </form>
      <p class="quiet small">${t('vault.taskNote')}</p>
      ${future.length ? `<h3 class="sub-title">${t('vault.scheduled', { n: future.length })}</h3>
        <ul class="vault-tasks">${future.map((x, i) => taskLi(x, i, future, active, true)).join('')}</ul>` : ''}
    </section>

    <section>
      <h2 class="sec-title">${t('vault.habits', { n: active.length, max: MAX_HABITS })}</h2>
      <ul class="vault-habits">
        ${active.map((h) => `<li>
          <div><strong>${habitIcon(h.iconKey)}${esc(h.name)}</strong><span class="meta">${esc(describeHabit(h))}</span>
            ${h.miniLabel ? `<span class="meta">${t('habit.miniDef')}: ${esc(h.miniLabel)}</span>` : ''}</div>
          <span class="row-tools">
            <button type="button" data-act="habit-edit" data-id="${h.id}">${t('common.edit')}</button>
            <button type="button" data-act="habit-archive" data-id="${h.id}">${t('vault.archive')}</button>
          </span>
        </li>`).join('')}
      </ul>
      ${active.length < MAX_HABITS
        ? `<button type="button" class="primary" data-act="habit-new">${t('vault.newHabit')}</button>`
        : `<p class="quiet small">${t('vault.habitCap', { max: MAX_HABITS })}</p>`}
      ${archived.length ? `<h3 class="sub-title">${t('vault.archived')}</h3><ul class="vault-habits archived">
        ${archived.map((h) => `<li><div>${esc(h.name)}</div><span class="row-tools">
          <button type="button" data-act="habit-restore" data-id="${h.id}" ${active.length >= MAX_HABITS ? 'disabled' : ''}>${t('vault.restore')}</button></span></li>`).join('')}
      </ul>` : ''}
    </section>

    <section>
      <h2 class="sec-title">${t('vault.pauses')}</h2>
      <p class="quiet small">${t('vault.pauseNote')}</p>
      <ul class="vault-pauses">
        ${pauses.map((p) => `<li>
          <div><strong>${fmtDay(p.fromDate, { day: 'numeric', month: 'numeric', year: 'numeric' })} → ${fmtDay(p.toDate, { day: 'numeric', month: 'numeric', year: 'numeric' })}</strong>
            <span class="meta">${p.habitId ? esc(habits.find((h) => h.id === p.habitId)?.name || '?') : t('vault.allHabits')}${p.reason ? ' · ' + esc(p.reason) : ''}</span></div>
          <button type="button" class="icon-btn" data-act="pause-delete" data-id="${p.id}" title="${t('task.delete')}">${icon.x}</button>
        </li>`).join('')}
      </ul>
      <form class="pause-form" data-form="add-pause">
        <label>${t('vault.from')}<input type="date" name="fromDate" required value="${store.today}"></label>
        <label>${t('vault.to')}<input type="date" name="toDate" required value="${store.today}"></label>
        <label>${t('vault.forHabit')}<select name="habitId"><option value="">${t('vault.allHabits')}</option>
          ${active.map((h) => `<option value="${h.id}">${esc(h.name)}</option>`).join('')}</select></label>
        <label class="grow">${t('vault.reason')}<input name="reason" maxlength="80" placeholder="${t('vault.reasonPh')}"></label>
        <button type="submit">${t('vault.addPause')}</button>
      </form>
    </section>
  </div>`;
}

/** Một dòng việc trong Kho. Việc hẹn tương lai luôn có nhãn ngày hẹn — để không ai tưởng mất việc. */
function taskLi(x, i, list, active, future = false) {
  const p = daysPending(x);
  const subs = subtasksOf(x.id);
  const tag = future ? `<span class="due-tag">${t('vault.due', { date: fmtDay(x.dueDate, { weekday: 'short', day: 'numeric', month: 'numeric' }) })}</span>`
    : subs.length ? `<span class="pending">${t('vault.steps', { n: subs.filter((k) => k.completedAt).length, total: subs.length })}</span>`
    : p >= PENDING_DOT_DAYS ? `<span class="pending">${t('task.pending', { n: p })}</span>` : '<span></span>';
  return `<li>
    <input class="inline-edit" data-edit="task-title" data-id="${x.id}" value="${esc(x.title)}" maxlength="200" aria-label="${t('vault.taskTitle')}">
    ${tag}
    <select data-edit="task-habit" data-id="${x.id}" aria-label="${t('vault.linkHabit')}">
      <option value="">${t('vault.noLink')}</option>
      ${active.map((h) => `<option value="${h.id}" ${x.linkedHabitId === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}
    </select>
    <span class="row-tools">
      ${future ? '' : `<button type="button" class="icon-btn" data-act="task-move" data-dir="-1" data-id="${x.id}" ${i === 0 ? 'disabled' : ''} aria-label="${t('vault.up')}">${icon.up}</button>
      <button type="button" class="icon-btn" data-act="task-move" data-dir="1" data-id="${x.id}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="${t('vault.down')}">${icon.down}</button>`}
      <button type="button" class="icon-btn" data-act="task-delete" data-id="${x.id}" aria-label="${t('task.delete')}">${icon.x}</button>
    </span>
  </li>`;
}

export function describeHabit(h) {
  const s = h.schedule || {};
  const sched = s.type === 'timesPerWeek' ? t('sched.timesPerWeek', { n: s.n })
    : s.type === 'weekdays' ? t('sched.weekdays')
    : (s.restDays?.length ? t('sched.dailyRest', { days: s.restDays.map((d) => t('wd.' + d)).join(', ') }) : t('sched.daily'));
  const kind = h.kind === 'duration' ? t('kind.durationN', { n: Math.round((h.durationTargetMs || 0) / 60000) }) : t('kind.' + (h.kind || 'binary'));
  return `${kind} · ${sched}`;
}

/** Form habit (trong hộp thoại). */
export function habitFormHtml(h = {}) {
  const s = h.schedule || { type: 'daily', restDays: [] };
  const mins = h.durationTargetMs ? Math.round(h.durationTargetMs / 60000) : 25;
  return `<div class="form-grid">
    <label class="span2">${t('form.name')}<input name="name" required maxlength="40" value="${esc(h.name || '')}"></label>
    <label>${t('form.kind')}<select name="kind">
      ${['binary', 'duration', 'counter'].map((k) => `<option value="${k}" ${(h.kind || 'binary') === k ? 'selected' : ''}>${t('kind.' + k)}</option>`).join('')}
    </select></label>
    <label>${t('form.minutes')}<input type="number" name="minutes" min="1" max="600" value="${mins}"></label>
    <label class="counter-only">${t('form.countTarget')}<input type="number" name="countTarget" min="1" max="9999" value="${h.countTarget || 20}"></label>
    <label class="counter-only">${t('form.countUnit')}<input name="countUnit" maxlength="12" value="${esc(h.countUnit || '')}" placeholder="${t('form.countUnitPh')}"></label>
    <label>${t('form.schedule')}<select name="schedType">
      ${['daily', 'weekdays', 'timesPerWeek'].map((k) => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${t('sched.' + k + 'Label')}</option>`).join('')}
    </select></label>
    <label>${t('form.timesPerWeek')}<input type="number" name="n" min="1" max="7" value="${s.n || 3}"></label>
    <fieldset class="span2"><legend>${t('form.restDays')}</legend>
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="chk"><input type="checkbox" name="restDays" value="${d}" ${(s.restDays || []).includes(d) ? 'checked' : ''}>${t('wd.' + d)}</label>`).join('')}
    </fieldset>
    <label class="span2">${t('form.mini')}<input name="miniLabel" maxlength="80" value="${esc(h.miniLabel || '')}" placeholder="${t('form.miniPh')}"></label>
    <fieldset class="span2 icon-pick"><legend>${t('form.icon')}</legend>
      <label title="${t('form.iconNone')}"><input type="radio" name="iconKey" value="" ${!h.iconKey ? 'checked' : ''}>${t('form.iconNone')}</label>
      ${HABIT_ICON_KEYS.map((k) => `<label title="${t('icon.' + k)}"><input type="radio" name="iconKey" value="${k}" ${h.iconKey === k ? 'checked' : ''} aria-label="${t('icon.' + k)}">${habitIcon(k)}</label>`).join('')}
    </fieldset>
    <label class="span2">${t('form.why')}<input name="whyStarted" maxlength="140" value="${esc(h.whyStarted || '')}" placeholder="${t('form.whyPh')}"></label>
  </div>`;
}
