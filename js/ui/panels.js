/* Drainage network + rain forecast panels, and the data-source status tags. */
(function () {
    const esc = Current.escapeHtml;
    const load = pct => pct >= 80 ? ["critical", "tag-critical", "Near capacity"] : pct >= 60 ? ["watch", "tag-watch", "Under load"] : ["", "tag-ok", "Normal"];

    Current.renderDrainage = function (data) {
        const cap = Number.isFinite(data.drainageCapacityPct) ? Math.round(data.drainageCapacityPct) : null;
        Current.$("drain-overall").textContent = cap === null ? "–" : `${cap}%`;
        const tag = Current.$("drain-overall-tag");
        const [, cls, text] = cap === null ? ["", "tag-info", "No data"] : cap < 35 ? ["", "tag-critical", "Near capacity"] : cap < 60 ? ["", "tag-watch", "Under load"] : ["", "tag-ok", "Healthy"];
        tag.className = `tag ${cls}`;
        tag.textContent = text;

        const segments = data.drainage?.segments;
        Current.$("drain-list").innerHTML = Array.isArray(segments) && segments.length
            ? segments.map(s => {
                const [barCls, tagCls, label] = load(s.loadPct);
                return `<div class="drain-row">
                    <div class="drain-head"><span>${esc(s.name)}</span><span class="tag ${tagCls}">${label}</span></div>
                    <div class="bar" role="img" aria-label="${esc(s.name)} load ${Math.round(s.loadPct)} percent"><span class="${barCls}" data-width="${Math.min(100, Math.max(0, s.loadPct))}"></span></div>
                    <div class="drain-head"><small>${Math.round(s.loadPct)}% of capacity in use</small></div>
                </div>`;
            }).join("")
            : Current.emptyState("Segment data isn't connected yet.", "info");
        growBars("#drain-list .bar > span");
    };

    Current.renderForecast = function (data) {
        const hourly = data.forecast?.hourly;
        const chart = Current.$("forecast-chart");
        const tag = Current.$("forecast-tag");

        if (!Array.isArray(hourly) || !hourly.length) {
            chart.innerHTML = Current.emptyState("Forecast isn't connected yet.", "info");
            chart.style.display = "block";
            Current.$("forecast-summary").textContent = "Connect a weather provider adapter (server/adapters/weather.py) to see the forecast.";
            tag.className = "tag tag-info"; tag.textContent = "Not connected";
            return;
        }
        chart.style.display = "";
        const max = Math.max(...hourly.map(h => h.rainfallMm), 1);
        chart.innerHTML = hourly.map(h => `<div class="fc-col" title="${esc(h.label)}: ${h.rainfallMm} mm, ${h.probabilityPct}% chance">
            <span class="fc-val">${h.rainfallMm}</span>
            <div class="fc-track"><div class="fc-bar" data-height="${(h.rainfallMm / max * 100).toFixed(1)}"></div></div>
            <span class="fc-label">${esc(h.label)}</span><span class="fc-prob">${Math.round(h.probabilityPct)}%</span>
        </div>`).join("");
        requestAnimationFrame(() => requestAnimationFrame(() =>
            chart.querySelectorAll(".fc-bar").forEach(b => { b.style.height = `${b.dataset.height}%`; })));

        const total = hourly.reduce((s, h) => s + h.rainfallMm, 0);
        const [cls, text] = total < 1 ? ["tag-ok", "Mostly dry"] : total < 8 ? ["tag-info", "Light rain"] : total < 20 ? ["tag-watch", "Rain expected"] : ["tag-critical", "Heavy rain"];
        tag.className = `tag ${cls}`;
        tag.textContent = `${text} · ${total.toFixed(1)} mm`;
        Current.$("forecast-summary").textContent = data.forecast.summary || `About ${total.toFixed(1)} mm expected over the next ${hourly.length} hours.`;
    };

    Current.renderSources = function (data) {
        const live = data.sourceMode === "live";
        document.querySelectorAll("[data-source-tag]").forEach(t => {
            t.className = `tag ${live ? "tag-ok" : "tag-watch"}`;
            t.textContent = live ? "Live" : t.textContent === "Sample" ? "Sample" : "Demo";
        });
        Current.$("demo-banner").hidden = live || Current.$("demo-banner").dataset.dismissed === "1";
        Current.$("chart-source").textContent = live ? "live sensor & weather readings" : "demo weather & flow readings";
    };

    function growBars(selector) {
        requestAnimationFrame(() => requestAnimationFrame(() =>
            document.querySelectorAll(selector).forEach(b => { b.style.width = `${b.dataset.width}%`; })));
    }
})();
