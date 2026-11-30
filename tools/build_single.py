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

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "nep-ban-xem-thu.html"

MODULES = [
    "app.js", "store.js", "db.js", "focus.js", "tabs.js", "backup.js", "constants.js", "i18n.js",
    "engine/dates.js", "engine/streak.js", "engine/intensity.js", "engine/summary.js",
    "ui/util.js", "ui/dialog.js", "ui/grid.js", "ui/today.js", "ui/review.js", "ui/vault.js", "ui/settings.js", "ui/shelf.js", "ui/icons.js", "ui/detail.js",
    "vendor/dexie.mjs",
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
prepaint = re.search(r"<script>(.*?)</script>", html, re.S).group(1)
icon = "data:image/svg+xml;base64," + b64("icons/icon.svg")

sources = {p: read(p) for p in MODULES}
# Bản xem thử không đăng ký service worker
sources["app.js"] = sources["app.js"].replace(
    "navigator.serviceWorker.register('./sw.js')", "Promise.reject()"
)
mods_json = json.dumps(sources, ensure_ascii=False).replace("</", "<\\/")

LOADER = r"""
const src = JSON.parse(document.getElementById('mach-modules').textContent);
const urls = {};
const RE = /(from\s*|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;
const resolve = (base, rel) => new URL(rel, 'https://m.local/' + base).pathname.slice(1);
function load(p) {
  if (urls[p]) return urls[p];
  if (!(p in src)) throw new Error('Thiếu module ' + p);
  const code = src[p].replace(RE, (m, pre, q, rel) => pre + q + load(resolve(p, rel)) + q);
  return (urls[p] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
}
window.__mach = urls;
await import(load('app.js'));
"""

DEMO = r"""
<aside class="review-bar" id="review-bar">
  <span><strong>Bản xem thử</strong> · dữ liệu chỉ nằm trong trình duyệt này</span>
  <button type="button" id="demo-seed">Nạp dữ liệu mẫu 6 tuần</button>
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
  const { db } = await import(window.__mach['db.js']);
  const { addDays, dayKey } = await import(window.__mach['engine/dates.js']);
  if ((await db.habits.count()) && !confirm('Đã có thói quen. Thay bằng dữ liệu mẫu?')) return;
  await Promise.all(['habits','logs','tasks','focusSessions','pauses','dailySummary','runtime','notes'].map((t) => db[t].clear()));
  const today = dayKey(), start = addDays(today, -41), now = Date.now(), id = () => crypto.randomUUID();
  const H = (name, kind, schedule, miniLabel, extra = {}) => ({ id: id(), name, kind, schedule, miniLabel, startDate: start, createdAt: now, archivedAt: null, deletedAt: null, updatedAt: now, ...extra });
  const gym = H('Đi tập', 'binary', { type: 'timesPerWeek', n: 4 }, '≥ 15 phút vận động tại nhà', { sortOrder: 0, iconKey: 'dumbbell', whyStarted: 'Muốn đủ sức đứng lớp cả ngày mà không đuối.' });
  const read = H('Đọc sách', 'duration', { type: 'daily', restDays: [] }, '≥ 5 phút, hoặc 1 trang', { sortOrder: 1, durationTargetMs: 1500000, iconKey: 'book', whyStarted: 'Đọc để có chuyện hay kể cho học viên.' });
  const hsk = H('HSK', 'binary', { type: 'daily', restDays: [] }, 'Ôn 5 từ cũ', { sortOrder: 2, iconKey: 'brush', whyStarted: 'Đi Đài Loan mùa hè tới mà không cần phiên dịch.' });
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const L = (h, d, status, hh) => ({ id: id(), habitId: h.id, date: d, status, checkedAtUtc: Date.parse(d + 'T' + hh), updatedAt: now });
  const logs = [], sessions = [], tasks = [];
  for (let i = 0; i < 41; i++) {
    const d = addDays(start, i), wd = new Date(d + 'T12:00').getDay();
    if ([1, 3, 5, 6].includes(wd) && rnd() > 0.1) logs.push(L(gym, d, 'done', '07:00'));
    if (!(i >= 35 && i <= 38) && rnd() > 0.06)  /* nghỉ 4 ngày gần đây → vượt 2 phao → màn đứt mạch có câu "Bạn từng viết" */ logs.push(L(read, d, rnd() > 0.8 ? 'mini' : 'done', '22:30'));
    if (rnd() > 0.12) logs.push(L(hsk, d, 'done', '12:00'));
    const fm = [0, 25, 25, 50, 75, 100, 150, 240][Math.floor(rnd() * 8)];
    if (fm) sessions.push({ id: id(), date: d, focusedMs: fm * 60000, plannedMs: fm * 60000, completed: true, startedAtUtc: Date.parse(d + 'T09:00'), endedAtUtc: Date.parse(d + 'T09:00') + fm * 60000, targetType: 'none', targetId: null, pauses: [], updatedAt: now });
    const tn = Math.floor(rnd() * 5);
    for (let k = 0; k < tn; k++) tasks.push({ id: id(), title: 'Việc ' + (i + 1) + '.' + (k + 1), dueDate: d, originalDueDate: d, createdAt: Date.parse(d + 'T08:00'), sortOrder: Date.parse(d + 'T08:00') + k, completedAt: Date.parse(d + 'T18:00'), completedDate: d, parentTaskId: null, updatedAt: now });
  }
  const T = (title, ago, k) => ({ id: id(), title, dueDate: addDays(today, -ago), originalDueDate: addDays(today, -ago), createdAt: now - ago * 864e5, sortOrder: k, completedAt: null, completedDate: null, parentTaskId: null, updatedAt: now });
  tasks.push(T('Soạn giáo án IELTS tuần sau', 8, 1), T('Trả lời email phụ huynh', 4, 2), T('Gửi hoá đơn tháng này', 0, 3));
  const NOTES = ['Lớp tối nay học viên hỏi nhiều, vui.', 'Mệt nhưng vẫn đọc được 10 trang.', 'Mưa cả ngày, tập ở nhà.', 'Chấm xong 12 bài Writing.', 'Học được 20 chữ Hán mới.', 'Ngủ sớm, mai dậy chạy.'];
  const notes = NOTES.map((text, j) => { const d = addDays(start, 3 + j * 7); return { id: d, date: d, text, updatedAt: now, deletedAt: null }; });
  await db.habits.bulkPut([gym, read, hsk]); await db.logs.bulkPut(logs); await db.focusSessions.bulkPut(sessions); await db.tasks.bulkPut(tasks); await db.notes.bulkPut(notes);
  try { Object.keys(localStorage).filter((k) => k.startsWith('mach.breakSeen')).forEach((k) => localStorage.removeItem(k)); } catch {}
  location.hash = '#/today'; location.reload();
};
</script>
"""

page = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Nếp · Bản xem thử</title>
<meta name="description" content="Nếp · Ember — sổ nhật trình thói quen. Bản một file để xem và nhận xét.">
<link rel="icon" href="{icon}">
<script>{prepaint}</script>
<style>
{css}
</style>
</head>
<body>
{body.strip()}
{DEMO}
<script type="application/json" id="mach-modules">{mods_json}</script>
<script type="module">{LOADER}</script>
</body>
</html>
"""

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(page, encoding="utf-8")
print(OUT, f"{OUT.stat().st_size / 1024:.0f} KB")
