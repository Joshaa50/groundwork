import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = () => E.newGame({ name: 'Us', colour: 'red', ground: 'x' });
const play = (s, pick = () => null) => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, pick()); } return s.live; };
const run = (s, pick) => { play(s, pick); const r = E.finishMatch(s); s.desk = null; if (s.seasonEnd) { E.renewAll(s); E.newSeason(s); } return r; };
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0), near = (a, b, by) => assert.ok(Math.abs(a - b) < by, `${a} is not within ${by} of ${b}`);

test('chances differ in quality but go in as often as before', () => {
  const N = 200000; near(sum(Array.from({ length: N }, (_, i) => E.chanceOf((i + 0.5) / N)), v => v) / N, E.OPEN_CHANCE, 1e-4); assert.ok(E.chanceOf(0) > 0 && E.chanceOf(1) < 0.5);
});
test('the figures add up to what happened in the match', () => {
  for (let i = 0; i < 150; i++) {
    const s = club(), r = run(s, () => i % 3), q = r.report, all = k => sum(q.players, p => p[k]);
    assert.equal(q.ball[0] + q.ball[1], 100); assert.equal(all('goals'), r.gf); assert.ok(all('assists') <= r.gf); assert.equal(all('shots'), q.shots[0]);
    for (const n of [0, 1]) { assert.ok(q.on[n] <= q.shots[n]); assert.ok([r.gf, r.ga][n] <= q.on[n]); }
    assert.equal(all('on'), q.on[0]); assert.equal(all('saves'), q.on[1] - r.ga); assert.ok(all('beaten') <= r.ga); assert.ok(q.players.length >= 11);
    for (const p of q.players) { assert.ok(p.mark >= 3 && p.mark <= 10, `${p.mark}`); assert.equal(s.squad.find(x => x.id === p.id).mark, p.mark); }
    { const b = q.players.find(p => p.id === r.best.id); assert.ok(b.mins >= 45 || b.goals || b.assists); assert.ok(q.players.every(p => p.mins < 45 || p.mark <= b.mark)); } assert.ok(q.why.length <= 3); near(sum(q.again, v => v), 1, 0.01);
  }
});
test('playing the chances again gives the same results on average as the matches did', () => {
  const got = [0, 0, 0], said = [0, 0, 0]; let goals = 0, worth = 0; const N = 3000, s0 = club(); s0.table.forEach(t => { if (!t.me) t.str = 27; });
  for (let i = 0; i < N; i++) { const s = structuredClone(s0), r = run(s, () => i % 3); got['WDL'.indexOf(r.res)]++; r.report.again.forEach((v, k) => { said[k] += v; }); goals += r.gf + r.ga; worth += r.report.worth[0] + r.report.worth[1]; }
  got.forEach((v, k) => near(v / N, said[k] / N, 0.035)); near(goals / worth, 1, 0.05);
  assert.deepEqual(E.replay([[1], []]), [1, 0, 0]); const even = E.replay([[0.5], [0.5]]); near(even[0], 0.25, 1e-9); near(even[1], 0.5, 1e-9);
});
test('the stronger side and the bolder plan see more of the ball', () => {
  const s = club(), m = E.kickOff(s), at = () => E.ballShare(s, m); m.str = 25; s.approach = 'balanced'; m.att = m.def = 25; const level = at(); m.att = m.def = 35; assert.ok(at() > level); m.att = m.def = 25; s.approach = 'defend'; assert.ok(at() < level); m.str = 900; assert.ok(at() > 0.2);
});
test('marks reward goals and saves, and punish a red card; an unused sub gets none', () => {
  const s = club(), m = E.kickOff(s), [gk, , , , , mid] = m.xi, at = id => E.marksOf(s, m).find(x => x.id === id).mark; m.min = 90; const g = at(gk.id), a = at(mid.id);
  m.did[gk.id] = { saves: 5 }; m.did[mid.id] = { goals: 1, on: 1, shots: 1 }; assert.ok(at(gk.id) > g); const b = at(mid.id); assert.ok(b > a); m.reds = [{ id: mid.id }]; assert.ok(at(mid.id) < b);
  assert.equal(E.marksOf(s, m).length, 11); const r = E.finishMatch(s), spare = s.squad.find(p => !r.report.players.some(x => x.id === p.id)); assert.equal(spare.mark, null); assert.equal(spare.log, undefined);
});
test('season totals follow the matches and start again each summer; only five reports are kept', () => {
  const s = club(), seen = {}; let n = 0; while (s.season === 1) { s.cash = Math.max(s.cash, 1000); const before = s.season, r = run(s); if (s.season !== before) break; n++; r.report.players.forEach(p => { (seen[p.id] ??= []).push(p.mark); }); for (const p of s.squad) if (seen[p.id]) { near(E.average(p), sum(seen[p.id], v => v) / seen[p.id].length, 1e-6); assert.deepEqual(p.log, seen[p.id].slice(-5)); } assert.equal(s.statSum.n, n); assert.ok(s.matchLog.length <= 5); }
  assert.ok(n > 20); assert.equal(s.statSum.n, 0); assert.ok(s.squad.every(p => !p.tally));
});
test('ratings hang together over a long run: ordinary days near 6.5, and wins above draws above defeats', () => {
  const by = { W: [], D: [], L: [] }; for (let g = 0; g < 12; g++) { const s = club(); for (let i = 0; i < 25; i++) { s.cash = Math.max(s.cash, 1000); const r = run(s, () => i % 3); by[r.res].push(...r.report.players.map(p => p.mark)); } }
  const mean = a => sum(a, v => v) / a.length; assert.ok(mean(by.W) > mean(by.D) + 0.2 && mean(by.D) > mean(by.L) + 0.2); near(mean(by.D), 6.6, 0.35);
});
test('an older club, and one saved in the middle of a match, carry on without match stats', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))); assert.ok(s.live); E.upgradeSave(s); assert.deepEqual(s.matchLog, []); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, 0); } const r = E.finishMatch(s); assert.ok(r.report.players.every(p => Number.isFinite(p.mark))); assert.ok(!JSON.stringify(r.report).includes('null'), JSON.stringify(r.report));
  const t = JSON.stringify(s); E.upgradeSave(s); assert.equal(JSON.stringify(s), t);
});
