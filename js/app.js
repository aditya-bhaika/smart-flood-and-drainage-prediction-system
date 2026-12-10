/* Bootstrap: event wiring + first load. Loaded last. */
(function () {
    const {$, showToast, state} = Current;
    let autoTimer;

    const acknowledged = new Set(); // alert ids (they include the place), kept across refreshes
    let request = 0;

    async function load(options) {
        const mine = ++request, place = state.place;
        $("chart-place").textContent = `Loading ${place.name}…`;
        $("rainfall").setAttribute("aria-busy", "true");
        let data;
        try {
            data = await Current.loadDashboardData(place);
        } catch (error) {
            if (mine !== request) return null;
            $("rainfall").removeAttribute("aria-busy");
            // never leave old figures looking like they belong to the new place
            $("chart-place").textContent = `Could not load ${place.name}.` +
                (state.data ? ` Still showing ${state.data.place.name}.` : "");
            throw error;
        }
        if (mine !== request) return null; // a newer request replaced this one
        $("rainfall").removeAttribute("aria-busy");
        $("chart-place").textContent = `Rainfall at ${place.name}`;
        $("place-name").textContent = place.name; // only once the figures match the name
        data.place = place;
        (state.data?.alerts || []).filter(a => a.acknowledged).forEach(a => acknowledged.add(a.id));
        data.alerts.forEach(a => { if (acknowledged.has(a.id)) a.acknowledged = true; });
        Current.renderDashboard(data, options);
        return data;
    }

    function failed(error) {
        console.error("Unable to load dashboard data:", error);
        const message = window.location.protocol === "file:"
            ? "Start the server (python3 server/server.py) and open http://localhost:8000 to see live data."
            : "Could not load live weather. Check your internet connection and refresh.";
        $("footer-updated").textContent = message;
        if (!state.data) $("alert-list").innerHTML = Current.emptyState(message, "triangle");
        showToast(message, "triangle");
    }

    async function refresh({announce = true} = {}) {
        const button = $("refresh-button");
        button.disabled = true;
        button.classList.add("spinning");
        try {
            const data = await load();
            if (data && announce) showToast("Live data updated.");
        } catch (error) {
            failed(error);
        } finally {
            button.disabled = false;
            button.classList.remove("spinning");
        }
    }

    document.addEventListener("keydown", event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
        if (event.target.closest?.("input, select, textarea") || $("alert-popup").open) return;
        const key = event.key.toLowerCase();
        if (key === "r") refresh();
        if (key === "t") $("theme-toggle").click();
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

    // Auto-refresh switch
    $("auto-refresh").addEventListener("click", event => {
        const on = event.currentTarget.getAttribute("aria-checked") !== "true";
        event.currentTarget.setAttribute("aria-checked", String(on));
        window.clearInterval(autoTimer);
        if (on) autoTimer = window.setInterval(() => refresh({announce: false}), Current.CONFIG.autoRefreshIntervalMs);
        showToast(on ? `Auto-refresh on (every ${Current.CONFIG.autoRefreshIntervalMs / 60000} minutes).` : "Auto-refresh off.");
    });

    // A place picked on the map drives the whole dashboard
    document.addEventListener("current:place", event => {
        state.place = event.detail;
        Current.savePlace(state.place);
        Current.clearChartPin();
        load().catch(failed);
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
