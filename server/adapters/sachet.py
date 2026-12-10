"""Official disaster warnings from NDMA's SACHET system (sachet.ndma.gov.in), which
carries alerts issued by IMD, the Central Water Commission and state authorities.
A warning applies to a point only if the point is inside the area outline published with it."""
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen

from adapters import imd

BASE = "https://sachet.ndma.gov.in/cap_public_website"
IST = timezone(timedelta(hours=5, minutes=30))
FLOOD_WORDS = re.compile(r"flood|rain|cloud ?burst|cyclone|dam |inundat|water ?logging", re.I)
_list = {"at": 0, "alerts": []}
_outlines = {}


def _read(url: str) -> str:
    with urlopen(Request(url, headers={"User-Agent": "weather-dashboard"}), timeout=30, context=imd.tls()) as response:
        return response.read(20_000_000).decode("utf-8", "replace")


def _when(text: str) -> datetime:
    """'Thu Dec 10 10:56:00 IST 2026'"""
    return datetime.strptime(text.replace("IST ", ""), "%a %b %d %H:%M:%S %Y").replace(tzinfo=IST)


def _current() -> list:
    if time.time() - _list["at"] > 300:  # re-read at most every 5 minutes
        _list["alerts"] = json.loads(_read(f"{BASE}/FetchAllAlertDetails"))
        _list["at"] = time.time()
    return _list["alerts"]


def _outline(identifier: str) -> list:
    """[[(lat, lon), ...], ...] — one list per polygon."""
    if identifier not in _outlines:
        xml = _read(f"{BASE}/FetchPolygonXMLFile?identifier={identifier}")
        shapes = [[tuple(map(float, pair.split(",")[:2])) for pair in text.split()]
                  for text in re.findall(r"<(?:cap:)?polygon>([^<]+)<", xml)]
        if not shapes:
            raise ValueError("alert has no outline")
        _outlines[identifier] = shapes
    return _outlines[identifier]


def inside(latitude: float, longitude: float, shape: list) -> bool:
    """Ray casting: count how many edges a line heading east from the point crosses."""
    hit = False
    for (lat1, lon1), (lat2, lon2) in zip(shape, shape[1:] + shape[:1]):
        if (lat1 > latitude) != (lat2 > latitude):
            if longitude < lon1 + (latitude - lat1) / (lat2 - lat1) * (lon2 - lon1):
                hit = not hit
    return hit


def warnings(latitude: float, longitude: float) -> dict:
    """{status, alerts}. status: "ok", "partial" (some areas unreadable),
    "unavailable" (feed down) or "outside" (not in India). Only "ok" with no alerts means all clear."""
    # API-INTEGRATION [NDMA-SACHET]
    if not imd.in_grid(latitude, longitude):
        return {"status": "outside", "alerts": []}
    try:
        now = datetime.now(IST)
        active = [a for a in _current()
                  if str(a.get("identifier", "")).isdigit() and _when(a["effective_end_time"]) > now]
    except (OSError, ValueError, KeyError, TypeError) as e:
        print(f"Official warnings unavailable: {type(e).__name__}: {e}", flush=True)
        return {"status": "unavailable", "alerts": []}

    def check(a):
        try:
            return a, any(inside(latitude, longitude, s) for s in _outline(str(a["identifier"]))), True
        except (OSError, ValueError) as e:
            print(f"Warning area unreadable: {type(e).__name__}: {e}", flush=True)
            return a, False, False

    with ThreadPoolExecutor(6) as pool:
        results = list(pool.map(check, active))
    found = [{
        "id": str(a["identifier"]),
        "event": a.get("disaster_type") or "Warning",
        "color": str(a.get("severity_color", "")).lower(),
        "level": str(a.get("severity", "")).title(),
        "area": a.get("area_description", ""),
        "message": a.get("warning_message", ""),
        "issuer": a.get("alert_source", "NDMA"),
        "ends": _when(a["effective_end_time"]).isoformat(),
        "link": f"{BASE}/FetchXMLFile?identifier={a['identifier']}",
        "flood": bool(FLOOD_WORDS.search(f"{a.get('disaster_type', '')} ")),
    } for a, match, _ in results if match]
    order = {"red": 0, "orange": 1, "yellow": 2}
    found.sort(key=lambda w: (not w["flood"], order.get(w["color"], 3)))
    return {"status": "ok" if all(ok for _, _, ok in results) else "partial", "alerts": found}
