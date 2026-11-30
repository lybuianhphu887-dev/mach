// Mạch — app.js: khởi động, điều hướng, hành động.
// Bốn màn theo ý định: Hôm nay · Mạch · Kho · Cài đặt. Focus là một trạng thái toàn màn, không phải một nơi.

import { db, put, patch, softDelete, setLog, setSetting, uuid, now, exportData, previewImport, importData, clearSummaries } from './db.js';
import { store, reload, selectHabit, selectedHabit, activeHabits, logOf, openTasks, intensityOf, habitFocusMs } from './store.js';
import { t, applyI18n, getLocale, setLocale } from './i18n.js';
import { post, on } from './tabs.js';
import { initFocus, startFocus, togglePause, setFocusHooks, isOverlayOpen, openOverlay, getSession } from './focus.js';
import { initBackup, chooseBackupFile, resumeBackup, forgetBackup, scheduleBackup, downloadCopy } from './backup.js';
import { renderToday, patchToday, showDetail, reopenHabits, checkBleed, pinDay, getPinned, openLock, refreshNoteArea } from './ui/today.js';
import { renderReview } from './ui/review.js';
import { renderVault, habitFormHtml } from './ui/vault.js';
import { renderSettings } from './ui/settings.js';
import { ask, toast } from './ui/dialog.js';
import { esc, fmtDay, icon } from './ui/util.js';
import { dayKey, daysBetween } from './engine/dates.js';
import { MAX_HABITS, POMODORO_PRESETS, TASK_DISPLAY_CAP, NOTE_MAX } from './constants.js';

const root = document.documentElement;
const main = document.getElementById('app');

/* ================= Theme ================= */
const THEME_KEY = 'mach.theme';
function themePref() {
  try { return localStorage.getItem(THEME_KEY) || 'system'; } catch { return 'system'; }
}
function applyTheme(pref) {
  if (pref === 'system') delete root.dataset.theme; else root.dataset.theme = pref;
  try { pref === 'system' ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, pref); } catch { /* bỏ qua */ }
}
function currentTheme() {
  return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
/** Nút theme là icon: đang tối → mặt trời (sang sáng); đang sáng → trăng khuyết (sang tối). */
function renderThemeButton() {
  const b = document.getElementById('btn-theme');
  const dark = currentTheme() === 'dark';
  b.innerHTML = dark ? icon.sun : icon.moon;
  const label = dark ? t('action.theme.toLight') : t('action.theme.toDark');
  b.setAttribute('aria-label', label);
  b.title = label;
}

/* ================= Render ================= */
const ROUTES = ['today', 'review', 'vault', 'settings'];
const route = () => { const r = location.hash.replace('#/', ''); return ROUTES.includes(r) ? r : 'today'; };

/** Vẽ lại toàn màn — chỉ dùng khi đổi route, đổi ngôn ngữ/theme, hoặc dữ liệu đổi từ tab khác. */
function render() {
  if (!store.data) return;
  const r = route();
  const settings = store.data.settings;
  const scrollY = window.scrollY;
  const active = document.activeElement;
  const keepFocus = active?.closest?.('.quick-add') ? active.closest('form').dataset.form : null;

  if (r === 'today') main.innerHTML = renderToday(settings);
  else if (r === 'review') main.innerHTML = renderReview();
  else if (r === 'vault') main.innerHTML = renderVault();
  else main.innerHTML = renderSettings(settings, themePref());

  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.route === r));
  renderThemeButton();
  document.getElementById('btn-locale').textContent = t('action.locale');
  applyI18n();
  window.scrollTo(0, scrollY);
  if (keepFocus) main.querySelector(`form[data-form="${keepFocus}"] input`)?.focus();
  if (r === 'today') checkBleed();
}

async function refresh() {
  await reload();
  render();
}

/**
 * Mọi thay đổi đi qua đây: ghi → nạp lại → vẽ → báo tab khác → sao lưu âm thầm.
 * `patch` (chỉ ở màn Hôm nay): cập nhật tại chỗ thay vì vẽ lại toàn màn, để hiệu ứng chạy được.
 */
async function commit(fn, patch = null) {
  await fn();
  if (patch && route() === 'today' && document.getElementById('strip')) {
    await reload();
    patchToday(patch);
  } else {
    await refresh();
  }
  post('changed');
  scheduleBackup();
}

/* ================= Thói quen ================= */
let hoverDate = null;
async function toggleHabit(habitId, date, target) {
  const cur = logOf(habitId, date)?.status || null;
  const next = target === 'mini' ? (cur === 'mini' ? null : 'mini') : cur ? null : 'done';
  await commit(() => setLog(habitId, date, next), { hoverDate });
  const h = store.data.habits.find((x) => x.id === habitId);
  toast(next ? t(next === 'mini' ? 'toast.mini' : 'toast.done', { name: h?.name }) : t('toast.undone', { name: h?.name }), {
    label: t('common.undo'),
    run: () => commit(() => setLog(habitId, date, cur), {}),
  });
}

/** 3 habit dogfood đã chốt ở v2.1. */
const DOGFOOD = () => [
  { name: t('seed.gym'), kind: 'binary', schedule: { type: 'timesPerWeek', n: 4 }, miniLabel: t('seed.gymMini'), iconKey: 'dumbbell' },
  { name: t('seed.read'), kind: 'duration', durationTargetMs: 25 * 60000, schedule: { type: 'daily', restDays: [] }, miniLabel: t('seed.readMini'), iconKey: 'book' },
  { name: t('seed.hsk'), kind: 'binary', schedule: { type: 'daily', restDays: [] }, miniLabel: t('seed.hskMini'), iconKey: 'brush' },
];

function habitFromForm(form, base = {}) {
  const f = new FormData(form);
  const kind = f.get('kind');
  const type = f.get('schedType');
  const schedule = type === 'timesPerWeek' ? { type, n: Math.min(7, Math.max(1, Number(f.get('n')) || 1)) }
    : type === 'weekdays' ? { type }
    : { type: 'daily', restDays: f.getAll('restDays').map(Number) };
  return {
    ...base,
    name: String(f.get('name') || '').trim().slice(0, 40),
    kind,
    durationTargetMs: kind === 'duration' ? Math.max(1, Number(f.get('minutes')) || 25) * 60000 : base.durationTargetMs ?? null,
    schedule,
    miniLabel: String(f.get('miniLabel') || '').trim(),
    iconKey: String(f.get('iconKey') || '') || null,
    whyStarted: String(f.get('whyStarted') || '').trim().slice(0, 140),
  };
}

/* ================= Hành động ================= */
const actions = {
  'select-habit': (el) => {
    const changed = selectedHabit()?.id !== el.dataset.id;
    selectHabit(el.dataset.id);
    if (!changed) return;
    // Chuyển thói quen: chỉ sợi chỉ chạy lại, nền ô đứng yên
    if (route() === 'today') patchToday({ animateThread: true, hoverDate });
    else { render(); document.querySelectorAll('.grid .thread').forEach((g) => g.classList.add('animate')); }
  },
  'habits-reopen': () => reopenHabits(),
  'habit-toggle': (el) => toggleHabit(el.dataset.id, store.today, 'done'),
  'habit-mini': (el) => toggleHabit(el.dataset.id, store.today, 'mini'),
  // Bấm ô = mở rộng thanh chi tiết (ghi chú đủ, việc đã xong, nút điền bù)
  'day-open': (el) => pinDay(el.dataset.date),
  'day-close': () => { if (getPinned()) pinDay(getPinned()); },
  'day-mark': (el) => {
    const h = selectedHabit();
    if (!h) return;
    const date = el.dataset.date, v = el.dataset.v;
    const cur = logOf(h.id, date)?.status || null;
    return commit(() => setLog(h.id, date, cur === v ? null : v), { hoverDate: date });
  },
  'lock-day': () => openLock(),
  'seed-habits': () => commit(async () => {
    const n = store.data.habits.length;
    for (const [i, h] of DOGFOOD().entries()) {
      await put('habits', { ...h, id: uuid(), startDate: store.today, sortOrder: n + i, createdAt: now(), archivedAt: null, deletedAt: null });
    }
  }),

  'task-toggle': (el) => {
    const x = store.data.tasks.find((k) => k.id === el.dataset.id);
    if (!x) return;
    return commit(() => patch('tasks', x.id, x.completedAt
      ? { completedAt: null, completedDate: null }
      : { completedAt: now(), completedDate: store.today }), { taskId: x.id });
  },
  'task-delete': async (el) => {
    const id = el.dataset.id;
    await commit(() => softDelete('tasks', id));
    toast(t('toast.taskDeleted'), { label: t('common.undo'), run: () => commit(() => patch('tasks', id, { deletedAt: null })) });
  },
  'task-keep': (el) => commit(() => patch('tasks', el.dataset.id, { promptedAt: now() })),
  'task-drop': (el) => commit(() => patch('tasks', el.dataset.id, { promptedAt: now(), deletedAt: now() })),
  'task-move': (el) => {
    const list = openTasks();
    const i = list.findIndex((x) => x.id === el.dataset.id);
    const j = i + Number(el.dataset.dir);
    if (i < 0 || j < 0 || j >= list.length) return;
    const a = list[i], b = list[j];
    const oa = a.sortOrder ?? a.createdAt, ob = b.sortOrder ?? b.createdAt;
    return commit(async () => { await patch('tasks', a.id, { sortOrder: ob }); await patch('tasks', b.id, { sortOrder: oa === ob ? oa + 1 : oa }); });
  },

  'focus-start': (el) => startFocus({ plannedMin: Number(el.dataset.min) || 25, label: '' }),
  // Thử đúng 2 phút: đếm tiến tới phút thứ 2, rồi tự thành phiên thường của preset đầu
  'focus-try': () => {
    const presets = store.data.settings.pomodoroPresets || POMODORO_PRESETS;
    startFocus({ plannedMin: presets[0], warmupMin: 2, label: '' });
  },
  'focus-task': (el) => {
    const x = store.data.tasks.find((k) => k.id === el.dataset.id);
    const presets = store.data.settings.pomodoroPresets || POMODORO_PRESETS;
    startFocus({ plannedMin: presets[0], targetType: 'task', targetId: x.id, label: x.title });
  },
  'focus-habit': (el) => {
    const h = store.data.habits.find((k) => k.id === el.dataset.id);
    const left = Math.max(5, Math.round(((h.durationTargetMs || 1500000) - habitFocusMs(h.id, store.today)) / 60000));
    startFocus({ plannedMin: left, targetType: 'habit', targetId: h.id, label: h.name });
  },
  'focus-open': () => openOverlay(),

  'habit-new': async () => {
    if (activeHabits().length >= MAX_HABITS) return;
    const r = await ask({ title: t('vault.newHabit'), html: habitFormHtml(), returnForm: true,
      buttons: [{ label: t('common.save'), value: 'save', primary: true }, { label: t('common.cancel'), value: null }] });
    if (r.value !== 'save' || !r.form.name.value.trim()) return;
    const h = habitFromForm(r.form);
    await commit(() => put('habits', { ...h, id: uuid(), startDate: store.today, sortOrder: store.data.habits.length, createdAt: now(), archivedAt: null, deletedAt: null }));
  },
  'habit-edit': async (el) => {
    const base = store.data.habits.find((h) => h.id === el.dataset.id);
    const r = await ask({ title: base.name, html: habitFormHtml(base), returnForm: true,
      buttons: [{ label: t('common.save'), value: 'save', primary: true }, { label: t('common.cancel'), value: null }] });
    if (r.value !== 'save' || !r.form.name.value.trim()) return;
    await commit(() => put('habits', habitFromForm(r.form, base)));
  },
  'habit-archive': async (el) => {
    const h = store.data.habits.find((x) => x.id === el.dataset.id);
    const ok = await ask({ title: t('vault.archiveQ', { name: h.name }), body: t('vault.archiveBody'),
      buttons: [{ label: t('vault.archive'), value: true, primary: true }, { label: t('common.cancel'), value: false }] });
    if (ok) await commit(() => patch('habits', h.id, { archivedAt: now() }));
  },
  'habit-restore': (el) => {
    if (activeHabits().length >= MAX_HABITS) return;
    return commit(() => patch('habits', el.dataset.id, { archivedAt: null }));
  },
  'pause-delete': (el) => commit(() => softDelete('pauses', el.dataset.id)),

  'set-theme': (el) => { applyTheme(el.dataset.v); render(); },
  'set-locale': (el) => { setLocale(el.dataset.v); setSetting('locale', el.dataset.v); render(); },

  'backup-choose': async () => { try { await chooseBackupFile(); } catch { /* người dùng huỷ */ } render(); },
  'backup-resume': async () => { await resumeBackup(); render(); },
  'backup-forget': async () => { await forgetBackup(); render(); },
  'export': () => downloadCopy(),
  'recompute': async () => {
    const ok = await ask({ title: t('set.recompute'), body: t('set.recomputeQ'),
      buttons: [{ label: t('set.recomputeYes'), value: true, danger: true }, { label: t('common.cancel'), value: false }] });
    if (ok) await commit(() => clearSummaries());
  },
};

const forms = {
  'add-task': async (form) => {
    const title = form.title.value.trim();
    if (!title) return;
    form.title.value = '';
    const overflow = route() === 'today' && openTasks().length >= TASK_DISPLAY_CAP;
    await commit(() => put('tasks', {
      id: uuid(), title, notes: '', parentTaskId: null, dueDate: store.today, originalDueDate: store.today,
      createdAt: now(), sortOrder: now(), completedAt: null, completedDate: null, linkedHabitId: null,
      archivedAt: null, deletedAt: null,
    }));
    // Việc thứ 6: đừng để nó biến mất im lặng
    if (overflow) toast(t('toast.toVault'), { label: t('common.view'), run: () => { location.hash = '#/vault'; } });
  },
  'focus-custom': (form) => {
    const m = Math.round(Number(form.min.value));
    if (!m || m < 5 || m > 180) { form.min.focus(); return; }
    form.min.value = '';
    startFocus({ plannedMin: m, label: '' });
  },
  'add-pause': (form) => {
    const f = new FormData(form);
    let from = f.get('fromDate'), to = f.get('toDate');
    if (!from || !to) return;
    if (to < from) [from, to] = [to, from];
    return commit(() => put('pauses', { id: uuid(), habitId: f.get('habitId') || null, fromDate: from, toDate: to, reason: String(f.get('reason') || '').trim(), deletedAt: null }));
  },
  'presets': (form) => {
    const p1 = Math.max(5, Number(form.p1.value) || 25);
    const p2 = Number(form.p2.value) || 0;
    return commit(() => setSetting('pomodoroPresets', p2 ? [p1, Math.max(5, p2)] : [p1])).then(() => toast(t('toast.saved')));
  },
};

const edits = {
  'task-title': (el) => {
    const v = el.value.trim();
    if (v) return commit(() => patch('tasks', el.dataset.id, { title: v }));
  },
  'task-habit': (el) => commit(() => patch('tasks', el.dataset.id, { linkedHabitId: el.value || null })),
  // Ghi chú một dòng: tự lưu khi rời ô, không vẽ lại gì
  'note': async (el) => {
    const text = el.value.trim().slice(0, NOTE_MAX);
    const date = store.today;
    await put('notes', { id: date, date, text, deletedAt: null });
    store.data.notes.set(date, { id: date, date, text });
    refreshNoteArea();
    showDetail(null);
    post('changed');
    scheduleBackup();
  },
  'import-file': async (el) => {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    let data, p;
    try { data = JSON.parse(await file.text()); p = previewImport(data); }
    catch (e) { await ask({ body: t(e.message === 'newer' ? 'import.newer' : 'import.invalid'), buttons: [{ label: t('common.ok'), value: 1, primary: true }] }); return; }
    const range = p.from ? `${fmtDay(p.from, { day: 'numeric', month: 'numeric', year: 'numeric' })} → ${fmtDay(p.to, { day: 'numeric', month: 'numeric', year: 'numeric' })}` : '—';
    const mode = await ask({
      title: t('import.title'),
      html: `<ul class="preview">
        <li>${t('import.habits', { n: p.habits })}</li><li>${t('import.logs', { n: p.logs })}</li>
        <li>${t('import.tasks', { n: p.tasks })}</li><li>${t('import.sessions', { n: p.sessions })}</li>
        <li>${t('import.range', { range: esc(range) })}</li></ul>
        <p class="quiet small">${t('import.modes')}</p>`,
      buttons: [
        { label: t('import.merge'), value: 'merge', primary: true },
        { label: t('import.replace'), value: 'replace' },
        { label: t('common.cancel'), value: null },
      ],
    });
    if (!mode) return;
    if (mode === 'replace') {
      const sure = await ask({ body: t('import.replaceQ'), buttons: [{ label: t('import.replace'), value: true, danger: true }, { label: t('common.cancel'), value: false }] });
      if (!sure) return;
    }
    await commit(() => importData(data, mode));
    toast(t('import.done'));
  },
};

/* ================= Sự kiện ================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === ' ' && isOverlayOpen() && !typing) { e.preventDefault(); togglePause(); return; }
  if (e.key === 'Enter' && e.target.matches?.('.note-input')) { e.preventDefault(); e.target.blur(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('rect[data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  forms[form.dataset.form]?.(form);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-edit]');
  if (el) edits[el.dataset.edit]?.(el);
});
// Thanh chi tiết dưới lưới: trỏ hoặc bấm vào ô → hiện ngày đó; rời lưới → về hôm nay
document.addEventListener('mouseover', (e) => {
  const cell = e.target.closest?.('#grid-wrap rect[data-date]');
  if (!cell || cell.classList.contains('future')) return;
  if (hoverDate === cell.dataset.date) return;
  document.querySelector('#grid-wrap rect.hover')?.classList.remove('hover');
  cell.classList.add('hover');
  hoverDate = cell.dataset.date;
  showDetail(hoverDate);
});
document.addEventListener('mouseout', (e) => {
  const wrap = e.target.closest?.('#grid-wrap');
  if (!wrap || wrap.contains(e.relatedTarget)) return;
  wrap.querySelector('rect.hover')?.classList.remove('hover');
  hoverDate = null;
  showDetail(null);
});

// Bấm đúp vào tên việc để sửa tại chỗ: Enter lưu, Esc huỷ
document.addEventListener('dblclick', (e) => {
  const span = e.target.closest?.('[data-dbl="task-rename"]');
  if (!span || span.querySelector('input')) return;
  const id = span.dataset.id;
  const old = span.textContent;
  const input = document.createElement('input');
  input.className = 'ttitle-edit';
  input.maxLength = 200;
  input.value = old;
  input.setAttribute('aria-label', t('vault.taskTitle'));
  span.textContent = '';
  span.appendChild(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    span.textContent = save && v ? v : old;
    if (save && v && v !== old) {
      await patch('tasks', id, { title: v });
      await reload();
      post('changed');
      scheduleBackup();
    }
  };
  input.addEventListener('keydown', (k) => {
    if (k.key === 'Enter') { k.preventDefault(); finish(true); }
    if (k.key === 'Escape') { k.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
});

addEventListener('hashchange', render);
document.getElementById('btn-theme').addEventListener('click', () => { applyTheme(currentTheme() === 'dark' ? 'light' : 'dark'); render(); });
document.getElementById('btn-locale').addEventListener('click', () => { const v = getLocale() === 'vi' ? 'en' : 'vi'; setLocale(v); setSetting('locale', v); render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);

on('changed', refresh);

// Qua mốc 4:00 khi app đang mở → nạp lại (rollover task, đóng dấu ngày)
setInterval(() => { if (dayKey() !== store.today) refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && dayKey() !== store.today) refresh(); });

/* ================= Sau một phiên focus ================= */
setFocusHooks({
  // Bãi đỗ suy nghĩ: ghi một ý thành việc trong Kho, màn Focus không đóng, đồng hồ không dừng
  capture: async (text) => {
    await put('tasks', {
      id: uuid(), title: text.slice(0, 200), notes: '', parentTaskId: null, dueDate: store.today, originalDueDate: store.today,
      createdAt: now(), sortOrder: now(), completedAt: null, completedDate: null, linkedHabitId: null, archivedAt: null, deletedAt: null,
    });
    await reload();
    post('changed');
    scheduleBackup();
  },
  changed: () => refresh(),
  afterFinish: async (rec) => {
    await reload();
    let habitId = rec.targetType === 'habit' ? rec.targetId : null;
    let task = null;
    if (rec.targetType === 'task') {
      task = store.data.tasks.find((x) => x.id === rec.targetId);
      habitId = task?.linkedHabitId || null;
    }
    // Habit thời lượng: tự tick khi đạt ngưỡng — thời gian CHÍNH LÀ định nghĩa hoàn thành
    const h = habitId && store.data.habits.find((x) => x.id === habitId && !x.archivedAt);
    if (h && logOf(h.id, rec.date)?.status !== 'done') {
      const reached = h.kind === 'duration'
        ? habitFocusMs(h.id, rec.date) >= (h.durationTargetMs || Infinity)
        : rec.completed;
      if (reached) { await setLog(h.id, rec.date, 'done'); toast(t('toast.autoTick', { name: h.name })); }
    }
    // Task: chỉ đề nghị — hết giờ không có nghĩa là việc xong
    if (task && rec.completed && !task.completedAt) {
      const yes = await ask({ body: t('focus.taskDoneQ', { title: task.title }),
        buttons: [{ label: t('common.yes'), value: true, primary: true }, { label: t('focus.notYet'), value: false }] });
      if (yes) await patch('tasks', task.id, { completedAt: now(), completedDate: store.today });
    }
    post('changed');
    scheduleBackup();
  },
});

/* ================= Màn hình đứt mạch: tĩnh, không màu đỏ, một nút ================= */
async function showBreaks() {
  for (const h of activeHabits()) {
    const st = store.streaks.get(h.id);
    const b = st?.lastBreak;
    if (!b || b.length < 2 || daysBetween(b.date, store.today) > 7) continue;
    const key = `mach.breakSeen.${h.id}`;
    let seen = null;
    try { seen = localStorage.getItem(key); } catch { /* bỏ qua */ }
    if (seen === b.date) continue;
    await ask({
      html: `<div class="break-screen">
        <p class="break-num">${b.length}</p>
        <p>${t('break.line1', { name: esc(h.name), n: b.length })}</p>
        <p>${t('break.line2', { total: st.total })}</p>
        <p class="quiet">${t('break.line3')}</p>
        ${h.whyStarted ? `<p class="break-why">${t('break.why', { why: esc(h.whyStarted) })}</p>` : ''}</div>`,
      buttons: [{ label: t('break.button'), value: true, primary: true }],
    });
    try { localStorage.setItem(key, b.date); } catch { /* bỏ qua */ }
  }
}

/* ================= Khởi động ================= */
async function boot() {
  root.lang = getLocale();
  applyI18n();
  await initBackup();
  await refresh();
  if (!store.data.settings.locale) setSetting('locale', getLocale());
  await initFocus();
  if (route() === 'today') await showBreaks();
  document.getElementById('focus-pill').addEventListener('click', () => openOverlay());
  if (getSession()) refresh();
}

if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

boot();
