// Mạch — i18n.js
// Luật: mọi chữ hiện lên màn hình đều đi qua t(key). Không có ngoại lệ, kể cả "Hello".

const STORAGE_KEY = 'mach.locale';

export const dict = {
  vi: {
    'app.name': 'Mạch',
    'hello.title': 'Xin chào',
    'hello.sub': 'Chặng 0 — nền đã dựng. Font Lexend, chạy offline.',
    'action.theme.toLight': 'Sáng',
    'action.theme.toDark': 'Tối',
    'action.locale': 'EN',
    'check.font': 'Font Lexend',
    'check.dexie': 'Dexie {v}',
    'check.sw': 'Service worker · sẵn sàng offline',
    'check.swPending': 'Service worker · đang cài…',
    'check.swNone': 'Service worker · không khả dụng (cần https hoặc localhost)',
    'check.network.online': 'Đang có mạng',
    'check.network.offline': 'Đang offline',
    'check.storage': 'Bộ nhớ bền vững',
    'check.storageNo': 'Bộ nhớ bền vững · chưa được cấp (Chặng 5 xử lý)',
  },
  en: {
    'app.name': 'Mạch',
    'hello.title': 'Hello',
    'hello.sub': 'Stage 0 — foundation in place. Lexend font, works offline.',
    'action.theme.toLight': 'Light',
    'action.theme.toDark': 'Dark',
    'action.locale': 'VI',
    'check.font': 'Lexend font',
    'check.dexie': 'Dexie {v}',
    'check.sw': 'Service worker · offline ready',
    'check.swPending': 'Service worker · installing…',
    'check.swNone': 'Service worker · unavailable (needs https or localhost)',
    'check.network.online': 'Online',
    'check.network.offline': 'Offline',
    'check.storage': 'Persistent storage',
    'check.storageNo': 'Persistent storage · not granted yet (Stage 5)',
  },
};

export const LOCALES = Object.keys(dict);

function readSaved() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

let locale = (() => {
  const saved = readSaved();
  if (saved && dict[saved]) return saved;
  return (navigator.language || 'vi').toLowerCase().startsWith('vi') ? 'vi' : 'en';
})();

export function getLocale() { return locale; }

export function setLocale(next) {
  if (!dict[next]) return;
  locale = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* bỏ qua */ }
  document.documentElement.lang = next;
  applyI18n();
}

/**
 * t('check.dexie', { v: '4.4.7' }) → "Dexie 4.4.7"
 * Thiếu key ở ngôn ngữ hiện tại → lùi về tiếng Việt → lùi về chính key (dễ thấy để sửa).
 */
export function t(key, params) {
  let s = dict[locale][key] ?? dict.vi[key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
  return s;
}

/** Điền chữ cho mọi phần tử có data-i18n="key". */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
