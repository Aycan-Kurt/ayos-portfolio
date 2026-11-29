/* AyOS Minesweeper. The board logic is independent of the DOM for verification. */
(function () {
    "use strict";
    function createMinesweeper(size = 9, mineCount = 10, random = Math.random) {
        const cells = Array.from({ length: size * size }, () => ({ mine: false, adjacent: 0, revealed: false, flagged: false }));
        let phase = "ready", exploded = -1;
        function neighbors(index) {
            const row = Math.floor(index / size), column = index % size, result = [];
            for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
                if ((!x && !y) || row + y < 0 || row + y >= size || column + x < 0 || column + x >= size) continue;
                result.push((row + y) * size + column + x);
            }
            return result;
        }
        function plant(first) {
            const safe = new Set([first, ...neighbors(first)]);
            const candidates = cells.map((_, index) => index).filter(index => !safe.has(index));
            for (let index = candidates.length - 1; index > 0; index--) {
                const swap = Math.floor(random() * (index + 1));
                [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
            }
            candidates.slice(0, mineCount).forEach(index => { cells[index].mine = true; });
            cells.forEach((cell, index) => { cell.adjacent = neighbors(index).filter(other => cells[other].mine).length; });
        }
        function reveal(index) {
            const cell = cells[index];
            if (!cell || cell.revealed || cell.flagged || phase === "won" || phase === "lost") return false;
            if (phase === "ready") { plant(index); phase = "playing"; }
            if (cell.mine) {
                exploded = index;
                phase = "lost";
                cells.forEach(item => { if (item.mine) item.revealed = true; });
                return true;
            }
            const queue = [index];
            while (queue.length) {
                const current = queue.pop(), item = cells[current];
                if (item.revealed || item.flagged || item.mine) continue;
                item.revealed = true;
                if (item.adjacent === 0) neighbors(current).forEach(other => { if (!cells[other].revealed && !cells[other].flagged) queue.push(other); });
            }
            if (cells.filter(item => item.revealed).length === cells.length - mineCount) {
                phase = "won";
                cells.forEach(item => { if (item.mine) item.flagged = true; });
            }
            return true;
        }
        function toggleFlag(index) {
            const cell = cells[index];
            if (!cell || cell.revealed || phase === "won" || phase === "lost") return false;
            if (!cell.flagged && cells.filter(item => item.flagged).length >= mineCount) return false;
            cell.flagged = !cell.flagged;
            return true;
        }
        function getState() {
            return { size, mineCount, phase, exploded, flags: cells.filter(cell => cell.flagged).length, revealed: cells.filter(cell => cell.revealed && !cell.mine).length, cells: cells.map(cell => ({ ...cell })) };
        }
        return { reveal, toggleFlag, getState };
    }
    globalThis.AyOSMinesweeperFactory = createMinesweeper;
    if (typeof document === "undefined") return;

    const board = document.getElementById("gameBoard"), difficulty = document.getElementById("gameDifficulty");
    const status = document.getElementById("gameStatus"), face = document.getElementById("gameFace");
    const timerLabel = document.getElementById("gameTimer"), flagButton = document.getElementById("flagModeButton");
    const remaining = document.getElementById("minesRemaining"), card = document.querySelector(".game-card");
    let engine, buttons = [], flagMode = false, startedAt = 0, timer = null, focusIndex = 0;

    function formatTime(seconds) {
        return Math.floor(seconds / 60).toString().padStart(2, "0") + ":" + (seconds % 60).toString().padStart(2, "0");
    }
    function updateTime() { timerLabel.textContent = formatTime(Math.floor((Date.now() - startedAt) / 1000)); }
    function stopTimer() { if (timer !== null) clearInterval(timer); timer = null; }
    function syncTimer(phase) {
        if (phase === "playing" && !startedAt) { startedAt = Date.now(); timer = setInterval(updateTime, 1000); }
        if (phase === "won" || phase === "lost") { if (startedAt) updateTime(); stopTimer(); }
    }
    function render() {
        const state = engine.getState();
        syncTimer(state.phase);
        remaining.textContent = String(state.mineCount - state.flags);
        card.classList.toggle("is-won", state.phase === "won");
        card.classList.toggle("is-lost", state.phase === "lost");
        face.textContent = state.phase === "won" ? "✧" : state.phase === "lost" ? "☹" : "☺";
        status.textContent = state.phase === "won" ? "A perfect little sweep! You found every safe square." : state.phase === "lost" ? "A little boom. Take a breath and try a new field!" : state.phase === "ready" ? "Pick a square to begin. Your first move is always safe." : flagMode ? "Flag mode is on. Tap a square to place or remove a flag." : "The numbers tell you how many mines are nearby.";
        buttons.forEach(function (button, index) {
            const cell = state.cells[index], wrong = state.phase === "lost" && cell.flagged && !cell.mine;
            button.classList.toggle("is-revealed", cell.revealed);
            button.classList.toggle("is-flagged", cell.flagged);
            button.classList.toggle("is-mine", cell.mine && cell.revealed);
            button.classList.toggle("is-exploded", index === state.exploded);
            button.classList.toggle("is-wrong", wrong);
            button.dataset.number = cell.revealed && !cell.mine ? String(cell.adjacent) : "";
            button.textContent = wrong ? "×" : cell.flagged ? "⚑" : cell.revealed ? cell.mine ? "✹" : cell.adjacent || "" : "";
            const row = Math.floor(index / state.size) + 1, column = index % state.size + 1;
            const description = wrong ? "incorrect flag" : cell.flagged ? "flagged" : cell.revealed ? cell.mine ? "mine" : cell.adjacent ? cell.adjacent + " nearby mines" : "empty" : "covered";
            button.setAttribute("aria-label", "Row " + row + ", column " + column + ", " + description);
            button.setAttribute("aria-disabled", String(cell.revealed || state.phase === "won" || state.phase === "lost"));
            button.tabIndex = index === focusIndex ? 0 : -1;
        });
    }
    function reveal(index) { const changed = engine.reveal(index); if (changed) render(); return changed; }
    function toggleFlag(index) { const changed = engine.toggleFlag(index); if (changed) render(); return changed; }
    function setFocus(index) {
        focusIndex = index;
        buttons.forEach((button, cellIndex) => { button.tabIndex = cellIndex === index ? 0 : -1; });
        buttons[index].focus({ preventScroll: true });
    }
    function newGame(level = difficulty.value) {
        if (!["easy", "medium"].includes(level)) level = "easy";
        difficulty.value = level;
        const size = level === "medium" ? 12 : 9, mines = level === "medium" ? 24 : 10;
        stopTimer(); startedAt = 0; focusIndex = 0; timerLabel.textContent = "00:00";
        engine = createMinesweeper(size, mines);
        board.replaceChildren(); buttons = [];
        board.style.setProperty("--board-size", size);
        board.setAttribute("aria-rowcount", String(size));
        board.setAttribute("aria-colcount", String(size));
        let row;
        for (let index = 0; index < size * size; index++) {
            if (index % size === 0) {
                row = document.createElement("div");
                row.className = "mine-row";
                row.setAttribute("role", "row");
                board.appendChild(row);
            }
            const button = document.createElement("button");
            button.type = "button";
            button.className = "mine-cell";
            button.dataset.index = String(index);
            button.setAttribute("role", "gridcell");
            button.setAttribute("aria-rowindex", String(Math.floor(index / size) + 1));
            button.setAttribute("aria-colindex", String(index % size + 1));
            button.addEventListener("click", function () { focusIndex = index; if (flagMode) toggleFlag(index); else reveal(index); });
            button.addEventListener("contextmenu", function (event) { event.preventDefault(); focusIndex = index; toggleFlag(index); });
            button.addEventListener("keydown", function (event) {
                let target = index;
                if (event.key === "ArrowLeft") target = index % size > 0 ? index - 1 : index;
                else if (event.key === "ArrowRight") target = index % size < size - 1 ? index + 1 : index;
                else if (event.key === "ArrowUp") target = index >= size ? index - size : index;
                else if (event.key === "ArrowDown") target = index < size * (size - 1) ? index + size : index;
                else if (event.key.toLowerCase() === "f") { event.preventDefault(); toggleFlag(index); return; }
                else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); reveal(index); return; }
                else return;
                event.preventDefault(); setFocus(target);
            });
            row.appendChild(button); buttons.push(button);
        }
        render();
    }
    document.getElementById("newGameButton").addEventListener("click", () => newGame());
    face.addEventListener("click", () => newGame());
    difficulty.addEventListener("change", () => newGame());
    flagButton.addEventListener("click", function () {
        flagMode = !flagMode;
        flagButton.setAttribute("aria-pressed", String(flagMode));
        document.getElementById("flagModeLabel").textContent = flagMode ? "on" : "off";
        render();
    });
    window.addEventListener("pagehide", stopTimer);
    window.AyOSMinesweeper = { newGame, reveal, toggleFlag, getState: () => engine.getState() };
    newGame();
})();
