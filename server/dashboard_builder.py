"""Builds the dashboard payload (docs/DATA_CONTRACT.md) for any point.
Inside India, past days and months come from IMD. Today, the last 24 hours and the forecast
come from Open-Meteo, because IMD's open data is daily and ends yesterday."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

import point_report
from adapters import imd, openmeteo, sachet

RISK = {"none": "Low", "watch": "Moderate", "warning": "High", "severe": "Severe"}
SEVERITY = {"watch": "warning", "warning": "warning", "severe": "critical"}
OFFICIAL_SEVERITY = {"red": "critical", "orange": "warning", "yellow": "warning"}
OFFICIAL_RISK = {"red": "Severe", "orange": "High", "yellow": "Moderate"}
ORDER = ["Low", "Moderate", "High", "Severe"]


def _series(labels, rain):
    rain = [round(x, 1) for x in rain]
    total, running = 0, []
    for x in rain:
        total += x
        running.append(round(total, 1))
    return {"labels": labels, "rainfallMm": rain, "totalMm": running}


def build(latitude: float, longitude: float) -> dict:
    with ThreadPoolExecutor(3) as pool:  # fetch from all sources at once
        jobs = [pool.submit(f, latitude, longitude) for f in
                (openmeteo.fetch_timeline, point_report.last_12_months, sachet.warnings)]
    weather, (monthly, monthly_source), official = [job.result() for job in jobs]
    now = weather["now"]  # "YYYY-MM-DDTHH:MM", local to the point
    # each hourly value is the rain that fell in the hour ending at its time
    past = [h for h in weather["hours"] if h["time"] <= now]
    ahead = [h for h in weather["hours"] if h["time"] > now]

    today = date.fromisoformat(now[:10])
    daily = {}
    for h in past:
        day = (datetime.fromisoformat(h["time"]) - timedelta(hours=1)).date()
        daily[day] = daily.get(day, 0) + h["rain_mm"]
    days = [today - timedelta(days=n) for n in range(29, -1, -1)]
    rain = [daily.get(d, 0) for d in days]
    history_source, history_days = point_report.MODEL_SOURCE, days
    imd_rain = imd.daily_rain(latitude, longitude, today - timedelta(days=31), today - timedelta(days=1))
    if imd_rain:
        history_source = point_report.IMD_SOURCE
        history_days = sorted(imd_rain)[-30:]
        rain = [imd_rain[d] for d in history_days]

    last24 = past[-24:]
    pairs = [last24[i:i + 2] for i in range(0, len(last24), 2)]
    past_mm = round(sum(h["rain_mm"] for h in last24), 1)
    next_mm = round(sum(h["rain_mm"] for h in ahead[:24]), 1)
    alert = point_report.alert_for(past_mm, next_mm)
    # an official flood or rain warning can only raise the risk shown, never lower it
    risk = max([RISK[alert["level"]]] + [OFFICIAL_RISK.get(w["color"], "Low") for w in official["alerts"] if w["flood"]],
               key=ORDER.index)
    alerts = [{"id": f"ndma-{w['id']}", "severity": OFFICIAL_SEVERITY.get(w["color"], "info"),
               "title": f"Official warning: {w['event']}", "description": w["message"],
               "time": f"{w['issuer']} · valid until {datetime.fromisoformat(w['ends']):%d %b, %H:%M} IST"}
              for w in official["alerts"]]
    if alert["level"] != "none":
        alerts.append({"id": f"rain-{alert['level']}-{latitude:.3f},{longitude:.3f}", "severity": SEVERITY[alert["level"]],
                       "title": f"Rain estimate · {alert['title']}", "description": alert["message"],
                       "time": "Estimated from the forecast, not an official warning"})
    if official["status"] in ("unavailable", "partial"):
        alerts.append({"id": "ndma-unavailable", "severity": "info", "title": "Official warnings could not be fully checked",
                       "description": "Check sachet.ndma.gov.in directly.", "time": "just now"})

    return {
        "observedAt": datetime.now(timezone.utc).isoformat(),
        "rainfallTodayMm": round(daily.get(today, 0), 1),
        "past24hMm": past_mm,
        "next24hMm": next_mm,
        "floodRisk": risk,
        "officialStatus": official["status"],
        "sources": {"24h": point_report.MODEL_SOURCE, "7d": history_source, "30d": history_source, "12m": monthly_source},
        "observations": {
            "12m": _series([date.fromisoformat(m["month"] + "-01").strftime("%b %y") for m in monthly],
                           [m["rain_mm"] for m in monthly]),
            "24h": _series([p[0]["time"][11:13] for p in pairs], [sum(h["rain_mm"] for h in p) for p in pairs]),
            "7d": _series([d.strftime("%a") for d in history_days[-7:]], rain[-7:]),
            "30d": _series([f"{d.day} {d:%b}" for d in history_days], rain),
        },
        "forecast": {"hourly": [{"label": h["time"][11:16], "rainfallMm": round(h["rain_mm"], 1),
                                 "probabilityPct": h["probability_pct"] or 0} for h in ahead[:6]]},
        "alerts": alerts,
    }
