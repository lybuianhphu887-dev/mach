// tasks.js — đề v11 Đợt 6 · Phòng Kèm cặp: chủ phòng giao việc, thành viên làm.
// HAI BẢNG, HAI NGƯỜI GHI: room_task chỉ chủ phòng ghi · room_task_state chỉ chính thành viên ghi (user_id = phiên đăng nhập).
// Chủ phòng ĐỌC được state trong phòng mình, KHÔNG bao giờ ghi. Quyền kiểm ở đây, không tin client.
// Chủ phòng thấy: xong/chưa · bước nhỏ đã tick · phút vào ĐÚNG việc giao. Không thấy việc riêng, tên nếp, tổng phút cả ngày (§1.3).
import { HttpError, clip, isDayKey, randomToken, readJson, memberIds, resolveMember } from './util.js';

export const TASK_TITLE_MAX = 120;
const MAX_OPEN_TASKS = 40;      // việc cha đang mở trong một phòng
const MAX_STEPS = 12;           // bước nhỏ / việc
const FOCUS_MAX_MS = 12 * 3600000;   // trần phút vào một việc giao
const WITHDRAWN_SHOW_MS = 14 * 86400000; // việc đã rút vẫn hiện mờ 14 ngày ("Chủ phòng đã rút việc này"), rồi thôi trả về

async function roomFor(env, roomId, userId) {
  const m = await env.DB.prepare(`SELECT m.user_id, r.owner_id, r.state FROM room_members m JOIN rooms r ON r.id = m.room_id
    WHERE m.room_id = ?1 AND m.user_id = ?2`).bind(roomId, userId).first();
  if (!m) throw new HttpError(404, 'not_member');
  if (m.state === 'dormant') throw new HttpError(409, 'room_dormant');
  return m;
}
const planOf = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 && n <= 600 ? n : null; };

/** POST /rooms/:id/tasks { title, plannedMin?, dueDate?, assigneeId?, parentId? } — chỉ chủ phòng. */
export async function createTask(req, env, user, roomId) {
  const m = await roomFor(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  const b = await readJson(req);
  const title = clip(b.title, TASK_TITLE_MAX);
  if (!title) throw new HttpError(400, 'bad_title');
  let assignee = null, parentId = null;
  if (b.parentId) {
    const p = await env.DB.prepare('SELECT id, assignee_id, parent_id FROM room_task WHERE id = ?1 AND room_id = ?2 AND deleted_at IS NULL AND withdrawn_at IS NULL')
      .bind(String(b.parentId), roomId).first();
    if (!p || p.parent_id) throw new HttpError(400, 'bad_parent'); // bước nhỏ chỉ một tầng
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_task WHERE parent_id = ?1 AND deleted_at IS NULL AND withdrawn_at IS NULL').bind(p.id).first();
    if (n.n >= MAX_STEPS) throw new HttpError(409, 'too_many_steps');
    parentId = p.id; assignee = p.assignee_id; // bước nhỏ theo người nhận của việc cha
  } else {
    if (b.assigneeId) {
      assignee = await resolveMember(env, roomId, String(b.assigneeId));
      if (!assignee || assignee === user.id) throw new HttpError(400, 'bad_assignee');
    }
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM room_task WHERE room_id = ?1 AND parent_id IS NULL AND deleted_at IS NULL AND withdrawn_at IS NULL').bind(roomId).first();
    if (n.n >= MAX_OPEN_TASKS) throw new HttpError(409, 'too_many_tasks');
  }
  const id = randomToken(12);
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO room_task (id, room_id, assigner_id, assignee_id, title, planned_min, due_date, parent_id, sort_order, updated_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)`)
    .bind(id, roomId, user.id, assignee, title, parentId ? null : planOf(b.plannedMin), !parentId && isDayKey(b.dueDate) ? b.dueDate : null, parentId, now).run();
  return { id };
}

/** PATCH /rooms/:id/tasks/:tid { title?, plannedMin?, dueDate?, withdrawn?: boolean } — chỉ chủ phòng. Rút việc = withdrawn_at, KHÔNG xoá dòng. */
export async function updateTask(req, env, user, roomId, taskId) {
  const m = await roomFor(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  const b = await readJson(req);
  const now = Date.now();
  const title = typeof b.title === 'string' ? clip(b.title, TASK_TITLE_MAX) || null : null;
  const withdraw = typeof b.withdrawn === 'boolean' ? b.withdrawn : null;
  const r = await env.DB.prepare(`UPDATE room_task SET
      title = CASE WHEN id = ?1 THEN COALESCE(?3, title) ELSE title END,
      planned_min = CASE WHEN id = ?1 AND ?4 = 1 THEN ?5 ELSE planned_min END,
      due_date = CASE WHEN id = ?1 AND ?6 = 1 THEN ?7 ELSE due_date END,
      withdrawn_at = CASE WHEN ?8 IS NULL THEN withdrawn_at WHEN ?8 = 1 THEN COALESCE(withdrawn_at, ?9) ELSE NULL END,
      updated_at = ?9
    WHERE (id = ?1 OR (?8 IS NOT NULL AND parent_id = ?1)) AND room_id = ?2 AND deleted_at IS NULL`).bind(
    taskId, roomId, title,
    'plannedMin' in b ? 1 : 0, planOf(b.plannedMin),
    'dueDate' in b ? 1 : 0, isDayKey(b.dueDate) ? b.dueDate : null,
    withdraw === null ? null : withdraw ? 1 : 0, now,
  ).run();
  if (!r.meta.changes) throw new HttpError(404, 'no_task');
  return { ok: true };
}

/* Đề v13 §5 · Xoá hẳn chỉ khi CHƯA AI ĐỤNG: 0 người xong, 0 bước nhỏ đã tick, 0 phút tập trung — cả việc lẫn các bước nhỏ của nó.
   Client không biết state của 7 người kia, nên quyết định nằm ở đây, trong MỘT lô (D1 batch = một giao dịch):
   cùng một điều kiện NOT EXISTS cho cả hai câu → hoặc xoá sạch cả hai, hoặc không xoá gì. */
const TOUCHED = `EXISTS (SELECT 1 FROM room_task_state s WHERE (s.task_id = ?1 OR s.task_id IN (SELECT c.id FROM room_task c WHERE c.parent_id = ?1))
    AND (s.done_at IS NOT NULL OR s.focused_ms > 0))`;
const DEL_STATES = `DELETE FROM room_task_state WHERE (task_id = ?1 OR task_id IN (SELECT c.id FROM room_task c WHERE c.parent_id = ?1))
    AND EXISTS (SELECT 1 FROM room_task p WHERE p.id = ?1 AND p.room_id = ?2 AND p.parent_id IS NULL)
    AND NOT ${TOUCHED}`;
const DEL_TASKS = `DELETE FROM room_task WHERE (id = ?1 OR parent_id = ?1) AND room_id = ?2
    AND EXISTS (SELECT 1 FROM room_task p WHERE p.id = ?1 AND p.room_id = ?2 AND p.parent_id IS NULL)
    AND NOT ${TOUCHED}`;

/** DELETE /rooms/:id/tasks/:tid — chỉ chủ phòng, chỉ việc cha (kéo theo bước nhỏ). Trả { deleted }.
 *  deleted = false ⇒ có người đã đụng (có thể đúng lúc này — race thật): client đổi sang Rút việc và nói một câu, không báo lỗi. */
export async function deleteTask(env, user, roomId, taskId) {
  const m = await roomFor(env, roomId, user.id);
  if (m.owner_id !== user.id) throw new HttpError(403, 'owner_only');
  const exists = await env.DB.prepare('SELECT id FROM room_task WHERE id = ?1 AND room_id = ?2 AND parent_id IS NULL AND deleted_at IS NULL').bind(taskId, roomId).first();
  if (!exists) throw new HttpError(404, 'no_task');
  const [, del] = await env.DB.batch([
    env.DB.prepare(DEL_STATES).bind(taskId, roomId),
    env.DB.prepare(DEL_TASKS).bind(taskId, roomId),
  ]);
  return { deleted: del.meta.changes > 0 };
}

/** PUT /rooms/:id/tasks/:tid/state { done?: boolean, focusedMs?: number } — chỉ thành viên được giao, chỉ dòng của CHÍNH MÌNH. */
export async function setTaskState(req, env, user, roomId, taskId) {
  const m = await roomFor(env, roomId, user.id);
  const task = await env.DB.prepare('SELECT id, assignee_id, withdrawn_at FROM room_task WHERE id = ?1 AND room_id = ?2 AND deleted_at IS NULL')
    .bind(taskId, roomId).first();
  if (!task) throw new HttpError(404, 'no_task');
  if (m.owner_id === user.id || (task.assignee_id && task.assignee_id !== user.id)) throw new HttpError(403, 'not_assignee');
  if (task.withdrawn_at) throw new HttpError(409, 'withdrawn');
  const b = await readJson(req);
  const now = Date.now();
  const done = typeof b.done === 'boolean' ? (b.done ? 1 : 0) : null;
  const fms = b.focusedMs == null ? null : Math.max(0, Math.min(FOCUS_MAX_MS, Math.round(Number(b.focusedMs) || 0)));
  // Phút vào việc: không tăng nhanh hơn thời gian thật đã trôi từ lần ghi trước (+2 phút lệch giờ) — cùng luật với phút phòng (§4.6).
  // Đề v13 §5: ghi CÓ ĐIỀU KIỆN việc còn sống — chủ phòng xoá chen giữa lúc kiểm và lúc ghi thì không để lại state mồ côi.
  const w = await env.DB.prepare(`INSERT INTO room_task_state (task_id, user_id, done_at, focused_ms, updated_at)
      SELECT ?1, ?2, CASE WHEN ?3 = 1 THEN ?5 ELSE NULL END, MIN(COALESCE(?4, 0), 6 * 3600000), ?5
      WHERE EXISTS (SELECT 1 FROM room_task WHERE id = ?1 AND deleted_at IS NULL AND withdrawn_at IS NULL)
    ON CONFLICT (task_id, user_id) DO UPDATE SET
      done_at = CASE WHEN ?3 IS NULL THEN room_task_state.done_at WHEN ?3 = 1 THEN COALESCE(room_task_state.done_at, ?5) ELSE NULL END,
      focused_ms = CASE WHEN ?4 IS NULL THEN room_task_state.focused_ms
        ELSE MIN(?4, room_task_state.focused_ms + (?5 - room_task_state.updated_at) + 120000) END,
      updated_at = ?5`).bind(taskId, user.id, done, fms, now).run();
  if (!w.meta.changes) throw new HttpError(404, 'no_task');
  return { ok: true };
}

/** Việc giao cho danh sách phòng (gọi từ listRooms). Chủ phòng: mọi việc + state của mọi người. Thành viên: việc của mình + state của mình. */
export async function tasksForRooms(env, user, rooms) {
  const out = new Map(rooms.map((r) => [r.id, []]));
  if (!rooms.length) return out;
  const ids = JSON.stringify(rooms.map((r) => r.id));
  const since = Date.now() - WITHDRAWN_SHOW_MS;
  const tasks = (await env.DB.prepare(`SELECT t.id, t.room_id, t.assignee_id, t.title, t.planned_min, t.due_date, t.parent_id, t.sort_order, t.withdrawn_at
      FROM room_task t JOIN rooms r ON r.id = t.room_id
      WHERE t.room_id IN (SELECT value FROM json_each(?1)) AND t.deleted_at IS NULL AND (t.withdrawn_at IS NULL OR t.withdrawn_at > ?3)
        AND (r.owner_id = ?2 OR t.assignee_id IS NULL OR t.assignee_id = ?2)
      ORDER BY t.sort_order`).bind(ids, user.id, since).all()).results;
  if (!tasks.length) return out;
  const states = (await env.DB.prepare(`SELECT s.task_id, s.user_id, s.done_at, s.focused_ms FROM room_task_state s
      JOIN room_task t ON t.id = s.task_id JOIN rooms r ON r.id = t.room_id
      WHERE t.room_id IN (SELECT value FROM json_each(?1)) AND (s.user_id = ?2 OR r.owner_id = ?2)`).bind(ids, user.id).all()).results;
  const byTask = new Map();
  for (const s of states) {
    if (!byTask.has(s.task_id)) byTask.set(s.task_id, []);
    byTask.get(s.task_id).push(s);
  }
  const owner = new Map(rooms.map((r) => [r.id, r.owner_id === user.id]));
  const people = [];
  for (const t of tasks) {
    if (t.assignee_id) people.push([t.room_id, t.assignee_id]);
    if (owner.get(t.room_id)) for (const s of byTask.get(t.id) || []) people.push([t.room_id, s.user_id]);
  }
  const midsOf = await memberIds(people);
  for (const t of tasks) {
    const ss = byTask.get(t.id) || [], mids = midsOf.get(t.room_id);
    const mine = ss.find((s) => s.user_id === user.id);
    const row = {
      id: t.id, title: t.title, plannedMin: t.planned_min, dueDate: t.due_date, parentId: t.parent_id,
      assigneeId: t.assignee_id && mids.get(t.assignee_id), withdrawn: !!t.withdrawn_at,
      mine: mine ? { doneAt: mine.done_at, focusedMs: mine.focused_ms } : null,
    };
    // Chủ phòng: state từng người (khoá = id thành viên như trong danh sách members) — đúng ba thứ: xong lúc nào, phút vào việc này
    if (owner.get(t.room_id)) row.states = Object.fromEntries(ss.map((s) => [mids.get(s.user_id), { doneAt: s.done_at, focusedMs: s.focused_ms }]));
    out.get(t.room_id).push(row);
  }
  return out;
}
