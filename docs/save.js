// Saves live in localStorage. The previous save is kept too, in case the latest one is ever unreadable.
const KEY = 'groundwork.save', PREV = 'groundwork.save.prev';
const store = (() => { try { localStorage.setItem('groundwork.test', '1'); localStorage.removeItem('groundwork.test'); return localStorage; } catch { return null; } })();
export const canSave = !!store;

const valid = s => s && s.v === 1 && Array.isArray(s.squad) && Array.isArray(s.table) && s.buildings && typeof s.cash === 'number';
const read = k => { try { const s = JSON.parse(store.getItem(k)); return valid(s) ? s : null; } catch { return null; } };

export const load = () => store ? read(KEY) || read(PREV) : null;
export const previous = () => store ? read(PREV) : null;
let lastRotate = 0;
export function save(s) {
  if (!store) return false;
  try {
    if (Date.now() - lastRotate > 60e3) { const old = store.getItem(KEY); if (old) store.setItem(PREV, old); lastRotate = Date.now(); }
    store.setItem(KEY, JSON.stringify(s));
    return true;
  } catch { return false; }
}
export function wipe() { store?.removeItem(KEY); store?.removeItem(PREV); }

export const toCode = s => 'GW1.' + btoa(Array.from(new TextEncoder().encode(JSON.stringify(s)), b => String.fromCharCode(b)).join(''));
export function fromCode(code) {
  try {
    const raw = atob(code.trim().replace(/^GW1\./, '').replace(/\s/g, ''));
    const s = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return valid(s) ? s : null;
  } catch { return null; }
}
