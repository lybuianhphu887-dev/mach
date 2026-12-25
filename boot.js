// boot.js — chạy ĐỒNG BỘ trong <head>, trước lần vẽ đầu: giảm chuyển động, theme, cỡ chữ, độ thoáng, ngôn ngữ.
// Tách khỏi index.html (đề v11 §2.2) để CSP không cần 'unsafe-inline' cho script.
// Giảm chuyển động: máy xin HOẶC công tắc trong Cài đặt → MỘT cờ html[data-reduce]. style.css và mọi hoạt ảnh bằng JS chỉ đọc cờ này (ui/util.js: reduced).
var reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
function applyReduce() {
  var on = false; try { on = localStorage.getItem('mach.reduceMotion') === '1'; } catch (e) {}
  document.documentElement.toggleAttribute('data-reduce', on || reduceMq.matches);
}
applyReduce(); reduceMq.addEventListener('change', applyReduce);
try {
  var d = document.documentElement, ls = localStorage;
  var th = ls.getItem('mach.theme'); if (th === 'light' || th === 'dark') d.dataset.theme = th;
  var pct = Number(ls.getItem('mach.fontPct'));
  if (!pct) { var old = { s: 95, m: 100, l: 115 }[ls.getItem('mach.fontScale')]; if (old) { pct = old; ls.setItem('mach.fontPct', String(old)); ls.removeItem('mach.fontScale'); } }
  if (pct >= 85 && pct <= 140) d.style.fontSize = pct + '%';
  if (ls.getItem('mach.density') === 'compact') d.dataset.density = 'compact';
  if (ls.getItem('mach.roomTab') === '0') d.dataset.noroom = '1';
  if (ls.getItem('mach.locale') === 'en') { d.lang = 'en'; document.title = 'Ember — Keep it lit.'; }
} catch (e) {}
