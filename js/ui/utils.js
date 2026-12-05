Current.$ = id => document.getElementById(id);

Current.reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

Current.escapeHtml = function (value) {
    return String(value).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
};

Current.formatObservedTime = function (value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "time unavailable";
    return new Intl.DateTimeFormat(undefined, {hour: "numeric", minute: "2-digit"}).format(date);
};

Current.relativeTime = function (value) {
    const seconds = (Date.now() - new Date(value).getTime()) / 1000;
    if (!Number.isFinite(seconds)) return "unknown";
    if (seconds < 45) return "just now";
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`;
};

/* Smoothly count an element's number to a new value. onFrame(value) lets callers sync other visuals. */
Current.animateValue = function (el, to, decimals = 0, duration = 900, onFrame) {
    const from = el._value ?? 0;
    el._value = to;
    cancelAnimationFrame(el._raf);
    if (Current.reducedMotion() || from === to) {
        el.textContent = to.toFixed(decimals);
        if (onFrame) onFrame(to);
        return;
    }
    const start = performance.now();
    const step = now => {
        const p = Math.min(1, (now - start) / duration);
        const value = from + (to - from) * (1 - Math.pow(1 - p, 3));
        el.textContent = value.toFixed(decimals);
        if (onFrame) onFrame(value);
        if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
};

/* Sliding thumb indicator inside any .segmented control */
Current.syncSegmented = function (container) {
    if (!container) return;
    const active = container.querySelector('[aria-pressed="true"]');
    if (!active) return;
    let thumb = container.querySelector(".seg-thumb");
    if (!thumb) {
        thumb = document.createElement("span");
        thumb.className = "seg-thumb";
        thumb.setAttribute("aria-hidden", "true");
        container.prepend(thumb);
        container.classList.add("has-thumb");
    }
    const x = active.offsetLeft;
    const w = active.offsetWidth;
    if (w > 0) {
        thumb.style.width = `${w}px`;
        thumb.style.transform = `translateX(${x}px)`;
    }
};

/* Pointer-tracking spotlight glow on cards */
Current.attachSpotlight = function () {
    if (Current.reducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
    document.querySelectorAll(".card").forEach(card => {
        if (card.dataset.spotlight) return;
        card.dataset.spotlight = "1";
        card.addEventListener("mousemove", e => {
            const r = card.getBoundingClientRect();
            card.style.setProperty("--mx", `${e.clientX - r.left}px`);
            card.style.setProperty("--my", `${e.clientY - r.top}px`);
        }, {passive: true});
    });
};

Current.pulseElement = function (el) {
    if (!el || Current.reducedMotion()) return;
    el.classList.remove("is-updated");
    void el.offsetWidth;
    el.classList.add("is-updated");
};

Current.ICONS = {
    triangle: '<path d="M12 3 2.8 19h18.4L12 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9v4m0 3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    info: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5m0-8h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    check: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};

Current.emptyState = (text, icon = "check") =>
    `<div class="empty-state"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">${Current.ICONS[icon]}</svg><span>${Current.escapeHtml(text)}</span></div>`;
