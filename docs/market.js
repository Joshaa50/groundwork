// Scouting, buying, selling and loans. Rules only, like engine.js, which re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';
import { gained } from './training.js';
import { scoutChance, gemLift } from './staff.js';

const tens = v => Math.round(v / 10) * 10;
const gbp = n => '£' + Math.floor(n).toLocaleString('en-GB');
const clubName = (s, up = 0) => { const t = E.clamp(s.tier + up, 0, D.TIERS.length - 1); return E.pick(s.pools[t].filter(x => x.name !== s.name)).name; };

/** Fills in whatever a save from before this part of the game doesn't have. */
export function upgradeMarket(s) {
  let fill = false;
  s.scouts ??= 0; s.brief ??= 'ANY'; s.report ??= null; s.offers ??= []; s.deals ??= []; s.deadline ??= false;
  s.stats.spent ??= 0; s.stats.sold ??= 0; s.stats.flips ??= 0;
  if (!s.reports) { s.reports = 1; for (const p of [...s.market, ...(s.report?.players || [])]) if (p.know !== undefined) p.know *= 2; if (s.pools && s.table) fill = true; } // reports used to have two parts, not four
  // Players already on the list were fully visible, so they stay that way.
  for (const p of s.market) if (p.min === undefined) Object.assign(p, { know: D.FULL_REPORT, off: 0, club: clubName(s), min: tens(p.price * 0.88), patience: p.firm ? 1 : D.PATIENCE });
  if (fill) fillMarket(s);
}

/* ---------- skills ---------- */

const made = new Map();
/** How far each skill sits from the player's ability. Worked out from who they are, so it never changes and needs no saving. */
function shape(p) {
  const key = p.id + p.name + p.pos; if (made.has(key)) return made.get(key);
  let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const roll = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const W = D.SKILLS[p.pos], names = Object.keys(W), sum = names.reduce((t, k) => t + W[k], 0), out = {};
  for (const k of names) out[k] = (roll() + roll() - 1) * 14 - (W[k] < 1 ? 9 : 0);
  const mean = names.reduce((t, k) => t + out[k] * W[k], 0) / sum; // the weighted average of the skills is the ability
  for (const k of names) out[k] -= mean;
  if (made.size > 400) made.clear();
  made.set(key, out); return out;
}
/** A skill from 1 to 99. Skills that don't belong to the position come out low. */
export const skill = (p, k) => E.clamp(p.ability + (shape(p)[k] ?? -12) + gained(p, k), 1, 99);
/** How much of a match's tiredness this player feels. */
export const legs = p => (p.trait === 'engine' ? 0.6 : 1) * E.clamp(1 - (shape(p).Stamina ?? 0) / 100, 0.85, 1.15) * (1 - gained(p, 'Stamina') / 100);

/* ---------- what you know about a player ---------- */

const around = (v, off, w) => { const lo = Math.max(1, Math.floor(v + off * w - w)); return [lo, Math.max(lo, Math.min(99, Math.floor(v + off * w + w)))]; };
/** Everything a scout can tell you, as ranges. The truth is always inside, and each part of the report narrows it. */
export function look(p, sharp = 0) {
  const know = p.know ?? D.FULL_REPORT, off = p.off ?? 0, ab = around(p.ability, off, D.FOG[know]), names = Object.keys(D.SKILLS[p.pos]);
  // The first part covers the three skills that matter most in the position.
  const skills = names.map((k, i) => { const w = D.SKILL_FOG[know]; return { name: k, range: w === null || (know === 1 && i > 2) ? null : around(skill(p, k), i % 2 ? -off : off, w) }; });
  let pot = null;
  if (p.know === undefined) pot = E.scouted(p, sharp);
  else if (p.age < 27) { const mid = Math.max(p.ability + 1, p.potential + p.guess * (1 - know * 0.2)), w = D.POT_FOG[know]; pot = [Math.round(Math.max(ab[0], mid - w)), Math.round(Math.max(ab[1], mid + w))]; }
  const cost = p.min && !p.loan && !p.free && know >= 3 ? know > 3 ? [p.min, p.min] : [tens(p.min * 0.93), tens(p.min * 1.07)] : null;
  return { ab, pot, skills, cost, trait: know > 1, sure: know >= D.FULL_REPORT, know };
}
export const reckon = p => { const [a, b] = look(p).ab; return (a + b) / 2; };
/** The player they would push out of your eleven, and whether they would: 'yes', 'maybe' or null. */
export function compare(s, p) {
  const xi = E.pickXI({ ...s, squad: s.squad.map(q => ({ ...q, form: 0, morale: 50, fitness: 100, rest: false })) }).filter(x => x.pos === p.pos).map(x => x.p);
  const them = xi.sort((a, b) => a.ability - b.ability)[0], [lo, hi] = look(p).ab;
  return { them, better: !them || lo > them.ability ? 'yes' : (lo + hi) / 2 > them.ability ? 'maybe' : null };
}
const fog = (p, know) => Object.assign(p, { know, off: E.between(-0.85, 0.85) });
/** Once they are yours there is nothing left to guess, and nothing left to haggle over. */
function settle(p) { for (const k of ['price', 'min', 'patience', 'firm', 'club', 'know', 'off', 'wanted', 'watch', 'loan', 'said', 'free']) delete p[k]; return p; }

export const team = s => D.SCOUTS[s.scouts];
const known = s => [...s.market, ...(s.report?.players || [])];
export const scouting = s => known(s).filter(p => p.watch && p.know < D.FULL_REPORT);
/** Why a player can't be scouted, or null. */
export function scoutBlock(s, p) {
  if (p.watch) return null;
  if (p.know < D.FULL_REPORT && scouting(s).length >= team(s).slots) return `Your scouts can only follow ${team(s).slots} players at once`;
  return s.market.filter(x => x.watch).length >= D.SHORTLIST ? `You can only keep ${D.SHORTLIST} players on your shortlist` : null;
}
/** Starts a report and keeps the player on your shortlist, or stops both. */
export function watch(s, id) {
  const p = known(s).find(x => x.id === id);
  if (!p || scoutBlock(s, p)) return false;
  p.watch = !p.watch; return true;
}
export function hireScouts(s) {
  const n = D.SCOUTS[s.scouts + 1];
  if (!n || s.cash < n.cost) return null;
  s.cash -= n.cost; s.scouts++; return n;
}

/* ---------- the market ---------- */

const ANYONE = ['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD'];
export function refreshMarket(s, deadline = false) {
  s.sinceMarket = 0; s.deadline = deadline;
  const base = D.TIERS[s.tier].market;
  s.market = s.market.filter(p => p.watch || (!deadline && !p.wanted && Math.abs(E.reckon(p) - base) < 16 && E.between(0, 1) < 0.5));
  s.market.forEach(p => { if (p.watch && !p.wanted && !p.loan && !p.free && E.between(0, 1) < 0.25) p.wanted = clubName(s); });
  fillMarket(s, deadline);
}
/** Tops the list up to its full length. */
function fillMarket(s, deadline = false) {
  const base = D.TIERS[s.tier].market, count = (list, f) => list.filter(f).length;
  const kind = p => !p.loan && !p.free, eye = () => E.between(0, 1) < team(s).eye ? 1 + (E.between(0, 1) < team(s).eye / 2 ? 1 : 0) : 0;
  const add = p => s.market.push(p), pool = [...s.market];
  for (const pos of ['GK', 'DEF', 'MID', 'FWD']) for (let i = count(pool, p => kind(p) && p.pos === pos && !p.watch); i < D.MARKET[pos] + (deadline ? 2 : 0); i++) {
    // Mostly your level, with a few stars to save up for and a few to take a chance on.
    const r = E.between(0, 1), level = r < 0.12 ? E.between(6, 13) : r < 0.4 ? E.between(-13, -5) : E.clamp(E.normal(-1, 5), -11, 8);
    const p = E.makePlayer(s, pos, base + level, E.int(17, 33));
    p.price = tens(E.value(p) * E.between(0.95, 1.45) * (deadline ? D.DEADLINE_CUT : 1));
    p.min = tens(p.price * E.between(0.78, 0.96) * (1 - 0.01 * s.home)); p.patience = D.PATIENCE; p.club = clubName(s, level > 5 ? 1 : level < -5 ? -1 : E.int(-1, 1));
    if (E.between(0, 1) < 0.2) { p.wanted = clubName(s); if (p.wanted === p.club) delete p.wanted; }
    add(fog(p, eye()));
  }
  // Out of contract: cheap, but nobody has a good word or a bad one about them.
  for (let i = count(pool, p => p.free && !p.watch); i < D.MARKET.free; i++) {
    const p = E.makePlayer(s, E.pick(ANYONE), base + E.between(-10, 3), E.int(22, 34));
    p.free = true; p.club = null; p.price = p.min = Math.max(20, tens(E.value(p) * D.FREE_FEE)); p.patience = 0;
    add(fog(p, 0));
  }
  const left = Math.max(0.3, 1 - s.round / 22);
  for (let i = count(pool, p => p.loan && !p.watch); i < D.MARKET.loans; i++) {
    const p = E.makePlayer(s, E.pick(ANYONE), base + E.between(1, 9), E.int(18, 23));
    p.loan = true; p.club = clubName(s, 1); p.price = p.min = Math.max(20, tens(E.value(p) * D.LOAN_FEE * left)); p.patience = 0;
    add(fog(p, 1));
  }
}
export const borrowed = s => s.squad.filter(p => p.borrowed).length;
export function buyBlock(s, p) {
  if (s.squad.length >= D.SQUAD_MAX) return 'Squad is full';
  if (p.loan && borrowed(s) >= D.LOANS_MAX) return `You can only borrow ${D.LOANS_MAX} players at a time`;
  if ((p.price || 0) > s.cash) return `You need ${gbp(p.price - Math.floor(s.cash))} more`;
  return null;
}
const log = (s, d) => { s.deals.unshift({ season: s.season, ...d }); s.deals.length = Math.min(s.deals.length, 30); };
/** Pay the asking price. */
export function buy(s, id) {
  const p = s.market.find(x => x.id === id);
  if (!p || s.live || buyBlock(s, p)) return null;
  const { price, club, loan, free } = p;
  s.cash -= price; s.stats.signed++; s.stats.spent += price;
  log(s, { in: true, loan: !!loan, free: !!free, name: p.name, pos: p.pos, club, fee: price });
  s.market = s.market.filter(x => x !== p); s.squad.push(settle(p));
  if (loan) p.borrowed = club; else { p.paid = price; E.signOn(p, E.usualYears(p) + (s.seasonEnd ? 1 : 0)); }
  if (free) p.tied = s.season; // no signing for next to nothing and selling the same day
  return p;
}
/** What a promise of future money is worth to the seller. Nobody pays for a slice of a 30-year-old. */
export const sellOnCounts = p => !p.loan && !p.free && p.age < 27;
/** Make an offer. They know their lowest price and you don't. Returns 'yes', 'no' or 'gone', and leaves what they said on the player. */
export function bid(s, id, amount, sellOn = false) {
  const p = s.market.find(x => x.id === id);
  if (!p || p.loan || p.free || s.live || p.patience < 1 || !(amount > 0) || buyBlock(s, { price: amount })) return null;
  sellOn = sellOn && sellOnCounts(p);
  const close = amount * (sellOn ? D.SELL_ON_WORTH : 1) / p.min;
  if (close >= 1) {
    const club = p.club; p.price = amount;
    if (!buy(s, id)) return null;
    if (sellOn) p.owed = club;
    return 'yes';
  }
  p.patience -= close < 0.7 ? 2 : 1;
  if (p.patience < 1) { s.market = s.market.filter(x => x !== p); return 'gone'; }
  // They come down a little each time, faster if the offer was a serious one.
  p.price = Math.max(p.min, tens(p.price - (p.price - p.min) * (close > 0.9 ? 0.5 : close > 0.7 ? 0.25 : 0)));
  p.said = close > 0.93 ? 'near' : close > 0.82 ? 'short' : close > 0.7 ? 'far' : 'insult';
  return 'no';
}

/* ---------- selling ---------- */

export const canSpare = s => s.squad.filter(p => !p.away).length > D.SQUAD_MIN;
export function sellBlock(s, p) {
  if (p.borrowed) return `On loan from ${p.borrowed}`;
  if (p.away) return `On loan at ${p.away.club}`;
  if (p.tied === s.season) return 'Signed on a free, so they can only be sold from next season';
  return canSpare(s) ? null : `You need at least ${D.SQUAD_MIN} players`;
}
/** What reaches the bank after a promised share goes to the last club. */
export const keeps = (p, fee) => tens(fee * (p.owed ? 1 - D.SELL_ON : 1));
/** A contract about to end takes a lot off the price, as they could soon leave for nothing. */
export const worth = p => tens(E.value(p) * (p.injured ? 0.7 : 1) * (p.years <= 1 ? D.LAST_YEAR : 1));
export const salePrice = p => tens(worth(p) * D.QUICK_SALE);
function part(s, p, fee, club) {
  const got = keeps(p, fee);
  s.squad = s.squad.filter(x => x !== p); s.offers = s.offers.filter(o => o.pid !== p.id);
  s.cash += got; s.stats.sold += got; if (p.paid && got >= p.paid * 2) s.stats.flips++;
  log(s, { in: false, name: p.name, pos: p.pos, club, fee: got, paid: p.paid ?? null });
  E.remember(s, p);
  return p;
}
/** The bank finds a buyer in a hurry. */
export const bankSale = (s, p) => { const fee = tens(worth(p) * 0.8); part(s, p, fee, 'another club'); return keeps(p, fee); };
/** Straight away, to whoever will have them, for less than they are worth. */
export function sell(s, id) {
  const p = s.squad.find(x => x.id === id);
  return !p || s.live || sellBlock(s, p) ? null : part(s, p, salePrice(p), null);
}
export function listPlayer(s, id) {
  const p = s.squad.find(x => x.id === id);
  if (!p || p.borrowed || p.away || p.tied === s.season) return false;
  p.listed = !p.listed; return true;
}
function offerFor(s, p, lo, hi, asked) {
  const fee = tens(worth(p) * E.between(lo, hi));
  return { id: s.nextId++, pid: p.id, club: clubName(s, E.int(0, 1)), fee, max: tens(fee * E.between(1.1, 1.3)), left: 5, asked, pushed: false };
}
const offerOf = (s, id) => { const o = s.offers.find(x => x.id === id), p = o && s.squad.find(x => x.id === o.pid); return p ? { o, p } : null; };
export function acceptOffer(s, id) {
  const x = offerOf(s, id);
  return !x || s.live || sellBlock(s, x.p) ? null : part(s, x.p, x.o.fee, x.o.club);
}
/** Once per offer: 'yes' and the fee goes up, 'no' and it stands, or 'gone'. */
export function pushOffer(s, id) {
  const x = offerOf(s, id); if (!x || x.o.pushed) return null;
  const r = E.between(0, 1); x.o.pushed = true;
  if (r < 0.55) { x.o.fee = x.o.max; return 'yes'; }
  if (r < 0.85) return 'no';
  s.offers = s.offers.filter(o => o !== x.o); return 'gone';
}
/** Turning down a move the player didn't ask for sometimes goes down badly. Returns true if it did. */
export function rejectOffer(s, id) {
  const x = offerOf(s, id); if (!x) return false;
  s.offers = s.offers.filter(o => o !== x.o);
  if (x.o.asked || E.between(0, 1) > 0.35) return false;
  x.p.morale = Math.max(0, x.p.morale - 25); return true;
}

/* ---------- loaning youngsters out ---------- */

export function lendBlock(s, p) {
  if (p.age > 21) return 'Only players of 21 and under can go on loan';
  if (p.injured) return 'Injured';
  return sellBlock(s, { ...p, tied: null });
}
export function lend(s, id) {
  const p = s.squad.find(x => x.id === id);
  if (!p || s.live || lendBlock(s, p)) return null;
  p.away = { club: clubName(s, -1), left: D.LOAN_OUT, from: Math.floor(p.ability) }; p.listed = false;
  s.offers = s.offers.filter(o => o.pid !== p.id);
  return p;
}

/* ---------- what happens while you play ---------- */

/** Runs after every match. Returns lines of plain text for the full-time screen. */
export function afterMatch(s, league) {
  const say = [], chance = v => E.between(0, 1) < v;
  for (const p of scouting(s)) { p.know = Math.min(D.FULL_REPORT, p.know + team(s).parts + chance(scoutChance(s))); if (p.know === D.FULL_REPORT) say.push(`Your scout has a full report on ${p.name}.`); }
  for (const p of s.market.filter(p => p.wanted && chance(0.13))) {
    s.market = s.market.filter(x => x !== p);
    const row = s.table.find(t => t.name === p.wanted); if (row) row.str = Math.min(95, row.str + 0.1);
    if (p.watch) say.push(`${p.name}, who you were watching, has signed for ${p.wanted}.`);
  }
  s.offers.forEach(o => o.left--);
  s.offers = s.offers.filter(o => o.left > 0 && s.squad.some(p => p.id === o.pid));
  const open = p => !p.borrowed && !p.away && p.tied !== s.season && !s.offers.some(o => o.pid === p.id);
  for (const p of s.squad.filter(p => p.listed && open(p))) if (s.offers.length < 5 && chance(s.deadline ? 0.8 : 0.3)) {
    const o = offerFor(s, p, 0.75, 1.12, true); s.offers.push(o); say.push(`${o.club} have bid ${gbp(o.fee)} for ${p.name}.`);
  }
  const stars = s.squad.filter(p => open(p) && !p.listed).sort((a, b) => b.ability - a.ability).slice(0, 6);
  if (stars.length && s.offers.length < 5 && canSpare(s) && s.stats.played > 5 && chance(0.045)) {
    const p = E.pick(stars), o = offerFor(s, p, 1.15, 1.6, false); s.offers.push(o); say.push(`${o.club} want ${p.name} and have bid ${gbp(o.fee)}.`);
  }
  for (const p of s.squad) if (p.away && --p.away.left <= 0) say.push(home(p));
  s.sinceMarket++;
  if (league && s.round === D.DEADLINE_ROUND) { refreshMarket(s, true); say.push('It is transfer deadline day. Prices are down until your next match.'); }
  else if (s.deadline || s.sinceMarket >= D.MATCHES_PER_MARKET) refreshMarket(s);
  return say;
}
function home(p) {
  const up = Math.floor(p.ability) - p.away.from, club = p.away.club; delete p.away;
  return `${p.name} is back from ${club}${up > 0 ? `, ${up} better than before` : ''}.`;
}
/** Before a new season: borrowed players go back and yours come home. */
export function endLoans(s) {
  s.squad = s.squad.filter(p => !p.borrowed);
  s.squad.forEach(p => { if (p.away) home(p); });
  s.offers = []; s.market = s.market.filter(p => !p.loan);
}

/* ---------- scouting trips ---------- */

export const tripCost = (s, k) => Math.max(30, tens(40 * Math.pow(1.125, D.TIERS[s.tier].market) * D.TRIPS[k].cost * (s.tier ? 0.6 : 0.36) * (1 - 0.07 * s.car)));
export function tripBlock(s, k) {
  if (s.trip) return 'Your scout is already away';
  if (s.report) return 'Read the last report first';
  return s.cash < tripCost(s, k) ? `You need ${gbp(tripCost(s, k) - Math.floor(s.cash))} more` : null;
}
export function startTrip(s, k) {
  if (tripBlock(s, k)) return false;
  s.cash -= tripCost(s, k); s.trip = { k, pos: s.brief, left: D.TRIPS[k].matches, of: D.TRIPS[k].matches }; s.stats.trips++;
  return true;
}
/** The scout comes back with a few names and you can take one. A gem is not pointed out: the numbers are the clue. */
export function finishTrip(s) {
  const { k, pos: want } = s.trip, T = D.TRIPS[k], base = D.TIERS[s.tier].market; s.trip = null;
  if (E.between(0, 1) < T.miss) return { k, player: null };
  const gemAt = E.between(0, 1) < T.gem * (1 + 0.2 * s.scouts) * gemLift(s) ? E.int(0, team(s).finds - 1) : -1;
  const players = Array.from({ length: team(s).finds }, (_, i) => {
    const pos = want && want !== 'ANY' ? want : E.pick(['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD']);
    const p = i === gemAt ? E.makePlayer(s, pos, E.normal(base - 4, 3), E.int(16, 19), base + E.between(18, 32))
      : k === 'abroad' ? E.makePlayer(s, pos, E.normal(base - 6, 4), E.int(17, 21), base + E.between(2, 12))
      : E.makePlayer(s, pos, E.normal(base + (k === 'coast' ? 0 : -6), 4), E.int(18, 29));
    p.found = true; if (i === gemAt) { p.gem = true; p.trait ??= 'prodigy'; }
    return fog(p, s.scouts >= 3 ? 3 : 2);
  });
  s.report = { k, players };
  return { k, report: true };
}
export function takeFind(s, id) {
  const p = s.report?.players.find(x => x.id === id);
  if (!p || s.squad.length >= D.SQUAD_MAX) return null;
  s.report = null; s.squad.push(E.signOn(settle(p), 3)); if (p.gem) s.stats.gems++;
  p.paid = 0; log(s, { in: true, name: p.name, pos: p.pos, club: null, fee: 0 });
  return p;
}
export function dropReport(s) { s.report = null; }
