/* Little Aycan: an animated guide who presents the portfolio window by window,
   then walks to the top-right corner, where she waves and dances now and then. */
(function () {
    "use strict";
    const desktop = document.getElementById("desktop");
    if (!desktop) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const DOCK_KEY = "ayosGuideDock";

    const SVG = `
<svg class="g-svg" viewBox="0 0 140 220" aria-hidden="true" focusable="false">
  <ellipse class="g-shadow" cx="70" cy="209" rx="30" ry="5"/>
  <g class="g-figure">
    <path class="g-hair" d="M38 58 C36 18 104 18 102 58 C104 92 109 122 106 152 C94 159 46 159 34 152 C31 122 36 92 38 58Z"/>
    <g class="g-leg g-leg-l"><rect x="55" y="158" width="13" height="42" rx="5" class="g-jeans"/><path d="M50 204 Q50 197 58 197 L66 197 Q68 204 66 206 L52 206 Q50 206 50 204Z" class="g-shoe"/></g>
    <g class="g-leg g-leg-r"><rect x="72" y="158" width="13" height="42" rx="5" class="g-jeans"/><path d="M74 197 L82 197 Q90 197 90 204 Q90 206 88 206 L74 206 Q72 204 74 197Z" class="g-shoe"/></g>
    <g class="g-body">
      <rect x="63" y="84" width="14" height="18" rx="5" class="g-skin"/>
      <path d="M44 114 Q46 100 60 98 L80 98 Q94 100 96 114 L99 166 Q70 173 41 166 Z" class="g-top"/>
      <rect x="59" y="93" width="22" height="10" rx="4" class="g-collar"/>
      <path d="M55 120 Q70 126 85 120" class="g-fold"/>
      <g class="g-arm g-arm-l"><rect x="40" y="103" width="13" height="46" rx="6.5" class="g-top"/><circle cx="46.5" cy="152" r="6.2" class="g-skin"/></g>
      <g class="g-arm g-arm-r"><rect x="87" y="103" width="13" height="46" rx="6.5" class="g-top"/><circle cx="93.5" cy="152" r="6.2" class="g-skin"/></g>
      <g class="g-head">
        <ellipse cx="46.5" cy="66" rx="4" ry="6" class="g-skin"/>
        <ellipse cx="93.5" cy="66" rx="4" ry="6" class="g-skin"/>
        <ellipse cx="70" cy="62" rx="23" ry="27" class="g-skin"/>
        <path d="M55.5 50 Q61 45.5 66.5 48.6" class="g-brow"/>
        <path d="M73.5 48.6 Q79 45.5 84.5 50" class="g-brow"/>
        <g class="g-eyes">
          <ellipse cx="61" cy="59.5" rx="3.8" ry="4.6" class="g-iris"/><circle cx="62.4" cy="57.8" r="1.4" class="g-shine"/>
          <ellipse cx="79" cy="59.5" rx="3.8" ry="4.6" class="g-iris"/><circle cx="80.4" cy="57.8" r="1.4" class="g-shine"/>
          <path d="M56.2 56.4 Q61 53.2 65.6 55.8" class="g-lash"/><path d="M74.4 55.8 Q79 53.2 83.8 56.4" class="g-lash"/>
        </g>
        <path d="M70 62 Q68.8 68 71 69.4" class="g-nose"/>
        <ellipse cx="56.5" cy="70" rx="4.4" ry="2.5" class="g-blush"/>
        <ellipse cx="83.5" cy="70" rx="4.4" ry="2.5" class="g-blush"/>
        <path d="M63.5 75 Q70 80.5 76.5 75" class="g-mouth g-mouth-smile"/>
        <ellipse cx="70" cy="77" rx="4.2" ry="3.4" class="g-mouth-open"/>
        <path d="M46 60 C43 28 97 28 94 60 C89 45 81 38.5 70 38.5 C59 38.5 51 45 46 60Z" class="g-hair"/>
        <path d="M70 33 C52 31 43 44 44.5 63 C45 82 42 104 37 132 C44 135 49 132 51 127 C50 106 48.5 84 50.5 67 C52.5 52 59 42 70 38 Z" class="g-hair"/>
        <path d="M70 33 C88 31 97 44 95.5 63 C95 82 98 104 103 132 C96 135 91 132 89 127 C90 106 91.5 84 89.5 67 C87.5 52 81 42 70 38 Z" class="g-hair"/>
        <path d="M58 36 Q50 44 48 58" class="g-hair-shine"/>
      </g>
    </g>
  </g>
  <g class="g-notes"><text x="10" y="40">♪</text><text x="118" y="30">♫</text><text x="122" y="80">♪</text></g>
</svg>`;

    const STEPS = [
        { say: "Hi, I'm Aycan! 👋 Welcome to my little desktop. Let me show you around my portfolio.", pose: "wave", ms: 4600 },
        { open: "about", say: "First, a little about me: I'm a 4th-year Software Engineering student at Yaşar University.", ms: 5600 },
        { open: "education", say: "Here's my education — a B.Sc. in Software Engineering (2022–2027) after Bornova Anatolian High School.", ms: 5600 },
        { open: "training", say: "My certifications: I was one of 1,500 scholars chosen from 31,700 applicants for the Google AI & Technology Academy.", ms: 6200 },
        { open: "experience", say: "My internships: machine learning at NISO, and an SEO analysis tool with PHP & JavaScript at Adres Gezgini.", ms: 6200 },
        { open: "projects", say: "And these are the projects I've built. Have a click around!", ms: 5400 },
        { open: "skills", say: "Python, Java, PHP, MySQL, C/C++, Git… the tools I love working with.", ms: 5000 },
        { say: "That's my story so far! I'll wait up in the corner — click me anytime. 💜", pose: "wave", ms: 4200, end: true }
    ];
    const IDLE_LINES = ["Hi there! 👋", "Nice to see you! 💜", "Try the Snake game 🐍", "Take a selfie in Camera 📷", "Drag the icons wherever you like!", "Deleted something? Check the Recycle Bin ♻️"];

    const root = document.createElement("div");
    root.className = "ay-guide";
    root.setAttribute("role", "complementary");
    root.setAttribute("aria-label", "Aycan, your guide");
    root.innerHTML = '<button type="button" class="ay-guide-figure" aria-label="Talk to Aycan">' + SVG + '</button>' +
        '<div class="ay-guide-bubble" role="status" aria-live="polite" hidden><p class="ay-guide-text"></p><div class="ay-guide-actions"></div></div>';
    document.body.appendChild(root);
    const figure = root.querySelector(".ay-guide-figure");
    const bubble = root.querySelector(".ay-guide-bubble");
    const text = root.querySelector(".ay-guide-text");
    const actions = root.querySelector(".ay-guide-actions");

    let mode = "hidden", stepIndex = -1, stepTimer = null, idleTimer = null, poseTimer = null, bubbleTimer = null, opened = [];
    const wait = ms => new Promise(resolve => setTimeout(resolve, reduceMotion ? Math.min(ms, 60) : ms));

    function setPose(pose, duration) {
        clearTimeout(poseTimer);
        root.classList.remove("pose-wave", "pose-dance", "pose-walk", "pose-point", "pose-talk");
        if (pose) root.classList.add("pose-" + pose);
        if (pose && duration) poseTimer = setTimeout(() => setPose(null), duration);
    }
    function say(message, buttons, keep) {
        clearTimeout(bubbleTimer);
        text.textContent = message;
        actions.replaceChildren();
        (buttons || []).forEach(function ([label, handler, primary]) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "ay-guide-button" + (primary ? " is-primary" : "");
            button.textContent = label;
            button.addEventListener("click", function (event) { event.stopPropagation(); handler(); });
            actions.appendChild(button);
        });
        actions.hidden = !actions.children.length;
        root.classList.toggle("bubble-flip", root.classList.contains("is-docked") && root.getBoundingClientRect().left < 290);
        bubble.hidden = false;
        bubble.classList.remove("is-popping"); void bubble.offsetWidth; bubble.classList.add("is-popping");
        root.classList.add("is-talking");
        setTimeout(() => root.classList.remove("is-talking"), Math.min(2600, 600 + message.length * 30));
        if (!keep) bubbleTimer = setTimeout(hideBubble, 3600);
    }
    function hideBubble() { bubble.hidden = true; root.classList.remove("is-talking"); }

    function area() { return desktop.getBoundingClientRect(); }
    function figureSize() { return { width: figure.offsetWidth, height: figure.offsetHeight }; }
    function moveTo(x, y) {
        root.style.left = Math.round(x) + "px";
        root.style.top = Math.round(y) + "px";
    }
    async function walkTo(x, y) {
        const from = root.getBoundingClientRect();
        const distance = Math.hypot(x - from.left, y - from.top);
        const duration = reduceMotion ? 0 : Math.min(2400, Math.max(500, distance * 2.6));
        root.classList.toggle("is-facing-left", x < from.left - 4);
        root.style.transitionDuration = duration + "ms";
        setPose("walk");
        moveTo(x, y);
        await wait(duration);
        setPose(null);
        root.classList.remove("is-facing-left");
    }
    function tourSpot() {
        const a = area(), s = figureSize();
        return { x: a.left + 12, y: a.bottom - s.height - 4 };
    }
    function dockSpot() {
        const s = figureSize();
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(DOCK_KEY)); } catch (_) { /* default corner */ }
        if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return clampSpot(saved);
        // Below the window title bars so a maximized window's buttons stay reachable.
        return { x: window.innerWidth - s.width - 14, y: area().top + 48 };
    }
    function clampSpot(point) {
        const s = figureSize(), a = area();
        return { x: Math.max(4, Math.min(point.x, window.innerWidth - s.width - 4)), y: Math.max(a.top + 2, Math.min(point.y, a.bottom - s.height)) };
    }

    // Each portfolio window opens on top of the previous one, slightly offset, beside the guide.
    function cascade(id, index) {
        if (!window.AyOS) return;
        window.AyOS.openWindow(id);
        const work = window.AyOS.workArea(), app = window.AyOS.apps[id];
        const narrow = work.width < 760;
        const left = narrow ? 8 + index * 10 : Math.min(160, work.width * .14) + index * 38;
        const top = narrow ? 8 + index * 12 : 14 + index * 30;
        const width = Math.min(app.width, work.width - left - 12);
        const height = Math.min(app.height, work.height - top - (narrow ? 150 : 14));
        window.AyOS.setWindowRect(id, { x: left, y: top, width, height });
    }

    async function startTour() {
        stopIdle();
        clearTimeout(stepTimer);
        mode = "tour";
        root.classList.remove("is-docked");
        root.classList.add("is-touring");
        await wait(30);
        const spot = tourSpot();
        if (!root.classList.contains("is-visible")) {
            moveTo(-figureSize().width - 20, spot.y);
            root.classList.add("is-visible");
            await wait(60);
        }
        await walkTo(spot.x, spot.y);
        opened = [];
        runStep(0);
    }
    function runStep(index) {
        if (mode !== "tour") return;
        clearTimeout(stepTimer);
        stepIndex = index;
        const step = STEPS[index];
        if (!step) { finishTour(); return; }
        if (step.open) { cascade(step.open, opened.length); opened.push(step.open); }
        setPose(step.pose || (step.open ? "point" : null), step.pose === "wave" ? 2600 : 0);
        const last = index === STEPS.length - 1;
        say(step.say, [
            [(index + 1) + " / " + STEPS.length, () => {}],
            ["Skip tour", finishTour],
            [last ? "Done ✓" : "Next ›", () => runStep(index + 1), true]
        ], true);
        actions.firstChild.classList.add("is-counter");
        actions.firstChild.disabled = true;
        bubble.style.setProperty("--step-ms", step.ms + "ms");
        bubble.classList.remove("is-timing"); void bubble.offsetWidth; bubble.classList.add("is-timing");
        stepTimer = setTimeout(() => runStep(index + 1), reduceMotion ? step.ms + 2000 : step.ms);
    }
    async function finishTour() {
        if (mode !== "tour") return;
        clearTimeout(stepTimer);
        mode = "walking";
        bubble.classList.remove("is-timing");
        hideBubble();
        setPose(null);
        await dock(true);
    }
    async function dock(walk) {
        root.classList.remove("is-touring");
        root.classList.add("is-docked", "is-visible");
        await wait(walk ? 380 : 0); // let the size shrink before measuring
        const spot = dockSpot();
        if (walk) await walkTo(spot.x, spot.y);
        else { root.style.transitionDuration = "0ms"; moveTo(spot.x, spot.y); }
        mode = "docked";
        setPose("wave", 2200);
        say("I'm right here if you need me! 👋");
        scheduleIdle();
    }

    function scheduleIdle() {
        stopIdle();
        if (mode !== "docked" || reduceMotion) return;
        idleTimer = setTimeout(function () {
            if (mode !== "docked" || document.hidden) { scheduleIdle(); return; }
            const roll = Math.random();
            if (roll < .45) { setPose("wave", 2400); if (Math.random() < .6) say(IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)]); }
            else if (roll < .8) dance();
            else setPose("talk", 1600);
            scheduleIdle();
        }, 9000 + Math.random() * 9000);
    }
    function stopIdle() { clearTimeout(idleTimer); }
    function dance() { setPose("dance", 3600); }

    // Click Aycan for a menu; drag her to put her somewhere else.
    let drag = null;
    figure.addEventListener("pointerdown", function (event) {
        if (mode !== "docked" || event.button !== 0) return;
        const rect = root.getBoundingClientRect();
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
        figure.setPointerCapture(event.pointerId);
    });
    figure.addEventListener("pointermove", function (event) {
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 6) return;
        if (!drag.moved) { drag.moved = true; root.style.transitionDuration = "0ms"; hideBubble(); root.classList.add("is-held"); }
        const spot = clampSpot({ x: drag.left + dx, y: drag.top + dy });
        moveTo(spot.x, spot.y);
    });
    function endDrag(event) {
        if (!drag || drag.id !== event.pointerId) return;
        const moved = drag.moved;
        drag = null;
        root.classList.remove("is-held");
        if (moved) {
            figure.dataset.dragged = "1";
            setTimeout(() => delete figure.dataset.dragged, 50);
            try { localStorage.setItem(DOCK_KEY, JSON.stringify({ x: parseFloat(root.style.left), y: parseFloat(root.style.top) })); } catch (_) { /* fine */ }
        }
    }
    figure.addEventListener("pointerup", endDrag);
    figure.addEventListener("pointercancel", endDrag);
    figure.addEventListener("click", function () {
        if (figure.dataset.dragged) return;
        if (mode === "tour") { runStep(stepIndex + 1); return; }
        if (mode !== "docked") return;
        setPose("wave", 2000);
        say("Hi! What shall we do? 😊", [
            ["▶ Replay tour", () => { hideBubble(); startTour(); }, true],
            ["💃 Dance", () => { hideBubble(); dance(); }],
            ["✕", hideBubble]
        ], true);
        bubbleTimer = setTimeout(hideBubble, 7000);
        scheduleIdle();
    });
    figure.addEventListener("dblclick", event => { if (mode === "docked") { event.preventDefault(); hideBubble(); dance(); } });

    window.addEventListener("resize", function () {
        if (mode === "docked") { root.style.transitionDuration = "0ms"; const s = clampSpot({ x: parseFloat(root.style.left), y: parseFloat(root.style.top) }); moveTo(s.x, s.y); }
        else if (mode === "tour") { root.style.transitionDuration = "0ms"; const s = tourSpot(); moveTo(s.x, s.y); }
    });
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && mode === "tour") finishTour(); });

    function begin() {
        const requested = new URLSearchParams(location.search).get("open");
        // A direct app link skips the tour; Aycan just waits in her corner.
        setTimeout(function () { if (requested) dock(false); else startTour(); }, reduceMotion ? 0 : 450);
    }
    window.addEventListener("ayos:booted", begin, { once: true });
    if (!document.documentElement.classList.contains("booting")) begin();
    window.AyOSGuide = { startTour, dance, wave: () => setPose("wave", 2400) };
})();
