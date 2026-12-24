import * as D from './data.js';
import * as E from './engine.js';
import * as Save from './save.js';
import { drawGround, SPOTS, SIZE, spot } from './scene.js';

const $ = s => document.querySelector(s);
const app = $('#app'), layer = $('#layer');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => (n < 0 ? '-£' : '£') + Math.abs(Math.round(n)).toLocaleString('en-GB');
const short = n => { const a = Math.abs(n), f = a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'm' : a >= 1e5 ? Math.floor(a / 1e3) + 'k' : Math.floor(a).toLocaleString('en-GB'); return (n < 0 ? '-£' : '£') + f; };
const plural = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function dur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h}h ${m ? m + 'm' : ''}`.trim() : m ? `${m}m ${s % 60 ? s % 60 + 's' : ''}`.trim() : `${s}s`;
}

let S = Save.load(), tab = 'ground', matchTimer = null, fast = false, openSheet = null, offlineReady = false;
const kit = () => D.COLOURS.find(c => c.id === S?.colour) || D.COLOURS[0];
const isPhone = /iPhone/.test(navigator.userAgent), installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const tryout = !!$('meta[name=tryout]'); // the online try-out copy can't be installed or kept offline
let saveWarned = false;
function persist() {
  if (S && !Save.save(S) && !saveWarned) { saveWarned = true; toast('This browser is blocking saves, so progress will be lost when you close it.'); }
}
let toastTimer;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2800); }
function paintKit() { const k = kit(), r = document.documentElement.style; r.setProperty('--kit', k.main); r.setProperty('--kit-ink', k.ink); r.setProperty('--kit-trim', k.trim); }

const crest = () => { const k = kit(); return `<svg class="crest" viewBox="0 0 40 44" aria-hidden="true"><path d="M3 3h34v21c0 9-8 15-17 18C11 39 3 33 3 24z" fill="${k.main}" stroke="#fff" stroke-width="2.5"/><path d="M4 25h32c-1 8-8 13-16 16C12 38 5 33 4 25z" fill="${k.trim}" opacity=".9"/><circle cx="20" cy="15" r="6.5" fill="#fff"/><path d="M20 11.5l3.3 2.4-1.2 3.9h-4.2l-1.2-3.9z" fill="#1b1b1b"/></svg>`; };
const ICON = {
  ground: '<path d="M3 19V9l9-5 9 5v10z"/><path d="M3 14h18M12 14v5"/>', squad: '<path d="M8 3l4 2 4-2 5 4-3 4-1-1v11H7V10l-1 1-3-4z"/>',
  league: '<path d="M4 20V12h5v8M9 20V5h6v15M15 20v-6h5v6"/>', transfers: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>' };

/* ---------- screens ---------- */

function render() {
  if (!S) return renderStart();
  paintKit();
  const scroll = $('main')?.dataset.tab === tab ? $('main').scrollTop : 0;
  const tabs = [['ground', 'Ground'], ['squad', 'Squad'], ['league', 'League'], ['transfers', 'Transfers']];
  app.innerHTML = `
    <header class="top"><button data-act="club" aria-label="Club details">${crest()}</button>
      <div class="who"><h1>${esc(S.name)}</h1><div class="sub">${D.TIERS[S.tier].name}, season ${S.season}</div></div>
      <div><div class="cash num ${S.cash < 0 ? 'neg' : ''}" id="cash">${short(S.cash)}</div><div class="fans">${plural(S.fans, 'fan')}</div></div></header>
    <main class="${tab}" data-tab="${tab}">${{ ground, squad, league, transfers }[tab]()}</main>
    <nav class="tabs">${tabs.map(([id, n]) => `<button data-act="tab" data-v="${id}" ${tab === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg>${n}${id === 'transfers' && S.youth.length ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>`;
  $('main').scrollTop = scroll;
}

const tillReady = k => S.buildings[k] && S.till[k] >= Math.max(10, E.tillCap(S, k) * 0.04);
function ground() {
  const g = E.currentGoal(S), done = E.goalDone(S), f = E.nextFixture(S);
  const pc = (x, y) => `left:${(x / SIZE[0] * 100).toFixed(2)}%;top:${(y / SIZE[1] * 100).toFixed(2)}%`;
  const hits = ['pitch', 'terrace', 'stand', 'training', 'clubhouse', 'shop', 'academy'].map(k => {
    const [x, y] = spot(k), [, , , w, h] = SPOTS[k], job = S.building.find(b => b.k === k), L = S.buildings[k], can = !E.upgradeBlock(S, k);
    return `<button class="hit ${job ? 'busy' : can ? 'can' : ''}" data-act="building" data-v="${k}" style="${pc(x, y)};width:${w * 2 / SIZE[0] * 100}%;height:${h * 2 / SIZE[1] * 100}%">
      <span>${job ? `<i data-end="${job.end}">${dur(job.end - Date.now())}</i>` : L ? `${D.BUILDINGS[k].name} <i>${L}</i>` : `Build ${D.BUILDINGS[k].name}`}</span></button>`;
  }).join('');
  const tills = ['clubhouse', 'shop'].filter(tillReady).map(k => { const [x, y] = spot(k); return `<button class="till" data-act="collect" data-v="${k}" style="${pc(x + 14, y - 20)}" aria-label="Collect ${D.BUILDINGS[k].name} takings">${short(S.till[k])}</button>`; }).join('');
  return `${g ? `<button class="goal ${done ? 'done' : ''}" data-act="goal"><span>${done ? 'Done: ' : 'Target: '}${esc(g.text)}</span><b>${done ? 'Collect ' : ''}${short(g.reward)}</b></button>` : ''}
    <div class="plan"><div class="field">${drawGround(S, kit())}${hits}${tills}</div></div>
    ${S.seasonEnd ? `<div class="next"><h2>Season over</h2><p>You finished ${ord(S.seasonEnd.pos)}</p><button class="btn" data-act="review">Review</button></div>`
      : `<div class="next"><h2>${esc(f.opp.name)}</h2><p>${f.home ? 'Home' : 'Away'}, match ${S.round + 1} of 22. ${strengthWord(f)}</p><button class="btn" data-act="prematch">Match day</button></div>`}`;
}
function strengthWord(f) {
  const d = E.ratings(S).all + (f.home ? 3 : -3) - f.opp.str;
  return d > 7 ? 'You are favourites.' : d > 2 ? 'You have the edge.' : d > -3 ? 'Evenly matched.' : d > -8 ? 'They look stronger.' : 'A tough one.';
}
const fitCol = f => f >= 70 ? '#2f9a4f' : f >= 45 ? '#d99a16' : '#c8372d';
const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
function playerRow(p, { act = 'player', right, on, sub } = {}) {
  const pot = E.scouted(p);
  return `<button class="row ${on ? 'in' : ''}" data-act="${act}" data-v="${p.id}"><span class="pos">${p.pos}</span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm">${sub ?? `Age ${p.age}${pot ? `, could reach ${pot[0]}–${pot[1]}` : ''}`}</div></span>${right}<span class="ab num">${Math.floor(p.ability)}</span></button>`;
}
function squad() {
  const xi = new Set(E.pickXI(S).map(x => x.p.id)), r = E.ratings(S);
  const sorted = [...S.squad].sort((a, b) => POS[a.pos] - POS[b.pos] || b.ability - a.ability);
  const row = p => playerRow(p, { on: xi.has(p.id), sub: p.injured ? `<span class="bad">Injured for ${plural(p.injured, 'match').replace('matchs', 'matches')}</span>` : p.rest ? 'Being rested' : undefined,
    right: `<span class="fit"><i style="--f:${Math.round(p.fitness)}%;--c:${fitCol(p.fitness)}"></i><small>${Math.round(p.fitness)}%</small></span>` });
  return `<div class="pad"><div class="facts"><div><b>${r.all.toFixed(0)}</b>Team strength</div><div><b>${money(E.wageBill(S))}</b>Wages a match</div><div><b>${S.squad.length}/${D.SQUAD_MAX}</b>Players</div></div>
    <div class="seg" role="group" aria-label="Formation">${Object.keys(D.FORMATIONS).map(f => `<button data-act="formation" data-v="${f}" aria-pressed="${S.formation === f}">${f}</button>`).join('')}</div>
    <h2 class="sec">Starting eleven</h2><div class="rows">${sorted.filter(p => xi.has(p.id)).map(row).join('')}</div>
    <h2 class="sec">Everyone else</h2><div class="rows">${sorted.filter(p => !xi.has(p.id)).map(row).join('') || '<div class="row note">Nobody spare. One injury and you are short.</div>'}</div>
    <p class="note" style="margin-top:10px">The best available eleven is picked for you. Tap a player to rest or sell them. Fitness recovers in real time, about ${Math.round(E.recoveryPerHour(S))}% an hour.</p></div>`;
}
function league() {
  const T = E.standings(S), top = S.tier < D.TIERS.length - 1, drop = S.tier > 0;
  const f = E.nextFixture(S);
  return `<div class="pad"><h2 class="sec">${D.TIERS[S.tier].name}</h2><div class="tablewrap"><table><thead><tr><th></th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
    ${T.map((t, i) => `<tr class="${t.me ? 'me' : ''} ${top && i === 2 ? 'cut' : ''} ${drop && i === 10 ? 'drop' : ''}"><td>${i + 1}</td><td>${esc(t.name)}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf - t.ga > 0 ? '+' : ''}${t.gf - t.ga}</td><td>${t.pts}</td></tr>`).join('')}</tbody></table></div>
    <p class="note" style="margin-top:8px">${top ? 'The top two go up.' : 'This is the top division. Finish first to be champions.'} ${drop ? 'The bottom two go down.' : 'Nobody goes down from here.'}${f ? ` Next: ${esc(f.opp.name)} ${f.home ? 'at home' : 'away'}.` : ''}</p>
    ${S.history.length ? `<h2 class="sec">Past seasons</h2><div class="rows">${[...S.history].reverse().slice(0, 20).map(h => `<div class="kv"><span>Season ${h.season}, ${D.TIERS[h.tier].name}</span><b>${ord(h.pos)}, ${h.pts} pts</b></div>`).join('')}</div>` : ''}</div>`;
}
function transfers() {
  const left = D.MATCHES_PER_MARKET - S.sinceMarket;
  return `<div class="pad">${S.youth.length ? `<h2 class="sec">From the academy</h2><div class="rows">${S.youth.map(p => playerRow(p, { act: 'youth', right: '' })).join('')}</div>` : ''}
    <h2 class="sec">Players for sale</h2><div class="rows">${[...S.market].sort((a, b) => POS[a.pos] - POS[b.pos] || b.ability - a.ability).map(p => playerRow(p, { act: 'target', right: `<span class="price ${p.price > S.cash ? 'bad' : ''}">${short(p.price)}</span>` })).join('') || '<div class="row note">You have signed everyone on the list.</div>'}</div>
    <p class="note" style="margin-top:10px">New names arrive ${left === 1 ? 'after your next match' : `in ${left} matches`}. To sell someone, tap them on the Squad page.</p></div>`;
}

/* ---------- sheets ---------- */

function sheet(html, id = null) {
  openSheet = id;
  layer.innerHTML = `<div class="veil"><section class="sheet" role="dialog" aria-modal="true">${id === 'forced' ? '' : '<button class="x" data-act="close" aria-label="Close">×</button>'}${html}</section></div>`;
}
function close() { layer.innerHTML = ''; openSheet = null; }
const kv = rows => `<div class="rows">${rows.map(([a, b, c = '']) => `<div class="kv"><span>${a}</span><b class="${c}">${b}</b></div>`).join('')}</div>`;

function effects(k, L) {
  const B = D.BUILDINGS[k], n = v => v.toLocaleString('en-GB');
  return {
    clubhouse: () => [['Bar takings', `${money(B.hourly[L])} an hour`], ['Matchday spend per fan', `£${B.spend[L].toFixed(2)}`], ['Other buildings up to', `level ${Math.min(D.MAX_LEVEL, L + 1)}`]],
    shop: () => [['Shop takings', `${money(B.hourly[L])} an hour`]],
    terrace: () => [['Standing room', n(B.capacity[L])]], stand: () => [['Seats', n(B.capacity[L])]],
    pitch: () => [['Extra strength at home', `+${B.home[L]}`], ['Fitness saved per home match', `${B.home[L]}%`]],
    training: () => [['Player improvement', `+${L * 30}%`], ['Fitness recovery', `${Math.round(100 / D.FULL_RECOVERY_HOURS * (1 + .12 * L))}% an hour`]],
    academy: () => [['New prospect', L ? `every ${9 - Math.floor(L / 2)} matches` : 'none'], ['Typical ability', L ? `about ${14 + 4 * L}` : 'none'], ['Typical potential', L ? `about ${34 + 5 * L}` : 'none']],
  }[k]();
}
function buildingSheet(k) {
  const B = D.BUILDINGS[k], L = S.buildings[k], job = S.building.find(b => b.k === k), why = E.upgradeBlock(S, k), max = L >= D.MAX_LEVEL;
  const now = effects(k, L), next = max ? null : effects(k, L + 1);
  sheet(`<h2>${B.name}${L ? `, level ${L}` : ''}</h2><p>${B.blurb}</p>
    ${kv(now.map(([a, v], i) => [a, next ? `${L ? v + ' → ' : ''}${next[i][1]}` : v]))}
    ${['terrace', 'stand'].includes(k) && S.lastGate ? `<p class="note" style="margin-top:10px">Last home crowd: ${S.lastGate.crowd.toLocaleString('en-GB')} in a ground that holds ${E.capacity(S).toLocaleString('en-GB')}.${S.lastGate.away ? ` ${S.lastGate.away.toLocaleString('en-GB')} were turned away.` : ' Nobody was turned away.'}</p>` : ''}
    <div class="stack">${job ? `<button class="btn wide" disabled>Ready in&nbsp;<span data-end="${job.end}">${dur(job.end - Date.now())}</span></button>`
      : max ? '<button class="btn wide" disabled>Fully upgraded</button>'
      : `<button class="btn wide" data-act="upgrade" data-v="${k}" ${why ? 'disabled' : ''}>${L ? 'Upgrade' : 'Build'} for ${money(E.upgradeCost(k, L))}, takes ${dur(E.buildTime(k, L))}</button>${why ? `<p class="note">${why}.</p>` : ''}`}
      ${S.crews === 1 && S.building.length ? `<button class="btn wide plain" data-act="crew" ${S.cash < D.SECOND_CREW_COST ? 'disabled' : ''}>Hire a second building crew for ${money(D.SECOND_CREW_COST)}</button>` : ''}</div>`, 'building:' + k);
}
function playerSheet(p) {
  const pot = E.scouted(p), min = S.squad.length <= D.SQUAD_MIN;
  sheet(`<h2>${esc(p.name)}</h2><p>${{ GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' }[p.pos]}, age ${p.age}</p>
    ${kv([['Ability', Math.floor(p.ability)], ['Could reach', pot ? `${pot[0]}–${pot[1]}` : 'At or past their peak'], ['Fitness', Math.round(p.fitness) + '%'], ['Wage', money(E.wage(p)) + ' a match'], ['This season', `${plural(p.goals, 'goal')} in ${plural(p.apps, 'game')}`]])}
    <div class="stack"><button class="btn wide plain" data-act="rest" data-v="${p.id}">${p.rest ? 'Make available again' : 'Rest this player'}</button>
    <button class="btn wide" data-act="sell" data-v="${p.id}" ${min ? 'disabled' : ''}>Sell for ${money(E.salePrice(p))}</button>${min ? `<p class="note">You need at least ${D.SQUAD_MIN} players.</p>` : ''}</div>`);
}
function targetSheet(p) {
  const pot = E.scouted(p), why = E.buyBlock(S, p), mine = S.squad.filter(q => q.pos === p.pos).sort((a, b) => b.ability - a.ability)[0];
  sheet(`<h2>${esc(p.name)}</h2><p>${{ GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' }[p.pos]}, age ${p.age}</p>
    ${kv([['Ability', Math.floor(p.ability)], ['Your best in that position', mine ? Math.floor(mine.ability) : 'Nobody'], ['Could reach', pot ? `${pot[0]}–${pot[1]}` : 'At or past their peak'], ['Wage', money(E.wage(p)) + ' a match'], ['Your balance', money(S.cash)]])}
    <div class="stack"><button class="btn wide" data-act="buy" data-v="${p.id}" ${why ? 'disabled' : ''}>Sign for ${money(p.price)}</button>${why ? `<p class="note">${why}.</p>` : ''}</div>`);
}
function youthSheet(p) {
  const pot = E.scouted(p), full = S.squad.length >= D.SQUAD_MAX;
  sheet(`<h2>${esc(p.name)}</h2><p>${p.age} years old, ${p.pos}. No fee, just wages.</p>${kv([['Ability', Math.floor(p.ability)], ['Could reach', `${pot[0]}–${pot[1]}`], ['Wage', money(E.wage(p)) + ' a match']])}
    <div class="stack"><button class="btn wide" data-act="promote" data-v="${p.id}" ${full ? 'disabled' : ''}>Add to the squad</button>${full ? '<p class="note">Squad is full.</p>' : ''}<button class="btn wide plain" data-act="release" data-v="${p.id}">Let them go</button></div>`);
}
function prematch() {
  const f = E.nextFixture(S), xi = E.pickXI(S), r = E.ratings(S), fit = xi.reduce((t, x) => t + x.p.fitness, 0) / xi.length, wait = (85 - fit) / E.recoveryPerHour(S) * 3600e3;
  sheet(`<h2>${esc(f.opp.name)}</h2><p>${f.home ? `At home, at ${esc(S.ground)}` : 'Away from home'}. ${strengthWord(f)}</p>
    ${kv([['Your strength', r.all.toFixed(0)], ['Their strength', f.opp.str.toFixed(0)], ['Average fitness', Math.round(fit) + '%', fit < 45 ? 'bad' : '']])}
    ${fit < 80 ? `<p class="note" style="margin-top:10px">${fit < 45 ? 'Your players are shattered. They will play badly and are more likely to get hurt.' : 'Legs are getting heavy, which costs you a little strength.'} They will be fresh in about ${dur(Math.ceil(wait / 60e3) * 60e3)}.</p>` : ''}
    <h3 style="font-size:20px;margin:16px 0 8px">How to play it</h3>${approachSeg()}
    <div class="stack"><button class="btn wide" data-act="kickoff">Kick off</button></div>`, 'prematch');
}
const approachSeg = () => `<div class="seg" role="group" aria-label="Approach">${Object.entries(D.APPROACHES).map(([k, a]) => `<button data-act="approach" data-v="${k}" aria-pressed="${S.approach === k}">${a.name}</button>`).join('')}</div>`;

function clubSheet() {
  const s = S.stats;
  sheet(`<h2>${esc(S.name)}</h2><p>Playing at ${esc(S.ground)}, which holds ${E.capacity(S).toLocaleString('en-GB')}.</p>
    ${kv([['Played', s.played], ['Won, drawn, lost', `${s.won}, ${s.drawn}, ${s.lost}`], ['Titles', s.titles.reduce((a, b) => a + b, 0)], ['Building crews', S.crews], ['Works with no signal', offlineReady ? 'Yes' : 'Not yet', offlineReady ? 'good' : 'bad']])}
    ${S.crews === 1 ? `<div class="stack"><button class="btn wide plain" data-act="crew" ${S.cash < D.SECOND_CREW_COST ? 'disabled' : ''}>Hire a second crew for ${money(D.SECOND_CREW_COST)}</button></div>` : ''}
    <h3 style="font-size:20px;margin:20px 0 4px">Backup</h3><p class="note">The game saves by itself on this phone. Copy a backup code into Notes now and then in case you lose the phone or delete the app.</p>
    <div class="stack"><button class="btn wide plain" data-act="backup">Copy backup code</button><button class="btn wide plain" data-act="restore">Restore from a code</button><button class="btn wide plain bad" data-act="wipe">Start again</button></div>`);
}

/* ---------- match ---------- */

const SAY = {
  goalUs: ['GOAL! {p} buries it.', 'GOAL! {p} bundles it over the line.', 'GOAL! {p} rises highest and heads it in.', 'GOAL! {p} hits it from distance and it flies in.', 'GOAL! Scramble in the box and {p} pokes it home.'],
  goalThem: ['{o} score. Nobody picked up the runner.', '{o} score with a tap-in at the back post.', '{o} score. The keeper got a hand to it.', '{o} score from a corner.'],
  us: ['{p} drags one wide.', '{p} forces a good save.', '{p} hits the post!', '{p} skies it into the car park.', '{p} is denied by a last-ditch block.', '{p} heads straight at the keeper.'],
  them: ['{o} shoot over the bar.', 'Good stop from your keeper.', '{o} rattle the crossbar.', 'Your defence hacks it off the line.', '{o} break, but the shot is tame.'],
};
const line = (e, m) => { const set = SAY[e.goal ? (e.side ? 'goalThem' : 'goalUs') : (e.side ? 'them' : 'us')]; return set[e.v % set.length].replace('{p}', esc(e.who || 'Your man')).replace('{o}', esc(m.opp)); };
const evRow = (e, m) => `<div class="ev ${e.goal ? (e.side ? 'c' : 'g') : ''}"><b>${e.min}'</b><span>${line(e, m)}</span></div>`;

function showMatch() {
  const m = S.live, me = `<div class="t me">${esc(S.name)}</div>`, op = `<div class="t">${esc(m.opp)}</div>`;
  layer.innerHTML = `<div class="match"><div class="board"><div class="comp">${D.TIERS[S.tier].name}${m.gate ? `, crowd ${m.gate.crowd.toLocaleString('en-GB')}` : ', away'}</div>
    <div class="score">${m.home ? me : op}<div class="n" id="sc" aria-live="polite"></div>${m.home ? op : me}</div><div class="clock"><i id="ck"></i></div><div class="mini"><span id="mn"></span><span id="sh"></span></div></div>
    <div class="feed" id="feed">${[...m.events].reverse().map(e => evRow(e, m)).join('')}</div>
    <div class="ctl" id="ctl">${approachSeg()}<div class="two"><button class="btn plain" data-act="speed">${fast ? 'Normal speed' : 'Faster'}</button><button class="btn plain" data-act="skip">Skip to full time</button></div></div></div>`;
  openSheet = 'match'; board(); clearTimeout(matchTimer); matchTimer = setTimeout(step, 500);
}
function board() {
  const m = S.live; if (!m || !$('#sc')) return;
  $('#sc').textContent = m.home ? `${m.gf}–${m.ga}` : `${m.ga}–${m.gf}`;
  $('#ck').style.width = m.min / 90 * 100 + '%'; $('#mn').textContent = m.min >= 90 ? 'Full time' : `${m.min} min`;
  $('#sh').textContent = `Shots ${m.home ? m.shots.join('–') : [...m.shots].reverse().join('–')}`;
}
function step() {
  const m = S?.live; if (!m) return;
  const ev = E.playMinute(S);
  ev.forEach(e => $('#feed').insertAdjacentHTML('afterbegin', evRow(e, m)));
  board();
  if (m.min % 10 === 0 || ev.some(e => e.goal)) persist();
  if (m.min >= 90) { matchTimer = setTimeout(fullTime, fast ? 300 : 900); return; }
  matchTimer = setTimeout(step, ev.some(e => e.goal) ? (fast ? 350 : 1300) : fast ? 45 : 210);
}
function fullTime() {
  clearTimeout(matchTimer);
  E.tick(S, Date.now());
  const r = E.finishMatch(S); if (!r) return;
  persist(); render();
  const M = r.money, rows = [];
  if (r.home) rows.push([`Tickets, ${r.gate.crowd.toLocaleString('en-GB')} fans`, money(M.tickets)], ['Bar on the day', money(M.bar)]);
  rows.push(['Sponsor', money(M.sponsor)]); if (M.bonus) rows.push(['Win bonus', money(M.bonus)]);
  rows.push(['Wages', money(M.wages)], ['Total', (M.total > 0 ? '+' : '') + money(M.total), M.total < 0 ? 'bad' : 'good']);
  const news = [];
  if (r.gate?.away) news.push(`${plural(r.gate.away, 'fan')} couldn't get in. A bigger ground would pay.`);
  if (r.fans) news.push(r.fans > 0 ? `${plural(r.fans, 'new fan')} after that.` : `${plural(-r.fans, 'fan')} drifted away.`);
  r.hurt.forEach(h => news.push(`${esc(h.name)} is injured for ${h.games} ${h.games === 1 ? 'match' : 'matches'}.`));
  if (r.improved.length) news.push(`Improved: ${r.improved.map(esc).join(', ')}.`);
  if (r.youth) news.push(`The academy has brought through ${esc(r.youth)}. See Transfers.`);
  sheet(`<h2>${{ W: 'Won', D: 'Drew', L: 'Lost' }[r.res]} ${r.gf}–${r.ga}</h2><p>${r.home ? 'Against' : 'Away at'} ${esc(r.opp)}. You are ${ord(E.position(S))} in the table.</p>${kv(rows)}
    ${news.length ? `<div class="stack">${news.map(n => `<p class="note" style="color:var(--ink)">${n}</p>`).join('')}</div>` : ''}<div class="stack"><button class="btn wide" data-act="${S.seasonEnd ? 'review' : 'close'}">${S.seasonEnd ? 'See how the season ended' : 'Back to the ground'}</button></div>`);
}
function review() {
  const e = S.seasonEnd, T = D.TIERS[e.tier].name;
  const head = e.pos === 1 ? `Champions of the ${T}!` : e.move > 0 ? 'Promoted!' : e.move < 0 ? 'Relegated' : `Finished ${ord(e.pos)}`;
  const body = e.move > 0 ? `You go up to the ${D.TIERS[e.tier + 1].name}. Bigger crowds, better players, bigger bills.` : e.move < 0 ? `You drop to the ${D.TIERS[e.tier - 1].name}. The ground you built is still yours.` : e.pos === 1 ? 'Top of the pile. Now defend it.' : e.tier === D.TIERS.length - 1 ? 'Another go at the title next season.' : `Two places go up. You were ${e.pos - 2} short.`;
  sheet(`<h2>${head}</h2><p>${body}</p>${kv([['Division', T], ['Final position', ord(e.pos)], ['Prize money', money(e.prize), 'good'], ...(e.scorer?.goals ? [['Top scorer', `${esc(e.scorer.name)}, ${e.scorer.goals}`]] : [])])}
    <p class="note" style="margin-top:10px">Everyone gets a year older. Young players keep growing, and the over-30s start to fade.</p><div class="stack"><button class="btn wide" data-act="newseason">Start season ${S.season + 1}</button></div>`);
}

/* ---------- first launch ---------- */

let draft = { name: '', ground: '', colour: 'claret' }, skipInstall = false;
function renderStart() {
  if (isPhone && !installed && !skipInstall && !tryout) {
    app.innerHTML = `<div class="start"><h1>Groundwork</h1><p class="lead">Add it to your Home Screen before you start. That is what lets it open with no signal and keeps your save safe.</p>
      <ol class="steps"><li><span>Tap the Share button in Safari. If you can't see it, tap the three dots first.</span></li><li><span>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</span></li><li><span>Open Groundwork from the Home Screen once while you still have signal. It tells you when it is ready to play offline.</span></li></ol>
      <button class="btn wide plain" data-act="skipinstall" style="margin-top:28px">Play in Safari instead</button><p class="lead" style="font-size:14px;margin-top:10px">A club started in Safari won't appear in the Home Screen version.</p></div>`;
    return;
  }
  app.innerHTML = `<div class="start"><h1>Groundwork</h1><p class="lead">You have bought a broke non-league football club with a muddy pitch and ${money(900)} in the tin. Build it up.</p>${tryout ? '<p class="note" style="color:#d5e0d8">This is a try-out copy. To keep a club you like, tap the badge and copy its backup code.</p>' : ''}
    <label for="nm">Club name</label><input id="nm" maxlength="22" placeholder="Muddy Lane FC" autocomplete="off" autocapitalize="words" value="${esc(draft.name)}">
    <label for="gr">Name of the ground</label><input id="gr" maxlength="22" placeholder="The Rec" autocomplete="off" autocapitalize="words" value="${esc(draft.ground)}">
    <div class="lab">Colours</div><div class="kits">${D.COLOURS.map(c => `<button data-act="kit" data-v="${c.id}" aria-label="${c.name}" aria-pressed="${draft.colour === c.id}" style="background:linear-gradient(${c.main} 68%, ${c.trim} 68%)"></button>`).join('')}</div>
    <button class="btn wide" data-act="begin">Take over the club</button><button class="btn wide plain" data-act="restore">I have a backup code</button></div>`;
}

/* ---------- actions ---------- */

const find = (list, v) => list.find(p => p.id === +v);
const refresh = () => { persist(); render(); };
const ACT = {
  tab: v => { tab = v; render(); }, close, club: clubSheet, review, prematch,
  building: v => buildingSheet(v),
  upgrade: v => { if (E.startUpgrade(S, v, Date.now())) { refresh(); close(); toast(`Work has started on the ${D.BUILDINGS[v].name}`); } },
  crew: () => { if (E.hireCrew(S)) { refresh(); close(); toast('Second crew hired. You can build two things at once.'); } },
  collect: v => { const n = E.collect(S, v); refresh(); toast(`${money(n)} from the ${v === 'shop' ? 'shop' : 'bar'}`); },
  goal: () => { const r = E.claimGoal(S); if (r) { refresh(); toast(`${money(r)} from the board`); } },
  formation: v => { S.formation = v; refresh(); },
  approach: v => { S.approach = v; persist(); layer.querySelectorAll('[data-act=approach]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  player: v => playerSheet(find(S.squad, v)), target: v => targetSheet(find(S.market, v)), youth: v => youthSheet(find(S.youth, v)),
  rest: v => { const p = find(S.squad, v); p.rest = !p.rest; refresh(); close(); },
  sell: v => { const p = E.sell(S, +v); if (p) { refresh(); close(); toast(`${p.name} sold`); } },
  buy: v => { const p = E.buy(S, +v); if (p) { refresh(); close(); toast(`${p.name} has signed`); } },
  promote: v => { const p = E.promoteYouth(S, +v); if (p) { refresh(); close(); toast(`${p.name} joins the squad`); } },
  release: v => { E.releaseYouth(S, +v); refresh(); close(); },
  kickoff: () => { E.tick(S, Date.now()); if (E.kickOff(S)) { persist(); showMatch(); } },
  speed: (v, b) => { fast = !fast; b.textContent = fast ? 'Normal speed' : 'Faster'; },
  skip: () => { while (S.live && S.live.min < 90) E.playMinute(S); fullTime(); },
  newseason: () => { const gone = E.newSeason(S); refresh(); close(); if (gone?.length) toast(`Retired: ${gone.join(', ')}`); },
  skipinstall: () => { skipInstall = true; render(); },
  kit: v => { keepDraft(); draft.colour = v; render(); },
  begin: () => { keepDraft(); S = E.newGame({ name: draft.name.trim() || 'Muddy Lane FC', ground: draft.ground.trim() || 'The Rec', colour: draft.colour }, Date.now()); navigator.storage?.persist?.().catch(() => {}); tab = 'ground'; refresh(); },
  backup: async () => {
    const code = Save.toCode(S);
    try { await navigator.clipboard.writeText(code); toast('Backup code copied'); }
    catch { sheet(`<h2>Backup code</h2><p>Select all of this and copy it somewhere safe.</p><textarea readonly>${code}</textarea>`); }
  },
  restore: () => sheet(`<h2>Restore a club</h2><p>${S ? 'Paste your backup code. It replaces the club on this phone.' : 'Paste your backup code.'}</p><textarea id="code" aria-label="Backup code"></textarea><div class="stack"><button class="btn wide" data-act="dorestore">Restore</button></div>`),
  dorestore: () => { const s = Save.fromCode($('#code').value); if (!s) return toast('That code is not complete. Copy the whole thing and try again.'); S = s; E.tick(S, Date.now()); refresh(); close(); if (S.live) showMatch(); else toast('Club restored'); },
  wipe: () => sheet(`<h2>Start again?</h2><p>This deletes ${esc(S.name)} from this phone. It can't be undone unless you have a backup code.</p><div class="stack"><button class="btn wide plain" data-act="close">Keep my club</button><button class="btn wide" style="background:var(--bad);color:#fff" data-act="dowipe">Delete and start again</button></div>`),
  dowipe: () => { S = null; Save.wipe(); draft = { name: '', ground: '', colour: 'claret' }; close(); render(); },
};
const keepDraft = () => { draft.name = $('#nm')?.value ?? draft.name; draft.ground = $('#gr')?.value ?? draft.ground; };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled) return ACT[b.dataset.act](b.dataset.v, b);
  if (e.target.classList.contains('veil') && openSheet !== 'match') close();
});

/* ---------- clock ---------- */

let shown = '';
const stamp = () => [Math.floor(S.cash), ...['clubhouse', 'shop'].map(k => tillReady(k) ? Math.floor(S.till[k] / Math.max(1, E.tillCap(S, k) / 200)) : -1)].join();
function beat() {
  if (!S) return;
  const done = E.tick(S, Date.now());
  if (done.length) {
    persist(); if (openSheet !== 'match') render();
    toast(done.map(k => `${D.BUILDINGS[k].name} is ready`).join('. '));
    if (openSheet?.startsWith('building:') && done.includes(openSheet.slice(9))) buildingSheet(openSheet.slice(9));
  }
  document.querySelectorAll('[data-end]').forEach(el => { el.textContent = dur(+el.dataset.end - Date.now()); });
  if (tab === 'ground' && openSheet !== 'match' && stamp() !== shown) { shown = stamp(); render(); }
}
setInterval(beat, 1000);
setInterval(persist, 20e3);
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { persist(); clearTimeout(matchTimer); }
  else { beat(); if (S && !S.live && tab === 'squad' && !openSheet) render(); if (S?.live && openSheet === 'match') matchTimer = setTimeout(S.live.min >= 90 ? fullTime : step, 400); }
});

/* ---------- start-up ---------- */

function welcomeBack() {
  const away = Date.now() - S.t, before = { ...S.till }, done = E.tick(S, Date.now());
  persist();
  if (S.live || away < 10 * 60e3) return;
  const got = ['clubhouse', 'shop'].map(k => [k, S.till[k] - before[k]]).filter(x => x[1] >= 1);
  if (!got.length && !done.length) return;
  sheet(`<h2>While you were away</h2><p>You were gone ${dur(Math.round(away / 60e3) * 60e3)}.</p>${kv([...done.map(k => [D.BUILDINGS[k].name, `Level ${S.buildings[k]} finished`, 'good']), ...got.map(([k, v]) => [`${k === 'shop' ? 'Shop' : 'Bar'} takings`, `+${money(v)}`, 'good'])])}
    <div class="stack"><button class="btn wide" data-act="close">Back to work</button></div>`);
}
if (S) welcomeBack();
render();
if (S?.live) S.live.min >= 90 ? fullTime() : showMatch();

// The offline copy is only announced once every file is really in the cache.
if (!tryout && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    const need = ['index.html', 'style.css', 'ui.js', 'engine.js', 'data.js', 'scene.js', 'save.js'];
    offlineReady = (await Promise.all(need.map(f => caches.match('./' + f)))).every(Boolean);
    let told = true; try { told = localStorage.getItem('groundwork.told'); if (offlineReady && (installed || !isPhone)) localStorage.setItem('groundwork.told', '1'); } catch {}
    if (offlineReady && !told && (installed || !isPhone)) toast('Saved to this phone. It now works with no signal.');
  }).catch(() => {});
}
