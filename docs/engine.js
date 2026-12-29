// Game rules only: no DOM, no storage. Every function takes the state and, nothing depends on the clock: matches move the club along.
import * as D from './data.js';
import { MOMENTS, TALKS, rollEvent, dueEvent } from './events.js';
import { upgradeMarket, refreshMarket, afterMatch, endLoans, finishTrip, skill, legs } from './market.js';
export * from './market.js';
import * as World from './world.js';
export * from './world.js';
import * as Ground from './stadium.js';
export * from './stadium.js';
import * as Office from './office.js';
export * from './office.js';
import * as Europe from './europe.js';
export * from './europe.js';
import * as Room from './staff.js';
export * from './staff.js';
import * as Train from './training.js';
export * from './training.js';
import * as Stats from './stats.js';
export * from './stats.js';
import * as People from './people.js';
export * from './people.js';
import * as Loans from './loans.js';
export * from './loans.js';
import * as Take from './takeover.js';
export * from './takeover.js';
import * as Cond from './condition.js';
export { shown, spirit, fitnessMod, moraleMod, sessionGain, physioSlots, physioGain, neutral } from './condition.js';

let rng = Math.random;
export const setRng = f => { rng = f; };
/** Runs `f` with luck that comes out the same every time for the same seed, then puts ordinary luck back. */
export function seeded(seed, f) {
  const was = rng; let a = seed >>> 0;
  rng = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return f(); } finally { rng = was; }
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const between = (a, b) => a + rng() * (b - a);
export const int = (a, b) => Math.floor(between(a, b + 1));
export const pick = a => a[Math.floor(rng() * a.length)];
export const normal = (m, sd) => m + sd * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- players ---------- */

export function makePlayer(s, pos, ability, age = int(19, 32), potential) {
  ability = clamp(ability, 8, 95);
  const room = age <= 18 ? between(12, 30) : age <= 22 ? between(4, 18) : age <= 26 ? between(0, 8) : between(0, 2);
  const pot = clamp(potential ?? ability + room, ability, 95);
  return { id: s.nextId++, name: `${pick(D.FIRST_NAMES)} ${pick(D.LAST_NAMES)}`, pos, age, ability, potential: pot,
    guess: between(-4, 4), fitness: 100, form: 0, morale: 55, injured: 0, rest: false, goals: 0, apps: 0, total: 0, trait: rollTrait() };
}
function rollTrait() { return rng() < 0.38 ? pick(Object.keys(D.TRAITS)) : null; }
export const value = p => {
  const youth = p.age <= 23 ? 1 + (p.potential - p.ability) * 0.035 : p.age >= 31 ? 0.55 : 1;
  const t = p.trait === 'glass' ? 0.8 : p.trait ? 1.15 : 1;
  return Math.round(40 * Math.pow(1.125, p.ability) * youth * t / 10) * 10;
};
/** What a player of this ability earns on the open market. */
export const fairWage = p => Math.max(1, Math.round(3.6 * D.MATCH_MONEY * Math.pow(1.085, p.ability)));
/** What a player costs you a match: what their contract says, once they have one. */
export const wage = p => p.pay ?? fairWage(p);
export const wageBill = s => s.squad.reduce((t, p) => t + (p.away ? Math.round(wage(p) * (1 - (p.away.pays ?? 1))) : wage(p)), 0);
/** What the scouts reckon, not the truth: a six-point window around a slightly wrong guess. A good assistant, `sharp` from 0 to 1, narrows it. */
export function scouted(p, sharp = 0) {
  if (p.age >= 27) return null;
  const mid = Math.max(p.ability + 1, p.potential + p.guess * (1 - 0.8 * sharp)), w = 3 - 2 * sharp;
  return p.ability >= 94.5 ? null : [Math.min(95, Math.round(Math.max(p.ability, mid - w))), Math.min(95, Math.round(mid + w))];
}
/** What a player is worth on the day: ability, out of position or not, then form, morale and fitness, each worth up to three points either way. */
export const effective = (p, pos = p.pos) => Math.max(1, p.ability * Train.suits(p, pos) + Cond.lift(p));

/* ---------- new game ---------- */

export function newGame({ name, colour, ground }) {
  const s = { v: 1, leagues: D.TIERS.length, name, colour, ground, cash: 900, fans: 150, tier: 0, season: 1, round: 0, nextId: 1,
    buildings: Object.fromEntries(Object.entries(D.BUILDINGS).map(([k, b]) => [k, b.start])),
    building: [], crews: 1, till: { clubhouse: 0, shop: 0 }, formation: '4-4-2', approach: 'balanced',
    squad: [], market: [], youth: [], youthClock: 0, sinceMarket: 0, goal: 0, live: null, seasonEnd: null, form: [],
    lastGate: null, history: [], stats: { played: 0, won: 0, drawn: 0, lost: 0, signed: 0, topTier: 0, titles: D.TIERS.map(() => 0), bestFinish: D.TIERS.map(() => 99) } };
  upgradeSave(s);
  ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD']
    .forEach((pos, i) => s.squad.push(Office.signOn(makePlayer(s, pos, normal(25, 3.5)), 1 + i % 3)));
  s.pools = D.TEAM_NAMES.map((_, t) => makePool(t));
  refreshMarket(s);
  startSeason(s); Office.planAhead(s);
  return s;
}

function makePool(t) {
  const names = D.TEAM_NAMES[t], [lo, hi] = D.TIERS[t].strength;
  return shuffle([...names]).map((n, i) => ({ name: n, str: lo + (hi - lo) * i / (names.length - 1) + between(-1, 1) }));
}

/** Fills in anything a save from an older version doesn't have. Runs on every load and on new games. */
export function upgradeSave(s) {
  const old = s.biz === undefined && s.table; // a club started before the town existed
  s.wallet ??= D.START_WALLET; s.legends ??= []; s.day ??= null; s.legacy ??= 0; s.deal ??= 'steady'; s.dealDue ??= false; s.focus ??= []; s.captain ??= null;
  s.biz ??= {}; s.staff ??= {}; s.bizTill ??= {};
  for (const k of Object.keys(D.BUSINESSES)) { s.biz[k] ??= 0; s.staff[k] ??= false; s.bizTill[k] ??= 0; }
  s.home ??= 0; s.car ??= 0; s.extras ??= {}; s.invested ??= 0; s.taken ??= 0;
  Ground.upgradeStadium(s);
  s.desk ??= null; s.lastEvents ??= []; s.bet ??= 0; s.winBonus ??= false;
  s.trip ??= null; s.badges ??= {}; s.sound ??= true;
  s.records = { win: null, crowd: 0, scorer: null, streak: 0, ...s.records }; s.streak ??= 0;
  for (const k of ['trips', 'gems', 'cupWins', 'cups', 'europe', 'euros', 'giants', 'sellouts', 'collects', 'works', 'grown', 'days']) s.stats[k] ??= 0;
  if (!s.goalsDone) s.goalsDone = D.OLD_GOALS.slice(0, s.goal || 0);
  sevenLeagues(s);
  for (const p of [...s.squad, ...s.market, ...s.youth]) { if (p.trait === undefined) p.trait = rollTrait(); p.total ??= p.apps; }
  if (old && !s.rival) s.rival = s.table.filter(t => !t.me)[3].name;
  if (!s.cup) s.cup = { round: D.CUP_AFTER.filter(r => r < s.round).length, out: false, tie: null };
  if (s.live && s.live.subs === undefined) Object.assign(s.live, { subs: D.SUBS, off: [] });
  if (s.live && s.live.moments === undefined) Object.assign(s.live, { moments: 0, moment: null, cup: false });
  upgradeMarket(s);
  Cond.upgradeCondition(s);
  offTheClock(s);
  World.upgradeWorld(s);
  s.euro ??= null;
  Office.upgradeOffice(s);
  Room.upgradeRoom(s); Train.upgradeTraining(s); People.upgradePeople(s); Loans.upgradeLoans(s); Stats.upgradeStats(s); Take.upgradeTakeover(s);
  return s;
}

/** Clubs from when there were five leagues or fewer. Everyone stays in the league they know, and the two new ones slot in between. The table being played for is left alone. */
function sevenLeagues(s) {
  if (s.leagues) return;
  const at = t => t < 0 ? t : D.FROM_FIVE[t], spread = (list, empty) => { const out = D.TIERS.map(empty); list.forEach((x, i) => { out[at(i)] = x; }); return out; };
  const { stats, seasonEnd: e } = s, from = s.tier; s.leagues = D.TIERS.length;
  // A promotion or relegation already won still leads to the league it was won for, even if that is now two steps.
  if (e) { const to = at(e.tier + e.move); e.tier = at(e.tier); e.move = to - e.tier; }
  s.tier = at(from); stats.topTier = at(stats.topTier); stats.titles = spread(stats.titles, () => 0); stats.bestFinish = spread(stats.bestFinish, () => 99);
  for (const h of s.history) h.tier = at(h.tier);
  if (s.cup?.tie) s.cup.tie.tier = at(s.cup.tie.tier);
  for (const p of s.squad) { if (p.away?.tier !== undefined) p.away.tier = at(p.away.tier); delete p.suitors; }
  s.pools = spread(s.pools, (_, t) => makePool(t));
  s.pools.forEach((pool, t) => { // the strengths of a league have changed a little, so its clubs keep their order within it
    const lo = Math.min(...pool.map(x => x.str)), hi = Math.max(...pool.map(x => x.str)), [a, b] = D.TIERS[t].strength;
    for (const x of pool) x.str = a + (b - a) * (x.str - lo) / (hi - lo || 1);
  });
  for (const [id, t] of [['upalliance', 2], ['upfirst', 4]]) if (stats.topTier >= t && !s.goalsDone.includes(id)) s.goalsDone.push(id);
  s.leagueNews = true;
}

/** Clubs from when the game ran on real time: whatever was under way is ready after the next match, and everyone is rested. */
function offTheClock(s) {
  if (s.t === undefined) return;
  delete s.t; s.day = null;
  for (const b of [...s.building, s.works, s.trip]) if (b && b.left === undefined) { b.left = b.of = 1; delete b.start; delete b.end; delete b.rushed; }
  for (const p of [...s.market, ...(s.report?.players || [])]) delete p.next;
  if (!s.live) s.squad.forEach(p => { p.fitness = 100; });
}

function startSeason(s) {
  const teams = [{ name: s.name, me: true }, ...s.pools[s.tier].slice(0, 11)];
  s.table = teams.map(t => ({ name: t.name, me: !!t.me, str: t.str || 0, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  s.fixtures = fixtures(12);
  // The first match of a new club is at home, so the first gate money arrives straight away.
  if (s.season === 1 && s.fixtures[0].some(g => g[1] === 0)) s.fixtures = s.fixtures.map(r => r.map(([h, a]) => [a, h]));
  if (s.season === 1 && !s.legacy) easeIn(s);
  s.round = 0; s.form = []; s.invested = 0; s.taken = 0; s.bet = 0; s.cup = { round: 0, out: false, tie: null }; s.euro = null;
  if (!s.table.some(t => t.name === s.rival)) s.rival = pick(s.table.filter(t => !t.me)).name;
  s.playoff = null; s.squad.forEach(p => { p.goals = 0; p.apps = 0; p.cards = 0; p.banned = 0; });
  Stats.newStatSeason(s); World.newWorldSeason(s);
}

/** A brand new club gets the two weakest sides in its first two home matches, so an early win is likely. */
function easeIn(s) {
  const homes = s.fixtures.map(r => r.find(g => g[0] === 0)?.[1]).filter(i => i !== undefined).slice(0, 2);
  homes.forEach((at, n) => {
    const weak = s.table.map((t, i) => i).filter(i => i && !homes.slice(0, n).includes(i)).sort((a, b) => s.table[a].str - s.table[b].str)[0];
    [s.table[at], s.table[weak]] = [s.table[weak], s.table[at]];
  });
}

/** Circle method: everyone meets twice, once at each ground. */
export function fixtures(n) {
  const ids = shuffle([...Array(n).keys()]), rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const games = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i], b = ids[n - 1 - i];
      games.push((i === 0 ? r % 2 : i % 2) ? [b, a] : [a, b]);
    }
    rounds.push(games);
    ids.splice(1, 0, ids.pop());
  }
  return [...rounds, ...rounds.map(g => g.map(([h, a]) => [a, h]))];
}
export const rank = rows => [...rows].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name));
export const standings = s => rank(s.table);
export const position = s => standings(s).findIndex(t => t.me) + 1;
export function nextFixture(s) {
  if (s.playoff) return s.playoff.done ? null : Office.playoffFixture(s);
  if (cupDue(s)) { s.cup.tie ??= drawCup(s); return { cup: true, home: s.cup.tie.home, opp: s.cup.tie, round: D.CUP_ROUNDS[s.cup.round] }; }
  if (Europe.euroDue(s)) return Europe.euroFixture(s);
  const g = s.fixtures[s.round]?.find(g => g.includes(0));
  if (!g) return null;
  const home = g[0] === 0;
  const opp = s.table[home ? g[1] : g[0]];
  return { home, opp, derby: opp.name === s.rival };
}
export const cupDue = s => !s.seasonEnd && !s.cup.out && s.cup.round < D.CUP_AFTER.length && s.round === D.CUP_AFTER[s.cup.round];
/** An open draw: every club in every league has the same chance of coming out of the hat. */
function drawCup(s) {
  const o = pick(s.pools.flatMap((p, tier) => p.map(x => ({ ...x, tier }))).filter(x => x.name !== s.name));
  return { name: o.name, str: o.str, tier: o.tier, home: rng() < 0.5 };
}

/* ---------- ground ---------- */

export const upgradeCost = (k, level, s) => Math.round(D.BUILDINGS[k].base * Math.pow(D.COST_GROWTH, level) / (D.BUILDINGS[k].start ? D.COST_GROWTH : 1) * (s ? 1 + perk(s, 'builder') : 1) / 10) * 10;
/** Running costs per match. Small at first, a real bill for a big ground. */
export const upkeep = s => Math.round(Object.keys(D.BUILDINGS).reduce((t, k) => t + (s.buildings[k] ? D.BUILDINGS[k].base * 0.004 * D.MATCH_MONEY * Math.pow(2.1, s.buildings[k]) : 0), 0) + Ground.partUpkeep(s) * D.MATCH_MONEY);
/** What the bar or the shop takes for every match played. */
export const takings = (s, k) => D.PASSIVE_MONEY * D.BUILDINGS[k].pays[s.buildings[k]] * (k === 'clubhouse' ? 1 + perk(s, 'brewery') : 1);
export const tillCap = (s, k) => takings(s, k) * D.TILL_MATCHES;
export const recovery = s => Cond.recovery(s, perk(s, 'gym'));

/** Why an upgrade can't start, or null if it can. */
export function upgradeBlock(s, k) {
  const level = s.buildings[k];
  if (s.building.some(b => b.k === k)) return 'Work is under way';
  if (level >= D.MAX_LEVEL) return 'Fully upgraded';
  if (k !== 'clubhouse' && level >= s.buildings.clubhouse + 1) return `Needs Clubhouse level ${level}`;
  if (s.building.length >= s.crews) return s.crews > 1 ? 'Both building crews are busy' : 'Your building crew is busy';
  if (s.cash < upgradeCost(k, level, s)) return `You need £${(upgradeCost(k, level, s) - Math.floor(s.cash)).toLocaleString('en-GB')} more`;
  return null;
}
export function startUpgrade(s, k) {
  if (upgradeBlock(s, k)) return false;
  const level = s.buildings[k], left = buildMatches(k, level);
  s.cash -= upgradeCost(k, level, s);
  s.building.push({ k, left, of: left }); s.stats.works++;
  return true;
}
/** Matches until an upgrade is ready. */
export const buildMatches = (k, level) => D.BUILD_MATCHES[level + (D.BUILDINGS[k].start ? 0 : 1)];
/** Pay the crew out of your own pocket to finish the job on the spot. It gets cheaper as the work goes on. */
export const overtimeCost = (s, k) => { const b = s.building.find(x => x.k === k); return b ? Math.max(10, Math.round(upgradeCost(k, s.buildings[k], s) * 0.35 * b.left / b.of / 10) * 10) : 0; };
export function overtime(s, k) {
  const b = s.building.find(x => x.k === k);
  if (!b || s.wallet < overtimeCost(s, k)) return false;
  s.wallet -= overtimeCost(s, k); b.left = 0; finishBuilding(s, b); return true;
}
export function hireCrew(s) {
  if (s.crews > 1 || s.cash < D.SECOND_CREW_COST) return false;
  s.cash -= D.SECOND_CREW_COST; s.crews = 2; return true;
}
export function collect(s, k) { const v = Math.floor(s.till[k]); s.till[k] -= v; s.cash += v; s.stats.collects++; return v; }

function finishBuilding(s, b) { s.buildings[b.k]++; s.building = s.building.filter(x => x !== b); return b.k; }
/** What a match played moves along: takings come in, and building work and scouting trips get a match nearer. Returns what was finished and what was earned. */
function moveAlong(s) {
  const made = { club: 0, own: 0 }, done = [], fill = (till, k, by, cap) => { const was = till[k]; till[k] = Math.max(was, Math.min(cap, was + by)); return till[k] - was; };
  for (const k of ['clubhouse', 'shop']) made.club += fill(s.till, k, takings(s, k), tillCap(s, k));
  for (const k of Object.keys(D.BUSINESSES)) {
    const by = bizPays(s, k); if (!by) continue;
    if (s.staff[k]) { s.wallet += by; made.own += by; } else made.own += fill(s.bizTill, k, by, by * D.TILL_MATCHES);
  }
  for (const b of [...s.building]) if (--b.left <= 0) done.push(finishBuilding(s, b));
  const works = Ground.workOn(s); if (works) done.push(works);
  if (s.trip && --s.trip.left <= 0) { done.push('trip'); s.news = finishTrip(s); }
  return { done, made };
}

/* ---------- looking after the players ---------- */

export const sessionCost = (s, k) => Cond.sessionCost(s, k, wageBill(s));
export const sessionBlock = (s, k) => Cond.sessionBlock(s, k, wageBill(s));
export const session = (s, k) => Cond.runSession(s, k, wageBill(s));
export const treatCost = p => Math.max(10, Math.round(wage(p) * 2.5 / 10) * 10);
export const treatBlock = (s, p) => Cond.treatBlock(s, p, treatCost(p));
export const treat = (s, p) => Cond.treatPlayer(s, p, treatCost(p));

/* ---------- team selection ---------- */

/** Anyone you asked the manager to start comes first, and anyone being rested last. */
const turn = p => (p.rest ? 1 : 0) - (p.start ? 1 : 0);
export const available = s => s.squad.filter(p => !p.injured && !p.away && !p.banned);
export function pickXI(s) {
  const f = D.FORMATIONS[s.formation], xi = [];
  const pool = new Set(available(s));
  for (const [pos, n] of [['GK', 1], ['DEF', f.DEF], ['MID', f.MID], ['FWD', f.FWD]]) {
    for (let i = 0; i < n; i++) {
      const best = [...pool].filter(p => p.pos === pos).sort((a, b) => turn(a) - turn(b) || effective(b) - effective(a))[0];
      if (best) { pool.delete(best); xi.push({ p: best, pos }); } else xi.push({ p: null, pos });
    }
  }
  for (const slot of xi) if (!slot.p) {
    const best = [...pool].sort((a, b) => turn(a) - turn(b) || effective(b, slot.pos) - effective(a, slot.pos))[0];
    if (best) { pool.delete(best); slot.p = best; }
  }
  return shuffleRound(xi.filter(x => x.p), pool);
}
/** Uses anyone who has learnt a second position, if moving them makes the team better. */
function shuffleRound(xi, pool) {
  const two = p => p.alt && Object.values(p.alt).some(v => v >= 1);
  if (![...pool, ...xi.map(x => x.p)].some(two)) return xi;
  for (let n = 0; n < 6; n++) {
    let best = null; const at = x => effective(x.p, x.pos), spare = [...pool].filter(p => !p.rest), offer = (by, go) => { if (by > (best?.by ?? 0.01)) best = { by, go }; };
    for (const x of xi) if (!x.p.start) for (const p of spare) {
      if (Train.suits(p, x.pos) >= 1) offer(effective(p, x.pos) - at(x), () => { pool.delete(p); pool.add(x.p); x.p = p; });
      // Someone on the pitch moves across, and the spare player takes the place they leave.
      else for (const y of xi) if (y !== x && y.pos === p.pos && !y.p.start && two(y.p) && Train.suits(y.p, x.pos) >= 1) offer(effective(y.p, x.pos) + effective(p, y.pos) - at(x) - at(y), () => { pool.delete(p); pool.add(x.p); x.p = y.p; y.p = p; });
    }
    if (!best) break; best.go();
  }
  return xi;
}
export function ratings(s, xi = pickXI(s)) {
  const line = pos => { const a = xi.filter(x => x.pos === pos).map(x => effective(x.p, x.pos)); return a.length ? avg(a) : 5; };
  const f = D.FORMATIONS[s.formation], gk = line('GK'), def = line('DEF'), mid = line('MID'), fwd = line('FWD');
  const short = (11 - xi.length) * 4 - Math.min(1.6, xi.filter(x => x.p.trait === 'leader').length * 0.8) - (xi.some(x => x.p.id === s.captain) ? D.CAPTAIN : 0);
  return { att: 0.6 * fwd + 0.4 * mid + f.att - short, def: 0.25 * gk + 0.45 * def + 0.3 * mid + f.def - short, all: avg([gk, def, mid, fwd]) - short };
}

/* ---------- match ---------- */

export const HOME_EDGE = 2.5;
/** Goals follow a Poisson process whose rate depends on the gap between attack and defence. */
export const goalRate = (att, def) => clamp(1.3 * Math.exp((att - def) / 21), 0.12, 6);
const DAY_SD = 2.2;
const PLAY = 0.88; // open play, leaving room for the big moments
const FOR = 1.13, AGAINST = 0.98; // what big moments, answered as a decent player would, add to both sides in the forecast. Checked by a test

/** The strengths both sides take into a match. Used to play it and to forecast it, so the two can't disagree. */
function lineUp(s, f, xi, neutral = !!f.neutral) {
  const r = ratings(s, xi), venue = f.home ? HOME_EDGE + D.BUILDINGS.pitch.home[s.buildings.pitch] + Ground.noise(s) : 0, lift = (s.winBonus ? 1.5 : 0) + Office.bossLift(s) + (s.extras.flags ? 0.5 : 0) + (s.extras.lab ? 1 : 0) + (neutral ? 0 : venue) + (s.noWork ? 0 : Room.assistLift(s)), extra = s.noWork ? { att: 0, def: 0 } : Train.drilled(xi);
  return { att: r.att + lift + extra.att, def: r.def + lift + extra.def, str: f.opp.str + (f.home || neutral ? 0 : HOME_EDGE) };
}
/** What a cup tie pays on top of the gate. It depends on who you drew, not on you. */
export const cupShare = tie => Math.round(D.TIERS[tie.tier].sponsor * D.MATCH_MONEY * D.CUP_SHARE[tie.home ? 'home' : 'away']);
/** Roughly what the next match will add to the club's cash if you don't win it. */
export function purse(s) {
  const f = nextFixture(s); if (!f) return 0;
  const g = f.home ? gate(s, f, 0.99) : null;
  return Math.round((g ? g.tickets + g.bar + g.boxes : 0) + cheque(s) * sponsorLift(s) * D.DEALS[s.deal].base + (f.cup ? cupShare(f.opp) + D.TIERS[s.tier].prize * D.CUP_PRIZE[s.cup.round] * 0.35 : 0) + (f.po ? Office.playoffShare(s, f.final) : 0) + (f.eu ? Europe.euroShare(f.home) + Europe.euroPrize(s, f.stage, 'L') : 0) - wageBill(s) - upkeep(s) - Office.bossPay(s) - Room.roomPay(s) - Office.loanDue(s) - Office.interest(s));
}
/** The line of the team furthest behind the rest. */
export function weakLine(s) {
  const xi = pickXI(s);
  return ['GK', 'DEF', 'MID', 'FWD'].map(pos => { const a = xi.filter(x => x.pos === pos); return { pos, avg: a.length ? avg(a.map(x => x.p.ability * Train.suits(x.p, pos))) : 0 }; }).sort((a, b) => a.avg - b.avg)[0];
}
export const teamFitness = (s, xi = pickXI(s)) => avg(xi.map(x => x.p.fitness));
/** Chance of a win, draw and defeat in the next match with the squad as it is. */
function odds(s, f, neutral) {
  const n = lineUp(s, f, pickXI(s), neutral), a = D.APPROACHES[s.approach], up = World.matchUp(s, f.opp.name), out = [0, 0, 0];
  for (const day of [-1.22, 0, 1.22]) { // three points stand in for how the other side turn up
    const w = day ? 0.296 : 0.408, mine = goalRate(n.att + a.att + up, n.str + day * DAY_SD) * FOR, theirs = goalRate(n.str + day * DAY_SD, n.def + a.def + up) * AGAINST;
    let p = Math.exp(-mine);
    for (let i = 0; i < 16; i++) {
      let q = Math.exp(-theirs);
      for (let j = 0; j < 16; j++) { out[i > j ? 0 : i === j ? 1 : 2] += w * p * q; q *= theirs / (j + 1); }
      p *= mine / (i + 1);
    }
  }
  return out;
}
/** What the chairman needs to know before a match: the team's legs, the odds now, the odds with everyone fresh, and what the match will take out of them. */
export function outlook(s) {
  const f = nextFixture(s); if (!f) return null;
  const xi = pickXI(s), fit = teamFitness(s, xi), rested = { ...s, squad: s.squad.map(p => ({ ...p, fitness: 100 })) };
  const now = odds(s, f), fresh = odds(rested, f), cost = matchTire(s, f.home) * D.APPROACHES[s.approach].tire;
  return { fit, now, fresh, lost: Math.max(0, fresh[0] - now[0]), cost, after: clamp(fit - cost + recovery(s), D.FIT_LEAST, 100) };
}
/** What is behind the win chance: how much each thing moves it, found by taking that thing away and forecasting again. */
export function factors(s) {
  const f = nextFixture(s); if (!f) return [];
  const now = odds(s, f)[0], without = (o, g = f, n) => now - odds({ ...s, ...o }, g, n)[0];
  const all = o => ({ squad: s.squad.map(p => ({ ...p, ...o })) }), yours = ratings({ ...s, ...all({ form: 0, morale: 50, fitness: D.FIT_NORMAL }) }).all;
  return [
    { id: 'players', by: without({}, { ...f, opp: { ...f.opp, str: yours } }), yours, theirs: f.opp.str }, { id: 'form', by: without(all({ form: 0 })) }, { id: 'morale', by: without(all({ morale: 50 })) }, { id: 'fitness', by: without(all({ fitness: D.FIT_NORMAL })), fit: teamFitness(s) },
    { id: 'venue', by: without({}, f, true), home: f.home },
    { id: 'boss', by: without({ noBoss: true }) }, { id: 'work', by: without({ noWork: true }) }, { id: 'plan', by: without({ approach: 'balanced', formation: '4-4-2', noPlan: true, noBoss: true }) }, { id: 'bonus', by: s.winBonus ? without({ winBonus: false }) : 0 },
  ];
}
const matchTire = (s, home) => D.MATCH_TIRE - 0.4 * D.BUILDINGS.pitch.home[s.buildings.pitch] * (home ? 1 : 0);

export function kickOff(s) {
  Office.planAhead(s);
  const f = nextFixture(s);
  if (!f || s.live || s.seasonEnd) return null;
  const xi = pickXI(s), n = lineUp(s, f, xi), day = normal(0, DAY_SD);
  s.live = { cup: !!f.cup, po: f.po ? { final: f.final } : null, eu: f.eu ? { stage: f.stage, round: f.round, neutral: !!f.neutral } : null, derby: !!f.derby, bonus: s.winBonus, sky: World.twistOn(s, 'wet') && s.round % 3 ? 'rain' : D.skyOf(s.round, s.season), moments: 0, moment: null, home: f.home, opp: f.opp.name, xi: xi.map(x => ({ id: x.p.id, pos: x.pos, on: 0 })), off: [], subs: D.SUBS, att: n.att, def: n.def,
    str: n.str + day, min: 0, gf: 0, ga: 0, shots: [0, 0], tire: 0, events: [], gate: f.home ? gate(s, f) : null };
  Stats.openStats(s.live); s.live.first = xi.map(x => ({ id: x.p.id, pos: x.pos })); s.live.fit = Math.round(teamFitness(s, xi));
  s.winBonus = false;
  return s.live;
}
/** Who comes through the gate and what they pay. `luck` is how the day turns out: 0.99 is an ordinary one. */
function gate(s, f, luck = between(0.88, 1.1), price = s.price) {
  const form = s.form.slice(-5).reduce((t, r) => t + (r === 'W' ? 0.04 : r === 'L' ? -0.03 : 0), 0);
  const heroes = Math.min(3, s.squad.filter(p => p.trait === 'hero').length) * 0.03;
  const pull = 1 + perk(s, 'taxi') + heroes + Ground.pullOfGround(s) + (s.extras.gates ? 0.04 : 0) + (s.extras.station ? 0.12 : 0) + (f.derby ? 0.2 : 0) + (f.cup ? 0.15 : 0) + (f.po || f.eu ? 0.25 : 0);
  const r = price / Ground.fairPrice(s), want = Math.round((s.fans * (0.92 + form) * pull + (f.cup ? D.CUP_VISITORS[f.opp.tier] : f.eu ? D.EURO_VISITORS : 0)) * luck * Ground.turnout(r)), cap = Ground.capacity(s), held = f.cup || f.po || f.eu ? 0 : Math.min(s.passes?.n || 0, cap), crowd = Math.max(held, Math.min(want, cap));
  const sat = Math.min(crowd, Ground.seats(s));
  return { crowd, cap, held, away: Math.max(0, want - crowd), tickets: Math.round((crowd + sat * 0.3) * (crowd ? 1 - held / crowd : 1) * price * Ground.keep(s)), bar: Math.round(crowd * matchSpend(s) * (1 + perk(s, 'van') + (s.extras.board ? 0.1 : 0))), boxes: Math.round(cheque(s) * D.PARTS.boxes.rent[s.parts.boxes]) };
}
/** What each fan spends at the bar and the food stalls on the day. */
export const matchSpend = s => Ground.keep(s) * D.BUILDINGS.clubhouse.spend[s.buildings.clubhouse] * (1 + D.PARTS.food.spend * s.parts.food);
/** An ordinary home match at a given ticket price, for the price slider. `fans` is what the price alone does to the fan base. */
export function forecastGate(s, price = s.price) {
  const g = gate(s, {}, 0.99, price);
  return { ...g, fans: s.fans * Ground.priceMood(price / Ground.fairPrice(s)) };
}
const scorerWeight = { GK: 0.02, DEF: 0.6, MID: 1.6, FWD: 4 };
function chooseScorer(s) {
  const opts = s.live.xi.map(x => ({ p: s.squad.find(p => p.id === x.id), w: scorerWeight[x.pos] })).filter(o => o.p).map(o => ({ ...o, w: o.w * (o.p.trait === 'clinical' ? 1.6 : 1) }));
  let r = rng() * opts.reduce((t, o) => t + o.w * skill(o.p, 'Shooting'), 0);
  for (const o of opts) if ((r -= o.w * skill(o.p, 'Shooting')) <= 0) return o.p;
  return opts[0].p;
}
/** Marks a goal against you as their striker's, about as often as they score them elsewhere. */
const star = theirs => theirs && rng() < D.STAR_SHARE ? { star: true } : {};
/** Play one minute; returns whatever happened in it. */
export function playMinute(s) {
  const m = s.live, a = D.APPROACHES[s.approach], out = [];
  if (m.min >= 90 || m.moment) return out;
  m.min++; m.tire += a.tire;
  out.push(...manage(s), ...Office.cards(s));
  const up = World.matchUp(s, m.opp), mine = goalRate(m.att + a.att + up, m.str) / 90 * PLAY, theirs = goalRate(m.str, m.def + a.def + up) / 90 * PLAY, shotBy = [];
  // An ordinary shot goes in one time in nine on average, so shots happen nine times as often as goals.
  for (const [rate, side] of [[mine, 0], [theirs, 1]]) {
    if (rng() >= rate / Stats.OPEN_CHANCE) continue;
    m.shots[side]++; shotBy.push(side);
    const chance = Stats.chanceOf(rng()), goal = rng() < chance, who = side === 0 ? chooseScorer(s) : null;
    if (goal) { side ? m.ga++ : m.gf++; if (who) who.goals++; }
    const end = Stats.shot(s, m, { side, goal, chance, p: who });
    if (goal || rng() < 0.45) out.push({ min: m.min, side, goal, who: who?.name, ...end, v: int(0, 99), ...star(side && goal) });
  }
  Stats.keepBall(s, m, shotBy.length === 1 ? shotBy[0] : undefined);
  m.events.push(...out.filter(e => !e.sub && !e.knock && !e.card));
  if (m.min === 45 && !m.talked) { m.talked = true; m.moment = { talk: int(0, TALKS.length - 1) }; return out; }
  if (!out.some(e => !e.sub && e.card !== 'yellow') && m.min > 4 && m.min < 90 && m.moments < 3) {
    const side = rng() < mine * 0.75 ? 0 : rng() < theirs * 0.5 ? 1 : -1;
    if (side >= 0) {
      m.moments++; m.moment = { i: nextMoment(s, x => !x.kind && x.side === side), who: side ? null : chooseScorer(s).id };
    } else if (!m.gambled && m.min >= 55 && rng() < (m.min >= 80 ? 0.05 : 0.008)) {
      const i = nextMoment(s, x => x.kind === 'gamble'); if (i !== undefined) { m.gambled = true; m.moment = { i, who: null }; }
    } else if (!m.planned && m.min > 10 && m.min < 75 && rng() < 0.009) { const i = nextMoment(s, x => x.kind === 'plan'); if (i !== undefined) { m.planned = true; m.moment = { i, who: null }; } }
  }
  return out;
}
/** Picks a moment that fits the match and has not come up lately, or the one seen longest ago if they all have. Ones tied to the score, weather or occasion come first. */
function nextMoment(s, fits) {
  const recent = s.lastMoments || [], all = MOMENTS.map((x, i) => i).filter(i => fits(MOMENTS[i]) && (!MOMENTS[i].when || MOMENTS[i].when(s.live)));
  const fresh = all.filter(i => !recent.includes(i)), pool = fresh.length ? fresh : [...all].sort((a, b) => recent.indexOf(a) - recent.indexOf(b)).slice(0, 1), special = pool.filter(i => MOMENTS[i].when);
  if (!fresh.length && recent.slice(-8).includes(pool[0])) return undefined; // better nothing than the same one again
  const i = pick(special.length && rng() < 0.4 ? special : pool);
  if (i !== undefined) s.lastMoments = [...recent.filter(x => x !== i), i].slice(-26);
  return i;
}
const halfScore = m => m.gf === m.ga ? `${m.gf}–${m.ga}` : m.gf > m.ga ? `${m.gf}–${m.ga} up` : `${m.ga}–${m.gf} down`;
/* ---------- substitutions ---------- */

/** Fitness of someone on the pitch right now: what they started with, less what the match has taken so far. */
export const fitNow = (s, x) => { const p = s.squad.find(q => q.id === x.id); return Math.max(D.FIT_LEAST, p.fitness - matchTire(s, s.live.home) * (s.live.min - (x.on || 0)) / 90 * (legs(p))); };
export const bench = s => available(s).filter(p => !s.live.xi.some(x => x.id === p.id) && !(s.live.off || []).some(x => x.id === p.id));
/** What a change is worth in ability points, counting legs and playing out of position. */
export function subGain(s, offId, onId) {
  const x = s.live.xi.find(x => x.id === offId), p = s.squad.find(q => q.id === offId), n = s.squad.find(q => q.id === onId);
  return effective(n, x.pos) - effective({ ...p, fitness: fitNow(s, x) }, x.pos);
}
function substitute(s, offId, onId, why) {
  const m = s.live, i = m?.xi.findIndex(x => x.id === offId) ?? -1;
  if (i < 0 || !(m.subs > 0) || !bench(s).some(p => p.id === onId)) return null;
  const x = m.xi[i], gain = subGain(s, offId, onId), n = m.xi.filter(q => q.pos === x.pos).length;
  // The same weights as `ratings`, shared among the players in that line.
  m.att += gain / n * ({ FWD: 0.6, MID: 0.4 }[x.pos] || 0); m.def += gain / n * ({ GK: 0.25, DEF: 0.45, MID: 0.3 }[x.pos] || 0);
  (m.off ||= []).push({ id: offId, pos: x.pos, min: m.min - (x.on || 0) }); m.xi[i] = { id: onId, pos: x.pos, on: m.min }; m.subs--;
  const e = { min: m.min, sub: true, side: 0, on: s.squad.find(p => p.id === onId).name, off: s.squad.find(p => p.id === offId).name, why };
  m.events.push(e); return e;
}
const SUB_TIMES = [57, 66, 74, 81]; // when the manager looks along the bench
/** The manager's changes: someone hurt comes off at once, and tired legs are swapped when it helps, with an eye on the score. The chairman is never asked. */
function manage(s) {
  const m = s.live, out = [], at = id => s.squad.find(p => p.id === id);
  const pickOn = (x, lean) => bench(s).filter(p => (p.pos === 'GK') === (x.pos === 'GK')).map(p => ({ p, by: subGain(s, x.id, p.id) + (lean[p.pos] || 0) })).sort((a, b) => b.by - a.by)[0];
  for (const x of [...m.xi]) {
    const p = at(x.id), tired = Math.pow(1 - fitNow(s, x) / 100, 2);
    if (!p || (m.hurt || []).includes(p.id) || rng() >= (0.008 + 0.04 * tired) * (p.trait === 'glass' ? 2 : 1) / 90) continue;
    (m.hurt ||= []).push(p.id);
    const on = pickOn(x, {}), e = on && substitute(s, x.id, on.p.id, 'hurt');
    if (e) out.push(e); else { const k = { min: m.min, side: 0, knock: true, who: p.name }; m.events.push(k); out.push(k); }
  }
  if (!SUB_TIMES.includes(m.min) || m.subs < 1) return out;
  const gap = m.gf - m.ga, lean = gap > 0 ? { DEF: 0.8, FWD: -0.8 } : gap < 0 ? { FWD: 0.8, DEF: -0.8 } : {};
  const best = m.xi.filter(x => x.pos !== 'GK').map(x => ({ x, fit: fitNow(s, x), on: pickOn(x, lean) })).filter(o => o.on).sort((a, b) => b.on.by - a.on.by)[0];
  if (!best || best.on.by < (gap > 1 || gap < -2 ? -1.5 : 0.3)) return out; // once a match is settled, legs matter more than quality
  out.push(substitute(s, best.x.id, best.on.p.id, best.fit < 68 ? 'tired' : gap > 0 ? 'hold' : gap < 0 ? 'chase' : 'fresh'));
  return out;
}
export function momentText(s) {
  const q = s.live?.moment; if (!q) return null;
  if (q.talk !== undefined) return { talk: true, side: 0, text: `Half time, ${halfScore(s.live)}. ${TALKS[q.talk].text}`, opts: TALKS[q.talk].opts };
  const M = MOMENTS[q.i], p = s.squad.find(x => x.id === q.who);
  return { side: M.side, text: M.text.replaceAll('{p}', p?.name || 'your striker').replaceAll('{o}', s.live.opp), opts: M.opts, plan: M.kind === 'plan' };
}
/** `choice` is an option index, or null when the match is being skipped and nobody is choosing. */
export function resolveMoment(s, choice) {
  const m = s.live, q = m?.moment; if (!q) return null;
  if (q.talk !== undefined) {
    const T = TALKS[q.talk], right = choice === T.best, lift = choice === null ? 0 : right ? 1.8 : -1.8;
    m.moment = null; m.att += lift; m.def += lift; Cond.cheer(s, lift);
    return { talk: true, good: right, text: right ? T.yes : T.no };
  }
  const M = MOMENTS[q.i], p = s.squad.find(x => x.id === q.who), good = choice === M.best;
  if (M.kind === 'plan') { m.moment = null; const [a, d] = M.shift[choice] || [0, 0]; m.att += a; m.def += d; return { talk: true, min: m.min, good: true, text: M.said[choice] || '' }; }
  if (M.kind === 'gamble') {
    const [f, a] = M.odds[choice] || [0.08, 0.06], r = rng(), won = r < f, lost = !won && r < f + a, who = won ? chooseScorer(s) : null; m.moment = null;
    if (won) { m.gf++; who.goals++; } if (lost) m.ga++;
    if (won || !lost) m.shots[0]++; if (lost) m.shots[1]++;
    // Both sides had a chance here, whichever of them took it.
    m.chances[0].push(f); m.chances[1].push(a);
    const end = Stats.shot(s, m, { side: lost ? 1 : 0, goal: won || lost, chance: lost ? a : f, p: who || chooseScorer(s), blame: false, count: false });
    const e = { min: m.min, side: lost ? 1 : 0, goal: won || lost, who: who?.name, ...end, v: int(0, 99), big: true, gamble: true, ...star(lost) };
    m.events.push(e); return e;
  }
  const chance = M.side ? (choice === null ? 0.3 : good ? 0.12 : 0.48) : (choice === null ? 0.36 : good ? 0.58 : 0.2) + (p?.trait === 'clinical' ? 0.08 : 0);
  const goal = rng() < chance;
  m.shots[M.side]++; m.moment = null;
  if (goal) { M.side ? m.ga++ : m.gf++; if (p) p.goals++; }
  if (choice !== null) { m.calls[1]++; if (good) m.calls[0]++; }
  const end = Stats.shot(s, m, { side: M.side, goal, chance, p: p || chooseScorer(s), open: !/penalty|free kick/i.test(M.text), blame: good || choice === null });
  const e = { min: m.min, side: M.side, goal, who: p?.name, ...end, v: int(0, 99), big: true, good, ...star(M.side && goal) };
  m.events.push(e);
  return e;
}

export function finishMatch(s) {
  const m = s.live;
  if (!m || m.min < 90) return null;
  const T = { ...D.TIERS[s.tier], sponsor: cheque(s) };
  const was = position(s), played = [], edge = ratings(s).all - m.str;
  let res = m.gf > m.ga ? 'W' : m.gf < m.ga ? 'L' : 'D', cup = null, eu = null; const league = !m.cup && !m.po && !m.eu;
  if (res === 'D' && (m.cup || m.po || m.eu?.stage)) { m.pens = shootOut(clamp(0.76 + (m.att - m.str) * 0.004, 0.6, 0.9)); res = m.pens[0] > m.pens[1] ? 'W' : 'L'; }
  if (m.cup) {
    const r = s.cup.round, tie = s.cup.tie;
    cup = { tier: tie.tier, share: cupShare(tie), round: D.CUP_ROUNDS[r], prize: Math.round(T.prize * D.CUP_PRIZE[r] * (res === 'W' ? 1 : 0.35) / 10) * 10, pens: m.pens, won: res === 'W' && r === D.CUP_ROUNDS.length - 1, giant: res === 'W' && tie.tier > s.tier };
    if (res === 'W') { s.stats.cupWins++; if (cup.giant) s.stats.giants++; if (cup.won) s.stats.cups++; } else s.cup.out = true;
    s.cup.round++; s.cup.tie = null;
  } else if (m.eu) eu = Europe.euroResult(s, m, res);
  else if (league) s.fixtures[s.round].forEach(([h, a]) => {
    const H = s.table[h], A = s.table[a];
    if (h === 0) post(H, A, m.gf, m.ga);
    else if (a === 0) post(H, A, m.ga, m.gf);
    else {
      const hg = goalsFor(H.str + HOME_EDGE, A.str), ag = goalsFor(A.str, H.str + HOME_EDGE), mine = [H.name, A.name].includes(s.rival);
      post(H, A, hg, ag); played.push({ h: H.name, a: A.name, hg, ag, rival: mine, say: Math.abs(hg - ag) + (mine ? 9 : 0) });
    }
  });
  // Money
  const wages = wageBill(s), money = { tickets: m.gate?.tickets || 0, bar: m.gate?.bar || 0, boxes: m.gate?.boxes || 0, sponsor: Math.round(T.sponsor * sponsorLift(s) * D.DEALS[s.deal].base), bonus: Math.round(T.sponsor * ((res === 'W' ? 0.8 : 0) + D.DEALS[s.deal].match(m, res, sponsorLift(s)))), wages: -wages, upkeep: -upkeep(s), cup: cup?.prize || eu?.prize || 0, share: m.po ? Office.playoffShare(s, m.po.final) : cup?.share || eu?.share || 0, boss: -Office.bossPay(s), room: -Room.roomPay(s), loan: -Office.loanDue(s) - Office.interest(s), players: m.bonus && res === 'W' ? -bonusCost(s) : 0 };
  money.total = money.tickets + money.bar + money.boxes + money.sponsor + money.bonus + money.wages + money.upkeep + money.cup + money.share + money.players + money.boss + money.room + money.loan;
  s.cash += money.total;
  // Fans drift towards or away from the club; growth slows as the division's ceiling nears.
  const room = clamp(1 - s.fans / Ground.fanCeiling(s), 0, 1), before = s.fans;
  const swing = (m.derby || !league ? 1.6 : 1) * (res === 'W' ? 0.055 * room * (World.twistOn(s, 'mad') ? 1.25 : 1) * (1 + (s.extras.mascot ? 0.1 : 0) + (s.extras.fireworks ? 0.1 : 0)) : res === 'D' ? 0.012 * room : -0.013);
  // At home the ticket price moves the fan base too. Cheap seats stop winning people over once the division has no more to give.
  const dear = m.gate ? Ground.priceMood(Ground.priceRatio(s)) : 0, mood = dear > 0 ? dear * room : dear;
  if (m.gate && s.newness > 0) s.newness--;
  s.fans = Math.max(80, Math.round(s.fans * (1 + swing * D.FAN_PACE + mood) + (room ? { W: 4, D: 1, L: 0 }[res] : 0)));
  // Players
  const marks = [], improved = [], hurt = [], drills = [], share = new Map([...(m.off || []), ...m.xi.map(x => ({ id: x.id, min: 90 - (x.on || 0) }))].map(x => [x.id, x.min / 90]));
  const report = Stats.fileMatch(s, m, res), markOf = new Map(report.players.map(x => [x.id, x.mark])), best = manOfTheMatch(s, m, report), around = !league ? [] : played.sort((a, b) => b.say - a.say).slice(0, 3);
  s.squad.forEach(p => { if (p.injured) p.injured--; if (p.injured && rng() < Room.healChance(s)) p.injured--; });
  const feel = { W: Office.bossIs(s, 'fiery') ? 7.5 : 5, D: 0, L: Office.bossIs(s, 'calm') ? -2.5 : -5 }[res] * (m.derby ? 1.6 : 1), first = [...s.squad].sort((a, b) => b.ability - a.ability).slice(0, 13);
  Loans.playAway(s);
  for (const p of s.squad) {
    const on = share.has(p.id), old = Math.floor(p.ability);
    const ageF = p.age <= 18 ? 1.8 : p.age <= 21 ? 1.5 : p.age <= 24 ? 1.1 : p.age <= 28 ? 0.6 : 0.15, hard = (p.trait === 'prodigy' ? 1.5 : 1) * (p.age <= 21 && World.twistOn(s, 'kids') ? 1.3 : 1) * (p.age <= 21 && Office.bossIs(s, 'teacher') ? 1.25 : 1);
    if (p.ability < p.potential && !s.idle) p.ability = Math.min(p.potential, p.ability + D.GROWTH * (1 + 0.3 * s.buildings.training) * ageF * hard * Train.growthLift(s, p) * (s.focus.includes(p.id) ? 1.6 : 1) * People.pitchTime(s, p, on) * between(0.6, 1.4));
    if (Math.floor(p.ability) > old) improved.push(p.name);
    const taught = Train.train(s, p, on); if (taught) drills.push(taught);
    p.mins = on ? Math.round(share.get(p.id) * 90) : 0;
    // A result means most to those who played in it, and good players left out start to sulk.
    p.morale = clamp(p.morale + feel * (on ? 1 : 0.5) - (!on && !p.injured && !p.away && !p.banned && !p.rest && first.includes(p) ? 1.5 : 0) + ((Office.underpaid(p) ? 40 : 52) - p.morale) * 0.06, 0, 100);
    if (!on) { p.mark = null; Cond.newForm(p, null); continue; }
    p.apps++; p.total = (p.total || 0) + 1;
    const got = m.events.filter(e => e.goal && !e.side && e.who === p.name).length, before = p.scored ?? Math.max(0, p.goals - got); p.scored = before + got;
    if (D.MARKS.games.includes(p.total)) marks.push({ name: p.name, n: p.total, what: 'games' });
    const g = D.MARKS.goals.find(n => before < n && p.scored >= n); if (g) marks.push({ name: p.name, n: g, what: 'goals' });
    p.mark = markOf.get(p.id) ?? 6.5; Cond.newForm(p, p.mark);
    p.morale = clamp(p.morale + Math.min(6, got * 3) + (best?.id === p.id ? 3 : 0), 0, 100);
    p.fitness = Math.max(D.FIT_LEAST, p.fitness - matchTire(s, m.home) * (m.tire / 90) * share.get(p.id) * legs(p) * between(0.85, 1.15));
    if (m.hurt?.includes(p.id)) { p.injured = int(1, 5); hurt.push({ name: p.name, games: p.injured }); }
  }
  Cond.cheer(s, marks.length * 4);
  Cond.restAll(s, recovery(s)); s.session = null; s.treated = 0; s.idle = false;
  const { done, made } = moveAlong(s);
  // Academy and market
  let youth = null;
  if (s.buildings.academy && ++s.youthClock >= D.ACADEMY_EVERY - s.buildings.academy) {
    s.youthClock = 0;
    const L = s.buildings.academy;
    if (s.youth.length < 5) {
      const ab = normal(14 + 4 * L, 3);
      youth = makePlayer(s, pick(['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD']), ab, int(16, 17), normal(34 + 5 * L, 7));
      youth.home = true;
      s.youth.push(youth);
    }
  }
  s.form.push(res); s.stats.played++; s.stats[{ W: 'won', D: 'drawn', L: 'lost' }[res]]++;
  s.lastGate = m.gate || s.lastGate;
  s.streak = res === 'W' ? s.streak + 1 : 0; s.records.streak = Math.max(s.records.streak, s.streak);
  if (m.gate) { s.records.crowd = Math.max(s.records.crowd, m.gate.crowd); if (m.gate.crowd >= m.gate.cap) s.stats.sellouts++; }
  if (m.gf - m.ga > (s.records.win?.by || 0)) s.records.win = { by: m.gf - m.ga, score: `${m.gf}–${m.ga}`, opp: m.opp };
  for (const p of s.squad) if (p.goals > (s.records.scorer?.goals || 0)) s.records.scorer = { name: p.name, goals: p.goals };
  if (league) s.round++;
  s.live = null;
  const office = Office.afterOffice(s, m, res), moves = [...office.say, ...Room.afterRoom(s, league), ...afterMatch(s, league)], { press, names } = World.afterWorld(s, m, { res, cup, eu, was, played, marks, edge });
  if (m.po ? Office.playoffResult(s, res === 'W') : s.round >= s.fixtures.length && !Office.inPlayoffs(s, position(s))) endSeason(s);
  else if (!m.po && s.round >= s.fixtures.length) Office.startPlayoffs(s);
  else if (m.po) s.desk = null;
  else { s.later.forEach(x => x.in--); s.desk = dueEvent(s) || People.knock(s) || (rng() < D.DESK_CHANCE ? rollEvent(s, rng) : null); const off = office.bans.find(b => b.red); if (off) s.desk = { id: 'sentoff', who: off.id }; }
  const people = [...People.afterPeople(s, res), ...Loans.afterLoans(s)];
  Office.planAhead(s);
  return { people, res, str: m.str, gf: m.gf, ga: m.ga, opp: m.opp, home: m.home, gate: m.gate, money, fans: s.fans - before, improved, drills, hurt, youth: youth?.name, events: m.events, cup, eu: eu && { ...eu, neutral: m.eu.neutral, pens: m.pens }, po: m.po && { ...m.po, pens: m.pens }, bans: office.bans, derby: m.derby, best, report, around, was, marks, moves, press, names, done, made };
}
/** Whoever has the highest mark, out of those who played half the match or had a hand in a goal. */
function manOfTheMatch(s, m, report) {
  const x = report.players.find(x => x.mins >= 45 || x.goals || x.assists), top = x && s.squad.find(q => q.id === x.id); if (!top) return null;
  top.stars = (top.stars || 0) + 1; top.seasonStars = (top.seasonStars || 0) + 1;
  return { id: top.id, mark: x.mark, clean: m.ga === 0, goals: x.goals, assists: x.assists, saves: x.saves };
}
function shootOut(p) {
  let a = 0, b = 0;
  for (let i = 0; i < 5; i++) { a += rng() < p; b += rng() < 0.75; }
  while (a === b) { a += rng() < p; b += rng() < 0.75; }
  return [a, b];
}
/** Goals one side scores against another when nobody is watching. */
export const goalsFor = (us, them) => poisson(goalRate(us, them));
export function post(H, A, hg, ag) {
  H.form = [...(H.form || []), hg > ag ? 'W' : hg < ag ? 'L' : 'D'].slice(-5); A.form = [...(A.form || []), hg < ag ? 'W' : hg > ag ? 'L' : 'D'].slice(-5);
  H.p++; A.p++; H.gf += hg; H.ga += ag; A.gf += ag; A.ga += hg;
  if (hg > ag) { H.w++; A.l++; H.pts += 3; } else if (hg < ag) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; }
}

/* ---------- season end ---------- */

function endSeason(s) {
  const order = standings(s), pos = order.findIndex(t => t.me) + 1, T = D.TIERS[s.tier], from = s.tier;
  const prize = Math.round(T.prize * (1 - (pos - 1) / 13) / 50) * 50;
  s.cash += prize;
  s.stats.bestFinish[from] = Math.min(s.stats.bestFinish[from], pos);
  if (pos === 1) s.stats.titles[from]++; if (s.boss && (pos === 1 || s.playoff?.won || (pos === 2 && from < D.TIERS.length - 1))) s.boss.honours++;
  const own = Math.round(prize * 0.1 / 10) * 10; s.wallet += own;
  let bet = 0;
  if (s.bet) { bet = pos < order.findIndex(t => t.name === s.rival) + 1 ? s.bet : -s.bet; s.wallet += bet; s.bet = 0; }
  const top = [...s.squad].sort((a, b) => b.goals - a.goals)[0];
  const move = (pos <= 2 || s.playoff?.won) && from < D.TIERS.length - 1 ? 1 : pos >= 11 && from > 0 ? -1 : 0;
  s.history.push({ season: s.season, tier: from, pos, pts: order[pos - 1].pts });
  s.seasonEnd = { euro: Europe.euroPlace(s, pos), own, bet, season: s.season, tier: from, pos, prize, move, scorer: top ? { name: top.name, goals: top.goals } : null, retired: [], playoff: s.playoff ? { won: s.playoff.won, final: !!s.playoff.round, winner: s.playoff.winner } : from < D.TIERS.length - 1 ? { winner: Office.otherPlayoffs(order) } : null };
  World.endWorldSeason(s, order);
}
/** Called when the chairman has read the season review. */
export function newSeason(s) {
  const e = s.seasonEnd;
  if (!e) return;
  const pool = s.pools[e.tier];
  pool.forEach(t => { const row = s.table.find(r => r.name === t.name); t.last = row ? row.pts : 0; });
  World.moveClubs(s);
  if (e.move) {
    // Swap one club so each division keeps its size: someone makes way for you.
    const next = s.pools[e.tier + e.move];
    if (next.length > 11) next.sort((a, b) => e.move > 0 ? b.str - a.str : a.str - b.str);
    const swap = next.length > 11 ? next.pop() : null;
    if (swap) { const [lo, hi] = D.TIERS[e.tier].strength; swap.str = clamp(swap.str, lo, hi); pool.push(swap); }
    Ground.keepPriceInStep(s, () => { s.tier += e.move; });
    s.stats.topTier = Math.max(s.stats.topTier, s.tier);
    s.fans = Math.round(s.fans * (e.move > 0 ? D.UP_FANS : 0.85));
  }
  s.pools.forEach((p, t) => { const [lo, hi] = D.TIERS[t].strength; p.forEach(x => { x.str = clamp(x.str + normal(0, 2), lo, hi); }); });
  endLoans(s); Office.endContracts(s);
  Room.summerRoom(s);
  const leaving = [];
  s.squad.forEach(p => {
    p.age++; p.injured = 0; p.fitness = 100;
    if (p.age >= 31) p.ability = Math.max(8, p.ability - between(0.5, 1 + (p.age - 30) * 0.5));
    if (p.age >= 35 && rng() < 0.45) leaving.push(p);
  });
  s.squad = s.squad.filter(p => !leaving.includes(p));
  leaving.forEach(p => remember(s, p));
  while (s.squad.length < SQUAD_FLOOR || neededPos(s) === 'GK') s.squad.push(Office.signOn(makePlayer(s, neededPos(s), normal(D.TIERS[s.tier].market - 5, 3), int(17, 20)), 2));
  s.season++; s.seasonEnd = null; s.dealDue = true; s.passes = null; s.passDue = true;
  refreshMarket(s); startSeason(s); if (e.euro) Europe.startEurope(s); if (e.move) Office.freshJobs(s); Office.planAhead(s);
  return leaving;
}
/** Anyone who gave the club enough matches goes on the wall when they leave. */
export function remember(s, p) {
  if ((p.total || 0) < D.LEGEND_GAMES) return;
  s.legends.push({ name: p.name, pos: p.pos, games: p.total, home: !!p.home, age: p.age, nick: p.nick, goals: p.scored || 0 });
  s.legends.sort((a, b) => b.games - a.games); s.legends.length = Math.min(s.legends.length, 15);
}
const SQUAD_FLOOR = D.SQUAD_MIN;
function neededPos(s) {
  const n = pos => s.squad.filter(p => p.pos === pos).length;
  return n('GK') < 1 ? 'GK' : n('DEF') < 5 ? 'DEF' : n('MID') < 4 ? 'MID' : 'FWD';
}

/* ---------- your own money ---------- */

/** The lift a business gives the club, as a fraction. */
export function perk(s, k) { return (s.biz?.[k] || 0) * D.BUSINESSES[k].perk / 100; }
export const sponsorLift = s => 1 + 0.25 * (s.legacy || 0) + perk(s, 'hotel') + (s.extras.statue ? 0.1 : 0) + (s.extras.museum ? 0.15 : 0) + (s.home + s.car) * 0.02;
/** Once you have won it all you can hand over the keys and start again at the bottom, richer for it. */
export const canMoveOn = s => s.stats.titles[D.TIERS.length - 1] > (s.legacyFrom || 0) && !s.live;
export function moveOn(s, club) {
  if (!canMoveOn(s)) return null;
  const n = newGame(club), titles = n.stats.titles.map((_, i) => s.stats.titles[i]);
  Object.assign(n, { legacy: s.legacy + 1, legacyFrom: titles[D.TIERS.length - 1], home: s.home, car: s.car, badges: s.badges, legends: s.legends, bosses: s.bosses, sound: s.sound, wallet: D.START_WALLET * 5 * (s.legacy + 1), clubs: [...(s.clubs || []), { name: s.name, ...Take.spell(s) }] });
  n.stats.titles = titles; n.stats.cups = s.stats.cups; n.stats.euros = s.stats.euros; n.stats.europe = s.stats.europe; n.stats.gems = s.stats.gems;
  return n;
}
/** What a normal sponsor pays per match in this division. */
export const cheque = s => Math.round(D.TIERS[s.tier].sponsor * D.MATCH_MONEY * (World.twistOn(s, 'tv') ? 1.15 : 1));
export const bonusCost = s => Math.round(wageBill(s) * 0.6 / 10) * 10;
/** What a business pays you for every match played. */
export const bizPays = (s, k, L = s.biz[k]) => L ? D.PASSIVE_MONEY * D.BUSINESSES[k].pays * Math.pow(D.BIZ_INCOME_GROWTH, L - 1) * (s.staff[k] ? 1.1 : 1) * (1 + 0.25 * (s.legacy || 0)) : 0;
export const bizCost = (s, k) => { const v = D.BUSINESSES[k].buy * Math.pow(D.BIZ_COST_GROWTH, s.biz[k]); return Math.round(v / 10) * 10; };
export const managerCost = k => D.BUSINESSES[k].buy * D.MANAGER_COST;
export const townPays = s => Object.keys(D.BUSINESSES).reduce((t, k) => t + bizPays(s, k), 0);
export function growBiz(s, k) {
  if (s.biz[k] >= D.BIZ_MAX || s.wallet < bizCost(s, k)) return false;
  s.wallet -= bizCost(s, k); s.biz[k]++; s.stats.grown++; return true;
}
export function hireManager(s, k) {
  if (!s.biz[k] || s.staff[k] || s.wallet < managerCost(k)) return false;
  s.wallet -= managerCost(k); s.wallet += s.bizTill[k]; s.bizTill[k] = 0; s.staff[k] = true; return true;
}
export function collectBiz(s, k) { const v = Math.floor(s.bizTill[k]); s.bizTill[k] -= v; s.wallet += v; s.stats.collects++; return v; }
export const investRoom = s => Math.max(0, Math.round(D.INVEST_LIMIT[s.tier] * (1 + 0.1 * s.home)) - s.invested);
export function invest(s, amount) {
  const v = Math.floor(Math.min(amount, s.wallet, investRoom(s)));
  if (v <= 0) return 0;
  s.wallet -= v; s.cash += v; s.invested += v; return v;
}
/** Money you take out of the club. Same league limit each season as money going in, and the fans notice. */
export const dividendRoom = s => Math.max(0, D.INVEST_LIMIT[s.tier] - s.taken);
export function takeDividend(s, amount) {
  const v = Math.floor(Math.min(amount, s.cash, dividendRoom(s)));
  if (v <= 0) return 0;
  s.cash -= v; s.wallet += v; s.taken += v; s.fans = Math.max(80, Math.round(s.fans * (1 - 0.03 * v / D.INVEST_LIMIT[s.tier])));
  return v;
}
function buyNext(s, key, list) { const n = list[s[key] + 1]; if (!n || s.wallet < n.cost) return null; s.wallet -= n.cost; s[key]++; return n; }
export const buyHome = s => buyNext(s, 'home', D.HOMES);
export const buyCar = s => buyNext(s, 'car', D.CARS);
export function buyExtra(s, k) {
  const x = D.EXTRAS[k];
  if (s.extras[k] || s.wallet < x.cost || x.need?.(s)) return false;
  s.wallet -= x.cost; s.extras[k] = true; return true;
}
export function newBadges(s) {
  return D.BADGES.filter(b => !s.badges[b.id] && b.done(s)).map(b => { s.badges[b.id] = 1; s.wallet += b.pay; return b; });
}
export function promoteYouth(s, id) {
  const p = s.youth.find(x => x.id === id);
  if (!p || s.squad.length >= D.SQUAD_MAX) return null;
  s.youth = s.youth.filter(x => x !== p); s.squad.push(Office.signOn(p, 3)); return p;
}
export function releaseYouth(s, id) { s.youth = s.youth.filter(x => x.id !== id); }

/* ---------- goals ---------- */

export const currentGoal = s => D.GOALS.find(g => !s.goalsDone.includes(g.id)) || null;
export const goalDone = s => { const g = currentGoal(s); return !!g && g.done(s, Ground); };
export function claimGoal(s) { if (!goalDone(s)) return 0; const r = currentGoal(s).reward; s.cash += r; s.goalsDone.push(currentGoal(s).id); return r; }

/* ---------- the to-do list ---------- */

/** Three small jobs. A new set comes as soon as you are paid for the last one. */
export function today(s) {
  if (!s.day) {
    const jobs = [...D.JOBS.keys()].filter(i => !D.JOBS[i].can || D.JOBS[i].can(s)), picks = shuffle(jobs).slice(0, 3);
    s.day = { picks, from: picks.map(i => D.JOBS[i].count(s)) };
  }
  // A job that has become impossible, such as building when everything is built, counts as done.
  const jobs = s.day.picks.map((i, n) => { const J = D.JOBS[i], got = Math.min(J.of, Math.max(0, J.count(s) - s.day.from[n])); return { text: J.text, of: J.of, got: J.can && !J.can(s) ? J.of : got }; });
  return { jobs, done: jobs.every(j => j.got >= j.of), pay: Math.round((D.DAY_PAY[s.tier] + townPays(s) * 3) / 10) * 10 };
}
export function claimDay(s) { const d = today(s); if (!d.done) return 0; s.day = null; s.stats.days++; s.wallet += d.pay; return d.pay; }

/* ---------- what you are close to ---------- */

/** The three things nearest to happening, each as a fraction done. This is what gets read after a match. */
export function closeTo(s) {
  const out = [], g = currentGoal(s), d = today(s);
  const cheap = Object.keys(D.BUILDINGS).filter(k => !upgradeBlock({ ...s, cash: Infinity }, k)).map(k => [k, upgradeCost(k, s.buildings[k], s)]).sort((a, b) => a[1] - b[1])[0];
  if (cheap) out.push({ kind: 'build', k: cheap[0], level: s.buildings[cheap[0]] + 1, left: cheap[1] - s.cash, at: s.cash / cheap[1] });
  const biz = Object.keys(D.BUSINESSES).filter(k => s.biz[k] < D.BIZ_MAX).map(k => [k, bizCost(s, k)]).sort((a, b) => a[1] - b[1])[0];
  if (biz) out.push({ kind: 'biz', k: biz[0], level: s.biz[biz[0]] + 1, left: biz[1] - s.wallet, at: s.wallet / biz[1] });
  for (const b of D.BADGES) if (b.near && !s.badges[b.id]) out.push({ kind: 'badge', name: b.name, text: b.text, at: b.near(s) });
  out.push({ kind: 'day', got: d.jobs.filter(j => j.got >= j.of).length, at: d.jobs.reduce((t, j) => t + j.got / j.of, 0) / 3 });
  if (g && goalDone(s)) out.push({ kind: 'goal', text: g.text, at: 1 });
  const want = s.market.filter(p => p.watch).sort((a, b) => a.price - b.price)[0];
  if (want) out.push({ kind: 'target', name: want.name, left: want.price - s.cash, at: s.cash / want.price });
  const p = [...s.squad].filter(p => p.ability < p.potential).sort((a, b) => b.ability % 1 - a.ability % 1)[0];
  if (p) out.push({ kind: 'player', name: p.name, to: Math.floor(p.ability) + 1, at: p.ability % 1 });
  return out.map(x => ({ ...x, at: Math.max(0, Math.min(1, x.at)) })).filter(x => x.at > 0.05).sort((a, b) => b.at - a.at).slice(0, 3);
}
