// ui/util.js — tiện ích hiển thị dùng chung.
import { getLocale } from '../i18n.js';
import { keyToDate } from '../engine/dates.js';
import { svg, ui } from './icons.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const intlLocale = () => (getLocale() === 'vi' ? 'vi-VN' : 'en-GB');

/* Đề v11 §6.1 — nickname là NHÃN ở ngôi thứ ba, không bao giờ là hô ngữ ("Chào X" / toast / nhắc: không bao giờ).
   Đúng 3 chỗ: tiêu đề màn chào "Sổ của X", tên trong phòng (điền sẵn), caption thẻ tuần. Trống → mặc định cũ. */
export const NICK_MAX = 24;
/** Đề v13 §7.2: chọn 1 trong 5 câu Gõ bàn theo tên + ngày — trùng công thức server/src/push.js. */
export const nudgeIdx = (name, day) => { let h = 0; for (const ch of `${name}|${day}`) h = (h + ch.codePointAt(0)) % 9973; return (h % 5) + 1; };
/* Đề v13 §2.4 · mục tiêu chung: string[] (cũ) hoặc { name, facets }[] (mới) — LUÔN đọc qua asGoals / goalSetsOf.
   Nhánh giữ vị trí cố định (ô trống "" = nhánh đã bỏ), vì phút theo nhánh lưu bằng chỉ số. Trùng server/src/util.js. */
export const GOAL_MAX = 2, FACET_MAX = 6, FACET_LEN = 24;
export function asGoals(g) {
  let a = g;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch { a = []; } }
  if (!Array.isArray(a)) return [];
  const out = [];
  for (const x of a.slice(0, GOAL_MAX)) {
    const goal = typeof x === 'string' ? { name: x, facets: [] }
      : { name: String(x?.name ?? ''), facets: Array.isArray(x?.facets) ? x.facets.slice(0, FACET_MAX).map((f) => String(f ?? '')) : [], facetMin: Array.isArray(x?.facetMin) ? x.facetMin : [] };
    if (!goal.name) break;
    out.push(goal);
  }
  return out;
}
/** Mục tiêu của một phòng từ /rooms: goalSets (server mới, có nhánh + phút) — server cũ thì suy từ goals. */
export const goalSetsOf = (r) => asGoals(r?.goalSets?.length ? r.goalSets : r?.goals);
export const goalNamesOf = (r) => goalSetsOf(r).map((g) => g.name);
export const cleanNick = (s) => String(s ?? '').normalize('NFC')
  .replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g, '').trim().slice(0, NICK_MAX).trim();

/** Dựng một bộ định dạng của Intl tốn hơn dùng nó rất nhiều (Nhìn lại định dạng cả trăm ngày một lần vẽ) → mỗi kiểu chỉ dựng một lần.
 *  Bộ định dạng giữ múi giờ lúc dựng: bay sang nước khác khi app còn mở thì phải dựng lại, không thì nhãn ngày lệch một hôm. */
const formats = new Map();
function intl(kind, opts) {
  const key = `${kind}|${intlLocale()}|${new Date().getTimezoneOffset()}|${JSON.stringify(opts)}`;
  if (!formats.has(key)) formats.set(key, new Intl[kind](intlLocale(), opts));
  return formats.get(key);
}
export function fmtDay(key, opts = { weekday: 'long', day: 'numeric', month: 'numeric' }) {
  return intl('DateTimeFormat', opts).format(keyToDate(key));
}
export function fmtTime(ts) {
  return intl('DateTimeFormat', { hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}
export function fmtNum(n, digits = 0) {
  return intl('NumberFormat', { maximumFractionDigits: digits }).format(n);
}
export function mmss(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
export const minutes = (ms) => Math.round(ms / 60000);

/** Giảm chuyển động: cờ do boot.js đặt (máy xin HOẶC công tắc trong Cài đặt). Mọi hoạt ảnh chạy bằng JS phải hỏi hàm này. */
export const reduced = () => document.documentElement.hasAttribute('data-reduce');
/** behavior cho scrollIntoView / scrollTo. */
export const glide = () => (reduced() ? 'auto' : 'smooth');

/** Icon giao diện — lấy từ ui/icons.js (nguồn duy nhất). sm = 13–14px (chip, nút đếm) · lg = 18px (nút lớn). */
export const icon = {
  check: svg(ui.check), play: svg(ui.play), playLg: svg(ui.play, 'lg'),
  chevronDown: svg(ui.chevronDown, 'sm'), chevronDownLg: svg(ui.chevronDown, 'lg'), chevronLeft: svg(ui.chevronLeft, 'sm'), chevronRight: svg(ui.chevronRight, 'sm'),
  clock: svg(ui.clock, 'sm'), pip: svg(ui.pip), corner: svg(ui.cornerDownRight, 'sm'), half: svg(ui.halfSquare), more: svg(ui.more),
  minus: svg(ui.minus, 'sm'), plus: svg(ui.plus, 'sm'),
  x: svg(ui.x), pencil: svg(ui.pencil), up: svg(ui.up), down: svg(ui.down),
  grace: svg(ui.grace, 'sm'), graceEmpty: svg(ui.graceEmpty, 'sm'), lamp: svg(ui.lamp, 'sm'),
  sun: svg(ui.sun), moon: svg(ui.moon), enter: svg(ui.enter, 'sm'), gear: svg(ui.gear), search: svg(ui.search, 'sm'),
};

/** Thời lượng: tròn giờ → "5g" · có phút → "5g 20p" · dưới một giờ → "45p". EN "5h" · "5h 20m" · "45m". Không bao giờ "5:00". */
export function fmtDur(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 60000));
  const h = Math.floor(total / 60), m = total % 60;
  const [H, M] = getLocale() === 'vi' ? ['g', 'p'] : ['h', 'm'];
  if (!h) return `${m}${M}`;
  return m ? `${h}${H} ${m}${M}` : `${h}${H}`;
}
