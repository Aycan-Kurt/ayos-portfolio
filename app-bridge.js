/* Keep each existing portfolio page inside its parent desktop window. */
(function () {
    "use strict";

    if (!document.documentElement.classList.contains("embedded-app") || window.parent === window) return;

    const localApps = {
        "myprojects.html": "projects",
        "todo.html": "tasks",
        "contact.html": "contact",
        "games.html": "games"
    };

    // The parent validates the sending iframe. '*' also supports opening index.html from disk.
    function tellDesktop(message) {
        window.parent.postMessage(message, "*");
    }

    function focusWindow() {
        tellDesktop({ type: "ayos:focus" });
    }

    document.addEventListener("pointerdown", focusWindow, true);
    document.addEventListener("focusin", focusWindow, true);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") tellDesktop({ type: "ayos:escape" });
    });

    document.addEventListener("click", function (event) {
        const link = event.target.closest("a[href]");
        if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (link.getAttribute("href").startsWith("#")) return;

        const destination = new URL(link.href, location.href);
        if (destination.protocol !== location.protocol) return;
        // Compare containing directories as file URLs have an opaque origin.
        const localDirectory = new URL(".", location.href).href;
        if (new URL(".", destination.href).href !== localDirectory) return;

        const filename = destination.pathname.split("/").pop().toLowerCase();
        if (localApps[filename]) {
            event.preventDefault();
            tellDesktop({ type: "ayos:open", app: localApps[filename] });
        } else if (filename === "index.html") {
            event.preventDefault();
            const app = destination.hash.slice(1) || destination.searchParams.get("open");
            tellDesktop(app ? { type: "ayos:open", app: app } : { type: "ayos:desktop" });
        }
    });

    // File URLs may isolate storage per document, so send the actual task snapshot.
    function readTaskSnapshot() {
        try {
            const saved = JSON.parse(localStorage.getItem("ayosTasks"));
            if (!Array.isArray(saved)) return [];
            return saved.filter(function (task) {
                return task && typeof task.title === "string";
            }).map(function (task) {
                return {
                    id: task.id,
                    title: task.title,
                    completed: task.completed === true,
                    priority: ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Medium"
                };
            });
        } catch (_) {
            return [];
        }
    }

    const taskList = document.getElementById("taskList");
    if (taskList) {
        const taskObserver = new MutationObserver(function () {
            tellDesktop({ type: "ayos:tasks-changed", tasks: readTaskSnapshot() });
        });
        taskObserver.observe(taskList, { childList: true, subtree: true, characterData: true });
    }

    tellDesktop(taskList ? { type: "ayos:ready", tasks: readTaskSnapshot() } : { type: "ayos:ready" });
})();
