// A bot that checks in a few times a day for weeks, to see how long the grind really takes.
import * as E from '../docs/engine.js';
import * as D from '../docs/data.js';
import { decide, MOMENTS, TALKS } from '../docs/events.js';

const HOUR = 3600e3;
// Hours of the day each kind of player opens the game. Full recovery takes half an hour, so evening visits come close together.
const PLAY = { light: [8, 20], regular: [8, 12.5, 18, 18.4, 21, 21.5], heavy: [7.5, 8, 10, 12, 12.4, 12.8, 15, 17, ...Array.from({ length: 16 }, (_, i) => 18 + i / 3)] };
export function career({ days = 60, checkins = PLAY.regular, matchesPer = 4 } = {}) {
  let now = 0; const s = E.newGame({ name: 'Bot', colour: 'red', ground: 'x' }, 0), log = [], clock = [];
  for (let d = 0; d < days; d++) for (const h of checkins) {
    now = d * 24 * HOUR + h * HOUR; E.tick(s, now);
    for (let i = 0; i < matchesPer; i++) {
      chores(s, now);
      if (s.seasonEnd) { log.push({ day: d + 1, ...s.seasonEnd, cash: Math.round(s.cash), fans: s.fans, cap: E.capacity(s), team: +E.ratings(s).all.toFixed(1), b: Object.values(s.buildings).join('.'), biz: Object.values(s.biz).join('.'), site: `${s.site}/${Object.values(s.parts).join('.')} £${s.price}`, wallet: Math.round(s.wallet) }); E.newSeason(s); s.deal = 'steady'; }
      const xi = E.pickXI(s); if (xi.reduce((t, x) => t + x.p.fitness, 0) / 11 < 45) break;
      const tier = s.tier; E.kickOff(s); while (s.live.min < 90) { E.playMinute(s); if (s.live.min === 60) for (let q = 0; q < 3; q++) { const o = s.live.xi.map(x => { const b = E.bench(s).map(p => [E.subGain(s, x.id, p.id), p.id]).sort((a, c) => c[0] - a[0])[0]; return b && [b[0], x.id, b[1]]; }).filter(Boolean).sort((a, c) => c[0] - a[0])[0]; if (o?.[0] > 1) E.substitute(s, o[1], o[2]); } if (s.live.moment) E.resolveMoment(s, Math.random() < 0.7 ? (MOMENTS[s.live.moment.i] || TALKS[s.live.moment.talk]).best : 0); } { const r = E.finishMatch(s); (clock[tier] ||= []).push([r.money.total - r.money.cup, E.hourly(s, 'clubhouse') + E.hourly(s, 'shop'), E.perHour(s), 25 / E.recoveryPerHour(s)]); } E.newBadges(s);
      if (s.desk) decide(s, 1) ?? decide(s, 0) ?? (s.desk = null);
      now += 60e3; E.tick(s, now);
    }
    chores(s, now);
  }
  return { s, log, clock };
}
const worth = (s, p) => { const g = E.forecastGate(s, p); return (g.tickets + g.bar) * (1 + g.fans / s.fans * 12); };
function chores(s, now) {
  E.claimDay(s, now); s.focus = [...s.squad].sort((a, b) => (b.potential - b.ability) - (a.potential - a.ability))[0].id;
  E.collect(s, 'clubhouse'); E.collect(s, 'shop'); while (E.claimGoal(s));
  if (s.crews === 1 && s.cash > D.SECOND_CREW_COST * 1.5) E.hireCrew(s);
  for (const p of [...s.youth]) (p.ability > 18 && E.promoteYouth(s, p.id)) || E.releaseYouth(s, p.id);
  for (const k of Object.keys(D.BUSINESSES)) E.collectBiz(s, k);
  // Grow whichever business pays back soonest, then put what the league allows into the club, then live a little.
  for (let i = 0; i < 6; i++) {
    const k = Object.keys(D.BUSINESSES).filter(k => s.biz[k] < D.BIZ_MAX).sort((a, b) => E.bizCost(s, a) / (E.bizHourly(s, a, s.biz[a] + 1) - E.bizHourly(s, a)) - E.bizCost(s, b) / (E.bizHourly(s, b, s.biz[b] + 1) - E.bizHourly(s, b)))[0];
    if (!k || !E.growBiz(s, k)) break;
    if (!s.staff[k] && s.biz[k] >= 4) E.hireManager(s, k);
  }
  if (s.cash > E.wageBill(s) * 60) E.takeDividend(s, s.cash * 0.1); else E.invest(s, s.wallet * 0.1);
  if (s.wallet > (D.HOMES[s.home + 1]?.cost ?? 1e12) * 1.5) E.buyHome(s);
  if (s.wallet > (D.CARS[s.car + 1]?.cost ?? 1e12) * 1.5) E.buyCar(s);
  for (const k in D.EXTRAS) if (s.wallet > D.EXTRAS[k].cost * 2) E.buyExtra(s, k);
  const reserve = E.wageBill(s) * 1.5;
  if (s.report) { const best = [...s.report.players].sort((a, b) => E.reckon(b) - E.reckon(a))[0]; if (E.takeFind(s, best.id)) { if (s.squad.length > 20) E.sell(s, [...s.squad].filter(p => p.pos === best.pos).sort((a, b) => a.ability - b.ability)[0].id); } else E.dropReport(s); }
  if (s.cash > reserve * 3) E.startTrip(s, 'coast', now);
  for (const p of [...s.market].filter(p => !p.loan && p.price < s.cash && p.know < 4).sort((a, b) => E.reckon(b) - E.reckon(a))) if (!p.watch && !E.watch(s, p.id, now)) break;
  for (const p of s.market) if (p.watch && p.know === 4) p.watch = false;
  for (const o of [...s.offers]) if (s.squad.length > 17) E.acceptOffer(s, o.id);
  if (s.cash > (D.SCOUTS[s.scouts + 1]?.cost ?? Infinity) * 3) E.hireScouts(s);
  for (const p of [...s.market].filter(p => !p.loan).sort((a, b) => E.reckon(b) - E.reckon(a))) {
    const same = s.squad.filter(q => q.pos === p.pos).sort((a, b) => a.ability - b.ability);
    if (E.reckon(p) > (same[0]?.ability ?? -9) + 4 && p.age < 31 && s.cash - p.price > reserve && p.price < s.cash * 0.6) {
      if (!E.bid(s, p.id, p.price * 0.9) || s.market.includes(p)) E.buy(s, p.id); if (s.squad.length > 18 && same.length > 1) E.sell(s, same[0].id);
    }
  }
  // Move when there is money to spare, otherwise do the cheapest part. Try a few prices and keep whichever pays best without driving fans off.
  if (s.cash - (D.SITES[s.site + 1]?.cost ?? 1e15) > reserve) E.startMove(s, { style: 'bowl', name: 'New' }, now);
  for (const k of Object.keys(D.PARTS).sort((a, b) => s.parts[a] - s.parts[b])) if (s.cash - E.partCost(k, s.parts[k]) * 1.5 > reserve) E.startPart(s, k, now);
  E.setPrice(s, [.8, .9, 1, 1.1, 1.2].map(r => E.fairPrice(s) * r).sort((a, b) => worth(s, b) - worth(s, a))[0]);
  const order = Object.keys(D.BUILDINGS).sort((a, b) => E.upgradeCost(a, s.buildings[a]) - E.upgradeCost(b, s.buildings[b]));
  for (const k of order) if (s.cash - E.upgradeCost(k, s.buildings[k]) > reserve) E.startUpgrade(s, k, now);
}
if (process.argv[1].endsWith('balance.js')) {
  const mode = process.argv[2] || 'log', opt = { checkins: PLAY[mode] || PLAY.regular };
  if (mode === 'log') {
    const { log, s } = career({ days: 70 });
    console.log(log.map(l => `day ${String(l.day).padStart(2)} S${l.season} tier${l.tier + 1} pos ${String(l.pos).padStart(2)} move ${l.move} cash ${l.cash} wallet ${l.wallet} fans ${l.fans}/${l.cap} team ${l.team} lvls ${l.b} biz ${l.biz} site ${l.site}`).join('\n'), '\n', s.home, s.car, Object.keys(s.extras).join(), 'cups', s.stats.cups, 'badges', Object.keys(s.badges).length, 'goals', s.goalsDone.length);
  } else if (mode === 'clock') {
    // What one match earns against what comes in while the squad gets over it.
    const all = [[], [], [], [], []]; for (let i = 0; i < 4; i++) career({ days: 50 }).clock.forEach((c, t) => all[t].push(...c));
    const mean = (a, i) => a.reduce((t, x) => t + x[i], 0) / a.length;
    all.forEach((a, t) => { const h = mean(a, 3); console.log(`${D.TIERS[t].name}: match ${mean(a, 0).toFixed(0)}, one match of recovery ${(h * 60).toFixed(0)} min, meanwhile club ${(mean(a, 1) * h).toFixed(0)} and own businesses ${(mean(a, 2) * h).toFixed(0)}`); });
  } else {
    const N = 10, first = [[], [], [], [], []];
    for (let i = 0; i < N; i++) { const { log } = career({ days: mode === 'light' ? 150 : 90, ...opt }); first.forEach((a, t) => { const x = log.find(l => l.tier === t && (t === 4 ? l.pos === 1 : l.move === 1)); if (x) a.push(x.day); }); }
    console.log(mode + '\n' + first.map((a, t) => { a.sort((x, y) => x - y); return `  ${t === 4 ? 'top title' : 'promotion from tier ' + (t + 1)}: median day ${a[a.length >> 1]}, range ${a[0]}-${a.at(-1)}, reached by ${a.length}/${N}`; }).join('\n'));
  }
}
