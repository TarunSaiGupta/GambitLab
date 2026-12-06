"use strict";

const Bots = (() => {
    const voices = [
        ["A little progress!", "Let’s see what happens next.", "One square at a time."],
        ["Quick move, new plan.", "The board just opened up.", "Let’s keep the pieces moving."],
        ["Time to get a piece into play.", "That changes the position.", "Let’s see which plan holds up."],
        ["I’m watching the center.", "Small moves can set up big ideas.", "Let’s see who gets the better squares."],
        ["I’m looking for a useful tempo.", "There’s more than one plan here.", "The next move could change the balance."],
        ["Every square matters now.", "I’m testing your position.", "Let’s see how this line develops."]
    ];

    const roster = [
        ["Pip", "Ready? Let’s start with one move."],
        ["Pebble", "Even a little pawn can make a big difference."],
        ["Sprout", "Let’s grow a position from scratch."],
        ["Mochi", "Warm-up match? I’m in."],
        ["Doodle", "A blank board is an invitation to try things."],
        ["Ziggy", "I like moves that take the scenic route."],
        ["Sunny", "Let’s make something interesting happen."],
        ["Pixel", "Pieces loaded. Your turn to set the pace."],
        ["Scout", "I’ll look for open squares. See what you find!"],
        ["Rooklet", "I’m hoping to find an open file."],
        ["Clover", "Let’s see what develops in the center."],
        ["Tess", "A good position starts with a clear idea."],
        ["Dash", "I’ll look for chances to gain a move."],
        ["Juniper", "I like to build a position one piece at a time."],
        ["Milo", "Show me your favorite opening."],
        ["Rowan", "I’ll challenge the center when I get a chance."],
        ["Cinder", "I’m looking for a little spark in this opening."],
        ["Nova", "Let’s see which pieces find room to shine."],
        ["Atlas", "I’ll try to keep the whole board in view."],
        ["Tempo", "I’m counting moves as much as material."],
        ["Sable", "I like quiet openings with sharp ideas."],
        ["Quill", "I’ll let the moves tell the story."],
        ["Aster", "I’ll be looking for weak squares."],
        ["Kestrel", "I’ll look for tactics on both sides of the board."],
        ["Onyx", "Let’s see who can keep their king safer."],
        ["Zenith", "I’ll look for a plan that survives your best reply."],
        ["Vesper", "Quiet moves can hide the biggest threats."],
        ["Orion", "I’ll keep an eye on the long diagonals."],
        ["Sphinx", "I’ll pose a few problems. Let’s see how you solve them."],
        ["Meridian", "Let’s see how far your opening plan takes you."]
    ];

    function get(elo) {
        const index = Number(elo) / 100 - 1;
        const [name, greeting] = roster[index];
        return { name, greeting, portrait: `portraits/${elo}.webp`, lines: voices[Math.floor(index / 5)] };
    }

    function comment(bot, move, playerColor, ply) {
        const isBot = move.color !== playerColor;
        if (move.san.endsWith("+")) return isBot ? `Check with ${move.san}.` : "Check! I’ll have to answer that.";
        if (move.promotion) return isBot ? `I promoted with ${move.san}.` : "Your pawn made it all the way.";
        if (move.captured) return isBot ? `I’ll take with ${move.san}.` : `${move.san} changes the material balance.`;
        if (move.flags.includes("k") || move.flags.includes("q")) {
            return isBot ? "I’m castling to get my king to safety." : "Your king is tucked away now.";
        }
        if (!isBot) return "";
        const line = bot.lines[(Math.floor((ply - 1) / 2)) % bot.lines.length];
        return `${move.san}. ${line}`;
    }

    return { get, comment };
})();
