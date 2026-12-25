// The dressing room and loans on screen: what players are like, what you have promised them, and how youngsters are doing elsewhere.
// `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon } from './look.js';
import { play } from './sound.js';

const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
const WORD = { games: w => `${D.GAMES_NEED} games. Played ${w.got}, with ${w.left} ${w.left === 1 ? 'match' : 'matches'} left to do it`, deal: w => `A new contract within ${w.left} ${w.left === 1 ? 'match' : 'matches'}`, up: () => 'Promotion this season' };
const SHORT = { games: w => `Promised games, ${w.got} of ${w.need}`, deal: () => 'Promised a contract', up: () => 'Promised promotion' };

export function peopleUI(ui) {
  const { esc, money, plural, games, sheet, close, kv, toast, refresh, badges } = ui;
  const S = () => ui.S, mine = id => S().squad.find(p => p.id === +id), names = a => a.map(p => esc(p.name)).join(', ');
  const mood = p => `<span class="moodface" style="--m:${ui.fitCol(p.morale + 15)}">${ui.spiritWord(p.morale)}</span>`;
  const league = x => x.tier < 0 ? 'Below the leagues' : D.TIERS[x.tier].name;
  const back = a => a.summer ? 'home in the summer' : `home in ${games(a.left)}`;
  let pick = null; // the club and length chosen on the loan sheet

  /* ---------- the player sheet ---------- */

  const tag = p => p.promise ? '<em class="tag word">Promised</em>' : p.grudge ? '<em class="tag no">Let down</em>' : '';
  function rows(p) {
    const x = E.persona(p), pals = E.friendsOf(S(), p), why = E.gripes(S(), p);
    return [[x.name, x.text, `txt ${x.tone || ''}`], ...(pals.length ? [['Friends', names(pals), 'txt']] : []), ...(why.length && !p.away ? [['On their mind', why.join('. '), 'txt bad']] : [])];
  }
  /** What you owe them, at the top of their sheet, with the way to keep it. */
  function promiseCard(p) {
    const w = p.promise; if (!w) return p.start ? `<p class="hint">${icon('tick')}<span>You have asked the manager to start them.</span></p>` : '';
    return `<div class="promise">${icon('heart')}<div><small>You promised them</small><b>${WORD[w.k](w)}</b>${w.k === 'games' ? `<span class="pipline">${Array.from({ length: w.need }, (_, i) => `<i class="${i < w.got ? 'on' : ''}"></i>`).join('')}</span>` : ''}</div></div>
      ${w.k === 'games' ? `<button class="check" data-act="startthem" data-v="${p.id}" aria-pressed="${!!p.start}"><i></i><span>Ask the manager to start them<small>They play even if someone better has to sit out.</small></span></button>` : ''}`;
  }

  /* ---------- the dressing room ---------- */

  const roomBadge = () => E.promised(S()).length + E.sulkers(S()).length;
  const button = () => { const n = roomBadge(); return `<button class="btn plain" data-act="dressing">${icon('people')}Dressing room${n ? ` <i class="count">${n}</i>` : ''}</button>`; };
  const row = (p, sub, right = mood(p)) => `<button class="row" data-act="player" data-v="${p.id}"><span class="who2">${face(p, ui.kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm wrap">${sub}</div></span>${right}</button>`;
  function dressing() {
    const s = S(), team = s.squad.filter(p => !p.away), owed = E.promised(s), sad = E.sulkers(s).filter(p => !p.promise).sort((a, b) => a.morale - b.morale), rocks = E.roleModels(s), cap = mine(s.captain);
    const shown = new Set([...owed, ...sad].map(p => p.id)), rest = team.filter(p => !shown.has(p.id)).sort((a, b) => (E.persona(b).tone ? 1 : 0) - (E.persona(a).tone ? 1 : 0) || POS[a.pos] - POS[b.pos]);
    const tone = p => { const x = E.persona(p); return `<span class="${x.tone || ''}">${x.name}</span>`; };
    sheet(`<h2>Dressing room</h2><div class="facts"><div>Mood<b>${ui.spiritWord()}</b></div><div>Role models<b>${rocks.length}</b></div><div>Promises kept<b>${s.stats.kept}${s.stats.broken ? `<small class="bad">${s.stats.broken} broken</small>` : ''}</b></div></div>
      ${owed.length ? `<h3 class="mini-h">You have promised</h3><div class="rows">${owed.map(p => row(p, WORD[p.promise.k](p.promise))).join('')}</div>` : ''}
      ${sad.length ? `<h3 class="mini-h">Unhappy</h3><div class="rows">${sad.map(p => row(p, `${tone(p)}. ${E.gripes(s, p).join('. ') || 'Results have got them down'}`)).join('')}</div>` : ''}
      ${rocks.length && cap && !rocks.includes(cap) || rocks.length && !cap ? `<p class="hint">${icon('star')}<span>${esc(rocks[0].name)} would make a good captain. Role models do twice as much with the armband on.</span></p>` : ''}
      <h3 class="mini-h">${shown.size ? 'Everyone else' : 'The squad'}</h3><div class="rows">${rest.map(p => row(p, `${tone(p)}. ${E.persona(p).text}`)).join('')}</div>
      <p class="note" style="margin-top:10px">Morale is worth up to 3 points of rating either way. A broken promise upsets a player's friends as well, and they ask for more money for a season.</p>`, 'dressing');
  }

  /* ---------- loans ---------- */

  const avg = a => a.games ? E.loanMark(a).toFixed(1) : '–';
  function loansPart() {
    const s = S(), out = s.squad.filter(p => p.away), kids = s.squad.filter(p => !p.away && !p.borrowed && p.age <= D.LOAN_AGE), xi = new Set(E.pickXI(s).map(x => x.p.id));
    return `${out.length ? `<h2 class="sec" style="margin-top:18px">Out on loan</h2><div class="rows">${out.map(p => row(p, `${esc(p.away.club)}, ${back(p.away)}<br>${p.injured ? `<span class="bad">Injured for ${games(p.injured)}</span>` : p.away.weeks ? `Played ${p.away.games} of ${p.away.weeks}${p.away.goals ? `, ${plural(p.away.goals, 'goal')}` : ''}` : 'Just arrived'}`, `<span class="drillno"><b class="num">${avg(p.away)}</b><small>average</small></span>`)).join('')}</div>` : ''}
      <h2 class="sec" style="margin-top:18px">Could go out on loan</h2>${kids.length ? `<div class="rows">${kids.sort((a, b) => xi.has(a.id) - xi.has(b.id) || b.potential - a.potential).map(p => { const no = E.lendBlock(s, p), pot = E.judge(s, p); return `<button class="row" data-act="lend" data-v="${p.id}" ${no ? 'disabled' : ''}><span class="who2">${face(p, ui.kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm wrap">Age ${p.age}${pot ? `, peak ${pot[0]}–${pot[1]}` : ''}. ${no ? `<span class="bad">${no}</span>` : xi.has(p.id) ? 'In your team' : p.sat ? `Not played for ${games(p.sat)}` : 'On your bench'}</div></span><span class="ab num">${Math.floor(p.ability)}</span></button>`; }).join('')}</div>` : `<div class="rows"><div class="row note">Nobody of ${D.LOAN_AGE} or under in the squad.${s.youth.length ? ' There are players waiting in the academy, under Sell.' : ' An Academy brings them through.'}</div></div>`}
      <p class="note" style="margin-top:8px">A youngster who plays every week improves about three times as fast as one on your bench. Their club sends a report every ${D.REPORT_EVERY} matches, and everyone is home for the new season.</p>`;
  }
  /** Where to send them: three clubs, and for how long. */
  function loanSheet(id, still) {
    const s = S(), p = mine(id); if (!p) return; const why = E.lendBlock(s, p); if (why) return toast(why);
    const list = E.loanClubs(s, p), most = E.loanMost(s), y = still ? ui.sheetTop() : 0, best = E.bestLoan(s, p), terms = [...D.LOAN_TERMS.filter(n => n < most), 99];
    if (pick?.id !== p.id || !list.some(x => x.club === pick.club)) pick = { id: p.id, club: best.club, n: terms.includes(D.LOAN_TERMS[1]) ? D.LOAN_TERMS[1] : 99 };
    const lv = x => { const d = x.str - p.ability; return d > 2.5 ? 'A step up' : d < -4 ? 'Easy for them' : 'Their level'; };
    sheet(`<div class="card">${face(p, ui.kit())}<div><h2>${esc(p.name)}</h2><p>Age ${p.age}, ability ${Math.floor(p.ability)}. Who gets them?</p></div></div>
      <div class="rows">${list.map(x => `<button class="row drillpick" data-act="loanclub" data-v="${esc(x.club)}" aria-pressed="${pick.club === x.club}"><i class="dotpick"></i>${ui.bdg(x.club)}<span class="mid"><div class="nm">${esc(x.club)}${x === best ? '<em class="tag up">Best for them</em>' : ''}</div><div class="sm wrap">${league(x)}. ${lv(x)}<br><b class="${x.start >= 0.55 ? 'good' : x.start < 0.35 ? 'bad' : ''}">${E.playWord(x.start)}</b>${x.pays < 1 ? `<br>You still pay ${money(Math.round(E.wage(p) * (1 - x.pays)))} a match` : ''}</div></span></button>`).join('')}</div>
      <h3 class="mini-h">For how long</h3><div class="seg slim" role="group" aria-label="Length of loan">${terms.map(n => `<button data-act="loanterm" data-v="${n}" aria-pressed="${pick.n === n}">${n === 99 ? 'All season' : games(n)}</button>`).join('')}</div>
      <p class="note" style="margin-top:10px">They learn most from playing, and more from playing with better team-mates. You can call them back after ${games(D.LOAN_LEAST)}.${E.pickXI(s).some(x => x.p === p) ? ' <b class="bad">They are in your team at the moment.</b>' : ''}</p>
      <div class="stack stick"><button class="btn wide" data-act="sendloan" data-v="${p.id}">Send to ${esc(pick.club)}</button></div>`, 'loan');
    if (still) ui.hold(y);
  }
  /** How a loan is going, on the player's own sheet. */
  function loanCard(p) {
    const a = p.away, why = E.recallBlock(p), up = E.loanUp(p);
    return `<div class="card loancard">${ui.bdg(a.club)}<div><h2>${esc(a.club)}</h2><p>${league(a)}, ${back(a)}</p></div></div>
      <div class="facts"><div>Played<b>${a.games} of ${a.weeks}</b></div><div>Average<b>${avg(a)}</b></div><div>${p.pos === 'FWD' || a.goals ? `Goals<b>${a.goals}</b>` : `Ability<b>+${up.toFixed(1)}</b>`}</div></div>
      ${kv([['Ability since leaving', `+${up.toFixed(1)}`, up >= 0.1 ? 'good' : ''], ['Chance of playing', E.playWord(a.start), 'txt'], ...(p.injured ? [['Injured', games(p.injured), 'bad']] : []), ['Wages', a.pays >= 1 ? 'They pay' : 'You pay half', 'txt']])}
      <h3 class="mini-h">Reports</h3>${a.reports.length ? `<div class="clips">${a.reports.map(r => `<div class="clip"><b>“${esc(r.said)}”</b><span>Played ${r.games} of ${r.weeks}${r.goals ? `, ${plural(r.goals, 'goal')}` : ''}${r.games ? `, average ${r.mark.toFixed(1)}` : ''}</span></div>`).join('')}</div>` : `<p class="note">The first comes after ${games(D.REPORT_EVERY - a.weeks % D.REPORT_EVERY)}.</p>`}
      <div class="stack" style="margin-bottom:14px"><button class="btn wide plain" data-act="recall" data-v="${p.id}" ${why ? 'disabled' : ''}>${icon('home')}Call them back</button>${why ? `<p class="note">${why}.</p>` : ''}</div>`;
  }
  const loanHistory = p => p.loans?.length ? `<h3 class="mini-h">On loan before</h3>${kv(p.loans.map(l => [`<b class="l">${esc(l.club)}</b>Season ${l.season}. ${games(l.games)}${l.goals ? `, ${plural(l.goals, 'goal')}` : ''}${l.games ? `, average ${l.mark.toFixed(1)}` : ''}`, `+${l.up.toFixed(1)}`, l.up >= 0.1 ? 'good' : '']))}` : '';

  const act = {
    dressing, lend: v => { pick = null; loanSheet(v); },
    startthem: v => { if (!E.startThem(S(), v)) return; const y = ui.sheetTop(); refresh(); play.tap(); ui.playerSheet(mine(v)); ui.hold(y); toast(mine(v).start ? 'The manager will start them' : 'The manager will pick as usual'); },
    loanclub: v => { pick.club = v; play.tap(); loanSheet(pick.id, true); }, loanterm: v => { pick.n = +v; play.tap(); loanSheet(pick.id, true); },
    sendloan: v => { const to = E.loanClubs(S(), mine(v)).find(x => x.club === pick.club), p = E.lend(S(), v, to, pick.n); if (!p) return; pick = null; refresh(); close(); play.win(); toast(`${p.name} joins ${p.away.club} on loan`); },
    recall: v => { const p = E.recall(S(), v); if (!p) return; refresh(); play.tap(); ui.playerSheet(p); badges(); toast(`${p.name} is back at the club`); },
  };
  /** Lines for the full-time screen. */
  const report = (r, say) => r.people.forEach(x => say(x.icon, esc(x.text), x.tone));
  return { act, tag, rows, promiseCard, button, loansPart, loanCard, loanHistory, report, back, note: p => p.promise ? SHORT[p.promise.k](p.promise) : '' };
}
