// Match stats and player ratings on screen. `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon } from './look.js';

const pct = v => `${Math.round(v * 100)}%`, one = v => v.toFixed(1);
const tone = v => v >= 7.5 ? 'hi' : v >= 6 ? 'ok' : 'lo';
export const markChip = (v, c = '') => `<b class="mk ${tone(v)} ${c}">${one(v)}</b>`;

export function statsUI(ui) {
  const { esc, plural, sheet, kv, bdg, crest, kit, oddsBar } = ui;
  const S = () => ui.S, by = (p, k) => p.tally?.[k] || 0;

  /* ---------- the figures for the two sides ---------- */

  /** Two-sided bars in the same order as the scoreboard. `t` is what teamStats gives. */
  function bars(t, home) {
    const row = (label, [a, b], show = v => v) => { const [l, r] = home ? [a, b] : [b, a], all = l + r, w = all ? l / all * 100 : 50, mine = c => (home ? c === 0 : c === 1) ? 'us' : ''; return `<div class="duel"><div><b>${show(l)}</b><span>${label}</span><b>${show(r)}</b></div><p aria-hidden="true"><i class="${mine(0)}" style="width:${w}%"></i><i class="${mine(1)}" style="width:${100 - w}%"></i></p></div>`; };
    return `<div class="duels">${row('Possession', t.ball, v => `${v}%`)}${row('Shots', t.shots)}${row('On target', t.on)}${row('Expected goals', t.worth, one)}</div>`;
  }
  const heads = (home, opp) => { const me = `<span>${crest()}${esc(S().name)}</span>`, op = `<span>${bdg(opp)}${esc(opp)}</span>`; return `<div class="duelhead">${home ? me + op : op + me}</div>`; };
  const about = '<p class="note">Expected goals is what the chances were worth. A chance that goes in half the time counts as 0.5.</p>';

  /* ---------- why it went the way it did ---------- */

  const WHY = {
    unlucky: r => r.res === 'L' ? 'You made the better chances and lost. That happens.' : 'You made the better chances and should have won.',
    lucky: r => r.res === 'W' ? 'They made the better chances. You got away with one.' : 'They made the better chances, so a draw is a good result.',
    outplayed: () => 'They made more of the good chances, and it showed.', deserved: () => 'You made more of the good chances and earned it.', even: () => 'Both sides made about the same chances.',
    tenmen: (r, x) => `${r.res === 'W' ? 'You won it even though you were' : 'You were'} a player short from the ${x.min}${ui.ord(x.min).slice(-2)} minute.`, theirred: r => r.res === 'W' ? 'They had a player sent off.' : 'They had a player sent off, but you could not make it count.',
    stronger: r => r.res === 'L' ? 'You had the stronger team, so this one got away.' : 'You had the stronger team.', weaker: r => r.res === 'W' ? 'You beat a stronger team.' : r.res === 'D' ? 'They had the stronger team, so a draw is no disgrace.' : 'They had the stronger team.',
    goodcalls: (r, x) => `You called all ${x.all} big moments right.`, badcalls: (r, x) => x.good ? `You called ${x.good} of ${x.all} big moments right.` : `You called none of the ${x.all} big moments right.`,
    tired: (r, x) => `Your team started at ${x.fit}% fitness.`, keeper: (r, x) => `${esc(x.name)} made ${x.n} saves.`,
    wasteful: r => `Your chances were worth ${one(r.worth[0])} goals and you scored ${r.gf}.`, clinical: r => `You scored ${r.gf} from chances worth ${one(r.worth[0])}.`,
    fewshots: (r, x) => x.n ? `You only had ${plural(x.n, 'shot')}.` : 'You did not have a shot.', leaky: (r, x) => `You let them have ${x.n} shots.`,
  };
  const whyList = (r, skip = []) => r.why.filter(x => !skip.includes(x.k));
  function why(r, skip) {
    const list = whyList(r, skip); if (!list.length) return '';
    return `<div class="why"><h3>${{ W: 'Why you won', D: 'Why it was a draw', L: 'Why you lost' }[r.res]}</h3><ul>${list.map(x => `<li>${WHY[x.k](r, x)}</li>`).join('')}</ul></div>`;
  }

  /* ---------- marks for each player ---------- */

  /** What earned the mark, the most important first. */
  function did(x) {
    const out = []; const say = (n, w, many) => { if (n) out.push(n === 1 ? `1 ${w}` : `${n} ${many || w + 's'}`); };
    if (x.red) out.push('<span class="bad">Sent off</span>'); say(x.goals, 'goal'); say(x.assists, 'assist'); say(x.saves, 'save'); say(x.blocks, 'block'); say(x.made, 'chance made', 'chances made'); if (!x.goals) say(x.shots, 'shot'); if (x.beaten) out.push(`beaten for ${x.beaten === 1 ? 'a goal' : `${x.beaten} goals`}`); if (x.yellow && !x.red) out.push('booked');
    const t = out.slice(0, 3).join(', '); return t ? t[0].toUpperCase() + t.slice(1) : x.pos === 'GK' ? 'No saves to make' : 'A quiet game';
  }
  /** `live` leaves out the tap through to a player, which would replace the match or the full-time sheet. */
  function marks(players, live = false) {
    return `<div class="rows marks">${players.map(x => { const p = S().squad.find(q => q.id === x.id), inside = `<span class="who2">${p ? face(p, kit()) : ''}<span class="pos">${x.pos}</span></span><span class="mid"><div class="nm">${esc(x.name)}${x.mins < (S().live?.min ?? 90) ? ` <em class="tag">${x.mins} min</em>` : ''}</div><div class="sm wrap">${did(x)}</div></span>${markChip(x.mark)}`; return live || !p ? `<div class="row">${inside}</div>` : `<button class="row" data-act="player" data-v="${x.id}">${inside}</button>`; }).join('')}</div>`;
  }

  /* ---------- during a match ---------- */

  let part = 'talk';
  const seg = (list, act, on) => `<div class="seg slim" role="group" aria-label="Match">${list.map(([k, t]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${on === k}">${t}</button>`).join('')}</div>`;
  const liveTabs = () => `<div class="livetabs">${seg([['talk', 'Commentary'], ['stats', 'Stats'], ['marks', 'Ratings']], 'livepart', part)}</div>`;
  /** Fills the panel that takes the commentary's place, and hides whichever is not wanted. */
  function paintLive() {
    const m = S()?.live, feed = document.querySelector('#feed'), box = document.querySelector('#livestats'); if (!m || !box) return;
    feed.hidden = part !== 'talk'; box.hidden = part === 'talk'; if (part === 'talk') return;
    box.innerHTML = part === 'stats' ? `${bars(E.teamStats(m), m.home)}${about}` : `${marks(E.marksOf(S(), m), true)}<p class="note">Ratings move as the match goes on.</p>`;
  }

  /* ---------- after a match ---------- */

  const statsPanel = r => `${heads(r.home, r.opp)}${bars(r, r.home)}${about}<div class="state">${oddsBar('Play the same chances again', r.again)}<p class="note">This is worked out from every chance in the match, not from the score.</p></div>`;
  /** The full-time sheet in three parts. `sum` is the summary it opens on. */
  const parts = (r, sum) => `${seg([['sum', 'Summary'], ['stats', 'Stats'], ['marks', 'Ratings']], 'ftpart', 'sum')}<div class="ftparts"><div data-part="sum">${sum}</div><div data-part="stats" hidden>${statsPanel(r)}</div><div data-part="marks" hidden>${marks(r.players, true)}</div></div>`;
  const score = r => `${r.home ? `${r.gf}–${r.ga}` : `${r.ga}–${r.gf}`}`;
  const where = r => `${r.what}, ${r.neutral ? 'neutral ground' : r.home ? 'home' : 'away'}`;
  function reportSheet(i) {
    const r = S().matchLog[i]; if (!r) return;
    sheet(`<h2>${r.home ? `${esc(S().name)} ${score(r)} ${esc(r.opp)}` : `${esc(r.opp)} ${score(r)} ${esc(S().name)}`}</h2><p>${where(r)}</p>${why(r)}${statsPanel(r)}<h3 class="mini-h">Ratings</h3>${marks(r.players)}<div class="stack stick"><button class="btn wide" data-act="seasonstats">Back to season stats</button></div>`);
  }

  /* ---------- the season ---------- */

  let order = 'mark';
  const ORDERS = { mark: ['Rating', p => E.average(p), p => markChip(E.average(p))], goals: ['Goals', p => p.goals], assists: ['Assists', p => by(p, 'assists')], saves: ['Saves', p => by(p, 'saves')] };
  function seasonSheet() {
    const s = S(), y = s.statSum, n = y.n;
    if (!n && !s.matchLog.length) return sheet('<h2>Season stats</h2><p>Play a match and the figures will start here.</p><div class="stack"><button class="btn wide" data-act="close">Close</button></div>');
    const per = k => y[k].map(v => v / n), [, val, show = p => `<b class="big2">${val(p)}</b>`] = ORDERS[order], list = s.squad.filter(p => p.tally?.n && (order === 'mark' || val(p) > 0)).sort((a, b) => val(b) - val(a) || E.average(b) - E.average(a));
    const fig = (label, a, b) => `<div>${label}<b>${a}</b><small>${b}</small></div>`;
    sheet(`<h2>Season stats</h2><p>Season ${s.season}, ${plural(n, 'match').replace('matchs', 'matches')} in all competitions.</p>
      ${n ? `<div class="facts">${fig('Possession', `${Math.round(per('ball')[0])}%`, 'on average')}${fig('Shots a match', one(per('shots')[0]), `${one(per('shots')[1])} against`)}${fig('Goals', y.goals[0], `${one(y.worth[0])} expected`)}</div>
      <p class="note">${finishing(y)}</p>
      <div class="seg slim" role="group" aria-label="Order players by" style="margin:12px 0 10px">${Object.entries(ORDERS).map(([k, [t]]) => `<button data-act="statorder" data-v="${k}" aria-pressed="${order === k}">${t}</button>`).join('')}</div>
      <div class="rows marks">${list.map(p => `<button class="row" data-act="player" data-v="${p.id}"><span class="who2">${face(p, kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm">${[plural(p.tally.n, 'game'), p.goals && plural(p.goals, 'goal'), by(p, 'assists') && plural(by(p, 'assists'), 'assist')].filter(Boolean).join(', ')}</div></span>${show(p)}</button>`).join('') || '<div class="row note">None yet.</div>'}</div>` : ''}
      ${s.matchLog.length ? `<h3 class="mini-h">Last matches</h3><div class="rows">${s.matchLog.map((r, i) => `<button class="row" data-act="matchreport" data-v="${i}"><span class="resdot ${r.res}">${r.res}</span><span class="mid"><div class="nm">${esc(r.opp)}</div><div class="sm">${where(r)}</div></span><b class="big2">${r.gf}–${r.ga}</b></button>`).join('')}</div>` : ''}
      <div class="stack stick"><button class="btn wide" data-act="close">Close</button></div>`, 'seasonstats');
  }
  /** Goals against what the chances were worth, at both ends. */
  function finishing(y) {
    const up = y.goals[0] - y.worth[0], back = y.goals[1] - y.worth[1], few = Math.max(1.5, y.n * 0.25), a = up > few ? `You have scored ${one(up)} more than your chances were worth.` : up < -few ? `You have scored ${one(-up)} fewer than your chances were worth.` : 'You are scoring about as many as your chances are worth.';
    return `${a} You have let in ${y.goals[1]}, against ${one(y.worth[1])} expected.`;
  }

  /* ---------- one player ---------- */

  function playerMarks(p) {
    const avg = E.average(p); if (!p.log?.length) return '';
    return `<div class="lastfive"><span><small>Last ${p.log.length === 1 ? 'match' : `${p.log.length} matches`}</small><span class="chips5">${p.log.map(v => markChip(v)).join('')}</span></span>${avg ? `<span class="avg"><small>Season average</small><b>${avg.toFixed(2)}</b></span>` : ''}</div>`;
  }
  const seasonLine = p => `${plural(p.goals, 'goal')}${by(p, 'assists') ? `, ${plural(by(p, 'assists'), 'assist')}` : ''} in ${plural(p.apps, 'game')}`;

  return { why, parts, liveTabs, paintLive, playerMarks, seasonLine, act: {
    livepart: v => { part = v; document.querySelectorAll('[data-act=livepart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); paintLive(); },
    ftpart: v => { document.querySelectorAll('[data-act=ftpart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); document.querySelectorAll('.ftparts [data-part]').forEach(e => { e.hidden = e.dataset.part !== v; }); },
    seasonstats: seasonSheet, matchreport: v => reportSheet(+v),
    statorder: v => { order = v; const y = ui.sheetTop(); seasonSheet(); ui.hold(y); },
  } };
}
