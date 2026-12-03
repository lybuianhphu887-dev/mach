// sandbox/sync.stub.js — import map của sandbox.html trỏ "./sync.js" vào đây (đề v11 §6.3, lớp Mạng).
// Cùng bộ tên export với sync.js, nhưng KHÔNG có đường mạng nào: file này không gọi mạng, không nạp script ngoài.
// Đường mạng không bị "chặn" — nó không được viết ra. Lời gọi phòng đi vào room.stub.js (dữ liệu nằm trong DB sandbox).
import { handle } from './room.stub.js';

export class ApiError extends Error { constructor(status, code, retryAfter = 0) { super(code); this.status = status; this.code = code; this.retryAfter = retryAfter; } }

const hooks = { onRemoteChange: () => {}, summaries: () => ({ days: [], remind: [] }), roomDays: () => [], habitNames: () => [], onAuthChange: () => {}, onStatus: () => {} };
const USER = { name: 'Sandbox', email: 'sandbox · không có server' };
let hlc = 0;

export function nextHlc() { hlc = Math.max(hlc + 1, Date.now()); return `${String(hlc).padStart(13, '0')}-0000-sandbox`; }
export const hasPendingSync = () => false;
export function setShareHabitNames() {}
export function setSyncHooks(h) { Object.assign(hooks, h); }
/** "Đăng nhập" giả để tab Phòng chạy được — chỉ trong sandbox, không có token nào. */
export const isSignedIn = () => true;
export const syncUser = () => USER;
export const syncStatus = () => ({ signedIn: true, user: USER, lastAt: null, error: null, busy: false });
export function installSyncHooks() {}
export const syncBreakerOpen = () => false;
export const netState = () => ({ fails: 0, until: 0 });

export async function api(path, { method = 'GET', body } = {}) {
  const out = await handle(method, path, body);
  if (out && out.__error) throw new ApiError(out.status, out.__error);
  return out;
}

export async function renderGoogleButton(el) { if (el) el.textContent = 'Sandbox: không có đăng nhập Google.'; }
export async function signOut() { hooks.onAuthChange(); }
export async function deleteAccount() { hooks.onAuthChange(); }
export function markReplace() {}
export function clearReplace() {}
export function queueSync() {}
export async function syncNow() { return 0; }
export function startSync() {}
