// sound.js — mọi âm thanh của Nếp, sinh bằng Web Audio, không file ngoài (giữ luật offline).
// Ba nhóm, ba công tắc riêng trong Cài đặt:
//   · chuông hết giờ (settings.sound, đồng bộ theo sổ)
//   · âm thao tác: bút, con dấu, giấy (mach.fxSound, riêng từng máy, mặc định bật)
//   · tiếng nền lúc tập trung: bếp lửa / mưa (mach.ambient, riêng từng máy, mặc định tắt)
// Âm thao tác phải nhỏ hơn chuông và ngắn: nghe như đồ trên bàn, không như trò chơi.

let ctx = null;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };

export const fxOn = () => read('mach.fxSound') !== '0';
export const setFx = (on) => write('mach.fxSound', on ? '1' : '0');
export const AMBIENTS = ['off', 'fire', 'rain'];
export const ambientKind = () => (AMBIENTS.includes(read('mach.ambient')) ? read('mach.ambient') : 'off');

/** Trình duyệt chỉ cho phát tiếng sau một cử chỉ: gọi hàm này trong lúc xử lý cú bấm. */
export function primeAudio() {
  try {
    ctx ||= new (self.AudioContext || self.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {});
    clearTimeout(quiet);
    quiet = setTimeout(rest, QUIET_MS);
  } catch { /* máy không có Web Audio */ }
  return ctx;
}
/* Máy phát mở mãi thì loa và pin của máy không được nghỉ → im một lúc thì tạm dừng, cú bấm sau tự chạy lại.
   Đang có phiên thì KHÔNG dừng: chuông hết giờ reo mà không có cú bấm nào, có trình duyệt sẽ không cho chạy lại. */
const QUIET_MS = 20000;
let quiet = 0, inSession = () => false;
export const keepAudioFor = (fn) => { inSession = fn; };
function rest() {
  if (bed || inSession()) { quiet = setTimeout(rest, QUIET_MS); return; }
  if (ctx?.state === 'running') ctx.suspend()?.catch?.(() => {});
}

/* ---------- Hai viên gạch: nốt và tiếng xước ---------- */
function shape(g, t0, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}
function tone(c, at, { f, to = f, dur, gain, attack = 0.008, type = 'sine' }) {
  const t0 = c.currentTime + at, osc = c.createOscillator(), g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (to !== f) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  shape(g, t0, gain, attack, dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
let hiss = null;
function noiseBuffer(c) {
  if (hiss) return hiss;
  hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = hiss.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return hiss;
}
function scratch(c, at, { f, to = f, q = 1, dur, gain, attack = 0.01, type = 'bandpass' }) {
  const t0 = c.currentTime + at, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuffer(c); src.loop = true;
  flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t0);
  if (to !== f) flt.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  shape(g, t0, gain, attack, dur);
  src.connect(flt).connect(g).connect(c.destination);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
}

const FX = {
  // Bút đánh dấu: nét xuống ngắn, nét lên dài
  tick: (c) => { scratch(c, 0, { f: 2600, to: 3400, q: 1.4, dur: 0.06, gain: 0.1 }); scratch(c, 0.065, { f: 3000, to: 5200, q: 1.4, dur: 0.12, gain: 0.13 }); tone(c, 0, { f: 300, to: 190, dur: 0.07, gain: 0.05 }); },
  mini: (c) => scratch(c, 0, { f: 2600, to: 3800, q: 1.4, dur: 0.1, gain: 0.1 }),
  // Tẩy: tiếng trầm, xốp
  untick: (c) => scratch(c, 0, { f: 1500, to: 900, q: 0.8, dur: 0.16, gain: 0.05, attack: 0.03 }),
  // Đặt một vật nhỏ lên bàn gỗ
  drop: (c) => { tone(c, 0, { f: 420, to: 260, dur: 0.08, gain: 0.07, attack: 0.003 }); scratch(c, 0, { f: 1800, q: 0.9, dur: 0.03, gain: 0.04, attack: 0.002 }); },
  // Chuyển tab: hai tiếng gõ gỗ nhỏ, sang phải thì đi lên, sang trái thì đi xuống (cùng phía với cú trượt của trang)
  tab: (c, dir) => { (dir < 0 ? [587, 392] : [392, 587]).forEach((f, i) => tone(c, i * 0.05, { f, to: f * 0.88, dur: 0.1, gain: i ? 0.05 : 0.065, attack: 0.003 })); scratch(c, 0, { f: 2400, q: 0.9, dur: 0.03, gain: 0.035, attack: 0.002 }); },
  // Tab nhỏ, nút chọn: một tiếng gõ ngắn, cùng chất gỗ nhưng nhẹ hơn
  flick: (c) => { tone(c, 0, { f: 660, to: 560, dur: 0.06, gain: 0.05, attack: 0.003 }); scratch(c, 0, { f: 2800, q: 0.9, dur: 0.022, gain: 0.03, attack: 0.002 }); },
  // Quẹt diêm nhóm bếp
  strike: (c) => { scratch(c, 0, { f: 2200, to: 5200, q: 0.8, dur: 0.17, gain: 0.09, attack: 0.05 }); scratch(c, 0.14, { type: 'lowpass', f: 1400, to: 300, q: 0.5, dur: 0.75, gain: 0.12, attack: 0.06 }); },
  // Giọt mực rơi xuống giấy
  plip: (c) => { tone(c, 0, { f: 420, to: 980, dur: 0.07, gain: 0.05, attack: 0.004 }); tone(c, 0.05, { f: 700, to: 1250, dur: 0.06, gain: 0.025, attack: 0.004 }); },
  // Vò giấy: một chùm tiếng sột soạt ngắn, rồi ném
  crumple: (c) => { for (let i = 0; i < 9; i++) scratch(c, i * 0.036 + Math.random() * 0.02, { f: 1600 + Math.random() * 3800, q: 1.1, dur: 0.03 + Math.random() * 0.05, gain: 0.05 + Math.random() * 0.06, attack: 0.004 }); scratch(c, 0.36, { f: 700, to: 1700, q: 0.6, dur: 0.3, gain: 0.025, attack: 0.1 }); },
  // Con dấu do tay người bấm: tiếng đi đúng lúc chạm giấy, không trễ
  slam: (c) => { tone(c, 0, { f: 150, to: 55, dur: 0.22, gain: 0.22, attack: 0.003 }); scratch(c, 0, { type: 'lowpass', f: 1200, q: 0.5, dur: 0.08, gain: 0.14, attack: 0.002 }); },
  // Thổi than
  blow: (c) => scratch(c, 0, { type: 'lowpass', f: 500, to: 1500, q: 0.6, dur: 1.5, gain: 0.09, attack: 0.5 }),
  pause: (c) => { tone(c, 0, { f: 440, dur: 0.22, gain: 0.05 }); tone(c, 0.09, { f: 349, dur: 0.32, gain: 0.05 }); },
  resume: (c) => { tone(c, 0, { f: 349, dur: 0.22, gain: 0.05 }); tone(c, 0.09, { f: 440, dur: 0.32, gain: 0.05 }); },
  // Than bừng lên: Ngày Hồng, chạm mốc
  glow: (c) => [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(([f, at]) => { tone(c, at, { f, dur: 1, gain: 0.055, attack: 0.02 }); tone(c, at, { f: f * 2, dur: 0.5, gain: 0.012, attack: 0.01 }); }),
};
let miniOpen = () => false;
export const setMiniOpen = (fn) => { miniOpen = fn; };
/** Phát một âm thao tác. Tab đang ẩn thì im: tiếng bút từ một tab không ai nhìn chỉ gây giật mình. Trừ khi đồng hồ nổi đang mở: người ta đang nhìn và bấm ở đó. */
export function play(name, arg) {
  if (!fxOn() || (document.visibilityState === 'hidden' && !miniOpen())) return;
  try { const c = primeAudio(); if (c) FX[name]?.(c, arg); } catch { /* tiếng hỏng thì thao tác vẫn chạy */ }
}

/* ---------- Chuông: nơi gọi tự hỏi settings.sound ---------- */
export function chime() { // chuông gỗ hết phiên
  try { const c = primeAudio(); if (c) for (const [f, gain] of [[440, 0.12], [660, 0.07]]) tone(c, 0, { f, gain, dur: 1.2, attack: 0.012 }); } catch { /* bỏ qua */ }
}
export function restChime() { // hết giờ nghỉ: một nốt, nhẹ hơn
  try { const c = primeAudio(); if (c) tone(c, 0, { f: 523, gain: 0.07, dur: 0.9, attack: 0.012 }); } catch { /* bỏ qua */ }
}

/* ---------- Tiếng nền ----------
   Mỗi loại là MỘT đoạn 12 giây tính sẵn rồi lặp ngay trong máy phát của trình duyệt → không cần timer, tab ẩn vẫn đều. */
const LOOP_S = 12, RATE = 22050;
const loops = {};
function loopBuffer(kind) {
  if (loops[kind]) return loops[kind];
  const n = LOOP_S * RATE, fade = RATE / 2, raw = new Float32Array(n + fade);
  let low = 0, mid = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = Math.random() * 2 - 1;
    low += 0.02 * (w - low);
    mid += 0.35 * (w - mid);
    raw[i] = kind === 'fire' ? low * (1.5 + 0.5 * Math.sin((i / RATE) * 2 * Math.PI / 4)) : mid * 0.16 + low * 0.5;
  }
  // Củi nổ lách tách (thưa, to nhỏ khác nhau) · giọt mưa (dày, nhỏ)
  const pops = kind === 'fire' ? 70 : 420;
  for (let p = 0; p < pops; p++) {
    const at = Math.floor(Math.random() * n), big = Math.random() ** 3;
    const len = Math.floor(RATE * (kind === 'fire' ? 0.004 + big * 0.02 : 0.006)), amp = kind === 'fire' ? 0.12 + big * 0.55 : 0.02 + big * 0.07;
    for (let i = 0; i < len; i++) raw[at + i] += (Math.random() * 2 - 1) * amp * (1 - i / len) ** 2;
  }
  // Đuôi thừa trộn chéo vào đầu → chỗ lặp không nghe thấy mối nối
  const buf = new AudioBuffer({ length: n, sampleRate: RATE }), d = buf.getChannelData(0);
  d.set(raw.subarray(0, n));
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k); }
  return (loops[kind] = buf);
}
/** Tính sẵn đoạn tiếng nền lúc máy rảnh, để mở màn tập trung không bị khựng. */
export function warmAmbient() {
  if (ambientKind() === 'off') return;
  (self.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => { try { loopBuffer(ambientKind()); } catch { /* không có Web Audio */ } });
}
let bed = null; // { kind, src, g }
let bedWanted = false;
/** Bật/tắt tiếng nền theo phiên. Gọi lại nhiều lần với cùng trạng thái thì không làm gì. */
export function ambient(on) {
  bedWanted = on;
  const kind = on ? ambientKind() : 'off';
  if ((bed?.kind || 'off') === kind) return;
  try {
    if (bed) {
      const { src, g } = bed, t0 = ctx.currentTime;
      g.gain.setTargetAtTime(0, t0, 0.3);
      src.stop(t0 + 2);
      bed = null;
    }
    if (kind === 'off') return;
    const c = primeAudio();
    if (!c) return;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = loopBuffer(kind); src.loop = true;
    g.gain.value = 0;
    g.gain.setTargetAtTime(kind === 'fire' ? 0.3 : 0.35, c.currentTime, 0.6);
    src.connect(g).connect(c.destination);
    src.start();
    bed = { kind, src, g };
  } catch { bed = null; }
}
export function setAmbient(kind) { write('mach.ambient', AMBIENTS.includes(kind) ? kind : 'off'); ambient(bedWanted); }

// Đổi trang chạy ở sự kiện hashchange, sau cú bấm một nhịp: đánh thức máy phát ngay trong cú bấm để tiếng tab đầu tiên không bị trình duyệt chặn
document.addEventListener('click', (e) => { if (fxOn() && e.target.closest?.('a[href^="#/"]')) primeAudio(); }, { capture: true, passive: true });
// Mở lại app giữa phiên: trình duyệt giữ tiếng nền ở trạng thái chờ tới cú chạm đầu tiên
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { if (bed && ctx?.state !== 'running') primeAudio(); }, { capture: true, passive: true });
