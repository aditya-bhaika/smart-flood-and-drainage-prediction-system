/* Drainage network + rain forecast panels, and the data-source status tags. */
(function () {
    const esc = Current.escapeHtml;
    const openSegments = new Set(); // stays open across refreshes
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
                const open = openSegments.has(s.name);
                const cell = (title, value) => `<div><span>${title}</span><strong>${esc(value ?? "–")}</strong></div>`;
                return `<div class="drain-row" role="button" tabindex="0" aria-expanded="${open}" data-segment="${esc(s.name)}">
                    <div class="drain-head"><span>${esc(s.name)}</span><span class="drain-meta"><span class="tag ${tagCls}">${label}</span>
                        <svg class="drain-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span></div>
                    <div class="bar" aria-hidden="true"><span class="${barCls}" data-width="${Math.min(100, Math.max(0, s.loadPct))}"></span></div>
                    <div class="drain-head"><small>${Math.round(s.loadPct)}% of capacity in use</small></div>
                    <div class="drain-detail"${open ? "" : " hidden"}>${cell("Flow", s.flowLs === undefined ? undefined : `${s.flowLs} L/s`)}${cell("Valve", s.valve)}${cell("Sensor", s.sensor)}</div>
                </div>`;
            }).join("")
            : Current.emptyState("Segment data isn't connected yet.", "info");
        growBars("#drain-list .bar > span");
    };

    function toggleSegment(event) {
        const row = event.target.closest("[data-segment]");
        if (!row || (event.type === "keydown" && event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        const open = row.getAttribute("aria-expanded") !== "true";
        row.setAttribute("aria-expanded", String(open));
        row.querySelector(".drain-detail").hidden = !open;
        openSegments[open ? "add" : "delete"](row.dataset.segment);
    }
    Current.$("drain-list").addEventListener("click", toggleSegment);
    Current.$("drain-list").addEventListener("keydown", toggleSegment);

    let hours = [], selectedHour = -1;
    const DROP = '<svg class="fc-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3C9.4 6.8 6.5 9.8 6.5 14a5.5 5.5 0 0 0 11 0c0-4.2-2.9-7.2-5.5-11Z" stroke="currentColor" stroke-width="2"/></svg>';

    function showHour(index) {
        selectedHour = index;
        const h = hours[index], focus = Current.$("forecast-focus");
        Current.$("forecast-chart").querySelectorAll(".fc-col").forEach((c, i) => c.setAttribute("aria-selected", String(i === index)));
        focus.hidden = !h;
        if (h) focus.textContent = `${h.label}: ${h.rainfallMm} mm expected · ${Math.round(h.probabilityPct)}% chance of rain`;
    }
    Current.$("forecast-chart").addEventListener("click", event => {
        const col = event.target.closest("[data-hour]");
        if (col) showHour(selectedHour === Number(col.dataset.hour) ? -1 : Number(col.dataset.hour));
    });

    Current.renderForecast = function (data) {
        hours = Array.isArray(data.forecast?.hourly) ? data.forecast.hourly : [];
        const chart = Current.$("forecast-chart");
        const tag = Current.$("forecast-tag");

        if (!hours.length) {
            chart.innerHTML = Current.emptyState("Forecast isn't connected yet.", "info");
            chart.style.display = "block";
            Current.$("forecast-summary").textContent = "Connect a weather provider adapter (server/adapters/weather.py) to see the forecast.";
            tag.className = "tag tag-info"; tag.textContent = "Not connected";
            showHour(-1);
            return;
        }
        chart.style.display = "";
        const max = Math.max(...hours.map(h => h.rainfallMm), 1);
        chart.innerHTML = hours.map((h, i) => `<button class="fc-col" type="button" role="option" data-hour="${i}" aria-label="${esc(h.label)}: ${h.rainfallMm} mm, ${Math.round(h.probabilityPct)} percent chance">
            ${DROP}<span class="fc-val">${h.rainfallMm} mm</span>
            <span class="fc-track"><span class="fc-bar" data-height="${(h.rainfallMm / max * 100).toFixed(1)}"></span></span>
            <span class="fc-label">${esc(h.label)}</span><span class="fc-prob">${Math.round(h.probabilityPct)}%</span>
        </button>`).join("");
        requestAnimationFrame(() => requestAnimationFrame(() =>
            chart.querySelectorAll(".fc-bar").forEach(b => { b.style.height = `${b.dataset.height}%`; })));
        showHour(selectedHour < hours.length ? selectedHour : -1);

        const total = hours.reduce((s, h) => s + h.rainfallMm, 0);
        const [cls, text] = total < 1 ? ["tag-ok", "Mostly dry"] : total < 8 ? ["tag-info", "Light rain"] : total < 20 ? ["tag-watch", "Rain expected"] : ["tag-critical", "Heavy rain"];
        tag.className = `tag ${cls}`;
        tag.textContent = `${text} · ${total.toFixed(1)} mm`;
        Current.$("forecast-summary").textContent = data.forecast.summary || `About ${total.toFixed(1)} mm expected over the next ${hours.length} hours.`;
    };

    // Data source rows open their connection details
    Current.$("systems-list").addEventListener("click", event => {
        const row = event.target.closest(".system-row");
        if (!row) return;
        const open = row.getAttribute("aria-expanded") !== "true";
        row.setAttribute("aria-expanded", String(open));
        row.nextElementSibling.hidden = !open;
    });

    Current.renderSources = function (data) {
        const live = data.sourceMode === "live";
        document.querySelectorAll("[data-source-tag]").forEach(t => {
            t.dataset.demoLabel ||= t.textContent;
            t.className = `tag ${live ? "tag-ok" : "tag-watch"}`;
            t.textContent = live ? "Live" : t.dataset.demoLabel;
        });
        Current.$("demo-banner").hidden = live || Current.$("demo-banner").dataset.dismissed === "1";
        Current.$("chart-source").textContent = live ? "live sensor & weather readings" : "demo weather & flow readings";
    };

    function growBars(selector) {
        requestAnimationFrame(() => requestAnimationFrame(() =>
            document.querySelectorAll(selector).forEach(b => { b.style.width = `${b.dataset.width}%`; })));
    }
})();
