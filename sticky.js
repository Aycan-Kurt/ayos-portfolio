/* A draggable desktop reminder sharing the Tasks app's saved task objects. */
(function () {
    "use strict";
    const note = document.getElementById("stickyNote");
    const handle = document.getElementById("stickyHandle");
    const preview = document.getElementById("stickyTaskPreview");
    const counter = document.getElementById("stickyTaskCount");
    if (!note || !handle || !preview || !counter) return;
    note.title = "Double-click to open Tasks. Click a checkbox to complete a task.";
    const caption = note.querySelector(".note-caption");
    if (caption) caption.textContent = "Double-click to open · Tick a box to finish.";

    const TASKS_KEY = "ayosTasks", POSITION_KEY = "ayosStickyPosition";
    const MARGIN = 12, DOCK_SPACE = 105, DRAG_THRESHOLD = 6;
    const completing = new Set();
    let drag = null, suppressUntil = 0, wasHidden = note.offsetWidth === 0;
    const feedback = document.createElement("p");
    feedback.id = "stickyTaskStatus";
    feedback.className = "sticky-feedback";
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    preview.after(feedback);

    function readTasks() {
        try {
            const tasks = typeof window.AyOSReadTasks === "function"
                ? window.AyOSReadTasks() : JSON.parse(localStorage.getItem(TASKS_KEY));
            return Array.isArray(tasks) ? tasks : [];
        } catch (_) { return []; }
    }

    function tickArtwork() {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 30 30");
        svg.setAttribute("aria-hidden", "true");
        svg.classList.add("sticky-check-art");
        // The pencil's tip follows the same three points as the green check.
        svg.innerHTML = '<path class="sticky-check-line" d="M5 14 L11 20 L24 6" pathLength="1" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<g class="sticky-writing-pencil"><path d="M2-6 13-17 17-13 6-2Z" fill="#efcc69" stroke="#8e7044" stroke-width=".8"/><path d="M13-17 16-20 20-16 17-13Z" fill="#e7a2ba" stroke="#956879" stroke-width=".8"/><path d="M0 0 2-6 6-2Z" fill="#f3d3ae"/><path d="M0 0 1-3 3-1Z" fill="#514769"/><path d="M5-6 14-15" stroke="#fff3bd" stroke-width="1.2"/></g>';
        return svg;
    }

    async function completeTask(task, row, checkbox) {
        const key = String(task.id);
        if (completing.has(key)) return;
        completing.add(key);
        checkbox.disabled = true;
        checkbox.classList.add("is-saving");
        checkbox.setAttribute("aria-busy", "true");
        feedback.textContent = "";
        try {
            if (!window.AyOS || typeof window.AyOS.completeTask !== "function") throw new Error("Tasks is not ready");
            const saved = await window.AyOS.completeTask(task.id);
            if (saved !== true) throw new Error("Task was not saved");
            checkbox.classList.remove("is-saving");
            checkbox.classList.add("is-complete");
            checkbox.setAttribute("aria-checked", "true");
            checkbox.setAttribute("aria-busy", "false");
            row.classList.add("is-complete");
            feedback.textContent = 'Completed: ' + task.title;
            const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            await new Promise(resolve => setTimeout(resolve, reduceMotion ? 120 : 760));
        } catch (_) {
            checkbox.disabled = false;
            checkbox.classList.remove("is-saving");
            checkbox.setAttribute("aria-busy", "false");
            feedback.textContent = "Couldn't save that task. Please try again.";
        } finally {
            completing.delete(key);
            // Storage/messages may arrive while the check is being drawn. Render only
            // when every active drawing has finished, so no animation is cut short.
            if (!completing.size) renderPreview();
        }
    }

    function renderPreview() {
        if (completing.size) return;
        const allTasks = readTasks();
        const pending = allTasks.filter(task => task && typeof task.title === "string" && !task.completed);
        preview.replaceChildren();
        counter.textContent = pending.length === 1 ? "1 task remaining" : pending.length + " tasks remaining";
        if (!pending.length) {
            const message = document.createElement("p");
            message.className = "sticky-empty";
            message.textContent = allTasks.length ? "All caught up! ✨" : "No tasks yet. Add your first one! ✨";
            preview.appendChild(message);
        } else {
            pending.slice(0, 3).forEach(function (task) {
                const row = document.createElement("div");
                row.className = "sticky-task-row";
                row.dataset.taskId = String(task.id);
                const checkbox = document.createElement("button");
                checkbox.type = "button";
                checkbox.className = "sticky-task-check";
                checkbox.setAttribute("role", "checkbox");
                checkbox.setAttribute("aria-checked", "false");
                checkbox.setAttribute("aria-label", "Complete " + task.title);
                checkbox.title = "Mark as completed";
                checkbox.appendChild(tickArtwork());
                if (typeof task.id !== "string" && typeof task.id !== "number") {
                    checkbox.disabled = true;
                    checkbox.title = "Open Tasks to update this item";
                }
                checkbox.addEventListener("click", function (event) {
                    event.preventDefault();
                    event.stopPropagation();
                    completeTask(task, row, checkbox);
                });
                checkbox.addEventListener("dblclick", function (event) { event.preventDefault(); event.stopPropagation(); });
                const title = document.createElement("span");
                title.className = "sticky-task-title";
                title.textContent = task.title;
                title.title = task.title;
                const priority = ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Medium";
                const badge = document.createElement("span");
                badge.className = "sticky-task-priority priority-" + priority.toLowerCase();
                badge.textContent = priority;
                row.append(checkbox, title, badge);
                preview.appendChild(row);
            });
        }
        const rectangle = note.getBoundingClientRect();
        if (note.offsetWidth > 0 && note.style.left && note.style.top) moveTo(rectangle.left, rectangle.top);
    }

    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    function moveTo(x, y) {
        const width = note.offsetWidth, height = note.offsetHeight;
        if (!width || !height) return;
        const top = MARGIN + 38;
        const maxX = Math.max(MARGIN, window.innerWidth - width - MARGIN);
        const maxY = Math.max(top, window.innerHeight - height - 86);
        note.style.left = clamp(x, MARGIN, maxX) + "px";
        note.style.top = clamp(y, top, maxY) + "px";
        note.style.right = note.style.bottom = "auto";
    }
    function savePosition() {
        try {
            localStorage.setItem(POSITION_KEY, JSON.stringify({ x: parseFloat(note.style.left), y: parseFloat(note.style.top) }));
        } catch (_) { /* Moving the note also works without storage. */ }
    }
    function restorePosition() {
        if (!note.offsetWidth) return;
        let saved;
        try { saved = JSON.parse(localStorage.getItem(POSITION_KEY)); } catch (_) { /* Use its default corner. */ }
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) moveTo(saved.x, saved.y);
        else moveTo(window.innerWidth - note.offsetWidth - 20, window.innerHeight - note.offsetHeight - DOCK_SPACE);
    }

    handle.addEventListener("pointerdown", function (event) {
        if (event.button !== 0 || event.target.closest("button, a, input")) return;
        const rectangle = note.getBoundingClientRect();
        drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: rectangle.left, top: rectangle.top, moved: false };
        handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", function (event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        drag.moved = true;
        moveTo(drag.left + dx, drag.top + dy);
        const overBin = window.AyOSIcons && window.AyOSIcons.overBin(event.clientX, event.clientY);
        note.classList.toggle("is-over-bin", !!overBin);
        if (window.AyOSIcons) window.AyOSIcons.highlightBin(!!overBin);
    });
    function finishDrag(event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const dropOnBin = drag.moved && event.type === "pointerup" && window.AyOSIcons && window.AyOSIcons.overBin(event.clientX, event.clientY);
        note.classList.remove("is-over-bin");
        if (window.AyOSIcons) window.AyOSIcons.highlightBin(false);
        if (dropOnBin) {
            moveTo(drag.left, drag.top); // It comes back to where it was picked up from.
            savePosition();
            trashNote();
        } else if (drag.moved) { savePosition(); }
        if (drag.moved) suppressUntil = performance.now() + 450;
        drag = null;
    }

    // The whole to-do note can be thrown into the Recycle Bin and restored later.
    function trashNote() {
        if (!window.AyOSTrash || note.hidden) return;
        note.classList.add("is-trashing");
        setTimeout(function () { note.classList.remove("is-trashing"); note.hidden = true; }, 260);
        window.AyOSTrash.add({ type: "sticky", name: "To-do list (sticky note)", icon: "🗒️", origin: "Desktop", data: { x: parseFloat(note.style.left), y: parseFloat(note.style.top) } });
        if (window.AyOS) window.AyOS.announce("Your to-do note is in the Recycle Bin.");
    }
    if (window.AyOSTrash) {
        window.AyOSTrash.register("sticky", {
            restore(item) {
                note.hidden = false;
                if (item.data && Number.isFinite(item.data.x)) { moveTo(item.data.x, item.data.y); savePosition(); }
                else restorePosition();
                renderPreview();
                note.classList.remove("is-restored"); void note.offsetWidth; note.classList.add("is-restored");
            },
            purge() {
                try { localStorage.setItem("ayosStickyRemoved", "1"); localStorage.removeItem(POSITION_KEY); } catch (_) { /* ignore */ }
            }
        });
        let removedForGood = false;
        try { removedForGood = localStorage.getItem("ayosStickyRemoved") === "1"; } catch (_) { /* ignore */ }
        if (removedForGood || window.AyOSTrash.find("sticky").length) note.hidden = true;
        window.addEventListener("ayos:desktop-reset", function () {
            try { if (localStorage.getItem("ayosStickyRemoved") !== "1") return; localStorage.removeItem("ayosStickyRemoved"); } catch (_) { return; }
            note.hidden = false;
            restorePosition();
            renderPreview();
        });
    }
    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);
    handle.addEventListener("lostpointercapture", finishDrag);
    note.addEventListener("click", function (event) {
        if (performance.now() < suppressUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
    note.addEventListener("keydown", function (event) {
        if (event.key === "Delete" && event.target === handle) { event.preventDefault(); trashNote(); }
    });
    handle.tabIndex = 0;
    handle.setAttribute("aria-label", "To-do note. Drag to move, drop on the Recycle Bin or press Delete to delete it.");
    note.addEventListener("dblclick", function (event) {
        if (performance.now() < suppressUntil || event.target.closest("button, a, input, select, textarea")) return;
        event.preventDefault();
        event.stopPropagation();
        if (window.AyOS) window.AyOS.openWindow("tasks");
    });

    window.addEventListener("resize", function () {
        // A display:none mobile note has a zero rectangle; preserve its desktop corner.
        if (!note.offsetWidth) { wasHidden = true; return; }
        if (wasHidden) { wasHidden = false; restorePosition(); return; }
        const rectangle = note.getBoundingClientRect();
        moveTo(rectangle.left, rectangle.top);
    });
    window.addEventListener("pageshow", renderPreview);
    window.addEventListener("focus", renderPreview);
    window.addEventListener("ayos:tasks-changed", renderPreview);
    window.addEventListener("storage", event => { if (event.key === TASKS_KEY) renderPreview(); });
    renderPreview();
    restorePosition();
})();
