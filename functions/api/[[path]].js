// Pages Function: nep-ember.pages.dev/api/* → Worker "nep-api" qua service binding (env.API).
// Cùng nguồn với app ⇒ không cần CORS, và địa chỉ workers.dev (có tên tài khoản) không xuất hiện trong code phía app.
// Gói free: tính chung hạn mức Workers 100.000 request/ngày; vượt thì ngừng tới 07:00 giờ VN, không phát sinh hoá đơn.
export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  if (!env.API) return new Response(JSON.stringify({ error: 'api_unbound' }), { status: 503, headers: { 'content-type': 'application/json' } });
  return env.API.fetch(new Request(url.toString(), request));
}
