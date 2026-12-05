# Architecture & integration roadmap

```
ESP32 gauge ──POST /api/readings──▶ ┐
Weather API (history/forecast) ───▶ │ server/adapters/*  ─▶ server/store.py (SQLite)
Other databases / CSV imports ────▶ ┘                          │
                                              server/dashboard_builder.py
                                                               │ GET /api/dashboard
                                          browser: js/data/data-service.js ─▶ js/ui/*
```
Rules: API keys & device keys live on the server only. The browser only reads the normalized payload.

## Folder map
| Path | What it is |
|---|---|
| `index.html` | page markup |
| `css/` | one file per UI area (base, layout, metrics, panels, chart, meter, alerts, systems, utilities, responsive) |
| `js/config.js` | **switch `dataMode` between `"demo"` and `"api"` here** |
| `js/data/` | schema, demo fixtures, api client, `data-service.js` (the only data entry point) |
| `js/ui/` | chart (bar graph), meter, alerts, toast, render |
| `js/app.js` | event wiring / startup |
| `server/` | Python API: `server.py`, `store.py`, `dashboard_builder.py`, `adapters/{esp32,weather,openmeteo}.py`, `predictor.py`, `notify.py` (see `API_INTEGRATION.md`) |
| `firmware/esp32_rain_gauge/` | ESP32 Arduino sketch (+ `secrets.example.h`) |
| `data/sample/` | sample payload; `data/current.db` is created at runtime (git-ignored) |
| `_original/` | the original single-file dashboard, untouched |

## Run
- Demo only: open `index.html`.
- With API: `ESP32_DEVICE_KEY=secret python3 server/server.py`, set `dataMode: "api"` in `js/config.js`, open http://localhost:8000.

## TODO checklist (in order)
1. [ ] Build the sensor; flash firmware; set `ESP32_DEVICE_KEY`; confirm rows arrive in `data/current.db`.
2. [ ] Weather + ML: follow `ML_WEATHER_PLAN.md`. Google data is for live display only (not stored for training).
3. [ ] Import past data from other databases/CSVs via a new `adapters/` module → `store.add_reading`.
4. [ ] Replace placeholder risk/capacity logic in `dashboard_builder.py` (thresholds → real model).
5. [ ] Persist alert acknowledgements; generate alerts from forecast.
6. [ ] Real multi-location list (replace hardcoded `<option>`s in `index.html`) and auth if exposed publicly.
