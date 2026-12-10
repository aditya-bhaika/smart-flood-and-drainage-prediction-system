/* Starts Firebase if it is configured. Two separate services:
 *   Authentication  → login data (emails and passwords)
 *   Cloud Firestore → weather data for saved locations */
window.Cloud = (function () {
    const config = window.FIREBASE_CONFIG || {};
    const configured = ["apiKey", "authDomain", "projectId", "appId"].every(key => config[key]);
    if (!configured) return {configured, ready: false};
    if (!window.firebase) return {configured, ready: false};  // SDK blocked or offline
    firebase.initializeApp(config);
    return {configured, ready: true, auth: firebase.auth(), db: firebase.firestore ? firebase.firestore() : null};
})();

/* "Remember me" for 10 days: signing out keeps this device remembered, so coming back is one click.
 * No password is stored here; Firebase keeps the session. After 10 days it ends for real. */
Cloud.remember = {
    days: 10,
    expired(user) {
        const signedIn = Date.parse(user.metadata?.lastSignInTime);  // last time the password was entered
        return !(Date.now() - signedIn < this.days * 24 * 3600 * 1000);
    },
    get signedOut() {
        try { return localStorage.getItem("current-signed-out") === "1"; } catch (e) { return false; }
    },
    set signedOut(value) {
        try { value ? localStorage.setItem("current-signed-out", "1") : localStorage.removeItem("current-signed-out"); } catch (e) { }
    }
};
