"""Open-Meteo adapter: training history. Free tier is non-commercial; credit it (CC BY 4.0)."""


def fetch_history(location: dict, start: str, end: str) -> list:
    """Returns readings for store.add_reading(): {location_id, ts (UTC ISO), rain_mm,
    water_level_m: None, flow_ls: None, source: "openmeteo"}. Check for existing rows before re-importing."""
    # API-INTEGRATION [OPENMETEO-HISTORY]
    raise NotImplementedError("Open-Meteo history not integrated yet")


def fetch_forecast(location: dict) -> list:
    """Returns dicts ready for store.save_forecasts(), source="openmeteo"."""
    # API-INTEGRATION [OPENMETEO-FORECAST]
    raise NotImplementedError("Open-Meteo forecast not integrated yet")
