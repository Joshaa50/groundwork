import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js';
const club = (tier = 0) => { const s = E.newGame({ name: 'Muddy Lane', colour: 'red', ground: 'The Rec' }); if (tier) { s.pools[0].push(s.pools[tier].pop()); s.tier = tier; s.table = [{ ...s.table[0] }, ...s.pools[tier].map(t => ({ ...s.table[0], name: t.name, me: false, str: t.str }))]; s.squad.forEach(p => { p.ability += D.TIERS[tier].market - 26; p.potential = Math.max(p.potential, p.ability); }); } s.stats.played = 30; s.wallet = 1e9; return s; };
const play = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; return r; };
const season = s => { while (!s.seasonEnd) play(s); E.renewAll(s); E.newSeason(s); };
const names = s => [s.name, ...s.pools.flat().map(t => t.name)].sort().join();
const TOP = D.TIERS.length - 1;

test('what you are shown is what you get, whichever club you look at first', () => {
  const s = club(); for (let i = 0; i < 6; i++) play(s); s.wallet = 1e9;
  const before = JSON.stringify(s), list = E.clubsForSale(s); assert.ok(list.length >= 5); assert.deepEqual(E.clubsForSale(s), list);
  for (const o of list) {
    const d = E.dealFor(s, o), n = E.takeOver(s, o.name); assert.equal(JSON.stringify(s), before); // looking changes nothing
    for (const k of ['squad', 'fans', 'cash', 'table', 'buildings', 'loan']) assert.deepEqual(n[k], d.club[k], k);
    assert.equal(n.wallet, s.wallet + d.sale - d.price);
  }
});
test('every kind of club in every league can be taken over and played on with', () => {
  for (let tier = 0; tier <= TOP; tier++) for (const round of [0, 11]) for (const o of E.clubsForSale(Object.assign(club(tier), { round }))) {
    let s = club(tier); while (s.round < round) play(s); s.wallet = 1e12; const o2 = E.clubsForSale(s).find(x => x.kind === o.kind), all = names(s); if (!o2) continue; const n = E.takeOver(s, o2.name); assert.ok(n, o2.kind);
    assert.equal(names(n), all); assert.equal(n.pools[n.tier].length, 11); assert.ok(n.pools.every((p, i) => i === n.tier || p.length >= 11));
    assert.equal(n.table.length, 12); assert.ok(n.table[0].me && n.table[0].name === n.name && n.table.filter(t => t.me).length === 1); assert.ok(n.table.every(t => t.p === n.round));
    assert.equal(n.table.reduce((t, r) => t + r.gf - r.ga, 0), 0); assert.ok(n.squad.length >= D.SQUAD_MIN && n.squad.some(p => p.pos === 'GK')); assert.equal(new Set(n.squad.map(p => p.id)).size, n.squad.length); assert.equal(n.aims.length, 3);
    assert.deepEqual(E.upgradeSave(JSON.parse(JSON.stringify(n))), JSON.parse(JSON.stringify(n)));
    if (o.kind === 'broke' || tier % 2) { season(n); assert.equal(n.table.length, 12); assert.equal(names(n), all); play(n); assert.ok(Number.isFinite(n.cash) && Number.isFinite(n.fans)); }
  }
});
test('your own things come with you and the club\'s stay behind', () => {
  const s = club(1); Object.assign(s, { home: 2, car: 1 }); s.biz.van = 4; s.stats.titles[0] = 1; s.legends.push({ name: 'A B', pos: 'GK', games: 90 }); s.extras.flags = true; s.history.push({ season: 0, tier: 0, pos: 1, pts: 50 });
  const o = E.clubsForSale(s).find(x => x.kind === 'giant'), n = E.takeOver(s, o.name);
  assert.ok(n.home === 2 && n.car === 1 && n.biz.van === 4 && n.stats.titles[0] === 1 && n.legends.length === 1); assert.ok(!n.extras.flags); assert.equal(n.history[0].club, 'Muddy Lane'); assert.ok(n.loan && E.loanLeft(n) > 0 && n.cash < 0 && !n.boss);
  assert.ok(n.stats.takeovers === 1 && E.newBadges(n).some(b => b.id === 'mogul'));
});
test('buying a bigger club pays out no targets you did not meet yourself', () => {
  const s = club(); s.goalsDone = D.GOALS.slice(0, 4).map(g => g.id); const n = E.takeOver(s, E.clubsForSale(s).find(x => x.tier === 1).name); let got = 0, r; while ((r = E.claimGoal(n))) got += r;
  const owed = D.GOALS.filter(g => !s.goalsDone.includes(g.id) && g.done(s, E)).reduce((t, g) => t + g.reward, 0); assert.ok(got <= owed, `${got} for ${owed}`);
});
test('an old club can be bought back from the next season, with its ground and some of its players', () => {
  let met = 0;
  for (let i = 0; i < 12; i++) {
    const s = club(); s.buildings.terrace = 6; s.parts.roof = 2; s.extras.flags = true; s.squad[3].story = [[1, 'Made their debut']];
    let n = E.takeOver(s, E.clubsForSale(s)[i % 5].name); assert.equal(E.findSale(n, 'Muddy Lane'), null); assert.ok(n.pools[0].some(t => t.name === 'Muddy Lane'));
    season(n); n.wallet = 1e9; assert.equal(E.findSale(n, 'Muddy Lane').kind, 'old'); const b = E.takeOver(n, 'Muddy Lane');
    assert.ok(b.buildings.terrace === 6 && b.parts.roof === 2 && b.extras.flags && b.colour === 'red' && b.ground === 'The Rec'); assert.equal(b.stats.returns, 1); assert.ok(!b.sold.some(x => x.name === 'Muddy Lane') && b.sold.length === 1);
    met += b.squad.filter(p => s.squad.some(q => q.id === p.id && q.name === p.name)).length; assert.equal(new Set(b.squad.map(p => p.id)).size, b.squad.length); play(b);
  }
  assert.ok(met >= 24, `${met}`);
});
test('there is no profit in buying and selling on the spot, and one deal a season', () => {
  for (let tier = 0; tier <= TOP; tier++) { const s = club(tier); for (const o of E.clubsForSale(s)) { const d = E.dealFor(s, o); assert.ok(d.price > E.saleOf(d.club), o.kind); const n = E.takeOver(s, o.name); assert.match(E.takeoverBlock(n), /one club a season/); } }
});
test('clubs change hands only when nothing is half finished, and only if you can pay', () => {
  const s = club(), o = E.clubsForSale(s)[0]; s.stats.played = 3; assert.match(E.takeoverBlock(s), /8 more matches/); s.stats.played = 30; assert.equal(E.takeoverBlock(s), null);
  E.kickOff(s); assert.ok(E.takeoverBlock(s)); assert.equal(E.takeOver(s, o.name), null); s.live = null; s.round = D.TAKEOVER_CLOSES + 1; assert.ok(E.takeoverBlock(s)); s.round = 0;
  const d = E.dealFor(s, o); s.wallet = d.price - d.sale - 1; assert.equal(E.takeOver(s, o.name), null); s.wallet++; assert.ok(E.takeOver(s, o.name));
});
test('a club named after one in the leagues can still be sold', () => {
  const s = club(); s.name = s.table[0].name = s.pools[2][0].name; const n = E.takeOver(s, E.clubsForSale(s).find(o => o.tier === 0).name), all = n.pools.flat().map(t => t.name); assert.equal(new Set(all).size, all.length); assert.ok(all.includes(s.name + ' FC') && n.sold[0].name === s.name + ' FC'); season(n);
});
test('a club saved in the first version can be sold too', () => {
  const s = E.upgradeSave(JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url)))); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, 0); } E.finishMatch(s); s.desk = null; while (!s.seasonEnd) play(s); E.newSeason(s);
  s.wallet = 1e9; const n = E.takeOver(s, E.clubsForSale(s)[0].name); season(n); assert.ok(E.oldClubs(n).some(x => x.name === s.name));
});
