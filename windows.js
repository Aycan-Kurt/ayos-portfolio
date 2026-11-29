/* AyOS desktop. Applications retain their content while their windows are hidden. */
(function () {
    "use strict";
    const desktop = document.getElementById("desktop");
    const layer = document.getElementById("windowsLayer");
    if (!desktop || !layer) return;
    const apps = {
        about: { title: "About Me", icon: "👩🏻‍💻", width: 850, height: 580 },
        projects: { title: "Projects", icon: "📁", src: "myprojects.html?app=1", width: 940, height: 650 },
        tasks: { title: "Tasks", icon: "✅", src: "todo.html?app=1", width: 880, height: 650 },
        contact: { title: "Contact", icon: "✉️", src: "contact.html?app=1", width: 800, height: 620 },
        education: { title: "Education", icon: "🎓", width: 750, height: 410 },
        skills: { title: "Skills", icon: "⚙️", width: 730, height: 520 },
        experience: { title: "Experience", icon: "💼", width: 800, height: 590 },
        training: { title: "Training & Certifications", icon: "🏆", width: 740, height: 440 },
        journey: { title: "My Journey", icon: "🚀", width: 760, height: 610 },
        cv: { title: "My CV.pdf", icon: "📄", src: "Aycan_Kurt_CV.pdf", width: 850, height: 680 },
        games: { title: "Games", icon: "🎮", src: "games.html?app=1", width: 780, height: 760 },
        camera: { title: "Camera", icon: "📷", width: 780, height: 620 },
        gallery: { title: "Gallery", icon: "🖼️", width: 820, height: 600 },
        trash: { title: "Recycle Bin", icon: "🗑️", width: 680, height: 500 }
    };
    function emit(name, id) { window.dispatchEvent(new CustomEvent(name, { detail: { id, element: states.get(id) && states.get(id).element } })); }
    const states = new Map();
    const runningApps = document.getElementById("runningApps");
    const activeLabel = document.getElementById("activeAppLabel");
    const startButton = document.getElementById("startButton");
    const startMenu = document.getElementById("startMenu");
    const desktopMenu = document.getElementById("desktopMenu");
    const calendar = document.getElementById("calendarPanel");
    const clockButton = document.getElementById("clockButton");
    let activeId = null, highestZ = 1, openingCount = 0, desktopGroup = [], toastTimer, interaction = null;
    let tasksPreview = null;
    const taskRequests = new Map();
    let taskRequestNumber = 0;
    let savedGeometry = {};
    try { savedGeometry = JSON.parse(localStorage.getItem("ayosWindowGeometry")) || {}; } catch (_) { /* Storage is optional. */ }
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const workArea = () => ({ width: layer.clientWidth, height: layer.clientHeight });

    function fitRect(rect) {
        const area = workArea(), margin = area.width < 600 ? 4 : 10;
        const maxWidth = Math.max(0, area.width - margin * 2), maxHeight = Math.max(0, area.height - margin * 2);
        const width = clamp(rect.width, Math.min(340, maxWidth), maxWidth);
        const height = clamp(rect.height, Math.min(240, maxHeight), maxHeight);
        return { x: clamp(rect.x, margin, area.width - width - margin), y: clamp(rect.y, margin, area.height - height - margin), width, height };
    }
    function place(state, rect) {
        state.rect = { ...rect };
        Object.assign(state.element.style, { left: rect.x + "px", top: rect.y + "px", width: rect.width + "px", height: rect.height + "px" });
    }
    function rememberGeometry(state) {
        if (state.maximized) return;
        savedGeometry[state.id] = state.rect;
        try { localStorage.setItem("ayosWindowGeometry", JSON.stringify(savedGeometry)); } catch (_) { /* Keep working without storage. */ }
    }
    function defaultRect(app) {
        const area = workArea(), offset = (openingCount++ % 5) * 26;
        return fitRect({ x: (area.width - app.width) / 2 + offset, y: Math.max(28, (area.height - app.height) / 2) + offset, width: app.width, height: app.height });
    }
    function announce(message) {
        const toast = document.getElementById("desktopToast");
        clearTimeout(toastTimer);
        toast.textContent = message;
        toast.hidden = false;
        toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
    }
    function closePanels() {
        startMenu.hidden = desktopMenu.hidden = calendar.hidden = true;
        startButton.setAttribute("aria-expanded", "false");
        clockButton.setAttribute("aria-expanded", "false");
    }
    function resetDesktopGroup() {
        desktopGroup = [];
        document.getElementById("showDesktopButton").setAttribute("aria-pressed", "false");
    }

    // The taskbar distinguishes closed, minimized and foreground applications.
    function renderTaskbar() {
        states.forEach(function (state) {
            if (state.status === "closed") {
                if (state.taskButton) state.taskButton.remove();
                state.taskButton = null;
                return;
            }
            if (!state.taskButton) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "taskbar-app";
                button.dataset.app = state.id;
                const icon = document.createElement("span");
                icon.className = "taskbar-app-icon";
                icon.textContent = apps[state.id].icon;
                icon.setAttribute("aria-hidden", "true");
                const label = document.createElement("span");
                label.className = "taskbar-app-label";
                label.textContent = apps[state.id].title;
                button.append(icon, label);
                button.addEventListener("click", () => activeId === state.id && state.status === "open" ? minimizeWindow(state.id) : openWindow(state.id));
                runningApps.appendChild(button);
                state.taskButton = button;
            }
            state.taskButton.classList.toggle("is-active", activeId === state.id);
            state.taskButton.classList.toggle("is-minimized", state.status === "minimized");
            state.taskButton.setAttribute("aria-pressed", String(activeId === state.id));
            state.taskButton.title = (state.status === "minimized" ? "Restore " : "Switch to ") + apps[state.id].title;
        });
        document.getElementById("taskbarHint").hidden = Array.from(states.values()).some(s => s.status !== "closed");
    }
    function focusWindow(id, keyboardFocus) {
        const state = states.get(id);
        if (!state || state.status !== "open") return;
        activeId = id;
        state.element.style.zIndex = String(++highestZ);
        states.forEach(s => s.element.classList.toggle("is-active", s.id === id));
        activeLabel.textContent = apps[id].title;
        if (keyboardFocus) state.element.querySelector(".window-titlebar").focus({ preventScroll: true });
        renderTaskbar();
    }
    function focusNext() {
        const visible = Array.from(states.values()).filter(s => s.status === "open").sort((a, b) => Number(b.element.style.zIndex) - Number(a.element.style.zIndex));
        if (visible.length) focusWindow(visible[0].id, true);
        else {
            activeId = null;
            activeLabel.textContent = "Personal workspace";
            states.forEach(s => s.element.classList.remove("is-active"));
            renderTaskbar();
            const fallback = runningApps.querySelector("button:last-child") || startButton;
            fallback.focus({ preventScroll: true });
        }
    }
    function makeElement(tag, className, text) {
        const element = document.createElement(tag);
        element.className = className;
        if (text) element.textContent = text;
        return element;
    }
    function createWindow(id) {
        const app = apps[id], element = makeElement("section", "app-window");
        element.id = "window-" + id;
        element.dataset.app = id;
        element.setAttribute("role", "dialog");
        element.setAttribute("aria-modal", "false");
        element.setAttribute("aria-labelledby", "title-" + id);
        element.hidden = true;
        const titlebar = makeElement("div", "window-titlebar");
        titlebar.tabIndex = 0;
        titlebar.title = "Drag to move. Arrow keys move; Shift + arrows resize; Enter maximizes.";
        const identity = makeElement("div", "window-identity");
        const icon = makeElement("span", "window-app-icon", app.icon);
        icon.setAttribute("aria-hidden", "true");
        const title = makeElement("h2", "window-title", app.title);
        title.id = "title-" + id;
        identity.append(icon, title);
        const controls = makeElement("div", "window-controls");
        [["minimize", "−", "Minimize"], ["maximize", "□", "Maximize"], ["close", "×", "Close"]].forEach(function ([action, glyph, label]) {
            const button = makeElement("button", "window-control", glyph);
            button.type = "button";
            button.dataset.windowAction = action;
            button.dataset.windowId = id;
            button.title = label;
            button.setAttribute("aria-label", label + " " + app.title);
            button.addEventListener("click", function () {
                if (action === "close") closeWindow(id);
                else if (action === "minimize") minimizeWindow(id);
                else toggleMaximize(id);
            });
            controls.appendChild(button);
        });
        titlebar.append(identity, controls);
        const address = makeElement("div", "window-address");
        address.append(makeElement("span", "", "⌂"), makeElement("span", "", "Aycan"), makeElement("span", "", "›"), makeElement("span", "", app.title));
        const body = makeElement("div", "window-body");
        if (app.src) {
            body.classList.add("is-embedded");
            const iframe = makeElement("iframe", "app-frame");
            iframe.title = app.title + " application";
            iframe.src = app.src;
            if (id === "games") iframe.setAttribute("allow", "fullscreen");
            body.appendChild(iframe);
        } else {
            const source = document.getElementById("app-" + id).content.cloneNode(true).querySelector("section");
            source.firstElementChild.remove(); // Replace the old decorative controls.
            if (id === "about") source.firstElementChild.remove();
            body.append(...source.childNodes);
        }
        const footer = makeElement("div", "window-footer");
        footer.appendChild(makeElement("span", "", "AyOS / " + app.title));
        if (id === "cv") {
            const download = makeElement("a", "", "Open PDF in a new tab ↗");
            download.href = "Aycan_Kurt_CV.pdf";
            download.target = "_blank";
            download.rel = "noopener noreferrer";
            footer.appendChild(download);
        } else footer.appendChild(makeElement("span", "", "Drag to move · Pull an edge to resize"));
        element.append(titlebar, address, body, footer, makeElement("div", "interaction-shield"));
        const state = { id, element, status: "closed", maximized: false, rect: defaultRect(app), taskButton: null };
        const stored = savedGeometry[id];
        if (stored && ["x", "y", "width", "height"].every(k => Number.isFinite(stored[k]))) state.rect = fitRect(stored);
        states.set(id, state);
        ["n", "s", "e", "w", "ne", "nw", "se", "sw"].forEach(function (direction) {
            const handle = makeElement("div", "resize-handle");
            handle.dataset.direction = direction;
            handle.setAttribute("aria-hidden", "true");
            handle.addEventListener("pointerdown", event => startInteraction(event, state, direction));
            element.appendChild(handle);
        });
        titlebar.addEventListener("pointerdown", function (event) { if (!event.target.closest("button")) startInteraction(event, state, "move"); });
        titlebar.addEventListener("dblclick", function (event) { if (!event.target.closest("button")) toggleMaximize(id); });
        titlebar.addEventListener("keydown", function (event) {
            if (event.target !== titlebar) return;
            if (event.key === "Enter") { event.preventDefault(); toggleMaximize(id); return; }
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) || state.maximized) return;
            event.preventDefault();
            const dx = event.key === "ArrowLeft" ? -10 : event.key === "ArrowRight" ? 10 : 0;
            const dy = event.key === "ArrowUp" ? -10 : event.key === "ArrowDown" ? 10 : 0;
            const rect = event.shiftKey ? { ...state.rect, width: state.rect.width + dx, height: state.rect.height + dy } : { ...state.rect, x: state.rect.x + dx, y: state.rect.y + dy };
            place(state, fitRect(rect));
            rememberGeometry(state);
        });
        element.addEventListener("pointerdown", () => focusWindow(id, false));
        element.addEventListener("focusin", function () { if (activeId !== id) focusWindow(id, false); });
        layer.appendChild(element);
        place(state, state.rect);
        emit("ayos:window-created", id);
        return state;
    }

    function openWindow(id) {
        if (!Object.prototype.hasOwnProperty.call(apps, id)) return;
        closePanels();
        resetDesktopGroup();
        const state = states.get(id) || createWindow(id);
        state.status = "open";
        state.element.hidden = false;
        place(state, state.maximized ? { x: 0, y: 0, ...workArea() } : fitRect(state.rect));
        focusWindow(id, true);
        emit("ayos:window-opened", id);
    }
    function closeWindow(id) {
        const state = states.get(id);
        if (!state) return;
        state.status = "closed";
        state.element.hidden = true;
        resetDesktopGroup();
        focusNext();
        emit("ayos:window-hidden", id);
        const icon = document.querySelector('.desktop-icon[data-app="' + id + '"]');
        if (!activeId && icon && !icon.hidden) icon.focus({ preventScroll: true });
    }
    function minimizeWindow(id, keepDesktopGroup) {
        const state = states.get(id);
        if (!state || state.status !== "open") return;
        state.status = "minimized";
        state.element.hidden = true;
        if (!keepDesktopGroup) resetDesktopGroup();
        focusNext();
        emit("ayos:window-hidden", id);
    }
    function toggleMaximize(id) {
        const state = states.get(id);
        if (!state || state.status !== "open") return;
        if (state.maximized) {
            state.maximized = false;
            place(state, fitRect(state.restoreRect));
            rememberGeometry(state);
        } else {
            state.restoreRect = { ...state.rect };
            state.maximized = true;
            place(state, { x: 0, y: 0, ...workArea() });
        }
        state.element.classList.toggle("is-maximized", state.maximized);
        const button = state.element.querySelector('[data-window-action="maximize"]');
        button.textContent = state.maximized ? "❐" : "□";
        button.title = state.maximized ? "Restore size" : "Maximize";
        button.setAttribute("aria-label", (state.maximized ? "Restore " : "Maximize ") + apps[id].title);
        focusWindow(id, false);
    }

    // Captured pointers continue moving/resizing over iframe content without losing a drag.
    function startInteraction(event, state, direction) {
        if (event.button !== 0 || (direction !== "move" && state.maximized)) return;
        event.preventDefault();
        focusWindow(state.id, false);
        const capture = event.currentTarget;
        capture.setPointerCapture(event.pointerId);
        interaction = { state, direction, capture, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, rect: { ...state.rect }, moved: false };
    }
    function moveInteraction(event) {
        const drag = interaction;
        if (!drag || event.pointerId !== drag.pointerId) return;
        let dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        const state = drag.state;
        state.element.classList.add(drag.direction === "move" ? "is-dragging" : "is-resizing");
        document.body.classList.add("window-interaction");
        if (drag.direction === "move" && state.maximized) {
            const fraction = clamp((drag.startX - layer.getBoundingClientRect().left) / state.rect.width, 0, 1);
            toggleMaximize(state.id);
            drag.rect = fitRect({ ...state.rect, x: event.clientX - layer.getBoundingClientRect().left - state.rect.width * fraction, y: event.clientY - layer.getBoundingClientRect().top - 20 });
            drag.startX = event.clientX;
            drag.startY = event.clientY;
            dx = dy = 0;
        }
        const area = workArea();
        if (drag.direction === "move") {
            place(state, fitRect({ ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy }));
        } else {
            const margin = area.width < 600 ? 4 : 10;
            const minWidth = Math.min(340, area.width - margin * 2), minHeight = Math.min(240, area.height - margin * 2);
            let left = drag.rect.x, top = drag.rect.y, right = left + drag.rect.width, bottom = top + drag.rect.height;
            if (drag.direction.includes("e")) right = clamp(right + dx, left + minWidth, area.width - margin);
            if (drag.direction.includes("s")) bottom = clamp(bottom + dy, top + minHeight, area.height - margin);
            if (drag.direction.includes("w")) left = clamp(left + dx, margin, right - minWidth);
            if (drag.direction.includes("n")) top = clamp(top + dy, margin, bottom - minHeight);
            place(state, { x: left, y: top, width: right - left, height: bottom - top });
        }
    }
    function finishInteraction(event) {
        if (!interaction || event.pointerId !== interaction.pointerId) return;
        const drag = interaction;
        interaction = null;
        if (drag.capture.hasPointerCapture(event.pointerId)) drag.capture.releasePointerCapture(event.pointerId);
        drag.state.element.classList.remove("is-dragging", "is-resizing");
        document.body.classList.remove("window-interaction");
        if (drag.moved) rememberGeometry(drag.state);
    }
    document.addEventListener("pointermove", moveInteraction);
    document.addEventListener("pointerup", finishInteraction);
    document.addEventListener("pointercancel", finishInteraction);
    document.addEventListener("lostpointercapture", finishInteraction);

    function showDesktop() {
        closePanels();
        const visible = Array.from(states.values()).filter(s => s.status === "open");
        if (visible.length) {
            desktopGroup = visible.map(s => s.id);
            visible.forEach(s => minimizeWindow(s.id, true));
            document.getElementById("showDesktopButton").setAttribute("aria-pressed", "true");
        } else if (desktopGroup.length) {
            const restore = desktopGroup.slice();
            restore.forEach(openWindow);
            resetDesktopGroup();
        }
    }
    function arrangeWindows() {
        const visible = Array.from(states.values()).filter(s => s.status === "open");
        visible.forEach(function (state, index) {
            if (state.maximized) toggleMaximize(state.id);
            place(state, fitRect({ ...defaultRect(apps[state.id]), x: 30 + index * 34, y: 24 + index * 30 }));
            rememberGeometry(state);
            focusWindow(state.id, false);
        });
        announce(visible.length ? "Your windows are all in place." : "Open a file to start exploring.");
    }

    // Mouse: select once, open twice. Touch and keyboard: open directly.
    document.querySelectorAll(".desktop-icon").forEach(function (icon) {
        icon.addEventListener("dragstart", event => event.preventDefault());
        icon.addEventListener("click", function (event) {
            event.preventDefault();
            if (icon.dataset.justDragged) return;
            document.querySelectorAll(".desktop-icon").forEach(other => other.classList.toggle("is-selected", other === icon));
            if (event.detail === 0) openWindow(icon.dataset.app);
        });
        icon.addEventListener("dblclick", function (event) { event.preventDefault(); if (!icon.dataset.justDragged) openWindow(icon.dataset.app); });
        icon.addEventListener("pointerup", function (event) {
            if (!["touch", "pen"].includes(event.pointerType)) return;
            setTimeout(function () { if (!icon.dataset.justDragged) openWindow(icon.dataset.app); }, 0);
        });
    });
    document.addEventListener("click", function (event) {
        const launcher = event.target.closest("[data-launch]");
        if (launcher) { event.preventDefault(); openWindow(launcher.dataset.launch); }
        const link = event.target.closest('.window-body a[href]');
        if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
            const destination = new URL(link.href, location.href);
            const pageApps = { "myprojects.html": "projects", "todo.html": "tasks", "contact.html": "contact", "games.html": "games", "Aycan_Kurt_CV.pdf": "cv" };
            const filename = destination.pathname.split("/").pop();
            if (new URL(".", destination).href === new URL(".", location.href).href && pageApps[filename]) {
                event.preventDefault();
                openWindow(pageApps[filename]);
            }
        }
        if (!event.target.closest("#startMenu, #startButton, #calendarPanel, #clockButton, #desktopMenu")) closePanels();
    });
    document.getElementById("showDesktopButton").addEventListener("click", showDesktop);
    const appSearch = document.getElementById("appSearch"), startApps = document.getElementById("startApps");
    Object.entries(apps).forEach(function ([id, app]) {
        const button = makeElement("button", "start-app");
        button.type = "button";
        button.dataset.app = id;
        const icon = makeElement("span", "start-app-icon", app.icon);
        icon.setAttribute("aria-hidden", "true");
        button.append(icon, makeElement("span", "", app.title));
        button.addEventListener("click", () => openWindow(id));
        startApps.appendChild(button);
    });
    function filterApps() {
        let count = 0;
        startApps.querySelectorAll("button").forEach(function (button) {
            const desktopIcon = document.querySelector('.desktop-icon[data-app="' + button.dataset.app + '"]');
            button.hidden = (desktopIcon && desktopIcon.hidden) || !apps[button.dataset.app].title.toLowerCase().includes(appSearch.value.trim().toLowerCase());
            if (!button.hidden) count++;
        });
        document.getElementById("noAppsMessage").hidden = count !== 0;
    }
    appSearch.addEventListener("input", filterApps);
    appSearch.addEventListener("keydown", function (event) {
        const first = startApps.querySelector("button:not([hidden])");
        if (event.key === "Enter" && first) first.click();
        if (event.key === "ArrowDown" && first) { event.preventDefault(); first.focus(); }
    });
    startButton.addEventListener("click", function () {
        const willOpen = startMenu.hidden;
        closePanels();
        startMenu.hidden = !willOpen;
        startButton.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) { appSearch.value = ""; filterApps(); appSearch.focus(); }
    });
    desktop.addEventListener("contextmenu", function (event) {
        if (event.target.closest(".app-window, .desktop-icon, .ay-guide")) return;
        event.preventDefault();
        closePanels();
        desktopMenu.hidden = false;
        desktopMenu.style.left = clamp(event.clientX, 8, window.innerWidth - desktopMenu.offsetWidth - 8) + "px";
        desktopMenu.style.top = clamp(event.clientY, 44, window.innerHeight - desktopMenu.offsetHeight - 84) + "px";
        desktopMenu.querySelector("button").focus();
    });
    desktopMenu.addEventListener("click", function (event) {
        const button = event.target.closest("[data-desktop-action]");
        if (!button) return;
        closePanels();
        if (button.dataset.desktopAction === "show") showDesktop();
        else if (button.dataset.desktopAction === "arrange") arrangeWindows();
        else if (button.dataset.desktopAction === "icons") { if (window.AyOSIcons) window.AyOSIcons.resetLayout(); }
        else if (button.dataset.desktopAction === "trash") openWindow("trash");
        else openWindow("about");
    });
    desktopMenu.addEventListener("keydown", function (event) {
        if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const buttons = Array.from(desktopMenu.querySelectorAll("button")), index = buttons.indexOf(document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next].focus();
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            const returnFocus = !startMenu.hidden ? startButton : !calendar.hidden ? clockButton : null;
            closePanels();
            if (returnFocus) returnFocus.focus();
        }
    });

    // Only messages from one of our own iframe windows can control the desktop.
    window.addEventListener("message", function (event) {
        const state = Array.from(states.values()).find(s => {
            const frame = s.element.querySelector("iframe");
            return frame && frame.contentWindow === event.source;
        });
        if (!state || !event.data || typeof event.data !== "object") return;
        if (event.data.type === "ayos:focus") focusWindow(state.id, false);
        else if (event.data.type === "ayos:open") openWindow(event.data.app);
        else if (event.data.type === "ayos:desktop") showDesktop();
        else if (event.data.type === "ayos:escape") closePanels();
        else if (event.data.type === "ayos:trash-task" && state.id === "tasks" && event.data.task && window.AyOSTrash) window.AyOSTrash.trashTask(event.data.task, event.data.index);
        else if (["ayos:tasks-changed", "ayos:ready", "ayos:tasks-ready", "ayos:task-completed"].includes(event.data.type)) {
            if (state.id === "tasks" && Array.isArray(event.data.tasks)) {
                tasksPreview = event.data.tasks.filter(task => task && typeof task.title === "string").map(task => ({ id: task.id, title: task.title, completed: task.completed === true, priority: ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Medium" }));
            }
            if (state.id === "tasks" && event.data.type === "ayos:tasks-ready") {
                state.taskReady = true;
                window.dispatchEvent(new Event("ayos:tasks-ready"));
            }
            if (state.id === "tasks" && event.data.type === "ayos:task-completed") {
                const request = taskRequests.get(event.data.requestId);
                if (request) {
                    clearTimeout(request.timer);
                    taskRequests.delete(event.data.requestId);
                    request.resolve(event.data.success === true);
                }
            }
            window.dispatchEvent(new Event("ayos:tasks-changed"));
        }
    });
    // Native PDF viewers cannot run our bridge, but still focus their iframe.
    window.addEventListener("blur", function () {
        setTimeout(function () {
            const focused = document.activeElement;
            if (!focused || focused.tagName !== "IFRAME") return;
            const owner = focused.closest(".app-window");
            if (owner) focusWindow(owner.dataset.app, false);
        }, 0);
    });
    window.AyOSReadTasks = function () {
        if (tasksPreview !== null) return tasksPreview;
        const state = states.get("tasks"), frame = state && state.element.querySelector("iframe");
        try { if (frame && frame.contentWindow.document.getElementById("taskList")) return JSON.parse(frame.contentWindow.localStorage.getItem("ayosTasks")) || []; } catch (_) { /* File URLs can have separate origins. */ }
        try { return JSON.parse(localStorage.getItem("ayosTasks")) || []; } catch (_) { return []; }
    };
    window.addEventListener("storage", function (event) {
        if (event.key === "ayosTasks") tasksPreview = null;
    });
    // Complete through the Tasks app itself, including when its window is closed.
    // postMessage also works when file:// documents have isolated storage origins.
    async function completeTask(taskId) {
        if (typeof taskId !== "string" && typeof taskId !== "number") return false;
        const state = states.get("tasks") || createWindow("tasks");
        if (!state.taskReady) {
            const ready = await new Promise(function (resolve) {
                const done = function () { clearTimeout(timer); window.removeEventListener("ayos:tasks-ready", done); resolve(true); };
                const timer = setTimeout(function () { window.removeEventListener("ayos:tasks-ready", done); resolve(false); }, 8000);
                window.addEventListener("ayos:tasks-ready", done);
            });
            if (!ready) return false;
        }
        return new Promise(function (resolve) {
            const requestId = "sticky-" + (++taskRequestNumber);
            const timer = setTimeout(function () { taskRequests.delete(requestId); resolve(false); }, 8000);
            taskRequests.set(requestId, { resolve, timer });
            state.element.querySelector("iframe").contentWindow.postMessage({ type: "ayos:complete-task", taskId, requestId }, "*");
        });
    }
    function updateClock() {
        const now = new Date(), time = document.getElementById("systemTime");
        time.textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
        time.dateTime = now.toISOString();
        document.getElementById("systemDate").textContent = now.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
        clockButton.setAttribute("aria-label", "Open calendar. " + now.toLocaleString());
    }
    function renderCalendar() {
        const now = new Date(), grid = document.getElementById("calendarGrid");
        document.getElementById("calendarHeading").textContent = now.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
        grid.replaceChildren();
        ["M", "T", "W", "T", "F", "S", "S"].forEach(day => grid.appendChild(makeElement("span", "calendar-weekday", day)));
        const firstDay = (new Date(now.getFullYear(), now.getMonth(), 1).getDay() + 6) % 7;
        const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        for (let index = 0; index < firstDay + days; index++) {
            const cell = makeElement("span", "calendar-day");
            if (index >= firstDay) {
                const day = index - firstDay + 1;
                cell.textContent = String(day);
                if (day === now.getDate()) { cell.classList.add("is-today"); cell.setAttribute("aria-current", "date"); }
            }
            grid.appendChild(cell);
        }
    }
    clockButton.addEventListener("click", function () {
        const willOpen = calendar.hidden;
        closePanels();
        calendar.hidden = !willOpen;
        clockButton.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) renderCalendar();
    });
    updateClock();
    setInterval(updateClock, 15000);
    window.addEventListener("resize", function () {
        states.forEach(state => place(state, state.maximized ? { x: 0, y: 0, ...workArea() } : fitRect(state.rect)));
        closePanels();
    });
    // Places a window without saving it (used by the guided tour cascade).
    function setWindowRect(id, rect) {
        const state = states.get(id);
        if (!state || state.status !== "open") return;
        if (state.maximized) toggleMaximize(id);
        place(state, fitRect(rect));
    }
    function sendToTasks(message) {
        const state = states.get("tasks") || createWindow("tasks");
        const frame = state.element.querySelector("iframe");
        const send = () => frame.contentWindow.postMessage(message, "*");
        if (state.taskReady) send();
        else window.addEventListener("ayos:tasks-ready", send, { once: true });
    }
    window.AyOS = { openWindow, closeWindow, minimizeWindow, toggleMaximize, showDesktop, completeTask, setWindowRect, sendToTasks, announce, workArea, apps, states };
    // Refresh the sticker from its canonical task store without opening a window.
    createWindow("tasks");
    // Plain index.html starts empty; explicit app links open only the requested app.
    const requested = new URLSearchParams(location.search).get("open");
    if (requested && Object.prototype.hasOwnProperty.call(apps, requested)) openWindow(requested);
})();
