"""Dev server: serves the dashboard + JSON API. Python stdlib only.

    cd MDP_PROJECT && python3 server/server.py        # http://localhost:8000

Endpoints
    GET  /api/health
    GET  /api/dashboard?lat=18.52&lon=73.86   → live dashboard data (docs/DATA_CONTRACT.md)
    GET  /api/area?location=station-01        → map position, rainfall history, Google forecast
    GET  /api/point?lat=18.52&lon=73.86       → rain alert + rainfall data for any map point
    GET  /api/search?q=Pune                   → places matching a name
    GET  /api/stations                        → stations that have map coordinates
    POST /api/readings                        → ESP32 uploads (header X-Device-Key)
    POST /api/alerts/<id>/ack                 → stub
Integration points are tagged "API-INTEGRATION" (docs/API_INTEGRATION.md).
Config via server/.env (see server/.env.example).
"""
import json
import math
import os
import posixpath
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

sys.path.insert(0, os.path.dirname(__file__))
import settings  # noqa: E402,F401  (must come first: loads server/.env)
import dashboard_builder  # noqa: E402
import point_report  # noqa: E402
import predictor  # noqa: E402
import store  # noqa: E402
from adapters import esp32, imd, openmeteo, sachet, weather  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEVICE_KEY = os.environ.get("ESP32_DEVICE_KEY", "")  # empty = reject all device uploads
PUBLIC_FILES = ("/", "/index.html", "/dashboard.html", "/login.html")
PUBLIC_DIRS = ("/css/", "/js/")  # everything else (source, DB, secrets, .git) stays private


def area(location_id: str):
    location = store.location(location_id)
    if not location:
        return None
    # The Maps key is used by the browser, so restrict it to your site in Google Cloud.
    body = {"location": location, "mapsKey": os.environ.get("GOOGLE_MAPS_API_KEY", ""),
            "history": store.weather_summary(location_id), "forecast": None, "forecastError": None}
    if weather.configured() and location["latitude"] is not None:
        try:
            body["forecast"] = weather.fetch_forecast(location)
        except (OSError, ValueError, KeyError) as e:
            print(f"Google forecast failed: {type(e).__name__} {getattr(e, 'code', '')}")  # never log the URL: it has the key
            body["forecastError"] = "Google forecast unavailable. Check the API key and that the Weather API is enabled."
    return body


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        # make the browser check for a newer file every time, so updates show up on refresh
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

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
        if url.path == "/api/area":
            body = area(parse_qs(url.query).get("location", ["station-01"])[0])
            return self._json(200, body) if body else self._json(404, {"error": "unknown location"})
        if url.path == "/api/stations":
            return self._json(200, [s for s in store.locations() if s["latitude"] is not None])
        if url.path == "/api/predictions":
            location_id = parse_qs(url.query).get("location", [""])[0]
            if not location_id:
                return self._json(400, {"error": "location is required"})
            try:
                predictions = predictor.predict(location_id)
            except (OSError, ValueError, KeyError) as e:
                print(f"Prediction failed: {type(e).__name__}: {e}", flush=True)
                return self._json(502, {"error": "prediction unavailable"})
            for prediction in predictions:
                store.save_prediction(prediction)
            return self._json(200, predictions)
        if url.path in ("/api/point", "/api/dashboard"):  # API-INTEGRATION [DASHBOARD]
            query = parse_qs(url.query)
            try:
                lat, lon = float(query["lat"][0]), float(query["lon"][0])
                if not (math.isfinite(lat) and math.isfinite(lon) and abs(lat) <= 90 and abs(lon) <= 180):
                    raise ValueError
            except (KeyError, ValueError):
                return self._json(400, {"error": "lat and lon are required"})
            report = point_report if url.path == "/api/point" else dashboard_builder
            return self._upstream(lambda: report.build(lat, lon))
        if url.path == "/api/search":
            name = parse_qs(url.query).get("q", [""])[0].strip()[:80]
            return self._upstream(lambda: openmeteo.find_place(name) if name else [])
        return super().do_GET()

    def _upstream(self, fetch):
        """Reply with data from an outside service, or 502 if it fails."""
        try:
            body = fetch()
        except (OSError, ValueError, KeyError) as e:
            print(f"Weather service failed: {type(e).__name__}: {e}", flush=True)
            return self._json(502, {"error": "weather service unavailable"})
        return self._json(200, body)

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
    def keep_ready():
        """Load the slow data in the background, so visitors don't wait for it."""
        imd.daily_rain(18.52, 73.86, *imd.year_range())
        while True:
            sachet.warnings(18.52, 73.86)  # downloads the outline of every active warning
            time.sleep(310)

    threading.Thread(target=keep_ready, daemon=True).start()
    port = int(os.environ.get("PORT", 8000))
    print(f"Serving on http://localhost:{port}")
    host = os.environ.get("HOST", "127.0.0.1")  # HOST=0.0.0.0 lets the ESP32 reach it over the LAN
    ThreadingHTTPServer((host, port), Handler).serve_forever()
