"use strict";

importScripts("chess.min.js", "evaluation.js");

const mateValue = 1000000;

function terminalScore(position) {
    if (position.insufficient_material() || Number(position.fen().split(" ")[4]) >= 100) return 0;
    return null;
}

function afterReply(position, reply, sign) {
    if (reply.san.endsWith("#")) return -mateValue + 2;
    position.move(reply);
    const draw = terminalScore(position) ?? (position.in_stalemate() ? 0 : null);
    let score = draw ?? sign * evaluateBoard(position);
    if (draw === null && reply.captured) {
        // A capture on the search horizon may be answered by a legal recapture.
        const recaptures = position.moves({ verbose: true })
            .filter(move => move.captured && move.to === reply.to);
        for (const move of recaptures) {
            position.move(move);
            const recovered = terminalScore(position) ?? sign * evaluateBoard(position);
            position.undo();
            score = Math.max(score, recovered);
        }
    }
    position.undo();
    return score;
}

function scoreMove(position, move, sign) {
    if (move.san.endsWith("#")) return { score: mateValue - 1 };
    position.move(move);

    const replies = orderedMoves(position);
    const draw = terminalScore(position) ?? (position.in_threefold_repetition() || !replies.length ? 0 : null);
    if (draw !== null) {
        position.undo();
        return { score: draw };
    }

    let score = Infinity;
    let reply;
    for (const option of replies) {
        const value = afterReply(position, option, sign);
        if (value < score) {
            score = value;
            reply = option;
        }
        if (value < -mateValue / 2) break;
    }

    position.undo();
    return { score, reply };
}

function winningChance(evaluation) {
    if (evaluation > mateValue / 2) return 1;
    if (evaluation < -mateValue / 2) return 0;
    return 1 / (1 + Math.exp(-evaluation / 260));
}

function quality(best, played, runnerUp, move, reply) {
    const foundMate = best > mateValue / 2;
    const allowedMate = best > -mateValue / 2 && played < -mateValue / 2;
    const missedMate = foundMate && played < mateValue / 2;
    const loss = Math.max(0, best - played);
    const chanceLost = Math.max(0, winningChance(best) - winningChance(played));
    const accuracy = missedMate || allowedMate ? 0 : 100 * Math.exp(-4 * chanceLost);
    const impact = missedMate || allowedMate ? 4 : 1 + 3 * chanceLost;

    let category;
    if (missedMate || allowedMate || loss >= 250) category = "blunder";
    else if (loss >= 120) category = "mistake";
    else if (loss >= 60) category = "inaccuracy";
    else if (loss > 12) category = "good";
    else if (loss <= 6 && played >= -40 && reply?.to === move.to && reply.captured &&
        AI_VALUES[reply.captured] >= 300 && AI_VALUES[reply.captured] - (AI_VALUES[move.captured] ?? 0) >= 250) {
        category = "brilliant";
    } else if (runnerUp !== undefined && best - runnerUp >= 130 && best >= -120) category = "great";
    else category = "best";

    return { category, loss, accuracy, impact, missedMate, allowedMate };
}

self.onmessage = ({ data: { initialFen, history } }) => {
    try {
        const position = initialFen ? new Chess(initialFen) : new Chess();
        const plies = [];
        for (const [index, move] of history.entries()) {
            const fen = position.fen();
            const sign = move.color === "w" ? 1 : -1;
            const candidates = orderedMoves(position).map(candidate => ({
                move: candidate, ...scoreMove(position, candidate, sign)
            })).sort((a, b) => b.score - a.score);

            const best = candidates[0];
            const played = candidates.find(({ move: candidate }) => (
                candidate.from === move.from && candidate.to === move.to &&
                candidate.promotion === move.promotion
            ));
            if (!played) throw new Error("Move history could not be replayed");

            plies.push({
                fen, move, best: best.move, reply: played.reply,
                evaluation: sign * played.score, bestEvaluation: sign * best.score,
                ...quality(best.score, played.score, candidates[1]?.score, move, played.reply)
            });

            position.move(move);
            self.postMessage({ completed: index + 1 });
        }
        self.postMessage({ plies });
    } catch {
        self.postMessage({ failed: true });
    }
};
