/* AyOS Recycle Bin. Each deleted thing keeps enough data to go back exactly where it was.
   Item types register a restore/purge handler: icon (desktop files), sticky (to-do note),
   task (a task deleted inside the Tasks app) and photo (a Gallery picture). */
(function () {
    "use strict";
    const KEY = "ayosTrash";
    const handlers = {};
    const listeners = new Set();
    let items = read();

    function read() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY));
            return Array.isArray(saved) ? saved.filter(item => item && typeof item.key === "string" && typeof item.type === "string") : [];
        } catch (_) { return []; }
    }
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (_) { /* The bin still works for this visit. */ }
        listeners.forEach(fn => { try { fn(items.slice()); } catch (_) { /* One listener must not break the others. */ } });
        render();
    }
    function add(entry) {
        const item = { key: entry.type + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7), deletedAt: Date.now(), origin: "Desktop", ...entry };
        items.unshift(item);
        save();
        return item;
    }
    function find(type, predicate) { return items.filter(item => item.type === type && (!predicate || predicate(item))); }
    function restore(keys) {
        const chosen = items.filter(item => keys.includes(item.key));
        if (!chosen.length) return 0;
        items = items.filter(item => !keys.includes(item.key));
        save();
        // Restore oldest first so items that shared a place land in their original order.
        chosen.slice().reverse().forEach(item => { const handler = handlers[item.type]; if (handler && handler.restore) handler.restore(item); });
        announce(chosen.length === 1 ? "“" + chosen[0].name + "” is back where it was." : chosen.length + " items are back where they were.");
        return chosen.length;
    }
    function purge(keys) {
        const chosen = items.filter(item => keys.includes(item.key));
        items = items.filter(item => !keys.includes(item.key));
        save();
        chosen.forEach(item => { const handler = handlers[item.type]; if (handler && handler.purge) handler.purge(item); });
        return chosen.length;
    }
    function announce(message) { if (window.AyOS && window.AyOS.announce) window.AyOS.announce(message); }
    function register(type, handler) { handlers[type] = handler; }
    function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

    // Tasks deleted inside the Tasks iframe arrive here through windows.js.
    function trashTask(task, index) {
        if (!task || typeof task.title !== "string") return;
        add({ type: "task", name: task.title, icon: "✅", origin: "Tasks", data: { task, index: Number.isInteger(index) ? index : -1 } });
        announce("Task moved to the Recycle Bin.");
    }
    register("task", {
        restore(item) { if (window.AyOS) window.AyOS.sendToTasks({ type: "ayos:restore-task", task: item.data.task, index: item.data.index }); }
    });

    /* ---------- Recycle Bin window ---------- */
    let view = null;
    const typeLabels = { icon: "Desktop file", sticky: "To-do list", task: "Task", photo: "Photo" };
    function formatDate(time) {
        const date = new Date(time);
        return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + ", " + date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    }
    function build(element) {
        const root = element.querySelector(".bin-app");
        if (!root) return;
        view = {
            root,
            list: root.querySelector(".bin-list"),
            empty: root.querySelector(".bin-empty"),
            count: root.querySelector(".bin-count"),
            selectAll: root.querySelector(".bin-select-all"),
            restoreSelected: root.querySelector('[data-bin="restore-selected"]'),
            restoreAll: root.querySelector('[data-bin="restore-all"]'),
            emptyBin: root.querySelector('[data-bin="empty"]'),
            confirm: root.querySelector(".bin-confirm"),
            selected: new Set()
        };
        view.selectAll.addEventListener("change", function () {
            view.selected = new Set(view.selectAll.checked ? items.map(item => item.key) : []);
            render();
        });
        view.restoreSelected.addEventListener("click", function () { restore(Array.from(view.selected)); view.selected.clear(); render(); });
        view.restoreAll.addEventListener("click", function () { restore(items.map(item => item.key)); view.selected.clear(); render(); });
        view.emptyBin.addEventListener("click", function () { view.confirm.hidden = false; view.confirm.querySelector("[data-confirm='no']").focus(); });
        view.confirm.addEventListener("click", function (event) {
            const answer = event.target.closest("[data-confirm]");
            if (!answer) return;
            view.confirm.hidden = true;
            if (answer.dataset.confirm === "yes") {
                const count = purge(items.map(item => item.key));
                view.selected.clear();
                announce(count ? "The Recycle Bin is empty now." : "The Recycle Bin was already empty.");
            }
        });
        view.list.addEventListener("change", function (event) {
            const box = event.target.closest(".bin-check");
            if (!box) return;
            if (box.checked) view.selected.add(box.value); else view.selected.delete(box.value);
            render();
        });
        view.list.addEventListener("click", function (event) {
            const button = event.target.closest("[data-restore]");
            if (button) { view.selected.delete(button.dataset.restore); restore([button.dataset.restore]); return; }
            const row = event.target.closest(".bin-row");
            if (row && !event.target.closest("input, button, label")) {
                const box = row.querySelector(".bin-check");
                box.checked = !box.checked;
                box.dispatchEvent(new Event("change", { bubbles: true }));
            }
        });
        view.list.addEventListener("dblclick", function (event) {
            const row = event.target.closest(".bin-row");
            if (row) restore([row.dataset.key]);
        });
        render();
    }
    function render() {
        updateBinIcon();
        if (!view) return;
        view.selected.forEach(key => { if (!items.some(item => item.key === key)) view.selected.delete(key); });
        view.list.replaceChildren();
        items.forEach(function (item) {
            const row = document.createElement("div");
            row.className = "bin-row" + (view.selected.has(item.key) ? " is-selected" : "");
            row.dataset.key = item.key;
            row.setAttribute("role", "listitem");
            const box = document.createElement("input");
            box.type = "checkbox";
            box.className = "bin-check";
            box.value = item.key;
            box.checked = view.selected.has(item.key);
            box.setAttribute("aria-label", "Select " + item.name);
            const icon = document.createElement("span");
            icon.className = "bin-item-icon";
            if (item.type === "photo" && handlers.photo && handlers.photo.thumbnail) {
                handlers.photo.thumbnail(item).then(url => { if (url) { icon.textContent = ""; icon.style.backgroundImage = "url(" + url + ")"; icon.classList.add("has-thumb"); } });
            }
            icon.textContent = item.icon || "📄";
            const info = document.createElement("div");
            info.className = "bin-item-info";
            const name = document.createElement("strong");
            name.textContent = item.name;
            const meta = document.createElement("span");
            meta.textContent = (typeLabels[item.type] || "File") + " · from " + item.origin + " · " + formatDate(item.deletedAt);
            info.append(name, meta);
            const restoreButton = document.createElement("button");
            restoreButton.type = "button";
            restoreButton.className = "bin-restore-one";
            restoreButton.dataset.restore = item.key;
            restoreButton.innerHTML = '<span aria-hidden="true">↶</span> Restore';
            restoreButton.setAttribute("aria-label", "Restore " + item.name);
            row.append(box, icon, info, restoreButton);
            view.list.appendChild(row);
        });
        const count = items.length;
        view.empty.hidden = count > 0;
        view.list.hidden = count === 0;
        view.count.textContent = count === 1 ? "1 item" : count + " items";
        view.selectAll.checked = count > 0 && view.selected.size === count;
        view.selectAll.indeterminate = view.selected.size > 0 && view.selected.size < count;
        view.selectAll.disabled = count === 0;
        view.restoreSelected.disabled = view.selected.size === 0;
        view.restoreSelected.querySelector(".bin-selected-count").textContent = view.selected.size ? " (" + view.selected.size + ")" : "";
        view.restoreAll.disabled = view.emptyBin.disabled = count === 0;
    }
    function updateBinIcon() {
        const icon = document.querySelector('.desktop-icon[data-app="trash"]');
        if (!icon) return;
        icon.classList.toggle("is-full", items.length > 0);
        icon.title = items.length ? "Recycle Bin · " + items.length + (items.length === 1 ? " item" : " items") + ". Drop files here." : "Recycle Bin is empty. Drag files here to delete them.";
    }
    window.addEventListener("ayos:window-created", function (event) { if (event.detail.id === "trash") build(event.detail.element); });
    window.addEventListener("storage", function (event) { if (event.key === KEY) { items = read(); render(); } });
    document.addEventListener("DOMContentLoaded", updateBinIcon);

    window.AyOSTrash = { add, restore, purge, find, register, onChange, trashTask, list: () => items.slice() };
})();
