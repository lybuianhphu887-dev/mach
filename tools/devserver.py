"""Server dev cho localhost:8765 — giống `python -m http.server` nhưng gửi Cache-Control: no-store,
để trình duyệt không giữ module JS cũ trong HTTP cache khi đang sửa code. Chỉ dùng khi phát triển.
Gửi kèm khối header `/*` của _headers (CSP Report-Only, nosniff…) để kiểm CSP ngay trên máy, giống Pages."""
import functools, http.server, pathlib, sys

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
root = sys.argv[2] if len(sys.argv) > 2 else '.'

def global_headers():
    out, on = [], False
    try: lines = (pathlib.Path(root) / '_headers').read_text(encoding='utf-8').splitlines()
    except OSError: return out
    for ln in lines:
        if not ln.strip() or ln.lstrip().startswith('#'): continue
        if not ln[0].isspace(): on = ln.strip() == '/*'; continue
        if on and ':' in ln:
            k, v = ln.strip().split(':', 1)
            k, v = k.strip(), v.strip()
            if k.lower() == 'strict-transport-security': continue
            if k.lower().startswith('content-security-policy'):  # localhost là http: bỏ upgrade-insecure-requests, giữ nguyên phần còn lại
                v = '; '.join(d for d in (x.strip() for x in v.split(';')) if d and d != 'upgrade-insecure-requests')
            out.append((k, v))
    return out

class NoStore(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        for k, v in global_headers(): self.send_header(k, v)
        super().end_headers()

http.server.ThreadingHTTPServer(('', port), functools.partial(NoStore, directory=root)).serve_forever()
