"""Dev server: serves the dashboard + JSON API. Python stdlib only.

    cd MDP_PROJECT && python3 server/server.py        # http://localhost:8000

Endpoints
    GET  /api/health
    GET  /api/dashboard?location=station-01   → normalized payload (docs/DATA_CONTRACT.md)
    POST /api/readings                        → ESP32 uploads (header X-Device-Key)
    POST /api/alerts/<id>/ack                 → stub
Integration points are tagged "API-INTEGRATION" (docs/API_INTEGRATION.md).
Config via env vars (see server/.env.example).
"""
import json
import os
import posixpath
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

sys.path.insert(0, os.path.dirname(__file__))
import dashboard_builder  # noqa: E402
import store  # noqa: E402
from adapters import esp32  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEVICE_KEY = os.environ.get("ESP32_DEVICE_KEY", "")  # empty = reject all device uploads
PUBLIC_FILES = ("/", "/index.html", "/dashboard.html")
PUBLIC_DIRS = ("/css/", "/js/", "/data/sample/")  # everything else (source, DB, secrets, .git) stays private


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def _json(self, status, body):
        raw = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/api/health":
            return self._json(200, {"ok": True})
        if url.path == "/api/dashboard":  # API-INTEGRATION [DASHBOARD]
            loc = parse_qs(url.query).get("location", ["station-01"])[0]
            return self._json(200, dashboard_builder.build(loc))
        return super().do_GET()

    def send_head(self):  # shared by GET and HEAD
        path = posixpath.normpath(unquote(urlparse(self.path).path))
        if path in PUBLIC_FILES or (path.startswith(PUBLIC_DIRS) and os.path.isfile(ROOT + path)):
            return super().send_head()
        self.send_error(404)
        return None

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/api/readings":  # API-INTEGRATION [DEVICE-UPLOAD]
            if not DEVICE_KEY or self.headers.get("X-Device-Key") != DEVICE_KEY:
                return self._json(401, {"error": "bad device key"})
            try:
                n = int(self.headers.get("Content-Length", 0))
                store.add_reading(esp32.normalize(json.loads(self.rfile.read(max(0, min(n, 4096))))))
            except (ValueError, TypeError) as e:
                return self._json(400, {"error": str(e)})
            return self._json(201, {"ok": True})
        if url.path.startswith("/api/alerts/") and url.path.endswith("/ack"):
            # API-INTEGRATION [ALERT-ACK]: call store.acknowledge_alert(id) and require user auth
            return self._json(200, {"ok": True})
        self.send_error(404)


if __name__ == "__main__":
    store.init_db()
    port = int(os.environ.get("PORT", 8000))
    print(f"Serving on http://localhost:{port}")
    host = os.environ.get("HOST", "127.0.0.1")  # HOST=0.0.0.0 lets the ESP32 reach it over the LAN
    ThreadingHTTPServer((host, port), Handler).serve_forever()
