/* Sample readings for each station. Same shape as the real API (see schema.js). Safe to delete once live. */
Current.DEMO_STATIONS = {
    "station-01": {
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
                {name: "Main channel · North", loadPct: 42, flowLs: 18.4, valve: "Open (100%)", sensor: "Nominal"},
                {name: "Culvert B-12", loadPct: 68, flowLs: 24.9, valve: "Open (100%)", sensor: "Nominal"},
                {name: "Storm drain · Riverside Rd", loadPct: 31, flowLs: 11.2, valve: "Auto-modulated", sensor: "Nominal"},
                {name: "Retention basin", loadPct: 87, flowLs: 32.6, valve: "Outlet throttled", sensor: "Watch"}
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
    },
    "station-02": {
        observedAt: new Date().toISOString(),
        sourceMode: "demo",
        locationId: "station-02",
        rainfallTodayMm: 34.8,
        drainageCapacityPct: 56,
        waterLevelM: 0.88,
        floodRisk: "Moderate",
        trends: {rainfallVsAvgPct: 46, drainageDeltaPct: -9},
        observations: {
            "24h": {
                labels: ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"],
                rainfallMm: [0.6, 1.1, 0.8, 2.4, 4.9, 6.2, 5.1, 3.8, 4.4, 2.9, 1.7, 0.9],
                drainageLs: [21, 23, 22, 28, 36, 44, 47, 45, 48, 42, 36, 33]
            },
            "7d": {
                labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                rainfallMm: [14, 21, 18, 29, 34.8, 24, 19],
                drainageLs: [28, 33, 30, 41, 46, 38, 31]
            },
            "30d": {
                labels: ["1–5", "6–10", "11–15", "16–20", "21–25", "26–30"],
                rainfallMm: [64, 82, 54, 96, 78, 88],
                drainageLs: [34, 42, 31, 49, 40, 44]
            }
        },
        drainage: {
            segments: [
                {name: "Riverside Interceptor", loadPct: 74, flowLs: 38.2, valve: "Open (100%)", sensor: "Nominal"},
                {name: "Tidal Flap Gate R-4", loadPct: 81, flowLs: 41.5, valve: "Backflow check", sensor: "Watch"},
                {name: "Lower Pier Sump", loadPct: 62, flowLs: 27.4, valve: "Pump #1 active", sensor: "Nominal"},
                {name: "East Spillway", loadPct: 48, flowLs: 19.8, valve: "Open (100%)", sensor: "Nominal"}
            ]
        },
        forecast: {
            summary: "Steady showers continuing through +3h with brief heavier bursts along the riverfront. Keep tidal flap gates monitored.",
            hourly: [
                {label: "+1h", rainfallMm: 4.6, probabilityPct: 85},
                {label: "+2h", rainfallMm: 5.8, probabilityPct: 90},
                {label: "+3h", rainfallMm: 3.9, probabilityPct: 75},
                {label: "+4h", rainfallMm: 2.2, probabilityPct: 55},
                {label: "+5h", rainfallMm: 1.4, probabilityPct: 40},
                {label: "+6h", rainfallMm: 0.8, probabilityPct: 25}
            ]
        },
        alerts: [
            {id: "riverside-surge", severity: "warning", title: "Elevated channel level", description: "Water level reached 0.88 m (59% of channel depth) as runoff peaks.", time: "7 minutes ago"},
            {id: "flap-gate-load", severity: "warning", title: "Tidal flap gate R-4 under load", description: "Gate utilization at 81% due to high river stage.", time: "19 minutes ago"},
            {id: "pump-engaged", severity: "info", title: "Auxiliary sump pump active", description: "Lower Pier Sump pump #1 engaged automatically.", time: "34 minutes ago"}
        ]
    },
    "station-03": {
        observedAt: new Date().toISOString(),
        sourceMode: "demo",
        locationId: "station-03",
        rainfallTodayMm: 51.4,
        drainageCapacityPct: 31,
        waterLevelM: 1.21,
        floodRisk: "High",
        trends: {rainfallVsAvgPct: 84, drainageDeltaPct: -18},
        observations: {
            "24h": {
                labels: ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"],
                rainfallMm: [1.4, 2.2, 3.6, 5.1, 6.8, 8.4, 7.2, 5.9, 4.7, 3.1, 1.9, 1.1],
                drainageLs: [28, 32, 39, 46, 52, 56, 55, 53, 49, 44, 39, 36]
            },
            "7d": {
                labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                rainfallMm: [22, 34, 28, 45, 51.4, 39, 31],
                drainageLs: [35, 44, 39, 51, 56, 48, 42]
            },
            "30d": {
                labels: ["1–5", "6–10", "11–15", "16–20", "21–25", "26–30"],
                rainfallMm: [88, 112, 74, 134, 98, 121],
                drainageLs: [42, 51, 38, 57, 46, 53]
            }
        },
        drainage: {
            segments: [
                {name: "Central Trunk A-01", loadPct: 91, flowLs: 54.2, valve: "Bypass open", sensor: "Alert"},
                {name: "Market Sq Underpass", loadPct: 84, flowLs: 46.8, valve: "Pump #1 & #2", sensor: "Watch"},
                {name: "Civic Plaza Drain", loadPct: 69, flowLs: 31.0, valve: "Open (100%)", sensor: "Nominal"},
                {name: "South Overflow Weir", loadPct: 78, flowLs: 42.1, valve: "Weir cresting", sensor: "Watch"}
            ]
        },
        forecast: {
            summary: "Heavy rain band passing through the central basin over the next 2 hours. Prepare response crews for underpass ponding.",
            hourly: [
                {label: "+1h", rainfallMm: 7.4, probabilityPct: 95},
                {label: "+2h", rainfallMm: 6.2, probabilityPct: 90},
                {label: "+3h", rainfallMm: 3.1, probabilityPct: 70},
                {label: "+4h", rainfallMm: 1.8, probabilityPct: 45},
                {label: "+5h", rainfallMm: 0.7, probabilityPct: 30},
                {label: "+6h", rainfallMm: 0.3, probabilityPct: 20}
            ]
        },
        alerts: [
            {id: "central-trunk-critical", severity: "critical", title: "Central Trunk A-01 near capacity", description: "Channel load reached 91% with 1.21 m water depth. Bypass gate opened.", time: "4 minutes ago"},
            {id: "underpass-warning", severity: "warning", title: "Market Sq Underpass high inflow", description: "Dual pumps engaged; monitor surface runoff during +1h squall.", time: "14 minutes ago"},
            {id: "crew-standby", severity: "info", title: "Field crew dispatched", description: "Drainage maintenance unit assigned to Central Ward sector.", time: "29 minutes ago"}
        ]
    }
};

Current.DEMO_DATA = Current.DEMO_STATIONS["station-01"];
