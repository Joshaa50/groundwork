import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = () => E.newGame({ name: 'Us', colour: 'red', ground: 'x' });
const run = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; if (s.seasonEnd) E.newSeason(s); return r; };
const best = s => { s.cash = 1e7; for (const r of Object.keys(D.ROLES)) { const h = s.hands.find(h => h.role === r); h.skill = 60; assert.ok(E.hireHand(s, h.id)); } return s; };

test('no two parts of the rules share a name, which would make both vanish', async () => {
  const seen = {}; for (const f of ['market', 'world', 'stadium', 'office', 'europe', 'staff', 'training', 'people', 'loans', 'stats']) for (const k of Object.keys(await import(`../docs/${f}.js`))) { assert.ok(!seen[k], `${k} is in ${seen[k]} and ${f}`); seen[k] = f; assert.notEqual(E[k], undefined, k); }
});
test('every skill can be trained, has a coach, and stops at the most training can add', () => {
  for (const [pos, W] of Object.entries(D.SKILLS)) for (const k of Object.keys(W)) { assert.ok(D.ROLES[D.DRILLS[k].by].coach); assert.ok(E.drillsFor({ pos }).includes(k)); }
  const s = best(club()), p = s.squad.find(p => p.pos === 'FWD'); p.age = 25; p.trait = null; p.potential = p.ability; assert.ok(E.setDrill(s, p, 'Shooting')); assert.ok(!E.setDrill(s, p, 'Reflexes')); assert.ok(!E.setDrill(s, p, 'GK'));
  const was = E.skill(p, 'Shooting'), others = ['Pace', 'Heading'].map(k => E.skill(p, k)); let full; for (let i = 0; i < 400 && !full; i++) full = E.train(s, p, true)?.full;
  assert.ok(full && Math.abs(E.skill(p, 'Shooting') - was - D.LEARN_MOST) < 0.01); assert.deepEqual(['Pace', 'Heading'].map(k => E.skill(p, k)), others); assert.equal(p.drill, undefined); assert.ok(!E.setDrill(s, p, 'Shooting'));
});
test('coaches, a training ground and extra sessions each make a skill rise faster, and a day off stops it', () => {
  const s = club(), p = s.squad.find(p => p.pos === 'MID'), v = () => E.perMatch(s, p, 'Passing', true), a = v(); s.buildings.training = 3; const b = v(); E.toggleExtra(s, p.id); const c = v(); best(s); const d = v(); assert.ok(a < b && b < c && c < d);
  E.setDrill(s, p, 'Passing'); s.idle = true; assert.equal(E.train(s, p, true), null); assert.equal(E.gained(p, 'Passing'), 0);
});
test('extra sessions have one place, and one more for each coach, which goes if the coach does', () => {
  const s = club(), ids = s.squad.map(p => p.id); assert.ok(E.toggleExtra(s, ids[0])); assert.ok(!E.toggleExtra(s, ids[1])); best(s); for (const i of [1, 2, 3]) assert.ok(E.toggleExtra(s, ids[i])); assert.ok(!E.toggleExtra(s, ids[4])); E.dropHand(s, 'attack'); assert.equal(s.focus.length, 3);
});
test('a learnt position is as good as their own, and the manager uses it only when it helps', () => {
  const s = club(), mids = s.squad.filter(p => p.pos === 'MID').sort((a, b) => b.ability - a.ability), p = mids[0]; s.squad.forEach(q => { q.ability = 25; q.potential = 40; }); assert.ok(E.effective(p, 'DEF') < E.effective(p));
  E.setDrill(s, p, 'DEF'); let done; for (let i = 0; i < 200 && !done; i++) done = E.train(s, p, true)?.learnt; assert.ok(done); assert.equal(E.effective(p, 'DEF'), E.effective(p)); assert.equal(p.drill, undefined);
  mids.forEach(q => { q.ability = 34; }); s.squad.filter(q => q.pos === 'DEF').forEach(q => { q.ability = 20; }); s.formation = '4-4-2'; const xi = E.pickXI(s); assert.equal(xi.find(x => x.p === p)?.pos, 'DEF'); assert.equal(new Set(xi.map(x => x.p.id)).size, 11); assert.equal(xi.filter(x => x.pos === 'MID').length, 4);
  const with2 = E.ratings(s).all; p.alt = {}; assert.ok(with2 > E.ratings(s).all);
  for (let i = 0; i < 60; i++) { const c = club(); c.squad.forEach(q => { if (q.pos !== 'GK') q.alt = { DEF: 1, MID: 1, FWD: 1 }; }); const a = E.ratings(c); assert.equal(new Set(E.pickXI(c).map(x => x.p.id)).size, 11); c.squad.forEach(q => { q.alt = undefined; }); assert.ok(a.all > 0); }
});
test('staff help the team win and the forecast says so; an empty backroom changes nothing', () => {
  const s = club(), now = () => E.outlook(s).now[0], a = now(); assert.equal(E.roomPay(s), 0); assert.equal(E.factors(s).find(x => x.id === 'work').by, 0); best(s); assert.ok(now() > a + 0.01); assert.ok(E.factors(s).find(x => x.id === 'work').by > 0.01);
  const b = now(); s.squad.forEach(p => { p.learned = { [Object.keys(D.SKILLS[p.pos])[0]]: 12 }; }); assert.ok(now() > b + 0.01); const d = E.drilled(E.pickXI(s)); assert.ok(d.att > 0 && d.def > 0 && d.att + d.def <= 11 * D.LEARN_COUNTS * D.LEARN_WORTH + 1e-9);
  const r = run(s); assert.equal(r.money.room, -E.roomPay(s)); const m = r.money; assert.ok(Math.abs(m.total - Object.entries(m).filter(([k]) => k !== 'total').reduce((t, [, v]) => t + v, 0)) < 1e-6);
});
test('the best physio, scout and fitness coach beat having none', () => {
  const s = club(), was = [E.physioGain(s), E.physioSlots(s), E.recovery(s), E.gemLift(s)]; best(s); [E.physioGain(s), E.physioSlots(s), E.recovery(s), E.gemLift(s)].forEach((v, i) => assert.ok(v > was[i]));
  const p = s.squad.find(p => p.age < 27) || Object.assign(s.squad[0], { age: 20 }); p.potential = p.ability + 15; const wide = E.scouted(p), near = E.judge(s, p); assert.ok(near[1] - near[0] < wide[1] - wide[0]);
});
test('hiring costs a fee, replacing someone pays them off, and nobody is hired on credit', () => {
  const s = club(), [a, b] = s.hands.filter(h => h.role === 'physio'); s.cash = 0; assert.equal(E.hireHand(s, a.id), null); s.cash = 5000; E.hireHand(s, a.id); assert.equal(s.cash, 5000 - E.handFee(a)); const c = s.cash; E.hireHand(s, b.id); assert.equal(s.cash, c - E.handFee(b) - E.handPayoff(a)); assert.equal(s.room.physio.id, b.id);
  b.age = D.HAND_RETIRES; const said = []; for (let i = 0, n = s.season; s.season === n && i < 50; i++) { s.cash = 1e4; said.push(...run(s).moves); } assert.ok(said.some(t => /will retire/.test(t))); assert.equal(s.room.physio, undefined);
});
test('the assistant only suggests things a player can do, and leaves a half-learnt position alone', () => {
  for (let i = 0; i < 30; i++) { const s = best(club()); s.squad.forEach((p, n) => { if (n % 4 === 0) p.learned = Object.fromEntries(Object.keys(D.SKILLS[p.pos]).map(k => [k, 12])); }); const p = s.squad.find(p => p.pos === 'MID'); p.learned = undefined; p.drill = 'FWD'; for (const q of s.squad) { const a = E.advise(s, q); assert.ok(a.why); assert.equal(E.drillBlock(q, a.k), null); } E.adviseAll(s); assert.equal(p.drill, 'FWD'); assert.equal(E.adviseAll(s), 0); }
});
test('older clubs load with an empty backroom, all-round training and their coached player kept', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))); s.focus = s.squad[2].id; E.upgradeSave(s); assert.deepEqual(s.focus, [s.squad[2].id]); assert.deepEqual(s.room, {}); assert.equal(s.hands.length, 18); assert.ok(s.squad.every(p => !p.drill)); const t = JSON.stringify(s); E.upgradeSave(s); assert.equal(JSON.stringify(s), t);
});
