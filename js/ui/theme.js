/* Light / dark theme. Initial value is set by the inline script in <head>. */
(function () {
    const root = document.documentElement;
    const button = Current.$("theme-toggle");
    const meta = document.querySelector('meta[name="theme-color"]');

    function apply(theme) {
        root.dataset.theme = theme;
        button.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
        if (meta) meta.content = theme === "dark" ? "#0b1220" : "#f3f5fa";
        try { localStorage.setItem("current-theme", theme); } catch (e) { /* private mode */ }
        document.dispatchEvent(new CustomEvent("current:themechange"));
    }

    button.addEventListener("click", () => apply(root.dataset.theme === "dark" ? "light" : "dark"));
    apply(root.dataset.theme === "dark" ? "dark" : "light");
})();
