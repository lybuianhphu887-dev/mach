// push.js — D · Web Push (VAPID RFC 8292 + mã hoá aes128gcm RFC 8291), chỉ dùng WebCrypto — không thư viện.
import { HttpError, b64u, concat } from './bytes.js';

const enc = new TextEncoder();

async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** Mã hoá payload cho một subscription (p256dh, auth dạng base64url). */
export async function encrypt(payload, p256dh, auth, test = null) {
  const uaPublic = b64u.dec(p256dh);
  const authSecret = b64u.dec(auth);
  const as = test?.as || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, shared, keyInfo, 32);
  const salt = test?.salt || crypto.getRandomValues(new Uint8Array(16)); // test: vector RFC 8291 §5
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const plain = concat(enc.encode(payload), new Uint8Array([2])); // 0x02 = bản ghi cuối, không đệm thêm
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain));
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function vapidJwt(endpoint, env) {
  const aud = new URL(endpoint).origin;
  const head = b64u.encStr(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64u.encStr(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT }));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64u.enc(sig)}`;
}

/** Gửi một thông báo. Trả 'ok' | 'gone' (subscription chết → xoá) | 'fail'. */
export async function sendPush(sub, message, env) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC) return 'fail';
  const body = await encrypt(JSON.stringify(message), sub.p256dh, sub.auth);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${await vapidJwt(sub.endpoint, env)}, k=${env.VAPID_PUBLIC}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '43200',
      Urgency: 'normal',
    },
    body,
  }).catch(() => null);
  if (!r) return 'fail';
  if (r.status === 404 || r.status === 410) return 'gone';
  return r.ok ? 'ok' : 'fail';
}

export async function pushToUser(userId, message, env) {
  const subs = (await env.DB.prepare('SELECT * FROM push_subs WHERE user_id = ?1 LIMIT 3').bind(userId).all()).results;
  let sent = 0;
  for (const s of subs) {
    const res = await sendPush(s, message, env);
    if (res === 'gone') await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(s.endpoint).run();
    if (res === 'ok') sent++;
  }
  return sent;
}

/* ---------- API ---------- */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** POST /push/subscribe { subscription, remindAt } */
export async function subscribe(req, env, user) {
  const b = await readJson(req);
  const s = b.subscription || {};
  const endpoint = String(s.endpoint || '');
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) throw new HttpError(400, 'bad_endpoint');
  const p256dh = String(s.keys?.p256dh || ''), auth = String(s.keys?.auth || '');
  if (!p256dh || !auth) throw new HttpError(400, 'bad_keys');
  const remindAt = TIME_RE.test(b.remindAt || '') ? b.remindAt : '21:00';
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO push_subs (endpoint, user_id, p256dh, auth, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`)
      .bind(endpoint, user.id, p256dh, auth, Date.now()),
    env.DB.prepare('UPDATE users SET remind_at = ?2 WHERE id = ?1').bind(user.id, remindAt),
  ]);
  return { ok: true, remindAt };
}

/** DELETE /push/subscribe { endpoint } — tắt nhắc trên máy này (còn máy khác thì giữ giờ nhắc). */
export async function unsubscribe(req, env, user) {
  const b = await readJson(req);
  await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1 AND user_id = ?2').bind(String(b.endpoint || ''), user.id).run();
  const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?1').bind(user.id).first();
  if (!left.n) await env.DB.prepare('UPDATE users SET remind_at = NULL WHERE id = ?1').bind(user.id).run();
  return { ok: true };
}

/** Đề v13 §7.2: năm câu Gõ bàn (giọng khoang Phòng, cố định). Chọn theo tên + ngày của người nhận — client chọn cùng câu (ui/util.js nudgeIdx). */
export const nudgeIdx = (name, day) => { let h = 0; for (const ch of `${name}|${day}`) h = (h + ch.codePointAt(0)) % 9973; return (h % 5) + 1; };
const NUDGE = {
  vi: ['vừa gõ bàn: Vào việc nhẹ cái đi, sắp hết ngày rồi đó.', 'khều nhẹ: Lời hẹn vẫn còn đó nha.', 'gõ cốc cốc: Ngồi 15 phút giữ lửa cũng được, miễn đừng sủi.',
    'nhắn ngang bàn: Lên nếp chung cho đỡ lẻ loi coi.', 'vừa gõ bàn: Ô hôm nay còn trắng tinh kìa, chấm một dấu đi.'],
  en: ['tapped the desk: Quick 15-min lock-in?', 'nudged you: The pact’s still on the table.', 'nudged you: One small spark counts, just don’t ghost today.',
    'tapped twice: Desk’s warm whenever you’re ready.', 'tapped the desk: Today’s square is still blank.'],
};
export const TEXT = {
  vi: {
    remind: (n) => ({ title: 'Nếp', body: `Còn ${n} nếp hôm nay. Làm gọn cũng giữ được chuỗi.` }),
    knock: (name, day) => ({ title: 'Nếp', body: `${name} ${NUDGE.vi[nudgeIdx(name, day) - 1]}` }),
    test: () => ({ title: 'Nếp', body: 'Nhắc buổi tối đã bật. Hẹn gặp lại lúc tối nhé.' }),
  },
  en: {
    remind: (n) => ({ title: 'Ember', body: `${n} left today. A low burn keeps the run going too.` }),
    knock: (name, day) => ({ title: 'Ember', body: `${name} ${NUDGE.en[nudgeIdx(name, day) - 1]}` }),
    test: () => ({ title: 'Ember', body: 'Evening reminders are on. See you tonight.' }),
  },
};
const T = (locale) => TEXT[locale === 'en' ? 'en' : 'vi'];

export async function test(env, user) {
  const sent = await pushToUser(user.id, { ...T(user.locale).test(), tag: 'test' }, env);
  return { sent };
}

/* ---------- Cron mỗi 15 phút: nhắc buổi tối ---------- */
import { localDayKey, localMinutes, readJson } from './util.js';
const MAX_PER_RUN = 45;       // gói free: 50 subrequest / lượt
const LATE_WINDOW_MIN = 120;  // cron trễ vẫn nhắc trong 2 giờ sau giờ hẹn

export async function runReminders(env) {
  const now = Date.now();
  const rows = (await env.DB.prepare(`SELECT u.id, u.tz, u.locale, u.remind_at, u.last_reminded FROM users u
    WHERE u.remind_at IS NOT NULL AND EXISTS (SELECT 1 FROM push_subs p WHERE p.user_id = u.id)`).all()).results;
  const due = [];
  for (const u of rows) {
    const today = localDayKey(now, u.tz);
    if (u.last_reminded === today) continue;
    const [h, m] = u.remind_at.split(':').map(Number);
    const diff = localMinutes(now, u.tz) - (h * 60 + m);
    if (diff < 0 || diff > LATE_WINDOW_MIN) continue;
    due.push({ ...u, today });
  }
  if (!due.length) return { sent: 0 };
  const leftRows = (await env.DB.prepare(`SELECT user_id, date, left_count FROM remind_days
    WHERE (user_id, date) IN (SELECT json_extract(j.value, '$.u'), json_extract(j.value, '$.d') FROM json_each(?1) j)`)
    .bind(JSON.stringify(due.map((u) => ({ u: u.id, d: u.today })))).all()).results;
  const left = new Map(leftRows.map((r) => [r.user_id, r.left_count]));
  let budget = MAX_PER_RUN, sent = 0;
  const done = [];
  for (const u of due) {
    if (budget <= 0) break; // nhóm đông hơn: lượt sau làm tiếp
    const n = left.get(u.id);
    done.push(u);
    if (!n) continue; // tròn nếp rồi (hoặc không có gì kỳ vọng) → im
    budget--;
    sent += await pushToUser(u.id, { ...T(u.locale).remind(n), tag: 'remind' }, env);
  }
  if (done.length) {
    await env.DB.batch(done.map((u) => env.DB.prepare('UPDATE users SET last_reminded = ?2 WHERE id = ?1').bind(u.id, u.today)));
  }
  return { sent };
}
