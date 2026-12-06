"use strict";

const Studio = (() => {
    const themes = {
        emerald: ["Emerald Tournament", "#eeeed2", "#769656", "#f6f669"],
        walnut: ["Classic Walnut Wood", "#f0d9b5", "#b58863", "#cdd26a"],
        ocean: ["Midnight Ocean", "#dee3e6", "#4b7399", "#7fa650"],
        slate: ["Obsidian Slate", "#64748b", "#1e293b", "#38bdf8"],
        amethyst: ["Royal Amethyst", "#e9d5ff", "#7e22ce", "#facc15"],
        coral: ["Coral & Sand", "#ffedd5", "#c2410c", "#fde047"]
    };

    const skins = {
        pro: ["Midnight Pro", "#5ce5ae"],
        cyber: ["Cyber Neon", "#62f5fd"],
        ivory: ["Warm Ivory", "#c6863c"]
    };

    const styles = {
        neo: "Classic Neo",
        outline: "Grandmaster Outline",
        royal: "Royal Classic"
    };

    const botProfileAnchors = {
        100: { depth: 2, time: 520, variety: 220 },
        600: { depth: 2, time: 600, variety: 135 },
        800: { depth: 2, time: 650, variety: 100 },
        1000: { depth: 2, time: 720, variety: 75 },
        1200: { depth: 2, time: 800, variety: 60 },
        1400: { depth: 2, time: 800, variety: 8 },
        1600: { depth: 2, time: 1000, variety: 0 },
        1800: { depth: 3, time: 1800, variety: 0 },
        2000: { depth: 4, time: 1950, variety: 0 },
        2500: { depth: 5, time: 2200, variety: 0 },
        3000: { depth: 6, time: 2500, variety: 0 }
    };

    const botEloOptions = Array.from({ length: 30 }, (_, index) => (index + 1) * 100);
    const anchorRatings = Object.keys(botProfileAnchors).map(Number);
    const botProfiles = Object.fromEntries(botEloOptions.map(elo => {
        if (botProfileAnchors[elo]) return [elo, botProfileAnchors[elo]];

        // Interpolate the search budget and variation. Depth changes at whole-ply thresholds.
        const upperIndex = anchorRatings.findIndex(rating => rating > elo);
        const lowRating = anchorRatings[upperIndex - 1];
        const highRating = anchorRatings[upperIndex];
        const low = botProfileAnchors[lowRating];
        const high = botProfileAnchors[highRating];
        const fraction = (elo - lowRating) / (highRating - lowRating);
        return [elo, {
            depth: low.depth,
            time: Math.round(low.time + (high.time - low.time) * fraction),
            variety: Math.round(low.variety + (high.variety - low.variety) * fraction)
        }];
    }));

    const defaultBotElo = "1400";

    const defaults = {
        theme: "emerald", skin: "pro", style: "neo", sound: "wood",
        dots: true, last: true, coords: true, animate: true, mute: false, botChat: true, rated: true,
        mode: "human", side: "w", botElo: defaultBotElo, time: "10"
    };

    const choices = {
        theme: Object.keys(themes), skin: Object.keys(skins), style: Object.keys(styles),
        sound: ["wood", "digital", "muted"], mode: ["human", "ai"],
        side: ["w", "b", "random"], botElo: Object.keys(botProfiles),
        time: ["0", "3", "5", "10"]
    };

    function read(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key)) ?? fallback;
        } catch {
            return fallback;
        }
    }

    function save(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // Keep preferences usable in memory when storage is unavailable.
        }
    }

    const preferencesKey = "aetherchess.preferences";
    const statsKey = "aetherchess.stats";
    const preferences = { ...defaults };
    const stored = read(preferencesKey, {});
    const legacyElo = { easy: "1000", medium: "1400", hard: "1800" };
    const savedElo = choices.botElo.includes(stored.botElo) ? stored.botElo : legacyElo[stored.difficulty];
    if (choices.botElo.includes(savedElo)) preferences.botElo = savedElo;
    for (const [key, value] of Object.entries(preferences)) {
        if (choices[key]?.includes(stored[key]) || (typeof value === "boolean" && typeof stored[key] === "boolean")) {
            preferences[key] = stored[key];
        }
    }

    const savedStats = read(statsKey, {});
    const count = key => Number.isSafeInteger(savedStats[key]) && savedStats[key] >= 0 ? savedStats[key] : 0;
    const stats = {
        played: count("played"),
        wins: count("wins"),
        solved: Array.isArray(savedStats.solved) ? [...new Set(savedStats.solved.filter(date => typeof date === "string"))] : []
    };

    const glyphs = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };
    const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

    // Each silhouette and its interior lines share the same 48px drawing grid.
    const vectors = {
        p: ["M10 40h28l-2-5h-4c-3-4-4-8-4-13a7 7 0 1 0-8 0c0 5-1 9-4 13h-4Z", "M16 35h16"],
        n: ["M8 40h32l-2-6h-3c2-12-2-21-10-24l-2-5-5 8L9 23l2 6 6-1 5-6c0 6-4 10-9 12h-3Z", "M20 17h1m-9 8 3-1m0 10h20"],
        b: ["M9 40h30l-2-5h-5l-3-7c5-2 6-8 2-12l-4-4a4 4 0 1 0-6 0l-5 5c-4 4-3 9 3 11l-3 7h-5Z", "m26 16-5 7m-2 5h10m-13 7h16"],
        r: ["M9 40h30l-2-5h-4l-3-14 6-4V8h-6v5h-3V8h-6v5h-3V8h-6v9l6 4-3 14h-4Z", "M18 21h12M15 35h18"],
        q: ["M8 40h32l-2-5h-4l4-17 2-3-4-2-8 8-2-12h-4l-2 12-8-8-4 2 2 3 4 17h-4Z", "M14 31h20M14 35h20M24 5h.1M8 10h.1M40 10h.1"],
        k: ["M9 40h30l-2-5h-4l2-8c6-5 3-11-2-11-4 0-7 4-9 7-2-3-5-7-9-7-5 0-8 6-2 11l2 8h-4Z", "M24 21V5m-5 6h10M15 35h18m-19-5h20"]
    };

    function pieceMarkup(piece, style = preferences.style) {
        const color = piece.color === "w" ? "white" : "black";
        const classes = `piece ${color}-piece`;
        if (style === "royal") {
            return `<span aria-hidden="true" class="${classes} royal-piece">${glyphs[piece.type]}&#xFE0E;</span>`;
        }

        const outline = style === "outline";
        const [body, detail] = vectors[piece.type];

        return `<span aria-hidden="true" class="${classes} vector-piece${outline ? " outline-piece" : ""}">
            <svg viewBox="0 0 48 48" aria-hidden="true">
                <path class="piece-keyline" d="${body}" fill="none" stroke-width="4.5"/>
                <path class="piece-body" d="${body}" stroke-width="${outline ? 2.8 : 2.1}"/>
                <path class="piece-detail" d="${detail}" fill="none" stroke-width="${outline ? 2 : 1.65}"/>
            </svg></span>`;
    }

    function slide(piece, origin, destination) {
        if (!piece || !preferences.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const x = origin.left - destination.left;
        const y = origin.top - destination.top;
        if (!x && !y) return;
        piece.classList.add("piece-slide");
        piece.style.transform = `translate(${x}px, ${y}px)`;
        // Commit the starting position so the CSS transition has two distinct frames.
        piece.getBoundingClientRect();
        piece.style.transition = "transform 180ms cubic-bezier(.21,.76,.34,1)";
        piece.style.transform = "translate(0, 0)";
        piece.addEventListener("transitionend", () => {
            piece.classList.remove("piece-slide");
            piece.style.removeProperty("transform");
            piece.style.removeProperty("transition");
        }, { once: true });
    }

    const previewFiles = ["a", "b", "c", "d"];
    const previewRanks = [4, 3, 2, 1];
    const sampleFen = "8/8/8/8/r1k5/1p6/P1N5/K1B5 w - - 0 1";
    const previewGame = new Chess(sampleFen);
    let previewSelection = "c2";
    let previewLast = null;
    let previewSound = () => {};

    function inPreview(square) {
        return previewFiles.includes(square[0]) && Number(square[1]) <= 4;
    }

    function previewMoves(square) {
        return previewGame.moves(square ? { square, verbose: true } : { verbose: true }).filter(move => inPreview(move.from) && inPreview(move.to));
    }

    function renderPreview(focusSquare, movement) {
        const board = document.getElementById("previewBoard");
        const legal = previewSelection ? previewMoves(previewSelection) : [];
        board.innerHTML = previewRanks.flatMap((rank, row) => previewFiles.map((file, col) => {
            const square = file + rank;
            const piece = previewGame.get(square);
            const last = previewLast && [previewLast.from, previewLast.to].includes(square);
            const target = legal.find(move => move.to === square);
            const classes = ["square", (row + col) % 2 ? "dark" : "light"];
            if (last) classes.push("last-move");
            if (previewSelection === square) classes.push("selected");
            const label = piece ? `${piece.color === "w" ? "White" : "Black"} ${names[piece.type]}` : "empty";
            return `<button type="button" class="${classes.join(" ")}" data-preview-square="${square}" aria-label="${square}, ${label}" aria-pressed="${previewSelection === square}">
                ${piece ? pieceMarkup(piece) : ""}
                ${target ? `<span class="${piece ? "capture-ring" : "legal-dot"}"></span>` : ""}
                ${col === 0 ? `<span class="coordinate rank-label" aria-hidden="true">${rank}</span>` : ""}
                ${row === 3 ? `<span class="coordinate file-label" aria-hidden="true">${file}</span>` : ""}
            </button>`;
        })).join("");

        const hint = document.getElementById("previewHint");
        hint.textContent = previewMoves().length
            ? `${previewGame.turn() === "w" ? "White" : "Black"} to move.`
            : "Reset to try another move.";

        if (focusSquare) {
            board.querySelector(`[data-preview-square="${focusSquare}"]`).focus({ preventScroll: true });
        }
        if (movement) {
            const target = board.querySelector(`[data-preview-square="${movement.to}"]`);
            slide(target.querySelector(".piece"), movement.origin, target.getBoundingClientRect());
        }
    }

    function selectPreviewSquare(event) {
        const square = event.target.closest("[data-preview-square]");
        if (!square) return;
        const destination = square.dataset.previewSquare;
        const move = previewSelection && previewMoves(previewSelection).find(option => option.to === destination);

        if (move) {
            const origin = square.parentElement.querySelector(`[data-preview-square="${move.from}"]`).getBoundingClientRect();
            previewGame.move(move);
            previewSelection = null;
            previewLast = move;
            renderPreview(destination, { to: destination, origin });
        } else {
            const piece = previewGame.get(destination);
            previewSelection = piece?.color === previewGame.turn() && destination !== previewSelection ? destination : null;
            renderPreview(destination);
        }
        previewSound();
    }

    function sync() {
        const root = document.documentElement;
        const [, light, dark, highlight] = themes[preferences.theme];
        root.style.setProperty("--light-square", light);
        root.style.setProperty("--dark-square", dark);
        root.style.setProperty("--board-highlight", highlight);
        for (const key of ["skin", "dots", "last", "coords"]) root.dataset[key] = preferences[key];
        document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--page").trim();

        for (const input of document.querySelectorAll("[data-pref]")) {
            const value = preferences[input.dataset.pref];
            if (input.tagName === "BUTTON") {
                input.setAttribute("aria-pressed", String(input.dataset.value === value));
            } else if (input.type === "checkbox") {
                input.checked = value;
            } else {
                input.value = value;
            }
        }

        document.getElementById("homeDifficulty").disabled = preferences.mode !== "ai";
        document.getElementById("homeBotChat").classList.toggle("hidden", preferences.mode !== "ai");
        document.getElementById("homeRated").classList.toggle("hidden", preferences.mode !== "ai");
        Rating.renderPreview();
        const bot = Bots.get(preferences.botElo);
        document.getElementById("botPreview").classList.toggle("hidden", preferences.mode !== "ai");
        document.getElementById("botPreviewPortrait").src = bot.portrait;
        document.getElementById("botPreviewName").textContent = `${bot.name} · ${preferences.botElo} Elo`;
        document.getElementById("botPreviewGreeting").textContent = bot.greeting;
        const muted = preferences.mute || preferences.sound === "muted";
        const soundButton = document.getElementById("soundButton");
        const soundAction = muted ? "Unmute sound" : "Mute sound";
        soundButton.title = soundAction;
        soundButton.setAttribute("aria-label", soundAction);
        soundButton.setAttribute("aria-pressed", String(muted));
        document.getElementById("soundIcon").textContent = muted ? "×" : "♪";
        document.getElementById("soundLabel").textContent = muted ? "Unmute" : "Mute";
        renderPreview();
    }

    function set(updates) {
        Object.assign(preferences, updates);
        save(preferencesKey, preferences);
        sync();
    }

    function updateStats() {
        document.getElementById("playedStat").textContent = stats.played;
        document.getElementById("winsStat").textContent = stats.wins;
        document.getElementById("puzzlesStat").textContent = stats.solved.length;
    }

    function recordMatch(won) {
        stats.played++;
        if (won) stats.wins++;
        save(statsKey, stats);
        updateStats();
    }

    function recordPuzzle(date) {
        if (stats.solved.includes(date)) return;
        stats.solved.push(date);
        save(statsKey, stats);
        updateStats();
    }

    function init({ onSound, onStyle, onBotChat }) {
        previewSound = onSound;
        document.getElementById("boardThemes").innerHTML = Object.entries(themes).map(([key, [name, light, dark]]) => `
            <button type="button" class="theme-swatch" data-pref="theme" data-value="${key}">
                <span class="checker" aria-hidden="true" style="--swatch-light:${light};--swatch-dark:${dark}"><i></i><i></i><i></i><i></i></span>
                <span>${name}</span>
            </button>`).join("");
        document.getElementById("pieceChoices").innerHTML = Object.entries(styles).map(([key, name]) => `
            <button type="button" data-pref="style" data-value="${key}">
                <span class="piece-sample">${pieceMarkup({ color: "w", type: "n" }, key)}${pieceMarkup({ color: "b", type: "n" }, key)}</span>
                ${name}
            </button>`).join("");
        document.getElementById("skinChoices").innerHTML = Object.entries(skins).map(([key, [name, chip]]) => `
            <button type="button" data-pref="skin" data-value="${key}"><span class="skin-dot" style="--chip:${chip}" aria-hidden="true"></span> ${name}</button>`).join("");
        document.getElementById("navSkin").innerHTML = Object.entries(skins).map(([key, [name]]) => `<option value="${key}">${name}</option>`).join("");

        const eloOptions = choices.botElo.map(elo => `<option value="${elo}">${elo} Elo · ${Bots.get(elo).name}</option>`).join("");
        for (const id of ["homeDifficulty", "difficultySelect"]) {
            document.getElementById(id).innerHTML = eloOptions;
        }

        for (const input of document.querySelectorAll("[data-pref]")) {
            const button = input.tagName === "BUTTON";
            const key = input.dataset.pref;
            input.addEventListener(button ? "click" : "change", () => {
                const value = button ? input.dataset.value : input.type === "checkbox" ? input.checked : input.value;
                set(key === "sound" && value !== "muted" ? { sound: value, mute: false } : { [key]: value });
                if (key === "style") onStyle();
                if (key === "botChat") onBotChat();
                if (["style", "theme", "skin", "sound"].includes(key)) onSound();
            });
        }

        document.getElementById("soundButton").addEventListener("click", () => {
            const muted = preferences.mute || preferences.sound === "muted";
            set(preferences.sound === "muted" ? { mute: false, sound: "wood" } : { mute: !muted });
            if (muted) onSound();
        });

        const drawer = document.getElementById("studioDrawer");
        const studio = document.getElementById("studio");
        const closer = document.getElementById("closeStudio");

        document.getElementById("studioButton").addEventListener("click", () => {
            drawer.append(studio);
            closer.classList.remove("hidden");
            drawer.showModal();
            closer.focus();
        });
        closer.addEventListener("click", () => drawer.close());
        drawer.addEventListener("click", event => {
            if (event.target === drawer) {
                const bounds = drawer.getBoundingClientRect();
                if (event.clientX < bounds.left) drawer.close();
            }
        });
        drawer.addEventListener("close", () => {
            document.getElementById("studioHome").append(studio);
            closer.classList.add("hidden");
            document.getElementById("studioButton").focus();
        });

        document.getElementById("previewBoard").addEventListener("click", selectPreviewSquare);
        document.getElementById("resetPreview").addEventListener("click", () => {
            previewGame.load(sampleFen);
            previewSelection = "c2";
            previewLast = null;
            renderPreview();
        });
        sync();
        updateStats();
    }

    return { preferences, botProfiles, defaultBotElo, init, set, pieceMarkup, slide, recordMatch, recordPuzzle };
})();
