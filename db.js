// Nếp — db.js: schema Dexie, ghi dữ liệu, export/import.
// Luật: mọi bản ghi có id (UUID client) · updatedAt · deletedAt? (tombstone, không xoá cứng).

import Dexie from './vendor/dexie.mjs';
import { SCHEMA_VERSION, BACKFILL_DAYS } from './constants.js';
import { daysToReseal } from './engine/merge.js';

/* Đề v11 §6.3: sandbox là DATABASE KHÁC HẲN, chọn theo đường dẫn trang (không theo localStorage — sửa được bằng Console). */
export const IS_SANDBOX = typeof location !== 'undefined' && /\/sandbox(\.html)?$/.test(location.pathname);
export const db = new Dexie(IS_SANDBOX ? 'nep-sandbox' : 'mach');

db.version(1).stores({
  habits: 'id, sortOrder, deletedAt',
  logs: 'id, &[habitId+date], date, habitId',
  tasks: 'id, dueDate, completedDate, parentTaskId',
  focusSessions: 'id, date, startedAtUtc',
  dailySummary: 'date',          // dẫn xuất, có đóng dấu — không export, không sync
  pauses: 'id, fromDate, toDate',
  ledger: 'id, date',            // append-only, rỗng cho tới V3
  settings: 'key',
  runtime: 'key',                // trạng thái máy: phiên focus đang chạy, handle file sao lưu
});

// v2 (bản v3 giao diện): ghi chú một dòng cho mỗi ngày. id = date → mỗi ngày đúng một bản ghi.
db.version(2).stores({
  notes: 'id, date',
});

export const uuid = () => crypto.randomUUID();
export const now = () => Date.now();

const EXPORT_TABLES = ['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'ledger', 'settings', 'notes'];

/* ---------- Đọc toàn bộ (dữ liệu cá nhân, đủ nhỏ để giữ trong bộ nhớ) ---------- */
// Tab khác mở bản mới nâng db.version(...) → đóng kết nối, báo giao diện chỉ cho Tải lại. Không bao giờ ghi đè schema cũ.
db.on('versionchange', () => {
  db.close();
  try { window.dispatchEvent(new CustomEvent('nep:db-upgraded')); } catch { /* bỏ qua */ }
  return false;
});

export async function loadAll() {
  const [habits, logs, tasks, sessions, pauses, summaries, settingsRows, notes] = await Promise.all([
    db.habits.toArray(), db.logs.toArray(), db.tasks.toArray(), db.focusSessions.toArray(),
    db.pauses.toArray(), db.dailySummary.toArray(), db.settings.toArray(), db.notes.toArray(),
  ]);
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
  return {
    habits: habits.filter((h) => !h.deletedAt),
    logs: logs.filter((l) => !l.deletedAt),
    tasks: tasks.filter((t) => !t.deletedAt),
    sessions: sessions.filter((s) => !s.deletedAt),
    pauses: pauses.filter((p) => !p.deletedAt),
    summaries: new Map(summaries.map((s) => [s.date, s])),
    notes: new Map(notes.filter((n) => !n.deletedAt).map((n) => [n.date, n])),
    settings,
  };
}

/* ---------- Ghi ---------- */
const stamp = (o) => ({ ...o, updatedAt: now() });

export async function put(table, record) {
  const r = stamp({ id: record.id || uuid(), ...record });
  await db[table].put(r);
  return r;
}
export async function patch(table, id, changes) {
  await db[table].update(id, stamp(changes));
}
export async function softDelete(table, id) {
  await db[table].update(id, { deletedAt: now(), updatedAt: now() });
}

export async function setSetting(key, value) {
  await db.settings.put({ key, value, id: key, updatedAt: now() });
}
export async function getRuntime(key) { return (await db.runtime.get(key))?.value; }
export async function setRuntime(key, value) { await db.runtime.put({ key, value }); }
export async function delRuntime(key) { await db.runtime.delete(key); }

/** Đặt trạng thái log của một thói quen trong một ngày. status = null → bỏ đánh dấu (tombstone). Trả về bản ghi đã lưu. */
export async function setLog(habitId, date, status, extra = {}) {
  const existing = await db.logs.where({ habitId, date }).first();
  if (!status) {
    if (existing && !existing.deletedAt) await patch('logs', existing.id, { deletedAt: now() });
    return null;
  }
  const rec = {
    id: existing?.id || uuid(), habitId, date, status,
    checkedAtUtc: existing && !existing.deletedAt ? existing.checkedAtUtc : now(),
    // Chỉ là schema (v4): mức pin và lý do bỏ lỡ — UI làm sau dogfood
    energy: existing?.energy ?? null, missReason: existing?.missReason ?? null,
    deletedAt: null, ...extra,
  };
  return put('logs', rec); // trả về bản ghi đã lưu (id thật) để RAM khớp với đĩa
}

/* ---------- Export ---------- */
/** Bỏ siêu dữ liệu đồng bộ (mốc của dòng, mốc đã đẩy, mốc từng trường): vào sổ khác thì vô nghĩa. */
const plain = ({ hlc, syncedHlc, clk, ...r }) => r;
export async function exportData() {
  const out = { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString() };
  for (const t of EXPORT_TABLES) out[t] = (await db[t].toArray()).map(plain);
  return out;
}

/* ---------- Bản sao an toàn (1.14) ----------
   Chụp cả sổ vào `runtime` ngay trước hai việc khó quay lại: lượt đồng bộ đầu tiên của cách gộp mới, và đổi sang sổ của tài khoản khác.
   Chỉ nằm trên máy này; tải về được ở Cài đặt → Dữ liệu; tự xoá sau SAFETY_DAYS ngày. */
const SAFETY_DAYS = 30;
/** Bản đang cất: { at, reason } — để Cài đặt hiện một dòng mà không phải nạp cả bản sao vào bộ nhớ. */
export const safety = { at: 0, reason: '' };
export async function keepSafetyCopy(reason) {
  const meta = { at: now(), reason };
  const data = await exportData();
  await db.runtime.bulkPut([{ key: 'safety', value: data }, { key: 'safetyMeta', value: meta }]);
  Object.assign(safety, meta);
}
/** Lúc mở app: bản quá hạn thì xoá, còn hạn thì nhớ mốc. */
export async function initSafety() {
  const meta = await getRuntime('safetyMeta');
  if (!meta) return;
  if (now() - meta.at > SAFETY_DAYS * 86400000) await db.runtime.bulkDelete(['safety', 'safetyMeta']);
  else Object.assign(safety, meta);
}
export const safetyCopy = () => getRuntime('safety');

/* ---------- Import: xem trước → Thay toàn bộ | Hợp nhất (LWW theo updatedAt) ---------- */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATED = new Set(['logs', 'focusSessions', 'notes']);
/** Mã bản ghi được ghép thẳng vào thuộc tính HTML (data-id) → không nhận ký tự nào phá được dấu nháy. */
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 64 && !/[<>"'&`\s]/.test(v);
/** Ngày có thật. App đi từng ngày từ startDate tới hôm nay: một ngày hỏng là vòng lặp không dừng, mở app lên là treo.
 *  Từ 1969: máy hết pin lâu ngày, đồng hồ về 0 là 1/1/1970 — sổ ghi lúc đó vẫn là sổ thật. */
const isDay = (v) => typeof v === 'string' && DAY_RE.test(v) && v >= '1969' && !Number.isNaN(Date.parse(v));
/** Ngày người dùng tự gõ ở Tạm gác. Ô ngày nhận cả năm gõ thiếu ("26" → 0026) lẫn thừa chữ số, và lần đã xoá vẫn nằm trong file.
 *  App chỉ SO SÁNH ngày này, không đi từng ngày → đúng dạng là nhận, đừng vì nó mà từ chối cả cuốn sổ. */
const isTypedDay = (v) => typeof v === 'string' && /^\d{4,6}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const blankOr = (ok, v) => v == null || v === '' || ok(v);
const isWeekdays = (v) => Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
/** Một dòng nhập hợp lệ tối thiểu: object thường, có khoá (id chuỗi; settings: key chuỗi), ngày và mốc giờ đúng kiểu. */
function validRow(t, r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  if (t === 'settings') return typeof r.key === 'string' && r.key.length <= 64;
  if (!isId(r.id)) return false;
  if (DATED.has(t) && !isDay(r.date)) return false;
  if (t === 'logs' && !(isId(r.habitId) && blankOr(Number.isFinite, r.checkedAtUtc))) return false;
  if (t === 'habits' && !(typeof r.name === 'string' && blankOr(isDay, r.startDate) && blankOr(Number.isFinite, r.archivedAt) && blankOr(isWeekdays, r.schedule?.restDays))) return false;
  if (t === 'pauses' && !(isTypedDay(r.fromDate) && blankOr(isTypedDay, r.toDate))) return false;
  if (t === 'tasks' && typeof r.title !== 'string') return false;
  if (t === 'notes' && typeof r.text !== 'string') return false;
  return true;
}
const rowsOf = (data, t) => (Array.isArray(data[t]) ? data[t].filter((r) => validRow(t, r)) : []);

/* Đề v13-4 P4 B2 · kiểm file nhập TRƯỚC khi ghi: sai một chỗ là từ chối CẢ FILE (không nhập một nửa).
   - Khoá nguy hiểm (__proto__ / constructor / prototype) ở bất kỳ tầng nào → từ chối (chặn Prototype Pollution khi trải / gán).
   - Giới hạn độ sâu, độ dài mọi chuỗi, độ dài tên khoá, số bản ghi mỗi bảng.
   - Mọi dòng của mọi bảng phải hợp lệ theo validRow (trước đây dòng hỏng bị lọc lặng lẽ). */
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const IMPORT_MAX = { habits: 500, logs: 200000, tasks: 50000, focusSessions: 100000, pauses: 5000, ledger: 100000, settings: 500, notes: 20000 };
const STR_MAX = 20000, KEY_MAX = 64, DEPTH_MAX = 8;
function cleanTree(v, depth) {
  if (depth > DEPTH_MAX) return false;
  if (typeof v === 'string') return v.length <= STR_MAX;
  if (v === null || typeof v !== 'object') return true;
  if (Array.isArray(v)) { for (const x of v) if (!cleanTree(x, depth + 1)) return false; return true; }
  for (const k of Object.keys(v)) {
    if (BAD_KEYS.has(k) || k.length > KEY_MAX || !cleanTree(v[k], depth + 1)) return false;
  }
  return true;
}
export function checkImport(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.habits) || !Array.isArray(data.logs)) throw new Error('invalid');
  if (!cleanTree(data, 0)) throw new Error('invalid');
  for (const t of EXPORT_TABLES) {
    if (data[t] === undefined) continue;
    if (!Array.isArray(data[t]) || data[t].length > IMPORT_MAX[t] || !data[t].every((r) => validRow(t, r))) throw new Error('invalid');
  }
}

export function previewImport(data) {
  checkImport(data);
  data = Object.fromEntries(EXPORT_TABLES.map((t) => [t, rowsOf(data, t)]).concat([['schemaVersion', data.schemaVersion]]));
  if ((data.schemaVersion || 0) > SCHEMA_VERSION) throw new Error('newer');
  const dates = data.logs.map((l) => l.date).filter(Boolean).sort();
  const doneDays = new Set(data.logs.filter((l) => !l.deletedAt && (l.status === 'done' || l.status === 'mini')).map((l) => l.date));
  return {
    days: doneDays.size,
    habits: data.habits.filter((h) => !h.deletedAt && !h.archivedAt).length,
    logs: data.logs.filter((l) => !l.deletedAt).length,
    tasks: (data.tasks || []).filter((t) => !t.deletedAt).length,
    sessions: (data.focusSessions || []).length,
    from: dates[0] || null,
    to: dates[dates.length - 1] || null,
  };
}

/** Bản ghi đi vào bằng đường nhập file được đánh dấu importedAt (giữ mốc cũ nếu file đã có). Settings không đánh dấu. */
function stampImported(t, rows) {
  if (t === 'settings') return rows;
  const at = Date.now();
  return rows.map((r) => (r && typeof r === 'object' && !r.importedAt ? { ...r, importedAt: at } : r));
}

export async function importData(data, mode) {
  checkImport(data); // kiểm lại ngay trước khi ghi (không tin bước xem trước)
  await db.transaction('rw', [...EXPORT_TABLES.map((t) => db[t]), db.dailySummary], async (tx) => {
    // Hợp nhất: dòng từ file mang mốc theo giờ sửa ghi TRONG FILE — nhập một bản sao cũ không đè được bản mới hơn trên máy khác.
    if (mode !== 'replace') tx.__import = true;
    const reseal = new Set();
    for (const t of EXPORT_TABLES) {
      const rows = stampImported(t, rowsOf(data, t).map(plain));
      if (mode === 'replace') {
        await db[t].clear();
        await db[t].bulkPut(rows);
      } else {
        for (const row of rows) {
          const key = t === 'settings' ? row.key : row.id;
          if (key == null) continue;
          let cur = await db[t].get(key);
          // logs: cùng [habitId+date] nhưng khác id → coi là một bản ghi
          if (!cur && t === 'logs') cur = await db.logs.where({ habitId: row.habitId, date: row.date }).first();
          if (cur && (row.updatedAt || 0) <= (cur.updatedAt || 0)) continue;
          if (cur && t === 'logs' && cur.id !== row.id) await db.logs.delete(cur.id);
          await db[t].put(row);
          daysToReseal(t, cur, row).forEach((d) => reseal.add(d));
        }
      }
    }
    // dailySummary là dẫn xuất: thay toàn bộ thì đóng dấu lại từ đầu, hợp nhất thì đóng dấu lại đúng những ngày có thêm dữ liệu
    if (mode === 'replace') await db.dailySummary.clear();
    else await db.dailySummary.bulkDelete([...reseal]);
  });
}

/** Tính lại toàn bộ lịch sử: xoá mọi ngày đã đóng dấu, app sẽ đóng dấu lại bằng công thức hiện tại. */
export async function clearSummaries() { await db.dailySummary.clear(); }

/** T1 (đề v9.1 §5.4): cấu trúc nếp đổi (chuyển tầng, cất, lấy lại, xoá) → bỏ mọi bản đóng dấu của vùng CHƯA khoá sổ
 *  (> today − BACKFILL_DAYS) để tính lại theo E mới. Ngày đã khoá sổ giữ nguyên, kể cả formulaVersion của nó. */
export async function clearOpenSummaries(today) {
  const [y, m, d] = today.split('-').map(Number);
  const from = new Date(Date.UTC(y, m - 1, d - BACKFILL_DAYS)).toISOString().slice(0, 10);
  await db.dailySummary.where('date').above(from).delete();
}
