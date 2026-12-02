/*
 * THE DATA CONTRACT (single source of truth for the UI).
 *
 * Every data source (demo fixtures, ESP32 gauge, Google/Open weather API,
 * historical DB) must end up as this shape — the server merges them,
 * the UI only ever sees this. Full docs: docs/DATA_CONTRACT.md
 *
 * {
 *   observedAt:           ISO-8601 string   // when the newest reading was taken
 *   sourceMode:           "demo" | "live"
 *   locationId:           string            // e.g. "station-01"
 *   rainfallTodayMm:      number            // accumulated since local midnight
 *   drainageCapacityPct:  number            // 0–100, free flow capacity
 *   waterLevelM:          number            // channel water level, metres
 *   floodRisk:            "Low" | "Moderate" | "High" | "Severe"
 *   observations: {                         // one entry per chart period
 *     "24h" | "7d" | "30d": { labels: string[], rainfallMm: number[], drainageLs: number[] }
 *   },
 *   alerts: [{ id, severity: "info"|"warning"|"critical", title, description, time, acknowledged? }],
 *
 *   // optional — sections show an "not connected" state when omitted:
 *   trends:   { rainfallVsAvgPct, drainageDeltaPct },
 *   drainage: { segments: [{ name, loadPct }] },            // loadPct 0–100
 *   forecast: { summary, hourly: [{ label, rainfallMm, probabilityPct }] }
 * }
 */
Current.validateDashboardData = function (data) {
    if (!data || !Number.isFinite(data.rainfallTodayMm) || !data.observations || !Array.isArray(data.alerts)) {
        throw new Error("Dashboard data is missing required normalized fields.");
    }
    return data;
};

Current.validateSeries = function (series, period) {
    if (!series || !Array.isArray(series.labels) || !Array.isArray(series.rainfallMm) || !Array.isArray(series.drainageLs)) {
        throw new Error(`Missing or invalid chart observations for period "${period}".`);
    }
    return series;
};
