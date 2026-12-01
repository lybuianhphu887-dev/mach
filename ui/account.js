// ui/account.js — Cài đặt → Đồng bộ nhiều máy · Phòng đua · Nhắc buổi tối (đề v8 · B–D).
// Mặc định "Ẩn mình": chưa đăng nhập thì không có gì đi ra ngoài; không bắt đăng nhập.
import { syncStatus } from '../sync.js';
import { esc, fmtTime, fmtDay } from './util.js';
import { dayKey } from '../engine/dates.js';
import { t } from '../i18n.js';
import { REMIND_DEFAULT } from '../constants.js';

const LS_REMIND = 'mach.remind';
export const remindState = () => { try { return localStorage.getItem(LS_REMIND); } catch { return null; } };

export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self && isSecureContext;

function whenText(ms) {
  if (!ms) return '';
  return `${fmtDay(dayKey(ms), { day: 'numeric', month: 'numeric' })} ${fmtTime(ms)}`;
}

export function accountSections() {
  const s = syncStatus();
  const sync = s.signedIn
    ? `<p>${t('acc.on', { email: esc(s.user?.email || '') })}</p>
       <p class="quiet small">${s.busy ? t('acc.syncing') : s.error ? t(s.error === 'offline' ? 'acc.offline' : 'acc.error') : s.lastAt ? t('acc.last', { when: whenText(s.lastAt) }) : ''}</p>
       <div class="row-actions">
         <button type="button" data-act="sync-now">${t('acc.syncNow')}</button>
         <button type="button" class="text-btn" data-act="sync-signout">${t('acc.signOut')}</button>
         <button type="button" class="danger" data-act="account-delete">${t('acc.delete')}</button>
       </div>`
    : `<p class="quiet small">${t('acc.why')}</p>
       <div class="row-actions"><button type="button" data-act="sync-signin">${t('acc.signIn')}</button></div>
       <div id="gsi-btn" class="gsi-btn"></div>
       <p class="quiet small">${t('acc.offlineOk')}</p>`;

  const rooms = s.signedIn
    ? `<p class="quiet small">${t('room.why')}</p>
       <div class="row-actions">
         <button type="button" data-act="room-create">${t('room.create')}</button>
         <button type="button" data-act="room-join">${t('room.join')}</button>
         <a class="btn" href="#/room">${t('room.open')}</a>
       </div>`
    : `<p class="quiet small">${t('acc.needSync')}</p>`;

  const remindAt = remindState();
  let remind;
  if (!s.signedIn) remind = `<p class="quiet small">${t('remind.needSync')}</p>`;
  else if (!pushSupported()) remind = `<p class="quiet small">${t('remind.unsupported')}</p>`;
  else if (isIos() && !isStandalone()) remind = `<p class="quiet small">${t('remind.iosHome')}</p>`;
  else {
    remind = `<p class="quiet small">${t('remind.why')}</p>
      <form class="remind-form" data-form="remind-on" autocomplete="off">
        <label>${t('remind.at')} <input type="time" name="at" value="${esc(remindAt || REMIND_DEFAULT)}" required></label>
        <button type="submit" class="${remindAt ? '' : 'primary'}">${remindAt ? t('remind.save') : t('remind.on')}</button>
        ${remindAt ? `<button type="button" class="text-btn" data-act="remind-test">${t('remind.test')}</button>
          <button type="button" class="text-btn" data-act="remind-off">${t('remind.off')}</button>` : ''}
      </form>
      ${remindAt ? `<p class="quiet small">${t('remind.onAt', { at: esc(remindAt) })}</p>` : ''}`;
  }

  return `<section id="sync-section">
      <h2 class="sec-title">${t('acc.title')}</h2>${sync}
    </section>
    <section>
      <h2 class="sec-title">${t('room.title')}</h2>${rooms}
    </section>
    <section>
      <h2 class="sec-title">${t('remind.title')}</h2>${remind}
    </section>`;
}
