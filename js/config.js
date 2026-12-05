/*
 * Global config + namespace. Loaded first.
 * Everything in the app hangs off window.Current to avoid scattered globals.
 */
window.Current = window.Current || {};

Current.CONFIG = Object.freeze({
    // "demo" → use js/data/demo-data.js fixtures (no backend needed)
    // "api"  → fetch the normalized payload from `${apiBaseUrl}/dashboard` (see docs/DATA_CONTRACT.md)
    // API-INTEGRATION [SWITCH]: change to "api" to use the backend
    dataMode: "demo",
    apiBaseUrl: "/api",
    defaultLocationId: "station-01",
    dailyRainfallThresholdMm: 60,
    channelDepthM: 1.5,
    rainIntervalAlertMm: {"24h": 4, "7d": 30, "30d": 75}, // per chart bar; tune per site
    autoRefreshIntervalMs: 60000 // used when the "Auto-refresh" switch is on
});

Current.PERIOD_LABELS = {"24h": "Last 24 hours", "7d": "Last 7 days", "30d": "Last 30 days"};
Current.RISK_LEVELS = ["Low", "Moderate", "High", "Severe"];
