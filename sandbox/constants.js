// sandbox/constants.js — import map của sandbox.html trỏ "./constants.js" vào đây (đề v11 §6.3).
// Giữ nguyên mọi hằng số, chỉ dời mốc đổi ngày để thử "qua 4:00" mà KHÔNG sửa Date.now.
// "?base" là URL khác → import map không trỏ vòng lại file này.
export * from '../constants.js?base';
import { DAY_BOUNDARY_HOUR as BASE } from '../constants.js?base';

/** Mốc đổi ngày (giờ, có thể lẻ phút) do bảng kịch bản đặt; không có thì như sổ thật. */
const raw = localStorage.getItem('nep.sbx.boundary'); // localStorage đã được boot.js gắn tiền tố sbx:
const v = raw === null ? NaN : Number(raw);
export const DAY_BOUNDARY_HOUR = Number.isFinite(v) && v >= 0 && v < 24 ? v : BASE;
