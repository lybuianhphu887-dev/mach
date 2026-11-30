// ui/shelf.js — Kệ Kỷ Niệm + Thẻ mốc sắp tới. Một họ hình duy nhất: DÒNG NƯỚC.
// Mạch là dòng chảy liên tục; nước là họ hình duy nhất mà tính liên tục chính là nội dung.
// Mốc là mục tiêu công khai nên được hiện khoảng cách — khác Ngày Đỉnh (không bao giờ).
import { store, intensityOf } from '../store.js';
import { addDays } from '../engine/dates.js';
import { esc, fmtDay } from './util.js';
import { t } from '../i18n.js';
import { MILESTONES } from '../constants.js';

const SLICE_DAYS = 14;
const DAY_MS = 86400000;

/* ================= Dữ liệu mốc ================= */
function doneLogs(habitId) {
  return store.data.logs.filter((l) => l.habitId === habitId).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Mốc vừa chạm trong 24 giờ qua (theo lúc đánh dấu lần thứ N), nếu có. */
export function recentMilestone(habit) {
  const st = store.streaks.get(habit.id);
  if (!st) return null;
  const logs = doneLogs(habit.id);
  for (const m of [...MILESTONES].reverse()) {
    if (st.total < m || !logs[m - 1]) continue;
    const at = logs[m - 1].checkedAtUtc || 0;
    return Date.now() - at < DAY_MS ? { m, at, habit } : null;
  }
  return null;
}

export function nextMilestone(habit) {
  const total = store.streaks.get(habit.id)?.total || 0;
  const m = MILESTONES.find((x) => x > total);
  return m ? { m, total, left: m - total } : null;
}

const stamp = (m) => `<span class="stamp" aria-hidden="true">${m}</span>`;
const short = (k) => fmtDay(k, { day: 'numeric', month: 'numeric', year: '2-digit' });

/* ================= Kệ Kỷ Niệm (tab Nhìn lại) ================= */
export function renderShelf(habit) {
  const st = store.streaks.get(habit.id);
  const logs = doneLogs(habit.id);
  const reached = MILESTONES.filter((m) => st.total >= m);
  const next = MILESTONES.find((m) => st.total < m);
  const cards = reached.map((m) => `<article class="keepsake">
      ${stamp(m)}
      ${illustration(m)}
      <span class="num">${m}</span>
      <span class="ms-name">${t('ms.' + m)}</span>
      <span class="who">${esc(habit.name)}</span>
      <span class="when">${t('shelf.range', { from: short(logs[0]?.date || habit.startDate), to: short(logs[m - 1]?.date || store.today) })}</span>
      ${slice(logs[m - 1]?.date || store.today, st)}
    </article>`);
  if (next) {
    cards.push(`<article class="keepsake todo">
      ${illustration(next, st.total / next)}
      <span class="num">${next}</span>
      <span class="ms-name">${t('ms.' + next)}</span>
      <span class="who">${esc(habit.name)}</span>
      <span class="when">${t('shelf.left', { n: next - st.total })}</span>
      <div class="progress"><i style="width:${Math.max(3, Math.round((st.total / next) * 100))}%"></i></div>
    </article>`);
  }
  return `<h2 class="col-title">${t('shelf.title')}</h2><div class="shelf">${cards.join('')}</div>`;
}

/** 14 ngày kết thúc ở ngày đạt mốc: nền = nhiệt của ngày, sợi = mạch của thói quen. */
function slice(end, st) {
  const C = 9, G = 3, S = C + G;
  const cells = [], segs = [];
  for (let i = 0; i < SLICE_DAYS; i++) {
    const k = addDays(end, i - SLICE_DAYS + 1);
    const x = i * S;
    cells.push(`<rect class="c${intensityOf(k).band}" x="${x}" y="0" width="${C}" height="${C}" rx="2"/>`);
    const a = st.days[k], n = st.days[addDays(k, 1)];
    if (i < SLICE_DAYS - 1 && a?.inStreak && n?.inStreak) segs.push([x + C, x + S]);
  }
  const ln = (cls) => segs.map(([a, b]) => `<line class="${cls}" x1="${a}" x2="${b}" y1="4.5" y2="4.5"/>`).join('');
  return `<svg class="slice" viewBox="-1 -1 ${SLICE_DAYS * S - G + 2} ${C + 2}" aria-hidden="true">${cells.join('')}${ln('casing')}${ln('seg')}</svg>`;
}

/* ================= Thẻ mốc sắp tới (đáy cột phải) =================
   Thứ tự: tên thói quen → "5 / 7 ngày" → thanh 2px → hình vẽ dở → tên ẩn dụ (mờ). */
export function nextCardHtml(habit) {
  if (!habit) return '';
  const just = recentMilestone(habit);
  const n = just ? { m: just.m, total: just.m, left: 0 } : nextMilestone(habit);
  if (!n) return '';
  const pct = Math.max(3, Math.round((n.total / n.m) * 100));
  return `<aside class="next-card" id="next-card" data-m="${n.m}" data-state="${just ? 'done' : 'todo'}">
    ${just ? stamp(n.m) : ''}
    <span class="who">${esc(habit.name)}</span>
    <span class="count">${n.total} <small>/ ${t('milestone.days', { n: n.m })}</small></span>
    <div class="progress"><i style="width:${pct}%"></i></div>
    ${illustration(n.m, just ? 1 : n.total / n.m)}
    <span class="ms-name">${t('ms.' + n.m)}${just ? ` · <a href="#/review">${t('milestone.viewCard')}</a>` : ''}</span>
  </aside>`;
}

/** Cập nhật tại chỗ: cùng mốc thì chỉ đổi nét (transition 600ms) + số; khác mốc thì thay thẻ. */
export function patchNextCard(habit) {
  const el = document.getElementById('next-card');
  if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = nextCardHtml(habit);
  const fresh = tmp.firstElementChild;
  if (!fresh) { el.remove(); return; }
  if (fresh.dataset.m !== el.dataset.m || fresh.dataset.state !== el.dataset.state && fresh.dataset.state === 'todo') { el.replaceWith(fresh); return; }
  const a = el.querySelectorAll('.ill .st'), b = fresh.querySelectorAll('.ill .st');
  a.forEach((p, i) => p.classList.toggle('todo', b[i]?.classList.contains('todo')));
  for (const sel of ['.who', '.count', '.ms-name']) el.querySelector(sel).innerHTML = fresh.querySelector(sel).innerHTML;
  el.querySelector('.progress i').style.width = fresh.querySelector('.progress i').style.width;
  if (fresh.dataset.state === 'done' && !el.querySelector('.stamp')) el.insertAdjacentHTML('afterbegin', fresh.querySelector('.stamp').outerHTML);
  el.dataset.state = fresh.dataset.state;
}

/* ================= Minh hoạ: viewBox 64, nét 1.6, tối đa 12 đoạn path mỗi hình =================
   Mỗi hình = nền (luôn vẽ) + các nét đếm được. Vẽ dở: nét đã đạt liền, nét chưa đạt đứt + mờ. */
const circle = (r) => `<circle cx="32" cy="34" r="${r}"/>`;
const ILL = {
  // 3 — Giọt đầu: một giọt sắp rơi, một gợn vừa mở
  3: { base: '<path d="M8 46h48"/>',
       strokes: ['<path d="M32 10c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', '<path d="M24 46c2-3 5-4 8-4s6 1 8 4"/>', '<path d="M18 46c4-6 9-8 14-8s10 2 14 8"/>'] },
  // 7 — Bảy gợn: bảy vòng tròn đồng tâm, thưa dần ra ngoài
  7: { base: '', strokes: [1.5, 3.5, 6, 9.5, 14, 19.5, 26].map(circle) },
  // 14 — Mạch nhỏ: một dòng mảnh len giữa hai hòn đá
  // (hai hòn đá nằm hai bên, dòng nước len giữa — không chạm đá, không nối đá)
  14: { base: '<path d="M12 22c1-7 14-8 16 0z"/><path d="M36 48c1-7 14-8 16 0z"/>',
        strokes: ['<path d="M4 37c5 0 9-2 13-5"/>', '<path d="M17 32c4-3 8-3 12-1"/>', '<path d="M29 31c4 2 8 3 12 1"/>', '<path d="M41 32c6-3 11-5 19-5"/>'] },
  // 21 — Qua ghềnh: dòng nước vượt ba hòn đá, nét gãy rồi liền lại
  21: { base: '<path d="M8 48c1-8 12-8 13 0z"/><path d="M26 48c1-10 13-10 14 0z"/><path d="M45 48c1-8 12-8 13 0z"/>',
        strokes: ['<path d="M3 40c3-6 9-9 15-5"/>', '<path d="M21 34c3-8 12-10 17-4"/>', '<path d="M41 36c3-7 11-9 16-4"/>', '<path d="M57 36c2 1 4 1 5 0"/>'] },
  // 30 — Khúc quanh: dòng uốn một khúc rộng (hai bờ)
  30: { base: '',
        strokes: ['<path d="M6 12c14 0 22 6 22 16"/>', '<path d="M28 28c0 10 8 16 30 16"/>', '<path d="M6 22c8 0 12 3 12 8"/>', '<path d="M18 30c0 12 12 22 40 22"/>'] },
  // 66 — Hợp lưu: hai dòng nhập làm một
  66: { base: '',
        strokes: ['<path d="M6 10c10 4 16 12 20 20"/>', '<path d="M6 54c10-4 16-12 20-20"/>', '<path d="M26 30c6 1 10 2 14 2"/>', '<path d="M40 32c6 0 12 0 18 0"/>', '<path d="M34 26c8 2 16 2 24 1"/>', '<path d="M34 38c8-2 16-2 24-1"/>'] },
  // 100 — Dòng rộng: một dòng lớn với đường bờ
  100: { base: '<path d="M4 18c18-4 38-4 56 0"/><path d="M4 48c18 4 38 4 56 0"/>',
         strokes: ['<path d="M10 28h10"/>', '<path d="M26 26h12"/>', '<path d="M44 29h10"/>', '<path d="M14 38h12"/>', '<path d="M34 40h14"/>'] },
  // 180 — Cửa sông: dòng mở ra, vài bãi bồi
  180: { base: '<path d="M4 26c10 0 14-2 20-6s18-12 36-12"/><path d="M4 38c10 0 14 2 20 6s18 12 36 12"/>',
         strokes: ['<ellipse cx="40" cy="26" rx="6" ry="2.5"/>', '<ellipse cx="46" cy="40" rx="7" ry="2.5"/>', '<ellipse cx="54" cy="32" rx="4" ry="2"/>', '<path d="M10 32h14"/>', '<path d="M28 33h6"/>'] },
  // 365 — Vòng nước: mưa → dòng → biển → mây, khép thành một vòng
  365: { base: '',
         strokes: ['<path d="M20 18a6 6 0 0 1 11-3 5 5 0 0 1 9 3 4 4 0 0 1 0 8H22a4 4 0 0 1-2-8z"/>',
           '<path d="M24 30l-2 5"/>', '<path d="M31 30l-2 5"/>', '<path d="M38 30l-2 5"/>',
           '<path d="M14 42c6 0 8 4 14 4s8-4 14-4 8 4 14 4"/>', '<path d="M50 40c6-8 6-18-4-26"/>', '<path d="M14 40C6 32 8 20 16 16"/>'] },
};

/** progress ∈ [0,1]: phần nét đã vẽ. Bỏ trống = vẽ hoàn chỉnh. */
export function illustration(m, progress = 1) {
  const I = ILL[m] || ILL[7];
  const k = Math.max(0, Math.min(I.strokes.length, Math.floor(I.strokes.length * progress + 1e-9)));
  const base = I.base ? I.base.replace(/<(path|rect|circle|ellipse)(\s)/g, '<$1 class="ln"$2') : '';
  const strokes = I.strokes.map((s, i) => s.replace(/^<(\w+)/, `<$1 class="ln st${i < k ? '' : ' todo'}"`)).join('');
  return `<svg class="ill" viewBox="0 0 64 64" aria-hidden="true">${base}${strokes}</svg>`;
}

/** Trạng thái trống: một gợn nước đơn độc trên mặt phẳng — cùng họ với bộ mốc. */
export const RIPPLE = `<svg viewBox="0 0 64 40" aria-hidden="true" class="ill">
  <path class="ln" d="M4 30h56"/><path class="ln" d="M24 30c2-3 5-4 8-4s6 1 8 4"/><path class="ln" d="M32 8c2 3 3 5 3 6.5a3 3 0 0 1-6 0c0-1.5 1-3.5 3-6.5z"/>
</svg>`;
