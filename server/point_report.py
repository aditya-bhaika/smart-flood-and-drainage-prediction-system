"""Rain alert for any point on the map.

Levels use the India Meteorological Department's 24-hour rainfall classes
(moderate from 15.6 mm, heavy from 64.5 mm, very heavy from 115.6 mm).
This is a rain-only estimate: it knows nothing about drains, terrain or rivers.
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

from adapters import imd, metar, openmeteo, sachet

# (level, 24-hour mm, title, advice) — highest first
LEVELS = [
    ("severe", 115.6, "Severe alert: very heavy rain", "Flooding is likely in low areas. Avoid travel near rivers, drains and underpasses."),
    ("warning", 64.5, "Warning: heavy rain", "Waterlogging is possible. Check drains and avoid low-lying roads."),
    ("watch", 15.6, "Watch: moderate rain", "No immediate danger. Keep an eye on updates."),
]


def alert_for(past_mm: float, next_mm: float) -> dict:
    worst = max(past_mm, next_mm)
    when = "expected in the next 24 hours" if next_mm >= past_mm else "recorded in the past 24 hours"
    for level, threshold, title, advice in LEVELS:
        if worst >= threshold:
            return {"level": level, "title": title, "message": f"{worst:.1f} mm of rain {when}. {advice}"}
    return {"level": "none", "title": "No alert",
            "message": f"{past_mm:.1f} mm in the past 24 hours and {next_mm:.1f} mm expected in the next 24."}


IMD_SOURCE = "India Meteorological Department"
MODEL_SOURCE = "Open-Meteo model estimate"


def last_12_months(latitude: float, longitude: float):
    """(monthly totals for the last 12 full months, source). IMD inside India, else the weather model.
    The list is empty if this slower request fails."""
    start, yesterday = imd.year_range()
    end = date.today().replace(day=1) - timedelta(days=1)
    months = {}
    for day, mm in imd.daily_rain(latitude, longitude, start, yesterday).items():
        if day <= end:
            key = day.isoformat()[:7]
            months[key] = months.get(key, 0) + mm
    if months:
        return [{"month": m, "rain_mm": round(mm, 1)} for m, mm in sorted(months.items())], IMD_SOURCE
    try:
        return openmeteo.fetch_monthly_rain(latitude, longitude, start.isoformat(), end.isoformat()), MODEL_SOURCE
    except (OSError, ValueError, KeyError) as e:
        print(f"Rainfall history failed: {type(e).__name__}: {e}")
        return [], MODEL_SOURCE


def build(latitude: float, longitude: float) -> dict:
    # ask all four sources at once: the wait is then only as long as the slowest
    with ThreadPoolExecutor(4) as pool:
        jobs = [pool.submit(f, latitude, longitude) for f in
                (openmeteo.fetch_point, metar.observed, last_12_months, sachet.warnings)]
    weather, measured, (monthly, monthly_source), official = [job.result() for job in jobs]
    if measured:
        weather.update({k: measured[k] for k in ("temperature_c", "humidity_pct", "wind_kmh")})
        conditions = f"Measured at {measured['station']}, {measured['distance_km']} km away, {measured['time']}"
    else:
        conditions = "Model estimate: no recent airport report within 60 km"
    past_mm = round(sum(h["rain_mm"] for h in weather["past"]), 1)
    next_mm = round(sum(h["rain_mm"] for h in weather["next"]), 1)

    return {"latitude": latitude, "longitude": longitude, "alert": alert_for(past_mm, next_mm),
            "past_24h_mm": past_mm, "next_24h_mm": next_mm, "monthly": monthly, "monthly_source": monthly_source,
            "conditions_source": conditions, "official": official, **weather}
