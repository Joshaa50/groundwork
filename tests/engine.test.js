import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js'; import { toCode, fromCode } from '../docs/save.js';
const club = () => E.newGame({ name: 'Zoë’s XI', colour: 'red', ground: 'x' }, 0);
const play = s => { E.kickOff(s); while (s.live.min < 90) E.playMinute(s); return E.finishMatch(s); };

test('every pair meets once at each ground', () => {
  const seen = new Set(E.fixtures(12).flat().map(g => g.join('-')));
  assert.equal(seen.size, 132);
  E.fixtures(12).forEach(r => assert.equal(new Set(r.flat()).size, 12));
});
test('a new club starts at home', () => { for (let i = 0; i < 30; i++) assert.ok(E.nextFixture(club()).home); });
test('ten seasons keep the tables and divisions sound', () => {
  for (let n = 0; n < 15; n++) {
    const s = club(); s.squad.forEach(p => { p.ability += n * 4; });
    for (let y = 0; y < 10; y++) {
      while (!s.seasonEnd) { play(s); s.squad.forEach(p => { p.fitness = 100; }); }
      assert.ok(s.table.every(t => t.p === 22 && t.w + t.d + t.l === 22));
      assert.equal(s.table.reduce((t, r) => t + r.gf - r.ga, 0), 0);
      E.newSeason(s);
      assert.equal(s.table.length, 12); assert.equal(new Set(s.table.map(t => t.name)).size, 12);
      assert.ok(s.squad.length >= D.SQUAD_MIN && s.squad.some(p => p.pos === 'GK')); assert.ok(Number.isFinite(s.cash));
    }
  }
});
test('time away finishes work, fills the till to its cap and restores fitness', () => {
  const s = club(); s.squad[0].fitness = 10; E.startUpgrade(s, 'clubhouse', 0);
  assert.deepEqual(E.tick(s, 7 * 864e5), ['clubhouse']);
  assert.equal(s.till.clubhouse, E.tillCap(s, 'clubhouse')); assert.equal(s.squad[0].fitness, 100);
});
test('moving the phone clock back does not strand building work', () => {
  const s = club(); E.tick(s, 1e9); E.startUpgrade(s, 'terrace', 1e9); E.tick(s, 5e8);
  assert.deepEqual(E.tick(s, 5e8 + 61e3), ['terrace']);
});
test('backup codes restore the same club, and broken ones are refused', () => {
  const s = club(); assert.deepEqual(fromCode(toCode(s)), JSON.parse(JSON.stringify(s))); assert.equal(fromCode(toCode(s).slice(0, 900)), null); assert.equal(fromCode('hi'), null);
});
