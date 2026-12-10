/* Sign in / sign up page: email + password. */
(function () {
    const $ = id => document.getElementById(id);
    let mode = "signin";

    const MESSAGES = {
        "auth/configuration-not-found": "Authentication is not switched on yet. In the Firebase console open Authentication and click Get started.",
        "auth/invalid-credential": "Wrong email or password.",
        "auth/user-not-found": "Wrong email or password.",
        "auth/wrong-password": "Wrong email or password.",
        "auth/email-already-in-use": "That email already has an account. Sign in instead.",
        "auth/weak-password": "Use a password with at least 6 characters.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
        "auth/network-request-failed": "No internet connection.",
        "auth/operation-not-allowed": "This sign-in method is not switched on in the Firebase console.",
    };

    function show(text, ok = false) {
        $("auth-message").textContent = text;
        $("auth-message").hidden = !text;
        $("auth-message").classList.toggle("ok", ok);
    }

    function failed(error) {
        console.warn("Sign-in failed:", error.code);
        show(MESSAGES[error.code] || "Something went wrong. Please try again.");
    }

    async function run(action) {
        $("auth-submit").disabled = true;
        show("");
        try { await action(); } catch (error) { failed(error); }
        $("auth-submit").disabled = false;
    }

    document.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
        mode = button.dataset.mode;
        const signup = mode === "signup";
        document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        $("auth-title").textContent = $("auth-submit").textContent = signup ? "Create account" : "Sign in";
        $("confirm-wrap").hidden = !signup;
        $("confirm").required = signup;
        $("password").autocomplete = signup ? "new-password" : "current-password";
        $("forgot").hidden = signup;
        show("");
    }));

    if (!Cloud.ready) {
        show(Cloud.configured
            ? "Could not reach Firebase. Check your internet connection and reload."
            : "Login is not set up yet. Add your Firebase settings to js/firebase-config.js (see docs/FIREBASE_SETUP.md).");
        ["auth-submit", "forgot"].forEach(id => { $(id).disabled = true; });
        $("skip").hidden = Cloud.configured;
        $("auth-form").addEventListener("submit", e => e.preventDefault());
        return;
    }

    const openDashboard = () => {
        Cloud.remember.signedOut = false;
        window.location.replace("index.html");
    };
    let typed = false;  // true once the user submits their details on this page

    function showRemembered(user) {
        $("remembered").hidden = !user;
        $("credentials").hidden = !!user;
        $("auth-title").textContent = user ? "Welcome back" : "Sign in";
        if (user) $("continue").textContent = `Continue as ${user.displayName || user.email}`;
    }

    // Fires after sign-in, and straight away if this device is still remembered
    Cloud.auth.onAuthStateChanged(user => {
        if (!user) return showRemembered(null);
        if (typed) return openDashboard();
        if (Cloud.remember.expired(user)) return Cloud.auth.signOut();
        if (Cloud.remember.signedOut) return showRemembered(user);
        openDashboard();
    });

    $("continue").addEventListener("click", openDashboard);
    $("switch-account").addEventListener("click", async () => {
        await Cloud.auth.signOut();  // forgets this account on this device
        Cloud.remember.signedOut = false;
    });

    $("auth-form").addEventListener("submit", event => {
        event.preventDefault();
        const email = $("email").value.trim(), password = $("password").value;
        if (mode === "signup" && password !== $("confirm").value) return show("The two passwords do not match.");
        typed = true;
        run(() => mode === "signup"
            ? Cloud.auth.createUserWithEmailAndPassword(email, password)
            : Cloud.auth.signInWithEmailAndPassword(email, password));
    });
    $("forgot").addEventListener("click", () => {
        const email = $("email").value.trim();
        if (!email) return show("Type your email above, then click Forgot password.");
        run(async () => {
            await Cloud.auth.sendPasswordResetEmail(email);
            show("If that email has an account, a reset link is on its way.", true);
        });
    });
})();
