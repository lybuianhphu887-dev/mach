// Nếp — focus.js: Pomodoro dựa trên timestamp.
// KHÔNG BAO GIỜ đếm bằng tick. Lưu startedAt + pauses[], thời gian = tính từ Date.now() mỗi lần vẽ.
// setInterval chỉ để vẽ lại; bị throttle khi tab ẩn cũng vô hại.

import { db, getRuntime, uuid, now } from './db.js';
import { tabId, post, on, pingOwner } from './tabs.js';
import { dayKey } from './engine/dates.js';
import { MIN_SESSION_MS } from './constants.js';
const minOf = (ms) => Math.round(ms / 60000);
import { t } from './i18n.js';
import { mascot } from './ui/mascot.js';
import { esc, mmss, minutes, fmtTime } from './ui/util.js';
import { ask } from './ui/dialog.js';

let session = null;
let timer = null;
let overlayOpen = false;
let wakeLock = null;
let hooks = { afterFinish: async () => {}, changed: () => {}, capture: async () => {}, soundOn: () => true };
const appTitle = () => `${t('app.name')} — ${t('app.sloganShort')}`;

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
/** warmupMin: "Thử đúng 2 phút" — đếm tiến tới hết khởi động, rồi tự thành phiên thường, không hỏi gì. */
export async function startFocus({ plannedMin, targetType = 'none', targetId = null, label = '', warmupMin = 0 }) {
  if (session) { openOverlay(); return; }
  session = {
    id: uuid(), startedAt: now(), plannedMs: plannedMin * 60000, pauses: [],
    targetType, targetId, label, ownerTabId: tabId, warmupMs: warmupMin * 60000,
  };
  await db.runtime.put({ key: 'focus', value: session });
  post('focus');
  if ('Notification' in self && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  requestWake();
  primeAudio(); // cần một cử chỉ người dùng để trình duyệt cho phát âm thanh sau này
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
  // Đã quá nửa phiên → hỏi một câu, và nói rõ phút vẫn được ghi (để không ai ngồi lì cho hết giờ)
  if (elapsedOf(s) > s.plannedMs / 2) {
    const yes = await ask({
      body: t('focus.stopQ', { n: Math.floor(elapsedOf(s) / 60000) }),
      buttons: [{ label: t('focus.keepGoing'), value: false, primary: true }, { label: t('focus.stopYes'), value: true }],
    });
    if (!yes || session?.id !== s.id) return;
  }
  if (isPausedNow(s)) s.pauses[s.pauses.length - 1].to = now();
  const rec = await finish(s, now());
  if (rec === null) await ask({ body: t(s.warmupMs ? 'focus.tooShort2' : 'focus.tooShort', { n: minOf(s.warmupMs || MIN_SESSION_MS) }), buttons: [{ label: t('common.ok'), value: 1, primary: true }] });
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
    // Ngưỡng tối thiểu chỉ kiểm ở đây (lúc ghi). "Thử 2 phút": ngồi đủ 2 phút là phiên thật, không áp luật 5 phút.
    if (focusedMs < (s.warmupMs || MIN_SESSION_MS)) return;
    rec = {
      id: s.id, date: dayKey(s.startedAt), startedAtUtc: s.startedAt, endedAtUtc: endAt,
      focusedMs, plannedMs: s.plannedMs, completed: focusedMs >= s.plannedMs,
      targetType: s.targetType, targetId: s.targetId, warmup: !!s.warmupMs,
      pauses: s.pauses.map((p) => ({ from: p.from, to: p.to ?? endAt })),
      updatedAt: now(), deletedAt: null,
    };
    await db.focusSessions.put(rec);
  });
  session = null;
  stopTicking();
  closeOverlay();
  releaseWake();
  document.title = appTitle();
  post('changed');
  if (rec?.completed) { playChime(); notifyDone(s.label); }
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
  if (session) startTicking(); else { stopTicking(); closeOverlay(); document.title = appTitle(); }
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

// Interval 250ms chỉ để bắt đúng lúc đổi giây; DOM + tiêu đề tab chỉ cập nhật khi giây thực sự đổi (1 lần/giây).
let lastSec = -1;
function tick() {
  if (!session) return;
  const el = elapsedOf(session);
  if (isOwner() && !isPausedNow(session) && el >= session.plannedMs) { finish(session, endTimeOf(session)); return; }
  const sec = Math.floor(el / 1000);
  if (sec === lastSec) return;
  lastSec = sec;
  document.title = `${mmss(el)} · ${t('app.name')}`;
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
      if (a === 'capture') openCapture('');
    });
    el.addEventListener('keydown', (e) => {
      if (!e.target.matches('.capture input')) return;
      if (e.key === 'Enter') { e.preventDefault(); submitCapture(e.target); }
      if (e.key === 'Escape') { e.preventDefault(); closeCapture(); }
    });
  }
  return el;
}

/* ---------- Bãi đỗ suy nghĩ: ẩn 100% cho tới khi bấm phím ---------- */
function captureEl() { return document.querySelector('#focus .capture'); }
function openCapture(initial) {
  const c = captureEl();
  if (!c) return;
  if (!c.querySelector('input')) {
    c.innerHTML = `<input maxlength="200" aria-label="${t('focus.capture')}" placeholder="${t('focus.capture')}">`;
  }
  const inp = c.querySelector('input');
  inp.focus();
  if (initial) inp.value += initial;
}
function closeCapture(msg = '') {
  const c = captureEl();
  if (c) c.innerHTML = msg ? `<span class="done">${msg}</span>` : `<button type="button" class="hint" data-focus="capture">${t('focus.capture')}</button>`;
  if (msg) setTimeout(() => { if (captureEl()?.querySelector('.done')) closeCapture(); }, 1600);
}
async function submitCapture(inp) {
  const text = inp.value.trim();
  if (!text) { closeCapture(); return; }
  inp.value = '';
  await hooks.capture(text);
  closeCapture(t('focus.captured'));
}
document.addEventListener('keydown', (e) => {
  if (!overlayOpen || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || document.querySelector('dialog[open]')) return;
  if (e.key.length === 1 && e.key !== ' ') { e.preventDefault(); openCapture(e.key); }
});

const NIB = '<g class="nib"><path d="M160 20 L151.5 7 L157 2.5 L165.5 8.5 Z"/><path d="M160 20 L157.6 10"/></g>';

let ui = null; // tham chiếu DOM cache sẵn — không querySelector mỗi lần vẽ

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
  const paused = isPausedNow(session);
  if (o.dataset.built !== session.id + isOwner() || !ui) {
    o.dataset.built = session.id + isOwner();
    o.innerHTML = `
      <p class="focus-label">${esc(session.label || t('focus.free'))}</p>
      <div class="focus-dial">
        <svg viewBox="0 0 320 320" aria-hidden="true">
          <circle class="ring-bg" cx="160" cy="160" r="${R}"/>
          <circle class="ring" cx="160" cy="160" r="${R}" stroke-dasharray="${C}" transform="rotate(-90 160 160)"/>
          ${NIB}
        </svg>
        <div class="focus-time"><span class="big"></span><span class="of"></span></div>
        <div class="focus-mascot">${mascot('focus')}${mascot('rest')}</div>
      </div>
      <p class="focus-note"></p>
      <div class="focus-actions">
        ${isOwner() ? `<button type="button" class="primary" data-focus="pause"></button>` : ''}
      </div>
      <div class="capture">${isOwner() ? `<button type="button" class="hint" data-focus="capture">${t('focus.capture')}</button>` : ''}</div>
      <div class="focus-quiet">
        ${isOwner() ? `<button type="button" class="text-btn" data-focus="stop">${t('focus.stop')}</button>` : ''}
        <button type="button" class="text-btn" data-focus="min">${t('focus.minimize')}</button>
      </div>`;
    ui = {
      dial: o.querySelector('.focus-dial'),
      ring: o.querySelector('.ring'), nib: o.querySelector('.nib'), big: o.querySelector('.big'),
      of: o.querySelector('.of'), note: o.querySelector('.focus-note'), pause: o.querySelector('[data-focus="pause"]'),
    };
    ui.dial.classList.add('instant');
    requestAnimationFrame(() => requestAnimationFrame(() => ui?.dial.classList.remove('instant')));
  }
  // Vòng ĐẦY dần, không rút cạn; ngòi bút là đầu mút của chính vòng đó. Đếm tiến suốt phiên.
  // "Thử 2 phút": hai phút đầu vòng chạy đầy theo thang 02:00; qua mốc đó thang nở sang preset —
  // vòng và ngòi bút LÙI về vị trí mới trong 400ms ease-out (diễn ra sự thật "mục tiêu vừa nới rộng").
  const warm = session.warmupMs && el < session.warmupMs;
  const scale = warm ? 'warm' : 'full';
  if (ui.scale === 'warm' && scale === 'full') {
    ui.dial.classList.add('rescale');
    clearTimeout(ui.rescaleT);
    ui.rescaleT = setTimeout(() => ui?.dial.classList.remove('rescale'), 450);
  }
  ui.scale = scale;
  const frac = Math.min(1, warm ? el / session.warmupMs : el / session.plannedMs);
  ui.ring.style.strokeDashoffset = String(C * (1 - frac));
  ui.nib.style.transform = `rotate(${(frac * 360).toFixed(2)}deg)`;
  ui.big.textContent = mmss(el);
  ui.of.textContent = warm ? `${t('focus.try2', { n: minOf(session.warmupMs) })} · / ${mmss(session.warmupMs)}` : `/ ${mmss(session.plannedMs)}`;
  ui.note.textContent = !isOwner() ? t('focus.otherTab') : paused ? t('focus.paused') : t('focus.hint');
  if (ui.pause) ui.pause.textContent = paused ? t('focus.resume') : t('focus.pause');
  o.classList.toggle('is-paused', paused);
}

/* ---------- Chuông gỗ: Web Audio, không file ngoài (giữ luật offline) ---------- */
let audio = null;
function primeAudio() {
  if (!hooks.soundOn()) return;
  try {
    audio ||= new (self.AudioContext || self.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* bỏ qua */ }
}
/** Hai hình sin 440Hz + 660Hz, envelope giảm dần 1.2s, âm lượng thấp. */
export function playChime() {
  if (!hooks.soundOn()) return;
  try {
    primeAudio();
    if (!audio) return;
    const t0 = audio.currentTime;
    for (const [f, g] of [[440, 0.12], [660, 0.07]]) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(g, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
      osc.connect(gain).connect(audio.destination);
      osc.start(t0); osc.stop(t0 + 1.25);
    }
  } catch { /* bỏ qua */ }
}

export function openOverlay() {
  if (!session) return;
  overlayOpen = true;
  const o = overlayEl();
  o.dataset.built = '';
  ui = null; lastSec = -1;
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
      new Notification(t('focus.doneNotify'), { body: label || '', icon: './icons/icon-192.png', silent: hooks.soundOn() });
    }
  } catch { /* bỏ qua */ }
}
