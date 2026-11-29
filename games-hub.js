/* Tabs for the Game Corner. Each game is told when it becomes visible or hidden. */
(function () {
    "use strict";
    const tabs = Array.from(document.querySelectorAll(".hub-tab"));
    const KEY = "ayosLastGame";
    function select(game, focus) {
        tabs.forEach(function (tab) {
            const on = tab.dataset.game === game;
            tab.setAttribute("aria-selected", String(on));
            tab.tabIndex = on ? 0 : -1;
            document.getElementById(tab.getAttribute("aria-controls")).hidden = !on;
            if (on && focus) tab.focus();
        });
        document.body.dataset.game = game;
        try { localStorage.setItem(KEY, game); } catch (_) { /* optional */ }
        window.dispatchEvent(new CustomEvent("ayos:game-shown", { detail: { game } }));
    }
    tabs.forEach(function (tab, index) {
        tab.addEventListener("click", () => select(tab.dataset.game));
        tab.addEventListener("keydown", function (event) {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
            select(next.dataset.game, true);
        });
    });
    let last = "minesweeper";
    try { last = localStorage.getItem(KEY) || last; } catch (_) { /* optional */ }
    select(tabs.some(tab => tab.dataset.game === last) ? last : "minesweeper");
})();
