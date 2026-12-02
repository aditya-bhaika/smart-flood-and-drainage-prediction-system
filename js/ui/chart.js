/* Bar chart (canvas): rainfall vs drainage flow. Hover/keyboard tooltip, series toggles, animated bars. */
(function () {
    const canvas = Current.$("rainfall-chart");
    const tooltip = Current.$("chart-tooltip");
    const ctx = canvas.getContext("2d");
    const visible = {rain: true, flow: true};
    let points = [], hover = -1, progress = 1, raf = 0;

    const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const fmt = v => Number.isInteger(v) ? String(v) : v.toFixed(1);

    function niceMax(value) {
        const base = Math.pow(10, Math.floor(Math.log10(value)));
        return [1, 2, 3, 4, 5, 6, 8, 10].map(m => m * base).find(m => m >= value);
    }

    function currentSeries() {
        const period = Current.state.period;
        return Current.validateSeries(Current.state.data.observations[period], period);
    }

    function draw() {
        if (!Current.state.data) return;
        const series = currentSeries();
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(rect.width * ratio);
        canvas.height = Math.round(rect.height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

        const c = {rain: css("--chart-rain"), flow: css("--chart-flow"), grid: css("--chart-grid"), axis: css("--chart-axis"), hover: css("--chart-hover")};
        const width = rect.width, height = rect.height;
        const pad = {top: 12, right: 8, bottom: 30, left: 38};
        const plotW = width - pad.left - pad.right;
        const plotH = height - pad.top - pad.bottom;
        const shown = [...(visible.rain ? series.rainfallMm : []), ...(visible.flow ? series.drainageLs : []), 1];
        const max = niceMax(Math.max(...shown));
        const gridCount = 5;
        const ease = 1 - Math.pow(1 - progress, 3);

        ctx.clearRect(0, 0, width, height);
        ctx.font = "12px Inter, system-ui, sans-serif";
        ctx.lineWidth = 1;

        for (let i = 0; i <= gridCount; i++) {
            const y = Math.round(pad.top + plotH * i / gridCount) + .5;
            ctx.strokeStyle = c.grid;
            ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke();
            ctx.fillStyle = c.axis; ctx.textAlign = "right"; ctx.textBaseline = "middle";
            ctx.fillText(fmt(max * (gridCount - i) / gridCount), pad.left - 10, y);
        }

        const n = series.labels.length;
        const group = plotW / n;
        const both = visible.rain && visible.flow;
        const barW = both ? Math.min(18, group * .3) : Math.min(28, group * .42);
        const skip = group < 30 ? 2 : 1; // thin x labels on narrow screens
        points = [];

        series.labels.forEach((label, i) => {
            const center = pad.left + group * (i + .5);
            const rain = series.rainfallMm[i], flow = series.drainageLs[i];
            if (!Number.isFinite(rain) || !Number.isFinite(flow)) throw new Error(`Invalid chart value at index ${i}.`);

            if (i === hover) {
                ctx.fillStyle = c.hover;
                ctx.beginPath(); ctx.roundRect(center - group / 2 + 2, pad.top, group - 4, plotH, 10); ctx.fill();
            }
            ctx.globalAlpha = hover >= 0 && i !== hover ? .55 : 1;
            const bar = (value, x, color) => {
                const h = Math.max(value > 0 ? 3 : 0, value / max * plotH) * ease;
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.roundRect(x, pad.top + plotH - h, barW, h, [5, 5, 1, 1]); ctx.fill();
            };
            if (both) {
                bar(rain, center - barW - 2, c.rain);
                bar(flow, center + 2, c.flow);
            } else if (visible.rain) bar(rain, center - barW / 2, c.rain);
            else if (visible.flow) bar(flow, center - barW / 2, c.flow);
            ctx.globalAlpha = 1;

            if (i % skip === 0) {
                ctx.fillStyle = i === hover ? css("--ink") : c.axis;
                ctx.textAlign = "center"; ctx.textBaseline = "top";
                ctx.fillText(label, center, height - pad.bottom + 10);
            }
            points.push({x: center, label, rain, flow});
        });

        canvas.setAttribute("aria-label", `Bar chart showing rainfall and drainage flow over the ${Current.PERIOD_LABELS[Current.state.period].toLowerCase()}.`);
    }

    function updateSummary() {
        const s = currentSeries();
        const total = s.rainfallMm.reduce((a, b) => a + b, 0);
        const peakIdx = s.rainfallMm.indexOf(Math.max(...s.rainfallMm));
        const avgFlow = s.drainageLs.reduce((a, b) => a + b, 0) / (s.drainageLs.length || 1);
        Current.$("stat-total").innerHTML = `${total.toFixed(1)} <small>mm</small>`;
        Current.$("stat-peak").innerHTML = `${Current.escapeHtml(s.labels[peakIdx] ?? "–")} <small>· ${(s.rainfallMm[peakIdx] ?? 0)} mm</small>`;
        Current.$("stat-flow").innerHTML = `${avgFlow.toFixed(1)} <small>L/s</small>`;
        Current.$("chart-period-label").textContent = Current.PERIOD_LABELS[Current.state.period];
    }

    function animate() {
        cancelAnimationFrame(raf);
        if (Current.reducedMotion()) { progress = 1; draw(); return; }
        const start = performance.now();
        const step = now => {
            progress = Math.min(1, (now - start) / 650);
            draw();
            if (progress < 1) raf = requestAnimationFrame(step);
        };
        progress = 0;
        raf = requestAnimationFrame(step);
    }

    /* Public: redraw (optionally animated) and refresh the stats row. */
    Current.drawChart = function ({animate: animated = false} = {}) {
        if (!Current.state.data) return;
        updateSummary();
        hideTooltip();
        animated ? animate() : (progress = 1, draw());
    };

    Current.exportChartCsv = function () {
        const s = currentSeries();
        const rows = [["label", "rainfall_mm", "drainage_ls"], ...s.labels.map((l, i) => [l, s.rainfallMm[i], s.drainageLs[i]])];
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([csv], {type: "text/csv"}));
        link.download = `rainfall-${Current.state.locationId}-${Current.state.period}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    };

    function showTooltip(index) {
        if (!points.length || index < 0) return;
        hover = index;
        draw();
        const p = points[index];
        const rows = [];
        if (visible.rain) rows.push(`<span class="dot" style="background:${css("--chart-rain")}"></span>Rainfall: <b>${p.rain} mm</b>`);
        if (visible.flow) rows.push(`<span class="dot" style="background:${css("--chart-flow")}"></span>Drainage flow: <b>${p.flow} L/s</b>`);
        tooltip.innerHTML = `<strong>${Current.escapeHtml(p.label)}</strong>${rows.join("<br>")}`;
        tooltip.style.display = "block";
        const w = tooltip.offsetWidth, bounds = canvas.getBoundingClientRect();
        tooltip.style.left = `${Math.max(0, Math.min(bounds.width - w, p.x - w / 2))}px`;
    }

    function hideTooltip() {
        tooltip.style.display = "none";
        if (hover !== -1) { hover = -1; if (progress === 1) draw(); }
    }

    function nearest(event) {
        const x = event.clientX - canvas.getBoundingClientRect().left;
        let best = 0;
        points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i; });
        return best;
    }

    canvas.addEventListener("mousemove", e => showTooltip(nearest(e)));
    canvas.addEventListener("mouseleave", hideTooltip);
    canvas.addEventListener("touchstart", e => { if (e.touches[0]) showTooltip(nearest(e.touches[0])); }, {passive: true});
    canvas.addEventListener("touchend", () => setTimeout(hideTooltip, 1200));
    canvas.addEventListener("blur", hideTooltip);
    canvas.addEventListener("keydown", e => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const next = hover < 0 ? 0 : hover + (e.key === "ArrowRight" ? 1 : -1);
        showTooltip(Math.max(0, Math.min(points.length - 1, next)));
    });

    document.querySelectorAll(".legend-chip").forEach(chip => {
        chip.addEventListener("click", () => {
            const key = chip.dataset.series;
            const otherOn = Object.keys(visible).some(k => k !== key && visible[k]);
            if (visible[key] && !otherOn) return Current.showToast("At least one series must stay visible.");
            visible[key] = !visible[key];
            chip.setAttribute("aria-pressed", String(visible[key]));
            Current.drawChart({animate: true});
        });
    });

    document.addEventListener("current:themechange", () => Current.drawChart());
})();
