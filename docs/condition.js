// Form, morale and fitness: what each one does to a player on the day, and the ways to win them back.
// Nothing here runs on a clock. Everyone recovers a little after each match, and the rest is up to the chairman.
import * as D from './data.js';
import { extraRest, physioLift, level } from './staff.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ---------- a player's rating: ability, plus or minus up to 3 for each of these ---------- */

/** +3 fully fresh, 0 at 70%, -3 at 25%, and every step in between counts. */
export const fitnessMod = fit => clamp(fit >= D.FIT_NORMAL ? (fit - D.FIT_NORMAL) / (100 - D.FIT_NORMAL) * D.MOD : (fit - D.FIT_NORMAL) / (D.FIT_NORMAL - D.FIT_LEAST) * D.MOD, -D.MOD, D.MOD);
export const moraleMod = m => clamp((m - 50) / 50 * D.MOD, -D.MOD, D.MOD);
export const lift = p => p.form + moraleMod(p.morale) + fitnessMod(p.fitness);
/** The same thing in whole numbers, for the screen. */
export function shown(p) {
  const n = v => Math.round(v) || 0, x = { ability: Math.floor(p.ability), form: n(p.form), morale: n(moraleMod(p.morale)), fitness: n(fitnessMod(p.fitness)) };
  return { ...x, rating: Math.max(1, x.ability + x.form + x.morale + x.fitness) };
}
export function upgradeCondition(s) {
  for (const p of [...s.squad, ...s.market, ...s.youth, ...(s.report?.players || [])]) { p.form ??= 0; p.morale ??= s.morale ?? 55; }
  delete s.morale;
  s.session ??= null; s.treated ??= 0; s.idle ??= false;
}
/** Neither up nor down, for comparing like with like. */
export const neutral = p => ({ ...p, form: 0, morale: 50, fitness: D.FIT_NORMAL, injured: 0, banned: 0 });

/* ---------- morale ---------- */

export const spirit = s => s.squad.reduce((t, p) => t + p.morale, 0) / s.squad.length;
export const cheer = (s, by, who = s.squad) => who.forEach(p => { p.morale = clamp(p.morale + by, 0, 100); });

/* ---------- after a match ---------- */

/** A mark out of ten. 6.5 is an ordinary afternoon. */
export function markOf({ res, goals, clean, best, pos, luck }) {
  const back = pos === 'GK' || pos === 'DEF';
  return Math.round(clamp(6.5 + { W: 0.5, D: 0, L: -0.6 }[res] + goals * 0.9 + (clean && back ? 0.6 : 0) + (best ? 0.6 : 0) + luck, 3, 10) * 10) / 10;
}
/** Form is mostly the last few marks. A player left out drifts back to normal. */
export function newForm(p, mark) { p.form = mark === null ? p.form * 0.85 : clamp(p.form * 0.7 + (mark - 6.6) * 0.75, -D.MOD, D.MOD); }

/* ---------- fitness ---------- */

const care = s => 1 + 0.05 * s.buildings.training;
const freshen = (p, by) => { p.fitness = clamp(p.fitness + by, D.FIT_LEAST, 100); };
/** What everyone gets back between two matches without the chairman doing anything. */
export const recovery = (s, gym) => (D.REST_BETWEEN + 0.25 * s.buildings.training) * (1 + gym) + extraRest(s);
export const restAll = (s, by) => s.squad.forEach(p => freshen(p, by + (p.mins ? 0 : D.REST_BENCH)));

/** One session for the whole team between matches. */
export const sessionGain = (s, k) => Math.round(D.SESSIONS[k].fit * care(s));
export const sessionCost = (s, k, wages) => Math.round(D.SESSIONS[k].cost * wages / 10) * 10;
export function sessionBlock(s, k, wages) {
  if (s.session) return 'The team has already had a session before this match';
  const c = sessionCost(s, k, wages); return s.cash < c ? `You need £${(c - Math.floor(s.cash)).toLocaleString('en-GB')} more` : null;
}
export function runSession(s, k, wages) {
  if (!D.SESSIONS[k] || s.live || sessionBlock(s, k, wages)) return false;
  s.cash -= sessionCost(s, k, wages); s.session = k; s.idle = !!D.SESSIONS[k].idle;
  s.squad.forEach(p => { if (!p.away) freshen(p, sessionGain(s, k)); }); cheer(s, D.SESSIONS[k].mood || 0); return true;
}
/** The physio sees a player or two between matches: fresher legs, or a match less on the treatment table. */
export const physioSlots = s => 1 + (s.buildings.training >= 3) + (s.buildings.training >= 7) + (level(s, 'physio') >= 0.5);
export const physioGain = s => Math.round(D.PHYSIO_FIT * care(s) * physioLift(s));
export function treatBlock(s, p, cost) {
  if (p.away) return 'Away on loan';
  if (!p.injured && p.fitness >= 99.5) return 'Nothing to treat';
  if (s.treated >= physioSlots(s)) return 'The physio is busy until after the next match';
  return s.cash < cost ? `You need £${(cost - Math.floor(s.cash)).toLocaleString('en-GB')} more` : null;
}
export function treatPlayer(s, p, cost) {
  if (s.live || treatBlock(s, p, cost)) return false;
  s.cash -= cost; s.treated++; p.injured ? p.injured-- : freshen(p, physioGain(s)); return true;
}
