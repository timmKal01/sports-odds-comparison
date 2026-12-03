// Joins the same game across books. Books spell teams differently, mostly in
// soccer ("Tottenham Hotspur" vs "Tottenham"), so names are compared on tokens,
// and both teams plus a close start time must agree before two events are merged.

const FILLER = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'the', 'club', 'de', 'of', 'and']);

// Short club names one book uses for another's full name (FanDuel's, seen 2026-12-03), applied to both sides.
// Whole phrases only, so "Man City" never becomes "Man Utd".
const ALIASES = [
    [/\bman utd\b/g, 'manchester united'],
    [/\bman united\b/g, 'manchester united'],
    [/\bman city\b/g, 'manchester city'],
    [/\bnottm\b/g, 'nottingham'],
    [/\bm ?gladbach\b/g, 'monchengladbach'],
    [/\bparis st g\b/g, 'paris saint germain'],
    [/\bpsg\b/g, 'paris saint germain'],
    [/\bsporting lisbon\b/g, 'sporting cp'],
    [/\binternazionale\b/g, 'inter'],
];

export function nameTokens(name) {
    let s = name.normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [pattern, full] of ALIASES) s = s.replace(pattern, full);
    return new Set(s.split(' ').filter((t) => t && !FILLER.has(t)));
}

export function sameTeam(a, b) {
    const ta = nameTokens(a);
    const tb = nameTokens(b);
    if (!ta.size || !tb.size) return false;
    const shared = [...ta].filter((t) => tb.has(t)).length;
    // Every token of the shorter name must appear in the longer one ("Tottenham" in
    // "Tottenham Hotspur"). A looser overlap score merged "New York Jets" with
    // "New York Giants"; a missed match is far safer than prices on the wrong game.
    return shared === Math.min(ta.size, tb.size);
}

const MAX_START_GAP_MS = 3 * 3600 * 1000;

/**
 * The same event with home and away swapped, prices included. Books disagree on which side is "home" for UFC
 * fights (Pinnacle and FanDuel list most fights the other way round) and some neutral-site games. Each outcome keeps
 * its own price and line; only its side label flips, so it lines up with the other book's orientation.
 */
export function swapSides(ev) {
    const flip = { home: 'away', away: 'home' };
    return {
        ...ev,
        homeTeam: ev.awayTeam,
        awayTeam: ev.homeTeam,
        markets: ev.markets.map((m) => ({ ...m, outcomes: m.outcomes.map((o) => ({ ...o, side: flip[o.side] ?? o.side })) })),
    };
}

/** Groups book events into games. Returns [{ primary, byBook: { pinnacle, fanduel, bovada } }]. */
export function matchEvents(events) {
    const games = [];
    // Pinnacle first so its team names (and home/away sides) become the canonical ones.
    const ordered = [...events].sort((a, b) => (a.book === 'pinnacle' ? -1 : 0) - (b.book === 'pinnacle' ? -1 : 0));
    const find = (ev) => {
        const t = Date.parse(ev.startTime);
        return games.find((g) => g.primary.league === ev.league
            && !g.byBook[ev.book]
            && Math.abs(Date.parse(g.primary.startTime) - t) <= MAX_START_GAP_MS
            && sameTeam(g.primary.homeTeam, ev.homeTeam)
            && sameTeam(g.primary.awayTeam, ev.awayTeam));
    };
    for (const original of ordered) {
        let ev = original;
        let game = find(ev);
        // The same two teams within 3 hours but listed the other way round: the same game, sides flipped.
        if (!game) {
            const swapped = swapSides(original);
            game = find(swapped);
            if (game) ev = swapped;
        }
        if (game) game.byBook[ev.book] = ev;
        else games.push({ primary: ev, byBook: { [ev.book]: ev } });
    }
    return games;
}
