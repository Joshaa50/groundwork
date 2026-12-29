// A bot that plays match after match, to see how long the grind really takes. Nothing in the game runs on a clock, so it is counted in matches.
import * as E from '../docs/engine.js';
import * as D from '../docs/data.js';
import { decide, MOMENTS, TALKS } from '../docs/events.js';

const TOP = D.TIERS.length - 1;
/** `skill` is how often the bot reads a big moment right. `care` is whether it looks after the players between matches. */
export function career({ seasons = 40, skill = 0.7, care = true, leave = true, on = false, hop = null } = {}) {
  let s = E.newGame({ name: 'Bot', colour: 'red', ground: 'x' }), log = [], pay = [], fit = [];  s.leave = leave;
  while (log.length < seasons) {
    chores(s, care); if (hop && s.round % 11 === 0 && !E.takeoverBlock(s)) s = HOPS[hop](s) || s;
    if (s.seasonEnd) {
      log.push({ matches: s.stats.played, ...s.seasonEnd, cash: Math.round(s.cash), fans: s.fans, cap: E.capacity(s), team: +E.ratings(s).all.toFixed(1), b: Object.values(s.buildings).join('.'), biz: Object.values(s.biz).join('.'), site: `${s.site}/${Object.values(s.parts).join('.')} £${s.price}`, wallet: Math.round(s.wallet) });
      if (s.stats.titles[TOP] && !on) break;
      E.renewAll(s); if (s.boss?.years === 1 && E.bossWorth(s) > -0.8) { const a = E.openTalks(s, s.boss); E.offerTerms(s, s.boss, a.wage, a.years); }
      E.newSeason(s); s.deal = 'steady'; E.sellPasses(s, 1); continue;
    }
    fit.push(E.teamFitness(s)); const tier = s.tier; E.kickOff(s);
    while (s.live.min < 90) { E.playMinute(s); if (s.live.moment) E.resolveMoment(s, Math.random() < skill ? (MOMENTS[s.live.moment.i] || TALKS[s.live.moment.talk]).best : 0); }
    const r = E.finishMatch(s); (pay[tier] ||= []).push([r.money.total - r.money.cup, r.made.club, r.made.own]); E.newBadges(s);
    if (s.desk) answer(s);
  }
  return { s, log, pay, fit };
}
/** Ways of changing clubs. up: buys into a higher league as soon as it can. cash: sells for whatever leaves the most in its pocket. best: the strongest club in its league or above that it can afford. */
const HOPS = {
  up: s => deals(s).filter(d => d.offer.tier > s.tier).sort((a, b) => b.price - a.price).slice(0, 1).map(d => E.takeOver(s, d.offer.name))[0],
  cash: s => s.boughtIn ? null : deals(s).sort((a, b) => b.left - a.left).slice(0, 1).map(d => E.takeOver(s, d.offer.name))[0],
  best: s => deals(s).filter(d => d.offer.tier >= s.tier && E.ratings(d.club).all > E.ratings(s).all + 4).sort((a, b) => E.ratings(b.club).all - E.ratings(a.club).all).slice(0, 1).map(d => E.takeOver(s, d.offer.name))[0],
};
const deals = s => E.clubsForSale(s).map(o => E.dealFor(s, o)).filter(d => !d.block);
/** Says yes to players who come to see you, as long as you can keep your word. Anything else gets the second answer. */
function answer(s) {
  const p = s.squad.find(p => p.id === s.desk.who), ask = E.ASKS.some(a => a.id === s.desk.id);
  decide(s, ask ? 0 : 1) ?? decide(s, ask ? 1 : 0) ?? (s.desk = null); if (p?.promise?.k === 'games') p.start = true;
}
/** Hires whoever is best for each job once it is easily affordable, and lets the assistant set the training. */
function backroom(s) {
  if (globalThis.process.env.NOROOM) { s.focus = [[...s.squad].sort((a, b) => (b.potential - b.ability) - (a.potential - a.ability))[0].id]; return; }
  for (const r of Object.keys(D.ROLES)) { const h = s.hands.filter(h => h.role === r)[0]; if (h && !s.seasonEnd && s.cash > E.hireCost(s, h) * 5 + E.wageBill(s) * 2 && E.handLevel(s, h) > E.level(s, r) + 0.2) E.hireHand(s, h.id); }
  s.focus = [...s.squad].sort((a, b) => (b.potential - b.ability) - (a.potential - a.ability)).slice(0, E.extraSlots(s)).map(p => p.id);
  if (!E.adviseAll(s) && !s.room.assistant) for (const p of s.squad) if (!p.drill && p.potential - p.ability < 2) { const k = E.drillsFor(p).slice(0, 3).find(k => !E.drillBlock(p, k)); if (k) E.setDrill(s, p, k); }
}
const worth = (s, p) => { const g = E.forecastGate(s, p); return (g.tickets + g.bar) * (1 + g.fans / s.fans * 12); };
function chores(s, care) {
  // The cheapest session that brings the team back up, and the physio for whoever needs it most.
  if (care && !s.seasonEnd) {
    const fit = E.teamFitness(s), k = fit < 72 ? ['massage', 'dayoff'] : fit < 82 ? ['dayoff'] : []; for (const x of k) if (E.session(s, x)) break;
    if (s.cash > E.wageBill(s) * 4) for (const p of [...E.available(s)].sort((a, b) => a.fitness - b.fitness).slice(0, 2)) if (p.fitness < 65) E.treat(s, p);
  }
  if (E.bossWorth(s) < -0.5 && s.jobs[0]) { const b = s.jobs[0]; if (E.bossWorth(s, b) > 0.5 && s.cash > E.payoff(s) * 4) { const a = E.openTalks(s, b); E.offerTerms(s, b, a.wage, a.years); } }
  E.claimDay(s); backroom(s);
  E.collect(s, 'clubhouse'); E.collect(s, 'shop'); while (E.claimGoal(s));
  if (s.crews === 1 && s.cash > D.SECOND_CREW_COST * 1.5) E.hireCrew(s);
  for (const p of [...s.youth]) (p.ability > 18 && E.promoteYouth(s, p.id)) || E.releaseYouth(s, p.id);
  for (const k of Object.keys(D.BUSINESSES)) E.collectBiz(s, k);
  // Grow whichever affordable business pays back soonest, then put what the league allows into the club, then live a little.
  for (let i = 0; i < 6; i++) {
    const back = k => E.bizCost(s, k) / (E.bizPays(s, k, s.biz[k] + 1) - E.bizPays(s, k)), k = Object.keys(D.BUSINESSES).filter(k => s.biz[k] < D.BIZ_MAX && s.wallet >= E.bizCost(s, k) && back(k) < 80).sort((a, b) => back(a) - back(b))[0];
    if (!k || !E.growBiz(s, k)) break;
    if (!s.staff[k] && s.biz[k] >= 4) E.hireManager(s, k);
  }
  if (s.cash > E.wageBill(s) * 60) E.takeDividend(s, s.cash * 0.1); else E.invest(s, s.wallet * 0.1);
  if (s.wallet > (D.HOMES[s.home + 1]?.cost ?? 1e12) * 1.5) E.buyHome(s);
  if (s.wallet > (D.CARS[s.car + 1]?.cost ?? 1e12) * 1.5) E.buyCar(s);
  for (const k in D.EXTRAS) if (s.wallet > D.EXTRAS[k].cost * 2) E.buyExtra(s, k);
  const reserve = E.wageBill(s) * 1.5;
  if (s.report) { const best = [...s.report.players].sort((a, b) => E.reckon(b) - E.reckon(a))[0]; if (E.takeFind(s, best.id)) { if (s.squad.length > 20) E.sell(s, [...s.squad].filter(p => p.pos === best.pos).sort((a, b) => a.ability - b.ability)[0].id); } else E.dropReport(s); }
  if (s.cash > reserve * 3) E.startTrip(s, 'coast');
  for (const p of [...s.market].filter(p => !p.loan && p.price < s.cash && p.know < 4).sort((a, b) => E.reckon(b) - E.reckon(a))) if (!p.watch && !E.watch(s, p.id)) break;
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
  if (s.cash - (D.SITES[s.site + 1]?.cost ?? 1e15) > reserve) E.startMove(s, { style: 'bowl', name: 'New' });
  for (const k of Object.keys(D.PARTS).sort((a, b) => s.parts[a] - s.parts[b])) if (s.cash - E.partCost(k, s.parts[k]) * 1.5 > reserve) E.startPart(s, k);
  E.setPrice(s, [.8, .9, 1, 1.1, 1.2].map(r => E.fairPrice(s) * r).sort((a, b) => worth(s, b) - worth(s, a))[0]);
  const order = Object.keys(D.BUILDINGS).sort((a, b) => E.upgradeCost(a, s.buildings[a], s) - E.upgradeCost(b, s.buildings[b], s));
  for (const k of order) if (s.cash - E.upgradeCost(k, s.buildings[k], s) > reserve) E.startUpgrade(s, k);
}
if (process.argv[1].endsWith('balance.js')) {
  const mode = process.argv[2] || 'log', mean = a => a.reduce((t, x) => t + x, 0) / a.length;
  if (mode === 'log') {
    const { log, s, fit } = career();
    console.log(log.map(l => `match ${String(l.matches).padStart(4)} S${l.season} tier${l.tier + 1} pos ${String(l.pos).padStart(2)} move ${l.move} cash ${l.cash} wallet ${l.wallet} fans ${l.fans}/${l.cap} team ${l.team} lvls ${l.b} biz ${l.biz} site ${l.site}`).join('\n'), '\n', s.home, s.car, Object.keys(s.extras).join(), 'cups', s.stats.cups, 'badges', Object.keys(s.badges).length, 'goals', s.goalsDone.length, 'average fitness', mean(fit).toFixed(0));
  } else {
    // climb: a careful chairman. lazy: never looks after the players and guesses every big moment. own: never lets the manager pick the plan, and never changes it. up, cash, best: buys other clubs, see HOPS.
    const N = +process.argv[3] || 10, first = D.TIERS.map(() => []), pay = D.TIERS.map(() => []), fit = [];
    for (let i = 0; i < N; i++) { const c = career(mode === 'lazy' ? { skill: 0.33, care: false } : mode === 'own' ? { leave: false } : HOPS[mode] ? { hop: mode } : {}); fit.push(...c.fit); c.pay.forEach((p, t) => pay[t].push(...p)); first.forEach((a, t) => { const x = c.log.find(l => l.tier === t && (t === TOP ? l.pos === 1 : l.move === 1)); if (x) a.push([x.matches, x.season]); }); }
    console.log(`${mode}, average fitness ${mean(fit).toFixed(0)}`);
    first.forEach((a, t) => { a.sort((x, y) => x[0] - y[0]); const m = a[a.length >> 1]; console.log(`  ${t === TOP ? 'top title' : `promotion from ${D.TIERS[t].name}`}: match ${m?.[0]}, season ${m?.[1]}, range ${a[0]?.[0]}-${a.at(-1)?.[0]}, reached by ${a.length}/${N}. A match pays ${pay[t].length ? [0, 1, 2].map(i => Math.round(mean(pay[t].map(x => x[i])))).join(', then bar and shop ') : '-'}`); });
  }
}
