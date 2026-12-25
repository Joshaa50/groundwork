import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = () => E.newGame({ name: 'Us', colour: 'red', ground: 'x' });
const run = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; return r; };

test('a better manager wins more, the odds say so, and nobody in charge is worse than an ordinary one', () => {
  const s = club(), par = D.TIERS[0].market, at = k => { s.boss = { ...s.boss, skill: k, formation: 'none' }; return E.outlook(s).now[0]; };
  assert.ok(at(par + 16) > at(par) + 0.03 && at(par) > at(par - 16) + 0.03); assert.equal(at(par + 16), at(par + 60)); const usual = at(par); s.boss = null; assert.ok(E.outlook(s).now[0] < usual);
  assert.ok(E.factors(s).some(x => x.id === 'boss' && x.by < 0));
});
test('hiring takes talks: the full asking price always works, silly offers end them, and the old manager is paid off', () => {
  for (let i = 0; i < 40; i++) {
    const s = club(); s.cash = 1e5; const b = s.jobs[i % 6], old = s.boss, a = E.openTalks(s, b), owed = E.payoff(s); assert.ok(owed > 0);
    assert.equal(E.offerTerms(s, b, a.wage, a.years), 'yes'); assert.equal(s.boss.id, b.id); assert.equal(s.cash, 1e5 - owed); assert.equal(s.bosses[0].name, old.name); assert.equal(s.boss.pay, a.wage);
    const c = s.jobs[0]; E.openTalks(s, c); const said = [1, 2, 3].map(() => E.offerTerms(s, c, 1, 4)); assert.deepEqual(said, ['no', 'no', 'gone']); assert.ok(!s.jobs.includes(c));
  }
  const s = club(); s.cash = 0; assert.equal(E.sackBoss(s), null); s.cash = 1e5; assert.ok(E.sackBoss(s)); assert.equal(s.boss, null); assert.equal(E.bossPay(s), 0); run(s);
});
test('leaving the plan to the manager never picks a worse plan than their own habits, and the choice is theirs only when asked', () => {
  const s = club(); s.boss.skill = 40; for (let i = 0; i < 12; i++) { E.planAhead(s); const up = E.matchUp(s, E.nextFixture(s).opp.name); assert.ok(up >= 0.5, `${up}`); run(s); }
  s.leave = false; s.approach = 'attack'; s.formation = '5-3-2'; run(s); assert.equal(s.approach + s.formation, 'attack5-3-2');
});
test('contracts: wages hold, asking price signs, a run-out contract means they leave, and the squad never falls short', () => {
  const s = club(); assert.ok(s.squad.every(p => p.years >= 1 && p.pay > 0)); const p = s.squad[4], pay = E.wage(p); p.ability += 12; p.potential += 12; assert.equal(E.wage(p), pay); assert.ok(E.underpaid(p));
  const a = E.openTalks(s, p); assert.ok(a.wage > pay); assert.equal(E.offerTerms(s, p, a.wage, a.years), 'yes'); assert.equal(E.wage(p), a.wage); assert.ok(!E.underpaid(p));
  const q = s.squad[5]; E.openTalks(s, q); for (let i = 0; i < 3; i++) E.offerTerms(s, q, 0, 4); assert.ok(E.talkBlock(s, q)); for (let i = 0; i < D.COLD; i++) run(s); assert.equal(E.talkBlock(s, q), null);
  while (!s.seasonEnd) run(s); const ending = E.lastYear(s).map(p => p.id); assert.ok(ending.length); E.newSeason(s); assert.ok(!s.squad.some(p => ending.includes(p.id))); assert.equal(s.left.players.length, ending.length); assert.ok(s.squad.length >= D.SQUAD_MIN && s.squad.every(p => p.years >= 1));
  while (!s.seasonEnd) run(s); const keep = E.lastYear(s).map(p => p.id); assert.equal(E.renewAll(s), keep.length); E.newSeason(s); assert.equal(s.left.players.length, 0);
});
test('a player with a contract about to end is worth less', () => { const s = club(), p = s.squad[0]; p.years = 1; const v = E.worth(p); p.years = 3; assert.ok(v < E.worth(p) * 0.8); });
test('a loan is paid back in full over a season, one at a time, and the interest is real', () => {
  const s = club(), most = E.loanParts(s)[2]; assert.ok(E.borrow(s, most)); assert.ok(!E.borrow(s, most)); const total = E.loanLeft(s); assert.ok(total > most * 1.1 && total < most * 1.14);
  let paid = 0; for (let i = 0; i < D.LOAN_MATCHES; i++) { if (s.seasonEnd) E.newSeason(s); s.cash = 5000; paid -= run(s).money.loan; } assert.equal(paid, total); assert.equal(s.loan, null);
  E.borrow(s, most); s.cash = 1e5; assert.ok(E.repay(s)); assert.equal(s.loan, null); assert.equal(s.cash, 1e5 - total);
});
test('the bank warns first, then sells a player, and leaves you alone inside the limit', () => {
  const s = club(); s.squad.push(...club().squad.slice(4, 7).map(p => ({ ...p, id: s.nextId++ }))); const n = s.squad.length, out = -E.overdraft(s) * 6;
  for (let i = 1; i < D.BANK_PATIENCE; i++) { s.cash = out; assert.ok(run(s).moves.some(t => /bank manager rang/.test(t))); assert.equal(s.squad.length, n); }
  s.cash = out; assert.ok(run(s).moves.some(t => /bank has sold/.test(t))); assert.equal(s.squad.length, n - 1); s.cash = -50; assert.ok(!run(s).moves.some(t => /bank/i.test(t)));
});
test('season tickets bring money forward: cash now, less on the gate, and a crowd that always turns up', () => {
  const s = club(); s.fans = 600; s.buildings.terrace = 5; s.passDue = true; const before = E.forecastGate(s), offers = D.PASSES.map((_, i) => E.passOffer(s, i)); assert.equal(offers[0].money, 0); assert.ok(offers[3].n > offers[1].n);
  const cash = s.cash, got = E.sellPasses(s, 2); assert.equal(s.cash, cash + got); assert.ok(got > 0); assert.equal(E.sellPasses(s, 2), 0); const after = E.forecastGate(s); assert.ok(after.tickets < before.tickets && after.tickets > 0); assert.equal(after.crowd, before.crowd);
  const season = after.tickets * 11 + got, plain = before.tickets * 11; assert.ok(season > plain * 0.85 && season < plain * 1.02, `${season} ${plain}`); s.fans = 80; assert.ok(E.forecastGate(s).crowd >= s.passes.n);
});
test('third to sixth play off for one more place, the winner goes up, and every division keeps its size', () => {
  const seen = { up: 0, out: 0, others: 0 };
  for (let i = 0; i < 90; i++) {
    const s = club(); s.squad.forEach(p => { p.ability += 4 + i % 8; p.potential = 60; p.trait = null; }); if (i % 3 === 0) s.tier = 1;
    const tier = s.tier; while (!s.seasonEnd) { s.squad.forEach(p => { p.fitness = 100; }); if (s.playoff) { const f = E.nextFixture(s), k = E.stakes(s); assert.ok(f.po && f.opp && !E.cupDue(s) && k.big); const o = E.outlook(s).now; assert.ok(o[0] > 0 && o[0] < 1); } run(s); }
    const { pos, move, playoff, up } = s.seasonEnd; assert.ok(s.table.every(t => t.p === 22));
    if (pos >= 3 && pos <= 6) { assert.equal(move, playoff.won ? 1 : 0); seen[playoff.won ? 'up' : 'out']++; } else { assert.ok(playoff.winner && playoff.winner !== s.name); assert.ok(up.includes(playoff.winner)); seen.others++; }
    const sizes = s.pools.map(p => p.length); E.newSeason(s); assert.equal(s.tier, Math.max(0, tier + move)); assert.deepEqual(s.pools.map(p => p.length).reduce((a, b) => a + b), sizes.reduce((a, b) => a + b)); assert.equal(new Set(s.pools.flat().map(t => t.name)).size, s.pools.flat().length); assert.equal(s.table.length, 12); assert.equal(s.playoff, null);
  }
  assert.ok(seen.up > 3 && seen.out > 3 && seen.others > 3, JSON.stringify(seen));
});
test('cards come at a sensible rate, a sent-off player misses matches, and the team plays on a man short', () => {
  let yellow = 0, red = 0, n = 0;
  for (let i = 0; i < 25; i++) { const s = club(); s.squad.push(...club().squad.slice(2, 9).map(p => ({ ...p, id: s.nextId++ }))); while (!s.seasonEnd) { const r = run(s), out = r.bans.filter(b => b.red); n++; yellow += r.events.filter(e => e.card === 'yellow').length; red += out.length;
    for (const b of r.bans) { const p = s.squad.find(p => p.id === b.id); assert.equal(p.banned, b.games); assert.ok(!E.pickXI(s).some(x => x.p === p)); } if (r.bans.length && !s.seasonEnd) { const b = r.bans[0], p = s.squad.find(p => p.id === b.id); if (p) { run(s); assert.equal(p.mins, 0); assert.ok(p.banned <= b.games - 1); } } } }
  assert.ok(yellow / n > 0.6 && yellow / n < 1.6, `${yellow / n}`); assert.ok(red / n > 0.01 && red / n < 0.08, `${red / n}`);
});
test('an older club keeps its plan, wages and results until you change something', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))), bill = s.squad.reduce((t, p) => t + E.fairWage(p), 0), cash = s.cash; E.upgradeSave(s);
  assert.equal(E.wageBill(s), bill); assert.equal(s.cash, cash); assert.equal(s.leave, false); assert.ok(Math.abs(E.bossWorth(s)) < 0.01); assert.ok(s.squad.every(p => p.years >= 2)); assert.equal(s.jobs.length, D.CANDIDATES);
});
