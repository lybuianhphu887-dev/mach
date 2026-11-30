// Mạch — focus.js: Pomodoro dựa trên timestamp.
// KHÔNG BAO GIỜ đếm bằng tick. Lưu startedAt + pauses[], thời gian = tính từ Date.now() mỗi lần vẽ.
// setInterval chỉ để vẽ lại; bị throttle khi tab ẩn cũng vô hại.

import { db, getRuntime, uuid, now } from './db.js';
import { tabId, post, on, pingOwner } from './tabs.js';
import { dayKey } from './engine/dates.js';
import { MIN_SESSION_MS } from './constants.js';
import { t } from './i18n.js';
import { esc, mmss, minutes, fmtTime } from './ui/util.js';
import { ask } from './ui/dialog.js';

let session = null;
let timer = null;
let overlayOpen = false;
let wakeLock = null;
let hooks = { afterFinish: async () => {}, changed: () => {} };

export function setFocusHooks(h) { hooks = { ...hooks, ...h }; }
export const getSession = () => session;
export const isOwner = () => !!session && session.ownerTabId === tabId;

/* ---------- Thời gian ---------- */
function pausedMs(s, at) {
  return s.pauses.reduce((a, p) => a + ((p.to ?? at) - p.from), 0);
}
export function elapsedOf(s, at = now()) {
  return Math.max(0, Math.min(s.plannedMs, at - s.startedAt - pausedMs(s, at)));
}
const isPausedNow = (s) => s.pauses.length > 0 && s.pauses[s.pauses.length - 1].to == null;
/** Thời điểm phiên chạm plannedMs (nếu không tạm dừng thêm). */
const endTimeOf = (s) => s.startedAt + s.plannedMs + pausedMs(s, now());

/* ---------- Bắt đầu / tạm dừng / dừng ---------- */
export async function startFocus({ plannedMin, targetType = 'none', targetId = null, label = '' }) {
  if (session) { openOverlay(); return; }
  session = {
    id: uuid(), startedAt: now(), plannedMs: plannedMin * 60000, pauses: [],
    targetType, targetId, label, ownerTabId: tabId,
  };
  await db.runtime.put({ key: 'focus', value: session });
  post('focus');
  if ('Notification' in self && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  requestWake();
  openOverlay();
  startTicking();
}

export async function togglePause() {
  if (!isOwner()) return;
  if (isPausedNow(session)) session.pauses[session.pauses.length - 1].to = now();
  else session.pauses.push({ from: now(), to: null });
  await db.runtime.put({ key: 'focus', value: session });
  post('focus');
  draw();
}

export async function stopFocus() {
  if (!isOwner()) return;
  const s = session;
  if (isPausedNow(s)) s.pauses[s.pauses.length - 1].to = now();
  const rec = await finish(s, now());
  if (rec === null) await ask({ body: t('focus.tooShort'), buttons: [{ label: t('common.ok'), value: 1, primary: true }] });
}

/**
 * Kết thúc phiên — nguyên tử: đọc runtime, xoá nó và ghi focusSession trong một transaction.
 * Hai tab cùng gọi thì chỉ một tab ghi được. Phiên < 5 phút không ghi.
 */
let finishing = false;
async function finish(s, endAt) {
  if (finishing) return undefined;
  finishing = true;
  try { return await finishInner(s, endAt); } finally { finishing = false; }
}
async function finishInner(s, endAt) {
  const focusedMs = elapsedOf(s, endAt);
  let rec = null;
  await db.transaction('rw', db.runtime, db.focusSessions, async () => {
    const cur = await db.runtime.get('focus');
    if (!cur || cur.value.id !== s.id) return;
    await db.runtime.delete('focus');
    if (focusedMs < MIN_SESSION_MS) return;
    rec = {
      id: s.id, date: dayKey(s.startedAt), startedAtUtc: s.startedAt, endedAtUtc: endAt,
      focusedMs, plannedMs: s.plannedMs, completed: focusedMs >= s.plannedMs,
      targetType: s.targetType, targetId: s.targetId,
      pauses: s.pauses.map((p) => ({ from: p.from, to: p.to ?? endAt })),
      updatedAt: now(), deletedAt: null,
    };
    await db.focusSessions.put(rec);
  });
  session = null;
  stopTicking();
  closeOverlay();
  releaseWake();
  document.title = 'Mạch';
  post('changed');
  if (rec?.completed) notifyDone(s.label);
  if (rec) await hooks.afterFinish(rec, s);
  hooks.changed();
  return rec;
}

/* ---------- Chủ quyền giữa các tab ---------- */
async function claim(expectedOwner) {
  let ok = false;
  await db.transaction('rw', db.runtime, async () => {
    const cur = await db.runtime.get('focus');
    if (cur && cur.value.ownerTabId === expectedOwner) {
      cur.value.ownerTabId = tabId;
      await db.runtime.put(cur);
      session = cur.value;
      ok = true;
    }
  });
  if (ok) post('focus');
  return ok;
}

on('ping-owner', (m) => { if (isOwner() && m.owner === tabId) post('pong-owner', { owner: tabId }); });
on('owner-leaving', async (m) => {
  const cur = await getRuntime('focus');
  if (cur && cur.ownerTabId === m.from && (await claim(m.from))) { startTicking(); draw(); hooks.changed(); }
});
on('focus', async () => { await syncFromDb(); hooks.changed(); });

addEventListener('pagehide', () => { if (isOwner()) post('owner-leaving'); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session) { requestWake(); draw(); }
});

async function syncFromDb() {
  session = (await getRuntime('focus')) || null;
  if (session) startTicking(); else { stopTicking(); closeOverlay(); document.title = 'Mạch'; }
  draw();
}

/** Gọi một lần lúc khởi động: khôi phục phiên sau khi đóng tab / sập trình duyệt. */
export async function initFocus() {
  session = (await getRuntime('focus')) || null;
  if (!session) return;
  if (session.ownerTabId !== tabId) {
    const alive = await pingOwner(session.ownerTabId);
    if (!alive) await claim(session.ownerTabId);
  }
  if (isOwner() && !isPausedNow(session) && elapsedOf(session) >= session.plannedMs) {
    const s = session, endAt = endTimeOf(s);
    const yes = await ask({
      body: t('focus.recovered', { time: fmtTime(endAt), n: minutes(s.plannedMs) }),
      buttons: [{ label: t('focus.recoverYes'), value: true, primary: true }, { label: t('focus.recoverNo'), value: false }],
    });
    if (yes) await finish(s, endAt);
    else {
      await db.runtime.delete('focus'); session = null; post('changed'); hooks.changed();
    }
    return;
  }
  startTicking();
  if (isOwner()) openOverlay();
}

/* ---------- Vẽ ---------- */
function startTicking() {
  if (timer) return;
  timer = setInterval(tick, 250);
  tick();
}
function stopTicking() { clearInterval(timer); timer = null; }

function tick() {
  if (!session) return;
  const el = elapsedOf(session);
  if (isOwner() && !isPausedNow(session) && el >= session.plannedMs) { finish(session, endTimeOf(session)); return; }
  document.title = `${mmss(el)} · Mạch`;
  draw();
}

const R = 140, C = 2 * Math.PI * R;

function overlayEl() {
  let el = document.getElementById('focus');
  if (!el) {
    el = document.createElement('section');
    el.id = 'focus';
    el.setAttribute('aria-live', 'off');
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-focus]')?.dataset.focus;
      if (a === 'stop') stopFocus();
      if (a === 'pause') togglePause();
      if (a === 'min') closeOverlay();
    });
  }
  return el;
}

function draw() {
  const pill = document.getElementById('focus-pill');
  if (!session) { if (pill) pill.hidden = true; return; }
  const el = elapsedOf(session);
  if (pill) {
    pill.hidden = overlayOpen;
    pill.querySelector('span').textContent = mmss(el);
  }
  if (!overlayOpen) return;
  const o = overlayEl();
  const frac = el / session.plannedMs;
  const paused = isPausedNow(session);
  if (!o.dataset.built || o.dataset.built !== session.id + isOwner()) {
    o.dataset.built = session.id + isOwner();
    o.innerHTML = `
      <p class="focus-label">${esc(session.label || t('focus.free'))}</p>
      <div class="focus-dial">
        <svg viewBox="0 0 320 320" aria-hidden="true">
          <circle class="ring-bg" cx="160" cy="160" r="${R}"/>
          <circle class="ring" cx="160" cy="160" r="${R}" stroke-dasharray="${C}" transform="rotate(-90 160 160)"/>
        </svg>
        <div class="focus-time"><span class="big"></span><span class="of">/ ${mmss(session.plannedMs)}</span></div>
      </div>
      <p class="focus-note"></p>
      <div class="focus-actions">
        ${isOwner() ? `<button type="button" class="primary" data-focus="stop">${t('focus.stop')}</button>` : ''}
        <button type="button" data-focus="min">${t('focus.minimize')}</button>
      </div>`;
  }
  o.querySelector('.ring').style.strokeDashoffset = String(C * (1 - frac)); // vòng ĐẦY dần, không rút cạn
  o.querySelector('.big').textContent = mmss(el);
  o.querySelector('.focus-note').textContent = !isOwner()
    ? t('focus.otherTab')
    : paused ? t('focus.paused') : t('focus.hint');
  o.classList.toggle('is-paused', paused);
}

export function openOverlay() {
  if (!session) return;
  overlayOpen = true;
  const o = overlayEl();
  o.dataset.built = '';
  o.classList.add('open');
  document.body.classList.add('focusing');
  draw();
}
export function closeOverlay() {
  overlayOpen = false;
  document.getElementById('focus')?.classList.remove('open');
  document.body.classList.remove('focusing');
  draw();
}
export const isOverlayOpen = () => overlayOpen;

/* ---------- Wake Lock: phải xin lại sau mỗi lần tab ẩn ---------- */
async function requestWake() {
  try { if (session && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { /* bỏ qua */ }
}
function releaseWake() { wakeLock?.release().catch(() => {}); wakeLock = null; }

/** Báo hết giờ (nếu đã có quyền). */
export function notifyDone(label) {
  try {
    if ('Notification' in self && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
      new Notification(t('focus.doneNotify'), { body: label || '', icon: './icons/icon-192.png', silent: true });
    }
  } catch { /* bỏ qua */ }
}
