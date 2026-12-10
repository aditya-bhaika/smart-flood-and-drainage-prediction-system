"""Google Weather API adapter: live forecast ONLY.

Google's terms bar ML training with this data and limit caching (docs/ML_WEATHER_PLAN.md), so it is
shown live and never written to the history. History comes from adapters/openmeteo.py.
Keep the key in server/.env (GOOGLE_WEATHER_API_KEY), never in the browser.
"""
import json
import os
from urllib.parse import urlencode
from urllib.request import urlopen

FORECAST_URL = "https://weather.googleapis.com/v1/forecast/hours:lookup"


def configured() -> bool:
    return bool(os.environ.get("GOOGLE_WEATHER_API_KEY"))


def fetch_current(location: dict) -> dict:
    """location: a row from store.locations(). Returns the provider's current conditions."""
    # API-INTEGRATION [GOOGLE-CURRENT]
    raise NotImplementedError("Google current conditions not integrated yet")


def fetch_forecast(location: dict, hours: int = 6) -> list:
    """Next hours: {time (ISO), rain_mm, probability_pct}."""
    # API-INTEGRATION [GOOGLE-FORECAST]
    query = urlencode({"key": os.environ["GOOGLE_WEATHER_API_KEY"], "hours": hours,
                       "location.latitude": location["latitude"], "location.longitude": location["longitude"]})
    with urlopen(f"{FORECAST_URL}?{query}", timeout=15) as response:
        data = json.load(response)
    result = []
    for hour in data.get("forecastHours", []):
        rain = hour.get("precipitation", {})
        result.append({"time": hour["interval"]["startTime"],
                       "rain_mm": rain.get("qpf", {}).get("quantity", 0),
                       "probability_pct": rain.get("probability", {}).get("percent", 0)})
    return result
