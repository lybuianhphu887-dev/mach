"""Server dev cho localhost:8765 — giống `python -m http.server` nhưng gửi Cache-Control: no-store,
để trình duyệt không giữ module JS cũ trong HTTP cache khi đang sửa code. Chỉ dùng khi phát triển."""
import functools, http.server, sys

class NoStore(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
root = sys.argv[2] if len(sys.argv) > 2 else '.'
http.server.ThreadingHTTPServer(('', port), functools.partial(NoStore, directory=root)).serve_forever()
