// FanDuel Sportsbook's public content API (the JSON its own website loads), New Jersey odds.
// FanDuel only answers visitors in the US, so main.js passes a dispatcher for Apify's US datacenter proxy.
// US leagues have their own page; soccer and UFC come from one page per sport, filtered by competition.
// Prices are American integers; team sides come from each runner's result type (HOME/AWAY/DRAW/OVER/UNDER).
import { log } from 'apify';
import { fetchJson } from '../http.js';

const BASE = 'https://sbapi.nj.sportsbook.fanduel.com/api/content-managed-page';
// The public app key FanDuel's own website sends with every request (not an account or login).
const APP_KEY = 'FhMFpcPWXMeyZxOx';

const MARKET_TYPES = {
    MONEY_LINE: 'moneyline',
    'WIN-DRAW-WIN': 'moneyline', // soccer, 3-way
    MATCH_BETTING: 'moneyline', // UFC
    'MATCH_HANDICAP_(2-WAY)': 'spread',
    'TOTAL_POINTS_(OVER/UNDER)': 'total',
};
const SIDES = { HOME: 'home', AWAY: 'away', DRAW: 'draw', OVER: 'over', UNDER: 'under' };

export function fanduelUrl(cfg) {
    const page = cfg.page ? `page=CUSTOM&customPageId=${encodeURIComponent(cfg.page)}` : `page=SPORT&eventTypeId=${cfg.eventTypeId}`;
    return `${BASE}?${page}&pbHorizontal=false&_ak=${APP_KEY}&timezone=America%2FNew_York`;
}

// Soccer leagues share one sport page, so it's fetched once per run however many soccer leagues are chosen.
const pageCache = new Map();

export async function fetchFanDuel(leagueKey, cfg, { dispatcher } = {}) {
    const url = fanduelUrl(cfg);
    if (!pageCache.has(url)) pageCache.set(url, fetchJson(url, { dispatcher }));
    let body;
    try {
        body = await pageCache.get(url);
    } catch (err) {
        pageCache.delete(url); // let the retry pass in main.js try again
        throw err;
    }
    return parseFanDuel(body, leagueKey, cfg);
}

/** Pure parser, separate from fetching so it can be tested on saved responses. */
export function parseFanDuel(body, leagueKey, cfg) {
    const a = body?.attachments;
    if (!a || typeof a.events !== 'object' || typeof a.markets !== 'object') throw new Error('FanDuel response had no events');

    const competitionName = new Map(Object.values(a.competitions ?? {}).map((c) => [c.competitionId, c.name ?? '']));
    const inLeague = (ev) => (cfg.competitionId
        ? ev.competitionId === cfg.competitionId
        : cfg.competition.test(competitionName.get(ev.competitionId) ?? ''));

    const marketsByEvent = new Map();
    for (const m of Object.values(a.markets)) {
        const type = MARKET_TYPES[m?.marketType];
        if (!type || m.inPlay || m.marketStatus !== 'OPEN') continue;
        if (!marketsByEvent.has(m.eventId)) marketsByEvent.set(m.eventId, []);
        marketsByEvent.get(m.eventId).push({ ...m, type });
    }

    const events = [];
    for (const ev of Object.values(a.events)) {
        try {
            if (!inLeague(ev) || !ev.openDate) continue;
            const markets = (marketsByEvent.get(ev.eventId) ?? []).sort((x, y) => (x.sortPriority ?? 0) - (y.sortPriority ?? 0));
            if (!markets.length) continue; // futures, drafts and specials have no game markets

            // Team names from the runners' HOME/AWAY types, which are reliable across "A @ B" and "A v B" names.
            let homeTeam = null;
            let awayTeam = null;
            for (const m of markets) {
                for (const r of m.runners ?? []) {
                    if (r.result?.type === 'HOME' && !homeTeam) homeTeam = r.runnerName;
                    if (r.result?.type === 'AWAY' && !awayTeam) awayTeam = r.runnerName;
                }
            }
            if (!homeTeam || !awayTeam) continue;

            const eventMarkets = [];
            for (const m of markets) {
                if (eventMarkets.some((x) => x.market === m.type)) continue; // one main line per market
                const outcomes = (m.runners ?? [])
                    .filter((r) => r.runnerStatus === 'ACTIVE' && SIDES[r.result?.type])
                    .map((r) => {
                        const american = r.winRunnerOdds?.americanDisplayOdds?.americanOddsInt;
                        return {
                            side: SIDES[r.result.type],
                            label: r.runnerName,
                            line: m.type === 'moneyline' || !Number.isFinite(r.handicap) ? null : r.handicap,
                            american: Number.isFinite(american) ? american : null,
                        };
                    })
                    .filter((o) => o.american != null);
                if (outcomes.length >= 2) eventMarkets.push({ market: m.type, outcomes });
            }
            events.push({
                book: 'fanduel',
                bookEventId: String(ev.eventId),
                league: leagueKey,
                startTime: new Date(ev.openDate).toISOString(),
                homeTeam,
                awayTeam,
                markets: eventMarkets,
            });
        } catch (err) {
            log.warning('Skipping malformed FanDuel event', { id: ev?.eventId, error: err.message });
        }
    }
    return events;
}
