// Small sounds made on the spot, so there is nothing to download. Browsers only allow audio after a tap.
let ctx = null, on = true;
export const setSound = v => { on = v; };
const ready = () => { if (!on) return null; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tone(freq, at, len, type = 'sine', vol = 0.12, to = freq) {
  const c = ready(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
}
function noise(len, vol, freq, attack) {
  const c = ready(); if (!c) return;
  const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.6;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(c.destination); s.start(t);
}
/** The murmur of the crowd under a match, louder for a bigger gate. Returns a function that fades it out. */
export function ambience(size) {
  const c = ready(); if (!c) return () => {};
  const n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let v = 0;
  for (let i = 0; i < n; i++) { v = v * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = v * 6 * (0.7 + 0.3 * Math.sin(i / n * Math.PI * 4)); }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5; g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.03 + 0.09 * size, c.currentTime + 1.2);
  s.connect(f).connect(g).connect(c.destination); s.start();
  return () => { try { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0.0001, c.currentTime, 0.25); s.stop(c.currentTime + 1.5); } catch {} };
}
export const play = {
  coin: () => { tone(880, 0, 0.09, 'square', 0.04); tone(1320, 0.07, 0.16, 'square', 0.04); },
  build: () => { [0, 0.13, 0.26].forEach(t => tone(190, t, 0.07, 'triangle', 0.2, 90)); },
  whistle: () => { tone(2300, 0, 0.16, 'square', 0.03, 2380); tone(2300, 0.22, 0.35, 'square', 0.03, 2350); },
  goal: () => { noise(2.2, 0.4, 750, 0.12); },
  groan: () => { noise(0.9, 0.14, 300, 0.1); },
  ooh: () => { noise(0.7, 0.12, 620, 0.15); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.25, 'triangle', 0.12)); },
  tap: () => { tone(420, 0, 0.05, 'triangle', 0.06, 300); },
};
