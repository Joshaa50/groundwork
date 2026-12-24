// Draws the ground as an isometric SVG from building levels. Pure: state in, markup out.
import { capacity } from './engine.js';

const U = 17.5, V = 13, OX = 212, OY = 6;                 // tile size and origin
const P = (x, y, z = 0) => [OX + (x - y) * U, OY + (x + y) * V - z];
const pt = (...a) => P(...a).map(n => n.toFixed(1)).join(',');
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(p => pt(...p)).join(' ')}" fill="${fill}" ${extra}/>`;

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
/** A box: top, left-facing side (y1) and right-facing side (x1). */
function box(x0, y0, x1, y1, z0, z1, c, top = 0.12) {
  return poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], shade(c, -0.12))
    + poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], shade(c, -0.3))
    + poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], shade(c, top));
}
/** Pitched roof with its ridge running along y. */
function gable(x0, y0, x1, y1, z, h, c, wall) {
  const m = (x0 + x1) / 2;
  return poly([[x0, y0, z], [m, y0, z + h], [m, y1, z + h], [x0, y1, z]], shade(c, 0.12))
    + poly([[x0, y1, z], [x1, y1, z], [m, y1, z + h]], shade(wall, -0.12))
    + poly([[x1, y0, z], [m, y0, z + h], [m, y1, z + h], [x1, y1, z]], shade(c, -0.18));
}
const windowsL = (x0, x1, y, z, h, n, c = '#ffe9a8') => Array.from({ length: n }, (_, i) => {
  const w = (x1 - x0) / (n * 2 + 1), a = x0 + w * (1 + i * 2);
  return poly([[a, y, z], [a + w, y, z], [a + w, y, z + h], [a, y, z + h]], c);
}).join('');
const windowsR = (y0, y1, x, z, h, n, c = '#ffe9a8') => Array.from({ length: n }, (_, i) => {
  const w = (y1 - y0) / (n * 2 + 1), a = y0 + w * (1 + i * 2);
  return poly([[x, a, z], [x, a + w, z], [x, a + w, z + h], [x, a, z + h]], shade(c === '#ffe9a8' ? '#ffe9a8' : '#ffffff', -0.1));
}).join('');
const shadow = (x0, y0, x1, y1, d = 0.5) => poly([[x0 + d, y0], [x1 + d, y0], [x1 + d, y1 + d * .6], [x0 + d, y1 + d * .6]], '#12301c', 'opacity=".22"');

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
const tree = (x, y, s = 1) => { const [a, b] = P(x, y); return `<ellipse cx="${a + 4}" cy="${b + 1}" rx="${9 * s}" ry="${4 * s}" fill="#12301c" opacity=".22"/><rect x="${a - 1.3}" y="${b - 9 * s}" width="2.6" height="${9 * s}" fill="#5c4632"/><circle cx="${a}" cy="${b - 15 * s}" r="${8.5 * s}" fill="#2f6b3a"/><circle cx="${a - 2.5 * s}" cy="${b - 18 * s}" r="${5 * s}" fill="#458a4b"/>`; };

function pitch(L, kit) {
  const x0 = 5, y0 = 5, x1 = 11, y1 = 14, mud = Math.max(0, 5 - L);
  const g1 = ['#6f8f45', '#6f8f45', '#66953f', '#5b9a3c', '#4f9d3b', '#469f3c', '#3da03e', '#36a141', '#2fa244'][L];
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

function mainStand(L, kit, fill) {
  if (!L) return plot(2.4, 5.6, 4.4, 13.4);
  const half = 1.2 + L * 0.36, y0 = 9.5 - half, y1 = 9.5 + half, rows = Math.min(6, 2 + Math.ceil(L / 2)), depth = .36, front = 4.4, seat = L >= 3 ? kit.main : '#a7855a';
  const back = front - rows * depth, H = rows * 6 + 8, people = [];
  let o = shadow(back, y0, front, y1, .4) + box(back - .25, y0, back, y1, 0, H + 13, L >= 5 ? '#d8dcdf' : '#9a6a50');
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
function terrace(L, kit, fill) {
  const half = 1.3 + L * 0.21, x0 = 8 - half, x1 = 8 + half, rows = Math.min(7, 1 + L), depth = .3, front = 4.35, people = [];
  const back = front - rows * depth, H = rows * 4.5;
  let o = shadow(x0, back, x1, front, .4);
  for (let r = rows - 1; r >= 0; r--) {
    const y1 = front - r * depth, z = 3 + r * 4.5;
    o += box(x0, y1 - depth, x1, y1, 0, z, L >= 3 ? '#b9bdbd' : '#a89878', .14);
    people.push([[x0 + .15, y1 - depth * .5, z], [x1 - .15, y1 - depth * .5, z], Math.round((x1 - x0) * 4)]);
  }
  o += crowd(people, fill, kit);
  if (L >= 4) {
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
function plot(x0, y0, x1, y1) {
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

// Where each building's label sits and where a finger can hit it: centre x, y in tiles, lift, tap half-width/height.
export const SPOTS = {
  terrace: [8, 3.4, 18, 66, 40], stand: [3.6, 9.5, 20, 58, 62], clubhouse: [13.3, 6.6, 18, 38, 34], shop: [13.1, 10.4, 10, 34, 27],
  academy: [13.2, 13.9, 10, 36, 26], training: [8.7, 16.9, 0, 62, 28], pitch: [8, 9.5, 0, 84, 80],
};
export const SIZE = [424, 496];
export const spot = k => { const [x, y, z] = SPOTS[k]; return P(x, y, z); };

export function drawGround(s, kit) {
  seed = 7;
  const B = s.buildings, cap = capacity(s), fill = Math.min(0.95, 0.12 + 0.8 * Math.min(1, s.fans / cap));
  const p = pitch(B.pitch, kit), [fb, ff] = floodlights(B.pitch), busy = new Set(s.building.map(b => b.k));
  const sc = k => busy.has(k) ? scaffold(SPOTS[k][0], SPOTS[k][1] + .6, k === 'pitch' ? 26 : 38, 28) : '';
  const path = poly([[11.75, 3], [12.15, 3], [12.15, 16], [11.75, 16]], '#b9ab86') + poly([[5, 14.9], [12.1, 14.9], [12.1, 15.3], [5, 15.3]], '#b9ab86');
  return `<svg class="scene" viewBox="0 0 ${SIZE[0]} ${SIZE[1]}" aria-hidden="true">
    ${path}${tree(3, 2.4)}${tree(1.6, 3.2, 1.15)}${tree(12.4, 2.6, .9)}${tree(14.6, 3.8, 1.1)}
    ${terrace(B.terrace, kit, fill)}${sc('terrace')}${fb}${p.ground}${p.flags}
    ${mainStand(B.stand, kit, fill)}${sc('stand')}${sc('pitch')}
    ${clubhouse(B.clubhouse, kit)}${sc('clubhouse')}${shop(B.shop, kit)}${sc('shop')}${p.front}${ff}
    ${academy(B.academy, kit)}${sc('academy')}${training(B.training, kit)}${sc('training')}
    ${tree(4, 17.2, 1.1)}${tree(5.2, 18.6, .9)}${tree(12.6, 17.6, 1.1)}
  </svg>`;
}
