
/* AyOS To-Do List
   Priorities, filters, search, progress, confetti and delete verification
*/

const STORAGE_KEY = "ayosTasks";
let tasks = readSavedTasks();
let activeFilter = "all";

// Keep old task objects usable by the desktop sticker, including unique stable IDs.
function readSavedTasks() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!Array.isArray(saved)) return [];
        const ids = new Set();
        let migrated = false;
        const valid = saved.filter(task => task && typeof task.title === "string").map(function (task, index) {
            let id = task.id;
            if (!(typeof id === "string" || (typeof id === "number" && Number.isFinite(id))) || ids.has(id)) {
                id = "task-" + Date.now() + "-" + index;
                migrated = true;
            }
            ids.add(id);
            return { ...task, id, completed: task.completed === true };
        });
        if (migrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(valid));
        return valid;
    } catch (_) { return []; }
}

// Task elements
const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const priorityInput = document.getElementById("priorityInput");
const searchInput = document.getElementById("searchInput");
const filterButtons = document.querySelectorAll("[data-task-filter]");
const taskList = document.getElementById("taskList");
const taskMessage = document.getElementById("taskMessage");
const emptyMessage = document.getElementById("emptyMessage");
const noResultsMessage = document.getElementById("noResultsMessage");
const noResultsTitle = document.getElementById("noResultsTitle");
const noResultsDescription = document.getElementById("noResultsDescription");

const totalTasks = document.getElementById("totalTasks");
const completedTasks = document.getElementById("completedTasks");
const remainingTasks = document.getElementById("remainingTasks");
const progressText = document.getElementById("progressText");
const progressBar = document.getElementById("progressBar");
const progressContainer = document.getElementById("progressContainer");

// Delete verification modal elements
const deleteModal = document.getElementById("deleteModal");
const deleteForm = document.getElementById("deleteForm");
const deleteTaskName = document.getElementById("deleteTaskName");
const deleteQuestion = document.getElementById("deleteQuestion");
const deleteAnswer = document.getElementById("deleteAnswer");
const deleteError = document.getElementById("deleteError");
const cancelDeleteButton = document.getElementById("cancelDeleteButton");

let pendingDeleteId = null;
let correctDeleteAnswer = 0;
let previousFocusedElement = null;

// Save tasks to browser storage
function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
        return true;
    } catch (_) { return false; }
}

// Add a new task with its priority
function addTask(title, priority) {
    const taskTitle = title.trim();

    if (taskTitle === "") {
        taskMessage.textContent = "Please enter a task name.";
        taskMessage.classList.remove("hidden");
        return;
    }

    const newTask = {
        id: Date.now() + Math.random(),
        title: taskTitle,
        completed: false,
        priority: priority
    };

    tasks.push(newTask);

    taskInput.value = "";
    priorityInput.value = "Medium";
    searchInput.value = "";
    activeFilter = "all";

    taskMessage.textContent = "";
    taskMessage.classList.add("hidden");

    saveTasks();
    renderTasks();
    taskInput.focus();
}

// Celebrate completed tasks
function launchConfetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    const colors = [
        "#6366f1",
        "#ec4899",
        "#22c55e",
        "#facc15",
        "#38bdf8",
        "#a855f7"
    ];

    const container = document.createElement("div");

    container.style.position = "fixed";
    container.style.inset = "0";
    container.style.zIndex = "9999";
    container.style.pointerEvents = "none";
    container.style.overflow = "hidden";

    document.body.appendChild(container);

    for (let i = 0; i < 60; i++) {
        const confetti = document.createElement("span");

        confetti.style.position = "absolute";
        confetti.style.left = "50%";
        confetti.style.top = "45%";
        confetti.style.width = "9px";
        confetti.style.height = "14px";
        confetti.style.borderRadius = "2px";

        confetti.style.backgroundColor =
            colors[Math.floor(Math.random() * colors.length)];

        container.appendChild(confetti);

        const x = (Math.random() - 0.5) * window.innerWidth;
        const y = (Math.random() - 0.5) * window.innerHeight;
        const rotation = Math.random() * 720;

        confetti.animate(
            [
                {
                    transform: "translate(0, 0) rotate(0deg)",
                    opacity: 1
                },
                {
                    transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                    opacity: 0
                }
            ],
            {
                duration: 1000 + Math.random() * 500,
                easing: "ease-out",
                fill: "forwards"
            }
        );
    }

    setTimeout(function() {
        container.remove();
    }, 1600);
}

// Mark a task completed or active
function toggleTask(taskId) {
    const task = tasks.find(function(item) {
        return item.id === taskId;
    });

    if (task) {
        task.completed = !task.completed;

        if (task.completed) {
            launchConfetti();
        }

        saveTasks();
        renderTasks();
    }
}

// Open custom deletion verification dialog
function deleteTask(taskId) {
    const task = tasks.find(function(item) {
        return item.id === taskId;
    });

    if (!task) return;

    const number1 = Math.floor(Math.random() * 9) + 1;
    const number2 = Math.floor(Math.random() * 9) + 1;

    correctDeleteAnswer = number1 + number2;
    pendingDeleteId = taskId;
    previousFocusedElement = document.activeElement;

    deleteQuestion.textContent =
        number1 + " + " + number2 + " = ?";

    deleteTaskName.textContent = task.title;
    deleteAnswer.value = "";
    deleteError.textContent = "";
    deleteError.classList.add("hidden");

    deleteModal.classList.remove("hidden");
    deleteAnswer.focus();
}

// Close the deletion dialog
function closeDeleteModal() {
    deleteModal.classList.add("hidden");

    pendingDeleteId = null;
    deleteAnswer.value = "";
    deleteError.classList.add("hidden");

    if (
        previousFocusedElement &&
        previousFocusedElement.isConnected
    ) {
        previousFocusedElement.focus();
    }

    previousFocusedElement = null;
}

function showDeleteError(message) {
    deleteError.textContent = message;
    deleteError.classList.remove("hidden");
    deleteAnswer.focus();
}

// Check the math answer before deleting
deleteForm.addEventListener("submit", function(event) {
    event.preventDefault();

    if (pendingDeleteId === null) return;

    const answer = deleteAnswer.value.trim();

    if (answer === "") {
        showDeleteError("Please enter your answer.");
        return;
    }

    if (
        !/^\d+$/.test(answer) ||
        Number(answer) !== correctDeleteAnswer
    ) {
        showDeleteError("Incorrect answer. Please try again!");
        return;
    }

    const deletedIndex = tasks.findIndex(function(task) {
        return task.id === pendingDeleteId;
    });
    const deletedTask = tasks[deletedIndex];

    tasks = tasks.filter(function(task) {
        return task.id !== pendingDeleteId;
    });

    saveTasks();

    // Inside AyOS, deleted tasks go to the desktop Recycle Bin so they can be restored.
    if (window.parent !== window && deletedTask) {
        window.parent.postMessage({ type: "ayos:trash-task", task: { ...deletedTask }, index: deletedIndex }, "*");
    }
    renderTasks();
    closeDeleteModal();
});

cancelDeleteButton.addEventListener(
    "click",
    closeDeleteModal
);

deleteAnswer.addEventListener("input", function() {
    deleteError.classList.add("hidden");
});

deleteModal.addEventListener("click", function(event) {
    if (event.target === deleteModal) {
        closeDeleteModal();
    }
});

document.addEventListener("keydown", function(event) {
    if (
        event.key === "Escape" &&
        !deleteModal.classList.contains("hidden")
    ) {
        closeDeleteModal();
    }
});

// Update task statistics and progress bar
function updateCounters() {
    const completed = tasks.filter(function(task) {
        return task.completed === true;
    }).length;

    totalTasks.textContent = tasks.length;
    completedTasks.textContent = completed;
    remainingTasks.textContent = tasks.length - completed;

    const progress = tasks.length > 0
        ? Math.round((completed / tasks.length) * 100)
        : 0;

    progressText.textContent = progress + "%";
    progressBar.style.width = progress + "%";

    progressContainer.setAttribute(
        "aria-valuenow",
        progress
    );
}

// Combine text search with status filtering
function getVisibleTasks() {
    const searchText = searchInput.value.trim().toLowerCase();

    return tasks.filter(function(task) {
        const matchesSearch =
            task.title.toLowerCase().includes(searchText);

        const matchesStatus =
            activeFilter === "all" ||
            (activeFilter === "active" && !task.completed) ||
            (activeFilter === "completed" && task.completed);

        return matchesSearch && matchesStatus;
    });
}

// Highlight the selected filter
function updateFilterButtons() {
    filterButtons.forEach(function(button) {
        const selected =
            button.dataset.taskFilter === activeFilter;

        button.setAttribute("aria-pressed", String(selected));

        button.classList.toggle("bg-indigo-600", selected);
        button.classList.toggle("text-white", selected);
        button.classList.toggle("bg-indigo-50", !selected);
        button.classList.toggle("text-indigo-700", !selected);
    });
}

// Display all tasks that match the search and filter
function renderTasks() {
    taskList.innerHTML = "";
    updateFilterButtons();

    const visibleTasks = getVisibleTasks();

    emptyMessage.classList.add("hidden");
    noResultsMessage.classList.add("hidden");

    if (tasks.length === 0) {
        emptyMessage.classList.remove("hidden");
    } else if (visibleTasks.length === 0) {
        if (searchInput.value.trim() !== "") {
            noResultsTitle.textContent =
                "No matching tasks found!";

            noResultsDescription.textContent =
                "Try another search or filter.";
        } else if (activeFilter === "active") {
            noResultsTitle.textContent =
                "All tasks completed!";

            noResultsDescription.textContent =
                "There are no active tasks right now.";
        } else if (activeFilter === "completed") {
            noResultsTitle.textContent =
                "No completed tasks yet!";

            noResultsDescription.textContent =
                "Complete a task to see it here.";
        } else {
            noResultsTitle.textContent =
                "No matching tasks found!";

            noResultsDescription.textContent =
                "Try searching for something else.";
        }

        noResultsMessage.classList.remove("hidden");
    }

    visibleTasks.forEach(function(task) {

        const listItem = document.createElement("li");
        listItem.className =
            "flex flex-wrap sm:flex-nowrap items-center gap-3 " +
            "bg-white border border-gray-200 rounded-xl p-4 shadow-sm";

        // Completion checkbox
        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = task.completed;
        checkbox.className =
            "w-5 h-5 accent-indigo-600 cursor-pointer shrink-0";

        checkbox.setAttribute(
            "aria-label",
            "Complete " + task.title
        );

        checkbox.addEventListener("change", function() {
            toggleTask(task.id);
        });

        // Task title
        const title = document.createElement("span");
        title.textContent = task.title;

        title.className = task.completed
            ? "min-w-0 break-words line-through text-gray-400"
            : "min-w-0 break-words text-gray-800 font-medium";

        // Priority badge
        // Old saved tasks are treated as Medium.
        const priority = task.priority || "Medium";

        const badge = document.createElement("span");
        badge.textContent = priority;

        badge.className =
            "shrink-0 text-xs font-bold px-3 py-1 rounded-full ";

        if (priority === "High") {
            badge.className += "bg-red-100 text-red-700";
        } else if (priority === "Low") {
            badge.className += "bg-green-100 text-green-700";
        } else {
            badge.className += "bg-amber-100 text-amber-700";
        }

        const taskDetails = document.createElement("div");
        taskDetails.className =
            "flex-1 min-w-0 flex flex-wrap items-center gap-2";

        taskDetails.appendChild(title);
        taskDetails.appendChild(badge);

        // Delete button
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        deleteButton.className =
            "bg-red-50 text-red-600 hover:bg-red-100 " +
            "px-3 py-2 rounded-lg text-sm font-semibold " +
            "transition ml-auto sm:ml-0";

        deleteButton.setAttribute(
            "aria-label",
            "Delete " + task.title
        );

        deleteButton.addEventListener("click", function() {
            deleteTask(task.id);
        });

        listItem.appendChild(checkbox);
        listItem.appendChild(taskDetails);
        listItem.appendChild(deleteButton);

        taskList.appendChild(listItem);
    });

    updateCounters();
}

// Add task event
taskForm.addEventListener("submit", function(event) {
    event.preventDefault();

    addTask(
        taskInput.value,
        priorityInput.value
    );
});

// Search event
searchInput.addEventListener("input", renderTasks);

// Clear validation error
taskInput.addEventListener("input", function() {
    taskMessage.classList.add("hidden");
});

// Filter button events
filterButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        activeFilter = button.dataset.taskFilter;
        renderTasks();
    });
});

// Show stored tasks when the page opens
renderTasks();

// The sticker sends an idempotent completion command rather than toggling a task.
// This keeps file:// storage, the open task list and the desktop in agreement.
function taskSnapshot() {
    return tasks.map(task => ({ id: task.id, title: task.title, completed: task.completed, priority: task.priority || "Medium" }));
}
// A task restored from the Recycle Bin returns to its old place in the list.
window.addEventListener("message", function (event) {
    if (window.parent === window || event.source !== window.parent || !event.data || event.data.type !== "ayos:restore-task") return;
    const task = event.data.task;
    if (!task || typeof task.title !== "string") return;
    try { tasks = readSavedTasks(); } catch (_) { /* Keep session data. */ }
    if (tasks.some(item => item.id === task.id)) return;
    const index = Number.isInteger(event.data.index) && event.data.index >= 0 ? Math.min(event.data.index, tasks.length) : tasks.length;
    tasks.splice(index, 0, { ...task, completed: task.completed === true });
    saveTasks();
    renderTasks();
});
window.addEventListener("message", function (event) {
    if (window.parent === window || event.source !== window.parent || !event.data || event.data.type !== "ayos:complete-task") return;
    // Another desktop tab may have updated storage while this app was hidden.
    try { localStorage.getItem(STORAGE_KEY); tasks = readSavedTasks(); } catch (_) { /* Keep session data if storage is unavailable. */ }
    const task = tasks.find(item => item.id === event.data.taskId);
    let success = false;
    if (task) {
        const previous = task.completed;
        task.completed = true;
        success = saveTasks();
        if (!success) task.completed = previous;
        renderTasks();
    }
    window.parent.postMessage({ type: "ayos:task-completed", requestId: event.data.requestId, success, tasks: taskSnapshot() }, "*");
});
window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY || event.key === null) {
        tasks = readSavedTasks();
        renderTasks();
    }
});
if (window.parent !== window) window.parent.postMessage({ type: "ayos:tasks-ready", tasks: taskSnapshot() }, "*");
