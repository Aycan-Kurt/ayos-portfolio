/* A short introduction after startup. It never opens or focuses an app window. */
(function () {
    "use strict";
    const card = document.getElementById("welcomeCard");
    const closeButton = document.getElementById("dismissWelcome");
    if (!card || !closeButton) return;
    // The animated guide character gives the greeting instead.
    if (document.body.dataset.guide === "on") { card.hidden = true; return; }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DISPLAY_TIME = 4000;
    const paused = new Set();
    let scheduled = false, shown = false, entered = false, dismissed = false;
    let remaining = DISPLAY_TIME, startedAt = 0, dismissTimer = null, enterTimer = null;

    function startCountdown() {
        if (!shown || !entered || dismissed || paused.size || dismissTimer !== null) return;
        startedAt = performance.now();
        dismissTimer = setTimeout(dismiss, Math.max(0, remaining));
    }
    function pause(reason) {
        paused.add(reason);
        if (dismissTimer !== null) {
            remaining = Math.max(0, remaining - (performance.now() - startedAt));
            clearTimeout(dismissTimer);
            dismissTimer = null;
        }
        card.classList.add("is-paused");
    }
    function resume(reason) {
        paused.delete(reason);
        if (paused.size) return;
        card.classList.remove("is-paused");
        startCountdown();
    }
    function dismiss() {
        if (dismissed || !shown) return;
        dismissed = true;
        shown = false;
        clearTimeout(dismissTimer);
        clearTimeout(enterTimer);
        dismissTimer = null;
        if (card.contains(document.activeElement)) {
            const returnFocus = document.getElementById("startButton") || document.querySelector(".desktop-icon");
            if (returnFocus) returnFocus.focus({ preventScroll: true });
        }
        card.classList.remove("is-visible");
        card.classList.add("is-leaving");
        setTimeout(function () { card.hidden = true; }, reduceMotion ? 0 : 180);
    }
    function show() {
        if (dismissed || shown) return;
        shown = true;
        card.hidden = false;
        card.classList.add("is-visible");
        if (document.hidden) pause("document");
        // Count four seconds of reading time after the entry transition completes.
        enterTimer = setTimeout(function () {
            entered = true;
            card.classList.add("is-counting");
            startCountdown();
        }, reduceMotion ? 0 : 240);
    }
    function scheduleWelcome() {
        if (scheduled) return;
        scheduled = true;
        const boot = document.getElementById("bootScreen");
        setTimeout(show, boot && !boot.hidden ? (reduceMotion ? 40 : 380) : 0);
    }

    closeButton.addEventListener("click", dismiss);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && shown) dismiss();
    });
    card.addEventListener("pointerenter", function (event) {
        if (event.pointerType !== "touch") pause("pointer");
    });
    card.addEventListener("pointerleave", function () { resume("pointer"); });
    card.addEventListener("focusin", function () { pause("focus"); });
    card.addEventListener("focusout", function () {
        setTimeout(function () { if (!card.contains(document.activeElement)) resume("focus"); }, 0);
    });
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) pause("document");
        else resume("document");
    });
    window.addEventListener("ayos:booted", scheduleWelcome, { once: true });
    if (!document.documentElement.classList.contains("booting")) scheduleWelcome();
})();
