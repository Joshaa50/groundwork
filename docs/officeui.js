// The boardroom on screen: the manager, contracts, wage talks, the bank and season tickets.
// `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon } from './look.js';
import { play } from './sound.js';

const SUIT = { main: '#2c3138', trim: '#ffffff' };
const POSN = { GK: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'forward' };
const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };

export function officeUI(ui) {
  const { esc, money, plural, games, sheet, close, kv, toast, party, refresh, render, badges } = ui;
  const S = () => ui.S, seasons = n => plural(n, 'season');
  const pic = b => face({ name: b.name, pos: 'BOSS', age: b.age }, SUIT);
  const worth = v => { const n = Math.abs(v).toFixed(1); return n === '0.0' ? 'Nothing either way' : `${v > 0 ? '+' : '−'}${n} team strength`; };
  const tone = v => v > 0.05 ? 'good' : v < -0.05 ? 'bad' : '';
  const ends = who => who.years <= 1 ? 'Ends this season' : `${seasons(who.years)} left`;
  let talk = null, summer = false; // talk: what is on the table. summer: the season is over and contracts come first

  /* ---------- the manager ---------- */

  const style = b => `<div class="styles3"><div><small>Likes to play</small><b>${b.formation}</b></div><div><small>Approach</small><b>${D.APPROACHES[b.lean].name}</b></div><div><small>Character</small><b>${D.NATURES[b.nature].name}</b></div></div>`;
  function managerPart() {
    const s = S(), b = s.boss, says = E.bossSays(s), v = E.verdict(s), w = E.bossWorth(s);
    const top = b ? `<div class="bosscard"><div class="card">${pic(b)}<div><h2>${esc(b.name)}</h2><p>Age ${b.age}. ${plural(b.games, 'match').replace('matchs', 'matches')} in charge</p></div><span class="skillno"><b>${Math.floor(b.skill)}</b>Skill</span></div>${style(b)}
        <p class="note">${D.NATURES[b.nature].text}</p>
        <p class="stakes ${v.mood > 0 ? 'good' : v.mood < 0 ? 'bad' : ''}">${icon('people')}<span>${v.text}</span></p></div>
      ${kv([['Worth to the team', worth(w), tone(w)], ['Won, drawn, lost', `${b.won}, ${b.drawn}, ${b.lost}`], ...(b.honours ? [['Titles and promotions', b.honours]] : []), ['Wage', `${money(b.pay)} a match`], ['Contract', ends(b), b.years <= 1 ? 'bad' : '']])}
      <div class="two2"><button class="btn plain" data-act="talk" data-v="${b.id}" ${E.talkBlock(s, b) ? 'disabled' : ''}>New contract</button><button class="btn plain bad" data-act="sack">Sack</button></div>`
      : `<div class="bosscard"><h2>Nobody in charge</h2><p>${s.room.assistant ? esc(s.room.assistant.name) : 'A stand-in'} is picking the team, and it is costing you. ${worth(w)}.</p></div>`;
    return `${top}<button class="btn wide ${b ? 'plain' : ''}" data-act="jobs" style="margin-top:10px">${icon('people')}${b ? 'See who else is looking for work' : 'Find a manager'}</button>
      <button class="check" data-act="leave" aria-pressed="${s.leave}"><i></i><span>Let the manager pick the plan<small>Formation and approach for every match. Switch it off to choose yourself.</small></span></button>
      ${ui.backroom()}
      <h2 class="sec">What ${esc((b || s.room.assistant)?.name.split(' ')[0] || 'the stand-in')} thinks</h2><div class="rows">${says.rows.map(([k, t, c]) => `<div class="kv"><span>${k}</span><b class="txt ${c}">${t}</b></div>`).join('')}</div>
      <button class="btn wide plain" data-act="wants" data-v="${says.want}" style="margin-top:10px">${icon('swap')}Wants a ${POSN[says.want]}</button>
      ${s.bosses.length ? `<h2 class="sec">Managers before</h2><div class="rows">${s.bosses.map(x => `<div class="kv"><span><b class="l">${esc(x.name)}</b>Season ${x.from}${x.to > x.from ? ` to ${x.to}` : ''}. ${x.why}</span><b class="txt">${x.games ? `${Math.round(x.won / x.games * 100)}% won<br>${plural(x.games, 'match').replace('matchs', 'matches')}` : 'No matches'}</b></div>`).join('')}</div>` : ''}`;
  }
  function jobsSheet() {
    const s = S(), owed = E.payoff(s), now = E.bossWorth(s);
    sheet(`<h2>Looking for work</h2><p>${s.boss ? `Hiring one of them ends ${esc(s.boss.name)}'s contract, which costs ${money(owed)}. ` : ''}The list changes every ${D.CANDIDATES_EVERY} matches.</p>
      <div class="rows">${s.jobs.map(b => { const w = E.bossWorth(s, b); return `<button class="row" data-act="job" data-v="${b.id}"><span class="who2">${pic(b)}</span><span class="mid"><div class="nm">${esc(b.name)}</div><div class="sm">Age ${b.age}, ${b.formation}, ${D.NATURES[b.nature].name.toLowerCase()}</div><div class="sm ${tone(w - now)}">${w - now > 0.05 ? 'Better than you have now' : w - now < -0.05 ? 'Worse than you have now' : 'About the same as now'}</div></span><span class="price">~${money(E.bossFair(b))}</span><span class="ab num">${Math.floor(b.skill)}</span></button>`; }).join('') || '<div class="row note">Nobody just now. Try again after a few matches.</div>'}</div>
      <p class="note" style="margin-top:10px">The big number is skill. ${D.TIERS[s.tier].market} is ordinary in this division, so the same manager is worth less after a promotion. They do improve, faster when they win.</p>`, 'jobs');
  }
  function jobSheet(id) {
    const s = S(), b = E.findJob(s, id); if (!b) return jobsSheet(); const w = E.bossWorth(s, b);
    sheet(`<div class="card">${pic(b)}<div><h2>${esc(b.name)}</h2><p>Age ${b.age}, free to start today</p></div></div>${style(b)}<p class="note">${D.NATURES[b.nature].text} The team is a little stronger in a manager's own formation.</p>
      <div style="margin-top:12px">${kv([['Skill', Math.floor(b.skill)], ['Worth to the team', worth(w), tone(w)], ...(s.boss ? [['Now, with ' + esc(s.boss.name), worth(E.bossWorth(s)), tone(E.bossWorth(s))], ['To end that contract', money(E.payoff(s)), s.cash < E.payoff(s) ? 'bad' : '']] : [])])}</div>
      <div class="stack stick"><button class="btn wide" data-act="talk" data-v="${b.id}" ${s.boss && s.cash < E.payoff(s) ? 'disabled' : ''}>Talk terms</button>${s.boss && s.cash < E.payoff(s) ? `<p class="note">The club can't afford to pay off ${esc(s.boss.name)} yet.</p>` : ''}<button class="btn wide plain" data-act="jobs">Back to the list</button></div>`, 'job');
  }

  /* ---------- wage talks, the same for players and managers ---------- */

  const whoIs = id => S().squad.find(p => p.id === +id) || (S().boss?.id === +id ? S().boss : E.findJob(S(), id));
  const LOOK = [['bad', 'They will say no to that.'], ['', 'They might go for it.'], ['good', 'They will sign that.']];
  function talkSheet(id, still) {
    const s = S(), who = whoIs(id); if (!who) return close();
    const why = E.talkBlock(s, who); if (why) return toast(why);
    const a = E.openTalks(s, who), man = who.skill !== undefined, job = man && who !== s.boss;
    if (talk?.id !== who.id) talk = { id: who.id, wage: a.wage, years: a.years, said: null };
    const lo = Math.max(1, Math.floor(a.wage * 0.6)), hi = Math.max(a.wage + 2, Math.ceil(a.wage * 1.25)), [c, t] = LOOK[E.chances(a, talk.wage, talk.years)], y = still ? ui.sheetTop() : 0;
    sheet(`<div class="card">${man ? pic(who) : face(who, ui.kit())}<div><h2>${esc(who.name)}</h2><p>${man ? 'Manager' : `${POSN[who.pos][0].toUpperCase()}${POSN[who.pos].slice(1)}`}, age ${who.age}, ${man ? `skill ${Math.floor(who.skill)}` : `ability ${Math.floor(who.ability)}`}</p></div></div>
      ${talk.said ? `<p class="note alert">${talk.said}</p>` : ''}
      ${kv([['Wants', `${money(a.wage)} a match for ${seasons(a.years)}`], ...(job ? [] : [['On now', `${money(who.pay)} a match. ${ends(who)}`, 'txt']])])}
      <h3 class="mini-h">Your offer</h3><div class="pricebox"><div class="cap"><span>A match</span><b class="num" id="tw">${money(talk.wage)}</b></div>
      <input class="bidslide" type="range" data-slide="wage" min="${lo}" max="${hi}" step="1" value="${talk.wage}" aria-label="Wage a match">
      <div class="seg slim" role="group" aria-label="Length of contract">${Array.from({ length: D.YEARS_MOST }, (_, i) => `<button data-act="talkyears" data-v="${i + 1}" aria-pressed="${talk.years === i + 1}">${i ? `${i + 1} seasons` : '1 season'}</button>`).join('')}</div>
      <p class="mood ${c}" id="tm">${t}</p></div>
      <p class="note">${a.patience === 1 ? 'One more no and they walk out.' : `They will listen to ${a.patience} offers.`}${job ? '' : ' A new contract starts when this season ends, but the new wage starts now.'}</p>
      <div class="stack stick"><button class="btn wide" data-act="offerterms">Make the offer</button></div>`, 'talk');
    if (still) ui.hold(y);
  }
  function after(who, job) {
    talk = null; refresh();
    if (job) { ui.goto('squad', 'manager'); close(); party(); play.win(); badges(); return toast(`${who.name} is your new manager`); }
    play.coin(); badges(); if (summer) contractsSheet(); else close(); toast(`${who.name} has signed`);
  }
  document.addEventListener('input', e => {
    if (e.target.dataset?.slide !== 'wage' || !talk) return; talk.wage = +e.target.value;
    const [c, t] = LOOK[E.chances(whoIs(talk.id).ask, talk.wage, talk.years)], m = document.querySelector('#tm'); document.querySelector('#tw').textContent = money(talk.wage); m.className = 'mood ' + c; m.textContent = t;
  });

  /* ---------- contracts ---------- */

  const row = p => { const why = E.talkBlock(S(), p); return `<button class="row" data-act="talk" data-v="${p.id}" ${why ? 'disabled' : ''}><span class="who2">${face(p, ui.kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}</div><div class="sm">${why ? `<span class="bad">${why}</span>` : p.years <= 1 ? '<span class="bad">Ends this season</span>' : `${seasons(p.years)} left`}${!why && E.underpaid(p) ? '. <span class="resting">Wants a rise</span>' : ''}</div></span><span class="price">${money(E.wage(p))}</span><span class="ab num">${Math.floor(p.ability)}</span></button>`; };
  const renewBtn = () => { const s = S(), n = E.lastYear(s).filter(p => !E.talkBlock(s, p)).length, by = n && E.renewCost(s); return n > 1 ? `<button class="btn wide ${summer ? 'plain' : ''}" data-act="renewall">Renew all ${n}, ${by < 0 ? `saving ${money(-by)}` : `${money(by)} more`} a match</button>` : ''; };
  function contractsPart() {
    const s = S(), mine = s.squad.filter(p => !p.borrowed).sort((a, b) => a.years - b.years || POS[a.pos] - POS[b.pos] || b.ability - a.ability), last = mine.filter(p => p.years <= 1), rest = mine.filter(p => p.years > 1), sulk = mine.filter(E.underpaid).length;
    return `<div class="facts"><div>Match wages<b>${money(E.wageBill(s))}</b></div><div>Ending<b class="${last.length ? 'bad' : ''}">${last.length}</b></div><div>Want a rise<b class="${sulk ? 'bad' : ''}">${sulk}</b></div></div>
      ${last.length ? `<h2 class="sec">Ending this season</h2><div class="rows">${last.map(row).join('')}</div><div class="stack">${renewBtn()}</div><p class="note" style="margin-top:8px">They leave for nothing in the summer if you don't agree a new deal. Until then they sell for about ${Math.round((1 - D.LAST_YEAR) * 100)}% less.</p>` : ''}
      <h2 class="sec">${last.length ? 'Everyone else' : 'Contracts'}</h2><div class="rows">${rest.map(row).join('')}</div><p class="note" style="margin-top:8px">Tap a player to talk. Their wage stays the same until you agree a new one, so a young player who improves is a bargain until they ask for more.</p>`;
  }
  /** The last stop before a new season, so nobody ever leaves by surprise. */
  function contractsSheet() {
    const s = S(), last = E.lastYear(s), b = s.boss?.years <= 1 ? s.boss : null; summer = true;
    sheet(`<h2>Contracts ending</h2><p>${last.length || b ? 'Anyone still on this list leaves when the new season starts.' : 'Everyone you wanted has signed.'}</p>
      ${b ? `<h3 class="mini-h">Your manager</h3><div class="rows"><button class="row" data-act="talk" data-v="${b.id}" ${E.talkBlock(s, b) ? 'disabled' : ''}><span class="who2">${pic(b)}</span><span class="mid"><div class="nm">${esc(b.name)}</div><div class="sm">${E.talkBlock(s, b) || worth(E.bossWorth(s))}</div></span><span class="price">${money(b.pay)}</span><span class="ab num">${Math.floor(b.skill)}</span></button></div>` : ''}
      ${last.length ? `<h3 class="mini-h">Players</h3><div class="rows">${last.map(row).join('')}</div>` : ''}
      <div class="stack stick">${renewBtn()}<button class="btn wide" data-act="intoseason">${last.length || b ? `Let ${last.length + (b ? 1 : 0) === 1 ? 'them' : 'the rest'} go and start season ${s.season + 1}` : `Start season ${s.season + 1}`}</button></div>`, 'contracts');
  }
  const contractLine = p => p.borrowed || p.years === undefined ? '' : `<button class="btn wide plain" data-act="talk" data-v="${p.id}" style="margin-top:12px" ${E.talkBlock(S(), p) ? 'disabled' : ''}>${icon('check')}New contract${p.years <= 1 ? ', ends this season' : E.underpaid(p) ? ', wants a rise' : ''}</button>${E.talkBlock(S(), p) ? `<p class="note">${E.talkBlock(S(), p)}.</p>` : ''}`;

  /* ---------- the bank ---------- */

  const MOOD = [['good', 'Relaxed'], ['', 'Keeping an eye on you'], ['bad', 'Worried'], ['bad', 'About to step in']];
  function bankPart() {
    const s = S(), [c, t] = MOOD[E.bankMood(s)], over = s.cash < -E.overdraft(s);
    const out = [['Wages', E.wageBill(s)], ['Manager', E.bossPay(s)], ['Backroom staff', E.roomPay(s)], ['Running the ground', E.upkeep(s)], ['Loan', E.loanDue(s)], ['Overdraft interest', E.interest(s)]].filter(x => x[1]);
    return `<h3 class="mini-h">What goes out every match</h3>${kv([...out.map(([a, v]) => [a, money(v)]), ['Total', money(out.reduce((x, [, v]) => x + v, 0)), 'bad']])}
      <h3 class="mini-h">The bank</h3>${kv([['The bank manager is', t, 'txt ' + c], ['Overdraft limit', money(E.overdraft(s))], ...(s.loan ? [['Loan', `${money(s.loan.each)} a match, ${games(s.loan.left)} to go`, 'txt']] : [])])}
      ${over ? `<p class="note alert" style="margin-top:10px">You are over the limit. If that lasts ${games(D.BANK_PATIENCE - s.bank)} more, the bank sells one of your players.</p>` : ''}
      ${s.loan ? `<div class="stack"><button class="btn wide plain" data-act="repay" ${s.cash < E.loanLeft(s) ? 'disabled' : ''}>Pay it all off, ${money(E.loanLeft(s))}</button></div>`
        : `<p class="note" style="margin:10px 0 8px">Borrow once at a time. You pay back 12% more, in equal parts over ${D.LOAN_MATCHES} matches.</p><div class="seg pay">${E.loanParts(s).map(v => `<button data-act="borrow" data-v="${v}" ${over ? 'disabled' : ''}>${ui.short(v)}</button>`).join('')}</div>`}`;
  }

  /* ---------- season tickets ---------- */

  function passSheet() {
    const s = S();
    sheet(`<h2>Season tickets</h2><p>Sell them now for all ${D.HOME_GAMES} home league matches. The money comes today, and those fans turn up whatever the results.</p>
      <div class="rows">${D.PASSES.map((_, i) => { const o = E.passOffer(s, i); return `<button class="row" data-act="passes" data-v="${i}"><span class="mid"><div class="nm">${o.name}</div><div class="sm wrap">${o.n ? `${plural(o.n, 'fan')} would buy. ` : ''}${o.text}</div></span><span class="price ${o.money ? 'good' : ''}">${o.money ? '+' + money(o.money) : '£0'}</span></button>`; }).join('')}</div>
      <p class="note" style="margin-top:10px">Based on your ticket price of £${s.price.toFixed(2)}. Season ticket holders pay nothing more on the day, but they still buy pies.</p>`, 'forced');
  }

  const act = {
    jobs: jobsSheet, job: jobSheet, talk: v => { talk = null; talkSheet(v); },
    talkyears: v => { talk.years = +v; talkSheet(talk.id, true); },
    offerterms: () => {
      const s = S(), who = whoIs(talk.id), job = who.skill !== undefined && who !== s.boss, r = E.offerTerms(s, who, talk.wage, talk.years); if (!r) return;
      if (r === 'yes') return after(who, job);
      play.groan(); refresh();
      if (r === 'no') { talk.said = `“${E.chances(who.ask, talk.wage, talk.years) ? 'Close, but not quite.' : 'You will have to do a lot better than that.'}”`; return talkSheet(who.id, true); }
      talk = null; if (summer) contractsSheet(); else if (job) jobsSheet(); else close(); toast(`${who.name} has walked out of the talks`);
    },
    sack: () => { const s = S(), b = s.boss, c = E.payoff(s); if (!b) return; sheet(`<h2>Sack ${esc(b.name)}?</h2><p>${E.verdict(s).text} Ending the contract early costs ${money(c)}. ${s.room.assistant ? esc(s.room.assistant.name) : 'A stand-in'} takes over until you hire someone, and will not do as well.</p><div class="stack"><button class="btn wide" data-act="dosack" ${s.cash < c ? 'disabled' : ''}>Sack them, ${money(c)}</button>${s.cash < c ? '<p class="note">The club can\'t afford that.</p>' : ''}<button class="btn wide plain" data-act="close">Give them more time</button></div>`); },
    dosack: () => { const b = E.sackBoss(S()); if (!b) return; refresh(); play.groan(); jobsSheet(); toast(`${b.name} has gone`); },
    leave: () => { const s = S(); s.leave = !s.leave; E.planAhead(s); ui.saved(); play.tap(); },
    wants: v => ui.wants(v),
    renewall: () => { const n = E.renewAll(S()); refresh(); play.coin(); badges(); if (summer) contractsSheet(); toast(`${plural(n, 'player')} signed`); },
    borrow: v => { if (E.borrow(S(), +v)) { refresh(); ui.moneySheet(); play.coin(); toast(`${money(+v)} from the bank`); } },
    repay: () => { if (E.repay(S())) { refresh(); ui.moneySheet(); play.win(); toast('The loan is paid off'); } },
    passes: v => { const n = E.sellPasses(S(), +v); refresh(); close(); if (n) { play.coin(); toast(`${money(n)} from season tickets`); } },
  };
  return { act, managerPart, contractsPart, contractsSheet, contractLine, bankPart, passSheet, needsYou: () => !S().boss, endSummer: () => { summer = false; talk = null; } };
}
