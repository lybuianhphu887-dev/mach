// ui/today.js — màn Hôm nay (v6: sổ tay Nhật, lưới mini, cục pin, việc con).
// renderToday() vẽ lần đầu (đổi route). patchToday() cập nhật tại chỗ sau thao tác nóng
// (dữ liệu đã đổi sẵn trên RAM qua store.apply*), để transition chạy và phản hồi < 16ms.
import {
  store, selectedHabit, gridHabit, habitsByUsualTime, activeHabits, logOf, intensityOf, isPeakOfWeeks,
  openTasks, doneTodayTasks, daysPending, focusMsOn, habitFocusMs, totalDays, dayDetail, habitsSettled, isFlexOpen,
  subtasksOf, battery, tierOf, keepingHabits, tasksDoneOn, habitOrderManual,
} from '../store.js';
import { daySummaries, sharedTargets, sharedInfo } from '../daysum.js';
import { addDays, weekStart, dayRole } from '../engine/dates.js';
import { weekProgress } from '../engine/streak.js';
import { renderMini, patchMini, modeTabs, legendHtml } from './grid.js';
import { detailBlockHtml, showDetail } from './detail.js';
import { morph } from './morph.js';
import { nextCardHtml, patchNextCard, recentMilestone, stamp } from './shelf.js';
import { habitIcon, batterySvg } from './icons.js';
import { mascot } from './mascot.js';
import { memberRow } from './room.js';
import { assignedForToday } from '../roomtasks.js';
import { esc, fmtDay, icon, minutes, fmtDur } from './util.js';
import { t, getLocale } from '../i18n.js';
import { flip, embers, press, ripple } from './fx.js';
import { play } from '../sound.js';
import { PLAN_PRESETS, PLAN_MAX, WARMUP_MIN, CUSTOM_MIN, CUSTOM_MAX, PEAK_LOOKBACK_DAYS, GRID_WEEKS, TASK_DISPLAY_CAP, PENDING_DOT_DAYS, PENDING_ASK_DAYS, NOTE_MAX, DAY_BOUNDARY_HOUR, BACKFILL_DAYS } from '../constants.js';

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
  planned: null,        // thời lượng việc (phút) — đề v9.1 §6.1
  link: null,           // id nếp gắn với việc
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
/** Hai cột từ 1024px (khớp style.css). Một cột: nếp → việc · tập trung → lưới → ghi chú — thứ cần bấm đứng trước, thứ để ngắm đứng sau (1.15).
 *  Lưới đổi CHỖ TRONG DOM chứ không đổi bằng CSS order: thứ tự đọc và thứ tự Tab luôn trùng thứ tự nhìn. app.js vẽ lại khi vượt mốc này. */
export const twoCols = matchMedia('(min-width: 1024px)');
function gridHtml() {
  const gh = gridHabit();
  return `<div class="grid-host">
        <div id="mtabs-host">${modeTabs(activeHabits())}</div>
        <div class="mini-wrap" id="mini-wrap">${miniHtml(gh)}</div>
        <div class="legend-bar" id="legend-bar">${legendHtml(gh)}</div>
        ${detailBlockHtml()}
      </div>`;
}
export function renderToday(settings) {
  const wide = twoCols.matches;
  return `<div class="today">
    <section class="a-strip">${stripHtml()}</section>
    <section class="a-left">
      <h2 class="sec-title">${t('today.habitsTitle')}</h2>
      <div id="habits-area">${habitsBlock()}</div>
      ${wide ? gridHtml() : ''}
      <div class="flash" id="flash">${flashHtml()}</div>
    </section>
    <div class="a-rcol">
      <section class="a-right" id="out">${output(settings)}</section>
      ${wide ? '' : `<div class="a-grid card">${gridHtml()}</div>`}
      <section class="a-close card" aria-label="${t('note.aria')}">${noteArea()}</section>
    </div>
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

/** Đề v10 §5.2: hôm qua còn trong cửa sổ điền bù và chưa tròn nếp → trả ngày; không thì null.
 *  Chỉ ghim (pinDay), không tạo chế độ "đang ở hôm qua". */
function yesterdayOpen() {
  const y = addDays(store.today, -1);
  if (BACKFILL_DAYS < 1) return null;
  const left = activeHabits().some((h) => {
    const st = store.streaks.get(h.id)?.days[y]?.status;
    if (!st || ['before', 'rest', 'flex', 'paused', 'done', 'mini', 'patched'].includes(st)) return false;
    return h.schedule?.type !== 'timesPerWeek';
  });
  return left ? y : null;
}

const yBtn = (y) => `<button type="button" class="link-btn y-btn" data-act="pin-yesterday" data-date="${y}">${t('strip.yesterday')}</button>`;

function stripHtml() {
  const total = totalDays();
  const y = yesterdayOpen();
  const date = `<div class="strip-date-row"><p class="strip-date">${esc(pageDate(store.today))}</p>${y ? yBtn(y) : ''}</div>`;
  if (total === 0) return `<div class="strip invite" id="strip" data-mode="invite">${date}<p class="lead">${t('strip.invite')}</p></div>`;
  // v7 · tinh gọn: chỉ ngày (Lora) · Tổng ngày · 3 chấm cường độ. Chuỗi / ngày đệm sống ở dòng chi tiết dưới lưới.
  return `<div class="strip" id="strip" data-mode="full">
    ${date}
    <div class="strip-total"><p class="cell-k">${t('strip.total')}</p>${roll(total, 's-total')}</div>
    <div class="strip-day"><p class="cell-k">${t('strip.today')}</p>${dayIndicator()}</div>
  </div>`;
}

function dayIndicator() {
  const band = intensityOf(store.today).band;
  // Chỉ báo bậc ĐANG đạt — không bao giờ hiện khoảng cách tới Ngày Đỉnh
  return `<span class="dots" id="s-dots" aria-hidden="true">${[1, 2, 3].map((b) => `<i class="b${b} ${b <= band ? 'on' : ''}"></i>`).join('')}</span><span class="lbl ${band === 3 ? 'peak' : ''}" id="s-lbl">${t('band.' + band)}</span>`;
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
  const peak = isPeakOfWeeks() ? `<p>${t('today.peak', { n: Math.round(PEAK_LOOKBACK_DAYS / 7) })}</p>` : '';
  return ms + peak;
}

/* ---------- Thói quen ---------- */
function habitsBlock() {
  const hs = activeHabits();
  if (!hs.length) {
    return `<div class="empty">
      <p class="slogan">${t('app.slogan')}</p>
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
      <p class="serif">${t('habits.allDone')}</p>${dayStamp()}${mascot('glow', { iconKey: (gridHabit() || activeHabits()[0])?.iconKey, cls: 'mc-sm' })}
      <div class="names" id="collapsed-names" aria-label="${t('habits.names')}">${namesHtml()}</div>
      <div><button type="button" class="text-btn" data-act="habits-reopen">${t('habits.reopen')}</button></div>
    </div>
    <ul class="habit-rows">${buildingOrdered().map(habitRow).join('')}</ul>
    ${habitOrderManual() ? `<p class="order-note quiet small">${t('order.manual')} <button type="button" class="link-btn" data-act="order-auto">${t('order.backAuto')}</button></p>` : ''}
    ${keepingBlock()}
    <a class="manage-link" href="#/vault">${icon.plus}${t('habits.manage')}</a>
  </div>`;
}

/* Con dấu Tròn nếp do chính tay người dùng đóng (1.18): chưa đóng thì một con dấu gỗ lơ lửng chờ sẵn trên khung mờ.
   Chỉ là nghi thức, nhớ theo từng máy: không đóng cũng không mất gì, ngày vẫn tròn. */
const STAMP_KEY = 'mach.stamped';
const stampedToday = () => { try { return localStorage.getItem(STAMP_KEY) === store.today; } catch { return true; } };
const SEAL = '<svg class="seal" viewBox="0 0 40 52" aria-hidden="true"><path class="sl-wood" d="M20 2c6 0 9 4 9 9 0 5-4 8-4 13 0 4 3 5 6 6v6H9v-6c3-1 6-2 6-6 0-5-4-8-4-13 0-5 3-9 9-9z"/><path class="sl-band" d="M6 36h28v7H6z"/><path class="sl-face" d="M8 43h24v4H8z"/></svg>';
const dayStamp = () => (stampedToday() ? stamp(t('stamp.allDone')) : `<button type="button" class="stamp-slot" data-act="stamp-day" aria-label="${t('stamp.press')}" title="${t('stamp.press')}">${stamp(t('stamp.allDone'))}${SEAL}</button>`);
export function stampDay(slot) {
  if (slot.dataset.busy) return;
  slot.dataset.busy = '1';
  const by = slot.matches(':focus-visible');
  press(slot.querySelector('.seal'), document.querySelector('.a-left'), () => {
    try { localStorage.setItem(STAMP_KEY, store.today); } catch { /* bỏ qua */ }
    play('slam');
    navigator.vibrate?.(30);
    embers(slot, 14);
    if (by) document.querySelector('[data-act="habits-reopen"]')?.focus();
    slot.outerHTML = stamp(t('stamp.allDone')).replace('class="stamp"', 'class="stamp inked"');
  });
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
      <input class="note-input" id="note-${store.today}" data-edit="note" data-date="${store.today}" maxlength="${NOTE_MAX}" value="${esc(note)}"
        placeholder="${t('note.placeholder')}" aria-label="${t('note.aria')}" autocomplete="off">
      <span class="saved-hint" id="saved-hint" aria-live="polite">${t('note.saved')}</span>
    </div>
    ${lockAvailable() && !ui.lockOpen ? `<button type="button" class="text-btn lock-day" data-act="lock-day">${t('lock.cta')}</button>` : ''}
    ${note && store.data.notes.get(store.today)?.locked && !ui.lockOpen ? `<p class="locked-mark">${stamp(t('stamp.locked', { n: totalDays() }))}</p>` : ''}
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
  if (!area) return;
  if (!area.contains(document.activeElement)) { area.outerHTML = noteArea(); return; }
  // Ô đang focus (Enter / change trước blur): không vẽ lại ô nhập, chỉ cập nhật con dấu D4 và tóm tắt khoá sổ
  const n = store.data.notes.get(store.today);
  const box = area.querySelector('.note-input'), saved = n?.text || '';
  box.defaultValue = saved; // chữ vừa lưu là mốc mới: chưa gõ thêm thì ô này không còn "đang sửa dở"
  if (box.value.trim() !== saved) box.value = saved; // chỉ khác dấu cách ở đầu cuối thì để yên: người ta còn gõ tiếp, gán lại là dính chữ và nhảy con trỏ
  if (!ui.lockOpen) area.querySelector('.lock-summary')?.remove();
  area.querySelector('.locked-mark')?.remove();
  if (n?.text && n.locked) area.insertAdjacentHTML('beforeend', `<p class="locked-mark">${stamp(t('stamp.locked', { n: totalDays() }))}</p>`);
}
/** "Đã lưu" mờ dần 1.2s ở góc ô ghi chú. */
export function flashSaved(scope = document) {
  const el = scope.querySelector('.saved-hint') || document.getElementById('saved-hint');
  if (!el) return;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  // Gỡ bằng hẹn giờ, không bằng animationend: khi Giảm chuyển động không có animation nào để kết thúc
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1200);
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
  if (h.kind === 'duration' && h.durationTargetMs) {
    const got = minutes(habitFocusMs(h.id, store.today)), goal = minutes(h.durationTargetMs);
    parts.push(got ? t('habit.durationProgress', { got, goal }) : t('habit.duration', { goal }));
  }
  const selected = store.gridMode === h.id;
  const cls = `habit-row s-${status} ${role === 'rest' || role === 'paused' ? 'resting' : ''} ${selected ? 'selected' : ''} ${isFlexOpen(h) ? 'flex-open' : ''}`;
  const label = status === 'done' ? t('habit.done') : status === 'mini' ? t('habit.mini') : t('habit.notDone');
  return { status, parts, cls, selected, label, count: log?.count || 0 };
}

/** Dòng meta. Nếp đếm số: bộ đếm nằm NGAY trong dòng meta, cạnh con số tiến độ (đề v9.1 §3.7·2) —
 *  để cụm nút bên phải luôn bằng nhau ở mọi dòng. Trả HTML đã escape. */
function metaHtml(h, r) {
  const parts = r.parts.map(esc);
  if (h.kind === 'counter' && h.countTarget) {
    const prog = esc(t('counter.progress', { n: r.count, target: h.countTarget, unit: h.countUnit || '' }));
    parts.unshift(`<span class="cnt"><button type="button" class="cnt-btn" data-act="count" data-id="${h.id}" data-d="-1" aria-label="${t('counter.minus')}" ${r.count > 0 ? '' : 'disabled'}>${icon.minus}</button>`
      + `<span class="cnt-n">${prog}</span><button type="button" class="cnt-btn" data-act="count" data-id="${h.id}" data-d="1" aria-label="${t('counter.plus')}">${icon.plus}</button></span>`);
  }
  const own = parts.join(' · ');
  // Màn hẹp: định nghĩa bản nhẹ nằm ngay trong nút Giữ nhịp (habitRow), không nói hai lần — CSS ẩn .m-def, dấu chấm giữa ẩn theo
  return (own ? `<span>${own}</span>` : '') + (h.miniLabel ? `<span class="m-def">${own ? ' · ' : ''}${esc(t('habit.miniIs', { def: h.miniLabel }))}</span>` : '') + filterTag();
}
/** "đang lọc lưới" của dòng đang chọn (CSS chỉ cho hiện ở .selected). Hai cột: lưới ngay bên dưới → một nhãn trong dòng meta (để trong tên thì tên dài là nhãn bị cắt).
 *  Một cột: lưới ở tận dưới phần việc → nút đưa tới đó, đứng dòng CUỐI của nếp: chọn nếp nào thì các nút của nếp đó vẫn nằm yên dưới ngón tay. */
const filterTag = () => `<span class="filter-tag">${t('habit.filtering')}</span>`;
const toGrid = () => `<button type="button" class="link-btn to-grid" data-act="goto-grid">${t('habit.filtering')}</button>`;
const miniTitle = (h) => (h.miniLabel ? t('habit.miniTitle', { def: h.miniLabel }) : t('habit.miniFallback'));

function habitRow(h) {
  const r = rowState(h);
  return `<li class="${r.cls}" data-hid="${h.id}" data-act="select-habit" data-id="${h.id}" ${r.selected ? 'aria-current="true"' : ''}>
    <button type="button" class="check" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${r.status !== 'none'}" aria-label="${esc(h.name)}: ${esc(r.label)}">
      <svg viewBox="0 0 28 28" aria-hidden="true">
        <circle class="c-ring" cx="14" cy="14" r="12"/>
        <path class="c-half" d="M14 2a12 12 0 0 0 0 24z"/>
        <circle class="c-fill" cx="14" cy="14" r="12"/>
        <path class="c-tick" d="M8.5 14.5l3.5 3.5 7.5-8"/>
      </svg>
    </button>
    <div class="habit-main"><span class="name">${habitIcon(h.iconKey)}${esc(h.name)}</span><span class="meta">${metaHtml(h, r)}</span></div>
    <div class="row-ctl">
      <button type="button" class="mini-btn ${r.status === 'mini' ? 'on' : ''}" data-act="habit-mini" data-id="${h.id}" aria-pressed="${r.status === 'mini'}"
        title="${esc(miniTitle(h))}" aria-label="${esc(miniTitle(h))}">${icon.half}<span>${t('habit.miniBtn')}${h.miniLabel ? `<span class="m-in">: ${esc(h.miniLabel)}</span>` : ''}</span></button>
      ${h.kind === 'duration'
        ? `<button type="button" class="ghost-btn focus-cell" data-act="focus-habit" data-id="${h.id}" aria-label="${t('focus.forHabit')} · ${esc(fmtDur(h.durationTargetMs || 1500000))}" title="${esc(fmtDur(h.durationTargetMs || 1500000))}">${icon.play}</button>`
        : '<span class="focus-cell" aria-hidden="true"></span>'}
      <button type="button" class="icon-btn more-btn" data-act="habit-menu" data-id="${h.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('habit.menu', { name: h.name }))}">${icon.more}</button>
    </div>
    ${toGrid()}
  </li>`;
}

/** Khu Đang giữ: gọn, vẫn đánh dấu được, vẫn có chuỗi — nhưng không chiếm sức chú ý. */
function keepingBlock() {
  const ks = keepingHabits();
  if (!ks.length) return '';
  return `<div class="keeping" id="keeping-block"><p class="keeping-title">${t('tier.keeping')}</p>
    <ul class="keep-rows">${ks.map(keepRow).join('')}</ul></div>`;
}
function keepRow(h) {
  const r = rowState(h);
  const st = store.streaks.get(h.id);
  return `<li class="keep-row s-${r.status} ${r.selected ? 'selected' : ''}" data-hid="${h.id}" data-act="select-habit" data-id="${h.id}">
    <button type="button" class="check sm" data-act="habit-toggle" data-id="${h.id}" aria-pressed="${r.status !== 'none'}" aria-label="${esc(h.name)}: ${esc(r.label)}">
      <svg viewBox="0 0 28 28" aria-hidden="true"><circle class="c-ring" cx="14" cy="14" r="12"/><path class="c-half" d="M14 2a12 12 0 0 0 0 24z"/><circle class="c-fill" cx="14" cy="14" r="12"/><path class="c-tick" d="M8.5 14.5l3.5 3.5 7.5-8"/></svg>
    </button>
    <span class="name">${habitIcon(h.iconKey)}${esc(h.name)}</span>
    <span class="meta"><span class="run">${esc(t('keeping.streak', { n: st?.current ?? 0 }))}</span></span>
    <button type="button" class="icon-btn more-btn" data-act="habit-menu" data-id="${h.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('habit.menu', { name: h.name }))}">${icon.more}</button>
    ${toGrid()}
  </li>`;
}

/* ---------- Cột phải: Việc hôm nay · Tập trung · Thẻ mốc ---------- */
function batteryHtml() {
  const b = battery();
  const peak = intensityOf(store.today).band === 3;
  const txt = b.pct == null
    ? `<span class="b-pct">—</span><span class="b-sub">· ${t('battery.ready')}</span>`
    : `<span class="b-pct">${roll(Math.round(b.pct * 100), 'b-num')}%</span><span class="b-sub">· ${b.pct >= 1 ? t('battery.full') : t('battery.count', { done: b.done, total: b.total })}</span>`;
  // Con dấu Ngày Đỉnh: cộp ĐÚNG MỘT nơi — trên cục pin, sau khi đã xảy ra. Pin đầy ngày thường: không dấu.
  return `<div class="battery ${b.pct == null ? 'idle' : ''}" id="battery" role="img" aria-label="${esc(b.pct == null ? t('battery.ready') : t('battery.aria', { pct: Math.round(b.pct * 100), done: b.done, total: b.total }))}">
    ${batterySvg(barsOf(b.pct))}
    <span class="b-txt" id="b-txt">${txt}</span>
    <span id="b-stamp">${peak ? stamp(t('stamp.peak')) : ''}</span>
  </div>`;
}
/** Ba vạch: 0 khi chưa xong gì; đầy khi xong hết. */
const barsOf = (pct) => (pct == null || pct <= 0 ? 0 : pct >= 1 ? 3 : Math.max(1, Math.ceil(pct * 3 - 0.0001)));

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
    ${!open.length && !done.length && !assignedForToday(store.today).groups.length ? `<div class="empty-tasks">${mascot('idle')}<p class="empty-note">${t('today.noTasks')}</p></div>` : ''}
    ${rest > 0 ? `<p class="more"><a href="#/vault">${t('today.moreTasks', { n: rest })}</a></p>` : ''}
    ${done.length >= 3 ? `<button type="button" class="text-btn done-toggle" data-act="toggle-done">${ui.hideDone ? t('done.show', { n: done.length }) : t('done.hide', { n: done.length })}</button>` : ''}
    <form class="quick-add" data-form="add-task" autocomplete="off">
      <div class="qa-row"><input name="title" maxlength="200" placeholder="${t('today.addTask')}" aria-label="${t('today.addTask')}"><button type="submit" class="qa-send" aria-label="${t('add.submit')}" title="${t('add.submit')}">${icon.enter}</button></div>
      <div class="due-chips ${ui.due !== 'today' ? 'keep' : ''}" role="radiogroup" aria-label="${t('add.when')}">
        <button type="button" role="radio" class="${ui.due === 'today' ? 'on' : ''}" aria-checked="${ui.due === 'today'}" data-act="due" data-v="today">${t('add.today')}</button>
        <button type="button" role="radio" class="${ui.due === 'tomorrow' ? 'on' : ''}" aria-checked="${ui.due === 'tomorrow'}" data-act="due" data-v="tomorrow">${t('add.tomorrow')}</button>
        <button type="button" role="radio" class="${ui.due === 'pick' ? 'on' : ''}" aria-checked="${ui.due === 'pick'}" data-act="due" data-v="pick">${t('add.pick')}</button>
        ${ui.due === 'pick' ? `<input type="date" name="due" min="${tomorrow}" value="${ui.dueDate || tomorrow}" aria-label="${t('add.pick')}">` : ''}
      </div>
      ${addChips()}
    </form>
    ${assignedBlock()}
    <hr class="out-rule">
    <h2 class="sec-title">${t('focus.title')}</h2>
    <div class="focus-start">
      ${(() => { const prep = settings.focusPrep || {}; const m = prep.lastMin || presets[0];
        return `<div class="split" role="group" aria-label="${t('focus.title')}">
        <button type="button" class="split-main" data-act="focus-start" data-min="${m}">${icon.playLg}<span>${t('focus.start')} · ${esc(fmtDur(m * 60000))}</span></button>
        <span class="split-sep" aria-hidden="true"></span>
        <button type="button" class="split-more" data-act="focus-prep" aria-haspopup="dialog" aria-label="${t('prep.title')}" title="${t('prep.title')}">${icon.chevronDownLg}</button>
      </div>`; })()}
      <button type="button" class="link-btn" data-act="focus-try">${t('focus.try2', { n: WARMUP_MIN })}</button>
    </div>
    ${weekBlock()}
    <div id="next-host">${nextCardHtml(gridHabit())}</div>`;
}

/** Đề v11 Đợt 6 · v12 §7.3: việc chủ phòng giao — nhóm riêng dưới việc của mình, nhãn phòng, đường kẻ chia. Trần riêng 5 dòng. */
function assignedBlock() {
  const { groups, more } = assignedForToday(store.today);
  if (!groups.length) return '';
  return `<section class="rt-today" id="rt-today" aria-label="${esc(t('rt.today'))}">
    ${groups.map((g) => `<p class="rt-room">${icon.corner}<span>${esc(t('rt.fromRoom', { name: g.room.name }))}</span></p>
      <ul class="tasks rt-list">${g.tasks.map((x) => memberRow(g.room, x, g.room.tasks)).join('')}</ul>`).join('')}
    ${more > 0 ? `<p class="more"><a href="#/room">${t('rt.more', { n: more })}</a></p>` : ''}
  </section>`;
}

/** Khối thứ ba của cột phải (đề v9.1 §3.4): TUẦN NÀY · Tập trung · Tròn nếp · Việc xong — nội dung thật, lấp khoảng rỗng. */
function weekBlock() {
  const from = weekStart(store.today);
  const kept = new Set(daySummaries().days.filter((d) => d.tron).map((d) => d.date));
  let ms = 0, tasks = 0, keptDays = 0, n = 0;
  for (let k = from; k <= store.today; k = addDays(k, 1)) {
    n++;
    ms += focusMsOn(k);
    tasks += tasksDoneOn(k).length;
    if (kept.has(k)) keptDays++;
  }
  const tile = (label, value) => `<div class="stat"><p class="stat-k">${label}</p><p class="stat-v">${value}</p></div>`;
  return `<section class="week-block" id="week-block"><h2 class="sec-title">${t('week.title')}</h2>
    <div class="stats three">${tile(t('stat.focus'), esc(fmtDur(ms)))}${tile(t('week.kept'), `${keptDays}/${n}`)}${tile(t('stat.tasks'), String(tasks))}</div></section>`;
}

/** Chip thời lượng + gắn nếp (mở khi focus, như chip hẹn ngày). Nhập nhanh vẫn một dòng. */
export function addChips() {
  const linked = ui.link && activeHabits().find((h) => h.id === ui.link);
  const plan = (v) => `<button type="button" role="radio" class="${ui.planned === v ? 'on' : ''}" aria-checked="${ui.planned === v}" data-act="plan" data-v="${v ?? ''}">${v ? esc(fmtDur(v * 60000)) : '—'}</button>`;
  const targets = sharedTargets();
  const sh = ui.shared && targets.find((x) => x.roomId === ui.shared.roomId && x.goalIdx === ui.shared.goalIdx && x.facetIdx === ui.shared.facetIdx);
  return `<div class="add-chips ${ui.planned || ui.link || sh ? 'keep' : ''}" id="add-chips">
    <span class="chip-group" role="radiogroup" aria-label="${t('add.duration')}">${icon.clock}${plan(null)}${PLAN_PRESETS.map(plan).join('')}
      <input type="number" name="planned" min="1" max="${PLAN_MAX}" inputmode="numeric" placeholder="${t('add.minPh')}" aria-label="${t('add.durationCustom', { max: PLAN_MAX })}" value="${ui.planned && !PLAN_PRESETS.includes(ui.planned) ? ui.planned : ''}"></span>
    ${activeHabits().length ? `<button type="button" class="link-chip ${linked ? 'on' : ''}" data-act="add-link" aria-haspopup="menu" aria-expanded="false">${icon.corner}<span>${linked ? esc(linked.name) : t('add.link')}</span>${icon.chevronDown}</button>` : ''}
    ${targets.length ? `<button type="button" class="link-chip shared-chip ${sh ? 'on' : ''}" data-act="add-shared" aria-haspopup="menu" aria-expanded="false"><span class="sh-mark" aria-hidden="true">⌾</span><span>${sh ? esc(sh.facet) : t('add.shared')}</span>${icon.chevronDown}</button>` : ''}
  </div>`;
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
      ${task.plannedMin ? `<span class="plan-tag">${esc(fmtDur(task.plannedMin * 60000))}</span>` : ''}
      ${linkBadge(task)}${sharedBadge(task)}
      ${pending >= PENDING_DOT_DAYS ? `<span class="pending">${t('task.pending', { n: pending })}</span>` : ''}
      <span class="ready" ${sm.ready ? '' : 'hidden'}>${t('sub.ready')}</span>
      ${sm.total ? `<button type="button" class="sub-toggle" data-act="sub-toggle" data-id="${task.id}" aria-expanded="${open}" aria-label="${t('sub.toggle')}">${sm.n}/${sm.total}</button>` : ''}
      <span class="row-tools">
        ${!sm.total && !done ? `<button type="button" class="icon-btn" data-act="sub-toggle" data-id="${task.id}" aria-label="${t('sub.add')}">${icon.plus}${t('sub.add')}</button>` : ''}
        ${!done ? `<button type="button" class="icon-btn" data-act="task-up" data-id="${task.id}" aria-label="${t('vault.up')}">${icon.up}</button>
        <button type="button" class="icon-btn" data-act="task-down" data-id="${task.id}" aria-label="${t('vault.down')}">${icon.down}</button>` : ''}
        <button type="button" class="icon-btn" data-act="task-rename" data-id="${task.id}" aria-label="${t('task.edit')}">${icon.pencil}</button>
        ${!done ? `<button type="button" class="icon-btn" data-act="focus-task" data-id="${task.id}" aria-label="${t('focus.forTask')}">${icon.play}</button>` : ''}
        <button type="button" class="icon-btn" data-act="task-delete" data-id="${task.id}" aria-label="${t('task.delete')}">${icon.x}</button>
      </span>
    </div>
    ${askNow ? `<div class="task-ask"><p>${t('task.ask7', { n: pending })}</p>
      <div class="ask-btns"><button type="button" data-act="task-keep" data-id="${task.id}">${t('task.doToday')}</button>
      <button type="button" data-act="task-drop" data-id="${task.id}">${t('task.drop')}</button></div></div>` : ''}
    ${done ? '' : `<div class="subs ${open ? 'open' : ''}"><div class="subs-in">
      <ul class="sub-list">${sm.subs.map(subRow).join('')}</ul>
      <form class="sub-add" data-form="add-sub" data-pid="${task.id}" autocomplete="off"><input name="title" maxlength="200" placeholder="${t('sub.placeholder')}" aria-label="${t('sub.placeholder')}"><input class="sub-plan" type="number" name="planned" min="1" max="${PLAN_MAX}" inputmode="numeric" placeholder="${t('add.minPh')}" aria-label="${t('add.durationCustom', { max: PLAN_MAX })}"><button type="submit" class="qa-send" aria-label="${t('add.submit')}" title="${t('add.submit')}">${icon.enter}</button></form>
    </div></div>`}
  </li>`;
}

/** Đề v13 §2.3: nhãn nguồn của việc chung — suy ra từ roomRef, không lưu. Phòng đã rời → không nhãn. */
function sharedBadge(task) {
  const s = task.roomRef && sharedInfo(task.roomRef);
  return s ? `<span class="shared-badge">${esc(t('task.shared', { room: s.roomName, facet: s.facet || s.goal }))}</span>` : '';
}

/** Nhãn gắn nếp — mực nhạt, không màu; bấm → nhảy tới dòng nếp. */
function linkBadge(task) {
  const h = task.linkedHabitId && store.data.habits.find((k) => k.id === task.linkedHabitId);
  return h ? `<button type="button" class="link-badge" data-act="goto-habit" data-id="${h.id}" title="${esc(t('link.hintShort'))}">${icon.corner}${esc(h.name)}</button>` : '';
}

function subRow(x) {
  return `<li class="sub ${x.completedAt ? 'done' : ''}" data-sid="${x.id}">
    <button type="button" class="tcheck" data-act="task-toggle" data-id="${x.id}" aria-pressed="${!!x.completedAt}" aria-label="${esc(x.title)}"><svg viewBox="0 0 18 18" aria-hidden="true"><path class="t-tick" d="M4.5 9.5l3 3 6-6.5"/></svg></button>
    <span class="ttitle">${esc(x.title)}</span>
    ${x.plannedMin ? `<span class="plan-tag">${esc(fmtDur(x.plannedMin * 60000))}</span>` : ''}
    ${x.completedAt ? '' : `<button type="button" class="icon-btn" data-act="focus-task" data-id="${x.id}" aria-label="${t('focus.forTask')}">${icon.play}</button>`}
    <button type="button" class="icon-btn" data-act="task-delete" data-id="${x.id}" aria-label="${t('task.delete')}">${icon.x}</button>
  </li>`;
}

/* ================= Cập nhật tại chỗ ================= */
function patchStrip() {
  const el = document.getElementById('strip');
  if (!el) return;
  const wantMode = totalDays() === 0 ? 'invite' : 'full';
  if (el.dataset.mode !== wantMode) { el.outerHTML = stripHtml(); return; }
  // Nút ← Hôm qua: điền bù xong hôm qua → nút tự rút (không có việc thì không hiện)
  const y = yesterdayOpen(), yb = el.querySelector('.y-btn');
  if (!y && yb) yb.remove();
  else if (y && !yb) el.querySelector('.strip-date-row')?.insertAdjacentHTML('beforeend', yBtn(y));
  if (wantMode === 'invite') return;
  setRoll(document.getElementById('s-total'), totalDays());
  const band = intensityOf(store.today).band;
  document.querySelectorAll('#s-dots i').forEach((d, i) => { const on = i + 1 <= band; if (on && !d.classList.contains('on')) pop(d); d.classList.toggle('on', on); });
  const lbl = document.getElementById('s-lbl');
  lbl.textContent = t('band.' + band);
  lbl.classList.toggle('peak', band === 3);
}

/** Thứ tự DOM = thứ tự nhìn (không dùng CSS order: Tab phải đi tuần tự): chưa xong trước, xong / làm gọn sau. */
const settledHabit = (h) => { const l = logOf(h.id, store.today); return l?.status === 'done' || l?.status === 'mini'; };
function buildingOrdered() {
  const hs = habitsByUsualTime().filter((h) => tierOf(h) === 'building');
  return [...hs].sort((a, b) => Number(settledHabit(a)) - Number(settledHabit(b)));
}
/** Xếp lại các <li> theo đúng thứ tự mong muốn, giữ nguyên node (và focus bàn phím). */
function reorderChildren(list, nodes) {
  const had = document.activeElement;
  if (!nodes.some((li, i) => li && list.children[i] !== li)) return;
  // Đợi 140ms cho nét bút đánh dấu xong rồi dòng mới trượt xuống nhóm đã xong
  flip(list, ':scope > li', () => nodes.forEach((li, i) => { if (li && list.children[i] !== li) list.insertBefore(li, list.children[i] || null); }), { delay: 140 });
  if (had && had !== document.activeElement && list.contains(had)) had.focus({ preventScroll: true });
}

const pop = (el) => { if (!el) return; el.classList.remove('pop'); void el.getBoundingClientRect(); el.classList.add('pop'); };

export function patchHabits(immediate = false) {
  const block = document.getElementById('habits-block');
  if (!block) return;
  for (const h of activeHabits()) {
    const li = block.querySelector(`li[data-hid="${h.id}"]`);
    if (!li) continue;
    const r = rowState(h);
    if (li.classList.contains('keep-row')) {
      li.className = `keep-row s-${r.status} ${r.selected ? 'selected' : ''}`;
      const b = li.querySelector('.check');
      b.setAttribute('aria-pressed', String(r.status !== 'none')); b.setAttribute('aria-label', `${h.name}: ${r.label}`); // esc-ok: setAttribute
      li.querySelector('.meta .run').textContent = t('keeping.streak', { n: store.streaks.get(h.id)?.current ?? 0 });
      continue;
    }
    const wasDone = li.classList.contains('s-done');
    if (li.className !== r.cls) li.className = r.cls;
    if (!wasDone && r.status === 'done') pop(li.querySelector('.check svg'));
    if (r.selected) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    const btn = li.querySelector('.check');
    btn.setAttribute('aria-pressed', String(r.status !== 'none'));
    btn.setAttribute('aria-label', `${h.name}: ${r.label}`); // esc-ok: setAttribute
    const meta = li.querySelector('.meta');
    if (meta.contains(document.activeElement)) { // giữ focus trên nút đếm: chỉ đổi con số
      const n = meta.querySelector('.cnt-n');
      if (n) n.textContent = t('counter.progress', { n: r.count, target: h.countTarget, unit: h.countUnit || '' });
      const minus = meta.querySelector('.cnt-btn[data-d="-1"]'); if (minus) minus.disabled = !(r.count > 0);
    } else meta.innerHTML = metaHtml(h, r);
    const mini = li.querySelector('.mini-btn');
    mini.classList.toggle('on', r.status === 'mini');
    mini.setAttribute('aria-pressed', String(r.status === 'mini'));
  }
  const rows = block.querySelector('.habit-rows');
  if (rows) reorderChildren(rows, buildingOrdered().map((h) => rows.querySelector(`:scope > li[data-hid="${h.id}"]`)).filter(Boolean));
  const names = document.getElementById('collapsed-names');
  if (names) names.innerHTML = namesHtml();
  clearTimeout(collapseTimer);
  if (!wantCollapsed()) block.classList.remove('collapsed');
  else if (!block.classList.contains('collapsed')) {
    const collapse = () => {
      if (!wantCollapsed()) return;
      block.classList.add('collapsed');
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
  el.querySelectorAll('.b-bar').forEach((s, i) => { s.style.opacity = i < barsOf(b.pct) ? 1 : 0; });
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
  // Việc vừa xong xuống đầu nhóm đã xong; vừa bỏ xong thì lên cuối nhóm chưa xong (DOM = thứ tự nhìn)
  const firstDone = [...list.querySelectorAll(':scope > .task.done')].find((k) => k !== li) || null;
  if (li.nextElementSibling !== firstDone || (!done && li.previousElementSibling?.classList.contains('done'))) {
    const had = document.activeElement;
    flip(list, ':scope > li', () => list.insertBefore(li, firstDone), { delay: 200 });
    if (had && had !== document.activeElement && li.contains(had)) had.focus({ preventScroll: true });
  }
  li.querySelector('.trow > .tcheck').setAttribute('aria-pressed', String(done));
  if (done) { pop(li.querySelector('.trow > .tcheck')); li.querySelector('.task-ask')?.remove(); toggleExpand(x.id, false); }
}

export function rerenderOut() {
  const out = document.getElementById('out');
  if (!out) return;
  flip(out, '#tasks > li, .rt-list > li', () => morph(out, output(store.data.settings)));
}

/** Đổi chế độ lưới: chỉ vẽ lại lưới + chú giải + tab (không đụng cột phải trừ thẻ mốc). */
export function patchGridMode() {
  const gh = gridHabit();
  const wrap = document.getElementById('mini-wrap');
  if (wrap) { wrap.innerHTML = miniHtml(gh); wrap.classList.add('wash'); setTimeout(() => wrap.classList.remove('wash'), 500); }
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
  const cell = document.querySelector('.grid-host .mini rect.today'), was = cell?.getAttribute('class');
  patchMini(document.querySelector('.grid-host svg.mini'), gh);
  if (cell && cell.getAttribute('class') !== was) { pop(cell); ripple(cell, 3); } // ô hôm nay vừa đổi màu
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
    const cell = document.querySelector('.grid-host .mini rect.today');
    pop(cell);
    embers(cell, 22);
    ripple(cell, 14, 0.5);
    play('glow');
    navigator.vibrate?.([12, 60, 12]);
  }
  lastBand = band;
}
