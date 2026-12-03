// Nếp — constants.js
// Nguồn sự thật duy nhất cho mọi hằng số. Không viết lại các con số này ở chỗ khác.
// Luật v2.1: hai chỗ nói về cùng một ràng buộc → một chỗ phải SUY RA từ chỗ kia.

/* ---------- 8 hằng số gốc của Chặng 0 ---------- */

/** Cửa sổ điền bù (ngày). Ngày d bị đóng dấu khi d < today − BACKFILL_DAYS. */
export const BACKFILL_DAYS = 2;

/** Trần điểm habit: 30 · W/E (tỷ lệ, không hardcode theo số habit). */
export const HABIT_MAX = 30;

/** Trần điểm focus: 1 điểm / FOCUS_MINUTES_PER_POINT phút → 48 = 240 phút. */
export const FOCUS_CAP = 48;

/** Trần điểm task: TASK_POINTS_EACH điểm / task cha → 10 = 5 task. */
export const TASK_CAP = 10;

/** Ngưỡng bậc: band = số phần tử của BANDS nhỏ hơn hẳn điểm. 0 → 0 · (0,20] → 1 · (20,45] → 2 · >45 → 3. */
export const BANDS = Object.freeze([0, 20, 45]);

/** Tăng mỗi khi đổi công thức độ đỉnh. Ngày đã seal giữ version cũ. */
/* Phòng Cày (đề v9.1 §9.4): điểm ngày = min(360, Σ min(phút thật của phiên, 60)). Chạy một tuần rồi sửa nếu lệch. */
/* Ghi bù phút tập trung (đề v10 §5.1): trần phần ghi tay mỗi ngày. Chỉ vào sổ cá nhân, không vào Phòng. */
export const MANUAL_DAY_CAP_MIN = 240;
export const ROOM_SESSION_CAP_MIN = 60;   // trần mỗi phiên, cho điểm phòng
export const ROOM_DAY_CAP_MIN = 360;      // trần mỗi ngày, cho điểm phòng
export const FORMULA_VERSION = 2; // v2 (đề v9.1 §5.3): E chỉ đếm nếp 'building'. Ngày đã khoá sổ giữ formulaVersion cũ

/** Giới hạn cứng số habit đang hoạt động. */
export const MAX_BUILDING = 5;   // Đang gây dựng — giữ 5 vì 30·W/E cần E nhỏ mới có nghĩa
export const MAX_KEEPING = 7;    // Đang giữ — tổng 12 nếp sống
export const MAX_HABITS = MAX_BUILDING + MAX_KEEPING;

/** Mốc đổi ngày địa phương: trước 4:00 sáng vẫn tính là hôm qua. */
export const DAY_BOUNDARY_HOUR = 4;

/* ---------- Thêm ở Chặng 1–5 ---------- */

export const SCHEMA_VERSION = 2;
export const APP_VERSION = '1.13.0'; // phải trùng CACHE_VERSION (sw.js) và changelog.json[0].version
export const NOTE_MAX = 140;

/** Độ đỉnh */
export const FOCUS_MINUTES_PER_POINT = 5;
export const TASK_POINTS_EACH = 2;
export const MINI_WEIGHT = 0.5;

/** Chuỗi mềm */
export const SHIELD_EVERY = 10;      // mỗi 10 ngày liền → +1 ngày đệm
export const MAX_SHIELDS = 2;        // giữ tối đa 2 ngày đệm
export const RECOVERY_DAYS = 3;      // Chặng Bắt Lại: 3 ngày cần-làm đầu tiên sau khi đứt
export const RESILIENCE_WINDOW = 30; // Độ bền tính trên 30 ngày gần nhất
export const MILESTONES = Object.freeze([3, 7, 14, 21, 30, 66, 100, 180, 365]);

/** Lưới */
export const GRID_WEEKS = 14;        // màn Hôm nay: lưới 14 tuần
export const FIRST_DAY_OF_WEEK = 1;  // 1 = thứ Hai
export const PEAK_LOOKBACK_DAYS = 21;

/** Tasks */
export const TASK_DISPLAY_CAP = 5;
export const PENDING_DOT_DAYS = 3;
export const PENDING_ASK_DAYS = 7;

/** Pomodoro */
export const POMODORO_PRESETS = Object.freeze([25, 50]);
export const MIN_SESSION_MS = 5 * 60 * 1000; // dưới 5 phút không ghi

/** Sao lưu âm thầm */
export const BACKUP_DEBOUNCE_MS = 2000;

// v7 · cỡ chữ theo %: preset, bước ±5, kẹp 85–140. Bản cũ 's'/'m'/'l' → 95/100/115.
export const FONT_PRESETS = [90, 100, 110, 115, 125, 135];
export const FONT_MIN = 85, FONT_MAX = 140, FONT_DEFAULT = 110;
export function fontPct(settings = {}) {
  // Đề v13 §4.1: mặc định 110% cho người CHƯA đặt (thang chữ giữ nguyên tỷ lệ). Người đã đặt fontPct/fontScale giữ lựa chọn cũ.
  const v = Number(settings.fontPct) || { s: 95, m: 100, l: 115 }[settings.fontScale] || FONT_DEFAULT;
  return Math.max(FONT_MIN, Math.min(FONT_MAX, v));
}

// v8 · Pomodoro: "Thử N phút" và khoảng số phút tự chọn
export const WARMUP_MIN = 2;
export const CUSTOM_MIN = 5, CUSTOM_MAX = 180;
// v9.1 · Thời lượng của việc (tasks.plannedMin, cả việc con): preset + ô tự nhập 1–180
export const PLAN_PRESETS = [10, 25, 45];
export const PLAN_MAX = 180;
// v8 · Lưới an toàn sao lưu (A3)
export const BACKUP_STALE_DAYS = 14;   // không có File System Access: nhắc tải bản sao sau 14 ngày
export const NUDGE_SNOOZE_DAYS = 3;    // đóng dải nhắc → không hiện lại trong 3 ngày

// v8 · Phần B–D: backend Cloudflare Worker + D1 (gói free). Client ID Google là thông tin công khai.
// API cùng nguồn qua Pages Function (/api → Worker bằng service binding). Mở ở nơi khác (localhost, GitHub Pages) thì gọi về pages.dev.
export const API_BASE = location.hostname.endsWith('nep-ember.pages.dev') ? '/api' : 'https://nep-ember.pages.dev/api';
export const GOOGLE_CLIENT_ID = '383249152219-lc75jh55sq0d2hgluf9k19f0f3n06j9c.apps.googleusercontent.com';
export const SYNC_DEBOUNCE_MS = 4000;  // gom thay đổi 3–5 giây rồi mới gửi
export const ROOM_MAX = 8;             // phòng đua 2–8 người
export const REMIND_DEFAULT = '21:00'; // giờ nhắc mặc định
