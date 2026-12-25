// sync.js — B · Đồng bộ điện thoại ↔ laptop (đề v8). Không bắt đăng nhập: offline vẫn là chế độ mặc định đầy đủ.
// · Mọi lần ghi vào bảng sổ (Dexie hook) được đóng một mốc HLC = max(giờ máy, hlc lớn nhất đã thấy) + bộ đếm + mã máy.
//   Bản ghi "bẩn" = hlc ≠ syncedHlc → đẩy lên. Bản ghi "sạch" = server đã có → server gửi gì về cũng nhận.
// · 1.14 · Hai máy cùng sửa một dòng: mỗi trường có mốc riêng (`clk`) → gộp theo TRƯỜNG (engine/merge.js), không còn "dòng nào ghi sau
//   đè cả dòng kia". Server không cho ghi đè lên bản mà máy này chưa thấy (conflicts).
// · Không đồng bộ: dailySummary (mỗi máy tự tính), runtime (phiên Pomodoro đang chạy, file sao lưu), cài đặt hiển thị của từng máy.
// · Gom thay đổi vài giây rồi mới gửi (cùng nhịp với backup.js).
import { db, keepSafetyCopy } from './db.js';
import { API_BASE, GOOGLE_CLIENT_ID, SYNC_DEBOUNCE_MS } from './constants.js';
import { getLocale } from './i18n.js';
import { mergeRecord, touched, sameContent, daysToReseal, isMeta } from './engine/merge.js';

const TABLES = ['habits', 'logs', 'tasks', 'focusSessions', 'pauses', 'ledger', 'settings', 'notes'];
const LOCAL_SETTINGS = new Set(['lastBackupAt', 'fontPct', 'fontScale', 'density', 'locale']);
const CHUNK = 250;
const KEEPALIVE_MAX = 60000; // trình duyệt chỉ cho 64 KB mỗi trang khi gửi nốt lúc rời đi
const LS = {
  token: 'mach.sync.token', user: 'mach.sync.user', seq: 'mach.sync.seq', last: 'mach.sync.lastAt', replace: 'mach.sync.replace',
  device: 'mach.device', share: 'mach.rooms.shareHabits', skew: 'mach.sync.skew',
  book: 'mach.sync.book',   // cuốn sổ (IndexedDB) nào đã kéo đủ từ tài khoản nào — lệch là kéo lại từ đầu
  owner: 'mach.sync.owner', // sổ trên máy này thuộc tài khoản nào (giữ cả sau khi đăng xuất)
};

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
/** Đồng hồ máy lệch với server bao nhiêu (đo ở mỗi câu trả lời) → mọi máy đóng mốc theo cùng một giờ, máy chỉnh sai giờ không thắng oan hay thua oan. */
let skew = Number(ls.get(LS.skew)) || 0;
function learnSkew(date) {
  const d = Date.parse(date || '') - Date.now();
  if (!Number.isFinite(d)) return;
  const v = Math.abs(d) > 60000 ? Math.round(d) : 0; // dưới một phút: coi như đúng giờ
  if (Math.abs(v - skew) > 5000) { skew = v; if (v) ls.set(LS.skew, String(v)); else ls.del(LS.skew); }
}
export function nextHlc() {
  const now = Date.now() + skew;
  if (now > hlcMs) { hlcMs = now; hlcCount = 0; }
  else if (++hlcCount > 9999) { hlcMs++; hlcCount = 0; } // bộ đếm chỉ có 4 chữ số: tràn thì sang mili giây kế, không quay về 0
  return `${String(hlcMs).padStart(13, '0')}-${String(hlcCount).padStart(4, '0')}-${device}`;
}
/** Đã thấy mốc h → mọi mốc cấp sau đó phải lớn hơn h, kể cả khi đồng hồ máy này chạy chậm. */
function observeHlc(h) {
  const ms = Number(String(h).slice(0, 13)), n = Number(String(h).slice(14, 18)) || 0;
  if (ms > hlcMs) { hlcMs = ms; hlcCount = n; } else if (ms === hlcMs && n > hlcCount) hlcCount = n;
}
/** Mọi mốc nằm trong một dòng: mốc của dòng và mốc riêng của từng trường. */
function observeRow(r) {
  observeHlc(r.hlc);
  if (r.clk?.f) for (const h of Object.values(r.clk.f)) observeHlc(h);
}
const hlcFromMs = (ms) => `${String(Math.max(0, Number(ms) || 0)).padStart(13, '0')}-0000-${device}`;
/** Bản ghi từ trước khi có đồng bộ (v8) chưa có hlc → mốc theo giờ sửa cuối. */
const oldHlc = (r) => hlcFromMs(r.updatedAt || r.createdAt || r.checkedAtUtc || r.startedAtUtc || 0);

const ridOf = (tbl, row) => (tbl === 'settings' ? row.key : tbl === 'logs' ? `${row.habitId}|${row.date}` : row.id);
const dayOf = (tbl, row) => (tbl === 'logs' || tbl === 'notes' ? row.date || null : null);
const pkOf = (tbl, row) => (tbl === 'settings' ? row.key : row.id);

/* ---------- Trạng thái ---------- */
const state = { running: null, again: false, timer: null, error: null, lastPull: 0, pending: true, hiddenAt: 0, stamped: false, sent: '', owed: 0, got: 0 };
const hooks = { onRemoteChange: () => {}, summaries: () => ({ days: [], remind: [] }), roomDays: () => [], roomFacets: () => [], habitNames: () => [], onAuthChange: () => {}, onStatus: () => {}, onOtherAccount: async () => 'merge' };
/** Có thay đổi trên máy chưa đẩy lên (hoặc chưa đồng bộ lần nào từ lúc mở app). */
export const hasPendingSync = () => state.pending || !!state.running;
/** Chia sẻ tên thói quen cho phòng: chỉ khi chính người dùng bật trong phòng. */
export function setShareHabitNames(on) { if (on) ls.set(LS.share, '1'); else ls.del(LS.share); }
export function setSyncHooks(h) { Object.assign(hooks, h); }

export const isSignedIn = () => !!ls.get(LS.token);
export const syncUser = () => { try { return JSON.parse(ls.get(LS.user) || 'null'); } catch { return null; } };
export const syncStatus = () => ({ signedIn: isSignedIn(), user: syncUser(), lastAt: Number(ls.get(LS.last)) || null, error: state.error, busy: !!state.running });

/* ---------- Dexie hooks: đóng mốc hlc cho mọi lần ghi ----------
   Gắn NGAY đầu boot(), trước mọi lần ghi: việc ghi lúc khởi động (vd. phiên tập trung khôi phục) cũng phải được đồng bộ.
   tx.__fromSync = ghi do đồng bộ hoặc do máy tự dẫn xuất → không đóng mốc. tx.__import = hợp nhất từ file → mốc theo giờ sửa ghi trong file. */
let installed = false;
export function installSyncHooks() {
  if (installed) return;
  installed = true;
  for (const t of TABLES) {
    db[t].hook('creating', function (pk, obj, tx) {
      if (tx?.__fromSync) return;
      obj.hlc = tx?.__import && obj.updatedAt ? hlcFromMs(obj.updatedAt) : nextHlc();
      delete obj.syncedHlc;
      delete obj.clk;
      queueSync();
    });
    db[t].hook('updating', function (mods, pk, obj, tx) {
      if (tx?.__fromSync) return undefined;
      // `mods` có cả khoá lồng ('schedule.n') → gộp theo trường ngoài cùng. put() cả bản ghi thì trường đồng bộ bị thiếu → trả lại nguyên.
      const fields = [...new Set(Object.keys(mods).map((k) => k.split('.')[0]))].filter((k) => !isMeta(k));
      if (!fields.length) return { hlc: obj.hlc, syncedHlc: obj.syncedHlc, clk: obj.clk };
      // Đánh dấu nếp, sửa hay làm xong một việc = khẳng định dòng đó đang có → phải thắng lần bỏ dấu / xoá CŨ HƠN ở máy kia, dù trên máy này ô
      // deletedAt không đổi. Trừ sortOrder: dời một việc thì việc đứng cạnh cũng bị đổi chỗ theo, đó không phải ý của ai về việc ấy.
      if (!obj.deletedAt && (t === 'logs' || (t === 'tasks' && fields.some((k) => k !== 'sortOrder')))) fields.push('deletedAt');
      const before = obj.hlc ? obj : { hlc: oldHlc(obj) };
      observeRow(before);
      const fromFile = tx?.__import && mods.updatedAt ? hlcFromMs(mods.updatedAt) : '';
      const hlc = fromFile > before.hlc ? fromFile : nextHlc();
      queueSync();
      return { hlc, syncedHlc: obj.syncedHlc, clk: touched(before, fields, hlc) };
    });
  }
}

/* ---------- Tự lùi nhịp + cầu dao (đề v11 §2.4) ----------
   Lỗi tạm (mất mạng, 5xx, 429) → thử lại theo bậc 1s…5 phút có jitter, MỘT setTimeout mỗi lần (không setInterval).
   429/503 hoặc 5 lần hỏng liền → cầu dao mở 15 phút (hoặc đúng Retry-After): đồng bộ nền ngừng gọi, sổ vẫn ghi trên máy. */
const BACKOFF = [1e3, 2e3, 4e3, 8e3, 16e3, 32e3, 60e3, 120e3, 300e3];
const BREAKER_MS = 15 * 60e3, TIMEOUT_MS = 10e3;
const net = { fails: 0, breakerUntil: 0, byServer: false };
const jitter = (ms) => ms * (0.75 + Math.random() * 0.5);
const BIZ_429 = new Set(['knocked_today', 'join_locked']);
const transient = (status) => status === 0 || status === 408 || status === 429 || status >= 500;
function onFail(status, retryAfter) {
  if (!transient(status)) return;
  net.fails++;
  if (status === 429 || status === 503) { net.breakerUntil = Date.now() + (retryAfter ? retryAfter * 1000 : BREAKER_MS); net.byServer = true; }
  else if (net.fails >= 5 && canCall()) { net.breakerUntil = Date.now() + BREAKER_MS; net.byServer = false; }
}
function onOk() { net.fails = 0; net.breakerUntil = 0; net.byServer = false; }
const canCall = () => Date.now() >= net.breakerUntil;
/** Cầu dao đang mở? (UI hiện dải lặng "Chưa đồng bộ được") */
export const syncBreakerOpen = () => isSignedIn() && !canCall();
/** Chỉ cho kiểm thử: đọc trạng thái lùi nhịp. */
export const netState = () => ({ ...net });

/* ---------- API ---------- */
export class ApiError extends Error { constructor(status, code, retryAfter = 0) { super(code); this.status = status; this.code = code; this.retryAfter = retryAfter; } }
export async function api(path, { method = 'GET', body, token = ls.get(LS.token) } = {}) {
  const payload = body ? JSON.stringify(body) : undefined;
  const ctl = new AbortController();
  const killer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let r;
  try {
    r = await fetch(API_BASE + path, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: payload,
      signal: ctl.signal,
      keepalive: document.visibilityState === 'hidden' && (payload?.length || 0) < KEEPALIVE_MAX, // rời app: cho gói cuối đi nốt
    });
  } catch { onFail(0); throw new ApiError(0, 'offline'); } finally { clearTimeout(killer); }
  learnSkew(r.headers.get('date'));
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && token && token === ls.get(LS.token)) { clearSession(); hooks.onAuthChange(); }
  if (!r.ok) {
    const ra = Math.min(3600, Math.max(0, Number(r.headers.get('retry-after')) || 0));
    // 429 "nghiệp vụ" (đã gõ bàn hôm nay, khoá dò mã phòng) là câu trả lời cho MỘT hành động — không được mở cầu dao đồng bộ.
    onFail(r.status === 429 && BIZ_429.has(data.error) ? 400 : r.status, ra);
    throw new ApiError(r.status, data.error || 'error', ra);
  }
  onOk();
  return data;
}

function clearSession() {
  for (const k of [LS.token, LS.user, LS.seq, LS.last, LS.replace, LS.share, LS.book]) ls.del(k);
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
        // Sổ trên máy đang thuộc tài khoản khác → hỏi trước. Không bao giờ lặng lẽ trộn sổ của hai người.
        const owner = ls.get(LS.owner);
        if (owner && owner !== out.user.id && (await hasBook())) {
          const choice = await hooks.onOtherAccount();
          if (!choice) { await api('/auth/logout', { method: 'POST', token: out.token }).catch(() => {}); return; }
          if (choice === 'switch') { await emptyBook(); await hooks.onRemoteChange(); } // tài khoản mới có thể chưa có gì để kéo về: màn hình phải trống ngay, không thì tick nhầm vào nếp của người trước
        }
        ls.set(LS.token, out.token);
        ls.set(LS.user, JSON.stringify(out.user));
        ls.set(LS.owner, out.user.id);
        ls.del(LS.seq);
        ls.del(LS.book);
        hooks.onAuthChange();
        await syncNow();
        onDone?.(out.user);
      } catch (e) { onError?.(e); }
    },
  });
  self.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', locale: getLocale() });
}

/** all = đăng xuất mọi máy: phải tới được server thì mới có nghĩa → lỗi thì ném ra, máy này giữ nguyên. */
export async function signOut(all = false) {
  try {
    const out = await api('/auth/logout', { method: 'POST', body: all ? { all: true } : undefined });
    if (all && !out.all) throw new ApiError(0, 'old_server');
  } catch (e) { if (all) throw e; /* đăng xuất thường: không tới được server vẫn đăng xuất trên máy */ }
  clearSession();
  try { self.google?.accounts?.id?.disableAutoSelect(); } catch { /* bỏ qua */ }
  hooks.onAuthChange();
}

export async function deleteAccount() {
  await api('/account', { method: 'DELETE' });
  clearSession();
  ls.del(LS.owner); // sổ ở lại trên máy, không còn thuộc tài khoản nào
  hooks.onAuthChange();
}

/** Nhập sổ kiểu "Thay toàn bộ" khi đang đồng bộ → lần sync tới xoá sạch bản cũ trên server rồi đẩy bản mới. */
export function markReplace() { if (isSignedIn()) ls.set(LS.replace, '1'); }
export function clearReplace() { ls.del(LS.replace); }

/* ---------- Cuốn sổ trên máy ---------- */
/** Mã của cuốn sổ đang nằm trong IndexedDB. Trình duyệt dọn mất IndexedDB mà còn localStorage → mã đổi → biết là phải kéo lại từ đầu. */
async function bookId() {
  let id = (await db.runtime.get('bookId'))?.value;
  if (!id) { id = crypto.randomUUID(); await db.runtime.put({ key: 'bookId', value: id }); }
  return id;
}
const hasBook = async () => (await Promise.all([db.habits.count(), db.logs.count(), db.tasks.count(), db.notes.count()])).some(Boolean);
/** Cất sổ đang có vào bản sao an toàn rồi để trống, chờ sổ của tài khoản mới. Cài đặt hiển thị của máy giữ nguyên. */
async function emptyBook() {
  await keepSafetyCopy('switch');
  await db.transaction('rw', [...TABLES.map((t) => db[t]), db.dailySummary], async (tx) => {
    tx.__fromSync = true;
    for (const t of TABLES) if (t !== 'settings') await db[t].clear();
    await db.settings.bulkDelete((await db.settings.toCollection().primaryKeys()).filter((k) => !LOCAL_SETTINGS.has(k)));
    await db.dailySummary.clear();
  });
}

/* ---------- Đồng bộ ---------- */
const HIDE_GRACE_MS = 5000; // vừa rời app: những lần ghi muộn (ghi chú đang gõ dở) vẫn được gửi nốt
export function queueSync(delay = SYNC_DEBOUNCE_MS) {
  state.pending = true;
  if (!isSignedIn()) return;
  clearTimeout(state.timer);
  if (document.visibilityState === 'hidden') { // tab nền không tiêu quota — chạy lại khi về visible
    const late = Date.now() - state.hiddenAt < HIDE_GRACE_MS && !state.retry && canCall();
    state.timer = late ? setTimeout(() => syncNow().catch(() => {}), 150) : 0;
    return;
  }
  state.timer = setTimeout(() => syncNow().catch(() => {}), Math.max(delay, net.breakerUntil - Date.now()));
}

const ALL = () => TABLES.map((t) => db[t]);
const isLocalOnly = (t, r) => t === 'settings' && LOCAL_SETTINGS.has(r.key);
/** Ghi mà không đóng mốc: thay đổi tới từ server hoặc chỉ là sổ sách của việc đồng bộ. */
const quietly = (tables, fn) => db.transaction('rw', tables, (tx) => { tx.__fromSync = true; return fn(tx); });

/** Bản ghi cũ (trước khi có đồng bộ) chưa có hlc → đóng mốc theo updatedAt để bản sửa gần đây vẫn thắng. Một lần mỗi lượt mở app. */
async function stampLegacy() {
  if (state.stamped) return;
  await quietly(ALL(), async () => {
    for (const t of TABLES) {
      for (const r of await db[t].toArray()) {
        if (!r.hlc) await db[t].update(pkOf(t, r), { hlc: oldHlc(r) });
      }
    }
  });
  state.stamped = true;
}

/** Khoá của mọi bản ghi còn phải đẩy lên. Cùng một rid (vd. hai log cùng ngày khác id) → bản có hlc lớn nhất. */
async function dirtyKeys() {
  const best = new Map();
  for (const t of TABLES) {
    for (const r of await db[t].toArray()) {
      if (!r.hlc || r.hlc === r.syncedHlc || isLocalOnly(t, r) || (t === 'logs' && (!r.habitId || !r.date))) continue;
      const k = `${t}|${ridOf(t, r)}`;
      if (!best.has(k) || best.get(k).hlc < r.hlc) best.set(k, { tbl: t, pk: pkOf(t, r), hlc: r.hlc });
    }
  }
  return [...best.values()];
}
/** Đọc lại đúng các bản ghi đó ngay trước khi gửi (lô trước có thể vừa gộp thêm thay đổi của máy khác vào chúng). */
async function pack(keys) {
  const out = [];
  for (const { tbl, pk } of keys) {
    const r = await db[tbl].get(pk);
    if (!r?.hlc || r.hlc === r.syncedHlc) continue;
    const { syncedHlc, ...data } = r;
    out.push({ tbl, rid: ridOf(tbl, r), data: JSON.stringify(data), hlc: r.hlc, deleted: 0, day: dayOf(tbl, r), pk });
  }
  return out;
}

async function markPushed(list) {
  if (!list.length) return;
  await quietly(ALL(), async () => {
    for (const c of list) {
      const cur = await db[c.tbl].get(c.pk);
      if (cur && cur.hlc === c.hlc) await db[c.tbl].update(c.pk, { syncedHlc: c.hlc });
    }
  });
}

/** Áp thay đổi từ server. force = bản bị server từ chối (ngày đã khoá) → server là sự thật. Trả về số bản ghi thật sự đổi nội dung. */
async function applyRemote(changes, { force = false, seen = null } = {}) {
  if (!changes.length) return 0;
  let n = 0;
  await quietly([...ALL(), db.dailySummary], async () => {
    const reseal = new Set();
    for (const c of changes) {
      if (!TABLES.includes(c.tbl) || isLocalOnly(c.tbl, { key: c.rid })) continue;
      seen?.add(`${c.tbl}|${c.rid}`);
      observeHlc(c.hlc);
      const table = db[c.tbl];
      const [habitId, date] = c.tbl === 'logs' ? c.rid.split('|') : [];
      const local = await (c.tbl === 'logs' ? table.where({ habitId, date }).first() : table.get(c.rid));
      const pk = local && pkOf(c.tbl, local);
      if (local?.hlc === c.hlc) { // chính bản này → chỉ ghi nhận là đã khớp với server
        if (local.syncedHlc !== c.hlc) await table.update(pk, { syncedHlc: c.hlc });
        continue;
      }
      if (c.deleted) { // sổ bị "Thay toàn bộ" ở máy khác: bỏ theo, trừ bản máy này vừa sửa thêm
        if (!local || (!force && local.hlc !== local.syncedHlc && local.hlc > c.hlc)) continue;
        await table.delete(pk);
        daysToReseal(c.tbl, local, null).forEach((d) => reseal.add(d));
        n++;
        continue;
      }
      let data;
      try { data = JSON.parse(c.data); } catch { continue; }
      if (!data || typeof data !== 'object') continue;
      // Server có thể đã kẹp hlc của dòng (máy gửi chạy nhanh giờ) → so bảng mốc với hlc ghi trong chính bản đó, rồi quy về hlc của server.
      const clk = data.clk?.f && { ...data.clk, v: data.clk.v === data.hlc ? c.hlc : '' };
      let row = { ...data, hlc: c.hlc, clk };
      observeRow(row);
      delete row.syncedHlc;
      let mine = false;
      if (local && !force) ({ row, mine } = mergeRecord(local, row)); // bản sạch cũng gộp: máy chạy bản cũ có thể vừa đè mất trường mà máy này đang giữ
      if (mine) { observeRow(local); row.hlc = nextHlc(); row.clk.v = row.hlc; state.owed++; }
      row.syncedHlc = c.hlc;
      if (!row.clk?.v) delete row.clk;
      if (c.tbl === 'logs' && local && local.id !== row.id) await table.delete(local.id);
      await table.put(row);
      if (local && sameContent(local, row)) continue;
      daysToReseal(c.tbl, local, row).forEach((d) => reseal.add(d));
      n++;
    }
    if (reseal.size) await db.dailySummary.bulkDelete([...reseal]);
  });
  return n;
}

/** Sau khi kéo ĐỦ sổ từ server: dòng máy này tưởng đã đồng bộ mà server không hề có (tài khoản từng bị xoá) → coi như chưa đẩy. */
async function forgetMissing(seen) {
  await quietly(ALL(), async () => {
    for (const t of TABLES) {
      for (const r of await db[t].toArray()) {
        if (r.syncedHlc && !seen.has(`${t}|${ridOf(t, r)}`)) await db[t].update(pkOf(t, r), { syncedHlc: undefined });
      }
    }
  });
}

/** Những con số đi kèm cho phòng và nhắc tối — tính từ sổ đang mở. */
function extras() {
  const { days, remind } = hooks.summaries();
  const roomDays = hooks.roomDays(), roomFacets = hooks.roomFacets();
  return {
    days, remind, ...(roomDays.length ? { roomDays } : {}), ...(roomFacets.length ? { roomFacets } : {}),
    ...(ls.get(LS.share) === '1' ? { habitNames: hooks.habitNames() } : {}),
  };
}

const MAX_ROUNDS = 5;
async function runSync() {
  await stampLegacy();
  const user = syncUser();
  if (user?.id && !ls.get(LS.owner)) ls.set(LS.owner, user.id); // đăng nhập từ trước 1.14
  const replace = ls.get(LS.replace) === '1';
  const book = `${await bookId()}|${user?.id || ''}`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let since = Number(ls.get(LS.seq)) || 0;
  state.got = 0; // số dòng của máy khác vừa ghi vào sổ
  const call = (body) => api('/sync', { method: 'POST', body: { since, tz, locale: getLocale(), merge: 1, ...body } });
  /** Nhận một trang rồi kéo tiếp tới hết. Mốc `since` chỉ tiến SAU khi trang đã nằm trong sổ. */
  const take = async (res, seen) => {
    for (;;) {
      if (res.reset) { // server vừa được khôi phục về một bản cũ hơn → coi mọi dòng là chưa đẩy, kéo lại từ đầu, bản sửa sau thắng
        await forgetMissing(new Set());
        ls.del(LS.seq); ls.del(LS.book);
        state.again = true;
        throw new ApiError(400, 'reset');
      }
      state.got += await applyRemote(res.changes || [], { seen });
      since = res.seq;
      if (!seen) ls.set(LS.seq, String(since));
      if (!res.more) return;
      res = await call({ changes: [] });
    }
  };

  // Lần đầu của cuốn sổ này với tài khoản này → kéo đủ TRƯỚC, gộp xong mới đẩy
  if (!replace && (!since || ls.get(LS.book) !== book)) {
    if (since && (await hasBook())) await keepSafetyCopy('update');
    // Kéo đủ mới ghi mốc. Rớt mạng giữa chừng thì lượt sau kéo lại từ đầu, và không chụp đè lên bản vừa cất (lúc đó sổ trên máy đang dở dang)
    ls.del(LS.seq);
    since = 0;
    const seen = new Set();
    await take(await call({ changes: [] }), seen);
    await forgetMissing(seen);
    ls.set(LS.seq, String(since));
    ls.set(LS.book, book);
    if (state.got) await hooks.onRemoteChange();
  }
  ls.set(LS.book, book);

  let first = true;
  for (let round = 0; ; round++) {
    const keys = await dirtyKeys();
    let i = 0;
    state.owed = 0; // số dòng vừa gộp mà máy này còn phải đẩy bản gộp lên
    do {
      const chunk = await pack(keys.slice(i, i + CHUNK));
      i += CHUNK;
      const extra = first ? extras() : null;
      if (extra) state.sent = JSON.stringify(extra);
      const res = await call({ replace: first && replace, changes: chunk.map(({ pk, ...c }) => c), ...extra });
      first = false;
      if (replace) ls.del(LS.replace);
      const lost = new Set((res.conflicts || []).map((c) => `${c.tbl}|${c.rid}`)); // máy kia vừa sửa đúng dòng này: gộp rồi đẩy lại
      await markPushed(chunk.filter((c) => !lost.has(`${c.tbl}|${c.rid}`)));
      state.got += await applyRemote(res.rejected || [], { force: true });
      await take(res);
    } while (i < keys.length);
    if (!state.owed) break;
    if (round >= MAX_ROUNDS) { queueSync(); break; }
  }
  ls.set(LS.last, String(Date.now()));
  return state.got;
}

/** Đồng bộ ngay (một luồng duy nhất; gọi chồng thì chạy thêm một lượt sau). */
export async function syncNow() {
  if (!isSignedIn()) return 0;
  if (!canCall()) { state.pending = true; hooks.onStatus(); queueSync(0); return 0; } // cầu dao mở: không gọi — hẹn đúng lúc cầu dao đóng
  if (state.running) { state.again = true; return state.running; }
  state.running = (async () => {
    hooks.onStatus();
    try {
      state.pending = false; // ghi mới trong lúc đang chạy sẽ bật lại cờ
      const n = await runSync();
      state.error = null;
      state.retry = 0;
      if (n) {
        await hooks.onRemoteChange();
        if (JSON.stringify(extras()) !== state.sent) queueSync(500); // số gửi cho phòng / nhắc tối tính lúc chưa biết thay đổi của máy kia → gửi lại
      }
      return n;
    } catch (e) {
      state.error = e.code === 'reset' ? null : e.code || 'error';
      state.pending = true;
      // Lỗi tạm → hẹn MỘT lần thử lại theo bậc lùi (sync là idempotent nhờ HLC: phát lại là no-op)
      if (transient(e.status ?? 0)) { state.retry = Math.min((state.retry || 0) + 1, BACKOFF.length); queueSync(jitter(BACKOFF[state.retry - 1])); }
      if (state.got) await hooks.onRemoteChange().catch(() => {}); // đứt giữa chừng: phần đã kéo về đang nằm trong sổ, màn hình phải hiện đúng sổ
      return 0;
    } finally {
      state.running = null;
      hooks.onStatus();
      if (state.again) { state.again = false; if (!state.retry) queueSync(500); } // đang lùi nhịp: giữ hẹn thử lại, đừng ghi đè bằng 500ms
    }
  })();
  return state.running;
}

/** Gọi một lần khi mở app: đồng bộ, rồi đồng bộ lại khi quay về tab / có mạng / mỗi 5 phút. */
export function startSync() {
  installSyncHooks();
  syncNow(); // chưa đăng nhập thì không làm gì
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { // tab nền: dừng mọi hẹn giờ — nhưng thứ vừa ghi thì gửi nốt, đừng chờ lần mở sau
      clearTimeout(state.timer); clearTimeout(state.tick);
      state.hiddenAt = Date.now();
      if (state.pending && !state.retry) syncNow();
      return;
    }
    if (state.pending || Date.now() - state.lastPull > 60000) { state.lastPull = Date.now(); syncNow(); }
    periodic();
  });
  // Có mạng lại: cầu dao do MẤT MẠNG thì đóng ngay; cầu dao do SERVER bảo chờ (429/503) thì vẫn tôn trọng
  addEventListener('online', () => { if (!net.byServer) { net.fails = 0; net.breakerUntil = 0; } syncNow(); });
  periodic();
}
/** Kéo định kỳ 5 phút: chuỗi setTimeout một nhịp (không setInterval), chỉ khi tab đang hiện. */
function periodic() {
  clearTimeout(state.tick);
  state.tick = setTimeout(() => { if (document.visibilityState === 'visible') { syncNow(); periodic(); } }, 5 * 60 * 1000);
}
