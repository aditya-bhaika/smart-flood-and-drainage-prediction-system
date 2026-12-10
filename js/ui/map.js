/* Alert map: click anywhere to see that spot's rain alert and rainfall data.
 * Leaflet + OpenStreetMap tiles (no key). Data comes from GET /api/point. */
(function () {
    const $ = Current.$, esc = Current.escapeHtml;
    const panel = $("map-detail");
    const COLORS = {none: "#0c9a7f", watch: "#c98310", warning: "#dd5f28", severe: "#d64040"};
    const TAGS = {none: "No rain alert", watch: "Rain watch", warning: "Rain warning", severe: "Severe rain"};
    const OFFICIAL = {red: "severe", orange: "warning", yellow: "watch"};
    let map, pin, request = 0;

    const message = text => { panel.innerHTML = `<p class="map-hint">${esc(text)}</p>`; };
    const stat = (label, value) => `<div><div class="stat-label">${label}</div><div class="stat-value">${value}</div></div>`;
    const monthName = m => new Date(`${m}-15T00:00:00Z`).toLocaleDateString(undefined, {month: "short", timeZone: "UTC"});
    const marker = (latlng, level) => L.circleMarker(latlng, {radius: 10, color: "#fff", weight: 3, fillColor: COLORS[level] || "#3b6cf4", fillOpacity: 1});

    function bars(items) {
        const max = Math.max(...items.map(i => i.value), 1);
        return `<div class="area-months">${items.map(i => `<div class="area-month" title="${esc(i.title)}">
            <span class="area-value">${i.shown}</span>
            <span class="area-track"><span style="height:${i.value / max * 100}%"></span></span>
            <span class="area-label">${esc(i.label)}</span></div>`).join("")}</div>`;
    }

    function officialBlock({status, alerts}) {
        if (status === "outside") return '<p class="map-hint">Official warnings are available for places in India only.</p>';
        const cards = alerts.map(w => `<div class="map-alert" data-level="${OFFICIAL[w.color] || "none"}">
            <strong>${esc(w.level)}: ${esc(w.event)}</strong>
            <p>${esc(w.message)}</p>
            <p><small>${esc(w.issuer)} · valid until ${esc(new Date(w.ends).toLocaleString(undefined, {day: "numeric", month: "short", hour: "numeric", minute: "2-digit"}))} ·
                <a href="${esc(w.link)}" target="_blank" rel="noopener">Official notice</a></small></p>
        </div>`).join("");
        const problem = status === "unavailable" || status === "partial"
            ? '<p class="map-hint">Could not check all official warnings. See <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener">sachet.ndma.gov.in</a>.</p>'
            : "";
        return cards + problem || '<p class="map-hint">No official warning in force for this place.</p>';
    }

    function render(data, name) {
        const {alert, next, monthly} = data;
        // Next 24 hours in 3-hour blocks, labelled with the local time at that spot
        const blocks = [];
        for (let i = 0; i < next.length; i += 3) {
            const mm = next.slice(i, i + 3).reduce((sum, h) => sum + h.rain_mm, 0);
            const time = next[i].time.slice(11, 16);
            blocks.push({value: mm, shown: mm.toFixed(mm && mm < 10 ? 1 : 0), label: time.slice(0, 2) + "h", title: `From ${time}: ${mm.toFixed(1)} mm`});
        }
        panel.innerHTML = `
            <h3 class="map-place">${esc(name)}</h3>
            <h4 class="area-heading map-first">Official warnings (NDMA)</h4>
            ${officialBlock(data.official)}
            <h4 class="area-heading">Rain estimate</h4>
            <div class="map-alert" data-level="${esc(alert.level)}">
                <strong>${esc(alert.title)}</strong>
                <p>${esc(alert.message)}</p>
            </div>
            <div class="area-stats">
                ${stat("Past 24 hours", `${data.past_24h_mm} <small>mm</small>`)}
                ${stat("Next 24 hours", `${data.next_24h_mm} <small>mm</small>`)}
                ${stat("Temperature", `${data.temperature_c ?? "–"} <small>°C</small>`)}
                ${stat("Humidity", `${data.humidity_pct ?? "–"} <small>%</small>`)}
                ${stat("Wind", `${data.wind_kmh ?? "–"} <small>km/h</small>`)}
            </div>
            <p class="map-hint">Temperature, humidity and wind: ${esc(data.conditions_source)}</p>
            <h4 class="area-heading">Rain expected, next 24 hours (mm)</h4>
            ${blocks.some(b => b.value > 0) ? bars(blocks) : '<p class="map-hint">No rain expected.</p>'}
            ${monthly.length ? `<h4 class="area-heading">Rainfall by month, last 12 months (mm)</h4>
            <p class="map-hint">Source: ${esc(data.monthly_source)}</p>
            ${bars(monthly.map(m => ({value: m.rain_mm, shown: Math.round(m.rain_mm), label: monthName(m.month), title: `${m.month}: ${m.rain_mm} mm`})))}` : ""}`;
    }

    // fromUser: also switch the rest of the dashboard to this place
    async function check(lat, lon, name, fromUser = true) {
        const mine = ++request;
        const label = name || `${lat.toFixed(3)}, ${lon.toFixed(3)}`;
        pin?.remove();
        pin = marker([lat, lon]).addTo(map);
        message(`Checking ${label}…`);
        if (fromUser) document.dispatchEvent(new CustomEvent("current:place", {detail: {lat, lon, name: label}}));
        try {
            const data = await Current.api.get("/point", {lat: lat.toFixed(4), lon: lon.toFixed(4)});
            if (mine !== request) return;
            const official = data.official.alerts[0];
            const level = official ? OFFICIAL[official.color] || "none" : data.alert.level;
            pin.setStyle({fillColor: COLORS[level]}).bindTooltip(official ? "Official warning" : TAGS[level], {permanent: true, direction: "top", offset: [0, -10]});
            render(data, label);
        } catch (error) {
            if (mine !== request) return;
            console.warn("Point check failed:", error);
            message("Could not get the weather for that spot. Check your internet connection and click again.");
        }
    }

    async function search(event) {
        event.preventDefault();
        const query = $("map-query").value.trim();
        if (!query) return;
        try {
            const [place] = await Current.api.get("/search", {q: query});
            if (!place) return message(`No place found for "${query}". Try a city name.`);
            map.setView([place.latitude, place.longitude], 11);
            check(place.latitude, place.longitude, [place.name, place.admin1, place.country].filter(Boolean).join(", "));
        } catch (error) {
            console.warn("Search failed:", error);
            message("Search is not working right now. You can still click on the map.");
        }
    }

    Current.showOnMap = (lat, lon, name) => {
        if (!map) return;
        map.setView([lat, lon], 11);
        check(lat, lon, name);
        $("map").scrollIntoView({behavior: "smooth"});
    };

    if (window.location.protocol === "file:")
        return message("Start the server (python3 server/server.py) and open http://localhost:8000 to use the map.");
    if (!window.L)
        return message("The map could not load. Check your internet connection and reload the page.");

    const home = Current.savedPlace();
    map = L.map("alert-map", {worldCopyJump: true}).setView([home.lat, home.lon], 10);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.on("click", e => {
        const {lat, lng} = e.latlng.wrap();
        check(lat, lng);
    });
    $("map-search").addEventListener("submit", search);
    check(home.lat, home.lon, home.name, false);
})();
