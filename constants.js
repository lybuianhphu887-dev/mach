// Mạch — constants.js
// Nguồn sự thật duy nhất cho mọi hằng số. Không viết lại các con số này ở chỗ khác.
// Luật v2.1: hai chỗ nói về cùng một ràng buộc → một chỗ phải SUY RA từ chỗ kia.

/** Cửa sổ điền bù (ngày). Ngày d bị đóng dấu khi d < today − BACKFILL_DAYS. */
export const BACKFILL_DAYS = 2;

/** Trần điểm habit: 30 · W/E (tỷ lệ, không hardcode theo số habit). */
export const HABIT_MAX = 30;

/** Trần điểm focus: 1 điểm / 5 phút → 48 = 240 phút. */
export const FOCUS_CAP = 48;

/** Trần điểm task: 2 điểm / task cha → 10 = 5 task. */
export const TASK_CAP = 10;

/**
 * Ngưỡng dưới của bậc 1, 2, 3 (bậc 0 = đúng 0 điểm).
 * band = 0 nếu score = 0 · 1 nếu ≤ 20 · 2 nếu ≤ 45 · 3 nếu > 45.
 */
export const BANDS = Object.freeze([0, 20, 45]);

/** Tăng mỗi khi đổi công thức độ đỉnh. Ngày đã seal giữ version cũ. */
export const FORMULA_VERSION = 1;

/** Giới hạn cứng số habit đang hoạt động. */
export const MAX_HABITS = 5;

/** Mốc đổi ngày địa phương: trước 4:00 sáng vẫn tính là hôm qua. */
export const DAY_BOUNDARY_HOUR = 4;
