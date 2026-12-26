// Nếp — focus.js: Pomodoro dựa trên timestamp.
// KHÔNG BAO GIỜ đếm bằng tick. Lưu startedAt + pauses[], thời gian = tính từ Date.now() mỗi lần vẽ.
// Đề v11 §5.1: vòng + ngòi bút chạy bằng CSS animation (transform → compositor), JS chỉ đổi chữ số mỗi giây
// bằng setTimeout canh đúng mốc giây (không setInterval, không rAF). Bị throttle khi tab ẩn cũng vô hại.

import { db, getRuntime, uuid, now } from './db.js';
import { tabId, post, on, pingOwner } from './tabs.js';
import { dayKey } from './engine/dates.js';
import { MIN_SESSION_MS } from './constants.js';
const minOf = (ms) => Math.round(ms / 60000);
import { t, getLocale } from './i18n.js';
import { mascot } from './ui/mascot.js';
import { esc, mmss, minutes, fmtTime, reduced, icon } from './ui/util.js';
import { ask } from './ui/dialog.js';
import { primeAudio, keepAudioFor, setMiniOpen, chime, restChime, play, ambient, ambientKind, setAmbient, AMBIENTS } from './sound.js';
import { embers, inkOpen, inkClose } from './ui/fx.js';
import { pipSupported, pipWin, openPip, closePip } from './ui/pip.js';

let session = null;
let timer = null;
let overlayOpen = false;
let wakeLock = null;
let hooks = { afterFinish: async () => {}, changed: () => {}, capture: async () => {}, soundOn: () => true, started: () => {}, ended: () => {}, notesOn: () => true, voice: () => 'nep' };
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
export async function startFocus({ plannedMin, targetType = 'none', targetId = null, label = '', warmupMin = 0, breakMin = 0 }) {
  if (session) { openOverlay(); return; }
  if (brk) endBreak(false, true);
  session = {
    id: uuid(), startedAt: now(), plannedMs: plannedMin * 60000, pauses: [],
    targetType, targetId, label, ownerTabId: tabId, warmupMs: warmupMin * 60000, breakMs: Math.max(0, breakMin) * 60000,
  };
  await db.runtime.put({ key: 'focus', value: session });
  post('focus');
  hooks.started(session);
  if ('Notification' in self && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  requestWake();
  primeAudio(); // cần một cử chỉ người dùng để trình duyệt cho phát âm thanh sau này
  play('strike');
  openOverlay();
  startTicking();
}

export async function togglePause() {
  if (!isOwner()) return;
  if (isPausedNow(session)) { session.pauses[session.pauses.length - 1].to = now(); play('resume'); }
  else { session.pauses.push({ from: now(), to: null }); play('pause'); }
  await db.runtime.put({ key: 'focus', value: session });
  post('focus');
  stopTicking(); startTicking(); // hẹn lại mốc giây theo trạng thái mới
  draw(); // vòng dừng / chạy tiếp ngay, không đợi giây kế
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
  hooks.ended(s);
  stopTicking();
  closeOverlay();
  releaseWake();
  document.title = appTitle();
  post('changed');
  post('focus'); // tab khác đọc lại runtime (đã xoá) → tắt đồng hồ ma; trước đây chỉ 'changed' nên tab kia đếm mãi
  if (rec?.completed) { playChime(); notifyDone(s.label); embers(document.getElementById('focus-pill'), 14); }
  // Nghỉ: chỉ khi phiên có record VÀ có hẹn nghỉ, ở đúng tab chủ phiên. Sống hoàn toàn trong RAM.
  if (rec && s.breakMs > 0 && s.ownerTabId === tabId) startBreak(s);
  if (!brk) { if (rec?.completed) pipDone(t('pip.done', { n: minOf(s.plannedMs) }), s.label); else closePip(); }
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
  stopTicking();
  if (session) startTicking(); else if (!brk) { closeOverlay(); closePip(); document.title = appTitle(); }
  draw();
}

/** Gọi một lần lúc khởi động: khôi phục phiên sau khi đóng tab / sập trình duyệt. */
export async function initFocus() {
  session = (await getRuntime('focus')) || null;
  if (!session) { draw(); return; }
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
      await db.runtime.delete('focus'); session = null; post('changed'); post('focus'); hooks.changed();
    }
    return;
  }
  startTicking();
  if (isOwner()) openOverlay();
}

/* ---------- Vẽ ---------- */
function startTicking() {
  if (timer) return;
  tick();
}
function stopTicking() { clearTimeout(timer); timer = null; }

// Một setTimeout mỗi giây, hẹn ĐÚNG lúc giây kế tiếp của thời gian đã trôi (hoặc lúc hết phiên) — không poll 4 lần/giây.
// Đang tạm dừng: kiểm lại mỗi giây (phiên có thể được tiếp tục từ tab khác).
let lastSec = -1;
function tick() {
  timer = null;
  if (!session) return;
  const el = elapsedOf(session);
  const paused = isPausedNow(session);
  if (isOwner() && !paused && el >= session.plannedMs) { finish(session, endTimeOf(session)); return; }
  const sec = Math.floor(el / 1000);
  if (sec !== lastSec) {
    lastSec = sec;
    document.title = `${mmss(el)} · ${t('app.name')}`;
    draw();
  }
  const wait = paused ? 1000 : Math.min(1000 - (el % 1000), Math.max(0, session.plannedMs - el)) + 15;
  timer = setTimeout(tick, wait);
}

/* ---------- Vòng quét trên compositor (đề v11 §5.1) ----------
   Vòng chia hai nửa: mỗi nửa là một cung 180° trong một khung cắt nửa bề ngang, QUAY bằng transform. Ngòi bút là lớp quay riêng.
   Thời lượng = thang hiện tại, animation-delay ÂM = vị trí đang chạy → mở lại tab / khôi phục phiên tự nhảy đúng chỗ, không JS mỗi khung.
   Nguồn sự thật vẫn là startedAt + pauses (luật v9.1); hoạt ảnh chỉ là lớp hiển thị và được kéo lại khi lệch > 400ms.
   Giảm chuyển động: CSS tắt mọi animation → đặt góc tĩnh mỗi giây (giống trước, không chuyển tiếp). */
const SWEEP_HTML = `<div class="sweep" aria-hidden="true">
  <div class="half r"><div class="arm"><svg viewBox="0 0 320 320"><path class="ring" d="M160 20 A140 140 0 0 0 160 300"/></svg></div></div>
  <div class="half l"><div class="arm"><svg viewBox="0 0 320 320"><path class="ring" d="M160 300 A140 140 0 0 0 160 20"/></svg></div></div>
  <div class="nib-arm"><svg viewBox="0 0 320 320">%NIB%</svg></div>
</div>`;
const sweepParts = (dial) => dial._parts || (dial._parts = {
  r: dial.querySelector('.half.r .arm'), l: dial.querySelector('.half.l .arm'), nib: dial.querySelector('.nib-arm'),
});
/** Góc tĩnh cho một tỷ lệ 0..1 (dùng khi giảm chuyển động, và làm điểm đầu/cuối cho nhịp "lùi" của Thử 2 phút). */
function sweepPose(frac) {
  const f = Math.max(0, Math.min(1, frac));
  return {
    r: { transform: `rotate(${(Math.min(f, 0.5) * 360).toFixed(2)}deg)` },
    l: { transform: `rotate(${(Math.max(0, f - 0.5) * 360).toFixed(2)}deg)`, opacity: f > 0.5 ? 1 : 0 },
    nib: { transform: `rotate(${(f * 360).toFixed(2)}deg)` },
  };
}
/** Đặt vòng khớp mốc thời gian: durMs = thang, atMs = đã trôi trong thang. reverse: vòng CẠN dần (màn Nghỉ).
 *  Chỉ khởi động lại animation khi thang / tạm dừng đổi, hoặc lệch đồng hồ > 400ms. */
function syncSweep(dial, durMs, atMs, paused, reverse = false) {
  const p = sweepParts(dial);
  if (reduced()) {
    const pose = sweepPose(reverse ? 1 - atMs / durMs : atMs / durMs);
    for (const k of ['r', 'l', 'nib']) Object.assign(p[k].style, pose[k]);
    dial._sweep = null;
    return;
  }
  const st = dial._sweep;
  const a = p.r.getAnimations().find((x) => String(x.animationName || '').startsWith('sweep'));
  // Vị trí đang hiện = localTime − delay (Chrome không trả activeTime). Hết thang (fill both) thì kẹp về durMs.
  const ct = a?.effect?.getComputedTiming();
  const at = ct && typeof a.currentTime === 'number' ? Math.min(durMs, a.currentTime - ct.delay) : NaN;
  const drift = Number.isFinite(at) ? Math.abs(at - Math.min(atMs, durMs)) : Infinity;
  if (st && st.dur === durMs && st.paused === paused && st.reverse === reverse && drift < 400) return;
  dial._sweep = { dur: durMs, paused, reverse };
  for (const k of ['r', 'l', 'nib']) { p[k].style.transform = ''; p[k].style.opacity = ''; }
  dial.style.setProperty('--sweep-dur', `${Math.max(1, durMs)}ms`);
  dial.style.setProperty('--sweep-at', `${-Math.max(0, atMs)}ms`);
  dial.classList.toggle('sweep-paused', paused);
  dial.classList.toggle('sweep-rev', reverse);
  dial.classList.remove('sweeping'); void dial.offsetWidth; dial.classList.add('sweeping');
}
/** "Thử 2 phút" → thang thật: vòng + ngòi bút LÙI từ vị trí cũ về vị trí mới trong 400ms ease-out (WAAPI đè lên CSS animation). */
function rescaleSweep(dial, fromFrac, toFrac) {
  if (reduced() || !dial.animate) return;
  const p = sweepParts(dial), a = sweepPose(fromFrac), b = sweepPose(toFrac);
  for (const k of ['r', 'l', 'nib']) p[k].animate([a[k], b[k]], { duration: 400, easing: 'cubic-bezier(.2,.7,.2,1)' });
}

const R = 140;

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
      if (a === 'min') { if (brk) endBreak(false); else closeOverlay(); }
      if (a === 'pip') popOut();
      if (a === 'ambient') { setAmbient(AMBIENTS[(AMBIENTS.indexOf(ambientKind()) + 1) % AMBIENTS.length]); e.target.closest('button').textContent = ambientLabel(); }
      if (a === 'capture') openCapture('');
      if (a === 'rest-skip') endBreak(false);
      if (a === 'rest-more') restMore();
      if (a === 'rest-next') restNext();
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
const setText = (el, txt) => { if (el.textContent !== txt) el.textContent = txt; };

const ambientLabel = () => t('focus.ambient', { kind: t(`set.ambient.${ambientKind()}`) });
const pipBtn = () => (pipSupported() ? `<button type="button" data-focus="pip" title="${esc(t('focus.pipHint'))}">${icon.pip}${t('focus.pip')}</button>` : '');
/** Quầng than thở chậm sau mặt đồng hồ, vài tàn than bay lên. Chỉ transform / opacity trên node HTML → compositor, không tốn JS suốt phiên. */
const GLOW = '<div class="focus-glow" aria-hidden="true"></div>';
const SPARKS = `<div class="focus-sparks" aria-hidden="true">${'<i></i>'.repeat(6)}</div>`;

function draw() {
  ambient(!!session && isOwner() && !isPausedNow(session));
  drawPip();
  const pill = document.getElementById('focus-pill');
  /* Đề v10 §3.2: lúc rảnh pill là nút "Tập trung" một chạm (chạy cấu hình lần trước); lúc chạy là đồng hồ. */
  if (!session) {
    if (pill) {
      pill.hidden = overlayOpen;
      pill.classList.add('idle');
      pill.querySelector('span').textContent = t('focus.pill');
      pill.setAttribute('aria-label', t('focus.pillHint')); pill.title = t('focus.pillHint');
    }
    return;
  }
  const el = elapsedOf(session);
  if (pill) {
    pill.hidden = overlayOpen;
    pill.classList.remove('idle');
    pill.querySelector('span').textContent = matchMedia('(max-width: 389px)').matches ? `${Math.floor(el / 60000)}′` : mmss(el); // topbar 320–389px: rút còn số phút
    pill.setAttribute('aria-label', t('focus.pillOpen')); pill.title = t('focus.pillOpen');
  }
  if (!overlayOpen) return;
  const o = overlayEl();
  const paused = isPausedNow(session);
  if (o.dataset.built !== session.id + isOwner() || !ui) {
    o.dataset.built = session.id + isOwner();
    o.innerHTML = `
      <p class="focus-label">${esc(session.label || t('focus.free'))}</p>
      <div class="focus-dial">
        ${GLOW}
        <svg viewBox="0 0 320 320" aria-hidden="true">
          <circle class="ring-bg" cx="160" cy="160" r="${R}"/>
        </svg>
        ${SWEEP_HTML.replace('%NIB%', NIB)}
        <div class="focus-time"><span class="big"></span><span class="of"></span></div>
        ${SPARKS}
        <div class="focus-mascot">${mascot('focus')}${mascot('rest')}</div>
      </div>
      <p class="focus-note"></p>
      <div class="focus-actions">
        ${isOwner() ? `<button type="button" class="primary" data-focus="pause"></button>` : ''}
        ${pipBtn()}
      </div>
      <div class="capture">${isOwner() ? `<button type="button" class="hint" data-focus="capture">${t('focus.capture')}</button>` : ''}</div>
      <div class="focus-quiet">
        ${isOwner() ? `<button type="button" class="text-btn" data-focus="stop">${t('focus.stop')}</button>` : ''}
        <button type="button" class="text-btn" data-focus="min">${t('focus.minimize')}</button>
        ${isOwner() ? `<button type="button" class="text-btn" data-focus="ambient">${ambientLabel()}</button>` : ''}
      </div>`;
    ui = {
      dial: o.querySelector('.focus-dial'),
      big: o.querySelector('.big'),
      of: o.querySelector('.of'), note: o.querySelector('.focus-note'), pause: o.querySelector('[data-focus="pause"]'),
    };
  }
  // Vòng ĐẦY dần, không rút cạn; ngòi bút là đầu mút của chính vòng đó. Đếm tiến suốt phiên.
  // "Thử 2 phút": hai phút đầu vòng chạy đầy theo thang 02:00; qua mốc đó thang nở sang preset —
  // vòng và ngòi bút LÙI về vị trí mới trong 400ms ease-out (diễn ra sự thật "mục tiêu vừa nới rộng").
  const warm = session.warmupMs && el < session.warmupMs;
  const scale = warm ? 'warm' : 'full';
  const scaleMs = warm ? session.warmupMs : session.plannedMs;
  syncSweep(ui.dial, scaleMs, el, paused);
  if (ui.scale === 'warm' && scale === 'full') rescaleSweep(ui.dial, 1, el / session.plannedMs);
  ui.scale = scale;
  ui.big.textContent = mmss(el);
  // Chỉ ghi khi chữ thật sự đổi → mỗi giây đúng một lần đổi DOM (chữ số), không ghi đè chuỗi y hệt.
  setText(ui.of, warm ? `${t('focus.try2', { n: minOf(session.warmupMs) })} · / ${mmss(session.warmupMs)}` : `/ ${mmss(session.plannedMs)}`);
  setNote(!isOwner() ? 'focus.otherTab' : paused ? 'focus.paused' : noteKey(session, el));
  if (ui.pause) setText(ui.pause, paused ? t('focus.resume') : t('focus.pause'));
  o.classList.toggle('is-paused', paused);
}

/* ---------- Lời nhắn trong phiên (đề v10 §6.2) ----------
   Mốc theo TỶ LỆ phiên: 0–20% vào guồng · 35% giữ nhịp · 50% nửa chặng · 80% nước rút. 5 giây đầu giữ gợi ý phím;
   10 giây cuối không đổi chữ; tỷ lệ chỉ tăng nên mỗi mốc hiện đúng một lần. Phiên ≤10 phút hoặc Thử 2 phút: một câu.
   Bộ giọng chỉ chi phối sáu key focus.note.* (hàng rào R1). */
const NOTE_FIRST_MS = 5000, NOTE_FREEZE_MS = 10000, SHORT_SESSION_MS = 10 * 60000;
function noteKey(s, el) {
  if (!hooks.notesOn() || el < NOTE_FIRST_MS) return 'focus.hint';
  const v = hooks.voice() === 'bancungban' ? 'ban' : 'nep';
  if (s.plannedMs <= SHORT_SESSION_MS || s.warmupMs) return `focus.note.${v}.short`;
  if (s.plannedMs - el <= NOTE_FREEZE_MS && ui?.noteKey?.startsWith('focus.note.')) return ui.noteKey;
  const f = el / s.plannedMs;
  return `focus.note.${v}.${f >= 0.8 ? 'last' : f >= 0.5 ? 'half' : f >= 0.35 ? 'pace' : 'start'}`;
}
/** Crossfade 600ms (300 mờ đi + 300 hiện lại). Không popup, không đổi màu/cỡ. Lần vẽ đầu đặt thẳng. */
function setNote(key) {
  if (!ui || ui.noteKey === key) return;
  const first = ui.noteKey == null;
  ui.noteKey = key;
  const txt = t(key);
  if (first) { ui.note.textContent = txt; return; }
  ui.note.classList.add('fading');
  clearTimeout(ui.noteT);
  ui.noteT = setTimeout(() => { if (!ui) return; ui.note.textContent = txt; ui.note.classList.remove('fading'); }, 300);
}

/* ---------- Nghỉ (đề v9.1 §7.3) ----------
   Đồng hồ CẠN dần (đối lập phiên chạy đầy) · linh vật 'rest' · bãi đỗ suy nghĩ vẫn mở ·
   Bỏ qua nghỉ / Thêm 5p / Vào phiên tiếp · hết giờ: chuông một nốt rồi về chờ.
   KHÔNG BAO GIỜ tự chạy phiên tiếp. Không ghi log, không tính điểm, không đụng runtime.focus. Đóng tab là mất. */
const REST_MORE_MS = 5 * 60000;
let brk = null, brkTimer = null;
keepAudioFor(() => !!(session || brk));
setMiniOpen(() => !!pipWin());
function startBreak(s) {
  brk = { endAt: now() + s.breakMs, totalMs: s.breakMs, plannedMin: Math.round(s.plannedMs / 60000), breakMin: Math.round(s.breakMs / 60000) };
  overlayOpen = true;
  const o = overlayEl();
  o.dataset.built = '';
  o.classList.add('open', 'is-rest');
  document.body.classList.add('focusing');
  drawBreak();
  breakTick();
}
/** Cùng nhịp với phiên: hẹn đúng lúc chữ số đổi (mmss làm tròn xuống) hoặc lúc hết nghỉ. */
function breakTick() {
  brkTimer = null;
  if (!brk) return;
  const left = brk.endAt - now();
  if (left <= 0) { endBreak(true); return; }
  drawBreak();
  drawPip();
  brkTimer = setTimeout(breakTick, (left % 1000 || 1000) + 15);
}
/** keepPip: phiên mới bắt đầu ngay sau đó → đồng hồ nổi ở lại, chỉ đổi mặt. */
function endBreak(rang, keepPip = false) {
  clearTimeout(brkTimer); brkTimer = null;
  const was = !!brk;
  brk = null;
  document.getElementById('focus')?.classList.remove('is-rest');
  if (!was) return;
  if (rang) { playRestChime(); pipDone(t('pip.restDone')); } else if (!keepPip) closePip();
  ui = null;
  closeOverlay();
  document.title = appTitle();
}
function restMore() { if (!brk) return; brk.endAt += REST_MORE_MS; brk.totalMs += REST_MORE_MS; drawBreak(); drawPip(); }
function restNext() { if (!brk) return; const c = brk; endBreak(false, true); startFocus({ plannedMin: c.plannedMin, breakMin: c.breakMin }); }
function drawBreak() {
  if (!brk) return;
  const o = overlayEl();
  if (o.dataset.built !== 'rest') {
    o.dataset.built = 'rest';
    o.innerHTML = `
      <p class="focus-label">${esc(t('rest.title', { n: brk.breakMin }))}</p>
      <div class="focus-dial rest-dial">
        ${GLOW}
        <svg viewBox="0 0 320 320" aria-hidden="true">
          <circle class="ring-bg" cx="160" cy="160" r="${R}"/>
        </svg>
        ${SWEEP_HTML.replace('%NIB%', '')}
        <div class="focus-time"><span class="big"></span><span class="of">${esc(t('rest.left'))}</span></div>
        <div class="focus-mascot">${mascot('rest')}</div>
      </div>
      ${hooks.notesOn() ? `<p class="focus-note">${esc(t(`focus.note.${hooks.voice() === 'bancungban' ? 'ban' : 'nep'}.rest`))}</p>` : ''}
      <div class="capture"><button type="button" class="hint" data-focus="capture">${t('focus.capture')}</button></div>
      <div class="focus-actions rest-actions">
        <button type="button" class="text-btn" data-focus="rest-skip">${t('rest.skip')}</button>
        <button type="button" data-focus="rest-more">${t('rest.more', { n: REST_MORE_MS / 60000 })}</button>
        ${pipBtn()}
        <button type="button" class="primary" data-focus="rest-next">${t('rest.next')}</button>
      </div>`;
  }
  const left = Math.max(0, brk.endAt - now());
  syncSweep(o.querySelector('.rest-dial'), brk.totalMs, brk.totalMs - left, false, true); // cạn dần
  o.querySelector('.big').textContent = mmss(left);
  document.title = `${mmss(left)} · ${t('rest.tab')}`;
}
const playRestChime = () => { if (hooks.soundOn()) restChime(); };
export const playChime = () => { if (hooks.soundOn()) chime(); };

/* ---------- Đồng hồ nổi (1.17) ----------
   Một mặt đồng hồ nhỏ nằm trong cửa sổ luôn nổi (ui/pip.js), đọc CÙNG session / brk như màn tập trung: không có trạng thái riêng.
   Nhịp mỗi giây hẹn bằng timer CỦA CỬA SỔ NỔI: tab Nếp đang ẩn thì trình duyệt bóp timer của nó (có lúc mỗi phút một lần),
   còn cửa sổ nổi luôn hiện nên vẫn đúng giây, và chuông hết giờ cũng nhờ vậy mà đúng lúc.
   Không có nút Dừng ở đây: dừng quá nửa phiên phải hỏi lại, mà câu hỏi nằm bên Nếp. */
const PIP_DONE_MS = 60000;
let pipUi = null, pipTimer = null, pipNote = null;

async function popOut() {
  const w = await openPip({ width: 320, height: 150, title: t('focus.title'), onClose: () => { clearTimeout(pipTimer); pipUi = null; pipNote = null; } });
  if (!w || (!session && !brk)) { if (w) closePip(); return; }
  w.document.body.innerHTML = `<div class="pip">
    <div class="focus-dial">${GLOW}
      <svg viewBox="0 0 320 320" aria-hidden="true"><circle class="ring-bg" cx="160" cy="160" r="${R}"/></svg>
      ${SWEEP_HTML.replace('%NIB%', NIB)}
      <div class="pip-face">${mascot('focus')}${mascot('rest')}</div>
    </div>
    <div class="pip-main">
      <p class="pip-label"></p>
      <p class="pip-time"><span class="big"></span> <span class="of"></span></p>
      <div class="pip-acts"></div>
    </div>
  </div>`;
  const q = (s) => w.document.querySelector(s);
  pipUi = { root: q('.pip'), dial: q('.focus-dial'), label: q('.pip-label'), big: q('.big'), of: q('.of'), acts: q('.pip-acts'), mode: '' };
  w.document.addEventListener('click', (e) => pipAct(e.target.closest('[data-pip]')?.dataset.pip));
  w.document.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); pipAct('pause'); } });
  if (session) closeOverlay(); // thu nhỏ thật: Nếp trả lại trang đang xem. Màn nghỉ thì ở nguyên (đóng nó là bỏ nghỉ)
  drawPip();
  pipTick();
}
function pipAct(a) {
  if (a === 'pause') togglePause();
  if (a === 'rest-more') restMore();
  if (a === 'rest-next') restNext();
  if (a === 'back') { try { self.focus(); } catch { /* trình duyệt không cho đưa tab lên trước */ } if (session) openOverlay(); closePip(); }
}
function pipTick() {
  const w = pipWin();
  if (!w || !pipUi) return;
  if (session && isOwner() && !isPausedNow(session) && elapsedOf(session) >= session.plannedMs) finish(session, endTimeOf(session));
  else if (brk && brk.endAt <= now()) endBreak(true);
  drawPip();
  const at = session ? elapsedOf(session) % 1000 : brk ? 1000 - ((brk.endAt - now()) % 1000) : 0;
  pipTimer = w.setTimeout(pipTick, 1000 - at + 15);
}
/** Hết phiên hoặc hết nghỉ: cửa sổ nổi báo xong, một phút sau tự đóng. */
function pipDone(title, label = '') {
  const w = pipWin();
  if (!w || !pipUi) return;
  const mine = pipNote = { title, label };
  drawPip();
  w.setTimeout(() => { if (pipNote === mine) closePip(); }, PIP_DONE_MS);
}
function drawPip() {
  if (!pipUi || !pipWin()) return;
  if (session || brk) pipNote = null;
  const paused = !!session && isPausedNow(session);
  const mode = session ? (isOwner() ? (paused ? 'paused' : 'run') : 'watch') : brk ? 'rest' : pipNote ? 'done' : '';
  if (!mode) return;
  const u = pipUi, key = `${mode}|${getLocale()}`;
  if (u.mode !== key) {
    u.mode = key;
    u.root.dataset.mode = mode;
    const btn = (act, label, cls = '') => `<button type="button" class="${cls}" data-pip="${act}">${esc(label)}</button>`;
    const had = !!u.acts.querySelector(':focus');
    u.acts.innerHTML = (mode === 'run' ? btn('pause', t('focus.pause'), 'primary') : mode === 'paused' ? btn('pause', t('focus.resume'), 'primary')
      : mode === 'rest' ? btn('rest-next', t('rest.next'), 'primary') + btn('rest-more', t('rest.more', { n: REST_MORE_MS / 60000 })) : '')
      + (mode === 'rest' ? '' : btn('back', t('pip.back'), mode === 'done' ? 'primary' : ''));
    if (had) u.acts.querySelector('button')?.focus();
  }
  if (mode === 'done') { setText(u.label, pipNote.label); setText(u.big, pipNote.title); setText(u.of, ''); return; }
  if (mode === 'rest') {
    const left = Math.max(0, brk.endAt - now());
    setText(u.label, t('rest.tab')); setText(u.big, mmss(left)); setText(u.of, t('rest.left'));
    syncSweep(u.dial, brk.totalMs, brk.totalMs - left, false, true);
    return;
  }
  const el = elapsedOf(session), warm = session.warmupMs && el < session.warmupMs, scale = warm ? session.warmupMs : session.plannedMs;
  setText(u.label, session.label || t('focus.free')); setText(u.big, mmss(el)); setText(u.of, `/ ${mmss(scale)}`);
  syncSweep(u.dial, scale, el, paused);
}

export function openOverlay() {
  if (!session) return;
  overlayOpen = true;
  const o = overlayEl();
  o.dataset.built = '';
  ui = null; lastSec = -1;
  const fresh = !o.classList.contains('open');
  o.classList.add('open');
  document.body.classList.add('focusing');
  draw();
  if (fresh) inkOpen(o);
}
export function closeOverlay() {
  overlayOpen = false;
  document.body.classList.remove('focusing');
  draw(); // nút đồng hồ hiện lại trước, để màn tập trung rút về đúng nút đó
  const o = document.getElementById('focus');
  if (o?.classList.contains('open')) { o.classList.remove('open'); inkClose(o, document.getElementById('focus-pill')); }
}
export const isOverlayOpen = () => overlayOpen;
export const redrawPill = () => draw();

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
