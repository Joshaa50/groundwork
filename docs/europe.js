// The European Cup: getting in, the group, the knockout rounds and what it pays.
// Rules only: no DOM, no storage. engine.js re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';

const TOP = D.TIERS.length - 1;
const made = s => s.cup.round >= D.CUP_AFTER.length && !s.cup.out;   // the domestic cup was won this season
const club = name => D.EURO_CLUBS.find(c => c.name === name);
export const euroCountry = name => club(name)?.country || '';

/** Why you will play in Europe next season, or null. Called when the league is over. */
export function euroPlace(s, pos) {
  if (s.euro?.won) return 'holders';
  if (s.tier === TOP && pos <= D.EURO_PLACES) return pos === 1 ? 'champions' : 'league';
  return made(s) ? 'cup' : null;
}
/** Draws a group of four: you, and one club from each of the three pots. Everyone meets once. */
export function startEurope(s) {
  const foes = [0, 1, 2].map(pot => E.pick(D.EURO_CLUBS.filter(c => c.pot === pot && c.name !== s.name)));
  s.euro = { n: 0, group: [{ name: s.name, me: true }, ...foes.map(c => ({ name: c.name, str: euroStrength(c.pot) }))].map(t => ({ ...t, me: !!t.me, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 })), order: E.shuffle([1, 2, 3]), home: E.between(0, 1) < 0.5, tie: null, past: [], out: false, won: false };
  s.stats.europe++;
}
const euroStrength = pot => { const [lo, hi] = D.EURO_POTS[pot]; return Math.round(E.between(lo, hi) * 10) / 10; };
export const euroDue = s => !!s.euro && !s.seasonEnd && !s.euro.out && !s.euro.won && s.round === D.EURO_AFTER[s.euro.n];
export const euroTable = s => E.rank(s.euro.group);
/** The stage the next match belongs to: 0 is the group, then the quarter-final, semi-final and final. */
export const euroStage = s => Math.max(0, s.euro.n - 2);
export function euroFixture(s) {
  const e = s.euro, stage = euroStage(s);
  if (!stage) { const o = e.group[e.order[e.n]]; return { eu: true, stage, home: e.n % 2 ? !e.home : e.home, opp: { name: o.name, str: o.str }, round: `group match ${e.n + 1} of 3` }; }
  e.tie ??= drawEurope(s, stage);
  return { eu: true, stage, home: e.tie.home, neutral: stage === 3, opp: e.tie, round: D.EURO_STAGES[stage].toLowerCase() };
}
/** The later the round, the fewer small clubs are left in it. */
function drawEurope(s, stage) {
  const met = [...s.euro.group.map(t => t.name), ...s.euro.past], pot = stage === 3 ? 0 : E.pick(stage === 2 ? [0, 0, 1] : [0, 1, 1]), c = E.pick(D.EURO_CLUBS.filter(c => c.pot === pot && !met.includes(c.name) && c.name !== s.name));
  return { name: c.name, str: euroStrength(pot), home: stage < 3 && E.between(0, 1) < 0.5 };
}
/** What every match pays on top of the gate: the same television deal for every club in it. */
export const euroShare = home => Math.round(D.TIERS[TOP].sponsor * D.MATCH_MONEY * D.EURO_SHARE[home ? 'home' : 'away']);
/** Prize money for the result, in line with the division you play in. */
export const euroPrize = (s, stage, res) => Math.round(D.TIERS[s.tier].prize * D.EURO_PRIZE[stage] * { W: 1, D: 0.4, L: stage ? 0.35 : 0 }[res] / 10) * 10;

/** Books the result and moves you on. The other two in the group play each other at the same time. */
export function euroResult(s, m, res) {
  const e = s.euro, stage = euroStage(s), out = { stage, round: D.EURO_STAGES[stage], prize: euroPrize(s, stage, res), share: euroShare(m.home), through: false, out: false, won: false };
  if (!stage) {
    const foe = e.order[e.n], [a, b] = e.order.filter(i => i !== foe).map(i => e.group[i]);
    E.post(e.group[0], e.group[foe], m.gf, m.ga); E.post(a, b, E.goalsFor(a.str, b.str), E.goalsFor(b.str, a.str));
    if (e.n === 2) { out.place = euroTable(s).findIndex(t => t.me) + 1; out.through = out.place <= 2; out.out = !out.through; }
  } else { e.past.push(m.opp); out.won = res === 'W' && stage === 3; out.through = res === 'W' && stage < 3; out.out = res !== 'W'; }
  e.n++; e.tie = null; e.out = out.out; e.won = out.won; if (out.won) { s.stats.euros++; if (s.boss) s.boss.honours++; }
  return out;
}
