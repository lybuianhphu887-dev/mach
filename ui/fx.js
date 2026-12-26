// ui/fx.js — chuyển động cần JS. Thứ gì CSS tự làm được thì nằm ở cuối style.css.
// Ba luật: chỉ transform / opacity / clip-path · chạy XONG là dọn sạch, không để lại node hay style · hỏi reduced() trước.
// Hai ẩn dụ giữ đúng việc: MỰC cho hành động (đánh dấu, gạch ngang), TÀN THAN cho phần thưởng (Ngày Hồng, chạm mốc).
import { reduced } from './util.js';

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const seen = (r) => r.bottom > 0 && r.top < innerHeight && r.width > 0;

/** Chạy `change` (đổi thứ tự / thêm / bớt dòng), rồi cho từng dòng trượt từ chỗ cũ tới chỗ mới. Dòng mới thì hiện dần.
 *  Node nào giữ được thì trượt: danh sách phải được vẽ lại bằng morph hoặc insertBefore, không phải innerHTML. */
export function flip(host, selector, change, { delay = 0 } = {}) {
  if (!host || reduced() || document.visibilityState === 'hidden') return change();
  const list = () => [...host.querySelectorAll(selector)].slice(0, 80);
  const before = list();
  const was = batch ? batch.was : new Map(before.map((el) => [el, el.getBoundingClientRect()]));
  const out = change();
  if (!before.length) return out;
  const wait = Math.max(delay, heldUntil - performance.now());
  const measure = () => { const now = list().map((el) => [el, el.getBoundingClientRect()]); return () => settle(now, was, wait); };
  if (batch) batch.after.push(measure); else measure()();
  return out;
}
/** Gộp nhiều lần sửa trang vào một nhịp: đo mọi dòng MỘT lần trước khi sửa, một lần sau khi sửa xong, rồi mới chạy chuyển động.
 *  Không gộp thì mỗi flip bắt trình duyệt tính lại bố cục cả trang hai lần. */
let batch = null;
export function together(run) {
  if (batch || reduced() || document.visibilityState === 'hidden') return run();
  const mine = batch = { was: new Map(), after: [] };
  for (const el of document.querySelectorAll('.habit-rows > li, #out > *, #tasks > li, .rt-list > li')) mine.was.set(el, el.getBoundingClientRect());
  try { return run(); } finally {
    batch = null;
    mine.after.map((measure) => measure()).forEach((go) => go());
  }
}
let heldUntil = 0; // giấy đang bị vò tại chỗ: các dòng dưới đợi nó đi rồi mới dồn lên
function settle(now, was, delay) {
  const moves = [], shift = new Map(); // shift: phần tử → nó dời bao xa so với màn hình
  /** Khối chứa nó cũng đang trượt thì nó chỉ trượt phần còn lại, không cộng dồn hai lần. */
  const carried = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (shift.has(p)) return shift.get(p); return 0; };
  for (const [el, r] of now) {
    const old = was.get(el);
    if (!old) { if (seen(r)) el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); continue; }
    const own = old.top - r.top, dy = own - carried(el);
    shift.set(el, own);
    if (Math.abs(dy) >= 1 && old.width && (seen(old) || seen(r))) moves.push([el, dy]);
  }
  // Dòng nhảy xa nhất (đi xuống nếu ngang nhau) mờ đi trong lúc băng qua các dòng khác: hai hàng chữ không đè lên nhau
  const far = moves.length > 1 && moves.reduce((m, x) => (Math.abs(x[1]) > Math.abs(m[1]) + 1 || (Math.abs(Math.abs(x[1]) - Math.abs(m[1])) <= 1 && x[1] < m[1]) ? x : m));
  const crossing = far && moves.some((m) => Math.sign(m[1]) !== Math.sign(far[1]));
  for (const m of moves) {
    const from = `translateY(${m[1]}px)`;
    if (m === far && crossing) m[0].animate([{ transform: from, opacity: 1 }, { transform: from, opacity: 0, offset: 0.3 }, { transform: 'translateY(-8px)', opacity: 0, offset: 0.55 }, { transform: 'none', opacity: 1 }], { duration: 460, delay, fill: 'backwards' });
    else m[0].animate([{ transform: from }, { transform: 'none' }], { duration: 340, delay: delay + (crossing ? 110 : 0), easing: EASE, fill: 'backwards' });
  }
}
/** Nảy một cái (cùng nhịp với pop-ink cũ), không ép trình duyệt tính lại bố cục. */
export function pop(el) {
  if (el && !reduced()) el.animate([{ transform: 'scale(0.82)' }, { transform: 'scale(1.14)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 360, easing: EASE });
}

/* ---------- Hạt: mực văng và tàn than ---------- */
function layer() {
  let el = document.getElementById('fx');
  if (!el) { el = document.createElement('div'); el.id = 'fx'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  return el;
}
function bit(cls, x, y, frames, opts) {
  const el = document.createElement('i');
  el.className = cls;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  layer().appendChild(el);
  const a = el.animate(frames, { fill: 'both', ...opts });
  a.onfinish = a.oncancel = () => el.remove();
}
const centre = (el) => { const r = el?.getBoundingClientRect(); return r && seen(r) ? [r.left + r.width / 2, r.top + r.height / 2, r] : null; };

/** Mực văng quanh ô vừa đánh dấu: một vòng loang và bảy giọt nhỏ. */
export function ink(el) {
  const at = !reduced() && centre(el);
  if (!at) return;
  const [x, y, r] = at, R = r.width / 2;
  bit('fx-ring', x, y, [{ transform: `translate(-50%, -50%) scale(${(R / 20).toFixed(2)})`, opacity: 0.5 }, { transform: `translate(-50%, -50%) scale(${((R / 20) * 1.8).toFixed(2)})`, opacity: 0 }], { duration: 420, easing: EASE });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.6, d = R * (1.35 + Math.random() * 0.6), s = 0.5 + Math.random() * 0.7;
    const p = (k) => `translate(-50%, -50%) translate(${(Math.cos(a) * d * k).toFixed(1)}px, ${(Math.sin(a) * d * k).toFixed(1)}px)`;
    bit('fx-ink', x, y, [{ transform: `${p(0.6)} scale(${s})`, opacity: 0.9 }, { transform: `${p(1)} scale(0)`, opacity: 0.7 }], { duration: 380 + Math.random() * 160, easing: EASE });
  }
}

/** Tàn than bay lên từ một chỗ. Phần thưởng, nên hiếm: Ngày Hồng và lúc một phiên tập trung trọn vẹn. */
export function embers(el, n = 16) {
  const at = !reduced() && document.visibilityState === 'visible' && centre(el);
  if (!at) return;
  const [x, y, r] = at;
  for (let i = 0; i < n; i++) {
    const x0 = (Math.random() - 0.5) * r.width, drift = (Math.random() - 0.5) * 90, up = 90 + Math.random() * 150, s = 0.6 + Math.random();
    const p = (k, sway) => `translate(-50%, -50%) translate(${(x0 + drift * k + sway).toFixed(1)}px, ${(-up * k).toFixed(1)}px)`;
    bit('fx-ember', x, y, [
      { transform: `${p(0, 0)} scale(0)`, opacity: 0 },
      { transform: `${p(0.2, 5)} scale(${s})`, opacity: 1, offset: 0.2 },
      { transform: `${p(0.6, -7)} scale(${s * 0.8})`, opacity: 0.8, offset: 0.6 },
      { transform: `${p(1, 4)} scale(0)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 900, delay: Math.random() * 350, easing: 'ease-out' });
  }
}

/** Nét mực gạch ngang tên việc vừa xong. Tên dài hơn một dòng thì bỏ qua (gạch của CSS hiện ngay). */
export function strike(el) {
  if (!el || reduced()) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = range.getClientRects();
  if (rects.length !== 1) return;
  el.style.setProperty('--strike-w', `${rects[0].width}px`);
  el.classList.add('inking');
  setTimeout(() => { el.classList.remove('inking'); el.style.removeProperty('--strike-w'); }, 300);
}

/** Vạch dưới tên tab trượt từ tab cũ sang tab mới. */
export function slideNav(from, to) {
  if (!from || !to || from === to || reduced()) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width || Math.abs(a.top - b.top) > 2) return;
  to.animate([{ transform: `translateX(${a.left - b.left}px) scaleX(${a.width / b.width})` }, { transform: 'none' }], { duration: 340, easing: EASE, pseudoElement: '::before' });
}

/** Đổi sáng / tối: màu mới loang ra từ nút vừa bấm. Trình duyệt chưa có View Transitions thì đổi thẳng. */
export function inkSwap(el, change) {
  if (reduced() || !document.startViewTransition || !el) { change(); return; }
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(change);
  vt.ready.then(() => document.documentElement.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => {});
  vt.finished.catch(() => {});
}

/** Giọt mực bay từ việc vừa xong sang nếp nó gắn vào: cho thấy hai chỗ dính nhau. Tới nơi thì loang. */
export function fly(from, to, land) {
  const a = !reduced() && from, b = !reduced() && centre(to);
  if (!a || !b) { land?.(); return; }
  const dx = b[0] - a[0], dy = b[1] - a[1], lift = -Math.min(90, 30 + Math.abs(dx) * 0.12);
  const p = (x, y, s) => ({ transform: `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s})` });
  bit('fx-drop', a[0], a[1], [p(0, 0, 0.4), { ...p(dx * 0.5, dy * 0.5 + lift, 1.15), offset: 0.5 }, p(dx, dy, 0.7)], { duration: 440, easing: 'cubic-bezier(0.45, 0, 0.4, 1)' });
  setTimeout(() => { ink(to); land?.(); }, 420);
}
/** Tâm của một phần tử lúc này: lấy TRƯỚC khi đổi dữ liệu, vì dòng sắp trượt đi. */
export const spot = (el) => centre(el);

/** Chọc bé than: nhún một cái, bắn vài tàn. */
export function poke(el, sparks = 6) {
  if (reduced()) return;
  el.animate([{ transform: 'none' }, { transform: 'scale(1.12, 0.84)', offset: 0.2 }, { transform: 'translateY(-14%) scale(0.94, 1.1) rotate(-5deg)', offset: 0.5 }, { transform: 'scale(1.06, 0.94)', offset: 0.78 }, { transform: 'none' }],
    { duration: 520, easing: 'ease-out', transformOrigin: 'bottom' });
  embers(el, sparks);
}

/* ==================== 1.18 · Đồ vật có thật: vò, đóng dấu, thổi ==================== */

/** Đổi tab: trang cũ đi ngay, trang mới trượt nhẹ vào theo phía của tab vừa bấm. Chỉ một lớp chuyển động, không bao giờ có hai trang chồng nhau
 *  (Phú đã bỏ kiểu lật trang sách vì nặng và rối). */
let sliding = null;
export function slideIn(main, dir) {
  if (reduced()) return;
  sliding?.cancel();
  sliding = main.animate([{ opacity: 0, transform: `translateX(${dir < 0 ? -14 : 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE });
}

/** Vò tờ giấy ghi việc rồi ném khỏi bàn. `at` = spot() của dòng, lấy trước khi xoá. */
export function crumple(at, text) {
  if (!at || reduced()) return;
  const [x, y, r] = at, paper = document.createElement('i'), N = 18;
  heldUntil = performance.now() + 230;
  paper.className = 'fx-paper';
  paper.textContent = text;
  Object.assign(paper.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  layer().appendChild(paper);
  // Cùng số đỉnh ở mọi nhịp thì clip-path mới nội suy được: đi vòng quanh mép giấy, càng vò càng méo và gần tròn
  const poly = (tight) => `polygon(${Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s));
    const jag = tight ? 1 - Math.random() * 0.3 * tight : 1, rx = (c * k * (1 - tight) + c * (17 / (r.width / 2)) * tight) * jag, ry = (s * k * (1 - tight) + s * Math.min(1, 17 / (r.height / 2)) * tight) * jag;
    return `${(50 + rx * 50).toFixed(1)}% ${(50 + ry * 50).toFixed(1)}%`;
  }).join(',')})`;
  const a = paper.animate([
    { clipPath: poly(0), transform: 'none', color: 'var(--ink)' },
    { clipPath: poly(0.45), transform: 'rotate(-1.5deg) scale(0.97, 1.06)', offset: 0.35, color: 'transparent' },
    { clipPath: poly(0.75), transform: 'rotate(5deg) scale(0.98)', offset: 0.65 },
    { clipPath: poly(1), transform: 'rotate(-12deg)', color: 'transparent' },
  ], { duration: 340, easing: 'ease-in', fill: 'both' });
  a.onfinish = a.oncancel = () => {
    paper.remove();
    const far = Math.min(innerWidth - x - 30, 160 + Math.random() * 120), fall = innerHeight - y + 60, T = 760;
    const wrap = document.createElement('i'), ball = document.createElement('i');
    wrap.className = 'fx-throw'; ball.className = 'fx-ball';
    Object.assign(wrap.style, { left: `${x}px`, top: `${y}px` });
    wrap.appendChild(ball); layer().appendChild(wrap);
    wrap.animate([{ transform: 'none' }, { transform: `translateX(${far}px)` }], { duration: T, fill: 'both' });
    const b = ball.animate([
      { transform: 'translate(-50%, -50%) rotate(0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: 'translate(-50%, calc(-50% - 70px)) rotate(200deg)', offset: 0.36, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
      { transform: `translate(-50%, calc(-50% + ${fall}px)) rotate(620deg)` },
    ], { duration: T, fill: 'both' });
    b.onfinish = b.oncancel = () => wrap.remove();
  };
}

/** Sóng lan qua lưới từ một ô, như giọt mực rơi xuống giấy. reach: số ô tính từ tâm. */
export function ripple(cell, reach = 5, amp = 0.34) {
  const svg = !reduced() && cell?.ownerSVGElement;
  if (!svg) return;
  const n = (el, k) => Number(el.getAttribute(k)), cx = n(cell, 'x'), cy = n(cell, 'y'), step = n(cell, 'width') + 4;
  for (const el of svg.querySelectorAll('rect.cell')) {
    const d = Math.hypot(n(el, 'x') - cx, n(el, 'y') - cy) / step;
    if (d > reach || d === 0) continue;
    const k = amp * (1 - d / (reach + 1));
    el.animate([{ transform: 'none' }, { transform: `scale(${1 - k})`, offset: 0.35 }, { transform: `scale(${1 + k * 0.4})`, offset: 0.7 }, { transform: 'none' }], { duration: 420, delay: d * 42, easing: 'ease-out' });
  }
}

/** Con dấu gỗ nện xuống, để lại mực. `land` chạy đúng lúc chạm giấy. */
export function press(seal, card, land) {
  if (reduced() || !seal) { land(); return; }
  const rest = 'translate(-50%, 0) rotate(8deg)';
  const a = seal.animate([{ transform: rest }, { transform: 'translate(-50%, -16px) rotate(13deg)', offset: 0.45 }, { transform: 'translate(-50%, 27px) rotate(-4deg)' }], { duration: 230, easing: 'cubic-bezier(0.5, 0, 0.9, 0.4)', fill: 'forwards' });
  a.onfinish = () => {
    land();
    card?.animate([{ transform: 'none' }, { transform: 'translateY(3px) rotate(0.15deg)' }, { transform: 'translateY(-1px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  };
}

/* ---------- Bé than sống ----------
   Mắt nhìn theo con trỏ. Bấm: nhún một cái. GIỮ: thổi than, càng lâu càng rực, thả ra thì tàn bay lên. */
let eyeFrame = 0;
export function wakeMascots({ onPoke, onBlow }) {
  const pets = document.getElementsByClassName('mascot'); // danh sách sống: không có bé nào trên màn thì rê chuột không tốn gì
  addEventListener('pointermove', (e) => {
    if (eyeFrame || !pets.length || e.pointerType !== 'mouse' || reduced()) return;
    eyeFrame = requestAnimationFrame(() => {
      eyeFrame = 0;
      const look = [...pets].slice(0, 6).map((m) => [m, m.getBoundingClientRect()]);
      for (const [m, r] of look) {
        if (!seen(r)) continue;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, far = Math.min(1, d / 160);
        m.style.setProperty('--ex', `${((dx / d) * 2.4 * far).toFixed(2)}px`);
        m.style.setProperty('--ey', `${((dy / d) * 1.8 * far).toFixed(2)}px`);
      }
    });
  }, { passive: true });
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('.mascot')) e.preventDefault(); }); // giữ ngón tay trên điện thoại không bật menu ảnh
  document.addEventListener('pointerdown', (e) => {
    const m = e.target.closest?.('.mascot');
    if (!m || e.button) return;
    const t0 = performance.now(), dial = m.closest('.focus-dial');
    let puff = null;
    const start = setTimeout(() => {
      onBlow?.();
      if (reduced()) return;
      puff = m.animate([{ transform: 'none' }, { transform: 'scale(1.32, 1.26)' }], { duration: 1600, easing: EASE, fill: 'forwards' });
      dial?.classList.add('blowing');
    }, 260);
    const end = () => {
      for (const ev of ['pointerup', 'pointercancel']) removeEventListener(ev, end);
      clearTimeout(start);
      const held = performance.now() - t0;
      if (held < 260) { poke(m); onPoke?.(); return; }
      dial?.classList.remove('blowing');
      puff?.cancel();
      poke(m, Math.round(8 + Math.min(1, held / 1800) * 26));
    };
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, end);
  });
}

/* ---------- Giọt mực: màn tập trung loang ra từ chỗ vừa bấm ---------- */
let tap = null;
addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { capture: true, passive: true });
const tapPoint = () => (tap && performance.now() - tap.at < 1500 ? tap : { x: innerWidth / 2, y: innerHeight / 2 }); // phím tắt, mở lại app: giữa màn
const circle = (r, p) => `circle(${Math.ceil(r)}px at ${Math.round(p.x)}px ${Math.round(p.y)}px)`;
const reach = (p) => Math.hypot(Math.max(p.x, innerWidth - p.x), Math.max(p.y, innerHeight - p.y));
let flood = null;
function stopFlood(el) {
  if (flood) { flood.onfinish = null; flood.cancel(); flood = null; }
  el.classList.remove('closing');
}
/** Lớp phủ vừa hiện: loang từ chỗ bấm ra kín màn. Loang xong là gỡ mặt nạ; giữ nó suốt phiên thì trình duyệt phải cắt lại cả màn ở mỗi khung hình. */
export function inkOpen(el) {
  stopFlood(el);
  if (reduced()) return;
  const p = tapPoint();
  flood = el.animate({ clipPath: [circle(0, p), circle(reach(p), p)] }, { duration: 620, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' });
}
/** Lớp phủ vừa đóng: rút về `near` (nút đồng hồ), xong mới ẩn hẳn. */
export function inkClose(el, near) {
  stopFlood(el);
  if (reduced() || document.visibilityState === 'hidden') return;
  const c = centre(near), p = c ? { x: c[0], y: c[1] } : tapPoint();
  el.classList.add('closing');
  flood = el.animate({ clipPath: [circle(reach(p), p), circle(0, p)] }, { duration: 460, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' });
  flood.onfinish = () => stopFlood(el);
}
