import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFanDuel, fanduelUrl } from '../src/books/fanduel.js';
import { LEAGUES } from '../src/leagues.js';
import { matchEvents } from '../src/match.js';

// Trimmed from real FanDuel responses saved on 2026-12-03.
const load = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

test('FanDuel NFL: games only, teams from HOME/AWAY, moneyline, spread and total with lines', () => {
    const events = parseFanDuel(load('fanduel-nfl.json'), 'nfl', LEAGUES.nfl.fanduel);
    assert.equal(events.length, 2, 'the NFL Draft entry has no game markets and is skipped');
    for (const ev of events) {
        assert.equal(ev.book, 'fanduel');
        assert.ok(ev.homeTeam && ev.awayTeam && ev.homeTeam !== ev.awayTeam);
        assert.deepEqual(ev.markets.map((m) => m.market).sort(), ['moneyline', 'spread', 'total']);
        const ml = ev.markets.find((m) => m.market === 'moneyline');
        assert.deepEqual(ml.outcomes.map((o) => o.side).sort(), ['away', 'home']);
        assert.ok(ml.outcomes.every((o) => Number.isInteger(o.american) && o.line === null));
        const spread = ev.markets.find((m) => m.market === 'spread');
        const home = spread.outcomes.find((o) => o.side === 'home').line;
        const away = spread.outcomes.find((o) => o.side === 'away').line;
        assert.equal(home, -away, 'spread lines mirror each other');
        const total = ev.markets.find((m) => m.market === 'total');
        assert.deepEqual(total.outcomes.map((o) => o.side).sort(), ['over', 'under']);
        assert.ok(Number.isFinite(total.outcomes[0].line));
        assert.ok(!Number.isNaN(Date.parse(ev.startTime)));
    }
});

test('FanDuel NBA: the eBasketball game on the same page is left out', () => {
    const events = parseFanDuel(load('fanduel-nba.json'), 'nba', LEAGUES.nba.fanduel);
    assert.equal(events.length, 1);
    assert.ok(!/ebasketball/i.test(JSON.stringify(events)));
});

test('FanDuel soccer: picked by competition, 3-way moneyline with a draw', () => {
    const body = load('fanduel-soccer.json');
    const epl = parseFanDuel(body, 'epl', LEAGUES.epl.fanduel);
    const serieA = parseFanDuel(body, 'serie-a', LEAGUES['serie-a'].fanduel);
    assert.equal(epl.length, 1);
    assert.equal(serieA.length, 1);
    assert.notEqual(epl[0].bookEventId, serieA[0].bookEventId);
    const ml = epl[0].markets[0];
    assert.equal(ml.market, 'moneyline');
    assert.deepEqual(ml.outcomes.map((o) => o.side).sort(), ['away', 'draw', 'home']);
});

test('FanDuel UFC: fights with a 2-way moneyline', () => {
    const events = parseFanDuel(load('fanduel-ufc.json'), 'ufc', LEAGUES.ufc.fanduel);
    assert.ok(events.length >= 10);
    assert.ok(events.every((e) => e.markets.length === 1 && e.markets[0].market === 'moneyline' && e.markets[0].outcomes.length === 2));
});

test('FanDuel: live, suspended and inactive prices are dropped, a bad response throws', () => {
    const body = load('fanduel-nfl.json');
    const markets = Object.values(body.attachments.markets);
    for (const m of markets) if (m.marketType === 'MONEY_LINE') m.inPlay = true;
    for (const m of markets) if (m.marketType === 'TOTAL_POINTS_(OVER/UNDER)') m.marketStatus = 'SUSPENDED';
    for (const m of markets) if (m.marketType === 'MATCH_HANDICAP_(2-WAY)') m.runners[0].runnerStatus = 'REMOVED';
    const events = parseFanDuel(body, 'nfl', LEAGUES.nfl.fanduel);
    assert.ok(events.every((e) => e.markets.length === 0), 'nothing priced survives');
    assert.throws(() => parseFanDuel({}, 'nfl', LEAGUES.nfl.fanduel), /no events/);
});

test('FanDuel URLs: a league page for US leagues, a sport page for soccer and UFC', () => {
    assert.match(fanduelUrl(LEAGUES.nfl.fanduel), /page=CUSTOM&customPageId=nfl&/);
    assert.match(fanduelUrl(LEAGUES.epl.fanduel), /page=SPORT&eventTypeId=1&/);
    assert.equal(fanduelUrl(LEAGUES.epl.fanduel), fanduelUrl(LEAGUES['la-liga'].fanduel), 'soccer leagues share one page');
    assert.match(fanduelUrl(LEAGUES.ufc.fanduel), /eventTypeId=26420387/);
});

test('a fight listed the other way round joins the same game, with its prices moved to the right fighter', () => {
    const pin = { book: 'pinnacle', bookEventId: 'p', league: 'ufc', startTime: '2026-12-05T17:20:00.000Z', homeTeam: 'Hecher Sosa', awayTeam: 'Abdul Hussein',
        markets: [{ market: 'moneyline', outcomes: [{ side: 'home', label: 'Hecher Sosa', line: null, american: -150 }, { side: 'away', label: 'Abdul Hussein', line: null, american: 130 }] }] };
    const fd = { book: 'fanduel', bookEventId: 'f', league: 'ufc', startTime: '2026-12-05T15:30:00.000Z', homeTeam: 'Abdul Hussein', awayTeam: 'Hecher Sosa',
        markets: [{ market: 'moneyline', outcomes: [{ side: 'home', label: 'Abdul Hussein', line: null, american: 125 }, { side: 'away', label: 'Hecher Sosa', line: null, american: -145 }] }] };
    const games = matchEvents([fd, pin]);
    assert.equal(games.length, 1, 'one fight, charged once');
    const fdIn = games[0].byBook.fanduel;
    assert.equal(fdIn.homeTeam, 'Hecher Sosa');
    assert.deepEqual(fdIn.markets[0].outcomes.find((o) => o.side === 'home'), { side: 'home', label: 'Hecher Sosa', line: null, american: -145 });
    // Two different games on different days stay apart, even with the teams reversed.
    const later = { ...fd, bookEventId: 'f2', startTime: '2026-12-20T17:20:00.000Z' };
    assert.equal(matchEvents([pin, later]).length, 2);
});

test('FanDuel joins the same game as Pinnacle despite name differences', () => {
    const [fd] = parseFanDuel(load('fanduel-nfl.json'), 'nfl', LEAGUES.nfl.fanduel);
    const pin = { ...fd, book: 'pinnacle', bookEventId: 'p1', startTime: new Date(Date.parse(fd.startTime) + 60_000).toISOString() };
    const games = matchEvents([fd, pin]);
    assert.equal(games.length, 1);
    assert.deepEqual(Object.keys(games[0].byBook).sort(), ['fanduel', 'pinnacle']);
});

test('short club names match the full ones, and different clubs still never match', async () => {
    const { sameTeam } = await import('../src/match.js');
    for (const [a, b] of [['Man Utd', 'Manchester United'], ['Man City', 'Manchester City'], ['Nottm Forest', 'Nottingham Forest'],
        ['Mgladbach', 'Borussia Monchengladbach'], ['Paris St-G', 'Paris Saint-Germain'], ['Sporting Lisbon', 'Sporting CP'],
        ['Inter', 'Internazionale'], ['Inter Miami', 'Inter Miami CF'], ['Dortmund', 'Borussia Dortmund']]) assert.ok(sameTeam(a, b), `${a} = ${b}`);
    for (const [a, b] of [['Man City', 'Man Utd'], ['Man City', 'Manchester United'], ['Inter', 'AC Milan'], ['New York Jets', 'New York Giants']]) assert.ok(!sameTeam(a, b), `${a} != ${b}`);
});
