/* Alert panel, notification popover, and count badges. Alerts come from the payload. */
(function () {
    const esc = Current.escapeHtml;
    const TAGS = {critical: ["tag-critical", "Critical"], warning: ["tag-watch", "Warning"], info: ["tag-info", "Info"]};
    let filter = "all";

    const severityOf = a => ["warning", "info", "critical"].includes(a.severity) ? a.severity : "info";
    const iconOf = s => s === "info" ? Current.ICONS.info : Current.ICONS.triangle;

    function item(alert, {compact = false} = {}) {
        const sev = severityOf(alert);
        const [tagClass, tagText] = TAGS[sev];
        const action = compact ? "" : alert.acknowledged
            ? '<span class="tag tag-info">Seen</span>'
            : `<button class="btn btn-ghost btn-sm" type="button" data-ack-id="${esc(alert.id)}" aria-label="Acknowledge ${esc(alert.title)}">Acknowledge</button>`;
        return `<div class="alert-item${alert.acknowledged ? " is-seen" : ""}" data-alert-id="${esc(alert.id)}">
            <span class="alert-badge ${sev}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">${iconOf(sev)}</svg></span>
            <div class="alert-main">
                <div class="alert-title">${esc(alert.title)}<span class="tag ${tagClass}">${tagText}</span></div>
                <p class="alert-description">${esc(alert.description)}</p>
                <span class="alert-time">${esc(alert.time)}</span>
            </div>${action ? `<div>${action}</div>` : ""}
        </div>`;
    }

    const FILTERS = {
        all: () => true,
        active: a => !a.acknowledged,
        critical: a => severityOf(a) === "critical"
    };
    const EMPTY = {
        all: "No recent alerts. Conditions are looking good.",
        active: "You're all caught up — no active alerts.",
        critical: "No critical alerts right now."
    };

    Current.renderAlerts = function (alerts) {
        if (!Array.isArray(alerts)) throw new Error("Alert data must be an array.");
        const active = alerts.filter(a => !a.acknowledged).length;

        Current.$("alert-summary").textContent = `${active} active`;
        for (const [id, text] of [["nav-alert-count", active], ["bell-badge", active]]) {
            const el = Current.$(id);
            el.textContent = active;
            el.hidden = !active;
        }
        Current.$("ack-all").disabled = !active;
        Current.$("notification-button").classList.toggle("has-alerts", active > 0);
        for (const key of Object.keys(FILTERS)) Current.$(`count-${key}`).textContent = alerts.filter(FILTERS[key]).length;

        // unseen first, then most severe
        const rank = {critical: 0, warning: 1, info: 2};
        const ordered = [...alerts].sort((a, b) => Number(!!a.acknowledged) - Number(!!b.acknowledged) || rank[severityOf(a)] - rank[severityOf(b)]);
        const visible = ordered.filter(FILTERS[filter]);
        Current.$("alert-list").innerHTML = visible.length ? visible.map(a => item(a)).join("") : Current.emptyState(EMPTY[filter]);

        const notif = ordered.slice(0, 5);
        Current.$("notif-list").innerHTML = notif.length ? notif.map(a => item(a, {compact: true})).join("") : Current.emptyState(EMPTY.all);
    };

    Current.setAlertFilter = function (next) {
        filter = next;
        document.querySelectorAll("[data-filter]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.filter === next)));
        Current.syncSegmented(document.querySelector("[data-filter]").parentElement);
        Current.renderAlerts(Current.state.data.alerts);
    };

    Current.acknowledgeAlerts = function (ids) {
        const alerts = Current.state.data.alerts;
        alerts.filter(a => ids === "all" || ids.includes(a.id)).forEach(a => {
            a.acknowledged = true;
            if (Current.CONFIG.dataMode === "api") Current.api.acknowledgeAlert(a.id).catch(console.error);
        });
        Current.renderAlerts(alerts);
        Current.syncSegmented(document.querySelector("[data-filter]").parentElement); // counts change widths
    };
})();
