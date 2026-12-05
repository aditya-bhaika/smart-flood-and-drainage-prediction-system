/* Pop-up alert message. Shows each unacknowledged warning/critical alert once per page visit,
 * most severe first. Info alerts stay in the list and bell only. */
(function () {
    const $ = Current.$;
    const dialog = $("alert-popup");
    const RANK = {critical: 2, warning: 1};
    const shown = new Set();
    let queue = [];

    function showNext() {
        if (dialog.open) return;
        const alert = queue.shift();
        if (!alert) return;
        if (alert.acknowledged) return showNext();

        shown.add(alert.id);
        const critical = alert.severity === "critical";
        dialog.dataset.severity = alert.severity;
        dialog.dataset.alertId = alert.id;
        $("popup-icon").innerHTML = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none">${Current.ICONS.triangle}</svg>`;
        $("popup-tag").textContent = critical ? "Critical alert" : "Warning";
        $("popup-title").textContent = alert.title;
        $("popup-message").textContent = alert.description;
        $("popup-meta").textContent = alert.time + (queue.length ? ` · ${queue.length} more waiting` : "");
        dialog.returnValue = "";
        dialog.showModal();
    }

    Current.showAlertPopups = function (alerts) {
        if (typeof dialog.showModal !== "function") return;
        queue = alerts
            .filter(a => RANK[a.severity] && !a.acknowledged && !shown.has(a.id))
            .sort((a, b) => RANK[b.severity] - RANK[a.severity]);
        showNext();
    };

    $("popup-ack").addEventListener("click", () => dialog.close("ack"));
    $("popup-view").addEventListener("click", () => dialog.close("view"));
    $("popup-dismiss").addEventListener("click", () => dialog.close("dismiss"));

    dialog.addEventListener("close", () => {
        if (dialog.returnValue === "ack") {
            Current.acknowledgeAlerts([dialog.dataset.alertId]);
            Current.showToast("Alert acknowledged.");
        }
        if (dialog.returnValue === "view") {
            queue = [];
            $("alerts").scrollIntoView({behavior: "smooth"});
            return;
        }
        window.setTimeout(showNext, 250);
    });
})();
