import test from 'node:test'; import assert from 'node:assert/strict';
import * as E from '../docs/engine.js'; import * as D from '../docs/data.js'; import { toCode, fromCode } from '../docs/save.js';
import fs from 'node:fs'; import { EVENTS, MOMENTS, TALKS, decide, optionBlock } from '../docs/events.js';
const club = () => E.newGame({ name: 'Zoë’s XI', colour: 'red', ground: 'x' });
const play = s => { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const r = E.finishMatch(s); s.desk = null; return r; };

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
test('matches finish the work, fill the tills up to their cap and give everyone some fitness back', () => {
  const s = club(); s.squad.forEach(p => { p.fitness = 50; }); assert.ok(E.startUpgrade(s, 'clubhouse')); const n = s.building[0].left;
  for (let i = 1; i <= n; i++) assert.deepEqual(play(s).done.includes('clubhouse'), i === n);
  assert.equal(s.buildings.clubhouse, 2); assert.ok(s.till.clubhouse > 0); for (let i = 0; i < 9; i++) play(s);
  assert.equal(s.till.clubhouse, E.tillCap(s, 'clubhouse')); assert.ok(s.squad.every(p => p.fitness >= D.FIT_LEAST));
});
test('nothing in the rules reads the clock', () => {
  for (const f of ['engine', 'market', 'stadium', 'world', 'condition', 'events', 'data']) assert.ok(!/Date|HOUR|setTimeout/.test(fs.readFileSync(new URL(`../docs/${f}.js`, import.meta.url), 'utf8')), f);
});
test('a club from when the game ran on real time loses nothing it had under way', () => {
  const s = club(); s.t = 1e12; s.morale = 80; s.squad.forEach(p => { delete p.form; delete p.morale; p.fitness = 9; }); s.day = { key: 20261225, picks: [0, 1, 2], from: [0, 0, 0], paid: true };
  s.building = [{ k: 'terrace', start: 1e12, end: 1e12 + 9e6, rushed: true }]; s.works = { part: 'food', start: 1e12, end: 1e12 + 9e6 }; s.trip = { k: 'coast', pos: 'ANY', start: 1e12, end: 1e12 + 9e6 };
  E.upgradeSave(s); assert.equal(s.t, undefined); assert.ok(s.squad.every(p => p.fitness === 100 && p.morale === 80 && p.form === 0)); assert.equal(E.today(s).jobs.length, 3);
  const { done } = play(s); for (const k of ['terrace', 'part:food', 'trip']) assert.ok(done.includes(k), k); assert.equal(s.parts.food, 1); assert.equal(s.trip, null);
});
test('backup codes restore the same club, and broken ones are refused', () => {
  const s = club(); assert.deepEqual(fromCode(toCode(s)), JSON.parse(JSON.stringify(s))); assert.equal(fromCode(toCode(s).slice(0, 900)), null); assert.equal(fromCode('hi'), null);
});

test('a club saved in the first version carries on, mid-match, with its targets kept', () => {
  const s = JSON.parse(fs.readFileSync(new URL('./save-v1.json', import.meta.url))), cash = s.cash, names = s.squad.map(p => p.name).join();
  E.upgradeSave(s);
  assert.equal(s.cash, cash); assert.equal(s.squad.map(p => p.name).join(), names); assert.equal(s.goalsDone.length, s.goal);
  assert.equal(s.pools.length, D.TIERS.length); assert.ok(s.wallet > 0 && s.rival);
  while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, 0); }
  E.finishMatch(s); s.desk = null; while (!s.seasonEnd) play(s); E.newSeason(s); play(s);
  assert.deepEqual(E.upgradeSave(JSON.parse(JSON.stringify(s))), JSON.parse(JSON.stringify(s)));
});
test('every desk decision works in every division and never breaks the numbers', () => {
  for (let tier = 0; tier < D.TIERS.length; tier++) for (const e of EVENTS) for (const i of e.opts.keys()) {
    const s = club(); s.tier = tier; s.cash = s.wallet = 1e7; for (const k in s.biz) s.biz[k] = 5; s.streak = 3; s.season = 3; s.fans = 2000; s.parts.lights = 1; Object.assign(s.boss, { games: 20, won: 14 }); s.squad[0].age = 33; s.squad[1].age = 18; s.form = ['L'];
    if (e.id === 'slump') s.form = ['L', 'L', 'L']; if (e.when) assert.ok(e.when(s) || tier === 0, e.id);
    s.desk = { id: e.id, who: e.who?.(s) }; assert.ok(e.ask(s) && e.opts[i].label(s)); assert.equal(optionBlock(s, e.opts[i]), null);
    assert.ok(decide(s, i).length > 5); assert.equal(s.desk, null);
    assert.ok([s.cash, s.wallet, s.fans, E.spirit(s)].every(Number.isFinite) && s.squad.every(p => p.morale >= 0 && p.morale <= 100));
  }
});
test('reading the clue in a big moment beats guessing', () => {
  const rate = right => { let g = 0; for (let i = 0; i < 4000; i++) { const s = rate.s ||= club(); s.live ||= E.kickOff(s); s.live.moment = { i: 0, who: null }; g += E.resolveMoment(s, right ? MOMENTS[0].best : 0).goal; } return g / 4000; };
  assert.ok(rate(true) > rate(false) + 0.25);
});
test('the cup knocks you out or takes you to the final, and can be won', () => {
  let won = 0, out = 0;
  for (let n = 0; n < 60; n++) { const s = club(); s.squad.forEach(p => { p.ability = p.potential = n % 2 ? 80 : 26; }); while (!s.seasonEnd) { play(s); s.squad.forEach(p => { p.fitness = 100; }); } won += s.stats.cups; out += s.cup.out; assert.equal(s.stats.cups + s.cup.out, 1); assert.ok(s.table.every(t => t.p === 22)); }
  assert.ok(won > 1 && out > 5, `${won} won`); // about one in four strong sides wins it since the draw opened to every club
});
test('businesses pay after every match, managers lift the cap, and money moves only within the league limit', () => {
  const s = club(); s.wallet = 1e6; E.growBiz(s, 'van'); E.growBiz(s, 'taxi'); E.hireManager(s, 'taxi'); const w = s.wallet;
  for (let i = 0; i < 9; i++) play(s);
  assert.ok(Math.abs(s.bizTill.van - D.TILL_MATCHES * E.bizPays(s, 'van')) < 1); assert.ok(Math.abs(s.wallet - w - 9 * E.bizPays(s, 'taxi')) < 1);
  assert.equal(E.invest(s, 1e9), D.INVEST_LIMIT[0]); assert.equal(E.invest(s, 1), 0); s.cash = 1e6; assert.equal(E.takeDividend(s, 1e9), D.INVEST_LIMIT[0]);
});
test('a scouting trip comes home after the matches it said', () => {
  let found = 0; for (let i = 0; i < 40; i++) { const s = club(); s.cash = 1e5; E.startTrip(s, 'abroad'); assert.ok(!E.startTrip(s, 'park')); for (let n = 1; n <= D.TRIPS.abroad.matches; n++) assert.equal(play(s).done.includes('trip'), n === D.TRIPS.abroad.matches); assert.equal(s.trip, null); found += s.report ? 1 : 0; } assert.ok(found > 25);
});

test('three jobs at a time, paid once, with a new set straight away, and never an impossible one', () => {
  const s = club(), d = E.today(s); assert.equal(d.jobs.length, 3); assert.equal(E.claimDay(s), 0);
  for (const k of ['played', 'won', 'collects', 'works', 'trips', 'grown']) s.stats[k] += 9;
  const had = s.wallet; assert.ok(E.claimDay(s) > 0); assert.ok(s.wallet > had); assert.equal(E.claimDay(s), 0); assert.ok(!E.today(s).done);
  for (const k in s.buildings) s.buildings[k] = D.MAX_LEVEL; for (const k in s.biz) s.biz[k] = D.BIZ_MAX;
  for (let i = 0; i < 30; i++) { s.day = null; assert.ok(E.today(s).jobs.every(j => !/building|business/.test(j.text))); }
});
test('the half-time talk comes once, and reading the room helps', () => {
  const s = club(); E.kickOff(s); let talks = 0;
  while (s.live.min < 90) { E.playMinute(s); if (s.live.moment?.talk !== undefined) { talks++; assert.ok(E.momentText(s).text.startsWith('Half time')); const a = s.live.att; E.resolveMoment(s, TALKS[s.live.moment.talk].best); assert.ok(s.live.att > a); } else if (s.live.moment) E.resolveMoment(s, 0); }
  assert.equal(talks, 1);
});
test('a chairman who has won it all can take on a new club and keep what is theirs', () => {
  const s = club(); assert.equal(E.moveOn(s, { name: 'New', colour: 'claret', ground: 'G' }), null);
  s.stats.titles[D.TIERS.length - 1] = 1; s.home = 4; const n = E.moveOn(s, { name: 'New', colour: 'claret', ground: 'G' });
  assert.equal(n.home, 4); assert.equal(n.legacy, 1); assert.equal(n.tier, 0); assert.ok(!E.canMoveOn(n)); n.biz.van = 1; assert.equal(E.bizPays(n, 'van'), D.PASSIVE_MONEY * D.BUSINESSES.van.pays * 1.25);
});

test('a tired team can always play, wins less the more tired it is, and the forecast matches what happens', () => {
  for (const [tier, ability] of [[0, 31], [D.TIERS.length - 1, 90]]) {
    const s = club(); s.tier = tier; s.squad.forEach(p => { p.ability = ability; p.trait = null; }); s.cup.round = 9;  s.boss.skill = D.TIERS[tier].market;
    s.table.forEach((t, i) => { if (i) t.str = ability - 1; }); E.planAhead(s);
    const tire = f => s.squad.forEach(p => { p.fitness = f; p.injured = 0; }), win = [100, 80, 55, 25].map(f => { tire(f); return E.outlook(s).now[0]; });
    win.slice(1).forEach((w, i) => assert.ok(w < win[i] - 0.025, `${win}`));
    let won = 0; const N = 1500;
    for (let i = 0; i < N; i++) { tire(55); s.live = null; assert.ok(E.kickOff(s)); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } won += s.live.gf > s.live.ga; }
    assert.ok(Math.abs(won / N - win[2]) < 0.07, `${won / N} against ${win[2]}`);
  }
});

test('the manager makes the changes alone, up to the limit, and a substitute only runs for the time they play', () => {
  const s = club(), seen = { tired: 0, hurt: 0 };
  for (let i = 0; i < 60; i++) {
    s.squad.forEach(p => { p.fitness = 50; p.injured = 0; p.trait = null; }); const xi = new Set(E.pickXI(s).map(x => x.p.id)); s.squad.forEach(p => { if (!xi.has(p.id)) p.fitness = 100; });
    if (s.seasonEnd) E.newSeason(s); if (!E.kickOff(s)) continue; const start = s.live.xi.map(x => x.id), m = s.live;
    while (m.min < 90) { E.playMinute(s); if (m.moment) E.resolveMoment(s, null); }
    const subs = m.events.filter(e => e.sub); assert.ok(subs.length <= D.SUBS); assert.equal(m.xi.length, 11 - (m.reds?.length || 0)); assert.equal(new Set(m.xi.map(x => x.id)).size, m.xi.length); assert.equal(m.xi.filter(x => x.pos === 'GK').length, 1);
    subs.forEach(e => { seen[e.why] = (seen[e.why] || 0) + 1; }); const late = m.xi.filter(x => !start.includes(x.id) && x.on > 50).map(x => { const p = s.squad.find(p => p.id === x.id); return [p, 90 - x.on, p.fitness]; });
    const r = E.finishMatch(s); s.desk = null; late.forEach(([p, min, was]) => { assert.equal(p.mins, min); assert.ok(was - p.fitness < 7); }); assert.ok(r.hurt.every(h => m.hurt.includes(s.squad.find(p => p.name === h.name && p.injured).id)));
  }
  assert.ok(seen.tired > 25 && seen.hurt > 0, JSON.stringify(seen));
});
test('every sponsor deal pays, overtime finishes a job on the spot, and there is always something close', () => {
  for (const deal of Object.keys(D.DEALS)) { const s = club(); s.deal = deal; E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } const m = E.finishMatch(s).money; assert.ok(Number.isFinite(m.total) && m.sponsor > 0); assert.ok(E.closeTo(s).length); }
  const s = club(); s.cash = 1e5; s.wallet = 1e5; s.buildings.terrace = 1; E.startUpgrade(s, 'terrace'); const w = s.wallet, c = E.overtimeCost(s, 'terrace'); assert.ok(c > 0 && E.overtime(s, 'terrace')); assert.equal(s.buildings.terrace, 2); assert.equal(s.wallet, w - c); assert.equal(s.building.length, 0); assert.ok(!E.overtime(s, 'terrace'));
});

test('fitness moves the win chance on a smooth slope, with no steps, alongside everything else', () => {
  const s = club(); s.squad.forEach(p => { p.trait = null; }); s.cup.round = 9; let last = null, most = 0;
  for (let f = 100; f >= D.FIT_LEAST; f -= 1) { s.squad.forEach(p => { p.fitness = f; }); const w = E.outlook(s).now[0]; if (last !== null) { assert.ok(w < last, `no change at ${f}%`); most = Math.max(most, last - w); } last = w; }
  assert.ok(most < 0.01, `biggest single step ${most}`);
  const by = () => Object.fromEntries(E.factors(s).map(x => [x.id, x.by])), a = by(); assert.ok(a.fitness < 0 && a.venue > 0); s.squad.forEach(p => { p.fitness = 100; }); assert.ok(by().fitness > 0);
  s.squad.forEach(p => { p.ability += 10; }); assert.ok(by().players > a.players); s.squad.forEach(p => { p.morale = 90; p.form = -2; }); assert.ok(by().morale > 0 && by().form < 0);
});

test('the armband helps, milestones are noticed, and the big projects pay off', () => {
  const s = club(), xi = E.pickXI(s), before = E.ratings(s, xi).all; s.captain = xi[5].p.id; assert.ok(E.ratings(s, xi).all > before);
  const p = xi[5].p; p.total = 49; E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } assert.ok(E.finishMatch(s).marks.some(k => k.name === p.name && k.n === 50));
  s.wallet = 1e9; assert.ok(!E.buyExtra(s, 'lab')); s.stats.topTier = D.TIERS.length - 1; const lift = E.outlook(s).now[0]; assert.ok(E.buyExtra(s, 'lab')); assert.ok(E.outlook(s).now[0] > lift);
});

test('big moments keep their order, all work, and rarely repeat', () => {
  assert.equal(MOMENTS[14].best, 1); assert.ok(MOMENTS.length >= 60); // saved matches point into the list by position
  MOMENTS.forEach((M, i) => { for (const c of [0, 1, 2, null]) {
    const s = club(); E.kickOff(s); s.live.min = 86; s.live.moment = { i, who: M.kind || M.side ? null : s.live.xi[9].id };
    const t = E.momentText(s); assert.ok(!/[{}]/.test(t.text) && t.opts.length === 3); const e = E.resolveMoment(s, c); assert.ok(e && !s.live.moment); assert.ok(Number.isFinite(s.live.att + s.live.gf + s.live.ga));
  } });
  const s = club(), seen = []; for (let i = 0; i < 100; i++) { if (s.seasonEnd) E.newSeason(s); s.squad.forEach(p => { p.injured = 0; }); s.desk = null; E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) { if (s.live.moment.i !== undefined) seen.push(s.live.moment.i); E.resolveMoment(s, 0); } } E.finishMatch(s); }
  const again = seen.filter((x, i) => seen.slice(Math.max(0, i - 6), i).includes(x)).length; assert.ok(again < seen.length * 0.12, `${again} repeats in ${seen.length}`);
});

test('ticket price moves the crowd and the fan base smoothly', () => {
  const s = E.newGame({ name: 'A', ground: 'B', colour: 'red' }); s.fans = 100;
  let last = Infinity;
  for (let p = E.priceRange(s)[0]; p <= E.priceRange(s)[1]; p += 0.1) { const c = E.turnout(p / E.fairPrice(s)); assert.ok(c < last && (last === Infinity || last - c < 0.08)); last = c; }
  assert.ok(E.forecastGate(s, 3).crowd > E.forecastGate(s, 8).crowd);
  assert.ok(E.forecastGate(s, 3).fans > 0 && E.forecastGate(s, 8).fans < 0);
  assert.equal(E.setPrice(s, 9999), E.priceRange(s)[1]); assert.equal(E.setPrice(s, NaN), E.priceRange(s)[0]);
});
test('parts are built one at a time, up to what the ground allows', () => {
  const s = E.newGame({ name: 'A', ground: 'B', colour: 'red' }); s.cash = 1e9;
  const before = E.capacity(s);
  assert.ok(E.startPart(s, 'away')); assert.ok(!E.startPart(s, 'roof'));
  while (s.works) play(s); assert.equal(s.parts.away, 1); assert.ok(E.capacity(s) > before);
  s.parts.away = D.SITES[0].parts; assert.match(E.partBlock(s, 'away'), /no room/);
});
test('moving keeps everything, makes room and keeps the price in step', () => {
  const s = E.newGame({ name: 'A', ground: 'B', colour: 'red' }); s.cash = 1e6; s.parts.food = 2;
  assert.match(E.moveBlock(s), /Reach/); s.stats.topTier = 1;
  E.setPrice(s, E.fairPrice(s) * 1.2); const cap = E.capacity(s), r = E.priceRatio(s);
  assert.ok(E.startMove(s, { style: 'bowl', name: ' New Place ' })); assert.equal(s.site, 0);
  for (let i = 1; i <= D.SITES[1].matches; i++) assert.equal(play(s).done.includes('site'), i === D.SITES[1].matches);
  assert.equal(s.ground, 'New Place'); assert.equal(s.parts.food, 2); assert.ok(E.capacity(s) > cap); assert.ok(Math.abs(E.priceRatio(s) - r) < 0.03);
});
test('a new club starts against beatable sides, and the league is still whole', () => {
  for (let i = 0; i < 60; i++) {
    const s = club(), rows = s.table.slice(1).map(t => t.str).sort((a, b) => a - b);
    assert.equal(E.nextFixture(s).opp.str, rows[0]); assert.ok(E.outlook(s).now[0] > 0.35);
    assert.ok(s.table[0].me); assert.equal(new Set(s.table.map(t => t.name)).size, 12);
  }
});
const cupTie = (s, tier, home) => { s.round = D.CUP_AFTER[0]; const o = s.pools[tier].find(x => x.name !== s.name); s.cup = { round: 0, out: false, tie: { name: o.name, str: o.str, tier, home } }; };
test('any club from any league can come out of the cup draw in every round', () => {
  for (const r of [0, 1, 2, 3, 4]) {
    const seen = new Set();
    for (let i = 0; i < 300; i++) { const s = club(); s.round = D.CUP_AFTER[r]; s.cup = { round: r, out: false, tie: null }; const f = E.nextFixture(s); assert.ok(f.cup && f.opp.name !== s.name); seen.add(f.opp.tier); }
    assert.equal(seen.size, D.TIERS.length);
  }
});
test('a bigger cup opponent is worth more, at home and away', () => {
  for (const home of [true, false]) {
    const pay = D.TIERS.map((_, t) => { const s = club(); s.buildings.terrace = 6; cupTie(s, t, home); return E.purse(s); });
    pay.slice(1).forEach((p, i) => assert.ok(p > pay[i], pay.join()));
    const s = club(); cupTie(s, 6, home); const r = play(s); assert.equal(r.money.share, E.cupShare({ tier: 6, home }));
  }
});
test('the money forecast is close to what a defeat pays', () => {
  let gap = 0, n = 0; const s = club();
  for (let i = 0; i < 22; i++) { s.squad.forEach(p => { p.fitness = 100; p.injured = 0; }); const said = E.purse(s), r = play(s); if (r.res === 'L') { gap += Math.abs(said - r.money.total); n++; } }
  assert.ok(!n || gap / n < 45, `${gap / n}`);
});

test('only time on the pitch costs fitness, and one match hardly touches the next', () => {
  const s = club(); s.squad.forEach(p => { p.fitness = 80; p.trait = null; p.injured = 0; }); const odds = E.outlook(s); E.kickOff(s);
  while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, 0); if (s.live.min === 50) E.bench(s).forEach(p => { if (p.pos !== 'GK') p.ability = 60; }); }
  const m = s.live, sub = m.xi.find(x => x.on), on = sub.id, gone = m.off[0], off = gone.id, full = m.xi.find(x => !x.on).id;
  const of = id => s.squad.find(p => p.id === id), unused = E.bench(s).map(p => p.id);
  E.finishMatch(s); assert.ok(unused.length && unused.every(id => of(id).fitness >= 80 + D.REST_BENCH && of(id).mins === 0));
  assert.deepEqual([of(on).mins, of(off).mins, of(full).mins], [90 - sub.on, gone.min, 90]);
  assert.ok(of(on).fitness > of(full).fitness && of(full).fitness > 65);
  const t = club(); t.cup.round = 9; const before = E.outlook(t).now[0]; t.squad.forEach(p => { p.fitness -= odds.cost - E.recovery(t); }); assert.ok(before - E.outlook(t).now[0] < 0.05, `${before} then ${E.outlook(t).now[0]}`);
});
test('form, morale and fitness each move a rating by up to three points, and the screen adds up', () => {
  const s = club(), p = { ...s.squad[5], ability: 50.6, form: 0, morale: 50, fitness: D.FIT_NORMAL }; assert.equal(E.effective(p), 50.6);
  for (const [k, lo, hi] of [['form', -3, 3], ['morale', 0, 100], ['fitness', D.FIT_LEAST, 100]]) { assert.ok(Math.abs(E.effective({ ...p, [k]: lo }) - 47.6) < 1e-9, k); assert.ok(Math.abs(E.effective({ ...p, [k]: hi }) - 53.6) < 1e-9, k); }
  for (let i = 0; i < 200; i++) { if (s.seasonEnd) E.newSeason(s); play(s); for (const q of s.squad) { const x = E.shown(q); assert.ok([x.form, x.morale, x.fitness].every(v => Number.isInteger(v) && Math.abs(v) <= 3)); assert.equal(x.rating, x.ability + x.form + x.morale + x.fitness); assert.ok(Math.abs(x.rating - E.effective(q)) < 2.6); } }
});
test('every way to recover works once before a match, costs what it says and never goes past fully fit', () => {
  for (const k of Object.keys(D.SESSIONS)) {
    const s = club(); s.cash = 1e5; s.squad.forEach(p => { p.fitness = 60; }); s.squad[0].fitness = 95; const m = E.spirit(s), c = E.sessionCost(s, k), grew = s.squad.map(p => p.ability);
    assert.ok(E.session(s, k)); assert.equal(s.cash, 1e5 - c); assert.equal(s.squad[1].fitness, 60 + E.sessionGain(s, k)); assert.equal(s.squad[0].fitness, Math.min(100, 95 + E.sessionGain(s, k))); assert.equal(E.spirit(s) > m, !!D.SESSIONS[k].mood);
    assert.ok(!E.session(s, k)); play(s); if (D.SESSIONS[k].idle) assert.deepEqual(s.squad.map(p => p.ability), grew); assert.ok(E.session(s, k));
  }
  const s = club(); s.cash = 1e5; const [a, b] = s.squad; a.fitness = 40; b.injured = 2; assert.ok(E.treat(s, a)); assert.equal(a.fitness, 40 + E.physioGain(s)); assert.ok(!E.treat(s, b)); s.buildings.training = 3; assert.ok(E.treat(s, b)); assert.equal(b.injured, 1);
});
test('nothing on the desk takes fitness away', () => {
  for (const e of EVENTS) for (let i = 0; i < e.opts.length; i++) { const s = club(); s.cash = s.wallet = 1e7; s.squad.forEach(p => { p.fitness = 60; }); s.squad[0].age = 33; e.opts[i].go(s, s.squad[0]); assert.ok(s.squad.every(p => p.fitness >= 60), e.id); }
});

test('every club plays one way, a plan can suit it or not, and no plan is best against everyone', () => {
  const s = club(), names = D.TEAM_NAMES.flat(); assert.equal(new Set(names.map(E.playOf)).size, Object.keys(D.PLAYS).length);
  for (const approach of Object.keys(D.APPROACHES)) for (const formation of Object.keys(D.FORMATIONS)) { const all = Object.values(D.PLAYS).map(p => p.approach[approach] + p.formation[formation]); assert.ok(Math.min(...all) < 0.1 && Math.max(...all) <= 2.5, `${approach} ${formation}`); }
  const opp = names.find(n => E.playOf(n) === 'press'); s.cup.round = 9; s.table[s.fixtures[0].find(g => g.includes(0))[1]].name = opp;
  s.formation = '5-3-2'; s.approach = 'defend'; assert.equal(E.matchUp(s, opp), 2.5); s.approach = 'attack'; assert.equal(E.matchUp(s, opp), -0.5);
});
test('a season has aims, a boot race, form and results, and pays what the board promised', () => {
  for (let i = 0; i < 12; i++) {
    const s = club(); s.squad.forEach(p => { p.ability += i * 2; }); assert.equal(s.aims.length, 3); assert.equal(new Set(s.aims.map(a => a.id)).size, 3); assert.ok(s.tipped >= 1 && s.tipped <= 12);
    while (!s.seasonEnd) { s.squad.forEach(p => { p.fitness = 100; }); const r = play(s); assert.ok(r.press.text && !/[{}]|UNDEFINED/.test(r.press.text), r.press.text); if (!r.cup) assert.equal(s.lastRound.length, 6); E.stakes(s); }
    const e = s.seasonEnd, T = E.standings(s); assert.ok(s.table.every(t => t.form.length === 5)); assert.equal(e.aimPay, e.aims.filter(a => a.done).length * E.aimPay(s)); assert.ok(e.awards.length && e.boot.goals >= 5 && e.boot.goals < 40, `${e.boot.goals}`);
    for (const [name, x] of Object.entries(s.stars)) assert.ok(x.goals <= s.table.find(t => t.name === name).gf);
    const up = T.slice(0, 2).filter(t => !t.me).map(t => t.name); E.newSeason(s); assert.ok(s.pools.every(p => p.length === 11 || p.length === 12)); assert.equal(new Set(s.pools.flat().map(t => t.name)).size, D.TEAM_NAMES.flat().length);
    s.twist && assert.ok(D.TWISTS[s.twist.id].text(s.twist.club)); if (!e.move) up.forEach(n => assert.ok(s.pools[1].some(t => t.name === n), n));
  }
});
test('what the run-in says is always true', () => {
  let said = 0;
  for (let i = 0; i < 40; i++) {
    const s = club(); s.squad.forEach(p => { p.ability += (i % 8) * 3; }); if (i % 2) { s.tier = 1; } const claims = [];
    while (!s.seasonEnd) { s.squad.forEach(p => { p.fitness = 100; }); const cup = E.cupDue(s), k = cup ? null : E.stakes(s), r = play(s); if (k) claims.push([k.text, r.res]); }
    const { pos, playoff } = s.seasonEnd;
    for (const [t, res] of claims) {
      const won = res === 'W';
      if (/title is yours, whatever/.test(t) || (won && /Win this and the title/.test(t))) { said++; assert.equal(pos, 1, t); }
      if (/Promotion is certain/.test(t) || (won && /you are promoted/.test(t))) { said++; assert.ok(pos <= 2 || playoff.won, `${t} ${pos}`); }
      if (won && /you are in the play-offs/.test(t)) { said++; assert.ok(pos <= 6, `${t} ${pos}`); }
      if (!won && /keeps the play-offs/.test(t)) { said++; assert.ok(pos > 6, `${t} ${pos}`); }
      if (/You are going down/.test(t) || (!won && /and you are relegated/.test(t))) { said++; assert.ok(pos >= 11, `${t} ${pos}`); }
      if (won && /you are safe/.test(t)) { said++; assert.ok(pos <= 10, `${t} ${pos}`); }
      if (!won && /Only a win keeps the top two/.test(t)) { said++; assert.ok(pos > 2, `${t} ${pos}`); }
    }
  }
  assert.ok(said > 20, `${said}`);
});
test('some decisions come back later, and only when asked for', () => {
  const s = club(); s.desk = { id: 'trial' }; decide(s, 0); assert.equal(s.later.length, 1); let back = false;
  for (let i = 0; i < 6 && !back; i++) { E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, null); } E.finishMatch(s); back = s.desk?.id === 'trial2'; if (!back) s.desk = null; }
  assert.ok(back); assert.equal(s.later.length, 0);
});
// A club saved when there were five leagues, on the day it won promotion from the Regional Premier to the National Division.
const fiveLeagues = () => JSON.parse(fs.readFileSync(new URL('./save-five.json', import.meta.url)));
test('a club from the five leagues stays in the league it knows, and a promotion already won still counts', () => {
  const was = fiveLeagues(), s = E.upgradeSave(fiveLeagues()), names = was.pools.flat().map(t => t.name);
  assert.equal(D.TIERS[s.tier].name, 'Regional Premier'); assert.equal(s.cash, was.cash); assert.deepEqual(s.table.map(t => t.pts), was.table.map(t => t.pts)); assert.ok(s.leagueNews);
  assert.ok(names.every(n => s.pools.flat().some(t => t.name === n))); assert.equal(s.stats.titles.length, 7); assert.equal(s.stats.titles.reduce((a, b) => a + b), was.stats.titles.reduce((a, b) => a + b));
  const again = JSON.stringify(s); E.upgradeSave(s); assert.equal(JSON.stringify(s), again);
  E.newSeason(s); assert.equal(D.TIERS[s.tier].name, 'National Division'); assert.equal(s.table.length, 12); assert.ok(s.pools.every(p => p.length >= 11)); assert.equal(new Set(s.pools.flat().map(t => t.name)).size, s.pools.flat().length);
  s.desk = null; while (!s.seasonEnd) { play(s); s.desk = null; }
});
test('old league numbers all move to the same league, wherever they are kept', () => {
  ['County League', 'Regional Premier', 'National Division', 'Championship Division', 'Elite League'].forEach((name, t) => {
    const s = fiveLeagues(); Object.assign(s, { tier: t, seasonEnd: null }); s.stats.topTier = t; s.stats.titles = [0, 0, 0, 0, 0]; s.stats.titles[t] = 2; s.history = [{ season: 1, tier: t, pos: 1, pts: 50 }]; s.cup.tie = { name: 'X', str: 50, tier: t, home: true }; s.squad[0].away = { club: 'X', tier: t, str: 40, start: 0.5, left: 3, reports: [] }; s.squad[1].away = { club: 'Y', tier: -1, str: 20, start: 0.5, left: 3, reports: [] };
    E.upgradeSave(s); for (const n of [s.tier, s.stats.topTier, s.history[0].tier, s.cup.tie.tier, s.squad[0].away.tier]) assert.equal(D.TIERS[n].name, name);
    assert.equal(s.squad[1].away.tier, -1); assert.equal(s.stats.titles[s.tier], 2); assert.ok(!D.GOALS.some(g => /upalliance|upfirst/.test(g.id) && g.done(s) && !s.goalsDone.includes(g.id)));
  });
});
test('every per-league list has a figure for every league, and each league is a step up', () => {
  for (const list of [D.TEAM_NAMES, D.INVEST_LIMIT, D.CUP_VISITORS, D.DAY_PAY, D.OVERDRAFT, D.LOAN_MOST]) assert.equal(list.length, D.TIERS.length);
  D.TIERS.slice(1).forEach((T, i) => { const b = D.TIERS[i]; for (const k of ['sponsor', 'prize', 'fanCap', 'market']) assert.ok(T[k] > b[k], T.name + k); assert.ok(T.strength[0] > b.strength[0] && T.strength[1] > b.strength[1]); });
});
