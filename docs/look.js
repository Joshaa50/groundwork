// Small pictures used all over the app: icons, club badges, win rings, form dots and the trophy. Pure: values in, SVG or HTML out.
const PATHS = {
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/>', coin: '<circle cx="12" cy="12" r="8.500"/><path d="M14.500 8.700c-3.500-1.500-5 .5-4.600 2.600l.6 4.200c-.5.800-1 1-1.500 1h6M8.800 12.500h4.700"/>',
  heart: '<path d="M12 19.500C5 15 3.500 11.500 4.300 8.500 5.300 5 9.800 4.500 12 8c2.200-3.500 6.700-3 7.700.5.800 3-.7 6.500-7.700 11z"/>', bolt: '<path d="M13 3L5 13.500h6L10.500 21 19 10h-6.500z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', up: '<path d="M5 14l7-7 7 7M12 7v13"/>', cup: '<path d="M7 4h10v6c0 3.500-2 5.500-5 5.500S7 13.500 7 10zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15.500V19M8 20h8"/>',
  people: '<circle cx="9" cy="8" r="3.200"/><path d="M3 19c0-4 2.500-6 6-6s6 2 6 6M15.500 5.200a3.200 3.200 0 010 5.800M17.500 13.500c2.300.7 3.500 2.600 3.500 5.500"/>', star: '<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.100 1.100 6-5.300-2.900-5.300 2.900 1.100-6L3.400 9.800l6-.8z"/>',
  mail: '<rect x="3.500" y="6" width="17" height="12.500" rx="1.500"/><path d="M4 7.500l8 6 8-6"/>', shirt: '<path d="M8 3.500l4 2 4-2 5 4-3 4-1-1V20H7V10.500l-1 1-3-4z"/>', hammer: '<path d="M4 20l9-9M9.500 6.500l3-3 8 8-3 3zM9.500 6.500L8 9"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"/>', away: '<path d="M4 17V8.500C4 7 5 6 6.500 6h11C19 6 20 7 20 8.500V17zM4 12h16"/><circle cx="8" cy="18" r="1.800"/><circle cx="16" cy="18" r="1.800"/>', swap: '<path d="M4 8.500h15l-4-4M20 15.500H5l4 4"/>',
  cross: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>', book: '<path d="M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13"/>', eye: '<path d="M2.500 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
  no: '<path d="M6 6l12 12M18 6L6 18"/>',
  car: '<path d="M3.500 16.500v-4l2-5.500h13l2 5.500v4zM4 12.500h16"/><circle cx="7.500" cy="17" r="1.800"/><circle cx="16.500" cy="17" r="1.800"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.500l3.500 2"/>', whistle: '<circle cx="9" cy="14" r="5.500"/><path d="M9 8.500h12v4h-6.700M9 14h.01"/>', tick: '<path d="M4.500 12.500l5 5 10-11"/>', check: '<path d="M5 9h14v11H5zM9 9V5.500h6V9"/>',
};
export const icon = (k, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[k]}</svg>`;

const SHAPE = ['M3 3h34v21c0 9-8 15-17 18C11 39 3 33 3 24z', 'M20 3a19 19 0 1 1 0 38 19 19 0 1 1 0-38z', 'M4 6c6 1 11-1 16-4 5 3 10 5 16 4v18c0 9-7 14-16 18C11 38 4 33 4 24z', 'M3 4h34v26L20 42 3 30z'];
/** A badge for any club, always the same for the same name. `kit` gives its two colours. */
export function badge(name, kit, c = '') {
  let h = 11; for (const ch of name) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  const d = SHAPE[h % 4], id = 'b' + h.toString(36), t = kit.trim, dark = parseInt(kit.main.slice(1, 3), 16) * 0.3 + parseInt(kit.main.slice(3, 5), 16) * 0.6 + parseInt(kit.main.slice(5), 16) * 0.1 < 150;
  const pat = [`<path d="M0 26h40v20H0z" fill="${t}"/>`, `<path d="M20 0h20v46H20z" fill="${t}"/>`, `<path d="M0 34L20 24l20 10v10L20 34 0 44z" fill="${t}"/>`, `<path d="M5 0h5v46H5zM30 0h5v46h-5z" fill="${t}"/>`, `<path d="M0 46L40 6v14L14 46z" fill="${t}"/>`][(h >>> 4) % 5];
  const first = name.split(' ').filter(w => !/^(FC|The|Old|Little)$/.test(w))[0] || name;
  return `<svg class="bdg ${c}" viewBox="0 0 40 44" aria-hidden="true"><clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="M0 0h40v46H0z" fill="${kit.main}"/>${pat}<circle cx="20" cy="20" r="11.500" fill="${kit.main}"/></g><path d="${d}" fill="none" stroke="#17231b" stroke-opacity=".28" stroke-width="1.500"/><text x="20" y="26.500" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="19" fill="${dark ? '#fff' : '#17231b'}">${first[0].replace(/[^A-Za-z0-9]/, '')}</text></svg>`;
}
/** A ring that fills with the chance of winning. */
export const ring = (v, text, c = '') => `<span class="ring ${c}" style="--v:${Math.round(v * 100)};--rc:${v >= 0.5 ? '#3fae63' : v >= 0.3 ? '#e0a21b' : '#d8493d'}"><b>${text}</b></span>`;
export const dots = form => `<span class="dots" role="img" aria-label="Last results ${(form || []).join(' ')}">${(form || []).slice(-5).map(r => `<i class="${r}">${r}</i>`).join('')}</span>`;
export const trophy = (c = '#f0bd3a', k = '') => `<svg class="trophy ${k}" viewBox="0 0 80 96" aria-hidden="true"><g fill="none" stroke="${c}" stroke-width="5"><path d="M20 16H7c0 17 6 25 17 27M60 16h13c0 17-6 25-17 27"/></g><path d="M18 8h44v20c0 18-9 28-22 28S18 46 18 28z" fill="${c}"/><path d="M25 8h8v36c-5-4-8-10-8-18z" fill="#fff" opacity=".35"/><path d="M36 54h8v14h-8z" fill="${c}"/><path d="M26 68h28v7H26z" fill="${c}"/><path d="M20 75h40v14H20z" fill="#3a2718"/><path d="M29 79h22v6H29z" fill="${c}"/></svg>`;
