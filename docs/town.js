// The town: your businesses, your home and your car, drawn in the same style as the ground.
import * as D from './data.js';
import { P, pt, poly, box, gable, shade, shadow, tree, plot, windowsL, windowsR, traffic, nightfall, miniGround } from './scene.js';
import { townLand, lamps } from './land.js';

let kept = {};

export const TOWN = {
  van: [6, 5.3, 8, 46, 40], taxi: [11.4, 5.3, 8, 46, 40], gym: [6, 9.3, 12, 46, 40], brewery: [11.4, 9.3, 12, 46, 40],
  builder: [6, 13.3, 8, 46, 40], hotel: [11.4, 13.3, 12, 46, 44], home: [11.9, 17.2, 8, 52, 34],
};
export const townSpot = k => { const [x, y, z] = TOWN[k]; return P(x, y, z); };

/** A little car nose-first along y. `at` null draws it round the origin so it can be animated. */
export function car(x, y, c, scale = 1) {
  const l = 0.95 * scale, w = 0.5 * scale;
  return shadow(x, y, x + w, y + l, 0.1) + box(x, y, x + w, y + l, 2, 6, c) + box(x + .06, y + l * .25, x + w - .06, y + l * .78, 6, 10, '#cfe3ee') + poly([[x + .06, y + l * .25, 10], [x + w - .06, y + l * .25, 10], [x + w - .06, y + l * .78, 10], [x + .06, y + l * .78, 10]], c);
}
const cyl = (x, y, r, h, c) => { const [a, b] = P(x, y), ry = r * 0.62; return `<path d="M${a - r} ${b - h}v${h}a${r} ${ry} 0 0 0 ${2 * r} 0v${-h}z" fill="${shade(c, -.15)}"/><ellipse cx="${a}" cy="${b - h}" rx="${r}" ry="${ry}" fill="${shade(c, .2)}"/>`; };
const sign = (x, y, z, text, bg, ink = '#fff') => { const [a, b] = P(x, y, z), w = text.length * 5.6 + 8; return `<g transform="translate(${a} ${b})"><rect x="${-w / 2}" y="-7" width="${w}" height="12" rx="2" fill="${bg}"/><text y="2.6" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="9.5" fill="${ink}">${text}</text></g>`; };
const smoke = (x, y, z) => { const [a, b] = P(x, y, z); return [0, 1, 2].map(i => `<circle class="puff" style="animation-delay:${-i * 1.2}s" cx="${a}" cy="${b}" r="4" fill="#fff"/>`).join(''); };

const DRAW = {
  van(L) {
    let o = poly([[4.8, 4.2], [7.4, 4.2], [7.4, 6.5], [4.8, 6.5]], '#b7ab8c');
    const one = (x, y, c) => shadow(x, y, x + .8, y + 1.5, .15) + box(x, y, x + .8, y + 1.5, 3, 20, c) + windowsR(y + .1, y + 1.4, x + .8, 9, 7, 1) + poly([[x + .8, y + .3, 18], [x + .8, y + 1.2, 18], [x + 1.2, y + 1.2, 14], [x + 1.2, y + .3, 14]], '#d8372c');
    o += one(5.4, 4.6, '#f3efe2'); if (L >= 4) o += one(6.3, 4.4, '#f0b429'); if (L >= 7) o += box(5, 4.3, 5.9, 5.2, 0, 26, '#c9674a') + sign(5.5, 5.2, 34, 'GRILL', '#d8372c');
    for (let i = 0; i < Math.min(5, 1 + L); i++) { const [a, b] = P(6.9, 4.7 + i * .33); o += person(a, b, i); }
    return o;
  },
  taxi(L) {
    const h = 13 + L * 1.3;
    let o = poly([[10.2, 4.2], [13, 4.2], [13, 6.6], [10.2, 6.6]], '#8f9498') + shadow(10.4, 4.3, 12.2, 5.3) + box(10.4, 4.3, 12.2 , 5.3, 0, h, '#e6e2d6') + windowsL(10.4, 12.2, 5.3, 3, 7, 3) + sign(11.3, 5.3, h + 3, 'TAXIS', '#f2b705', '#1a1a1a');
    for (let i = 0; i < Math.min(4, 1 + Math.floor(L / 2)); i++) o += car(10.35 + i * .66, 5.55, '#f2b705', .9);
    return o;
  },
  gym(L) {
    const h = 18 + L * 2.2;
    return shadow(4.8, 8.2, 7.2, 10.4) + box(4.8, 8.2, 7.2, 10.4, 0, h, '#3f4a57') + windowsR(8.3, 10.3, 7.2, 3, 10, 4) + (L >= 4 ? windowsR(8.3, 10.3, 7.2, 19, 7, 4) : '') + windowsL(4.9, 7.1, 10.4, 3, 10, 3) + sign(7.2, 9.3, h + 2, 'GYM', '#e4483b') + (L >= 6 ? box(5.2, 8.6, 6.4, 9.8, h, h + 8, '#55606d') : '');
  },
  brewery(L) {
    const h = 17 + L * 1.2;
    let o = shadow(10.2, 8.2, 12.3, 10.2) + box(10.2, 8.2, 12.3, 9.9, 0, h, '#a4553c') + windowsL(10.2, 12.3, 9.9, 4, 8, 4) + gable(10.1, 8.1, 12.4, 10, h, 9, '#59483f', '#a4553c');
    const [a, b] = P(12, 8.5, h + 4); o += `<rect x="${a - 4}" y="${b - 26}" width="8" height="28" fill="#8a4430"/><rect x="${a - 5}" y="${b - 29}" width="10" height="4" fill="#6b3324"/>` + smoke(12, 8.5, h + 34);
    for (let i = 0; i < Math.min(4, 1 + Math.floor(L / 2)); i++) o += cyl(10.55 + i * .62, 10.5, 7, 20 + L, '#c4ccd0');
    return o;
  },
  builder(L) {
    let o = poly([[4.8, 12.1], [7.4, 12.1], [7.4, 14.6], [4.8, 14.6]], '#c2a878') + shadow(4.9, 12.2, 6.3, 13.2) + box(4.9, 12.2, 6.3, 13.2, 0, 13 + L, '#e08a2b') + windowsL(4.9, 6.3, 13.2, 3, 6, 2);
    const [a, b] = P(6.9, 12.5), H = 46 + L * 4;
    o += `<g stroke="#e8b23a" stroke-width="2.4" fill="none"><path d="M${a} ${b}V${b - H}M${a - 34} ${b - H + 4}L${a + 14} ${b - H}"/><path d="M${a} ${b - H - 9}L${a - 32} ${b - H + 4}M${a} ${b - H - 9}L${a + 13} ${b - H}" stroke-width="1"/><path class="hook" d="M${a - 26} ${b - H + 3}v22" stroke="#555" stroke-width="1.2"/></g><rect x="${a + 7}" y="${b - H}" width="8" height="7" fill="#777"/>`;
    for (let i = 0; i < Math.min(4, 1 + Math.floor(L / 2)); i++) { const [c, d] = P(5.3 + i * .55, 14.1); o += `<path d="M${c - 8} ${d}q8 -15 16 0z" fill="${i % 2 ? '#9c9c94' : '#d6b36c'}"/>`; }
    return o;
  },
  hotel(L) {
    const f = 2 + L, h = f * 9 + 4;
    let o = shadow(10.3, 12.2, 12.6, 14.3) + box(10.3, 12.2, 12.6, 14.2, 0, h, '#e9e1cf');
    for (let i = 0; i < f; i++) o += windowsL(10.3, 12.6, 14.2, 4 + i * 9, 5, 5) + windowsR(12.2, 14.2, 12.6, 4 + i * 9, 5, 4);
    return o + box(10.25, 12.15, 12.65, 14.25, h, h + 3, '#8c6d3f') + sign(11.4, 14.2, h + 9, 'HOTEL', '#5b2a4e') + poly([[11, 14.2, 8], [12, 14.2, 8], [12, 14.6, 5], [11, 14.6, 5]], '#5b2a4e');
  },
};
export function person(a, b, i, kit) {
  const c = kit ? [kit.main, kit.trim, kit.main][i % 3] : ['#c0392b', '#2d6da3', '#e0b040', '#3d8f5a', '#7a4f9a'][i % 5];
  return `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)})"><ellipse rx="3" ry="1.4" fill="#12301c" opacity=".3"/><rect x="-2" y="-7" width="4" height="6.500" rx="1.6" fill="${c}"/><circle cy="-8.600" r="2" fill="${['#f0c9a4', '#8d5b3c', '#d9a57c'][i % 3]}"/></g>`;
}
function home(n) {
  const x = 10.8, y = 16;
  if (n === 0) return shadow(x, y, x + 1.3, y + 1.3) + box(x, y, x + 1.3, y + 1.3, 0, 30, '#b98a66') + windowsL(x, x + 1.3, y + 1.3, 4, 8, 1, '#ffd97a') + windowsL(x, x + 1.3, y + 1.3, 19, 6, 2) + sign(x + .65, y + 1.3, 15, 'CHIPS', '#2d6da3');
  const w = [0, 1.4, 1.8, 2.4, 2.7, 3][n], d = [0, 1.4, 1.5, 1.6, 1.8, 2][n], h = [0, 20, 20, 22, 30, 36][n], c = ['', '#a9573f', '#d9c7a3', '#e8e2d2', '#c9b18a', '#efe8d8'][n], roof = ['', '#4a5560', '#8c4a35', '#5a4a3c', '#4a5560', '#37474f'][n];
  let o = (n >= 3 ? poly([[x - .4, y - .4], [x + 3.4, y - .4], [x + 3.4, y + 3], [x - .4, y + 3]], '#7fb85a') : '') + shadow(x, y, x + w, y + d) + box(x, y, x + w, y + d, 0, h, c)
    + windowsL(x, x + w, y + d, 4, 6, n + 1) + windowsL(x, x + w, y + d, h - 9, 6, n + 1) + windowsR(y, y + d, x + w, h - 9, 6, 2) + gable(x - .1, y - .1, x + w + .1, y + d + .1, h, 9 + n, roof, c);
  if (n >= 4) o += box(x + w / 2 - .3, y + d, x + w / 2 + .3, y + d + .25, 0, h - 4, '#f4efe2');
  if (n >= 5) { const [a, b] = P(x + .4, y + 2.6); o += `<ellipse cx="${a}" cy="${b}" rx="19" ry="8" fill="#5cc3e0" stroke="#fff" stroke-width="1.5"/>`; }
  return o;
}
function ride(n) {
  if (n < 5) return car(14.2, 16.3, D.CARS[n].c, n === 0 ? .95 : 1.1);
  const [a, b] = P(14.7, 16.9);
  return `<ellipse cx="${a}" cy="${b}" rx="24" ry="12" fill="#777d80"/><text x="${a}" y="${b + 4}" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="13" fill="#fff">H</text><g transform="translate(${a} ${b - 12})"><path d="M8 -2h20v3H8z" fill="#1f4fb5"/><path d="M26 -8h4v9h-4z" fill="#1f4fb5"/><ellipse rx="14" ry="8" fill="#1f4fb5"/><path d="M-13 -1a13 7 0 0 1 11 -6v6z" fill="#cfe7f2"/><ellipse class="rotor" cy="-10" rx="26" ry="3" fill="#333" opacity=".35"/><path d="M-10 9h22" stroke="#333" stroke-width="1.6"/></g>`;
}

export function drawTown(s, dark, kit) {
  const { land } = D.TIERS[s.tier]; if (kept.size !== land) kept = { size: land, ...townLand(land) };
  const road = poly([[8, -16], [9.5, -16], [9.5, 40], [8, 40]], '#5d6468') + poly([[7.6, -16], [8, -16], [8, 40], [7.6, 40]], '#c9c4b6') + poly([[9.5, -16], [9.9, -16], [9.9, 40], [9.5, 40]], '#c9c4b6')
    + Array.from({ length: 36 }, (_, i) => poly([[8.7, -15 + i * 1.5], [8.8, -15 + i * 1.5], [8.8, -14.2 + i * 1.5], [8.7, -14.2 + i * 1.5]], '#fff')).join('');
  const biz = k => s.biz[k] ? DRAW[k](Math.min(10, s.biz[k])) : plot(...{ van: [4.8, 4.2, 7.3, 6.5], taxi: [10.2, 4.2, 12.8, 6.5], gym: [4.8, 8.2, 7.3, 10.5], brewery: [10.2, 8.2, 12.8, 10.5], builder: [4.8, 12.2, 7.3, 14.5], hotel: [10.2, 12.2, 12.8, 14.5] }[k]);
  const glows = [...Object.keys(D.BUSINESSES).filter(k => s.biz[k]), 'home'].map(k => [...townSpot(k), 46]); glows.push([366, -78, 80], ...lamps('town'));
  const [la, lb] = P(5.6, 17.4);
  return `<svg class="scene" viewBox="0 0 424 496" aria-hidden="true">${kept.back}${road}${miniGround(s, kit, 366, -78, .42)}${tree(4.5, 2.6)}${tree(6.4, 2.4, .9)}${tree(11, 2.2, 1.1)}${tree(13.4, 3)}
    ${biz('van')}${traffic([[8.15, -14], [8.15, 36]], '#b8232f', 22)}${biz('taxi')}${biz('gym')}${tree(13.6, 7.4, .9)}${biz('brewery')}${biz('builder')}${traffic([[9, 36], [9, -14]], '#2d6da3', 27)}${biz('hotel')}
    <ellipse cx="${la}" cy="${lb}" rx="34" ry="15" fill="#5fb4d2"/><ellipse cx="${la - 5}" cy="${lb - 3}" rx="16" ry="5" fill="#fff" opacity=".3"/>${tree(4.9, 16)}${tree(6.9, 18.2, .9)}
    ${home(s.home)}${ride(s.car)}${kept.front}${dark ? nightfall(glows) : ''}</svg>`;
}
