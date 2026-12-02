/* Thin fetch wrapper for the backend. The browser never talks to ESP32 / weather APIs directly. */
Current.api = {
    async get(path, params = {}) {
        const url = new URL(Current.CONFIG.apiBaseUrl + path, window.location.origin);
        Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
        const response = await fetch(url, {headers: {Accept: "application/json"}});
        if (!response.ok) throw new Error(`API ${path} failed: ${response.status}`);
        return response.json();
    },
    // POST /api/alerts/:id/ack — wire up when the server stores alert state
    acknowledgeAlert(id) {
        return fetch(`${Current.CONFIG.apiBaseUrl}/alerts/${encodeURIComponent(id)}/ack`, {method: "POST"});
    }
};
