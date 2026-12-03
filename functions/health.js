// Pages Function: GET nep-ember.pages.dev/health — đề v11 §2.3. Không auth, không tiết lộ gì ngoài up/down + số bản.
// Nằm NGOÀI /api (không qua functions/api/*) để API có bị chặn thì health vẫn báo đúng.
// Giữ kết quả 30 giây trong isolate + cache-control max-age=30: ai spam /health cũng chỉ chạm D1 vài lần/phút.
let memo = null; // { at, body, status }

export async function onRequestGet({ request, env }) {
  if (memo && Date.now() - memo.at < 30000) return reply(memo.body, memo.status);
  let db = 'down', version = null;
  try {
    const r = await env.API.fetch(new Request(new URL('/health', request.url).toString()));
    if (r.ok) db = (await r.json()).db === 'up' ? 'up' : 'down';
  } catch { /* Worker không trả lời = down */ }
  try { version = (await (await env.ASSETS.fetch(new URL('/changelog.json', request.url))).json())[0].version; } catch { /* để null */ }
  const body = JSON.stringify({ ok: db === 'up', db, version });
  const status = db === 'up' ? 200 : 503;
  memo = { at: Date.now(), body, status };
  return reply(body, status);
}

function reply(body, status) {
  return new Response(body, { status, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30', 'access-control-allow-origin': '*' } });
}
