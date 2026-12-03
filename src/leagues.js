// League ids and paths, verified against each book's live listing on 2026-09-25 (FanDuel on 2026-12-03).
// A null means that book's path isn't verified yet; the league still runs on the other books.
// FanDuel: US leagues have their own page (and a competition name to keep, since the NBA page also lists
// eBasketball); soccer and UFC share a page per sport and are picked by competition. MLB and WNBA were
// off-season on 2026-12-03, so their competition names are FanDuel's usual ones, not yet seen live.
const SOCCER = 1;
const MMA = 26420387;
export const LEAGUES = {
    nfl: { name: 'NFL', sport: 'football', pinnacle: 889, bovada: 'football/nfl', fanduel: { page: 'nfl', competition: /^NFL$/ } },
    ncaaf: { name: 'NCAA Football', sport: 'football', pinnacle: 880, bovada: 'football/college-football', fanduel: { page: 'ncaaf', competition: /^NCAA Football Games$/ } },
    nba: { name: 'NBA', sport: 'basketball', pinnacle: 487, bovada: 'basketball/nba', fanduel: { page: 'nba', competition: /^NBA$/ } },
    wnba: { name: 'WNBA', sport: 'basketball', pinnacle: 578, bovada: 'basketball/wnba', fanduel: { page: 'wnba', competition: /^WNBA$/ } },
    ncaab: { name: 'NCAA Basketball', sport: 'basketball', pinnacle: 493, bovada: 'basketball/college-basketball', fanduel: { page: 'ncaab', competition: /^NCAA Basketball Mens Games$/ } },
    mlb: { name: 'MLB', sport: 'baseball', pinnacle: 246, bovada: 'baseball/mlb', fanduel: { page: 'mlb', competition: /^MLB$/ } },
    nhl: { name: 'NHL', sport: 'hockey', pinnacle: 1456, bovada: 'hockey/nhl', fanduel: { page: 'nhl', competition: /^NHL$/ } },
    epl: { name: 'English Premier League', sport: 'soccer', pinnacle: 1980, bovada: 'soccer/europe/england/premier-league', fanduel: { eventTypeId: SOCCER, competitionId: 10932509 } },
    'serie-a': { name: 'Italy Serie A', sport: 'soccer', pinnacle: 2436, bovada: 'soccer/europe/italy/serie-a', fanduel: { eventTypeId: SOCCER, competitionId: 81 } },
    'la-liga': { name: 'Spain La Liga', sport: 'soccer', pinnacle: 2196, bovada: null, fanduel: { eventTypeId: SOCCER, competitionId: 117 } },
    bundesliga: { name: 'Germany Bundesliga', sport: 'soccer', pinnacle: 1842, bovada: null, fanduel: { eventTypeId: SOCCER, competitionId: 59 } },
    mls: { name: 'MLS', sport: 'soccer', pinnacle: 2663, bovada: null, fanduel: { eventTypeId: SOCCER, competitionId: 141 } },
    ucl: { name: 'UEFA Champions League', sport: 'soccer', pinnacle: 2627, bovada: null, fanduel: { eventTypeId: SOCCER, competitionId: 228 } },
    ufc: { name: 'UFC', sport: 'mma', pinnacle: 1624, bovada: null, fanduel: { eventTypeId: MMA, competition: /^UFC/ } },
};
export const BOOKS = ['pinnacle', 'fanduel', 'bovada'];
