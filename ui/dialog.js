// ui/dialog.js — một hộp thoại tĩnh dùng chung. Không popup ăn mừng, không confetti.
import { esc } from './util.js';

let dlg;
function ensure() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'dialog';
  document.body.appendChild(dlg);
  return dlg;
}

/**
 * ask({ title, body, html, buttons: [{ label, value, primary }] }) → Promise<value | null>
 * Esc / bấm ra ngoài → null.
 * Nút có value null hoặc false là nút RÚT LUI (Huỷ, Đóng, Để sau): không gửi form, nên ô bắt buộc còn trống cũng không chặn được nó,
 * và phím Enter trong một ô nhập luôn rơi vào nút làm thật chứ không rơi vào Huỷ.
 */
export function ask({ title = '', body = '', html = '', buttons = [], returnForm = false, onOpen = null }) {
  const d = ensure();
  if (d.open) { d.returnValue = ''; d.close(); } // lần trước nhận null, không treo
  d.innerHTML = `
    <form method="dialog" class="dialog-inner">
      ${title ? `<h2>${esc(title)}</h2>` : ''}
      ${body ? `<p>${esc(body)}</p>` : ''}
      ${html}
      <div class="dialog-actions">
        ${buttons.map((b, i) => `<button ${b.value == null || b.value === false ? 'type="button" data-out ' : ''}value="${i}" class="${b.primary ? 'primary' : b.danger ? 'danger' : b.quiet ? 'text-btn' : ''}">${esc(b.label)}</button>`).join('')}
      </div>
    </form>`;
  // Giữ đúng form của lần mở NÀY: nếu một hộp thoại khác mở đè trước khi 'close' kịp chạy, không đọc nhầm form mới.
  const form = d.querySelector('form');
  form.addEventListener('click', (e) => { const out = e.target.closest('button[data-out]'); if (out) d.close(out.value); });
  return new Promise((resolve) => {
    const onClose = () => {
      d.removeEventListener('close', onClose);
      const i = d.returnValue;
      const value = i === '' || i == null || buttons[i] == null ? null : buttons[i].value;
      resolve(returnForm ? { value, form } : value);
    };
    d.returnValue = '';
    d.addEventListener('close', onClose);
    d.showModal();
    onOpen?.(d);
    (d.querySelector('button.primary') || d.querySelector('button:not(.danger)'))?.focus();
  });
}

let toastTimer;
/** Một dòng nhỏ ở đáy màn hình, có thể kèm nút (Hoàn tác). */
export function toast(text, action, ms = 5000) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  /* Hộp thoại modal làm phần còn lại của trang trơ (inert) → nút Hoàn tác phải nằm TRONG hộp đang mở mới bấm được */
  const host = document.querySelector('dialog[open]') || document.body;
  if (el.parentElement !== host) host.appendChild(el);
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  el.classList.add('show');
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('show'); action.run(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* ---------- Menu ⋯ (đề v9.1 §5.4): role="menu", Esc / bấm ngoài đóng, mũi lên/xuống di chuyển ----------
   items: [{ label, value, danger?, sep? }] → Promise<value | null>. Mục danger luôn ở cuối, cách bằng một vạch. */
let openMenu = null;
export function menu(anchor, items) {
  openMenu?.close(null);
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'pop-menu';
    m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) => `${it.sep ? '<hr role="separator">' : ''}<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'danger-item' : ''}" tabindex="-1">${esc(it.label)}</button>`).join('');
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const w = m.offsetWidth, h = m.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w));
    const top = r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4;
    m.style.left = `${left + scrollX}px`; m.style.top = `${top + scrollY}px`;
    const btns = [...m.querySelectorAll('[role="menuitem"]')];
    btns[0]?.focus();
    anchor.setAttribute('aria-expanded', 'true');
    const close = (v) => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key, true);
      m.remove(); anchor.setAttribute('aria-expanded', 'false');
      if (openMenu?.el === m) openMenu = null;
      if (v === null) anchor.focus?.();
      resolve(v);
    };
    const outside = (e) => { if (!m.contains(e.target)) close(null); };
    const key = (e) => {
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
      else if (e.key === 'Tab') close(null);
    };
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) close(items[Number(b.dataset.i)].value); });
    setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key, true); });
    openMenu = { el: m, close };
  });
}
