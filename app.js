// app.js — khởi động, điều hướng, hành động.
// Bốn màn theo ý định: Hôm nay · Nhìn lại · Kho · Cài đặt. Tập trung là một trạng thái toàn màn.
//
// Hiệu năng: thao tác nóng cập nhật RAM trước → vẽ tại chỗ ngay → rồi mới ghi IndexedDB qua một hàng đợi
// tuần tự (writeChain). reload() toàn bộ chỉ khi khởi động, qua 4:00, nhập/tính lại, sửa cấu trúc, hoặc tab khác đổi.

import { put, patch, softDelete, setLog, setSetting, uuid, now, previewImport, importData, clearSummaries, clearOpenSummaries } from './db.js';
import {
  store, reload, selectHabit, setGridMode, gridHabit, selectedHabit, activeHabits, logOf, doneLogOf, openTasks, subtasksOf,
  habitFocusMs, applyLog, applyTask, applyNote, tierOf, buildingHabits, keepingHabits, habitsByUsualTime,
} from './store.js';
import { t, applyI18n, getLocale, setLocale, dict } from './i18n.js';
import { post, on } from './tabs.js';
import { initFocus, startFocus, togglePause, setFocusHooks, isOverlayOpen, openOverlay, getSession, playChime, redrawPill } from './focus.js';
import { play, setFx, setAmbient, warmAmbient } from './sound.js';
import { flip, ink, strike, slideNav, inkSwap, fly, spot, slideIn, crumple, ripple, wakeMascots } from './ui/fx.js';
import { initBackup, chooseBackupFile, resumeBackup, forgetBackup, scheduleBackup, downloadCopy, downloadSafety } from './backup.js';
import {
  addChips, stampDay, renderToday, patchToday, patchGridMode, reopenHabits, checkPeak, openLock, refreshNoteArea, flashSaved, toggleExpand, todayUi, rerenderOut, twoCols,
} from './ui/today.js';
import { showDetail, pinDay, getPinned, clearPin, dayLabel, sessionsEditable } from './ui/detail.js';
import { crosshair } from './ui/grid.js';
import { morph } from './ui/morph.js';
import { renderReview, reviewUi, patchReviewRange, filteredNotes, notesBody } from './ui/review.js';
import { renderVault, habitFormHtml } from './ui/vault.js';
import { renderSettings } from './ui/settings.js';
import { ask, toast, menu } from './ui/dialog.js';
import { mascot } from './ui/mascot.js';
import { milestoneIcon } from './ui/icons.js';
import { recentMilestone, shelfUi, stamp } from './ui/shelf.js';
import { initUpdates, openChangelog } from './ui/update.js';
import { mountNudge, dismissNudge } from './ui/nudge.js';
import { runOnboarding, isOnboarded, markOnboarded, hasUserHistory } from './ui/onboarding.js';
import { startSync, installSyncHooks, setSyncHooks, syncBreakerOpen, isSignedIn, syncNow, signOut, deleteAccount, renderGoogleButton, markReplace, clearReplace, hasPendingSync, setShareHabitNames, api, queueSync, syncUser } from './sync.js';
import { daySummaries, habitNames, roomDaySummaries, roomFacetSummaries, rememberRooms, wantsPresence, setGoalMap, sharedTargets } from './daysum.js';
import { renderRoom, roomUi, setRoomData, currentRoom, weekCardBlob, roomTabOn, setRoomTab, hideWithdrawn, setHideWithdrawn } from './ui/room.js';
import { saveRoomTasks, clearRoomTasks, setMine, findRoomTask } from './roomtasks.js';
import { enableRemind, disableRemind, testRemind, forgetRemindLocal } from './remind.js';
import { esc, fmtDay, icon, fmtTime, fmtDur, cleanNick, nudgeIdx, goalSetsOf, goalNamesOf, FACET_MAX, FACET_LEN, glide } from './ui/util.js';
import { dayKey, daysBetween, addDays } from './engine/dates.js';
import { MAX_HABITS, MAX_BUILDING, MAX_KEEPING, POMODORO_PRESETS, TASK_DISPLAY_CAP, NOTE_MAX, FONT_MIN, FONT_MAX, fontPct, RECOVERY_DAYS, WARMUP_MIN, CUSTOM_MIN, CUSTOM_MAX, ROOM_MAX, PLAN_MAX, MANUAL_DAY_CAP_MIN } from './constants.js';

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
let lastRoute = null, lastDay = null;

/** Thứ tự các tab, để biết trang mới vào từ phía nào. */
const PAGES = ['today', 'review', 'vault', 'room', 'settings'];
/** Vừa đổi location.hash mà cần chạm vào trang mới: chờ sự kiện hashchange vẽ xong. */
const afterNav = (fn, ms = 60) => setTimeout(fn, ms);

function render() {
  if (!store.data) return;
  if (lastDay && lastDay !== store.today) flushEditing(); // đã sang ngày mới mà chữ còn dở trong ô ghi chú: lưu vào đúng ngày của ô đó
  lastDay = store.today;
  const r = route();
  const settings = store.data.settings;
  const same = lastRoute === r; // cùng tab: đổi đúng chỗ khác nhau, giữ nguyên node → chữ đang gõ, tiêu điểm, vị trí cuộn không mất
  const boot = lastRoute === null;
  const html = r === 'today' ? renderToday(settings) : r === 'review' ? renderReview() : r === 'vault' ? renderVault()
    : r === 'room' ? renderRoom() : renderSettings(settings, themePref());
  if (same) flip(main, '.vault .col > *, .vault .col > section > *, .vault-tasks > li, .vault-habits > li, .rt-list > li, .tasks > li', () => morph(main, html)); else main.innerHTML = html;
  if (r === 'room' && isSignedIn() && !roomUi.loading && ((!roomUi.data && !roomUi.error) || (roomUi.data && !same))) loadRooms(); // vào tab Phòng: vẽ bản đang có, tải lại ngầm (bài giao, tiến độ mới)

  const dir = PAGES.indexOf(r) - PAGES.indexOf(lastRoute), navWas = same ? null : document.querySelector('.nav a.on');
  lastRoute = r;

  document.querySelectorAll('.nav a, #btn-settings').forEach((a) => { a.classList.toggle('on', a.dataset.route === r); a.setAttribute('aria-current', a.dataset.route === r ? 'page' : 'false'); });
  renderThemeButton();
  document.getElementById('btn-locale').textContent = t('action.locale');
  const gear = document.getElementById('btn-settings');
  if (gear) { if (!gear.firstChild) gear.innerHTML = icon.gear; gear.setAttribute('aria-label', t('nav.settings')); gear.title = t('nav.settings'); }
  if (!getSession()) document.title = r === 'today' ? `${t('app.name')} — ${t('app.sloganShort')}` : `${t(`nav.${r}`)} · ${t('app.name')}`;
  redrawPill();
  applyI18n();
  mountNudge(main, r);
  updateNavRoom();
  // Ghi xong hết mới đo và cuộn: trình duyệt chỉ phải tính bố cục một lần cho mỗi lần đổi tab
  if (!same) {
    if (!boot) slideIn(main, dir);
    if (navWas) slideNav(navWas, document.querySelector('.nav a.on'));
    scrollGridsToToday();
    window.scrollTo(0, history.state?.y || 0);
    if (!boot && document.activeElement === document.body) main.focus({ preventScroll: true }); // bấm link nằm trong trang: link đó vừa bị thay → phím Tab và trình đọc màn hình đi tiếp từ đầu trang mới
  }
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
  writeChain = writeChain.then(fn).then(() => { post('changed'); scheduleBackup(); })
    .catch((e) => { console.error(e); toast(t('toast.saveFail'), null, 8000); return refresh().catch(() => {}); }); // màn hình quay về đúng bản đang nằm trên đĩa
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
    ...(existing || {}), auto: undefined, viaTask: undefined, ...extra, id: existing?.id || uuid(), habitId, date, status: next,
    checkedAtUtc: existing?.checkedAtUtc ?? now(), updatedAt: now(), deletedAt: null,
  } : null;
  return quick(
    () => applyLog(habitId, date, rec),
    async () => { const saved = await setLog(habitId, date, next, extra); if (rec && saved && saved.id !== rec.id) rec.id = saved.id; },
    { hoverDate },
  );
}
const checkOf = (habitId) => document.querySelector(`li[data-hid="${habitId}"] > .check`);
function toggleHabit(habitId, date, target) {
  const h = store.data.habits.find((x) => x.id === habitId);
  const cur = doneLogOf(habitId, date)?.status || null;
  const count = logOf(habitId, date)?.count || 0;
  let next = target === 'mini' ? (cur === 'mini' ? null : 'mini') : cur ? null : 'done';
  // Thói quen đếm số: bỏ đánh dấu mà còn số đếm dở → về trạng thái dở dang, không mất số
  if (!next && h?.kind === 'counter' && count > 0) next = 'progress';
  const prev = logOf(habitId, date)?.status || null;
  setHabitStatus(habitId, date, next, h?.kind === 'counter' ? { count } : {});
  play(next === 'done' ? 'tick' : next === 'mini' ? 'mini' : 'untick');
  if (next === 'done') ink(checkOf(habitId));
  if (next === 'done' || next === 'mini') setTimeout(showMilestoneMoment, 650);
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
  const reached = status === 'done' && cur?.status !== 'done';
  setHabitStatus(habitId, store.today, status, { count });
  play(reached ? 'tick' : 'drop');
  if (reached) ink(checkOf(habitId));
}

/* ================= Việc ================= */
/* Việc gắn nếp (1.17, Phú chốt): xong việc → nếp được đánh dấu luôn cho hôm nay; mở lại việc → gỡ dấu đó.
   Chỉ một chiều: đánh dấu nếp không đụng tới việc. Dấu do việc đánh mang viaTask = id việc; dấu tự bấm và dấu do phiên tập trung đánh thì không bao giờ bị gỡ.
   Điểm không đổi luật: việc vẫn tính điểm việc, nếp vẫn chỉ là một dấu trong sổ. */
const linkedHabit = (x) => (x?.linkedHabitId && store.data.habits.find((h) => h.id === x.linkedHabitId && !h.archivedAt)) || null;
const viaTaskExtra = (h, taskId) => ({ viaTask: taskId, ...(h.kind === 'counter' ? { count: logOf(h.id, store.today)?.count || 0 } : {}) });
function clearLinked(h) {
  const count = logOf(h.id, store.today)?.count || 0;
  return setHabitStatus(h.id, store.today, h.kind === 'counter' && count > 0 ? 'progress' : null, h.kind === 'counter' ? { count } : {});
}
function tickLinked(x, from) {
  const h = linkedHabit(x);
  if (!h || doneLogOf(h.id, store.today)) return;
  setHabitStatus(h.id, store.today, 'done', viaTaskExtra(h, x.id));
  fly(from, checkOf(h.id), () => play('drop'));
  toast(t('toast.autoTask', { name: h.name }), { label: t('common.undo'), run: () => { if (logOf(h.id, store.today)?.viaTask === x.id) clearLinked(h); } });
  setTimeout(showMilestoneMoment, 900);
}
/** Việc bị bỏ: tờ giấy ghi nó bị vò lại rồi ném đi. */
function toss(sheet, x) { play('crumple'); crumple(sheet, x.title); }
function untickLinked(x) {
  const h = linkedHabit(x);
  if (!h || logOf(h.id, store.today)?.viaTask !== x.id) return;
  // Còn việc khác cùng gắn nếp này đã xong hôm nay → dấu ở lại, đứng tên việc đó
  const other = store.data.tasks.find((k) => k.id !== x.id && k.linkedHabitId === h.id && k.completedDate === store.today && !k.deletedAt);
  if (other) { setHabitStatus(h.id, store.today, 'done', viaTaskExtra(h, other.id)); return; }
  clearLinked(h);
  toast(t('toast.autoTaskOff', { name: h.name }));
}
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
    createdAt: now(), sortOrder: now(), completedAt: null, completedDate: null, linkedHabitId: null, roomRef: null,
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
  span.dataset.hold = ''; // dữ liệu máy khác tới giữa chừng: đừng vẽ đè lên ô đang sửa
  input.focus();
  input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const v = input.value.trim();
    delete span.dataset.hold;
    span.textContent = save && v ? v : old;
    if (save && v && v !== old) {
      const x = taskById(id);
      if (x) applyTask(id, { ...x, title: v, updatedAt: now() });
      persist(() => patch('tasks', id, { title: v }));
    }
  };
  input.addEventListener('keydown', (k) => {
    if (k.key !== 'Enter' && k.key !== 'Escape') return;
    k.preventDefault(); k.stopPropagation();
    finish(k.key === 'Enter');
    span.closest('li')?.querySelector('[data-act="task-rename"]')?.focus({ preventScroll: true }); // ô nhập vừa biến mất: trả tiêu điểm về nút bút chì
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
/** Dòng sắp biến mất mà đang bấm bằng phím: nhớ dòng kế bên ĐANG HIỆN để đi tiếp từ đó, không rơi về đầu trang. */
const stepFrom = (el) => {
  const li = el.matches(':focus-visible') && el.closest('li');
  return li && ([li.nextElementSibling, li.previousElementSibling].find((x) => x?.offsetParent) || li.parentElement);
};
const stepTo = (near) => { if (near) ((near.isConnected && near.querySelector('button:enabled')) || document.querySelector('.quick-add input[name="title"]') || main).focus(); };
const presets = () => store.data.settings.pomodoroPresets || POMODORO_PRESETS;
function switchGrid(mode, quiet = false) {
  if (!quiet) play('flick');
  if (mode !== 'day') selectHabit(mode); else setGridMode('day');
  clearPin();
  if (route() === 'today') { patchGridMode(); scrollGridsToToday(); } else render();
}

/** Đổi chặng ở Nhìn lại: chỉ vẽ lại phần phụ thuộc vào chặng. */
function rvRange() { clearPin(); hoverDate = null; if (!patchReviewRange()) render(); else { showDetail(null); scrollGridsToToday(); } }
function gotoGrid() { document.querySelector('.today .grid-host')?.scrollIntoView({ block: 'nearest', behavior: glide() }); }
/** Điện thoại: lưới cuộn ngang → luôn mở ở mép phải (hôm nay). */
function scrollGridsToToday() { for (const el of document.querySelectorAll('#mini-wrap, #hist-wrap')) el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }); }

/* Chọn một nếp thì nếp đang chọn phía trên co lại, cả danh sách nhích lên. Cú thứ hai của một lần chạm đúp (cùng chỗ, dưới 350ms) vì thế có thể rơi
   trúng nút khác dưới ngón tay → bỏ qua. detail = 0 là bấm bằng phím: không dính. */
let picked = null;
const echoTap = (e) => !!picked && e.detail > 0 && e.timeStamp - picked.timeStamp < 350 && Math.hypot(e.clientX - picked.clientX, e.clientY - picked.clientY) < 24;
const actions = {
  'select-habit': (el, e) => { if (store.gridMode !== el.dataset.id) { picked = e; switchGrid(el.dataset.id); } },
  'grid-mode': (el) => { if (store.gridMode !== el.dataset.id) switchGrid(el.dataset.id); },
  'habits-reopen': () => reopenHabits(),
  'habit-toggle': (el) => toggleHabit(el.dataset.id, store.today, 'done'),
  'habit-mini': (el) => toggleHabit(el.dataset.id, store.today, 'mini'),
  'count': (el) => countHabit(el.dataset.id, Number(el.dataset.d)),
  'day-open': (el) => { hoverDate = null; pinDay(el.dataset.date); play('plip'); ripple(el); },
  'stamp-day': (el) => stampDay(el),
  'day-close': () => { if (getPinned()) pinDay(getPinned()); },
  'sessions': (el) => sessionsDialog(el.dataset.date),
  /** Xoá phiên: xoá mềm + Hoàn tác 8 giây (khuôn task-delete). Hộp thoại vẫn mở, hàng biến mất. */
  'session-del': async (el) => {
    const id = el.dataset.id;
    const rec = store.data.sessions.find((s) => s.id === id);
    if (!rec) return;
    const li = el.closest('li'), dlg = el.closest('dialog');
    const next = li?.nextElementSibling?.querySelector('button') || li?.previousElementSibling?.querySelector('button') || dlg?.querySelector('.dialog-actions button');
    li?.remove();
    next?.focus();
    await commit(() => softDelete('focusSessions', id));
    const unticked = await autoUntickFrom(rec);
    toast(unticked ? t('sess.deletedUntick', { name: unticked.name }) : t('sess.deleted'), { label: t('common.undo'), run: async () => {
      await commit(() => patch('focusSessions', id, { deletedAt: null }));
      if (unticked) await autoTickFrom(rec); // Hoàn tác trả cả dấu nếp về
      // Hộp của đúng ngày đó còn mở → vẽ lại để hàng vừa khôi phục hiện ra (ask() đóng hộp cũ, trả null cho lần mở trước)
      if (document.querySelector(`dialog[open] .sess-list[data-date="${rec.date}"]`)) sessionsDialog(rec.date);
    } }, 8000);
  },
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
    const li = el.closest('li'), from = spot(li?.querySelector('.link-badge') || el);
    if (x.completedAt) {
      const saving = changeTask(x.id, { completedAt: null, completedDate: null });
      play('untick');
      untickLinked(x);
      return saving;
    }
    strike(li?.querySelector('.ttitle'));
    const saving = changeTask(x.id, { completedAt: now(), completedDate: store.today });
    play('tick');
    tickLinked(x, from);
    return saving;
  },
  'task-rename': (el) => renameTask(el.closest('li')?.querySelector('.ttitle')), // Hôm nay và Kho dùng chung
  /** Xoá việc cha → xoá mềm theo mọi việc con còn sống. Hoàn tác khôi phục ĐÚNG các id vừa xoá. */
  'task-delete': (el) => {
    const x = taskById(el.dataset.id);
    if (!x) return;
    const near = stepFrom(el);
    const victims = [x, ...(x.parentTaskId ? [] : subtasksOf(x.id))].map((v) => ({ ...v }));
    const ids = victims.map((v) => v.id), sheet = spot(el.closest('li'));
    toss(sheet, x);
    quick(() => ids.forEach((i) => applyTask(i, null)), async () => { for (const i of ids) await softDelete('tasks', i); }, { taskId: '__reflow' });
    stepTo(near);
    toast(t('toast.taskDeleted'), {
      label: t('common.undo'),
      run: () => quick(() => victims.forEach((v) => applyTask(v.id, { ...v, deletedAt: null })),
        async () => { for (const v of victims) await patch('tasks', v.id, { deletedAt: null }); }, { taskId: '__reflow' }),
    });
  },
  'task-keep': (el) => {
    const li = el.matches(':focus-visible') && el.closest('li'); // việc ở lại, chỉ hai nút hỏi biến mất: đứng tiếp ở chính nó
    const saving = changeTask(el.dataset.id, { promptedAt: now() }, { taskId: '__reflow' });
    stepTo(li);
    return saving;
  },
  'task-drop': (el) => {
    const x = taskById(el.dataset.id);
    if (!x) return;
    const ids = [x.id, ...subtasksOf(x.id).map((s) => s.id)], near = stepFrom(el), sheet = spot(el.closest('li'));
    toss(sheet, x);
    const saving = quick(() => ids.forEach((i) => applyTask(i, null)), async () => { for (const i of ids) await patch('tasks', i, { promptedAt: now(), deletedAt: now() }); }, { taskId: '__reflow' });
    stepTo(near);
    return saving;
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

  'focus-start': (el) => {
    if (getSession()) { openOverlay(); return; }
    const prep = store.data.settings.focusPrep || {};
    startFocus({ plannedMin: Number(el.dataset.min) || prep.lastMin || presets()[0], breakMin: prep.lastBreakMin || 0, label: '' });
  },
  'focus-prep': () => focusPrep(),
  'focus-try': () => startFocus({ plannedMin: presets()[0], warmupMin: WARMUP_MIN, label: '' }),
  'focus-task': (el) => {
    const x = taskById(el.dataset.id);
    // Việc có thời lượng (kể cả việc con) → chạy đúng số phút đó
    startFocus({ plannedMin: x.plannedMin || presets()[0], targetType: 'task', targetId: x.id, label: x.title });
  },
  'plan': (el) => {
    const v = el.dataset.v ? Number(el.dataset.v) : null;
    todayUi.planned = todayUi.planned === v ? null : v;
    const box = document.getElementById('add-chips');
    box?.querySelectorAll('[data-act="plan"]').forEach((b) => { const on = (b.dataset.v ? Number(b.dataset.v) : null) === todayUi.planned; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    if (box) { box.querySelector('input[name="planned"]').value = ''; box.classList.toggle('keep', !!(todayUi.planned || todayUi.link)); }
  },
  'add-link': async (el) => {
    const hs = activeHabits();
    const v = await menu(el, [{ label: t('add.noLink'), value: '' }, ...hs.map((h) => ({ label: h.name, value: h.id }))]);
    if (v === null) return;
    todayUi.link = v || null;
    const box = document.getElementById('add-chips');
    if (box) box.outerHTML = addChips();
    document.querySelector('.quick-add input[name="title"]')?.focus();
  },
  /* Đề v13 §2.3: chip ⌾ Chung — danh sách phẳng "Phòng › nhánh". Chỉ có khi đang ở ít nhất một Phòng Lửa có nhánh. */
  'add-shared': async (el) => {
    const ts = sharedTargets();
    const v = await menu(el, [{ label: t('add.noShared'), value: '' },
      ...ts.map((x) => ({ label: x.twoGoals ? `${x.roomName} › ${x.goal} › ${x.facet}` : `${x.roomName} › ${x.facet}`, value: `${x.roomId}|${x.goalIdx}|${x.facetIdx}` }))]); // esc-ok: menu() esc nhãn
    if (v === null) return;
    const [roomId, g, f] = String(v).split('|');
    todayUi.shared = roomId ? { roomId, goalIdx: Number(g), facetIdx: Number(f) } : null;
    const box = document.getElementById('add-chips');
    if (box) box.outerHTML = addChips();
    document.querySelector('.quick-add input[name="title"]')?.focus();
  },
  'goto-habit': (el) => {
    const id = el.dataset.id;
    if (route() !== 'today') { location.hash = '#/today'; }
    afterNav(() => {
      if (store.gridMode !== id) switchGrid(id);
      const row = document.querySelector(`[data-hid="${id}"]`);
      row?.scrollIntoView({ block: 'center', behavior: glide() });
      row?.querySelector('.check')?.focus({ preventScroll: true });
    });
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
  'shelf-all': (el) => {
    const y = el.getBoundingClientRect().top;
    shelfUi.all = !shelfUi.all; render();
    // Gập lại thì trang ngắn đi cả mấy màn: giữ nút ở nguyên dưới ngón tay, không để người xem rơi xuống phần khác
    if (!shelfUi.all) scrollBy({ top: document.querySelector('[data-act="shelf-all"]').getBoundingClientRect().top - y, behavior: 'instant' });
  },

  'habit-new': (el) => newHabit(el?.dataset?.tier === 'keeping' ? 'keeping' : 'building'),
  'habit-new-keeping': () => newHabit('keeping'),
  'habit-menu': async (el) => {
    const h = store.data.habits.find((x) => x.id === el.dataset.id);
    if (!h) return;
    const keeping = tierOf(h) === 'keeping';
    const v = await menu(el, [
      { label: t('menu.edit'), value: 'edit' },
      { label: keeping ? t('menu.toBuilding') : t('menu.toKeeping'), value: 'tier' },
      ...(!keeping ? [{ label: t('menu.up'), value: 'up' }, { label: t('menu.down'), value: 'down' }] : []),
      { label: t('menu.pause'), value: 'pause' },
      { label: t('menu.archive'), value: 'archive' },
      { label: t('menu.delete'), value: 'delete', danger: true, sep: true },
    ]);
    // Menu mở lâu thì màn hình có thể đã vẽ lại dưới nó: đi tiếp với đúng nếp lúc bấm, không đọc lại từ nút
    const same = { dataset: { id: h.id } };
    if (v === 'up' || v === 'down') moveHabit(h, v === 'up' ? -1 : 1);
    else if (v === 'pause') pauseDialog(h);
    else if (v === 'edit') actions['habit-edit'](same);
    else if (v === 'tier') setTier(h, keeping ? 'building' : 'keeping');
    else if (v === 'archive') actions['habit-archive'](same);
    else if (v === 'delete') deleteHabit(h);
  },
  'pause-all': () => pauseDialog(null),
  'order-auto': async () => { store.data.settings.habitOrder = 'auto'; await setSetting('habitOrder', 'auto'); render(); },
  'pin-yesterday': (el) => { if (getPinned() !== el.dataset.date) pinDay(el.dataset.date); gotoGrid(); },
  'goto-grid': () => gotoGrid(), // nhãn "đang lọc lưới": một cột thì lưới nằm dưới phần việc, bấm là tới
  'grid-keeping': async (el) => {
    const v = await menu(el, keepingHabits().map((h) => ({ label: h.name, value: h.id })));
    if (v && store.gridMode !== v) switchGrid(v);
  },
  'suggest-keeping': (el) => { const h = store.data.habits.find((x) => x.id === el.dataset.id); if (h) { dismissNudge(`suggest:${h.id}`); setTier(h, 'keeping'); } },
  'habit-edit': async (el) => {
    const base = store.data.habits.find((h) => h.id === el.dataset.id);
    if (!base) return; // máy kia vừa xoá nếp này
    const r = await ask({ title: base.name, html: habitFormHtml(base), returnForm: true,
      buttons: [{ label: t('common.save'), value: 'save', primary: true }, { label: t('common.cancel'), value: null }] });
    if (r.value !== 'save' || !r.form.name.value.trim()) return;
    // Chỉ ghi trường vừa đổi: hộp thoại mở lâu, máy kia có thể đã sửa trường khác của nếp này trong lúc đó
    const next = habitFromForm(r.form, base);
    const changes = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v || null) !== JSON.stringify(base[k] || null)));
    if (Object.keys(changes).length) await commit(() => patch('habits', base.id, changes));
  },
  'habit-archive': async (el) => {
    const h = store.data.habits.find((x) => x.id === el.dataset.id);
    if (!h) return;
    const why = h.whyStarted ? `<p class="break-why">${t('break.why', { why: esc(h.whyStarted) })}</p>` : '';
    const ok = await ask({ title: t('vault.archiveQ', { name: h.name }), html: `${why}<p>${t('vault.archiveBody')}</p>`,
      buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('vault.archive'), value: true, danger: true }] });
    if (ok) await commit(async () => { await patch('habits', h.id, { archivedAt: now() }); await clearOpenSummaries(store.today); });
  },
  'habit-restore': (el) => {
    // Lấy lại: vào Đang gây dựng nếu còn chỗ, không thì Đang giữ; hết cả hai thì báo đủ chỗ
    const tier = buildingHabits().length < MAX_BUILDING ? 'building' : keepingHabits().length < MAX_KEEPING ? 'keeping' : null;
    if (!tier) { capNotice(); return; }
    return commit(async () => { await patch('habits', el.dataset.id, { archivedAt: null, tier }); await clearOpenSummaries(store.today); });
  },
  'pause-delete': (el) => commit(() => softDelete('pauses', el.dataset.id)),

  'set-theme': (el) => inkSwap(el, () => { applyTheme(el.dataset.v); render(); }),
  'set-locale': (el) => { setLocale(el.dataset.v); setSetting('locale', el.dataset.v); render(); },
  'set-fs': async (el) => {
    const cur = fontPct(store.data.settings);
    const v = el.dataset.v === 'down' ? cur - 5 : el.dataset.v === 'up' ? cur + 5 : Number(el.dataset.v);
    const pct = Math.max(FONT_MIN, Math.min(FONT_MAX, v));
    applyScale('fontPct', pct); store.data.settings.fontPct = pct; render(); await setSetting('fontPct', pct);
  },
  'set-motion': (el) => { try { el.dataset.v ? localStorage.setItem('mach.reduceMotion', el.dataset.v) : localStorage.removeItem('mach.reduceMotion'); } catch { /* bỏ qua */ } applyReduce(); render(); }, // applyReduce: boot.js
  'set-density': async (el) => { applyScale('density', el.dataset.v); store.data.settings.density = el.dataset.v; render(); await setSetting('density', el.dataset.v); },
  'set-sound': async (el) => { const v = el.dataset.v === 'true'; store.data.settings.sound = v; render(); await setSetting('sound', v); },
  'test-chime': () => playChime(),
  'set-fx': (el) => { setFx(el.dataset.v === 'true'); play('tick'); render(); },
  'set-ambient': (el) => { setAmbient(el.dataset.v); render(); },
  'set-focus-notes': async (el) => { const v = el.dataset.v === 'true'; store.data.settings.focusNotes = v; render(); await setSetting('focusNotes', v); },
  'set-focus-voice': async (el) => { const v = el.dataset.v === 'bancungban' ? 'bancungban' : 'nep'; store.data.settings.focusVoice = v; render(); await setSetting('focusVoice', v); },

  'backup-choose': async () => { try { await chooseBackupFile(); } catch { /* người dùng huỷ */ } render(); },
  'backup-resume': async () => { await resumeBackup(); render(); },
  'backup-forget': async () => { await forgetBackup(); render(); },
  'export': async () => { await downloadCopy(); render(); },
  'safety-get': () => downloadSafety(),
  'nudge-close': (el) => { dismissNudge(el.dataset.id); render(); if (document.activeElement === document.body) main.focus({ preventScroll: true }); },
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
    const how = await ask({ body: t('acc.signOutQ'), buttons: [{ label: t('common.cancel'), value: null }, { label: t('acc.signOutAll'), value: 'all' }, { label: t('acc.signOut'), value: 'here', primary: true }] });
    if (!how) return;
    if (how === 'all') {
      try { await signOut(true); } catch { toast(t('acc.signOutAllFail')); return; }
      forgetRemindLocal(); // server đã bỏ mọi thuê bao nhắc tối
      toast(t('acc.signedOutAll'));
    } else {
      await disableRemind().catch(() => {});
      await signOut();
    }
    roomUi.data = null; setRoomData(null); clearRoomTasks();
    render();
  },
  'account-delete': async () => {
    const ok = await ask({ body: t('acc.deleteQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('acc.delete'), value: true, danger: true }] });
    if (!ok) return;
    try { await deleteAccount(); } catch { toast(t('acc.offline')); return; }
    forgetRemindLocal();
    roomUi.data = null; setRoomData(null); clearRoomTasks();
    toast(t('acc.deleted'));
    render();
  },

  /* ---------- C · Phòng đua ---------- */
  'room-create': () => roomDialog('create'),
  'room-join': () => roomDialog('join'),
  'room-sel': (el) => { roomUi.sel = el.dataset.id; roomUi.meOpen = false; render(); },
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
  /* Rời / đổi mã / xoá: phòng là phòng của menu vừa mở. Danh sách có thể tải lại trong lúc hộp thoại đang hỏi, phòng đang chọn lúc trả lời có khi đã là phòng khác. */
  'room-leave': async ({ dataset: { id } }) => {
    const ok = await ask({ body: t('room.leaveQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('room.leave'), value: true }] });
    if (!ok) return;
    await api(`/rooms/${id}/me`, { method: 'DELETE' }).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  'room-rotate': async ({ dataset: { id } }) => {
    const ok = await ask({ title: t('room.rotateQ'), body: t('room.rotateBody'), buttons: [{ label: t('common.cancel'), value: false }, { label: t('room.rotate'), value: true, primary: true }] });
    if (!ok) return;
    try { const r = await api(`/rooms/${id}/code`, { method: 'POST' }); toast(t('room.rotated', { code: r.code })); } catch { toast(t('room.loadError')); }
    loadRooms();
  },
  'room-delete': async ({ dataset: { id } }) => {
    const ok = await ask({ body: t('room.deleteQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('room.delete'), value: true, danger: true }] });
    if (!ok) return;
    await api(`/rooms/${id}`, { method: 'DELETE' }).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  /* ---------- Đề v11 Đợt 6 · v12 §7.3: menu ⋯ · vòng đời · bài giao ---------- */
  'room-menu': async (el) => {
    const r = currentRoom();
    if (!r) return;
    const me = r.members.find((m) => m.me);
    const hidden = !!me?.settings?.hideTasks;
    const items = [{ label: t('room.mineMenu'), value: 'me' }];
    if (r.owner) items.push({ label: t('room.rotate'), value: 'rotate' });
    else items.push({ label: t(hidden ? 'rt.unhide' : 'rt.hide'), value: 'hide' });
    items.push(r.owner ? { label: t('room.delete'), value: 'delete', danger: true, sep: true } : { label: t('room.leave'), value: 'leave', danger: true, sep: true });
    const v = await menu(el, items), same = { dataset: { id: r.id } };
    if (v === 'me') { roomUi.meOpen = true; render(); document.querySelector('.rm-me input')?.focus(); }
    else if (v === 'rotate') actions['room-rotate'](same);
    else if (v === 'delete') actions['room-delete'](same);
    else if (v === 'leave') actions['room-leave'](same);
    else if (v === 'hide') {
      await api(`/rooms/${r.id}/me`, { method: 'PATCH', body: { hideTasks: !hidden } })
        .then(() => toast(t(hidden ? 'rt.unhidden' : 'rt.hidden'))).catch(() => toast(t('room.loadError')));
      loadRooms();
    }
  },
  'room-me-close': () => { roomUi.meOpen = false; render(); },
  'room-goals-edit': () => { const r = currentRoom(); if (r?.owner && r.kind === 'cay') goalsDialog(r); },
  'room-rules': (el) => { setRulesOpen(el.getAttribute('aria-expanded') !== 'true'); },
  'room-keep': async () => {
    try { await api(`/rooms/${currentRoom().id}/keep`, { method: 'POST' }); toast(t('room.kept')); } catch { toast(t('room.loadError')); }
    loadRooms();
  },
  'room-wake': async (el) => {
    try { await api(`/rooms/${el.dataset.id}/keep`, { method: 'POST' }); roomUi.sel = el.dataset.id; roomUi.week = null; toast(t('room.woken')); } catch { toast(t('room.loadError')); }
    loadRooms();
  },
  'room-task-toggle': async (el) => {
    const { roomId, id } = { roomId: el.dataset.room, id: el.dataset.id };
    const { task } = findRoomTask(roomId, id);
    if (!task || task.withdrawn) return;
    const done = !task.mine?.doneAt;
    const u = setMine(roomId, id, { doneAt: done ? Date.now() : null });
    redrawRoomTasks();
    try { await api(`/rooms/${roomId}/tasks/${id}/state`, { method: 'PUT', body: { done } }); }
    catch (e) {
      u?.undo(); redrawRoomTasks();
      toast(e.code === 'withdrawn' ? t('rt.withdrawn') : e.code === 'offline' ? t('room.offline') : t('room.loadError'));
      if (e.code === 'withdrawn' || e.code === 'not_member') loadRooms();
    }
  },
  'room-task-focus': (el) => {
    const { task } = findRoomTask(el.dataset.room, el.dataset.id);
    if (!task || task.withdrawn) return;
    const prep = store.data.settings.focusPrep || {};
    startFocus({ plannedMin: task.plannedMin || prep.lastMin || (store.data.settings.pomodoroPresets || POMODORO_PRESETS)[0],
      targetType: 'rtask', targetId: `${el.dataset.room}/${task.id}`, label: task.title });
  },
  'room-task-withdraw': async (el) => {
    const withdraw = el.dataset.v === '1', path = `/rooms/${currentRoom().id}/tasks/${el.dataset.id}`; // đọc TRƯỚC khi hỏi: danh sách có thể vẽ lại trong lúc hộp thoại mở
    if (withdraw) {
      const ok = await ask({ body: t('rt.withdrawQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('rt.withdraw'), value: true }] });
      if (!ok) return;
    }
    await api(path, { method: 'PATCH', body: { withdrawn: withdraw } }).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  /* Đề v13 §5: Xoá hẳn (chưa ai đụng) · Sửa tại chỗ · Ẩn việc đã rút */
  'room-task-delete': async (el) => {
    const base = `/rooms/${currentRoom().id}/tasks/${el.dataset.id}`;
    const ok = await ask({ body: t('rt.deleteQ'), buttons: [{ label: t('common.cancel'), value: false, primary: true }, { label: t('rt.delete'), value: true, danger: true }] });
    if (!ok) return;
    try {
      const out = await api(base, { method: 'DELETE' });
      if (out?.deleted) toast(t('rt.deleted'));
      else { // có người vừa đụng tới (race thật): đổi sang Rút việc, nói một câu — không báo lỗi
        await api(base, { method: 'PATCH', body: { withdrawn: true } });
        toast(t('rt.touchedWithdrawn'));
      }
    } catch { toast(t('room.loadError')); }
    loadRooms();
  },
  'room-task-edit': async (el) => {
    const roomId = currentRoom().id, { task } = findRoomTask(roomId, el.dataset.id);
    if (!task) return;
    const res = await ask({ title: t('rt.editTitle'),
      html: `<div class="form-grid"><label class="span2">${t('rt.addPh')}<input name="title" maxlength="120" required value="${esc(task.title)}" autocomplete="off"></label>
        <label>${t('add.duration')}<input type="number" name="planned" min="1" max="600" inputmode="numeric" placeholder="${t('add.minPh')}" value="${task.plannedMin || ''}"></label>
        <label>${t('rt.dueLabel')}<input type="date" name="due" value="${esc(task.dueDate || '')}"></label></div>`,
      buttons: [{ label: t('common.cancel'), value: null }, { label: t('common.save'), value: 'go', primary: true }], returnForm: true,
      onOpen: (d) => d.querySelector('input')?.focus() });
    if (res?.value !== 'go') return;
    const f = res.form;
    const title = f.title.value.trim();
    if (!title) return;
    const planned = Math.round(Number(f.planned.value));
    await api(`/rooms/${roomId}/tasks/${task.id}`, { method: 'PATCH',
      body: { title, plannedMin: planned >= 1 && planned <= 600 ? planned : null, dueDate: f.due.value || null } })
      .then(() => toast(t('toast.saved'))).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  'room-hide-withdrawn': () => { setHideWithdrawn(!hideWithdrawn()); render(); },
  'room-step-add': async (el) => {
    const path = `/rooms/${currentRoom().id}/tasks`, parentId = el.dataset.id;
    const { value, form } = await ask({ title: t('sub.add'), html: `<div class="form-grid"><label class="span2">${t('sub.placeholder')}<input name="title" maxlength="120" autocomplete="off"></label></div>`,
      buttons: [{ label: t('common.cancel'), value: null }, { label: t('add.submit'), value: 'go', primary: true }], returnForm: true,
      onOpen: (d) => d.querySelector('input')?.focus() });
    const title = value === 'go' ? form.title.value.trim() : '';
    if (!title) return;
    await api(path, { method: 'POST', body: { title, parentId } })
      .catch((e) => toast(e.code === 'too_many_steps' ? t('rt.tooManySteps') : t('room.loadError')));
    loadRooms();
  },

  /* ---------- D · Nhắc buổi tối ---------- */
  'remind-off': async () => { await disableRemind().catch(() => {}); toast(t('remind.offDone')); render(); },
  'remind-test': async () => {
    try { const r = await testRemind(); toast(r.sent ? t('remind.testSent') : t('remind.testNone')); } catch { toast(t('remind.testNone')); }
  },
  'onboarding': () => startOnboarding({ replay: true }),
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
    const due = todayUi.due === 'tomorrow' ? addDays(store.today, 1)
      : todayUi.due === 'pick' ? (form.due?.value && form.due.value > store.today ? form.due.value : addDays(store.today, 1)) : store.today;
    if (todayUi.due === 'pick') todayUi.dueDate = due;
    const typed = Math.round(Number(form.planned?.value));
    const plannedMin = typed >= 1 && typed <= PLAN_MAX ? typed : todayUi.planned || null;
    form.reset(); // cả ô số phút: vẽ lại tại chỗ thì ô cũ ở nguyên, không tự trống
    const linkedHabitId = todayUi.link || null;
    const roomRef = todayUi.shared || null; // đề v13 §2.3: việc chung — việc CỦA MÌNH dưới một nhánh của mục tiêu phòng
    // Lần thêm kế tiếp mặc định về Hôm nay, không thời lượng, không gắn nếp, không gắn phòng
    todayUi.due = 'today'; todayUi.dueDate = null; todayUi.planned = null; todayUi.link = null; todayUi.shared = null;
    const overflow = due === store.today && route() === 'today' && openTasks().length >= TASK_DISPLAY_CAP;
    const rec = newTask(title, { dueDate: due, originalDueDate: due, plannedMin, linkedHabitId, roomRef });
    if (linkedHabitId) linkHint(linkedHabitId);
    quick(() => applyTask(rec.id, rec), () => put('tasks', rec), { taskId: '__reflow' });
    play('drop');
    if (due > store.today) toast(t('toast.scheduled', { date: fmtDay(due, { weekday: 'short', day: 'numeric', month: 'numeric' }) }), { label: t('common.view'), run: () => { location.hash = '#/vault'; } });
    else if (overflow) toast(t('toast.toVault'), { label: t('common.view'), run: () => { location.hash = '#/vault'; } });
  },
  'add-sub': (form) => {
    const title = form.title.value.trim();
    const parent = taskById(form.dataset.pid);
    if (!title || !parent) return;
    form.title.value = '';
    const typed = Math.round(Number(form.planned?.value));
    if (form.planned) form.planned.value = '';
    // Việc con: có thời lượng; KHÔNG gắn nếp (tránh hai đường cộng phút cho cùng một nếp)
    const rec = newTask(title, { parentTaskId: parent.id, dueDate: parent.dueDate, originalDueDate: parent.dueDate, plannedMin: typed >= 1 && typed <= PLAN_MAX ? typed : null, linkedHabitId: null });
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
    const room = currentRoom();
    setShareHabitNames(show); // bật: mỗi lần đồng bộ cập nhật tên mới lên phòng; tắt: server xoá habit_names
    // Bản đồ trỏ mục tiêu: chỉ lưu trên máy này, không gửi đi (đề v9.1 §9.3)
    if (room.kind === 'cay' && goalNamesOf(room).length) setGoalMap(room.id, [...form.querySelectorAll('input[name="goalHabit"]:checked')].map((x) => x.value));
    await api(`/rooms/${room.id}/me`, { method: 'PATCH', body: {
      displayName: form.displayName.value, acceptKnock: form.acceptKnock.checked, showHabits: show, habitNames: show ? habitNames() : undefined,
      showPresence: !!form.showPresence?.checked,
    } }).then(() => toast(t('room.saved'))).catch(() => toast(t('room.loadError')));
    queueSync(0);
    loadRooms();
  },
  'room-task-add': async (form) => {
    const title = form.title.value.trim();
    if (!title) return;
    const planned = Number(form.planned.value) || undefined;
    try {
      await api(`/rooms/${currentRoom().id}/tasks`, { method: 'POST', body: { title, assigneeId: form.assignee.value || undefined, plannedMin: planned, dueDate: form.due.value || undefined } });
      form.reset();
    } catch (e) { toast(e.code === 'too_many_tasks' ? t('rt.tooMany') : e.code === 'offline' ? t('room.offline') : t('room.loadError')); }
    loadRooms();
  },
  'room-stake': async (form) => {
    await api(`/rooms/${currentRoom().id}`, { method: 'PATCH', body: { stake: form.stake.value } })
      .then(() => toast(t('room.saved'))).catch(() => toast(t('room.loadError')));
    loadRooms();
  },
  'add-pause': (form) => {
    const f = new FormData(form);
    let from = fullYear(f.get('fromDate')), to = fullYear(f.get('toDate'));
    if (!from || !to) return;
    if (to < from) [from, to] = [to, from];
    form.reset();
    return commit(() => put('pauses', { id: uuid(), habitId: f.get('habitId') || null, fromDate: from, toDate: to, reason: String(f.get('reason') || '').trim(), deletedAt: null }));
  },
  'nickname': (form) => {
    const v = cleanNick(form.nick.value);
    store.data.settings.nickname = v;
    return commit(() => setSetting('nickname', v)).then(() => { form.reset(); toast(t('toast.saved')); }); // reset: ô hiện đúng chữ đã lưu, không phải chữ vừa gõ
  },
  'presets': (form) => {
    const p1 = Math.max(5, Number(form.p1.value) || 25);
    const p2 = Number(form.p2.value) || 0;
    return commit(() => setSetting('pomodoroPresets', p2 ? [p1, Math.max(5, p2)] : [p1])).then(() => toast(t('toast.saved')));
  },
};

const edits = {
  'task-habit': (el) => commit(() => patch('tasks', el.dataset.id, { linkedHabitId: el.value || null })),
  'notes-month': (el) => { reviewUi.noteMonth = el.value; render(); },
  'note': (el) => {
    const text = el.value.trim().slice(0, NOTE_MAX);
    const date = el.dataset.date || store.today;
    const locked = !!text && (!!store.data.notes.get(date)?.locked || (date === store.today && todayUi.lockOpen)); // ngày đã khoá sổ thì chữ gõ nốt qua 4:00 không gỡ dấu
    applyNote(date, text, locked);
    if (date === store.today) { refreshNoteArea(); flashSaved(); }
    showDetail(hoverDate);
    persist(() => put('notes', { id: date, date, text, locked, deletedAt: null }));
  },
  'import-file': async (el) => {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    let data, p;
    try { if (file.size > 25 * 1024 * 1024) throw new Error('invalid'); data = JSON.parse(await file.text()); p = previewImport(data); }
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
/** Đề v13 §3.2: popover "? Luật tính điểm" — bật/tắt tại chỗ, không render lại; bấm ra ngoài hay Esc thì đóng. */
function setRulesOpen(open, focusBtn = false) {
  const btn = document.querySelector('.rm-rules-btn'), box = document.getElementById('rm-rules');
  if (!btn || !box) return;
  box.hidden = !open; btn.setAttribute('aria-expanded', String(open));
  if (focusBtn) btn.focus();
}
/** Mọi tab nhỏ và nút chọn-một-trong-nhiều đều kêu cùng một tiếng, khai ở đúng một chỗ: tab mới thêm sau này tự có tiếng.
 *  Bấm lại mục đang chọn thì im. Đổi lưới kêu trong switchGrid (phím 0–9 cũng đi qua đó); công tắc âm thao tác tự kêu tiếng bút để nghe thử. */
const FLICK_ARROWS = new Set(['rv-prev', 'rv-next', 'rv-now', 'room-week', 'set-fs']);
const OWN_SOUND = new Set(['grid-mode', 'set-fx']);
const flicks = (el) => !OWN_SOUND.has(el.dataset.act) && (FLICK_ARROWS.has(el.dataset.act) || el.matches('[role="tab"], [role="radio"]'))
  && el.getAttribute('aria-selected') !== 'true' && el.getAttribute('aria-checked') !== 'true';
document.addEventListener('click', (e) => {
  if (!e.target.closest('.rm-rules-wrap') && document.querySelector('.rm-rules-btn[aria-expanded="true"]')) setRulesOpen(false);
  const el = e.target.closest('[data-act]');
  if (echoTap(e) && el?.dataset.act !== 'select-habit') { e.preventDefault(); return; }
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); if (flicks(el)) play('flick'); fn(el, e); }
});
const isTyping = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
document.addEventListener('keydown', (e) => {
  const typing = isTyping(e.target);
  if (e.key === ' ' && isOverlayOpen() && !typing) { e.preventDefault(); togglePause(); return; }
  if (e.key === 'Escape' && document.querySelector('.rm-rules-btn[aria-expanded="true"]')) { e.preventDefault(); setRulesOpen(false, true); return; }
  if (e.key === 'Enter' && e.target.matches?.('.note-input')) { e.preventDefault(); e.target.blur(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('rect[data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
  // Phím tắt: chỉ khi KHÔNG gõ, không có hộp thoại, không ở màn Tập trung, không kèm Ctrl/Cmd/Alt
  if (typing || e.ctrlKey || e.metaKey || e.altKey || isOverlayOpen() || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && getPinned()) { e.preventDefault(); pinDay(getPinned()); return; }
  const k = e.key.toLowerCase();
  if (k === 'n') {
    e.preventDefault();
    if (route() !== 'today') { location.hash = '#/today'; afterNav(() => document.querySelector('.quick-add input[name="title"]')?.focus()); }
    else document.querySelector('.quick-add input[name="title"]')?.focus();
  } else if (k === 'f') { e.preventDefault(); startFocus({ plannedMin: presets()[0], label: '' }); }
  else if (k === '0' && (route() === 'today' || route() === 'review')) { e.preventDefault(); if (store.gridMode !== 'day') switchGrid('day'); }
  else if (/^[1-9]$/.test(k) && Number(k) <= MAX_BUILDING && (route() === 'today' || route() === 'review')) {
    const h = buildingHabits()[Number(k) - 1];
    if (h) { e.preventDefault(); if (store.gridMode !== h.id) switchGrid(h.id); }
  }
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  forms[form.dataset.form]?.(form);
});
/* Ô tìm Ghi chú (đề v10 §5.4): chỉ vẽ lại danh sách, không render cả trang → giữ con trỏ trong ô. */
document.addEventListener('input', (e) => {
  if (e.target.dataset?.input !== 'notes-q') return;
  reviewUi.noteQuery = e.target.value;
  const host = document.getElementById('notes-body');
  if (host) { const { notes, q } = filteredNotes(); host.innerHTML = notesBody(notes, q); }
});
document.addEventListener('change', (e) => {
  if (e.target.type === 'radio') play('flick'); // các ô chọn trong hộp thoại
  const el = e.target.closest('[data-edit]');
  if (el) edits[el.dataset.edit]?.(el);
});
// Rê chuột qua lưới: chỉ khi KHÔNG có ô đang ghim, và chỉ với chuột thật (màn cảm ứng: dẫn hướng chỉ hiện khi ghim ô).
// mouseover chỉ bắn khi đổi ô → mỗi ô một lần, không phải mỗi lần nhích chuột. Chỉ đổi chữ trong thanh chi tiết (node đã cache).
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
document.addEventListener('mouseover', (e) => {
  if (!finePointer.matches) return;
  const cell = e.target.closest?.('.grid-host rect[data-date]');
  if (!cell || getPinned() || hoverDate === cell.dataset.date) return;
  cell.ownerSVGElement.querySelector('rect.hover')?.classList.remove('hover');
  cell.classList.add('hover');
  crosshair(cell.ownerSVGElement, cell);
  hoverDate = cell.dataset.date;
  showDetail(hoverDate);
});
document.addEventListener('mouseout', (e) => {
  const svg = e.target.closest?.('.grid-host svg.mini');
  if (!svg || svg.contains(e.relatedTarget)) return;
  svg.querySelector('rect.hover')?.classList.remove('hover');
  if (!getPinned()) crosshair(svg, null);
  if (hoverDate) { hoverDate = null; showDetail(null); }
});
document.addEventListener('dblclick', (e) => renameTask(e.target.closest?.('[data-dbl="task-rename"]')));

addEventListener('hashchange', () => {
  clearPin(); hoverDate = null;
  if (route() !== lastRoute) play('tab', PAGES.indexOf(route()) - PAGES.indexOf(lastRoute));
  render();
});
// Bé than: chọc thì nhún, giữ thì thổi than. Chỉ là trò vui, không mang thông tin nên không cần phím tắt.
wakeMascots({ onPoke: () => play('drop'), onBlow: () => play('blow') });
/* Mỗi bước trong lịch sử trình duyệt tự nhớ chỗ đang cuộn: bấm sang tab khác → mở từ đầu trang; bấm Quay lại hay tải lại → về đúng chỗ cũ. */
history.scrollRestoration = 'manual';
let scrollSave = 0;
addEventListener('scroll', () => {
  clearTimeout(scrollSave);
  scrollSave = setTimeout(() => { try { history.replaceState({ y: window.scrollY }, ''); } catch { /* Safari chặn khi ghi quá dày: chỉ mất chỗ cuộn */ } }, 150);
}, { passive: true });
// Icon Sáng/Tối trên menu và ba nút trong Cài đặt đọc CÙNG một nguồn và cùng vẽ lại
document.getElementById('btn-theme').addEventListener('click', () => {
  inkSwap(document.getElementById('btn-theme'), () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    if (route() === 'settings') render(); else renderThemeButton();
  });
});
document.getElementById('btn-locale').addEventListener('click', () => { const v = getLocale() === 'vi' ? 'en' : 'vi'; setLocale(v); setSetting('locale', v); render(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (route() === 'settings') render(); else renderThemeButton(); });
twoCols.addEventListener('change', () => { if (route() === 'today') { render(); scrollGridsToToday(); } }); // xoay máy tính bảng / kéo cửa sổ qua mốc hai cột: lưới đổi chỗ

on('changed', refresh);
setInterval(() => { if (dayKey() !== store.today) refresh(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && dayKey() !== store.today) refresh(); });
/* Đề v13-4 P4 A3: mọi ghi đĩa khác đã chạy NGAY (quick → persist, không debounce) nên không có hàng đợi phải xả.
   Lỗ hở duy nhất: ghi chú đang gõ dở chưa rời ô (chưa có sự kiện 'change') mà đóng tab / chuyển app → ghi luôn lúc đó. */
function flushEditing() {
  const el = document.activeElement;
  if (!el?.matches?.('[data-edit="note"]') || el.value === el.defaultValue) return; // chưa gõ gì thì không có gì để lưu
  const date = el.dataset.date || store.today;
  if (el.value.trim().slice(0, NOTE_MAX) === (store.data.notes.get(date)?.text || '')) return;
  edits.note(el);
}
addEventListener('pagehide', flushEditing);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushEditing(); });

/* ================= Sau một phiên tập trung ================= */
setFocusHooks({
  soundOn: () => store.data?.settings.sound !== false,
  notesOn: () => store.data?.settings.focusNotes !== false,
  voice: () => store.data?.settings.focusVoice || 'nep',
  // "Đang ngồi học" (đề v9.1 §9.7): đúng 2 request mỗi phiên — bắt đầu (until = giờ hẹn kết thúc) và kết thúc. Không heartbeat.
  started: (s) => { if (isSignedIn() && wantsPresence()) api('/presence', { method: 'POST', body: { minutes: Math.ceil(s.plannedMs / 60000) } }).catch(() => {}); },
  ended: () => { if (isSignedIn() && wantsPresence()) api('/presence', { method: 'DELETE' }).catch(() => {}); },
  capture: async (text) => {
    const rec = newTask(text);
    applyTask(rec.id, rec);
    if (route() === 'today') patchToday({ taskId: '__reflow' });
    await persist(() => put('tasks', rec));
  },
  changed: () => refresh(),
  afterFinish: async (rec) => {
    await reload();
    const task = rec.targetType === 'task' ? taskById(rec.targetId) : null;
    await autoTickFrom(rec);
    if (rec.targetType === 'rtask') pushRoomTaskFocus(rec.targetId);
    if (task && rec.completed && !task.completedAt) {
      const yes = await ask({ body: t('focus.taskDoneQ', { title: task.title }),
        buttons: [{ label: t('common.yes'), value: true, primary: true }, { label: t('focus.notYet'), value: false }] });
      if (yes) {
        await patch('tasks', task.id, { completedAt: now(), completedDate: store.today });
        const h = linkedHabit(task);
        if (h && !doneLogOf(h.id, store.today)) { await setLog(h.id, store.today, 'done', viaTaskExtra(h, task.id)); toast(t('toast.autoTask', { name: h.name })); }
        play('tick');
      }
    }
    post('changed');
    scheduleBackup();
  },
});

/* ================= Màn hình chuỗi tạm ngắt: tĩnh, không màu đỏ, một nút ================= */
/* ---------- Màn chạm mốc (đề v9.1 §3.8): toàn màn, MỘT lần mỗi mốc mỗi nếp, chỉ khi mốc VỪA rơi.
   Không bao giờ hiện ngay sau màn chuỗi tạm ngắt — hai cảm xúc trái nhau không đứng cạnh nhau. */
let brokeShownThisBoot = false;
async function showMilestoneMoment() {
  if (brokeShownThisBoot || document.querySelector('dialog[open]')) return;
  for (const h of activeHabits()) {
    const hit = recentMilestone(h);
    if (!hit) continue;
    const key = `mach.msSeen.${h.id}.${hit.m}`;
    try { if (localStorage.getItem(key)) continue; localStorage.setItem(key, '1'); } catch { continue; }
    const other = dict[getLocale() === 'vi' ? 'en' : 'vi'][`ms.${hit.m}`];
    const line = t(hit.m === 100 ? 'ms.line100' : 'ms.line', { n: hit.m, name: h.name });
    const p = ask({
      html: `<div class="ms-moment">${milestoneIcon(hit.m, { label: t(`ms.${hit.m}`) })}
        <p class="ms-num">${hit.m}</p>
        <p class="ms-names">${esc(t(`ms.${hit.m}`))} <span class="alt">· ${esc(other || '')}</span></p>
        <p class="ms-line">${esc(line)}</p>${dict.vi[`ms.say.${hit.m}`] ? `<p class="ms-say">${esc(t(`ms.say.${hit.m}`))}</p>` : ''}${stamp(String(hit.m), true)}</div>`,
      buttons: [{ label: t('ms.shelve'), value: true, primary: true }],
    });
    play('glow');
    await p;
    render(); // dải gợi ý chuyển tầng (nếu có) hiện SAU màn này
    return;
  }
}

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
    brokeShownThisBoot = true;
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
    rememberRooms(d.rooms);
    saveRoomTasks(d.rooms, store.today);
    setShareHabitNames(d.rooms.some((r) => r.members.some((m) => m.me && m.settings?.showHabits)));
    if (d.knocks?.length) {
      toast(d.knocks.map((k) => t(`room.nudge.${nudgeIdx(k.name, d.today)}`, { name: k.name })).join(' · '));
      api('/knocks/seen', { method: 'POST' }).catch(() => {});
    }
  } catch (e) { roomUi.error = e.code || 'error'; }
  roomUi.loading = false;
  if (route() === 'room') render(); else { updateNavRoom(); if (route() === 'today') redrawRoomTasks(); }
}
/** Bài giao đổi: vẽ lại đúng chỗ đang hiện (tab Phòng, hoặc cột phải Hôm nay). */
function redrawRoomTasks() {
  if (route() === 'room') render();
  else if (route() === 'today' && !document.activeElement?.matches?.('input, textarea')) rerenderOut();
}
/** Phút vào một việc giao = tổng phiên tập trung trên máy có đúng mục tiêu đó. Server chặn tăng nhanh hơn giờ thật. */
async function pushRoomTaskFocus(targetId) {
  const [roomId, id] = String(targetId).split('/');
  const ms = store.data.sessions.filter((s) => s.targetType === 'rtask' && s.targetId === targetId).reduce((a, s) => a + (s.focusedMs || 0), 0);
  setMine(roomId, id, { focusedMs: ms });
  if (isSignedIn()) await api(`/rooms/${roomId}/tasks/${id}/state`, { method: 'PUT', body: { focusedMs: ms } }).catch(() => {});
}
/** Tab "Phòng" luôn hiện (gạt tắt được ở Cài đặt → Giao diện). Chưa vào phòng thì không gửi dữ liệu phòng nào. */
function updateNavRoom() {
  const a = document.querySelector('.nav a[data-route="room"]');
  if (a) a.hidden = !roomTabOn();
  document.documentElement.toggleAttribute('data-noroom', !roomTabOn());
}
/** Đề v13 §6: tên trong phòng điền sẵn — nickname, không có thì tên Google (sửa được). Bảng phòng không bao giờ có hàng khuyết tên. */
function roomNameDefault() {
  const nick = cleanNick(store.data.settings.nickname);
  if (nick) return nick;
  const u = syncUser();
  return cleanNick(u?.givenName || String(u?.name || '').trim().split(/\s+/).pop() || '');
}
/** "Luyện nói, Luyện nghe" → ['Luyện nói', 'Luyện nghe'] (≤ 6 nhánh, ≤ 24 ký tự). */
const csvFacets = (s) => String(s || '').split(/[,;\n]/).map((x) => x.trim().slice(0, FACET_LEN)).filter(Boolean).slice(0, FACET_MAX);

/** Đề v13 §2.2: chủ phòng sửa mục tiêu và nhánh. 6 ô cố định mỗi mục tiêu — xoá chữ = bỏ nhánh, các nhánh khác giữ chỗ (phút lưu theo chỉ số). */
async function goalsDialog(r) {
  const goals = goalSetsOf(r);
  const block = (g, gi) => `<fieldset class="rg-edit"><legend>${t('room.goalCard')} ${gi + 1}</legend>
    <label>${t('room.goalName')}<input name="g${gi}" maxlength="40" value="${esc(g?.name || '')}" ${g ? 'required' : `placeholder="${esc(t('room.goal2Ph'))}"`}></label>
    <div class="rg-slots">${Array.from({ length: FACET_MAX }, (_, i) => `<input name="g${gi}f${i}" maxlength="${FACET_LEN}" value="${esc(g?.facets?.[i] || '')}" aria-label="${esc(t('room.facets'))} ${i + 1}" placeholder="${i === 0 ? esc(t('room.facetPh')) : ''}">`).join('')}</div>
  </fieldset>`;
  const res = await ask({
    title: t('room.goalsEditTitle'),
    html: `<div class="form-grid">${block(goals[0], 0)}${block(goals[1], 1)}<p class="quiet small">${t('room.facetsHint')}</p></div>`,
    buttons: [{ label: t('common.cancel'), value: null }, { label: t('common.save'), value: 'go', primary: true }],
    returnForm: true,
  });
  if (res?.value !== 'go') return;
  const f = res.form;
  const out = [0, 1].map((gi) => ({ name: f[`g${gi}`].value.trim(), facets: Array.from({ length: FACET_MAX }, (_, i) => f[`g${gi}f${i}`].value.trim()) }))
    .filter((x, gi) => x.name || goals[gi]);
  try { await api(`/rooms/${r.id}`, { method: 'PATCH', body: { goals: out } }); toast(t('toast.saved')); } catch { toast(t('room.loadError')); }
  loadRooms();
}

async function roomDialog(kind) {
  const create = kind === 'create';
  const res = await ask({
    title: create ? t('room.create') : t('room.join'),
    html: `<div class="form-grid">
      ${create ? `<label>${t('room.name')}<input name="name" maxlength="40" required></label>
        <fieldset class="room-kind"><legend>${t('room.kindQ')}</legend>
          <label class="chk"><input type="radio" name="kind" value="nep" checked> <span><strong>${t('room.kind.nep')}</strong><small class="quiet">${t('room.kind.nepHint')}</small></span></label>
          <label class="chk"><input type="radio" name="kind" value="cay"> <span><strong>${t('room.kind.cay')}</strong><small class="quiet">${t('room.kind.cayHint')}</small></span></label>
        </fieldset>
        <div class="room-goals" data-cay-only hidden>
          <label>${t('room.goals')}<input name="goal1" maxlength="40" placeholder="${esc(t('room.goalPh'))}"></label>
          <input name="facets1" maxlength="160" aria-label="${esc(t('room.facetsCsv'))}" placeholder="${esc(t('room.facetsCsv'))}">
          <input name="goal2" maxlength="40" aria-label="${esc(t('room.goals'))}" placeholder="${esc(t('room.goal2Ph'))}">
          <input name="facets2" maxlength="160" aria-label="${esc(t('room.facetsCsv'))}" placeholder="${esc(t('room.facetsCsv'))}">
          <p class="quiet small">${t('room.goalsHint')}</p>
        </div>
        <p class="quiet small">${t('room.kindFixed')}</p>
        <label>${t('room.stake')}<input name="stake" maxlength="80" placeholder="${esc(t('room.stakePh'))}"></label>`
        : `<label>${t('room.codeIn')}<input name="code" maxlength="8" required autocapitalize="characters" autocomplete="off"></label>`}
      <label>${t('room.myName')}<input name="displayName" maxlength="40" value="${esc(roomNameDefault())}" placeholder="${esc(t('room.myNamePh'))}"></label>
      ${create ? `<p class="quiet small">${t('room.why', { max: ROOM_MAX })}</p>` : ''}
    </div>`,
    buttons: [{ label: t('common.cancel'), value: null }, { label: create ? t('room.create') : t('room.join'), value: 'go', primary: true }],
    returnForm: true,
    onOpen: (box) => box.querySelectorAll('input[name="kind"]').forEach((r) => r.addEventListener('change', () => {
      box.querySelector('[data-cay-only]').hidden = box.querySelector('input[name="kind"]:checked').value !== 'cay';
    })),
  });
  if (res?.value !== 'go') return;
  const f = res.form;
  try {
    const out = create
      ? await api('/rooms', { method: 'POST', body: { name: f.name.value, stake: f.stake.value, displayName: f.displayName.value,
        kind: f.kind.value, goals: f.kind.value === 'cay' ? [[f.goal1, f.facets1], [f.goal2, f.facets2]].map(([g, fs]) => ({ name: g.value.trim(), facets: csvFacets(fs.value) })).filter((x) => x.name) : [] } })
      : await api('/rooms/join', { method: 'POST', body: { code: f.code.value, displayName: f.displayName.value } });
    roomUi.sel = out.id; roomUi.week = null;
    await loadRooms();
    location.hash = '#/room';
  } catch (e) {
    toast(e.code === 'room_full' ? t('room.full') : e.code === 'no_room' ? t('room.notFound') : e.code === 'code_expired' ? t('room.codeExpired')
      : e.code === 'join_locked' ? t('room.joinLocked') : e.code === 'too_many_rooms' ? t('room.tooMany') : t('room.loadError'));
  }
}

/* ---------- Xếp tay thứ tự nếp (đề v10 §5.3) ----------
   Lần đầu bấm Lên/Xuống: chụp thứ tự ĐANG HIỆN (có thể đang tự xếp theo giờ) thành sortOrder 0..n, rồi đổi chỗ, rồi bật 'manual'. */
async function moveHabit(h, dir) {
  const list = habitsByUsualTime().filter((x) => tierOf(x) === tierOf(h));
  const i = list.findIndex((x) => x.id === h.id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await commit(async () => {
    for (let k = 0; k < list.length; k++) if (list[k].sortOrder !== k) await patch('habits', list[k].id, { sortOrder: k });
    if (store.data.settings.habitOrder !== 'manual') { store.data.settings.habitOrder = 'manual'; await setSetting('habitOrder', 'manual'); }
  });
}

/* ---------- Quản lý phiên trong ngày (đề v10 §5.1) ---------- */
function sessionTargetLabel(s) {
  if (s.targetType === 'habit') return store.data.habits.find((h) => h.id === s.targetId)?.name || t('sess.free');
  if (s.targetType === 'rtask') { const [r, id] = String(s.targetId).split('/'); return findRoomTask(r, id).task?.title || t('sess.free'); }
  if (s.targetType === 'task') return taskById(s.targetId)?.title || store.data.tasks.find((x) => x.id === s.targetId)?.title || t('sess.free');
  return t('sess.free');
}
const manualMsOn = (date) => (store.data.idx.sessionsByDate.get(date) || []).filter((s) => s.manual).reduce((a, s) => a + s.focusedMs, 0);

async function sessionsDialog(date) {
  if (!sessionsEditable(date)) return;
  const ss = [...(store.data.idx.sessionsByDate.get(date) || [])].sort((a, b) => a.startedAtUtc - b.startedAtUtc);
  const leftMin = Math.max(0, MANUAL_DAY_CAP_MIN - Math.round(manualMsOn(date) / 60000));
  const opts = [`<option value="none|">${esc(t('sess.free'))}</option>`,
    ...activeHabits().map((h) => `<option value="habit|${h.id}">${esc(h.name)}</option>`),
    ...openTasks().slice(0, 20).map((x) => `<option value="task|${x.id}">${esc(x.title)}</option>`)].join('');
  const res = await ask({
    title: t('sess.title', { day: dayLabel(date) }),
    html: `<ul class="sess-list" data-date="${date}">${ss.length ? ss.map((s) => `<li>
        <span class="sess-time">${s.manual ? `<em class="sess-tag">${t('sess.manualTag')}</em>` : esc(fmtTime(s.startedAtUtc))}</span>
        <span class="sess-what">${esc(sessionTargetLabel(s))}</span>
        <strong>${esc(fmtDur(s.focusedMs))}</strong>
        <button type="button" class="icon-btn" data-act="session-del" data-id="${s.id}" aria-label="${esc(t('sess.del'))}" title="${esc(t('sess.del'))}">${icon.x}</button>
      </li>`).join('') : `<li class="quiet">${t('sess.none')}</li>`}</ul>
      <h3 class="sub-title">${t('sess.addTitle')}</h3>
      ${leftMin > 0 ? `<div class="form-grid">
        <label>${t('sess.minutes')}<input type="number" name="min" min="1" max="${leftMin}" inputmode="numeric" placeholder="25"></label>
        <label>${t('sess.target')}<select name="target">${opts}</select></label>
      </div>` : ''}
      <p class="quiet small">${t('sess.cap', { max: MANUAL_DAY_CAP_MIN, left: leftMin })} ${t('sess.manualNote')}</p>`,
    buttons: leftMin > 0 ? [{ label: t('common.close'), value: null }, { label: t('sess.add'), value: 'add', primary: true }] : [{ label: t('common.close'), value: null, primary: true }],
    returnForm: true,
  });
  if (res?.value !== 'add') return;
  const min = Math.min(leftMin, Math.round(Number(res.form.min?.value) || 0));
  if (min < 1) return;
  const [targetType, targetId] = String(res.form.target.value).split('|');
  const at = date === store.today ? now() : new Date(`${date}T12:00:00`).getTime();
  const rec = {
    id: uuid(), date, startedAtUtc: at - min * 60000, endedAtUtc: at, focusedMs: min * 60000, plannedMs: min * 60000, completed: true,
    targetType, targetId: targetId || null, warmup: false, pauses: [], manual: true, updatedAt: now(), deletedAt: null,
  };
  await commit(() => put('focusSessions', rec));
  await autoTickFrom(rec);
  toast(t('sess.added', { d: fmtDur(rec.focusedMs) }));
}
/** Xoá phiên (đề v10 · P3-8, đã chốt): dấu nếp thời lượng do phiên TỰ đánh mà giờ không còn đủ phút → gỡ.
 *  Dấu người dùng tự bấm (không có cờ auto) không bao giờ bị đụng. Trả về nếp đã gỡ, để toast nói rõ. */
async function autoUntickFrom(rec) {
  const h = durationHabitOf(rec);
  const log = h && logOf(h.id, rec.date);
  if (!log || log.status !== 'done' || !log.auto) return null;
  if (habitFocusMs(h.id, rec.date) >= (h.durationTargetMs || Infinity)) return null;
  await setLog(h.id, rec.date, null);
  await refresh();
  return h;
}
/** Phiên (thật hoặc ghi tay) chạm mục tiêu nếp thời lượng → tự đánh dấu. Dùng chung cho afterFinish và ghi bù. */
function durationHabitOf(rec) {
  let habitId = rec.targetType === 'habit' ? rec.targetId : null;
  if (rec.targetType === 'task') habitId = taskById(rec.targetId)?.linkedHabitId || store.data.tasks.find((x) => x.id === rec.targetId)?.linkedHabitId || null;
  const h = habitId && store.data.habits.find((x) => x.id === habitId && !x.archivedAt);
  return h && h.kind === 'duration' ? h : null;
}
async function autoTickFrom(rec) {
  const h = durationHabitOf(rec);
  if (h && doneLogOf(h.id, rec.date)?.status !== 'done' && habitFocusMs(h.id, rec.date) >= (h.durationTargetMs || Infinity)) {
    // auto: true — chỉ dấu do phiên tự đánh mới được gỡ khi xoá phiên. Bấm tay lại thì setLog không chép cờ này → thành dấu tay.
    await setLog(h.id, rec.date, 'done', { auto: true });
    await refresh();
    toast(t('toast.autoTick', { name: h.name, m: Math.round((h.durationTargetMs || 0) / 60000) }));
  }
}

/* ---------- Tạm gác (đề v10 §3.3): mở từ ⋯ của nếp hoặc Cài đặt. Form ở Kho vẫn là chỗ xem lại / xoá. ---------- */
/** Ô ngày của trình duyệt nhận năm gõ hai chữ số là năm 26 sau Công nguyên → hiểu là 2026. */
const fullYear = (d) => String(d || '').replace(/^00(?=\d\d-)/, '20');
async function pauseDialog(habit) {
  const res = await ask({
    title: habit ? t('pause.titleOne', { name: habit.name }) : t('pause.titleAll'),
    html: `<div class="form-grid">
      <label>${t('vault.from')}<input type="date" name="fromDate" required value="${store.today}"></label>
      <label>${t('vault.to')}<input type="date" name="toDate" required value="${store.today}"></label>
      ${habit ? `<label class="chk"><input type="checkbox" name="all"> ${t('pause.allToo')}</label>` : ''}
      <label class="grow">${t('vault.reason')}<input name="reason" maxlength="80" placeholder="${esc(t('vault.reasonPh'))}"></label>
      <p class="quiet small">${t('vault.pauseNote')}</p>
    </div>`,
    buttons: [{ label: t('common.cancel'), value: null }, { label: t('vault.addPause'), value: 'go', primary: true }],
    returnForm: true,
  });
  if (res?.value !== 'go') return;
  const f = res.form;
  let from = fullYear(f.fromDate.value), to = fullYear(f.toDate.value);
  if (!from || !to) return;
  if (to < from) [from, to] = [to, from];
  const habitId = habit && !f.all?.checked ? habit.id : null;
  await commit(() => put('pauses', { id: uuid(), habitId, fromDate: from, toDate: to, reason: f.reason.value.trim(), deletedAt: null }));
  toast(t('pause.saved'));
}

/* ---------- Chuẩn bị phiên (đề v9.1 §7.2): chọn đối tượng · số phút · nghỉ sau đó ---------- */
async function focusPrep() {
  if (getSession()) { openOverlay(); return; }
  const prep = store.data.settings.focusPrep || {};
  const lastMin = prep.lastMin || presets()[0], lastBreak = prep.lastBreakMin ?? 0;
  const tasks = openTasks().slice(0, 5);
  const durHabits = activeHabits().filter((h) => h.kind === 'duration');
  const chip = (name, value, label, checked, extra = '') => `<label class="chip"><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''} ${extra}><span>${label}</span></label>`;
  const mins = [15, 25, 50];
  const html = `<div class="prep">
    <p class="prep-k">${t('prep.target')}</p>
    <div class="chips">${chip('target', 'free', esc(t('prep.free')), true)}
      ${tasks.map((x) => chip('target', `task:${x.id}`, `${esc(x.title)}${x.plannedMin ? ` · ${esc(fmtDur(x.plannedMin * 60000))}` : ''}`, false, x.plannedMin ? `data-min="${x.plannedMin}"` : '')).join('')}
      ${durHabits.map((h) => chip('target', `habit:${h.id}`, esc(t('prep.habitTag', { name: h.name })), false, `data-min="${Math.round((h.durationTargetMs || 1500000) / 60000)}"`)).join('')}</div>
    <p class="prep-k">${t('prep.min')}</p>
    <div class="chips">${mins.map((m) => chip('min', m, esc(fmtDur(m * 60000)), m === lastMin)).join('')}
      <label class="chip chip-num"><input type="number" name="minCustom" min="${CUSTOM_MIN}" max="${CUSTOM_MAX}" inputmode="numeric" placeholder="${t('add.minPh')}" value="${mins.includes(lastMin) ? '' : lastMin}" aria-label="${t('focus.custom', { min: CUSTOM_MIN, max: CUSTOM_MAX })}"></label></div>
    <p class="prep-k">${t('prep.break')}</p>
    <div class="chips">${[0, 5, 10].map((b) => chip('brk', b, b ? esc(fmtDur(b * 60000)) : esc(t('prep.noBreak')), b === lastBreak)).join('')}</div>
  </div>`;
  const pending = ask({ title: t('prep.title'), html, returnForm: true,
    buttons: [{ label: t('common.cancel'), value: null }, { label: t('prep.start'), value: 'go', primary: true }] });
  // Chọn việc có thời lượng → tự đặt luôn số phút
  const form = document.querySelector('dialog.dialog[open] form');
  form?.addEventListener('change', (e) => {
    const m = e.target.dataset?.min;
    if (e.target.name === 'target' && m) {
      const r = form.querySelector(`input[name="min"][value="${m}"]`);
      if (r) { r.checked = true; form.minCustom.value = ''; } else { form.querySelectorAll('input[name="min"]').forEach((x) => { x.checked = false; }); form.minCustom.value = m; }
    }
    if (e.target.name === 'minCustom' && e.target.value) form.querySelectorAll('input[name="min"]').forEach((x) => { x.checked = false; });
  });
  const r = await pending;
  if (r?.value !== 'go') return;
  const f = r.form;
  const custom = Math.round(Number(f.minCustom.value));
  const plannedMin = custom >= CUSTOM_MIN && custom <= CUSTOM_MAX ? custom : Number(f.min.value) || lastMin;
  const breakMin = Number(f.brk.value) || 0;
  const [kind, id] = String(f.target.value || 'free').split(':');
  // Nhớ số phút và nghỉ — KHÔNG nhớ đối tượng
  store.data.settings.focusPrep = { lastMin: plannedMin, lastBreakMin: breakMin };
  setSetting('focusPrep', store.data.settings.focusPrep);
  if (kind === 'task') { const x = taskById(id); startFocus({ plannedMin, breakMin, targetType: 'task', targetId: id, label: x?.title || '' }); }
  else if (kind === 'habit') { const h = store.data.habits.find((k) => k.id === id); startFocus({ plannedMin, breakMin, targetType: 'habit', targetId: id, label: h?.name || '' }); }
  else startFocus({ plannedMin, breakMin, label: '' });
  render();
}

/** Toast khi vừa gắn việc vào một nếp — một lần cho mỗi nếp: làm luật việc ↔ nếp hiện ra. */
function linkHint(habitId) {
  const key = `mach.linkHint.${habitId}`;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
  const h = store.data.habits.find((x) => x.id === habitId);
  if (h) setTimeout(() => toast(t('link.hint', { name: h.name }), null, 7000), 400);
}

/* ---------- Quản lý nếp (đề v9.1 §5) ---------- */
async function newHabit(tier) {
  const full = tier === 'building' ? buildingHabits().length >= MAX_BUILDING : keepingHabits().length >= MAX_KEEPING;
  if (full) { capNotice(); return; }
  const r = await ask({ title: tier === 'keeping' ? t('cap.addKeeping') : t('vault.newHabit'), html: habitFormHtml(), returnForm: true,
    buttons: [{ label: t('common.save'), value: 'save', primary: true }, { label: t('common.cancel'), value: null }] });
  if (r.value !== 'save' || !r.form.name.value.trim()) return;
  const h = habitFromForm(r.form);
  await commit(async () => {
    await put('habits', { ...h, id: uuid(), tier, startDate: store.today, sortOrder: store.data.habits.length, createdAt: now(), archivedAt: null, deletedAt: null });
    await clearOpenSummaries(store.today);
  });
}
/** Đủ chỗ: câu có lối ra + nút thật (thay câu cụt cũ). */
async function capNotice() {
  const canKeep = keepingHabits().length < MAX_KEEPING;
  const v = await ask({
    body: buildingHabits().length >= MAX_BUILDING ? t('cap.building', { max: MAX_BUILDING }) : t('cap.keepingFull', { max: MAX_KEEPING }),
    buttons: [{ label: t('cap.list'), value: 'list' }, ...(canKeep ? [{ label: t('cap.addKeeping'), value: 'keep', primary: true }] : [{ label: t('common.ok'), value: null, primary: true }])],
  });
  if (v === 'list') { location.hash = '#/vault'; afterNav(() => document.getElementById('vault-habits')?.scrollIntoView({ block: 'start' }), 120); }
  if (v === 'keep') newHabit('keeping');
}
/** Chuyển tầng: không reset chuỗi, không mất lịch sử, không đụng ngày đã khoá sổ (T1). */
async function setTier(h, tier) {
  if (tierOf(h) === tier) return;
  if (tier === 'building' && buildingHabits().length >= MAX_BUILDING) { toast(t('cap.building', { max: MAX_BUILDING }), null, 7000); return; }
  if (tier === 'keeping' && keepingHabits().length >= MAX_KEEPING) { toast(t('cap.keepingFull', { max: MAX_KEEPING })); return; }
  await commit(async () => { await patch('habits', h.id, { tier }); await clearOpenSummaries(store.today); });
  toast(t('tier.moved', { name: h.name, tier: t(tier === 'keeping' ? 'tier.keeping' : 'tier.building') }));
}
/** Xoá hẳn: câu có số thật · tombstone nếp + mọi log của nó · Hoàn tác 8 giây khôi phục đúng các id vừa xoá. */
async function deleteHabit(h) {
  const st = store.streaks.get(h.id);
  const ok = await ask({
    title: t('del.title', { name: h.name }), body: t('del.body', { n: st?.total ?? 0, best: st?.best ?? 0 }),
    buttons: [{ label: t('del.cancel'), value: false, primary: true }, { label: t('del.go'), value: true, danger: true }],
  });
  if (!ok) return;
  const logIds = store.data.logs.filter((l) => l.habitId === h.id).map((l) => l.id);
  await commit(async () => {
    await softDelete('habits', h.id);
    for (const id of logIds) await softDelete('logs', id);
    await clearOpenSummaries(store.today);
  });
  if (store.gridMode === h.id) switchGrid('day', true); // máy tự đổi vì nếp vừa đi, không phải ai bấm tab
  toast(t('del.done', { name: h.name }), {
    label: t('common.undo'),
    run: () => commit(async () => {
      await patch('habits', h.id, { deletedAt: null });
      for (const id of logIds) await patch('logs', id, { deletedAt: null });
      await clearOpenSummaries(store.today);
    }),
  }, 8000);
}

/** Hướng dẫn mở đầu — 4 thẻ (lần đầu; hoặc replay từ Kho / Cài đặt: không ghi cờ, không hỏi lại tên). */
async function startOnboarding({ replay = false } = {}) {
  await runOnboarding({
    replay,
    chooseFile: async () => { await chooseBackupFile(); },
    download: async () => { await downloadCopy(); },
    nickname: store.data.settings.nickname,
    saveNick: async (v) => { store.data.settings.nickname = v; await setSetting('nickname', v); },
    signIn: async () => {
      location.hash = '#/settings';
      await new Promise((r) => { afterNav(r, 120); });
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
  installSyncHooks(); // trước mọi lần ghi của app: ghi lúc khởi động cũng phải được đóng mốc để đồng bộ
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
    roomDays: roomDaySummaries,
    roomFacets: roomFacetSummaries,
    habitNames,
    onRemoteChange: async () => {
      await reload();
      render(); // vẽ lại tại chỗ, không đụng ô đang gõ
      post('changed'); // tab khác của cùng máy đọc lại sổ, không thì nó tính tiếp trên con số cũ
    },
    onOtherAccount: () => ask({ title: t('acc.otherTitle'), body: t('acc.otherBody'), buttons: [
      { label: t('acc.otherSwitch'), value: 'switch', primary: true }, { label: t('acc.otherMerge'), value: 'merge' }, { label: t('common.cancel'), value: null },
    ] }),
    onAuthChange: () => { updateNavRoom(); if (['settings', 'room'].includes(route())) render(); },
    onStatus: () => {
      // Cầu dao vừa đổi trạng thái → gắn/gỡ dải "Chưa đồng bộ được" (không vẽ lại cả màn)
      const br = syncBreakerOpen();
      if (br !== !!document.querySelector('#nudge[data-id="offline"]') && !document.querySelector('dialog[open]')) mountNudge(main, route());
      if (route() === 'settings' && !document.activeElement?.closest?.('form, #gsi-btn') && !document.querySelector('dialog[open]')) render();
    },
  });
  startSync();
  warmAmbient();
  if (isSignedIn()) loadRooms();
  // Hướng dẫn mở đầu: chỉ cho sổ còn trắng. Người đã dùng từ trước → ghi cờ luôn, không làm phiền.
  if (!isOnboarded()) {
    if (!hasUserHistory(store.data)) await startOnboarding();
    else markOnboarded();
  }
  if (route() === 'today') { await showBreaks(); await showMilestoneMoment(); }
  /* Pill: đang chạy → mở overlay; rảnh → chạy ngay với cấu hình lần trước (bấm nhầm thì xoá được ở Quản lý phiên) */
  document.getElementById('focus-pill').addEventListener('click', () => (getSession() ? openOverlay() : actions['focus-start']({ dataset: {} })));
  if (getSession()) refresh();
}

boot();
