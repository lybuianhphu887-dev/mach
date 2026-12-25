// engine/merge.js — hai máy cùng sửa một bản ghi giữa hai lần đồng bộ (1.14).
// Thuần: không đụng IndexedDB, không đụng mạng → có test trong tests/engine.test.js.
//
// Mỗi TRƯỜNG có một mốc riêng (mốc = hlc của lần sửa trường đó). Gộp hai bản = lấy từng trường ở bên có mốc lớn hơn.
// Cách này không cần biết ai đẩy trước, câu trả lời nào của server bị rớt, hay một bản được gửi mấy lần: gộp thế nào cũng ra một kết quả.
//   row.clk = { v, b, f }  v = row.hlc lúc ghi bảng mốc này · b = mốc của mọi trường không có tên trong f · f = { trường: mốc }
// Bản ghi chưa ai sửa lại thì không có clk: mọi trường mang mốc của cả dòng (row.hlc).
// Máy còn chạy bản cũ (trước 1.14) sửa dòng thì đổi hlc mà không đổi clk → v lệch hlc → biết là bảng mốc đã cũ.

import { addDays, dayKey } from './dates.js';
import { BACKFILL_DAYS, MINI_WEIGHT } from '../constants.js';

/** Siêu dữ liệu của việc đồng bộ — không phải nội dung sổ. */
const META = new Set(['hlc', 'syncedHlc', 'clk', 'updatedAt']);
export const isMeta = (k) => META.has(k);

export const same = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const fieldsOf = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !META.has(k));
/** Hai bản cùng nội dung (bỏ qua siêu dữ liệu đồng bộ và thứ tự trường)? */
export const sameContent = (a, b) => fieldsOf(a, b).every((k) => same(a[k], b[k]));

const fresh = (row) => !!row.clk && row.clk.v === row.hlc;
const clocks = (row) => (fresh(row) ? row.clk : { b: row.hlc, f: {} });
const at = (c, k) => c.f[k] || c.b;

/** Bảng mốc mới sau khi máy này vừa sửa `fields` của `row` (bản TRƯỚC khi sửa), ở mốc hlc. */
export function touched(row, fields, hlc) {
  const c = clocks(row);
  return { v: hlc, b: c.b, f: { ...c.f, ...Object.fromEntries(fields.map((k) => [k, hlc])) } };
}

/**
 * Gộp bản trên máy này với bản của server. Trả { row, mine }:
 *   mine = false → bản của server đã có đủ, `row` chính là nó.
 *   mine = true  → máy này còn trường mới hơn; `row` là bản gộp, người gọi cấp mốc mới rồi đẩy lên.
 */
export function mergeRecord(local, remote) {
  const L = clocks(local), R = remote.clk || { b: remote.hlc, f: {} };
  // Bảng mốc của bản kia đã cũ (máy chạy bản cũ sửa đè): trường nào khác với bản mình từng thấy ở đúng mốc đó thì chính là trường vừa bị sửa.
  // Riêng deletedAt tự mang giờ xoá: giờ đó mới hơn bảng mốc nghĩa là chính máy bản cũ vừa xoá, dù bên này đã sửa trường khác từ đó tới giờ.
  const theirs = (k) => {
    const r = at(R, k);
    if (fresh(remote) || !remote.clk || same(local[k], remote[k])) return r;
    return at(L, k) === r || (k === 'deletedAt' && remote[k] > Number(String(r).slice(0, 13))) ? remote.hlc : r;
  };
  const b = L.b > R.b ? L.b : R.b;
  const row = {}, f = {};
  let mine = false;
  for (const k of fieldsOf(local, remote)) {
    const l = at(L, k), r = theirs(k), keep = l > r;
    const v = keep ? local[k] : remote[k];
    if (v !== undefined) row[k] = v;
    if ((keep ? l : r) !== b) f[k] = keep ? l : r;
    if (keep && !same(local[k], remote[k])) mine = true;
  }
  if (!mine && (fresh(remote) || !remote.clk)) return { row: remote, mine };
  row.updatedAt = Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0);
  row.hlc = remote.hlc;
  row.clk = { v: remote.hlc, b, f };
  return { row, mine };
}

/** Phần của một bản ghi được tính vào điểm ngày: [ngày, trọng số] — null = không tính gì. */
function credit(tbl, r) {
  if (!r || r.deletedAt) return null;
  if (tbl === 'logs') return r.status === 'done' ? [r.date, 1] : r.status === 'mini' ? [r.date, MINI_WEIGHT] : null;
  if (tbl === 'focusSessions') return [r.date, Number(r.focusedMs) || 0];
  if (tbl === 'tasks') return r.completedDate && !r.parentTaskId ? [r.completedDate, 1] : null;
  return null;
}
/**
 * Ngày nào phải đóng dấu lại khi bản `before` trên máy này đổi thành `after` từ máy khác (hoặc từ file nhập)?
 *  · Có thêm bằng chứng đã làm (tick, phiên, việc xong mà máy này chưa biết lúc khoá sổ) → đóng dấu lại.
 *  · Bị gỡ đi → chỉ khi gỡ lúc ngày đó CÒN MỞ. Xoá cả một nếp về sau thì ngày đã khoá sổ giữ nguyên, như trên máy đã xoá.
 */
export function daysToReseal(tbl, before, after) {
  const a = credit(tbl, before), b = credit(tbl, after);
  if (same(a, b)) return [];
  const out = [];
  const open = (day) => !after?.updatedAt || dayKey(after.updatedAt) <= addDays(day, BACKFILL_DAYS);
  if (b && (!a || a[0] !== b[0] || b[1] > a[1] || open(b[0]))) out.push(b[0]);
  if (a && (!b || a[0] !== b[0]) && open(a[0])) out.push(a[0]);
  return out;
}
