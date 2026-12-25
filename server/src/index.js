// Nếp · Ember API — Cloudflare Worker + D1 (gói free, không gắn thẻ).
// B · đăng nhập Google + đồng bộ · C · phòng đua bạn bè · D · nhắc buổi tối (cron mỗi 15 phút).
import { HttpError, json, readJson } from './util.js';
import { signIn, requireUser, signOut, deleteAccount } from './auth.js';
import { sync } from './sync.js';
import { createRoom, joinRoom, rotateCode, updateRoom, updateMe, leaveRoom, deleteRoom, listRooms, knock, knocksSeen, presenceStart, presenceEnd, cleanupRooms, keepRoom } from './rooms.js';
import { createTask, updateTask, setTaskState, deleteTask } from './tasks.js';
import { subscribe, unsubscribe, test as testPush, runReminders } from './push.js';
import { adminStatus } from './admin.js';

const WEEKLY_CRON = '0 20 * * SUN'; // Chủ Nhật 20:00 UTC = Thứ Hai 03:00 giờ VN

const allowedOrigins = (env) => String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

function cors(req, env) {
  const origin = req.headers.get('origin') || '';
  if (!allowedOrigins(env).includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

async function route(req, env, url) {
  const { pathname: p } = url;
  const m = req.method;
  if (p === '/' || p === '/health') { // đề v11 §2.3: chạm D1 thật, một câu SELECT 1 — không đọc bảng nào
    let db = 'down';
    try { await env.DB.prepare('SELECT 1').first(); db = 'up'; } catch { /* down */ }
    return { ok: db === 'up', db, service: 'nep-api' };
  }
  if (p === '/push/key' && m === 'GET') return { key: env.VAPID_PUBLIC || null };
  if (p === '/auth/google' && m === 'POST') return signIn(req, env);

  const user = await requireUser(req, env);
  if (p === '/me' && m === 'GET') {
    const subs = await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?1').bind(user.id).first();
    return { user: { id: user.id, email: user.email, name: user.name }, remindAt: user.remind_at, pushDevices: subs.n };
  }
  if (p === '/auth/logout' && m === 'POST') { const all = (await readJson(req)).all === true; await signOut(user, env, all); return { ok: true, all }; }
  if (p === '/account' && m === 'DELETE') { await deleteAccount(user, env); return { ok: true }; }
  if (p === '/sync' && m === 'POST') return sync(req, env, user);
  if (p === '/admin/status' && m === 'GET') return adminStatus(env, user);

  if (p === '/rooms' && m === 'GET') return listRooms(url, env, user);
  if (p === '/rooms' && m === 'POST') return createRoom(req, env, user);
  if (p === '/rooms/join' && m === 'POST') return joinRoom(req, env, user);
  if (p === '/knocks/seen' && m === 'POST') return knocksSeen(env, user);
  if (p === '/presence' && m === 'POST') return presenceStart(req, env, user);
  if (p === '/presence' && m === 'DELETE') return presenceEnd(env, user);
  const t = p.match(/^\/rooms\/([A-Za-z0-9_-]{8,40})\/tasks(?:\/([A-Za-z0-9_-]{8,40})(\/state)?)?$/);
  if (t) { // đề v11 Đợt 6 · Phòng Kèm cặp
    const [, id, tid, st] = t;
    if (!tid && m === 'POST') return createTask(req, env, user, id);
    if (tid && !st && m === 'PATCH') return updateTask(req, env, user, id, tid);
    if (tid && !st && m === 'DELETE') return deleteTask(env, user, id, tid); // đề v13 §5
    if (tid && st && m === 'PUT') return setTaskState(req, env, user, id, tid);
  }
  const r = p.match(/^\/rooms\/([A-Za-z0-9_-]{8,40})(\/me|\/knock|\/code|\/keep)?$/);
  if (r) {
    const [, id, sub] = r;
    if (!sub && m === 'PATCH') return updateRoom(req, env, user, id);
    if (!sub && m === 'DELETE') return deleteRoom(env, user, id);
    if (sub === '/me' && m === 'PATCH') return updateMe(req, env, user, id);
    if (sub === '/me' && m === 'DELETE') return leaveRoom(env, user, id);
    if (sub === '/knock' && m === 'POST') return knock(req, env, user, id);
    if (sub === '/code' && m === 'POST') return rotateCode(env, user, id);
    if (sub === '/keep' && m === 'POST') return keepRoom(env, user, id);
  }

  if (p === '/push/subscribe' && m === 'POST') return subscribe(req, env, user);
  if (p === '/push/subscribe' && m === 'DELETE') return unsubscribe(req, env, user);
  if (p === '/push/test' && m === 'POST') return testPush(env, user);
  throw new HttpError(404, 'not_found');
}

export default {
  async fetch(req, env) {
    // Đề v11 §4.4 (3): Origin lạ bị chặn NGAY DÒNG ĐẦU, trước mọi truy vấn D1 — bản copy của app host nơi khác tốn đúng một phép so chuỗi.
    // Không có Origin (cron, curl, GET cùng nguồn) → cho qua; route có dữ liệu vẫn cần phiên đăng nhập.
    const origin = req.headers.get('origin');
    if (origin && !allowedOrigins(env).includes(origin)) return json({ error: 'bad_origin' }, 403);
    const headers = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(req.url);
    try {
      return json(await route(req, env, url), 200, headers);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      // Đề v11 §4.1: 401 không nói lý do (hết hạn? sai chữ ký? sai aud?) — lý do chỉ vào log của Worker.
      if (status === 401) console.warn('401', e.code);
      const code = status === 401 ? 'unauthorized' : e instanceof HttpError ? e.code : 'server_error';
      return json({ error: code }, status, { ...headers, ...(e instanceof HttpError ? e.headers : {}) });
    }
  },
  async scheduled(event, env, ctx) {
    // Hai cron: nhắc tối mỗi 15 phút · dọn dữ liệu phòng mỗi tuần (gói free cho 5 cron)
    ctx.waitUntil(event.cron === WEEKLY_CRON ? cleanupRooms(env) : runReminders(env));
  },
};
