// roomtasks.js — đề v11 Đợt 6 · Phòng Kèm cặp: bản sao trên máy của việc chủ phòng giao.
// Hôm nay đọc từ đây (hiện được cả khi mất mạng). Mỗi lần tải phòng thành công thì ghi đè.
// Việc đã rút KHÔNG biến mất khỏi màn đang mở: Hôm nay giữ dòng mờ "Chủ phòng đã rút việc này" tới hết ngày máy thấy nó bị rút.
import { dayKey } from './engine/dates.js';

const LS = 'mach.rooms.tasks';
export const ROOM_TASK_CAP = 5; // nhóm riêng trên Hôm nay — không tính vào TASK_DISPLAY_CAP

let cache = read();
function read() {
  try { const v = JSON.parse(localStorage.getItem(LS)); if (v && Array.isArray(v.rooms)) return v; } catch { /* bỏ qua */ }
  return { rooms: [] };
}
function write() { try { localStorage.setItem(LS, JSON.stringify(cache)); } catch { /* bỏ qua */ } }
const listeners = new Set();
/** Báo cho store khi bản sao đổi (để điểm T của Độ Đỉnh tính lại). */
export function onRoomTasksChange(fn) { listeners.add(fn); }
const emit = () => { for (const fn of listeners) fn(); };

/** Gọi sau mỗi lần GET /rooms thành công. Chỉ phòng đang thức — phòng ngủ, phòng đã rời rơi khỏi bản sao. */
export function saveRoomTasks(rooms, today = dayKey()) {
  const prev = new Map();
  for (const r of cache.rooms) for (const x of r.tasks) prev.set(x.id, x);
  cache = {
    at: Date.now(),
    rooms: (rooms || []).map((r) => ({
      id: r.id, name: r.name, owner: !!r.owner,
      hide: !!r.members?.find((m) => m.me)?.settings?.hideTasks,
      tasks: (r.tasks || []).map((x) => {
        const old = prev.get(x.id);
        // Lần đầu máy thấy việc bị rút (trước đó còn mở) → nhớ ngày đó, Hôm nay giữ dòng mờ tới hết ngày
        const seenWithdrawn = x.withdrawn ? (old?.seenWithdrawn || (old && !old.withdrawn ? today : null)) : null;
        return { ...x, seenWithdrawn };
      }),
    })),
  };
  write();
  emit();
}
export function clearRoomTasks() { cache = { rooms: [] }; write(); emit(); }
export const roomTaskRooms = () => cache.rooms;

/** Sửa lạc quan dòng của chính mình (trước khi PUT lên server); trả bản cũ để hoàn tác khi lỗi. */
export function setMine(roomId, taskId, patch) {
  const r = cache.rooms.find((x) => x.id === roomId);
  const x = r?.tasks.find((y) => y.id === taskId);
  if (!x) return null;
  const old = x.mine;
  x.mine = { doneAt: null, focusedMs: 0, ...(old || {}), ...patch };
  write();
  emit();
  return { undo: () => { x.mine = old; write(); emit(); } };
}
export function findRoomTask(roomId, taskId) {
  const r = cache.rooms.find((x) => x.id === roomId);
  return r ? { room: r, task: r.tasks.find((y) => y.id === taskId) || null } : { room: null, task: null };
}
export const stepsOf = (room, parentId) => room.tasks.filter((x) => x.parentId === parentId);
const doneDay = (x) => (x.mine?.doneAt ? dayKey(x.mine.doneAt) : null);

/**
 * Nhóm "Bài giao" trên Hôm nay: phòng mình KHÔNG làm chủ, không bật "Ẩn việc của phòng này".
 * Việc cha chưa xong (hoặc xong hôm nay) · việc vừa bị rút hôm nay (mờ). Tối đa ROOM_TASK_CAP dòng tất cả các phòng.
 */
export function assignedForToday(today = dayKey()) {
  const groups = [];
  let left = ROOM_TASK_CAP, more = 0;
  for (const r of cache.rooms) {
    if (r.owner || r.hide) continue;
    const rows = r.tasks.filter((x) => !x.parentId && (x.withdrawn
      ? x.seenWithdrawn === today && !x.mine?.doneAt
      : !x.mine?.doneAt || doneDay(x) === today));
    rows.sort((a, b) => (!!a.mine?.doneAt - !!b.mine?.doneAt) || (a.withdrawn - b.withdrawn));
    const shown = rows.slice(0, Math.max(0, left));
    more += rows.length - shown.length;
    left -= shown.length;
    if (shown.length) groups.push({ room: r, tasks: shown });
  }
  return { groups, more };
}

/** Việc cha giao cho mình đã xong, theo ngày — để Độ Đỉnh cộng T như việc thường (TASK_CAP 10 vẫn chặn). */
export function roomTasksDone() {
  const out = [];
  for (const r of cache.rooms) {
    if (r.owner) continue;
    for (const x of r.tasks) {
      const d = !x.parentId && doneDay(x);
      if (d) out.push({ id: `rt:${x.id}`, title: x.title, completedDate: d, roomTask: true, roomId: r.id });
    }
  }
  return out;
}
