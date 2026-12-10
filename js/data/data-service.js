/* The ONLY place the dashboard asks for data: live weather for the chosen place (shape: schema.js). */
Current.savedPlace = function () {
    try {
        const place = JSON.parse(localStorage.getItem("current-place"));
        if (Number.isFinite(place?.lat) && Number.isFinite(place?.lon)) return place;
    } catch (e) { /* storage blocked or corrupt: use the default */ }
    return Current.CONFIG.defaultPlace;
};

Current.savePlace = function (place) {
    try { localStorage.setItem("current-place", JSON.stringify(place)); } catch (e) { /* not essential */ }
};

Current.loadDashboardData = async function ({lat, lon}) {
    return Current.validateDashboardData(await Current.api.get("/dashboard", {lat: lat.toFixed(4), lon: lon.toFixed(4)}));
};
