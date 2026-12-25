// Training: what each player works on between matches, the skills that rise, and learning a new position. Rules only.
import * as D from './data.js';
import * as E from './engine.js';
import * as Room from './staff.js';

export function upgradeTraining(s) {
  s.stats.drills ??= 0;
  if (!Array.isArray(s.focus)) s.focus = s.focus ? [s.focus] : []; // one player used to have extra coaching, now several can
}
export const isPos = k => k === 'DEF' || k === 'MID' || k === 'FWD';
/** What a player can work on: the skills of their position, and for outfield players the other two positions. */
export const drillsFor = p => [...Object.keys(D.SKILLS[p.pos]), ...(p.pos === 'GK' ? [] : ['DEF', 'MID', 'FWD'].filter(k => k !== p.pos))];
export const coachOf = k => isPos(k) ? 'fitness' : D.DRILLS[k].by;
/** Which end of the pitch a skill helps. A forward's heading wins goals, everyone else's stops them. */
export const helps = (p, k) => k === 'Heading' && p.pos === 'FWD' ? 'att' : D.DRILLS[k].helps;
export const gained = (p, k) => p.learned?.[k] || 0;
export const knows = (p, pos) => p.alt?.[pos] || 0;

/** How well a player copes in a position: 1 at home, less elsewhere, and back to 1 once they have learnt it. */
export const suits = (p, pos) => pos === p.pos ? 1 : pos === 'GK' || p.pos === 'GK' ? 0.3 : 0.8 + 0.2 * knows(p, pos);

/** Why a player can't work on something, or null. */
export function drillBlock(p, k) {
  if (!k) return null;
  if (isPos(k)) return knows(p, k) >= 1 ? 'Already learnt' : null;
  return gained(p, k) >= D.LEARN_MOST || E.skill(p, k) >= 99 ? 'As good as training can make it' : null;
}
/** Picks what a player works on. Nothing at all means a bit of everything. */
export function setDrill(s, p, k) {
  if (s.live || (k && (!drillsFor(p).includes(k) || drillBlock(p, k)))) return false;
  if (!k) { delete p.drill; delete p.drillFrom; } else if (p.drill !== k) { p.drill = k; p.drillFrom = isPos(k) ? 0 : E.skill(p, k); s.stats.drills++; }
  return true;
}
export function toggleExtra(s, id) {
  id = +id; if (s.focus.includes(id)) { s.focus = s.focus.filter(x => x !== id); return true; }
  if (s.focus.length >= Room.extraSlots(s)) return false;
  s.focus.push(id); return true;
}

/** How fast a drill goes for this player, where 1 is a grown man on a muddy pitch with nobody in charge of it. */
export function pace(s, p, k, on = true) {
  const role = coachOf(k), h = s.room[role];
  return (1 + 0.12 * s.buildings.training) * (1 + D.COACH_DRILL * Room.level(s, role)) * (h?.best === k ? D.COACH_BEST : 1) * (p.age <= 21 ? 1.3 : p.age <= 28 ? 1 : 0.75) * (p.trait === 'prodigy' ? 1.5 : 1) * (s.focus.includes(p.id) ? 1.6 : 1) * (on ? 1 : 0.6);
}
/** Points a match for a skill, or the share of a new position learnt. It slows down as they near the most training can add. */
export const perMatch = (s, p, k, on) => isPos(k) ? pace(s, p, k, on) / D.NEW_POS : D.DRILL * pace(s, p, k, on) * Math.max(0.2, 1 - gained(p, k) / (D.LEARN_MOST * 1.15));
/** One match's worth of training. Returns what is worth telling the chairman, or null. */
export function train(s, p, on) {
  const k = p.drill; if (!k || s.idle || p.away || p.injured) return null;
  const by = perMatch(s, p, k, on) * E.between(0.7, 1.3);
  if (isPos(k)) {
    (p.alt ||= {})[k] = Math.min(1, knows(p, k) + by); if (p.alt[k] < 1) return null;
    delete p.drill; delete p.drillFrom; return { name: p.name, k, learnt: true };
  }
  const old = Math.floor(E.skill(p, k)); (p.learned ||= {})[k] = Math.min(D.LEARN_MOST, gained(p, k) + by);
  const to = Math.floor(E.skill(p, k)), full = !!drillBlock(p, k); if (full) { delete p.drill; delete p.drillFrom; }
  return to > old || full ? { name: p.name, k, to, full } : null;
}
/** How much faster everybody's ability grows with coaches about, and for anyone not busy with one thing. */
export const growthLift = (s, p) => (1 + D.COACH_GROWTH * Room.coaching(s)) * (p.drill ? 1 : D.ALL_ROUND);

/** What the skills gained in training add to the team, going forward and at the back. */
export function drilled(xi) {
  const out = { att: 0, def: 0 };
  for (const { p } of xi) {
    if (!p.learned) continue;
    const all = Object.entries(p.learned).filter(([k]) => D.DRILLS[k].helps !== 'legs'), sum = all.reduce((t, [, v]) => t + v, 0), k = Math.min(1, D.LEARN_COUNTS / (sum || 1)) * D.LEARN_WORTH;
    for (const [n, v] of all) out[helps(p, n)] += v * k;
  }
  return out;
}

/** What a good assistant would have a player work on, and why. */
export function advise(s, p) {
  const pot = p.potential - p.ability, open = Object.keys(D.SKILLS[p.pos]).filter(k => !drillBlock(p, k));
  if (p.age <= 23 && pot > 5) return { k: null, why: 'Still growing, so a bit of everything.' };
  const n = pos => s.squad.filter(q => !q.borrowed && (q.pos === pos || knows(q, pos) >= 1 || q.drill === pos)).length, f = D.FORMATIONS[s.formation];
  if (p.pos !== 'GK' && s.squad.filter(q => q.pos === p.pos).length > f[p.pos] + 2) { const thin = ['DEF', 'MID', 'FWD'].find(pos => pos !== p.pos && n(pos) < f[pos] + 1 && !drillBlock(p, pos)); if (thin) return { k: thin, why: 'We are short of cover there.' }; }
  if (E.legs(p) > 1.05 && open.includes('Stamina')) return { k: 'Stamina', why: 'They fade late in matches.' };
  const best = open.filter(k => k !== 'Stamina').slice(0, 3).sort((a, b) => perMatch(s, p, b) - perMatch(s, p, a))[0];
  return best ? { k: best, why: s.room[coachOf(best)] ? `${s.room[coachOf(best)].name} can bring it on fastest.` : 'It matters most in their position.' } : { k: null, why: 'There is little left to teach them.' };
}
/** The assistant sets everyone's training. Players halfway through learning a position are left to finish. */
export function adviseAll(s) {
  if (!s.room.assistant || s.live) return 0; let n = 0;
  for (const p of s.squad) { if (p.away || isPos(p.drill)) continue; const { k } = advise(s, p); if ((p.drill || null) !== k && setDrill(s, p, k)) n++; }
  return n;
}
