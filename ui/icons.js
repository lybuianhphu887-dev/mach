// ui/icons.js — một bộ icon, một luật: viewBox 24×24, stroke 1.6, round cap + join, fill none, currentColor.
// Không thư viện icon. Mỗi icon là phần ruột SVG; svg() bọc lại theo đúng luật (class .ic trong CSS).

export function svg(inner, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

/* ---------- Icon giao diện ---------- */
export const ui = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  // Làm gọn: vòng tròn tô đặc một nửa — đồng bộ với nút check bên trái
  half: '<circle cx="12" cy="12" r="7.5"/><path class="fill" d="M12 4.5a7.5 7.5 0 0 0 0 15z"/>',
  // Play bo mềm ba đỉnh cho hợp Lexend
  play: '<path class="fill" d="M8.5 6.2v11.6c0 .8.9 1.3 1.6.9l9-5.8c.6-.4.6-1.3 0-1.7l-9-5.8c-.7-.5-1.6 0-1.6.8z"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  pencil: '<path d="M15.5 5.5l3 3L9 18l-4 1 1-4z"/><path d="M13.5 7.5l3 3"/>',
  up: '<path d="M7 14l5-5 5 5"/>',
  down: '<path d="M7 10l5 5 5-5"/>',
  grace: '<circle class="fill" cx="12" cy="15.5" r="2.6"/><path d="M7.5 10.5c1.6-2.6 7.4-2.6 9 0"/>',
  graceEmpty: '<circle cx="12" cy="15.5" r="2.6" stroke-dasharray="2 2"/><path d="M7.5 10.5c1.6-2.6 7.4-2.6 9 0" opacity=".45"/>',
};

/* ---------- 12 icon cho thói quen ---------- */
export const HABIT_ICONS = {
  dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  shoe: '<path d="M3 16.5V12l3-1 2 2.5h3.5L15 15l5 .8c.6.1 1 .6 1 1.2v.5H3z"/><path d="M3 19.5h18M9.5 13.5l1-2M12 14l1-2"/>',
  book: '<path d="M12 6.5C10 5 7 4.7 3.5 5.2v13c3.5-.5 6.5-.2 8.5 1.3 2-1.5 5-1.8 8.5-1.3v-13C17 4.7 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
  brush: '<path d="M14.5 4.5l5 5-7 7-5-5z"/><path d="M7.5 11.5l-2.4 2.4c-1 1-1.1 2.6-.3 3.7L3.5 19.5c1.7.6 4 .4 5.4-1l2.4-2.4"/>',
  pen: '<path d="M14 4l6 6-8.5 8.5-5.5 1 1-5.5z"/><path d="M12.5 11.5l-5.5 7.5M14 4l-2 2"/><circle cx="13.6" cy="10.4" r="1"/>',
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
  return key && HABIT_ICONS[key] ? svg(HABIT_ICONS[key], cls) : '';
}
