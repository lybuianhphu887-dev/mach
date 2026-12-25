// ui/morph.js — vẽ lại mà KHÔNG thay node (1.14).
// Chuỗi HTML mới được so với cây đang có, chỗ nào khác mới đổi. Nhờ vậy dữ liệu của máy khác hay tab khác tới giữa chừng thì chữ đang gõ,
// bộ gõ tiếng Việt đang ghép dấu, tiêu điểm bàn phím và vị trí cuộn của lưới đều ở nguyên; trình duyệt cũng không phải dàn lại cả trang.
// Hai cờ trong markup: data-foreign = node do module khác gắn vào, để yên · data-keep = ruột do bên ngoài dựng (nút Google), để yên.

const attr = (el, k) => el.getAttribute(k) || '';
/** Khoá = id, hoặc mã bản ghi mà dòng đó đang hiện. Dòng danh sách không mang mã thì lấy mã ở nút đầu tiên của nó: dòng nào giữ nút của dòng đó.
    Không có khoá thì các dòng chỉ đổi chữ cho nhau, và nút Xoá vừa bấm có thể thành nút Xoá của dòng khác. */
const keyOf = (n) => n.id || attr(n, 'data-tid') || attr(n, 'data-hid') || attr(n, 'data-form') + attr(n, 'data-pid')
  || (n.nodeName === 'LI' && n.querySelector('[data-id]')?.getAttribute('data-id')) || '';
/** Hai node "cùng một chỗ" khi cùng thẻ, cùng khoá và cùng lớp đầu tiên. */
const kind = (n) => (n.nodeType !== 1 ? String(n.nodeType) : `${n.nodeName}|${keyOf(n)}|${attr(n, 'class').split(' ', 1)[0]}`);
const foreign = (n) => n.nodeType === 1 && n.hasAttribute('data-foreign');
const typing = (el) => el === document.activeElement && el.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select');

function patchNode(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.hasAttribute('data-hold') || a.isEqualNode(b)) return; // data-hold: đang sửa tại chỗ (đổi tên việc)
  const was = { value: attr(a, 'value'), checked: a.hasAttribute('checked') };
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  if (a.hasAttribute('data-keep')) return;
  // Giá trị mặc định đổi thì ô nhập theo; ô đang gõ dở thì không ai được đụng vào. Mới đặt con trỏ mà chưa gõ gì thì vẫn theo:
  // để nguyên chữ cũ là lát nữa chữ cũ bị lưu đè lên bản vừa về.
  if (a.nodeName === 'INPUT') {
    if (attr(b, 'value') !== was.value && (!typing(a) || a.value.trim() === was.value.trim())) a.value = b.value;
    if (b.hasAttribute('checked') !== was.checked) a.checked = b.checked;
    return;
  }
  if (a.nodeName === 'TEXTAREA' || a.nodeName === 'SELECT') {
    if (typing(a)) return;
    a.innerHTML = b.innerHTML;
    a.value = b.value;
    return;
  }
  patchKids(a, b);
}

function patchKids(a, b) {
  const next = [...b.childNodes];
  const kinds = next.map(kind);
  let at = a.firstChild;
  const skip = () => { while (at && foreign(at)) at = at.nextSibling; };
  next.forEach((n, i) => {
    skip();
    if (at && kind(at) === kinds[i]) { const cur = at; at = at.nextSibling; patchNode(cur, n); return; }
    // n là node mới chen vào, hoặc bản cũ của nó nằm ở phía sau
    let hit = null;
    for (let s = at?.nextSibling; s; s = s.nextSibling) if (!foreign(s) && kind(s) === kinds[i]) { hit = s; break; }
    if (!hit) { a.insertBefore(n, at); return; }
    // Bỏ các node cũ đứng trước mà bản mới không còn dùng → hit khỏi phải dời chỗ (dời là mất tiêu điểm và vị trí cuộn)
    while (at !== hit && !foreign(at) && kinds.indexOf(kind(at), i + 1) < 0) { const gone = at; at = at.nextSibling; gone.remove(); }
    // Dời node đang giữ con trỏ là trình duyệt cắt ngang ô đang gõ → để nó đứng yên, dời các node đứng trước ra sau nó.
    if (hit !== at && hit.contains(document.activeElement)) {
      const after = hit.nextSibling;
      for (let s = at; s !== hit;) { const pass = s; s = s.nextSibling; if (!foreign(pass)) a.insertBefore(pass, after); }
      at = hit;
    }
    if (hit !== at) a.insertBefore(hit, at); else at = at.nextSibling;
    patchNode(hit, n);
  });
  while (at) { const gone = at; at = at.nextSibling; if (!foreign(gone)) gone.remove(); }
}

/** Đổi ruột của host thành `html`. Kết quả giống hệt host.innerHTML = html, chỉ khác là node nào giữ được thì giữ. */
export function morph(host, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const had = document.activeElement;
  patchKids(host, tpl.content);
  if (had && had !== document.activeElement && host.contains(had)) had.focus({ preventScroll: true });
}
