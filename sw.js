// Mạch — sw.js (bản tối giản, Chặng 0)
// Chiến lược: precache toàn bộ app shell, phục vụ cache-first. Không một request nào ra ngoài.
//
// MỖI LẦN ĐẨY BẢN MỚI LÊN GITHUB: tăng VERSION. Nếu quên, máy đã cài sẽ chạy mãi bản cũ.
// Thêm file mới vào app → thêm vào SHELL, nếu không file đó sẽ không có khi offline.

const VERSION = 'mach-v0.0.1';

const SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './constants.js',
  './i18n.js',
  './manifest.json',
  './engine/dates.js',
  './engine/streak.js',
  './engine/intensity.js',
  './engine/summary.js',
  './vendor/dexie.mjs',
  './vendor/fonts/lexend-latin-wght-normal.woff2',
  './vendor/fonts/lexend-latin-ext-wght-normal.woff2',
  './vendor/fonts/lexend-vietnamese-wght-normal.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // cache: 'reload' để không lấy nhầm bản cũ từ HTTP cache của trình duyệt
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mach-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // không đụng tới bất cứ thứ gì bên ngoài

  // Điều hướng (mở app, F5) → luôn trả app shell, kể cả khi offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((hit) => hit || fetch(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req))
  );
});
