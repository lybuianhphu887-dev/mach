// ui/icons.js — NGUỒN ICON DUY NHẤT (đề v9.1 §3.6). Không ký tự Unicode, không emoji.
// Luật: viewBox 24 · fill none · stroke currentColor · 1.6 · round cap + join. Cỡ: 16px trong dòng · 18px nút lớn · 13–14px chip.
// Hai ngoại lệ được fill vì chính hình mang nghĩa: Làm gọn (nửa ô đặc) và mốc 100 / 365 (khối đặc).
// aria-hidden khi cạnh đã có chữ; đứng một mình thì nút chứa nó phải có aria-label.

export function svg(inner, cls = '', label = '') {
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" ${a11y}>${inner}</svg>`;
}

/* ---------- Icon giao diện ---------- */
export const ui = {
  enter: '<path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="M9 11l-4 4 4 4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  play: '<path d="M8.5 5.8v12.4L19 12z"/>',
  chevronDown: '<path d="M6 9.5l6 6 6-6"/>',
  chevronUp: '<path d="M6 14.5l6-6 6 6"/>',
  chevronLeft: '<path d="M14.5 6l-6 6 6 6"/>',
  chevronRight: '<path d="M9.5 6l6 6-6 6"/>',
  // Đồng hồ nổi: cửa sổ lớn, ô nhỏ ở góc
  pip: '<path d="M20.5 10V6a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 6v11A1.5 1.5 0 0 0 5 18.5h5"/><rect x="13" y="13" width="8" height="6.5" rx="1.2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  cornerDownRight: '<path d="M5 6v6a2 2 0 0 0 2 2h11"/><path d="M15 11l3 3-3 3"/>',
  // Làm gọn: nửa ô chia chéo — ngoại lệ được tô
  halfSquare: '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/><path d="M5 19V6.2L18.3 19z" fill="currentColor" stroke="none" opacity=".8"/>',
  more: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  pencil: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 6.5l3 3"/>',
  up: '<path d="M6 14.5l6-6 6 6"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  grace: '<circle cx="12" cy="15.5" r="2.6" fill="currentColor" stroke="none"/><path d="M7.5 10.5c1.6-2.6 7.4-2.6 9 0"/>',
  graceEmpty: '<circle cx="12" cy="15.5" r="2.6" stroke-dasharray="2 2"/><path d="M7.5 10.5c1.6-2.6 7.4-2.6 9 0" opacity=".45"/>',
  lamp: '<path d="M12 3.5c-2 2.2-3.4 4-3.4 6a3.4 3.4 0 0 0 6.8 0c0-2-1.4-3.8-3.4-6z"/><path d="M9.5 17h5M10.5 20h3"/>',
};

/** Cục pin — vẽ riêng: stroke 1.4 (mảnh hơn một nhịp vì nó to hơn), ba vạch rect rx 1.1 tô --cell-2, không viền. */
export function batterySvg(level = 0) {
  const bars = [0, 1, 2].map((i) => `<rect class="b-bar" x="${3.2 + i * 3.6}" y="8.6" width="2.6" height="5.8" rx="1.1" opacity="${i < level ? 1 : 0}"/>`).join('');
  return `<svg class="batt" viewBox="0 0 24 24" aria-hidden="true"><rect class="b-body" x="1" y="6" width="17" height="11" rx="2.5"/><path class="b-tip" d="M20.5 10v3"/>${bars}</svg>`;
}

/* ---------- Icon nhận diện nếp (danh sách mở — thêm lúc cần) ---------- */
export const HABIT_ICONS = {
  dumbbell: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
  book: '<path d="M4 4.8A1.8 1.8 0 0 1 5.8 3H19v16H5.8A1.8 1.8 0 0 0 4 20.8z"/><path d="M4 17.2A1.8 1.8 0 0 1 5.8 15.4H19"/>',
  brush: '<path d="M5 19c2 0 3-1 3-3 0-1.2-.8-2-2-2s-2 .8-2 2c0 1-.4 2-1 2.6.6.3 1.3.4 2 .4z"/><path d="M8.6 14.4 18 5a2.1 2.1 0 0 1 3 3l-9.4 9.4"/>',
  newspaper: '<rect x="3" y="5" width="18" height="14" rx="1.6"/><path d="M7 9h6M7 12h6M7 15h4M16.5 9h1.5v6h-1.5z"/>',
  pen: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 6.5 17.5 9.5"/>',
  sunrise: '<path d="M12 4v3M6 8l2 2M3 15.5h3M18 15.5h3M18 8l-2 2"/><path d="M8 15.5a4 4 0 0 1 8 0"/><path d="M3.5 19.5h17"/>',
  shoe: '<path d="M3 16.5V12l3-1 2 2.5h3.5L15 15l5 .8c.6.1 1 .6 1 1.2v.5H3z"/><path d="M3 19.5h18M9.5 13.5l1-2M12 14l1-2"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M8.5 20.5h7"/>',
  bowl: '<path d="M3.5 12h17a8.5 7 0 0 1-17 0z"/><path d="M8 9.5c1-1.6 2.5-2.5 4-2.5s3 .9 4 2.5M15 4.5l4 3M17 3.5l3.5 2.5M9 20.5h6"/>',
  tea: '<path d="M5 9.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H15.5M8.5 3.5c-.8 1 .8 2-.1 3M12 3.5c-.8 1 .8 2-.1 3"/>',
  sprout: '<path d="M12 20.5V11"/><path d="M12 13c0-3.5-2.5-6-7-6 0 4 2.5 6 7 6zM12 11c0-3 2-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/><path d="M7 20.5h10"/>',
  meditate: '<circle cx="12" cy="5.5" r="2"/><path d="M12 8.5v5M8 11.5l4 2 4-2M4.5 18c2-.5 4.5-2.5 7.5-2.5s5.5 2 7.5 2.5M6.5 20.5h11"/>',
  drop: '<path d="M12 3.5c3 3.7 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.8 6-10.5z"/><path d="M9.2 14.5a3 3 0 0 0 2.8 2.8"/>',
};
export const HABIT_ICON_KEYS = Object.keys(HABIT_ICONS);

export function habitIcon(key, cls = '') {
  return key && HABIT_ICONS[key] ? svg(HABIT_ICONS[key], `hi ${cls}`) : '';
}

/* ---------- 9 mốc Ember (viewBox 48) — đề v9.1 §3.8 ----------
   3→66 rộng dần nhưng là NÉT; 100 hẹp lại nhưng là KHỐI ĐẶC (than sống lâu hơn lửa); 365 vòng đỏ đặc.
   Chỉ 100 và 365 tô đỏ; còn lại stroke --ink-soft (màu lấy từ CSS). */
export const MILESTONE_ICONS = {
  3: '<path d="M24 32c-2.2 0-3.8-1.7-3.8-3.7 0-2.6 3.8-4.5 3.8-8.3 1.9 1.8 3.8 3.9 3.8 8.3 0 2-1.6 3.7-3.8 3.7z"/><path d="M17 23l-2.5-2.5M31 23l2.5-2.5"/><path d="M14 36h20"/>',
  7: '<path d="M24 36c-3.2 0-5.6-2.3-5.6-5.2 0-4 5.6-7 5.6-13 2.8 2.6 6 5.8 6 13 0 2.9-2.4 5.2-6 5.2z"/><path d="M14 39.5h20"/>',
  14: '<path d="M24 19c-1.9 1.9-3.2 3.5-3.2 5.4a3.2 3.2 0 0 0 6.4 0c0-1.9-1.3-3.5-3.2-5.4z"/><path d="M20.5 30h7v9.5h-7z"/><path d="M15 39.5h18"/>',
  21: '<path d="M26.5 37c-3.4 0-6-2.4-6-5.4 0-4.2 6-7.2 6-13 3 2.7 6.8 6 6.8 13 0 3-2.6 5.4-6.8 5.4z"/><path d="M18 37c-2.1 0-3.7-1.6-3.7-3.6 0-2.8 3.7-4.7 3.7-8.5 1.9 1.8 4.3 4.1 4.3 8.5 0 2-1.6 3.6-4.3 3.6z"/><path d="M12 40h24"/>',
  30: '<path d="M24 36c-3 0-5.3-2.2-5.3-5 0-3.8 5.3-6.6 5.3-12.3 2.7 2.5 5.7 5.5 5.7 12.3 0 2.8-2.3 5-5.7 5z"/><path d="M11 20.5a13.5 13.5 0 0 1 26 0" stroke-dasharray="2 3.6"/><path d="M14 39.5h20"/>',
  66: '<path d="M24 37c-4 0-7-2.8-7-6.3 0-5 7-8.4 7-15.2 3.4 3 8 6.8 8 15.2 0 3.5-3 6.3-8 6.3z"/><path d="M14.5 37c-2 0-3.6-1.5-3.6-3.4 0-2.7 3.6-4.5 3.6-8.2 1.8 1.6 4.2 3.9 4.2 8.2 0 1.9-1.6 3.4-4.2 3.4z"/><path d="M33.5 37c2 0 3.6-1.5 3.6-3.4 0-2.7-3.6-4.5-3.6-8.2-1.8 1.6-4.2 3.9-4.2 8.2 0 1.9 1.6 3.4 4.2 3.4z"/><path d="M9 40h30"/>',
  100: '<path class="ms-fill" d="M24 13c6.2 5.2 10.2 9.4 10.2 15.4 0 5.6-4.6 9.2-10.2 9.2s-10.2-3.6-10.2-9.2C13.8 22.4 17.8 18.2 24 13z" stroke="none"/><path class="ms-core" d="M24 23.2c-2.4 2.4-3.9 4.3-3.9 6.4a3.9 3.9 0 0 0 7.8 0c0-2.1-1.5-4-3.9-6.4z" stroke="none"/><path d="M11 41.5c3-1.6 6.2-1.6 8.8 0M28.2 41.5c2.6-1.6 5.8-1.6 8.8 0"/>',
  180: '<path d="M17 11.5h14M17 37.5h14"/><path d="M19 11.5c-2.5 4-2.5 22 0 26M29 11.5c2.5 4 2.5 22 0 26"/><path d="M24 20.5c-1.7 1.7-2.8 3.1-2.8 4.8a2.8 2.8 0 0 0 5.6 0c0-1.7-1.1-3.1-2.8-4.8z"/><path d="M24 6.5v5M24 37.5v4.5"/>',
  365: '<circle class="ms-fill" cx="24" cy="25" r="11" stroke="none"/><circle class="ms-ring" cx="24" cy="25" r="15.5"/>',
};

/** Icon mốc. locked = chưa đạt: nét đứt mờ, không tô đỏ. */
export function milestoneIcon(m, { locked = false, cls = '', label = '' } = {}) {
  const inner = MILESTONE_ICONS[m] || MILESTONE_ICONS[7];
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg class="ms ms-${m} ${locked ? 'locked' : ''} ${cls}" viewBox="0 0 48 48" ${a11y}>${inner}</svg>`;
}
