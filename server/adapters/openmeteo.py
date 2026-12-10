"""Open-Meteo adapter: place search and hourly weather history. No API key.
Free tier is non-commercial; data is CC BY 4.0 (credit it)."""
import json
import time
from urllib.parse import urlencode
from urllib.request import urlopen

from cache import cached

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
FIELDS = {"rain_mm": "precipitation", "temperature_c": "temperature_2m",
          "humidity_pct": "relative_humidity_2m", "wind_kmh": "wind_speed_10m"}


def _get(url: str, params: dict) -> dict:
    """One retry: the free service sometimes fails for a moment."""
    full = f"{url}?{urlencode(params)}"
    try:
        with urlopen(full, timeout=20) as response:
            return json.load(response)
    except OSError:
        time.sleep(1)
        with urlopen(full, timeout=60) as response:
            return json.load(response)


def find_place(name: str) -> list:
    """Best matches first: {name, admin1, country, latitude, longitude}."""
    return _get(GEOCODE_URL, {"name": name, "count": 5}).get("results", [])


def fetch_history(location: dict, start: str, end: str) -> list:
    """Hourly rows between two YYYY-MM-DD dates, ready for store.save_weather()."""
    # API-INTEGRATION [OPENMETEO-HISTORY]
    hourly = _get(ARCHIVE_URL, {
        "latitude": location["latitude"], "longitude": location["longitude"],
        "start_date": start, "end_date": end, "hourly": ",".join(FIELDS.values()), "timezone": "UTC",
    })["hourly"]
    rows = []
    for i, time in enumerate(hourly["time"]):
        row = {key: hourly[field][i] for key, field in FIELDS.items()}
        if row["rain_mm"] is None:  # not yet available
            continue
        rows.append({"location_id": location["id"], "ts": f"{time}:00+00:00", "source": "openmeteo", **row})
    return rows


@cached(600)
def fetch_point(latitude: float, longitude: float) -> dict:
    """Weather now, plus hourly rain for the past 24 and next 24 hours (times are local to the point)."""
    # API-INTEGRATION [OPENMETEO-POINT]
    data = _get(FORECAST_URL, {
        "latitude": latitude, "longitude": longitude, "timezone": "auto",
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m",
        "hourly": "precipitation,precipitation_probability", "past_hours": 24, "forecast_hours": 24,
    })
    hourly, now = data["hourly"], data["current"]
    hours = [{"time": t, "rain_mm": rain or 0, "probability_pct": chance}
             for t, rain, chance in zip(hourly["time"], hourly["precipitation"], hourly["precipitation_probability"])]
    return {"temperature_c": now.get("temperature_2m"), "humidity_pct": now.get("relative_humidity_2m"),
            "wind_kmh": now.get("wind_speed_10m"), "past": hours[:24], "next": hours[24:]}


@cached(600)
def fetch_timeline(latitude: float, longitude: float) -> dict:
    """Hourly rain from 29 days ago to tomorrow, plus the current local time at the point."""
    # API-INTEGRATION [OPENMETEO-TIMELINE]
    data = _get(FORECAST_URL, {
        "latitude": latitude, "longitude": longitude, "timezone": "auto", "current": "precipitation",
        "hourly": "precipitation,precipitation_probability", "past_days": 30, "forecast_days": 3,
    })
    hourly = data["hourly"]
    return {"now": data["current"]["time"], "hours": [
        {"time": t, "rain_mm": rain or 0, "probability_pct": chance}
        for t, rain, chance in zip(hourly["time"], hourly["precipitation"], hourly["precipitation_probability"])]}


@cached(6 * 3600)
def fetch_monthly_rain(latitude: float, longitude: float, start: str, end: str) -> list:
    """[{month: "YYYY-MM", rain_mm}] between two YYYY-MM-DD dates."""
    daily = _get(ARCHIVE_URL, {"latitude": latitude, "longitude": longitude, "timezone": "auto",
                               "start_date": start, "end_date": end, "daily": "precipitation_sum"})["daily"]
    months = {}
    for day, rain in zip(daily["time"], daily["precipitation_sum"]):
        if rain is not None:
            months[day[:7]] = months.get(day[:7], 0) + rain
    return [{"month": m, "rain_mm": round(total, 1)} for m, total in months.items()]


def fetch_forecast(location: dict) -> list:
    """Returns dicts ready for store.save_forecasts(), source="openmeteo"."""
    # API-INTEGRATION [OPENMETEO-FORECAST]
    raise NotImplementedError("Open-Meteo forecast not integrated yet")
