/*
 * The ONLY place the UI asks for data. Swap sources via Current.CONFIG.dataMode.
 * Returns the normalized shape from schema.js.
 */
Current.buildSimulatedDemoData = function (base, sim) {
    const data = structuredClone(base);
    if (!sim || sim.preset === "default") return data;

    const factor = Math.max(0.15, sim.rainfallMm / Math.max(1, base.rainfallTodayMm));
    const ratio = Math.min(1.25, sim.rainfallMm / Current.CONFIG.dailyRainfallThresholdMm);

    data.rainfallTodayMm = Number(sim.rainfallMm.toFixed(1));
    data.drainageCapacityPct = Math.round(Math.max(12, Math.min(96, 94 - ratio * 68)));
    data.waterLevelM = Number(Math.max(0.15, Math.min(Current.CONFIG.channelDepthM * 0.98, 0.2 + ratio * 1.18)).toFixed(2));
    data.floodRisk = ratio >= 0.95 ? "Severe" : ratio >= 0.72 ? "High" : ratio >= 0.42 ? "Moderate" : "Low";
    data.trends = {
        rainfallVsAvgPct: Math.round((ratio - 0.3) * 140),
        drainageDeltaPct: Math.round((0.4 - ratio) * 28)
    };

    const obs24 = data.observations["24h"];
    obs24.rainfallMm = obs24.rainfallMm.map((v, i) => Number((v * factor * (0.85 + (i % 3) * 0.12)).toFixed(1)));
    obs24.drainageLs = obs24.drainageLs.map(v => Math.round(Math.max(8, Math.min(68, v * (0.55 + ratio * 0.85)))));

    if (data.drainage?.segments) {
        data.drainage.segments = data.drainage.segments.map((seg, idx) => {
            const load = Math.round(Math.max(14, Math.min(98, seg.loadPct * (0.45 + ratio * 0.85) + (idx % 2 ? 4 : -2))));
            return {
                ...seg,
                loadPct: load,
                flowLs: Number((load * 0.56).toFixed(1)),
                valve: load >= 85 ? "Bypass open" : load >= 65 ? "High flow" : "Open (100%)",
                sensor: load >= 88 ? "Alert" : load >= 70 ? "Watch" : "Nominal"
            };
        });
    }

    if (data.forecast?.hourly) {
        data.forecast.hourly = data.forecast.hourly.map(h => ({
            ...h,
            rainfallMm: Number((h.rainfallMm * (0.45 + ratio * 0.95)).toFixed(1)),
            probabilityPct: Math.round(Math.min(98, Math.max(10, h.probabilityPct * (0.6 + ratio * 0.6))))
        }));
        data.forecast.summary = ratio >= 0.75
            ? "Simulated heavy storm scenario: sustained runoff expected. Watch retention basins and trunk lines."
            : ratio >= 0.45
                ? "Simulated moderate rain scenario: drainage capacity remains adequate with active pumping."
                : "Simulated calm scenario: light showers with ample spare drainage capacity.";
    }

    if (ratio >= 0.92 && !data.alerts.some(a => a.id === "sim-severe")) {
        data.alerts.unshift({
            id: "sim-severe",
            severity: "critical",
            title: "Flash flood threshold approached",
            description: `Simulated rainfall at ${data.rainfallTodayMm} mm with ${data.waterLevelM} m channel depth.`,
            time: "just now"
        });
    }
    return data;
};

Current.loadDashboardData = async function (locationId = Current.CONFIG.defaultLocationId) {
    if (Current.CONFIG.dataMode === "api") {
        return Current.validateDashboardData(await Current.api.get("/dashboard", {location: locationId}));
    }
    const base = Current.DEMO_STATIONS[locationId] || Current.DEMO_DATA;
    const cloned = {...structuredClone(base), observedAt: new Date().toISOString(), locationId};
    return Current.state?.simulation ? Current.buildSimulatedDemoData(cloned, Current.state.simulation) : cloned;
};
