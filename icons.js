/* Free-moving desktop icons. Drag a file anywhere and it stays there (saved per browser).
   Drop it on the Recycle Bin, press Delete, or right-click → "Move to Recycle Bin" to delete it. */
(function () {
    "use strict";
    const desktop = document.getElementById("desktop");
    const nav = document.querySelector(".desktop-icons");
    if (!desktop || !nav) return;
    const POS_KEY = "ayosIconPositions";
    const icons = Array.from(nav.querySelectorAll(".desktop-icon"));
    const byApp = app => icons.find(icon => icon.dataset.app === app);
    const bin = byApp("trash");
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const REMOVED_KEY = "ayosRemovedIcons";
    let removed = [];
    try { removed = JSON.parse(localStorage.getItem(REMOVED_KEY)) || []; } catch (_) { removed = []; }
    const saveRemoved = () => { try { localStorage.setItem(REMOVED_KEY, JSON.stringify(removed)); } catch (_) { /* ignore */ } };
    let positions = {};
    try { positions = JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (_) { positions = {}; }
    let size = { width: 112, height: 108 };
    let drag = null, menu = null;

    function savePositions() {
        try { localStorage.setItem(POS_KEY, JSON.stringify(positions)); } catch (_) { /* Positions last for this visit. */ }
    }
    function bounds() { return { width: desktop.clientWidth, height: desktop.clientHeight }; }
    function clampPosition(point) {
        const area = bounds();
        return { x: clamp(point.x, 4, Math.max(4, area.width - size.width - 4)), y: clamp(point.y, 4, Math.max(4, area.height - size.height - 4)) };
    }
    function setPosition(icon, point) {
        const p = clampPosition(point);
        icon.style.left = p.x + "px";
        icon.style.top = p.y + "px";
        icon.style.width = size.width + "px";
        icon.style.height = size.height + "px";
        return p;
    }
    function currentPosition(icon) { return { x: parseFloat(icon.style.left) || 0, y: parseFloat(icon.style.top) || 0 }; }
    // Remember every visible icon so deleting one never shuffles the others.
    function freezeAll() {
        icons.forEach(icon => { if (!icon.hidden) positions[icon.dataset.app] = currentPosition(icon); });
        savePositions();
    }

    // Measure the original CSS grid (it adapts to the screen) and use it as the default layout.
    function layout() {
        nav.classList.remove("is-free");
        icons.forEach(icon => { icon.style.left = icon.style.top = icon.style.width = icon.style.height = ""; });
        const origin = desktop.getBoundingClientRect(), defaults = {};
        icons.forEach(function (icon) {
            if (icon.hidden) return;
            const rect = icon.getBoundingClientRect();
            defaults[icon.dataset.app] = { x: rect.left - origin.left, y: rect.top - origin.top };
            size = { width: rect.width, height: rect.height };
        });
        nav.classList.add("is-free");
        icons.forEach(function (icon) {
            const app = icon.dataset.app;
            const saved = positions[app];
            const point = saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : defaults[app];
            if (point) setPosition(icon, point);
        });
        updateCount();
    }
    function updateCount() {
        const status = document.querySelector(".desktop-status > span:last-child");
        if (status) status.textContent = icons.filter(icon => !icon.hidden).length + " items · AyOS v2.0";
    }
    // Brings back permanently deleted desktop files too, and tidies everything into the grid.
    function resetLayout() {
        positions = {};
        savePositions();
        const inBin = window.AyOSTrash ? window.AyOSTrash.find("icon").map(item => item.data.app) : [];
        removed = [];
        saveRemoved();
        icons.forEach(icon => { if (!inBin.includes(icon.dataset.app)) icon.hidden = false; });
        layout();
        window.dispatchEvent(new Event("ayos:desktop-reset"));
        if (window.AyOS) window.AyOS.announce("Desktop icons are back in their neat grid.");
    }

    function overBin(x, y) {
        if (!bin || bin.hidden) return false;
        const rect = bin.getBoundingClientRect();
        return x >= rect.left - 6 && x <= rect.right + 6 && y >= rect.top - 6 && y <= rect.bottom + 6;
    }
    function highlightBin(on) { if (bin) bin.classList.toggle("is-drop-target", on); }

    function trashIcon(icon) {
        const app = icon.dataset.app;
        if (!icon || app === "trash" || icon.hidden || !window.AyOSTrash) return;
        freezeAll();
        const position = currentPosition(icon);
        if (window.AyOS && window.AyOS.states.has(app)) window.AyOS.closeWindow(app);
        icon.classList.add("is-trashing");
        if (bin) bin.classList.add("is-gulping");
        setTimeout(function () {
            icon.classList.remove("is-trashing", "is-selected");
            icon.hidden = true;
            updateCount();
            if (bin) bin.classList.remove("is-gulping");
        }, 260);
        window.AyOSTrash.add({
            type: "icon",
            name: icon.querySelector(".icon-name").textContent.trim(),
            icon: icon.querySelector(".icon-symbol").textContent.trim(),
            origin: "Desktop",
            data: { app, x: position.x, y: position.y }
        });
        if (window.AyOS) window.AyOS.announce("Moved to the Recycle Bin. Open it to restore.");
    }
    if (window.AyOSTrash) {
        window.AyOSTrash.register("icon", {
            restore(item) {
                const icon = byApp(item.data.app);
                if (!icon) return;
                icon.hidden = false;
                positions[item.data.app] = { x: item.data.x, y: item.data.y };
                savePositions();
                setPosition(icon, positions[item.data.app]);
                icon.classList.remove("is-restored");
                void icon.offsetWidth;
                icon.classList.add("is-restored");
                updateCount();
            },
            // Emptied desktop files stay gone until "Reset desktop icons" (desktop right-click menu).
            purge(item) { if (!removed.includes(item.data.app)) removed.push(item.data.app); saveRemoved(); }
        });
        removed.forEach(app => { const icon = byApp(app); if (icon && app !== "trash") icon.hidden = true; });
        // Icons deleted in an earlier visit stay deleted.
        window.AyOSTrash.find("icon").forEach(item => { const icon = byApp(item.data.app); if (icon) icon.hidden = true; });
    }

    /* ---------- dragging ---------- */
    icons.forEach(function (icon) {
        icon.addEventListener("pointerdown", function (event) {
            if (event.button !== 0) return;
            closeMenu();
            drag = { icon, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, origin: currentPosition(icon), moved: false };
            icon.setPointerCapture(event.pointerId);
        });
        icon.addEventListener("pointermove", function (event) {
            if (!drag || drag.icon !== icon || event.pointerId !== drag.pointerId) return;
            const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
            if (!drag.moved && Math.hypot(dx, dy) < 6) return;
            if (!drag.moved) {
                drag.moved = true;
                icon.classList.add("is-dragging");
                icons.forEach(other => other.classList.toggle("is-selected", other === icon));
            }
            setPosition(icon, { x: drag.origin.x + dx, y: drag.origin.y + dy });
            highlightBin(icon !== bin && overBin(event.clientX, event.clientY));
        });
        function finish(event) {
            if (!drag || drag.icon !== icon || event.pointerId !== drag.pointerId) return;
            const current = drag, moved = drag.moved;
            drag = null;
            icon.classList.remove("is-dragging");
            highlightBin(false);
            if (!moved) return;
            // Tell windows.js this was a move, not a click/double-click/tap.
            icon.dataset.justDragged = "1";
            setTimeout(() => { delete icon.dataset.justDragged; }, 350);
            if (event.type === "pointerup" && icon !== bin && overBin(event.clientX, event.clientY)) {
                // Remember where it was picked up, so Restore puts it back there.
                setPosition(icon, current.origin);
                trashIcon(icon);
                return;
            }
            positions[icon.dataset.app] = currentPosition(icon);
            savePositions();
        }
        icon.addEventListener("pointerup", finish);
        icon.addEventListener("pointercancel", finish);
        icon.addEventListener("lostpointercapture", finish);
        icon.addEventListener("keydown", function (event) {
            if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); trashIcon(icon); return; }
            // Alt + arrows nudge the focused icon for keyboard users.
            if (!event.altKey || !event.key.startsWith("Arrow")) return;
            event.preventDefault();
            const step = 12, p = currentPosition(icon);
            const moved = setPosition(icon, { x: p.x + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0), y: p.y + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0) });
            positions[icon.dataset.app] = moved;
            savePositions();
        });
        icon.addEventListener("contextmenu", function (event) {
            event.preventDefault();
            event.stopPropagation();
            icons.forEach(other => other.classList.toggle("is-selected", other === icon));
            openMenu(icon, event.clientX, event.clientY);
        });
    });

    /* ---------- icon context menu ---------- */
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    function openMenu(icon, x, y) {
        closeMenu();
        menu = document.createElement("div");
        menu.className = "desktop-menu icon-menu";
        menu.setAttribute("role", "menu");
        const actions = [["open", "↗   Open"]];
        if (icon === bin) {
            actions.push(["empty", "✕   Empty Recycle Bin"]);
        } else actions.push(["trash", "🗑   Move to Recycle Bin"]);
        actions.forEach(function ([action, label]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "menu-item";
            button.setAttribute("role", "menuitem");
            button.textContent = label;
            button.addEventListener("click", function () {
                closeMenu();
                if (action === "open" && window.AyOS) window.AyOS.openWindow(icon.dataset.app);
                else if (action === "trash") trashIcon(icon);
                else if (action === "empty" && window.AyOS) window.AyOS.openWindow("trash");
            });
            menu.appendChild(button);
        });
        document.body.appendChild(menu);
        menu.style.left = clamp(x, 8, window.innerWidth - menu.offsetWidth - 8) + "px";
        menu.style.top = clamp(y, 44, window.innerHeight - menu.offsetHeight - 84) + "px";
        menu.querySelector("button").focus();
    }
    document.addEventListener("pointerdown", function (event) { if (menu && !menu.contains(event.target)) closeMenu(); });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape") closeMenu(); });

    let resizeTimer;
    window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); });
    layout();
    // Fonts/emoji can change icon size right after load.
    window.addEventListener("load", layout);

    window.AyOSIcons = { layout, resetLayout, trashIcon, overBin, highlightBin, binRect: () => bin && !bin.hidden ? bin.getBoundingClientRect() : null };
})();
