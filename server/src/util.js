// util.js — tiện ích dùng chung cho Worker.

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

export const b64u = {
  enc(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  },
  encStr(str) { return b64u.enc(new TextEncoder().encode(str)); },
  decStr(str) { return new TextDecoder().decode(b64u.dec(str)); },
};

export async function sha256hex(str) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(bytes = 32) {
  return b64u.enc(crypto.getRandomValues(new Uint8Array(bytes)));
}

export const DAY_BOUNDARY_HOUR = 4; // giống constants.js của app: 3:59 vẫn là hôm qua
export const BACKFILL_DAYS = 2;

export function safeTz(tz) {
  try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return tz; } catch { return 'Asia/Ho_Chi_Minh'; }
}

/** Ngày Nếp (YYYY-MM-DD) của thời điểm ms theo múi giờ tz, có giờ sang ngày. */
export function localDayKey(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: safeTz(tz), year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(new Date(ms - DAY_BOUNDARY_HOUR * 3600000));
}

/** Phút trong ngày (giờ đồng hồ thật, không trừ giờ sang ngày) theo tz. */
export function localMinutes(ms, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: safeTz(tz), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const [h, m] = f.format(new Date(ms)).split(':').map(Number);
  return h * 60 + m;
}

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function weekStartMon(key) {
  const [y, m, d] = key.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = CN
  return addDays(key, -((wd + 6) % 7));
}

export const isDayKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export const clip = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
