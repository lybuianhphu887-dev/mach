// sandbox/panel.js — bảng kịch bản dựng sẵn (đề v11 §6.3). Chỉ có trong sandbox.html; app thật không có link nào tới đây.
// Mọi lần ghi đi thẳng vào DB nep-sandbox (kiểm tên DB trước mỗi lần ghi), rồi tải lại trang.
import { db, uuid } from '../db.js';
import { dayKey, addDays } from '../engine/dates.js';
import { DAY_BOUNDARY_HOUR } from '../constants.js';
import { seedRooms } from './room.stub.js';

const DAY = 864e5;
const TABLES = ['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'ledger', 'notes'];
const ICONS = ['dumbbell', 'book', 'brush'];

function guard() { if (db.name !== 'nep-sandbox') throw new Error('Sandbox: DB không phải nep-sandbox — dừng, không ghi.'); }

/** Thay toàn bộ dữ liệu sandbox (giữ settings: ngôn ngữ, giao diện). Không qua importData → không gắn importedAt. */
async function replaceAll({ habits = [], logs = [], tasks = [], focusSessions = [] }) {
  guard();
  await db.transaction('rw', [...TABLES.map((t) => db[t]), db.dailySummary], async () => {
    for (const t of TABLES) await db[t].clear();
    await db.dailySummary.clear();
    await db.habits.bulkPut(habits); await db.logs.bulkPut(logs);
    await db.tasks.bulkPut(tasks); await db.focusSessions.bulkPut(focusSessions);
  });
}

const today = () => dayKey();
function habit(name, i, { tier = 'building', startAgo = 30 } = {}) {
  const at = Date.now() - startAgo * DAY;
  return { id: uuid(), name, kind: 'binary', schedule: { type: 'daily', restDays: [] }, miniLabel: '', iconKey: ICONS[i % ICONS.length],
    startDate: addDays(today(), -startAgo), sortOrder: i, createdAt: at, archivedAt: null, deletedAt: null, updatedAt: at, tier };
}
/** Log "làm đủ" cho ngày cách hôm nay `ago` ngày. Hôm nay (ago = 0) đánh dấu đúng lúc này → màn chạm mốc hiện khi mở. */
function log(habitId, ago) {
  const at = ago === 0 ? Date.now() : Date.now() - ago * DAY;
  return { id: uuid(), habitId, date: addDays(today(), -ago), status: 'done', checkedAtUtc: at, updatedAt: at, deletedAt: null };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const scenarios = {
  /** Chuỗi N ngày, ngày thứ N là hôm nay → mở app là màn chạm mốc. */
  async streak(n) {
    const h = habit(`Chuỗi ${n} ngày`, 0, { startAgo: n });
    await replaceAll({ habits: [h], logs: range(0, n - 1).map((ago) => log(h.id, ago)) });
  },
  /** Ngày Đỉnh: 3 nếp đủ (30) + 90 phút tập trung (F = 18) + 3 việc xong (T = 6) = 54 > 45. 20 ngày trước chỉ đủ nếp (30 điểm, bậc Dày) → hôm nay là ngày mạnh nhất 3 tuần. */
  async peak() {
    const hs = ['Đi bộ', 'Đọc sách', 'Học từ'].map((n, i) => habit(n, i, { startAgo: 21 }));
    const logs = hs.flatMap((h, i) => range(0, 20).map((ago) => log(h.id, ago)));
    const t0 = Date.now();
    const sess = (startAgoMin, min) => ({ id: uuid(), date: today(), startedAtUtc: t0 - startAgoMin * 60000, endedAtUtc: t0 - (startAgoMin - min) * 60000,
      focusedMs: min * 60000, plannedMs: min * 60000, completed: true, targetType: null, targetId: null, warmup: false, pauses: [], updatedAt: t0, deletedAt: null });
    const task = (title, i) => ({ id: uuid(), title, notes: '', parentTaskId: null, dueDate: today(), originalDueDate: today(), createdAt: t0 - DAY,
      sortOrder: i, completedAt: t0 - i * 600000, completedDate: today(), linkedHabitId: null, archivedAt: null, deletedAt: null, plannedMin: null, updatedAt: t0 });
    await replaceAll({ habits: hs, logs, focusSessions: [sess(200, 45), sess(100, 45)], tasks: ['Nộp báo cáo', 'Gọi về nhà', 'Dọn bàn'].map(task) });
  },
  /** Chuỗi tạm ngắt: 9 ngày liền, rồi hai ngày trống (một ngày đệm không đỡ nổi), rồi 2 ngày làm lại. */
  async broken() {
    const h = habit('Chạy bộ', 0, { startAgo: 14 });
    await replaceAll({ habits: [h], logs: [...range(5, 13), 1, 2].map((ago) => log(h.id, ago)) });
  },
  /** 12 nếp: 5 Đang gây dựng + 7 Đang giữ, có lịch sử 40 ngày. */
  async twelve() {
    const names = ['Đi tập', 'Đọc 25 phút', 'Học HSK', 'Viết nhật ký', 'Ngủ trước 23h', 'Uống nước', 'Đánh răng tối', 'Gấp chăn', 'Vitamin', 'Tưới cây', 'Duỗi người', 'Ghi chi tiêu'];
    const hs = names.map((n, i) => habit(n, i, { tier: i < 5 ? 'building' : 'keeping', startAgo: 40 }));
    const logs = hs.flatMap((h, i) => range(1, 40).filter((ago) => (ago * (i + 3)) % 7 !== 0).map((ago) => log(h.id, ago)));
    await replaceAll({ habits: hs, logs });
  },
  async rooms() { guard(); await seedRooms(); location.hash = '#/room'; },
  /** "Qua 4:00": dời mốc đổi ngày tới 1 phút nữa — đang là "3:59", phút sau là "4:00". Date.now không bị sửa. */
  async rollover() {
    const d = new Date(Date.now() + 70000);
    localStorage.setItem('nep.sbx.boundary', String(d.getHours() + d.getMinutes() / 60));
  },
  async boundaryReset() { localStorage.removeItem('nep.sbx.boundary'); },
  /** Reset một chạm: xoá hẳn DB sandbox + mọi khoá sbx: trong localStorage. */
  async reset() {
    guard();
    db.close();
    await new Promise((res) => { const r = indexedDB.deleteDatabase('nep-sandbox'); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    localStorage.clear(); // boot.js: clear() chỉ xoá khoá sbx:
  },
};

const fmtBoundary = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function mountPanel() {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sbx-toggle'; btn.textContent = 'Kịch bản';
  const box = document.createElement('div');
  box.className = 'sbx-panel'; box.hidden = true;
  const b = (act, label, v = '') => `<button type="button" data-sbx="${act}" data-v="${v}">${label}</button>`;
  box.innerHTML = `<p class="sbx-h">Chuỗi → màn chạm mốc</p>
    <div class="sbx-row">${[3, 7, 14, 21, 30, 66, 100, 365].map((n) => b('streak', n, n)).join('')}</div>
    <p class="sbx-h">Kịch bản</p>
    <div class="sbx-row">${b('peak', 'Ngày Đỉnh')}${b('broken', 'Chuỗi tạm ngắt')}${b('twelve', '12 nếp (5 + 7)')}${b('rooms', 'Phòng giả')}</div>
    <p class="sbx-h">Mốc đổi ngày · đang là ${fmtBoundary(DAY_BOUNDARY_HOUR)}</p>
    <div class="sbx-row">${b('rollover', 'Qua 4:00 sau 1 phút')}${b('boundaryReset', 'Về 4:00')}</div>
    <div class="sbx-row">${b('reset', 'Xoá sạch sandbox')}</div>
    <p class="sbx-note">Mỗi nút thay toàn bộ dữ liệu sandbox rồi tải lại. Sổ thật không bị đụng tới.</p>`;
  btn.addEventListener('click', () => { box.hidden = !box.hidden; });
  box.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-sbx]');
    if (!el) return;
    box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    try { await scenarios[el.dataset.sbx](Number(el.dataset.v) || undefined); location.reload(); } catch (err) { alert(err.message); box.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
  });
  document.body.append(btn, box);
}
