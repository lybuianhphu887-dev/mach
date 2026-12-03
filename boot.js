// boot.js — chạy ĐỒNG BỘ trong <head>, trước lần vẽ đầu: theme, cỡ chữ, độ thoáng, ngôn ngữ.
// Tách khỏi index.html (đề v11 §2.2) để CSP không cần 'unsafe-inline' cho script.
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
