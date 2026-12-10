/* Rain forecast panel and the data-source rows. */
(function () {
    const esc = Current.escapeHtml;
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
            chart.innerHTML = Current.emptyState("No forecast available for this place.", "info");
            chart.style.display = "block";
            Current.$("forecast-summary").textContent = "Try refreshing in a few minutes.";
            tag.className = "tag tag-info"; tag.textContent = "No data";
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
})();
