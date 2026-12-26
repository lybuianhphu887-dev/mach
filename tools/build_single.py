"""Đóng gói Nếp · Ember thành MỘT file HTML tự chạy (bản xem thử để nhận xét).

Chạy:  python -I tools/build_single.py   (từ thư mục mach)
Ra:    dist/mach-ban-xem-thu.html

- Mọi ES module được nhúng dạng text, lúc chạy dựng thành blob URL và nối import lại với nhau.
- Font Lexend nhúng base64 trong @font-face. Không một request nào ra ngoài.
- Không có service worker (file:// không hỗ trợ) — bản này để xem, không để cài PWA.
"""
import base64
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
# --app: bản dùng thật (không thanh "Bản xem thử", không nút dữ liệu mẫu)
APP = "--app" in sys.argv
OUT = ROOT / "dist" / ("nep.html" if APP else "nep-ban-xem-thu.html")

MODULES = [
    "app.js", "store.js", "db.js", "focus.js", "sound.js", "tabs.js", "backup.js", "constants.js", "i18n.js",
    "engine/dates.js", "engine/streak.js", "engine/intensity.js", "engine/summary.js", "engine/merge.js",
    "ui/util.js", "ui/morph.js", "ui/dialog.js", "ui/fx.js", "ui/pip.js", "ui/grid.js", "ui/today.js", "ui/review.js", "ui/vault.js", "ui/settings.js", "ui/shelf.js", "ui/icons.js", "ui/detail.js", "ui/mascot.js", "ui/art.js", "ui/update.js", "ui/nudge.js", "ui/onboarding.js", "ui/account.js", "ui/room.js", "sync.js", "daysum.js", "roomtasks.js", "remind.js",
    "vendor/dexie.mjs", "tools/demo-seed.js",
]


def read(p):
    return (ROOT / p).read_text(encoding="utf-8")


def b64(p):
    return base64.b64encode((ROOT / p).read_bytes()).decode("ascii")


# ---------- CSS: font nhúng base64 ----------
css = read("style.css")
css = re.sub(
    r'url\("\./vendor/fonts/([^"]+)"\)',
    lambda m: f'url("data:font/woff2;base64,{b64("vendor/fonts/" + m.group(1))}")',
    css,
)

# ---------- HTML: lấy body của index.html ----------
html = read("index.html")
body = re.search(r"<body>(.*)</body>", html, re.S).group(1)
body = re.sub(r'\s*<script type="module" src="\./app\.js"></script>', "", body)
for m in MODULES:  # thêm module mà quên khai trong index.html thì lần mở app đầu tiên chậm đi mà không ai thấy
    assert m == "tools/demo-seed.js" or f'<link rel="modulepreload" href="./{m}">' in html, f"index.html thiếu modulepreload: {m}"
prepaint = read("boot.js")
body = re.sub(r'\s*<script src="\./boot\.js"></script>', "", body)
icon = "data:image/svg+xml;base64," + b64("icons/icon.svg")

sources = {p: read(p) for p in MODULES}
# Bản xem thử không đăng ký service worker
# (v8: đăng ký SW + kiểm tra phiên bản nằm ở ui/update.js; bản 1 file không có sw.js / changelog.json bên cạnh)
sources["ui/update.js"] = sources["ui/update.js"].replace(
    "navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })", "Promise.reject()"
).replace("  devVersionCheck();\n", "")
assert "Promise.reject()" in sources["ui/update.js"] and "  devVersionCheck();\n" not in sources["ui/update.js"]
mods_json = json.dumps(sources, ensure_ascii=False).replace("</", "<\\/")
# Hình giấy cắt: module chạy từ blob: nên không có thư mục ui/art bên cạnh → nhúng sẵn (ui/art.js đọc window.__nepArt trước)
art_json = json.dumps({p.stem: "data:image/svg+xml;base64," + b64(f"ui/art/{p.name}") for p in sorted((ROOT / "ui/art").glob("*.svg"))})

LOADER = r"""
const src = JSON.parse(document.getElementById('mach-modules').textContent);
const urls = {};
const RE = /(from\s*|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
const resolve = (base, rel) => new URL(rel, 'https://m.local/' + base).pathname.slice(1);
function load(p) {
  if (urls[p]) return urls[p];
  if (!(p in src)) throw new Error('Thiếu module ' + p);
  // Đường dẫn không có trong gói (ví dụ nằm trong chú thích) → giữ nguyên, không làm hỏng cả lần nạp
  const code = src[p].replace(RE, (m, pre, q, rel) => { const r = resolve(p, rel); return r in src ? pre + q + load(r) + q : m; });
  return (urls[p] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
}
window.__mach = urls;
load('tools/demo-seed.js'); // không ai import nó → dựng sẵn để nút "Nạp dữ liệu mẫu" dùng
await import(load('app.js'));
"""

DEMO = r"""
<aside class="review-bar" id="review-bar">
  <span><strong>Bản xem thử</strong> · dữ liệu chỉ nằm trong trình duyệt này</span>
  <button type="button" id="demo-seed">Nạp dữ liệu mẫu 28 tuần</button>
  <button type="button" id="demo-wipe">Xoá sạch</button>
  <button type="button" id="demo-hide" aria-label="Ẩn">×</button>
</aside>
<style>
.review-bar { position: fixed; right: 16px; bottom: 16px; z-index: 15; display: flex; gap: .5rem; align-items: center;
  flex-wrap: wrap; max-width: calc(100vw - 32px); padding: .5rem .6rem .5rem 1rem; border-radius: 16px;
  background: var(--card); border: 1px solid var(--line); box-shadow: 0 8px 30px rgba(0,0,0,.12); font-size: .82rem; color: var(--quiet); }
.review-bar strong { color: var(--red); font-weight: 500; }
.review-bar button { padding: .2rem .7rem; font-size: .8rem; }
body.focusing .review-bar { display: none; }
</style>
<script type="module">
const wait = () => new Promise((r) => { const t = setInterval(() => { if (window.__mach?.['db.js']) { clearInterval(t); r(); } }, 50); });
document.getElementById('demo-hide').onclick = () => document.getElementById('review-bar').remove();
document.getElementById('demo-wipe').onclick = async () => {
  if (!confirm('Xoá toàn bộ dữ liệu của bản xem thử?')) return;
  await wait(); const { db } = await import(window.__mach['db.js']);
  await db.delete(); try { localStorage.clear(); } catch {} location.reload();
};
document.getElementById('demo-seed').onclick = async () => {
  await wait();
  if (!confirm('Thay dữ liệu hiện có bằng dữ liệu mẫu 28 tuần?')) return;
  const { db } = await import(window.__mach['db.js']);
  const { addDays, dayKey } = await import(window.__mach['engine/dates.js']);
  const { seedDemo } = await import(window.__mach['tools/demo-seed.js']);
  await seedDemo(db, { addDays, dayKey });
  location.hash = '#/today'; location.reload();
};
</script>
"""

page = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{'Nếp' if APP else 'Nếp · Bản xem thử'}</title>
<meta name="description" content="Nếp · Ember — sổ nhật trình thói quen. Bản một file để xem và nhận xét.">
<link rel="icon" href="{icon}">
<script>{prepaint}</script>
<style>
{css}
</style>
</head>
<body>
{body.strip()}
{'' if APP else DEMO}
<script>window.__nepArt = {art_json};</script>
<script type="application/json" id="mach-modules">{mods_json}</script>
<script type="module">{LOADER}</script>
</body>
</html>
"""

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(page, encoding="utf-8")
print(OUT, f"{OUT.stat().st_size / 1024:.0f} KB")
