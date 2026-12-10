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

    Current.renderMetrics = function (data) {
        // Rainfall today
        Current.animateValue($("rainfall-value"), data.rainfallTodayMm, 1);
        sparkline(data.observations["24h"].rainfallMm, data.observations["24h"].labels);
        $("rain-trend").textContent = "";
        $("rain-trend-label").textContent = `${data.past24hMm} mm in the last 24 hours`;

        Current.animateValue($("next-value"), data.next24hMm, 1);
        $("next-note").textContent = data.next24hMm > 0 ? "forecast rainfall" : "no rain forecast";

        const month = data.observations["30d"].rainfallMm;
        Current.animateValue($("month-value"), month.reduce((a, b) => a + b, 0), 1);
        $("month-note").textContent = `${month.filter(v => v >= 1).length} rainy days`;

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
