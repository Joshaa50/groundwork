// Everything beyond the fence: fields, streets, houses and the car park. It fills up as the club grows.
import { P, pt, poly, box, gable, shade, shadow, tree, windowsL, windowsR, traffic } from './scene.js';

let seed = 1;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rand() * a.length)];
const WALLS = ['#b9674a', '#c98a62', '#d9c7a3', '#e6ded0', '#a9573f', '#c7b38c'], ROOFS = ['#4a5560', '#7b4334', '#59483f', '#5f6a72'];
const quad = (x0, y0, x1, y1, fill, extra) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], fill, extra);

function house(x, y) {
  const w = 1.25 + rand() * .3, d = 1.3, h = 13 + rand() * 6, wall = pick(WALLS);
  return shadow(x, y, x + w, y + d, .3) + box(x, y, x + w, y + d, 0, h, wall) + windowsL(x, x + w, y + d, 3, 5, 2) + windowsR(y, y + d, x + w, 3, 5, 2)
    + gable(x - .08, y - .08, x + w + .08, y + d + .08, h, 8, pick(ROOFS), wall);
}
function block(x, y, floors) {
  const h = floors * 9 + 4, c = pick(['#cfd6da', '#b9c2c8', '#d8cdb8']);
  let o = shadow(x, y, x + 1.8, y + 1.8, .5) + box(x, y, x + 1.8, y + 1.8, 0, h, c);
  for (let i = 0; i < floors; i++) o += windowsL(x, x + 1.8, y + 1.8, 4 + i * 9, 5, 4) + windowsR(y, y + 1.8, x + 1.8, 4 + i * 9, 5, 4);
  return o;
}
/** A field: ploughed rows, meadow or crops. */
function field(x0, y0, x1, y1, kind) {
  const base = { crop: '#c9b458', plough: '#9b7c50', grass: '#7bb255', dark: '#5f9a4a' }[kind];
  let o = quad(x0, y0, x1, y1, base);
  if (kind !== 'grass') for (let y = y0 + .25; y < y1; y += .6) o += quad(x0, y, x1, Math.min(y1, y + .22), shade(base, -.1));
  return o + `<polygon points="${[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => pt(...p)).join(' ')}" fill="none" stroke="#3f7a3c" stroke-width="3.5" stroke-linejoin="round"/>`;
}
const roadX = (y, x0, x1) => quad(x0, y - .3, x1, y + 1.7, '#c9c4b6') + quad(x0, y, x1, y + 1.4, '#5d6468') + Array.from({ length: Math.floor((x1 - x0) / 1.6) }, (_, i) => quad(x0 + i * 1.6, y + .66, x0 + i * 1.6 + .8, y + .76, '#fff', 'opacity=".8"')).join('');
const parked = (x, y, c) => shadow(x, y, x + .95, y + .5, .1) + box(x, y, x + .95, y + .5, 2, 6, c) + box(x + .22, y + .06, x + .75, y + .44, 6, 9.5, '#cfe3ee');
const CARS = ['#b8232f', '#2d6da3', '#e9e9e4', '#2c3138', '#7d8890', '#3d8f5a', '#d9a21b'];
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/** Scenery round the ground. `size` 0 to 4 is how big the place has become; `busy` 0 to 1 fills the car park. */
export function groundLand(size, busy) {
  seed = 11;
  const grass = `<rect x="-700" y="-700" width="1900" height="2000" fill="#6fa04c"/>` + row(9, i => quad(-14 + i * 5, -24, -11.5 + i * 5, 44, '#76a852'));
  let back = grass + field(-14, -16, -6, -10.5, 'crop') + field(-5.4, -16, 3, -10.5, 'plough') + field(-14, -9.9, -9, -3.4, 'dark') + field(-14, 2, -3.4, 9, 'grass') + field(-14, 9.6, -4.4, 15, 'crop');
  const street = 4 + size * 4;
  // Furthest street first, so nearer roofs overlap the ones behind.
  if (size >= 1) back += row(Math.min(14, street), i => size >= 3 && i % 4 === 1 ? block(-7 + i * 1.75, -8.9, 2 + size + i % 2) : house(-7 + i * 1.75, -8.4));
  back += row(Math.min(14, street + 2), i => size >= 4 && i % 5 === 2 ? block(-8 + i * 1.75, -5.2, 3 + i % 3) : house(-8 + i * 1.75, -4.8)) + roadX(-2.6, -18, 26);
  back += row(12, i => tree(-9 + i * 2.1, -.2, .7 + rand() * .3)) + traffic([[-10, -2.2], [16, -2.2]], '#d9a21b', 15);
  // Car park, with more cars in it when more people come.
  back += quad(16.2, 6.4, 20.6, 18.6, '#8b9094') + quad(12.2, 16.6, 16.4, 17.5, '#b9ab86') + row(9, i => quad(16.5, 7 + i * 1.25, 18.1, 7.05 + i * 1.25, '#fff') + quad(18.8, 7 + i * 1.25, 20.4, 7.05 + i * 1.25, '#fff'));
  back += row(18, i => rand() < .1 + busy * .85 ? parked(i % 2 ? 19.1 : 16.8, 7.35 + Math.floor(i / 2) * 1.25, pick(CARS)) : '');
  let front = roadX(20.6, -6, 34) + traffic([[27, 21.3], [2, 21.3]], '#2d6da3', 17) + row(9, i => tree(4 + i * 2.3, 20, .6 + rand() * .3));
  front += field(-2, 23, 6, 30, 'dark') + field(6.6, 30, 14, 37, 'crop');
  front += row(Math.min(9, 3 + size * 2), i => house(8 + i * 1.8, 23.4)) + row(size * 3, i => house(15 + (i % 7) * 1.8, 27 + Math.floor(i / 7) * 3.4)) + field(16, 33, 26, 40, 'grass');
  return { back, front };
}

const poolAt = (x, y) => { const [a, b] = P(x, y); return `<ellipse cx="${a}" cy="${b}" rx="38" ry="17" fill="#cbbf96"/><ellipse cx="${a}" cy="${b}" rx="34" ry="14.500" fill="#5fb4d2"/><ellipse cx="${a - 6}" cy="${b - 3}" rx="15" ry="4.500" fill="#fff" opacity=".3"/>`; };
/** Street lamps for night time: where they stand, as [x, y, radius]. */
export const lamps = kind => (kind === 'town' ? row2(9, i => [i % 2 ? 7.7 : 9.8, -8 + i * 5]) : [...row2(7, i => [-4 + i * 4, -.7]), ...row2(8, i => [2 + i * 4, 20.3])]).map(([x, y]) => [...P(x, y), 26]);
const row2 = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/** Scenery round the town. */
export function townLand(size) {
  seed = 23;
  let back = `<rect x="-700" y="-700" width="1900" height="2000" fill="#83ab5e"/>` + row(9, i => quad(-14 + i * 5, -24, -11.5 + i * 5, 44, '#8ab265'));
  back += field(-13, -6, -4, 1, 'crop') + field(-13, 1.6, -3, 8, 'grass') + field(-13, 8.6, -2, 15, 'dark') + field(17.4, -2, 25, 5, 'plough') + field(17.4, 5.6, 25, 13, 'crop');
  back += row(3 + size * 2, i => row(2, j => size >= 3 && (i + j) % 3 === 0 ? block(4.9 - j * 3, -13 + i * 2.1, 3 + size - j) : house(5.1 - j * 3, -13 + i * 2.1)));
  back += row(3 + size * 2, i => row(1, j => size >= 2 && i % 3 === 1 ? block(10.6, -13 + i * 2.1, 2 + size) : house(10.8, -13 + i * 2.1)));
  back += quad(3, 4, 7.6, 15, '#a9b98a') + quad(9.9, 4, 13.6, 15, '#a9b98a');
  const front = row(3 + size * 2, i => house(5.4 - (i % 2) * 2.6, 21.4 + Math.floor(i / 2) * 2.4)) + row(2 + size, i => house(10.9 + (i % 3) * 2.2, 22.4 + Math.floor(i / 3) * 2.6)) + field(17.5, 16, 25, 24, 'grass')
    + poolAt(20.2, 21.4) + row(9, i => tree(18.2 + (i % 3) * 2.6 + rand(), 17 + Math.floor(i / 3) * 2.7 + rand(), .7 + rand() * .4)) + row(1 + size * 2, i => house(15.4 + (i % 2) * -2.3, 25 + Math.floor(i / 2) * 2.3));
  return { back, front };
}

/* ---------- the time of year ---------- */

/** A season runs from summer to spring, so the view changes as the matches go by. */
export const timeOfYear = round => round < 6 ? 'summer' : round < 11 ? 'autumn' : round < 17 ? 'winter' : 'spring';
const GRASS = ['#6fa04c', '#76a852', '#7cb056', '#83ab5e', '#8ab265', '#a9b98a', '#7bb255', '#5f9a4a', '#7fb85a', '#c9b458', '#9b7c50'];
const pairs = {
  autumn: [['#2f6b3a', '#a9521f'], ['#458a4b', '#d9862b'], ['#6fa04c', '#8a9a48'], ['#76a852', '#93a24e'], ['#7cb056', '#97a852'], ['#83ab5e', '#9aa356'], ['#8ab265', '#a2ab5e'], ['#c9b458', '#a68a4e'], ['#7bb255', '#98a656'], ['#5f9a4a', '#87974a'], ['#7fb85a', '#a0ad5c'], ['#a9b98a', '#b3ad82']],
  winter: [...GRASS.map((c, i) => [c, ['#dbe5e8', '#e3ebed', '#e8eff1', '#dbe5e8', '#e3ebed', '#d3dee1', '#e6edef', '#d8e2e4', '#e8eff1', '#e0e6e2', '#d2d3cc'][i]]), ['#2f6b3a', '#5c7a6d'], ['#458a4b', '#eef4f5'], ['#3f7a3c', '#a9bab4'], ['#b9ab86', '#cfcdc2'],
    ...ROOFS.flatMap(c => [[shade(c, .12), '#f1f5f6'], [shade(c, -.18), '#cfdadd']])],
  spring: [['#2f6b3a', '#5d9a47'], ['#458a4b', '#f0b7cd'], ['#6fa04c', '#79b04f'], ['#76a852', '#81b956'], ['#c9b458', '#8dbb52'], ['#9b7c50', '#7fae55']],
};
export const dress = (svg, when) => (pairs[when] || []).reduce((t, [a, b]) => t.replaceAll(a, b), svg);
