"use strict";

// =========================================================
// AI ENGINE — PIECE VALUES
// Values are expressed in centipawns.
// =========================================================

const AI_VALUES = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
};

// =========================================================
// PIECE-SQUARE TABLES
// Written from White's perspective, rank 8 to rank 1.
// =========================================================

const PST = {

    p: [
         0,  0,  0,  0,  0,  0,  0,  0,
        50, 50, 50, 50, 50, 50, 50, 50,
        10, 10, 20, 30, 30, 20, 10, 10,
         5,  5, 10, 25, 25, 10,  5,  5,
         0,  0,  0, 20, 20,  0,  0,  0,
         5, -5,-10,  0,  0,-10, -5,  5,
         5, 10, 10,-20,-20, 10, 10,  5,
         0,  0,  0,  0,  0,  0,  0,  0
    ],

    n: [
       -50,-40,-30,-30,-30,-30,-40,-50,
       -40,-20,  0,  5,  5,  0,-20,-40,
       -30,  5, 10, 15, 15, 10,  5,-30,
       -30,  0, 15, 20, 20, 15,  0,-30,
       -30,  5, 15, 20, 20, 15,  5,-30,
       -30,  0, 10, 15, 15, 10,  0,-30,
       -40,-20,  0,  0,  0,  0,-20,-40,
       -50,-40,-30,-30,-30,-30,-40,-50
    ],

    b: [
       -20,-10,-10,-10,-10,-10,-10,-20,
       -10,  5,  0,  0,  0,  0,  5,-10,
       -10, 10, 10, 10, 10, 10, 10,-10,
       -10,  0, 10, 15, 15, 10,  0,-10,
       -10,  5,  5, 15, 15,  5,  5,-10,
       -10,  0,  5, 10, 10,  5,  0,-10,
       -10,  0,  0,  0,  0,  0,  0,-10,
       -20,-10,-10,-10,-10,-10,-10,-20
    ],

    r: [
         0,  0,  5, 10, 10,  5,  0,  0,
         5, 10, 10, 10, 10, 10, 10,  5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
        -5,  0,  0,  0,  0,  0,  0, -5,
         0,  0,  0,  5,  5,  0,  0,  0
    ],

    q: [
       -20,-10,-10, -5, -5,-10,-10,-20,
       -10,  0,  0,  0,  0,  0,  0,-10,
       -10,  0,  5,  5,  5,  5,  0,-10,
        -5,  0,  5,  5,  5,  5,  0, -5,
         0,  0,  5,  5,  5,  5,  0, -5,
       -10,  5,  5,  5,  5,  5,  0,-10,
       -10,  0,  5,  0,  0,  0,  0,-10,
       -20,-10,-10, -5, -5,-10,-10,-20
    ],

    k: [
       -30,-40,-40,-50,-50,-40,-40,-30,
       -30,-40,-40,-50,-50,-40,-40,-30,
       -30,-40,-40,-50,-50,-40,-40,-30,
       -30,-40,-40,-50,-50,-40,-40,-30,
       -20,-30,-30,-40,-40,-30,-30,-20,
       -10,-20,-20,-20,-20,-20,-20,-10,
        20, 20,  0,  0,  0,  0, 20, 20,
        20, 30, 10,  0,  0, 10, 30, 20
    ],

    kEndgame: [
       -50,-40,-30,-20,-20,-30,-40,-50,
       -30,-20,-10,  0,  0,-10,-20,-30,
       -30,-10, 20, 30, 30, 20,-10,-30,
       -30,-10, 30, 40, 40, 30,-10,-30,
       -30,-10, 30, 40, 40, 30,-10,-30,
       -30,-10, 20, 30, 30, 20,-10,-30,
       -30,-30,  0,  0,  0,  0,-30,-30,
       -50,-30,-30,-30,-30,-30,-30,-50
    ]
};

// =========================================================
// POSITION EVALUATION
// Positive score = White advantage.
// Negative score = Black advantage.
// =========================================================

function evaluateBoard(position) {

    const board = position.board();

    let score = 0;
    let nonPawnMaterial = 0;

    const bishops = {
        w: 0,
        b: 0
    };

    for (const row of board) {
        for (const piece of row) {

            if (
                piece &&
                piece.type !== "p" &&
                piece.type !== "k"
            ) {
                nonPawnMaterial += AI_VALUES[piece.type];
            }

        }
    }

    const endgameWeight = Math.max(
        0,
        Math.min(1, 1 - nonPawnMaterial / 4000)
    );

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {

            const piece = board[row][col];

            if (!piece) continue;

            const index =
                piece.color === "w"
                    ? row * 8 + col
                    : (7 - row) * 8 + col;

            let positionalValue = PST[piece.type][index];

            if (piece.type === "k") {

                positionalValue =
                    positionalValue * (1 - endgameWeight) +
                    PST.kEndgame[index] * endgameWeight;

            }

            const value =
                AI_VALUES[piece.type] + positionalValue;

            score += piece.color === "w"
                ? value
                : -value;

            if (piece.type === "b") {
                bishops[piece.color]++;
            }

        }
    }

    // Reward the bishop pair.

    if (bishops.w >= 2) score += 30;
    if (bishops.b >= 2) score -= 30;

    return score;
}

// =========================================================
// AI MOVE ORDERING
// Captures, promotions and checks are searched first.
// =========================================================

function movePriority(move) {

    let score = 0;

    if (move.captured) {

        score +=
            10 * AI_VALUES[move.captured] -
            AI_VALUES[move.piece];

    }

    if (move.promotion) {
        score += AI_VALUES[move.promotion];
    }

    if (move.san.includes("#")) {
        score += 100000;
    } else if (move.san.includes("+")) {
        score += 75;
    }

    if (move.flags.includes("k") || move.flags.includes("q")) {
        score += 50;
    }

    return score;
}

function orderedMoves(position) {

    return position
        .moves({ verbose: true })
        .sort((a, b) => movePriority(b) - movePriority(a));
}
