// ui/onboarding.js — Hướng dẫn mở đầu (đề v8 · A2): 3 thẻ, góc trên luôn có "Bỏ qua".
// Xong hoặc bỏ qua đều ghi cờ mach.onboarded = 1. Không giảng luật ở đây — luật có dòng giải thích tại chỗ.
// Không nhắc "Cloud / đồng bộ / đăng nhập / sắp có". Mọi con số (nếu có) đọc từ constants.js.
import { t } from '../i18n.js';
import { esc, icon } from './util.js';
import { mascot } from './mascot.js';
import { WARMUP_MIN } from '../constants.js';

const FLAG = 'mach.onboarded';
export function isOnboarded() { try { return localStorage.getItem(FLAG) === '1'; } catch { return true; } }
export function markOnboarded() { try { localStorage.setItem(FLAG, '1'); } catch { /* bỏ qua */ } }

/**
 * @param {{ chooseFile: () => Promise<void>, download: () => Promise<void>, signIn?: () => Promise<void> }} acts
 * @returns {Promise<void>} xong khi người dùng đóng hướng dẫn
 */
export function runOnboarding({ chooseFile, download, signIn }) {
  const hasFsa = 'showSaveFilePicker' in self;
  const N = 3;
  const d = document.createElement('dialog');
  d.className = 'dialog onboarding';
  document.body.appendChild(d);
  let step = 1;

  const cards = {
    1: () => `<p class="onb-name">${esc(t('app.name'))}</p>
      <p class="slogan">${esc(t('app.slogan'))}</p>
      <p class="slogan-alt quiet small">${esc(t('app.sloganGenZ'))}</p>
      <p>${esc(t('onb.1.body'))}</p>`,
    2: () => `<div class="onb-row">${mascot('idle')}<div><h2>${esc(t('onb.2.title'))}</h2>
      <p>${esc(t('onb.2.body', { try: t('focus.try2', { n: WARMUP_MIN }) }))}</p></div></div>`,
    3: () => `<h2>${esc(t('onb.3.title'))}</h2><p>${esc(t('onb.3.body'))}</p>`,
  };
  const actions = () => step < N
    ? `<button type="button" class="primary" data-onb="next">${esc(t('onb.next'))}${icon.chevronRight}</button>`
    : `${hasFsa
        ? `<button type="button" class="primary" data-onb="choose">${esc(t('onb.3.choose'))}</button>`
        : `<button type="button" class="primary" data-onb="download">${esc(t('onb.3.download'))}</button>`}
       <button type="button" class="text-btn" data-onb="sync">${esc(t('onb.3.sync'))}</button>
       <button type="button" class="text-btn" data-onb="done">${esc(t('onb.3.later'))}</button>`;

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
    const finish = () => { markOnboarded(); if (d.open) d.close(); d.remove(); resolve(); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(); }); // Esc = Bỏ qua
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-onb]');
      if (!b) return;
      const a = b.dataset.onb;
      if (a === 'next') { step++; draw(); return; }
      if (a === 'choose') { try { await chooseFile(); } catch { return; } } // huỷ hộp chọn file → ở lại thẻ 3
      if (a === 'download') await download();
      finish();
      if (a === 'sync') signIn?.(); // mở thẳng nút Đăng nhập với Google
    });
    draw();
    d.showModal();
  });
}
