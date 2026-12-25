// Bản xem thử MỘT file chạy được cả trong khung xem bị khoá (iframe sandbox: không blob import, không localStorage/IndexedDB, không confirm).
// Khác build_single.py: gộp hẳn mọi module thành một đoạn script, thiếu kho lưu thì giữ dữ liệu trong RAM, và nạp sẵn dữ liệu mẫu.
// Chạy sau `python3 -I tools/build_single.py`. Cần esbuild và fake-indexeddb, cài NGOÀI repo:
//   NODE_PATH=/thu-muc/node_modules node tools/build_preview.mjs dist/nep-xem-thu.html
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const esbuild = require(require.resolve('esbuild', { paths: (process.env.NODE_PATH || '').split(path.delimiter) }));
const out = path.resolve(process.argv[2] || path.join(root, 'dist/nep-xem-thu.html'));
const inline = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const nodePaths = (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean);
const bundle = async (contents, format) => (await esbuild.build({
  stdin: { contents, resolveDir: root }, bundle: true, write: false, format, target: 'es2022', charset: 'utf8', nodePaths, minify: true,
  plugins: [{ name: 'no-sw', setup(b) {
    b.onLoad({ filter: /ui[\\/]update\.js$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'), cut = src.replace("if (!('serviceWorker' in navigator) || !isSecureContext) return;", 'return;').replace('  devVersionCheck();\n', '');
      if (cut.length > src.length - 60) throw new Error('ui/update.js đã đổi, sửa lại chỗ bỏ service worker');
      return { contents: cut, loader: 'js' };
    });
  } }],
})).outputFiles[0].text;

// Chạy trước mọi thứ, kể cả boot.js
const shim = await bundle(`
import { indexedDB as ramDb, IDBKeyRange as RamRange } from 'fake-indexeddb';
let ok = true;
try { localStorage.setItem('nep.probe', '1'); localStorage.removeItem('nep.probe'); indexedDB.open('nep-probe'); } catch { ok = false; }
if (!ok) {
  const ram = () => { const m = new Map(); return { getItem: (k) => m.get(String(k)) ?? null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const put = (k, value) => Object.defineProperty(window, k, { configurable: true, writable: true, value });
  put('localStorage', ram()); put('sessionStorage', ram()); put('indexedDB', ramDb); put('IDBKeyRange', RamRange);
}
window.__nepRam = !ok;
// randomUUID chỉ có ở trang bảo mật (https, localhost)
if (!crypto.randomUUID) crypto.randomUUID = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
// Khung khoá không cho gửi form (kể cả form đóng hộp thoại) → tự phát sự kiện submit thay trình duyệt
if (!ok) window.addEventListener('click', (e) => {
  const btn = e.target.closest?.('button, input[type="submit"]'), form = btn?.form;
  if (!form || btn.type !== 'submit' || e.defaultPrevented) return;
  e.preventDefault();
  if (!form.noValidate && !btn.formNoValidate && !form.reportValidity()) return;
  const go = form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: btn }));
  if (go && (form.getAttribute('method') || '').toLowerCase() === 'dialog') form.closest('dialog')?.close(btn.value);
});
// Trong iframe srcdoc, href="#/..." tính theo địa chỉ trang mẹ → tự đổi hash thay cho trình duyệt
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (a && !e.defaultPrevented && !e.ctrlKey && !e.metaKey) { e.preventDefault(); location.hash = a.getAttribute('href'); }
});
`, 'iife');

const app = await bundle(`
import { db } from './db.js';
import { addDays, dayKey } from './engine/dates.js';
import { seedDemo } from './tools/demo-seed.js';
const seed = () => seedDemo(db, { addDays, dayKey });
await db.open();
if (!(await db.table('habits').count())) await seed();
try { localStorage.setItem('mach.onbDone', '1'); } catch {}
const again = document.getElementById('demo-seed');
if (window.__nepRam) again.remove();
else again.onclick = async () => { await seed(); location.hash = '#/today'; location.reload(); };
document.getElementById('demo-hide').onclick = () => document.getElementById('review-bar').remove();
await import('./app.js');
`, 'esm');

let page = readFileSync(path.join(root, 'dist/nep-ban-xem-thu.html'), 'utf8');
const swap = (re, to) => { if (!re.test(page)) throw new Error(`Không thấy ${re}`); page = page.replace(re, () => to); };
swap(/<script type="application\/json" id="mach-modules">[\s\S]*?<\/script>\s*<script type="module">[\s\S]*?<\/script>/, `<script type="module">${inline(app)}</script>`);
swap(/<script type="module">\nconst wait[\s\S]*?<\/script>/, '');
swap(/<button type="button" id="demo-wipe">[^<]*<\/button>/, '');
swap(/Nạp dữ liệu mẫu 28 tuần/, 'Nạp lại dữ liệu mẫu');
swap(/dữ liệu chỉ nằm trong trình duyệt này/, 'dữ liệu mẫu, cứ nghịch thoải mái');
swap(/<script>/, `<script>${inline(shim)}</script>\n<script>`);
writeFileSync(out, page);
console.log(out, `${Math.round(page.length / 1024)} KB`);
