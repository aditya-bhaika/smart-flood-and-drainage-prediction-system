"""ESP32 rain-gauge adapter.

The ESP32 POSTs raw readings to /api/readings (see firmware/ and docs/ESP32_SETUP.md).
This module validates a raw device payload and maps it to the internal reading format.

Raw payload from the device:
    {"device_id": "station-01", "ts": "2026-12-02T10:00:00Z",
     "rain_mm": 0.4,              # rainfall since the previous report
     "water_level_m": 0.42,       # optional (ultrasonic sensor)
     "flow_ls": 17.0}             # optional (flow estimate)
"""
import math
from datetime import datetime, timezone


def _number(value) -> float:
    n = float(value)
    if not math.isfinite(n):
        raise ValueError("numbers must be finite")
    return n


def _utc_iso(value) -> str:
    """Store every timestamp in one UTC format: queries compare them as strings."""
    if not value:
        return datetime.now(timezone.utc).isoformat()
    d = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).isoformat()


def normalize(raw: dict) -> dict:
    if not isinstance(raw, dict) or "device_id" not in raw or "rain_mm" not in raw:
        raise ValueError("payload needs device_id and rain_mm")
    rain = _number(raw["rain_mm"])
    if rain < 0 or rain > 200:  # sanity bound for one report interval
        raise ValueError("rain_mm out of range")
    return {
        "location_id": str(raw["device_id"]),
        "ts": _utc_iso(raw.get("ts")),
        "rain_mm": rain,
        "water_level_m": None if raw.get("water_level_m") is None else _number(raw["water_level_m"]),
        "flow_ls": None if raw.get("flow_ls") is None else _number(raw["flow_ls"]),
        "source": "esp32",
    }
