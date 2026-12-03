"""In hash CSP của import map trong sandbox.html và kiểm nó có trong _headers (đề v11 §6.3)."""
import sys; sys.stdout.reconfigure(encoding="utf-8")
import base64, hashlib, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'sandbox.html').read_text(encoding='utf-8')
m = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
h = "'sha256-" + base64.b64encode(hashlib.sha256(m.group(1).encode('utf-8')).digest()).decode() + "'"
ok = h in (root / '_headers').read_text(encoding='utf-8')
print(h, '· có trong _headers' if ok else '· THIẾU trong _headers')
sys.exit(0 if ok else 1)
