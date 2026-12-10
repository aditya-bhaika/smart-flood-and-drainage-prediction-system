/*
 * Global config + namespace. Loaded first.
 * Everything in the app hangs off window.Current to avoid scattered globals.
 */
window.Current = window.Current || {};

Current.CONFIG = Object.freeze({
    apiBaseUrl: "/api",
    // Shown on first visit; after that the last place picked on the map is remembered
    defaultPlace: {lat: 18.5196, lon: 73.8554, name: "Pune, Maharashtra, India"},
    dailyRainfallThresholdMm: 64.5,
    rainIntervalAlertMm: {"24h": 15, "7d": 64.5, "30d": 64.5}, // per chart bar
    autoRefreshIntervalMs: 600000 // used when the "Auto-refresh" switch is on
});

Current.PERIOD_LABELS = {"12m": "Last 12 full months", "24h": "Last 24 hours", "7d": "Last 7 days", "30d": "Last 30 days"};
Current.RISK_LEVELS = ["Low", "Moderate", "High", "Severe"];
