/* Precipitation gauge: animated arc + knob, colour zone by % of daily threshold. */
Current.$("meter-ticks").innerHTML = Array.from({length: 11}, (_, i) => {
    const angle = Math.PI * (1 - i / 10), major = i % 5 === 0, outer = major ? 93 : 90;
    const at = r => [(100 + r * Math.cos(angle)).toFixed(1), (130 - r * Math.sin(angle)).toFixed(1)];
    const [x1, y1] = at(84), [x2, y2] = at(outer);
    return `<line class="${major ? "major" : ""}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}).join("");

Current.renderMeter = function (rainfallMm) {
    const max = Current.CONFIG.dailyRainfallThresholdMm;
    const pct = Math.min(100, Math.max(0, rainfallMm / max * 100));
    const zone = pct < 33 ? "low" : pct < 66 ? "moderate" : "high";
    const label = {low: "Low intensity", moderate: "Moderate intensity", high: "High intensity"}[zone];

    Current.$("meter-panel").dataset.zone = zone;
    Current.$("meter-status").textContent = label;
    Current.$("meter-threshold").textContent = `${max} mm`;
    Current.$("meter-max-label").textContent = `${max} mm`;
    Current.$("meter-mid-label").textContent = `${max / 2} mm`;
    Current.$("meter-pct").textContent = `${Math.round(pct)}%`;
    document.querySelector(".meter").setAttribute("aria-label", `Precipitation today: ${rainfallMm.toFixed(1)} millimeters, ${label.toLowerCase()}.`);

    const fill = Current.$("meter-fill"), knob = Current.$("meter-knob"), halo = Current.$("meter-knob-halo");
    Current.animateValue(Current.$("meter-value"), rainfallMm, 1, 1000, value => {
        const p = Math.min(100, Math.max(0, value / max * 100));
        const angle = Math.PI * (1 - p / 100);
        fill.setAttribute("stroke-dasharray", `${p} 100`);
        knob.setAttribute("cx", (100 + 72 * Math.cos(angle)).toFixed(2));
        knob.setAttribute("cy", (130 - 72 * Math.sin(angle)).toFixed(2));
        halo.setAttribute("cx", knob.getAttribute("cx"));
        halo.setAttribute("cy", knob.getAttribute("cy"));
    });
};
