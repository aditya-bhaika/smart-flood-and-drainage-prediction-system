/* Precipitation gauge: animated arc + knob, colour zone by % of daily threshold. */
Current.renderMeter = function (rainfallMm) {
    const max = Current.CONFIG.dailyRainfallThresholdMm;
    const pct = Math.min(100, Math.max(0, rainfallMm / max * 100));
    const zone = pct < 33 ? "low" : pct < 66 ? "moderate" : "high";
    const label = {low: "Low intensity", moderate: "Moderate intensity", high: "High intensity"}[zone];

    Current.$("meter-panel").dataset.zone = zone;
    Current.$("meter-status").textContent = label;
    Current.$("meter-threshold").textContent = `${max} mm`;
    Current.$("meter-max-label").textContent = `${max} mm`;
    Current.$("meter-pct").textContent = `${Math.round(pct)}%`;
    document.querySelector(".meter").setAttribute("aria-label", `Precipitation today: ${rainfallMm.toFixed(1)} millimeters, ${label.toLowerCase()}.`);

    const fill = Current.$("meter-fill"), knob = Current.$("meter-knob");
    Current.animateValue(Current.$("meter-value"), rainfallMm, 1, 1000, value => {
        const p = Math.min(100, Math.max(0, value / max * 100));
        const angle = Math.PI * (1 - p / 100);
        fill.setAttribute("stroke-dasharray", `${p} 100`);
        knob.setAttribute("cx", (100 + 72 * Math.cos(angle)).toFixed(2));
        knob.setAttribute("cy", (130 - 72 * Math.sin(angle)).toFixed(2));
    });
};
