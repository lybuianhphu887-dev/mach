// Kiểm tra mã hoá Web Push với ví dụ trong RFC 8291 §5 (khoá và salt cố định → kết quả phải khớp từng byte).
import { encrypt } from '../src/push.js';
const { subtle } = globalThis.crypto;
const d = (s) => Uint8Array.from(Buffer.from(s, 'base64url'));
const asPub = d('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
const asPriv = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw';
const jwk = { kty: 'EC', crv: 'P-256', d: asPriv, x: Buffer.from(asPub.slice(1, 33)).toString('base64url'), y: Buffer.from(asPub.slice(33)).toString('base64url') };
const privateKey = await subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const publicKey = await subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, true, []);
const out = await encrypt('When I grow up, I want to be a watermelon',
  'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  'BTBZMqHH6r4Tts7J_aSIgg',
  { as: { privateKey, publicKey }, salt: d('DGv6ra1nlYgDCS1FRnbzlw') });
const got = Buffer.from(out).toString('base64url');
const want = 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';
console.log(got === want ? 'RFC 8291 vector: MATCH' : `RFC 8291 vector: MISMATCH\n got  ${got}\n want ${want}`);
