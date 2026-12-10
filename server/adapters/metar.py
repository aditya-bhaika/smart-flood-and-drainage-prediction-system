"""Measured current conditions from the nearest airport weather report (METAR).
In India these are issued by IMD's aviation met offices. Served by aviationweather.gov, no key."""
import json
import math
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cache import cached

URL = "https://aviationweather.gov/api/data/metar"
MAX_KM, MAX_AGE_S = 60, 2 * 3600
IST = timezone(timedelta(hours=5, minutes=30))


def _km(lat1, lon1, lat2, lon2):
    return 111.2 * math.hypot(lat2 - lat1, (lon2 - lon1) * math.cos(math.radians(lat1)))


def _humidity(temp, dewpoint):
    saturation = lambda t: math.exp(17.625 * t / (243.04 + t))
    return round(100 * saturation(dewpoint) / saturation(temp))


@cached(600)
def observed(latitude: float, longitude: float):
    """Latest believable report within 60 km and 2 hours, or None."""
    # API-INTEGRATION [METAR]
    box = f"{latitude - .7:.2f},{longitude - .7:.2f},{latitude + .7:.2f},{longitude + .7:.2f}"
    try:
        url = f"{URL}?{urlencode({'format': 'json', 'hours': 3, 'bbox': box})}"
        with urlopen(Request(url, headers={"User-Agent": "weather-dashboard"}), timeout=5) as response:
            text = response.read().decode()
        reports = json.loads(text) if text.strip() else []
        usable = []
        for r in reports:
            temp, dew, age = r.get("temp"), r.get("dewp"), time.time() - r.get("obsTime", 0)
            distance = _km(latitude, longitude, r["lat"], r["lon"])
            # discard missing or impossible values
            if temp is None or dew is None or not (-60 <= temp <= 60) or dew > temp + 1:
                continue
            if distance <= MAX_KM and age <= MAX_AGE_S:
                usable.append((distance, -r["obsTime"], r))
        if not usable:
            return None
        distance, _, r = min(usable, key=lambda u: u[:2])
        wind = r.get("wspd")
        return {
            "temperature_c": r["temp"],
            "humidity_pct": min(100, _humidity(r["temp"], r["dewp"])),
            "wind_kmh": round(wind * 1.852, 1) if isinstance(wind, (int, float)) else None,  # reported in knots
            "station": (r.get("name") or r.get("icaoId", "airport")).split(",")[0],
            "distance_km": round(distance),
            "time": datetime.fromtimestamp(r["obsTime"], IST).strftime("%H:%M IST"),
        }
    except (OSError, ValueError, KeyError, TypeError) as e:
        print(f"Airport report unavailable: {type(e).__name__}: {e}", flush=True)
        return None
