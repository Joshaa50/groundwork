// Game rules only: no DOM, no storage. Every function takes the state and, where time matters, `now`.
import * as D from './data.js';

let rng = Math.random;
export const setRng = f => { rng = f; };

const HOUR = 3600e3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const between = (a, b) => a + rng() * (b - a);
const int = (a, b) => Math.floor(between(a, b + 1));
const pick = a => a[Math.floor(rng() * a.length)];
const normal = (m, sd) => m + sd * Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- players ---------- */

export function makePlayer(s, pos, ability, age = int(19, 32), potential) {
  ability = clamp(ability, 8, 95);
  const room = age <= 18 ? between(12, 30) : age <= 22 ? between(4, 18) : age <= 26 ? between(0, 8) : between(0, 2);
  const pot = clamp(potential ?? ability + room, ability, 95);
  return { id: s.nextId++, name: `${pick(D.FIRST_NAMES)} ${pick(D.LAST_NAMES)}`, pos, age, ability, potential: pot,
    guess: between(-4, 4), fitness: 100, injured: 0, rest: false, goals: 0, apps: 0 };
}
export const value = p => {
  const youth = p.age <= 23 ? 1 + (p.potential - p.ability) * 0.035 : p.age >= 31 ? 0.55 : 1;
  return Math.round(40 * Math.pow(1.125, p.ability) * youth / 10) * 10;
};
export const wage = p => Math.round(3.6 * Math.pow(1.085, p.ability));
export const wageBill = s => s.squad.reduce((t, p) => t + wage(p), 0);
/** What the scouts reckon, not the truth: a six-point window around a slightly wrong guess. */
export function scouted(p) {
  if (p.age >= 27) return null;
  const mid = Math.max(p.ability + 1, p.potential + p.guess);
  return [Math.round(Math.max(p.ability, mid - 3)), Math.round(mid + 3)];
}
export const sharpness = p => 0.72 + 0.28 * Math.min(1, p.fitness / 85);
export const effective = (p, pos = p.pos) => p.ability * sharpness(p) * (pos === p.pos ? 1 : (pos === 'GK' || p.pos === 'GK') ? 0.3 : 0.8);

/* ---------- new game ---------- */

export function newGame({ name, colour, ground }, now) {
  const s = { v: 1, name, colour, ground, cash: 900, fans: 150, tier: 0, season: 1, round: 0, t: now, nextId: 1,
    buildings: Object.fromEntries(Object.entries(D.BUILDINGS).map(([k, b]) => [k, b.start])),
    building: [], crews: 1, till: { clubhouse: 0, shop: 0 }, formation: '4-4-2', approach: 'balanced',
    squad: [], market: [], youth: [], youthClock: 0, sinceMarket: 0, goal: 0, live: null, seasonEnd: null, form: [],
    lastGate: null, history: [], stats: { played: 0, won: 0, drawn: 0, lost: 0, signed: 0, topTier: 0, titles: [0, 0, 0], bestFinish: [99, 99, 99] } };
  ['GK', 'GK', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'FWD']
    .forEach(pos => s.squad.push(makePlayer(s, pos, normal(25, 3.5))));
  s.pools = D.TEAM_NAMES.map((names, t) => {
    const [lo, hi] = D.TIERS[t].strength;
    return shuffle([...names]).map((n, i) => ({ name: n, str: lo + (hi - lo) * i / (names.length - 1) + between(-1, 1) }));
  });
  refreshMarket(s);
  startSeason(s);
  return s;
}

function startSeason(s) {
  const teams = [{ name: s.name, me: true }, ...s.pools[s.tier].slice(0, 11)];
  s.table = teams.map(t => ({ name: t.name, me: !!t.me, str: t.str || 0, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  s.fixtures = fixtures(12);
  // The first match of a new club is at home, so the first gate money arrives straight away.
  if (s.season === 1 && s.fixtures[0].some(g => g[1] === 0)) s.fixtures = s.fixtures.map(r => r.map(([h, a]) => [a, h]));
  s.round = 0; s.form = [];
  s.squad.forEach(p => { p.goals = 0; p.apps = 0; });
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
export const standings = s => [...s.table].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name));
export const position = s => standings(s).findIndex(t => t.me) + 1;
export function nextFixture(s) {
  const g = s.fixtures[s.round]?.find(g => g.includes(0));
  if (!g) return null;
  const home = g[0] === 0;
  return { home, opp: s.table[home ? g[1] : g[0]] };
}

/* ---------- ground ---------- */

export const capacity = s => D.BUILDINGS.terrace.capacity[s.buildings.terrace] + D.BUILDINGS.stand.capacity[s.buildings.stand];
export const upgradeCost = (k, level) => Math.round(D.BUILDINGS[k].base * Math.pow(D.COST_GROWTH, level) / (D.BUILDINGS[k].start ? D.COST_GROWTH : 1) / 10) * 10;
export const hourly = (s, k) => D.BUILDINGS[k].hourly[s.buildings[k]];
export const tillCap = (s, k) => hourly(s, k) * D.INCOME_CAP_HOURS;
export const recoveryPerHour = s => 100 / D.FULL_RECOVERY_HOURS * (1 + 0.12 * s.buildings.training);

/** Why an upgrade can't start, or null if it can. */
export function upgradeBlock(s, k) {
  const level = s.buildings[k];
  if (s.building.some(b => b.k === k)) return 'Work is under way';
  if (level >= D.MAX_LEVEL) return 'Fully upgraded';
  if (k !== 'clubhouse' && level >= s.buildings.clubhouse + 1) return `Needs Clubhouse level ${level}`;
  if (s.building.length >= s.crews) return s.crews > 1 ? 'Both building crews are busy' : 'Your building crew is busy';
  if (s.cash < upgradeCost(k, level)) return `You need £${(upgradeCost(k, level) - Math.floor(s.cash)).toLocaleString('en-GB')} more`;
  return null;
}
export function startUpgrade(s, k, now) {
  if (upgradeBlock(s, k)) return false;
  const level = s.buildings[k], dur = D.BUILD_TIME[level + (D.BUILDINGS[k].start ? 0 : 1)];
  s.cash -= upgradeCost(k, level);
  s.building.push({ k, start: now, end: now + dur });
  return true;
}
export const buildTime = (k, level) => D.BUILD_TIME[level + (D.BUILDINGS[k].start ? 0 : 1)];
export function hireCrew(s) {
  if (s.crews > 1 || s.cash < D.SECOND_CREW_COST) return false;
  s.cash -= D.SECOND_CREW_COST; s.crews = 2; return true;
}
export function collect(s, k) { const v = Math.floor(s.till[k]); s.till[k] -= v; s.cash += v; return v; }

/** Bring the club up to date with the clock. Safe to call every second or after a week away. */
export function tick(s, now) {
  const finished = [];
  if (now < s.t) { const back = s.t - now; s.building.forEach(b => { b.start -= back; b.end -= back; }); s.t = now; } // phone clock moved back
  const earn = until => {
    const h = (until - s.t) / HOUR;
    if (h <= 0) return;
    for (const k of ['clubhouse', 'shop']) s.till[k] = Math.max(s.till[k], Math.min(tillCap(s, k), s.till[k] + hourly(s, k) * h));
    if (!s.live) s.squad.forEach(p => { p.fitness = Math.min(100, p.fitness + recoveryPerHour(s) * h); });
    s.t = until;
  };
  for (const b of [...s.building].sort((a, b) => a.end - b.end)) {
    if (b.end > now) break;
    earn(b.end);
    s.buildings[b.k]++;
    s.building = s.building.filter(x => x !== b);
    finished.push(b.k);
  }
  earn(now);
  return finished;
}

/* ---------- team selection ---------- */

export const available = s => s.squad.filter(p => !p.injured);
export function pickXI(s) {
  const f = D.FORMATIONS[s.formation], xi = [];
  const pool = new Set(available(s));
  for (const [pos, n] of [['GK', 1], ['DEF', f.DEF], ['MID', f.MID], ['FWD', f.FWD]]) {
    for (let i = 0; i < n; i++) {
      const best = [...pool].filter(p => p.pos === pos).sort((a, b) => a.rest - b.rest || effective(b) - effective(a))[0];
      if (best) { pool.delete(best); xi.push({ p: best, pos }); } else xi.push({ p: null, pos });
    }
  }
  for (const slot of xi) if (!slot.p) {
    const best = [...pool].sort((a, b) => a.rest - b.rest || effective(b, slot.pos) - effective(a, slot.pos))[0];
    if (best) { pool.delete(best); slot.p = best; }
  }
  return xi.filter(x => x.p);
}
export function ratings(s, xi = pickXI(s)) {
  const line = pos => { const a = xi.filter(x => x.pos === pos).map(x => effective(x.p, x.pos)); return a.length ? avg(a) : 5; };
  const f = D.FORMATIONS[s.formation], gk = line('GK'), def = line('DEF'), mid = line('MID'), fwd = line('FWD');
  const short = (11 - xi.length) * 4;
  return { att: 0.6 * fwd + 0.4 * mid + f.att - short, def: 0.25 * gk + 0.45 * def + 0.3 * mid + f.def - short, all: avg([gk, def, mid, fwd]) - short };
}

/* ---------- match ---------- */

const HOME_EDGE = 2.5;
/** Goals follow a Poisson process whose rate depends on the gap between attack and defence. */
export const goalRate = (att, def) => clamp(1.3 * Math.exp((att - def) / 21), 0.12, 6);

export function kickOff(s) {
  const f = nextFixture(s);
  if (!f || s.live || s.seasonEnd) return null;
  const xi = pickXI(s), r = ratings(s, xi);
  const edge = f.home ? HOME_EDGE + D.BUILDINGS.pitch.home[s.buildings.pitch] : 0;
  const day = normal(0, 2.2);
  s.live = { home: f.home, opp: f.opp.name, xi: xi.map(x => ({ id: x.p.id, pos: x.pos })), att: r.att + edge, def: r.def + edge,
    str: f.opp.str + (f.home ? 0 : HOME_EDGE) + day, min: 0, gf: 0, ga: 0, shots: [0, 0], tire: 0, events: [], gate: f.home ? gate(s) : null };
  return s.live;
}
function gate(s) {
  const form = s.form.slice(-5).reduce((t, r) => t + (r === 'W' ? 0.04 : r === 'L' ? -0.03 : 0), 0);
  const want = Math.round(s.fans * (0.92 + form) * between(0.88, 1.1)), cap = capacity(s), crowd = Math.min(want, cap);
  const seats = Math.min(crowd, D.BUILDINGS.stand.capacity[s.buildings.stand]), t = D.TIERS[s.tier];
  return { crowd, away: want - crowd, tickets: Math.round(crowd * t.ticket + seats * t.ticket * 0.3), bar: Math.round(crowd * D.BUILDINGS.clubhouse.spend[s.buildings.clubhouse]) };
}
const scorerWeight = { GK: 0.02, DEF: 0.6, MID: 1.6, FWD: 4 };
function chooseScorer(s) {
  const opts = s.live.xi.map(x => ({ p: s.squad.find(p => p.id === x.id), w: scorerWeight[x.pos] })).filter(o => o.p);
  let r = rng() * opts.reduce((t, o) => t + o.w * o.p.ability, 0);
  for (const o of opts) if ((r -= o.w * o.p.ability) <= 0) return o.p;
  return opts[0].p;
}
/** Play one minute; returns whatever happened in it. */
export function playMinute(s) {
  const m = s.live, a = D.APPROACHES[s.approach], out = [];
  if (m.min >= 90) return out;
  m.min++; m.tire += a.tire;
  const mine = goalRate(m.att + a.att, m.str) / 90, theirs = goalRate(m.str, m.def + a.def) / 90;
  // Each shot goes in about one time in nine, so shots happen nine times as often as goals.
  for (const [rate, side] of [[mine, 0], [theirs, 1]]) {
    if (rng() >= rate * 9) continue;
    m.shots[side]++;
    const goal = rng() < 1 / 9, who = side === 0 ? chooseScorer(s) : null;
    if (goal) { side ? m.ga++ : m.gf++; if (who) who.goals++; }
    if (goal || rng() < 0.45) out.push({ min: m.min, side, goal, who: who?.name, v: int(0, 99) });
  }
  m.events.push(...out);
  return out;
}

export function finishMatch(s) {
  const m = s.live;
  if (!m || m.min < 90) return null;
  const res = m.gf > m.ga ? 'W' : m.gf < m.ga ? 'L' : 'D', T = D.TIERS[s.tier];
  s.fixtures[s.round].forEach(([h, a]) => {
    const H = s.table[h], A = s.table[a];
    if (h === 0) post(H, A, m.gf, m.ga);
    else if (a === 0) post(H, A, m.ga, m.gf);
    else post(H, A, poisson(goalRate(H.str + HOME_EDGE, A.str)), poisson(goalRate(A.str, H.str + HOME_EDGE)));
  });
  // Money
  const wages = wageBill(s), money = { tickets: m.gate?.tickets || 0, bar: m.gate?.bar || 0, sponsor: T.sponsor, bonus: res === 'W' ? Math.round(T.sponsor * 0.8) : 0, wages: -wages };
  money.total = money.tickets + money.bar + money.sponsor + money.bonus + money.wages;
  s.cash += money.total;
  // Fans drift towards or away from the club; growth slows as the division's ceiling nears.
  const room = clamp(1 - s.fans / T.fanCap, 0, 1), before = s.fans;
  const swing = res === 'W' ? 0.055 * room : res === 'D' ? 0.012 * room : -0.013;
  s.fans = Math.max(80, Math.round(s.fans * (1 + swing) + (res === 'W' && room ? 1 : 0)));
  // Players
  const improved = [], hurt = [], played = new Set(m.xi.map(x => x.id));
  s.squad.forEach(p => { if (p.injured) p.injured--; });
  for (const p of s.squad) {
    const on = played.has(p.id), old = Math.floor(p.ability);
    const ageF = p.age <= 18 ? 1.8 : p.age <= 21 ? 1.5 : p.age <= 24 ? 1.1 : p.age <= 28 ? 0.6 : 0.15;
    if (p.ability < p.potential) p.ability = Math.min(p.potential, p.ability + 0.05 * (1 + 0.3 * s.buildings.training) * ageF * (on ? 1 : 0.35) * between(0.6, 1.4));
    if (Math.floor(p.ability) > old) improved.push(p.name);
    if (!on) continue;
    p.apps++;
    const tired = p.fitness < 45;
    p.fitness = Math.max(5, p.fitness - (25 - D.BUILDINGS.pitch.home[s.buildings.pitch] * (m.home ? 1 : 0)) * (m.tire / 90) * between(0.85, 1.15));
    if (rng() < (tired ? 0.035 : 0.01)) { p.injured = int(1, 5); hurt.push({ name: p.name, games: p.injured }); }
  }
  // Academy and market
  let youth = null;
  if (s.buildings.academy && ++s.youthClock >= 9 - Math.floor(s.buildings.academy / 2)) {
    s.youthClock = 0;
    const L = s.buildings.academy;
    if (s.youth.length < 5) {
      const ab = normal(14 + 4 * L, 3);
      youth = makePlayer(s, pick(['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD']), ab, int(16, 17), normal(34 + 5 * L, 7));
      s.youth.push(youth);
    }
  }
  if (++s.sinceMarket >= D.MATCHES_PER_MARKET) refreshMarket(s);
  s.form.push(res); s.stats.played++; s.stats[{ W: 'won', D: 'drawn', L: 'lost' }[res]]++;
  s.lastGate = m.gate || s.lastGate;
  s.round++; s.live = null;
  if (s.round >= s.fixtures.length) endSeason(s);
  return { res, gf: m.gf, ga: m.ga, opp: m.opp, home: m.home, gate: m.gate, money, fans: s.fans - before, improved, hurt, youth: youth?.name, events: m.events };
}
function post(H, A, hg, ag) {
  H.p++; A.p++; H.gf += hg; H.ga += ag; A.gf += ag; A.ga += hg;
  if (hg > ag) { H.w++; A.l++; H.pts += 3; } else if (hg < ag) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; }
}

/* ---------- season end ---------- */

function endSeason(s) {
  const order = standings(s), pos = order.findIndex(t => t.me) + 1, T = D.TIERS[s.tier], from = s.tier;
  const prize = Math.round(T.prize * (1 - (pos - 1) / 13) / 50) * 50;
  s.cash += prize;
  s.stats.bestFinish[from] = Math.min(s.stats.bestFinish[from], pos);
  if (pos === 1) s.stats.titles[from]++;
  const top = [...s.squad].sort((a, b) => b.goals - a.goals)[0];
  const move = pos <= 2 && from < D.TIERS.length - 1 ? 1 : pos >= 11 && from > 0 ? -1 : 0;
  s.history.push({ season: s.season, tier: from, pos, pts: order[pos - 1].pts });
  s.seasonEnd = { season: s.season, tier: from, pos, prize, move, scorer: top ? { name: top.name, goals: top.goals } : null, retired: [] };
}
/** Called when the chairman has read the season review. */
export function newSeason(s) {
  const e = s.seasonEnd;
  if (!e) return;
  const pool = s.pools[e.tier];
  pool.forEach(t => { const row = s.table.find(r => r.name === t.name); t.last = row ? row.pts : 0; });
  if (e.move) {
    // Swap one club so each division keeps its size: someone makes way for you.
    const next = s.pools[e.tier + e.move];
    if (next.length > 11) next.sort((a, b) => e.move > 0 ? b.str - a.str : a.str - b.str);
    const swap = next.length > 11 ? next.pop() : null;
    if (swap) { const [lo, hi] = D.TIERS[e.tier].strength; swap.str = clamp(swap.str, lo, hi); pool.push(swap); }
    s.tier += e.move;
    s.stats.topTier = Math.max(s.stats.topTier, s.tier);
    s.fans = Math.round(s.fans * (e.move > 0 ? 1.3 : 0.85));
  }
  s.pools.forEach((p, t) => { const [lo, hi] = D.TIERS[t].strength; p.forEach(x => { x.str = clamp(x.str + normal(0, 2), lo, hi); }); });
  const leaving = [];
  s.squad.forEach(p => {
    p.age++; p.injured = 0; p.fitness = 100;
    if (p.age >= 31) p.ability = Math.max(8, p.ability - between(0.5, 1 + (p.age - 30) * 0.5));
    if (p.age >= 35 && rng() < 0.45) leaving.push(p);
  });
  s.squad = s.squad.filter(p => !leaving.includes(p));
  while (s.squad.length < SQUAD_FLOOR) s.squad.push(makePlayer(s, neededPos(s), normal(D.TIERS[s.tier].market - 5, 3), int(17, 20)));
  s.season++; s.seasonEnd = null;
  refreshMarket(s); startSeason(s);
  return leaving.map(p => p.name);
}
const SQUAD_FLOOR = D.SQUAD_MIN;
function neededPos(s) {
  const n = pos => s.squad.filter(p => p.pos === pos).length;
  return n('GK') < 1 ? 'GK' : n('DEF') < 5 ? 'DEF' : n('MID') < 4 ? 'MID' : 'FWD';
}

/* ---------- transfers ---------- */

export function refreshMarket(s) {
  s.sinceMarket = 0;
  const base = D.TIERS[s.tier].market;
  s.market = shuffle(['GK', 'DEF', 'DEF', 'MID', 'MID', 'FWD', 'FWD']).map(pos => {
    const p = makePlayer(s, pos, clamp(normal(base, 6), base - 12, base + 10), int(18, 33));
    p.price = Math.round(value(p) * between(0.9, 1.45) / 10) * 10;
    return p;
  });
}
export function buyBlock(s, p) {
  if (s.squad.length >= D.SQUAD_MAX) return 'Squad is full';
  if ((p.price || 0) > s.cash) return `You need £${(p.price - Math.floor(s.cash)).toLocaleString('en-GB')} more`;
  return null;
}
export function buy(s, id) {
  const p = s.market.find(x => x.id === id);
  if (!p || buyBlock(s, p)) return null;
  s.cash -= p.price; delete p.price;
  s.market = s.market.filter(x => x !== p); s.squad.push(p); s.stats.signed++;
  return p;
}
export const salePrice = p => Math.round(value(p) * 0.75 * (p.injured ? 0.7 : 1) / 10) * 10;
export function sell(s, id) {
  const p = s.squad.find(x => x.id === id);
  if (!p || s.squad.length <= D.SQUAD_MIN || s.live) return null;
  s.squad = s.squad.filter(x => x !== p); s.cash += salePrice(p);
  return p;
}
export function promoteYouth(s, id) {
  const p = s.youth.find(x => x.id === id);
  if (!p || s.squad.length >= D.SQUAD_MAX) return null;
  s.youth = s.youth.filter(x => x !== p); s.squad.push(p); return p;
}
export function releaseYouth(s, id) { s.youth = s.youth.filter(x => x.id !== id); }

/* ---------- goals ---------- */

export const currentGoal = s => D.GOALS[s.goal] || null;
export const goalDone = s => { const g = currentGoal(s); return !!g && g.done(s, { capacity }); };
export function claimGoal(s) { if (!goalDone(s)) return 0; const r = currentGoal(s).reward; s.cash += r; s.goal++; return r; }
