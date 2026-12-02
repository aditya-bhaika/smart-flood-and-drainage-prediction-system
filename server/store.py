"""Historical data store (SQLite, stdlib only). Swap for Postgres/Timescale later by
keeping these function signatures."""
import os
import sqlite3

DB_PATH = os.environ.get("DB_PATH", os.path.join(os.path.dirname(__file__), "..", "data", "current.db"))


def _conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("""CREATE TABLE IF NOT EXISTS readings (
        id INTEGER PRIMARY KEY, location_id TEXT NOT NULL, ts TEXT NOT NULL,
        rain_mm REAL NOT NULL, water_level_m REAL, flow_ls REAL, source TEXT NOT NULL)""")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_loc_ts ON readings(location_id, ts)")
    return conn


def add_reading(r: dict):
    with _conn() as c:
        c.execute("INSERT INTO readings(location_id, ts, rain_mm, water_level_m, flow_ls, source) VALUES(?,?,?,?,?,?)",
                  (r["location_id"], r["ts"], r["rain_mm"], r["water_level_m"], r["flow_ls"], r["source"]))


def readings_since(location_id: str, since_iso: str):
    with _conn() as c:
        return [dict(row) for row in c.execute(
            "SELECT * FROM readings WHERE location_id=? AND ts>=? ORDER BY ts", (location_id, since_iso))]
