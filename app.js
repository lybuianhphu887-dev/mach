// app.js — khởi động, điều hướng, hành động.
// Bốn màn theo ý định: Hôm nay · Nhìn lại · Kho · Cài đặt. Tập trung là một trạng thái toàn màn.
//
// Hiệu năng: thao tác nóng cập nhật RAM trước → vẽ tại chỗ ngay → rồi mới ghi IndexedDB qua một hàng đợi
// tuần tự (writeChain). reload() toàn bộ chỉ khi khởi động, qua 4:00, nhập/tính lại, sửa cấu trúc, hoặc tab khác đổi.

import { put, patch, softDelete, setLog, setSetting, uuid, now, previewImport, importData, clearSummaries } from './db.js';
import {
  store, reload, selectHabit, setGridMode, gridHabit, selectedHabit, activeHabits, logOf, doneLogOf, openTasks, subtasksOf,
  habitFocusMs, applyLog, applyTask, applyNote,
} from './store.js';
import { t, applyI18n, getLocale, setLocale } from './i18n.js';
import { post, on } from './tabs.js';
import { initFocus, startFocus, togglePause, setFocusHooks, isOverlayOpen, openOverlay, getSession, playChime } from './focus.js';
import { initBackup, chooseBackupFile, resumeBackup, forgetBackup, scheduleBackup, downloadCopy } from './backup.js';
import {
  renderToday, patchToday, patchGridMode, reopenHabits, checkPeak, openLock, refreshNoteArea, flashSaved, toggleExpand, todayUi, rerenderOut,
} from './ui/today.js';
import { showDetail, pinDay, getPinned, clearPin } from './ui/detail.js';
import { renderReview, reviewUi, patchReviewRange } from './ui/review.js';
import { renderVault, habitFormHtml } from './ui/vault.js';
import { renderSettings } from './ui/settings.js';
import { ask, toast } from './ui/dialog.js';
import { mascot } from './ui/mascot.js';
import { initUpdates, openChangelog } from './ui/update.js';
import { mountNudge, dismissNudge } from './ui/nudge.js';
import { runOnboarding, isOnboarded, markOnboarded } from './ui/onboarding.js';
import { startSync, setSyncHooks, isSignedIn, syncNow, signOut, deleteAccount, renderGoogleButton, markReplace, clearReplace, hasPendingSync, setShareHabitNames, api } from './sync.js';
import { daySummaries, habitNames } from './daysum.js';
import { renderRoom, roomUi, setRoomData, currentRoom, weekCardBlob, roomTabOn, setRoomTab } from './ui/room.js';
import { enableRemind, disableRemind, testRemind, forgetRemindLocal } from './remind.js';
import { esc, fmtDay, icon } from './ui/util.js';
import { dayKey, daysBetween, addDays } from './engine/dates.js';
import { MAX_HABITS, POMODORO_PRESETS, TASK_DISPLAY_CAP, NOTE_MAX, FONT_MIN, FONT_MAX, fontPct, RECOVERY_DAYS, WARMUP_MIN, CUSTOM_MIN, CUSTOM_MAX, ROOM_MAX } from './constants.js';

const root = document.documentElement;
const main = document.getElementById('app');

/* ================= Vân giấy: một tile PNG 128×128 sinh MỘT lần bằng canvas ================= */
(function makeGrain() {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    root.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
  } catch { /* không có canvas thì nền vẫn sạch */ }
})();

/* ================= Theme · cỡ chữ · độ thoáng ================= */
const THEME_KEY = 'mach.theme';
function themePref() { try { return localStorage.getItem(THEME_KEY) || 'system'; } catch { return 'system'; } }
function applyTheme(pref) {
  if (pref === 'system') delete root.dataset.theme; else root.dataset.theme = pref;
  try { pref === 'system' ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, pref); } catch { /* bỏ qua */ }
}
function currentTheme() { return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
function renderThemeButton() {
  const b = document.getElementById('btn-theme');
  const dark = currentTheme() === 'dark';
  b.innerHTML = dark ? icon.sun : icon.moon;
  b.setAttribute('aria-label', dark ? t('action.theme.toLight') : t('action.theme.toDark'));
}
function applyScale(key, value) {
  if (key === 'fontPct') { root.style.fontSize = `${value}%`; try { localStorage.setItem('mach.fontPct', String(value)); localStorage.removeItem('mach.fontScale'); } catch { /* bỏ qua */ } }
  if (key === 'density') { root.dataset.density = value; try { localStorage.setItem('mach.density', value); } catch { /* bỏ qua */ } }
}

/* ================= Vẽ ================= */
const ROUTES = ['today', 'review', 'vault', 'settings', 'room'];
const route = () => { const r = location.hash.replace('#/', ''); return ROUTES.includes(r) ? r : 'today'; };
let lastRoute = null;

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
  else if (r === 'room') { main.innerHTML = renderRoom(); if (isSignedIn() && !roomUi.data && !roomUi.loading && !roomUi.error) loadRooms(); }
  else main.innerHTML = renderSettings(settings, themePref());

  // Đổi tab: một nhịp fade 120ms như lật trang (không chạy khi chỉ vẽ lại cùng tab)
  if (lastRoute !== null && lastRoute !== r) { main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
  lastRoute = r;

  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.route === r));
  renderThemeButton();
  document.getElementById('btn-locale').textContent = t('action.locale');
  if (!getSession()) document.title = `${t('app.name')} — ${t('app.sloganShort')}`;
  scrollGridsToToday();
  applyI18n();
  window.scrollTo(0, scrollY);
  if (keepFocus) main.querySelector(`form[data-form="${keepFocus}"] input`)?.focus();
  mountNudge(main, r);
  updateNavRoom();
  if (r === 'today') checkPeak();
}

async function refresh() { await reload(); render(); }

/** Thay đổi cấu trúc (thói quen, tạm nghỉ, nhập, cài đặt): ghi → nạp lại toàn bộ → vẽ. */
async function commit(fn) {
  await fn();
  await refresh();
  post('changed');
  scheduleBackup();
}

/* ---------- Đường nhanh: RAM trước, vẽ tại chỗ, rồi mới ghi đĩa (tuần tự) ---------- */
let writeChain = Promise.resolve();
function persist(fn) {
  writeChain = writeChain.then(fn).then(() => { post('changed'); scheduleBackup(); }).catch((e) => { console.error(e); refresh(); });
  return writeChain;
}
function paint(patchOpts = {}) {
  if (route() === 'today' && document.getElementById('strip')) patchToday(patchOpts);
  else render();
}
function quick(mem, write, patchOpts) { mem(); paint(patchOpts); return persist(write); }

/* ================= Thói quen ================= */
let hoverDate = null;
function setHabitStatus(habitId, date, next, extra = {}) {
  const existing = logOf(habitId, date);
  const rec = next ? {
    ...(existing || {}), ...extra, id: existing?.id || uuid(), habitId, date, status: next,
    checkedAtUtc: existing?.checkedAtUtc ?? now(), updatedAt: now(), deletedAt: null,
  } : null;
  return quick(
    () => applyLog(habitId, date, rec),
    async () => { const saved = await setLog(habitId, date, next, extra); if (rec && saved && saved.id !== rec.id) rec.id = saved.id; },
    { hoverDate },
  );
}
function toggleHabit(habitId, date, target) {
  const h = store.data.habits.find((x) => x.id === habitId);
  const cur = doneLogOf(habitId, date)?.status || null;
  const count = logOf(habitId, date)?.count || 0;
  let next = target === 'mini' ? (cur === 'mini' ? null : 'mini') : cur ? null : 'done';
  // Thói quen đếm số: bỏ đánh dấu mà còn số đếm dở → về trạng thái dở dang, không mất số
  if (!next && h?.kind === 'counter' && count > 0) next = 'progress';
  const prev = logOf(habitId, date)?.status || null;
  setHabitStatus(habitId, date, next, h?.kind === 'counter' ? { count } : {});
  const shown = next === 'progress' ? null : next;
  toast(shown ? t(shown === 'mini' ? 'toast.mini' : 'toast.done', { name: h?.name }) : t('toast.undone', { name: h?.name }), {
    label: t('common.undo'),
    run: () => setHabitStatus(habitId, date, prev, h?.kind === 'counter' ? { count } : {}),
  });
}
/** Đếm số: chạm mục tiêu → tự đánh dấu xong; xuống dưới mục tiêu → bỏ đánh dấu. Sàn ở 0. */
function countHabit(habitId, d) {
  const h = store.data.habits.find((x) => x.id === habitId);
  if (!h) return;
  const cur = logOf(habitId, store.today);
  const count = Math.max(0, (cur?.count || 0) + d);
  const target = h.countTarget || 1;
  const status = count >= target ? 'done' : cur?.status === 'mini' ? 'mini' : count > 0 ? 'progress' : null;
  setHabitStatus(habitId, store.today, status, { count });
}

/* ================= Việc ================= */
const taskById = (id) => store.data.tasks.find((k) => k.id === id);
function changeTask(id, changes, patchOpts = { taskId: id }) {
  const x = taskById(id);
  if (!x) return;
  const rec = { ...x, ...changes, updatedAt: now() };
  return quick(() => applyTask(id, rec), () => patch('tasks', id, changes), patchOpts);
}
function newTask(title, extra = {}) {
  return {
    id: uuid(), title: title.slice(0, 200), notes: '', parentTaskId: null, dueDate: store.today, originalDueDate: store.today,
    createdAt: now(), sortOrder: now(), completedAt: null, completedDate: null, linkedHabitId: null,
    archivedAt: null, deletedAt: null, updatedAt: now(), ...extra,
  };
}
function moveTask(id, dir) {
  const list = openTasks();
  const i = list.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = list[i], b = list[j];
  const oa = a.sortOrder ?? a.createdAt, ob = b.sortOrder ?? b.createdAt;
  const nb = oa === ob ? oa + dir : oa;
  quick(() => { applyTask(a.id, { ...a, sortOrder: ob }); applyTask(b.id, { ...b, sortOrder: nb }); },
    async () => { await patch('tasks', a.id, { sortOrder: ob }); await patch('tasks', b.id, { sortOrder: nb }); }, {});
  if (route() === 'today') { rerenderOut(); document.querySelector(`.task[data-tid="${id}"] [data-act="task-${dir < 0 ? 'up' : 'down'}"]`)?.focus(); }
}

/** Sửa tên việc tại chỗ (bấm đúp hoặc nút bút chì): Enter lưu, Esc huỷ. */
function renameTask(span) {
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
  const finish = (save) => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    span.textContent = save && v ? v : old;
    if (save && v && v !== old) {
      const x = taskById(id);
      if (x) applyTask(id, { ...x, title: v, updatedAt: now() });
      persist(() => patch('tasks', id, { title: v }));
    }
  };
  input.addEventListener('keydown', (k) => {
    if (k.key === 'Enter') { k.preventDefault(); finish(true); }
    if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}

/** 3 thói quen dogfood. HSK là thói quen đếm số (20 từ). */
const DOGFOOD = () => [
  { name: t('seed.gym'), kind: 'binary', schedule: { type: 'timesPerWeek', n: 4 }, miniLabel: t('seed.gymMini'), iconKey: 'dumbbell' },
  { name: t('seed.read'), kind: 'duration', durationTargetMs: 25 * 60000, schedule: { type: 'daily', restDays: [] }, miniLabel: t('seed.readMini'), iconKey: 'book' },
  { name: t('seed.hsk'), kind: 'counter', countTarget: 20, countUnit: t('seed.hskUnit'), schedule: { type: 'daily', restDays: [] }, miniLabel: t('seed.hskMini'), iconKey: 'brush' },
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
    countTarget: kind === 'counter' ? Math.max(1, Math.round(Number(f.get('countTarget')) || 10)) : base.countTarget ?? null,
    countUnit: kind === 'counter' ? String(f.get('countUnit') || '').trim().slice(0, 12) : base.countUnit ?? '',
    schedule,
    miniLabel: String(f.get('miniLabel') || '').trim(),
    iconKey: String(f.get('iconKey') || '') || null,
    whyStarted: String(f.get('whyStarted') || '').trim().slice(0, 140),
  };
}

/* ================= Hành động ================= */
const presets = () => store.data.settings.pomodoroPresets || POMODORO_PRESETS;
function switchGrid(mode) {
  if (mode !== 'day') selectHabit(mode); else setGridMode('day');
  clearPin();
  if (route() === 'today') { patchGridMode(); scrollGridsToToday(); } else render();
}

/** Đổi chặng ở Nhìn lại: chỉ vẽ lại phần phụ thuộc vào chặng. */
function rvRange() { clearPin(); hoverDate = null; if (!patchReviewRange()) render(); else { showDetail(null); scrollGridsToToday(); } }
/** Điện thoại: lưới cuộn ngang → luôn mở ở mép phải (hôm nay). */
function scrollGridsToToday() { for (const el of document.querySelectorAll('#mini-wrap, #hist-wrap')) el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }); }

const actions = {
  'select-habit': (el) => { if (store.gridMode !== el.dataset.id) switchGrid(el.dataset.id); },
  'grid-mode': (el) => { if (store.gridMode !== el.dataset.id) switchGrid(el.dataset.id); },
  'habits-reopen': () => reopenHabits(),
  'habit-toggle': (el) => toggleHabit(el.dataset.id, store.today, 'done'),
  'habit-mini': (el) => toggleHabit(el.dataset.id, store.today, 'mini'),
  'count': (el) => countHabit(el.dataset.id, Number(el.dataset.d)),
  'day-open': (el) => { hoverDate = null; pinDay(el.dataset.date); },
  'day-close': () => { if (getPinned()) pinDay(getPinned()); },
  'day-mark': (el) => {
    const hid = el.dataset.hid || gridHabit()?.id;
    if (!hid) return;
    const date = el.dataset.date, v = el.dataset.v;
    const cur = doneLogOf(hid, date)?.status || null;
    return setHabitStatus(hid, date, cur === v ? null : v);
  },
  'lock-day': () => openLock(),
  'seed-habits': () => commit(async () => {
    const n = store.data.habits.length;
    for (const [i, h] of DOGFOOD().entries()) {
      await put('habits', { ...h, id: uuid(), startDate: store.today, sortOrder: n + i, createdAt: now(), archivedAt: null, deletedAt: null });
    }
  }),

  'task-toggle': (el) => {
    const x = taskById(el.dataset.id);
    if (!x) return;
    return changeTask(x.id, x.completedAt ? { completedAt: null, completedDate: null } : { completedAt: now(), completedDate: store.today });
  },
  'task-rename': (el) => renameTask(el.closest('.task')?.querySelector('.trow > .ttitle')),
  /** Xoá việc cha → xoá mềm theo mọi việc con còn sống. Hoàn tác khôi phục ĐÚNG các id vừa xoá. */
  'task-delete': (el) => {
    const x = taskById(el.dataset.id);
    if (!x) return;
    const victims = [x, ...(x.parentTaskId ? [] : subtasksOf(x.id))].map((v) => ({ ...v }));
    const ids = victims.map((v) => v.id);
    quick(() => ids.forEach((i) => applyTask(i, null)), async () => { for (const i of ids) await softDelete('tasks', i); }, { taskId: '__reflow' });
    toast(t('toast.taskDeleted'), {
      label: t('common.undo'),
      run: () => quick(() => victims.forEach((v) => applyTask(v.id, { ...v, deletedAt: null })),
        async () => { for (const v of victims) await patch('tasks', v.id, { deletedAt: null }); }, { taskId: '__reflow' }),
    });
  },
  'task-keep': (el) => changeTask(el.dataset.id, { promptedAt: now() }, { taskId: '__reflow' }),
  'task-drop': (el) => {
    const x = taskById(el.dataset.id);
    if (!x) return;
    const ids = [x.id, ...subtasksOf(x.id).map((s) => s.id)];
    return quick(() => ids.forEach((i) => applyTask(i, null)), async () => { for (const i of ids) await patch('tasks', i, { promptedAt: now(), deletedAt: now() }); }, { taskId: '__reflow' });
  },
  'task-up': (el) => moveTask(el.dataset.id, -1),
  'task-down': (el) => moveTask(el.dataset.id, 1),
  'task-move': (el) => moveTask(el.dataset.id, Number(el.dataset.dir)),
  'sub-toggle': (el) => {
    const open = toggleExpand(el.dataset.id);
    if (open) setTimeout(() => document.querySelector(`form[data-pid="${el.dataset.id}"] input`)?.focus({ preventScroll: true }), 60);
  },
  'toggle-done': () => { todayUi.hideDone = !todayUi.hideDone; rerenderOut(); },
  'due': (el) => {
    todayUi.due = el.dataset.v;
    const box = el.closest('.due-chips');
    box.classList.toggle('keep', todayUi.due !== 'today');
    box.querySelectorAll('[data-act="due"]').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    let inp = box.querySelector('input[type="date"]');
    if (todayUi.due === 'pick' && !inp) {
      const tm = addDays(store.today, 1);
      box.insertAdjacentHTML('beforeend', `<input type="date" name="due" min="${tm}" value="${todayUi.dueDate || tm}" aria-label="${esc(t('add.pick'))}">`);
      inp = box.querySelector('input[type="date"]');
      inp.focus();
    } else if (todayUi.due !== 'pick' && inp) inp.remove();
  },

  'focus-start': (el) => startFocus({ plannedMin: Number(el.dataset.min) || 25, label: '' }),
  'focus-try': () => startFocus({ plannedMin: presets()[0], warmupMin: WARMUP_MIN, label: '' }),
  'focus-task': (el) => {
    const x = taskById(el.dataset.id);
    startFocus({ plannedMin: presets()[0], targetType: 'task', targetId: x.id, label: x.title });
  },
  'focus-habit': (el) => {
    const h = store.data.habits.find((k) => k.id === el.dataset.id);
    const left = Math.max(5, Math.round(((h.durationTargetMs || 1500000) - habitFocusMs(h.id, store.today)) / 60000));
    startFocus({ plannedMin: left, targetType: 'habit', targetId: h.id, label: h.name });
  },
  'focus-open': () => openOverlay(),

  'rv-span': (el) => { reviewUi.span = Number(el.dataset.v); reviewUi.offset = 0; rvRange(); },
  'rv-prev': () => { reviewUi.offset++; rvRange(); },
  'rv-next': () => { reviewUi.offset = Math.max(0, reviewUi.offset - 1); rvRange(); },
  'rv-now': () => { reviewUi.offset = 0; rvRange(); },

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
    const why = h.whyStarted ? `<p class="break-why">${t('break.why', { why: esc(h.whyStarted) })}</p>` : '';
    const ok = await ask({ title: t('vault.archiveQ', { name: h.name }), html: `${why}<p>${t('vault.archiveBody')}</p>`,
      buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('vault.archive'), value: true, danger: true }] });
    if (ok) await commit(() => patch('habits', h.id, { archivedAt: now() }));
  },
  'habit-restore': (el) => { if (activeHabits().length < MAX_HABITS) return commit(() => patch('habits', el.dataset.id, { archivedAt: null })); },
  'pause-delete': (el) => commit(() => softDelete('pauses', el.dataset.id)),

  'set-theme': (el) => { applyTheme(el.dataset.v); render(); },
  'set-locale': (el) => { setLocale(el.dataset.v); setSetting('locale', el.dataset.v); render(); },
  'set-fs': async (el) => {
    const cur = fontPct(store.data.settings);
    const v = el.dataset.v === 'down' ? cur - 5 : el.dataset.v === 'up' ? cur + 5 : Number(el.dataset.v);
    const pct = Math.max(FONT_MIN, Math.min(FONT_MAX, v));
    applyScale('fontPct', pct); store.data.settings.fontPct = pct; render(); await setSetting('fontPct', pct);
  },
  'set-density': async (el) => { applyScale('density', el.dataset.v); store.data.settings.density = el.dataset.v; render(); await setSetting('density', el.dataset.v); },
  'set-sound': async (el) => { const v = el.dataset.v === 'true'; store.data.settings.sound = v; render(); await setSetting('sound', v); },
  'test-chime': () => playChime(),

  'backup-choose': async () => { try { await chooseBackupFile(); } catch { /* người dùng huỷ */ } render(); },
  'backup-resume': async () => { await resumeBackup(); render(); },
  'backup-forget': async () => { await forgetBackup(); render(); },
  'export': async () => { await downloadCopy(); render(); },
  'nudge-close': (el) => { dismissNudge(el.dataset.id); render(); },
  'whats-new': () => openChangelog(),

  /* ---------- B · Đồng bộ ---------- */
  'sync-signin': async () => {
    const el = document.getElementById('gsi-btn');
    if (!el) return;
    try {
      await renderGoogleButton(el, () => { toast(t('acc.done')); render(); loadRooms(); }, () => toast(t('acc.signInFail')));
    } catch { toast(t('acc.offline')); }
  },
  'sync-now': async () => { await syncNow(); render(); },
  'sync-signout': async () => {
    const ok = await ask({ body: t('acc.signOutQ'), buttons: [{ label: t('common.cancel'), value: false }, { label: t('acc.signOut'), value: true, primary: true }] });
    if (!ok) return;
    await disableRemind().catch(() => {});
    await signOut();
    roomUi.data = null; setRoomData(null);
    render();
  },
  'account-delete': async () => {
    const ok = await ask({ body: t('acc.deleteQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('acc.delete'), value: true, danger: true }] });
    if (!ok) return;
    try { await deleteAccount(); } catch { toast(t('acc.offline')); return; }
    forgetRemindLocal();
    roomUi.data = null; setRoomData(null);
    toast(t('acc.deleted'));
    render();
  },

  /* ---------- C · Phòng đua ---------- */
  'room-create': () => roomDialog('create'),
  'room-join': () => roomDialog('join'),
  'room-sel': (el) => { roomUi.sel = el.dataset.id; render(); },
  'room-retry': () => { roomUi.error = null; render(); },
  'set-roomtab': (el) => { setRoomTab(el.dataset.v === 'true'); render(); },
  'room-week': (el) => { roomUi.week = addDays(roomUi.data.week.from, Number(el.dataset.d)); loadRooms(); },
  'room-copy': async (el) => { try { await navigator.clipboard.writeText(el.dataset.code); toast(t('room.copied')); } catch { toast(el.dataset.code); } },
  'room-knock': async (el) => {
    try { await api(`/rooms/${currentRoom().id}/knock`, { method: 'POST', body: { to: el.dataset.id } }); toast(t('room.knockSent')); }
    catch (e) { toast(e.code === 'knocked_today' ? t('room.knockUsed') : t('room.loadError')); }
    loadRooms();
  },
  'room-card': async () => {
    const blob = await weekCardBlob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nep-phong-${roomUi.data.week.from}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  'room-leave': async () => {
    const ok = await ask({ body: t('room.leaveQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('room.leave'), value: true }] });
    if (!ok) return;
    await api(`/rooms/${currentRoom().id}/me`, { method: 'DELETE' }).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  'room-delete': async () => {
    const ok = await ask({ body: t('room.deleteQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('room.delete'), value: true, danger: true }] });
    if (!ok) return;
    await api(`/rooms/${currentRoom().id}`, { method: 'DELETE' }).catch(() => toast(t('room.loadError')));
    loadRooms();
  },

  /* ---------- D · Nhắc buổi tối ---------- */
  'remind-off': async () => { await disableRemind().catch(() => {}); toast(t('remind.offDone')); render(); },
  'remind-test': async () => {
    try { const r = await testRemind(); toast(r.sent ? t('remind.testSent') : t('remind.testNone')); } catch { toast(t('remind.testNone')); }
  },
  'onboarding': () => startOnboarding(),
  'recompute': async () => {
    const ok = await ask({ title: t('set.recompute'), body: t('set.recomputeQ'),
      buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('set.recomputeYes'), value: true, danger: true }] });
    if (ok) await commit(() => clearSummaries());
  },
};

const forms = {
  'add-task': (form) => {
    const title = form.title.value.trim();
    if (!title) return;
    form.title.value = '';
    const due = todayUi.due === 'tomorrow' ? addDays(store.today, 1)
      : todayUi.due === 'pick' ? (form.due?.value && form.due.value > store.today ? form.due.value : addDays(store.today, 1)) : store.today;
    if (todayUi.due === 'pick') todayUi.dueDate = due;
    todayUi.due = 'today'; todayUi.dueDate = null; // lần thêm kế tiếp mặc định về Hôm nay
    const overflow = due === store.today && route() === 'today' && openTasks().length >= TASK_DISPLAY_CAP;
    const rec = newTask(title, { dueDate: due, originalDueDate: due });
    quick(() => applyTask(rec.id, rec), () => put('tasks', rec), { taskId: '__reflow' });
    if (due > store.today) toast(t('toast.scheduled', { date: fmtDay(due, { weekday: 'short', day: 'numeric', month: 'numeric' }) }), { label: t('common.view'), run: () => { location.hash = '#/vault'; } });
    else if (overflow) toast(t('toast.toVault'), { label: t('common.view'), run: () => { location.hash = '#/vault'; } });
  },
  'add-sub': (form) => {
    const title = form.title.value.trim();
    const parent = taskById(form.dataset.pid);
    if (!title || !parent) return;
    form.title.value = '';
    const rec = newTask(title, { parentTaskId: parent.id, dueDate: parent.dueDate, originalDueDate: parent.dueDate });
    todayUi.expanded.add(parent.id);
    quick(() => applyTask(rec.id, rec), () => put('tasks', rec), { taskId: '__reflow' });
  },
  'focus-custom': (form) => {
    const m = Math.round(Number(form.min.value));
    if (!m || m < CUSTOM_MIN || m > CUSTOM_MAX) { form.min.focus(); return; }
    form.min.value = '';
    startFocus({ plannedMin: m, label: '' });
  },
  'remind-on': async (form) => {
    let r;
    try { r = await enableRemind(form.at.value); } catch { toast(t('remind.testNone')); return; }
    toast(r === 'ok' ? t('remind.enabled') : r === 'denied' ? t('remind.denied') : t('remind.unsupported'));
    render();
  },
  'room-me': async (form) => {
    const show = form.showHabits.checked;
    setShareHabitNames(show); // bật: mỗi lần đồng bộ cập nhật tên mới lên phòng; tắt: server xoá habit_names
    await api(`/rooms/${currentRoom().id}/me`, { method: 'PATCH', body: {
      displayName: form.displayName.value, acceptKnock: form.acceptKnock.checked, showHabits: show, habitNames: show ? habitNames() : undefined,
    } }).then(() => toast(t('room.saved'))).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  'room-stake': async (form) => {
    await api(`/rooms/${currentRoom().id}`, { method: 'PATCH', body: { stake: form.stake.value } })
      .then(() => toast(t('room.saved'))).catch(() => toast(t('room.loadError')));
    loadRooms();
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
  'task-title': (el) => { const v = el.value.trim(); if (v) return commit(() => patch('tasks', el.dataset.id, { title: v })); },
  'task-habit': (el) => commit(() => patch('tasks', el.dataset.id, { linkedHabitId: el.value || null })),
  'notes-month': (el) => { reviewUi.noteMonth = el.value; render(); },
  'note': (el) => {
    const text = el.value.trim().slice(0, NOTE_MAX);
    const date = el.dataset.date || store.today;
    applyNote(date, text);
    if (date === store.today) { refreshNoteArea(); flashSaved(); }
    showDetail(hoverDate);
    persist(() => put('notes', { id: date, date, text, deletedAt: null }));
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
      html: `<p>${t('import.summary', { n: p.days, h: p.habits })}</p><ul class="preview"><li>${t('import.habits', { n: p.habits })}</li><li>${t('import.logs', { n: p.logs })}</li>
        <li>${t('import.tasks', { n: p.tasks })}</li><li>${t('import.sessions', { n: p.sessions })}</li><li>${t('import.range', { range: esc(range) })}</li></ul>
        <p class="quiet small">${t('import.modes')}</p>`,
      buttons: [{ label: t('import.merge'), value: 'merge', primary: true }, { label: t('import.replace'), value: 'replace', danger: true }, { label: t('common.cancel'), value: null }],
    });
    if (!mode) return;
    if (mode === 'replace') {
      const sure = await ask({ body: t('import.replaceQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('import.replace'), value: true, danger: true }] });
      if (!sure) return;
    }
    if (mode === 'replace') markReplace(); // bật cờ trước khi ghi: lượt đồng bộ chen vào cũng mang theo cờ thay toàn bộ
    try { await commit(() => importData(data, mode)); }
    catch (e) { if (mode === 'replace') clearReplace(); throw e; }
    toast(t('import.done'));
  },
};

/* ================= Sự kiện (ủy quyền — một listener cho cả app) ================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
const isTyping = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
document.addEventListener('keydown', (e) => {
  const typing = isTyping(e.target);
  if (e.key === ' ' && isOverlayOpen() && !typing) { e.preventDefault(); togglePause(); return; }
  if (e.key === 'Enter' && e.target.matches?.('.note-input')) { e.preventDefault(); e.target.blur(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('rect[data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  // Phím tắt: chỉ khi KHÔNG gõ, không có hộp thoại, không ở màn Tập trung, không kèm Ctrl/Cmd/Alt
  if (typing || e.ctrlKey || e.metaKey || e.altKey || isOverlayOpen() || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && getPinned()) { e.preventDefault(); pinDay(getPinned()); return; }
  const k = e.key.toLowerCase();
  if (k === 'n') {
    e.preventDefault();
    if (route() !== 'today') { location.hash = '#/today'; setTimeout(() => document.querySelector('.quick-add input[name="title"]')?.focus(), 60); }
    else document.querySelector('.quick-add input[name="title"]')?.focus();
  } else if (k === 'f') { e.preventDefault(); startFocus({ plannedMin: presets()[0], label: '' }); }
  else if (k === '0' && (route() === 'today' || route() === 'review')) { e.preventDefault(); if (store.gridMode !== 'day') switchGrid('day'); }
  else if (/^[1-5]$/.test(k) && (route() === 'today' || route() === 'review')) {
    const h = activeHabits()[Number(k) - 1];
    if (h) { e.preventDefault(); if (store.gridMode !== h.id) switchGrid(h.id); }
  }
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
// Rê chuột qua lưới: chỉ khi KHÔNG có ô đang ghim. Chỉ đổi chữ trong thanh chi tiết (node đã cache).
document.addEventListener('mouseover', (e) => {
  const cell = e.target.closest?.('.grid-host rect[data-date]');
  if (!cell || getPinned() || hoverDate === cell.dataset.date) return;
  cell.ownerSVGElement.querySelector('rect.hover')?.classList.remove('hover');
  cell.classList.add('hover');
  hoverDate = cell.dataset.date;
  showDetail(hoverDate);
});
document.addEventListener('mouseout', (e) => {
  const svg = e.target.closest?.('.grid-host svg.mini');
  if (!svg || svg.contains(e.relatedTarget)) return;
  svg.querySelector('rect.hover')?.classList.remove('hover');
  if (hoverDate) { hoverDate = null; showDetail(null); }
});
document.addEventListener('dblclick', (e) => renameTask(e.target.closest?.('[data-dbl="task-rename"]')));

addEventListener('hashchange', () => { clearPin(); hoverDate = null; render(); });
// Icon Sáng/Tối trên menu và ba nút trong Cài đặt đọc CÙNG một nguồn và cùng vẽ lại
document.getElementById('btn-theme').addEventListener('click', () => {
  applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  if (route() === 'settings') render(); else renderThemeButton();
});
document.getElementById('btn-locale').addEventListener('click', () => { const v = getLocale() === 'vi' ? 'en' : 'vi'; setLocale(v); setSetting('locale', v); render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (route() === 'settings') render(); else renderThemeButton(); });

on('changed', refresh);
setInterval(() => { if (dayKey() !== store.today) refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && dayKey() !== store.today) refresh(); });

/* ================= Sau một phiên tập trung ================= */
setFocusHooks({
  soundOn: () => store.data?.settings.sound !== false,
  capture: async (text) => {
    const rec = newTask(text);
    applyTask(rec.id, rec);
    if (route() === 'today') patchToday({ taskId: '__reflow' });
    await persist(() => put('tasks', rec));
  },
  changed: () => refresh(),
  afterFinish: async (rec) => {
    await reload();
    let habitId = rec.targetType === 'habit' ? rec.targetId : null;
    let task = null;
    if (rec.targetType === 'task') { task = taskById(rec.targetId); habitId = task?.linkedHabitId || null; }
    const h = habitId && store.data.habits.find((x) => x.id === habitId && !x.archivedAt);
    if (h && doneLogOf(h.id, rec.date)?.status !== 'done') {
      const reached = h.kind === 'duration' ? habitFocusMs(h.id, rec.date) >= (h.durationTargetMs || Infinity) : rec.completed;
      if (reached) { await setLog(h.id, rec.date, 'done'); toast(t('toast.autoTick', { name: h.name })); }
    }
    if (task && rec.completed && !task.completedAt) {
      const yes = await ask({ body: t('focus.taskDoneQ', { title: task.title }),
        buttons: [{ label: t('common.yes'), value: true, primary: true }, { label: t('focus.notYet'), value: false }] });
      if (yes) await patch('tasks', task.id, { completedAt: now(), completedDate: store.today });
    }
    post('changed');
    scheduleBackup();
  },
});

/* ================= Màn hình chuỗi tạm ngắt: tĩnh, không màu đỏ, một nút ================= */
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
      html: `<div class="break-screen">${mascot('rekindle')}<p class="break-num">${b.length}</p>
        <p>${t('break.line1', { name: esc(h.name), n: b.length })}</p><p>${t('break.line2', { total: st.total })}</p>
        <p class="quiet">${t('break.line3', { n: RECOVERY_DAYS })}</p>${h.whyStarted ? `<p class="break-why">${t('break.why', { why: esc(h.whyStarted) })}</p>` : ''}</div>`,
      buttons: [{ label: t('break.button'), value: true, primary: true }],
    });
    try { localStorage.setItem(key, b.date); } catch { /* bỏ qua */ }
  }
}

/* ---------- C · Phòng đua: tải dữ liệu (đồng bộ tóm tắt ngày trước để hàng của mình luôn mới) ---------- */
async function loadRooms() {
  if (!isSignedIn()) return;
  roomUi.loading = true; roomUi.error = null;
  try {
    if (hasPendingSync()) await syncNow(); // syncNow không ném lỗi; có lỗi vẫn xem phòng tiếp
    const d = await api(`/rooms${roomUi.week ? `?week=${roomUi.week}` : ''}`);
    setRoomData(d);
    setShareHabitNames(d.rooms.some((r) => r.members.some((m) => m.me && m.settings?.showHabits)));
    if (d.knocks?.length) {
      toast(d.knocks.map((k) => t('room.knocked', { name: k.name })).join(' · '));
      api('/knocks/seen', { method: 'POST' }).catch(() => {});
    }
  } catch (e) { roomUi.error = e.code || 'error'; }
  roomUi.loading = false;
  if (route() === 'room') render(); else updateNavRoom();
}
/** Tab "Phòng" luôn hiện (gạt tắt được ở Cài đặt → Giao diện). Chưa vào phòng thì không gửi dữ liệu phòng nào. */
function updateNavRoom() {
  const a = document.querySelector('.nav a[data-route="room"]');
  if (a) a.hidden = !roomTabOn();
  document.documentElement.toggleAttribute('data-noroom', !roomTabOn());
}
async function roomDialog(kind) {
  const create = kind === 'create';
  const res = await ask({
    title: create ? t('room.create') : t('room.join'),
    html: `<div class="form-grid">
      ${create ? `<label>${t('room.name')}<input name="name" maxlength="40" required></label>
        <label>${t('room.stake')}<input name="stake" maxlength="80" placeholder="${esc(t('room.stakePh'))}"></label>`
        : `<label>${t('room.codeIn')}<input name="code" maxlength="8" required autocapitalize="characters" autocomplete="off"></label>`}
      <label>${t('room.myName')}<input name="displayName" maxlength="40"></label>
      ${create ? `<p class="quiet small">${t('room.why', { max: ROOM_MAX })}</p>` : ''}
    </div>`,
    buttons: [{ label: t('common.cancel'), value: null }, { label: create ? t('room.create') : t('room.join'), value: 'go', primary: true }],
    returnForm: true,
  });
  if (res?.value !== 'go') return;
  const f = res.form;
  try {
    const out = create
      ? await api('/rooms', { method: 'POST', body: { name: f.name.value, stake: f.stake.value, displayName: f.displayName.value } })
      : await api('/rooms/join', { method: 'POST', body: { code: f.code.value, displayName: f.displayName.value } });
    roomUi.sel = out.id; roomUi.week = null;
    await loadRooms();
    location.hash = '#/room';
  } catch (e) {
    toast(e.code === 'room_full' ? t('room.full') : e.code === 'no_room' ? t('room.notFound') : t('room.loadError'));
  }
}

/** Hướng dẫn mở đầu — 3 thẻ (lần đầu, hoặc mở lại từ Cài đặt). */
async function startOnboarding() {
  await runOnboarding({
    chooseFile: async () => { await chooseBackupFile(); },
    download: async () => { await downloadCopy(); },
    signIn: async () => {
      location.hash = '#/settings';
      await new Promise((r) => setTimeout(r, 120));
      document.getElementById('sync-section')?.scrollIntoView({ block: 'start' });
      await actions['sync-signin']();
    },
  });
  render();
}

/* ================= Khởi động ================= */
async function boot() {
  root.lang = getLocale();
  applyI18n();
  await initBackup();
  await refresh();
  const s = store.data.settings;
  if (!s.locale) setSetting('locale', getLocale());
  applyScale('fontPct', fontPct(s));
  if (s.density) applyScale('density', s.density);
  await initFocus();
  // Service worker + báo bản mới (đề v8 · A5): KHÔNG tự tải lại. Gọi sau initFocus (biết Pomodoro có đang chạy), trước hướng dẫn mở đầu (có bản offline ngay lần đầu).
  initUpdates({ isBusy: () => !!getSession() });
  // B–D · Đồng bộ: chưa đăng nhập thì chỉ đóng mốc hlc trên máy, không gửi gì ra ngoài.
  setSyncHooks({
    summaries: daySummaries,
    habitNames,
    onRemoteChange: async () => {
      await reload();
      if (!document.activeElement?.matches?.('input, textarea')) render();
    },
    onAuthChange: () => { updateNavRoom(); if (['settings', 'room'].includes(route())) render(); },
    onStatus: () => {
      if (route() === 'settings' && !document.activeElement?.closest?.('form, #gsi-btn') && !document.querySelector('dialog[open]')) render();
    },
  });
  startSync();
  if (isSignedIn()) loadRooms();
  // Hướng dẫn mở đầu: chỉ cho sổ còn trắng. Người đã dùng từ trước → ghi cờ luôn, không làm phiền.
  if (!isOnboarded()) {
    if (!store.data.habits.length && !store.data.logs.length) await startOnboarding();
    else markOnboarded();
  }
  if (route() === 'today') await showBreaks();
  document.getElementById('focus-pill').addEventListener('click', () => openOverlay());
  if (getSession()) refresh();
}

boot();
