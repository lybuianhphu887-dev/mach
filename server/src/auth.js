// auth.js — Đăng nhập Google (chỉ openid email profile) → phiên riêng của Nếp.
// ID token được XÁC MINH ở server (chữ ký RS256 theo JWKS của Google, aud, iss, exp). user_id = sub của Google.
import { HttpError, b64u, sha256hex, randomToken, safeTz, clip, readJson } from './util.js';

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const SESSION_DAYS = 180;
let jwksCache = { keys: null, until: 0, fetchedAt: 0 };

/** JWKS của Google, nhớ trong isolate theo max-age. force: gặp kid lạ (Google vừa xoay khoá) → tải lại ĐÚNG MỘT lần, tối đa 1 lần/phút. */
async function googleKeys(force = false) {
  if (jwksCache.keys && Date.now() < jwksCache.until && !(force && Date.now() - jwksCache.fetchedAt > 60000)) return jwksCache.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new HttpError(503, 'jwks_unavailable');
  const maxAge = Number((r.headers.get('cache-control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
  jwksCache = { keys: (await r.json()).keys, until: Date.now() + maxAge * 1000, fetchedAt: Date.now() };
  return jwksCache.keys;
}

export async function verifyGoogleIdToken(token, clientId) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new HttpError(401, 'bad_token');
  let header, payload;
  try { header = JSON.parse(b64u.decStr(parts[0])); payload = JSON.parse(b64u.decStr(parts[1])); }
  catch { throw new HttpError(401, 'bad_token'); }
  if (header.alg !== 'RS256') throw new HttpError(401, 'bad_alg');
  const jwk = (await googleKeys()).find((k) => k.kid === header.kid) || (await googleKeys(true)).find((k) => k.kid === header.kid);
  if (!jwk) throw new HttpError(401, 'unknown_key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u.dec(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new HttpError(401, 'bad_signature');
  const now = Math.floor(Date.now() / 1000);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) throw new HttpError(401, 'bad_iss');
  if (payload.aud !== clientId) throw new HttpError(401, 'bad_aud');
  if (!payload.exp || payload.exp < now - 60) throw new HttpError(401, 'expired');
  if (typeof payload.iat !== 'number' || payload.iat > now + 300) throw new HttpError(401, 'iat'); // iat ở tương lai quá 5 phút = token bịa
  if (!payload.sub) throw new HttpError(401, 'no_sub');
  return payload;
}

/** POST /auth/google { credential, tz, locale } → { token, user } */
export async function signIn(req, env) {
  const body = await readJson(req);
  const p = await verifyGoogleIdToken(body.credential, env.GOOGLE_CLIENT_ID);
  const tz = safeTz(body.tz);
  const locale = body.locale === 'en' ? 'en' : 'vi';
  const now = Date.now();
  await env.DB.prepare(`INSERT INTO users (id, email, name, tz, locale, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
    ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, tz = excluded.tz, locale = excluded.locale`)
    .bind(p.sub, clip(p.email, 200), clip(p.name || p.given_name || '', 100), tz, locale, now).run();
  const token = randomToken();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(await sha256hex(token), p.sub, now, now + SESSION_DAYS * 86400000).run();
  return { token, user: { id: p.sub, email: p.email, name: p.name || '', givenName: p.given_name || '' } };
}

/** Bearer token → user (hoặc 401). */
export async function requireUser(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!m) throw new HttpError(401, 'no_session');
  const row = await env.DB.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?1 AND s.expires_at > ?2`).bind(await sha256hex(m[1]), Date.now()).first();
  if (!row) throw new HttpError(401, 'session_expired');
  row.tokenHash = await sha256hex(m[1]);
  return row;
}

/** all = true: huỷ mọi phiên của người này và ngừng nhắc trên mọi máy — cho lúc mất điện thoại hay quên đăng xuất ở máy lạ. */
export async function signOut(user, env, all = false) {
  if (!all) { await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(user.tokenHash).run(); return; }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(user.id),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?1').bind(user.id),
    env.DB.prepare('UPDATE users SET remind_at = NULL WHERE id = ?1').bind(user.id),
  ]);
}

/** DELETE /account — xoá sạch mọi thứ của người này trên server. */
export async function deleteAccount(user, env) {
  const id = user.id;
  // Phòng do người này làm chủ: chuyển chủ cho người vào sớm nhất, không còn ai thì xoá phòng.
  const owned = await env.DB.prepare('SELECT id FROM rooms WHERE owner_id = ?1').bind(id).all();
  const stmts = [];
  for (const r of owned.results) {
    stmts.push(env.DB.prepare(`UPDATE rooms SET owner_id = COALESCE((SELECT user_id FROM room_members WHERE room_id = ?1 AND user_id != ?2 ORDER BY joined_at LIMIT 1), owner_id) WHERE id = ?1`).bind(r.id, id));
  }
  stmts.push(
    // Đề v11 §7.4: xoá tài khoản là xoá sạch — tiến độ việc giao của mình + việc mình đã giao (và tiến độ người khác trên việc đó)
    env.DB.prepare('DELETE FROM room_task_state WHERE user_id = ?1 OR task_id IN (SELECT id FROM room_task WHERE assigner_id = ?1)').bind(id),
    env.DB.prepare('DELETE FROM room_task WHERE assigner_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM room_members WHERE user_id = ?1').bind(id),
    // Chủ phòng xoá tài khoản → phòng chuyển cho người vào sớm nhất (như Rời phòng), không để phòng mồ côi chủ
    env.DB.prepare(`UPDATE rooms SET owner_id = (SELECT m.user_id FROM room_members m WHERE m.room_id = rooms.id ORDER BY m.joined_at LIMIT 1)
      WHERE owner_id = ?1 AND EXISTS (SELECT 1 FROM room_members m WHERE m.room_id = rooms.id)`).bind(id),
    env.DB.prepare('DELETE FROM room_task_state WHERE task_id IN (SELECT id FROM room_task WHERE room_id NOT IN (SELECT room_id FROM room_members))'),
    env.DB.prepare('DELETE FROM room_task WHERE room_id NOT IN (SELECT room_id FROM room_members)'),
    env.DB.prepare('DELETE FROM rooms WHERE id NOT IN (SELECT room_id FROM room_members)'),
    env.DB.prepare('DELETE FROM knocks WHERE from_id = ?1 OR to_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM records WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM room_days WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM room_day WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM room_day_facet WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM presence WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM join_fail WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM remind_days WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM push_subs WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(id),
  );
  await env.DB.batch(stmts);
}
