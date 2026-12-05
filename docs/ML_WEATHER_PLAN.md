# Plan: weather integration, ML prediction and alerts

Status: **plan only.** The database tables and empty integration stubs exist (`API_INTEGRATION.md`); the Google adapter is `server/adapters/weather.py`.

## 1. Key decisions
- **Don't forecast weather ourselves.** Weather services do that far better. Our model predicts what the rain will do
  **at our site**: water level / flood risk 1–6 hours ahead.
- **Google Weather API = live display and forecast only.** Google Maps Platform terms prohibit using its content to
  train, test, validate or fine-tune ML models, and allow only limited temporary caching.
- **Training data comes from elsewhere:** our ESP32 sensors, Open-Meteo, and official/local records.
- **Open question to settle early:** may Google forecasts be fed into our trained model at prediction time? Check the
  terms. Safest design: the model uses the same non-Google source for training and prediction.
- The "ML agent" is a scheduled service: fetch → predict → apply alert rules → notify. No chatbot/LLM is needed.

## 2. Data sources
| Source | Used for | Notes |
|---|---|---|
| Google Weather API | dashboard: current, hourly (up to 240 h) and daily (up to 10 d) forecast, public alerts | history only last 24 h; needs Google Cloud key + billing; attribution rules |
| Open-Meteo | training history (hourly, from 1940, ~10 km) and past forecasts | free tier is non-commercial; data CC BY 4.0 (credit it) |
| ESP32 sensors | ground truth: rain **and water level** | without water level there is nothing site-specific to learn |
| Local met office / municipal records | past flood events | availability depends on location |

## 3. Phases
| Phase | Work | Done when | Rough time |
|---|---|---|---|
| 0. Sensors | build rain gauge + ultrasonic water-level sensor, calibrate, upload every minute | 2 weeks of data with few gaps | 2–3 weeks |
| 1. Google weather | key in `server/.env`; fill `fetch_forecast`; cache only as terms allow; add to dashboard payload | forecast panel shows real data | 1 week |
| 2. Historical data | new `adapters/openmeteo.py`; backfill several years; record flood events | clean hourly table | 1–2 weeks |
| 3. Rule alerts | thresholds on rain rate, water level, rate of rise, forecast rain | alerts fire correctly on replayed data | 1 week |
| 4. ML model | train, compare with rules (section 4) | beats the rules on unseen storms | 3–4 weeks |
| 5. Shadow run | model predicts but only rules alert; log both | one rainy period reviewed | 4+ weeks |
| 6. Go live | model + rules, notifications, monitoring, periodic retraining | | ongoing |

## 4. Model
- **Target:** water level at +1 h, +3 h, +6 h (or probability of crossing the danger level).
- **Inputs:** rain in last 1/3/6/24/72 h, current level and rate of rise, forecast rain, soil-moisture proxy, month, hour.
- **Order:** (1) baseline "level stays as now" and the rules, (2) logistic regression / random forest,
  (3) gradient boosting (LightGBM or XGBoost), (4) LSTM only if there is plenty of data.
- **Testing:** split by time, never randomly. Hold out whole storms. For forecast inputs use archived forecasts,
  not what actually happened, or results will look unrealistically good.
- **Measure:** share of floods caught, false-alarm rate, warning lead time, level error. Plain accuracy is misleading
  because floods are rare.
- **Early limitation:** before sensors have seen high water, a site model cannot be trained or validated well.
  Rely on rules until then. A rainfall-risk model from public data can be a stop-gap.

## 5. Alert logic
| Level | Example trigger (tune per site) | Action |
|---|---|---|
| Info | rain forecast, level normal | list only |
| Warning | level > 50 % depth, or model risk > 0.4 | pop-up + notification |
| Critical | level > 75 % depth, fast rise, or model risk > 0.7 | pop-up + SMS / Telegram / email |

- Measured thresholds always apply; the model may raise an alert but never suppress one.
- Require 2–3 consecutive readings, use a lower "clear" threshold, and a cooldown to avoid repeats.
- Alert if a sensor or API goes silent.
- Save every prediction and alert with its inputs, for review and retraining.

## 6. Planned files
```
server/adapters/google_weather.py   live + forecast
server/adapters/openmeteo.py        training history
ml/features.py  ml/train.py  ml/evaluate.py  ml/models/
server/predictor.py                 runs every 10–15 min
server/alert_engine.py              rules + model → alerts
server/notify.py                    SMS / Telegram / email
```
Libraries: pandas, scikit-learn, lightgbm, joblib.

## 7. Needed before starting
Site coordinates, channel depth and danger level, any past flood records, whether the project is commercial,
Google Cloud account, and a server that stays on.

## References (checked December 2026; re-check prices and terms)
- https://developers.google.com/maps/documentation/weather/overview
- https://developers.google.com/maps/documentation/weather/policies
- https://cloud.google.com/maps-platform/terms
- https://cloud.google.com/maps-platform/terms/maps-service-terms
- https://open-meteo.com/en/terms
