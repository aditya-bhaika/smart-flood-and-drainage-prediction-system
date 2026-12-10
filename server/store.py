"""Data store (SQLite, stdlib only). Swap for Postgres/Timescale later by keeping these function signatures.

Create / upgrade the database:   python3 server/store.py
All timestamps are UTC ISO-8601 strings ("2026-12-04T10:00:00+00:00") because queries compare them as text.
"""
import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "..", "data", "current.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL,
    latitude REAL, longitude REAL, channel_depth_m REAL, danger_level_m REAL,
    catchment_area_m2 REAL, runoff_coefficient REAL);

-- measured / historical observations; rain_mm is rainfall during that interval
CREATE TABLE IF NOT EXISTS readings (
    id INTEGER PRIMARY KEY, location_id TEXT NOT NULL, ts TEXT NOT NULL,
    rain_mm REAL NOT NULL, water_level_m REAL, flow_ls REAL, source TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_loc_ts ON readings(location_id, ts);

-- forecasts are kept apart from readings. expires_at honours provider caching limits.
CREATE TABLE IF NOT EXISTS forecasts (
    id INTEGER PRIMARY KEY, location_id TEXT NOT NULL, source TEXT NOT NULL,
    issued_at TEXT NOT NULL, valid_at TEXT NOT NULL,
    rain_mm REAL NOT NULL, probability_pct REAL, expires_at TEXT,
    UNIQUE(location_id, source, issued_at, valid_at));

CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY, location_id TEXT NOT NULL, made_at TEXT NOT NULL, target_at TEXT NOT NULL,
    model_version TEXT NOT NULL, water_level_m REAL, risk REAL, inputs_json TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY, location_id TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    title TEXT NOT NULL, description TEXT NOT NULL, created_at TEXT NOT NULL,
    acknowledged_at TEXT, notified_at TEXT, inputs_json TEXT);
CREATE INDEX IF NOT EXISTS idx_alerts_loc ON alerts(location_id, created_at);

CREATE TABLE IF NOT EXISTS flood_events (
    id INTEGER PRIMARY KEY, location_id TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT,
    peak_level_m REAL, source TEXT NOT NULL, notes TEXT);

-- past weather for each station's area (model data, kept apart from our own sensor readings)
CREATE TABLE IF NOT EXISTS weather_history (
    location_id TEXT NOT NULL, ts TEXT NOT NULL, source TEXT NOT NULL,
    rain_mm REAL NOT NULL, temperature_c REAL, humidity_pct REAL, wind_kmh REAL,
    PRIMARY KEY (location_id, source, ts));

INSERT OR IGNORE INTO locations(id, name) VALUES
    ('station-01', 'North District · Station 01'),
    ('station-02', 'Riverside · Station 02'),
    ('station-03', 'Central Ward · Station 03');
"""

_ready = set()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def _conn():
    """One transaction per call; the connection is always closed."""
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.row_factory = sqlite3.Row
        if DB_PATH not in _ready:
            conn.executescript(SCHEMA)
            if "place_name" not in [c[1] for c in conn.execute("PRAGMA table_info(locations)")]:
                conn.execute("ALTER TABLE locations ADD COLUMN place_name TEXT")
            columns = [c[1] for c in conn.execute("PRAGMA table_info(locations)")]
            if "catchment_area_m2" not in columns:
                conn.execute("ALTER TABLE locations ADD COLUMN catchment_area_m2 REAL")
            if "runoff_coefficient" not in columns:
                conn.execute("ALTER TABLE locations ADD COLUMN runoff_coefficient REAL")
            _ready.add(DB_PATH)
        with conn:
            yield conn
    finally:
        conn.close()


def init_db():
    os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
    with _conn():
        pass


def _rows(sql, args=()):
    with _conn() as c:
        return [dict(row) for row in c.execute(sql, args)]


def add_reading(r: dict):
    with _conn() as c:
        c.execute("INSERT INTO readings(location_id, ts, rain_mm, water_level_m, flow_ls, source) VALUES(?,?,?,?,?,?)",
                  (r["location_id"], r["ts"], r["rain_mm"], r["water_level_m"], r["flow_ls"], r["source"]))


def readings_since(location_id: str, since_iso: str):
    return _rows("SELECT * FROM readings WHERE location_id=? AND ts>=? ORDER BY ts", (location_id, since_iso))


def locations():
    return _rows("SELECT * FROM locations ORDER BY id")


def location(location_id: str):
    rows = _rows("SELECT * FROM locations WHERE id=?", (location_id,))
    return rows[0] if rows else None


def set_coordinates(location_id: str, latitude: float, longitude: float, place_name=None):
    """Moving a station clears its weather history, which belonged to the old area."""
    old = location(location_id)
    moved = (old["latitude"], old["longitude"]) != (latitude, longitude)
    with _conn() as c:
        if moved:
            c.execute("DELETE FROM weather_history WHERE location_id=?", (location_id,))
        c.execute("UPDATE locations SET latitude=?, longitude=?, place_name=? WHERE id=?",
                  (latitude, longitude, place_name or (None if moved else old["place_name"]), location_id))


def set_site_parameters(location_id: str, *, channel_depth_m=None, danger_level_m=None,
                        catchment_area_m2=None, runoff_coefficient=None):
    """Set optional site calibration values used by the starter predictor."""
    with _conn() as c:
        c.execute("""UPDATE locations SET channel_depth_m=COALESCE(?, channel_depth_m),
            danger_level_m=COALESCE(?, danger_level_m), catchment_area_m2=COALESCE(?, catchment_area_m2),
            runoff_coefficient=COALESCE(?, runoff_coefficient) WHERE id=?""",
            (channel_depth_m, danger_level_m, catchment_area_m2, runoff_coefficient, location_id))


def save_weather(rows):
    with _conn() as c:
        c.executemany("""INSERT OR REPLACE INTO weather_history(location_id, ts, source, rain_mm, temperature_c, humidity_pct, wind_kmh)
            VALUES(:location_id, :ts, :source, :rain_mm, :temperature_c, :humidity_pct, :wind_kmh)""", rows)


def weather_summary(location_id: str) -> dict:
    """Totals, the last 12 months and the wettest days (UTC dates). {"hours": 0} when nothing is imported."""
    args = (location_id,)
    summary = _rows("""SELECT COUNT(*) AS hours, MIN(substr(ts,1,10)) AS first_day, MAX(substr(ts,1,10)) AS last_day,
        ROUND(SUM(rain_mm),1) AS total_rain_mm, ROUND(AVG(temperature_c),1) AS avg_temperature_c
        FROM weather_history WHERE location_id=?""", args)[0]
    summary["monthly"] = _rows("""SELECT substr(ts,1,7) AS month, ROUND(SUM(rain_mm),1) AS rain_mm,
        ROUND(AVG(temperature_c),1) AS avg_temperature_c, COUNT(DISTINCT substr(ts,1,10)) AS days
        FROM weather_history WHERE location_id=? GROUP BY month ORDER BY month DESC LIMIT 12""", args)[::-1]
    summary["wettest_days"] = _rows("""SELECT substr(ts,1,10) AS day, ROUND(SUM(rain_mm),1) AS rain_mm
        FROM weather_history WHERE location_id=? GROUP BY day ORDER BY SUM(rain_mm) DESC LIMIT 5""", args)
    return summary


def save_forecasts(items):
    """items: dicts with location_id, source, issued_at, valid_at, rain_mm, probability_pct, expires_at."""
    with _conn() as c:
        c.executemany("""INSERT OR REPLACE INTO forecasts(location_id, source, issued_at, valid_at, rain_mm, probability_pct, expires_at)
            VALUES(:location_id, :source, :issued_at, :valid_at, :rain_mm, :probability_pct, :expires_at)""", items)


def upcoming_forecast(location_id: str, source: str, limit: int = 6):
    """Newest unexpired forecast run from one source, future hours only."""
    now = now_iso()
    return _rows("""SELECT * FROM forecasts WHERE location_id=? AND source=? AND valid_at>=?
        AND (expires_at IS NULL OR expires_at>?)
        AND issued_at=(SELECT MAX(issued_at) FROM forecasts WHERE location_id=? AND source=?)
        ORDER BY valid_at LIMIT ?""", (location_id, source, now, now, location_id, source, limit))


def purge_expired_forecasts():
    with _conn() as c:
        c.execute("DELETE FROM forecasts WHERE expires_at IS NOT NULL AND expires_at<=?", (now_iso(),))


def save_prediction(p: dict):
    with _conn() as c:
        c.execute("""INSERT INTO predictions(location_id, made_at, target_at, model_version, water_level_m, risk, inputs_json)
            VALUES(?,?,?,?,?,?,?)""", (p["location_id"], p.get("made_at") or now_iso(), p["target_at"],
            p["model_version"], p.get("water_level_m"), p.get("risk"), json.dumps(p.get("inputs", {}))))


def save_alert(a: dict):
    """Inserts a new alert; an existing id is left unchanged (so acknowledgements survive)."""
    with _conn() as c:
        c.execute("""INSERT OR IGNORE INTO alerts(id, location_id, severity, title, description, created_at, inputs_json)
            VALUES(?,?,?,?,?,?,?)""", (a["id"], a["location_id"], a["severity"], a["title"], a["description"],
            a.get("created_at") or now_iso(), json.dumps(a.get("inputs", {}))))


def recent_alerts(location_id: str, limit: int = 20):
    return _rows("SELECT * FROM alerts WHERE location_id=? ORDER BY created_at DESC LIMIT ?", (location_id, limit))


def acknowledge_alert(alert_id: str) -> bool:
    with _conn() as c:
        return c.execute("UPDATE alerts SET acknowledged_at=COALESCE(acknowledged_at, ?) WHERE id=?",
                         (now_iso(), alert_id)).rowcount > 0


def add_flood_event(e: dict):
    with _conn() as c:
        c.execute("INSERT INTO flood_events(location_id, started_at, ended_at, peak_level_m, source, notes) VALUES(?,?,?,?,?,?)",
                  (e["location_id"], e["started_at"], e.get("ended_at"), e.get("peak_level_m"), e["source"], e.get("notes")))


if __name__ == "__main__":
    init_db()
    print(f"Database ready: {os.path.abspath(DB_PATH)}")
