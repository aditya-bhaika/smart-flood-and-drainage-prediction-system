/* Bootstrap: event wiring + first load. Loaded last. */
(function () {
    const {$, showToast, state} = Current;
    let autoTimer;

    async function refresh({announce = true} = {}) {
        const button = $("refresh-button");
        button.disabled = true;
        button.classList.add("spinning");
        try {
            const data = await Current.loadDashboardData(state.locationId);
            // keep acknowledgements the user already made in this session (demo mode regenerates fixtures)
            const seen = new Set((state.data?.alerts || []).filter(a => a.acknowledged).map(a => a.id));
            data.alerts.forEach(a => { if (seen.has(a.id)) a.acknowledged = true; });
            Current.renderDashboard(data);
            if (announce) showToast(data.sourceMode === "demo" ? "Demo data refreshed." : "Dashboard data updated.");
        } catch (error) {
            console.error("Unable to refresh dashboard data:", error);
            showToast("Could not update dashboard data. Please try again.");
        } finally {
            button.disabled = false;
            button.classList.remove("spinning");
        }
    }

    // Chart period
    document.querySelectorAll(".period-button").forEach(button => {
        button.addEventListener("click", () => {
            state.period = button.dataset.period;
            document.querySelectorAll(".period-button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
            Current.drawChart({animate: true});
        });
    });

    $("refresh-button").addEventListener("click", () => refresh());
    $("export-csv").addEventListener("click", () => { Current.exportChartCsv(); showToast("Chart data exported as CSV."); });
    $("banner-close").addEventListener("click", () => { $("demo-banner").hidden = true; $("demo-banner").dataset.dismissed = "1"; });

    // Auto-refresh switch
    $("auto-refresh").addEventListener("click", event => {
        const on = event.currentTarget.getAttribute("aria-checked") !== "true";
        event.currentTarget.setAttribute("aria-checked", String(on));
        window.clearInterval(autoTimer);
        if (on) autoTimer = window.setInterval(() => refresh({announce: false}), Current.CONFIG.autoRefreshIntervalMs);
        showToast(on ? `Auto-refresh on (every ${Current.CONFIG.autoRefreshIntervalMs / 1000}s).` : "Auto-refresh off.");
    });

    $("location-select").addEventListener("change", event => {
        state.locationId = event.target.value;
        if (Current.CONFIG.dataMode === "api") return refresh();
        showToast(`${event.target.selectedOptions[0].text} selected. Connect a location-specific data source to load its readings.`);
    });

    // Alerts
    document.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => Current.setAlertFilter(b.dataset.filter)));
    $("alert-list").addEventListener("click", event => {
        const button = event.target.closest("[data-ack-id]");
        if (!button) return;
        Current.acknowledgeAlerts([button.dataset.ackId]);
        showToast("Alert acknowledged.");
    });
    $("ack-all").addEventListener("click", () => { Current.acknowledgeAlerts("all"); showToast("All alerts acknowledged."); });
    $("notif-mark-read").addEventListener("click", () => { Current.acknowledgeAlerts("all"); showToast("All notifications marked as seen."); });
    $("notif-list").addEventListener("click", event => {
        if (!event.target.closest("[data-alert-id]")) return;
        Current.closePopover();
        $("alerts").scrollIntoView({behavior: "smooth"});
    });

    // Resize / print / clock
    let resizeTimer;
    window.addEventListener("resize", () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => Current.drawChart(), 120);
    });
    window.addEventListener("beforeprint", () => Current.drawChart());
    window.setInterval(Current.updateTimestamps, 30000);

    Current.loadDashboardData(state.locationId).then(Current.renderDashboard).catch(error => {
        console.error("Unable to load dashboard data:", error);
        $("alert-list").innerHTML = Current.emptyState("Dashboard data could not be loaded. Please refresh to try again.", "triangle");
        showToast("Dashboard data could not be loaded.");
    });
})();
