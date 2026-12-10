# API integration points

Every place to connect something is tagged `API-INTEGRATION [NAME]`. List them with:

    grep -rn "API-INTEGRATION" server js firmware

| Tag | File | What to do | State |
|---|---|---|---|
| DASHBOARD | `server/server.py`, `js/data/api-client.js` | `GET /api/dashboard?lat=&lon=` | live (Open-Meteo) |
| DEVICE-UPLOAD | `server/server.py`, firmware | `POST /api/readings` | works; needs keys in `secrets.h` |
| SENSOR | firmware | water level and flow readings | returns nothing |
| ALERT-ACK | `server/server.py` | persist acknowledgement | stub |
| GOOGLE-CURRENT, GOOGLE-FORECAST | `server/adapters/weather.py` | live weather (never for training) | stub |
| OPENMETEO-HISTORY, OPENMETEO-FORECAST | `server/adapters/openmeteo.py` | training data | stub |
| MODEL | `server/predictor.py` | flood-risk prediction | stub |
| NOTIFY | `server/notify.py` | SMS / Telegram / email | stub |

## Official warnings and measured weather

| Source | File | Used for |
|---|---|---|
| NDMA SACHET (`NDMA-SACHET`) | `server/adapters/sachet.py` | Official warnings whose area covers the chosen place |
| Airport reports (`METAR`) | `server/adapters/metar.py` | Current temperature, humidity and wind, within 60 km |
| IMD daily grid (`IMD-RAINFALL`) | `server/adapters/imd.py` | Past rainfall in India |

## Alert map

Click any point on the dashboard map (Leaflet + OpenStreetMap, no key).

| Endpoint | Returns |
|---|---|
| `GET /api/point?lat=&lon=` | Alert level, past/next 24 h rain, current weather, 12 months of rainfall |
| `GET /api/search?q=` | Places matching a name |
| `GET /api/stations` | Stations with coordinates (not used by the page) |

Alert thresholds are in `server/point_report.py`. They use rainfall only, so they are not official flood warnings.

## Area weather history and Google Maps

    python3 server/import_weather.py station-01 --place "Your city"
    python3 server/server.py            # open http://localhost:8000/#area

History (hourly rain, temperature, humidity, wind) is stored in the `weather_history` table.
Optional keys in `server/.env`: `GOOGLE_MAPS_API_KEY` (enable *Maps Embed API*) shows the map;
`GOOGLE_WEATHER_API_KEY` (enable *Weather API*) shows Google's live forecast, which is not stored.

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
