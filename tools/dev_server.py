"""개발용 로컬 서버: 캐시 끔 + 변환된 에셋 저장(POST /__save/<상대경로>). 배포에는 필요 없음."""
import http.server, os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RAW = os.environ.get('RUINFALL_RAW', '') or (sys.argv[2] if len(sys.argv) > 2 else '')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.hdr': 'application/octet-stream'}
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def translate_path(self, p):
        if p.startswith('/__raw/') and RAW:
            q = super().translate_path(p[6:])
            return os.path.join(RAW, os.path.relpath(q, ROOT))
        return super().translate_path(p)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_POST(self):
        origin = self.headers.get('Origin', '')
        host = self.headers.get('Host', '')
        rel = self.path[len('/__save/'):] if self.path.startswith('/__save/') else ''
        dst = os.path.abspath(os.path.join(ROOT, rel))
        if not rel or origin != f'http://{host}' or not dst.startswith(os.path.join(ROOT, 'assets') + os.sep):
            self.send_error(403); return
        data = self.rfile.read(int(self.headers['Content-Length']))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        open(dst, 'wb').write(data)
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, f, *a):
        if len(a) > 1 and str(a[1])[:1] in '45': super().log_message(f, *a)
http.server.ThreadingHTTPServer.request_queue_size=128
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8741), H).serve_forever()
