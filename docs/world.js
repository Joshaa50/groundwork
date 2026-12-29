// The world around your club: how other sides play, who scores for them, what the board wants, what the papers say and what each player has done.
// Rules only: no DOM, no storage.
import * as D from './data.js';
import * as E from './engine.js';

const hash = t => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

/* ---------- how they play ---------- */

const PLAY_IDS = Object.keys(D.PLAYS); // saved nowhere, but adding a style changes how clubs play
/** Every club always plays the same way, so you can learn them. */
export const playOf = name => PLAY_IDS[hash(name) % PLAY_IDS.length];
/** What your approach and formation are worth against the way they play, in points of team strength. */
export const matchUp = (s, opp) => { if (s.noPlan) return 0; const p = D.PLAYS[playOf(opp)]; return p.approach[s.approach] + p.formation[s.formation]; };
/** Their best goalscorer. A new one arrives every three seasons. */
export function strikerOf(name, season) {
  const h = hash(name + Math.floor(season / 3)); if (D.EURO_CLUBS.some(c => c.name === name)) return D.EURO_NAMES[h % D.EURO_NAMES.length];
  return `${D.FIRST_NAMES[h % D.FIRST_NAMES.length]} ${D.LAST_NAMES[(h >>> 7) % D.LAST_NAMES.length]}`;
}

/* ---------- the season as a whole ---------- */

export const cupWinsNow = s => s.cup.round - (s.cup.out ? 1 : 0);
/** What the board can ask for. `n` is saved with each aim. `late` ones can be worked out part-way through a season. */
export const AIMS = {
  finish: { late: true, text: a => a.n === 1 ? 'Win the league' : `Finish ${ord(a.n)} or better`, got: (s, a) => E.position(s) <= a.n ? 1 : 0, of: () => 1, ends: true },
  goals: { late: true, text: a => `Score ${a.n} league goals`, got: s => s.table[0].gf, of: a => a.n },
  cup: { late: true, text: a => a.n === 1 ? 'Win a cup tie' : `Win ${a.n} cup ties`, got: s => cupWinsNow(s), of: a => a.n },
  clean: { text: a => `Keep ${a.n} clean sheets`, got: s => s.tally.clean, of: a => a.n },
  home: { text: a => `Win ${a.n} home league matches`, got: s => s.tally.home, of: a => a.n },
  derby: { text: a => `Beat ${a.rival}`, got: s => s.tally.derby, of: () => 1 },
  run: { text: a => `Win ${a.n} in a row`, got: s => s.tally.run, of: a => a.n },
  away: { text: a => `Win ${a.n} away league matches`, got: s => s.tally.away, of: a => a.n },
};
export const aimText = a => AIMS[a.id].text(a);
export function aimsNow(s) {
  return s.aims.map(a => { const A = AIMS[a.id], got = Math.min(A.got(s, a), A.of(a)); return { ...a, text: aimText(a), got, of: A.of(a), done: got >= A.of(a), ends: !!A.ends }; });
}
export const aimPay = s => Math.round(D.TIERS[s.tier].prize * D.AIM_PAY / 10) * 10;
/** Where the papers expect you to finish: the strength of the squad with everyone fresh, and how you did last time if you stayed in this league. */
export function predicted(s) {
  const us = E.ratings({ ...s, squad: s.squad.map(p => ({ ...E.neutral(p), fitness: 80 })) }).all;
  const rank = 1 + s.table.filter(t => !t.me && t.str > us).length, last = s.history.at(-1);
  return last?.tier === s.tier && (last.club ?? s.name) === s.name && last.season === s.season - 1 ? Math.round((rank + last.pos) / 2) : rank;
}
/** The change this season brings, if any. It has to come before the papers make up their minds. */
function twist(s) {
  if (s.season < 2 || E.between(0, 1) > 0.8) return null;
  const id = E.pick(Object.keys(D.TWISTS).filter(k => k !== s.lastTwist)), order = s.table.filter(t => !t.me).sort((a, b) => a.str - b.str); s.lastTwist = id;
  if (id !== 'rich' && id !== 'crisis') return { id };
  const t = id === 'rich' ? E.pick(order.slice(0, 6)) : E.pick(order.slice(-6)); t.str = E.clamp(t.str + (id === 'rich' ? 6 : -6), 15, 95);
  return { id, club: t.name };
}
export const twistOn = (s, id) => s.twist?.id === id;
export function newWorldSeason(s, late = false) {
  s.twist = late ? null : twist(s);
  const pos = predicted(s), good = (12 - pos) / 11, n = (lo, hi) => Math.round(lo + (hi - lo) * good);
  s.tipped = pos; s.tally = { clean: 0, home: 0, away: 0, derby: 0, run: 0 }; s.lastRound = [];
  s.stars = Object.fromEntries(s.table.filter(t => !t.me).map(t => [t.name, { name: strikerOf(t.name, s.season), goals: 0 }]));
  const all = { goals: n(24, 48), cup: Math.min(3, 1 + Math.floor(s.tier / 3)), clean: n(3, 8), home: n(3, 9), away: n(2, 7), derby: 1, run: n(2, 5) };
  const pool = E.shuffle(Object.keys(all).filter(k => !late || AIMS[k].late)).slice(0, 2);
  s.aims = ['finish', ...pool].map(id => ({ id, n: id === 'finish' ? Math.max(1, Math.min(10, pos - 1)) : all[id], ...(id === 'derby' ? { rival: s.rival } : {}) }));
  s.squad.forEach(p => { p.seasonStars = 0; p.from = p.ability; });
}
/** Fills in what a club saved before all this is missing. */
export function upgradeWorld(s) {
  s.met ??= {}; s.scrapbook ??= []; s.later ??= []; s.lastHeads ??= []; s.fast ??= false;
  s.stats.perfect ??= 0; s.stats.aims ??= 0;
  if (s.table && !s.aims) newWorldSeason(s, s.round > 0);
}
/** The leading scorers in the division, yours and theirs. */
export function goldenBoot(s, n = 5) {
  return [...s.squad.filter(p => p.goals && !p.away).map(p => ({ name: p.name, club: s.name, goals: p.goals, me: true, id: p.id })),
    ...Object.entries(s.stars).map(([club, x]) => ({ name: x.name, club, goals: x.goals }))].sort((a, b) => b.goals - a.goals || (b.me ? 1 : 0) - (a.me ? 1 : 0)).slice(0, n);
}
/** What the run-in means: what is won, what is lost, and what the next match could settle. Quiet until six matches are left. */
export function stakes(s) {
  if (s.playoff && !s.seasonEnd) return { big: true, text: s.playoff.round ? 'The final. Win this and you are promoted.' : 'Win this and you are one match from promotion.' };
  if (E.euroDue(s)) {
    const k = E.euroStage(s), me = E.euroTable(s).findIndex(t => t.me);
    return k === 3 ? { big: true, text: 'The European Cup final. Win this and you are champions of Europe.' } : k ? { big: true, text: `Win this and you are in the European ${D.EURO_STAGES[k + 1].toLowerCase()}.` } : s.euro.n === 2 ? { big: true, text: `Last group match. You are ${ord(me + 1)}, and the top two go through.` } : null;
  }
  if (E.cupDue(s)) return null; // a cup tie settles nothing in the league
  const left = s.fixtures.length - s.round; if (s.seasonEnd || left > 6 || left < 1) return null;
  const me = s.table[0].pts, others = s.table.filter(t => !t.me).map(t => t.pts), top = s.tier === D.TIERS.length - 1;
  // `k` places are safe: count who could still catch a total, and who is already past it.
  const sure = (pts, k) => others.filter(p => p + 3 * left >= pts).length < k, gone = (pts, k) => others.filter(p => p > pts).length >= k;
  const best = r => me + r + 3 * (left - 1);
  if (sure(me, 1)) return { good: true, text: top ? 'You are champions, whatever happens now.' : 'The title is yours, whatever happens now.' };
  if (sure(me + 3, 1)) return { big: true, text: 'Win this and the title is yours.' };
  if (!top) {
    if (sure(me, 2)) return { good: true, text: 'Promotion is certain. Only the title is left to settle.' };
    if (sure(me + 3, 2)) return { big: true, text: 'Win this and you are promoted.' };
    if (!sure(me, 6) && sure(me + 3, 6) && gone(me + 3 * left, 2)) return { big: true, text: 'Win this and you are in the play-offs.' };
    if (gone(me + 3 * left, 2) && !gone(best(3), 6) && gone(best(1), 6)) return { big: true, text: 'Only a win keeps the play-offs alive.' };
    if (!gone(best(3), 2) && gone(best(1), 2)) return { big: true, text: 'Only a win keeps the top two in reach.' };
  } else if (!gone(best(3), 1) && gone(best(1), 1)) return { big: true, text: 'Only a win keeps the title alive.' };
  if (s.tier) {
    if (gone(me + 3 * left, 10)) return { bad: true, text: 'You are going down. Play the rest for pride.' };
    if (gone(best(1), 10)) return { big: true, bad: true, text: 'Lose or draw this and you are relegated.' };
    if (E.position(s) >= 8 && sure(me + 3, 10) && !sure(me, 10)) return { big: true, text: 'Win this and you are safe from relegation.' };
  }
  const order = E.standings(s), pos = E.position(s), line = top ? 1 : 2;
  if (pos <= line) return { text: `${left} to go, and ${me - order[line].pts || 'no'} ${me - order[line].pts === 1 ? 'point' : 'points'} clear of ${ord(line + 1)}.` };
  if (!gone(me + 3 * left, line)) return { text: `${left} to go, ${order[line - 1].pts - me || 'no'} ${order[line - 1].pts - me === 1 ? 'point' : 'points'} off ${top ? 'the top' : 'the top two'}.${!top && pos <= 6 ? ' You are in the play-off places.' : ''}` };
  if (!top && pos <= 8 && !gone(me + 3 * left, 6)) return pos <= 6 ? { text: `${left} to go, and you are in the play-off places.` } : { text: `${left} to go, ${order[5].pts - me || 'no'} ${order[5].pts - me === 1 ? 'point' : 'points'} off the play-offs.` };
  if (s.tier && pos >= 9) return { bad: pos > 10, text: pos > 10 ? `${left} to go, ${order[9].pts - me || 'no'} ${order[9].pts - me === 1 ? 'point' : 'points'} from safety.` : `${left} to go, ${me - order[10].pts || 'no'} ${me - order[10].pts === 1 ? 'point' : 'points'} above the drop.` };
  return null;
}

/* ---------- players' stories ---------- */

/** Adds a line to a player's story. The first is always kept, then the latest ones. */
export function tell(s, p, text) { p.story ??= []; p.story.push([s.season, text]); if (p.story.length > 9) p.story.splice(1, 1); }
export const nickname = p => { const a = D.NICKNAMES[p.pos]; return a[hash(p.name) % a.length]; };

/* ---------- after a match ---------- */

const HEADS = [
  ['playup', x => x.po?.final && x.res === 'W', ['{US} ARE GOING UP', 'PROMOTED, THE HARD WAY', 'NINETY MINUTES THAT CHANGED {GROUND}']],
  ['playlost', x => x.po && x.res === 'L', ['SO NEAR, SO FAR', 'PLAY-OFF HEARTBREAK FOR {US}', '{THEM} END THE DREAM']],
  ['playsemi', x => x.po && x.res === 'W', ['ONE MORE WIN', '{US} ARE IN THE FINAL', '{THEM} BEATEN, AND NOW THE BIG ONE']],
  ['eurowon', x => x.eu?.won, ['{US} ARE KINGS OF EUROPE', 'CHAMPIONS OF EUROPE', '{GROUND} TO THE TOP OF EUROPE']],
  ['euroout', x => x.eu?.out, ['EUROPEAN ADVENTURE OVER', '{THEM} END THE EUROPEAN DREAM', 'PASSPORTS BACK IN THE DRAWER']],
  ['euroon', x => x.eu?.through, ['{US} MARCH ON IN EUROPE', 'WHERE TO NEXT?', 'EUROPE KNOWS THE NAME OF {US} NOW']],
  ['euronight', x => x.eu && x.res === 'W', ['A FAMOUS EUROPEAN NIGHT', '{THEM} BEATEN IN EUROPE', '{US} CONQUER {THEM}']],
  ['cupwon', x => x.cup?.won, ['{US} LIFT THE CUP', 'IT IS COMING HOME TO {GROUND}', 'CUP KINGS']],
  ['giant', x => x.cup?.giant, ['GIANTS FELLED BY {US}', '{THEM} SENT PACKING', 'DAVID 1, GOLIATH 0', 'WHO ARE {US}? {THEM} KNOW NOW']],
  ['derbywin', x => x.derby && x.res === 'W', ['THE TOWN IS OURS', '{THEM} SILENCED IN THE DERBY', 'BRAGGING RIGHTS TO {US}', 'DERBY DELIGHT']],
  ['derbyloss', x => x.derby && x.res === 'L', ['DERBY DESPAIR', '{THEM} WILL NOT LET US FORGET THIS', 'DAY TO FORGET AGAINST THE RIVALS']],
  ['late', x => x.res === 'W' && x.gf - x.ga === 1 && x.last?.min >= 84 && !x.last.side, ['{P} AT THE DEATH', 'LAST-GASP {P} SINKS {THEM}', 'BEDLAM IN THE {MIN}TH MINUTE', 'NEVER IN DOUBT, SAYS NOBODY']],
  ['hat', x => x.hero?.n >= 3, ['{P} HITS {N}', 'THE {P} SHOW', '{P} KEEPS THE MATCH BALL', 'CAN ANYONE STOP {P}?']],
  ['comeback', x => x.res === 'W' && x.behind, ['DOWN BUT NOT OUT', 'WHAT A TURNAROUND', '{US} COME FROM BEHIND TO SINK {THEM}', 'WHATEVER WAS SAID AT HALF TIME, BOTTLE IT']],
  ['thump', x => x.gf - x.ga >= 3, ['{SCORE} AND IT COULD HAVE BEEN MORE', '{THEM} TAKEN APART', '{US} RUN RIOT', 'SCOREBOARD MAN ASKS FOR PAY RISE']],
  ['thrash', x => x.ga - x.gf >= 3, ['{SCORE}. LET US NEVER SPEAK OF IT', 'A LONG AFTERNOON FOR {US}', 'DEFENCE GOES MISSING, POLICE INFORMED', 'KEEPER TREATED FOR SORE BACK']],
  ['run', x => x.streak >= 4, ['{STREAK} IN A ROW FOR {US}', '{US} CANNOT STOP WINNING', 'WHO WILL STOP {US}?', 'UNSTOPPABLE']],
  ['cupout', x => x.cup && x.res === 'L', ['CUP DREAM OVER', '{THEM} END THE CUP RUN', 'NO WEMBLEY THIS YEAR']],
  ['cupthrough', x => x.cup && x.res === 'W', ['{US} IN THE HAT', 'THE CUP RUN GOES ON', '{THEM} KNOCKED OUT BY {US}']],
  ['latepoint', x => x.res === 'D' && x.last?.min >= 84 && !x.last.side, ['{P} RESCUES A POINT', 'SAVED BY {P}', 'A POINT SNATCHED FROM THE FIRE']],
  ['heart', x => x.last?.min >= 84 && x.last.side, ['LATE HEARTBREAK FOR {US}', '{MIN}TH-MINUTE AGONY', 'SO CLOSE, SO CRUEL']],
  ['top', x => x.pos === 1 && x.was > 1, ['TOP OF THE LEAGUE', 'LOOK WHO IS TOP', 'NOSEBLEEDS AT {GROUND}']],
  ['zone', x => x.pos <= 2 && x.was > 2, ['{US} BREAK INTO THE TOP TWO', 'PROMOTION TALK STARTS HERE']],
  ['drop', x => x.pos >= 11 && x.was < 11, ['{US} SLIP INTO TROUBLE', 'ALARM BELLS AT {GROUND}']],
  ['slump', x => x.dry >= 5 && x.res !== 'W', ['STILL WAITING FOR A WIN', 'WHEN WILL IT END?', '{DRY} WITHOUT A WIN, AND FANS WANT ANSWERS']],
  ['ended', x => x.dry >= 5 && x.res === 'W', ['AT LAST', 'THE WAIT IS OVER', 'REMEMBER THIS FEELING?']],
  ['upset', x => x.res === 'W' && x.tough, ['NOBODY SAW THAT COMING', '{US} SHOCK {THEM}', 'BOOKIES IN TEARS AS {US} WIN']],
  ['blank', x => x.gf + x.ga === 0, ['NO GOALS, NO COMPLAINTS, NO MEMORY OF IT', 'THE PIES WERE GOOD, AT LEAST', 'TWO BANKS OF FOUR AND A NICE SIT DOWN']],
  ['clean', x => x.res === 'W' && x.ga === 0, ['SHUT OUT', '{US} KEEP THE DOOR LOCKED', 'NOTHING GETS PAST {US}', 'JOB DONE AGAINST {THEM}']],
  ['win', x => x.res === 'W', ['{P} DOES THE DAMAGE', 'THREE POINTS FOR {US}', '{US} EDGE PAST {THEM}', '{THEM} HAVE NO ANSWER', 'SMILES ALL ROUND AT {GROUND}', 'ANOTHER GOOD DAY AT THE OFFICE']],
  ['draw', x => x.res === 'D', ['HONOURS EVEN', '{US} AND {THEM} CANNOT BE SEPARATED', 'A POINT IS A POINT', 'SHARED SPOILS']],
  ['loss', () => true, ['{THEM} TAKE THE POINTS', 'NOT OUR DAY', 'BACK TO THE TRAINING PITCH', '{US} FALL SHORT', 'CHAIRMAN SEEN KICKING A BUCKET', 'ONE TO LEARN FROM']],
];
const VOICES = {
  W: ['I was here when we could not beat an egg.', 'My voice has gone and I regret nothing.', 'Best pound I ever spent. The match was good too.', 'I told my boss I had the dentist. Worth it.', 'I have kissed a stranger. He supports us too, so it is fine.', 'Can we play them every week?', 'My dog barked at the right moments all game.', 'I had written us off by half past three. I take it back.'],
  D: ['I have seen worse. I have also seen better, but I have seen worse.', 'Fair result. Do not tell anyone I said that.', 'I came for the pie and stayed for the point.', 'My nan would have buried that chance.', 'We take that and we move on.'],
  L: ['I am never coming back. See you next week.', 'I have been let down by better teams than this.', 'The referee needs his eyes tested, and so do our lot.', 'At least the rain stopped.', 'I blame the new socks.', 'It is the hope that gets you.', 'We go again. I hate that phrase, but we go again.'],
};
const NAMES = ['Barry, Row F', 'Maureen, season ticket 14', 'Little Dev, age 9', 'Big Sue by the burger van', 'Gaz, away end', 'The man with the trumpet', 'Pat, who has seen it all', 'Doreen, tea hut'];
const fresh = (s, list) => { const left = list.filter(t => !s.lastHeads.includes(hash(t))), t = E.pick(left.length ? left : list); s.lastHeads = [...s.lastHeads, hash(t)].slice(-40); return t; };

/** Keeps the league's memory after a match, and says what the papers made of it. `x` is the match as `finishMatch` saw it. */
export function afterWorld(s, m, x) {
  const row = s.met[m.opp] ??= { w: 0, d: 0, l: 0 }; row[{ W: 'w', D: 'd', L: 'l' }[x.res]]++; row.last = `${m.gf}–${m.ga}`;
  const theirs = m.events.filter(e => e.goal && e.side), star = theirs.filter(e => e.star).length; row.star = (row.star || 0) + star;
  if (!m.cup && !m.po && !m.eu) {
    s.lastRound = [{ h: m.home ? s.name : m.opp, a: m.home ? m.opp : s.name, hg: m.home ? m.gf : m.ga, ag: m.home ? m.ga : m.gf, me: true }, ...x.played.map(({ h, a, hg, ag }) => ({ h, a, hg, ag }))];
    if (s.stars[m.opp]) s.stars[m.opp].goals += star;
    for (const g of x.played) for (const [club, n] of [[g.h, g.hg], [g.a, g.ag]]) for (let i = 0; i < n; i++) if (s.stars[club] && E.between(0, 1) < D.STAR_SHARE) s.stars[club].goals++;
    if (!m.ga) s.tally.clean++;
    if (x.res === 'W') { s.tally[m.home ? 'home' : 'away']++; if (m.derby) s.tally.derby++; }
  }
  s.tally.run = Math.max(s.tally.run, s.streak);
  // Who did what, for the papers and for the players' own stories.
  const mine = m.events.filter(e => e.goal && !e.side && e.who), count = {}; mine.forEach(e => { count[e.who] = (count[e.who] || 0) + 1; });
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0], goals = m.events.filter(e => e.goal); let us = 0, them = 0, behind = false;
  goals.forEach(e => { e.side ? them++ : us++; if (them > us) behind = true; });
  const last = goals.at(-1), before = s.form.slice(0, -1); let dry = 0; while (dry < before.length && before.at(-1 - dry) !== 'W') dry++;
  const f = { ...x, po: m.po, gf: m.gf, ga: m.ga, derby: m.derby, last, behind, hero: top && { name: top[0], n: top[1] }, pos: E.position(s), streak: s.streak, dry: x.res === 'W' ? dry : dry + 1, tough: x.edge < -6 };
  if (m.cup || m.po || m.eu) f.was = f.pos;
  const [id, , set] = HEADS.find(h => h[1](f)), usable = set.filter(t => !t.includes('{P}') || f.hero), sur = n => n.split(' ').at(-1);
  const text = fresh(s, usable.length ? usable : ['{US} AND {THEM}, ALL OVER']).replaceAll('{US}', s.name).replaceAll('{THEM}', m.opp).replaceAll('{GROUND}', s.ground).replaceAll('{P}', sur(['late', 'latepoint'].includes(id) ? last?.who || '' : f.hero?.name || ''))
    .replaceAll('{N}', ['', '', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'][f.hero?.n] || String(f.hero?.n)).replaceAll('{SCORE}', `${m.gf}–${m.ga}`).replaceAll('{MIN}', last?.min).replaceAll('{STREAK}', s.streak).replaceAll('{DRY}', f.dry).toUpperCase();
  const press = { id, text, fan: fresh(s, VOICES[x.res]), by: E.pick(NAMES) };
  if (['eurowon', 'cupwon', 'giant', 'hat'].includes(id) || (id === 'derbywin' && m.gf - m.ga > 1) || (id === 'thump' && m.gf - m.ga > 4)) clip(s, text, `${m.gf}–${m.ga} against ${m.opp}`);
  const names = [];
  for (const q of m.xi) {
    const p = s.squad.find(y => y.id === q.id); if (!p) continue;
    const n = count[p.name] || 0, scoreline = `${m.gf}–${m.ga} against ${m.opp}`;
    if (p.total === 1) tell(s, p, `${p.home ? 'Came through the academy and made their' : 'Made their'} debut, ${scoreline}`);
    if (n && p.scored === n) tell(s, p, `First goal for the club, against ${m.opp}`);
    if (n >= 3) tell(s, p, `Scored ${n} against ${m.opp}`);
    if (n && m.derby && x.res === 'W') tell(s, p, `Scored in the derby win over ${m.opp}`);
    if (x.eu?.won) tell(s, p, 'Won the European Cup'); else if (x.cup?.won) tell(s, p, 'Won the cup'); else if (n && x.cup?.giant) tell(s, p, `Scored as ${m.opp} were knocked out of the cup`);
    if (!p.nick && !names.length && ((p.total || 0) >= 40 || (p.scored || 0) >= 15)) { p.nick = nickname(p); tell(s, p, `The fans started calling them ${p.nick}`); names.push({ name: p.name, nick: p.nick }); }
  }
  for (const k of x.marks) { const p = s.squad.find(y => y.name === k.name); if (p) tell(s, p, `Reached ${k.n} ${k.what} for the club`); }
  return { press, names };
}
export function clip(s, text, sub) { s.scrapbook.unshift({ season: s.season, text, sub }); s.scrapbook.length = Math.min(s.scrapbook.length, 20); }

/* ---------- the end of a season ---------- */

/** Awards, what the board thought, and who else moves. Adds to `s.seasonEnd` and pays what is due. */
export function endWorldSeason(s, order) {
  const e = s.seasonEnd, T = D.TIERS[e.tier], played = s.squad.filter(p => p.apps >= 5), pay = aimPay(s);
  e.tipped = s.tipped;
  e.aims = aimsNow(s).map(a => ({ text: a.text, done: a.done })); const hit = e.aims.filter(a => a.done).length;
  e.aimPay = hit * pay; s.cash += e.aimPay; s.stats.aims += hit;
  if (hit === e.aims.length) { e.perfect = Math.round(pay / 2 / 10) * 10; s.wallet += e.perfect; s.stats.perfect++; }
  const boot = goldenBoot(s, 1)[0], by = f => [...played].sort((a, b) => f(b) - f(a))[0];
  const best = by(p => p.goals * (p.pos === 'FWD' ? 1 : 1.4) + (p.seasonStars || 0) * 2.5 + p.apps * 0.12), grown = by(p => p.ability - (p.from ?? p.ability));
  e.awards = []; const kid = [...played].filter(p => p.age <= 21).sort((a, b) => (b.ability + b.goals + (b.seasonStars || 0) * 2) - (a.ability + a.goals + (a.seasonStars || 0) * 2))[0];
  if (best) { e.awards.push({ what: 'Player of the season', id: best.id, name: best.name, why: `${best.apps} games, ${best.goals} ${best.goals === 1 ? 'goal' : 'goals'}` }); tell(s, best, `Voted player of the season in the ${T.name}`); }
  if (grown && grown !== best && grown.ability - (grown.from ?? grown.ability) >= 1) e.awards.push({ what: 'Most improved', id: grown.id, name: grown.name, why: `Ability up from ${Math.floor(grown.from)} to ${Math.floor(grown.ability)}` });
  if (kid && !e.awards.some(a => a.id === kid.id)) e.awards.push({ what: 'Young player of the season', id: kid.id, name: kid.name, why: `Age ${kid.age}, ${kid.apps} games` });
  if (boot?.goals) { e.boot = boot; if (boot.me) { const p = s.squad.find(q => q.id === boot.id); tell(s, p, `Won the golden boot with ${boot.goals} goals`); } }
  if (e.pos === 1 || e.move > 0) s.squad.filter(p => p.apps >= 5).forEach(p => tell(s, p, e.pos === 1 ? `Champions of the ${T.name}` : `Promoted from the ${T.name}`));
  if (e.pos === 1) clip(s, `${s.name} ARE CHAMPIONS`.toUpperCase(), `${T.name}, ${order[e.pos - 1].pts} points`); else if (e.move > 0) clip(s, 'GOING UP'.toUpperCase(), `Promoted from the ${T.name}`);
  if (e.playoff?.won) clip(s, 'UP THROUGH THE PLAY-OFFS', `Promoted from the ${T.name}`);
  const clubs = (a, b) => order.slice(a, b).filter(t => !t.me).map(t => t.name);
  e.up = e.tier < D.TIERS.length - 1 ? [...clubs(0, 2), ...(e.playoff?.winner && e.playoff.winner !== s.name ? [e.playoff.winner] : [])] : []; e.down = e.tier > 0 ? clubs(10, 12) : [];
}
/** Other clubs go up and down too, in your division and in the ones you can't see. Every swap is one for one, so no division changes size. */
export function moveClubs(s) {
  const e = s.seasonEnd, done = new Set();
  const swap = (lower, i, j) => { // club i of the lower division for club j of the one above
    const a = s.pools[lower], b = s.pools[lower + 1], up = a[i], down = b[j]; if (!up || !down || done.has(up.name) || done.has(down.name)) return;
    const fit = (x, t) => { const [lo, hi] = D.TIERS[t].strength; x.str = E.clamp(x.str, lo, hi); };
    fit(up, lower + 1); fit(down, lower); a[i] = down; b[j] = up; done.add(up.name).add(down.name);
  };
  const ends = (t, strong) => { const p = s.pools[t], free = p.map((x, i) => i).filter(i => !done.has(p[i].name) && p[i].name !== s.rival); return free.sort((x, y) => strong ? p[y].str - p[x].str : p[x].str - p[y].str)[0]; };
  for (const n of e.up || []) swap(e.tier, s.pools[e.tier].findIndex(t => t.name === n), ends(e.tier + 1, false));
  for (const n of e.down || []) swap(e.tier - 1, ends(e.tier - 1, true), s.pools[e.tier].findIndex(t => t.name === n));
  for (let t = 0; t < s.pools.length - 1; t++) if (t !== e.tier && t + 1 !== e.tier) swap(t, ends(t, true), ends(t + 1, false));
}
