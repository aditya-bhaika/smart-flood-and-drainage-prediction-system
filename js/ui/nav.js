/* Navbar behaviour: mobile menu, notification popover, scroll-spy active link. */
(function () {
    const $ = Current.$;
    const nav = $("nav-links"), menuBtn = $("menu-toggle");
    const pop = $("notif-popover"), bell = $("notification-button");

    function setMenu(open) {
        nav.classList.toggle("open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
    }
    function setPopover(open) {
        pop.classList.toggle("open", open);
        bell.setAttribute("aria-expanded", String(open));
    }
    Current.closePopover = () => setPopover(false);

    menuBtn.addEventListener("click", () => { setPopover(false); setMenu(!nav.classList.contains("open")); });
    nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
    bell.addEventListener("click", e => { e.stopPropagation(); setMenu(false); setPopover(!pop.classList.contains("open")); });
    pop.addEventListener("click", e => e.stopPropagation());
    $("notif-view-all").addEventListener("click", () => setPopover(false));
    document.addEventListener("click", () => { setPopover(false); });
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (pop.classList.contains("open")) { setPopover(false); bell.focus(); }
        setMenu(false);
    });

    // Scroll-spy
    const links = [...nav.querySelectorAll("a")];
    const targets = links.map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    function setActive(id) {
        links.forEach(a => {
            const on = a.getAttribute("href") === `#${id}`;
            a.classList.toggle("active", on);
            on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
        });
    }
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.filter(e => e.isIntersecting).forEach(e => setActive(e.target.id));
        }, {rootMargin: "-25% 0px -65% 0px"});
        targets.forEach(t => observer.observe(t));
    }
    links.forEach(a => a.addEventListener("click", () => setActive(a.getAttribute("href").slice(1))));
})();
