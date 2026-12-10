# Data contract

The dashboard reads **one** JSON shape from `GET /api/dashboard?lat=&lon=`, built in
`server/dashboard_builder.py`. Past rainfall in India comes from IMD; today and the forecast from Open-Meteo.
A `sources` object names the source of each chart period.

```jsonc
{
  "observedAt": "2026-12-10T05:30:00+00:00",
  "rainfallTodayMm": 1.2,                 // since local midnight at the place
  "past24hMm": 3.4,
  "next24hMm": 0.0,                       // forecast
  "floodRisk": "Low" | "Moderate" | "High" | "Severe",   // from rainfall only
  "observations": {                       // arrays in each period are equal length
    "24h": { "labels": ["00","02"], "rainfallMm": [0.2,0], "totalMm": [0.2,0.2] },
    "7d":  { ... }, "30d": { ... }, "12m": { ... }
  },
  "forecast": { "hourly": [ { "label": "14:00", "rainfallMm": 0, "probabilityPct": 5 } ] },
  "alerts": [ { "id": "x", "severity": "info|warning|critical", "title": "", "description": "", "time": "" } ]
}
```

Client-side check: `js/data/schema.js`.

## Internal reading (server ↔ DB)
`{location_id, ts, rain_mm, water_level_m, flow_ls, source}` where `source` is `esp32` | `weather` | `import`.
`rain_mm` is rainfall **during that interval**, not cumulative.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/dashboard?lat=&lon=` | payload above |
| GET | `/api/predictions?location=station-01` | rule-based screening scores for +1, +3, +6 hours; persists each result |
| POST | `/api/readings` | ESP32 upload, header `X-Device-Key` |
| POST | `/api/alerts/ID/ack` | acknowledge alert (stub) |

## Starter predictor
`risk` is a 0–1 screening score, not a calibrated flood probability. The predictor combines
24-hour ESP32 rainfall and water level with the next hours of Open-Meteo rainfall. It uses
conservative, transparent rules until enough site data exists to train and validate a model.
The drainage percentage is measured flow volume divided by estimated rainfall runoff volume
over the preceding 24 hours. It is omitted (`null`) unless flow readings, catchment area, and
runoff coefficient are available. The current firmware still has placeholder level/flow sensors.

Set site values with `store.set_site_parameters(location_id, channel_depth_m=..., danger_level_m=...,
catchment_area_m2=..., runoff_coefficient=...)`. The runoff coefficient must be between 0 and 1.
The result is only meaningful when the rain gauge represents the configured catchment and flow
readings are calibrated and sampled at the documented one-minute firmware interval.
