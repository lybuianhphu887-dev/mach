// Mạch — app.js (Chặng 0)
// Chỉ dựng nền: theme, ngôn ngữ, đăng ký service worker, và một bảng tự kiểm để nghiệm thu.
// Chưa có schema, chưa có logic — những thứ đó thuộc Chặng 1–3.

import Dexie from './vendor/dexie.mjs';
import { t, applyI18n, getLocale, setLocale } from './i18n.js';
import { FORMULA_VERSION } from './constants.js';

const root = document.documentElement;

/* ---------- Theme Sáng / Tối ---------- */
const THEME_KEY = 'mach.theme';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');

function currentTheme() {
  return root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
}

function setTheme(next) {
  root.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* bỏ qua */ }
  renderThemeButton();
}

function renderThemeButton() {
  const btn = document.getElementById('btn-theme');
  btn.textContent = currentTheme() === 'dark' ? t('action.theme.toLight') : t('action.theme.toDark');
}

document.getElementById('btn-theme').addEventListener('click', () => {
  setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
});
darkQuery.addEventListener('change', renderThemeButton);

/* ---------- Ngôn ngữ VI / EN ---------- */
document.getElementById('btn-locale').addEventListener('click', () => {
  setLocale(getLocale() === 'vi' ? 'en' : 'vi');
  renderThemeButton();
  renderChecks();
});

/* ---------- Bảng tự kiểm (nghiệm thu Chặng 0) ---------- */
const state = { font: false, sw: 'pending', persisted: false };

function row(ok, text) {
  return `<li class="${ok ? '' : 'bad'}"><span class="mark">${ok ? '✓' : '·'}</span><span>${text}</span></li>`;
}

function renderChecks() {
  const swText = state.sw === 'ready' ? t('check.sw') : state.sw === 'none' ? t('check.swNone') : t('check.swPending');
  document.getElementById('checks').innerHTML = [
    row(state.font, t('check.font')),
    row(true, t('check.dexie', { v: Dexie.semVer })),
    row(state.sw === 'ready', swText),
    row(navigator.onLine, navigator.onLine ? t('check.network.online') : t('check.network.offline')),
    row(state.persisted, state.persisted ? t('check.storage') : t('check.storageNo')),
    `<li><span class="mark"></span><span>formulaVersion ${FORMULA_VERSION}</span></li>`,
  ].join('');
}

addEventListener('online', renderChecks);
addEventListener('offline', renderChecks);

// Font: chờ font tải xong rồi hỏi trình duyệt Lexend có thật sự dùng được không.
document.fonts.ready.then(() => {
  state.font = document.fonts.check('600 16px "Lexend"', 'Xin chào');
  renderChecks();
});

// Chỉ hỏi, không xin — storage.persist() thuộc Chặng 5.
navigator.storage?.persisted?.().then((p) => { state.persisted = p; renderChecks(); });

/* ---------- Service worker ---------- */
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => { state.sw = 'none'; renderChecks(); });
  navigator.serviceWorker.ready.then(() => { state.sw = 'ready'; renderChecks(); });
} else {
  state.sw = 'none';
}

/* ---------- Khởi động ---------- */
root.lang = getLocale();
applyI18n();
renderThemeButton();
renderChecks();
