"""Builds the normalized dashboard payload (docs/DATA_CONTRACT.md) from stored readings.
If a location has no readings yet, falls back to data/sample/dashboard.json (sourceMode "demo")."""
import json
import os
from datetime import datetime, timedelta, timezone

import store

SAMPLE = os.path.join(os.path.dirname(__file__), "..", "data", "sample", "dashboard.json")
FLOOD_RISK = [(60, "Severe"), (40, "High"), (20, "Moderate"), (0, "Low")]  # daily mm → label; tune with real data


def _bucket(readings, start, hours_per_bucket, count, label_fn):
    rain, flow, counts = [0.0] * count, [0.0] * count, [0] * count
    for r in readings:
        i = int((datetime.fromisoformat(r["ts"].replace("Z", "+00:00")) - start).total_seconds() // (3600 * hours_per_bucket))
        if 0 <= i < count:
            rain[i] += r["rain_mm"]
            if r["flow_ls"] is not None:
                flow[i] += r["flow_ls"]; counts[i] += 1
    flow = [round(f / c, 1) if c else 0 for f, c in zip(flow, counts)]
    labels = [label_fn(start + timedelta(hours=hours_per_bucket * i)) for i in range(count)]
    return {"labels": labels, "rainfallMm": [round(x, 1) for x in rain], "drainageLs": flow}


def build(location_id: str) -> dict:
    now = datetime.now(timezone.utc)
    month = store.readings_since(location_id, (now - timedelta(days=30)).isoformat())
    if not month:
        with open(SAMPLE, encoding="utf-8") as f:
            data = json.load(f)
        data.update(observedAt=now.isoformat(), locationId=location_id, sourceMode="demo")
        return data

    # "today" starts at the server's local midnight, expressed in UTC to match stored timestamps
    midnight = now.astimezone().replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
    today = sum(r["rain_mm"] for r in month if r["ts"] >= midnight.isoformat())
    last = month[-1]
    # TODO: replace thresholds with a trained model / hydraulic calc. Placeholder logic only.
    risk = next(label for limit, label in FLOOD_RISK if today >= limit)
    # API-INTEGRATION [DASHBOARD-DATA]: add "forecast" (store.upcoming_forecast), stored alerts
    # (store.recent_alerts, instead of the placeholder below) and "drainage" segments.
    return {
        "observedAt": last["ts"], "sourceMode": "live", "locationId": location_id,
        "rainfallTodayMm": round(today, 1),
        "drainageCapacityPct": 100,           # TODO: derive from water level / channel depth
        "waterLevelM": last["water_level_m"] or 0,
        "floodRisk": risk,
        "observations": {
            "24h": _bucket(month, now - timedelta(hours=24), 2, 12, lambda d: d.astimezone().strftime("%H")),
            "7d": _bucket(month, now - timedelta(days=7), 24, 7, lambda d: d.astimezone().strftime("%a")),
            "30d": _bucket(month, now - timedelta(days=30), 120, 6, lambda d: d.astimezone().strftime("%d %b")),
        },
        "alerts": ([{"id": "rain-high", "severity": "critical" if risk in ("High", "Severe") else "warning",
                     "title": f"{risk} flood risk", "description": f"{round(today, 1)} mm of rain recorded today.",
                     "time": "just now"}] if risk != "Low" else []),
    }
