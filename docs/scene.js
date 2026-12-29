// Draws the ground as an isometric SVG from building levels. Pure: state in, markup out.
import { capacity } from './engine.js';
import { TIERS } from './data.js';
import { groundLand, lamps } from './land.js';

const U = 17.5, V = 13, OX = 212, OY = 6;                 // tile size and origin
export const P = (x, y, z = 0) => [OX + (x - y) * U, OY + (x + y) * V - z];
export const pt = (...a) => P(...a).map(n => n.toFixed(1)).join(',');
export const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(p => pt(...p)).join(' ')}" fill="${fill}" ${extra}/>`;

export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
/** A box: top, left-facing side (y1) and right-facing side (x1). */
export function box(x0, y0, x1, y1, z0, z1, c, top = 0.12) {
  return poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], shade(c, -0.12))
    + poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], shade(c, -0.3))
    + poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], shade(c, top));
}
/** Pitched roof with its ridge running along y. */
export function gable(x0, y0, x1, y1, z, h, c, wall) {
  const m = (x0 + x1) / 2;
  return poly([[x0, y0, z], [m, y0, z + h], [m, y1, z + h], [x0, y1, z]], shade(c, 0.12))
    + poly([[x0, y1, z], [x1, y1, z], [m, y1, z + h]], shade(wall, -0.12))
    + poly([[x1, y0, z], [m, y0, z + h], [m, y1, z + h], [x1, y1, z]], shade(c, -0.18));
}
export const windowsL = (x0, x1, y, z, h, n, c = '#ffe9a8') => Array.from({ length: n }, (_, i) => {
  const w = (x1 - x0) / (n * 2 + 1), a = x0 + w * (1 + i * 2);
  return poly([[a, y, z], [a + w, y, z], [a + w, y, z + h], [a, y, z + h]], c);
}).join('');
export const windowsR = (y0, y1, x, z, h, n, c = '#ffe9a8') => Array.from({ length: n }, (_, i) => {
  const w = (y1 - y0) / (n * 2 + 1), a = y0 + w * (1 + i * 2);
  return poly([[x, a, z], [x, a + w, z], [x, a + w, z + h], [x, a, z + h]], shade(c === '#ffe9a8' ? '#ffe9a8' : '#ffffff', -0.1));
}).join('');
export const shadow = (x0, y0, x1, y1, d = 0.5) => poly([[x0 + d, y0], [x1 + d, y0], [x1 + d, y1 + d * .6], [x0 + d, y1 + d * .6]], '#12301c', 'opacity=".22"');

/** Something that drives along a path for ever. Timed off the clock, so redrawing the scene never makes it jump. */
export function traffic(pts, colour, secs) {
  const [a, b] = pts.map(p => P(...p)), dx = b[0] - a[0], dy = b[1] - a[1], begin = -((Date.now() / 1000) % secs), o = P(0, 0);
  const x = 0.25, body = `<g transform="translate(${-o[0]} ${-o[1]})">${shadow(-x, -.5, x, .5, .1)}${box(-x, -.5, x, .5, 2, 6, colour)}${box(-x + .05, -.25, x - .05, .25, 6, 10, '#cfe3ee')}</g>`;
  return `<g class="moving">${body}<animateMotion dur="${secs}s" begin="${begin.toFixed(2)}s" repeatCount="indefinite" path="M${a[0]} ${a[1]}l${dx} ${dy}"/></g>`;
}
function walkers(kit) {
  return [[[11.95, 3], [11.95, 16], 34], [[11.95, 16], [11.95, 3], 41], [[5.2, 15.1], [12, 15.1], 27]].map(([f, t, secs], i) => {
    const a = P(...f), b = P(...t), begin = -((Date.now() / 1000 + i * 9) % secs);
    return `<g class="moving"><g>${[0, 1].slice(0, 1 + i % 2).map(j => `<g transform="translate(${j * 7} ${j * 2})"><ellipse rx="3" ry="1.400" fill="#12301c" opacity=".3"/><rect x="-2" y="-7" width="4" height="6.500" rx="1.600" fill="${j ? kit.trim : kit.main}"/><circle cy="-8.600" r="2" fill="${['#f0c9a4', '#8d5b3c'][(i + j) % 2]}"/></g>`).join('')}</g><animateMotion dur="${secs}s" begin="${begin.toFixed(2)}s" repeatCount="indefinite" path="M${a[0]} ${a[1]}L${b[0]} ${b[1]}"/></g>`;
  }).join('');
}
/** The railway halt sits behind the main stand, so it is drawn before everything else. */
const station = s => !s.extras?.station ? '' : poly([[-1.8, -.5], [-.6, -.5], [-.6, 20], [-1.8, 20]], '#8d8578') + [-1.5, -.95].map(x => poly([[x, -.5], [x + .1, -.5], [x + .1, 20], [x, 20]], '#d5dadd')).join('')
  + traffic([[-1.2, 0], [-1.2, 19]], '#1f4fb5', 11) + box(-.4, .6, .6, 4.4, 0, 5, '#c9c4b6') + box(-.2, 1.4, .5, 3.6, 5, 19, '#b9674a') + windowsR(1.5, 3.5, .5, 8, 6, 3) + gable(-.3, 1.3, .6, 3.7, 19, 7, '#4a5560', '#b9674a');
/** Night is a blue wash with pools of light put back on top. */
export function nightfall(glows) {
  return `<defs><radialGradient id="lamp"><stop offset="0" stop-color="#ffdf8a" stop-opacity=".62"/><stop offset="1" stop-color="#ffd870" stop-opacity="0"/></radialGradient></defs><rect class="dusk" x="-700" y="-700" width="1900" height="2000" fill="#8c9cd6"/>${glows.map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .68}" fill="url(#lamp)"/>`).join('')}`;
}
/** The whole ground at a glance, for the view from town. */
export function miniGround(s, kit, x, y, scale) {
  seed = 7;
  const B = s.buildings, [fb, ff] = floodlights(B.pitch), p = pitch(B.pitch, kit), [cx, cy] = P(8, 9.5);
  return `<g transform="translate(${x} ${y}) scale(${scale}) translate(${-cx} ${-cy})">${poly([[1.5, 1.8], [12, 1.8], [12, 15], [1.5, 15]], '#7cb056')}${terrace(B.terrace, kit, .5)}${fb}${p.ground}${mainStand(B.stand, kit, .5)}${p.front}${ff}</g>`;
}
export const isNight = (h = new Date().getHours()) => h >= 18 || h < 7;

function extras(s, kit) {
  const X = s.extras || {}, front = [];
  if (X.flags) for (let i = 0; i < 5; i++) { const [a, b] = P(11.35, 5.4 + i * 2); front.push(`<path d="M${a} ${b}v-21" stroke="#eee" stroke-width="1.300"/><path class="wave" d="M${a} ${b - 21}l11 3-11 4z" fill="${i % 2 ? kit.trim : kit.main}" stroke="${kit.main}" stroke-width=".6"/>`); }
  if (X.board) { const [a, b] = P(4.3, 15.1); front.push(`<path d="M${a - 9} ${b}v-24M${a + 9} ${b}v-24" stroke="#59636b" stroke-width="2.400"/><rect x="${a - 19}" y="${b - 44}" width="38" height="22" rx="2" fill="#15191c" stroke="#59636b"/><text x="${a}" y="${b - 29}" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="13" fill="#ffcf3f">${s.form.at(-1) === 'W' ? 'WIN!' : s.name.slice(0, 5).toUpperCase().replace(/[<>&"]/g, '')}</text>`); }
  if (X.gates) { const [a, b] = P(11.95, 16.3); front.push(`<g stroke="#222a2e" stroke-width="2" fill="none"><path d="M${a - 15} ${b}v-20M${a + 15} ${b}v-20M${a - 15} ${b - 18}q15 -13 30 0M${a - 8} ${b}v-21M${a} ${b}v-24M${a + 8} ${b}v-21"/></g><circle cx="${a}" cy="${b - 27}" r="4" fill="${kit.main}" stroke="#f2c744" stroke-width="1.500"/>`); }
  if (X.statue) { const [a, b] = P(14.7, 9); front.push(`<path d="M${a - 7} ${b}v-9h14v9z" fill="#c9c9c2"/><path d="M${a - 3} ${b - 9}l1-10-4-6 2-1 4 4 5-5 1 2-3 7 2 9z" fill="#8d6a35"/><circle cx="${a + .5}" cy="${b - 27}" r="3.200" fill="#8d6a35"/>`); }
  if (X.mascot) { const [a, b] = P(10.6, 14.8); front.push(`<g class="hop"><ellipse cx="${a}" cy="${b - 7}" rx="6" ry="7" fill="${kit.main}"/><circle cx="${a}" cy="${b - 17}" r="6.500" fill="#d9964a"/><circle cx="${a - 5}" cy="${b - 22}" r="2.500" fill="#d9964a"/><circle cx="${a + 5}" cy="${b - 22}" r="2.500" fill="#d9964a"/><circle cx="${a - 2}" cy="${b - 18}" r="1"/><circle cx="${a + 2.500}" cy="${b - 18}" r="1"/></g>`); }
  if (X.lab) front.push(shadow(10.2, 17.6, 12.5, 19.3) + box(10.2, 17.6, 12.5, 19.3, 0, 24, '#f4f7f8') + [3, 14].map(z => windowsL(10.3, 12.4, 19.3, z, 7, 4, '#cfe7f2') + windowsR(17.7, 19.2, 12.5, z, 7, 3, '#cfe7f2')).join('') + box(10.2, 17.6, 12.5, 19.3, 24, 27, kit.main));
  if (X.museum) front.push(shadow(13.3, 17.9, 15.6, 19.4) + box(13.3, 17.9, 15.6, 19.4, 0, 17, '#e9e1cf') + windowsL(13.4, 15.5, 19.4, 0, 13, 5, '#8c6d3f') + gable(13.2, 17.8, 15.7, 19.5, 17, 9, '#8c6d3f', '#e9e1cf'));
  return front.join('');
}

let seed = 1;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function crowd(rows, density, kit) {
  const tones = [kit.main, kit.main, kit.trim, '#2c3440', '#5b6470', '#d9d3c3'];
  return rows.map(([a, b, n]) => Array.from({ length: n }, (_, i) => {
    if (rand() > density) return '';
    const t = (i + 0.5) / n, [x, y] = P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2]);
    return `<circle cx="${x.toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="1.9" fill="${tones[Math.floor(rand() * tones.length)]}"/>`;
  }).join('')).join('');
}
export const tree = (x, y, s = 1) => { const [a, b] = P(x, y); return `<ellipse cx="${a + 4}" cy="${b + 1}" rx="${9 * s}" ry="${4 * s}" fill="#12301c" opacity=".22"/><rect x="${a - 1.3}" y="${b - 9 * s}" width="2.6" height="${9 * s}" fill="#5c4632"/><circle cx="${a}" cy="${b - 15 * s}" r="${8.5 * s}" fill="#2f6b3a"/><circle cx="${a - 2.5 * s}" cy="${b - 18 * s}" r="${5 * s}" fill="#458a4b"/>`; };

function pitch(L, kit) {
  const x0 = 5, y0 = 5, x1 = 11, y1 = 14, mud = Math.max(0, 5 - L);
  const g1 = ['#6f8f45', '#6f8f45', '#66953f', '#5b9a3c', '#4f9d3b', '#469f3c', '#3da03e', '#36a141', '#2fa244', '#2aa445', '#25a648'][L];
  let o = poly([[x0 - .45, y0 - .45], [x1 + .45, y0 - .45], [x1 + .45, y1 + .45], [x0 - .45, y1 + .45]], shade(g1, -0.1));
  for (let i = 0; i < 9; i++) o += poly([[x0, y0 + i], [x1, y0 + i], [x1, y0 + i + 1], [x0, y0 + i + 1]], i % 2 ? g1 : shade(g1, L > 2 ? 0.1 : 0.04));
  // Mud where the wear is worst: goalmouths, then the middle.
  const spots = [[8, 13.2, 26, 9], [8, 5.9, 24, 8], [8, 9.5, 30, 12], [6.3, 11, 15, 6], [9.8, 8, 14, 6]].slice(0, mud);
  spots.forEach(([x, y, rx, ry]) => { const [a, b] = P(x, y); o += `<ellipse cx="${a}" cy="${b}" rx="${rx}" ry="${ry}" fill="#80613c" opacity=".78"/><ellipse cx="${a + 4}" cy="${b + 1}" rx="${rx * .5}" ry="${ry * .5}" fill="#6a4e2e" opacity=".8"/>`; });
  const ln = `fill="none" stroke="#fff" stroke-width="1.3" opacity="${L > 1 ? .9 : .6}"`;
  const line = pts => `<polyline points="${pts.map(p => pt(...p)).join(' ')}" ${ln}/>`;
  o += line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]) + line([[x0, 9.5], [x1, 9.5]])
    + line([[6.4, y0], [6.4, 6.5], [9.6, 6.5], [9.6, y0]]) + line([[6.4, y1], [6.4, 12.5], [9.6, 12.5], [9.6, y1]]);
  o += line(Array.from({ length: 25 }, (_, i) => [8 + 1.1 * Math.cos(i * Math.PI / 12), 9.5 + 1.1 * Math.sin(i * Math.PI / 12)]));
  const goal = y => `<polyline points="${pt(7.2, y)} ${pt(7.2, y, 13)} ${pt(8.8, y, 13)} ${pt(8.8, y)}" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="1.8"/>`;
  return { ground: o + goal(y0), front: goal(y1), flags: [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => { const [a, b] = P(x, y); return `<path d="M${a} ${b}v-10l6 2.5-6 2.5" fill="${kit.main}" stroke="#eee" stroke-width=".8"/>`; }).join('') };
}

function mainStand(L, kit, fill, boxes = 0) {
  if (!L) return plot(2.4, 5.6, 4.4, 13.4);
  const half = Math.min(4.5, 1.2 + L * 0.36), y0 = 9.5 - half, y1 = 9.5 + half, rows = Math.min(7, 2 + Math.ceil(L / 2)), depth = .36, front = 4.4, seat = L >= 3 ? kit.main : '#a7855a';
  const back = front - rows * depth, H = rows * 6 + 8, people = [];
  let o = shadow(back, y0, front, y1, .4) + box(back - .25, y0, back, y1, 0, H + 13, L >= 5 ? '#d8dcdf' : '#9a6a50') + (boxes ? windowsR(y0 + .1, y1 - .1, back, H + 2, 8, 4 + boxes, '#cfe7f2') : '');
  for (let r = rows - 1; r >= 0; r--) {
    const x1 = front - r * depth, z = 5 + r * 6;
    o += box(x1 - depth, y0, x1, y1, 0, z, seat, .16);
    people.push([[x1 - depth * .5, y0 + .15, z], [x1 - depth * .5, y1 - .15, z], Math.round((y1 - y0) * 4)]);
    if (r === rows - 1) o += '';
  }
  // Rows are drawn back to front, so the crowd goes on top in the same order.
  o += crowd(people, fill, kit);
  if (L >= 2) {
    const z = H + 14, post = y => `<line x1="${P(front - .2, y)[0]}" y1="${P(front - .2, y, 4)[1]}" x2="${P(front - .2, y)[0]}" y2="${P(front - .2, y, z)[1]}" stroke="#dfe4e6" stroke-width="1.6"/>`;
    o += post(y0 + .1) + (L >= 4 ? '' : post(9.5)) + post(y1 - .1) + `<g opacity=".93">` + box(back - .35, y0 - .1, front - .75, y1 + .1, z, z + 4, L >= 5 ? '#eef1f2' : '#7d8890', .1) + '</g>';
  }
  return o;
}
function terrace(L, kit, fill, roof = 0) {
  const half = Math.min(3, 1.3 + L * 0.21), x0 = 8 - half, x1 = 8 + half, rows = Math.min(7, 1 + L), depth = .3, front = 4.35, people = [];
  const back = front - rows * depth, H = rows * 4.5;
  let o = shadow(x0, back, x1, front, .4);
  for (let r = rows - 1; r >= 0; r--) {
    const y1 = front - r * depth, z = 3 + r * 4.5;
    o += box(x0, y1 - depth, x1, y1, 0, z, L >= 3 ? '#b9bdbd' : '#a89878', .14);
    people.push([[x0 + .15, y1 - depth * .5, z], [x1 - .15, y1 - depth * .5, z], Math.round((x1 - x0) * 4)]);
  }
  o += crowd(people, fill, kit);
  if (L >= 4 || roof) {
    const z = H + 19, post = x => { const a = P(x, front - .2, 3), b = P(x, front - .2, z); return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#dfe4e6" stroke-width="1.6"/>`; };
    o += post(x0 + .1) + post(x1 - .1) + '<g opacity=".93">' + box(x0 - .1, back - .1, x1 + .1, front - .9, z, z + 4, L >= 6 ? kit.main : '#7d8890') + '</g>';
  }
  return o;
}
function clubhouse(L, kit) {
  const w = 1.7 + L * .12, x0 = 12.3, y0 = 5.4, x1 = x0 + w, y1 = y0 + 2 + L * .13, wall = L >= 3 ? '#b9674a' : '#c9b48c', h = 15 + (L >= 4 ? 11 : 0) + (L >= 7 ? 9 : 0);
  let o = shadow(x0, y0, x1, y1) + box(x0, y0, x1, y1, 0, h, wall);
  o += windowsL(x0, x1, y1, 5, 6, 2) + windowsR(y0, y1, x1, 5, 6, 3);
  if (L >= 4) o += windowsL(x0, x1, y1, 17, 5, 2) + windowsR(y0, y1, x1, 17, 5, 3);
  o += gable(x0 - .12, y0 - .12, x1 + .12, y1 + .12, h, 10, L >= 2 ? '#4a5560' : '#7b6a55', wall);
  const [a, b] = P(x1, y0 + .1, h + 1);
  return o + `<path d="M${a} ${b}v-24" stroke="#eee" stroke-width="1.5"/><path d="M${a} ${b - 24}l14 4-14 5z" fill="${kit.main}" stroke="${kit.trim}" stroke-width=".8"/>`;
}
function shop(L, kit) {
  if (!L) return plot(12.3, 9.4, 14.3, 11.4);
  const x0 = 12.3, y0 = 9.5, x1 = x0 + 1.3 + L * .1, y1 = y0 + 1.5 + L * .09, h = 13 + L * 1.6;
  let o = shadow(x0, y0, x1, y1) + box(x0, y0, x1, y1, 0, h, L >= 4 ? '#e9ecec' : '#cdbf9f') + windowsR(y0, y1, x1, 2, 7, 2, '#cfe7f2') + windowsL(x0, x1, y1, 2, 7, 1, '#cfe7f2');
  o += poly([[x1, y0, h - 1], [x1, y1, h - 1], [x1 + .4, y1, h - 5], [x1 + .4, y0, h - 5]], kit.main) + poly([[x0, y1, h - 1], [x1, y1, h - 1], [x1, y1 + .4, h - 5], [x0, y1 + .4, h - 5]], shade(kit.main, .15));
  return o;
}
function academy(L, kit) {
  if (!L) return plot(12.3, 13, 14.5, 15);
  const x0 = 12.3, y0 = 13, x1 = x0 + 1.5 + L * .1, y1 = y0 + 1.5 + L * .08, h = 11 + L * 2;
  return shadow(x0, y0, x1, y1) + box(x0, y0, x1, y1, 0, h, L >= 3 ? '#dfe5e8' : '#8fa39a') + windowsL(x0, x1, y1, 4, 5, 3, '#cfe7f2') + windowsR(y0, y1, x1, 4, 5, 3, '#cfe7f2')
    + box(x0, y0, x1, y1, h, h + 2.5, kit.main);
}
function training(L, kit) {
  const x0 = 6.6, y0 = 15.6, x1 = 10.8, y1 = 18.2;
  if (!L) return plot(x0, y0, x1, y1);
  const g = L >= 5 ? '#3f9a49' : L >= 3 ? '#5b9a44' : '#7f9a4e';
  let o = poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], g) + `<polygon points="${[[x0 + .2, y0 + .2], [x1 - .2, y0 + .2], [x1 - .2, y1 - .2], [x0 + .2, y1 - .2]].map(p => pt(...p)).join(' ')}" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/>`;
  for (let i = 0; i < Math.min(8, 2 + L); i++) { const [a, b] = P(x0 + .7 + (i % 4) * .9, y0 + .8 + Math.floor(i / 4) * .9); o += `<path d="M${a - 3} ${b}h6l-3-7z" fill="#f28a1d"/>`; }
  if (L >= 3) o += box(x0 + .1, y1 - .9, x0 + 1, y1 - .1, 0, 10, kit.main);
  return o;
}
export function plot(x0, y0, x1, y1) {
  return `<polygon points="${[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => pt(...p)).join(' ')}" fill="#8a7a4e" fill-opacity=".45" stroke="#fff" stroke-opacity=".75" stroke-width="1.4" stroke-dasharray="5 4"/>`;
}
function floodlights(L) {
  if (L < 3) return ['', ''];
  const mast = (x, y) => { const [a, b] = P(x, y), h = 62 + L * 3; return `<path d="M${a} ${b}V${b - h}" stroke="#d6dbde" stroke-width="2.2"/><rect x="${a - 8}" y="${b - h - 7}" width="16" height="9" rx="1.5" fill="#59636b"/>${[-5, 0, 5].map(d => `<circle cx="${a + d}" cy="${b - h - 2.5}" r="2" fill="#fff6cf"/>`).join('')}`; };
  return [mast(4.5, 4.5) , mast(4.5, 14.7) + mast(11.7, 14.7)];
}
function scaffold(cx, cy, w = 34, h = 26) {
  const [a, b] = P(cx, cy), x = a - w / 2, y = b - h;
  let o = `<g stroke="#e8b23a" stroke-width="1.7" fill="none">`;
  for (let i = 0; i <= 3; i++) o += `<path d="M${x + i * w / 3} ${y}v${h}"/>`;
  for (let i = 0; i <= 2; i++) o += `<path d="M${x} ${y + i * h / 2.4}h${w}"/>`;
  return o + `<path d="M${x} ${y + h}l${w / 3} ${-h}M${x + w / 1.5} ${y + h}l${w / 3} ${-h}"/></g>`;
}

// Scenery only changes with the division and the crowd, so it is built once and kept.
const kept = {};
function scenery(kind, size, busy) {
  const key = `${size}.${busy}`;
  if (kept[kind]?.key !== key) kept[kind] = { key, ...groundLand(size, busy / 10) };
  return kept[kind];
}

// Where each building's label sits and where a finger can hit it: centre x, y in tiles, lift, tap half-width/height.
export const SPOTS = {
  terrace: [8, 3.4, 18, 66, 40], stand: [3.6, 9.5, 20, 58, 62], clubhouse: [13.3, 6.6, 18, 38, 34], shop: [13.1, 10.4, 10, 34, 27],
  academy: [13.2, 13.9, 10, 36, 26], training: [8.7, 16.9, 0, 62, 28], pitch: [8, 9.5, 0, 84, 80],
};
export const SIZE = [424, 496];
export const spot = k => { const [x, y, z] = SPOTS[k]; return P(x, y, z); };

/** Paving and outer walls. Each move adds more: a side stand, then filled corners, then a rim of lights. */
function surrounds(s, kit, fill) {
  const n = s.site || 0; if (!n) return { floor: '', back: '', corner: '', side: '' };
  const wall = ['', '#c3ab8c', '#d5d9dc', '#eef1f2'][n], floor = ['', '#c2b89a', '#bfc1bd', '#cfd2d1'][n], people = [];
  const paving = poly([[1.5, 1.8], [12.1, 1.8], [12.1, 15.3], [1.5, 15.3]], floor), rows = n + 1, d = .17, z0 = 4;
  let side = shadow(11.25, 5, 11.25 + rows * d + .1, 14, .2);
  for (let r = 0; r < rows; r++) { const x = 11.25 + r * d, z = z0 + r * 4; side += box(x, 5, x + d, 14, 0, z, n > 1 ? kit.main : '#b9bdbd', .16); people.push([[x + d / 2, 5.2, z], [x + d / 2, 13.8, z], 30]); }
  side += crowd(people, fill, kit) + box(11.25 + rows * d, 4.9, 11.35 + rows * d, 14.1, 0, z0 + rows * 4 + 2, wall);
  const h = 26 + n * 10, corner = n < 2 ? '' : box(1.7, 1.9, 4.5, 4.4, 0, h, wall) + windowsL(1.9, 4.4, 4.4, h - 14, 6, 6, '#cfe7f2') + windowsR(2.1, 4.3, 4.5, h - 14, 6, 5, '#cfe7f2') + box(1.6, 1.8, 4.6, 4.5, h, h + 3, kit.main);
  const [a, b] = P(3.1, 3.1, h + 4), rim = n < 3 ? '' : box(2.4, 2.4, 3.9, 3.7, h + 3, h + 24, '#dfe5e8') + windowsL(2.5, 3.8, 3.7, h + 6, 12, 4, '#8fd0ee') + windowsR(2.5, 3.6, 3.9, h + 6, 12, 3, '#8fd0ee') + `<path d="M${a} ${b - 18}v-26" stroke="#eee" stroke-width="1.600"/><path class="wave" d="M${a} ${b - 44}l18 5-18 6z" fill="${kit.main}" stroke="${kit.trim}" stroke-width=".8"/>`;
  return { floor: paving, corner: corner + rim, side };
}
/** Standing room behind the near goal, seen from the back: a wall with heads along the top. */
function awayEnd(L, kit, fill) {
  if (!L) return '';
  const half = Math.min(3, 1.4 + L * .2), x0 = 8 - half, x1 = 8 + half, h = 5 + L * 1.1, d = .3 + L * .02;
  return shadow(x0, 14.5, x1, 14.5 + d, .3) + box(x0, 14.5, x1, 14.5 + d, 0, h, L >= 5 ? '#c9ced0' : '#a89878') + crowd([[[x0 + .1, 14.55, h], [x1 - .1, 14.55, h], Math.round(half * 9)], [[x0 + .15, 14.5 + d * .7, h], [x1 - .05, 14.5 + d * .7, h], Math.round(half * 9)]], fill, kit);
}
const stalls = (L, kit) => Array.from({ length: Math.ceil(L / 3) }, (_, i) => { const y = 3.1 + i * .75; return shadow(12.35, y, 12.95, y + .5, .2) + box(12.35, y, 12.95, y + .5, 0, 9, '#efe6d2') + windowsR(y + .05, y + .45, 12.95, 3, 4, 1) + box(12.28, y - .06, 13.05, y + .56, 9, 11.5, i % 2 ? kit.trim : kit.main); }).join('');

export function drawGround(s, kit, dark = false) {
  seed = 7;
  const B = s.buildings, cap = capacity(s), fill = Math.min(0.95, 0.12 + 0.8 * Math.min(1, s.fans / cap));
  const land = scenery('g', TIERS[s.tier].land, Math.round(fill * 10));
  const X = { away: 0, roof: 0, lights: 0, food: 0, boxes: 0, ...s.parts }, around = surrounds(s, kit, fill), lit = Math.max(B.pitch, X.lights ? X.lights + 2 : 0);
  const p = pitch(B.pitch, kit), [fb, ff] = floodlights(lit), busy = new Set(s.building.map(b => b.k));
  const sc = k => busy.has(k) ? scaffold(SPOTS[k][0], SPOTS[k][1] + .6, k === 'pitch' ? 26 : 38, 28) : '';
  const path = poly([[11.75, 3], [12.15, 3], [12.15, 16], [11.75, 16]], '#b9ab86') + poly([[5, 14.9], [12.1, 14.9], [12.1, 15.3], [5, 15.3]], '#b9ab86');
  return `<svg class="scene" viewBox="0 0 ${SIZE[0]} ${SIZE[1]}" aria-hidden="true">
    ${land.back}<g class="plotland">${poly([[1.2, 1.6], [15.7, 1.6], [15.7, 19], [1.2, 19]], '#7cb056')}</g>${around.floor}${station(s)}${path}${tree(3, 2.4)}${tree(1.6, 3.2, 1.15)}${tree(12.4, 2.6, .9)}${tree(14.6, 3.8, 1.1)}
    ${around.corner}${terrace(B.terrace, kit, fill, X.roof)}${sc('terrace')}${fb}${p.ground}${p.flags}
    ${mainStand(B.stand, kit, fill, X.boxes)}${sc('stand')}${sc('pitch')}${around.side}${stalls(X.food, kit)}
    ${clubhouse(B.clubhouse, kit)}${sc('clubhouse')}${shop(B.shop, kit)}${sc('shop')}${p.front}${awayEnd(X.away, kit, fill)}${ff}
    ${academy(B.academy, kit)}${sc('academy')}${training(B.training, kit)}${sc('training')}
    ${tree(4, 17.2, 1.1)}${tree(5.2, 18.6, .9)}${tree(12.6, 17.6, 1.1)}
    ${walkers(kit)}${extras(s, kit)}${land.front}
    ${dark ? nightfall([...(lit >= 3 ? [[...P(8, 9.5), 175]] : []), [...spot('clubhouse'), 52], ...['shop', 'academy'].filter(k => B[k]).map(k => [...spot(k), 38]), ...(B.stand >= 4 ? [[...spot('stand'), 60]] : []), ...lamps('ground')]) : ''}
  </svg>`;
}
