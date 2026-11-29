/* A brief visual startup; it never waits for remote assets or an application. */
(function () {
    "use strict";
    const screen = document.getElementById("bootScreen");
    const root = document.documentElement;
    if (!screen) { root.classList.remove("booting"); return; }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = Number.isFinite(window.ayosBootStartedAt) ? window.ayosBootStartedAt : performance.now();
    const duration = reduceMotion ? 120 : 1200;
    let finished = false;
    let timer;

    function finish() {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        root.classList.remove("booting");
        screen.classList.add("is-finished");
        document.removeEventListener("keydown", skip, true);
        screen.removeEventListener("pointerdown", skip);
        window.dispatchEvent(new Event("ayos:booted"));
        setTimeout(function () { screen.hidden = true; }, reduceMotion ? 30 : 360);
    }
    function skip(event) {
        event.preventDefault();
        event.stopPropagation();
        finish();
    }
    screen.addEventListener("pointerdown", skip);
    document.addEventListener("keydown", skip, true);
    timer = setTimeout(finish, Math.max(0, duration - (performance.now() - began)));
    window.AyOSBoot = { finish };
})();
