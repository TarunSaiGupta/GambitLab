"use strict";

const GameReview = (() => {
    const get = id => document.getElementById(id);
    const dialog = get("reviewDialog");
    const categories = {
        brilliant: ["!!", "Brilliant"],
        great: ["!", "Great"],
        best: ["★", "Best"],
        good: ["✓", "Good"],
        inaccuracy: ["?!", "Inaccuracy"],
        mistake: ["?", "Mistake"],
        blunder: ["??", "Blunder"]
    };
    const files = "abcdefgh";
    const colorName = color => color === "w" ? "White" : "Black";

    let match;
    let worker;
    let plies;
    let filtered = [];
    let selected = -1;
    let returnFocus;

    function sideInfo() {
        if (match.mode !== "ai") return [
            { color: "w", name: "White", column: "White", actor: "White’s Move" },
            { color: "b", name: "Black", column: "Black", actor: "Black’s Move" }
        ];

        return [
            { color: match.playerColor, name: "You", column: "You", actor: "Your Move" },
            { color: match.playerColor === "w" ? "b" : "w", name: `${Bots.get(match.botElo).name} · ${match.botElo} Elo`, column: "Bot", actor: "Bot’s Move" }
        ];
    }

    function badge(key, short = false) {
        const [symbol, label] = categories[key];
        return `<span class="review-badge" data-quality="${key}" title="${label}">${short ? symbol : `${symbol} ${label}`}</span>`;
    }

    function renderScorecards() {
        const sides = sideInfo().map(side => {
            const moves = plies?.filter(ply => ply.move.color === side.color) ?? [];
            const weight = moves.reduce((total, ply) => total + ply.impact, 0);
            const accuracy = weight ? moves.reduce((total, ply) => total + ply.accuracy * ply.impact, 0) / weight : null;
            return { ...side, moves, accuracy };
        });

        const winningSide = match.result === "1-0" ? "w" : match.result === "0-1" ? "b" : null;
        const winnerAccuracy = sides.find(side => side.color === winningSide)?.accuracy;
        const percentage = value => value == null ? "—" : `${value.toFixed(1)}%`;
        get("reviewScorecards").innerHTML = sides.map(({ accuracy, color, name }) => {
            const winner = color === winningSide;
            const lost = Boolean(winningSide && !winner);
            const matchAccuracy = lost && accuracy !== null
                ? Math.min(accuracy, 65, (winnerAccuracy ?? 100) * .9)
                : accuracy;
            // The performance estimate uses the engine's evaluation of the moves.
            const rating = accuracy === null ? "—" : `${Math.round((200 + 2600 * (accuracy / 100) ** 2) / 50) * 50} Elo`;

            return `<article class="panel review-scorecard${winner ? " leader" : ""}" data-side="${color}">
                <div class="review-player">
                    ${Studio.pieceMarkup({ type: "k", color })}
                    <h2>${name}${match.mode === "ai" ? `<span class="review-player-color"> · ${colorName(color)}</span>` : ""}</h2>
                    ${winner ? '<span class="review-leader">♛ Winner</span>' : ""}
                </div>
                <dl class="review-metrics">
                    <div><dt>Match Accuracy</dt><dd class="review-accuracy">${percentage(matchAccuracy)}</dd></div>
                    <div><dt>Move Accuracy</dt><dd class="review-move-accuracy">${percentage(accuracy)}</dd></div>
                    <div><dt title="Heuristic estimate from move accuracy">Estimated Performance Rating</dt><dd class="review-rating">${rating}</dd></div>
                </dl>
            </article>`;
        }).join("");

        get("reviewLeftName").textContent = sides[0].column;
        get("reviewRightName").textContent = sides[1].column;
        const counts = sides.map(({ moves }) => {
            const totals = Object.fromEntries(Object.keys(categories).map(key => [key, 0]));
            for (const ply of moves) totals[ply.category]++;
            return totals;
        });
        get("reviewCounts").innerHTML = Object.keys(categories).map(key => `<tr>
            <td>${counts[0][key]}</td><th scope="row">${badge(key)}</th><td>${counts[1][key]}</td>
        </tr>`).join("");
    }

    function boardPoint(square) {
        const x = files.indexOf(square[0]);
        const rank = Number(square[1]);
        return match.orientation === "w" ? [x + .5, 8.5 - rank] : [7.5 - x, rank - .5];
    }

    function arrow(move, color, offset = 0) {
        const [x, y] = boardPoint(move.from);
        const [toX, toY] = boardPoint(move.to);
        const length = Math.hypot(toX - x, toY - y) - .17;
        const angle = Math.atan2(toY - y, toX - x) * 180 / Math.PI;
        return `<path data-arrow="${color}" transform="translate(${x} ${y}) rotate(${angle}) translate(0 ${offset})"
            d="M .23 -.085 H ${length - .3} V -.215 L ${length} 0 L ${length - .3} .215 V .085 H .23 Z"
            stroke="#172018" stroke-width=".033" stroke-linejoin="round" fill="${color}" opacity=".93"/>`;
    }

    function renderBoard(ply) {
        const board = get("reviewBoard");
        const position = new Chess(ply?.fen ?? match.finalFen);
        const display = match.orientation === "w" ? position.board() : position.board().reverse().map(row => row.reverse());
        board.innerHTML = display.map((row, index) => row.map((piece, column) => {
            const rank = match.orientation === "w" ? 8 - index : 1 + index;
            const file = files[match.orientation === "w" ? column : 7 - column];
            return `<div class="square ${(index + column) % 2 ? "dark" : "light"}">
                ${piece ? Studio.pieceMarkup(piece) : ""}
                ${column === 0 ? `<span class="coordinate rank-label">${rank}</span>` : ""}
                ${index === 7 ? `<span class="coordinate file-label">${file}</span>` : ""}
            </div>`;
        }).join("")).join("");

        get("reviewPosition").textContent = ply ? "Position before the move" : "Final position";
        get("reviewArrows").innerHTML = "";
        board.setAttribute("aria-label", ply
            ? `Position before ${colorName(ply.move.color)} played ${ply.move.san}. Best move: ${ply.best.san}.`
            : "Final chessboard position");

        if (!ply) return;
        const { move, best, category } = ply;
        const bad = category === "mistake" || category === "blunder";
        const offset = bad && move.from === best.from ? .12 : 0;
        get("reviewArrows").innerHTML = arrow(best, "#29dc76", -offset) +
            (bad ? arrow(move, category === "blunder" ? "#ff495c" : "#ff9b45", offset) : "");
        const [x, y] = boardPoint(move.to);
        board.insertAdjacentHTML("beforeend", `<span class="review-square-badge" data-quality="${category}"
            style="left:${(x + .5) * 12.5}%;top:${(y - .5) * 12.5}%">${categories[category][0]}</span>`);
    }

    function renderCoach(ply) {
        const title = get("reviewCoachTitle");
        const comment = get("reviewComment");
        const moveBadge = get("reviewMoveBadge");
        if (!ply) {
            title.textContent = "Coach Commentary";
            comment.textContent = plies.length ? "Select a move to see the analysis." : "The match ended before any moves were played.";
            moveBadge.innerHTML = "";
            return;
        }

        const { move, best, category, reply, allowedMate, missedMate, loss } = ply;
        const actor = sideInfo().find(side => side.color === move.color).actor;
        title.textContent = `${actor} · ${move.san}`;
        moveBadge.innerHTML = badge(category);
        const recommendation = `The green arrow shows ${best.san}, the engine’s top choice.`;
        if (allowedMate) {
            comment.textContent = `${move.san} allows ${reply.san}, checkmate on the next turn. ${recommendation}`;
        } else if (missedMate) {
            comment.textContent = `${best.san} would have delivered checkmate immediately. Follow the green arrow to see it.`;
        } else if (move.san.endsWith("#")) {
            comment.textContent = `${move.san} delivers checkmate. ${recommendation}`;
        } else if (category === "brilliant") {
            comment.textContent = `${move.san} offers material to ${reply.san}, yet scores close to the engine’s top choice, ${best.san}.`;
        } else if (category === "great") {
            comment.textContent = `${move.san} found a stronger line than the other available moves. ${recommendation}`;
        } else if (category === "best") {
            comment.textContent = `${move.san} matches or stays within a small margin of the top evaluation. ${recommendation}`;
        } else {
            const response = reply ? ` The engine expects ${reply.san} in reply.` : "";
            comment.textContent = `${move.san} gives up about ${(loss / 100).toFixed(1)} pawns of evaluated advantage.${response} ${recommendation}`;
        }
    }

    function moveLabel(ply) {
        const number = ply.fen.split(" ")[5];
        return `${number}${ply.move.color === "w" ? "." : "…"} ${ply.move.san}`;
    }

    function evaluationLabel(value) {
        if (Math.abs(value) > 500000) return `${value > 0 ? "White" : "Black"} has mate`;
        if (Math.abs(value) < 5) return "Even position";
        return `${value > 0 ? "White" : "Black"} +${(Math.abs(value) / 100).toFixed(1)}`;
    }

    const graph = get("reviewEvalGraph");
    const graphInset = 8;

    function drawEvaluation() {
        if (!plies?.length || !dialog.open) return;
        const width = graph.clientWidth;
        const height = graph.clientHeight;
        if (!width || !height) return;

        const scale = window.devicePixelRatio || 1;
        graph.width = Math.round(width * scale);
        graph.height = Math.round(height * scale);
        const context = graph.getContext("2d");
        context.scale(scale, scale);
        const theme = getComputedStyle(graph);
        const mid = height / 2;
        const scores = [plies[0].bestEvaluation, ...plies.map(ply => ply.evaluation)];
        const points = scores.map((value, index) => [
            graphInset + (width - 2 * graphInset) * index / plies.length,
            mid - Math.tanh(value / 420) * (mid - graphInset)
        ]);

        context.strokeStyle = theme.getPropertyValue("--muted").trim();
        context.globalAlpha = .45;
        context.setLineDash([3, 4]);
        context.beginPath();
        context.moveTo(graphInset, mid);
        context.lineTo(width - graphInset, mid);
        context.stroke();

        context.globalAlpha = 1;
        context.setLineDash([]);
        context.strokeStyle = theme.getPropertyValue("--accent").trim();
        context.lineWidth = 2;
        context.beginPath();
        points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
        context.stroke();

        if (selected >= 0) {
            const [x, y] = points[selected + 1];
            context.fillStyle = context.strokeStyle;
            context.beginPath();
            context.arc(x, y, 4, 0, Math.PI * 2);
            context.fill();
        }
    }

    function jumpToPly(index) {
        if (!plies?.[index]) return;
        if (!filtered.includes(index)) {
            get("reviewKeyMoments").setAttribute("aria-pressed", "false");
            get("reviewFilterField").classList.add("hidden");
            selected = index;
            filterMoves();
        } else {
            select(index);
        }
    }

    function renderEvaluation() {
        get("reviewEvaluation").classList.toggle("hidden", !plies.length);
        const slider = get("reviewEvalSlider");
        slider.max = Math.max(0, plies.length - 1);
        slider.disabled = plies.length < 2;

        const moments = plies
            .map((ply, index) => ({ ply, index }))
            .filter(({ ply }) => ply.impact >= 1.3)
            .sort((a, b) => b.ply.impact - a.ply.impact)
            .slice(0, 3);
        const buttons = moments.map(({ ply, index }) => `
            <button class="btn" type="button" data-turning-ply="${index}">${moveLabel(ply)} ${badge(ply.category, true)}</button>`).join("");
        get("reviewTurningPoints").innerHTML = buttons ? `<h3>Biggest swings</h3>${buttons}` : "";
    }

    function select(index) {
        selected = index;
        const ply = plies[index];
        const step = filtered.indexOf(index);
        get("reviewStep").textContent = ply
            ? `Ply ${index + 1} of ${plies.length}${filtered.length < plies.length ? ` · Moment ${step + 1} of ${filtered.length}` : ""}`
            : "No move selected";
        get("reviewPrevious").disabled = step <= 0;
        get("reviewNext").disabled = step < 0 || step >= filtered.length - 1;
        get("reviewMoves").querySelector('[aria-current="step"]')?.removeAttribute("aria-current");
        const current = get("reviewMoves").querySelector(`[data-ply="${index}"]`);
        if (current) {
            current.setAttribute("aria-current", "step");
            const scroll = current.closest(".review-history-scroll");
            const header = scroll.querySelector("thead").getBoundingClientRect();
            const row = current.getBoundingClientRect();
            if (row.top < header.bottom) scroll.scrollTop += row.top - header.bottom;
            else if (row.bottom > scroll.getBoundingClientRect().bottom) scroll.scrollTop += row.bottom - scroll.getBoundingClientRect().bottom;
        }
        const slider = get("reviewEvalSlider");
        slider.value = Math.max(0, index);
        const evaluation = ply ? evaluationLabel(ply.evaluation) : "Select a move";
        slider.setAttribute("aria-valuetext", ply ? `${moveLabel(ply)}. ${evaluation}` : evaluation);
        get("reviewEvalValue").textContent = evaluation;
        drawEvaluation();
        renderBoard(ply);
        renderCoach(ply);
    }

    function filterMoves() {
        const active = get("reviewKeyMoments").getAttribute("aria-pressed") === "true";
        const type = active ? get("reviewFilter").value : "all";
        const [left, right] = sideInfo();
        const rows = new Map();
        filtered = [];

        plies.forEach((ply, index) => {
            const leftError = ply.move.color === left.color && ["mistake", "blunder"].includes(ply.category);
            const rightError = ply.move.color === right.color && ply.category === "blunder";
            if (type !== "all" && !(type !== "opponent" && leftError) && !(type !== "player" && rightError)) return;

            filtered.push(index);
            const number = Number(ply.fen.split(" ")[5]);
            if (!rows.has(number)) rows.set(number, { w: "—", b: "—" });
            rows.get(number)[ply.move.color] = `<button type="button" data-ply="${index}"
                aria-label="${number}${ply.move.color === "w" ? "." : "…"} ${ply.move.san}, ${categories[ply.category][1]}">
                <span>${ply.move.san}</span>${badge(ply.category, true)}</button>`;
        });

        get("reviewMoves").innerHTML = Array.from(rows, ([number, { w, b }]) =>
            `<tr><th scope="row">${number}.</th><td>${w}</td><td>${b}</td></tr>`).join("");
        const empty = get("reviewEmpty");
        empty.classList.toggle("hidden", filtered.length > 0);
        empty.textContent = plies.length ? "No moves match this filter." : "No moves were played.";
        select(filtered.includes(selected) ? selected : filtered[0] ?? -1);
    }

    function advance(step) {
        const index = filtered[filtered.indexOf(selected) + step];
        if (index !== undefined) select(index);
    }

    function renderResult() {
        renderScorecards();
        get("reviewProgressPanel").classList.toggle("hidden", Boolean(plies));
        get("reviewDetails").classList.toggle("hidden", !plies);
        if (plies) {
            renderEvaluation();
            filterMoves();
        }
    }

    function analysisFailed() {
        worker?.terminate();
        worker = null;
        get("reviewProgressStatus").textContent = "Move analysis couldn’t finish.";
        get("reviewProgress").classList.add("hidden");
        get("retryReview").classList.remove("hidden");
    }

    function analyze() {
        if (!match.history.length) {
            plies = [];
            renderResult();
            return;
        }

        const meter = get("reviewProgress");
        meter.classList.remove("hidden");
        meter.max = match.history.length;
        meter.value = 0;
        get("retryReview").classList.add("hidden");
        get("reviewProgressStatus").textContent = `Analyzing 0 of ${meter.max} plies…`;
        try {
            const job = new Worker("review-worker.js");
            worker = job;
            job.onerror = () => {
                if (job === worker) analysisFailed();
            };
            job.onmessage = ({ data }) => {
                if (job !== worker) return;
                if (data.failed) {
                    analysisFailed();
                } else if (data.plies) {
                    plies = data.plies;
                    job.terminate();
                    worker = null;
                    renderResult();
                } else {
                    const progress = data.completed;
                    meter.value = progress;
                    get("reviewProgressStatus").textContent = `Analyzing ${progress} of ${meter.max} plies…`;
                }
            };
            job.postMessage({ initialFen: match.initialFen, history: match.history });
        } catch {
            analysisFailed();
        }
    }

    function open(snapshot, focusTarget) {
        returnFocus = focusTarget;
        if (!match) {
            match = snapshot;
            const [left, right] = sideInfo();
            get("reviewFilter").innerHTML = `<option value="key">All key moments</option>
                <option value="player">${snapshot.mode === "ai" ? "Your" : left.column} mistakes &amp; blunders</option>
                <option value="opponent">${snapshot.mode === "ai" ? "Bot’s" : right.column} blunders</option>`;
            get("reviewKeyMoments").setAttribute("aria-pressed", "false");
            get("reviewFilterField").classList.add("hidden");
        }
        match.orientation = snapshot.orientation;
        const length = snapshot.history.length;
        const resultLabel = {
            "1-0": "White won",
            "0-1": "Black won",
            "1/2-1/2": "Draw"
        }[snapshot.result] ?? "Match review";
        get("reviewSummary").textContent = [resultLabel, snapshot.reason, `${length} ${length === 1 ? "ply" : "plies"}`]
            .filter(Boolean).join(" · ");
        dialog.showModal();
        renderResult();
        if (!plies && !worker) analyze();
    }

    function clear() {
        worker?.terminate();
        worker = null;
        match = null;
        plies = undefined;
        selected = -1;
        if (dialog.open) dialog.close();
    }

    get("closeReview").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => returnFocus?.focus({ preventScroll: true }));
    get("retryReview").addEventListener("click", analyze);
    get("reviewPrevious").addEventListener("click", () => advance(-1));
    get("reviewNext").addEventListener("click", () => advance(1));
    get("reviewFilter").addEventListener("change", filterMoves);
    get("reviewKeyMoments").addEventListener("click", event => {
        const button = event.currentTarget;
        const active = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(active));
        get("reviewFilterField").classList.toggle("hidden", !active);
        filterMoves();
    });
    get("reviewMoves").addEventListener("click", event => {
        const button = event.target.closest("[data-ply]");
        if (button) select(Number(button.dataset.ply));
    });
    get("reviewEvalSlider").addEventListener("input", event => jumpToPly(Number(event.target.value)));
    get("reviewTurningPoints").addEventListener("click", event => {
        const button = event.target.closest("[data-turning-ply]");
        if (button) jumpToPly(Number(button.dataset.turningPly));
    });
    graph.addEventListener("click", event => {
        const width = graph.clientWidth - 2 * graphInset;
        if (!plies?.length || width <= 0) return;
        const nearest = Math.round((event.offsetX - graphInset) / width * plies.length) - 1;
        jumpToPly(Math.max(0, Math.min(plies.length - 1, nearest)));
    });
    new ResizeObserver(drawEvaluation).observe(graph);
    dialog.addEventListener("keydown", event => {
        if (!plies || event.target.matches("select, input")) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            advance(event.key === "ArrowLeft" ? -1 : 1);
        }
    });

    return { open, clear };
})();
