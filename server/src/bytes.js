// bytes.js — gom tiện ích byte cho push.js (tránh vòng import).
export { HttpError, b64u } from './util.js';

export function concat(...arrs) {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0));
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}
