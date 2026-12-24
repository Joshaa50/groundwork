import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = () => E.newGame({ name: 'X', colour: 'red', ground: 'x' }, 0);
const play = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; s.squad.forEach(p => { p.fitness = 100; }); return r; };
const forSale = s => s.market.find(p => !p.loan && !p.free);

test('the true ability is always inside the range, and watching sharpens it to the exact figure', () => {
  for (let i = 0; i < 40; i++) { const s = club(); for (const p of s.market) for (const k of [0, 1, 2]) { p.know = k; const [a, b] = E.look(p).ab; assert.ok(a <= p.ability && Math.floor(p.ability) <= b, `${a} ${p.ability} ${b}`); if (k === 2) assert.equal(a, b); } }
  const s = club(), p = forSale(s); delete p.wanted; assert.ok(E.watch(s, p.id)); play(s); play(s); assert.equal(p.know, 2);
  play(s); delete p.wanted; assert.ok(s.market.includes(p), 'a watched player outlasts a new list');
  s.market.filter(x => x !== p).forEach(x => E.watch(s, x.id)); assert.equal(E.watching(s), D.SCOUTS[0].watch);
});
test('offers: enough gets a yes, too little runs out of patience, and nothing costs more than was offered', () => {
  const s = club(); s.cash = 1e6; let p = forSale(s); const cash = s.cash, min = p.min;
  assert.equal(E.bid(s, p.id, min), 'yes'); assert.equal(s.cash, cash - min); assert.ok(s.squad.includes(p)); assert.equal(p.min, undefined); assert.equal(p.paid, min);
  p = forSale(s); let r, n = 0; do { r = E.bid(s, p.id, Math.ceil(p.min * 0.8)); n++; assert.ok(p.price >= p.min); } while (r === 'no'); assert.equal(r, 'gone'); assert.equal(n, D.PATIENCE); assert.ok(!s.market.includes(p));
  p = forSale(s); p.age = 20; assert.equal(E.bid(s, p.id, Math.ceil(p.min / D.SELL_ON_WORTH) + 1, true), 'yes'); assert.ok(p.owed); assert.ok(E.keeps(p, 1000) === 800);
  s.cash = 0; p = forSale(s); assert.equal(E.bid(s, p.id, p.min), null);
});
test('listed players attract bids, a sale pays exactly the fee, and the squad never drops too low', () => {
  const s = club(); s.squad.slice(5, 9).forEach(p => E.listPlayer(s, p.id)); for (let i = 0; i < 20 && !s.offers.length; i++) play(s);
  const o = s.offers[0]; assert.ok(o); const cash = s.cash; assert.ok(E.acceptOffer(s, o.id)); assert.equal(s.cash, cash + o.fee); assert.ok(!s.offers.some(x => x.pid === o.pid));
  while (E.sell(s, s.squad[0].id)); assert.equal(s.squad.length, D.SQUAD_MIN);
});
test('loans both ways end when they should', () => {
  const s = club(); s.cash = 1e6; const l = s.market.find(p => p.loan); assert.ok(E.buy(s, l.id)); assert.ok(l.borrowed); assert.equal(E.sell(s, l.id), null);
  const kid = s.squad[4]; kid.age = 18; kid.injured = 0; assert.ok(E.lend(s, kid.id)); assert.ok(!E.pickXI(s).some(x => x.p === kid)); assert.equal(E.sell(s, kid.id), null);
  for (let i = 0; i < D.LOAN_OUT; i++) play(s); assert.equal(kid.away, undefined);
  kid.age = 18; kid.injured = 0; while (!s.seasonEnd) play(s); E.lend(s, kid.id); E.newSeason(s); assert.ok(!s.squad.includes(l)); assert.equal(kid.away, undefined); assert.ok(s.market.every(p => p.club || p.free));
});
test('free agents are affordable for a new club but cannot be flipped the same season', () => {
  let ok = 0; for (let i = 0; i < 60; i++) { const s = club(); s.cash = 700; ok += s.market.some(p => p.price <= s.cash && p.free); } assert.ok(ok > 45, `${ok}`);
  const s = club(); s.cash = 1e5; const p = E.buy(s, s.market.find(p => p.free).id); assert.equal(E.sell(s, p.id), null); assert.ok(!E.listPlayer(s, p.id)); s.season++; assert.ok(E.sell(s, p.id));
});
test('a trip brings a choice in the position asked for, and you sign one', () => {
  let got = 0; for (let i = 0; i < 40; i++) { const s = club(); s.cash = 1e6; s.brief = 'GK'; E.startTrip(s, 'coast', 0); E.tick(s, 13 * 36e5); if (!s.report) continue; got++; assert.equal(s.report.players.length, D.SCOUTS[0].finds); assert.ok(s.report.players.every(p => p.pos === 'GK')); assert.ok(E.tripBlock(s, 'park')); const n = s.squad.length; assert.ok(E.takeFind(s, s.report.players[0].id)); assert.equal(s.squad.length, n + 1); assert.equal(s.report, null); }
  assert.ok(got > 25);
});
test('deadline day comes once a season, brings a longer list, and passes after a match', () => {
  const s = club(); let days = 0; while (!s.seasonEnd) { play(s); if (s.deadline) { days++; assert.equal(s.round, D.DEADLINE_ROUND); assert.ok(s.market.length >= 12); } } assert.equal(days, 1);
});
test('a club saved before all this keeps its list, its price and its scout', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))), prices = s.market.map(p => p.price).join(); s.trip = { k: 'coast', start: 0, end: 1 };
  E.upgradeSave(s); assert.equal(s.market.map(p => p.price).join(), prices); assert.ok(s.market.every(p => p.min && E.look(p).sure)); E.tick(s, Date.now()); assert.equal(s.trip, null);
});
