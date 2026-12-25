// The backroom: an assistant, three coaches, a physio and a head scout. Rules only, like engine.js, which re-exports everything here.
// An empty job costs nothing and changes nothing. Whoever you hire is judged against what is usual in the division.
import * as D from './data.js';
import * as E from './engine.js';

const par = s => D.TIERS[s.tier].market;
export const COACHES = Object.keys(D.ROLES).filter(r => D.ROLES[r].coach);

export function upgradeRoom(s) { s.room ??= {}; s.stats.backroom ??= 0; if (!s.hands) freshHands(s); }

function makeHand(s, role) {
  const h = { id: s.nextId++, role, name: `${E.pick(D.FIRST_NAMES)} ${E.pick(D.LAST_NAMES)}`, age: E.int(31, 60), skill: E.clamp(par(s) + E.clamp(E.normal(0, 7), -12, 16), 8, 96) };
  const drills = Object.keys(D.DRILLS).filter(k => D.DRILLS[k].by === role); if (drills.length) h.best = E.pick(drills);
  h.pay = Math.max(2, Math.round(E.fairWage({ ability: h.skill }) * D.HAND_WAGE)); return h;
}
/** Three people looking for each job. The list changes when the managers looking for work do. */
export function freshHands(s) { s.hands = Object.keys(D.ROLES).flatMap(r => Array.from({ length: D.HANDS }, () => makeHand(s, r)).sort((a, b) => b.skill - a.skill)); }

/** How much good someone does here, from 0 for an empty job to 1 for the best this division could ask for. */
export const handLevel = (s, h) => h ? E.clamp((h.skill - par(s) + 20) / 35, 0.1, 1) : 0;
export const level = (s, role) => handLevel(s, s.room?.[role]);
export const roomPay = s => Object.values(s.room).reduce((t, h) => t + h.pay, 0);
export const handFee = h => Math.round(h.pay * D.HAND_FEE / 10) * 10;
export const handPayoff = h => h ? h.pay * D.HAND_PAYOFF : 0;

/* What each job is worth. Every one of these is neutral when the job is empty. */
export const assistLift = s => D.ASSIST_MOST * level(s, 'assistant');
/** How good a player could get, as your staff see it. */
export const sharp = s => level(s, 'assistant');
export const judge = (s, p) => E.scouted(p, sharp(s));
export const coaching = s => COACHES.reduce((t, r) => t + level(s, r), 0) / COACHES.length;
export const extraRest = s => D.FIT_COACH * level(s, 'fitness');
export const physioLift = s => 1 + D.PHYSIO_LIFT * level(s, 'physio');
export const healChance = s => D.HEAL * level(s, 'physio');
export const scoutChance = s => D.SCOUT_EXTRA * level(s, 'scout');
export const gemLift = s => 1 + D.SCOUT_GEM * level(s, 'scout');
/** Players who can have extra sessions at once: one, and another for every coach. */
export const extraSlots = s => 1 + COACHES.filter(r => s.room[r]).length;

export const findHand = (s, id) => s.hands.find(h => h.id === +id);
/** What it takes to bring someone in, with whoever has the job now paid off. */
export const hireCost = (s, h) => handFee(h) + handPayoff(s.room[h.role]);
export function hireHand(s, id) {
  const h = findHand(s, id); if (!h || s.live || s.cash < hireCost(s, h)) return null;
  s.cash -= hireCost(s, h); s.room[h.role] = h; s.hands = s.hands.filter(x => x !== h); s.stats.backroom++; return h;
}
export function dropHand(s, role) {
  const h = s.room[role], c = handPayoff(h); if (!h || s.live || s.cash < c) return null;
  s.cash -= c; delete s.room[role]; trimExtra(s); return h;
}
/** Nobody can have more players in extra sessions than there are coaches for. */
export function trimExtra(s) { s.focus = s.focus.filter(id => s.squad.some(p => p.id === id)).slice(0, extraSlots(s)); }

const retiring = h => h.age >= D.HAND_RETIRES;
/** After every match they get a little better at the job. Returns lines for the full-time screen. */
export function afterRoom(s, league) {
  const all = Object.values(s.room); for (const h of all) h.skill = Math.min(92, h.skill + 0.05);
  return league && s.round === 16 ? all.filter(retiring).map(h => `${h.name}, your ${D.ROLES[h.role].name.toLowerCase()}, will retire at the end of the season.`) : [];
}
export function summerRoom(s) { for (const [r, h] of Object.entries(s.room)) { if (retiring(h)) delete s.room[r]; else h.age++; } trimExtra(s); }
