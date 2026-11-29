/* AyOS Snake. Steer with arrows/WASD, swipe, or the on-screen pad. */
(function () {
    "use strict";
    const canvas = document.getElementById("snakeCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const overlay = document.getElementById("snakeOverlay");
    const scoreLabel = document.getElementById("snakeScore"), bestLabel = document.getElementById("snakeBest");
    const status = document.getElementById("snakeStatus"), pauseButton = document.getElementById("snakePause");
    const speedSelect = document.getElementById("snakeSpeed"), wrapBox = document.getElementById("snakeWrap");
    const card = document.querySelector(".snake-card");
    const GRID = 20, CELL = canvas.width / GRID;
    const SPEEDS = { slow: 150, normal: 105, fast: 70 };
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const BEST_KEY = "ayosSnakeBest";
    let snake, direction, queue, food, bonus, score, phase, timer = null, best = 0, visible = false, pulse = 0;
    try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch (_) { best = 0; }
    bestLabel.textContent = String(best);

    function randomFree() {
        const taken = new Set(snake.map(p => p.x + "," + p.y));
        if (food) taken.add(food.x + "," + food.y);
        if (bonus) taken.add(bonus.x + "," + bonus.y);
        const free = [];
        for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (!taken.has(x + "," + y)) free.push({ x, y });
        return free.length ? free[Math.floor(Math.random() * free.length)] : null;
    }
    function reset() {
        stop();
        snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
        direction = "right";
        queue = [];
        food = null; bonus = null;
        food = randomFree();
        score = 0;
        phase = "ready";
        scoreLabel.textContent = "0";
        card.classList.remove("is-lost");
        showOverlay("Snake", "Press Space or ▶ to start.<br>Eat the berries, don't bite your tail!");
        pauseButton.textContent = "▶";
        pauseButton.setAttribute("aria-label", "Start");
        status.textContent = "Arrow keys or WASD to steer. Swipe on touch screens.";
        draw();
    }
    function showOverlay(title, html) {
        overlay.hidden = false;
        overlay.innerHTML = "<strong>" + title + "</strong><span>" + html + "</span>";
    }
    function start() {
        if (phase === "over") reset();
        if (phase === "playing") return;
        phase = "playing";
        overlay.hidden = true;
        pauseButton.textContent = "❚❚";
        pauseButton.setAttribute("aria-label", "Pause");
        status.textContent = "Go go go! Space pauses.";
        stop();
        timer = setInterval(tick, SPEEDS[speedSelect.value] || SPEEDS.normal);
    }
    function pause(message) {
        if (phase !== "playing") return;
        phase = "paused";
        stop();
        pauseButton.textContent = "▶";
        pauseButton.setAttribute("aria-label", "Resume");
        showOverlay("Paused", message || "Press Space or ▶ to carry on.");
    }
    function stop() { if (timer) clearInterval(timer); timer = null; }
    function turn(name) {
        if (!DIRS[name]) return;
        if (phase === "ready" || phase === "paused") start();
        if (phase !== "playing") return;
        const last = queue.length ? queue[queue.length - 1] : direction;
        const [lx, ly] = DIRS[last], [nx, ny] = DIRS[name];
        if (lx + nx === 0 && ly + ny === 0) return; // no U-turn into yourself
        if (name !== last && queue.length < 3) queue.push(name);
    }
    function tick() {
        if (queue.length) direction = queue.shift();
        const [dx, dy] = DIRS[direction];
        let head = { x: snake[0].x + dx, y: snake[0].y + dy };
        if (wrapBox.checked) head = { x: (head.x + GRID) % GRID, y: (head.y + GRID) % GRID };
        const hitsWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
        const willGrow = (food && head.x === food.x && head.y === food.y) || (bonus && head.x === bonus.x && head.y === bonus.y);
        const body = willGrow ? snake : snake.slice(0, -1);
        if (hitsWall || body.some(p => p.x === head.x && p.y === head.y)) { gameOver(); return; }
        snake.unshift(head);
        if (food && head.x === food.x && head.y === food.y) {
            score += 1;
            food = randomFree();
            if (!bonus && Math.random() < .18) { bonus = randomFree(); if (bonus) bonus.ttl = 40; }
        } else if (bonus && head.x === bonus.x && head.y === bonus.y) {
            score += 5;
            bonus = null;
            status.textContent = "★ Bonus star! +5";
        } else snake.pop();
        if (bonus && --bonus.ttl <= 0) bonus = null;
        scoreLabel.textContent = String(score);
        if (!food) { win(); return; }
        draw();
    }
    function saveBest() {
        if (score > best) {
            best = score;
            bestLabel.textContent = String(best);
            try { localStorage.setItem(BEST_KEY, String(best)); } catch (_) { /* optional */ }
            return true;
        }
        return false;
    }
    function gameOver() {
        stop();
        phase = "over";
        card.classList.add("is-lost");
        const record = saveBest();
        pauseButton.textContent = "↻";
        pauseButton.setAttribute("aria-label", "Play again");
        showOverlay(record ? "New best! ★" : "Oops!", "You scored " + score + ". Press Space or ↻ to play again.");
        status.textContent = record ? "A new personal best: " + score + "!" : "Bumped! Your score: " + score + ".";
        draw();
    }
    function win() {
        stop(); phase = "over"; saveBest();
        showOverlay("You filled the field! 🎉", "Score " + score + ". Incredible.");
    }

    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
    function draw() {
        pulse = (pulse + 1) % 20;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
            ctx.fillStyle = (x + y) % 2 ? "#f3ecfa" : "#f8f3fc";
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
        if (food) {
            const cx = food.x * CELL + CELL / 2, cy = food.y * CELL + CELL / 2;
            ctx.fillStyle = "#e3789a";
            ctx.beginPath(); ctx.arc(cx, cy + 1, CELL * .36, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#7fb58d";
            ctx.beginPath(); ctx.ellipse(cx + 2, cy - CELL * .32, CELL * .16, CELL * .08, -.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,.7)";
            ctx.beginPath(); ctx.arc(cx - 3, cy - 2, 2, 0, Math.PI * 2); ctx.fill();
        }
        if (bonus) {
            ctx.fillStyle = bonus.ttl < 12 && bonus.ttl % 2 ? "#f4d77b" : "#e9b949";
            ctx.font = Math.round(CELL * .95) + "px Segoe UI Symbol, sans-serif";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("★", bonus.x * CELL + CELL / 2, bonus.y * CELL + CELL / 2 + 1);
        }
        snake.forEach(function (part, index) {
            const t = index / Math.max(1, snake.length - 1);
            const r = Math.round(151 - t * 40), g = Math.round(113 + t * 50), b = Math.round(191 + t * 10);
            ctx.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
            const inset = index === 0 ? 1 : 2;
            roundRect(part.x * CELL + inset, part.y * CELL + inset, CELL - inset * 2, CELL - inset * 2, index === 0 ? 7 : 5);
            ctx.fill();
        });
        // Eyes look where the snake is going.
        const head = snake[0], [dx, dy] = DIRS[direction];
        const hx = head.x * CELL + CELL / 2, hy = head.y * CELL + CELL / 2;
        [[-1, 1], [1, 1]].forEach(function ([side]) {
            const ex = hx + dx * 4 + (dy !== 0 ? side * 4.5 : 0), ey = hy + dy * 4 + (dx !== 0 ? side * 4.5 : 0);
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex, ey, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#3b2c4f"; ctx.beginPath(); ctx.arc(ex + dx * 1.2, ey + dy * 1.2, 1.6, 0, Math.PI * 2); ctx.fill();
        });
    }

    document.addEventListener("keydown", function (event) {
        const target = event.target instanceof Element ? event.target : document.body;
        if (!visible || target.closest("select, input")) return;
        const keys = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
        if (target.closest(".hub-tab") && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return;
        if (keys[event.key]) { event.preventDefault(); turn(keys[event.key]); }
        else if (event.key === " " && !target.closest("button")) { event.preventDefault(); phase === "playing" ? pause() : start(); }
    });
    pauseButton.addEventListener("click", () => phase === "playing" ? pause() : start());
    document.getElementById("snakeNew").addEventListener("click", reset);
    speedSelect.addEventListener("change", function () { if (phase === "playing") { stop(); timer = setInterval(tick, SPEEDS[speedSelect.value]); } speedSelect.blur(); });
    document.querySelectorAll(".snake-pad [data-dir]").forEach(button => button.addEventListener("click", () => turn(button.dataset.dir)));
    overlay.addEventListener("click", () => phase === "playing" ? pause() : start());
    let touch = null;
    canvas.addEventListener("touchstart", event => { touch = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }, { passive: true });
    canvas.addEventListener("touchmove", event => { if (phase === "playing") event.preventDefault(); }, { passive: false });
    canvas.addEventListener("touchend", function (event) {
        if (!touch) return;
        const dx = event.changedTouches[0].clientX - touch.x, dy = event.changedTouches[0].clientY - touch.y;
        touch = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { if (phase !== "playing") start(); return; }
        turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    });
    window.addEventListener("ayos:game-shown", function (event) {
        visible = event.detail.game === "snake";
        if (!visible) pause("Welcome back! Press Space or ▶ to carry on.");
    });
    window.addEventListener("blur", () => pause());
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    reset();
})();
