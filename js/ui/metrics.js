/* The four headline cards. */
(function () {
    const $ = Current.$;
    const RISK_NOTES = {
        Low: "No action needed right now",
        Moderate: "Stay alert and keep monitoring",
        High: "Prepare response teams",
        Severe: "Immediate action advised"
    };

    function sparkline(values) {
        const max = Math.max(...values, 1), n = values.length;
        const pts = values.map((v, i) => [n > 1 ? i / (n - 1) * 100 : 50, 28 - v / max * 26]);
        const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
        const svg = $("spark-rain");
        svg.querySelector(".line").setAttribute("d", line);
        svg.querySelector(".area").setAttribute("d", `${line} L100 30 L0 30 Z`);
    }

    function barClass(el, cls) { el.className = cls || ""; }

    Current.renderMetrics = function (data) {
        // Rainfall
        Current.animateValue($("rainfall-value"), data.rainfallTodayMm, 1);
        sparkline(data.observations["24h"]?.rainfallMm || []);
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

        // Flood risk
        const risk = Current.RISK_LEVELS.includes(data.floodRisk) ? data.floodRisk : "Low";
        $("flood-risk-value").textContent = risk;
        $("risk-card").dataset.level = risk;
        $("risk-note").textContent = RISK_NOTES[risk];
        const idx = Current.RISK_LEVELS.indexOf(risk);
        [...$("risk-scale").children].forEach((seg, i) => seg.classList.toggle("on", i <= idx));
    };
})();
