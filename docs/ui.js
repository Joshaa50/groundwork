import * as D from './data.js';
import * as E from './engine.js';
import * as Save from './save.js';
import { drawGround, isNight, SPOTS, SIZE, spot } from './scene.js';
import { drawTown, townSpot, TOWN } from './town.js';
import { dress } from './land.js';
import { stadiumScreens } from './stadiumui.js';
import { face } from './face.js';
import { MatchView, awayKit } from './matchview.js';
import { play, setSound, ambience } from './sound.js';
import { marketUI } from './marketui.js';
import { worldUI } from './worldui.js';
import { officeUI } from './officeui.js';
import { staffUI } from './staffui.js';
import { statsUI, markChip } from './statsui.js';
import { peopleUI } from './peopleui.js';
import { takeoverUI } from './takeoverui.js';
import { icon, badge, ring, dots } from './look.js';
import { eventOf, optionBlock, decide } from './events.js';

const $ = s => document.querySelector(s);
const app = $('#app'), layer = $('#layer');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => (n < 0 ? '-£' : '£') + Math.abs(Math.round(n)).toLocaleString('en-GB');
const short = n => { const a = Math.abs(n), f = a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'm' : a >= 1e5 ? Math.floor(a / 1e3) + 'k' : Math.floor(a).toLocaleString('en-GB'); return (n < 0 ? '-£' : '£') + f; };
const plural = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const games = n => `${n} ${n === 1 ? 'match' : 'matches'}`;
const sign = n => n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';

let S = Save.load(), view = null, broken = null; // `broken`: why the club would not open, which also stops it being saved over
if (S) try { E.upgradeSave(S); setSound(S.sound); } catch (e) { broken = e; }
let tab = 'ground', matchTimer = null, fast = !!S?.fast, openSheet = null, offlineReady = false;
const kit = () => D.COLOURS.find(c => c.id === (S?.colour || draft.colour)) || D.COLOURS[0];
const season = () => D.timeOfYear(S.round);
const snowing = () => season() === 'winter' && S.round % 2 === 1 ? '<div class="snow"></div>' : '';
const isPhone = /iPhone/.test(navigator.userAgent), installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const tryout = !!$('meta[name=tryout]'); // the online try-out copy can't be installed or kept offline
let saveWarned = false;
function persist() {
  if (S && !broken && !Save.save(S) && !saveWarned) { saveWarned = true; toast('This browser is blocking saves, so progress will be lost when you close it.'); }
}
let toastTimer;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.toggle('low', !!$('.sheet')); el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2800); }
function paintKit() { const k = kit(), r = document.documentElement.style; r.setProperty('--kit', k.main); r.setProperty('--kit-ink', k.ink); r.setProperty('--kit-trim', k.trim); }

const crestIn = (k, c = '') => `<svg class="crest ${c}" viewBox="0 0 40 44" aria-hidden="true"><path d="M3 3h34v21c0 9-8 15-17 18C11 39 3 33 3 24z" fill="${k.main}" stroke="#fff" stroke-width="2.5"/><path d="M4 25h32c-1 8-8 13-16 16C12 38 5 33 4 25z" fill="${k.trim}" opacity=".9"/><circle cx="20" cy="15" r="6.5" fill="#fff"/><path d="M20 11.5l3.3 2.4-1.2 3.9h-4.2l-1.2-3.9z" fill="#1b1b1b"/></svg>`;
const crest = c => crestIn(kit(), c);
/** Another club's colours. One you used to own keeps yours, unless that would match your shirts now. */
const theirKit = name => { const c = S?.sold.find(x => x.name === name)?.colour; return c && c !== S.colour ? D.COLOURS.find(k => k.id === c) : awayKit(name, kit()); };
const bdg = (name, c = '') => badge(name, theirKit(name), c);
const ICON = {
  ground: '<path d="M3 19V9l9-5 9 5v10z"/><path d="M3 14h18M12 14v5"/>', squad: '<path d="M8 3l4 2 4-2 5 4-3 4-1-1v11H7V10l-1 1-3-4z"/>',
  league: '<path d="M4 20V12h5v8M9 20V5h6v15M15 20v-6h5v6"/>', town: '<path d="M3 20V10h7v10M10 20V4h8v16M18 20v-7h3v7M13 8h2M13 12h2M13 16h2"/>', transfers: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>' };

/* ---------- screens ---------- */

function render() {
  if (!S) return renderStart();
  paintKit();
  const scroll = $('main')?.dataset.tab === tab ? $('main').scrollTop : 0;
  const tabs = [['ground', 'Ground'], ['town', 'Town'], ['squad', 'Squad'], ['league', 'League'], ['transfers', 'Transfers']];
  const note = { ground: E.goalDone(S) || ['clubhouse', 'shop'].some(tillReady) || !!S.desk || !!S.seasonEnd, town: Object.keys(D.BUSINESSES).some(bizReady), squad: office.needsYou(), transfers: market.waiting() };
  app.innerHTML = `
    <header class="top"><button class="id" data-act="club" aria-label="Club details">${crest()}<span class="who"><h1>${esc(S.name)}</h1><span class="sub">${S.table[0].p ? `${ord(E.position(S))} in ${D.TIERS[S.tier].short}` : D.TIERS[S.tier].name}</span><span class="sub">${plural(S.fans, 'fan')}</span></span></button>
      <button class="purses" data-act="invest" aria-label="Club money ${short(S.cash)}, your own money ${short(S.wallet)}"><span class="purse"><small>Club</small><b class="cash num ${S.cash < 0 ? 'neg' : ''}" id="cash">${short(S.cash)}</b></span><span class="purse own"><small>You</small><b class="num" id="own">${short(S.wallet)}</b></span></button></header>
    <main class="${tab} ${isNight() ? 'dark' : ''}" data-tab="${tab}">${{ ground, town, squad, league: world.page, transfers: market.page }[tab]()}</main>
    <nav class="tabs">${tabs.map(([id, n]) => `<button data-act="tab" data-v="${id}" ${tab === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg>${n}${note[id] && tab !== id ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>`;
  $('main').scrollTop = scroll;
}

const tillReady = k => S.buildings[k] && S.till[k] >= Math.max(10, E.tillCap(S, k) * 0.04);
function ground() {
  const g = E.currentGoal(S), done = E.goalDone(S), f = E.nextFixture(S);
  const pc = (x, y) => `left:${(x / SIZE[0] * 100).toFixed(2)}%;top:${(y / SIZE[1] * 100).toFixed(2)}%`;
  const hits = ['pitch', 'terrace', 'stand', 'training', 'clubhouse', 'shop', 'academy'].map(k => {
    const [x, y] = spot(k), [, , , w, h] = SPOTS[k], job = S.building.find(b => b.k === k), L = S.buildings[k], can = !E.upgradeBlock(S, k);
    return `<button class="hit ${job ? 'busy' : can ? 'can' : ''}" data-act="building" data-v="${k}" style="${pc(x, y)};width:${w * 2 / SIZE[0] * 100}%;height:${h * 2 / SIZE[1] * 100}%">
      <span>${job ? `<i>${games(job.left)}</i>` : L ? `${D.BUILDINGS[k].name} <i>${L}</i>` : `Build ${D.BUILDINGS[k].name}`}</span></button>`;
  }).join('');
  const tills = ['clubhouse', 'shop'].filter(tillReady).map(k => { const [x, y] = spot(k); return `<button class="till" data-act="collect" data-v="${k}" style="${pc(x + 14, y - 20)}" aria-label="Collect ${D.BUILDINGS[k].name} takings">${short(S.till[k])}</button>`; }).join('');
  return `<div class="bars">${g ? `<button class="goal ${done ? 'done' : ''}" data-act="goal">${icon(done ? 'tick' : 'target')}<span><small>${done ? 'Target done, tap to collect' : 'Next target'}</small>${esc(g.text)}</span><b>${short(g.reward)}</b></button>` : aimsBar()}${todayPill()}</div>
    <div class="plan"><div class="field">${dress(drawGround(S, kit(), isNight()), season())}${snowing()}${hits}${tills}</div>${stadiumPill()}${gatherPill()}</div>
    ${S.seasonEnd ? `<section class="mcard ask">${icon('cup')}<div><h2>The season is over</h2><p>You finished ${ord(S.seasonEnd.pos)}.</p></div><button class="btn" data-act="review">See how it went</button></section>`
      : S.desk ? `<section class="mcard ask next">${icon('mail')}<div><h2>On your desk</h2><p>Something needs a decision.</p></div><button class="btn" data-act="desk">Open it</button></section>` : matchCard(f)}`;
}
const venue = f => f.home ? 'Home' : 'Away';
/** The next match at a glance: who, how likely a win is, how fresh the team is, and the button to play it. */
function matchCard(f) {
  const o = E.outlook(S), k = E.stakes(S), gap = Math.round(o.fresh[0] * 100) - Math.round(o.now[0] * 100), row = S.table.find(t => t.name === f.opp.name);
  return `<section class="mcard next ${f.cup || f.eu ? 'cup' : ''}">${k?.big ? `<p class="stakes big">${icon('bolt')}<span>${k.text}</span></p>` : ''}
    <button class="fix" data-act="prematch">${bdg(f.opp.name)}<span class="who"><small>${f.eu ? `Europe, ${f.round}` : f.cup ? `Cup, ${f.round.toLowerCase()}` : f.po ? f.round : f.derby ? 'Derby day' : `Match ${S.round + 1} of 22`}, ${f.neutral ? 'neutral ground' : venue(f).toLowerCase()}</small><h2>${esc(f.opp.name)}</h2><span>${row && row.p ? `${ord(E.standings(S).indexOf(row) + 1)} in the table` : f.eu ? E.euroCountry(f.opp.name) : f.cup ? D.TIERS[f.opp.tier].name : D.PLAYS[E.playOf(f.opp.name)].name}</span></span>${ring(o.now[0], pct(o.now[0]).replace('under ', '<'))}<small class="rl">to win</small></button>
    <div class="go"><button class="legs" data-act="care"><span><b style="color:${fitInk(o.fit)}">${legsWord(o.fit)}</b> ${Math.round(o.fit)}% fit</span><u>Recover</u><i class="meter"><i style="width:${o.fit}%;background:${fitCol(o.fit)}"></i></i><small>${gap >= 1 ? `${pct(o.fresh[0])} to win when fresh` : 'As ready as they can be'}</small></button><button class="btn ${S.stats.played < 1 ? 'nudge' : ''}" data-act="prematch">Match day</button></div></section>`;
}
/** Once every target is done, the board's aims for the season take their place. */
function aimsBar() { const a = E.aimsNow(S), n = a.filter(x => x.done).length, next = a.find(x => !x.done); return `<button class="goal" data-act="aims">${icon(next ? 'target' : 'tick')}<span><small>The board wants, ${n} of 3 met</small>${esc(next ? next.text : 'All met. Keep it up.')}</span></button>`; }
/** Empties every till at once, club and town. */
const tillsReady = () => [...['clubhouse', 'shop'].filter(tillReady).map(k => [k, S.till[k]]), ...Object.keys(D.BUSINESSES).filter(bizReady).map(k => [k, S.bizTill[k]])];
function gatherPill() { const t = tillsReady(); return t.length > 1 ? `<button class="gather" data-act="gather">${icon('coin')}<span>Collect all<b>${short(t.reduce((a, x) => a + Math.floor(x[1]), 0))}</b></span></button>` : ''; }

/** The way in to ticket prices, parts and moving. Gold when there is something you can start. */
function stadiumPill() {
  const can = !S.works && (!E.moveBlock(S) || Object.keys(D.PARTS).some(k => !E.partBlock(S, k)));
  return `<button class="stadium ${can ? 'can' : ''}" data-act="stadium">${icon('hammer')}<span><b>Stadium</b>${S.works ? `<i>${games(S.works.left)}</i>` : `Tickets £${S.price.toFixed(2)}`}</span></button>`;
}
function todayPill() {
  const d = E.today(S);
  return `<button class="today ${d.done ? 'ready' : ''}" data-act="today" aria-label="To-do list"><small>${d.done ? 'Collect' : 'To do'}</small><span>${d.jobs.map(j => `<i class="${j.got >= j.of ? 'on' : ''}"></i>`).join('')}</span></button>`;
}
function todaySheet() {
  const d = E.today(S);
  sheet(`<h2>To-do list</h2><p>Finish all three for ${money(d.pay)} in your own pocket. Three new ones come as soon as you collect.</p>
    <div class="rows">${d.jobs.map(j => `<div class="kv"><span style="flex:1">${j.text}<div class="prog"><i style="width:${j.got / j.of * 100}%"></i></div></span><b class="${j.got >= j.of ? 'good' : ''}">${j.got} of ${j.of}</b></div>`).join('')}</div>
    <div class="stack"><button class="btn wide" data-act="claimday" ${d.done ? '' : 'disabled'}>Collect ${money(d.pay)}</button></div>`, 'today');
}
// Tapping an unfinished target takes you to where it gets done.
const LEADS = { drill: 'tosquad:training', backroom: 'tosquad:manager', boss: 'tosquad:manager', renew: 'tosquad:contracts', play: 'prematch', win: 'prematch', win10: 'prematch', van: 'biz:van', taxi: 'biz:taxi', terrace2: 'building:terrace', training: 'building:training', club2: 'building:clubhouse', club4: 'building:clubhouse', stand: 'building:stand', academy: 'building:academy', shop: 'building:shop', price: 'stadium', part1: 'stadium', site1: 'stadium', site2: 'stadium', site3: 'stadium', cap1500: 'building:stand', trip: 'tab:transfers', sign: 'tab:transfers', cup: 'tab:league', cupwin: 'tab:league', half: 'tab:league', up1: 'tab:league', upalliance: 'tab:league', up2: 'tab:league', upfirst: 'tab:league', title3: 'tab:league', up4: 'tab:league', elite: 'tab:league', fans300: 'prematch', home1: 'living', biz4: 'tab:town', biz6: 'tab:town' };

/* ---------- town ---------- */

const bizReady = k => S.biz[k] && !S.staff[k] && S.bizTill[k] >= Math.max(5, E.bizPays(S, k) * 0.5);
const pcAt = (x, y) => `left:${(x / SIZE[0] * 100).toFixed(2)}%;top:${(y / SIZE[1] * 100).toFixed(2)}%`;
function town() {
  const hits = Object.keys(TOWN).map(k => {
    const [x, y] = townSpot(k), [, , , w, h] = TOWN[k], biz = D.BUSINESSES[k], L = S.biz[k];
    const can = biz ? L < D.BIZ_MAX && S.wallet >= E.bizCost(S, k) : S.wallet >= Math.min(D.HOMES[S.home + 1]?.cost ?? 1e15, D.CARS[S.car + 1]?.cost ?? 1e15);
    return `<button class="hit ${can ? 'can' : ''}" data-act="${biz ? 'biz' : 'living'}" data-v="${k}" style="${pcAt(x, y)};width:${w * 2 / SIZE[0] * 100}%;height:${h * 2 / SIZE[1] * 100}%"><span>${biz ? `${biz.name} <i>${L || short(biz.buy)}</i>` : 'Your place'}</span></button>`;
  }).join('');
  const tills = Object.keys(D.BUSINESSES).filter(bizReady).map(k => { const [x, y] = townSpot(k); return `<button class="till" data-act="bizcollect" data-v="${k}" style="${pcAt(x + 10, y - 30)}" aria-label="Collect ${D.BUSINESSES[k].name} takings">${short(S.bizTill[k])}</button>`; }).join('');
  return `<button class="goal" data-act="invest">${icon('coin')}<span><small>Your businesses earn</small>${E.townPays(S) ? `${short(E.townPays(S))} a match, into your own pocket` : 'Nothing yet. Tap one to buy it.'}</span></button>
    <div class="plan"><div class="field">${dress(drawTown(S, isNight(), kit()), season())}${snowing()}${hits}${tills}</div>${gatherPill()}</div>
    <div class="next three"><button class="btn small plain" data-act="invest">${icon('swap')}Move money</button><button class="btn small plain" data-act="living">${icon('car')}Home and car</button><button class="btn small plain" data-act="extras">${icon('plus')}For the ground</button></div>`;
}
const linkText = (k, L) => `${D.BUSINESSES[k].perk < 0 ? '−' : '+'}${+Math.abs(D.BUSINESSES[k].perk * L).toFixed(1)}%`;
function bizSheet(k) {
  const B = D.BUSINESSES[k], L = S.biz[k], cost = E.bizCost(S, k), max = L >= D.BIZ_MAX, poor = S.wallet < cost, link = B.link[0].toUpperCase() + B.link.slice(1);
  sheet(`<h2>${B.name}${L ? `, level ${L}` : ''}</h2><p>${B.blurb}</p>
    ${kv([['Pays you', `${L ? money(E.bizPays(S, k)) + (max ? '' : ' → ') : ''}${max ? '' : money(E.bizPays(S, k, L + 1))} a match`], [link, `${L ? linkText(k, L) + (max ? '' : ' → ') : ''}${max ? '' : linkText(k, L + 1)}`, 'good'], ['Your money', money(S.wallet)]])}
    <div class="stack"><button class="btn wide" data-act="growbiz" data-v="${k}" ${max || poor ? 'disabled' : ''}>${max ? 'Fully grown' : `${L ? 'Expand' : 'Buy'} for ${money(cost)}`}</button>
    ${!max && poor ? `<p class="note">You need ${money(cost - Math.floor(S.wallet))} more.</p>` : ''}
    ${L && !S.staff[k] ? `<button class="btn wide plain" data-act="manager" data-v="${k}" ${S.wallet < E.managerCost(k) ? 'disabled' : ''}>Hire a manager for ${money(E.managerCost(k))}</button><p class="note">Without one, takings stop after ${D.TILL_MATCHES} matches until you collect. A manager banks them for you and earns 10% more.</p>` : L ? '<p class="note">Your manager banks the takings for you.</p>' : ''}</div>`, 'biz:' + k);
}
function investSheet() {
  const room = E.investRoom(S), out = E.dividendRoom(S), parts = most => [0.25, 0.5, 1].map(f => Math.floor(Math.max(0, most) * f));
  const btns = (list, act) => `<div class="seg pay">${list.map(v => `<button data-act="${act}" data-v="${v}" ${v < 1 ? 'disabled' : ''}>${short(v)}</button>`).join('')}</div>`;
  sheet(`<h2>Your money and the club's</h2><p>They are kept apart. The league limits how much can move between them each season.</p>${kv([['Your money', money(S.wallet)], ['Club balance', money(S.cash), S.cash < 0 ? 'bad' : '']])}
    <h3 class="mini-h">Put money into the club</h3><p class="note">You can put in ${money(room)} more this season.</p>${btns(parts(Math.min(S.wallet, room)), 'putin')}
    <h3 class="mini-h">Take money out</h3><p class="note">You can take ${money(out)} more this season. Some fans leave when you do.</p>${btns(parts(Math.min(S.cash, out)), 'takeout')}${office.bankPart()}`, 'invest');
}
function livingSheet() {
  const next = (list, i, act) => list[i + 1] ? `<button class="btn wide" data-act="${act}" ${S.wallet < list[i + 1].cost ? 'disabled' : ''}>${list[i + 1].name}, ${short(list[i + 1].cost)}</button>` : '<p class="note">You have the best there is.</p>';
  sheet(`<h2>Your place</h2><p>Sponsors like a chairman who looks the part. Every step up adds 2% to sponsor money.</p>
    ${kv([['Home', D.HOMES[S.home].name], ['Car', D.CARS[S.car].name], ['Your money', money(S.wallet)]])}
    <h3 class="mini-h">Move house</h3><p class="note">A better address also raises what you can put into the club by 10% and helps when you haggle.</p>${next(D.HOMES, S.home, 'buyhome')}
    <h3 class="mini-h">Change the car</h3><p class="note">Your scout borrows it. Trips get 7% cheaper each time.</p>${next(D.CARS, S.car, 'buycar')}`, 'living');
}
function extrasSheet() {
  sheet(`<h2>For the ground</h2><p>Paid for out of your own pocket. Each one stays for good.</p><div class="rows">${Object.entries(D.EXTRAS).map(([k, x]) => {
    const why = x.need?.(S), own = S.extras[k];
    return `<button class="row" data-act="buyextra" data-v="${k}" ${own || why || S.wallet < x.cost ? 'disabled' : ''}><span class="mid"><div class="nm">${x.name}</div><div class="sm wrap">${x.perk}${why ? `. ${why}` : ''}</div></span><span class="price ${own ? 'good' : S.wallet < x.cost ? 'bad' : ''}">${own ? 'Yours' : short(x.cost)}</span></button>`; }).join('')}</div>`, 'extras');
}

/* ---------- decisions, scouting, trophies ---------- */

function deskSheet() {
  const e = eventOf(S); if (!e) { S.desk = null; close(); return refresh(); }
  const who = S.desk.who && S.squad.find(p => p.id === S.desk.who);
  sheet(`<h2>On your desk</h2><div class="memo">${who ? face(who, kit()) : `<span class="logo">${icon('mail')}</span>`}<p class="big">${esc(e.ask(S))}</p></div><div class="stack">${e.opts.map((o, i) => { const why = optionBlock(S, o); return `<button class="btn wide ${i ? 'plain' : ''}" data-act="decide" data-v="${i}" ${why ? 'disabled' : ''}>${esc(o.label(S))}</button>${why || o.note?.(S) ? `<p class="note">${why ? `${esc(why)}.` : esc(o.note(S))}</p>` : ''}`; }).join('')}</div>`, 'desk');
}
const POSN = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };
const traitRow = p => p.trait ? [[D.TRAITS[p.trait].name, D.TRAITS[p.trait].text, p.trait === 'glass' ? 'bad txt' : 'txt']] : [];
const tag = p => p.trait ? `<em class="tag ${p.trait === 'glass' ? 'no' : ''}">${D.TRAITS[p.trait].name}</em>` : '';
function newsSheet() {
  if (S.leagueNews) { delete S.leagueNews; persist(); return world.leaguesSheet(); }
  const n = S.news; S.news = null; if (!n) return;
  market.newsSheet(n);
}
function trophySheet() {
  const r = S.records, t = S.stats.titles.map((n, i) => [n, D.TIERS[i].name]).filter(x => x[0]);
  const cup = c => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M11 5h18v10c0 7-4 11-9 11s-9-4-9-11z" fill="${c}"/><path d="M11 8H5c0 7 3 10 7 10M29 8h6c0 7-3 10-7 10" fill="none" stroke="${c}" stroke-width="2.6"/><path d="M18 25h4v5h6v4H12v-4h6z" fill="${c}"/></svg>`;
  sheet(`<h2>Trophy room</h2>${t.length || S.stats.cups || S.stats.euros ? `<div class="shelf">${t.map(([n, name]) => `<div>${cup('#e0ac2b')}<b>${name}</b>${n > 1 ? `${n} times` : 'Champions'}</div>`).join('')}${S.stats.euros ? `<div>${cup('#5b8fd6')}<b>European Cup</b>${S.stats.euros > 1 ? `${S.stats.euros} times` : 'Winners'}</div>` : ''}${S.stats.cups ? `<div>${cup('#9fb0ba')}<b>The cup</b>${S.stats.cups > 1 ? `${S.stats.cups} times` : 'Winners'}</div>` : ''}</div>` : '<p>The shelves are up and dusted. Now win something to put on them.</p>'}
    <h3 class="mini-h">Club records</h3>${kv([['Biggest win', r.win ? `${r.win.score}, ${esc(r.win.opp)}` : 'None yet'], ['Biggest home crowd', r.crowd ? r.crowd.toLocaleString('en-GB') : 'None yet'], ['Most goals in a season', r.scorer ? `${esc(r.scorer.name)}, ${r.scorer.goals}` : 'None yet'], ['Longest winning run', r.streak]])}
    <h3 class="mini-h">${S.clubs?.length ? `Clubs before this one</h3>${kv(S.clubs.map(c => [esc(c.name), `${plural(c.seasons, 'season')}, ${plural(c.won, 'win')}`]))}<h3 class="mini-h">` : ''}${S.legends.length ? `Club legends</h3><div class="wall">${S.legends.map(l => `<div>${face({ age: 35, ...l }, kit())}<b>${esc(l.name)}</b>${l.nick ? `“${esc(l.nick)}”<br>` : ''}${plural(l.games, 'game')}${l.goals ? `, ${plural(l.goals, 'goal')}` : ''}${l.home ? '<br>One of our own' : ''}</div>`).join('')}</div><h3 class="mini-h">` : ''}Badges, ${Object.keys(S.badges).length} of ${D.BADGES.length}</h3><div class="rows">${D.BADGES.map(b => `<div class="kv ${S.badges[b.id] ? '' : 'todo'}"><span><b class="l">${b.name}</b>${b.text}</span><b class="${S.badges[b.id] ? 'good' : ''}">${S.badges[b.id] ? 'Done' : short(b.pay)}</b></div>`).join('')}</div>`);
}
/** Coins hop from what was tapped to the balance it pays into. */
function coins(from, own) {
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
  requestAnimationFrame(() => {
    const to = $(own ? '#own' : '#cash')?.getBoundingClientRect(); if (!to) return;
    for (let i = 0; i < 8; i++) {
      const c = document.createElement('i'), dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y, sx = (Math.random() - .5) * 90, sy = -20 - Math.random() * 40; c.className = 'fly'; c.style.left = x + 'px'; c.style.top = y + 'px'; document.body.append(c);
      c.animate([{ transform: 'none' }, { transform: `translate(${sx}px, ${sy}px)`, offset: .35 }, { transform: `translate(${dx}px, ${dy}px) scale(.6)` }], { duration: 620 + i * 45, easing: 'cubic-bezier(.4, 0, .5, 1)' }).onfinish = () => { c.remove(); if (!i) $(own ? '#own' : '#cash')?.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], 220); };
    }
  });
}
function party() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const k = kit(), el = document.createElement('div'); el.className = 'party';
  el.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${[k.main, k.trim, '#f5c542', '#fff'][i % 4]};animation-delay:${(Math.random() * .7).toFixed(2)}s;--r:${Math.round(Math.random() * 720)}deg"></i>`).join('');
  document.body.append(el); setTimeout(() => el.remove(), 3600);
}
function badges() {
  const got = E.newBadges(S); if (!got.length) return;
  persist(); setTimeout(() => { toast(got.length > 1 ? `${got.length} new badges, ${money(got.reduce((t, b) => t + b.pay, 0))} for you` : `Badge: ${got[0].name}, ${money(got[0].pay)} for you`); play.win(); }, 700);
}
function strengthWord(f) {
  const d = E.ratings(S).all + (f.home ? 3 : -3) - f.opp.str;
  return d > 7 ? 'You are favourites.' : d > 2 ? 'You have the edge.' : d > -3 ? 'Evenly matched.' : d > -8 ? 'They look stronger.' : d > -25 ? 'A tough one.' : 'It would take a miracle.';
}
const fitInk = f => f >= 70 ? '#1c7a3f' : f >= 45 ? '#8a5a00' : '#b3261e';
const fitCol = f => f >= 70 ? '#2f9a4f' : f >= 45 ? '#d99a16' : '#c8372d';
const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
function playerRow(p, { act = 'player', right, on, sub, mine } = {}) {
  const pot = E.judge(S, p);
  return `<button class="row ${on ? 'in' : ''}" data-act="${act}" data-v="${p.id}"><span class="who2">${face(p, kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}${tag(p)}${mine && S.focus.includes(p.id) ? '<em class="tag">Extra</em>' : ''}${S.captain === p.id ? '<em class="tag cap2">Captain</em>' : ''}${mine ? folk.tag(p) : ''}</div><div class="sm">${sub ?? `Age ${p.age}${pot ? `, peak ${pot[0]}–${pot[1]}` : ''}`}</div></span>${right}<span class="ab num">${mine ? E.shown(p).rating : Math.floor(p.ability)}</span></button>`;
}
/** Form, morale and fitness as they count today, each from -3 to +3. */
const modsLine = p => { const x = E.shown(p); return `<span class="mods">${[['Form', x.form], ['Morale', x.morale], ['Fitness', x.fitness]].map(([n, v]) => `<span>${n} <b class="${v > 0 ? 'good' : v < 0 ? 'bad' : ''}">${sign(v)}</b></span>`).join('')}</span>`; };
let squadView = 'pitch', squadPart = 'team';
const surname = n => n.split(' ').at(-1);
/** The team on a pitch, attack at the top. The number is their rating today, and the ring round each face is their fitness. */
function pitchView(xi) {
  const line = pos => `<div class="pl">${xi.filter(x => x.pos === pos).map(({ p }) => `<button data-act="player" data-v="${p.id}" aria-label="${esc(p.name)}, rating ${E.shown(p).rating}, fitness ${Math.round(p.fitness)}%"><span class="disc" style="--f:${Math.round(p.fitness)};--c:${fitCol(p.fitness)}">${face(p, kit())}<em>${E.shown(p).rating}</em>${S.captain === p.id ? '<u>C</u>' : ''}</span><b>${esc(surname(p.name))}</b></button>`).join('')}</div>`;
  return `<div class="pitch">${['FWD', 'MID', 'DEF', 'GK'].map(line).join('')}</div>`;
}
const spiritWord = (m = E.spirit(S)) => m > 75 ? 'Buzzing' : m > 58 ? 'Good' : m > 40 ? 'Steady' : m > 22 ? 'Low' : 'Grim';
function squad() {
  const n = E.lastYear(S).length;
  return `<div class="pad"><div class="seg" role="group" aria-label="Squad" style="margin-bottom:14px">${[['team', 'Team'], ['training', 'Training'], ['manager', 'Staff'], ['contracts', 'Contracts']].map(([k, t]) => `<button data-act="spart" data-v="${k}" aria-pressed="${squadPart === k}">${t}${k === 'contracts' && n ? ` <i class="count">${n}</i>` : k === 'manager' && office.needsYou() ? ' <i class="count">!</i>' : ''}</button>`).join('')}</div>${{ team: teamPart, training: back.trainingPart, manager: office.managerPart, contracts: office.contractsPart }[squadPart]()}</div>`;
}
function teamPart() {
  const team = E.pickXI(S), xi = new Set(team.map(x => x.p.id)), r = E.ratings(S), others = S.table.filter(t => !t.me), avg = others.reduce((t, x) => t + x.str, 0) / others.length, d = r.all - avg, fit = E.teamFitness(S);
  const sorted = [...S.squad].sort((a, b) => POS[a.pos] - POS[b.pos] || E.shown(b).rating - E.shown(a).rating);
  const row = p => playerRow(p, { mine: true, on: xi.has(p.id), sub: p.banned && !p.injured ? `<span class="bad">Banned for ${games(p.banned)}</span>` : p.injured ? `<span class="bad">Injured for ${plural(p.injured, 'match').replace('matchs', 'matches')}</span>` : p.away ? `At ${esc(p.away.club)}, ${folk.back(p.away)}` : p.borrowed ? `On loan from ${esc(p.borrowed)}` : `${p.rest ? '<span class="resting">Being rested</span>' : ''}${modsLine(p)}`,
    right: `<span class="fit"><i style="--f:${Math.round(p.fitness)}%;--c:${fitCol(p.fitness)}"></i><small>${Math.round(p.fitness)}%</small></span>` });
  const spare = sorted.filter(p => !xi.has(p.id)), gauge = (v, c) => `<i class="meter"><i style="width:${Math.max(3, Math.min(100, v))}%;background:${c}"></i></i>`;
  return `<div class="facts"><div>Strength<b>${r.all.toFixed(0)}</b><small class="${d > 0.5 ? 'good' : d < -0.5 ? 'bad' : ''}">League ${avg.toFixed(0)}</small></div><div>Fitness<b style="color:${fitInk(fit)}">${Math.round(fit)}%</b>${gauge(fit, fitCol(fit))}</div><div>Morale<b>${spiritWord()}</b>${gauge(E.spirit(S), fitCol(E.spirit(S) + 15))}</div></div>
    <div class="bar2"><div class="seg" role="group" aria-label="Formation">${Object.keys(D.FORMATIONS).map(f => `<button data-act="formation" data-v="${f}" aria-pressed="${S.formation === f}">${f}</button>`).join('')}</div><button class="btn small plain" data-act="squadview">${squadView === 'pitch' ? 'List' : 'Pitch'}</button></div>
    ${squadView === 'pitch' ? pitchView(team) : `<h2 class="sec">Starting eleven</h2><div class="rows">${sorted.filter(p => xi.has(p.id)).map(row).join('')}</div>`}
    ${squadLegs()}<div class="two2 even">${E.outlook(S) ? '<button class="btn plain" data-act="care">Recovery</button>' : ''}${folk.button()}</div>${S.matchLog.length ? '<button class="btn wide plain" data-act="seasonstats" style="margin-top:10px">Season stats and ratings</button>' : ''}<h2 class="sec">On the bench <small>${S.squad.length} of ${D.SQUAD_MAX} in the squad</small></h2><div class="rows">${spare.map(row).join('') || '<div class="row note">Nobody spare. One injury and you are short.</div>'}</div>
    <p class="note" style="margin-top:10px">The manager picks the best eleven and makes the changes during a match. The big number is a player's rating today: their ability, plus or minus up to 3 each for form, morale and fitness. Tap a player to rest, treat, train or sell them. Wages are ${money(E.wageBill(S))} a match.</p>`;
}
function squadLegs() {
  const o = E.outlook(S); if (!o) return '';
  return `<p class="hint">${icon('heart')}<span>${pct(o.now[0])} to win the next match${o.lost >= .01 ? `, or ${pct(o.fresh[0])} with everyone fresh` : ''}. It should leave the team at about ${Math.round(o.after)}%.</span></p>`;
}
/** Which end-of-season zone a place is in: 'up', 'down', 'win' for the top title, or ''. The same rule as `endSeason`. */
const zoneOf = (tier, pos) => tier === D.TIERS.length - 1 && pos === 1 ? 'win' : tier === D.TIERS.length - 1 && pos <= D.EURO_PLACES ? 'eu' : pos <= 2 && tier < D.TIERS.length - 1 ? 'up' : pos <= 6 && tier < D.TIERS.length - 1 ? 'po' : pos >= 11 && tier > 0 ? 'down' : '';
const zoneText = pos => ({ up: 'You are in the promotion places.', po: 'You are in the play-off places.', eu: 'You are in the European places.', down: 'You are in the relegation places.', win: 'You are on course to be champions.' })[zoneOf(S.tier, pos)] || '';
function divisionSheet(i) {
  const T = D.TIERS[i], mine = i === S.tier, last = D.TIERS.length - 1, clubs = (mine ? S.table.filter(t => !t.me) : S.pools[i]).map(t => t.name).sort();
  sheet(`<h2>${T.name}</h2><p>${i === last ? 'The top division.' : `Division ${last - i + 1} of ${last + 1}.`} ${mine ? 'You are in this one now.' : i > S.tier ? `${i - S.tier === 1 ? 'One promotion' : `${i - S.tier} promotions`} away.` : 'You have climbed past this one.'}</p>
    ${kv([['Prize for finishing first', money(T.prize)], ['Usual sponsor cheque', `${money(T.sponsor * D.MATCH_MONEY)} a match`], ['Team strength', `${T.strength[0]} to ${T.strength[1]}`], ['Go up', i < last ? '1st, 2nd and the play-off winners' : 'Nowhere higher'], ['Go down', i ? '11th and 12th' : 'Nobody']])}
    <h3 class="mini-h">Clubs</h3><div class="clubs">${clubs.map(n => `<button data-act="rivalclub" data-v="${esc(n)}">${bdg(n)}<span>${esc(n)}</span></button>`).join('')}</div>`);
}
/* ---------- sheets ---------- */

function sheet(html, id = null) {
  openSheet = id; $('#toast').classList.remove('on');
  layer.innerHTML = `<div class="veil"><section class="sheet" role="dialog" aria-modal="true">${id === 'forced' ? '' : '<button class="x" data-act="close" aria-label="Close">×</button>'}${html}</section></div>`;
}
function close() { layer.innerHTML = ''; openSheet = null; }
const kv = rows => `<div class="rows">${rows.map(([a, b, c = '']) => `<div class="kv"><span>${a}</span><b class="${c}">${b}</b></div>`).join('')}</div>`;

function effects(k, L) {
  const B = D.BUILDINGS[k], n = v => v.toLocaleString('en-GB'), at = L => E.takings({ ...S, buildings: { ...S.buildings, [k]: L } }, k), care = L => ({ ...S, buildings: { ...S.buildings, training: L } });
  return {
    clubhouse: () => [['Bar takings', `${money(at(L))} a match`], ['Matchday spend per fan', `£${(E.matchSpend({ ...S, buildings: { ...S.buildings, clubhouse: L } })).toFixed(2)}`], ['Other buildings up to', `level ${Math.min(D.MAX_LEVEL, L + 1)}`]],
    shop: () => [['Shop takings', `${money(at(L))} a match`]],
    ...Object.fromEntries([['terrace', 'Standing room'], ['stand', 'Seats']].map(([b, t]) => [b, () => [[t, n(E.roomIn(S, b, L))]]])),
    pitch: () => [['Extra strength at home', `+${B.home[L]}`], ['Fitness saved per home match', `${+(B.home[L] * 0.4).toFixed(1)}%`]],
    training: () => [['Player improvement', `+${L * 30}%`], ['Speed of training drills', `+${L * 12}%`], ['Fitness back after each match', `${+E.recovery(care(L)).toFixed(1)}%`], ['Ice baths give back', `${E.sessionGain(care(L), 'massage')}%`], ['Physio can treat', `${E.physioSlots(care(L))} a match`]],
    academy: () => [['New prospect', L ? `every ${D.ACADEMY_EVERY - L} matches` : 'none'], ['Typical ability', L ? `about ${14 + 4 * L}` : 'none'], ['Typical potential', L ? `about ${34 + 5 * L}` : 'none']],
  }[k]();
}
function buildingSheet(k) {
  const B = D.BUILDINGS[k], L = S.buildings[k], job = S.building.find(b => b.k === k), why = E.upgradeBlock(S, k), max = L >= D.MAX_LEVEL;
  const now = effects(k, L), next = max ? null : effects(k, L + 1);
  sheet(`<h2>${B.name}${L ? `, level ${L}` : ''}</h2><p>${B.blurb}</p>
    ${kv(now.map(([a, v], i) => [a, next ? `${L ? v + ' → ' : ''}${next[i][1]}` : v]))}
    ${['terrace', 'stand'].includes(k) && S.lastGate ? `<p class="note" style="margin-top:10px">Last home crowd: ${S.lastGate.crowd.toLocaleString('en-GB')} in a ground that holds ${E.capacity(S).toLocaleString('en-GB')}.${S.lastGate.away ? ` ${S.lastGate.away.toLocaleString('en-GB')} were turned away.` : ' Nobody was turned away.'}</p>` : ''}
    ${['terrace', 'stand'].includes(k) ? '<button class="btn wide plain" data-act="stadium" style="margin-top:12px">Ticket price and other parts</button>' : ''}
    <div class="stack">${job ? `<button class="btn wide" disabled>Ready after ${games(job.left)}</button>${`<button class="btn wide plain" data-act="overtime" data-v="${k}" ${S.wallet < E.overtimeCost(S, k) ? 'disabled' : ''}>Finish it now for ${money(E.overtimeCost(S, k))} of your own</button><p class="note">Pays the crew to work through the night. Cheaper with fewer matches left.</p>`}`
      : max ? '<button class="btn wide" disabled>Fully upgraded</button>'
      : `<button class="btn wide" data-act="upgrade" data-v="${k}" ${why ? 'disabled' : ''}>${L ? 'Upgrade' : 'Build'} for ${money(E.upgradeCost(k, L, S))}, ready after ${games(E.buildMatches(k, L))}</button>${why ? `<p class="note">${why}.</p>` : ''}`}
      ${S.crews === 1 && S.building.length ? `<button class="btn wide plain" data-act="crew" ${S.cash < D.SECOND_CREW_COST ? 'disabled' : ''}>Hire a second building crew for ${money(D.SECOND_CREW_COST)}</button>` : ''}</div>`, 'building:' + k);
}
/** Ability, then what form, morale and fitness add or take away, then the rating that counts in the next match. */
function ratingSum(p) {
  const x = E.shown(p), cell = (n, v, note) => `<span><small>${n}</small><b class="${v > 0 ? 'good' : v < 0 ? 'bad' : ''}">${sign(v)}</b><em>${note}</em></span>`;
  return `<div class="ratesum"><span><small>Ability</small><b>${x.ability}</b><em>&nbsp;</em></span>${cell('Form', x.form, ['Awful', 'Poor', 'Off', 'Normal', 'Good', 'Hot', 'On fire'][x.form + 3])}${cell('Morale', x.morale, spiritWord(p.morale))}${cell('Fitness', x.fitness, `${Math.round(p.fitness)}%`)}<span class="sum"><small>Rating</small><b>${x.rating}</b><em>today</em></span></div>`;
}
function treatButton(p) {
  const why = E.treatBlock(S, p);
  return `<button class="btn wide plain" data-act="treat" data-v="${p.id}" style="margin-top:12px" ${why ? 'disabled' : ''}>${p.injured ? 'Physio: one match less out' : `Physio: +${E.physioGain(S)}% fitness`}, ${money(E.treatCost(p))}</button>${why && why !== 'Nothing to treat' ? `<p class="note">${why}.</p>` : ''}`;
}
/** Every way to win fitness back, on one sheet. `careFrom` is where the button at the bottom returns to. */
let careFrom = null;
function careSheet() {
  const o = E.outlook(S), fit = E.teamFitness(S), used = S.session && D.SESSIONS[S.session], slots = E.physioSlots(S) - S.treated;
  const bad = S.squad.filter(p => !p.away && (p.injured || p.fitness < 90)).sort((a, b) => !!b.injured - !!a.injured || a.fitness - b.fitness).slice(0, 6);
  sheet(`<h2>Rest and recovery</h2><p>Nobody has to wait. Everyone gets back ${Math.round(E.recovery(S))}% between matches, and players who sit one out get ${D.REST_BENCH}% more.</p>
    <div class="state"><div class="cap"><span>Starting eleven</span><b style="color:${fitInk(fit)}">${legsWord(fit)}, ${Math.round(fit)}%</b></div><i class="meter"><i style="width:${fit}%;background:${fitCol(fit)}"></i></i>${o ? `<p class="note" style="margin-top:8px">${pct(o.now[0])} to win the next match${o.lost >= .01 ? `, or ${pct(o.fresh[0])} with everyone fresh` : ''}.</p>` : ''}</div>
    <h3 class="mini-h">For the whole team</h3><p class="note">${used ? `Done: ${used.name.toLowerCase()}. You can pick again after the next match.` : 'Pick one before each match, if you like.'}</p>
    <div class="rows">${Object.entries(D.SESSIONS).map(([k, x]) => { const c = E.sessionCost(S, k); return `<button class="row" data-act="session" data-v="${k}" ${E.sessionBlock(S, k) ? 'disabled' : ''}><span class="mid"><div class="nm">${x.name}</div><div class="sm wrap">+${E.sessionGain(S, k)}% fitness${x.mood ? ', better morale' : ''}. ${x.text}</div></span><span class="price ${S.cash < c ? 'bad' : ''}">${S.session === k ? 'Done' : c ? money(c) : 'Free'}</span></button>`; }).join('')}</div>
    <h3 class="mini-h">The physio</h3><p class="note">${slots > 0 ? `Can treat ${slots === 1 ? 'one player' : `${slots} players`} before the next match. A better Training Ground allows more.` : 'Busy until after the next match.'}</p>
    <div class="rows">${bad.map(p => `<button class="row" data-act="treat" data-v="${p.id}" data-from="care" ${E.treatBlock(S, p) ? 'disabled' : ''}><span class="who2">${face(p, kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm">${p.injured ? `<span class="bad">Injured for ${games(p.injured)}</span>, back one sooner` : `${Math.round(p.fitness)}% fit, up to ${Math.min(100, Math.round(p.fitness + E.physioGain(S)))}%`}</div></span><span class="price">${money(E.treatCost(p))}</span></button>`).join('') || '<div class="row note">Nobody needs treatment.</div>'}</div>
    <div class="stack stick"><button class="btn wide" data-act="${careFrom === 'prematch' ? 'prematch' : 'close'}">${careFrom === 'prematch' ? 'Back to the match' : 'Done'}</button></div>`, 'care');
}
const idCard = (p, text) => `<div class="card">${face(p, kit())}<div><h2>${esc(p.name)}</h2><p>${text}</p></div></div>`;
function playerSheet(p) {
  const pot = E.judge(S, p), also = back.altText(p), away = p.away;
  sheet(`${idCard(p, `${POSN[p.pos]}, age ${p.age}${p.nick ? `. Known as “${esc(p.nick)}”` : ''}`)}
    ${away ? folk.loanCard(p) : ratingSum(p) + stats.playerMarks(p) + folk.promiseCard(p)}
    ${kv([['Could reach', pot ? `${pot[0]}–${pot[1]}` : 'At their peak'], ...(also ? [['Can also play', `In ${also}`.replace('In up', 'Up'), 'good']] : []), ...(p.mark ? [['Last match', `${p.mins} minutes`]] : p.mins === 0 && S.stats.played ? [['Last match', 'Did not play']] : []), ...traitRow(p), ...folk.rows(p), ['Contract', p.borrowed || p.years === undefined ? 'On loan' : p.years <= 1 ? 'Ends this season' : `${p.years} seasons left`, p.years <= 1 ? 'bad' : ''], ['Wage', money(E.wage(p)) + ' a match'], ...(p.banned ? [['Banned', games(p.banned), 'bad']] : []), ...(p.cards ? [['Yellow cards', `${p.cards}, banned at ${(Math.floor(p.cards / D.BOOKED_BAN) + 1) * D.BOOKED_BAN}`]] : []), ['This season', stats.seasonLine(p)], ['For the club', `${plural(p.scored ?? p.goals, 'goal')} in ${plural(p.total || 0, 'game')}`], ...(p.stars ? [['Player of the match', p.stars === 1 ? 'Once' : `${p.stars} times`]] : [])])}
    <h3 class="mini-h">Skills</h3>${back.skillBars(p)}
    <button class="btn wide plain" data-act="drill" data-v="${p.id}" ${away ? 'disabled' : ''}>${icon('up')}Training: ${back.drillName(p.drill).toLowerCase()}</button>
    ${folk.loanHistory(p)}
    ${p.story?.length ? `<h3 class="mini-h">Their story</h3>${world.storyOf(p)}` : ''}
    ${p.away ? '' : treatButton(p)}${office.contractLine(p)}
    ${away ? '' : `<div class="trio3"><button class="btn small plain" data-act="captain" data-v="${p.id}" aria-pressed="${S.captain === p.id}">${icon('star')}Captain</button><button class="btn small plain" data-act="rest" data-v="${p.id}" aria-pressed="${!!p.rest}">${icon('heart')}${p.rest ? 'Resting' : 'Rest'}</button><button class="btn small plain" data-act="startthem" data-v="${p.id}" aria-pressed="${!!p.start}">${icon('whistle')}${p.start ? 'Starting' : 'Start'}</button></div>
    <p class="note">The team is a little stronger when its captain plays. Start asks the manager to pick them, whoever else is fit.</p>`}
    <div class="stack">
    ${market.sellButtons(p)}</div>`);
}
function youthSheet(p) {
  const pot = E.judge(S, p), full = S.squad.length >= D.SQUAD_MAX;
  sheet(`${idCard(p, `${p.age} years old, ${POSN[p.pos].toLowerCase()}. No fee, just wages.`)}${kv([['Ability', Math.floor(p.ability)], ...traitRow(p), ['Could reach', pot ? `${pot[0]}–${pot[1]}` : 'At or past their peak'], ['Wage', money(E.wage(p)) + ' a match']])}
    <div class="stack"><button class="btn wide" data-act="promote" data-v="${p.id}" ${full ? 'disabled' : ''}>Add to the squad</button>${full ? '<p class="note">Squad is full.</p>' : ''}<button class="btn wide plain" data-act="release" data-v="${p.id}">Let them go</button></div>`);
}
/* ---------- legs: how fresh the team is and what that does to the next match ---------- */

const pct = v => v < 0.01 ? 'under 1%' : Math.round(v * 100) + '%';
const legsWord = v => { const f = Math.round(v); return f >= 90 ? 'Fresh' : f >= 75 ? 'Ready' : f >= 55 ? 'Tiring' : f >= 35 ? 'Tired' : 'Shattered'; };
const oddsBar = (label, o) => `<div class="odds"><div class="cap"><span>${label}</span><b>${pct(o[0])} to win</b></div><div class="split" role="img" aria-label="Win ${pct(o[0])}, draw ${pct(o[1])}, lose ${pct(o[2])}"><i style="flex:${o[0]}"></i><i style="flex:${o[1]}"></i><i style="flex:${o[2]}"></i></div></div>`;
/** What is behind the win chance, as bars to the left or right of the middle. */
function whyRows() {
  const name = { players: x => `Players, ${x.yours.toFixed(0)} v ${x.theirs.toFixed(0)}`, form: () => 'Form', morale: () => 'Morale', fitness: x => `Fitness, ${Math.round(x.fit)}%`, venue: x => x.home ? 'At home' : 'Away', work: () => 'Training and staff', plan: () => 'The plan', boss: () => 'Manager', bonus: () => 'Win bonus' };
  const list = E.factors(S).filter(x => x.id === 'bonus' ? S.winBonus : x.id !== 'work' || Math.abs(x.by) >= 0.005), most = Math.max(12, ...list.map(x => Math.abs(x.by * 100)));
  return `<div class="why">${list.map(x => { const n = Math.round(x.by * 100); return `<div><span>${name[x.id](x)}</span><i class="${n < 0 ? 'neg' : ''}"><i style="width:${Math.abs(n) / most * 50}%"></i></i><b class="${n > 0 ? 'good' : n < 0 ? 'bad' : ''}">${n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}` : '0'}</b></div>`; }).join('')}</div><p class="note">Points each one adds to or takes from your win chance.</p>`;
}
const vs = (f, mid, sub, head) => { const me = `<span class="side">${crest('xl')}<b>${esc(S.name)}</b></span>`, op = `<span class="side">${bdg(f.opp.name, 'xl')}<b>${esc(f.opp.name)}</b></span>`; return `<h2 class="sr">${head}</h2><div class="vs">${f.home ? me : op}<span class="mid">${mid}<small>${sub}</small></span>${f.home ? op : me}</div>`; };
const arrow = v => v >= 1 ? '<i class="ar good" aria-label="suits you">▲</i>' : v <= -1 ? '<i class="ar bad" aria-label="does not suit you">▼</i>' : '';
function prematch() {
  const f = E.nextFixture(S), o = E.outlook(S), gap = Math.round(o.fresh[0] * 100) - Math.round(o.now[0] * 100), P = D.PLAYS[E.playOf(f.opp.name)], up = E.matchUp(S, f.opp.name);
  const what = f.eu ? `European Cup ${f.round}` : f.cup ? `Cup ${f.round.toLowerCase()}` : f.po ? f.round : f.derby ? 'Derby day' : D.TIERS[S.tier].name;
  sheet(`${vs(f, ring(o.now[0], pct(o.now[0]).replace('under ', '<'), 'lg'), 'to win', `Next match: ${esc(f.opp.name)}`)}<p class="where">${what}, ${f.home ? `at ${esc(S.ground)}` : f.neutral ? 'on neutral ground' : 'away from home'}. ${strengthWord(f)}</p>${world.stakesLine()}
    ${f.eu ? `<p class="hint">${icon('coin')}<span>${esc(f.opp.name)} are from ${E.euroCountry(f.opp.name)}. Television money is ${money(E.euroShare(f.home))}, win or lose, and a win pays ${money(E.euroPrize(S, f.stage, 'W'))} more.${f.stage ? ' If it ends level, it goes to penalties.' : ''}</span></p>` : f.cup ? `<p class="hint">${icon('coin')}<span>${f.opp.tier !== S.tier ? `They play in the ${D.TIERS[f.opp.tier].name}. ` : ''}${f.home ? 'Television money' : 'Your share of their gate'} is ${money(E.cupShare(f.opp))}, win or lose.</span></p>` : f.po ? `<p class="hint">${icon('coin')}<span>Television money is ${money(E.playoffShare(S, f.final))}, win or lose. If it ends level, it goes to penalties.</span></p>` : f.derby ? `<p class="hint">${icon('people')}<span>Fans and players care twice as much about this one.</span></p>` : ''}
    <div class="state"><div class="cap"><span>Team fitness</span><b style="color:${fitInk(o.fit)}">${legsWord(o.fit)}, ${Math.round(o.fit)}%</b></div><i class="meter"><i style="width:${o.fit}%;background:${fitCol(o.fit)}"></i></i>
      ${oddsBar('Chance to win', o.now)}${gap >= 1 ? oddsBar('With everyone fresh', o.fresh) : ''}
      <div class="key"><span>Win</span><span>Draw</span><span>Lose</span></div><button class="btn wide plain" data-act="care" style="margin-top:12px">${S.session ? `${D.SESSIONS[S.session].name}: done` : 'Rest and recovery'}</button></div>
    <h3 class="mini-h">The plan</h3><p class="hint">${icon('eye')}<span><b>${P.name}.</b> ${P.text}</span></p>
    <button class="check" data-act="leave" aria-pressed="${S.leave}" style="margin:0 0 10px"><i></i><span>Leave it to ${esc(S.boss?.name || S.room.assistant?.name || 'the stand-in')}<small>${S.leave ? 'This is what they have picked. Tap anything to take over.' : 'They pick the plan for every match.'}</small></span></button>${approachSeg(P)}<div class="seg slim" role="group" aria-label="Formation" style="margin-top:8px">${Object.keys(D.FORMATIONS).map(k => `<button data-act="formation" data-v="${k}" aria-pressed="${S.formation === k}">${k}${arrow(P.formation[k])}</button>`).join('')}</div>
    <p class="note" style="margin-top:8px">${up >= 1 ? 'That plan suits this opponent.' : up <= -1 ? 'That plan plays into their hands.' : 'The green arrows show what works against them.'}</p>
    <h3 class="mini-h">What decides it</h3>${whyRows()}
    <button class="check" data-act="bonus" aria-pressed="${S.winBonus}"><i></i><span>Offer a win bonus of ${money(E.bonusCost(S))}<small>The players try harder. You only pay if they win.</small></span></button>
    <p class="note" style="margin-top:10px">${purseText(E.purse(S))} With normal rest the team will be at about ${Math.round(o.after)}% for the one after.${o.fit < 75 ? ' Tired players get hurt more often.' : ''}</p>
    <div class="stack stick"><button class="btn wide" data-act="kickoff">Kick off</button></div>`, 'prematch');
}
const purseText = n => n >= 0 ? `The club should make about ${money(round2(n))}, and more for a win.` : `Expect it to cost the club about ${money(round2(-n))}${E.nextFixture(S).home ? '' : ', as there are no ticket sales away from home'}.`;
const round2 = n => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1); return Math.round(n / k) * k; };
const approachSeg = P => `<div class="seg" role="group" aria-label="Approach">${Object.entries(D.APPROACHES).map(([k, a]) => `<button data-act="approach" data-v="${k}" aria-pressed="${S.approach === k}">${a.name}${P ? arrow(P.approach[k]) : ''}</button>`).join('')}</div>`;

function clubSheet() {
  const s = S.stats;
  sheet(`<h2>${esc(S.name)}</h2><p>Playing at ${esc(S.ground)}, which holds ${E.capacity(S).toLocaleString('en-GB')}.</p>
    ${kv([['Played', s.played], ['Won, drawn, lost', `${s.won}, ${s.drawn}, ${s.lost}`], ['Titles', s.titles.reduce((a, b) => a + b, 0)], ['Building crews', S.crews], ['Running costs a match', money(E.upkeep(S))], ['Works with no signal', offlineReady ? 'Yes' : 'Not yet', offlineReady ? 'good' : 'bad']])}
    ${S.crews === 1 ? `<div class="stack"><button class="btn wide plain" data-act="crew" ${S.cash < D.SECOND_CREW_COST ? 'disabled' : ''}>Hire a second crew for ${money(D.SECOND_CREW_COST)}</button></div>` : ''}
    <div class="stack">${E.canMoveOn(S) ? '<button class="btn wide" data-act="moveon">Take on a new club</button>' : ''}<button class="btn wide plain" data-act="forsale">Buy another club</button><button class="btn wide plain" data-act="trophies">Trophy room and badges</button><button class="btn wide plain" data-act="sound">Sound is ${S.sound ? 'on' : 'off'}</button></div>
    <h3 style="font-size:20px;margin:20px 0 4px">Backup</h3><p class="note">The game saves by itself on this phone. Copy a backup code into Notes now and then in case you lose the phone or delete the app.</p>
    <div class="stack"><button class="btn wide plain" data-act="backup">Copy backup code</button><button class="btn wide plain" data-act="restore">Restore from a code</button><button class="btn wide plain bad" data-act="wipe">Start again</button></div>`);
}

/* ---------- match ---------- */

const SAY = {
  nothing: ['It comes to nothing.', 'Plenty of noise, no goal.', 'It fizzles out.'], paid: ['It works! {p} finishes it off.', 'The gamble pays off, and {p} is buried under team-mates.'], caught: ['It backfires. {o} go down the other end and score.', '{o} punish you for it.'],
  goalUs: ['GOAL! {p} buries it.', 'GOAL! {p} bundles it over the line.', 'GOAL! {p} rises highest and heads it in.', 'GOAL! {p} hits it from distance and it flies in.', 'GOAL! Scramble in the box and {p} pokes it home.', 'GOAL! {p} goes round the keeper and rolls it in.', 'GOAL! {p} lets it bounce once and volleys it.', 'GOAL! The free kick comes in and {p} gets there first.', 'GOAL! {p} picks his spot, bottom corner.'],
  goalThem: ['{o} score. Nobody picked up the runner.', '{o} score with a tap-in at the back post.', '{o} score. The keeper got a hand to it.', '{o} score from a corner.', '{o} score. It takes a horrible deflection.', '{o} score on the break. You had too many men forward.', '{o} score from the edge of the box.'],
  usWide: ['{p} drags one wide.', '{p} hits the post!', '{p} skies it into the car park.', '{p} cuts inside and curls it just past the post.', '{p} tries it from the halfway line. Ambitious.', '{p} heads it over from six yards.', '{p} hits it first time and it flies wide.'],
  usSave: ['{p} forces a good save.', '{p} heads straight at the keeper.', '{p} gets in behind, but the keeper is out quickly.', '{p} hits it well and the keeper tips it over.', '{p} shoots low and the keeper gets down to it.'],
  usBlock: ['{p} is denied by a last-ditch block.', '{p} shoots through a crowd of legs. Cleared.', '{p} shoots, and a defender gets a boot to it.'],
  bigUs: ['What a finish! {p} makes it look easy.', '{p} does it! The bench is on the pitch.', 'Perfect. {p} was never missing that.'], bigUsSave: ['The keeper reads it. So close.', 'Saved! {p} cannot believe it.'], bigUsWide: ['{p} puts it wide. Heads in hands.', '{p} misses the target. That was the chance.'], bigUsBlock: ['Blocked. That was the chance.'],
  bigThem: ['{o} score. You were caught out.', '{o} score. Nothing the keeper could do.'], bigThemWide: ['Danger over. They put it wide.', 'They miss the target. You can breathe again.'], bigThemSave: ['Your keeper smothers it. The fans sing their name.', 'Saved! Your keeper was equal to it.'], bigThemBlock: ['Cleared off the line by {b}!', '{b} gets in the way. Danger over.'],
  themWide: ['{o} shoot over the bar.', '{o} rattle the crossbar.', '{o} waste a free kick.', '{o} hit the side netting. Half the ground thought it was in.', '{o} try their luck from a long way out.'],
  themSave: ['Good stop from your keeper.', '{o} break, but the shot is tame.', 'Your keeper tips one round the post.', 'Your keeper holds on to a low one.'],
  themBlock: ['{b} hacks it off the line.', '{o} have a header cleared by {b}.', 'A big block from {b} keeps {o} out.'],
};
const HOW = { save: 'Save', block: 'Block' };
const line = (e, m) => {
  const end = HOW[e.how] || 'Wide', set = SAY[e.gamble && !e.goal ? 'nothing' : e.gamble ? (e.side ? 'caught' : 'paid') : e.big ? (e.side ? 'bigThem' : 'bigUs') + (e.goal ? '' : end) : e.goal ? (e.side ? 'goalThem' : 'goalUs') : (e.side ? 'them' : 'us') + end];
  return set[(e.v + e.min) % set.length].replace('{p}', esc(e.who || 'Your man')).replace('{o}', esc(m.opp)).replace('{b}', esc(e.by || 'Your defence')) + (e.goal && !e.side && e.by ? ` ${esc(e.by)} set it up.` : '');
};
const WHY = { hurt: e => `${e.off} is hurt and can't go on. ${e.on} replaces them.`, tired: e => `The manager takes off a tired ${e.off} and sends on ${e.on}.`, hold: e => `The manager shores things up: ${e.on} on for ${e.off}.`, chase: e => `The manager goes for a goal: ${e.on} on for ${e.off}.`, fresh: e => `${e.on} comes on for ${e.off}.` };
const evRow = (e, m) => e.card ? `<div class="ev ${e.card === 'red' ? 'sentoff' : 'sub'}"><i class="cardic ${e.card}"></i><b>${e.min}'</b><span>${e.side ? `${esc(m.opp)} are down to ten players.` : e.card === 'red' ? `${esc(e.who)} is sent off${e.second ? ' for a second yellow' : ''}. You are down to ${11 - (m.reds?.length || 1)} players.` : `${esc(e.who)} is booked.`}</span></div>` : e.sub ? `<div class="ev sub">${icon(e.why === 'hurt' ? 'cross' : 'swap')}<b>${e.min}'</b><span>${esc((WHY[e.why] || WHY.fresh)(e))}</span></div>` : e.knock ? `<div class="ev sub">${icon('cross')}<b>${e.min}'</b><span>${esc(e.who)} is limping, but there is nobody left to bring on.</span></div>` : `<div class="ev ${e.goal ? (e.side ? 'c' : 'g') : ''}"><b>${e.min}'</b><span>${line(e, m)}${e.star && e.goal ? ` ${esc(E.strikerOf(m.opp, S.season))} again.` : ''}</span></div>`;

function showMatch() {
  const m = S.live, me = `<div class="t me">${crest()}${esc(S.name)}</div>`, op = `<div class="t">${bdg(m.opp)}${esc(m.opp)}</div>`;
  app.classList.add('hid'); layer.innerHTML = `<div class="match"><div class="board"><div class="comp">${m.eu ? `European Cup ${m.eu.round}` : m.cup ? `Cup ${D.CUP_ROUNDS[S.cup.round].toLowerCase()}` : m.po ? `Play-off ${m.po.final ? 'final' : 'semi-final'}` : m.derby ? 'Derby day' : D.TIERS[S.tier].name}${m.gate ? `, crowd ${m.gate.crowd.toLocaleString('en-GB')}` : m.po?.final || m.eu?.neutral ? ', neutral ground' : ', away'}</div>
    <div class="score">${m.home ? me : op}<div class="n" id="sc" aria-live="polite"></div>${m.home ? op : me}</div><div class="clock"><i id="ck"></i></div><div class="mini"><span id="mn"></span><span id="sh"></span></div></div>
    <canvas class="play" id="play" aria-hidden="true"></canvas>
    ${stats.liveTabs()}<div class="feed" id="feed">${[...m.events].reverse().map(e => evRow(e, m)).join('')}</div><div class="feed statfeed" id="livestats" hidden></div>
    <div class="ctl" id="ctl">${ctl()}</div></div>`;
  view = new MatchView($('#play'), { mine: kit(), theirs: theirKit(m.opp), home: m.home, formation: S.formation, live: m, sky: m.sky || 'clear', night: isNight(), crowd: m.gate?.crowd ?? AWAY_CROWD[m.eu ? D.TIERS.length - 1 : m.cup ? S.cup.tie.tier : S.tier] });
  hush?.(); hush = ambience(m.gate ? Math.min(1, .25 + m.gate.crowd / 6000) : .35); lastLine = m.min;
  openSheet = 'match'; board(); if (m.moment) return ask(); clearTimeout(matchTimer); matchTimer = setTimeout(step, 500);
}
function board() {
  const m = S.live; if (!m || !$('#sc')) return;
  $('#sc').textContent = m.home ? `${m.gf}–${m.ga}` : `${m.ga}–${m.gf}`;
  $('#ck').style.width = m.min / 90 * 100 + '%'; $('#mn').textContent = m.min >= 90 ? 'Full time' : `${m.min} min`;
  $('#sh').textContent = `Shots ${m.home ? m.shots.join('–') : [...m.shots].reverse().join('–')}`; stats.paintLive();
}
// Something to read when nothing much is happening. Only on screen: it is never saved.
const COLOUR = {
  start: ['We are under way.', 'The whistle goes and so does the ball, straight into touch.', 'Off we go.'],
  any: ['A dog walker stops to watch.', 'The burger queue is longer than the one for the toilets.', 'Plenty of effort. Not much football.', 'Someone in the crowd has a trumpet. Nobody has asked them to stop.', 'The ball goes over the fence and takes an age to come back.', 'The linesman is getting an earful.', 'A nice spell of passing, then a throw-in.', 'Your captain is pointing at things.', 'The keeper claims it and takes his time.', 'Both benches are up and shouting about the same throw-in.', 'A paper plane lands in the centre circle.', 'The physio jogs on, then jogs off again.', 'A back pass gets the loudest groan of the day.', 'Somebody has kicked the ball on to the clubhouse roof.', 'The referee stops to tie a lace.', 'Three corners in a row, and nothing to show for them.', 'A lovely turn in midfield. He looks as surprised as anyone.', 'Someone behind the goal has started a chant about pies.', 'Two players go for the same header and miss it.', 'A clean tackle, and a round of applause.', 'It is all in the middle third.', 'The ball boy is taking his time. Good lad.', 'Their manager has kicked a water bottle.', 'A long ball, a flick, a bounce, a goal kick.', 'The drummer has lost the beat.', 'A tactical discussion breaks out between two pensioners.'],
  up: ['Your fans are singing.', 'The stewards are dancing.', 'Somebody has started the olés.', 'You are managing this well.', 'They look out of ideas.'], down: ['A few heads are dropping.', 'Your bench has gone very still.', 'Somebody shouts for a substitution.', 'They are happy to slow it down now.', 'You need something here.'],
  late: ['Shirts are out, socks are down.', 'Nobody is leaving early.', 'Fans are checking their watches.'], tired: ['Your lot are blowing hard.', 'Your midfield has stopped running back.'], rain: ['The rain is coming sideways.', 'Umbrellas up all round the ground.', 'A sliding tackle that goes on for ten yards.'], snow: ['They have switched to the orange ball.', 'Someone has built a snowman by the corner flag.', 'You can see everyone\'s breath.'],
};
const AWAY_CROWD = [220, 1200, 2400, 4000, 6500, 9000, 16000];
let hush = null, lastLine = 0, told = [];
function chatter(m) {
  if (fast || (m.min !== 1 && m.min - lastLine < 9)) return;
  if (m.min !== 1 && Math.random() > .16) return;
  const legs = m.xi.reduce((t, x) => t + E.fitNow(S, x), 0) / m.xi.length;
  const pool = m.min === 1 ? COLOUR.start : [...COLOUR.any, ...(m.gf > m.ga ? COLOUR.up : m.ga > m.gf ? COLOUR.down : []), ...(m.min > 70 ? COLOUR.late : []), ...(legs < 45 ? [...COLOUR.tired, ...COLOUR.tired] : []), ...(COLOUR[view?.sky] || [])];
  const left = pool.filter(x => !told.includes(x)), say = (left.length ? left : pool)[Math.floor(Math.random() * (left.length || pool.length))]; told = [...told, say].slice(-24);
  lastLine = m.min; $('#feed').insertAdjacentHTML('afterbegin', `<div class="ev quiet"><b>${m.min}'</b><span>${say}</span></div>`);
}
function step() {
  const m = S?.live; if (!m) return;
  const ev = E.playMinute(S); view?.minute();
  ev.forEach(e => { if (e.card === 'red') e.side ? play.ooh() : play.groan(); if (e.sub || e.knock || e.card) return; view?.event(e); if (e.goal) e.side ? play.groan() : play.goal(); });
  ev.forEach(e => $('#feed').insertAdjacentHTML('afterbegin', evRow(e, m)));
  if (!ev.length && !m.moment) chatter(m);
  board();
  if (m.moment) { persist(); return ask(); }
  if (m.min % 10 === 0 || ev.some(e => e.goal)) persist();
  if (m.min >= 90) { matchTimer = setTimeout(fullTime, fast ? 300 : 900); return; }
  matchTimer = setTimeout(step, ev.some(e => e.goal) ? (fast ? 350 : 1300) : fast ? 45 : 210);
}
function ask() {
  const q = E.momentText(S); if (q.talk) play.whistle(); else if (q.plan) play.tap(); else { view?.danger(q.side); play.ooh(); }
  $('#ctl').innerHTML = `<div class="moment ${q.side ? 'def' : ''}"><p>${esc(q.text)}</p><div class="picks">${q.opts.map((o, i) => `<button class="btn" data-act="choose" data-v="${i}">${o}</button>`).join('')}</div></div>`;
}
const ctl = () => `${approachSeg()}<div class="two"><button class="btn plain" data-act="speed">${fast ? 'Slower' : 'Faster'}</button><button class="btn plain" data-act="skip">Skip to the end</button></div>`;
function choose(v) {
  const m = S.live, e = E.resolveMoment(S, +v); if (!e) return;
  if (e.talk) {
    $('#feed').insertAdjacentHTML('afterbegin', `<div class="ev"><b>${e.min ? `${e.min}'` : 'HT'}</b><span>${e.text}</span></div>`); $('#ctl').innerHTML = ctl(); e.good ? play.coin() : play.groan(); persist();
    clearTimeout(matchTimer); matchTimer = setTimeout(step, 900); return;
  }
  view?.release(); view?.event(e); e.goal ? (e.side ? play.groan() : play.goal()) : e.side ? play.ooh() : play.groan();
  $('#feed').insertAdjacentHTML('afterbegin', evRow(e, m)); $('#ctl').innerHTML = ctl(); board(); persist();
  clearTimeout(matchTimer); matchTimer = setTimeout(step, 1500);
}
function fullTime() {
  clearTimeout(matchTimer);
  hush?.(); hush = null;
  const r = E.finishMatch(S); if (!r) return;
  app.classList.remove('hid'); view = null; persist(); render(); play.whistle(); badges();
  if (r.done.some(k => k !== 'trip')) setTimeout(play.build, 500);
  if (r.done.includes('site')) { party(); play.win(); }
  if (r.cup?.won || r.eu?.won || r.eu?.through || r.cup?.giant || (r.po && r.res === 'W') || (r.derby && r.res === 'W') || r.gf - r.ga >= 4) { party(); play.win(); }
  const M = r.money, rows = [];
  if (r.home) rows.push([`Tickets, ${r.gate.crowd.toLocaleString('en-GB')} fans`, money(M.tickets)], ['Bar on the day', money(M.bar)]); if (M.boxes) rows.push(['Executive boxes', money(M.boxes)]);
  rows.push(['Sponsor', money(M.sponsor)]); if (M.bonus) rows.push([r.res === 'W' ? 'Win bonus' : 'Sponsor extras', money(M.bonus)]);
  if (M.share) rows.push([r.home || r.po || r.eu ? 'Television money' : 'Your share of their gate', money(M.share)]);
  if (M.cup) rows.push([r.eu ? 'European prize money' : `Cup ${r.cup.round.toLowerCase()} money`, money(M.cup)]);
  if (M.players) rows.push(['Players\' win bonus', money(M.players)]);
  rows.push(['Wages', money(M.wages)], ...(M.boss ? [['Manager', money(M.boss)]] : []), ...(M.room ? [['Backroom staff', money(M.room)]] : []), ...(M.loan ? [['The bank', money(M.loan)]] : []), ['Running the ground', money(M.upkeep)], ['Total', (M.total > 0 ? '+' : '') + money(M.total), M.total < 0 ? 'bad' : 'good']);
  const news = [], say = (k, t, c = '') => news.push(`<li class="${c}">${icon(k)}<span>${t}</span></li>`);
  r.done.filter(k => k !== 'trip').forEach(k => { const [n, t] = finished(k); say('hammer', `<b>${esc(n)}.</b> ${t}.`, 'good'); });
  if (S.cash < 0) say('coin', `<b>The club is ${money(-S.cash)} overdrawn.</b> You can't build or sign anyone until that is paid off. The bank allows ${money(E.overdraft(S))}. A home match, the bar or your own money will do it.`, 'bad');
  if (r.cup && !r.cup.won) say('cup', r.res === 'W' ? `Into the next round of the cup${r.cup.giant ? ', and that lot play in a higher division' : ''}.` : 'Out of the cup.');
  if (r.eu && !r.eu.won) say('cup', r.eu.out ? r.eu.stage ? 'Out of Europe.' : `Out of Europe, ${ord(r.eu.place)} in the group.` : r.eu.through ? `<b>Through to the European ${D.EURO_STAGES[r.eu.stage + 1].toLowerCase()}.</b>` : `${ord(E.euroTable(S).findIndex(t => t.me) + 1)} in your European group. The top two go through.`, r.eu.out ? 'bad' : 'good');
  if (r.derby && r.res !== 'D') say('people', r.res === 'W' ? 'Bragging rights are yours.' : 'It will be a long week at work.');
  if (r.fans) say('people', r.fans > 0 ? `${plural(r.fans, 'new fan')} after that.` : `${plural(-r.fans, 'fan')} drifted away.`, r.fans > 0 ? 'good' : 'bad');
  if (r.gate?.away) say('home', `${plural(r.gate.away, 'fan')} couldn't get in. A dearer ticket or a bigger ground would pay.`);
  r.hurt.forEach(h => say('cross', `${esc(h.name)} is injured for ${h.games} ${h.games === 1 ? 'match' : 'matches'}.`, 'bad'));
  r.bans.forEach(b => say('no', `<b>${esc(b.name)} is banned for ${games(b.games)}</b>, ${b.red ? 'after being sent off' : `for ${b.why}`}.`, 'bad'));
  if (r.po && !S.seasonEnd) say('cup', 'Into the play-off final.', 'good'); if (!r.po && S.playoff) say('cup', '<b>You are in the play-offs.</b> Two wins from promotion.', 'good');
  r.marks.forEach(k => say('star', `<b>${esc(k.name)} has reached ${k.n} ${k.what} for the club.</b> The dressing room is buzzing.`));
  r.names.forEach(n => say('star', `The fans have started calling ${esc(n.name)} <b>“${esc(n.nick)}”</b>.`));
  if (r.improved.length) say('up', `Improved: ${r.improved.map(esc).join(', ')}.`, 'good');
  back.report(r, say); folk.report(r, say);
  if (r.youth) say('shirt', `The academy has brought through ${esc(r.youth)}. See Transfers, under Sell.`);
  r.moves.forEach(x => say('swap', esc(x)));
  { const o = E.outlook(S); if (o) say('heart', `Team fitness is ${Math.round(o.fit)}% for the next match.${o.fit < 75 ? ' A session or a few changes would help.' : ''}`); }
  const made = r.made.club + r.made.own; if (made >= 1) say('coin', `The bar, shop and town brought in ${money(made)}.`);
  const ace = r.best && find(S.squad, r.best.id), star = ace ? `<div class="ace">${face(ace, kit())}<div><small>Player of the match</small><b>${esc(ace.name)}</b><span>${r.best.goals ? plural(r.best.goals, 'goal') : r.best.assists ? plural(r.best.assists, 'assist') : r.best.saves > 2 ? plural(r.best.saves, 'save') : r.best.clean && ['GK', 'DEF'].includes(ace.pos) ? 'Nothing got past' : r.res === 'L' ? 'Deserved better' : { GK: 'Safe hands', DEF: 'A rock all day', MID: 'Ran the game', FWD: 'Never stopped' }[ace.pos]}</span></div>${markChip(r.best.mark, 'xl')}</div>` : '';
  const about = r.report, beaten = tip(r), skip = beaten ? ['weaker'] : [];
  const at = E.position(S), k = S.seasonEnd ? null : E.stakes(S), total = rows.pop();
  const score = `<b class="final ${r.res}">${r.home ? `${r.gf}–${r.ga}` : `${r.ga}–${r.gf}`}</b>`, word = `${{ W: 'You won', D: 'A draw', L: 'You lost' }[r.res]}${r.cup?.pens || r.po?.pens || r.eu?.pens ? `, ${(r.cup?.pens || r.po?.pens || r.eu.pens).join('–')} on penalties` : ''}`;
  sheet(`${r.eu?.won ? world.stage('Champions of Europe!', `You beat ${esc(r.opp)} in the final.`, '#f0bd3a') : r.cup?.won ? world.stage('You have won the cup!', `${r.gf}–${r.ga} against ${esc(r.opp)} in the final.`, '#c3ced6') : ''}${vs({ home: r.home, opp: { name: r.opp } }, score, word, `${{ W: 'Won', D: 'Drew', L: 'Lost' }[r.res]} ${r.gf}–${r.ga}`)}${scorers(r)}${stats.parts(about, `${world.paper(r.press)}${star}${stats.why(about, skip)}${beaten}
    <div class="tiles"><div><small>Money</small><b class="${total[2]}">${total[1]}</b></div><div><small>League</small><b>${ord(at)}</b><span class="${at < r.was ? 'good' : at > r.was ? 'bad' : ''}">${at < r.was ? `Up from ${ord(r.was)}` : at > r.was ? `Down from ${ord(r.was)}` : 'No change'}</span></div><div><small>Form</small>${dots(S.form)}</div></div>
    ${k ? world.stakesLine() : S.seasonEnd || !zoneText(at) ? '' : `<p class="stakes ${zoneOf(S.tier, at) === 'down' ? 'bad' : 'good'}">${icon('target')}<span>${zoneText(at)}</span></p>`}
    ${news.length ? `<ul class="news">${news.join('')}</ul>` : ''}<details class="more"><summary>Where the money went</summary>${kv(rows)}</details>
    ${r.around.length ? `<details class="more"><summary>Around the league</summary><div class="rows">${S.lastRound.filter(g => !g.me).map(world.result).join('')}</div></details>` : ''}${S.seasonEnd ? '' : almost()}`)}
    <div class="stack stick ${S.seasonEnd || S.desk ? '' : 'pair'}">${S.seasonEnd ? '<button class="btn wide" data-act="review">See how the season ended</button>' : S.desk ? '<button class="btn wide" data-act="desk">Something is on your desk</button>' : '<button class="btn plain" data-act="close">Back to the ground</button><button class="btn" data-act="prematch">Next match</button>'}</div>`);
}
/** Who scored and when, yours and theirs. */
function scorers(r) {
  const goals = r.events.filter(e => e.goal); if (!goals.length) return '';
  const by = new Map(); goals.filter(e => !e.side).forEach(e => by.set(e.who, [...(by.get(e.who) || []), `${e.min}'`]));
  const mine = [...by].map(([who, at]) => `<b>${esc(who || 'Own goal')}</b> ${at.join(', ')}`), against = goals.filter(e => e.side), at = l => l.map(e => `${e.min}'`).join(', '), stars = against.filter(e => e.star), rest = against.filter(e => !e.star);
  const theirs = [...(stars.length ? [`<b>${esc(E.strikerOf(r.opp, S.season))}</b> ${at(stars)}`] : []), ...(rest.length ? [`${esc(r.opp)} ${at(rest)}`] : [])];
  return `<div class="goals ${r.res}">${mine.length ? `<div>${mine.map(t => `<span>${t}</span>`).join('')}</div>` : ''}${theirs.length ? `<div class="opp">${theirs.map(t => `<span>${t}</span>`).join('')}</div>` : ''}</div>`;
}
/** After a defeat, the one thing most likely to help. */
function tip(r) {
  if (r.res !== 'L') return '';
  if (r.cup?.tier > S.tier) return `<p class="tip">They play in the ${D.TIERS[r.cup.tier].name}, so nobody expected a win. It still brought in ${money(r.cup.share)} you would not normally get.</p>`;
  const w = E.weakLine(S), us = E.ratings(S).all, legs = E.teamFitness(S);
  if (r.str - us < 1.5) return `<p class="tip">${legs < 70 ? 'The two sides were close, and tired legs did not help. A session with the physio would.' : 'There was little between the two teams on paper.'}</p>`;
  return `<div class="tip"><p>They were stronger, ${r.str.toFixed(0)} against your ${us.toFixed(0)}. Your weakest spot is ${{ GK: 'in goal', DEF: 'in defence', MID: 'in midfield', FWD: 'up front' }[w.pos]}, averaging ${w.avg.toFixed(0)}.</p><button class="btn small plain" data-act="totransfers">Find someone better</button></div>`;
}
/** What is nearly there, so there is always a reason to play one more. */
function almost() {
  const list = E.closeTo(S); if (!list.length) return '';
  const say = { build: x => x.left <= 0 ? `You can afford ${D.BUILDINGS[x.k].name} level ${x.level}` : `${money(x.left)} short of ${D.BUILDINGS[x.k].name} level ${x.level}`, biz: x => x.left <= 0 ? `Your own money covers ${D.BUSINESSES[x.k].name} level ${x.level}` : `${money(x.left)} of your own short of ${D.BUSINESSES[x.k].name} level ${x.level}`,
    badge: x => `${x.name}: ${x.text.toLowerCase()}`, day: x => `To-do list, ${x.got} of 3 done`, goal: x => `Target done: ${x.text}`, target: x => x.left <= 0 ? `You can afford ${esc(x.name)}, who you are watching` : `${money(x.left)} short of ${esc(x.name)}'s asking price`, player: x => `${esc(x.name)} is close to ability ${x.to}` };
  return `<h3 class="mini-h">What's next</h3><div class="rows">${list.map(x => `<div class="kv near"><span>${say[x.kind](x)}<div class="prog"><i style="width:${Math.round(x.at * 100)}%"></i></div></span></div>`).join('')}</div>`;
}
function dealSheet() {
  sheet(`<h2>Pick a shirt sponsor</h2><p>One deal for the whole of season ${S.season}. A normal cheque in this division is ${money(E.cheque(S) * E.sponsorLift(S))} a match.</p>${world.twistLine()}<div class="rows">${Object.entries(D.DEALS).map(([k, d]) => `<button class="row" data-act="deal" data-v="${k}"><span class="logo ${k}">${icon({ steady: 'home', winner: 'bolt', goals: 'star', crowd: 'people' }[k])}</span><span class="mid"><div class="nm">${d.name}</div><div class="sm wrap">${d.text}</div></span><span class="price">Sign</span></button>`).join('')}</div>`, 'forced');
}
function review() { if (world.review()) { party(); play.win(); } }

/* ---------- first launch ---------- */

function welcome() {
  sheet(`<h2>Welcome to ${esc(S.name)}</h2><p>Here is all you need to know.</p><div class="rows welcome">
    <div class="kv">${icon('whistle')}<span><b class="l">Play matches</b>They bring in money and fans. Every match also moves your building work, your scout and your takings along, so there is never a clock to wait for.</span></div>
    <div class="kv">${icon('hammer')}<span><b class="l">Build the ground</b>Tap any building or empty plot. Gold outlines mean you can afford it now.</span></div>
    <div class="kv">${icon('coin')}<span><b class="l">Run the town</b>Club money builds the ground. The gold number is your own money, and you spend that in Town.</span></div>
    <div class="kv">${icon('target')}<span><b class="l">Follow the target</b>The bar at the top says what to do next. Tap it and it takes you there.</span></div></div><div class="stack"><button class="btn wide" data-act="close">Get started</button></div>`);
}

let draft = { name: '', ground: '', colour: 'claret' }, skipInstall = false, preview = null;
function renderStart() {
  if (isPhone && !installed && !skipInstall && !tryout) {
    app.innerHTML = `<div class="start"><h1>Groundwork</h1><p class="lead">Add it to your Home Screen before you start. That is what lets it open with no signal and keeps your save safe.</p>
      <ol class="steps"><li><span>Tap the Share button in Safari. If you can't see it, tap the three dots first.</span></li><li><span>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</span></li><li><span>Open Groundwork from the Home Screen once while you still have signal. It tells you when it is ready to play offline.</span></li></ol>
      <button class="btn wide plain" data-act="skipinstall" style="margin-top:28px">Play in Safari instead</button><p class="lead" style="font-size:14px;margin-top:10px">A club started in Safari won't appear in the Home Screen version.</p></div>`;
    return;
  }
  preview ||= E.newGame({ name: '', ground: '', colour: draft.colour });
  app.innerHTML = `<div class="start"><div class="hero"><div>${drawGround({ ...preview, name: draft.name || 'Your club', buildings: { ...preview.buildings, stand: 4, terrace: 4, shop: 2 } }, kit(), false)}</div><h1>Groundwork</h1></div><p class="lead">You have bought a broke non-league football club with a muddy pitch and ${money(900)} in the tin. Build it up.</p>${tryout ? '<p class="note" style="color:#d5e0d8">This is a try-out copy. To keep a club you like, tap the badge and copy its backup code.</p>' : ''}
    <label for="nm">Club name</label><input id="nm" maxlength="22" placeholder="Muddy Lane FC" autocomplete="off" autocapitalize="words" value="${esc(draft.name)}">
    <label for="gr">Name of the ground</label><input id="gr" maxlength="22" placeholder="The Rec" autocomplete="off" autocapitalize="words" value="${esc(draft.ground)}">
    <div class="lab">Colours</div><div class="kits">${D.COLOURS.map(c => `<button data-act="kit" data-v="${c.id}" aria-label="${c.name}" aria-pressed="${draft.colour === c.id}" style="background:linear-gradient(${c.main} 68%, ${c.trim} 68%)"></button>`).join('')}</div>
    <button class="btn wide" data-act="begin">Take over the club</button><button class="btn wide plain" data-act="restore">I have a backup code</button></div>`;
}

/* ---------- transfers ---------- */

const world = worldUI({ get S() { return S; }, esc, money, short, plural, ord, sheet, kv: rows => kv(rows), kit, bdg, crest, zoneOf, aboutClub: n => deals.aboutClub(n) });
const market = marketUI({ get S() { return S; }, kit, esc, money, short, sheet, close, kv, toast, party, coins, idCard, badges, render, playerSheet, tab: () => tab, loans: () => folk.loansPart(), refresh: () => refresh(),
  sheetTop: () => $('.sheet').scrollTop, hold: y => { $('.veil').classList.add('still'); $('.sheet').scrollTop = y; } });
const office = officeUI({ get S() { return S; }, kit, esc, money, short, plural, games, sheet, close, kv, toast, party, badges, render, refresh: () => refresh(), moneySheet: () => investSheet(), backroom: () => back.backroomPart(),
  goto: (t, part) => { tab = t; squadPart = part; render(); $('main').scrollTop = 0; }, saved: () => { refresh(); if (openSheet === 'prematch') again(); },
  wants: v => { close(); tab = 'transfers'; market.open('buy'); market.act.only(v); $('main').scrollTop = 0; },
  sheetTop: () => $('.sheet').scrollTop, hold: y => { $('.veil').classList.add('still'); $('.sheet').scrollTop = y; } });

const back = staffUI({ get S() { return S; }, kit, esc, money, plural, games, sheet, kv, toast, badges, refresh: () => refresh(), sheetTop: () => $('.sheet').scrollTop, hold: y => { $('.veil').classList.add('still'); $('.sheet').scrollTop = y; } });
const folk = peopleUI({ get S() { return S; }, kit, bdg, esc, money, plural, games, sheet, close, kv, toast, badges, fitCol, spiritWord, playerSheet, refresh: () => refresh(), sheetTop: () => $('.sheet').scrollTop, hold: y => { $('.veil').classList.add('still'); $('.sheet').scrollTop = y; } });

const stats = statsUI({ get S() { return S; }, kit, esc, plural, ord, sheet, kv, bdg, crest, oddsBar, sheetTop: () => $('.sheet').scrollTop, hold: y => { $('.veil').classList.add('still'); $('.sheet').scrollTop = y; } });

const deals = takeoverUI({ get S() { return S; }, esc, money, short, plural, games, ord, sheet, close, kv, crestIn, party, badges, enter: n => { S = n; tab = 'ground'; squadPart = 'team'; refresh(); $('main').scrollTop = 0; } });

/* ---------- actions ---------- */

const stad = stadiumScreens({ club: () => S, sheet, kv, money, short, games, esc, pounds: v => '£' + (v).toFixed(2), num: v => Math.round(v).toLocaleString('en-GB'), done: () => refresh(), start: t => { refresh(); play.build(); toast(t); } });
const find = (list, v) => list.find(p => p.id === +v);
const refresh = () => { persist(); render(); };
const ACT = {
  ...market.act,
  ...world.act,
  ...stad,
  ...office.act,
  ...back.act,
  ...stats.act,
  ...folk.act,
  ...deals.act,
  tosquad: v => { tab = 'squad'; squadPart = v; render(); $('main').scrollTop = 0; },
  spart: v => { squadPart = v; render(); $('main').scrollTop = 0; },
  tab: v => { tab = v; render(); }, club: clubSheet, review, trophies: trophySheet, desk: deskSheet, living: livingSheet, extras: extrasSheet, invest: investSheet,
  close: () => { close(); if ((S?.news || S?.leagueNews) && !S.live) newsSheet(); },
  division: v => divisionSheet(+v),
  lpart: v => { world.setPart(v); render(); $('main').scrollTop = 0; },
  squadview: () => { squadView = squadView === 'pitch' ? 'list' : 'pitch'; render(); },
  deals0: () => dealSheet(),
  gather: (_, b) => {
    const biz = Object.keys(D.BUSINESSES).filter(bizReady), club = ['clubhouse', 'shop'].filter(tillReady); if (club.length) coins(b); if (biz.length) coins(b, true);
    const c = club.reduce((t, k) => t + E.collect(S, k), 0), o = biz.reduce((t, k) => t + E.collectBiz(S, k), 0);
    refresh(); play.coin(); toast([c ? `${money(c)} for the club` : '', o ? `${money(o)} for you` : ''].filter(Boolean).join(', '));
  },
  totransfers: () => { close(); tab = 'transfers'; render(); $('main').scrollTop = 0; },
  care: (_, b) => { careFrom = b?.closest('.sheet') && openSheet === 'prematch' ? 'prematch' : null; careSheet(); },
  session: v => { if (!E.session(S, v)) return; refresh(); play.win(); const y = $('.sheet').scrollTop; careSheet(); $('.veil').classList.add('still'); $('.sheet').scrollTop = y; toast(`${D.SESSIONS[v].name}: the team feels better for it`); },
  treat: (v, b) => { const p = find(S.squad, v), hurt = p.injured; if (!E.treat(S, p)) return; const y = $('.sheet').scrollTop; refresh(); play.tap(); b.dataset.from ? careSheet() : playerSheet(p); $('.veil').classList.add('still'); $('.sheet').scrollTop = y; toast(hurt ? (p.injured ? `${p.name} will be back a match sooner` : `${p.name} is fit to play again`) : `${p.name} is up to ${Math.round(p.fitness)}%`); },
  prematch: () => S.dealDue ? dealSheet() : S.passDue ? office.passSheet() : S.desk ? deskSheet() : prematch(),
  biz: v => bizSheet(v),
  growbiz: v => { if (E.growBiz(S, v)) { refresh(); bizSheet(v); play.build(); badges(); toast(S.biz[v] === 1 ? `The ${D.BUSINESSES[v].name} is yours` : `${D.BUSINESSES[v].name} is now level ${S.biz[v]}`); } },
  manager: v => { if (E.hireManager(S, v)) { refresh(); bizSheet(v); play.coin(); badges(); } },
  bizcollect: (v, b) => { coins(b, true); const n = E.collectBiz(S, v); refresh(); play.coin(); toast(`${money(n)} from the ${D.BUSINESSES[v].name}`); },
  putin: v => { const n = E.invest(S, +v); if (n) { refresh(); investSheet(); play.coin(); toast(`${money(n)} put into the club`); } },
  takeout: v => { const n = E.takeDividend(S, +v); if (n) { refresh(); investSheet(); play.coin(); toast(`${money(n)} taken out of the club`); } },
  buyhome: () => { const n = E.buyHome(S); if (n) { refresh(); livingSheet(); party(); play.win(); badges(); toast(`Welcome to your ${n.name.toLowerCase()}`); } },
  buycar: () => { const n = E.buyCar(S); if (n) { refresh(); livingSheet(); play.win(); badges(); toast(`${n.name} delivered`); } },
  buyextra: v => { if (E.buyExtra(S, v)) { tab = 'ground'; refresh(); close(); party(); play.build(); toast(`${D.EXTRAS[v].name}: done`); } },
  decide: v => { const said = decide(S, +v); if (!said) return; refresh(); play.tap(); sheet(`<h2>Decided</h2><p class="big">${esc(said)}</p><div class="stack"><button class="btn wide" data-act="close">Carry on</button></div>`); },
  bonus: () => { S.winBonus = !S.winBonus; persist(); again(); },
  sound: () => { S.sound = !S.sound; setSound(S.sound); persist(); clubSheet(); play.coin(); },
  choose,
  deal: v => { S.deal = v; S.dealDue = false; refresh(); close(); play.coin(); if (S.passDue) office.passSheet(); toast(`${D.DEALS[v].name} are on the shirts`); },
  overtime: v => { if (E.overtime(S, v)) { refresh(); buildingSheet(v); play.build(); badges(); toast(`${finished(v)[0]}, ${finished(v)[1].toLowerCase()}`); } },
  building: v => buildingSheet(v),
  upgrade: v => { if (E.startUpgrade(S, v)) { refresh(); close(); play.build(); toast(`Work has started on the ${D.BUILDINGS[v].name}`); } },
  crew: () => { if (E.hireCrew(S)) { refresh(); close(); toast('Second crew hired. You can build two things at once.'); } },
  collect: (v, b) => { coins(b); const n = E.collect(S, v); refresh(); play.coin(); toast(`${money(n)} from the ${v === 'shop' ? 'shop' : 'bar'}`); },
  goal: (_, b) => { if (E.goalDone(S)) coins(b); const r = E.claimGoal(S); if (r) { refresh(); play.coin(); toast(`${money(r)} from the board`); return; } const g = E.currentGoal(S), [act, v] = (LEADS[g?.id] || 'tab:league').split(':'); if (act === 'biz') { tab = 'town'; render(); } if (act !== 'prematch' || !S.seasonEnd) ACT[act](v); else review(); },
  today: () => todaySheet(),
  claimday: () => { const n = E.claimDay(S); if (n) { refresh(); close(); party(); play.win(); badges(); toast(`${money(n)} for a good day's work`); } },
  formation: v => { S.leave = false; S.formation = v; refresh(); if (openSheet === 'prematch') again(); },
  approach: v => { S.leave = false; S.approach = v; persist(); if (openSheet === 'prematch') return again(); layer.querySelectorAll('[data-act=approach]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  player: v => playerSheet(find(S.squad, v)), youth: v => youthSheet(find(S.youth, v)),
  captain: v => { S.captain = S.captain === +v ? null : +v; if (S.captain && !find(S.squad, v).story?.some(x => x[1] === 'Given the captain\'s armband')) E.tell(S, find(S.squad, v), 'Given the captain\'s armband'); refresh(); playerSheet(find(S.squad, v)); play.win(); },
  moveon: () => sheet(`<h2>Take on a new club</h2><p>Hand over ${esc(S.name)} and start again in the ${D.TIERS[0].name}. You keep your home, car, badges, titles and club legends. The club and the town businesses go.</p>${kv([['Business income, from now on', `+${25 * (S.legacy + 1)}%`, 'good'], ['Sponsor money, from now on', `+${25 * (S.legacy + 1)}%`, 'good']])}<p class="note" style="margin-top:10px">It can't be undone unless you copy a backup code first.</p><label class="nlab" for="nn">New club's name</label><input id="nn" class="nin" maxlength="22" placeholder="Muddy Lane FC" autocomplete="off"><label class="nlab" for="ng">Name of the ground</label><input id="ng" class="nin" maxlength="22" placeholder="The Rec" autocomplete="off"><div class="stack"><button class="btn wide" data-act="domoveon">Take over</button><button class="btn wide plain" data-act="backup">Copy backup code</button></div>`),
  domoveon: () => { const n = E.moveOn(S, { name: $('#nn').value.trim() || 'Muddy Lane FC', ground: $('#ng').value.trim() || 'The Rec', colour: S.colour }); if (!n) return; S = n; tab = 'ground'; refresh(); close(); party(); play.win(); },
  rest: v => { const p = find(S.squad, v); p.rest = !p.rest; delete p.start; refresh(); close(); },
  promote: v => { const p = E.promoteYouth(S, +v); if (p) { refresh(); close(); toast(`${p.name} joins the squad`); } },
  release: v => { E.releaseYouth(S, +v); refresh(); close(); },
  kickoff: () => { $('#toast').classList.remove('on'); if (E.kickOff(S)) { persist(); play.whistle(); showMatch(); } },
  speed: (v, b) => { S.fast = fast = !fast; persist(); b.textContent = fast ? 'Slower' : 'Faster'; },
  skip: () => { while (S.live && S.live.min < 90) { E.playMinute(S); if (S.live.moment) E.resolveMoment(S, null); } fullTime(); },
  newseason: () => { E.lastYear(S).length || S.boss?.years <= 1 ? office.contractsSheet() : ACT.intoseason(); },
  intoseason: () => { office.endSummer(); document.querySelectorAll('.party').forEach(e => e.remove()); const gone = E.newSeason(S); refresh(); close(); gone?.length ? world.farewell(gone) : dealSheet(); },
  reopen: () => location.reload(),
  lastsave: () => { const s = Save.previous(); if (!s) return toast('There is no earlier save to go back to.'); S = E.upgradeSave(s); broken = null; persist(); location.reload(); },
  skipinstall: () => { skipInstall = true; render(); },
  kit: v => { keepDraft(); draft.colour = v; render(); },
  begin: () => { keepDraft(); S = E.newGame({ name: draft.name.trim() || 'Muddy Lane FC', ground: draft.ground.trim() || 'The Rec', colour: draft.colour }); navigator.storage?.persist?.().catch(() => {}); tab = 'ground'; refresh(); welcome(); },
  backup: async () => {
    const code = Save.toCode(S);
    try { await navigator.clipboard.writeText(code); toast('Backup code copied'); }
    catch { sheet(`<h2>Backup code</h2><p>Select all of this and copy it somewhere safe.</p><textarea readonly>${code}</textarea>`); }
  },
  restore: () => sheet(`<h2>Restore a club</h2><p>${S ? 'Paste your backup code. It replaces the club on this phone.' : 'Paste your backup code.'}</p><textarea id="code" aria-label="Backup code"></textarea><div class="stack"><button class="btn wide" data-act="dorestore">Restore</button></div>`),
  dorestore: () => { const s = Save.fromCode($('#code').value); if (!s) return toast('That code is not complete. Copy the whole thing and try again.'); S = E.upgradeSave(s); setSound(S.sound); refresh(); close(); if (S.live) showMatch(); else toast('Club restored'); },
  wipe: () => sheet(`<h2>Start again?</h2><p>This deletes ${esc(S.name)} from this phone. It can't be undone unless you have a backup code.</p><div class="stack"><button class="btn wide plain" data-act="close">Keep my club</button><button class="btn wide" style="background:var(--bad);color:#fff" data-act="dowipe">Delete and start again</button></div>`),
  dowipe: () => { S = null; Save.wipe(); draft = { name: '', ground: '', colour: 'claret' }; close(); render(); },
};
/** Redraws the match sheet in place, so a choice shows its effect on the odds without the sheet sliding in again. */
function again() { const y = $('.sheet').scrollTop; prematch(); $('.veil').classList.add('still'); $('.sheet').scrollTop = y; }
const keepDraft = () => { draft.name = $('#nm')?.value ?? draft.name; draft.ground = $('#gr')?.value ?? draft.ground; };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) return ACT[b.dataset.act](b.dataset.v, b);
  if (e.target.classList.contains('veil') && openSheet !== 'match') close();
});

/* ---------- day and night ---------- */

let dark = isNight();
/** Names a finished job from `finishMatch`: a building, a part of the stadium or the move to a new ground. */
const finished = k => k === 'site' ? [`Welcome to ${S.ground}`, 'Moved in'] : k.startsWith('part:') ? [D.PARTS[k.slice(5)].name, `Level ${S.parts[k.slice(5)]} finished`] : [D.BUILDINGS[k].name, `Level ${S.buildings[k]} finished`];
/** The only thing that follows the real clock is the light. */
setInterval(() => { if (S && !broken && isNight() !== dark) { dark = isNight(); if (!openSheet) render(); } }, 60e3);
setInterval(persist, 20e3);
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { persist(); clearTimeout(matchTimer); hush?.(); hush = null; }
  else { if (S?.live && openSheet === 'match' && !S.live.moment) matchTimer = setTimeout(S.live.min >= 90 ? fullTime : step, 400); }
});

/* ---------- start-up ---------- */

/** If something goes wrong on the way in, the club is never lost behind a blank screen. */
function rescue(err) {
  broken = err; console.warn('start-up', err); clearTimeout(matchTimer); view = null; layer.innerHTML = ''; openSheet = null; app.classList.remove('hid');
  app.innerHTML = `<div class="start"><h1>Groundwork</h1><p class="lead">Your club is safe, but the game tripped over while opening it. Try these in order.</p><button class="btn wide" data-act="reopen">Try again</button><button class="btn wide plain" data-act="lastsave">Go back a minute or so</button><button class="btn wide plain" data-act="backup">Copy backup code</button></div>`;
}
function start() {
  if (S) persist();
  render();
  if (S?.live) S.live.min >= 90 ? fullTime() : showMatch();
  else if ((S?.news || S?.leagueNews) && !openSheet) newsSheet();
}
try { if (broken) throw broken; start(); } catch (e) { rescue(e); }

// The offline copy is only announced once every file is really in the cache.
if (!tryout && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    const need = ['index.html', 'style.css', 'ui.js', 'engine.js', 'data.js', 'scene.js', 'land.js', 'face.js', 'save.js', 'town.js', 'events.js', 'matchview.js', 'sound.js', 'market.js', 'marketui.js', 'stadium.js', 'stadiumui.js', 'world.js', 'worldui.js', 'look.js', 'condition.js', 'office.js', 'officeui.js', 'europe.js', 'staff.js', 'training.js', 'staffui.js', 'people.js', 'loans.js', 'peopleui.js', 'stats.js', 'statsui.js'];
    offlineReady = (await Promise.all(need.map(f => caches.match('./' + f)))).every(Boolean);
    let told = true; try { told = localStorage.getItem('groundwork.told'); if (offlineReady && (installed || !isPhone)) localStorage.setItem('groundwork.told', '1'); } catch {}
    if (offlineReady && !told && (installed || !isPhone)) toast('Saved to this phone. It now works with no signal.');
  }).catch(() => {});
}
