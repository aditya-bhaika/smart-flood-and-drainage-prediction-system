"""Google Weather API adapter: live display and forecast ONLY.

Google's terms bar ML training with this data and limit caching (docs/ML_WEATHER_PLAN.md),
so set expires_at on everything saved. Training history comes from adapters/openmeteo.py.
Keep the key in server/.env (GOOGLE_WEATHER_API_KEY), never in the browser.
"""
import os

API_KEY = os.environ.get("GOOGLE_WEATHER_API_KEY")


def fetch_current(location: dict) -> dict:
    """location: a row from store.locations(). Returns the provider's current conditions."""
    # API-INTEGRATION [GOOGLE-CURRENT]
    raise NotImplementedError("Google current conditions not integrated yet")


def fetch_forecast(location: dict) -> list:
    """Returns dicts ready for store.save_forecasts(), source="google"."""
    # API-INTEGRATION [GOOGLE-FORECAST]
    raise NotImplementedError("Google forecast not integrated yet")
