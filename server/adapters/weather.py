"""Weather-provider adapter (Google Weather API or any other).

TODO: implement once an API key exists. Keep the key in server/.env (WEATHER_API_KEY),
never in the browser. Whatever the provider returns, convert it to the same internal
reading format used by esp32.normalize():

    {"location_id", "ts", "rain_mm", "water_level_m": None, "flow_ls": None, "source": "weather"}

Two jobs:
  fetch_history(location_id, start, end) -> list[reading]   # backfill the history DB
  fetch_forecast(location_id)            -> list[reading]   # drives "rainfall expected" alerts
"""
import os

API_KEY = os.environ.get("WEATHER_API_KEY")


def fetch_history(location_id, start, end):
    raise NotImplementedError("Weather history adapter not implemented yet")


def fetch_forecast(location_id):
    raise NotImplementedError("Weather forecast adapter not implemented yet")
