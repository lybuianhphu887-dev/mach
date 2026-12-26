// sw.js — Nếp · Ember
// Chiến lược: precache toàn bộ app shell, phục vụ cache-first. Không một request nào ra ngoài.
//
// MỖI LẦN ĐẨY BẢN MỚI: tăng CACHE_VERSION, APP_VERSION (constants.js) và thêm mục đầu changelog.json — CÙNG MỘT SỐ.
// Nếu quên, máy đã cài sẽ chạy mãi bản cũ. SW mới KHÔNG tự skipWaiting: nằm chờ tới khi người dùng bấm Cập nhật.
// Thêm file mới vào app → thêm vào SHELL, nếu không file đó sẽ không có khi offline.

const CACHE_VERSION = 'mach-v1.18.1';

const SHELL = [
  './',
  './privacy.html',
  './privacy.css',
  './changelog.json',
  './style.css',
  './boot.js',
  './app.js',
  './store.js',
  './db.js',
  './focus.js',
  './sound.js',
  './tabs.js',
  './backup.js',
  './constants.js',
  './i18n.js',
  './manifest.json',
  './engine/dates.js',
  './engine/streak.js',
  './engine/intensity.js',
  './engine/summary.js',
  './engine/merge.js',
  './ui/util.js',
  './ui/dialog.js',
  './ui/fx.js',
  './ui/pip.js',
  './ui/grid.js',
  './ui/morph.js',
  './ui/today.js',
  './ui/review.js',
  './ui/vault.js',
  './ui/settings.js',
  './ui/shelf.js',
  './ui/icons.js',
  './ui/detail.js',
  './ui/mascot.js',
  './ui/art.js',
  './ui/update.js',
  './ui/nudge.js',
  './ui/onboarding.js',
  './ui/account.js',
  './ui/room.js',
  './sync.js',
  './daysum.js',
  './roomtasks.js',
  './remind.js',
  './vendor/dexie.mjs',
  './vendor/fonts/lexend-latin-wght-normal.woff2',
  './vendor/fonts/lexend-vietnamese-wght-normal.woff2',
  './vendor/fonts/bevietnampro-vietnamese-600.woff2',
  './vendor/fonts/bevietnampro-latin-600.woff2',
  './vendor/fonts/bevietnampro-vietnamese-700.woff2',
  './vendor/fonts/bevietnampro-latin-700.woff2',
  './vendor/fonts/bevietnampro-latin-800.woff2',
  './ui/art/giay-to.svg',
  './ui/art/giay-goc.svg',
  './ui/art/but-long.svg',
  './ui/art/goc-nhin-lai.svg',
  './ui/art/goc-kho.svg',
  './ui/art/goc-phong.svg',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      // cache: 'reload' để không lấy nhầm bản cũ từ HTTP cache của trình duyệt.
      // Cloudflare Pages tự chuyển /index.html → / và /privacy.html → /privacy: phản hồi đã qua chuyển hướng
      // KHÔNG được dùng để trả cho điều hướng (trình duyệt báo lỗi) → lưu một bản sạch.
      .then((cache) => Promise.all(SHELL.map(async (url) => {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (!res.ok) throw new Error(`precache ${url}: ${res.status}`);
        await cache.put(url, await clean(res));
      })))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mach-') && k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Chỉ khi người dùng bấm "Cập nhật" trên thẻ báo bản mới
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

/** Bỏ dấu "đã chuyển hướng" để phản hồi dùng được cho điều hướng. */
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}
/** Điều hướng: không bao giờ trả một phản hồi đã chuyển hướng (kể cả từ cache của bản cũ). */
const safe = (hit, req) => (hit && !hit.redirected ? hit : fetch(req));

// D · Nhắc buổi tối / gõ bàn: hiện thông báo; bấm vào thì mở (hoặc đưa lên trước) cửa sổ Nếp.
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Nếp', {
    body: d.body || '', tag: d.tag || 'nep', icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: './' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const hit = all.find((c) => new URL(c.url).pathname.startsWith(scope.pathname));
    if (hit) return hit.focus();
    return self.clients.openWindow('./');
  })());
});

const scope = new URL(self.registration.scope);
const isAppPage = (url) => url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html';

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // không đụng tới bất cứ thứ gì bên ngoài
  if (url.pathname.startsWith(scope.pathname + 'api/')) return; // API (Pages Function) luôn đi mạng, không cache

  // Trên máy dev (localhost): mạng trước, rớt mạng mới dùng cache → sửa code thấy ngay, vẫn test offline được.
  if (self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1') {
    event.respondWith(
      (req.mode === 'navigate' ? fetch(req) : fetch(req.url, { cache: 'no-cache' })).catch(() => caches.match(isAppPage(url) && req.mode === 'navigate' ? './' : req, { ignoreSearch: true }))
    );
    return;
  }

  // changelog.json: mạng trước (để thẻ báo bản mới đọc đúng danh sách của bản mới), rớt mạng mới dùng cache
  if (url.pathname.endsWith('/changelog.json')) {
    event.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }

  // Mở app (kể cả có #/route) → luôn trả app shell, kể cả khi offline.
  if (req.mode === 'navigate' && isAppPage(url)) {
    event.respondWith(caches.match('./').then((hit) => safe(hit, req)));
    return;
  }

  // Còn lại: cache trước, không có thì lấy mạng (trang test, file chưa precache).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => (req.mode === 'navigate' ? safe(hit, req) : hit || fetch(req)))
  );
});
