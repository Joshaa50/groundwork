// What the players are like, what they come and ask you for, and the promises you make them.
// Rules only: no DOM, no storage. engine.js re-exports everything here.
import * as D from './data.js';
import * as E from './engine.js';
import { cheer } from './condition.js';

const chance = v => E.between(0, 1) < v;
const hash = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^ (h >>> 16)) >>> 0; };
const feel = (p, by) => cheer(null, by, [p]);
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const here = s => s.squad.filter(p => !p.away);

export function upgradePeople(s) {
  s.stats.kept ??= 0; s.stats.broken ??= 0; s.sinceAsk ??= 0;
}

/* ---------- what they are like ---------- */

const KINDS = Object.entries(D.PERSONAS), ALL = KINDS.reduce((t, [, x]) => t + x.often, 0);
// A few of the traits you can see on the pitch say something about the person too.
const FROM_TRAIT = { leader: ['rock', 'rock'], loyal: ['quiet', 'steady'], hothead: ['trouble', 'proud'], prodigy: ['ambitious', 'steady'] };
/** A player's personality. Worked out from who they are, so it needs no saving, unless something has changed them. */
export function natureOf(p) {
  if (p.nature) return p.nature;
  const h = hash(`${p.id}/${p.name}`), pair = FROM_TRAIT[p.trait]; if (pair) return pair[h % 2];
  let r = h % ALL; for (const [k, x] of KINDS) if ((r -= x.often) < 0) return k;
}
export const persona = p => D.PERSONAS[natureOf(p)];
const is = (p, k) => natureOf(p) === k;
/** The players they get on with best. It works both ways, and never changes. */
export function friendsOf(s, p) {
  const near = q => hash([p.id, q.id].sort((a, b) => a - b).join('&')) % 100;
  return s.squad.filter(q => q !== p && near(q) < D.FRIENDS).sort((a, b) => near(a) - near(b)).slice(0, D.FRIENDS_MOST);
}
export const roleModels = s => here(s).filter(p => is(p, 'rock'));
export const sulkers = s => here(s).filter(p => p.morale < D.SULKING);
/** What is bothering a player, worst first. */
export function gripes(s, p) {
  const out = [];
  if (p.grudge) out.push('You broke a promise');
  if (E.underpaid(p)) out.push('Wants a rise');
  if ((p.sat || 0) >= persona(p).waits) out.push('Wants more games');
  if (p.years <= 1 && !p.borrowed) out.push('Contract is running out');
  return out;
}
/** How much time on the pitch, here or on loan, does for a player's growth, and what the people around them add. */
export function pitchTime(s, p, on) {
  const v = on ? 1 : p.away ? E.loanGrowth(p) : 0.35;
  return v * (is(p, 'ambitious') ? D.DRIVE : 1) * (p.age <= 21 && !p.away && roleModels(s).some(q => q !== p) ? D.ROCK_TEACH : 1);
}
/** What personality and bad blood add to a wage demand. */
export const askingMore = p => (p.grudge ? D.GRUDGE_WAGE : 0) + (is(p, 'ambitious') ? 0.05 : is(p, 'quiet') ? -0.04 : 0);

/* ---------- promises ---------- */

/** Gives your word. One promise to a player at a time. `k` is saved. */
export function giveWord(s, p, k) {
  if (p.promise || p.grudge) return false;
  p.promise = { k, ...(k === 'games' ? { need: D.GAMES_NEED, got: 0, left: D.GAMES_IN } : k === 'deal' ? { left: D.DEAL_IN } : {}) }; feel(p, 5); return true;
}
export const promised = s => s.squad.filter(p => p.promise);
function kept(s, p) { delete p.promise; delete p.start; s.stats.kept++; p.sat = 0; feel(p, D.KEPT.them); cheer(s, D.KEPT.friends, friendsOf(s, p)); }
function broken(s, p) {
  const pals = friendsOf(s, p); delete p.promise; delete p.start; s.stats.broken++; p.grudge = D.GRUDGE * (is(p, 'proud') ? 2 : 1); p.sat = 0;
  feel(p, D.BROKEN.them * (is(p, 'proud') ? 1.4 : 1)); cheer(s, D.BROKEN.friends, pals); cheer(s, D.BROKEN.rest, here(s).filter(q => q !== p && !pals.includes(q)));
  E.tell(s, p, 'Was promised something by the chairman, and never got it'); return pals;
}
/** Called when a player signs a new contract. */
export function dealDone(s, p) { if (p.promise?.k === 'deal') kept(s, p); }
/** Asks the manager to pick someone whatever the form book says, or takes it back. */
export function startThem(s, id) {
  const p = s.squad.find(q => q.id === +id); if (!p || s.live || p.away) return false;
  if (p.start) delete p.start; else { p.start = true; p.rest = false; } return true;
}
const names = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0];
const m = n => `${n} ${n === 1 ? 'match' : 'matches'}`;
/** Moves one promise on after a match. Returns a line for the full-time screen, or null. */
function moveOnPromise(s, p) {
  const w = p.promise, good = text => ({ icon: 'heart', tone: 'good', text }), bad = pals => ({ icon: 'no', tone: 'bad', text: `You broke your promise to ${p.name}. They are furious${pals.length ? `, and so ${pals.length > 1 ? 'are' : 'is'} ${names(pals.map(q => q.name))}` : ''}.` });
  if (w.k === 'games') {
    if (p.mins > 0) w.got++;
    if (w.got >= w.need) { kept(s, p); return good(`You kept your promise to ${p.name}, who got their games.`); }
    if (p.mins > 0 || (!p.injured && !p.banned)) w.left--;   // nobody blames you for an injury or a ban
    if (w.need - w.got > w.left) return bad(broken(s, p));
    if (w.need - w.got === w.left && !p.start) return { icon: 'clock', tone: 'bad', id: p.id, text: `${p.name} has to play in ${w.left === 1 ? 'the next match' : `all of the next ${w.left} matches`}, or your promise is broken.` };
  } else if (w.k === 'deal') {
    if (--w.left <= 0) return bad(broken(s, p));
    if (w.left <= 2) return { icon: 'clock', tone: 'bad', id: p.id, text: `${p.name} is still waiting for the new contract you promised. You have ${m(w.left)} left.` };
  } else if (s.seasonEnd) {
    if (s.seasonEnd.move > 0) { kept(s, p); return good(`You promised ${p.name} promotion, and you delivered it.`); }
    return bad(broken(s, p));
  }
  return null;
}

/* ---------- after every match ---------- */

export function afterPeople(s, res) {
  const say = [], team = here(s), rocks = roleModels(s), sour = team.filter(p => is(p, 'trouble') && p.morale < D.SULKING).slice(0, 2);
  const lift = Math.min(3, rocks.length + (rocks.some(p => p.id === s.captain) ? 1 : 0)) * D.ROCK_LIFT + (res === 'L' && team.some(p => is(p, 'joker')) ? D.JOKER_LIFT : 0);
  for (const p of team) {
    feel(p, lift - sour.filter(q => q !== p).length * D.TROUBLE_DRAG);
    p.sat = p.mins > 0 ? 0 : (p.sat || 0) + (p.injured || p.banned || p.rest ? 0 : 1);
  }
  for (const p of s.squad) {
    if (p.grudge && --p.grudge <= 0) delete p.grudge;
    if (p.promise) { const x = moveOnPromise(s, p); if (x) say.push(x); }
  }
  s.sinceAsk++;
  return say;
}

/* ---------- a knock on the door ---------- */

/** Good enough to expect a game: close to whoever is being picked ahead of them. */
function worthAGame(s, p) {
  const ahead = E.pickXI(s).filter(x => x.pos === p.pos && x.p !== p).map(x => x.p.ability); return p.ability >= Math.min(...ahead, 99) - 7;
}
const wantsDeal = (s, p) => !p.borrowed && !E.talkBlock(s, p) && (E.underpaid(p) || (is(p, 'ambitious') && E.fairWage(p) >= Math.max(p.pay * 1.2, p.pay + 2)) || (p.years <= 1 && s.round >= 8 && [...s.squad].sort((a, b) => b.ability - a.ability).indexOf(p) < 13));
/** Who wants to see you after this match, as something for the desk, or null. `s.desk` items name an entry of ASKS. */
export function knock(s) {
  if (s.sinceAsk < D.ASK_GAP || s.stats.played < 6 || !chance(D.ASK_CHANCE)) return null;
  const list = [], add = (id, p, n = 3, other) => { for (let i = 0; i < n; i++) list.push({ id, who: p.id, other: other?.id }); };
  const team = here(s), free = p => !p.promise && s.stats.played - (p.asked ?? -99) >= D.ASK_AGAIN;
  for (const p of team.filter(free)) {
    if ((p.sat || 0) >= persona(p).waits && !p.injured) { if (p.age <= D.LOAN_AGE && !p.borrowed) add('kidgames', p); else if (worthAGame(s, p)) add('wantgames', p); }
    if (wantsDeal(s, p)) add('wantdeal', p, is(p, 'quiet') ? 1 : 3);
    if (!p.borrowed && !p.listed && p.tied !== s.season && (p.morale < 18 || (is(p, 'ambitious') && s.tier < D.TIERS.length - 1 && s.round < 16 && p.ability > D.TIERS[s.tier].market + 13))) add('wantmove', p, 2);
    if (is(p, 'trouble') && p.morale < 50) { const q = team.filter(x => x !== p && !friendsOf(s, p).includes(x)); add('bustup', p, 1, E.pick(q)); }
    if (is(p, 'rock') && p.age >= 26) { const k = team.filter(x => x.age <= D.LOAN_AGE && !x.borrowed && x !== p && !x.taught); if (k.length) add('mentor', p, 1, E.pick(k)); }
  }
  for (const p of s.squad) if (p.away && !p.away.word && p.away.weeks >= 5 && p.away.left > 2 && p.away.games / p.away.weeks < 0.45 && !p.injured) add('loanbench', p);
  if (!list.length) return null;
  const x = E.pick(list), p = s.squad.find(q => q.id === x.who); p.asked = s.stats.played; s.sinceAsk = 0; return x;
}
/** Whether whoever is waiting outside is still at the club. */
export function askStands(s) {
  const at = id => s.squad.find(p => p.id === id), d = s.desk, p = d && at(d.who); if (!p) return false;
  return d.id === 'loanbench' ? !!p.away : !p.away && (d.other === undefined || !!at(d.other));
}

const who = s => s.squad.find(p => p.id === s.desk.who), other = s => s.squad.find(p => p.id === s.desk.other);
const noWord = s => who(s).grudge ? 'You broke the last promise you made them' : null;
/** Saying no. The proud take it badly, the quiet hardly at all. */
const letDown = (p, by) => feel(p, by * (is(p, 'proud') ? 1.6 : is(p, 'quiet') ? 0.5 : 1));
const calmer = s => { const c = here(s).find(p => p.id === s.captain && ['rock', 'joker', 'steady'].includes(natureOf(p))); return c && ![s.desk?.who, s.desk?.other].includes(c.id) ? c : roleModels(s).find(p => ![s.desk?.who, s.desk?.other].includes(p.id)); };
const promiseGames = { label: () => `Promise ${D.GAMES_NEED} games in the next ${D.GAMES_IN}`, note: () => 'On their page you can ask the manager to start them.', no: noWord, go: (s, p) => { giveWord(s, p, 'games'); return `${p.name} shakes your hand. ${D.GAMES_NEED} games in the next ${D.GAMES_IN} matches, and they will be counting.`; } };
const earnIt = { label: () => 'Tell them to earn their place', go: (s, p) => { p.sat = 0; letDown(p, -8); return is(p, 'quiet') ? `${p.name} nods and gets back to work.` : `${p.name} leaves without shutting the door.`; } };
export const ASKS = [
  { id: 'wantgames', ask: s => `${who(s).name} has not played for ${m(who(s).sat || 0)}, and wants to know why.`, opts: [
    promiseGames, earnIt,
    { label: () => 'Put them on the transfer list', no: s => who(s).borrowed ? 'They are only here on loan' : who(s).tied === s.season ? 'They can only be sold from next season' : null, go: (s, p) => { p.listed = true; p.sat = 0; feel(p, 4); return `${p.name} thinks a move might suit everyone. Clubs will start to bid.`; } }] },
  { id: 'kidgames', ask: s => `${who(s).name} is ${who(s).age} and has not played for ${m(who(s).sat || 0)}. They only want to get better.`, opts: [
    { label: () => 'Find them a club on loan', note: s => { const x = E.bestLoan(s, who(s)); return x ? `${x.club} would take them ${E.loanMost(s) > D.LOAN_TERMS[1] ? `for ${m(D.LOAN_TERMS[1])}` : 'until the summer'}. ${E.playWord(x.start)}.` : ''; }, no: s => E.lendBlock(s, who(s)), go: (s, p) => { E.lend(s, p.id, E.bestLoan(s, p), D.LOAN_TERMS[1]); feel(p, 10); return `${p.name} is off to ${p.away.club} with a bag of boots and a packed lunch.`; } },
    promiseGames, earnIt] },
  { id: 'wantdeal', ask: s => { const p = who(s); return E.underpaid(p) || p.years > 1 ? `${p.name} has improved, and is still on ${gbp(p.pay)} a match. They want a new contract.` : `${p.name}'s contract ends this season, and they would like to know where they stand.`; }, opts: [
    { label: s => { const a = E.openTalks(s, who(s)); return `Agree to ${gbp(a.wage)} a match for ${a.years} ${a.years === 1 ? 'season' : 'seasons'}`; }, go: (s, p) => { const a = E.openTalks(s, p); E.offerTerms(s, p, a.wage, a.years); return `Signed before the tea went cold. ${p.name} could not be happier.`; } },
    { label: () => `Promise talks within ${m(D.DEAL_IN)}`, note: () => 'You can haggle under Squad, then Contracts.', no: noWord, go: (s, p) => { giveWord(s, p, 'deal'); return `${p.name} will wait, but not for long.`; } },
    { label: () => 'Not now', go: (s, p) => { letDown(p, -10); return `${p.name} says that is fine. It is not fine.`; } }] },
  { id: 'wantmove', ask: s => who(s).morale < 18 ? `${who(s).name} has had enough, and hands you a transfer request.` : `${who(s).name} is too good for this division, and knows it. They want to play higher up.`, opts: [
    { label: () => 'Put them on the transfer list', go: (s, p) => { p.listed = true; feel(p, 14); return `${p.name} thanks you for being straight with them. Clubs will start to bid.`; } },
    { label: () => 'Promise them promotion this season', note: () => 'Miss out, and you have broken your word.', no: s => s.tier >= D.TIERS.length - 1 ? 'You are already in the top division' : noWord(s), go: (s, p) => { giveWord(s, p, 'up'); return `${p.name} likes the sound of that. Now you have to do it.`; } },
    { label: () => 'Refuse', go: (s, p) => { letDown(p, -14); return `${p.name} screws up the letter and leaves it on your desk.`; } }] },
  { id: 'bustup', ask: s => `${who(s).name} and ${other(s).name} had to be pulled apart at training. ${who(s).name} started it, as usual.`, opts: [
    { label: s => calmer(s) ? `Let ${calmer(s).name} sort it out` : 'Sit them both down', note: s => calmer(s) ? 'The players listen to them.' : 'You have no role model to do it for you.', go: (s, p, q) => {
      const c = calmer({ ...s, desk: { who: p.id, other: q?.id } }); if (chance(c ? 0.85 : 0.45)) { feel(p, 10); if (q) feel(q, 6); return c ? `Ten minutes with ${c.name} behind a closed door. They come out laughing.` : 'It takes an hour and most of the biscuits, but they shake hands.'; }
      cheer(s, -2); feel(p, -4); return 'They agree to disagree, loudly. The others are sick of it.'; } },
    { label: s => `Back ${other(s).name}`, go: (s, p, q) => { feel(p, -14); feel(q, 10); return `${q.name} is grateful. ${p.name} is not speaking to anyone.`; } },
    { label: s => `Fine ${who(s).name} ${gbp(Math.max(5, (who(s).pay ?? 5) * 3))}`, go: (s, p) => { s.cash += Math.max(5, (p.pay ?? 5) * 3); feel(p, -10); cheer(s, 1.5, here(s).filter(x => x !== p)); return 'The money goes on new bibs. The rest of the squad think it is about time.'; } }] },
  { id: 'mentor', ask: s => `${who(s).name} offers to take ${other(s).name} under their wing.`, opts: [
    { label: () => 'Good idea', note: s => ['trouble', 'proud'].includes(natureOf(other(s))) ? `It could knock the edges off ${other(s).name}.` : '', go: (s, p, q) => { const was = natureOf(q); q.taught = p.name; q.ability = Math.min(q.potential, q.ability + 0.8); feel(q, 8); E.tell(s, q, `Taken under the wing of ${p.name}`); if (!['trouble', 'proud'].includes(was)) return `${q.name} hangs on every word, and is better for it.`; q.nature = 'steady'; return `${q.name} turns up early and says please. Nobody can quite believe it.`; } },
    { label: () => 'Let them find their own way', go: () => 'Fair enough. The offer was kindly meant.' }] },
  { id: 'loanbench', ask: s => { const p = who(s); return `${p.name} has played ${p.away.games === 0 ? 'none' : p.away.games} of ${p.away.weeks} matches on loan at ${p.away.club}, and rings to say so.`; }, opts: [
    { label: () => 'Ring their manager', note: () => 'Slightly better than an even chance that they play more.', go: (s, p) => { p.away.word = true; if (chance(0.6)) { p.away.start = Math.min(0.9, p.away.start + 0.35); return `${p.away.club} promise to give ${p.name} a proper run in the team.`; } return `${p.away.club} say they pick their own team, thank you.`; } },
    { label: () => 'Bring them home', go: (s, p) => { E.comeHome(s, p); return `${p.name} is back in time for training.`; } },
    { label: () => 'Tell them to stick at it', go: (s, p) => { p.away.word = true; letDown(p, -6); return 'A long silence, then the pips go.'; } }] },
];
