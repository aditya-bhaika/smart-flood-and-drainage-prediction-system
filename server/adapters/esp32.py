"""ESP32 rain-gauge adapter.

The ESP32 POSTs raw readings to /api/readings (see firmware/ and docs/ESP32_SETUP.md).
This module validates a raw device payload and maps it to the internal reading format.

Raw payload from the device:
    {"device_id": "station-01", "ts": "2026-12-02T10:00:00Z",
     "rain_mm": 0.4,              # rainfall since the previous report
     "water_level_m": 0.42,       # optional (ultrasonic sensor)
     "flow_ls": 17.0}             # optional (flow estimate)
"""
from datetime import datetime, timezone


def normalize(raw: dict) -> dict:
    if "device_id" not in raw or "rain_mm" not in raw:
        raise ValueError("payload needs device_id and rain_mm")
    rain = float(raw["rain_mm"])
    if rain < 0 or rain > 200:  # sanity bound for one report interval
        raise ValueError("rain_mm out of range")
    return {
        "location_id": str(raw["device_id"]),
        "ts": raw.get("ts") or datetime.now(timezone.utc).isoformat(),
        "rain_mm": rain,
        "water_level_m": None if raw.get("water_level_m") is None else float(raw["water_level_m"]),
        "flow_ls": None if raw.get("flow_ls") is None else float(raw["flow_ls"]),
        "source": "esp32",
    }
