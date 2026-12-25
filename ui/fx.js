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
  const was = new Map(list().map((el) => [el, el.getBoundingClientRect()]));
  const out = change();
  if (!was.size) return out;
  const now = list().map((el) => [el, el.getBoundingClientRect()]); // đo hết rồi mới chạy: không xen kẽ đọc / ghi
  const moves = [];
  for (const [el, r] of now) {
    const old = was.get(el);
    if (!old) { if (seen(r)) el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); continue; }
    const dy = old.top - r.top;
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
  return out;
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
export function poke(el) {
  if (reduced()) return;
  el.animate([{ transform: 'none' }, { transform: 'scale(1.12, 0.84)', offset: 0.2 }, { transform: 'translateY(-14%) scale(0.94, 1.1) rotate(-5deg)', offset: 0.5 }, { transform: 'scale(1.06, 0.94)', offset: 0.78 }, { transform: 'none' }],
    { duration: 520, easing: 'ease-out', transformOrigin: 'bottom' });
  embers(el, 6);
}
