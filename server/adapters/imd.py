"""India Meteorological Department daily gridded rainfall (real-time product, no key).

One file per day: 129 x 135 little-endian floats on a 0.25° grid (about 25 km),
latitude 6.5-38.5 N, longitude 66.5-100 E, -999 outside India.
A day's value is the rain in the 24 hours ending 08:30 IST that morning.
Files are cached in data/imd/, so only the first run downloads a year of them.
Credit: India Meteorological Department, Pune (imdpune.gov.in).
"""
import array
import functools
import os
import ssl
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from urllib.parse import urlencode
from urllib.request import urlopen

URL = "https://www.imdpune.gov.in/cmpg/Realtimedata/Rainfall/rain.php"
CACHE = os.path.join(os.path.dirname(__file__), "..", "..", "data", "imd")
ROWS, COLS, STEP, LAT0, LON0 = 129, 135, 0.25, 6.5, 66.5
SIZE = ROWS * COLS * 4
_missing = {}  # day -> when it was last found unavailable


@functools.lru_cache(maxsize=None)
def tls():
    """Normal certificate checking. On macOS also load the system's trusted roots,
    because Python's own list can lack the one IMD's certificate uses (GlobalSign R46)."""
    context = ssl.create_default_context()
    if sys.platform == "darwin":
        roots = subprocess.run(["security", "find-certificate", "-a", "-p",
                                "/System/Library/Keychains/SystemRootCertificates.keychain"],
                               capture_output=True, text=True).stdout
        if roots:
            context.load_verify_locations(cadata=roots)
    return context


def in_grid(latitude: float, longitude: float) -> bool:
    return LAT0 <= latitude <= LAT0 + STEP * (ROWS - 1) and LON0 <= longitude <= LON0 + STEP * (COLS - 1)


def _day_file(day: date):
    """Path of the cached grid for a day, downloading it if needed. None if unavailable."""
    path = os.path.join(CACHE, f"{day.isoformat()}.grd")
    if os.path.isfile(path):
        # IMD can revise the latest days, so refresh those twice a day
        if (date.today() - day).days > 7 or time.time() - os.path.getmtime(path) < 12 * 3600:
            return path
    if time.time() - _missing.get(day, 0) < 1800:  # don't ask again for half an hour
        return path if os.path.isfile(path) else None
    try:
        with urlopen(URL, data=urlencode({"rain": day.strftime("%d%m%Y")}).encode(), timeout=30, context=tls()) as response:
            raw = response.read(SIZE + 1)
    except OSError:
        raw = b""
    if len(raw) != SIZE:  # failed, or not published yet
        _missing[day] = time.time()
        return path if os.path.isfile(path) else None
    os.makedirs(CACHE, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=CACHE, delete=False) as f:
        f.write(raw)
    os.replace(f.name, path)
    return path


def _value(path: str, index: int) -> float:
    with open(path, "rb") as f:
        f.seek(index * 4)
        values = array.array("f", f.read(4))
    if sys.byteorder == "big":
        values.byteswap()
    value = values[0]
    # cleaning: -999 marks "no data"; also drop anything impossible (world record is about 1,825 mm a day)
    return value if 0 <= value <= 1850 else -999.0


def _cell(path: str, latitude: float, longitude: float):
    """Index of the nearest land cell (coastal points may round into the sea), or None."""
    row, col = round((latitude - LAT0) / STEP), round((longitude - LON0) / STEP)
    near = [(r, c) for r in (row - 1, row, row + 1) for c in (col - 1, col, col + 1) if 0 <= r < ROWS and 0 <= c < COLS]
    near.sort(key=lambda p: (LAT0 + p[0] * STEP - latitude) ** 2 + (LON0 + p[1] * STEP - longitude) ** 2)
    return next((r * COLS + c for r, c in near if _value(path, r * COLS + c) > -90), None)


def daily_rain(latitude: float, longitude: float, start: date, end: date) -> dict:
    """{date: mm} for the days IMD has published. Empty if the point is outside India."""
    # API-INTEGRATION [IMD-RAINFALL]
    if not in_grid(latitude, longitude):
        return {}
    days = [start + timedelta(days=n) for n in range((end - start).days + 1)]
    if not days:
        return {}
    newest = _day_file(days[-1]) or _day_file(days[-1] - timedelta(days=2))
    index = _cell(newest, latitude, longitude) if newest else None
    if index is None:
        return {}
    with ThreadPoolExecutor(8) as pool:
        files = list(pool.map(_day_file, days))
    rain = {}
    for day, path in zip(days, files):
        if path:
            value = _value(path, index)
            if value > -90:
                rain[day] = round(value, 1)
    return rain


def year_range():
    """First day of the 12th full month ago, up to yesterday."""
    today = date.today()
    end_of_last_month = today.replace(day=1) - timedelta(days=1)
    start = date(end_of_last_month.year - (end_of_last_month.month < 12), end_of_last_month.month % 12 + 1, 1)
    return start, today - timedelta(days=1)
