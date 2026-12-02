// sync.js — B · Đồng bộ điện thoại ↔ laptop (đề v8). Không bắt đăng nhập: offline vẫn là chế độ mặc định đầy đủ.
// · Mọi lần ghi vào bảng sổ (Dexie hook) được đóng một mốc HLC = max(giờ máy, hlc lớn nhất đã thấy) + bộ đếm + mã máy.
//   Bản ghi "bẩn" = hlc ≠ syncedHlc → đẩy lên. Server phân xử bằng hlc (bản SỬA mới hơn thắng), cấp server_seq để kéo.
// · Không đồng bộ: dailySummary (mỗi máy tự tính), runtime (phiên Pomodoro đang chạy, file sao lưu), cài đặt hiển thị của từng máy.
// · Gom thay đổi vài giây rồi mới gửi (cùng nhịp với backup.js).
import { db } from './db.js';
import { API_BASE, GOOGLE_CLIENT_ID, SYNC_DEBOUNCE_MS } from './constants.js';
import { getLocale } from './i18n.js';

const TABLES = ['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'ledger', 'settings', 'notes'];
const LOCAL_SETTINGS = new Set(['lastBackupAt', 'fontPct', 'fontScale', 'density', 'locale']);
const CHUNK = 250;
const LS = { token: 'mach.sync.token', user: 'mach.sync.user', seq: 'mach.sync.seq', last: 'mach.sync.lastAt', replace: 'mach.sync.replace', device: 'mach.device', share: 'mach.rooms.shareHabits' };

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* bỏ qua */ } },
};

/* ---------- HLC ---------- */
const device = (() => {
  let d = ls.get(LS.device);
  if (!d) { d = Math.random().toString(36).slice(2, 10); ls.set(LS.device, d); }
  return d;
})();
let hlcMs = 0, hlcCount = 0;
export function nextHlc() {
  const now = Date.now();
  if (now > hlcMs) { hlcMs = now; hlcCount = 0; } else hlcCount++;
  return `${String(hlcMs).padStart(13, '0')}-${String(hlcCount % 10000).padStart(4, '0')}-${device}`;
}
function observeHlc(h) {
  const ms = Number(String(h).slice(0, 13));
  if (ms > hlcMs) { hlcMs = ms; hlcCount = 0; }
}
const hlcFromMs = (ms) => `${String(Math.max(0, Number(ms) || 0)).padStart(13, '0')}-0000-${device}`;

const ridOf = (tbl, row) => (tbl === 'settings' ? row.key : tbl === 'logs' ? `${row.habitId}|${row.date}` : row.id);
const dayOf = (tbl, row) => (tbl === 'logs' || tbl === 'notes' ? row.date || null : null);
const pkOf = (tbl, row) => (tbl === 'settings' ? row.key : row.id);

/* ---------- Trạng thái ---------- */
const state = { running: null, again: false, timer: null, error: null, lastPull: 0, pending: true };
const hooks = { onRemoteChange: () => {}, summaries: () => ({ days: [], remind: [] }), roomDays: () => [], habitNames: () => [], onAuthChange: () => {}, onStatus: () => {} };
/** Có thay đổi trên máy chưa đẩy lên (hoặc chưa đồng bộ lần nào từ lúc mở app). */
export const hasPendingSync = () => state.pending || !!state.running;
/** Chia sẻ tên thói quen cho phòng: chỉ khi chính người dùng bật trong phòng. */
export function setShareHabitNames(on) { if (on) ls.set(LS.share, '1'); else ls.del(LS.share); }
export function setSyncHooks(h) { Object.assign(hooks, h); }

export const isSignedIn = () => !!ls.get(LS.token);
export const syncUser = () => { try { return JSON.parse(ls.get(LS.user) || 'null'); } catch { return null; } };
export const syncStatus = () => ({ signedIn: isSignedIn(), user: syncUser(), lastAt: Number(ls.get(LS.last)) || null, error: state.error, busy: !!state.running });

/* ---------- Dexie hooks: đóng mốc hlc cho mọi lần ghi ---------- */
let installed = false;
export function installSyncHooks() {
  if (installed) return;
  installed = true;
  for (const t of TABLES) {
    db[t].hook('creating', function (pk, obj, tx) {
      if (tx && tx.__fromSync) return;
      obj.hlc = nextHlc();
      delete obj.syncedHlc;
      queueSync();
    });
    db[t].hook('updating', function (mods, pk, obj, tx) {
      if (tx && tx.__fromSync) return undefined;
      const keys = Object.keys(mods);
      if (keys.length && keys.every((k) => k === 'syncedHlc' || k === 'hlc')) return undefined;
      queueSync();
      return { hlc: nextHlc() };
    });
  }
}

/* ---------- API ---------- */
export class ApiError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
export async function api(path, { method = 'GET', body } = {}) {
  const token = ls.get(LS.token);
  let r;
  try {
    r = await fetch(API_BASE + path, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError(0, 'offline'); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && token) { clearSession(); hooks.onAuthChange(); }
  if (!r.ok) throw new ApiError(r.status, data.error || 'error');
  return data;
}

function clearSession() {
  for (const k of [LS.token, LS.user, LS.seq, LS.last, LS.replace, LS.share]) ls.del(k);
}

/* ---------- Đăng nhập Google (Google Identity Services, tải khi người dùng bấm) ---------- */
let gsiLoading = null;
function loadGsi() {
  if (self.google?.accounts?.id) return Promise.resolve();
  if (!gsiLoading) {
    gsiLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { gsiLoading = null; reject(new ApiError(0, 'offline')); };
      document.head.appendChild(s);
    });
  }
  return gsiLoading;
}

/** Hiện nút "Đăng nhập với Google" chính chủ vào el. Xong thì gọi onDone(user). */
export async function renderGoogleButton(el, onDone, onError) {
  await loadGsi();
  self.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    ux_mode: 'popup',
    use_fedcm_for_prompt: true,
    callback: async (resp) => {
      try {
        const out = await api('/auth/google', { method: 'POST', body: { credential: resp.credential, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, locale: getLocale() } });
        ls.set(LS.token, out.token);
        ls.set(LS.user, JSON.stringify(out.user));
        ls.del(LS.seq);
        hooks.onAuthChange();
        await syncNow();
        onDone?.(out.user);
      } catch (e) { onError?.(e); }
    },
  });
  self.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', locale: getLocale() });
}

export async function signOut() {
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* vẫn đăng xuất trên máy */ }
  clearSession();
  try { self.google?.accounts?.id?.disableAutoSelect(); } catch { /* bỏ qua */ }
  hooks.onAuthChange();
}

export async function deleteAccount() {
  await api('/account', { method: 'DELETE' });
  clearSession();
  hooks.onAuthChange();
}

/** Nhập sổ kiểu "Thay toàn bộ" khi đang đồng bộ → lần sync tới xoá sạch bản cũ trên server rồi đẩy bản mới. */
export function markReplace() { if (isSignedIn()) ls.set(LS.replace, '1'); }
export function clearReplace() { ls.del(LS.replace); }

/* ---------- Đồng bộ ---------- */
export function queueSync(delay = SYNC_DEBOUNCE_MS) {
  state.pending = true;
  if (!isSignedIn()) return;
  clearTimeout(state.timer);
  state.timer = setTimeout(() => syncNow().catch(() => {}), delay);
}

/** Bản ghi cũ (trước khi có đồng bộ) chưa có hlc → đóng mốc theo updatedAt để bản sửa gần đây vẫn thắng. */
async function stampLegacy() {
  await db.transaction('rw', TABLES.map((t) => db[t]), async (tx) => {
    tx.__fromSync = true;
    for (const t of TABLES) {
      const rows = await db[t].filter((r) => !r.hlc).toArray();
      for (const r of rows) {
        await db[t].update(pkOf(t, r), { hlc: hlcFromMs(r.updatedAt || r.createdAt || r.checkedAtUtc || r.startedAtUtc || 0) });
      }
    }
  });
}

async function collectDirty() {
  const out = [];
  for (const t of TABLES) {
    const rows = await db[t].filter((r) => r.hlc && r.hlc !== r.syncedHlc).toArray();
    for (const r of rows) {
      if (t === 'settings' && LOCAL_SETTINGS.has(r.key)) continue;
      if (t === 'logs' && (!r.habitId || !r.date)) continue;
      const { syncedHlc, ...data } = r;
      out.push({ tbl: t, rid: ridOf(t, r), data: JSON.stringify(data), hlc: r.hlc, deleted: 0, day: dayOf(t, r), pk: pkOf(t, r) });
    }
  }
  // Cùng một rid (vd. hai log cùng ngày khác id) → giữ bản có hlc lớn nhất
  const best = new Map();
  for (const c of out) { const k = `${c.tbl}|${c.rid}`; if (!best.has(k) || best.get(k).hlc < c.hlc) best.set(k, c); }
  return [...best.values()];
}

async function markPushed(list) {
  if (!list.length) return;
  await db.transaction('rw', TABLES.map((t) => db[t]), async (tx) => {
    tx.__fromSync = true;
    for (const c of list) {
      const cur = await db[c.tbl].get(c.pk);
      if (cur && cur.hlc === c.hlc) await db[c.tbl].update(c.pk, { syncedHlc: c.hlc });
    }
  });
}

/** Áp thay đổi từ server. force = bản bị server từ chối (ngày đã khoá) → server là sự thật. */
async function applyRemote(changes, force = false) {
  if (!changes.length) return 0;
  let n = 0;
  await db.transaction('rw', TABLES.map((t) => db[t]), async (tx) => {
    tx.__fromSync = true;
    for (const c of changes) {
      if (!TABLES.includes(c.tbl)) continue;
      observeHlc(c.hlc);
      let local;
      if (c.tbl === 'logs') {
        const [habitId, date] = c.rid.split('|');
        local = await db.logs.where({ habitId, date }).first();
      } else local = await db[c.tbl].get(c.rid);
      if (!force && local?.hlc && local.hlc >= c.hlc) {
        if (local.hlc === c.hlc && local.syncedHlc !== c.hlc) await db[c.tbl].update(pkOf(c.tbl, local), { syncedHlc: c.hlc });
        continue;
      }
      if (c.deleted) {
        if (local) { await db[c.tbl].delete(pkOf(c.tbl, local)); n++; }
        continue;
      }
      let data;
      try { data = JSON.parse(c.data); } catch { continue; }
      if (!data || typeof data !== 'object') continue;
      if (c.tbl === 'logs' && local && local.id !== data.id) await db.logs.delete(local.id);
      await db[c.tbl].put({ ...data, hlc: c.hlc, syncedHlc: c.hlc });
      n++;
    }
  });
  return n;
}

async function runSync() {
  await stampLegacy();
  const dirty = await collectDirty();
  const replace = ls.get(LS.replace) === '1';
  const { days, remind } = hooks.summaries();
  const roomDays = hooks.roomDays();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let since = Number(ls.get(LS.seq)) || 0;
  let changed = 0;
  let i = 0, first = true;
  // Đẩy theo lô; lô cuối (hoặc không có gì để đẩy) kéo hết thay đổi về
  do {
    const chunk = dirty.slice(i, i + CHUNK);
    i += CHUNK;
    const res = await api('/sync', {
      method: 'POST',
      body: { since, tz, locale: getLocale(), replace: first && replace, changes: chunk.map(({ pk, ...c }) => c),
        ...(first ? { days, remind, ...(roomDays.length ? { roomDays } : {}) } : {}), ...(first && ls.get(LS.share) === '1' ? { habitNames: hooks.habitNames() } : {}) },
    });
    first = false;
    if (replace) ls.del(LS.replace);
    await markPushed(chunk);
    changed += await applyRemote(res.rejected || [], true);
    changed += await applyRemote(res.changes || []);
    since = res.seq;
    ls.set(LS.seq, String(since));
    let more = res.more;
    while (more) {
      const r2 = await api('/sync', { method: 'POST', body: { since, tz, locale: getLocale(), changes: [] } });
      changed += await applyRemote(r2.changes || []);
      since = r2.seq; more = r2.more;
      ls.set(LS.seq, String(since));
    }
  } while (i < dirty.length);
  ls.set(LS.last, String(Date.now()));
  return changed;
}

/** Đồng bộ ngay (một luồng duy nhất; gọi chồng thì chạy thêm một lượt sau). */
export async function syncNow() {
  if (!isSignedIn()) return 0;
  if (state.running) { state.again = true; return state.running; }
  state.running = (async () => {
    hooks.onStatus();
    try {
      state.pending = false; // ghi mới trong lúc đang chạy sẽ bật lại cờ
      const n = await runSync();
      state.error = null;
      if (n) hooks.onRemoteChange();
      return n;
    } catch (e) {
      state.error = e.code || 'error';
      state.pending = true;
      return 0;
    } finally {
      state.running = null;
      hooks.onStatus();
      if (state.again) { state.again = false; queueSync(500); }
    }
  })();
  return state.running;
}

/** Gọi một lần khi mở app: đồng bộ, rồi đồng bộ lại khi quay về tab / có mạng / mỗi 5 phút. */
export function startSync() {
  installSyncHooks();
  syncNow(); // chưa đăng nhập thì không làm gì
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - state.lastPull > 60000) { state.lastPull = Date.now(); syncNow(); }
  });
  addEventListener('online', () => syncNow());
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 5 * 60 * 1000);
}
