// ui/room.js — C · Phòng đua bạn bè (đề v8). Lưới 7 ngày, mỗi người một hàng, MỘT màu (tròn nếp / chưa) — không độ đậm.
// Xếp theo điểm; hoà thì chung hạng; không bao giờ có chữ "bét / thua". Tên thói quen người khác chỉ hiện khi chủ nhân bật.
// Thứ Hai: kết quả tạm. Chốt thật khi Chủ Nhật đã khoá sổ.
// Đề v9.1 §9: Phòng Nếp (ngày tròn nếp, x/7) · Phòng Cày (phút tập trung, '4g 10p'). Phòng không bao giờ chảy ngược vào sổ.
import { esc, fmtDay, icon, fmtDur, cleanNick, goalSetsOf, goalNamesOf } from './util.js';
import { activeHabits, store } from '../store.js';
import { goalMapOf } from '../daysum.js';
import { stamp } from './shelf.js';
import { t, getLocale } from '../i18n.js';
import { corner } from './art.js';
import { isSignedIn } from '../sync.js';
import { ROOM_MAX } from '../constants.js';
import { roomTaskRooms } from '../roomtasks.js';

export const roomUi = { data: null, loading: false, error: null, sel: null, week: null, meOpen: false };
const LS_TAB = 'mach.roomTab';
/** Tab Phòng: mặc định hiện; người dùng gạt tắt ở Cài đặt → Giao diện. */
export function roomTabOn() { try { return localStorage.getItem(LS_TAB) !== '0'; } catch { return true; } }
export function setRoomTab(on) { try { if (on) localStorage.removeItem(LS_TAB); else localStorage.setItem(LS_TAB, '0'); } catch { /* bỏ qua */ } }

export function setRoomData(data) {
  roomUi.data = data;
  if (!data?.rooms?.some((r) => r.id === roomUi.sel)) roomUi.sel = data?.rooms?.[0]?.id || null;
}
export const currentRoom = () => roomUi.data?.rooms?.find((r) => r.id === roomUi.sel) || null;

const STAMP_KEYS = { stake: 'room.st.stake', keep: 'room.st.keep', steady: 'room.st.steady', grit: 'room.st.grit' };
/** Tiêu đề cột: bộ khoá wd.* (T2…CN / Mon…Sun) — không cắt chuỗi Intl. */
const wdShort = (k) => t('wd.' + new Date(`${k}T12:00:00`).getDay());
/** Điểm theo thước của phòng. Phòng Cày chưa trỏ mục tiêu → '—' (không phải 0). */
const scoreText = (r, m) => (r.kind === 'cay' ? (m.score == null ? '—' : fmtDur(m.score * 60000)) : `${m.score}/7`);
const rangeText = (w) => `${fmtDay(w.from, { day: 'numeric', month: 'numeric' })} – ${fmtDay(w.to, { day: 'numeric', month: 'numeric' })}`;

/** D6 · màn trống Phòng (chưa đăng nhập, hoặc chưa có phòng nào): một hình, câu nói Phòng để làm gì, ba dòng về hai loại phòng, rồi nút. */
const blankRoom = (below) => `<section class="card rm-blank">
    <h2 class="sec-title">${t('room.title')}</h2>
    ${corner('goc-phong')}
    <div>
      <p class="room-intro">${t('room.why', { max: ROOM_MAX })}</p>
      <ul class="room-explain">
        <li><strong>${t('room.kind.nep')}</strong> — ${t('room.kind.nepHint')}</li>
        <li><strong>${t('room.kind.cay')}</strong> — ${t('room.kind.cayHint')}</li>
        <li>${t('room.emptyWeek')}</li></ul>
      ${below}
    </div>
  </section>`;

/** Phòng đang ngủ (đề v11 §7.5): ẩn khỏi danh sách, chỉ đọc — một chạm đánh thức. */
function dormantList(d) {
  if (!d.dormant?.length) return '';
  return `<div class="rm-dormant"><p class="quiet small">${t('room.dormantList')}</p>
    ${d.dormant.map((x) => `<div class="rm-dormant-row"><span>${esc(x.name)}</span>
      <button type="button" class="text-btn" data-act="room-wake" data-id="${esc(x.id)}">${t('room.wake')}</button></div>`).join('')}</div>`;
}

export function renderRoom() {
  // Chưa đăng nhập: giải thích + nút Google ngay tại đây. Không gửi gì lên server cho tới khi bấm.
  if (!isSignedIn()) {
    return `<div class="page room room-empty">${blankRoom(`<p class="quiet small">${t('room.needSignIn')}</p>
      <div class="row-actions"><button type="button" class="primary" data-act="sync-signin">${t('acc.signIn')}</button></div>
      <div id="gsi-btn" class="gsi-btn"></div>`)}</div>`;
  }
  const d = roomUi.data;
  if (!d) {
    return `<div class="page room">${roomUi.error
      ? `<p class="quiet">${t(roomUi.error === 'offline' ? 'room.offline' : 'room.loadError')}</p>
         <div class="row-actions"><button type="button" data-act="room-retry">${t('room.retry')}</button></div>`
      : `<p class="quiet">${t('room.loading')}</p>`}</div>`;
  }
  if (!d.rooms.length) {
    return `<div class="page room room-empty">${blankRoom(`<div class="row-actions"><button type="button" class="primary" data-act="room-create">${t('room.create')}</button>
      <button type="button" data-act="room-join">${t('room.join')}</button></div>`)}${dormantList(d)}</div>`;
  }
  const r = currentRoom();
  const w = d.week;
  const me = r.members.find((m) => m.me);
  const tabs = d.rooms.length > 1
    ? `<div class="mtabs" role="tablist">${d.rooms.map((x) => `<button type="button" role="tab" class="mtab ${x.id === r.id ? 'on' : ''}" aria-selected="${x.id === r.id}" data-act="room-sel" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : '';
  // Đề v13 §3.2: Tạo phòng / Vào mã cùng hàng với dải pill chọn phòng
  const bar = `<div class="rm-bar">${tabs}<div class="rm-bar-acts">
      <button type="button" class="text-btn" data-act="room-create">+ ${t('room.create')}</button><span class="quiet" aria-hidden="true">·</span>
      <button type="button" class="text-btn" data-act="room-join">${t('room.join')}</button></div></div>`;
  const goalNames = goalNamesOf(r);
  const rule = t(r.kind === 'cay' ? (goalNames.length ? 'room.ruleCayGoal' : 'room.ruleCay') : 'room.rule');
  const head = `<tr><th></th><th class="rm-name"></th>${w.dates.map((k) => `<th class="rm-day ${k === d.today ? 'is-today' : ''}">${esc(wdShort(k))}</th>`).join('')}<th class="rm-score"></th><th></th></tr>`;
  const rows = r.members.map((m) => `<tr class="${m.me ? 'me' : ''}">
      <td class="rm-rank">${m.rank}</td>
      <td class="rm-name"><span>${esc(m.name)}</span>${m.atDesk ? `<small class="rm-desk">${icon.lamp}${t('room.atDesk')}</small>` : ''}${m.habits?.length ? `<small class="quiet">${esc(m.habits.join(' · '))}</small>` : ''}</td>
      ${m.cells.map((c, i) => `<td class="rm-cell"><i class="rc ${c}" title="${esc(w.dates[i])}"></i></td>`).join('')}
      <td class="rm-score"${m.score == null ? ` title="${esc(t('room.unmapped'))}"` : ''}>${scoreText(r, m)}</td>
      <td class="rm-extra">${(m.stamps || []).map((s) => stamp(t(STAMP_KEYS[s]))).join('')}
        ${m.canKnock ? `<button type="button" class="text-btn" data-act="room-knock" data-id="${esc(m.id)}">${t('room.knock')}</button>` : ''}</td>
    </tr>`).join('');
  const tasks = roomTasksOf(r);
  const hasTasks = tasks.some((x) => !x.parentId);
  const taskCard = hasTasks || r.owner ? tasksCard(r, tasks) : '';
  const gCard = goalCard(r);
  const twoCol = hasTasks || !!gCard; // đề v12 §7.3 / v13 §3.1: không có nội dung bên phải thì không chia cột
  // Đề v12 §7.3: cảnh báo phòng im — từ ngày 45 (nhắc lại ngày 55), tới 60 thì ngủ
  const idle = r.idleDays >= 45 && r.idleDays < (r.dormantAfter || 60)
    ? `<div class="rm-idle" role="status"><span>${t('room.idleBand', { n: r.idleDays, left: (r.dormantAfter || 60) - r.idleDays })}</span>
       <button type="button" data-act="room-keep">${t('room.keep')}</button></div>` : '';
  return `<div class="page room">
    ${bar}
    <div class="rm-head card">
      <div class="rm-head-main">
        <h2 class="rm-title">${esc(r.name)}</h2>
        <p class="rm-kind"><span class="rm-badge">${t('room.kind.' + r.kind)}</span>${goalNames.length ? ` ${t('room.goalIs', { g: esc(goalNames.join(' · ')) })}` : ''}</p>
        ${r.stake ? `<p class="rm-stake">${icon.corner}${t('room.stakeIs', { s: esc(r.stake) })}</p>` : ''}
      </div>
      <button type="button" class="rm-codecard" data-act="room-copy" data-code="${esc(r.code)}" aria-label="${esc(t('room.copy'))} ${esc(r.code)}">
        <span class="quiet small">${t('room.code')}</span>
        <strong class="rm-code">${esc(r.code)}</strong>
        <span class="quiet small">${t('room.copy')} · ${t('room.size', { n: r.members.length })}${r.codeExpiresAt ? ` · ${t('room.codeUntil', { d: esc(fmtDay(new Date(r.codeExpiresAt).toISOString().slice(0, 10), { day: 'numeric', month: 'numeric' })) })}` : ''}</span>
        <span class="small">${esc(weekSummary(r))}</span>
      </button>
      <button type="button" class="icon-btn more-btn rm-more" data-act="room-menu" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('room.menu', { name: r.name }))}">${icon.more}</button>
    </div>
    ${idle}
    ${roomUi.meOpen ? mePanel(r, me) : ''}
    <div class="rm-body ${twoCol ? 'two' : ''}">
      <div class="rm-left">
        <div class="rm-table-wrap">
          <div class="rm-week notes-head">
            <button type="button" class="link-btn" data-act="room-week" data-d="-7">${icon.chevronLeft}${t('rv.prev')}</button>
            <span>${esc(rangeText(w))} · <strong>${w.final ? t('room.final') : t('room.provisional')}</strong></span>
            <button type="button" class="link-btn" data-act="room-week" data-d="7" ${w.to >= d.today ? 'disabled' : ''}>${t('rv.next')}${icon.chevronRight}</button>
          </div>
          <div class="rm-scroll"><table class="rm-table">${head}${rows}</table></div><p class="rm-scroll-hint">${t('room.scrollHint')}</p>
        </div>
        <div class="rm-rules-wrap">
          <button type="button" class="link-btn rm-rules-btn" data-act="room-rules" aria-expanded="false" aria-controls="rm-rules"><span class="rm-q" aria-hidden="true">?</span>${t('room.rulesBtn')}</button>
          <div id="rm-rules" class="rm-rules card small" role="note" hidden>${rule}</div>
        </div>
        ${me?.score == null && r.kind === 'cay' ? `<p class="rm-note">${t('room.unmapped')}</p>` : ''}
        <p class="rm-consent small">${t('room.consent')}</p>
        <div class="row-actions">
          <button type="button" data-act="room-card">${t('room.card')}</button>
        </div>
        ${dormantList(d)}
      </div>
      ${twoCol ? `<div class="rm-right">${gCard}${taskCard}</div>` : taskCard}
    </div>
  </div>`;
}

/** Đề v13 §3.1: thẻ Mục tiêu chung — luôn có nội dung từ giây đầu: tổng phút tuần của CẢ phòng theo nhánh.
 *  Phòng thấy nhánh, không bao giờ thấy tên việc (§2.6). Nhánh là chữ của chủ phòng → esc(). */
function goalCard(r) {
  if (r.kind !== 'cay') return '';
  const goals = goalSetsOf(r);
  if (!goals.length) return '';
  const body = goals.map((g) => {
    const rows = g.facets.map((f, i) => ({ f, m: Number(g.facetMin?.[i]) || 0 })).filter((x) => x.f);
    const max = Math.max(1, ...rows.map((x) => x.m));
    return `<div class="rg-goal"><h4 class="rg-name">${esc(g.name)}</h4>
      ${rows.length ? `<ul class="rg-facets">${rows.map((x) => `<li><span class="rg-f">${esc(x.f)}</span>
        <progress class="rg-bar" max="${max}" value="${x.m}" aria-label="${esc(x.f)}"></progress><span class="rg-min">${fmtDur(x.m * 60000)}</span></li>`).join('')}</ul>`
      : `<p class="quiet small">${t(r.owner ? 'room.goalNoFacetsOwner' : 'room.goalNoFacets')}</p>`}</div>`;
  }).join('');
  return `<section class="rm-goals card" aria-labelledby="rg-h">
    <div class="notes-head"><h3 class="sec-title" id="rg-h">${t('room.goalCard')}</h3>
      ${r.owner ? `<button type="button" class="text-btn" data-act="room-goals-edit">${t('room.goalsEdit')}</button>` : ''}</div>
    ${body}
    <p class="quiet small">${t('room.goalCardHint')}</p>
  </section>`;
}

/** Bảng "Tên hiển thị & nối nếp mục tiêu" — mở từ menu ⋯ (thay <details> cũ). */
function mePanel(r, me) {
  return `<div class="rm-me card">
    <div class="notes-head"><h3 class="sec-title">${t('room.mineMenu')}</h3>
      <button type="button" class="icon-btn" data-act="room-me-close" aria-label="${esc(t('common.close'))}">${icon.x}</button></div>
    <form class="rm-form" data-form="room-me" autocomplete="off">
      <label>${t('room.myName')} <input name="displayName" maxlength="40" value="${esc(me?.name || '')}"></label>
      <label class="chk"><input type="checkbox" name="acceptKnock" ${me?.settings?.acceptKnock ? 'checked' : ''}> ${t('room.acceptKnock')}</label>
      <label class="chk"><input type="checkbox" name="showHabits" ${me?.settings?.showHabits ? 'checked' : ''}> ${t('room.showHabits')}</label>
      <label class="chk"><input type="checkbox" name="showPresence" ${me?.settings?.showPresence ? 'checked' : ''}> ${t('room.showPresence')}</label>
      ${goalPicker(r)}
      <button type="submit">${t('common.save')}</button>
    </form>
    ${r.owner ? `<form class="rm-form" data-form="room-stake" autocomplete="off">
      <label>${t('room.stake')} <input name="stake" maxlength="80" value="${esc(r.stake)}" placeholder="${t('room.stakePh')}"></label>
      <button type="submit">${t('common.save')}</button></form>` : ''}
  </div>`;
}

/* ---------- Đề v11 Đợt 6 · Bài giao của phòng ---------- */
/** Việc của phòng: lấy từ bản sao trên máy (có sửa lạc quan), rơi về dữ liệu vừa tải. */
function roomTasksOf(r) {
  return roomTaskRooms().find((x) => x.id === r.id)?.tasks || r.tasks || [];
}
const stepsIn = (tasks, id) => tasks.filter((x) => x.parentId === id);
const dueTag = (x) => (x.dueDate ? `<span class="plan-tag">${esc(t('rt.due', { d: fmtDay(x.dueDate, { day: 'numeric', month: 'numeric' }) }))}</span>` : '');
const planTag = (x) => (x.plannedMin ? `<span class="plan-tag">${esc(fmtDur(x.plannedMin * 60000))}</span>` : '');
const tick = '<svg viewBox="0 0 18 18" aria-hidden="true"><path class="t-tick" d="M4.5 9.5l3 3 6-6.5"/></svg>';

function tasksCard(r, tasks) {
  const all = tasks.filter((x) => !x.parentId).sort((a, b) => a.withdrawn - b.withdrawn);
  // Đề v13 §5: nút gập "Ẩn việc đã rút" ở cuối danh sách (nhớ trên máy này)
  const nWithdrawn = all.filter((x) => x.withdrawn).length;
  const hideW = nWithdrawn > 0 && hideWithdrawn();
  const parents = hideW ? all.filter((x) => !x.withdrawn) : all;
  const body = r.owner ? parents.map((x) => hostRow(r, x, tasks)).join('') : parents.map((x) => memberRow(r, x, tasks)).join('');
  const others = r.members.filter((m) => !m.me);
  return `<section class="rm-tasks" aria-labelledby="rt-h">
    <div class="notes-head"><h3 class="sec-title" id="rt-h">${t('rt.title')}</h3></div>
    ${parents.length ? `<ul class="tasks rt-list">${body}</ul>` : all.length ? '' : `<p class="quiet small">${t(r.owner ? 'rt.emptyHost' : 'rt.empty')}</p>`}
    ${nWithdrawn ? `<button type="button" class="link-btn rt-hide-w" data-act="room-hide-withdrawn" aria-pressed="${hideW}">${t(hideW ? 'rt.showWithdrawn' : 'rt.hideWithdrawn', { n: nWithdrawn })}</button>` : ''}
    <p class="rm-consent small">${t('rt.consent')}</p>
    ${r.owner ? `<form class="quick-add rt-add" data-form="room-task-add" autocomplete="off">
      <div class="qa-row"><input name="title" maxlength="120" required placeholder="${esc(t('rt.addPh'))}" aria-label="${esc(t('rt.addPh'))}"><button type="submit" class="qa-send" aria-label="${t('add.submit')}" title="${t('add.submit')}">${icon.enter}</button></div>
      <div class="rt-opts">
        <label>${t('rt.for')} <select name="assignee"><option value="">${t('rt.everyone')}</option>${others.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>
        <label>${t('add.duration')} <input type="number" name="planned" min="1" max="600" inputmode="numeric" placeholder="${t('add.minPh')}"></label>
        <label>${t('rt.dueLabel')} <input type="date" name="due" min="${esc(roomUi.data.today)}"></label>
      </div>
      ${others.length ? '' : `<p class="quiet small">${t('rt.noMembers')}</p>`}
    </form>` : ''}
  </section>`;
}

/** Thành viên: tick việc, tick bước nhỏ, bấm tập trung vào đúng việc này. Việc đã rút: mờ, không nút. */
export function memberRow(r, x, tasks) {
  const done = !!x.mine?.doneAt;
  const steps = stepsIn(tasks, x.id);
  const n = steps.filter((s) => s.mine?.doneAt).length;
  if (x.withdrawn) {
    return `<li class="task rt-row withdrawn"><div class="trow"><span class="tcheck" aria-hidden="true"></span>
      <span class="ttitle">${esc(x.title)}</span><span class="rt-note">${t('rt.withdrawn')}</span></div></li>`;
  }
  return `<li class="task rt-row ${done ? 'done' : ''}">
    <div class="trow">
      <button type="button" class="tcheck" data-act="room-task-toggle" data-room="${esc(r.id)}" data-id="${esc(x.id)}" aria-pressed="${done}" aria-label="${esc(x.title)}">${tick}</button>
      <span class="ttitle">${esc(x.title)}</span>
      ${planTag(x)}${dueTag(x)}
      ${steps.length ? `<span class="sub-toggle">${n}/${steps.length}</span>` : ''}
      ${x.mine?.focusedMs ? `<span class="plan-tag">${icon.clock}${esc(fmtDur(x.mine.focusedMs))}</span>` : ''}
      <span class="row-tools">${done ? '' : `<button type="button" class="icon-btn" data-act="room-task-focus" data-room="${esc(r.id)}" data-id="${esc(x.id)}" aria-label="${t('focus.forTask')}">${icon.play}</button>`}</span>
    </div>
    ${steps.length ? `<ul class="sub-list rt-steps">${steps.map((s) => `<li class="sub ${s.mine?.doneAt ? 'done' : ''}">
      <button type="button" class="tcheck" data-act="room-task-toggle" data-room="${esc(r.id)}" data-id="${esc(s.id)}" aria-pressed="${!!s.mine?.doneAt}" aria-label="${esc(s.title)}">${tick}</button>
      <span class="ttitle">${esc(s.title)}</span></li>`).join('')}</ul>` : ''}
  </li>`;
}

/** Đề v13 §5: theo state CLIENT ĐANG BIẾT (có thể cũ) — chưa ai xong, chưa bước nhỏ nào tick, chưa phút nào. Chỉ là gợi ý; server quyết định. */
function untouched(x, steps) {
  const any = (o) => Object.values(o || {}).some((s) => s?.doneAt || s?.focusedMs > 0);
  return !any(x.states) && !steps.some((y) => any(y.states));
}
const LS_HIDE_W = 'mach.rooms.hideWithdrawn';
export function hideWithdrawn() { try { return localStorage.getItem(LS_HIDE_W) === '1'; } catch { return false; } }
export function setHideWithdrawn(on) { try { if (on) localStorage.setItem(LS_HIDE_W, '1'); else localStorage.removeItem(LS_HIDE_W); } catch { /* bỏ qua */ } }

/** Chủ phòng: chỉ ĐỌC tiến độ — xong/chưa · bước nhỏ x/y · phút vào đúng việc này. Không có nút tick hộ. */
function hostRow(r, x, tasks) {
  const steps = stepsIn(tasks, x.id);
  const who = x.assigneeId ? r.members.filter((m) => m.id === x.assigneeId) : r.members.filter((m) => !m.me);
  const st = x.states || {};
  const chips = who.map((m) => {
    const s = st[m.id];
    const n = steps.filter((y) => y.states?.[m.id]?.doneAt).length;
    const bits = [s?.doneAt ? t('rt.doneShort') : t('rt.notYet')];
    if (steps.length) bits.push(t('rt.steps', { n, total: steps.length }));
    if (s?.focusedMs) bits.push(fmtDur(s.focusedMs));
    return `<span class="rt-chip ${s?.doneAt ? 'ok' : ''}"><strong>${esc(m.name)}</strong> ${esc(bits.join(' · '))}</span>`;
  }).join('');
  return `<li class="task rt-row ${x.withdrawn ? 'withdrawn' : ''}">
    <div class="trow">
      <span class="ttitle">${esc(x.title)}</span>
      ${planTag(x)}${dueTag(x)}
      <span class="plan-tag">${esc(x.assigneeId ? who[0]?.name || '' : t('rt.everyone'))}</span>
      ${x.withdrawn ? `<span class="rt-note">${t('rt.withdrawnHost')}</span>` : ''}
    </div>
    ${steps.length ? `<ul class="sub-list rt-steps">${steps.map((s) => `<li class="sub"><span class="ttitle">${esc(s.title)}</span></li>`).join('')}</ul>` : ''}
    ${who.length && !x.withdrawn ? `<div class="rt-chips">${chips}</div>` : ''}
    <div class="rt-actions">
      ${x.withdrawn ? '' : `<button type="button" class="text-btn" data-act="room-step-add" data-id="${esc(x.id)}">${icon.plus}${t('sub.add')}</button>
      <button type="button" class="text-btn" data-act="room-task-edit" data-id="${esc(x.id)}">${t('rt.edit')}</button>`}
      ${untouched(x, steps) ? `<button type="button" class="text-btn" data-act="room-task-delete" data-id="${esc(x.id)}">${t('rt.delete')}</button>` : ''}
      <button type="button" class="text-btn" data-act="room-task-withdraw" data-id="${esc(x.id)}" data-v="${x.withdrawn ? '0' : '1'}">${t(x.withdrawn ? 'rt.restore' : 'rt.withdraw')}</button>
    </div>
  </li>`;
}

/** Tóm tắt tuần của cả phòng: tổng ngày tròn nếp (Phòng Nếp) hoặc tổng phút (Phòng Cày). */
function weekSummary(r) {
  const vals = r.members.map((m) => m.score).filter((x) => x != null);
  const sum = vals.reduce((a, b) => a + b, 0);
  return r.kind === 'cay' ? t('room.sumCay', { d: fmtDur(sum * 60000) }) : t('room.sumNep', { n: sum });
}

/** Phòng Cày có mục tiêu: mỗi người tự trỏ nếp của mình vào mục tiêu. Bản đồ này chỉ ở máy, không gửi đi. */
function goalPicker(r) {
  const goalNames = goalNamesOf(r);
  if (r.kind !== 'cay' || !goalNames.length) return '';
  const on = new Set(goalMapOf(r.id));
  const hs = activeHabits();
  return `<fieldset class="rm-goalmap"><legend>${t('room.goalMapQ', { g: esc(goalNames.join(' · ')) })}</legend>
    ${hs.length ? hs.map((h) => `<label class="chk"><input type="checkbox" name="goalHabit" value="${esc(h.id)}" ${on.has(h.id) ? 'checked' : ''}> ${esc(h.name)}</label>`).join('') : `<p class="quiet small">${t('room.goalMapNone')}</p>`}
    <p class="quiet small">${t('room.goalMapHint')}</p></fieldset>`;
}

/* ---------- Thẻ PNG chốt tuần — vẽ bằng Canvas ngay trên máy ---------- */
/** Số tuần ISO-8601 của một ngày 'YYYY-MM-DD' (tuần bắt đầu thứ Hai; tuần 1 chứa thứ Năm đầu năm). */
function isoWeek(key) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const y = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - y) / 864e5 - 3 + ((y.getUTCDay() + 6) % 7)) / 7);
}

export async function weekCardBlob() {
  const r = currentRoom(), w = roomUi.data.week;
  // Màu và phông đọc từ token CSS (bản sáng) — không viết cứng (đề v9.1 F13)
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim();
  const light = document.documentElement.dataset.theme !== 'dark' && !matchMedia('(prefers-color-scheme: dark)').matches;
  const paper = light ? v('--paper') : '#FDFBF4', ink = light ? v('--ink') : '#2A1A14', quiet = light ? v('--quiet') : '#7A6A5E';
  const red = light ? v('--cell-3') : '#A81C21', amber = light ? v('--cell-2') : '#D99A3C', line = light ? v('--line-strong') : '#D9CEB4';
  const DISPLAY = v('--font-display') || '"Be Vietnam Pro", sans-serif', BODY = v('--font-sans') || 'Lexend, sans-serif';
  const W = 1080, rowH = 84, top = 230, H = top + r.members.length * rowH + 120;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  await document.fonts?.ready;
  g.fillStyle = paper; g.fillRect(0, 0, W, H);
  /* Chữ dài (tên phòng 40 ký tự, kèo 80 ký tự) không được tràn khỏi thẻ: thu cỡ chữ tới mức sàn, còn dài thì cắt "…" */
  const fit = (text, weight, size, min, family, maxW) => {
    for (let px = size; px >= min; px -= 2) { g.font = `${weight} ${px}px ${family}`; if (g.measureText(text).width <= maxW) return text; }
    let s = text;
    while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  };
  const maxW = W - 64 * 2;
  g.fillStyle = ink; g.fillText(fit(r.name, 600, 56, 40, DISPLAY, maxW), 64, 104);
  g.fillStyle = quiet;
  g.fillText(fit(`${rangeText(w)} · ${w.final ? t('room.final') : t('room.provisional')}${r.stake ? ` · ${r.stake}` : ''}`, 400, 28, 22, BODY, maxW), 64, 152); // esc-ok: canvas fillText, không phải HTML
  const x0 = 400, cell = 52, gap = 12;
  g.font = `24px ${BODY}`; g.fillStyle = quiet;
  w.dates.forEach((k, i) => g.fillText(wdShort(k), x0 + i * (cell + gap) + 6, top - 20));
  r.members.forEach((m, j) => {
    const y = top + j * rowH;
    g.strokeStyle = line; g.lineWidth = 2; g.beginPath(); g.moveTo(64, y + rowH - 10); g.lineTo(W - 64, y + rowH - 10); g.stroke();
    g.fillStyle = quiet; g.font = `28px ${BODY}`; g.fillText(String(m.rank), 64, y + 44);
    g.fillStyle = ink; g.fillText(fit(m.name, 500, 30, 24, BODY, x0 - 110 - 16), 110, y + 44); // cột tên: tới sát lưới, không chồng ô
    m.cells.forEach((st, i) => {
      const x = x0 + i * (cell + gap);
      if (st === 'tron') { g.fillStyle = amber; g.fillRect(x, y + 8, cell, cell); }
      else { g.strokeStyle = line; g.setLineDash(st === 'future' ? [6, 6] : []); g.strokeRect(x + 1, y + 9, cell - 2, cell - 2); g.setLineDash([]); }
    });
    g.fillStyle = ink; g.font = `500 30px ${BODY}`; g.fillText(scoreText(r, m), x0 + 7 * (cell + gap) + 12, y + 44);
    (m.stamps || []).slice(0, 2).forEach((s, si) => {
      const text = t(STAMP_KEYS[s]); const sx = W - 64 - (si + 1) * 150, sy = y + 6;
      g.save(); g.translate(sx + 66, sy + 30); g.rotate(-0.07);
      g.strokeStyle = red; g.lineWidth = 3; g.strokeRect(-66, -28, 132, 56);
      g.fillStyle = red; g.font = `600 22px ${DISPLAY}`; g.textAlign = 'center'; g.fillText(text, 0, 8);
      g.restore();
    });
  });
  g.fillStyle = quiet; g.font = `24px ${BODY}`; g.textAlign = 'left';
  /* Đề v11 §6.1: có nickname → caption là nhãn "Sổ của X · tuần 48"; trống → caption cũ */
  const nick = cleanNick(store.data.settings.nickname);
  g.fillText(fit(nick ? t('cover.week', { name: nick, n: isoWeek(w.dates[0]) })
    : `${t('app.name')} — ${store.data.settings.focusVoice === 'bancungban' ? t('app.sloganGenZ') : t('app.sloganShort')}`, 400, 24, 20, BODY, maxW), 64, H - 48);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export function locale() { return getLocale(); }
