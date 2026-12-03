// ui/onboarding.js — Hướng dẫn mở đầu (đề v8 · A2 → đề v13-4 Prompt 2 §7): 4 thẻ, góc trên luôn có "Bỏ qua".
// Bỏ qua / Esc / bấm nền mờ / xong đều ghi cờ mach.onboarded = 1 ngay. Mở lại (replay) từ Kho hoặc Cài đặt:
// không ghi đè cờ, không hỏi lại tên trên bìa. Không nhắc "Cloud / sắp có". Mọi con số đọc từ constants.js.
import { t } from '../i18n.js';
import { esc, icon, cleanNick, NICK_MAX } from './util.js';
import { mascot } from './mascot.js';

const FLAG = 'mach.onboarded';
export function isOnboarded() { try { return localStorage.getItem(FLAG) === '1'; } catch { return true; } }
export function markOnboarded() { try { localStorage.setItem(FLAG, '1'); } catch { /* bỏ qua */ } }

/** Có dữ liệu thật chưa? Người cũ đổi máy / vừa nhập sao lưu thì không có cờ local nhưng có dữ liệu → không làm phiền. */
export function hasUserHistory(d) {
  return (d.habits?.length || 0) > 0 || (d.tasks?.length || 0) > 0 || (d.logs?.length || 0) > 0
    || (d.sessions?.length || 0) > 0 || (d.notes?.size ?? Object.keys(d.notes || {}).length) > 0;
}

/**
 * @param {{ chooseFile: () => Promise<void>, download: () => Promise<void>, signIn?: () => Promise<void>, nickname?: string, saveNick?: (v: string) => Promise<void>, replay?: boolean }} acts
 * @returns {Promise<void>} xong khi người dùng đóng hướng dẫn
 */
export function runOnboarding({ chooseFile, download, signIn, nickname = '', saveNick, replay = false }) {
  const hasFsa = 'showSaveFilePicker' in self;
  const N = 4;
  const d = document.createElement('dialog');
  d.className = 'dialog onboarding';
  document.body.appendChild(d);
  let step = 1;
  let nick = cleanNick(nickname);
  /* Đề v11 §6.1: tiêu đề là NHÃN "Sổ của X" — không phải lời chào. Trống → tên app như cũ. */
  const title = () => (nick ? t('cover.title', { name: nick }) : t('app.name'));

  const cards = {
    1: () => `<p class="onb-name">${esc(title())}</p>
      <p class="slogan">${esc(t('app.slogan'))}</p>
      <p class="slogan-alt quiet small">${esc(t('app.sloganGenZ'))}</p>
      <p>${esc(t('onb.1.body'))}</p>
      ${replay ? '' : `<label class="onb-nick small">${esc(t('set.nick'))}<input name="nick" maxlength="${NICK_MAX}" autocomplete="nickname" value="${esc(nick)}"></label>`}`,
    2: () => `<div class="onb-row">${mascot('idle')}<div><h2>${esc(t('onb.2.title'))}</h2>
      <p>${esc(t('onb.2.body'))}</p></div></div>`,
    3: () => `<h2>${esc(t('onb.3.title'))}</h2><p>${esc(t('onb.3.body'))}</p>`,
    4: () => `<h2>${esc(t('onb.4.title'))}</h2><p>${esc(t('onb.4.body'))}</p><p class="quiet small">${esc(t('onb.4.foot'))}</p>`,
  };
  const actions = () => {
    if (step < N) return `<button type="button" class="primary" data-onb="next">${esc(t('onb.next'))}${icon.chevronRight}</button>`;
    if (replay) return `<button type="button" class="primary" data-onb="done">${esc(t('onb.done'))}</button>`;
    return `${hasFsa
        ? `<button type="button" class="primary" data-onb="choose">${esc(t('onb.3.choose'))}</button>`
        : `<button type="button" class="primary" data-onb="download">${esc(t('onb.3.download'))}</button>`}
       <button type="button" class="text-btn" data-onb="sync">${esc(t('onb.3.sync'))}</button>
       <button type="button" class="text-btn" data-onb="done">${esc(t('onb.3.later'))}</button>`;
  };

  const draw = () => {
    d.innerHTML = `<div class="dialog-inner onb-inner">
      <div class="onb-top"><span class="onb-step quiet small">${esc(t('onb.step', { i: step, n: N }))}</span>
        <button type="button" class="text-btn onb-skip" data-onb="done">${esc(t('onb.skip'))}</button></div>
      <div class="onb-card">${cards[step]()}</div>
      <div class="dialog-actions onb-actions">${actions()}</div>
    </div>`;
    d.querySelector('.onb-actions .primary')?.focus();
  };

  return new Promise((resolve) => {
    d.addEventListener('input', (e) => {
      if (e.target.name !== 'nick') return;
      nick = cleanNick(e.target.value);
      d.querySelector('.onb-name').textContent = title();
    });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      if (!replay) { markOnboarded(); if (nick !== cleanNick(nickname)) saveNick?.(nick); }
      if (d.open) d.close();
      d.remove();
      resolve();
    };
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(); }); // Esc = Bỏ qua
    d.addEventListener('click', async (e) => {
      if (e.target === d) { finish(); return; } // bấm nền mờ (ngoài .dialog-inner) = Bỏ qua
      const b = e.target.closest('[data-onb]');
      if (!b) return;
      const a = b.dataset.onb;
      if (a === 'next') { step++; draw(); return; }
      if (a === 'choose') { try { await chooseFile(); } catch { return; } } // huỷ hộp chọn file → ở lại thẻ cuối
      if (a === 'download') await download();
      finish();
      if (a === 'sync') signIn?.(); // mở thẳng nút Đăng nhập với Google
    });
    draw();
    d.showModal();
  });
}
