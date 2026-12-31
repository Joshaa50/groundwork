// The League page and everything about the world outside: other clubs, board aims, the papers, awards and celebrations.
// `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon, badge, dots, trophy } from './look.js';

export function worldUI(ui) {
  const { esc, money, short, plural, ord, sheet, kv, kit, bdg, crest, zoneOf, aboutClub } = ui;
  let part = 'table';
  const S = () => ui.S, topTier = D.TIERS.length - 1;
  const crestOf = (name, c = '') => name === S().name ? crest(c) : bdg(name, c);

  /* ---------- the League page ---------- */

  function page() {
    return `<div class="pad"><div class="seg" role="group" aria-label="League">${[['table', 'Table'], ['season', 'This season'], ['past', 'History']].map(([k, t]) => `<button data-act="lpart" data-v="${k}" aria-pressed="${part === k}">${t}</button>`).join('')}</div>${{ table: tablePart, season: seasonPart, past: pastPart }[part]()}</div>`;
  }
  /** The leagues as a flight of steps, lowest on the left, with yours lit. */
  const steps = () => `<div class="flight">${D.TIERS.map((T, i) => `<button data-act="division" data-v="${i}" class="${i === S().tier ? 'here' : i < S().tier ? 'below' : ''}" ${i === S().tier ? 'aria-current="true"' : ''} aria-label="${T.name}${i === S().tier ? ', you are here' : ''}"><i style="height:${26 + i * 9}px">${i === S().tier ? crest() : topTier - i + 1}</i><span>${T.tag}</span></button>`).join('')}</div>`;

  function tablePart() {
    const s = S(), T = E.standings(s), top = s.tier < topTier, drop = s.tier > 0, up = D.TIERS[s.tier + 1]?.name, down = D.TIERS[s.tier - 1]?.name;
    const bar = (c, i, t) => `<tr class="zone ${c}"><td colspan="6">${i ? icon(i) : ''}${t}</td></tr>`;
    const head = i => i === 0 ? (top ? bar('up', 'up', `Go up to the ${up}`) : bar('win', 'cup', 'Champions')) : !top && i === 1 ? bar('po', 'star', 'Into the European Cup') : top && i === 2 ? bar('po', 'swap', 'Play-offs for one more place') : i === (top ? 6 : D.EURO_PLACES) ? bar('', '', 'Stay in this league') : i === 10 && drop ? bar('down', 'up', `Go down to the ${down}`) : '';
    return `${steps()}<p class="note mid-note">${top ? 'The top two go up. Third to sixth play off for one more place.' : 'You are at the top. Finish first to be champions, or in the top four to play in Europe.'}${drop ? ' The bottom two go down.' : ' Nobody goes down from here.'}</p>${stakesLine()}
      <h2 class="sec">${D.TIERS[s.tier].name}</h2><div class="tablewrap"><table><thead><tr><th></th><th>Club</th><th>Form</th><th>P</th><th>GD</th><th>Pts</th></tr></thead><tbody>
      ${T.map((t, i) => `${head(i)}<tr class="z-${zoneOf(s.tier, i + 1).replace("eu", "po")} ${t.me ? 'me' : ''}" ${t.me ? '' : `data-act="rivalclub" data-v="${esc(t.name)}"`}><td>${i + 1}</td><td><span class="cl">${crestOf(t.name)}<span>${esc(t.name)}</span>${t.name === s.rival ? `<em class="riv" role="img" aria-label="Your rivals">${icon('bolt')}</em>` : ''}</span></td><td>${dots(t.form)}</td><td>${t.p}</td><td>${t.gf - t.ga > 0 ? '+' : ''}${t.gf - t.ga}</td><td>${t.pts}</td></tr>`).join('')}</tbody></table></div>
      <p class="note mid-note">${icon('bolt')} marks your rivals. Tap any club to see how they play.</p>`;
  }
  function stakesLine() { const k = E.stakes(S()); return k ? `<p class="stakes ${k.big ? 'big' : k.good ? 'good' : k.bad ? 'bad' : ''}">${icon(k.good ? 'tick' : k.big ? 'bolt' : 'target')}<span>${k.text}</span></p>` : ''; }

  const aimRows = () => E.aimsNow(S()).map(a => `<div class="aim ${a.done ? 'done' : ''}">${icon(a.done ? 'tick' : 'target')}<span>${esc(a.text)}${a.ends ? `<small>${a.done ? 'On course' : `${ord(E.position(S()))} now`}, settled on the last day</small>` : `<div class="prog"><i style="width:${a.got / a.of * 100}%"></i></div>`}</span><b>${a.ends ? '' : `${a.got}/${a.of}`}</b></div>`).join('');
  function seasonPart() {
    const s = S(), boot = E.goldenBoot(s);
    return `${twistLine()}<h2 class="sec">What the board wants</h2><p class="note lead">The papers tip you to finish ${ord(s.tipped)}. Each aim pays ${money(E.aimPay(s))} at the end of the season, with a bonus in your own pocket for all three.</p><div class="rows">${aimRows()}</div>
      ${europePart()}<h2 class="sec">The cup</h2><div class="cupline">${D.CUP_ROUNDS.map((r, i) => `<div class="${s.cup.out && i === s.cup.round - 1 ? 'lost' : i < s.cup.round ? 'won' : i === s.cup.round && !s.cup.out ? 'now' : ''}">${icon(s.cup.out && i === s.cup.round - 1 ? 'no' : i < s.cup.round ? 'tick' : 'cup')}<b>${short(D.TIERS[s.tier].prize * D.CUP_PRIZE[i])}</b>${r}</div>`).join('')}</div><p class="note lead2">${s.cup.out ? 'You are out. There is always next season.' : s.cup.round >= 5 ? 'Your cup run is over for this season.' : `Next cup match after league match ${D.CUP_AFTER[s.cup.round]}. You can draw any club from any league. Bigger clubs bring more fans and more money, win or lose.`}</p>
      <h2 class="sec">Golden boot</h2>${boot.some(b => b.goals) ? `<div class="rows">${boot.map((b, i) => `<div class="boot ${b.me ? 'me' : ''}"><i>${i + 1}</i>${crestOf(b.club)}<span>${esc(b.name)}<small>${esc(b.club)}</small></span><b>${b.goals}</b></div>`).join('')}</div>` : '<p class="note">The race starts with the first goal of the season.</p>'}
      ${s.lastRound.length ? `<h2 class="sec">Latest results</h2><div class="rows">${s.lastRound.map(result).join('')}</div>` : ''}`;
  }
  /** The group and the road to the final, or how to get in. */
  function europePart() {
    const s = S(), e = s.euro, last = D.EURO_STAGES.length - 1; if (!e) return `<h2 class="sec">European Cup</h2><p class="note">Win the cup in any league, or finish in the top four of the ${D.TIERS[topTier].name}, to play in it next season.</p>`;
    const stage = e.n < 3 ? 0 : e.n - 2, at = i => e.won || i < stage - (e.out ? 1 : 0) ? 'won' : e.out && i === stage - 1 ? 'lost' : i === stage && !e.out ? 'now' : '';
    return `<h2 class="sec">European Cup</h2><div class="cupline four">${D.EURO_STAGES.map((r, i) => `<div class="${at(i)}">${icon({ won: 'tick', lost: 'no' }[at(i)] || (i === last ? 'cup' : 'star'))}<b>${short(E.euroPrize(s, i, 'W'))}</b>${r}</div>`).join('')}</div>
      <div class="tablewrap eugroup"><table><thead><tr><th></th><th>Your group</th><th>P</th><th>GD</th><th>Pts</th></tr></thead><tbody>${E.euroTable(s).map((t, i) => `<tr class="${i < 2 ? 'z-po' : ''} ${t.me ? 'me' : ''}" ${t.me ? '' : `data-act="rivalclub" data-v="${esc(t.name)}"`}><td>${i + 1}</td><td><span class="cl">${crestOf(t.name)}<span>${esc(t.name)}</span></span></td><td>${t.p}</td><td>${t.gf - t.ga > 0 ? '+' : ''}${t.gf - t.ga}</td><td>${t.pts}</td></tr>`).join('')}</tbody></table></div>
      <p class="note lead2">${e.won ? 'You are the champions of Europe.' : e.out ? 'You are out. Win the cup or finish in the top four to come back.' : `${stage ? '' : 'The top two go through. '}Next European match after league match ${D.EURO_AFTER[e.n]}.`}</p>`;
  }
  const result = g => `<div class="res ${g.me ? 'me' : ''}"><span>${esc(g.h)}</span>${crestOf(g.h)}<b>${g.hg}–${g.ag}</b>${crestOf(g.a)}<span>${esc(g.a)}</span></div>`;
  function pastPart() {
    const s = S(), h = s.history.slice(-14), place = x => x.tier * 12 + (12 - x.pos);
    const X = i => 92 + (h.length > 1 ? i / (h.length - 1) : 0.5) * 236, H = 28 + D.TIERS.length * 20, Y = v => H - 8 - v / (D.TIERS.length * 12 - 1) * (H - 18);
    const chart = h.length > 1 ? `<div class="climb"><svg viewBox="0 0 340 ${H}" role="img" aria-label="Where you finished in each season">${D.TIERS.map((T, i) => `<path d="M0 ${Y(i * 12 - 0.5)}H340" stroke="#d8ded5"/><text x="2" y="${Y(i * 12 + 4)}" font-size="12" fill="#56645b">${T.short}</text>`).join('')}<path d="${h.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(place(x)).toFixed(1)}`).join('')}" fill="none" stroke="#1c7a3f" stroke-width="3" stroke-linejoin="round"/>${h.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(place(x)).toFixed(1)}" r="${x.pos === 1 ? 6 : 4}" fill="${x.pos === 1 ? '#f0bd3a' : '#1c7a3f'}" stroke="#fff" stroke-width="1.500"/>`).join('')}</svg></div>` : '';
    return `<button class="btn wide" data-act="trophies" style="margin-top:14px">${icon('cup')}Trophy room and badges</button><button class="btn wide plain" data-act="forsale" style="margin-top:10px">${icon('swap')}Clubs for sale</button>
      ${h.length ? `<h2 class="sec">The climb so far</h2>${chart}<div class="rows">${[...s.history].reverse().slice(0, 20).map(x => `<div class="kv"><span>Season ${x.season}, ${D.TIERS[x.tier].name}${x.club && x.club !== s.name ? `<small class="withclub">${esc(x.club)}</small>` : ''}</span><b>${ord(x.pos)}, ${x.pts} pts</b></div>`).join('')}</div>` : '<p class="note" style="margin-top:14px">Your first season is still being written.</p>'}
      ${s.scrapbook.length ? `<h2 class="sec">Scrapbook</h2><div class="clips">${s.scrapbook.map(c => `<div class="clip"><b>${esc(c.text)}</b><span>${esc(c.sub)}, season ${c.season}</span></div>`).join('')}</div>` : ''}`;
  }

  const twistLine = () => { const t = S().twist; return t ? `<p class="stakes">${icon(D.TWISTS[t.id].icon)}<span>${esc(D.TWISTS[t.id].text(t.club))}</span></p>` : ''; };

  /* ---------- another club ---------- */

  const tick = v => v > 0 ? `<b class="good">+${v}</b>` : v < 0 ? `<b class="bad">−${-v}</b>` : '<b>0</b>';
  function clubSheet(name) {
    const s = S(), row = s.table.find(t => t.name === name), tier = row ? s.tier : s.pools.findIndex(p => p.some(t => t.name === name)), str = row?.str ?? s.pools[tier]?.find(t => t.name === name)?.str ?? s.euro?.group.find(t => t.name === name)?.str ?? (s.euro?.tie?.name === name ? s.euro.tie.str : null) ?? s.cup.tie?.str, p = D.PLAYS[E.playOf(name)], met = s.met[name], st = s.stars[name];
    const us = E.ratings(s).all, f = E.nextFixture(s);
    sheet(`<div class="card">${bdg(name, 'xl')}<div><h2>${esc(name)}</h2><p>${row ? `${ord(E.standings(s).indexOf(row) + 1)} in the ${D.TIERS[tier].name}` : D.TIERS[tier]?.name || E.euroCountry(name)}${name === s.rival ? ', your rivals' : ''}</p>${row ? dots(row.form) : ''}</div></div>
      <div class="facts"><div><b>${str.toFixed(0)}</b>Their strength</div><div><b>${us.toFixed(0)}</b>Your strength</div><div><b>${row ? row.gf : '–'}</b>Goals scored</div></div>
      <h3 class="mini-h">How they play: ${p.name.toLowerCase()}</h3><p class="note">${p.text}</p><div class="suits">${Object.entries(D.APPROACHES).map(([k, a]) => `<div>${a.name}${tick(p.approach[k])}</div>`).join('')}${Object.keys(D.FORMATIONS).map(k => `<div>${k}${tick(p.formation[k])}</div>`).join('')}</div><p class="note" style="margin-bottom:12px">What each plan adds to or takes from your team's strength.</p>
      ${kv([['Main threat', `${esc(st?.name || E.strikerOf(name, s.season))}${st?.goals ? `, ${st.goals}` : ''}`], ['Your record against them', met ? `Won ${met.w}, drawn ${met.d}, lost ${met.l}` : 'Never met'], ...(met?.last ? [['Last time', met.last]] : [])])}
      ${aboutClub(name)}
      ${f?.opp.name === name && !s.seasonEnd ? '<div class="stack"><button class="btn wide" data-act="prematch">Go to the match</button></div>' : ''}`);
  }

  /* ---------- the papers, awards, farewells and big days ---------- */

  const paper = p => `<div class="paper"><div class="mast"><span>The ${esc(S().ground.replace(/^the /i, ''))} Echo</span><span>Season ${S().season}</span></div><b>${esc(p.text)}</b><p>“${esc(p.fan)}” <em>${esc(p.by)}</em></p></div>`;
  /** The big picture for a trophy or a promotion: your best players in front of the lights. */
  function stage(title, sub, cup) {
    const best = [...S().squad].filter(p => !p.away).sort((a, b) => (b.apps + b.goals * 2) - (a.apps + a.goals * 2)).slice(0, 5), order = [3, 1, 0, 2, 4].map(i => best[i]).filter(Boolean);
    return `<div class="stage"><div class="rays"></div>${cup ? trophy(cup, 'lift') : `<div class="upsign">${icon('up')}</div>`}<h2>${title}</h2><p>${sub}</p><div class="heads">${order.map(p => face(p, kit())).join('')}</div></div>`;
  }
  const moves = (list, up) => list.length ? `<p class="movers">${icon('up', up ? 'good' : 'bad down')}${list.map(n => `<span>${bdg(n)}${esc(n)}</span>`).join('')}</p>` : '';
  function review() {
    const s = S(), e = s.seasonEnd, T = D.TIERS[e.tier].name, big = e.pos === 1 || e.move > 0;
    const head = e.pos === 1 ? 'Champions!' : e.move > 0 ? e.playoff?.won ? 'Promoted in the final!' : 'Promoted!' : e.move < 0 ? 'Relegated' : `Finished ${ord(e.pos)}`;
    const body = e.move > 0 ? `Up to the ${D.TIERS[e.tier + e.move].name}. Bigger crowds, better players, bigger bills.` : e.move < 0 ? `You drop to the ${D.TIERS[e.tier + e.move].name}. The ground you built is still yours.` : e.pos === 1 ? `Kings of the ${T}. Now defend it.` : e.tier === topTier ? 'Another go at the title next season.' : e.playoff && 'won' in e.playoff ? `Beaten in the play-off ${e.playoff.final ? 'final' : 'semi-final'}. ${esc(e.playoff.winner)} went up instead.` : `The play-offs start at 6th. You were ${plural(e.pos - 6, 'place')} short.`;
    const beat = e.tipped ? e.tipped - e.pos : 0, who = id => s.squad.find(p => p.id === id);
    sheet(`${big ? stage(head, body, e.pos === 1 ? '#f0bd3a' : null) : `<h2>${head}</h2><p>${body}</p>`}
      ${e.tipped ? `<p class="stakes ${beat > 0 ? 'good' : beat < 0 ? 'bad' : ''}">${icon(beat > 0 ? 'up' : 'target')}<span>The papers tipped you for ${ord(e.tipped)}. ${beat > 0 ? `You finished ${plural(beat, 'place')} higher.` : beat < 0 ? `You finished ${plural(-beat, 'place')} lower.` : 'They were spot on.'}</span></p>` : ''}
      ${kv([['Final position', `${ord(e.pos)} in the ${T}`, 'txt'], ['Prize money', money(e.prize), 'good'], ...(e.aimPay ? [['From the board', money(e.aimPay), 'good']] : []), ...(e.own + (e.perfect || 0) ? [['For you', money(e.own + (e.perfect || 0)), 'good']] : []), ...(e.bet ? [[e.bet > 0 ? 'Won your bet' : 'Lost your bet', money(e.bet), e.bet > 0 ? 'good' : 'bad']] : [])])}
      ${e.euro ? `<p class="stakes good">${icon('star')}<span>${{ holders: 'You won the European Cup, so you defend it next season.', champions: 'Champions play in the European Cup next season.', league: `Finishing ${ord(e.pos)} puts you in the European Cup next season.`, cup: 'Winning the cup puts you in the European Cup next season.' }[e.euro]}</span></p>` : ''}
      ${e.aims ? `<h3 class="mini-h">What the board wanted</h3><div class="rows">${e.aims.map(a => `<div class="aim ${a.done ? 'done' : 'miss'}">${icon(a.done ? 'tick' : 'no')}<span>${esc(a.text)}</span></div>`).join('')}</div>` : ''}
      ${e.awards?.length ? `<h3 class="mini-h">Awards night</h3>${e.awards.map(a => `<div class="ace">${who(a.id) ? face(who(a.id), kit()) : ''}<div><small>${a.what}</small><b>${esc(a.name)}</b><span>${a.why}</span></div></div>`).join('')}` : ''}
      ${e.boot ? `<p class="note">${icon('star')} ${esc(e.boot.name)} of ${e.boot.me ? 'your own club' : esc(e.boot.club)} won the golden boot with ${plural(e.boot.goals, 'goal')}.</p>` : ''}
      ${e.up?.length || e.down?.length ? `<h3 class="mini-h">${e.pos <= 2 || e.pos >= 11 ? 'Who else moves' : 'Who moves'}</h3>${moves(e.up || [], true)}${moves(e.down || [], false)}` : ''}
      <p class="note" style="margin-top:10px">Everyone gets a year older. Young players keep growing, and the over-30s start to fade.</p><div class="stack stick"><button class="btn wide" data-act="newseason">Start season ${s.season + 1}</button></div>`);
    return big;
  }
  function farewell(list) {
    sheet(`<h2>Hanging up their boots</h2><p>${list.length === 1 ? 'One of your players has retired.' : `${list.length} of your players have retired.`}</p>${list.map(p => `<div class="ace">${face(p, kit())}<div><small>${plural(p.total || 0, 'game')}, ${plural(p.scored || 0, 'goal')}${p.nick ? `, “${esc(p.nick)}”` : ''}</small><b>${esc(p.name)}</b><span>${(p.total || 0) >= D.LEGEND_GAMES ? 'A club legend. The name goes on the wall.' : 'Thanks for everything.'}</span></div></div>${storyOf(p, 3)}`).join('')}<div class="stack"><button class="btn wide" data-act="deals0">Shake hands and move on</button></div>`, 'forced');
  }
  const storyOf = (p, n = 9) => p.story?.length ? `<ul class="story">${p.story.slice(-n).reverse().map(([y, t]) => `<li><i>S${y}</i><span>${esc(t)}</span></li>`).join('')}</ul>` : '';
  function aimsSheet() { const s = S(); sheet(`<h2>What the board wants</h2><p>The papers tip you to finish ${ord(s.tipped)} this season. Each aim pays ${money(E.aimPay(s))} at the end of it.</p><div class="rows">${aimRows()}</div>`); }

  /** Shown once to clubs that were already playing when the two new leagues arrived. */
  function leaguesSheet() {
    const s = S(), left = topTier - s.tier;
    sheet(`<h2>There are seven leagues now</h2><p>The ${D.TIERS[2].name} and the ${D.TIERS[4].name} are new. You are still in the ${D.TIERS[s.tier].name}, with the same table, players and money.</p>${steps()}
      <p class="note" style="margin-top:14px">${left ? `${left === 1 ? 'One more promotion' : `${left} more promotions`} to reach the ${D.TIERS[topTier].name}.` : 'You are already at the top, so nothing changes for you.'}</p><div class="stack"><button class="btn wide" data-act="close">Carry on</button></div>`);
  }

  return { page, leaguesSheet, clubSheet, paper, stage, review, farewell, storyOf, aimsSheet, stakesLine, twistLine, result, setPart: v => { part = v; },
    act: { rivalclub: clubSheet, aims: aimsSheet } };
}
