// Training and the backroom on screen. `ui` holds the helpers from ui.js, and `ui.S` is always the current club.
import * as D from './data.js';
import * as E from './engine.js';
import { face } from './face.js';
import { icon } from './look.js';
import { play } from './sound.js';

const SUIT = { main: '#34506b', trim: '#ffffff' };
const POS = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
const PLACE = { DEF: 'Defence', MID: 'Midfield', FWD: 'Up front' };
const LEVEL = v => v >= 0.85 ? ['good', 'As good as it gets here'] : v >= 0.55 ? ['good', 'Good for this division'] : v >= 0.3 ? ['', 'Does a steady job'] : ['bad', 'Out of their depth here'];

export function staffUI(ui) {
  const { esc, money, plural, games, sheet, kv, toast, refresh, badges } = ui;
  const S = () => ui.S, pic = h => face({ name: h.name, pos: 'STAFF', age: h.age }, SUIT), mine = id => S().squad.find(p => p.id === +id);
  const drillName = k => !k ? 'All-round' : E.isPos(k) ? `Learning ${PLACE[k].toLowerCase()}` : k;
  const num = v => Math.floor(v), pc = v => `${Math.round(v * 100)}%`;
  const pips = v => `<span class="pips" aria-hidden="true">${[0, 0.25, 0.5, 0.75].map(x => `<i class="${v > x ? 'on' : ''}"></i>`).join('')}</span>`;

  /* ---------- the backroom ---------- */

  /** What someone in this job does for the club today, in numbers. */
  function does(role, h) {
    const s = { ...S(), room: { ...S().room, [role]: h } }, v = E.handLevel(s, h), faster = `+${Math.round(D.COACH_DRILL * v * 100)}%`;
    return {
      assistant: () => [['Team strength', `+${E.assistLift(s).toFixed(1)}`], ['Judging potential', v ? v > 0.7 ? 'Very close' : 'Closer' : 'A rough guess']],
      physio: () => [['Treatment gives back', `${E.physioGain(s)}%`], ['Players treated before a match', E.physioSlots(s)], ['Injury clears a match sooner', `${pc(E.healChance(s))} chance`]],
      scout: () => [['Extra report part each match', `${pc(E.scoutChance(s))} chance`], ['Finding a gem', `+${Math.round((E.gemLift(s) - 1) * 100)}%`]],
    }[role]?.() || [['Speed of the drills they take', faster], ...(h ? [['Best at', `${h.best}, ${Math.round((D.COACH_BEST - 1) * 100)}% faster still`]] : []), ['Everyone\'s ability grows', `+${Math.round(E.coaching(s) * D.COACH_GROWTH * 100)}%`], ...(role === 'fitness' ? [['Fitness back between matches', `${+E.recovery(s).toFixed(1)}%`]] : [])];
  }
  function backroomPart() {
    const s = S(), n = Object.keys(s.room).length;
    return `<h2 class="sec">Backroom staff <small>${n ? `${money(E.roomPay(s))} a match` : 'Nobody hired yet'}</small></h2><div class="rows">${Object.entries(D.ROLES).map(([r, R]) => { const h = s.room[r]; return `<button class="row" data-act="room" data-v="${r}"><span class="who2">${h ? pic(h) : `<span class="vacant">${icon('plus')}</span>`}</span><span class="mid"><div class="nm">${h ? esc(h.name) : R.name}</div><div class="sm wrap">${h ? R.name : R.text}</div></span>${h ? `<span class="duo"><span class="ab num">${num(h.skill)}</span>${pips(E.level(s, r))}</span>` : '<span class="price">Hire</span>'}</button>`; }).join('')}</div>`;
  }
  function roomSheet(role) {
    const s = S(), R = D.ROLES[role], h = s.room[role], list = s.hands.filter(x => x.role === role), [c, t] = LEVEL(E.level(s, role));
    sheet(`${h ? `<div class="card">${pic(h)}<div><h2>${esc(h.name)}</h2><p>${R.name}<br>Age ${h.age}</p></div><span class="skillno"><b>${num(h.skill)}</b>Skill</span></div><p class="note">${R.text}</p>
      <div style="margin-top:10px">${kv([['How they are doing', t, 'txt ' + c], ...does(role, h), ['Wage', `${money(h.pay)} a match`]])}</div>`
      : `<h2>${R.name}</h2><p>${R.text}</p>`}
      <h3 class="mini-h">Looking for ${h ? 'this job' : 'work'}</h3><div class="rows">${list.map(x => { const v = E.handLevel(s, x), d = x.skill - (h?.skill ?? 0); return `<button class="row" data-act="hand" data-v="${x.id}"><span class="who2">${pic(x)}</span><span class="mid"><div class="nm">${esc(x.name)}</div><div class="sm">Age ${x.age}${x.best ? `, best at ${x.best.toLowerCase()}` : ''}</div><div class="sm ${h ? d > 1 ? 'good' : d < -1 ? 'bad' : '' : LEVEL(v)[0]}">${h ? d > 1 ? 'Better than you have now' : d < -1 ? 'Worse than you have now' : 'About the same as now' : LEVEL(v)[1]}</div></span><span class="price">${money(x.pay)}</span><span class="ab num">${num(x.skill)}</span></button>`; }).join('') || '<div class="row note">Nobody just now. Try again after a few matches.</div>'}</div>
      <p class="note" style="margin-top:10px">Prices are wages for each match. The names change every ${D.CANDIDATES_EVERY} matches. The same person is worth less after a promotion.</p>
      ${h ? `<div class="stack"><button class="btn wide plain bad" data-act="drophand" data-v="${role}" ${s.cash < E.handPayoff(h) ? 'disabled' : ''}>Let ${esc(h.name)} go, ${money(E.handPayoff(h))}</button></div>` : ''}`, 'room');
  }
  function handSheet(id) {
    const s = S(), x = E.findHand(s, id); if (!x) return; const old = s.room[x.role], cost = E.hireCost(s, x), poor = s.cash < cost, now = does(x.role, old), next = does(x.role, x);
    const was = name => now.find(r => r[0] === name)?.[1], [c, t] = LEVEL(E.handLevel(s, x));
    sheet(`<div class="card">${pic(x)}<div><h2>${esc(x.name)}</h2><p>${D.ROLES[x.role].name}<br>Age ${x.age}</p></div><span class="skillno"><b>${num(x.skill)}</b>Skill</span></div><p class="note">${D.ROLES[x.role].text}</p>
      <div style="margin-top:10px">${kv([['For this division', t, 'txt ' + c], ...next.map(([a, v]) => [a, was(a) !== undefined && was(a) !== v && a !== 'Best at' ? `${was(a)} → ${v}` : v, 'txt'])])}</div>
      <h3 class="mini-h">What it costs</h3>${kv([['To sign them', money(E.handFee(x))], ...(old ? [[`To let ${esc(old.name)} go`, money(E.handPayoff(old))]] : []), ['Wage', `${money(x.pay)} a match${old ? `, ${money(old.pay)} now` : ''}`]])}
      <div class="stack stick"><button class="btn wide" data-act="hirehand" data-v="${x.id}" ${poor ? 'disabled' : ''}>Hire for ${money(cost)}</button>${poor ? `<p class="note">You need ${money(cost - Math.floor(s.cash))} more.</p>` : ''}<button class="btn wide plain" data-act="room" data-v="${x.role}">Back to the list</button></div>`, 'hand');
  }

  /* ---------- training ---------- */

  /** Where a drill has got to: the skill now and what has been gained since it started. */
  function progress(p) {
    const k = p.drill; if (!k) return null;
    if (E.isPos(k)) return { at: E.knows(p, k), from: 0, text: pc(E.knows(p, k)), up: 0 };
    const v = E.skill(p, k); return { at: v / 100, from: p.drillFrom / 100, text: num(v), up: num(v) - num(p.drillFrom) };
  }
  const track = (from, at) => `<i class="track"><i style="left:0;width:${from * 100}%"></i><i class="won" style="left:${from * 100}%;width:${Math.max(0, at - from) * 100}%"></i></i>`;
  const extraTag = p => S().focus.includes(p.id) ? '<em class="tag">Extra</em>' : '';
  function row(p) {
    const g = progress(p);
    return `<button class="row" data-act="drill" data-v="${p.id}"><span class="who2">${face(p, ui.kit())}<span class="pos">${p.pos}</span></span><span class="mid"><div class="nm">${esc(p.name)}${extraTag(p)}</div><div class="sm">${p.away ? 'Away on loan' : p.injured ? '<span class="bad">Injured, not training</span>' : drillName(p.drill)}</div>${g ? track(g.from, g.at) : ''}</span>${g ? `<span class="drillno"><b class="num">${g.text}</b>${g.up > 0 ? `<small class="good">+${g.up}</small>` : ''}</span>` : `<span class="drillno"><b class="num">${num(p.ability)}</b></span>`}</button>`;
  }
  function trainingPart() {
    const s = S(), a = s.room.assistant, team = E.drilled(E.pickXI(s)), all = [...s.squad].sort((x, y) => POS[x.pos] - POS[y.pos] || y.ability - x.ability), slots = E.extraSlots(s);
    const busy = all.filter(p => p.drill), rest = all.filter(p => !p.drill);
    return `<div class="facts"><div>Ground<b>${s.buildings.training ? `Level ${s.buildings.training}` : 'None'}</b></div><div>Coaches<b>${E.COACHES.filter(r => s.room[r]).length} of 3</b></div><div>Adds to team<b>+${((team.att + team.def) / 2).toFixed(1)}</b></div></div>
      <p class="hint">${icon('up')}<span>Tap a player to pick what they work on. Skills rise after every match you play.</span></p>
      ${a ? `<button class="btn wide plain" data-act="alldrills">${icon('check')}Let ${esc(a.name)} choose for everyone</button>` : `<button class="btn wide plain" data-act="room" data-v="assistant">${icon('people')}Hire an assistant to do this for you</button>`}
      ${busy.length ? `<h2 class="sec">Working on one thing</h2><div class="rows">${busy.map(row).join('')}</div>` : ''}
      ${rest.length ? `<h2 class="sec">A bit of everything</h2><div class="rows">${rest.map(row).join('')}</div>` : ''}
      <p class="note" style="margin-top:10px">Extra sessions: ${s.focus.length} of ${slots} ${slots === 1 ? 'place' : 'places'} taken. ${slots < 4 ? 'Every coach you hire adds a place. ' : ''}A better Training Ground speeds everything up. Nobody trains after a day off.</p>`;
  }
  const HELP = { att: 'For attack', def: 'For defence', legs: 'Tires less' };
  /** Roughly how many matches the next whole point, or the rest of a position, will take. */
  function wait(s, p, k) {
    const per = E.perMatch(s, p, k, true), need = E.isPos(k) ? 1 - E.knows(p, k) : 1; return Math.max(1, Math.round(need / per));
  }
  function drillSheet(id, still) {
    const s = S(), p = mine(id); if (!p) return; const y = still ? ui.sheetTop() : 0, pot = E.judge(s, p), tip = s.room.assistant && E.advise(s, p), on = s.focus.includes(p.id), full = !on && s.focus.length >= E.extraSlots(s), grows = p.ability < p.potential && pot;
    const pick = (k, title, sub, right, why) => `<button class="row drillpick" data-act="setdrill" data-id="${p.id}" data-v="${k || ''}" aria-pressed="${(p.drill || null) === k}" ${why ? 'disabled' : ''}><i class="dotpick"></i><span class="mid"><div class="nm">${title}${tip && tip.k === k ? '<em class="tag up">Suggested</em>' : ''}</div><div class="sm wrap">${why || sub}</div></span>${right}</button>`;
    const skills = E.drillsFor(p).filter(k => !E.isPos(k)), places = E.drillsFor(p).filter(E.isPos);
    sheet(`<div class="card">${face(p, ui.kit())}<div><h2>${esc(p.name)}</h2><p>Age ${p.age}, ability ${num(p.ability)}${pot ? `, could reach ${pot[0]}–${pot[1]}` : ''}</p></div></div>
      ${tip ? `<p class="hint" style="margin-top:0">${icon('eye')}<span><b>${esc(s.room.assistant.name)}:</b> ${tip.k ? `${E.isPos(tip.k) ? PLACE[tip.k] : tip.k}. ` : ''}${esc(tip.why)}</span></p>` : ''}
      <div class="rows">${pick(null, 'All-round', grows ? `Ability grows ${Math.round((D.ALL_ROUND - 1) * 100)}% faster` : 'Little to gain at their peak. Pick a skill instead', `<span class="drillno"><b class="num">${num(p.ability)}</b></span>`)}</div>
      <h3 class="mini-h">A skill</h3><div class="rows">${skills.map(k => { const g = E.gained(p, k); return pick(k, k, `${HELP[E.helps(p, k)]}. +1 in about ${games(wait(s, p, k))}`, `<span class="drillno"><b class="num">${num(E.skill(p, k))}</b>${g >= 1 ? `<small class="good">+${num(g)}</small>` : ''}</span>`, E.drillBlock(p, k)); }).join('')}</div>
      ${places.length ? `<h3 class="mini-h">A new position</h3><div class="rows">${places.map(k => pick(k, PLACE[k], `Ready in about ${games(wait(s, p, k))}`, `<span class="drillno"><b class="num">${pc(E.knows(p, k))}</b></span>`, E.drillBlock(p, k))).join('')}</div>` : ''}
      <button class="check" data-act="focus" data-v="${p.id}" aria-pressed="${on}" ${full ? 'disabled' : ''}><i></i><span>Extra sessions<small>${full ? `All ${plural(E.extraSlots(s), 'place')} taken. ${E.extraSlots(s) < 4 ? 'Another coach adds one.' : 'Take someone else out first.'}` : 'Skills and ability rise 60% faster.'}</small></span></button>
      <p class="note" style="margin-top:10px">Points gained in training stay for good, on top of their ability, up to ${D.LEARN_MOST} in each skill.</p>
      <div class="stack stick"><button class="btn wide" data-act="close">Done</button></div>`, 'drill');
    if (still) ui.hold(y);
  }
  /** Their skills, with the part won in training marked. */
  const skillBars = p => `<div class="report own">${Object.keys(D.SKILLS[p.pos]).map(k => { const v = E.skill(p, k), g = E.gained(p, k); return `<div class="skill"><span>${k}</span>${track((v - g) / 100, v / 100)}<b>${num(v)}</b></div>`; }).join('')}${p.learned ? '<p class="note"><s class="won"></s> Gained in training</p>' : ''}</div>`;
  const altText = p => ['DEF', 'MID', 'FWD'].filter(k => E.knows(p, k) >= 1).map(k => PLACE[k].toLowerCase()).join(' and ');
  /** Lines for the full-time screen. */
  function report(r, say) {
    r.drills.filter(d => d.learnt).forEach(d => say('swap', `<b>${esc(d.name)} can now play ${{ DEF: 'in defence', MID: 'in midfield', FWD: 'up front' }[d.k]} as well.</b>`, 'good'));
    r.drills.filter(d => d.full).forEach(d => say('star', `<b>${esc(d.name)} has got all they can from ${d.k.toLowerCase()} training.</b> Time to pick something else.`, 'good'));
    const up = r.drills.filter(d => !d.learnt && !d.full); if (up.length) say('up', `Training: ${up.slice(0, 5).map(d => `${esc(d.name)}, ${d.k.toLowerCase()} ${d.to}`).join('; ')}${up.length > 5 ? ` and ${up.length - 5} more` : ''}.`, 'good');
  }

  const act = {
    room: roomSheet, hand: handSheet, drill: v => drillSheet(v),
    hirehand: v => { const h = E.hireHand(S(), v); if (!h) return; refresh(); play.win(); badges(); roomSheet(h.role); toast(`${h.name} is your new ${D.ROLES[h.role].name.toLowerCase()}`); },
    drophand: v => { const h = E.dropHand(S(), v); if (!h) return; refresh(); play.groan(); roomSheet(v); toast(`${h.name} has gone`); },
    setdrill: (v, b) => { const p = mine(b.dataset.id); if (!E.setDrill(S(), p, v || null)) return; refresh(); play.tap(); drillSheet(p.id, true); },
    focus: v => { if (!E.toggleExtra(S(), v)) return; refresh(); play.tap(); drillSheet(v, true); },
    alldrills: () => { const n = E.adviseAll(S()); refresh(); play.tap(); toast(n ? `Training changed for ${plural(n, 'player')}` : 'They would not change a thing'); },
  };
  return { act, backroomPart, trainingPart, skillBars, drillName, altText, report };
}
