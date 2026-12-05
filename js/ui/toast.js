(function () {
    let timer;
    let remaining = 3000;
    let startedAt = 0;

    function startTimer(toast, ms) {
        window.clearTimeout(timer);
        remaining = ms;
        startedAt = Date.now();
        timer = window.setTimeout(() => toast.classList.remove("show"), ms);
    }

    Current.showToast = function (message, icon = "check") {
        const toast = Current.$("toast");
        const iconEl = Current.$("toast-icon");
        const textEl = Current.$("toast-text");
        const barEl = Current.$("toast-progress");
        const svgPath = Current.ICONS[icon] || Current.ICONS.info;

        iconEl.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none">${svgPath}</svg>`;
        iconEl.style.color = icon === "triangle" ? "var(--amber)" : icon === "check" ? "var(--teal)" : "var(--brand)";
        textEl.textContent = message;

        toast.classList.remove("show");
        void toast.offsetWidth;
        if (barEl) {
            barEl.style.animation = "none";
            void barEl.offsetWidth;
            barEl.style.animation = "";
        }
        toast.classList.add("show");
        startTimer(toast, 3000);
    };

    const toastEl = Current.$("toast");
    if (toastEl) {
        toastEl.addEventListener("mouseenter", () => {
            window.clearTimeout(timer);
            remaining = Math.max(400, remaining - (Date.now() - startedAt));
        });
        toastEl.addEventListener("mouseleave", () => {
            if (toastEl.classList.contains("show")) startTimer(toastEl, remaining);
        });
    }
})();
