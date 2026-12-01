// Tạo cặp khoá VAPID mới, đặt private làm secret (qua file tạm, xoá ngay) và ghi public vào wrangler.toml.
// Dùng: node tools/set-vapid.mjs   (cần đã `wrangler login`)
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { subtle } = globalThis.crypto;
const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pub = Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64url');
const jwk = await subtle.exportKey('jwk', kp.privateKey);
const tmp = join(tmpdir(), `nep-vapid-${process.pid}.json`);
writeFileSync(tmp, JSON.stringify({ VAPID_PRIVATE_JWK: JSON.stringify(jwk) }), 'utf8');
try {
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['wrangler', 'secret', 'bulk', tmp], { stdio: 'inherit', shell: process.platform === 'win32' });
} finally { unlinkSync(tmp); }
const toml = readFileSync('wrangler.toml', 'utf8').replace(/VAPID_PUBLIC = "[^"]*"/, `VAPID_PUBLIC = "${pub}"`);
writeFileSync('wrangler.toml', toml, 'utf8');
console.log('VAPID public:', pub);
