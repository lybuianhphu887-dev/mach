// ui/update.js — Báo bản mới (đề v8 · A5). NGUYÊN TẮC: không bao giờ tự tải lại trang.
// · SW mới tải xong thì nằm chờ (sw.js không tự skipWaiting). Thẻ "Có bản mới" ở góc dưới → người dùng bấm Cập nhật
//   → gửi SKIP_WAITING → controllerchange → tải lại ĐÚNG MỘT lần.
// · Đang dở tay (đang gõ, hộp thoại đang mở, Pomodoro đang chạy) → thẻ chờ tới lúc rảnh tay.
// · Bản vừa lên khác lastSeenVersion → thẻ "Có gì mới" một lần. Lần cài đầu: chỉ ghi lại phiên bản.
// · Tab khác nâng schema DB → đóng DB, chỉ cho Tải lại (bản cũ không được ghi đè dữ liệu đã nâng cấp).
import { APP_VERSION } from '../constants.js';
import { t, getLocale } from '../i18n.js';
import { esc } from './util.js';
import { ask } from './dialog.js';

const CHECK_EVERY_MS = 30 * 60 * 1000; // hỏi bản mới tối đa 1 lần / 30 phút
const LS_SEEN = 'mach.lastSeenVersion';
const isDev = () => location.hostname === 'localhost' || location.hostname === '127.0.0.1';

let reg = null, waiting = null, latest = null, dismissed = false, userAsked = false, lastCheck = 0, retry = null;
let isBusyHook = () => false;

/** Đọc changelog (mới nhất trước). no-store + sw.js để changelog đi mạng trước → lấy đúng bản mới. */
export async function loadChangelog() {
  try {
    const r = await fetch('./changelog.json', { cache: 'no-store' });
    if (!r.ok) return null;
    const list = await r.json();
    return Array.isArray(list) ? list : null;
  } catch { return null; }
}
const linesOf = (entry) => (entry ? entry[getLocale()] || entry.vi || [] : []).slice(0, 3);

/* ---------- Thẻ góc dưới (dùng chung cho "Có bản mới" và "Có gì mới") ---------- */
function card(id, title, lines, buttons) {
  document.getElementById(id)?.remove();
  const el = document.createElement('aside');
  el.id = id;
  el.className = 'corner-card';
  el.setAttribute('role', 'status');
  el.innerHTML = `<p class="cc-title">${esc(title)}</p>
    ${lines.length ? `<ul class="cc-lines">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    <div class="cc-actions">${buttons.map((b, i) => `<button type="button" data-i="${i}" class="${b.primary ? 'primary' : 'text-btn'}">${esc(b.label)}</button>`).join('')}</div>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) buttons[Number(b.dataset.i)].run(el, b);
  });
  document.body.appendChild(el);
  return el;
}

/** Đang dở tay: con trỏ trong ô nhập, hộp thoại đang mở, hoặc Pomodoro đang chạy. */
function busy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select, [contenteditable="true"]'))) return true;
  if (document.querySelector('dialog[open]')) return true;
  return !!isBusyHook();
}

function showUpdateCard() {
  if (!waiting || dismissed || userAsked) return;
  if (busy()) { clearTimeout(retry); retry = setTimeout(showUpdateCard, 3000); return; }
  const v = latest?.version;
  card('update-card', v ? t('update.title', { v }) : t('update.titleBare'), linesOf(latest), [
    { label: t('update.later'), run: (el) => { dismissed = true; el.remove(); } },
    { label: t('update.go'), primary: true, run: (el, b) => {
      userAsked = true; b.disabled = true;
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } },
  ]);
}

async function found(w) {
  waiting = w;
  latest = (await loadChangelog())?.[0] || null; // lỗi mạng → vẫn hiện thẻ, chỉ không có danh sách
  showUpdateCard();
}

function track(w) {
  if (!w) return;
  w.addEventListener('statechange', () => {
    if (w.state === 'installed' && navigator.serviceWorker.controller) found(w);
  });
}
function watch(r) {
  if (r.waiting && navigator.serviceWorker.controller) found(r.waiting);
  // Bản mới có thể đang tải dở đúng lúc app khởi động (updatefound đã bắn trước khi kịp nghe) → theo dõi luôn
  else if (r.installing) track(r.installing);
  r.addEventListener('updatefound', () => track(r.installing));
}

function check(force = false) {
  if (!reg || (!force && Date.now() - lastCheck < CHECK_EVERY_MS)) return;
  lastCheck = Date.now();
  reg.update().catch(() => {});
}

/* ---------- Thẻ "Có gì mới" (một lần sau khi lên bản) ---------- */
async function whatsNewOnce() {
  let seen = null;
  try { seen = localStorage.getItem(LS_SEEN); } catch { return; }
  try { localStorage.setItem(LS_SEEN, APP_VERSION); } catch { /* bỏ qua */ }
  if (!seen || seen === APP_VERSION) return; // lần cài đầu: không hiện (người mới đã có hướng dẫn mở đầu)
  const list = await loadChangelog();
  const entry = list?.find((e) => e.version === APP_VERSION) || null;
  const show = () => {
    if (busy()) { setTimeout(show, 3000); return; }
    card('whatsnew-card', t('update.newTitle', { v: APP_VERSION }), linesOf(entry), [
      { label: t('update.gotIt'), primary: true, run: (el) => el.remove() },
    ]);
  };
  show();
}

/** Cài đặt → Phiên bản · Xem có gì mới: tối đa 5 bản gần đây. */
export async function openChangelog() {
  const list = ((await loadChangelog()) || []).slice(0, 5);
  await ask({
    title: t('set.recent'),
    html: list.length ? list.map((e) => `<h3 class="cl-v">${esc(e.version)} <small class="quiet">${esc(e.date || '')}</small></h3>
      <ul class="cc-lines">${linesOf(e).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('') : '',
    buttons: [{ label: t('update.gotIt'), value: 1, primary: true }],
  });
}

/* ---------- Tab khác nâng schema DB ---------- */
function blockForDbUpgrade() {
  if (document.getElementById('db-upgraded')) return;
  const el = document.createElement('div');
  el.id = 'db-upgraded';
  el.className = 'db-upgraded';
  el.setAttribute('role', 'alertdialog');
  el.innerHTML = `<div class="db-up-box"><p>${esc(t('update.dbUpgraded'))}</p>
    <button type="button" class="primary">${esc(t('update.reload'))}</button></div>`;
  el.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(el);
  el.querySelector('button').focus();
}

/* ---------- Dev: ba con số phiên bản phải trùng nhau ---------- */
async function devVersionCheck() {
  if (!isDev()) return;
  try {
    const [list, sw] = await Promise.all([loadChangelog(), fetch('./sw.js', { cache: 'no-store' }).then((r) => r.text())]);
    const cache = (sw.match(/CACHE_VERSION\s*=\s*'([^']+)'/) || [])[1] || '';
    const log = list?.[0]?.version;
    if (cache !== `mach-v${APP_VERSION}` || log !== APP_VERSION) {
      console.error('%c[Nếp] Phiên bản lệch nhau! APP_VERSION=%s · CACHE_VERSION=%s · changelog.json[0]=%s',
        'color:#fff;background:#BE1A1A;padding:2px 6px;border-radius:3px', APP_VERSION, cache, log);
    }
  } catch { /* bỏ qua */ }
}

/** @param {{ isBusy: () => boolean }} hooks */
export function initUpdates({ isBusy } = {}) {
  if (isBusy) isBusyHook = isBusy;
  window.addEventListener('nep:db-upgraded', blockForDbUpgrade);
  devVersionCheck();
  whatsNewOnce();
  if (!('serviceWorker' in navigator) || !isSecureContext) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!userAsked) return; // KHÔNG tự tải lại: chỉ khi chính người dùng bấm Cập nhật
    userAsked = false;
    location.reload();
  });
  // updateViaCache: 'none' → luôn hỏi server sw.js mới, không lấy bản trong HTTP cache
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((r) => { reg = r; watch(r); check(true); })
    .catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
}
