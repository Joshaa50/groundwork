// A bot that checks in a few times a day for weeks, to see how long the grind really takes.
import * as E from '../docs/engine.js';
import * as D from '../docs/data.js';

const HOUR = 3600e3;
export function career({ days = 60, checkins = [8, 12.5, 18, 21.5], matchesPer = 4 } = {}) {
  let now = 0; const s = E.newGame({ name: 'Bot', colour: 'red', ground: 'x' }, 0), log = [];
  for (let d = 0; d < days; d++) for (const h of checkins) {
    now = d * 24 * HOUR + h * HOUR; E.tick(s, now);
    for (let i = 0; i < matchesPer; i++) {
      chores(s, now);
      if (s.seasonEnd) { log.push({ day: d + 1, ...s.seasonEnd, cash: Math.round(s.cash), fans: s.fans, cap: E.capacity(s), team: +E.ratings(s).all.toFixed(1), b: Object.values(s.buildings).join('') }); E.newSeason(s); }
      const xi = E.pickXI(s); if (xi.reduce((t, x) => t + x.p.fitness, 0) / 11 < 45) break;
      E.kickOff(s); while (s.live.min < 90) E.playMinute(s); E.finishMatch(s);
      now += 60e3; E.tick(s, now);
    }
    chores(s, now);
  }
  return { s, log };
}
function chores(s, now) {
  E.collect(s, 'clubhouse'); E.collect(s, 'shop'); while (E.claimGoal(s));
  if (s.crews === 1 && s.cash > D.SECOND_CREW_COST * 1.5) E.hireCrew(s);
  for (const p of [...s.youth]) (p.ability > 18 && E.promoteYouth(s, p.id)) || E.releaseYouth(s, p.id);
  const reserve = E.wageBill(s) * 1.5;
  for (const p of [...s.market].sort((a, b) => b.ability - a.ability)) {
    const same = s.squad.filter(q => q.pos === p.pos).sort((a, b) => a.ability - b.ability);
    if (p.ability > (same[0]?.ability ?? -9) + 4 && p.age < 31 && s.cash - p.price > reserve && p.price < s.cash * 0.6) {
      E.buy(s, p.id); if (s.squad.length > 18 && same.length > 1) E.sell(s, same[0].id);
    }
  }
  const order = Object.keys(D.BUILDINGS).sort((a, b) => E.upgradeCost(a, s.buildings[a]) - E.upgradeCost(b, s.buildings[b]));
  for (const k of order) if (s.cash - E.upgradeCost(k, s.buildings[k]) > reserve) E.startUpgrade(s, k, now);
}
if (process.argv[1].endsWith('balance.js')) {
  const { log } = career({ days: 60 });
  console.log(log.map(l => `day ${String(l.day).padStart(2)} S${l.season} tier${l.tier + 1} pos ${String(l.pos).padStart(2)} move ${l.move} cash ${l.cash} fans ${l.fans}/${l.cap} team ${l.team} lvls ${l.b}`).join('\n'));
  for (const [label, opt] of [['keen (4 visits a day)', {}], ['casual (2 visits a day)', { checkins: [8, 20], matchesPer: 3 }]]) {
    const first = [[], [], []], N = 40;
    for (let i = 0; i < N; i++) { const { log } = career({ days: 120, ...opt }); [0, 1, 2].forEach(t => { const x = log.find(l => l.tier === t && (t === 2 ? l.pos === 1 : l.move === 1)); if (x) first[t].push(x.day); }); }
    console.log(label);
    first.forEach((a, t) => { a.sort((x, y) => x - y); console.log(`  ${t === 2 ? 'top title' : 'promotion from tier ' + (t + 1)}: median day ${a[a.length >> 1]}, range ${a[0]}-${a.at(-1)}, reached by ${a.length}/${N}`); });
  }
}
