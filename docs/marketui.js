// The Transfers page: buying, scouting and selling. `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { play } from './sound.js';

const POSN = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };
const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
const span = ([a, b]) => a === b ? `${a}` : `${a}–${b}`;
const matches = n => `${n} ${n === 1 ? 'match' : 'matches'}`;

export function marketUI(ui) {
  const { esc, money, short, dur, sheet, close, kv, toast, party, refresh, coins, idCard } = ui;
  let part = 'buy', only = 'ANY', sort = 'best', shown = 12, offer = null; const want = new Set(); // offer: what the slider says for the player being haggled over

  const tag = (t, c = '') => `<em class="tag ${c}">${t}</em>`;
  const traitTag = p => p.trait && E.look(p).trait ? tag(D.TRAITS[p.trait].name, p.trait === 'glass' ? 'no' : '') : '';
  const traitRow = p => !E.look(p).trait ? [['Character', 'Not known yet', 'txt']] : p.trait ? [[D.TRAITS[p.trait].name, D.TRAITS[p.trait].text, p.trait === 'glass' ? 'bad txt' : 'txt']] : [];
  const upTag = p => ({ yes: tag('Upgrade', 'up'), maybe: tag('Possible upgrade', 'may') })[E.compare(ui.S, p).better] || '';
  const potText = l => l.pot ? span(l.pot) : 'At or past their peak';
  const mine = v => ui.S.squad.find(p => p.id === +v), target = v => ui.S.market.find(p => p.id === +v), anyone = v => target(v) || ui.S.report?.players.find(p => p.id === +v);
  const wageOf = p => { const [a, b] = E.look(p).ab.map(x => E.wage({ ability: x })); return `${a === b ? money(a) : `${money(a)}–${b.toLocaleString('en-GB')}`} a match`; };

  const pips = p => `<span class="pips" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${p.know >= i ? 'on' : p.watch && p.know === i - 1 ? 'now' : ''}"></i>`).join('')}</span>`;
  const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/></svg>';
  function row(p, { act, right = '', tags = '', sub, scout }) {
    const l = E.look(p), main = `<button class="row" data-act="${act}" data-v="${p.id}"><span class="who2">${face(p, ui.kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm">${sub ?? `Age ${p.age}${l.pot ? `, peak ${span(l.pot)}` : ''}`}</div>${tags ? `<div class="tags">${tags}</div>` : ''}</span>${scout ? `<span class="duo"><span class="ab num ${l.sure ? '' : 'est'}">${span(l.ab)}</span>${right}</span>` : `${right}<span class="ab num ${l.sure ? '' : 'est'}">${span(l.ab)}</span>`}</button>`;
    if (!scout) return main;
    const busy = p.watch && !l.sure;
    return `<div class="scoutrow">${main}<button class="scoutbtn ${busy ? 'busy' : ''} ${l.sure ? 'full' : ''}" data-act="${l.sure || busy ? 'target' : 'scout'}" data-v="${p.id}" aria-label="${l.sure ? 'Full report on' : busy ? 'Scouting' : 'Scout'} ${esc(p.name)}">${LENS}<span>${l.sure ? 'Report' : busy ? 'Scouting' : 'Scout'}</span>${pips(p)}</button></div>`;
  }
  /** The scout report: what is known so far, drawn so that you can see it sharpen. The mark is the player they would replace. */
  function report(p) {
    const l = E.look(p), { them } = E.compare(ui.S, p), theirs = them && E.look(them);
    const bar = (name, range, mine, main) => `<div class="skill ${main ? 'main' : ''}"><span>${name}</span><i class="track ${range ? '' : 'none'}">${range ? `<i style="left:${range[0] === range[1] ? 0 : range[0]}%;width:${range[0] === range[1] ? range[0] : range[1] - range[0]}%"></i>` : ''}${mine ? `<u style="left:${mine}%"></u>` : ''}</i><b>${range ? span(range) : '?'}</b></div>`;
    return `<div class="report">${bar('Ability', l.ab, them && Math.floor(them.ability), true)}${l.skills.map(k => bar(k.name, k.range, theirs?.skills.find(x => x.name === k.name)?.range[0])).join('')}
      <p class="note">${them ? `<u></u> ${esc(them.name)}, who they would replace` : 'You have nobody in this position.'}</p></div>`;
  }
  const NEXT = ['Next: their three main skills', 'Next: every skill, and what they are like', 'Next: closer numbers, and roughly what their club will take', 'Next: exact numbers, and the lowest price their club will take'];
  function scoutBox(p) {
    const l = E.look(p), why = E.scoutBlock(ui.S, p), busy = p.watch && !l.sure;
    return `<div class="scoutbox"><div class="cap"><b>${l.sure ? 'Full scout report' : l.know ? `Scout report, part ${l.know} of ${D.FULL_REPORT}` : 'Not scouted yet'}</b>${pips(p)}</div>
      ${l.sure ? (p.watch ? `<button class="btn wide plain" data-act="watch" data-v="${p.id}">Take off your shortlist</button>` : `<button class="btn wide plain" data-act="watch" data-v="${p.id}" ${why ? 'disabled' : ''}>Keep on your shortlist</button>`)
      : busy ? `<p>${NEXT[l.know]}, in <span data-end="${p.next}">${dur(p.next - Date.now())}</span> or after your next match.</p><button class="btn wide plain" data-act="watch" data-v="${p.id}">Stop scouting</button>`
      : `<button class="btn wide scoutgo" data-act="watch" data-v="${p.id}" ${why ? 'disabled' : ''}>Scout this player</button><p>${why ? `${why}.` : `Free. ${NEXT[l.know]}, in ${dur(E.reportTime(ui.S))}.`}</p>`}</div>`;
  }

  /* ---------- the page ---------- */

  function page() {
    const S = ui.S, n = { buy: '', scout: S.report ? 1 : '', sell: S.offers.length + S.youth.length || '' };
    return `<div class="pad"><div class="seg" role="group" aria-label="Transfers">${[['buy', 'Buy'], ['scout', 'Scout'], ['sell', 'Sell']].map(([k, t]) => `<button data-act="mpart" data-v="${k}" aria-pressed="${part === k}">${t}${n[k] ? ` <i class="count">${n[k]}</i>` : ''}</button>`).join('')}</div>${{ buy: buyPart, scout: scoutPart, sell: sellPart }[part]()}</div>`;
  }
  const filter = (v, act) => `<div class="seg slim" role="group" aria-label="Position">${['ANY', 'GK', 'DEF', 'MID', 'FWD'].map(k => `<button data-act="${act}" data-v="${k}" aria-pressed="${v === k}">${k === 'ANY' ? 'All' : k}</button>`).join('')}</div>`;
  const byPos = (a, b) => POS[a.pos] - POS[b.pos] || E.reckon(b) - E.reckon(a);

  const SORTS = { best: ['Best', (a, b) => E.reckon(b) - E.reckon(a)], young: ['Potential', (a, b) => (E.look(b).pot?.[1] ?? 0) - (E.look(a).pot?.[1] ?? 0)], cheap: ['Cheapest', (a, b) => a.price - b.price] };
  const WANT = { up: ['Upgrades', p => E.compare(ui.S, p).better], cash: ['Can afford', p => p.price <= ui.S.cash], free: ['Free agents', p => p.free], loan: ['Loans', p => p.loan] };
  function buyPart() {
    const S = ui.S, left = D.MATCHES_PER_MARKET - S.sinceMarket, kinds = ['free', 'loan'].filter(k => want.has(k)), rules = ['up', 'cash'].filter(k => want.has(k));
    const fits = p => (only === 'ANY' || p.pos === only) && rules.every(k => WANT[k][1](p)) && (!kinds.length || kinds.some(k => WANT[k][1](p)));
    const line = p => row(p, { act: 'target', scout: true, right: `<span class="price ${p.price > S.cash ? 'bad' : ''}">${short(p.price)}</span>`, tags: upTag(p) + (p.free ? tag('Free agent') : p.loan ? tag('Loan') : '') + (p.wanted ? tag('Rival interest', 'no') : '') + traitTag(p) });
    const watched = S.market.filter(p => p.watch), found = S.market.filter(p => !p.watch && fits(p)).sort(SORTS[sort][1]);
    return `${S.deadline ? '<div class="deadline"><b>Deadline day</b>Extra names and lower prices, until you play your next match.</div>' : ''}
      ${watched.length ? `<h2 class="sec" style="margin-top:18px">Your shortlist</h2><div class="rows">${watched.sort(byPos).map(line).join('')}</div>` : ''}
      <h2 class="sec" style="margin-top:18px">Find a player</h2>${filter(only, 'only')}
      <div class="chips">${Object.entries(WANT).map(([k, [t]]) => `<button data-act="want" data-v="${k}" aria-pressed="${want.has(k)}">${t}</button>`).join('')}</div>
      <div class="found"><span>${found.length === 1 ? '1 player' : `${found.length} players`}</span><div class="seg slim">${Object.entries(SORTS).map(([k, [t]]) => `<button data-act="sortby" data-v="${k}" aria-pressed="${sort === k}">${t}</button>`).join('')}</div></div>
      <div class="rows">${found.slice(0, shown).map(line).join('') || '<div class="row note">Nobody fits. Try fewer filters.</div>'}</div>
      ${found.length > shown ? `<button class="btn wide plain" data-act="more" style="margin-top:10px">Show ${Math.min(12, found.length - shown)} more</button>` : ''}
      <p class="note" style="margin-top:8px">About half the names change ${S.deadline || left <= 1 ? 'after your next match' : `in ${left} matches`}. Players you scout stay, unless another club signs them first. Loan players go back at the end of the season, and free agents can't be sold until the next one.</p>
      ${S.deals.length ? '<button class="btn wide plain" data-act="deals" style="margin-top:14px">Past deals</button>' : ''}`;
  }

  function scoutPart() {
    const S = ui.S, t = E.team(S), next = D.SCOUTS[S.scouts + 1];
    const top = S.report ? `<div class="rows"><button class="row" data-act="report"><span class="mid"><div class="nm">${D.TRIPS[S.report.k].name}</div><div class="sm">${S.report.players.length} players to choose from</div></span><span class="price good">Read</span></button></div>`
      : S.trip ? `<div class="rows"><div class="kv"><span>${D.TRIPS[S.trip.k].name}${S.trip.pos && S.trip.pos !== 'ANY' ? `, looking for a ${POSN[S.trip.pos].toLowerCase()}` : ''}</span><b>Back in <span data-end="${S.trip.end}">${dur(S.trip.end - Date.now())}</span></b></div></div>`
      : `<p class="note" style="margin-bottom:6px">Who should they look for?</p>${filter(S.brief, 'brief')}<div class="rows" style="margin-top:10px">${Object.entries(D.TRIPS).map(([k, x]) => { const why = E.tripBlock(S, k); return `<button class="row" data-act="trip" data-v="${k}" ${why ? 'disabled' : ''}><span class="mid"><div class="nm">${x.name}</div><div class="sm wrap">${x.text} ${dur(E.tripTime(S, k))}.</div></span><span class="price ${why ? 'bad' : ''}">${short(E.tripCost(S, k))}</span></button>`; }).join('')}</div>`;
    const facts = x => [['Players scouted at once', x.slots], ['Names in each report', x.finds], ['Players for sale already scouted', x.eye ? `${Math.round(x.eye * 100)}%` : 'None']];
    return `<h2 class="sec" style="margin-top:18px">${S.report ? 'Your scout is back' : S.trip ? 'Your scout is away' : 'Send your scout out'}</h2>${top}
      <p class="note" style="margin-top:8px">You can sign one player from each report, with no fee.</p>
      <h2 class="sec">Being scouted, ${E.scouting(S).length} of ${t.slots}</h2><div class="rows">${E.scouting(S).map(p => row(p, { act: 'target', scout: true })).join('') || '<div class="row note"><span class="mid">Nobody yet. Pick someone under Buy and tap Scout.</span></div>'}</div>
      <h2 class="sec">Your scouting team</h2>${kv([['Now', t.name], ...facts(t).map(([a, v], i) => [a, next && facts(next)[i][1] !== v ? `${v} → ${facts(next)[i][1]}` : v]), ...(next ? [['Chance of a gem', `${Math.round(20 * S.scouts)}% extra → ${20 * (S.scouts + 1)}% extra`]] : [['Chance of a gem', `${20 * S.scouts}% extra`]])])}
      <div class="stack"><button class="btn wide" data-act="hirescouts" ${!next || S.cash < next.cost ? 'disabled' : ''}>${next ? `${next.name}, ${money(next.cost)}` : 'The best there is'}</button>${next?.cost > S.cash ? `<p class="note">You need ${money(next.cost - Math.floor(S.cash))} more.</p>` : ''}</div>
      <h2 class="sec">How scouting works</h2><p class="note">Tap <b>Scout</b> beside any player for sale. The report comes in four parts, one every ${dur(E.reportTime(S))} or after each match, even while the game is closed. Each part narrows the numbers, until you know every skill exactly and the lowest price their club will take.</p>`;
  }

  function sellPart() {
    const S = ui.S, who = o => mine(o.pid), away = S.squad.filter(p => p.away), listed = S.squad.filter(p => p.listed), rest = S.squad.filter(p => !p.listed && !p.away && !p.borrowed);
    const val = p => `<span class="price">${short(E.worth(p))}</span>`;
    return `${S.offers.length ? `<h2 class="sec" style="margin-top:18px">Offers in</h2><div class="rows">${S.offers.map(o => row(who(o), { act: 'offer', sub: `${esc(o.club)}, open for ${matches(o.left)}`, right: `<span class="price good">${short(o.fee)}</span>` }).replace(`data-v="${o.pid}"`, `data-v="${o.id}"`)).join('')}</div>` : ''}
      ${S.youth.length ? `<h2 class="sec">From the academy</h2><div class="rows">${S.youth.map(p => row(p, { act: 'youth' })).join('')}</div>` : ''}
      ${listed.length ? `<h2 class="sec">On the transfer list</h2><div class="rows">${listed.sort(byPos).map(p => row(p, { act: 'player', right: val(p) })).join('')}</div>` : ''}
      ${away.length ? `<h2 class="sec">Out on loan</h2><div class="rows">${away.map(p => row(p, { act: 'player', sub: `${esc(p.away.club)}, back in ${matches(p.away.left)}` })).join('')}</div>` : ''}
      <h2 class="sec">Your players</h2><div class="rows">${rest.sort(byPos).map(p => row(p, { act: 'player', right: val(p) })).join('')}</div>
      <p class="note" style="margin-top:8px">Prices are what each one is worth. Put a player on the transfer list and clubs bid after your matches, or sell on the spot for less.</p>`;
  }

  /* ---------- sheets ---------- */

  const SAID = { near: 'That is very close. A little more and they will shake on it.', short: 'Not enough, but they are still talking.', far: 'They want a good deal more than that.', insult: 'They took that as an insult.' };
  function targetSheet(p, still) {
    const S = ui.S, l = E.look(p), why = E.buyBlock(S, p), rows = [['Could reach', potText(l)], ...traitRow(p), ['Wage', wageOf(p)], ...(l.cost ? [['Lowest price', l.sure ? money(l.cost[0]) : `${money(l.cost[0])}–${l.cost[1].toLocaleString('en-GB')}`, 'good']] : [])];
    const y = still ? ui.sheetTop() : 0;
    const lo = Math.round(p.price * 0.6 / 10) * 10, most = Math.min(p.price, Math.floor(S.cash)), haggling = !p.loan && !p.free && p.patience > 0 && most > lo && S.squad.length < D.SQUAD_MAX;
    if (offer?.id !== p.id) offer = { id: p.id, amount: Math.min(most, Math.round(p.price * 0.85 / 10) * 10), extra: false };
    offer.amount = Math.max(lo, Math.min(most, offer.amount));
    sheet(`${idCard(p, `${POSN[p.pos]}, age ${p.age}. ${p.free ? 'Out of contract' : `${p.loan ? 'On offer from' : 'Plays for'} ${esc(p.club)}`}.<br>${upTag(p)}`)}
      ${p.wanted ? `<p class="note alert">${esc(p.wanted)} want this player too, and could sign them after any match.</p>` : ''}${scoutBox(p)}${report(p)}${kv(rows)}
      ${haggling ? `<h3 class="mini-h">Make an offer</h3>${p.said ? `<p class="note alert">${SAID[p.said]}${p.said === 'insult' ? '' : ` They now ask ${money(p.price)}.`}</p>` : ''}
        <div class="bid"><b class="num" id="bidv">${money(offer.amount)}</b><span>They listen to ${p.patience === 1 ? 'one more offer' : `${p.patience} more offers`}</span></div>
        <input class="bidslide" type="range" data-slide="bid" min="${lo}" max="${most}" step="10" value="${offer.amount}" aria-label="Your offer">
        ${E.sellOnCounts(p) ? `<button class="check" data-act="bidextra" data-v="${p.id}" aria-pressed="${offer.extra}"><i></i><span>Promise them 20% of any future sale<small>Makes your offer look ${Math.round((D.SELL_ON_WORTH - 1) * 100)}% bigger today.</small></span></button>` : ''}` : ''}
      <div class="stack stick">${haggling ? `<button class="btn wide" data-act="bid" data-v="${p.id}">Make this offer</button>` : ''}<button class="btn wide ${haggling ? 'plain' : ''}" data-act="buy" data-v="${p.id}" ${why ? 'disabled' : ''}>${p.loan ? `Borrow until the season ends, ${money(p.price)}` : p.free ? `Sign for ${money(p.price)}` : `Pay the full ${money(p.price)}`}</button>${why ? `<p class="note">${esc(why)}.</p>` : ''}</div>`, 'target');
    if (still) ui.hold(y);
  }
  function reportSheet() {
    const S = ui.S, r = S.report; if (!r) return;
    const full = S.squad.length >= D.SQUAD_MAX;
    sheet(`<h2>Your scout is back</h2><p>Pick one to sign. There is no fee, but the others will go elsewhere.</p>${r.players.map(p => { const l = E.look(p); return `<div class="find">${idCard(p, `${POSN[p.pos]}, age ${p.age}<br>${upTag(p)}`)}${report(p)}${kv([['Could reach', potText(l)], ...traitRow(p), ['Wage', wageOf(p)]])}<button class="btn wide" data-act="takefind" data-v="${p.id}" ${full ? 'disabled' : ''}>Sign ${esc(p.name)}</button>${scoutBox(p)}</div>`; }).join('')}
      <div class="stack">${full ? '<p class="note">Your squad is full. Sell someone and come back to this report.</p>' : ''}<button class="btn wide plain" data-act="dropreport">None of them</button></div>`, 'report');
  }
  /** Redraws the open sheet in place. */
  function again(id) { const p = target(id); if (p) return targetSheet(p, true); const y = ui.sheetTop(); reportSheet(); ui.hold(y); }
  // New parts of a report arrive in real time, so redraw whatever is showing them.
  let seen = '';
  function pulse(sheetOpen) {
    const now = E.scouting(ui.S).map(p => `${p.id}.${p.know}`).join() + ui.S.market.filter(p => p.know === D.FULL_REPORT).length; if (now === seen) return;
    const first = !seen; seen = now; if (first) return;
    if (ui.tab() === 'transfers') { ui.render(); if (sheetOpen === 'target' && offer && target(offer.id)) again(offer.id); else if (sheetOpen === 'report' && ui.S.report) again(ui.S.report.players[0].id); }
  }
  /** For your own players: exact skills, nothing hidden. */
  const ownSkills = p => `<div class="report own">${E.look(p).skills.map(k => `<div class="skill"><span>${k.name}</span><i class="track"><i style="left:0;width:${k.range[0]}%"></i></i><b>${k.range[0]}</b></div>`).join('')}</div>`;
  function newsSheet(n) {
    if (n.report && ui.S.report) return reportSheet();
    sheet('<h2>Your scout is back</h2><p>Cold, wet and empty-handed. Nobody worth signing this time.</p><div class="stack"><button class="btn wide" data-act="close">Better luck next time</button></div>');
  }
  function offerSheet(v) {
    const S = ui.S, o = S.offers.find(x => x.id === +v), p = o && mine(o.pid); if (!p) return close();
    const why = E.sellBlock(S, p), got = E.keeps(p, o.fee), others = S.squad.filter(q => q.pos === p.pos && q !== p && !q.away).sort((a, b) => b.ability - a.ability)[0];
    sheet(`${idCard(p, `${POSN[p.pos]}, age ${p.age}. ${esc(o.club)} ${o.asked ? 'have made a bid' : 'came in without being asked'}.`)}
      ${kv([['Their offer', money(o.fee), 'good'], ...(got !== o.fee ? [[`You keep, after ${esc(p.owed)} take their share`, money(got)]] : []), ['Worth', money(E.worth(p))], ...(p.paid !== undefined ? [['You paid', p.paid ? money(p.paid) : 'Nothing']] : []), ['Ability', Math.floor(p.ability)], ['Next best in that position', others ? Math.floor(others.ability) : 'Nobody']])}
      <div class="stack"><button class="btn wide" data-act="acceptoffer" data-v="${o.id}" ${why ? 'disabled' : ''}>Sell for ${money(o.fee)}</button>${why ? `<p class="note">${esc(why)}.</p>` : ''}
      ${o.pushed ? '<p class="note">You have already asked for more. This is their final offer.</p>' : `<button class="btn wide plain" data-act="pushoffer" data-v="${o.id}">Ask for more</button><p class="note">Better than an even chance they raise it. A small chance they walk away.</p>`}
      <button class="btn wide plain" data-act="rejectoffer" data-v="${o.id}">Turn it down</button>${o.asked ? '' : '<p class="note">The player might be upset to miss a move.</p>'}</div>`, 'offer');
  }
  function dealsSheet() {
    const S = ui.S;
    sheet(`<h2>Past deals</h2><p>The last 30, newest first.</p>${kv([['Spent on players', money(S.stats.spent)], ['Made from sales', money(S.stats.sold), 'good']])}<div class="rows" style="margin-top:12px">${S.deals.map(d => `<div class="kv"><span><b class="l">${esc(d.name)}, ${d.pos}</b>${d.in ? d.loan ? `Borrowed from ${esc(d.club)}` : d.club ? `Signed from ${esc(d.club)}` : d.free ? 'Signed without a club' : 'Found by your scout' : d.club ? `Sold to ${esc(d.club)}` : 'Sold on the spot'}, season ${d.season}${!d.in && d.paid !== null && d.fee > d.paid ? `. Profit ${money(d.fee - d.paid)}` : ''}</span><b class="${d.in ? '' : 'good'}">${d.fee ? money(d.fee) : 'Free'}</b></div>`).join('')}</div>`);
  }
  /** The selling half of a squad player's sheet. */
  function sellButtons(p) {
    const S = ui.S, why = E.sellBlock(S, p), o = S.offers.find(x => x.pid === p.id), no = E.lendBlock(S, p);
    if (p.borrowed) return `<p class="note">On loan from ${esc(p.borrowed)} until the end of the season.</p>`;
    if (p.away) return `<p class="note">On loan at ${esc(p.away.club)}, back in ${matches(p.away.left)}. They pay the wages.</p>`;
    return `${o ? `<button class="btn wide" data-act="offer" data-v="${o.id}">${esc(o.club)} offer ${money(o.fee)}</button>` : ''}
      ${p.age <= 21 ? `<button class="btn wide plain" data-act="lend" data-v="${p.id}" ${no ? 'disabled' : ''}>Send on loan for ${matches(D.LOAN_OUT)}</button><p class="note">They improve faster than on your bench, and the other club pays the wages.</p>` : ''}
      <button class="btn wide plain" data-act="list" data-v="${p.id}" ${p.tied === S.season ? 'disabled' : ''}>${p.listed ? 'Take off the transfer list' : 'Put on the transfer list'}</button><p class="note">Worth about ${money(E.worth(p))}. Clubs bid after your matches.${p.owed ? ` ${esc(p.owed)} get 20% of any sale.` : ''}</p>
      <button class="btn wide" data-act="sell" data-v="${p.id}" ${why ? 'disabled' : ''}>Sell now for ${money(E.keeps(p, E.salePrice(p)))}</button>${why ? `<p class="note">${esc(why)}.</p>` : ''}`;
  }

  /* ---------- taps ---------- */

  const signed = (p, text) => { close(); play.win(); ui.badges(); toast(text ?? `${p.name} has signed`); };
  const act = {
    mpart: v => { part = v; ui.render(); }, only: v => { only = v; shown = 12; ui.render(); },
    want: v => { want.has(v) ? want.delete(v) : want.add(v); shown = 12; ui.render(); }, sortby: v => { sort = v; shown = 12; ui.render(); }, more: () => { shown += 12; ui.render(); },
    scout: v => { const p = anyone(v), why = E.scoutBlock(ui.S, p); if (E.watch(ui.S, +v, Date.now())) { refresh(); play.tap(); toast(`Scouting ${p.name}. First part in ${dur(E.reportTime(ui.S))}`); } else toast(why); },
    brief: v => { ui.S.brief = v; refresh(); play.tap(); },
    trip: v => { if (E.startTrip(ui.S, v, Date.now())) { refresh(); play.tap(); toast('Your scout is on the way'); } },
    hirescouts: () => { const n = E.hireScouts(ui.S); if (n) { refresh(); play.win(); toast(`Your scouting team now has: ${n.name.toLowerCase()}`); } },
    report: reportSheet,
    takefind: v => {
      const missed = ui.S.report?.players.find(q => q.gem && q.id !== +v), p = E.takeFind(ui.S, +v); if (!p) return;
      refresh();
      if (!p.gem) return signed(p, missed ? `${p.name} has signed. Word is ${missed.name} was the special one.` : undefined);
      sheet(`<div class="gem"><h2>You have found a gem</h2>${idCard(p, `Ability ${Math.floor(p.ability)} at ${p.age}, and could reach ${span(E.scouted(p))}.`)}<p>The first training session stopped the car park. Nobody there had seen a touch like it.</p></div><div class="stack"><button class="btn wide" data-act="close">Welcome to the club</button></div>`);
      party(); play.win(); ui.badges();
    },
    dropreport: () => { E.dropReport(ui.S); refresh(); close(); },
    target: v => { const p = target(v); if (p) targetSheet(p); else if (anyone(v)) reportSheet(); },
    watch: v => { if (E.watch(ui.S, +v, Date.now())) { refresh(); play.tap(); again(+v); } },
    bidextra: v => { offer.extra = !offer.extra; targetSheet(target(v), true); },
    bid: v => {
      const p = target(v), club = p?.club, r = p && E.bid(ui.S, p.id, offer.amount, offer.extra); if (!r) return;
      refresh();
      if (r === 'no') { offer.amount = Math.round((offer.amount + p.price) / 20) * 10; play.groan(); return targetSheet(p, true); }
      if (r === 'yes') return signed(p, `${club} said yes. ${p.name} has signed`);
      close(); play.groan(); toast(`${club} have ended the talks over ${p.name}`);
    },
    buy: v => { const p = E.buy(ui.S, +v); if (p) { refresh(); signed(p, p.borrowed ? `${p.name} joins on loan` : undefined); } },
    offer: offerSheet, deals: dealsSheet,
    acceptoffer: (v, b) => { coins(b); const p = E.acceptOffer(ui.S, +v); if (p) { refresh(); close(); play.coin(); ui.badges(); toast(`${p.name} sold`); } },
    pushoffer: v => { const o = ui.S.offers.find(x => x.id === +v), r = E.pushOffer(ui.S, +v); if (!r) return; refresh(); r === 'yes' ? play.coin() : play.groan(); if (r === 'gone') close(); else offerSheet(v); toast(r === 'yes' ? `${o.club} go up to ${money(o.fee)}` : r === 'no' ? `${o.club} will not go higher` : `${o.club} have walked away`); },
    rejectoffer: v => { const sad = E.rejectOffer(ui.S, +v); refresh(); close(); toast(sad ? 'Turned down. The player is not happy, and team spirit drops.' : 'Offer turned down'); },
    list: v => { if (E.listPlayer(ui.S, +v)) { refresh(); play.tap(); ui.playerSheet(mine(v)); } },
    lend: v => { const p = E.lend(ui.S, +v); if (p) { refresh(); close(); toast(`${p.name} joins ${p.away.club} on loan`); } },
    sell: (v, b) => { coins(b); const p = E.sell(ui.S, +v); if (p) { refresh(); close(); play.coin(); ui.badges(); toast(`${p.name} sold`); } },
  };
  document.addEventListener('input', e => { if (e.target.dataset?.slide !== 'bid') return; offer.amount = +e.target.value; document.querySelector('#bidv').textContent = money(offer.amount); });
  return { page, act, pulse, ownSkills, newsSheet, sellButtons, open: v => { part = v; }, waiting: () => ui.S.youth.length + ui.S.offers.length + (ui.S.report ? 1 : 0) };
}
