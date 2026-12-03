// tests/run.js — tách khỏi index.html để chạy được dưới CSP cứng (đề v11 Đợt 2).
import { results } from './engine.test.js';
const groups = {};
for (const r of results) (groups[r.group] ||= []).push(r);
const fail = results.filter((r) => !r.ok).length;
document.getElementById('sum').textContent = `${results.length - fail}/${results.length} pass` + (fail ? ` · ${fail} fail` : ' ✓');
document.title = (fail ? '✗ ' : '✓ ') + document.title;
document.getElementById('out').innerHTML = Object.entries(groups).map(([g, rs]) =>
  `<h2>${g}</h2><ul>${rs.map((r) => `<li class="${r.ok ? '' : 'bad'}">${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `<span class="err">${r.err}</span>`}</li>`).join('')}</ul>`
).join('');
window.__results = { total: results.length, fail, failed: results.filter((r) => !r.ok) };
