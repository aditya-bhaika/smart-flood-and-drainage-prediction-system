/*
 * THE DATA CONTRACT between GET /api/dashboard and the UI. Full docs: docs/DATA_CONTRACT.md
 *
 * {
 *   observedAt:      ISO-8601 string
 *   rainfallTodayMm: number              // since local midnight at the place
 *   past24hMm:       number
 *   next24hMm:       number              // forecast
 *   floodRisk:       "Low" | "Moderate" | "High" | "Severe"   // from rainfall only
 *   sources:         { "24h" | "7d" | "30d" | "12m": string }  // where each series comes from
 *   observations: {                      // one entry per chart period
 *     "24h" | "7d" | "30d" | "12m": { labels: string[], rainfallMm: number[], totalMm: number[] }
 *   },
 *   forecast: { hourly: [{ label, rainfallMm, probabilityPct }] },
 *   alerts:   [{ id, severity: "info"|"warning"|"critical", title, description, time, acknowledged? }]
 * }
 */
Current.validateDashboardData = function (data) {
    if (!data || !Number.isFinite(data.rainfallTodayMm) || !data.observations || !Array.isArray(data.alerts)) {
        throw new Error("Dashboard data is missing required fields.");
    }
    return data;
};

Current.validateSeries = function (series, period) {
    if (!series || !Array.isArray(series.labels) || !Array.isArray(series.rainfallMm) || !Array.isArray(series.totalMm)) {
        throw new Error(`Missing or invalid chart observations for period "${period}".`);
    }
    return series;
};
