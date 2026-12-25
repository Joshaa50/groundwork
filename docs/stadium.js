// The stadium: what a ticket costs, the smaller parts of the ground, and moving to a new one.
// engine.js re-exports all of this, so the rest of the game reaches it as E.something.
import * as D from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const tenth = v => Math.max(0.5, Math.round(v * 10) / 10);   // prices move in 10p steps

export function upgradeStadium(s) {
  s.parts ??= {}; for (const k of Object.keys(D.PARTS)) s.parts[k] ??= 0;
  s.site ??= 0; s.style ??= null; s.works ??= null; s.newness ??= 0;
  s.price ??= tenth(fairPrice(s)); s.priceSet ??= false;
}

export const site = s => D.SITES[s.site];
/** What the terrace or the main stand holds at a given level, at the ground you are in now. */
export const roomIn = (s, k, level = s.buildings[k]) => Math.round(D.BUILDINGS[k].capacity[level] * site(s).size * (s.style === 'bowl' ? 1.1 : 1));
export const seats = s => roomIn(s, 'stand');
export const capacity = s => roomIn(s, 'terrace') + seats(s) + D.PARTS.away.capacity[s.parts.away];

/* ---------- tickets ---------- */

/** The club's share of what fans spend on the day. Bigger divisions take a bigger cut. */
export const keep = s => D.MATCH_MONEY * D.TIERS[s.tier].keep;
/** What fans think a ticket is worth: the division, how good the ground is, and nothing you do to the price. */
export const fairPrice = s => tenth(D.TIERS[s.tier].ticket * site(s).worth * (1 + D.PARTS.roof.worth * s.parts.roof));
export const priceRatio = s => s.price / fairPrice(s);
/** How many turn up compared with a fair price. A smooth curve: no price is a cliff edge. */
export const turnout = r => Math.exp(-0.9 * (r - 1) - 0.45 * (r - 1) * Math.abs(r - 1));
/** What one home match at this price does to the size of the fan base, as a share of it. */
export const priceMood = r => clamp((1 - r) * 0.012, -0.018, 0.006);
export const priceRange = s => [tenth(fairPrice(s) * 0.4), tenth(fairPrice(s) * 2)];
export function setPrice(s, v) {
  const [lo, hi] = priceRange(s);
  s.price = clamp(tenth(+v || 0), lo, hi); s.priceSet = true; return s.price;
}
/** Runs `change`, then moves the price so it is as dear or as cheap for the fans as it was before. */
export function keepPriceInStep(s, change) { const r = priceRatio(s); change(); s.price = tenth(fairPrice(s) * r); }

/* ---------- parts of the ground ---------- */

export const partCost = (k, level) => Math.round(D.PARTS[k].base * Math.pow(D.PART_GROWTH, level) / 10) * 10;
export const partMatches = (s, k) => Math.ceil(D.BUILD_MATCHES[s.parts[k] + 1] / 2);
const need = (s, cost) => s.cash < cost ? `You need £${(cost - Math.floor(s.cash)).toLocaleString('en-GB')} more` : null;
export function partBlock(s, k) {
  const L = s.parts[k];
  if (s.works?.part === k) return 'Work is under way';
  if (L >= D.PART_MAX) return 'Fully upgraded';
  if (L >= site(s).parts) return `This ground has no room for more. ${D.SITES[s.site + 1].name} takes it to level ${D.SITES[s.site + 1].parts}`;
  if (s.works) return 'The ground staff are busy';
  return need(s, partCost(k, L));
}
export function startPart(s, k) {
  if (partBlock(s, k)) return false;
  const left = partMatches(s, k);
  s.cash -= partCost(k, s.parts[k]); s.works = { part: k, left, of: left }; s.stats.works++;
  return true;
}

/* ---------- a new home ---------- */

export function moveBlock(s) {
  const n = D.SITES[s.site + 1];
  if (!n) return 'There is nowhere bigger';
  if (s.works?.move) return 'The new ground is going up';
  if (s.stats.topTier < n.tier) return `Reach the ${D.TIERS[n.tier].name} first`;
  if (s.works) return 'The ground staff are busy';
  return need(s, n.cost);
}
/** The club plays on at the old ground until the new one is ready. */
export function startMove(s, { style, name }) {
  if (moveBlock(s) || !D.STYLES[style]) return false;
  const n = D.SITES[s.site + 1];
  s.cash -= n.cost; s.works = { move: true, style, name: String(name || '').trim().slice(0, 24) || s.ground, left: n.matches, of: n.matches }; s.stats.works++;
  return true;
}
/** One match nearer to finishing whatever the ground staff are doing. Returns what it was if that was the last one, or null. */
export function workOn(s) {
  const w = s.works; if (!w || --w.left > 0) return null;
  s.works = null;
  if (w.part) { keepPriceInStep(s, () => s.parts[w.part]++); return 'part:' + w.part; }
  keepPriceInStep(s, () => { s.site++; s.style = w.style; s.ground = w.name; s.newness = D.NEW_GROUND_MATCHES; });
  return 'site';
}
export const partUpkeep = s => Object.keys(D.PARTS).reduce((t, k) => t + (s.parts[k] ? D.PARTS[k].base * 0.003 * Math.pow(2.1, s.parts[k]) : 0), 0);
/** Strength the stands themselves add at home. */
export const noise = s => s.parts.roof * D.PARTS.roof.noise + (s.style === 'tight' ? 1.5 : 0);
/** Extra people drawn by the ground itself. */
export const pullOfGround = s => s.parts.lights * D.PARTS.lights.pull + (s.newness > 0 ? 0.15 : 0);
export const fanCeiling = s => D.TIERS[s.tier].fanCap * site(s).fans;
