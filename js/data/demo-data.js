/* Sample readings. Same shape as the real API (see schema.js). Safe to delete once live. */
Current.DEMO_DATA = {
    observedAt: new Date().toISOString(),
    sourceMode: "demo",
    locationId: "station-01",
    rainfallTodayMm: 18.6,
    drainageCapacityPct: 82,
    waterLevelM: 0.42,
    floodRisk: "Low",
    trends: {rainfallVsAvgPct: 12, drainageDeltaPct: 4},
    observations: {
        "24h": {
            labels: ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"],
            rainfallMm: [0.2, 0, 0, 0.4, 1.2, 3.8, 2.4, 0.8, 4.6, 2.1, 2.7, 0.4],
            drainageLs: [16, 15, 14, 14, 17, 24, 28, 27, 35, 38, 31, 25]
        },
        "7d": {
            labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
            rainfallMm: [8, 14, 5, 22, 18.6, 11, 16],
            drainageLs: [22, 26, 19, 34, 31, 24, 28]
        },
        "30d": {
            labels: ["1–5", "6–10", "11–15", "16–20", "21–25", "26–30"],
            rainfallMm: [42, 58, 35, 76, 51, 63],
            drainageLs: [24, 32, 21, 37, 29, 34]
        }
    },
    drainage: {
        segments: [
            {name: "Main channel · North", loadPct: 42},
            {name: "Culvert B-12", loadPct: 68},
            {name: "Storm drain · Riverside Rd", loadPct: 31},
            {name: "Retention basin", loadPct: 87}
        ]
    },
    forecast: {
        summary: "Light to moderate rain expected over the next 3 hours, easing off afterwards. Drainage can handle the forecast load.",
        hourly: [
            {label: "+1h", rainfallMm: 1.2, probabilityPct: 55},
            {label: "+2h", rainfallMm: 3.4, probabilityPct: 80},
            {label: "+3h", rainfallMm: 4.1, probabilityPct: 85},
            {label: "+4h", rainfallMm: 2.0, probabilityPct: 60},
            {label: "+5h", rainfallMm: 0.6, probabilityPct: 35},
            {label: "+6h", rainfallMm: 0.1, probabilityPct: 15}
        ]
    },
    alerts: [
        {id: "rainfall-watch", severity: "warning", title: "Rainfall watch", description: "Moderate rainfall expected in the next 3 hours.", time: "12 minutes ago"},
        {id: "basin-level", severity: "critical", title: "Retention basin filling", description: "Basin load is at 87%. Check the outlet valve before the next rain band arrives.", time: "25 minutes ago"},
        {id: "drainage-normal", severity: "info", title: "Drainage flow normal", description: "Outflow is within the expected operating range.", time: "38 minutes ago"}
    ]
};
