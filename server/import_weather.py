"""Fill the database with past weather and rainfall for a station's area (from Open-Meteo).

    python3 server/import_weather.py station-01 --place "Pune"
    python3 server/import_weather.py station-01 --lat 18.52 --lon 73.86 --years 10

After the first run the saved coordinates are reused: python3 server/import_weather.py station-01
Re-running is safe: existing hours are overwritten, not duplicated.
"""
import argparse
import os
import sys
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(__file__))
import settings  # noqa: E402,F401
import store  # noqa: E402
from adapters import openmeteo  # noqa: E402


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("station", help="station-01, station-02 or station-03")
    parser.add_argument("--place", help="city or town name")
    parser.add_argument("--lat", type=float)
    parser.add_argument("--lon", type=float)
    parser.add_argument("--years", type=int, default=5)
    args = parser.parse_args()

    store.init_db()
    location = store.location(args.station)
    if not location:
        parser.error(f"unknown station {args.station}")
    if not 1 <= args.years <= 50:
        parser.error("--years must be between 1 and 50")
    if (args.lat is None) != (args.lon is None):
        parser.error("give --lat and --lon together")

    place_name = None
    if args.place:
        matches = openmeteo.find_place(args.place)
        if not matches:
            parser.error(f'no place found called "{args.place}"')
        best = matches[0]
        args.lat, args.lon = best["latitude"], best["longitude"]
        place_name = ", ".join(x for x in (best.get("name"), best.get("admin1"), best.get("country")) if x)
    if args.lat is not None:
        if not (-90 <= args.lat <= 90 and -180 <= args.lon <= 180):
            parser.error("coordinates out of range")
        store.set_coordinates(args.station, args.lat, args.lon, place_name)
        location = store.location(args.station)
    if location["latitude"] is None:
        parser.error("this station has no coordinates yet: add --place or --lat/--lon")

    label = location["place_name"] or "the saved point"
    print(f"{location['name']}: {label} ({location['latitude']:.4f}, {location['longitude']:.4f})")
    end = date.today() - timedelta(days=6)  # the archive runs a few days behind
    first = end - timedelta(days=365 * args.years)
    total, start = 0, first
    while start <= end:  # one year per request
        stop = min(start + timedelta(days=364), end)
        rows = openmeteo.fetch_history(location, start.isoformat(), stop.isoformat())
        store.save_weather(rows)
        total += len(rows)
        print(f"  {start} to {stop}: {len(rows)} hours")
        start = stop + timedelta(days=1)
    print(f"Done: {total} hourly records saved. Weather data by Open-Meteo.com (CC BY 4.0).")


if __name__ == "__main__":
    try:
        main()
    except OSError as e:
        raise SystemExit(f"Could not reach the weather service: {e}")
