// ui/mascot.js — "Bé Than Hồng": linh vật của Nếp. viewBox 64 · ≤ 10 path · nét mực 1.6 tròn ·
// lõi --cell-2 / --red · đúng 2 chấm mắt · một đốm tàn trên đỉnh. Không bao giờ buồn, không bao giờ trách.
// Chỉ xuất hiện ở: trang việc trống (idle) · bên vòng Pomodoro (focus/rest) · màn chuỗi tạm ngắt (rekindle, tĩnh) ·
// Kệ Kỷ Niệm + lúc tròn nếp (glow, có phụ kiện theo iconKey). KHÔNG ở màn Hôm nay bình thường.

const BODY = '<path class="mc-body" d="M14 44c0-12 8-21 18-30 10 9 18 18 18 30 0 9-8 14-18 14s-18-5-18-14z"/>';
const CORE = '<path class="mc-core" d="M21 49c0-5 5-8 11-10 6 2 11 5 11 10 0 5-5 7-11 7s-11-2-11-7z"/>';
const EYES_OPEN = '<circle class="mc-eye" cx="27" cy="33" r="1.7"/><circle class="mc-eye" cx="37" cy="33" r="1.7"/>';
const EYES_SHUT = '<path class="mc-ln" d="M25 33.5q2 1.6 4 0M35 33.5q2 1.6 4 0"/>';
const SMILE = '<path class="mc-ln" d="M30 37.5q2 1.8 4 0"/>';
const SPARK = '<path class="mc-ln mc-spark" d="M40 9l1.5-3M43 11l3-1"/>';

const ACCESSORY = {
  // tạ → băng đô đỏ
  dumbbell: '<path class="mc-band" d="M20 27q12-5 24 0"/>',
  // sách → kính tròn
  book: '<path class="mc-ln" d="M24 33a3 3 0 1 0 6 0a3 3 0 1 0-6 0M34 33a3 3 0 1 0 6 0a3 3 0 1 0-6 0M30 33h4"/>',
  // cọ → cầm một cây cọ
  brush: '<path class="mc-ln" d="M48 46l8-10M56 36l2-3"/>',
};

/**
 * @param {'idle'|'focus'|'rest'|'rekindle'|'glow'} pose
 * @param {{ iconKey?: string, cls?: string }} [opts]
 */
export function mascot(pose, { iconKey = '', cls = '' } = {}) {
  const hot = pose === 'focus' || pose === 'glow'; // lõi đỏ khi đang cháy; màn tạm ngắt KHÔNG có đỏ
  const eyes = pose === 'rest' ? EYES_SHUT : EYES_OPEN;
  const extra = pose === 'glow' ? (ACCESSORY[iconKey] || '') + '<path class="mc-ln" d="M8 30l-3-1M56 30l3-1M12 20l-2-2M52 20l2-2"/>' : '';
  return `<svg class="mascot mc-${pose} ${hot ? 'hot' : ''} ${cls}" viewBox="0 0 64 64" aria-hidden="true">${BODY}${CORE}${eyes}${SMILE}${SPARK}${extra}</svg>`;
}
