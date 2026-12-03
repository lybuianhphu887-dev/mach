// Pages Function: nep-ember.pages.dev/api/* → Worker "nep-api" qua service binding (env.API).
// Cùng nguồn với app ⇒ không cần CORS, và địa chỉ workers.dev (có tên tài khoản) không xuất hiện trong code phía app.
// Gói free: tính chung hạn mức Workers 100.000 request/ngày; vượt thì ngừng tới 07:00 giờ VN, không phát sinh hoá đơn.
// Đề v11 §4.3–4.4: chặn Origin lạ và body quá trần NGAY Ở ĐÂY — không tốn lượt gọi Worker, không chạm D1. Worker kiểm lại lần nữa.
const ALLOWED = new Set(['https://nep-ember.pages.dev', 'http://localhost:8765']);
const MAX_BODY = 64 * 1024, MAX_SYNC_BODY = 2 * 1024 * 1024;
const err = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });

export async function onRequest({ request, env }) {
  const origin = request.headers.get('origin');
  if (origin && !ALLOWED.has(origin)) return err(403, 'bad_origin');
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  const cap = url.pathname === '/sync' ? MAX_SYNC_BODY : MAX_BODY;
  if (Number(request.headers.get('content-length') || 0) > cap) return err(413, 'too_large');
  if (!env.API) return err(503, 'api_unbound');
  return env.API.fetch(new Request(url.toString(), request));
}
