// Tạo cặp khoá VAPID (P-256). In public (base64url, dùng trong wrangler.toml) và private JWK (đặt làm secret).
// Dùng: node tools/gen-vapid.mjs  → không ghi file nào.
const { subtle } = globalThis.crypto;
const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = new Uint8Array(await subtle.exportKey('raw', kp.publicKey));
const jwk = await subtle.exportKey('jwk', kp.privateKey);
const b64u = (u8) => Buffer.from(u8).toString('base64url');
console.log(JSON.stringify({ public: b64u(raw), privateJwk: JSON.stringify(jwk) }));
