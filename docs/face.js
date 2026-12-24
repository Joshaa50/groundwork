// A small portrait for every player, always the same for the same player. Pure: player in, SVG out.
const SKIN = ['#f3d0ae', '#e8b98f', '#cf9466', '#a86f45', '#7c4e30', '#5a3822'], HAIR = ['#1d1713', '#3a271a', '#6b4526', '#a9713a', '#d6ab5c', '#93371d'];
export function face(p, kit) {
  let h = 7; for (const c of p.name + p.pos) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const n = k => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) % k; };
  const si = n(SKIN.length), skin = SKIN[si], hair = p.age >= 33 ? '#9b9b98' : si >= 3 ? HAIR[n(2)] : HAIR[n(HAIR.length)], style = n(6), beard = p.age >= 20 && n(3) === 0, shirt = p.pos === 'GK' ? '#f39b2d' : kit.main;
  const top = [
    `<path d="M11 17c-1-9 4-12 9-12s10 3 9 12c-2-5-4-6-9-6s-7 1-9 6z"/>`,
    `<path d="M11 18c-2-10 3-14 9-14s11 4 9 14l-2-6c-3 1-9 1-12-2z"/>`,
    `<path d="M11 16c0-7 4-9.500 9-9.500s9 2.500 9 9.500c-2-4-5-5-9-5s-7 1-9 5z" opacity=".75"/>`,
    `<g><circle cx="13" cy="11" r="4"/><circle cx="18" cy="7.500" r="4.500"/><circle cx="24" cy="8" r="4.500"/><circle cx="27.500" cy="12" r="3.500"/></g>`,
    `<path d="M10.500 21c-2-12 3-17 10-16.500S31 9 29.500 21l-2-8c-4 0-8-1-10-3-1 3-4 4-5 5z"/>`, ''][style];
  return `<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#cfdacb"/><path d="M5 41c0-8 6-11 15-11s15 3 15 11z" fill="${shirt}"/><path d="M15 30q5 5 10 0l-1.500-1h-7z" fill="${p.pos === 'GK' ? '#222' : kit.trim}"/><path d="M16.500 24h7v6q-3.500 3-7 0z" fill="${skin}"/><path d="M16.500 27q3.500 2 7 0v1.500q-3.500 2-7 0z" fill="#000" opacity=".12"/>
    <ellipse cx="11" cy="19" rx="1.800" ry="2.600" fill="${skin}"/><ellipse cx="29" cy="19" rx="1.800" ry="2.600" fill="${skin}"/><path d="M11.500 16c0-6 3.500-9 8.500-9s8.500 3 8.500 9c0 7-4 12-8.500 12s-8.500-5-8.500-12z" fill="${skin}"/>
    ${beard ? `<path d="M11.700 19c0 6 4 9.500 8.300 9.500s8.300-3.500 8.300-9.500c-1 3-3 4-5 3.500q-3.300-1-6.600 0c-2 .5-4-.5-5-3.500z" fill="${hair}" opacity=".85"/>` : ''}
    <g fill="#1c1a18"><circle cx="16.500" cy="18" r="1.150"/><circle cx="23.500" cy="18" r="1.150"/></g><path d="M14.500 15.300h4M21.500 15.300h4" stroke="${style === 5 ? '#3a271a' : hair}" stroke-width="1.100"/><path d="M17.500 24q2.500 1.600 5 0" stroke="${beard ? '#f0d6c8' : '#5c2f22'}" stroke-width="1.100" fill="none" stroke-linecap="round"/><g fill="${hair}">${top}</g></svg>`;
}
