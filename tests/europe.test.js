import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = () => E.newGame({ name: 'Us', colour: 'red', ground: 'x' });
const play = (s, gf, ga) => { E.kickOff(s); s.live.min = 90; s.live.gf = gf; s.live.ga = ga; s.live.events = []; const r = E.finishMatch(s); s.desk = null; return r; };
const real = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; return r; };
const next = s => { while (!E.nextFixture(s)?.eu && !s.seasonEnd) play(s, 1, 0); return E.nextFixture(s); };

test('the ways into Europe: the cup from any league, the top four of the top league, or holding it', () => {
  const s = club(); assert.equal(E.euroPlace(s, 1), null); s.cup = { round: 5, out: false }; assert.equal(E.euroPlace(s, 9), 'cup'); s.cup.out = true; assert.equal(E.euroPlace(s, 9), null);
  s.tier = D.TIERS.length - 1; assert.equal(E.euroPlace(s, 1), 'champions'); assert.equal(E.euroPlace(s, 4), 'league'); assert.equal(E.euroPlace(s, 5), null); s.euro = { won: true }; assert.equal(E.euroPlace(s, 5), 'holders');
});
test('winning the cup leads to Europe next season, and winning every match there wins it', () => {
  const s = club(); while (!s.seasonEnd) play(s, 2, 0); assert.equal(s.stats.cups, 1); assert.equal(s.seasonEnd.euro, 'cup'); E.newSeason(s); assert.equal(s.euro.group.length, 4); assert.equal(s.stats.europe, 1);
  const met = [], wins = []; while (!s.seasonEnd) { const f = next(s); if (!f?.eu) break; const at = s.round, pts = s.table[0].pts, cash = s.cash; met.push(f.opp.name); const r = play(s, 3, 1); assert.equal(s.round, at); assert.equal(s.table[0].pts, pts); assert.ok(r.eu.prize > 0 && r.money.share === E.euroShare(r.home) && s.cash - cash === r.money.total); wins.push(r.eu.through || r.eu.won); }
  assert.deepEqual(wins, [false, false, true, true, true, true]); assert.equal(new Set(met).size, 6); assert.ok(s.euro.won && s.stats.euros === 1); while (!s.seasonEnd) play(s, 1, 0); assert.equal(s.seasonEnd.euro, 'holders');
});
test('two defeats and a draw put you out in the group, everyone there has played three, and Europe stops', () => {
  const s = club(); E.startEurope(s); let r; for (const [a, b] of [[0, 9], [0, 9], [0, 9]]) { next(s); r = play(s, a, b); } assert.ok(r.eu.out && r.eu.place > 2); assert.ok(s.euro.group.every(t => t.p === 3)); while (!s.seasonEnd) { assert.ok(!E.nextFixture(s)?.eu); play(s, 1, 0); }
});
test('a knockout match that ends level goes to penalties, a group match does not', () => {
  const s = club(); E.startEurope(s); next(s); assert.equal(play(s, 1, 1).res, 'D'); while (s.euro.n < 3) { next(s); play(s, 5, 0); } next(s); const r = play(s, 1, 1); assert.ok(r.eu.pens && r.res !== 'D'); assert.equal(r.eu.out, r.res === 'L');
});
test('European matches never share a date with a cup tie, fit inside the season, and survive saving at any point', () => {
  assert.ok(D.EURO_AFTER.every(a => !D.CUP_AFTER.includes(a) && a < 22)); let s = club(); E.startEurope(s); s.squad.forEach(p => { p.ability = p.potential = 95; }); let n = 0;
  while (!s.seasonEnd) { s = E.upgradeSave ? E.upgradeSave(JSON.parse(JSON.stringify(s))) : JSON.parse(JSON.stringify(s)); const f = E.nextFixture(s); assert.ok(f.opp && Number.isFinite(f.opp.str)); E.stakes(s); E.outlook(s); E.factors(s); E.purse(s); real(s); assert.ok(++n < 40); } E.newSeason(s);
});
test('an older save without Europe still loads', () => { const s = club(); delete s.euro; delete s.stats.euros; delete s.stats.europe; E.upgradeSave(s); assert.equal(s.euro, null); assert.equal(s.stats.euros, 0); });
test('made-up club names do not clash with clubs in the leagues', () => { const s = club(), all = s.pools.flat().map(t => t.name); assert.ok(D.EURO_CLUBS.every(c => !all.includes(c.name))); });
