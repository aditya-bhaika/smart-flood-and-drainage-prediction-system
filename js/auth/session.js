/* Dashboard side of accounts: require sign-in, and keep saved locations in Cloud Firestore.
 * Without Firebase settings the dashboard stays open and saving is switched off. */
(function () {
    const $ = Current.$, esc = Current.escapeHtml;
    const note = text => { $("saved-message").textContent = text; $("saved-message").hidden = !text; };

    if (!Cloud.ready) {
        $("save-place").disabled = true;
        note(Cloud.configured
            ? "Could not reach the cloud database. Check your internet connection and reload."
            : "Cloud database not set up yet. Follow docs/FIREBASE_SETUP.md to turn on login and saving.");
        if (Cloud.configured) document.documentElement.classList.remove("auth-pending");
        return;
    }

    let places = [], collection, stop;

    function render() {
        note(places.length ? "" : "No saved locations yet. Pick a place on the map, then click “Save this location”.");
        $("saved-list").innerHTML = places.map(p => `<li>
            <div><strong>${esc(p.name)}</strong>
                <small>Last 12 months: ${esc(p.yearMm)} mm · 30 days: ${esc(p.monthMm)} mm · Risk: ${esc(p.floodRisk)} · Saved ${esc(new Date(p.savedAt).toLocaleDateString())}</small></div>
            <div class="saved-actions">
                <button class="btn btn-sm" type="button" data-view="${esc(p.id)}">View</button>
                <button class="btn btn-ghost btn-sm" type="button" data-delete="${esc(p.id)}">Delete</button>
            </div></li>`).join("");
    }

    const sum = series => Number((series?.rainfallMm || []).reduce((a, b) => a + b, 0).toFixed(1));

    $("save-place").addEventListener("click", async () => {
        const data = Current.state.data;
        if (!data || !collection) return Current.showToast("Wait for the data to load, then save.", "info");
        const {lat, lon, name} = data.place;
        try {
            // One record per place: saving again updates it
            await collection.doc(`${lat.toFixed(3)},${lon.toFixed(3)}`).set({
                name, lat, lon,
                savedAt: new Date().toISOString(),
                floodRisk: data.floodRisk,
                past24hMm: data.past24hMm,
                next24hMm: data.next24hMm,
                monthMm: sum(data.observations["30d"]),
                yearMm: sum(data.observations["12m"]),
                monthly: data.observations["12m"].labels.map((month, i) => ({month, rainMm: data.observations["12m"].rainfallMm[i]})),
                source: data.sources["12m"]
            });
            Current.showToast(`Saved ${name} to the cloud.`);
        } catch (error) {
            console.warn("Save failed:", error);
            Current.showToast("Could not save. Check the Firestore rules in the setup guide.", "triangle");
        }
    });

    $("saved-list").addEventListener("click", event => {
        const view = event.target.closest("[data-view]"), remove = event.target.closest("[data-delete]");
        if (view) {
            const p = places.find(x => x.id === view.dataset.view);
            if (p) Current.showOnMap(p.lat, p.lon, p.name);
        }
        if (remove) collection.doc(remove.dataset.delete).delete()
            .catch(error => { console.warn("Delete failed:", error); Current.showToast("Could not delete.", "triangle"); });
    });

    $("sign-out").addEventListener("click", () => {
        Cloud.remember.signedOut = true;
        window.location.replace("login.html");
    });

    Cloud.auth.onAuthStateChanged(user => {
        stop?.();
        if (!user) return window.location.replace("login.html");
        if (Cloud.remember.expired(user)) return Cloud.auth.signOut();  // then comes back here with no user
        if (Cloud.remember.signedOut) return window.location.replace("login.html");
        document.documentElement.classList.remove("auth-pending");
        const label = user.displayName || user.email || "User";
        $("user-avatar").textContent = label.slice(0, 2).toUpperCase();
        $("user-avatar").title = user.email || label;
        $("sign-out").hidden = false;
        collection = Cloud.db.collection("users").doc(user.uid).collection("locations");
        note("Loading your saved locations…");
        stop = collection.orderBy("savedAt", "desc").onSnapshot(snapshot => {
            places = snapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
            render();
        }, error => {
            console.warn("Could not read saved locations:", error);
            note("Could not read the cloud database. Create the Firestore database and publish firestore.rules.");
        });
    });
})();
