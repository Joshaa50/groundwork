import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
import { eventOf, optionBlock, decide } from '../docs/events.js';
const club = () => E.newGame({ name: 'Us', colour: 'red', ground: 'x' });
const run = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; return r; };
const calm = s => { s.squad.forEach(p => { p.nature = 'steady'; p.trait = null; }); return s; };
const spare = s => { const xi = E.pickXI(s).map(x => x.p); return s.squad.filter(p => !xi.includes(p) && p.pos !== 'GK').sort((a, b) => a.ability - b.ability)[0]; };

test('a personality never changes by itself, all of them turn up, and friends are friends both ways', () => {
  const seen = {}; let pals = 0, n = 0;
  for (let i = 0; i < 40; i++) { const s = club(); for (const p of s.squad) { const k = E.natureOf(p); assert.ok(D.PERSONAS[k]); assert.equal(E.natureOf(JSON.parse(JSON.stringify(p))), k); seen[k] = (seen[k] || 0) + 1; const f = E.friendsOf(s, p); pals += f.length; n++; assert.ok(f.length <= D.FRIENDS_MOST && !f.includes(p)); } }
  assert.equal(Object.keys(seen).length, Object.keys(D.PERSONAS).length); assert.ok(seen.trouble / n < 0.16 && seen.steady > seen.trouble); assert.ok(pals / n > 1 && pals / n < 3);
});
test('role models lift the rest, unhappy troublemakers drag them down, and a joker softens defeats', () => {
  const after = (nature, morale, res) => { const s = calm(club()), [a, b] = s.squad; s.squad.forEach(p => { p.morale = 50; p.mins = 90; }); if (nature) a.nature = nature; a.morale = morale; E.afterPeople(s, res); return b.morale; };
  assert.equal(after(null, 50, 'D'), 50); assert.ok(after('rock', 50, 'D') > 50); assert.equal(after('trouble', 60, 'D'), 50); assert.ok(after('trouble', 20, 'D') < 50); assert.ok(after('joker', 50, 'L') > after(null, 50, 'L')); assert.equal(after('joker', 50, 'W'), 50);
});
test('a promise of games: asking the manager to start them keeps it, leaving them out breaks it, and an injury is nobody\'s fault', () => {
  const s = calm(club()), p = spare(s); assert.ok(E.giveWord(s, p, 'games')); assert.ok(!E.giveWord(s, p, 'deal')); assert.ok(E.startThem(s, p.id)); assert.ok(E.pickXI(s).some(x => x.p === p)); let r;
  for (let i = 0; i < D.GAMES_IN && p.promise; i++) { p.injured = 0; p.banned = 0; r = run(s); } assert.equal(p.promise, undefined); assert.equal(p.start, undefined); assert.equal(s.stats.kept, 1); assert.ok(r.people.some(x => /kept your promise/.test(x.text)));
  const t = calm(club()), q = t.squad[6], pals = E.friendsOf(t, q), others = t.squad.filter(x => x !== q && !pals.includes(x)); E.giveWord(t, q, 'games'); t.squad.forEach(x => { x.morale = 60; x.mins = 0; }); q.injured = 5;
  E.afterPeople(t, 'D'); assert.equal(q.promise.left, D.GAMES_IN); q.injured = 0; const said = []; for (let i = 0; i < D.GAMES_IN && q.promise; i++) said.push(...E.afterPeople(t, 'D'));
  assert.equal(t.stats.broken, 1); assert.ok(said.some(x => /has to play in/.test(x.text)), 'warned first'); assert.ok(said.at(-1).text.includes('broke your promise')); assert.equal(q.morale, 60 + D.BROKEN.them); pals.forEach(x => assert.equal(x.morale, 60 + D.BROKEN.friends)); others.forEach(x => assert.equal(x.morale, 60 + D.BROKEN.rest));
  assert.ok(!E.giveWord(t, q, 'games')); t.desk = { id: 'wantgames', who: q.id }; assert.ok(optionBlock(t, eventOf(t).opts[0])); for (let i = 0; i < D.GRUDGE; i++) E.afterPeople(t, 'D'); assert.equal(q.grudge, undefined);
});
test('a promised contract is kept by signing one and broken by forgetting, and a grudge costs more in wages', () => {
  const s = calm(club()), p = s.squad[5]; E.giveWord(s, p, 'deal'); const a = E.openTalks(s, p); assert.equal(E.offerTerms(s, p, a.wage, a.years), 'yes'); assert.equal(p.promise, undefined); assert.equal(s.stats.kept, 1);
  const q = s.squad[7]; E.giveWord(s, q, 'deal'); for (let i = 0; i < D.DEAL_IN; i++) { q.mins = 90; E.afterPeople(s, 'D'); } assert.equal(s.stats.broken, 1); assert.ok(E.askingMore(q) >= D.GRUDGE_WAGE); assert.ok(E.gripes(s, q).includes('You broke a promise'));
});
test('a promise of promotion is settled when the season ends, either way', () => {
  for (const good of [true, false]) { const s = calm(club()), p = s.squad[5]; E.giveWord(s, p, 'up'); while (!s.seasonEnd) { s.squad.forEach(q => { q.ability = good ? 70 : 10; q.potential = 70; }); assert.ok(p.promise); run(s); } assert.equal(p.promise, undefined); assert.equal(s.seasonEnd.move, good ? 1 : 0); assert.equal(s.stats[good ? 'kept' : 'broken'], 1); }
});
test('every visit to the office makes sense whatever you answer, and nobody nags', () => {
  const seen = {}; let visits = 0, matches = 0;
  for (let c = 0; c < 40; c++) {
    const s = club(); s.cash = 1e5; s.squad.push(...club().squad.slice(2, 8).map(p => ({ ...p, id: s.nextId++, age: 18 })));
    for (let i = 0; i < 60; i++) {
      if (s.seasonEnd) { E.renewAll(s); E.newSeason(s); } if (i % 22 === 3) { const k = s.squad.find(p => !E.lendBlock(s, p)); if (k) E.lend(s, k.id, { ...E.loanClubs(s, k)[0], start: 0.12 }, 99); } E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } E.finishMatch(s); matches++;
      if (!s.desk) continue; const e = eventOf(s); assert.ok(e, s.desk.id); const text = e.ask(s) + e.opts.map(o => `${o.label(s)} ${o.note?.(s) || ''} ${optionBlock(s, o) || ''}`).join(' '); assert.ok(!/undefined|NaN|null/.test(text), text);
      if (s.desk.who && s.desk.id in Object.fromEntries(E.ASKS.map(a => [a.id, 1]))) { visits++; const open = e.opts.map((o, n) => n).filter(n => !optionBlock(s, e.opts[n])), n = open[(i + c) % open.length]; (seen[s.desk.id] ??= new Set()).add(n); const said = decide(s, n); assert.ok(said && !/undefined|NaN/.test(said), said); assert.equal(s.desk, null); } else s.desk = null;
      assert.ok(s.squad.every(p => p.morale >= 0 && p.morale <= 100));
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), E.ASKS.map(a => a.id).sort()); assert.ok(visits / matches > 0.05 && visits / matches < 0.2, `${visits / matches}`);
});
test('a visit from someone who has since been sold just goes away', () => { const s = club(), p = s.squad[4]; s.desk = { id: 'wantgames', who: p.id }; assert.ok(eventOf(s)); s.squad = s.squad.filter(q => q !== p); assert.equal(eventOf(s), null); });

test('three different clubs offer a loan, the better the club the less they play, and the names hold', () => {
  for (let i = 0; i < 40; i++) { const s = club(); s.tier = i % D.TIERS.length; s.table = [s.table[0], ...s.pools[s.tier].slice(0, 11)]; const p = s.squad[4]; p.age = 18; p.ability = D.TIERS[s.tier].market - 4; const l = E.loanClubs(s, p); assert.equal(new Set(l.map(x => x.club)).size, 3); assert.ok(l[0].str >= l[1].str && l[1].str >= l[2].str); assert.ok(l[0].start <= l[1].start && l[1].start <= l[2].start && l[2].start > 0.7); assert.ok(!l.some(x => s.table.some(t => t.name === x.club))); assert.equal(E.loanClubs(s, p), l); }
});
test('a good loan beats the bench by a long way, and playing here still counts for a lot', () => {
  let away = 0, bench = 0, here = 0; const N = 60;
  for (let i = 0; i < N; i++) { const s = calm(club()), p = s.squad[4]; Object.assign(p, { age: 18, ability: 20, potential: 60 }); E.lend(s, p.id); for (let k = 0; k < 12; k++) { E.playAway(s); away += E.pitchTime(s, p, false); p.injured = 0; } delete p.away; bench += 12 * E.pitchTime(s, p, false); here += 12 * E.pitchTime(s, p, true); }
  assert.ok(away > bench * 2.5, `${away / bench}`); assert.ok(away < here * 1.45 && away > here * 0.9, `${away / here}`);
});
test('a loan: reports arrive, the spell goes on their record, calling back takes a few matches, and summer ends it', () => {
  const s = calm(club()), p = s.squad[4]; Object.assign(p, { age: 18, ability: 20, potential: 60 }); E.giveWord(s, p, 'games'); s.captain = p.id; assert.ok(E.lend(s, p.id, null, 6)); assert.equal(p.promise, undefined); assert.equal(s.captain, null); assert.ok(E.recallBlock(p)); assert.equal(E.recall(s, p.id), null);
  const said = []; for (let i = 0; i < 6; i++) said.push(...run(s).people); assert.equal(p.away, undefined); assert.ok(said.some(x => /played \d of 4/.test(x.text))); assert.ok(said.some(x => /is back from/.test(x.text))); assert.equal(p.loans.length, 1); assert.ok(p.loans[0].up > 0);
  p.injured = 0; assert.ok(E.lend(s, p.id, null, 99)); assert.ok(p.away.summer); for (let i = 0; i < D.LOAN_LEAST; i++) run(s); p.age = 18; assert.equal(E.recall(s, p.id), p); p.injured = 0; E.lend(s, p.id, null, 99); while (!s.seasonEnd) run(s); assert.ok(p.away); assert.ok(E.lendBlock(s, s.squad[5])); E.newSeason(s); assert.equal(p.away, undefined);
});
test('a small club pays half the wages of someone on loan', () => { const s = club(), p = s.squad[4]; p.age = 18; p.pay = 10; const full = E.wageBill(s); E.lend(s, p.id, { club: 'A', str: 10, tier: -1, start: 0.9, pays: 0.5 }); assert.equal(E.wageBill(s), full - 5); });
test('older clubs load with nothing promised, and someone already out on loan carries on', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))); s.squad[3].away = { club: 'Old Town', left: 5, from: 20 }; E.upgradeSave(s); assert.equal(s.stats.kept, 0); assert.equal(E.promised(s).length, 0); assert.equal(s.squad[3].away.left, 5); assert.ok(s.squad[3].away.start > 0); const t = JSON.stringify(s); E.upgradeSave(s); assert.equal(JSON.stringify(s), t); E.playAway(s); E.afterLoans(s);
});
