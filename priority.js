
/* AyOS Custom Priority Dropdown */

(function() {

    const priorityInput = document.getElementById("priorityInput");
    const priorityPicker = document.getElementById("priorityPicker");
    const priorityToggle = document.getElementById("priorityToggle");
    const priorityMenu = document.getElementById("priorityMenu");
    const priorityLabel = document.getElementById("priorityLabel");
    const priorityDot = document.getElementById("priorityDot");

    const priorityOptions = document.querySelectorAll(
        "[data-priority-value]"
    );

    const priorityColors = {
        High: "bg-rose-500",
        Medium: "bg-amber-400",
        Low: "bg-emerald-500"
    };

    // Update selected priority and its appearance.
    function setPriority(value) {
        if (!priorityColors[value]) return;

        priorityInput.value = value;
        priorityLabel.textContent = value;

        priorityDot.classList.remove(
            "bg-rose-500",
            "bg-amber-400",
            "bg-emerald-500"
        );

        priorityDot.classList.add(priorityColors[value]);

        priorityOptions.forEach(function(option) {
            const selected =
                option.dataset.priorityValue === value;

            option.setAttribute(
                "aria-selected",
                String(selected)
            );

            option.classList.toggle(
                "bg-indigo-50",
                selected
            );

            option.classList.toggle(
                "font-semibold",
                selected
            );

            option.querySelector(
                "[data-priority-check]"
            ).classList.toggle("hidden", !selected);
        });
    }

    // Open the dropdown.
    function openPriorityMenu() {
        priorityMenu.classList.remove("hidden");

        priorityToggle.setAttribute(
            "aria-expanded",
            "true"
        );

        const selectedOption = Array.from(
            priorityOptions
        ).find(function(option) {
            return option.dataset.priorityValue ===
                   priorityInput.value;
        });

        if (selectedOption) {
            selectedOption.focus();
        }
    }

    // Close the dropdown.
    function closePriorityMenu(returnFocus) {
        priorityMenu.classList.add("hidden");

        priorityToggle.setAttribute(
            "aria-expanded",
            "false"
        );

        if (returnFocus) {
            priorityToggle.focus();
        }
    }

    // Click the priority selector.
    priorityToggle.addEventListener(
        "click",
        function() {
            if (priorityMenu.classList.contains("hidden")) {
                openPriorityMenu();
            } else {
                closePriorityMenu(false);
            }
        }
    );

    // Open with keyboard.
    priorityToggle.addEventListener(
        "keydown",
        function(event) {
            if (
                event.key === "ArrowDown" ||
                event.key === "ArrowUp"
            ) {
                event.preventDefault();
                openPriorityMenu();
            }
        }
    );

    // Handle priority options.
    priorityOptions.forEach(function(option, index) {

        option.addEventListener("click", function() {
            setPriority(option.dataset.priorityValue);
            closePriorityMenu(true);
        });

        option.addEventListener("keydown", function(event) {

            if (event.key === "Escape") {
                event.preventDefault();
                closePriorityMenu(true);
            }

            if (
                event.key === "ArrowDown" ||
                event.key === "ArrowUp"
            ) {
                event.preventDefault();

                const direction =
                    event.key === "ArrowDown" ? 1 : -1;

                const next = (
                    index + direction + priorityOptions.length
                ) % priorityOptions.length;

                priorityOptions[next].focus();
            }

            if (
                event.key === "Home" ||
                event.key === "End"
            ) {
                event.preventDefault();

                const destination =
                    event.key === "Home"
                        ? 0
                        : priorityOptions.length - 1;

                priorityOptions[destination].focus();
            }
        });
    });

    // Close when clicking outside.
    document.addEventListener("click", function(event) {
        if (!priorityPicker.contains(event.target)) {
            closePriorityMenu(false);
        }
    });

    // Close when focus moves outside.
    document.addEventListener("focusin", function(event) {
        if (!priorityPicker.contains(event.target)) {
            closePriorityMenu(false);
        }
    });

    // Sync the displayed priority after adding a task.
    document.getElementById("taskForm").addEventListener(
        "submit",
        function() {
            setPriority(priorityInput.value);
            closePriorityMenu(false);
        }
    );

    // Default selected priority.
    setPriority("Medium");

})();
