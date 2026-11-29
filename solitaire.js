/* AyOS Solitaire (Klondike). Drag cards, or click one to send it to the best legal spot. */
(function () {
    "use strict";
    const board = document.getElementById("solBoard");
    if (!board) return;
    const movesLabel = document.getElementById("solMoves"), timeLabel = document.getElementById("solTime");
    const status = document.getElementById("solStatus"), drawSelect = document.getElementById("solDraw");
    const undoButton = document.getElementById("solUndo"), autoButton = document.getElementById("solAuto");
    const SUITS = ["♠", "♥", "♦", "♣"], RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
    const isRed = card => card.suit === 1 || card.suit === 2;
    let state, history = [], moves = 0, startedAt = 0, clock = null, won = false, drag = null, autoTimer = null;

    function shuffle(list) {
        for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
        return list;
    }
    function newGame() {
        clearInterval(autoTimer);
        const deck = shuffle(Array.from({ length: 52 }, (_, i) => ({ id: i, suit: Math.floor(i / 13), rank: i % 13 + 1, up: false })));
        state = { stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []] };
        for (let col = 0; col < 7; col++) for (let row = col; row < 7; row++) state.tableau[row].push(deck.pop());
        state.tableau.forEach(pile => { pile[pile.length - 1].up = true; });
        state.stock = deck;
        history = []; moves = 0; won = false;
        stopClock(); startedAt = 0; timeLabel.textContent = "00:00";
        board.classList.remove("is-won");
        status.textContent = "Drag cards, or click a card to send it to the best spot. Build the four foundations from Ace to King.";
        render();
    }
    const snapshot = () => JSON.stringify(state);
    function commit(before) {
        history.push(before);
        if (history.length > 200) history.shift();
        moves++;
        if (!startedAt) { startedAt = Date.now(); clock = setInterval(tickClock, 1000); }
        // Reveal the new top card of any tableau pile.
        state.tableau.forEach(pile => { if (pile.length && !pile[pile.length - 1].up) pile[pile.length - 1].up = true; });
        checkWin();
        render();
    }
    function tickClock() {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        timeLabel.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
    }
    function stopClock() { clearInterval(clock); clock = null; }
    function undo() {
        if (!history.length || won) return;
        state = JSON.parse(history.pop());
        moves++;
        render();
    }

    /* ---------- rules ---------- */
    function pileOf(ref) {
        if (ref.type === "tableau") return state.tableau[ref.index];
        if (ref.type === "foundation") return state.foundations[ref.index];
        return state[ref.type];
    }
    function canFoundation(card, index) {
        const pile = state.foundations[index], top = pile[pile.length - 1];
        return top ? top.suit === card.suit && card.rank === top.rank + 1 : card.rank === 1;
    }
    function canTableau(card, index) {
        const pile = state.tableau[index], top = pile[pile.length - 1];
        return top ? top.up && isRed(top) !== isRed(card) && card.rank === top.rank - 1 : card.rank === 13;
    }
    function movable(ref, cardIndex) {
        const pile = pileOf(ref);
        if (ref.type === "stock" || !pile[cardIndex] || !pile[cardIndex].up) return false;
        if (ref.type === "waste" || ref.type === "foundation") return cardIndex === pile.length - 1;
        return true; // any face-up tableau card carries the run on top of it
    }
    function tryMove(from, cardIndex, to) {
        const source = pileOf(from), cards = source.slice(cardIndex), first = cards[0];
        if (!first || (from.type === to.type && from.index === to.index)) return false;
        if (to.type === "foundation") { if (cards.length !== 1 || !canFoundation(first, to.index)) return false; }
        else if (to.type === "tableau") { if (!canTableau(first, to.index)) return false; }
        else return false;
        const before = snapshot();
        source.splice(cardIndex);
        pileOf(to).push(...cards);
        commit(before);
        return true;
    }
    // Clicking a card picks the most helpful legal destination.
    function autoMove(from, cardIndex) {
        const pile = pileOf(from), card = pile[cardIndex];
        if (cardIndex === pile.length - 1 && from.type !== "foundation") {
            for (let i = 0; i < 4; i++) if (canFoundation(card, i) && tryMove(from, cardIndex, { type: "foundation", index: i })) return true;
        }
        const order = [];
        for (let i = 0; i < 7; i++) if (state.tableau[i].length) order.push(i);
        for (let i = 0; i < 7; i++) if (!state.tableau[i].length) order.push(i);
        for (const i of order) {
            if (from.type === "tableau" && from.index === i) continue;
            if (card.rank === 13 && from.type === "tableau" && cardIndex === 0 && !state.tableau[i].length) continue; // pointless king shuffle
            if (tryMove(from, cardIndex, { type: "tableau", index: i })) return true;
        }
        return false;
    }
    function drawCards() {
        const before = snapshot();
        if (!state.stock.length) {
            if (!state.waste.length) return;
            state.stock = state.waste.reverse().map(card => ({ ...card, up: false }));
            state.waste = [];
        } else {
            const count = Number(drawSelect.value) || 1;
            for (let i = 0; i < count && state.stock.length; i++) { const card = state.stock.pop(); card.up = true; state.waste.push(card); }
        }
        commit(before);
    }
    function checkWin() {
        if (won || state.foundations.some(pile => pile.length !== 13)) return;
        won = true;
        stopClock();
        board.classList.add("is-won");
        status.textContent = "🎉 You won in " + moves + " moves and " + timeLabel.textContent + "! Press New game to play again.";
    }
    function canAutoFinish() {
        return !won && !state.stock.length && !state.waste.length && state.tableau.every(pile => pile.every(card => card.up));
    }
    function autoFinish() {
        autoButton.hidden = true;
        clearInterval(autoTimer);
        autoTimer = setInterval(function () {
            let moved = false;
            for (let t = 0; t < 7 && !moved; t++) {
                const pile = state.tableau[t];
                if (!pile.length) continue;
                for (let f = 0; f < 4 && !moved; f++) if (canFoundation(pile[pile.length - 1], f)) moved = tryMove({ type: "tableau", index: t }, pile.length - 1, { type: "foundation", index: f });
            }
            if (!moved || won) clearInterval(autoTimer);
        }, 90);
    }

    /* ---------- rendering ---------- */
    function cardElement(card) {
        const element = document.createElement("div");
        element.className = "sol-card-face" + (card.up ? (isRed(card) ? " is-red" : " is-black") : " is-down");
        element.dataset.id = String(card.id);
        if (card.up) {
            const label = RANKS[card.rank] + SUITS[card.suit];
            element.setAttribute("aria-label", label);
            element.innerHTML = '<span class="sol-corner">' + RANKS[card.rank] + "<br>" + SUITS[card.suit] + '</span><span class="sol-pip">' + SUITS[card.suit] + '</span><span class="sol-corner is-bottom">' + RANKS[card.rank] + "<br>" + SUITS[card.suit] + "</span>";
        } else element.setAttribute("aria-label", "Face-down card");
        return element;
    }
    function slot(ref, extraClass, label) {
        const element = document.createElement("div");
        element.className = "sol-pile " + extraClass;
        element.dataset.type = ref.type;
        if (ref.index !== undefined) element.dataset.index = String(ref.index);
        if (label) element.dataset.label = label;
        return element;
    }
    function render() {
        board.replaceChildren();
        const big = window.innerWidth >= 900 && window.innerHeight >= 520;
        const width = big ? Math.min(window.innerWidth - 90, 1180) : (board.clientWidth || 600);
        // Fit the width, and on big screens also the height (a long column is about 5 card heights tall).
        const cardWidth = Math.max(40, Math.min(140, big ? (width - 6 * 8) / 8.7 : (width - 6 * 8) / 7, big ? (window.innerHeight - 220) / 4.2 : 96));
        board.style.setProperty("--card-w", cardWidth + "px");
        const downGap = cardWidth * .14, upGap = cardWidth * .3;

        const top = document.createElement("div");
        top.className = "sol-top";
        const stock = slot({ type: "stock" }, "is-stock", state.stock.length ? "" : "↻");
        state.stock.forEach((card, i) => { const el = cardElement(card); el.style.transform = "translate(" + -Math.min(i, 6) * .4 + "px," + -Math.min(i, 6) * .4 + "px)"; stock.appendChild(el); });
        stock.setAttribute("role", "button");
        stock.tabIndex = 0;
        stock.setAttribute("aria-label", state.stock.length ? "Draw from stock (" + state.stock.length + " cards)" : "Turn the waste pile over");
        stock.addEventListener("click", drawCards);
        stock.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); drawCards(); } });

        const waste = slot({ type: "waste" }, "is-waste");
        const fan = Number(drawSelect.value) === 3 ? 3 : 1;
        const visibleWaste = state.waste.slice(-Math.max(fan, 2));
        const shown = state.waste.length - visibleWaste.length;
        visibleWaste.forEach(function (card, i) {
            const el = cardElement(card);
            const offset = fan === 3 ? i : 0;
            el.style.left = offset * cardWidth * .26 + "px";
            el.dataset.index = String(shown + i);
            waste.appendChild(el);
        });
        top.append(stock, waste, document.createElement("span"));
        state.foundations.forEach(function (pile, index) {
            const foundation = slot({ type: "foundation", index }, "is-foundation", "A");
            pile.forEach((card, i) => { const el = cardElement(card); el.dataset.index = String(i); foundation.appendChild(el); });
            top.appendChild(foundation);
        });

        const tableau = document.createElement("div");
        tableau.className = "sol-tableau";
        let tallest = 0;
        state.tableau.forEach(function (pile, index) {
            const column = slot({ type: "tableau", index }, "is-column", "K");
            let y = 0;
            pile.forEach(function (card, i) {
                const el = cardElement(card);
                el.style.top = y + "px";
                el.dataset.index = String(i);
                column.appendChild(el);
                y += card.up ? upGap : downGap;
            });
            tallest = Math.max(tallest, y);
            tableau.appendChild(column);
        });
        tableau.style.minHeight = tallest + cardWidth * 1.4 + 8 + "px";
        board.append(top, tableau);
        undoButton.disabled = !history.length || won;
        movesLabel.textContent = String(moves);
        autoButton.hidden = !canAutoFinish();
    }

    /* ---------- pointer: drag or click ---------- */
    function refFromPile(element) { return { type: element.dataset.type, index: element.dataset.index === undefined ? undefined : Number(element.dataset.index) }; }
    board.addEventListener("pointerdown", function (event) {
        if (event.button !== 0 || won) return;
        const cardEl = event.target.closest(".sol-card-face"), pileEl = event.target.closest(".sol-pile");
        if (!cardEl || !pileEl || pileEl.dataset.type === "stock") return;
        const from = refFromPile(pileEl), cardIndex = Number(cardEl.dataset.index);
        if (!movable(from, cardIndex)) return;
        const elements = Array.from(pileEl.querySelectorAll(".sol-card-face")).filter(el => Number(el.dataset.index) >= cardIndex);
        drag = { from, cardIndex, elements, x: event.clientX, y: event.clientY, moved: false, pointerId: event.pointerId };
        board.setPointerCapture(event.pointerId);
        event.preventDefault();
    });
    board.addEventListener("pointermove", function (event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 5) return;
        drag.moved = true;
        drag.elements.forEach(el => { el.classList.add("is-dragging"); el.style.translate = dx + "px " + dy + "px"; });
        const target = dropTarget(event.clientX, event.clientY);
        board.querySelectorAll(".sol-pile.is-target").forEach(el => el.classList.toggle("is-target", el === target));
        if (target) target.classList.add("is-target");
    });
    function dropTarget(x, y) {
        const lead = drag.elements[0].getBoundingClientRect();
        const cx = lead.left + lead.width / 2, cy = lead.top + Math.min(lead.height / 2, 30);
        let best = null, bestDistance = Infinity;
        board.querySelectorAll(".sol-pile.is-column, .sol-pile.is-foundation").forEach(function (pile) {
            const rect = pile.getBoundingClientRect();
            const bottom = pile.classList.contains("is-column") ? Math.max(rect.bottom, rect.top + 40 + pile.childElementCount * 30) : rect.bottom;
            if (cx < rect.left - 10 || cx > rect.right + 10 || cy < rect.top - 30 || cy > bottom + 40) return;
            const distance = Math.abs(cx - (rect.left + rect.width / 2));
            if (distance < bestDistance) { best = pile; bestDistance = distance; }
        });
        return best;
    }
    function endDrag(event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        const current = drag;
        drag = null;
        if (!current.moved) { if (!autoMove(current.from, current.cardIndex)) { flashNoMove(current.elements[0]); } return; }
        const target = event.type === "pointerup" ? dropTarget(event.clientX, event.clientY) : null;
        if (!target || !tryMove(current.from, current.cardIndex, refFromPile(target))) {
            current.elements.forEach(el => { el.classList.remove("is-dragging"); el.classList.add("is-returning"); el.style.translate = ""; });
            board.querySelectorAll(".sol-pile.is-target").forEach(el => el.classList.remove("is-target"));
        }
    }
    function flashNoMove(element) {
        if (!element) return;
        element.classList.remove("is-shake"); void element.offsetWidth; element.classList.add("is-shake");
    }
    board.addEventListener("pointerup", endDrag);
    board.addEventListener("pointercancel", endDrag);

    document.getElementById("solNew").addEventListener("click", newGame);
    undoButton.addEventListener("click", undo);
    autoButton.addEventListener("click", autoFinish);
    drawSelect.addEventListener("change", newGame);
    document.addEventListener("keydown", function (event) {
        if (document.body.dataset.game !== "solitaire") return;
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(); }
    });
    let resizeTimer;
    window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!drag) render(); }, 80); });
    window.addEventListener("ayos:game-shown", event => { if (event.detail.game === "solitaire") requestAnimationFrame(render); });
    newGame();
    window.AyOSSolitaire = { newGame, getState: () => JSON.parse(snapshot()) };
})();
