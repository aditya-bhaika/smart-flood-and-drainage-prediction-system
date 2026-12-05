/* Bootstrap: event wiring + first load. Loaded last. */
(function () {
    const {$, showToast, state} = Current;
    let autoTimer;

    const acknowledged = new Set(); // "location/alert id": survives demo regeneration and station switches
    let request = 0;

    async function load(options) {
        const mine = ++request, location = state.locationId;
        const data = await Current.loadDashboardData(location);
        if (mine !== request) return null; // a newer request replaced this one
        (state.data?.alerts || []).filter(a => a.acknowledged).forEach(a => acknowledged.add(`${state.data.locationId}/${a.id}`));
        data.alerts.forEach(a => { if (acknowledged.has(`${location}/${a.id}`)) a.acknowledged = true; });
        Current.renderDashboard(data, options);
        return data;
    }

    function failed(error) {
        console.error("Unable to load dashboard data:", error);
        if (!state.data) $("alert-list").innerHTML = Current.emptyState("Dashboard data could not be loaded. Please refresh to try again.", "triangle");
        showToast("Could not load dashboard data. Please try again.", "triangle");
    }

    async function refresh({announce = true} = {}) {
        const button = $("refresh-button");
        button.disabled = true;
        button.classList.add("spinning");
        try {
            const data = await load();
            if (data && announce) showToast(data.sourceMode === "demo" ? "Demo data refreshed." : "Dashboard data updated.");
        } catch (error) {
            failed(error);
        } finally {
            button.disabled = false;
            button.classList.remove("spinning");
        }
    }

    // Storm simulator (demo data only)
    const PRESETS = {calm: 8, storm: 42, surge: 68};
    function showSimulation(preset, mm) {
        document.querySelectorAll("[data-sim-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.simPreset === preset)));
        $("sim-slider").value = mm;
        $("sim-mm").textContent = `${Number(mm).toFixed(1)} mm`;
        Current.syncSegmented($("sim-presets"));
        const thumb = $("sim-presets").querySelector(".seg-thumb");
        if (thumb) thumb.hidden = preset === "custom";
    }
    const stationRain = () => (Current.DEMO_STATIONS[state.locationId] || Current.DEMO_DATA).rainfallTodayMm;
    function simulate(preset, mm, options) {
        state.simulation = preset === "default" ? null : {preset, rainfallMm: Number(mm)};
        showSimulation(preset, mm);
        return load(options).catch(failed);
    }
    function toggleSimulator() {
        if (Current.CONFIG.dataMode === "api") return showToast("The simulator is only available in demo mode.", "info");
        const bar = $("sim-bar");
        bar.hidden = !bar.hidden;
        $("sim-toggle").setAttribute("aria-expanded", String(!bar.hidden));
        if (!bar.hidden) showSimulation(state.simulation?.preset || "default", state.simulation?.rainfallMm ?? stationRain());
    }
    $("sim-toggle").addEventListener("click", toggleSimulator);
    $("sim-presets").addEventListener("click", event => {
        const preset = event.target.closest("[data-sim-preset]")?.dataset.simPreset;
        if (preset) simulate(preset, PRESETS[preset] ?? stationRain());
    });
    // no pop-ups while dragging: a modal would interrupt the slider
    $("sim-slider").addEventListener("input", e => simulate("custom", e.target.value, {popups: false, animate: false}));
    $("sim-slider").addEventListener("change", e => simulate("custom", e.target.value, {animate: false}));
    $("sim-reset").addEventListener("click", () => simulate("default", stationRain()));

    document.addEventListener("keydown", event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
        if (event.target.closest?.("input, select, textarea") || $("alert-popup").open) return;
        const key = event.key.toLowerCase();
        if (key === "r") refresh();
        if (key === "t") $("theme-toggle").click();
        if (key === "s") toggleSimulator();
    });

    // Chart period
    document.querySelectorAll(".period-button").forEach(button => {
        button.addEventListener("click", () => {
            state.period = button.dataset.period;
            document.querySelectorAll(".period-button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
            Current.syncSegmented(button.parentElement);
            Current.clearChartPin();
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
        state.simulation = null;
        showSimulation("default", stationRain());
        Current.clearChartPin();
        const name = event.target.selectedOptions[0].text;
        load().then(data => data && showToast(`Showing ${name}.`)).catch(failed);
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
        resizeTimer = window.setTimeout(() => {
            Current.drawChart();
            document.querySelectorAll(".segmented").forEach(Current.syncSegmented);
        }, 120);
    });
    window.addEventListener("beforeprint", () => Current.drawChart());
    window.setInterval(Current.updateTimestamps, 30000);

    load().catch(failed);
    // web fonts change button widths after first paint
    document.fonts?.ready.then(() => { document.querySelectorAll(".segmented").forEach(Current.syncSegmented); Current.syncNavIndicator(); });
})();
