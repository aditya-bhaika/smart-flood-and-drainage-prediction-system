(function () {
    let timer;
    Current.showToast = function (message) {
        const toast = Current.$("toast");
        toast.textContent = message;
        toast.classList.add("show");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => toast.classList.remove("show"), 3000);
    };
})();
