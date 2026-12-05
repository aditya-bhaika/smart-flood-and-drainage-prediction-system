/* Navbar behaviour: mobile menu, notification popover, scroll-spy active link, sliding pill. */
(function () {
    const $ = Current.$;
    const topbar = $("topbar");
    const nav = $("nav-links"), menuBtn = $("menu-toggle"), indicator = $("nav-indicator");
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

    function moveIndicator() {
        if (!indicator || window.innerWidth <= 900) return;
        const active = nav.querySelector("a.active");
        if (!active) {
            indicator.style.opacity = "0";
            return;
        }
        nav.classList.add("has-indicator");
        indicator.style.width = `${active.offsetWidth}px`;
        indicator.style.transform = `translateX(${active.offsetLeft}px)`;
        indicator.style.opacity = "1";
    }
    Current.syncNavIndicator = moveIndicator;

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

    // Scroll elevation on topbar
    const onScroll = () => {
        if (topbar) topbar.classList.toggle("scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, {passive: true});
    onScroll();

    // Scroll-spy
    const links = [...nav.querySelectorAll("a")];
    const targets = links.map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
    function setActive(id) {
        links.forEach(a => {
            const on = a.getAttribute("href") === `#${id}`;
            a.classList.toggle("active", on);
            on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
        });
        moveIndicator();
    }
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            entries.filter(e => e.isIntersecting).forEach(e => setActive(e.target.id));
        }, {rootMargin: "-25% 0px -65% 0px"});
        targets.forEach(t => observer.observe(t));
    }
    links.forEach(a => a.addEventListener("click", () => setActive(a.getAttribute("href").slice(1))));
    window.addEventListener("resize", moveIndicator, {passive: true});
    requestAnimationFrame(moveIndicator);
})();
