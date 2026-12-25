// ui/vault.js — màn Kho: việc còn nợ, habit, tạm nghỉ dài.
import { store, openTasks, futureTasks, subtasksOf, activeHabits, buildingHabits, keepingHabits, daysPending } from '../store.js';
import { esc, fmtDay, icon } from './util.js';
import { habitIcon, HABIT_ICON_KEYS } from './icons.js';
import { t } from '../i18n.js';
import { mascot } from './mascot.js';
import { cornerInRest } from './art.js';
import { MAX_BUILDING, MAX_KEEPING, PENDING_DOT_DAYS } from '../constants.js';

export function renderVault() {
  const open = openTasks();
  const future = futureTasks();
  const habits = store.data.habits;
  const active = activeHabits();
  const archived = habits.filter((h) => h.archivedAt);
  const pauses = [...store.data.pauses].sort((a, b) => (a.fromDate < b.fromDate ? 1 : -1));

  return `<div class="page vault">
    <p class="page-sub">${t('vault.sub')}</p>
    <div class="col">
    <section id="vault-habits">
      ${tierList('building', buildingHabits(), MAX_BUILDING)}
      ${buildingHabits().length < MAX_BUILDING
        ? `<button type="button" class="primary" data-act="habit-new">${t('vault.newHabit')}</button>`
        : `<p class="cap-note">${t('cap.building', { max: MAX_BUILDING })}</p>
           ${keepingHabits().length < MAX_KEEPING ? `<button type="button" data-act="habit-new-keeping">${t('cap.addKeeping')}</button>` : ''}`}
      ${tierList('keeping', keepingHabits(), MAX_KEEPING)}
      ${archived.length ? `<h3 class="sub-title">${t('vault.archived')}</h3><ul class="vault-habits archived">
        ${archived.map((h) => `<li><div>${habitIcon(h.iconKey)}${esc(h.name)}</div><span class="row-tools">
          <button type="button" data-act="habit-restore" data-id="${h.id}" ${buildingHabits().length >= MAX_BUILDING && keepingHabits().length >= MAX_KEEPING ? 'disabled' : ''}>${t('vault.restore')}</button></span></li>`).join('')}
      </ul>` : ''}
    </section>
    ${cornerInRest('goc-kho')}
    </div>
    <div class="col">
    <section class="cap-card">
      <h2 class="sec-title">${t('cap.title')}</h2>
      ${capBar(t('tier.building'), buildingHabits().length, MAX_BUILDING)}
      ${capBar(t('tier.keeping'), keepingHabits().length, MAX_KEEPING)}
      <p class="quiet small">${t('cap.buildingLine')}</p>
      <p class="quiet small">${t('cap.keepingLine')}</p>
    </section>
    <section>
      <h2 class="sec-title">${t('vault.tasks', { n: open.length })}</h2>
      <ul class="vault-tasks">${open.map((x, i) => taskLi(x, i, open, active)).join('')}</ul>
      ${!open.length ? `<div class="empty-tasks">${mascot('idle', { cls: 'mc-sm' })}<p class="quiet">${t('vault.noTasks')}</p></div>` : ''}
      <form class="quick-add" data-form="add-task" autocomplete="off">
        <input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}">
      </form>
      <p class="quiet small">${t('vault.taskNote')}</p>
      ${future.length ? `<h3 class="sub-title">${t('vault.scheduled', { n: future.length })}</h3>
        <ul class="vault-tasks">${future.map((x, i) => taskLi(x, i, future, active, true)).join('')}</ul>` : ''}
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
    <section class="guide-card">
      <h2 class="sec-title">${t('vault.guide')}</h2>
      <p class="quiet small">${t('vault.guideBody')}</p>
      <button type="button" data-act="onboarding">${t('set.onboarding')}</button>
    </section>
    </div>
  </div>`;
}

/** Thanh sức chứa: n / max, cùng ngôn ngữ ô của lưới. */
function capBar(label, n, max) {
  return `<div class="cap-row"><span>${esc(label)}</span><span class="cap-bar" role="img" aria-label="${n}/${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><strong>${n}/${max}</strong></div>`;
}

function tierList(tier, list, max) {
  return `<h2 class="sec-title">${t('vault.tierTitle', { tier: t(tier === 'keeping' ? 'tier.keeping' : 'tier.building'), n: list.length, max })}</h2>
    ${list.length ? `<ul class="vault-habits">${list.map((h) => `<li>
      <div><strong>${habitIcon(h.iconKey)}${esc(h.name)}</strong><span class="meta">${esc(describeHabit(h))}</span>
        ${h.miniLabel ? `<span class="meta">${t('habit.miniDef')}: ${esc(h.miniLabel)}</span>` : ''}</div>
      <button type="button" class="icon-btn more-btn" data-act="habit-menu" data-id="${h.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('habit.menu', { name: h.name }))}">${icon.more}</button>
    </li>`).join('')}</ul>` : `<p class="quiet small">${t('tier.empty')}</p>`}`;
}

/** Một dòng việc trong Kho. Việc hẹn tương lai luôn có nhãn ngày hẹn — để không ai tưởng mất việc. */
function taskLi(x, i, list, active, future = false) {
  const p = daysPending(x);
  const subs = subtasksOf(x.id);
  const tag = future ? `<span class="due-tag">${t('vault.due', { date: fmtDay(x.dueDate, { weekday: 'short', day: 'numeric', month: 'numeric' }) })}</span>`
    : subs.length ? `<span class="pending">${t('vault.steps', { n: subs.filter((k) => k.completedAt).length, total: subs.length })}</span>`
    : p >= PENDING_DOT_DAYS ? `<span class="pending">${t('task.pending', { n: p })}</span>` : '';
  // Tên là chữ thường chứ không phải ô nhập: ô nhập một dòng nuốt mất đuôi tên dài. Sửa tên cùng một cách với Hôm nay (bút chì · bấm đúp).
  return `<li data-tid="${x.id}">
    <div class="vt-main"><span class="ttitle" data-dbl="task-rename" data-id="${x.id}">${esc(x.title)}</span>${tag}</div>
    <div class="vt-ctl"><select data-edit="task-habit" data-id="${x.id}" aria-label="${t('vault.linkHabit')}">
      <option value="">${t('vault.noLink')}</option>
      ${active.map((h) => `<option value="${h.id}" ${x.linkedHabitId === h.id ? 'selected' : ''}>${esc(h.name)}</option>`).join('')}
    </select>
    <span class="row-tools">
      ${future ? '' : `<button type="button" class="icon-btn" data-act="task-move" data-dir="-1" data-id="${x.id}" ${i === 0 ? 'disabled' : ''} aria-label="${t('vault.up')}">${icon.up}</button>
      <button type="button" class="icon-btn" data-act="task-move" data-dir="1" data-id="${x.id}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="${t('vault.down')}">${icon.down}</button>`}
      <button type="button" class="icon-btn" data-act="task-rename" data-id="${x.id}" aria-label="${t('task.edit')}">${icon.pencil}</button>
      <button type="button" class="icon-btn" data-act="task-delete" data-id="${x.id}" aria-label="${t('task.delete')}">${icon.x}</button>
    </span></div>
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
