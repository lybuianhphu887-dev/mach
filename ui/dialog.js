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
 */
export function ask({ title = '', body = '', html = '', buttons = [], returnForm = false }) {
  const d = ensure();
  d.innerHTML = `
    <form method="dialog" class="dialog-inner">
      ${title ? `<h2>${esc(title)}</h2>` : ''}
      ${body ? `<p>${esc(body)}</p>` : ''}
      ${html}
      <div class="dialog-actions">
        ${buttons.map((b, i) => `<button value="${i}" class="${b.primary ? 'primary' : b.danger ? 'danger' : b.quiet ? 'text-btn' : ''}">${esc(b.label)}</button>`).join('')}
      </div>
    </form>`;
  return new Promise((resolve) => {
    const onClose = () => {
      d.removeEventListener('close', onClose);
      const i = d.returnValue;
      const value = i === '' || i == null || buttons[i] == null ? null : buttons[i].value;
      resolve(returnForm ? { value, form: d.querySelector('form') } : value);
    };
    d.returnValue = '';
    d.addEventListener('close', onClose);
    d.showModal();
    (d.querySelector('button.primary') || d.querySelector('button:not(.danger)'))?.focus();
  });
}

let toastTimer;
/** Một dòng nhỏ ở đáy màn hình, có thể kèm nút (Hoàn tác). */
export function toast(text, action) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  el.classList.add('show');
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('show'); action.run(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
}
