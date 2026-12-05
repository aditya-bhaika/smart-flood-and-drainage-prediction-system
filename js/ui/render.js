/* Binds a normalized payload to the DOM. Holds the current UI state. */
Current.state = {data: null, period: "24h", locationId: Current.CONFIG.defaultLocationId};

Current.renderDashboard = function (data, {popups = true, animate = true} = {}) {
    Current.validateDashboardData(data);
    const first = !Current.state.data;
    Current.state.data = data;

    Current.renderMetrics(data);
    Current.renderMeter(data.rainfallTodayMm);
    Current.renderDrainage(data);
    Current.renderForecast(data);
    Current.renderAlerts(data.alerts);
    Current.renderSources(data);
    Current.drawChart({animate});
    Current.updateTimestamps();
    if (popups) Current.showAlertPopups(data.alerts);
    if (first) document.querySelectorAll(".metric-card, .panel").forEach((el, i) => {
        el.classList.add("reveal");
        el.style.animationDelay = `${i * 45}ms`;
    });
    if (first) Current.attachSpotlight();
    document.querySelectorAll(".segmented").forEach(Current.syncSegmented);
};

/* Relative "x min ago" text — called on render and every 30 s. */
Current.updateTimestamps = function () {
    const data = Current.state.data;
    if (!data) return;
    Current.$("last-reading").textContent = Current.relativeTime(data.observedAt);
    Current.$("footer-updated").textContent =
        `Dashboard updated ${Current.formatObservedTime(data.observedAt)} · ${data.sourceMode === "demo" ? "Demo data" : "Live data"}`;
};
