// ui/nudge.js — Lưới an toàn sao lưu (đề v8 · A3): 3 nhịp, đều lặng.
// Một dải nhỏ, không popup, không chắn màn hình, đóng được. Màu mực / hổ phách — KHÔNG đỏ. Mỗi lúc tối đa MỘT dải.
//   Nhịp 2 · quyền ghi file tụt về 'prompt'      → dải trên cùng, mọi màn. Đóng chỉ ẩn trong phiên (sao lưu đang hỏng thật).
//   Nhịp 1 · đã chạm mốc đầu, chưa từng sao lưu  → chân màn Hôm nay + chấm mực cạnh tab Cài đặt. Đóng → ẩn N ngày.
//   Nhịp 3 · không có File System Access, lâu chưa tải bản sao → màn Nhìn lại. Đóng → ẩn N ngày.
import { store, activeHabits } from '../store.js';
import { backupState } from '../backup.js';
import { isSignedIn, syncBreakerOpen } from '../sync.js';
import { daysBetween, dayKey } from '../engine/dates.js';
import { recentMilestone } from './shelf.js';
import { esc, icon } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES, BACKUP_STALE_DAYS, NUDGE_SNOOZE_DAYS } from '../constants.js';
const SUGGEST_KEEPING_AT = 100; // mốc Than hồng

const sessionHidden = new Set();
const snoozeKey = (id) => `mach.nudge.${id}`;
function snoozed(id) {
  if (sessionHidden.has(id)) return true;
  try {
    const until = localStorage.getItem(snoozeKey(id));
    return !!until && until > store.today;
  } catch { return false; }
}
export function dismissNudge(id) {
  sessionHidden.add(id);
  if (id.startsWith('suggest:')) { try { localStorage.setItem(snoozeKey(id), '9999-12-31'); } catch { /* bỏ qua */ } return; } // Để nguyên = không hỏi lại
  if (id === 'paused' || id === 'offline') return; // nhịp 2: chỉ ẩn trong phiên — mở app lần sau hiện lại tới khi nối lại quyền
  const until = new Date(Date.now() + NUDGE_SNOOZE_DAYS * 86400000);
  try { localStorage.setItem(snoozeKey(id), dayKey(until.getTime())); } catch { /* bỏ qua */ }
}

const lastBackupAt = () => backupState.lastAt || store.data?.settings?.lastBackupAt || null;
const firstMilestone = () => MILESTONES[0];

function firstDue() {
  if (lastBackupAt() || isSignedIn()) return false; // đã đồng bộ = đã có bản dự phòng trên server
  const hs = activeHabits();
  if (!hs.some((h) => (store.streaks.get(h.id)?.total || 0) >= firstMilestone())) return false;
  // Khoảnh khắc chạm mốc: không chen vào. Hôm sau mới nhắc.
  if (hs.some((h) => recentMilestone(h))) return false;
  return true;
}
function pausedDue() { return !!backupState.handle && backupState.permission !== 'granted'; }
function staleDays() {
  const at = lastBackupAt();
  if (backupState.supported || !at || isSignedIn()) return 0;
  const d = daysBetween(dayKey(at), store.today);
  return d >= BACKUP_STALE_DAYS ? d : 0;
}

/** Dải duy nhất cho màn này (hoặc null). Thứ tự ưu tiên: nhịp 2 › nhịp 1 › nhịp 3. */
function pick(route) {
  // Đề v11 §2.4: cầu dao đồng bộ mở → một dải lặng, không nút, không chặn gì. App offline-first: mất server không phải sự cố.
  if (syncBreakerOpen() && !snoozed('offline')) return { id: 'offline', where: 'top', text: t('sync.offlineBand') };
  if (pausedDue() && !snoozed('paused')) return { id: 'paused', where: 'top', text: t('nudge.paused'), act: 'backup-resume', label: t('nudge.resume') };
  if (route === 'today' && firstDue() && !snoozed('first')) {
    return { id: 'first', where: 'bottom', text: t('nudge.first', { n: firstMilestone() }),
      act: backupState.supported ? 'backup-choose' : 'export', label: backupState.supported ? t('nudge.firstGo') : t('nudge.download') };
  }
  if (route === 'today') {
    // Gợi ý chuyển tầng khi một nếp Đang gây dựng chạm mốc 100 — không bao giờ tự chuyển; hiện SAU màn chạm mốc
    const h = activeHabits().find((x) => x.tier !== 'keeping' && (store.streaks.get(x.id)?.total || 0) >= SUGGEST_KEEPING_AT && !snoozed(`suggest:${x.id}`) && !recentMilestone(x));
    if (h) return { id: `suggest:${h.id}`, where: 'top', text: t('suggest.keeping', { name: h.name, n: SUGGEST_KEEPING_AT }), act: 'suggest-keeping', actId: h.id, label: t('suggest.yes'), closeLabel: t('suggest.no') };
  }
  const d = staleDays();
  if (route === 'review' && d && !snoozed('stale')) return { id: 'stale', where: 'top', text: t('nudge.stale', { d }), act: 'export', label: t('nudge.download') };
  return null;
}

/** Gắn dải vào trang vừa vẽ + chấm mực cạnh tab Cài đặt. Gọi sau mỗi lần render(). */
export function mountNudge(main, route) {
  const old = document.getElementById('nudge'), n = pick(route);
  const sig = n ? [n.id, n.text, n.label].join('|') : '';
  if (old && old.dataset.sig !== sig) old.remove(); // cùng một dải thì để yên: gắn lại là trình đọc màn hình đọc lại, tiêu điểm trên nút rơi mất
  if (n && !document.getElementById('nudge')) {
    const html = `<div class="nudge" id="nudge" data-id="${n.id}" data-sig="${esc(sig)}" data-foreign role="status">
      <span class="nudge-txt">${esc(n.text)}</span>
      ${n.act ? `<button type="button" class="nudge-go" data-act="${n.act}" ${n.actId ? `data-id="${n.actId}"` : ''}>${esc(n.label)}</button>` : ''}
      ${n.closeLabel ? `<button type="button" class="text-btn" data-act="nudge-close" data-id="${n.id}">${esc(n.closeLabel)}</button>`
        : `<button type="button" class="icon-btn nudge-x" data-act="nudge-close" data-id="${n.id}" aria-label="${esc(t('nudge.close'))}">${icon.x}</button>`}
    </div>`;
    main.insertAdjacentHTML(n.where === 'top' ? 'afterbegin' : 'beforeend', html);
  }
  const dot = firstDue() && !snoozed('first');
  const tab = document.querySelector('.nav a[data-route="settings"]');
  if (tab) {
    tab.classList.toggle('has-dot', dot);
    if (dot) tab.setAttribute('aria-description', t('nudge.dot')); else tab.removeAttribute('aria-description');
  }
}
