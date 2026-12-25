// The stadium screens. ui.js hands over its helpers and gets back the actions to wire up.
import * as D from './data.js';
import * as E from './engine.js';

export function stadiumScreens({ club, sheet, kv, money, short, dur, esc, pounds, num, done, start }) {
  const pc = v => `${+(v * 100).toFixed(1)}%`;
  const nextSite = S => D.SITES[S.site + 1];
  const timer = w => `<button class="btn wide" disabled>Ready in&nbsp;<span data-end="${w.end}">${dur(w.end - Date.now())}</span></button>`;

  /* ---------- the price slider ---------- */

  const word = r => r < 0.7 ? 'A giveaway' : r < 0.93 ? 'Cheap' : r <= 1.07 ? 'Fair' : r < 1.35 ? 'Dear' : 'A rip-off';
  function forecast(S, price) {
    const g = E.forecastGate(S, price), r = price / E.fairPrice(S), f = Math.round(g.fans);
    return `<div class="cap"><span>${word(r)}</span><b>${pounds(price)}</b></div>` + kv([
      ['Expected home crowd', `${num(g.crowd)} of ${num(g.cap)}`], ...(g.away ? [['Turned away', num(g.away), 'bad']] : []),
      ['Tickets and food on the day', money(g.tickets + g.bar)],
      ['Fans, each home match', Math.abs(g.fans) < 0.5 ? 'No change' : `${f > 0 ? '+' : '−'}${num(Math.abs(f))} from the price`, g.fans <= -0.5 ? 'bad' : g.fans >= 0.5 ? 'good' : '']]);
  }
  function priceBox(S) {
    const [lo, hi] = E.priceRange(S);
    return `<h3 class="mini-h">Ticket price</h3><p class="note">Fans think ${pounds(E.fairPrice(S))} is fair here. Cheap seats win new fans, dear ones lose them.</p>
      <div class="pricebox"><div id="forecast">${forecast(S, S.price)}</div>
      <div class="slide"><button data-act="nudge" data-v="-0.1" aria-label="Cheaper">−</button><input id="price" type="range" min="${lo}" max="${hi}" step="0.1" value="${S.price}" aria-label="Ticket price"><button data-act="nudge" data-v="0.1" aria-label="Dearer">+</button></div></div>
      <p class="note">The club keeps ${Math.round(E.keep(S) * 100)}p of every £1. The rest goes on police, stewards and the league, and bigger divisions take more.</p>`;
  }
  /** Moves the figures without redrawing the slider, so a drag is never interrupted. */
  function price(v) {
    const S = club(), p = E.setPrice(S, v);
    document.querySelector('#price').value = p; document.querySelector('#forecast').innerHTML = forecast(S, p);
  }
  document.addEventListener('input', e => { if (e.target.id === 'price') price(e.target.value); });
  document.addEventListener('change', e => { if (e.target.id === 'price') done(); });

  /* ---------- parts ---------- */

  const effect = (S, k, L) => ({
    away: () => ['Room for', num(D.PARTS.away.capacity[L])],
    roof: () => ['Fair ticket price', `+${pc(D.PARTS.roof.worth * L)}`],
    lights: () => ['Crowds', `+${pc(D.PARTS.lights.pull * L)}`],
    food: () => ['Spending by each fan', `+${pc(D.PARTS.food.spend * L)}`],
    boxes: () => ['Each home match', money(E.cheque(S) * D.PARTS.boxes.rent[L])],
  })[k]();
  function stadium() {
    const S = club(), n = nextSite(S), w = S.works, here = E.site(S);
    const rows = Object.entries(D.PARTS).map(([k, p]) => {
      const L = S.parts[k], why = E.partBlock(S, k), [a, b] = effect(S, k, L), at = w?.part === k;
      const right = at ? `<span data-end="${w.end}">${dur(w.end - Date.now())}</span>` : L >= here.parts ? 'Full' : short(E.partCost(k, L));
      return `<button class="row" data-act="part" data-v="${k}"><span class="mid"><div class="nm">${p.name}${L ? ` <em class="tag">Level ${L}</em>` : ''}</div><div class="sm">${L ? `${a} ${b}` : 'Not built yet'}</div></span><span class="price ${why && !at ? 'dim' : ''}">${right}</span></button>`;
    }).join('');
    sheet(`<h2>${esc(S.ground)}</h2><p>${here.name}, with room for ${num(E.capacity(S))}.${S.newness ? ` People are coming just to see the new place, for ${S.newness} more home ${S.newness === 1 ? 'match' : 'matches'}.` : ''}</p>
      ${priceBox(S)}
      <h3 class="mini-h">Parts of the ground</h3><p class="note">The ground staff do one job at a time. The building crews carry on as normal.</p><div class="rows">${rows}</div>
      ${n ? `<h3 class="mini-h">A new stadium</h3><div class="rows"><button class="row" data-act="move"><span class="mid"><div class="nm">${n.name}</div><div class="sm wrap">${w?.move ? 'The builders are on site' : S.stats.topTier < n.tier ? `Reach the ${D.TIERS[n.tier].name} first` : 'Bigger stands and room for better parts'}</div></span><span class="price ${E.moveBlock(S) && !w?.move ? 'dim' : ''}">${w?.move ? `<span data-end="${w.end}">${dur(w.end - Date.now())}</span>` : short(n.cost)}</span></button></div>` : ''}`, 'stadium');
  }
  function part(k) {
    const S = club(), p = D.PARTS[k], L = S.parts[k], why = E.partBlock(S, k), max = L >= D.PART_MAX, [a, now] = effect(S, k, L), next = max ? '' : effect(S, k, L + 1)[1];
    const loud = k === 'roof' ? [['Extra strength at home', `${L ? `+${D.PARTS.roof.noise * L}` : ''}${L && !max ? ' → ' : ''}${max ? '' : `+${D.PARTS.roof.noise * (L + 1)}`}`]] : [];
    sheet(`<h2>${p.name}${L ? `, level ${L}` : ''}</h2><p>${p.blurb}</p>${kv([[a, `${L ? now : ''}${L && !max ? ' → ' : ''}${next}`], ...loud, ['Club balance', money(S.cash)]])}
      <div class="stack">${S.works?.part === k ? timer(S.works) : max ? '<button class="btn wide" disabled>Fully upgraded</button>' : `<button class="btn wide" data-act="startpart" data-v="${k}" ${why ? 'disabled' : ''}>${L ? 'Upgrade' : 'Build'} for ${money(E.partCost(k, L))}, takes ${dur(E.partTime(S, k))}</button>${why ? `<p class="note">${why}.</p>` : ''}`}
      <button class="btn wide plain" data-act="stadium">Back to the stadium</button></div>`, 'part:' + k);
  }

  /* ---------- moving ---------- */

  let style = 'bowl', name = null;
  function move() {
    const S = club(), n = nextSite(S), here = E.site(S); if (!n) return stadium();
    if (S.works?.move) return sheet(`<h2>${esc(S.works.name)}</h2><p>${D.STYLES[S.works.style].name}. You play on at ${esc(S.ground)} until it is ready.</p><div class="stack">${timer(S.works)}<button class="btn wide plain" data-act="stadium">Back to the stadium</button></div>`, 'move');
    const why = E.moveBlock(S), after = { ...S, site: S.site + 1, style };
    sheet(`<h2>${n.name}</h2><p>Every building and part you own moves with you.</p>
      ${kv([['Room for', `${num(E.capacity(S))} → ${num(E.capacity(after))}`], ['Fair ticket price', `${pounds(E.fairPrice(S))} → ${pounds(E.fairPrice(after))}`], ['Most fans you can have', `${num(E.fanCeiling(S))} → ${num(E.fanCeiling(after))}`], ['Parts can reach', `level ${here.parts} → ${n.parts}`], [`First ${D.NEW_GROUND_MATCHES} home matches`, 'Crowds +15%', 'good']])}
      <h3 class="mini-h">What kind of ground?</h3><div class="rows">${Object.entries(D.STYLES).map(([k, x]) => `<button class="check inrow" data-act="style" data-v="${k}" aria-pressed="${style === k}"><i></i><span>${x.name}<small>${x.text}</small></span></button>`).join('')}</div>
      <h3 class="mini-h">Name</h3><input id="site-name" class="field-in" maxlength="24" autocomplete="off" value="${esc(name ?? S.ground)}" aria-label="Stadium name">
      <div class="stack"><button class="btn wide" data-act="startmove" ${why ? 'disabled' : ''}>Build it for ${money(n.cost)}, takes ${dur(n.time)}</button>${why ? `<p class="note">${why}.</p>` : ''}<button class="btn wide plain" data-act="stadium">Back to the stadium</button></div>`, 'move');
  }
  return {
    stadium, part, move,
    nudge: v => { price(club().price + +v); done(); },
    style: v => { name = document.querySelector('#site-name').value; style = v; const y = document.querySelector('.sheet').scrollTop; move(); document.querySelector('.veil').classList.add('still'); document.querySelector('.sheet').scrollTop = y; },
    startpart: v => { if (E.startPart(club(), v, Date.now())) { start(`Work has started on the ${D.PARTS[v].name}`); stadium(); } },
    startmove: () => { name = document.querySelector('#site-name').value; if (E.startMove(club(), { style, name }, Date.now())) { name = null; start('Work has started on the new stadium'); move(); } },
  };
}
