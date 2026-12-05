/* The four headline cards. */
(function () {
    const $ = Current.$;
    const RISK_NOTES = {
        Low: "No action needed right now",
        Moderate: "Stay alert and keep monitoring",
        High: "Prepare response teams",
        Severe: "Immediate action advised"
    };

    let spark = {points: [], values: [], labels: []};
    const dot = p => `M${p[0].toFixed(2)} ${p[1].toFixed(2)}h.001`; // round-capped point: stays circular when stretched

    function markSpark(index) {
        const p = spark.points[index];
        if (!p) return;
        const svg = $("spark-rain");
        svg.querySelector(".spark-ring").setAttribute("d", dot(p));
        svg.querySelector(".spark-dot").setAttribute("d", dot(p));
        svg.querySelector(".spark-guide").setAttribute("x1", p[0]);
        svg.querySelector(".spark-guide").setAttribute("x2", p[0]);
    }

    function sparkline(values, labels = []) {
        const max = Math.max(...values, 1), n = values.length;
        const points = values.map((v, i) => [n > 1 ? 2 + i / (n - 1) * 96 : 50, 28 - v / max * 24]);
        const line = points.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
        const svg = $("spark-rain");
        spark = {points, values, labels};
        svg.querySelector(".line").setAttribute("d", line);
        svg.querySelector(".area").setAttribute("d", n ? `${line} L${points[n - 1][0]} 32 L${points[0][0]} 32 Z` : "");
        markSpark(n - 1);
    }

    $("spark-rain").addEventListener("pointermove", event => {
        const n = spark.points.length;
        if (!n) return;
        const box = event.currentTarget.getBoundingClientRect();
        const i = Math.max(0, Math.min(n - 1, Math.round((event.clientX - box.left) / box.width * (n - 1))));
        markSpark(i);
        event.currentTarget.querySelector(".spark-guide").style.opacity = "1";
        $("spark-readout").textContent = `${spark.labels[i]}:00 · ${spark.values[i]} mm`;
        $("spark-readout").classList.add("visible");
    });
    $("spark-rain").addEventListener("pointerleave", event => {
        markSpark(spark.points.length - 1);
        event.currentTarget.querySelector(".spark-guide").style.opacity = "";
        $("spark-readout").classList.remove("visible");
    });

    function barClass(el, cls) { el.className = cls || ""; }

    Current.renderMetrics = function (data) {
        // Rainfall
        Current.animateValue($("rainfall-value"), data.rainfallTodayMm, 1);
        sparkline(data.observations["24h"]?.rainfallMm || [], data.observations["24h"]?.labels);
        const rainTrend = data.trends?.rainfallVsAvgPct;
        const trendEl = $("rain-trend");
        if (Number.isFinite(rainTrend)) {
            trendEl.textContent = `${rainTrend >= 0 ? "↑" : "↓"} ${Math.abs(rainTrend)}%`;
            trendEl.className = `trend ${rainTrend > 0 ? "up" : "down"}`;
            $("rain-trend-label").textContent = "vs. daily average";
        } else {
            trendEl.textContent = "";
            $("rain-trend-label").textContent = "last 24 hours";
        }

        // Drainage capacity (higher = healthier)
        const cap = Number.isFinite(data.drainageCapacityPct) ? Math.min(100, Math.max(0, data.drainageCapacityPct)) : 0;
        Current.animateValue($("drainage-value"), cap, 0);
        $("drainage-bar").style.width = `${cap}%`;
        barClass($("drainage-bar"), cap < 30 ? "critical" : cap < 50 ? "watch" : "");
        const dTrend = data.trends?.drainageDeltaPct;
        $("drain-trend").textContent = Number.isFinite(dTrend) ? `${dTrend >= 0 ? "↑" : "↓"} ${Math.abs(dTrend)}%` : "";

        // Water level vs channel depth
        const depth = Current.CONFIG.channelDepthM;
        const level = Number.isFinite(data.waterLevelM) ? data.waterLevelM : 0;
        const ratio = Math.min(1, level / depth);
        Current.animateValue($("water-level-value"), level, 2);
        $("water-bar").style.width = `${ratio * 100}%`;
        barClass($("water-bar"), ratio > .75 ? "critical" : ratio > .5 ? "watch" : "");
        const state = ratio > .75 ? ["High", "critical"] : ratio > .5 ? ["Elevated", "up"] : ["Normal", "neutral"];
        $("water-state").textContent = state[0];
        $("water-state").className = `trend ${state[1]}`;
        $("water-depth-label").textContent = `of ${depth} m channel depth`;

        const wave = $("water-wave-bg");
        wave.style.setProperty("--water-fill", `${Math.round(ratio * 100)}%`);
        wave.className = `water-wave-bg ${ratio > .75 ? "critical" : ratio > .5 ? "watch" : ""}`;

        // Flood risk
        const risk = Current.RISK_LEVELS.includes(data.floodRisk) ? data.floodRisk : "Low";
        $("flood-risk-value").textContent = risk;
        $("risk-card").dataset.level = risk;
        document.documentElement.dataset.risk = risk; // tints the page background
        $("risk-note").textContent = RISK_NOTES[risk];
        const idx = Current.RISK_LEVELS.indexOf(risk);
        [...$("risk-scale").children].forEach((seg, i) => seg.classList.toggle("on", i <= idx));
    };
})();
