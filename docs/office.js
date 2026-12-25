// The boardroom: the manager, contracts, the bank, season tickets, the play-offs and discipline.
// Rules only: no DOM, no storage. engine.js re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';
import { cheer } from './condition.js';
import { freshHands, level } from './staff.js';
import { askingMore, dealDone } from './people.js';

const TOP = D.TIERS.length - 1;
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const par = s => D.TIERS[s.tier].market;

export function upgradeOffice(s) {
  s.stats.hired ??= 0; s.stats.renewed ??= 0; s.stats.playoffs ??= 0;
  s.bosses ??= []; s.jobs ??= []; s.sinceJobs ??= 0; s.playoff ??= null; s.loan ??= null; s.bank ??= 0; s.passes ??= null; s.passDue ??= false;
  s.leave ??= !s.table;   // a new club leaves the plan to the manager. An older one carries on as it was
  // Whoever was in the dugout all along: ordinary for the division, so nothing about the team changes.
  if (s.boss === undefined) s.boss = makeBoss(s, par(s), 2);
  for (const p of s.squad) if (!p.borrowed && p.years === undefined) signOn(p, 2 + p.id % 3);
  for (const p of s.squad) { p.cards ??= 0; p.banned ??= 0; }
  if (!s.jobs.length) freshJobs(s);
}

/* ---------- the manager ---------- */

function makeBoss(s, skill, years = 0) {
  const b = { id: s.nextId++, name: `${E.pick(D.FIRST_NAMES)} ${E.pick(D.LAST_NAMES)}`, age: E.int(36, 63), skill: E.clamp(skill, 10, 99), nature: E.pick(Object.keys(D.NATURES)),
    formation: E.pick(Object.keys(D.FORMATIONS)), lean: E.pick(Object.keys(D.APPROACHES)), years, games: 0, won: 0, drawn: 0, lost: 0, honours: 0, from: s.season };
  b.pay = bossFair(b); return b;
}
export const bossFair = b => Math.max(2, Math.round(E.fairWage({ ability: b.skill }) * D.BOSS_WAGE));
/** What a manager is worth to this team in strength, from their skill against what is usual in the division. With nobody in charge an assistant fills in, who is always worse than any manager. */
export const bossWorth = (s, b = s.boss) => b ? E.clamp((b.skill - par(s)) / D.BOSS_STEP, -D.BOSS_MOST, D.BOSS_MOST) : -D.BOSS_NONE;
export const bossLift = s => s.noBoss ? 0 : bossWorth(s) + (s.boss && s.formation === s.boss.formation ? D.BOSS_OWN : 0);
export const bossIs = (s, nature) => s.boss?.nature === nature;
export const bossPay = s => s.boss ? s.boss.pay : 0;
/** What it costs to end a manager's contract early: half of what is left on it. */
export const payoff = s => s.boss ? Math.round(s.boss.pay * (22 * s.boss.years - Math.min(22, s.round)) * 0.5) : 0;
export function freshJobs(s) {
  s.sinceJobs = 0; freshHands(s);
  s.jobs = Array.from({ length: D.CANDIDATES }, () => ({ ...makeBoss(s, par(s) + E.clamp(E.normal(-1, 5.5), -10, 12)) })).sort((a, b) => b.skill - a.skill);
}
export const findJob = (s, id) => s.jobs.find(b => b.id === +id);
/** What the last ten results say about them: how they are doing against where the papers put the team. */
export function verdict(s) {
  if (!s.boss) return null;
  const last = s.boss.games ? s.form.slice(-Math.min(10, s.boss.games)) : [], pts = last.reduce((t, r) => t + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0), pos = E.position(s), up = s.tipped - pos;
  if (last.length < 5) return { mood: 0, text: 'Too early to judge them.' };
  const v = pts / last.length - 1.35 + up * 0.12;
  return v > 0.7 ? { mood: 2, text: 'The fans sing their name.' } : v > 0.1 ? { mood: 1, text: 'The fans are happy with them.' } : v > -0.5 ? { mood: 0, text: 'The fans are split.' } : v > -1 ? { mood: -1, text: 'The fans are losing patience.' } : { mood: -2, text: 'The fans want them out.' };
}
function goodbye(s, why) {
  const b = s.boss; if (!b) return null;
  s.bosses.unshift({ name: b.name, age: b.age, games: b.games, won: b.won, drawn: b.drawn, lost: b.lost, honours: b.honours, from: b.from, to: s.season, why }); s.bosses.length = Math.min(s.bosses.length, 12);
  s.boss = null; return b;
}
/** Ends the manager's contract. The dressing room and the terraces judge you on how they were doing. */
export function sackBoss(s) {
  const cost = payoff(s); if (!s.boss || s.live || s.cash < cost) return null;
  const v = verdict(s).mood, b = goodbye(s, 'Sacked'); s.cash -= cost; cheer(s, v < 0 ? 5 : -4 * v - 2);
  s.fans = Math.max(80, Math.round(s.fans * (1 - 0.01 * v))); planAhead(s); return b;
}
/** A manager goes to another club, which pays for the contract. */
export function loseBoss(s, why = 'Left for a bigger club') { const b = goodbye(s, why); planAhead(s); return b; }
export const compensation = s => s.boss ? Math.round(s.boss.pay * 40) : 0;
function appoint(s, b) { s.boss = b; s.jobs = s.jobs.filter(x => x.id !== b.id); s.stats.hired++; cheer(s, 4); planAhead(s); }

/** Leaves the plan to the manager: the best answer to how the other side play, or as near as they can get to it. */
export function planAhead(s) {
  if (!s.leave || s.seasonEnd || !s.table) return;
  const f = E.nextFixture(s); if (!f) return;
  const P = D.PLAYS[E.playOf(f.opp.name)], best = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0], sharp = s.boss && (s.boss.nature === 'tactic' || bossWorth(s) >= 0 || level(s, 'assistant') >= 0.55);
  s.approach = sharp ? best(P.approach) : s.boss?.lean || 'balanced';
  s.formation = s.boss ? best(Object.fromEntries(Object.entries(P.formation).map(([k, v]) => [k, v + (k === s.boss.formation ? D.BOSS_OWN + 0.01 : 0)]))) : '4-4-2';
}
/** What the manager would tell you over a coffee: the position they want strengthened, and how the squad looks to them. */
export function bossSays(s) {
  const weak = E.weakLine(s), fit = s.squad.filter(p => !p.away), xi = E.pickXI(s).map(x => x.p), rest = fit.filter(p => !xi.includes(p)).sort((a, b) => b.ability - a.ability).slice(0, 7);
  const mean = a => a.length ? a.reduce((t, p) => t + p, 0) / a.length : 0, us = mean(xi.map(p => p.ability)), gap = us - mean(rest.map(p => p.ability)), age = mean(xi.map(p => p.age)), them = mean(s.table.filter(t => !t.me).map(t => t.str));
  return { want: weak.pos, us, them, age, gap, rows: [
    ['Rating', us > them + 3 ? 'Too good for this league' : us > them - 1.5 ? 'We can compete' : 'We need better players', us > them - 1.5 ? 'good' : 'bad'],
    ['Age', age < 22 ? 'Very young. They will tire of losing' : age < 28.5 ? 'A good mix' : 'Getting old. Look for replacements', age < 22 || age >= 28.5 ? 'bad' : 'good'],
    ['Depth', rest.length < 5 ? 'The bench is nearly empty' : gap < 5 ? 'Strong reserves' : gap < 9 ? 'Enough cover' : 'A big drop after the first eleven', rest.length < 5 || gap >= 9 ? 'bad' : 'good'],
  ] };
}

/* ---------- contracts and wage talks ---------- */

/** `years` counts the season being played, so 1 means the contract ends this summer. */
export function signOn(p, years) { p.years = years; p.pay = E.fairWage(p); delete p.ask; delete p.cold; return p; }
export const usualYears = p => p.age >= 32 ? 1 : p.age >= 29 ? 2 : 3;
/** Would they rather be on more? They sulk a little until it is sorted out. */
export const underpaid = p => !p.borrowed && p.pay !== undefined && E.fairWage(p) >= Math.max(p.pay * 1.4, p.pay + 2);
/** What someone wants. It is worked out when you first sit down, and holds until the summer. */
export function openTalks(s, who) {
  if (who.ask) return who.ask;
  if (who.skill !== undefined) return who.ask = { wage: Math.max(2, Math.round(bossFair(who) * E.between(0.95, 1.2))), years: E.int(1, 3), need: E.between(0.88, 0.97), patience: D.TALKS_PATIENCE };
  const rank = [...s.squad].sort((a, b) => b.ability - a.ability).indexOf(who), k = 1 + (rank < 3 ? 0.12 : rank > 13 ? -0.05 : 0) - (who.trait === 'loyal' ? 0.15 : 0) - (bossIs(s, 'loved') ? 0.08 : 0) + (who.morale < 35 ? 0.1 : who.morale > 70 ? -0.05 : 0) + askingMore(who);
  return who.ask = { wage: Math.max(1, Math.round(E.fairWage(who) * k * E.between(0.98, 1.1))), years: usualYears(who), need: E.between(0.86, 0.97), patience: D.TALKS_PATIENCE };
}
const score = (ask, wage, years) => wage / ask.wage - 0.05 * Math.abs(years - ask.years);
/** How an offer looks from the outside: 2 they will take it, 1 they might, 0 they will not. */
export const chances = (ask, wage, years) => { const v = score(ask, wage, years); return v >= 0.98 ? 2 : v >= 0.86 ? 1 : 0; };
export function talkBlock(s, who) {
  if (who.borrowed) return `On loan from ${who.borrowed}`;
  if (who.cold > 0) return `Walked out of talks. Try again in ${who.cold} ${who.cold === 1 ? 'match' : 'matches'}`;
  return null;
}
/** Puts an offer to a player, your manager, or a manager looking for work. Returns 'yes', 'no' or 'gone'. */
export function offerTerms(s, who, wage, years) {
  const ask = who.ask; wage = Math.max(1, Math.round(wage)); years = E.clamp(Math.round(years), 1, D.YEARS_MOST);
  if (!ask || s.live || talkBlock(s, who)) return null;
  const job = who.skill !== undefined && who !== s.boss;
  if (job && s.boss && s.cash < payoff(s)) return null;
  if (score(ask, wage, years) >= Math.min(ask.need, 1)) {
    if (job) { if (s.boss) { const v = verdict(s).mood; s.cash -= payoff(s); goodbye(s, 'Replaced'); cheer(s, v < 0 ? 2 : -3 * v); } who.from = s.season; }
    who.pay = wage; who.years = years + (job && !s.seasonEnd ? 0 : 1); delete who.ask; // a new deal starts when this season ends
    if (job) appoint(s, who); else { if (who !== s.boss) { s.stats.renewed++; who.morale = Math.min(100, who.morale + 6); dealDone(s, who); } }
    return 'yes';
  }
  if (--ask.patience > 0) return 'no';
  delete who.ask;
  if (job) s.jobs = s.jobs.filter(b => b !== who); else { who.cold = D.COLD; if (who !== s.boss) who.morale = Math.max(0, who.morale - 8); }
  return 'gone';
}
export const lastYear = s => s.squad.filter(p => !p.borrowed && p.years <= 1);
/** Gives everyone whose contract is ending what they ask for. Returns how many signed. */
export function renewAll(s) { let n = 0; for (const p of lastYear(s)) if (!talkBlock(s, p)) { const a = openTalks(s, p); if (offerTerms(s, p, a.wage, a.years) === 'yes') n++; } return n; }
export const renewCost = s => lastYear(s).filter(p => !talkBlock(s, p)).reduce((t, p) => t + openTalks(s, p).wage - p.pay, 0);
/** The summer: contracts run down, and anyone without one leaves. Returns the players who went. */
export function endContracts(s) {
  const gone = [];
  for (const p of s.squad) { if (p.borrowed) continue; delete p.ask; delete p.cold; if (--p.years <= 0) gone.push(p); }
  s.squad = s.squad.filter(p => !gone.includes(p)); gone.forEach(p => { E.remember(s, p); s.deals.unshift({ season: s.season, in: false, name: p.name, pos: p.pos, club: null, fee: 0, paid: null, left: true }); });
  let boss = null; if (s.boss) { delete s.boss.ask; delete s.boss.cold; s.boss.age++; if (--s.boss.years <= 0) boss = goodbye(s, 'Contract ended'); }
  s.left = { players: gone.map(p => p.name), boss: boss?.name || null };
  return gone;
}

/* ---------- the bank ---------- */

export const overdraft = s => D.OVERDRAFT[s.tier];
export const loanParts = s => [0.25, 0.5, 1].map(f => Math.round(D.LOAN_MOST[s.tier] * f / 10) * 10);
export const loanCheque = v => Math.ceil(v * (1 + D.LOAN_COST) / D.LOAN_MATCHES);
export function borrow(s, v) {
  if (s.loan || s.live || !loanParts(s).includes(v) || s.cash < -overdraft(s)) return false;
  const each = loanCheque(v); s.loan = { each, left: D.LOAN_MATCHES }; s.cash += v; return true;
}
export const loanLeft = s => s.loan ? s.loan.each * s.loan.left : 0;
export function repay(s) { const v = loanLeft(s); if (!v || s.live || s.cash < v) return false; s.cash -= v; s.loan = null; return true; }
export const loanDue = s => s.loan ? s.loan.each : 0;
export const interest = s => s.cash < 0 ? Math.ceil(-s.cash * D.OVERDRAFT_COST) : 0;
/** How the bank manager feels: 0 relaxed, 1 watching, 2 worried, 3 about to act. */
export const bankMood = s => s.cash >= 0 ? 0 : s.cash >= -overdraft(s) ? 1 : s.bank >= D.BANK_PATIENCE - 1 ? 3 : 2;
/** After every match. Past the limit for too long, and the bank sells a player for you. */
function bankCalls(s) {
  if (s.cash >= -overdraft(s)) { s.bank = 0; return []; }
  s.bank++;
  if (s.bank < D.BANK_PATIENCE) return [`The bank manager rang. You are over your ${gbp(overdraft(s))} limit, and they will sell a player in ${D.BANK_PATIENCE - s.bank} ${D.BANK_PATIENCE - s.bank === 1 ? 'match' : 'matches'} if you still are.`];
  s.bank = 0;
  const p = s.squad.filter(p => !E.sellBlock(s, p) && !p.injured).sort((a, b) => E.worth(b) - E.worth(a))[0];
  if (!p) return ['The bank manager came to sell a player, and found nobody you could do without.'];
  const fee = E.bankSale(s, p); return [`The bank has sold ${p.name} for ${gbp(fee)} to bring your debt down.`];
}

/* ---------- season tickets ---------- */

/** What each discount would bring in today, and how many would buy. */
export function passOffer(s, i) {
  const P = D.PASSES[i], n = Math.min(Math.round(E.capacity(s) * 0.8), Math.round(s.fans * P.take * E.turnout(E.priceRatio(s))));
  return { ...P, n, money: Math.round(n * s.price * (1 - P.off) * D.HOME_GAMES * E.keep(s)) };
}
export function sellPasses(s, i) {
  if (!s.passDue || !D.PASSES[i]) return 0;
  const o = passOffer(s, i); s.passes = o.n ? { n: o.n, off: o.off } : null; s.passDue = false; s.cash += o.money; return o.money;
}

/* ---------- play-offs ---------- */

/** One winner between two sides on neutral ground. */
const beats = (a, b) => E.between(0, 1) < 1 / (1 + Math.exp((b.str - a.str) / 5)) ? a : b;
export const inPlayoffs = (s, pos) => s.tier < TOP && pos >= D.PLAYOFF_PLACES[0] && pos <= D.PLAYOFF_PLACES[1];
/** Third to sixth play for one more place: 3rd against 6th and 4th against 5th, then a final. */
export function startPlayoffs(s) {
  const o = E.standings(s).slice(2, 6), i = o.findIndex(t => t.me), pairs = [[0, 3], [1, 2]], mine = pairs.find(p => p.includes(i)), other = pairs.find(p => !p.includes(i)), foe = o[mine.find(x => x !== i)];
  s.playoff = { round: 0, opp: foe.name, home: i < 2, across: other.map(x => o[x].name), final: beats(o[other[0]], o[other[1]]).name };
}
export function playoffFixture(s) {
  const f = s.playoff, name = f.round ? f.final : f.opp;
  return { po: true, final: !!f.round, home: !f.round && f.home, neutral: !!f.round, opp: s.table.find(t => t.name === name), derby: name === s.rival, round: f.round ? 'Play-off final' : 'Play-off semi-final' };
}
/** Television pays for these, wherever they are played. */
export const playoffShare = (s, final) => Math.round(D.TIERS[s.tier].prize * (final ? 0.12 : 0.05) / 10) * 10;
/** Moves the play-offs on. Returns true when there is nothing left to play. */
export function playoffResult(s, won) {
  const f = s.playoff, row = n => s.table.find(t => t.name === n);
  if (won && !f.round) { f.round = 1; return false; }
  f.done = true; f.won = won; f.winner = won ? s.name : f.round ? f.final : beats(row(f.opp), row(f.final)).name;
  if (won) s.stats.playoffs++;
  return true;
}
/** Who comes up through the play-offs when you are not in them. */
export function otherPlayoffs(order) { const o = order.slice(2, 6); return o.some(t => t.me) ? null : beats(beats(o[0], o[3]), beats(o[1], o[2])).name; }

/* ---------- cards ---------- */

/** Bookings and sendings-off for one minute. A sent-off player leaves the pitch and the team is weaker for the rest of the match. */
export function cards(s) {
  const m = s.live, out = [], k = (m.derby || m.po || m.eu?.stage ? 1.5 : 1) * (bossIs(s, 'strict') ? 0.55 : bossIs(s, 'fiery') ? 1.4 : 1), hit = v => E.between(0, 1) < v;
  m.booked ??= [];
  for (const x of [...m.xi]) {
    if (x.pos === 'GK') continue;
    const p = s.squad.find(q => q.id === x.id); if (!p) continue;
    const hot = k * (p.trait === 'hothead' ? 2.6 : 1), again = m.booked.includes(p.id), yellow = hit(D.BOOKING * hot * (again ? 0.35 : 1) / 90), red = !yellow && hit(D.RED * hot / 90);
    if (!yellow && !red) continue;
    if (yellow && !again) { m.booked.push(p.id); out.push({ min: m.min, side: 0, card: 'yellow', who: p.name }); continue; }
    if ((m.reds || []).length >= 2) continue;
    (m.reds ||= []).push({ id: p.id, ban: again ? 1 : E.int(2, 3) }); (m.off ||= []).push({ id: p.id, pos: x.pos, at: m.min, min: m.min - (x.on || 0) }); m.xi = m.xi.filter(y => y !== x);
    m.att -= D.SHORT_MAN; m.def -= D.SHORT_MAN; out.push({ min: m.min, side: 0, card: 'red', second: again, who: p.name });
  }
  if (!m.theirRed && hit(D.RED * 10 * 1.5 / 90)) { m.theirRed = true; m.str -= D.SHORT_MAN; out.push({ min: m.min, side: 1, card: 'red' }); }
  m.events.push(...out); return out;
}
/** Serves a match of every ban, then adds the new ones. Returns the players who will miss matches. */
function bans(s, m) {
  const out = [];
  for (const p of s.squad) {
    if (p.banned) p.banned--;
    const red = m.reds?.find(r => r.id === p.id);
    if (m.booked?.includes(p.id) && !red) { p.cards++; if (p.cards % D.BOOKED_BAN === 0) { p.banned++; out.push({ name: p.name, id: p.id, games: 1, why: `${p.cards} yellow cards` }); } }
    if (red) { p.banned += red.ban; out.push({ name: p.name, id: p.id, games: red.ban, why: 'sent off', red: true }); }
  }
  return out;
}

/* ---------- after every match ---------- */

/** Everything the boardroom has to deal with once a match is over. `money` has already been paid. */
export function afterOffice(s, m, res) {
  const say = bankCalls(s), b = s.boss;
  if (s.loan && --s.loan.left <= 0) { s.loan = null; say.push('The bank loan is paid off.'); }
  if (b) {
    b.games++; b[{ W: 'won', D: 'drawn', L: 'lost' }[res]]++; if (b.cold) b.cold--;
    b.skill = Math.min(96, b.skill + (b.age < 60 ? 0.07 : 0.02) + (res === 'W' ? 0.08 : 0)); // managers learn, and winners learn faster
  }
  for (const p of s.squad) if (p.cold) p.cold--;
  if (++s.sinceJobs >= D.CANDIDATES_EVERY) freshJobs(s);
  if (!m.cup && !m.po && !m.eu && s.round === 16) { const n = lastYear(s).length; if (n || b?.years === 1) say.push(`${[n ? `${n} ${n === 1 ? 'player has' : 'players have'}` : '', b?.years === 1 ? 'your manager has' : ''].filter(Boolean).join(' and ')} a contract that ends this season.`.replace(/^y/, 'Y')); }
  return { say, bans: bans(s, m) };
}
