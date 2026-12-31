// Buying and selling clubs on screen: who is for sale, what you would walk into, and the handover.
// `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon, dots } from './look.js';
import { drawGround } from './scene.js';
import { play } from './sound.js';

export function takeoverUI(ui) {
  const { esc, money, short, plural, games, ord, sheet, close, kv, crestIn } = ui;
  const S = () => ui.S, kitOf = c => D.COLOURS.find(k => k.id === c.colour) || D.COLOURS[0];
  const num = n => Math.round(n).toLocaleString('en-GB');
  const strength = c => E.ratings({ ...c, squad: c.squad.map(E.neutral) }).all;
  const purse = (sale) => `<div class="facts"><div>Your money<b>${short(S().wallet)}</b></div><div>Your club<b>${short(sale)}</b></div><div>Altogether<b class="good">${short(S().wallet + sale)}</b></div></div>`;

  /* ---------- who is for sale ---------- */

  function row(d) {
    const c = d.club, K = D.SALES[d.offer.kind], poor = d.left < 0;
    return `<button class="row" data-act="saleclub" data-v="${esc(c.name)}">${crestIn(kitOf(c), 'lg2')}<span class="mid"><div class="nm">${esc(c.name)}</div><div class="sm">${K.name}. ${c.table[0].p ? `${ord(E.position(c))} in ` : ''}${D.TIERS[c.tier].short}</div><div class="sm">Strength ${strength(c).toFixed(0)}, ${plural(c.fans, 'fan')}</div></span><span class="price ${poor ? 'dim' : 'good'}">${short(d.price)}${poor ? '<small>Too dear</small>' : ''}</span></button>`;
  }
  function saleSheet() {
    const s = S(), why = E.takeoverBlock(s), order = (a, b) => (a.left < 0) - (b.left < 0) || b.price - a.price, deals = list => list.map(o => E.dealFor(s, o)).sort(order), old = E.oldClubs(s), just = s.sold.filter(x => x.to === s.season);
    sheet(`<h2>Clubs for sale</h2><p>Sell ${esc(s.name)} and buy another club in one deal. Your home, car and businesses in town stay yours.</p>${purse(E.saleOf(s))}
      ${why ? `<p class="note alert">${why}.</p>` : ''}
      ${old.length ? `<h3 class="mini-h">Clubs you used to own</h3><div class="rows">${deals(old).map(row).join('')}</div>` : ''}
      <h3 class="mini-h">On the market</h3><div class="rows">${deals(E.clubsForSale(s)).map(row).join('')}</div>
      <p class="note" style="margin-top:10px">Your team's strength is ${strength(s).toFixed(0)}. New clubs come up at the start of a season and half-way through.${just.length ? ` You can buy ${esc(just.at(-1).name)} back from next season.` : ''}</p>`, 'forsale');
  }

  /* ---------- one club ---------- */

  function saleClub(name) {
    const s = S(), offer = E.findSale(s, name); if (!offer) return saleSheet();
    const d = E.dealFor(s, offer), c = d.club, K = D.SALES[offer.kind], kit = kitOf(c), old = s.sold.find(x => x.name === name && offer.kind === 'old'), debt = E.loanLeft(c), ours = strength(s), theirs = strength(c), mine = c.table[0];
    const stars = [...c.squad].sort((a, b) => b.ability - a.ability).slice(0, 4), known = old ? c.squad.filter(p => old.squad.some(q => q.id === p.id)) : [], cap = E.capacity(c), age = c.squad.reduce((t, p) => t + p.age, 0) / c.squad.length;
    sheet(`<div class="salepic">${drawGround(c, kit, false)}</div>
      <div class="card">${crestIn(kit, 'xl')}<div><h2>${esc(c.name)}</h2><p>${mine.p ? `${ord(E.position(c))} in the ` : ''}${D.TIERS[c.tier].name}</p>${mine.p ? dots(mine.form) : ''}</div></div>
      <p class="stakes">${icon(K.icon)}<span>${K.name}. ${K.text}</span></p>
      <div class="facts"><div>Strength<b>${theirs.toFixed(0)}</b><small class="${theirs > ours + 0.5 ? 'good' : theirs < ours - 0.5 ? 'bad' : ''}">Yours is ${ours.toFixed(0)}</small></div><div>Fans<b>${num(c.fans)}</b><small>You have ${num(s.fans)}</small></div><div>Ground<b>${num(cap)}</b><small>Yours holds ${num(E.capacity(s))}</small></div></div>
      <h3 class="mini-h">${known.length ? 'Still there from your time' : 'Best players'}</h3><div class="heads4">${(known.length ? known.sort((a, b) => b.ability - a.ability).slice(0, 4) : stars).map(p => `<div>${face(p, kit)}<b>${esc(p.name.split(' ').at(-1))}</b><span>${p.pos}, ${Math.floor(p.ability)}</span></div>`).join('')}</div>
      ${kv([['Squad', `${plural(c.squad.length, 'player')}, average age ${Math.round(age)}`, 'txt'], ['Manager', c.boss ? `${esc(c.boss.name)}, skill ${Math.floor(c.boss.skill)}` : 'Nobody', c.boss ? 'txt' : 'txt bad'], ['Player wages', `${money(E.wageBill(c))} a match`], ['Money in the bank', money(c.cash), c.cash < 0 ? 'bad' : 'good'], ['Debts', debt ? `${money(debt)}, ${money(c.loan.each)} a match` : 'None', debt ? 'txt bad' : 'txt good'], ['The cup', c.cup.out ? 'Knocked out' : 'Still in it', 'txt']])}
      <h3 class="mini-h">The deal</h3>${kv([['Your money now', money(s.wallet)], [`${esc(s.name)} sells for`, '+' + money(d.sale), 'good'], [`${esc(c.name)} costs`, money(-d.price), 'bad'], ['Left in your pocket', money(d.left), d.left < 0 ? 'bad' : '']])}
      <details class="more"><summary>What your club is worth</summary>${worthRows(s, d.sale)}</details>
      <div class="stack stick"><button class="btn wide" data-act="saledeal" data-v="${esc(name)}" ${d.block ? 'disabled' : ''}>${old ? 'Buy them back' : 'Buy this club'}</button>${d.block ? `<p class="note">${d.block}.</p>` : ''}<button class="btn wide plain" data-act="forsale">Back to the list</button></div>`, 'saleclub');
  }
  function worthRows(s, sale) {
    const w = E.clubWorth(s);
    return kv([['Players', money(w.players)], ['The ground', money(w.ground)], ['Fans and league place', money(w.name)], ['Money in the bank', money(w.cash), w.cash < 0 ? 'bad' : ''], ...(w.debt ? [['Debts', money(w.debt), 'bad']] : []), ['Agents and lawyers', money(sale - w.total), 'bad'], ['What you get', money(sale), 'good']]);
  }
  function dealSheet(name) {
    const s = S(), offer = E.findSale(s, name), d = offer && E.dealFor(s, offer); if (!d || d.block) return saleSheet();
    sheet(`<h2>Sign the papers?</h2><p>You sell ${esc(s.name)} for ${money(d.sale)}, buy ${esc(name)} for ${money(d.price)}, and have ${money(d.left)} left.</p>
      <h3 class="mini-h">Comes with you</h3><ul class="news"><li class="good">${icon('tick')}<span>Your home, car and every business in town</span></li><li class="good">${icon('tick')}<span>Your titles, badges and club legends</span></li></ul>
      <h3 class="mini-h">Stays at ${esc(s.name)}</h3><ul class="news"><li>${icon('home')}<span>The players, staff, fans, ground and club money</span></li><li>${icon('swap')}<span>Things you bought for the ground</span></li></ul>
      <p class="note" style="margin-top:10px">${esc(s.name)} carry on without you${offer.tier === s.tier ? ', and become your new rivals' : ''}. You can buy them back from next season, if you can meet the price. This is your one deal for the season.</p>
      <div class="stack stick"><button class="btn wide" data-act="dotakeover" data-v="${esc(name)}">Sell up and take over</button><button class="btn wide plain" data-act="saleclub" data-v="${esc(name)}">Think again</button></div>`, 'saledeal');
  }
  /** The first look round: what needs doing, worst first. */
  function arrival(back) {
    const s = S(), says = E.bossSays(s), debt = E.loanLeft(s), li = (k, t, c = '') => `<li class="${c}">${icon(k)}<span>${t}</span></li>`, jobs = [];
    if (!s.boss) jobs.push(li('people', '<b>Find a manager.</b> Nobody is in charge, and it costs the team strength. Look in Squad, under Staff.', 'bad'));
    if (s.cash < 0) jobs.push(li('coin', `<b>The club is ${money(-s.cash)} overdrawn.</b> Sell a player, or put in some of your own money.`, 'bad'));
    if (debt) jobs.push(li('coin', `<b>Old debts of ${money(debt)}.</b> They cost ${money(s.loan.each)} a match for ${games(s.loan.left)}. Tap the money at the top to pay them off early.`, 'bad'));
    jobs.push(li('shirt', `<b>The squad.</b> ${says.rows[0][1]}. ${says.rows[1][1]}.`), li('target', `<b>The league.</b> ${s.table[0].p ? `You are ${ord(E.position(s))}, and the` : 'The'} board wants you to ${E.aimText(s.aims[0]).replace(/^./, x => x.toLowerCase())}.`));
    sheet(`<div class="stage"><div class="rays"></div>${crestIn(kitOf(s), 'xl')}<h2>${back ? 'Welcome back' : 'New owner'}</h2><p>${esc(s.name)} ${back ? 'are yours again' : 'are yours'}. The keys to ${esc(s.ground)} are on the table.</p></div>
      <h3 class="mini-h">First things first</h3><ul class="news">${jobs.join('')}</ul><div class="stack stick"><button class="btn wide" data-act="close">Look round the ground</button></div>`, 'arrival');
  }

  const act = {
    forsale: saleSheet, saleclub: saleClub, saledeal: dealSheet,
    dotakeover: name => { const back = E.findSale(S(), name)?.kind === 'old', n = E.takeOver(S(), name); if (!n) return saleSheet(); close(); ui.enter(n); ui.party(); play.win(); arrival(back); ui.badges(); },
  };
  /** A line for another club's page: that it is for sale, or that it used to be yours. */
  function aboutClub(name) {
    const s = S(), o = E.findSale(s, name), was = s.sold.find(x => x.name === name);
    return `${was ? `<p class="note">You owned them ${was.from === was.to ? `in season ${was.from}` : `from season ${was.from} to season ${was.to}`}.</p>` : ''}${o ? `<button class="btn wide plain" data-act="saleclub" data-v="${esc(name)}" style="margin-top:12px">${icon('swap')}They are for sale</button>` : ''}`;
  }
  return { act, aboutClub };
}
