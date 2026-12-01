// ui/room.js — C · Phòng đua bạn bè (đề v8). Lưới 7 ngày, mỗi người một hàng, MỘT màu (tròn nếp / chưa) — không độ đậm.
// Xếp theo điểm; hoà thì chung hạng; không bao giờ có chữ "bét / thua". Tên thói quen người khác chỉ hiện khi chủ nhân bật.
// Thứ Hai: kết quả tạm. Chốt thật khi Chủ Nhật đã khoá sổ.
import { esc, fmtDay } from './util.js';
import { stamp } from './shelf.js';
import { t, getLocale } from '../i18n.js';
import { isSignedIn } from '../sync.js';
import { ROOM_MAX } from '../constants.js';

export const roomUi = { data: null, loading: false, error: null, sel: null, week: null };
const LS_COUNT = 'mach.rooms';
const LS_TAB = 'mach.roomTab';
/** Tab Phòng: mặc định hiện; người dùng gạt tắt ở Cài đặt → Giao diện. */
export function roomTabOn() { try { return localStorage.getItem(LS_TAB) !== '0'; } catch { return true; } }
export function setRoomTab(on) { try { if (on) localStorage.removeItem(LS_TAB); else localStorage.setItem(LS_TAB, '0'); } catch { /* bỏ qua */ } }

export function roomCount() { try { return Number(localStorage.getItem(LS_COUNT)) || 0; } catch { return 0; } }
export function setRoomData(data) {
  roomUi.data = data;
  try { localStorage.setItem(LS_COUNT, String(data?.rooms?.length || 0)); } catch { /* bỏ qua */ }
  if (!data?.rooms?.some((r) => r.id === roomUi.sel)) roomUi.sel = data?.rooms?.[0]?.id || null;
}
export const currentRoom = () => roomUi.data?.rooms?.find((r) => r.id === roomUi.sel) || null;

const STAMP_KEYS = { stake: 'room.st.stake', keep: 'room.st.keep', steady: 'room.st.steady', grit: 'room.st.grit' };
const wdShort = (k) => fmtDay(k, { weekday: 'short' });
const rangeText = (w) => `${fmtDay(w.from, { day: 'numeric', month: 'numeric' })} – ${fmtDay(w.to, { day: 'numeric', month: 'numeric' })}`;

export function renderRoom() {
  const intro = `<h2 class="sec-title">${t('room.title')}</h2><p class="room-intro">${t('room.why', { max: ROOM_MAX })}</p>`;
  // Chưa đăng nhập: giải thích + nút Google ngay tại đây. Không gửi gì lên server cho tới khi bấm.
  if (!isSignedIn()) {
    return `<div class="page room room-empty">${intro}
      <p class="quiet small">${t('room.needSignIn')}</p>
      <div class="row-actions"><button type="button" class="primary" data-act="sync-signin">${t('acc.signIn')}</button></div>
      <div id="gsi-btn" class="gsi-btn"></div></div>`;
  }
  const d = roomUi.data;
  if (!d) {
    return `<div class="page room">${roomUi.error
      ? `<p class="quiet">${t(roomUi.error === 'offline' ? 'room.offline' : 'room.loadError')}</p>
         <div class="row-actions"><button type="button" data-act="room-retry">${t('room.retry')}</button></div>`
      : `<p class="quiet">${t('room.loading')}</p>`}</div>`;
  }
  if (!d.rooms.length) {
    return `<div class="page room room-empty">${intro}
      <div class="row-actions"><button type="button" class="primary" data-act="room-create">${t('room.create')}</button>
      <button type="button" data-act="room-join">${t('room.join')}</button></div></div>`;
  }
  const r = currentRoom();
  const w = d.week;
  const me = r.members.find((m) => m.me);
  const tabs = d.rooms.length > 1
    ? `<div class="mtabs" role="tablist">${d.rooms.map((x) => `<button type="button" role="tab" class="mtab ${x.id === r.id ? 'on' : ''}" aria-selected="${x.id === r.id}" data-act="room-sel" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '';
  const head = `<tr><th></th><th class="rm-name"></th>${w.dates.map((k) => `<th class="rm-day ${k === d.today ? 'is-today' : ''}">${esc(wdShort(k))}</th>`).join('')}<th class="rm-score"></th><th></th></tr>`;
  const rows = r.members.map((m) => `<tr class="${m.me ? 'me' : ''}">
      <td class="rm-rank">${m.rank}</td>
      <td class="rm-name"><span>${esc(m.name)}</span>${m.habits?.length ? `<small class="quiet">${esc(m.habits.join(' · '))}</small>` : ''}</td>
      ${m.cells.map((c, i) => `<td class="rm-cell"><i class="rc ${c}" title="${esc(w.dates[i])}"></i></td>`).join('')}
      <td class="rm-score">${m.score}/7</td>
      <td class="rm-extra">${(m.stamps || []).map((s) => stamp(t(STAMP_KEYS[s]))).join('')}
        ${m.canKnock ? `<button type="button" class="text-btn" data-act="room-knock" data-id="${esc(m.id)}">${t('room.knock')}</button>` : ''}</td>
    </tr>`).join('');
  return `<div class="page room">
    <div class="rm-head">
      <h2 class="rm-title">${esc(r.name)}</h2>
      ${r.stake ? `<p class="rm-stake">${t('room.stakeIs', { s: esc(r.stake) })}</p>` : ''}
      <p class="quiet small">${t('room.code')} <strong class="rm-code">${esc(r.code)}</strong>
        <button type="button" class="link-btn" data-act="room-copy" data-code="${esc(r.code)}">${t('room.copy')}</button> · ${t('room.size', { n: r.members.length })}</p>
    </div>
    ${tabs}
    <div class="rm-week">
      <button type="button" class="link-btn" data-act="room-week" data-d="-7">${t('rv.prev')}</button>
      <span>${esc(rangeText(w))} · <strong>${w.final ? t('room.final') : t('room.provisional')}</strong></span>
      <button type="button" class="link-btn" data-act="room-week" data-d="7" ${w.to >= d.today ? 'disabled' : ''}>${t('rv.next')}</button>
    </div>
    <div class="rm-table-wrap"><table class="rm-table">${head}${rows}</table></div>
    <p class="quiet small">${t('room.rule')}</p>
    <div class="row-actions">
      <button type="button" data-act="room-card">${t('room.card')}</button>
      <button type="button" class="text-btn" data-act="room-create">${t('room.create')}</button>
      <button type="button" class="text-btn" data-act="room-join">${t('room.join')}</button>
    </div>
    <details class="rm-me">
      <summary>${t('room.mine')}</summary>
      <form class="rm-form" data-form="room-me" autocomplete="off">
        <label>${t('room.myName')} <input name="displayName" maxlength="40" value="${esc(me?.name || '')}"></label>
        <label class="chk"><input type="checkbox" name="acceptKnock" ${me?.settings?.acceptKnock ? 'checked' : ''}> ${t('room.acceptKnock')}</label>
        <label class="chk"><input type="checkbox" name="showHabits" ${me?.settings?.showHabits ? 'checked' : ''}> ${t('room.showHabits')}</label>
        <button type="submit">${t('common.save')}</button>
      </form>
      ${r.owner ? `<form class="rm-form" data-form="room-stake" autocomplete="off">
        <label>${t('room.stake')} <input name="stake" maxlength="80" value="${esc(r.stake)}" placeholder="${t('room.stakePh')}"></label>
        <button type="submit">${t('common.save')}</button></form>` : ''}
      <div class="row-actions">
        <button type="button" class="text-btn" data-act="room-leave">${t('room.leave')}</button>
        ${r.owner ? `<button type="button" class="danger" data-act="room-delete">${t('room.delete')}</button>` : ''}
      </div>
    </details>
  </div>`;
}

/* ---------- Thẻ PNG chốt tuần — vẽ bằng Canvas ngay trên máy ---------- */
export async function weekCardBlob() {
  const r = currentRoom(), w = roomUi.data.week;
  const css = getComputedStyle(document.documentElement);
  const v = (n, f) => (css.getPropertyValue(n).trim() || f);
  const paper = '#FDFBF4', ink = '#2A1A14', quiet = '#8A7F72', red = v('--red', '#BE1A1A'), amber = '#EDBF63', line = '#E3DAC4';
  const W = 1080, rowH = 84, top = 230, H = top + r.members.length * rowH + 120;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  await document.fonts?.ready;
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  g.fillStyle = ink; g.font = '600 56px Lora, serif'; g.fillText(r.name, 64, 104);
  g.fillStyle = quiet; g.font = '28px Lexend, sans-serif';
  g.fillText(`${rangeText(w)} · ${w.final ? t('room.final') : t('room.provisional')}${r.stake ? ` · ${r.stake}` : ''}`, 64, 152);
  const x0 = 400, cell = 52, gap = 12;
  g.font = '24px Lexend, sans-serif'; g.fillStyle = quiet;
  w.dates.forEach((k, i) => g.fillText(wdShort(k), x0 + i * (cell + gap) + 6, top - 20));
  r.members.forEach((m, j) => {
    const y = top + j * rowH;
    g.strokeStyle = line; g.lineWidth = 2; g.beginPath(); g.moveTo(64, y + rowH - 10); g.lineTo(W - 64, y + rowH - 10); g.stroke();
    g.fillStyle = quiet; g.font = '28px Lexend, sans-serif'; g.fillText(String(m.rank), 64, y + 44);
    g.fillStyle = ink; g.font = '500 30px Lexend, sans-serif'; g.fillText(m.name.slice(0, 16), 110, y + 44);
    m.cells.forEach((st, i) => {
      const x = x0 + i * (cell + gap);
      if (st === 'tron') { g.fillStyle = amber; g.fillRect(x, y + 8, cell, cell); }
      else { g.strokeStyle = line; g.setLineDash(st === 'future' ? [6, 6] : []); g.strokeRect(x + 1, y + 9, cell - 2, cell - 2); g.setLineDash([]); }
    });
    g.fillStyle = ink; g.font = '500 30px Lexend, sans-serif'; g.fillText(`${m.score}/7`, x0 + 7 * (cell + gap) + 12, y + 44);
    (m.stamps || []).slice(0, 2).forEach((s, si) => {
      const text = t(STAMP_KEYS[s]); const sx = W - 64 - (si + 1) * 150, sy = y + 6;
      g.save(); g.translate(sx + 66, sy + 30); g.rotate(-0.07);
      g.strokeStyle = red; g.lineWidth = 3; g.strokeRect(-66, -28, 132, 56);
      g.fillStyle = red; g.font = '600 22px Lexend, sans-serif'; g.textAlign = 'center'; g.fillText(text, 0, 8);
      g.restore();
    });
  });
  g.fillStyle = quiet; g.font = '24px Lora, serif'; g.textAlign = 'left';
  g.fillText(`${t('app.name')} — ${t('app.sloganShort')}`, 64, H - 48);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export function locale() { return getLocale(); }
