// Youngsters out on loan: who would take them, how they get on there and what the other club says about it.
// Rules only: no DOM, no storage. engine.js re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';

const chance = v => E.between(0, 1) < v;
const m = n => `${n} ${n === 1 ? 'match' : 'matches'}`;

export function upgradeLoans(s) {
  s.stats.loaned ??= 0;
  // Loans used to be nothing but a club and a return date.
  for (const p of s.squad) if (p.away && p.away.start === undefined) p.away = { tier: Math.max(0, s.tier - 1), str: p.ability, start: 0.85, pays: 1, weeks: 0, games: 0, goals: 0, marks: 0, reports: [], ...p.away };
}

/* ---------- finding a club ---------- */

export function lendBlock(s, p) {
  if (p.age > D.LOAN_AGE) return `Only players of ${D.LOAN_AGE} and under can go on loan`;
  if (p.injured) return 'Injured';
  if (s.seasonEnd || s.round >= s.fixtures.length) return 'The season is over';
  return E.sellBlock(s, { ...p, tied: null });
}
/** The chance of a game each week: near certain for the best player there, slim for the worst. */
const pickedAt = (p, str) => E.clamp(0.6 + (p.ability - str) * 0.055, 0.12, 0.95);
export const playWord = v => v >= 0.8 ? 'Should play every week' : v >= 0.55 ? 'Should play most weeks' : v >= 0.35 ? 'In and out of the team' : 'Mostly on the bench';
/** Three clubs who would have them: one that is a step up, one at their level and one they would walk into. The names hold for a few matches. */
export function loanClubs(s, p) {
  if (p.suitors && s.stats.played - p.suitors.at < 5 && p.suitors.season === s.season) return p.suitors.list;
  const all = [...s.pools.flatMap((pool, tier) => tier <= Math.max(0, s.tier) ? pool.map(t => ({ club: t.name, str: t.str, tier })) : []).filter(t => !s.table.some(r => r.name === t.club)), ...D.FEEDERS.map(([club, str]) => ({ club, str, tier: -1 }))];
  const list = []; for (const gap of [5, -1, -8]) {
    const near = all.filter(t => !list.some(x => x.club === t.club)).sort((a, b) => Math.abs(a.str - p.ability - gap) - Math.abs(b.str - p.ability - gap)), t = E.pick(near.slice(0, 2));
    list.push({ ...t, start: pickedAt(p, t.str), pays: t.tier < 0 ? 0.5 : 1 });
  }
  list.sort((a, b) => b.str - a.str); p.suitors = { at: s.stats.played, season: s.season, list }; return list;
}
/** What a match there teaches them if they play in it. Better team-mates, better lessons. */
export const lesson = (p, str) => D.LOAN_PLAYED * E.clamp(1 + (str - p.ability) * 0.03, 0.7, 1.3);
/** How fast they should improve there, against 1 for playing every week here. */
export const loanWorth = (p, x) => x.start * lesson(p, x.str) + (1 - x.start) * D.LOAN_SAT;
export const bestLoan = (s, p) => [...loanClubs(s, p)].sort((a, b) => loanWorth(p, b) - loanWorth(p, a))[0];
/** League matches left, which is as long as a loan can last. */
export const loanMost = s => Math.max(1, s.fixtures.length - s.round);

/** Sends them. Left to itself it takes the club where they would learn most. */
export function lend(s, id, to, matches = D.LOAN_TERMS[1]) {
  const p = s.squad.find(x => x.id === +id); if (!p || s.live || lendBlock(s, p)) return null;
  to ||= bestLoan(s, p);
  const summer = matches >= loanMost(s);
  p.away = { club: to.club, tier: to.tier, str: to.str, start: to.start, pays: to.pays, left: summer ? 99 : matches, ...(summer ? { summer } : {}), from: p.ability, weeks: 0, games: 0, goals: 0, marks: 0, reports: [] };
  if (p.promise?.k === 'games') delete p.promise;   // games are what they are getting
  p.listed = false; p.rest = false; p.sat = 0; delete p.start; delete p.suitors; s.stats.loaned++;
  s.offers = s.offers.filter(o => o.pid !== p.id); s.focus = s.focus.filter(x => x !== p.id); if (s.captain === p.id) s.captain = null;
  return p;
}

/* ---------- while they are away ---------- */

const SCORES = { GK: 0, DEF: 0.05, MID: 0.13, FWD: 0.4 };
/** Their club plays whenever you do. This decides whether they were in the team and how it went. */
export function playAway(s) {
  for (const p of s.squad) {
    const a = p.away; if (!a) continue;
    a.weeks++; a.now = !p.injured && chance(a.start); if (!a.now) { p.morale = Math.max(0, p.morale - 1.5); continue; }
    const edge = p.ability - a.str, goals = [0, 1].filter(() => chance(SCORES[p.pos] * E.clamp(1 + edge * 0.05, 0.4, 1.8) / 1.5)).length;
    a.games++; a.goals += goals; a.marks += E.clamp(E.normal(6.5 + edge * 0.05, 0.7) + goals * 0.8, 3, 10); p.morale = Math.min(100, p.morale + 1.5);
    if (chance(0.015)) { p.injured = E.int(1, 4); a.knock = p.injured; }
  }
}
export const loanGrowth = p => p.away.now ? lesson(p, p.away.str) : D.LOAN_SAT;
export const loanMark = a => a.games ? a.marks / a.games : 0;
export const loanUp = p => p.ability - p.away.from;

const SAID = {
  sat: ['Trains well. The others are ahead of them for now.', 'Needs to be patient. So do we.', 'A good attitude, but we have a settled team.'],
  high: ['The fans here have a song for them already.', 'Can we keep them?', 'Best player on the pitch most weeks.'],
  fair: ['Doing a solid job for us.', 'Getting used to being kicked. Good for them.', 'Learning every week.', 'Quiet, tidy, and always on time.'],
  low: ['Finding it hard. They will learn from it.', 'A few long afternoons, but the head stays up.', 'It is a big step for them.'],
};
/** What the other club says about the last few matches. */
function writeReport(p) {
  const a = p.away, last = a.seen || { weeks: 0, games: 0, goals: 0, marks: 0 }, games = a.games - last.games, weeks = a.weeks - last.weeks, mark = games ? (a.marks - last.marks) / games : 0;
  a.seen = { weeks: a.weeks, games: a.games, goals: a.goals, marks: a.marks };
  const r = { weeks, games, goals: a.goals - last.goals, mark: Math.round(mark * 10) / 10, said: E.pick(SAID[games < weeks * 0.4 ? 'sat' : mark >= 7 ? 'high' : mark >= 6.1 ? 'fair' : 'low']) };
  a.reports.unshift(r); a.reports.length = Math.min(a.reports.length, 6); return r;
}
export const recallBlock = p => p.away.weeks < D.LOAN_LEAST ? `You can call them back in ${m(D.LOAN_LEAST - p.away.weeks)}` : null;
export function recall(s, id) {
  const p = s.squad.find(x => x.id === +id); if (!p?.away || s.live || recallBlock(p)) return null;
  comeHome(s, p); return p;
}
/** Back at the club, with the spell added to their record. Returns how it went. */
export function comeHome(s, p) {
  const a = p.away, spell = { season: s.season, club: a.club, games: a.games, goals: a.goals, mark: Math.round(loanMark(a) * 10) / 10, up: Math.round(loanUp(p) * 10) / 10 };
  delete p.away; p.sat = 0; if (!a.weeks) return spell;
  p.loans = [spell, ...(p.loans || [])].slice(0, 6); E.tell(s, p, `On loan at ${a.club}: ${m(a.games)}${a.goals ? `, ${a.goals} ${a.goals === 1 ? 'goal' : 'goals'}` : ''}`); return spell;
}
const tally = x => `${x.goals ? `, ${x.goals} ${x.goals === 1 ? 'goal' : 'goals'}` : ''}${x.games ? `, average ${x.mark.toFixed(1)}` : ''}`;
/** After every match: reports, knocks, and anyone whose loan is over. Returns lines for the full-time screen. */
export function afterLoans(s) {
  const say = [];
  for (const p of s.squad) {
    const a = p.away; if (!a) continue;
    if (a.knock) { say.push({ icon: 'cross', tone: 'bad', text: `${p.name} was hurt playing for ${a.club}, and is out for ${m(a.knock)}.` }); delete a.knock; }
    if (--a.left <= 0) {
      const x = comeHome(s, p); say.push({ icon: 'home', tone: 'good', text: `${p.name} is back from ${x.club}: played ${x.games} of ${a.weeks}${tally(x)}${x.up >= 0.1 ? `. Ability up ${x.up.toFixed(1)}` : ''}.` });
      if (x.mark >= 6.9 && x.games >= 4 && a.tier >= 0 && !p.injured && !E.sellBlock(s, p) && !s.seasonEnd && chance(0.35)) { const o = E.offerFor(s, p, 1.1, 1.5, false, x.club); s.offers.push(o); say.push({ icon: 'swap', tone: '', text: `${x.club} liked ${p.name} so much that they have bid £${o.fee.toLocaleString('en-GB')}.` }); }
    } else if (a.weeks % D.REPORT_EVERY === 0) { const r = writeReport(p); say.push({ icon: 'mail', tone: '', text: `${p.name} at ${a.club}: played ${r.games} of ${r.weeks}${tally(r)}. “${r.said}”` }); }
  }
  return say;
}
