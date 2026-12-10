/* Canvas chart: rainfall (mm) and its running total in stacked panels, each with its own scale.
 * Bar / area modes, rain alert threshold, hover, keyboard and click-to-pin. */
(function () {
    const $ = Current.$;
    const canvas = $("rainfall-chart"), tooltip = $("chart-tooltip"), pinBadge = $("chart-pin-badge");
    const ctx = canvas.getContext("2d");
    const SERIES = [
        {key: "rain", field: "rainfallMm", title: "Rainfall · mm", name: "Rainfall", unit: "mm", color: "--chart-rain"},
        {key: "total", field: "totalMm", title: "Running total · mm", name: "Running total", unit: "mm", color: "--chart-flow"}
    ];
    const visible = {rain: true, total: true};
    let mode = "bar", showThreshold = false, points = [], hover = -1, pinned = -1, progress = 1, raf = 0;

    const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const fmt = v => Number.isInteger(v) ? String(v) : v.toFixed(1);
    const threshold = () => Current.CONFIG.rainIntervalAlertMm[Current.state.period] || 0; // none for 12 months

    function niceMax(value) {
        const base = Math.pow(10, Math.floor(Math.log10(value)));
        return [1, 2, 4, 5, 8, 10].map(m => m * base).find(m => m >= value);
    }

    function currentSeries() {
        const period = Current.state.period;
        return Current.validateSeries(Current.state.data.observations[period], period);
    }

    function draw() {
        if (!Current.state.data) return;
        const data = currentSeries();
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(rect.width * ratio);
        canvas.height = Math.round(rect.height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, rect.width, rect.height);

        const pad = {left: 36, right: 8, bottom: 24, title: 22, gap: 14};
        const shown = SERIES.filter(s => visible[s.key]);
        const plotW = rect.width - pad.left - pad.right;
        const panelH = (rect.height - pad.bottom - pad.gap * (shown.length - 1)) / shown.length;
        const n = data.labels.length, group = plotW / Math.max(1, n);
        const x = i => pad.left + group * (i + .5);
        const active = hover >= 0 ? hover : pinned;
        const ease = 1 - Math.pow(1 - progress, 3);

        if (active >= 0 && active < n) {
            ctx.fillStyle = css("--chart-hover");
            ctx.beginPath(); ctx.roundRect(x(active) - group / 2 + 1, 0, group - 2, rect.height - pad.bottom, 8); ctx.fill();
        }

        shown.forEach((s, panel) => {
            const values = data[s.field];
            if (values.length !== n || !values.every(Number.isFinite)) throw new Error(`Invalid chart values for ${s.field}.`);
            const top = panel * (panelH + pad.gap) + pad.title, h = panelH - pad.title;
            const limit = s.key === "rain" && showThreshold ? threshold() : 0;
            const max = niceMax(Math.max(...values, limit, 1));
            const y = v => top + h - v / max * h;
            const color = css(s.color);

            ctx.font = "600 12px Inter, system-ui, sans-serif";
            ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = css("--ink-2");
            ctx.fillText(s.title, pad.left, top - 10);

            ctx.font = "11px Inter, system-ui, sans-serif";
            ctx.lineWidth = 1; ctx.textBaseline = "middle"; ctx.textAlign = "right";
            for (const v of [0, max / 2, max]) {
                const line = Math.round(y(v)) + .5;
                ctx.strokeStyle = css("--chart-grid");
                ctx.beginPath(); ctx.moveTo(pad.left, line); ctx.lineTo(rect.width - pad.right, line); ctx.stroke();
                ctx.fillStyle = css("--chart-axis");
                ctx.fillText(fmt(v), pad.left - 8, line);
            }

            if (mode === "bar") {
                const barW = Math.max(3, Math.min(24, group * .55));
                ctx.fillStyle = color;
                values.forEach((v, i) => {
                    const barH = Math.max(v > 0 ? 2 : 0, v / max * h) * ease;
                    ctx.beginPath(); ctx.roundRect(x(i) - barW / 2, top + h - barH, barW, barH, [4, 4, 0, 0]); ctx.fill();
                });
            } else {
                const path = () => values.forEach((v, i) => ctx[i ? "lineTo" : "moveTo"](x(i), top + h - v / max * h * ease));
                const fill = ctx.createLinearGradient(0, top, 0, top + h);
                fill.addColorStop(0, `color-mix(in srgb, ${color} 30%, transparent)`);
                fill.addColorStop(1, `color-mix(in srgb, ${color} 2%, transparent)`);
                ctx.beginPath(); path(); ctx.lineTo(x(n - 1), top + h); ctx.lineTo(x(0), top + h); ctx.closePath();
                ctx.fillStyle = fill; ctx.fill();
                ctx.beginPath(); path();
                ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
                if (active >= 0 && active < n) {
                    ctx.beginPath(); ctx.arc(x(active), y(values[active]), 4.5, 0, Math.PI * 2);
                    ctx.fillStyle = color; ctx.fill();
                    ctx.strokeStyle = css("--surface"); ctx.stroke();
                }
            }

            if (limit) {
                const line = y(limit);
                ctx.save();
                ctx.setLineDash([5, 4]); ctx.strokeStyle = css("--amber"); ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(pad.left, line); ctx.lineTo(rect.width - pad.right, line); ctx.stroke();
                ctx.restore();
                ctx.fillStyle = css("--ink-2"); ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
                ctx.fillText(`Alert ${limit} mm`, rect.width - pad.right, top - 10);
            }
        });

        if (!data.rainfallMm.some(v => v > 0)) {
            ctx.font = "600 14px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillStyle = css("--muted");
            ctx.fillText(n ? "No rain in this period" : "No data for this period", pad.left + plotW / 2, rect.height / 4);
        }

        const skip = Math.max(1, Math.ceil((Current.state.period === "24h" ? 32 : 48) / group));
        ctx.font = "11px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        data.labels.forEach((label, i) => {
            if (i % skip && i !== active) return;
            ctx.fillStyle = css(i === active ? "--ink" : "--chart-axis");
            ctx.fillText(label, x(i), rect.height - pad.bottom + 8);
        });
        points = data.labels.map((label, i) => ({x: x(i), label, rain: data.rainfallMm[i], total: data.totalMm[i]}));
        canvas.setAttribute("aria-label", `${mode === "bar" ? "Bar" : "Area"} chart of rainfall over the ${Current.PERIOD_LABELS[Current.state.period].toLowerCase()}.`);
    }

    function updateSummary() {
        const s = currentSeries();
        const total = s.rainfallMm.reduce((a, b) => a + b, 0);
        const peak = s.rainfallMm.indexOf(Math.max(...s.rainfallMm));
        const period = Current.state.period;
        const [unit, wetLabel, wetMin] = period === "24h" ? ["hour", "Rainy 2-hour blocks", .1]
            : period === "12m" ? ["month", "Rainy months", 1] : ["day", "Rainy days", 1];
        const wet = s.rainfallMm.filter(v => v >= wetMin).length;
        $("stat-total").innerHTML = `${total.toFixed(1)} <small>mm</small>`;
        $("stat-peak").innerHTML = total > 0 ? `${Current.escapeHtml(s.labels[peak])}${unit === "hour" ? ":00" : ""} <small>· ${s.rainfallMm[peak]} mm</small>` : "–";
        $("stat-avg").innerHTML = `${(total / (unit === "hour" ? 24 : s.labels.length || 1)).toFixed(1)} <small>mm/${unit}</small>`;
        $("stat-wet-label").textContent = wetLabel;
        $("stat-wet").innerHTML = `${wet} <small>of ${s.labels.length}</small>`;
        $("chart-source").textContent = Current.state.data.sources?.[period] || "–";
        $("chart-period-label").textContent = Current.PERIOD_LABELS[Current.state.period];
    }

    function animate() {
        cancelAnimationFrame(raf);
        if (Current.reducedMotion()) { progress = 1; draw(); return; }
        const start = performance.now();
        const step = now => {
            progress = Math.max(0, Math.min(1, (now - start) / 600));
            draw();
            if (progress < 1) raf = requestAnimationFrame(step);
        };
        progress = 0;
        raf = requestAnimationFrame(step);
    }

    function paintTooltip() {
        const index = hover >= 0 ? hover : pinned;
        const p = points[index];
        pinBadge.hidden = pinned < 0;
        tooltip.classList.toggle("visible", !!p);
        if (!p) return;
        const rows = SERIES.filter(s => visible[s.key]).map(s =>
            `<span class="dot" style="background:${css(s.color)}"></span>${s.name}: <b>${p[s.key]} ${s.unit}</b>`);
        tooltip.innerHTML = `<strong>${Current.escapeHtml(p.label)}</strong>${rows.join("<br>")}`;
        const width = canvas.getBoundingClientRect().width, w = tooltip.offsetWidth;
        const left = p.x + 14 + w > width ? p.x - 14 - w : p.x + 14; // beside the column, never over it
        tooltip.style.left = `${Math.max(0, left)}px`;
    }

    function setHover(index) { hover = index; draw(); paintTooltip(); }
    function clearPin() { pinned = -1; draw(); paintTooltip(); }

    /* Public: redraw (optionally animated) and refresh the stats row. */
    Current.drawChart = function ({animate: animated = false} = {}) {
        if (!Current.state.data) return;
        if (pinned >= currentSeries().labels.length) pinned = -1;
        updateSummary();
        hover = -1;
        if (animated) animate(); else { progress = 1; draw(); }
        paintTooltip();
    };
    Current.clearChartPin = () => { pinned = -1; };

    Current.exportChartCsv = function () {
        const s = currentSeries();
        const rows = [["label", "rainfall_mm", "running_total_mm"], ...s.labels.map((l, i) => [l, s.rainfallMm[i], s.totalMm[i]])];
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([csv], {type: "text/csv"}));
        link.download = `rainfall-${Current.state.period}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    function nearest(clientX) {
        const x = clientX - canvas.getBoundingClientRect().left;
        let best = 0;
        points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i; });
        return points.length ? best : -1;
    }

    canvas.addEventListener("pointermove", e => setHover(nearest(e.clientX)));
    canvas.addEventListener("pointerleave", () => setHover(-1));
    canvas.addEventListener("click", e => { const i = nearest(e.clientX); pinned = pinned === i ? -1 : i; setHover(i); });
    canvas.addEventListener("blur", () => setHover(-1));
    canvas.addEventListener("keydown", e => {
        const last = points.length - 1, at = hover >= 0 ? hover : pinned;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            setHover(at < 0 ? 0 : Math.max(0, Math.min(last, at + (e.key === "ArrowRight" ? 1 : -1))));
        } else if ((e.key === "Enter" || e.key === " ") && at >= 0) {
            e.preventDefault();
            pinned = pinned === at ? -1 : at; setHover(at);
        } else if (e.key === "Escape") { hover = -1; clearPin(); }
    });
    pinBadge.addEventListener("click", clearPin);

    document.querySelectorAll("[data-series]").forEach(chip => {
        chip.addEventListener("click", () => {
            const key = chip.dataset.series;
            if (visible[key] && Object.values(visible).filter(Boolean).length === 1)
                return Current.showToast("At least one series must stay visible.", "info");
            visible[key] = !visible[key];
            chip.setAttribute("aria-pressed", String(visible[key]));
            Current.drawChart({animate: true});
        });
    });
    $("toggle-threshold").addEventListener("click", e => {
        showThreshold = !showThreshold;
        e.currentTarget.setAttribute("aria-pressed", String(showThreshold));
        if (showThreshold && !visible.rain) document.querySelector('[data-series="rain"]').click();
        Current.drawChart();
    });
    document.querySelectorAll("[data-chart-mode]").forEach(button => {
        button.addEventListener("click", () => {
            mode = button.dataset.chartMode;
            document.querySelectorAll("[data-chart-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
            Current.syncSegmented($("chart-mode-toggle"));
            Current.drawChart({animate: true});
        });
    });

    document.addEventListener("current:themechange", () => Current.drawChart());
})();
