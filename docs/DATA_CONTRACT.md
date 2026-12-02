# Data contract

The dashboard UI only understands **one** JSON shape. Every source (ESP32, weather API, history DB, demo
fixtures) is converted to it **on the server**, so UI code never changes when a source is added.

```jsonc
{
  "observedAt": "2026-12-02T10:00:00Z",   // newest reading time
  "sourceMode": "demo" | "live",
  "locationId": "station-01",
  "rainfallTodayMm": 18.6,                // since local midnight
  "drainageCapacityPct": 82,              // 0–100
  "waterLevelM": 0.42,
  "floodRisk": "Low" | "Moderate" | "High" | "Severe",
  "observations": {                       // arrays in each period must be equal length
    "24h": { "labels": ["00","02"], "rainfallMm": [0.2,0], "drainageLs": [16,15] },
    "7d":  { ... }, "30d": { ... }
  },
  "alerts": [ { "id": "x", "severity": "info|warning|critical", "title": "", "description": "", "time": "12 minutes ago" } ]
}
```

Reference sample: `data/sample/dashboard.json`. Client-side check: `js/data/schema.js`.

## Internal reading (server ↔ DB)
`{location_id, ts, rain_mm, water_level_m, flow_ls, source}` where `source` is `esp32` | `weather` | `import`.
`rain_mm` is rainfall **during that interval**, not cumulative.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/dashboard?location=ID` | normalized payload above |
| POST | `/api/readings` | ESP32 upload, header `X-Device-Key` |
| POST | `/api/alerts/ID/ack` | acknowledge alert (stub) |
