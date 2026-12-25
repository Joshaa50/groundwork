// What happened in a match and how each player did: possession, shots, chances and a mark out of ten.
// Everything here is counted from what the match did. Nothing is made up afterwards, and none of it changes who wins.
// While a match is on, `m.ball` is minutes with the ball, `m.chances` how likely each chance was to go in, and `m.did` what each player has done.
import * as D from './data.js';
import * as E from './engine.js';

/* ---------- numbers ---------- */

export const OPEN_CHANCE = 1 / 9;             // how often an ordinary shot goes in, on average
const CHANCE_LEAST = 0.03, CHANCE_BEND = 3.2; // most shots are hopeful and a few are very good, around that average
const SAVED = 0.24, BLOCKED = 0.25;           // of shots that don't go in: stopped by the keeper, stopped by a defender. The rest miss
const SET_UP = 0.75;                          // shots a team-mate makes
const BALL_STEP = 0.011;                      // share of the ball for each point of team strength between the sides
const BALL_PLAN = { defend: -0.06, balanced: 0, attack: 0.04 }, BALL_STYLE = { press: -0.02, wall: 0.08, long: 0.06, pass: -0.07, open: 0 };
const KEEP_REPORTS = 5, KEEP_MARKS = 5;
// What each thing is worth in a player's mark. `goalIn` and `clean` depend on the position.
const MARK = { base: { GK: 6.65, DEF: 6.8, MID: 6.5, FWD: 6.6 }, W: 0.35, D: 0, L: -0.3, goal: 0.9, assist: 0.6, made: 0.07, onTarget: 0.12, missed: -0.35, save: 0.16, block: 0.2, beaten: -0.3, yellow: -0.25, red: -1.5,
  goalIn: { GK: -0.28, DEF: -0.16, MID: -0.06, FWD: 0 }, clean: { GK: 0.5, DEF: 0.4, MID: 0.15, FWD: 0 }, better: 0.02, betterMost: 0.4 };

/* ---------- during the match ---------- */

const NONE = { shots: 0, on: 0, goals: 0, assists: 0, made: 0, saves: 0, blocks: 0, beaten: 0, in: 0, missed: 0 };
export function openStats(m) { m.ball ??= [0, 0]; m.chances ??= [[], []]; m.onTarget ??= [0, 0]; m.did ??= {}; m.calls ??= [0, 0]; return m; }
const did = (m, id) => m.did[id] ??= {};
const add = (m, id, k, n = 1) => { if (id !== undefined && id !== null) { const d = did(m, id); d[k] = (d[k] || 0) + n; } };
export const didOf = (m, id) => ({ ...NONE, ...m.did[id] });
const round3 = v => Math.round(v * 1000) / 1000;

/** How good an ordinary chance is. The average is exactly OPEN_CHANCE, so goals come as often as if every shot were the same. */
export const chanceOf = u => CHANCE_LEAST + (OPEN_CHANCE - CHANCE_LEAST) * (CHANCE_BEND + 1) * Math.pow(u, CHANCE_BEND);

/** The share of the ball you should see: the strengths the match is using right now, your approach and the way they play. */
export const ballShare = (s, m) => E.clamp(0.5 + ((m.att + m.def) / 2 - m.str) * BALL_STEP + BALL_PLAN[s.approach] + (BALL_STYLE[E.playOf(m.opp)] || 0), 0.22, 0.78);
/** Who had the ball this minute. A side that got a shot away must have had it. */
export function keepBall(s, m, shotBy) {
  const side = shotBy ?? (E.between(0, 1) < ballShare(s, m) ? 0 : 1);
  m.ball[side]++; m.has = side;
}

const MAKES = { GK: 0.05, DEF: 0.7, MID: 2.4, FWD: 1.3 }, STOPS = { GK: 0, DEF: 3, MID: 1, FWD: 0.15 };
/** Someone on the pitch, more likely the higher `weigh` puts them. */
function choose(s, m, weigh) {
  const all = m.xi.map(x => ({ x, p: s.squad.find(p => p.id === x.id) })).filter(o => o.p).map(o => ({ ...o, w: weigh(o.p, o.x.pos) })), sum = all.reduce((t, o) => t + o.w, 0);
  if (!(sum > 0)) return null;
  let r = E.between(0, 1) * sum; for (const o of all) if ((r -= o.w) <= 0) return o.p;
  return all.at(-1).p;
}
const stopper = (s, m) => choose(s, m, (p, pos) => STOPS[pos] * E.skill(p, 'Tackling'));
const keeper = m => m.xi.find(x => x.pos === 'GK')?.id;

/**
 * Writes down one shot and says how it ended. `chance` is how likely it was to go in. `open` is a shot a team-mate could have set up.
 * `blame` is false when a goal was down to the chairman's choice, not a defender. Returns { how, by } for the commentary.
 */
export function shot(s, m, { side, goal, chance, p, open = true, blame = true, count = true }) {
  if (count) m.chances[side].push(round3(chance));
  const r = E.between(0, 1), how = goal ? 'goal' : r < SAVED ? 'save' : r < SAVED + BLOCKED ? 'block' : 'wide';
  if (goal || how === 'save') m.onTarget[side]++;
  if (side) {
    if (goal) { m.xi.forEach(x => add(m, x.id, 'in')); if (blame) add(m, stopper(s, m)?.id, 'beaten'); return { how }; }
    if (how === 'save') { add(m, keeper(m), 'saves'); return { how }; }
    if (how === 'block') { const b = stopper(s, m); add(m, b?.id, 'blocks'); return { how, by: b?.name }; }
    return { how };
  }
  add(m, p.id, 'shots'); if (goal) add(m, p.id, 'goals'); else did(m, p.id).missed = round3((did(m, p.id).missed || 0) + chance);
  if (goal || how === 'save') add(m, p.id, 'on');
  const by = open && E.between(0, 1) < SET_UP ? choose(s, m, (q, pos) => q === p ? 0 : MAKES[pos] * (E.skill(q, 'Passing') + E.skill(q, 'Vision'))) : null;
  if (by) add(m, by.id, goal ? 'assists' : 'made');
  return { how, by: goal ? by?.name : undefined };
}

/* ---------- marks ---------- */

/** Everyone who has played, with their position, minutes and mark so far. The best comes first. */
export function marksOf(s, m) {
  const score = m.gf > m.ga ? 'W' : m.gf < m.ga ? 'L' : 'D', on = m.xi.map(x => ({ ...x, mins: m.min - (x.on || 0) })), off = (m.off || []).map(x => ({ ...x, mins: x.min, gone: true }));
  return [...on, ...off].map(x => {
    const p = s.squad.find(q => q.id === x.id); if (!p) return null;
    const pos = x.pos || p.pos, d = didOf(m, x.id), part = Math.min(1, x.mins / 60), red = (m.reds || []).some(r => r.id === x.id), yellow = (m.booked || []).includes(x.id);
    const v = MARK.base[pos] + part * (MARK[score] + E.clamp((E.effective(p, pos) - m.str) * MARK.better, -MARK.betterMost, MARK.betterMost) + (d.in || m.min < 60 || x.mins < 60 ? 0 : MARK.clean[pos]))
      + d.goals * MARK.goal + d.assists * MARK.assist + d.made * MARK.made + (d.on - d.goals) * MARK.onTarget + d.missed * MARK.missed
      + d.saves * MARK.save + d.blocks * MARK.block + d.beaten * MARK.beaten + d.in * MARK.goalIn[pos] + (yellow ? MARK.yellow : 0) + (red ? MARK.red : 0);
    return { id: x.id, name: p.name, pos, mins: x.mins, gone: !!x.gone, mark: Math.round(E.clamp(v, 3, 10) * 10) / 10, exact: v, yellow, red, ...d };
  }).filter(Boolean).sort((a, b) => b.exact - a.exact);
}

/* ---------- the report ---------- */

export const expected = list => list.reduce((t, q) => t + q, 0);
/** How many goals a set of chances gives, as the likelihood of 0, 1, 2 and so on. */
function spread(list) {
  let out = [1];
  for (const q of list) { const n = new Array(out.length + 1).fill(0); out.forEach((v, i) => { n[i] += v * (1 - q); n[i + 1] += v * q; }); out = n; }
  return out;
}
/** Take the same chances again: how often would you win, draw and lose? Worked out exactly. */
export function replay([us, them]) {
  const a = spread(us), b = spread(them), out = [0, 0, 0];
  a.forEach((x, i) => b.forEach((y, j) => { out[i > j ? 0 : i === j ? 1 : 2] += x * y; }));
  return out;
}
/** The team figures, for a match being played or one that is over. */
export function teamStats(m) {
  const all = m.ball[0] + m.ball[1], ball = all ? Math.round(m.ball[0] / all * 100) : 50;
  return { ball: [ball, 100 - ball], shots: [...m.shots], on: [...m.onTarget], worth: m.chances.map(c => Math.round(expected(c) * 100) / 100) };
}
/** Files a finished match: a mark for every player, season totals, and a report to look back on. `m.xi` is as it was at the whistle. */
export function fileMatch(s, m, res) {
  const players = marksOf(s, m).map(({ exact, gone, ...x }) => x), t = teamStats(m);
  const what = m.eu ? 'European Cup' : m.cup ? 'Cup' : m.po ? 'Play-off' : 'League';
  const report = { season: s.season, what, opp: m.opp, home: m.home, neutral: !!(m.po?.final || m.eu?.neutral), gf: m.gf, ga: m.ga, res, ...t, again: replay(m.chances).map(round3), calls: [...m.calls], reds: (m.reds || []).map(r => m.off.find(o => o.id === r.id)?.at).filter(v => v !== undefined), theirRed: !!m.theirRed,
    str: [Math.round(E.ratings(s, m.first?.map(x => ({ p: s.squad.find(p => p.id === x.id), pos: x.pos })).filter(x => x.p)).all * 10) / 10, Math.round((m.str + (m.theirRed ? D.SHORT_MAN : 0)) * 10) / 10], fit: m.fit, players };
  report.why = reasons(report);
  s.matchLog = [report, ...(s.matchLog || [])].slice(0, KEEP_REPORTS);
  const y = s.statSum; y.n++; for (const k of ['ball', 'shots', 'on', 'worth']) t[k].forEach((v, i) => { y[k][i] = Math.round((y[k][i] + v) * 100) / 100; }); y.goals[0] += m.gf; y.goals[1] += m.ga;
  for (const x of players) {
    const p = s.squad.find(q => q.id === x.id), a = p.tally ??= { n: 0, sum: 0, assists: 0, saves: 0, blocks: 0, shots: 0, made: 0 };
    a.n++; a.sum = Math.round((a.sum + x.mark) * 10) / 10; for (const k of ['assists', 'saves', 'blocks', 'shots', 'made']) a[k] += x[k];
    p.log = [...(p.log || []), x.mark].slice(-KEEP_MARKS);
  }
  return report;
}
/** A player's average mark this season, or null before they have played. */
export const average = p => p.tally?.n ? p.tally.sum / p.tally.n : null;

/** The two or three things that best explain the result, biggest first. Each is { k, by, ... }: `k` picks the words and `by` is how much it mattered. */
export function reasons(r) {
  const out = [], say = (k, by, x = {}) => { if (by > 0) out.push({ k, by, ...x }); }, [win, draw, lose] = r.again, gap = r.str[0] - r.str[1], [us, them] = r.worth;
  if (r.res === 'L') { if (win >= 0.4 && win > lose + 0.12) say('unlucky', 3 + win, { win }); else if (lose >= 0.55) say('outplayed', 1.5 + lose); }
  if (r.res === 'W') { if (lose >= 0.4 && lose > win + 0.12) say('lucky', 3 + lose, { win }); else if (win >= 0.55) say('deserved', 1.5 + win, { win }); }
  if (r.res === 'D') { if (win >= 0.5) say('unlucky', 2 + win, { win }); else if (lose >= 0.5) say('lucky', 2 + lose, { win }); else say('even', 1); }
  if (r.reds.length) say('tenmen', r.res === 'W' ? 1.4 : 1 + (90 - r.reds[0]) / 25, { min: r.reds[0] });
  if (r.theirRed) say('theirred', r.res === 'W' ? 1.6 : 0.8);
  if (Math.abs(gap) >= 3) say(gap > 0 ? 'stronger' : 'weaker', (gap > 0) === (r.res === 'W') && r.res !== 'D' ? Math.min(2.6, 1 + Math.abs(gap) / 6) : 0.9);
  const [good, all] = r.calls; if (all >= 2) { if (good === all && r.res !== 'L') say('goodcalls', 1.9, { all }); else if (good <= all / 3 && r.res !== 'W') say('badcalls', 2.1, { good, all }); }
  if (r.fit < 65 && r.res !== 'W') say('tired', 1 + (65 - r.fit) / 12, { fit: r.fit });
  const gk = r.players.find(p => p.pos === 'GK' && p.saves >= 4); if (gk && r.res !== 'L') say('keeper', 1.3 + gk.saves / 8, { name: gk.name, n: gk.saves });
  if (r.gf < us - 1.1) say('wasteful', 1.5 + (us - r.gf) / 2); if (r.gf > us + 1.1 && r.res !== 'L') say('clinical', 1.4 + (r.gf - us) / 3);
  if (r.shots[0] <= 5 && r.res !== 'W') say('fewshots', 1.6, { n: r.shots[0] }); if (r.shots[1] >= 16 && r.ga > 1 && r.res !== 'W') say('leaky', 1.7, { n: r.shots[1] });
  // The same point is not made twice.
  const clash = [['unlucky', 'wasteful'], ['lucky', 'clinical'], ['outplayed', 'leaky'], ['wasteful', 'outplayed']];
  const kept = []; for (const x of out.sort((a, b) => b.by - a.by)) if (!clash.some(c => c.includes(x.k) && kept.some(y => c.includes(y.k)))) kept.push({ ...x, by: Math.round(x.by * 100) / 100 });
  return kept.slice(0, 3);
}

/* ---------- saves and seasons ---------- */

export const freshSums = () => ({ n: 0, goals: [0, 0], ball: [0, 0], shots: [0, 0], on: [0, 0], worth: [0, 0] });
export function newStatSeason(s) { s.statSum = freshSums(); s.squad.forEach(p => { delete p.tally; }); }
/** Clubs from before there were match stats start with none. A match that was under way counts from here on. */
export function upgradeStats(s) { s.matchLog ??= []; s.statSum ??= freshSums(); if (s.live) openStats(s.live); }
