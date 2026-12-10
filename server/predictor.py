"""Conservative, rule-based site flood-risk estimate (not a trained ML model yet).

Risk is a score from 0 to 1, not a calibrated probability. Sensor flow and rainfall
are used to estimate a rolling drainage-to-runoff ratio when site calibration exists.
"""
from datetime import datetime, timedelta, timezone

import store
from adapters import openmeteo

MODEL_VERSION = "rules-v1"
HORIZONS_HOURS = (1, 3, 6)


def _iso(dt):
    return dt.astimezone(timezone.utc).isoformat()


def _risk_score(level, danger, recent_rain_mm, forecast_rain_mm):
    """Transparent screening score; tune thresholds per site before operational use."""
    level_score = 0.0 if level is None or not danger or danger <= 0 else min(1.0, max(0.0, level / danger))
    rain_score = min(1.0, max(recent_rain_mm, forecast_rain_mm) / 115.6)
    return round(max(level_score, rain_score), 3)


def predict(location_id: str) -> list:
    """Return three horizon predictions ready for store.save_prediction().

    API forecast inputs come from Open-Meteo. Sensor readings provide observed
    rainfall, level, and flow. Drainage percent is omitted when calibration or
    measured flow is unavailable; no synthetic value is substituted.
    """
    location = store.location(location_id)
    if not location:
        raise ValueError(f"unknown location: {location_id}")

    now = datetime.now(timezone.utc)
    readings = [r for r in store.readings_since(location_id, _iso(now - timedelta(hours=24)))
                if r["source"] == "esp32"]
    level_rows = [r for r in readings if r["water_level_m"] is not None]
    flow_rows = [r for r in readings if r["flow_ls"] is not None and r["flow_ls"] >= 0]
    current_level = level_rows[-1]["water_level_m"] if level_rows else None
    sensor_rain_24h = sum(r["rain_mm"] for r in readings if r["rain_mm"] >= 0)

    forecast = []
    if location["latitude"] is not None and location["longitude"] is not None:
        forecast = openmeteo.fetch_point(location["latitude"], location["longitude"])["next"]

    runoff_volume_m3 = None
    drained_volume_m3 = None
    drainage_pct = None
    area = location.get("catchment_area_m2")
    coefficient = location.get("runoff_coefficient")
    if area and area > 0 and coefficient is not None and 0 <= coefficient <= 1 and flow_rows:
        # Rain-gauge depth is treated as representative of the configured catchment.
        runoff_volume_m3 = sensor_rain_24h * area * coefficient / 1000
        drained_volume_m3 = sum(r["flow_ls"] * 60 for r in flow_rows) / 1000
        if runoff_volume_m3 > 0:
            drainage_pct = round(100 * drained_volume_m3 / runoff_volume_m3, 1)

    predictions = []
    for hours in HORIZONS_HOURS:
        forecast_rain = round(sum(h["rain_mm"] for h in forecast[:hours]), 1)
        score = _risk_score(current_level, location["danger_level_m"], sensor_rain_24h, forecast_rain)
        inputs = {
            "model_type": "rule_based_screening_score",
            "horizon_hours": hours,
            "recent_sensor_rain_24h_mm": round(sensor_rain_24h, 1),
            "forecast_rain_mm": forecast_rain,
            "current_sensor_level_m": current_level,
            "danger_level_m": location["danger_level_m"],
            "sensor_readings_24h": len(readings),
            "level_readings_24h": len(level_rows),
            "flow_readings_24h": len(flow_rows),
            "drainage_percentage": drainage_pct,
            "drained_volume_m3_24h": round(drained_volume_m3, 3) if drained_volume_m3 is not None else None,
            "estimated_runoff_m3_24h": round(runoff_volume_m3, 3) if runoff_volume_m3 is not None else None,
            "drainage_status": "estimated" if drainage_pct is not None else "insufficient calibrated flow/rainfall data",
        }
        predictions.append({
            "location_id": location_id,
            "made_at": _iso(now),
            "target_at": _iso(now + timedelta(hours=hours)),
            "model_version": MODEL_VERSION,
            "water_level_m": current_level,
            "risk": score,
            "inputs": inputs,
        })
    return predictions
