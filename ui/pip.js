// ui/pip.js — cửa sổ nhỏ luôn nổi trên mọi cửa sổ khác (Document Picture-in-Picture: Chrome, Edge 116+, Firefox 151+ trên máy tính).
// File này chỉ lo cái cửa sổ: mở, mang theo style và chế độ sáng tối, đóng. Nội dung đồng hồ do focus.js vẽ.
// Cửa sổ thuộc về tab Nếp đã mở nó: đóng tab đó là nó đóng theo. Vị trí do người dùng kéo, trang web không được đặt.

export const pipSupported = () => 'documentPictureInPicture' in self && self.top === self;

let win = null;
export const pipWin = () => (win && !win.closed ? win : null);

const MIRROR = ['lang', 'data-theme', 'data-reduce', 'data-density'];
function mirror() {
  const w = pipWin();
  if (!w) return;
  const from = document.documentElement, to = w.document.documentElement;
  for (const k of MIRROR) { const v = from.getAttribute(k); if (v === null) to.removeAttribute(k); else if (to.getAttribute(k) !== v) to.setAttribute(k, v); }
}
const watch = new MutationObserver(mirror);

/** Phải gọi ngay trong một cú bấm. Trả về cửa sổ, hoặc null nếu trình duyệt từ chối. */
export async function openPip({ width, height, title, onClose }) {
  if (pipWin()) return win;
  let w;
  try { w = await self.documentPictureInPicture.requestWindow({ width, height }); } catch { return null; }
  win = w;
  const doc = w.document;
  doc.title = title;
  doc.body.className = 'pip-body';
  // Mang nguyên bộ style của trang sang (bản web: <link>, bản một file: <style>). Chờ nạp xong mới hiện, không nháy chữ trần.
  const waits = [];
  for (const el of document.querySelectorAll('link[rel="stylesheet"], head > style')) {
    const c = doc.importNode(el, true);
    if (el.href) { c.setAttribute('href', el.href); waits.push(new Promise((r) => { c.onload = c.onerror = r; })); }
    doc.head.appendChild(c);
  }
  mirror();
  watch.observe(document.documentElement, { attributes: true, attributeFilter: MIRROR });
  w.addEventListener('pagehide', () => { if (win === w) { win = null; watch.disconnect(); } onClose?.(); }, { once: true });
  await Promise.race([Promise.all(waits), new Promise((r) => { setTimeout(r, 800); })]);
  return pipWin();
}
export function closePip() { pipWin()?.close(); }
