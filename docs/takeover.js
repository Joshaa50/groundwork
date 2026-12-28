// Selling your club and buying another: who is for sale, what clubs are worth, and what you find when you walk in.
// Rules only: no DOM, no storage. engine.js re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';

const TOP = D.TIERS.length - 1;
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const copy = x => JSON.parse(JSON.stringify(x));
const tens = v => Math.round(v / 10) * 10;

export function upgradeTakeover(s) { s.sold ??= []; s.joined ??= { season: 1, won: 0 }; s.boughtIn ??= 0; s.stats.takeovers ??= 0; s.stats.returns ??= 0; }

/* ---------- what a club is worth ---------- */

/** What was spent on the ground, over and above what every club starts with. */
function spentOnGround(s) {
  const levels = (n, f) => sum([...Array(n).keys()], f);
  return sum(Object.entries(D.BUILDINGS), ([k, b]) => levels(s.buildings[k], i => i < b.start ? 0 : E.upgradeCost(k, i)))
    + sum(Object.keys(D.PARTS), k => levels(s.parts[k], i => E.partCost(k, i))) + sum(D.SITES.slice(0, s.site + 1), x => x.cost) + sum(Object.keys(s.extras).filter(k => s.extras[k]), k => D.EXTRAS[k].cost);
}
/** The value of a club, part by part. Players on loan here belong to someone else. */
export function clubWorth(s) {
  const T = D.TIERS[s.tier], w = {
    players: sum(s.squad.filter(p => !p.borrowed), E.salePrice) + sum(s.youth, p => E.value(p) * D.QUICK_SALE), ground: spentOnGround(s) * D.GROUND_WORTH,
    name: s.fans * T.ticket * D.FAN_WORTH + T.prize * D.LEAGUE_WORTH, cash: s.cash, debt: -E.loanLeft(s) };
  for (const k in w) w[k] = tens(w[k]);
  return { ...w, total: w.players + w.ground + w.name + w.cash + w.debt };
}
/** What somebody would pay you for your club today, and what a club costs to buy. The gap is what the lawyers and agents take. */
export const saleOf = s => Math.max(1, tens(clubWorth(s).total * (1 - D.TAKEOVER_CUT)));
export const priceOf = s => Math.max(tens(D.TIERS[s.tier].prize * D.PRICE_LEAST), tens(clubWorth(s).total * (1 + D.TAKEOVER_CUT)));

/** Why you can't change clubs just now, or null if you can. */
export function takeoverBlock(s) {
  if (s.live) return 'Finish the match first';
  if (s.seasonEnd) return 'See how the season ended first, then start the next one';
  if (s.playoff) return 'Finish the play-offs first';
  if (s.stats.played < D.TAKEOVER_AFTER) return `Nobody will sell to a new chairman. Play ${D.TAKEOVER_AFTER - s.stats.played} more ${D.TAKEOVER_AFTER - s.stats.played === 1 ? 'match' : 'matches'} first`;
  if (s.boughtIn === s.season) return 'You can only buy one club a season';
  if (s.round > D.TAKEOVER_CLOSES) return `The league allows no takeovers after match ${D.TAKEOVER_CLOSES}. You can again when the new season starts`;
  return null;
}

/* ---------- who is for sale ---------- */

/** A club in your own league has to be in this season's table to be sold with its results. */
const playing = (s, name, tier) => tier !== s.tier || s.table.some(t => t.name === name);
const leagueOf = (s, name) => s.pools.findIndex(p => p.some(t => t.name === name));
/** Clubs on the market: a new set at the start of each season and another half-way through. Worked out rather than saved. */
export function clubsForSale(s) {
  const half = s.round < 11 ? 0 : 1, mine = s.sold.map(x => x.name), up = Math.min(TOP, s.tier + 1), down = Math.max(0, s.tier - 1);
  return E.seeded(hash(`${s.name}/${s.season}/${half}`), () => {
    const out = [], coin = () => E.between(0, 1) < 0.5;
    for (const [kind, tier] of [['giant', coin() ? s.tier : down], ['broke', s.tier], ['kids', coin() ? s.tier : down], ['steady', s.tier], ['steady', down], ['rich', s.tier], ['broke', up]]) {
      const list = [...s.pools[tier]].filter(t => playing(s, t.name, tier) && !mine.includes(t.name) && t.name !== s.name && !out.some(o => o.name === t.name)).sort((a, b) => b.str - a.str), [from, to] = D.SALES[kind].place;
      const t = E.pick(list.slice(Math.floor(list.length * from), Math.ceil(list.length * to))); if (t) out.push({ name: t.name, kind, tier });
    }
    return out;
  });
}
/** Clubs you used to own. You can have one back from the season after you sold it. */
export const oldClubs = s => s.sold.filter(x => x.to < s.season && leagueOf(s, x.name) >= 0).map(x => ({ name: x.name, kind: 'old', tier: leagueOf(s, x.name) })).filter(o => playing(s, o.name, o.tier));
export const findSale = (s, name) => [...clubsForSale(s), ...oldClubs(s)].find(o => o.name === name) || null;

/* ---------- the club you would walk into ---------- */

/** A league you are not in, as it stands after `s.round` matches. The same every time you look. */
function leagueNow(s, tier) {
  const pool = s.pools[tier];
  return E.seeded(hash(`${s.season}/${tier}/${pool.map(t => t.name).sort().join()}`), () => {
    const table = [...pool].sort((a, b) => a.name < b.name ? -1 : 1).map(t => ({ name: t.name, me: false, str: t.str, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })), rounds = E.fixtures(table.length);
    for (const r of rounds.slice(0, s.round)) for (const [h, a] of r) E.post(table[h], table[a], E.goalsFor(table[h].str + E.HOME_EDGE, table[a].str), E.goalsFor(table[a].str, table[h].str + E.HOME_EDGE));
    return { table, fixtures: rounds };
  });
}
/** The rules look for your club in the first row, so it trades places with whoever is there. */
function sitFirst({ table, fixtures }, name) {
  const i = table.findIndex(t => t.name === name), at = x => x === i ? 0 : x === 0 ? i : x;
  [table[0], table[i]] = [table[i], table[0]]; table.forEach(t => { t.me = false; }); Object.assign(table[0], { me: true, str: 0 });
  return { table, fixtures: fixtures.map(r => r.map(([h, a]) => [at(h), at(a)])) };
}
const SHAPE = ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD', 'MID', 'DEF'];
/** Fills the squad and pitches it at the strength the rest of the league already knows this club by. */
function fillSquad(n, K, str) {
  const [young, old] = K.ages, need = SHAPE.slice(0, K.squad), fresh = [];
  for (const p of n.squad) { const i = need.indexOf(p.pos); if (i >= 0) need.splice(i, 1); }
  for (const pos of need) { const p = E.signOn(E.makePlayer(n, pos, E.normal(str, 3.5), E.int(young, old)), E.int(1, 3)); fresh.push(p); n.squad.push(p); }
  for (let i = 0; i < 4; i++) { const by = str - E.ratings({ ...n, squad: n.squad.map(E.neutral) }).all; for (const p of fresh) { p.ability = E.clamp(p.ability + by, 8, 95); p.potential = E.clamp(p.potential + by, p.ability, 95); } }
  for (const p of fresh) p.pay = Math.max(1, Math.round(E.fairWage(p) * K.wages));
}
/** Whoever from your time is still there: older, better or worse, and fewer of them each year. */
function stillThere(old, years, str) {
  return old.squad.filter(p => p.age + years < 35 && E.between(0, 1) < Math.pow(0.72, years)).map(p => {
    const q = { ...copy(p), age: p.age + years };
    for (let y = 1; y <= years; y++) { const age = p.age + y; q.ability = age >= 31 ? Math.max(8, q.ability - 1.2) : Math.min(q.potential, q.ability + (age <= 21 ? 3 : age <= 25 ? 2 : 0.8)); }
    return q;
  }).filter(p => Math.abs(p.ability - str) < 9).slice(0, 8);
}
/** The name your club goes by once it is sold. It only changes if you had named it after another club in the leagues. */
const soldAs = s => { let name = s.name; while (s.pools.some(p => p.some(t => t.name === name))) name += ' FC'; return name; };
/** The whole game as it would be with this club in your hands. Always the same for the same club at the same moment, so what you are shown is what you get. */
export function walkInto(s, offer) {
  const K = D.SALES[offer.kind], old = offer.kind === 'old' ? s.sold.find(x => x.name === offer.name) : null, tier = offer.tier, T = D.TIERS[tier], ours = soldAs(s), us = E.ratings({ ...s, squad: s.squad.map(E.neutral) }).all;
  const them = s.pools[tier].find(t => t.name === offer.name), league = sitFirst(tier === s.tier ? { table: copy(s.table), fixtures: s.fixtures } : leagueNow(s, tier), offer.name);
  if (tier === s.tier) Object.assign(league.table.find(t => !t.me && t.name === s.name), { name: ours, str: us });
  return E.seeded(hash(`${offer.name}/${offer.kind}/${s.season}`), () => {
    const L = (T.market - 12) / 8.5 + K.level, lv = (by = 0) => E.clamp(Math.round(L + by + E.between(-0.8, 0.5)), 0, D.MAX_LEVEL), club = lv(0.5) || 1;
    const n = E.newGame({ name: offer.name, colour: old?.colour || E.pick(D.COLOURS).id, ground: old?.ground || E.pick(D.GROUND_NAMES) });
    // What is yours comes with you. What belongs to a club stays behind.
    for (const k of D.YOURS) if (s[k] !== undefined) n[k] = copy(s[k]);
    n.history.forEach(h => { h.club ??= s.name; });
    Object.assign(n, { tier, season: s.season, round: s.round, nextId: s.nextId, twist: s.twist, ...league, squad: [], youth: [], market: [], deals: [], bosses: [], building: [], works: null });
    n.pools = s.pools.map(p => p.filter(t => t.name !== offer.name).map(t => ({ ...t }))); n.pools[s.tier].push({ name: ours, str: us });
    // The ground.
    if (old) { for (const k of D.KEPT_BY_CLUB) if (old[k] !== undefined) n[k] = copy(old[k]); } else {
      for (const k of Object.keys(D.BUILDINGS)) n.buildings[k] = Math.max(D.BUILDINGS[k].start, Math.min(club + 1, k === 'clubhouse' ? club : lv(k === 'academy' ? K.academy : k === 'stand' || k === 'terrace' ? 0.3 : 0)));
      n.site = E.clamp(D.SITES.reduce((a, x, i) => x.tier < tier ? i : a, 0) + K.site, 0, D.SITES.length - 1); n.style = n.site ? E.pick(Object.keys(D.STYLES)) : null;
      for (const k of Object.keys(D.PARTS)) n.parts[k] = Math.min(lv(-0.5), D.SITES[n.site].parts);
      n.scouts = E.clamp(Math.floor(L / 2), 0, D.SCOUTS.length - 1); n.crews = L > 4 ? 2 : 1;
    }
    n.fans = Math.max(80, Math.round(old ? E.clamp(old.fans, T.fanCap * 0.2, E.fanCeiling(n) * 0.8) : T.fanCap * K.fans * E.between(0.85, 1.15))); n.price = E.fairPrice(n); n.priceSet = !!s.priceSet;
    // The people.
    if (old) n.squad = stillThere(old, s.season - old.to, them.str).map(p => E.signOn(p, E.int(2, 3)));
    fillSquad(n, K, them.str); E.refreshMarket(n); E.freshJobs(n);
    n.boss = null; if (K.boss) { n.boss = n.jobs.splice(E.int(1, 3), 1)[0]; Object.assign(n.boss, { years: E.int(1, 3), from: s.season }); }
    n.room = {}; if (K.staff) for (const r of Object.keys(D.ROLES)) if (E.between(0, 1) < K.staff) { const h = n.hands.filter(x => x.role === r)[1]; n.room[r] = h; n.hands = n.hands.filter(x => x !== h); }
    if (K.youth) for (let i = 0; i < K.youth; i++) { const p = E.makePlayer(n, E.pick(['GK', 'DEF', 'MID', 'FWD']), them.str - E.between(6, 12), E.int(16, 17), them.str + E.between(6, 16)); p.home = true; n.youth.push(p); }
    // The books.
    n.cash = Math.round(K.cash >= 0 ? D.LOAN_MOST[tier] * K.cash : D.OVERDRAFT[tier] * K.cash);
    n.loan = K.debt ? { each: Math.ceil(D.LOAN_MOST[tier] * K.debt / D.DEBT_MATCHES), left: D.DEBT_MATCHES } : null;
    // The season so far.
    const gone = D.CUP_AFTER.filter(r => r < s.round).length; n.cup = { round: gone, out: gone >= D.CUP_AFTER.length || E.between(0, 1) > Math.pow(0.5, gone), tie: null }; if (!gone) n.cup.out = false;
    n.euro = null; n.playoff = null; n.seasonEnd = null; n.form = [...(n.table[0].form || [])]; n.passes = null; n.deal = 'steady'; n.dealDue = n.passDue = !s.round;
    const foes = n.table.filter(t => !t.me).map(t => t.name); n.rival = foes.includes(ours) ? ours : foes.includes(old?.rival) ? old.rival : E.pick(foes);
    E.newStatSeason(n); E.newWorldSeason(n, true); n.twist = s.twist && (!s.twist.club || foes.includes(s.twist.club)) ? s.twist : null;
    if (n.cup.out) n.aims = n.aims.filter(a => a.id !== 'cup');
    while (n.aims.length < 3) n.aims.push(n.aims.some(a => a.id === 'goals') ? { id: 'home', n: E.clamp(Math.round((n.fixtures.length - n.round) / 5), 1, 9) } : { id: 'goals', n: n.table[0].gf + 2 + Math.round((n.fixtures.length - n.round) * 1.2) });
    for (const t of n.table) if (n.stars[t.name]) n.stars[t.name].goals = Math.round(t.gf * D.STAR_SHARE);
    n.stats.topTier = Math.max(n.stats.topTier, tier);
    E.upgradeSave(n); E.planAhead(n);
    return n;
  });
}

/* ---------- the deal ---------- */

/** Everything about a deal before you sign it: what you get, what it costs, and what is left in your pocket. */
export function dealFor(s, offer) {
  const club = walkInto(s, offer), price = priceOf(club), sale = saleOf(s), left = Math.floor(s.wallet) + sale - price;
  return { offer, club, price, sale, left, block: takeoverBlock(s) || (left < 0 ? `You are £${(-left).toLocaleString('en-GB')} short` : null) };
}
/** Years and wins at the club you have now, for the list of clubs you have owned. */
export const spell = s => ({ seasons: s.season - s.joined.season + 1, won: s.stats.won - s.joined.won });
/** Sells your club and buys the other one. Returns the game with the new club in it, or null if the deal can't be done. */
export function takeOver(s, name) {
  const offer = findSale(s, name); if (!offer) return null;
  const d = dealFor(s, offer), n = d.club; if (d.block) return null;
  const slim = p => Object.fromEntries(D.KEPT_BY_PLAYER.filter(k => p[k] !== undefined).map(k => [k, p[k]]));
  const left = { name: soldAs(s), from: s.joined.season, to: s.season, fee: d.sale, rival: s.rival, ...Object.fromEntries(['colour', 'ground', 'fans', ...D.KEPT_BY_CLUB].map(k => [k, copy(s[k])])), squad: s.squad.filter(p => !p.borrowed).map(p => copy(slim(p))) };
  n.sold = [...copy(s.sold).filter(x => x.name !== name), left].slice(-D.SOLD_MOST);
  n.clubs = [...(s.clubs || []), { name: s.name, ...spell(s) }];
  n.joined = { season: s.season, won: s.stats.won }; n.boughtIn = s.season; n.wallet = s.wallet + d.sale - d.price;
  n.stats.takeovers++; if (offer.kind === 'old') n.stats.returns++;
  // Targets this club has met already are ticked off without paying: you only get paid for what you do yourself.
  for (const g of D.GOALS) if (!n.goalsDone.includes(g.id) && !g.done(s, E) && g.done(n, E)) n.goalsDone.push(g.id);
  E.clip(n, offer.kind === 'old' ? `${n.name}: THE CHAIRMAN IS BACK`.toUpperCase() : `NEW OWNER AT ${n.name}`.toUpperCase(), `${D.TIERS[n.tier].name}, bought for £${d.price.toLocaleString('en-GB')}`);
  return n;
}
