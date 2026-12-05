# API integration points

Every place to connect something is tagged `API-INTEGRATION [NAME]`. List them with:

    grep -rn "API-INTEGRATION" server js firmware

| Tag | File | What to do | State |
|---|---|---|---|
| SWITCH | `js/config.js` | set `dataMode: "api"` | demo |
| DASHBOARD | `server/server.py`, `js/data/api-client.js` | `GET /api/dashboard?location=ID` | works with stored readings |
| DASHBOARD-DATA | `server/dashboard_builder.py` | add forecast, stored alerts, drainage | placeholder |
| DEVICE-UPLOAD | `server/server.py`, firmware | `POST /api/readings` | works; needs keys in `secrets.h` |
| SENSOR | firmware | water level and flow readings | returns nothing |
| ALERT-ACK | `server/server.py`, `js/data/api-client.js` | persist acknowledgement | stub |
| GOOGLE-CURRENT, GOOGLE-FORECAST | `server/adapters/weather.py` | live weather (never for training) | stub |
| OPENMETEO-HISTORY, OPENMETEO-FORECAST | `server/adapters/openmeteo.py` | training data | stub |
| MODEL | `server/predictor.py` | flood-risk prediction | stub |
| NOTIFY | `server/notify.py` | SMS / Telegram / email | stub |

## Database

Create it with `python3 server/store.py` (default `data/current.db`).

| Table | Holds | Functions in `store.py` |
|---|---|---|
| `locations` | stations; fill in coordinates, channel depth, danger level | `locations` |
| `readings` | sensor and historical observations | `add_reading`, `readings_since` |
| `forecasts` | provider forecasts, with expiry | `save_forecasts`, `upcoming_forecast`, `purge_expired_forecasts` |
| `predictions` | model output and its inputs | `save_prediction` |
| `alerts` | alerts, acknowledgement and notification times | `save_alert`, `recent_alerts`, `acknowledge_alert` |
| `flood_events` | past floods for training | `add_flood_event` |
