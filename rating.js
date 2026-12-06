"use strict";

const Rating = (() => {
    const prefix = "gambitlab.rated-match.";
    const initial = 1000;
    const kFactor = 32;
    const initialDeviation = 210;
    const botDeviation = 110;
    const q = Math.log(10) / 400;
    const botWeight = 1 / Math.sqrt(1 + 3 * (q * botDeviation / Math.PI) ** 2);
    const day = 86400000;
    const results = new Map();
    const formatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0, useGrouping: false });

    try {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith(prefix)) read(key, localStorage.getItem(key));
        }
    } catch {
        // Continue with an in-memory rating when browser storage is unavailable.
    }

    function read(key, value) {
        results.delete(key);
        try {
            const entry = JSON.parse(value);
            if (Number.isFinite(entry?.time) && [0, .5, 1].includes(entry.score) &&
                Number.isInteger(entry.opponent) && entry.opponent >= 100 && entry.opponent <= 3000) {
                results.set(key, entry);
            }
        } catch {
            // Ignore an invalid saved match.
        }
    }

    function changeAgainst(rating, opponent, score) {
        const expected = 1 / (1 + 10 ** ((opponent - rating) / 400));
        return kFactor * (score - expected);
    }

    function legacyChange(rating, score, change) {
        // Keep previously recorded results under the rules they were played with.
        const rounded = Math.round(change);
        const decisive = score === 1 ? Math.max(1, rounded) : score === 0 ? Math.min(-1, rounded) : rounded;
        return Math.max(0, rating + decisive) - rating;
    }

    function deviationAt(deviation, lastPlayed, time) {
        const days = lastPlayed === null ? 0 : Math.max(0, (time - lastPlayed) / day);
        return Math.min(initialDeviation, Math.sqrt(deviation ** 2 + 6 ** 2 * days));
    }

    function update({ rating, deviation }, opponent, score) {
        // Single-game Glicko update with a fixed uncertainty for the bot ladder.
        const expected = 1 / (1 + 10 ** (botWeight * (opponent - rating) / 400));
        const precision = 1 / deviation ** 2 + (q * botWeight) ** 2 * expected * (1 - expected);
        return {
            rating: rating + q * botWeight * (score - expected) / precision,
            deviation: 1 / Math.sqrt(precision)
        };
    }

    function current(time = Date.now()) {
        let state = { rating: initial, deviation: initialDeviation };
        let lastPlayed = null;
        const games = [...results].sort(([a, left], [b, right]) => left.time - right.time || a.localeCompare(b));
        for (const [, entry] of games) {
            const { opponent, score, version } = entry;
            state.deviation = deviationAt(state.deviation, lastPlayed, entry.time);
            const next = update(state, opponent, score);
            if (version === 3) {
                state = next;
            } else {
                const change = changeAgainst(state.rating, opponent, score);
                state.rating += version === 2 ? change : legacyChange(state.rating, score, change);
                state.deviation = next.deviation;
            }
            lastPlayed = entry.time;
        }
        state.deviation = deviationAt(state.deviation, lastPlayed, time);
        return state;
    }

    function format(rating) {
        return formatter.format(rating);
    }

    function signed(change) {
        if (change === 0) return "0";
        return `${change > 0 ? "+" : "−"}${format(Math.abs(change))}`;
    }

    function renderPreview(state = current()) {
        const projection = document.getElementById("botRatingPreview");
        const { mode, rated, botElo } = Studio.preferences;
        projection.classList.toggle("hidden", mode !== "ai" || !rated);
        if (mode !== "ai" || !rated) return;
        const changes = [1, .5, 0].map(score =>
            signed(displayChange(state.rating, update(state, Number(botElo), score).rating)));
        projection.textContent = `Estimated rating change · Win ${changes[0]} · Draw ${changes[1]} · Loss ${changes[2]}`;
    }

    function render(state = current()) {
        const { rating, deviation } = state;
        const provisional = deviation > 110;
        const games = results.size;
        document.getElementById("playerEloStat").textContent = format(rating);
        document.getElementById("matchPlayerElo").textContent = `Your rating ${format(rating)}${provisional ? " · Provisional" : ""}`;
        document.getElementById("ratingConfidence").textContent =
            `${provisional ? "Provisional" : "Established"} · ${games} rated ${games === 1 ? "game" : "games"}`;
        document.getElementById("ratingRange").textContent =
            `Estimated rating range ${format(rating - 2 * deviation)}–${format(rating + 2 * deviation)}`;
        renderPreview(state);
    }

    function displayChange(before, after) {
        return Math.round(after) - Math.round(before);
    }

    function record(id, opponent, score) {
        const key = prefix + id;
        const time = Date.now();
        const before = current(time).rating;
        if (!results.has(key)) {
            const entry = { time, opponent: Number(opponent), score, version: 3 };
            results.set(key, entry);
            try {
                localStorage.setItem(key, JSON.stringify(entry));
            } catch {
                // The result still counts for this session.
            }
        }
        const state = current(time);
        render(state);
        return { rating: state.rating, delta: displayChange(before, state.rating) };
    }

    window.addEventListener("storage", event => {
        if (event.key === null) {
            results.clear();
            render();
        } else if (event.key.startsWith(prefix)) {
            read(event.key, event.newValue);
            render();
        }
    });

    return { record, render, renderPreview, format, signed };
})();
