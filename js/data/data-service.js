/*
 * The ONLY place the UI asks for data. Swap sources via Current.CONFIG.dataMode.
 * Returns the normalized shape from schema.js.
 */
Current.loadDashboardData = async function (locationId = Current.CONFIG.defaultLocationId) {
    if (Current.CONFIG.dataMode === "api") {
        return Current.validateDashboardData(await Current.api.get("/dashboard", {location: locationId}));
    }
    // Demo: fresh timestamp each load; clone so UI mutations (acknowledged) don't leak into fixtures.
    return {...structuredClone(Current.DEMO_DATA), observedAt: new Date().toISOString(), locationId};
};
