// The moving picture of the match: 22 players and a ball following what the engine says is happening.
const SHAPES = { '4-4-2': [4, 4, 2], '4-3-3': [4, 3, 3], '5-3-2': [5, 3, 2] };
const shape = f => { const out = [[0.04, 0.5]]; SHAPES[f].forEach((n, i) => { for (let j = 0; j < n; j++) out.push([0.2 + i * 0.19, (j + 1) / (n + 1)]); }); return out; };

export class MatchView {
  constructor(canvas, { mine, theirs, home, formation, live, sky = 'clear', night = false, crowd = 5000 }) {
    Object.assign(this, { c: canvas, x: canvas.getContext('2d'), mine, theirs, home, live, sky, night });
    const dpr = Math.min(3, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr; this.x.scale(dpr, dpr); this.w = w; this.h = h;
    this.dir = home ? 1 : -1; // which way you attack
    this.men = [...shape(formation).map(p => ({ side: 0, p })), ...shape('4-4-2').map(p => ({ side: 1, p }))].map(m => ({ ...m, x: 0.5, y: 0.5, j: Math.random() * 6 }));
    this.ball = { x: 0.5, y: 0.5 }; this.aim = { x: 0.5, y: 0.5 }; this.flash = 0; this.bits = [];
    this.full = Math.max(.12, Math.min(1, Math.log10(Math.max(41, crowd) / 40) / 2.1)); // a few dozen people leave gaps, a few thousand fill it
    this.fans = Array.from({ length: Math.ceil(w / 5) * 4 }, () => Math.random());
    this.men.forEach(m => Object.assign(m, this.spot(m)));
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = t => { if (!canvas.isConnected) return; this.draw(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  /** Where a player wants to be: their place in the shape, dragged towards the ball. */
  spot(m) {
    const right = (m.side === 0) === (this.dir === 1);
    let x = right ? m.p[0] : 1 - m.p[0], y = m.p[1];
    const pull = m.p[0] < 0.1 ? 0.04 : 0.32;
    return { x: x + (this.ball.x - 0.42 * (right ? 1 : 0) - 0.58 * (right ? 0 : 1)) * pull * 1.3, y: y + (this.ball.y - y) * pull * 0.6 };
  }
  goalX(side) { return (side === 0) === (this.dir === 1) ? 0.985 : 0.015; }
  /** The ball spends each minute mostly in the half that whoever has it is attacking. */
  minute() {
    if (this.lock) return;
    const x = 0.32 + Math.random() * 0.52, up = this.live.has === undefined || this.goalX(this.live.has) > 0.5;
    this.aim = { x: up ? x : 1 - x, y: 0.12 + Math.random() * 0.76 };
  }
  event(e) {
    this.lock = true;
    const gx = this.goalX(e.side);
    this.aim = { x: gx, y: e.goal ? 0.44 + Math.random() * 0.12 : Math.random() < 0.5 ? 0.3 : 0.7 };
    if (e.goal) { this.flash = 1; this.cheer = e.side === 0; if (e.side === 0 && !this.still) this.bits = Array.from({ length: 70 }, () => ({ x: gx, y: 0.5, vx: (Math.random() - 0.5) * 0.03, vy: -Math.random() * 0.035, c: Math.random() < 0.5 ? this.mine.main : this.mine.trim, life: 1 })); }
    clearTimeout(this.t); this.t = setTimeout(() => { this.lock = false; this.aim = { x: 0.5, y: 0.5 }; }, e.goal ? 1000 : 350);
  }
  danger(side) { this.lock = true; const g = this.goalX(side); this.aim = { x: g + (g > 0.5 ? -0.14 : 0.14), y: 0.5 }; }
  release() { this.lock = false; }
  draw(t) {
    const { x: g, w, h } = this, top = 32, foot = 34, ph = h - top - foot, mid = w / 2;
    // Seen from the main stand: the far touchline is shorter than the near one.
    const M = (x, y) => [mid + (x - 0.5) * (w - 20) * (0.8 + 0.2 * y), top + y * ph];
    // Grass, lines and goals never change, so they are drawn once and copied.
    if (!this.back) {
      const c = this.back = document.createElement('canvas'); c.width = this.c.width; c.height = this.c.height;
      const b = c.getContext('2d'); b.scale(c.width / w, c.height / h); this.pitch(b, M, w, h, top, foot); this.crowd(b, 0);
    }
    g.drawImage(this.back, 0, 0, w, h);
    if (this.flash > 0 && !this.still) { g.fillStyle = '#10261a'; g.fillRect(0, 0, w, top - 6); this.crowd(g, Math.abs(Math.sin(t / 70)) * 3); }
    const k = this.lock ? 0.16 : 0.07, bx = this.ball.x; this.ball.x += (this.aim.x - this.ball.x) * k; this.ball.y += (this.aim.y - this.ball.y) * k;
    const speed = Math.abs(this.ball.x - bx) * 100;
    for (const m of this.men) { const s = this.spot(m); m.vx = (s.x - m.x) * 0.05; m.x += m.vx; m.y += (s.y - m.y) * 0.05; }
    for (const m of [...this.men].sort((a, b) => a.y - b.y)) {
      const [a0, b0] = M(m.x, m.y), a = a0 + Math.sin(t / 420 + m.j) * 2, b = b0 + Math.cos(t / 510 + m.j) * 1.5, z = (0.85 + 0.3 * m.y) * Math.min(1.35, ph / 190), kit = m.side ? this.theirs : this.mine;
      const run = this.still ? 0 : Math.sin(t / 90 + m.j) * Math.min(1, Math.abs(m.vx) * 900 + .25) * 2.2;
      g.save(); g.translate(a, b); g.scale(z, z);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(1, 1, 5.5, 2.2, 0, 0, 7); g.fill();
      g.strokeStyle = m.skin ??= ['#f0c9a4', '#c78f63', '#7c4e30'][Math.floor(m.j) % 3]; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-1.4, -4); g.lineTo(-1.4 - run, 0); g.moveTo(1.4, -4); g.lineTo(1.4 + run, 0); g.stroke();
      g.fillStyle = kit.trim; g.fillRect(-2.8, -6.5, 5.6, 3);
      g.fillStyle = m.p[0] < 0.1 ? (m.side ? '#8ee07a' : '#f39b2d') : kit.main; g.beginPath(); g.moveTo(-4.6, -10); g.lineTo(-2, -12.8); g.lineTo(2, -12.8); g.lineTo(4.6, -10); g.lineTo(3, -9); g.lineTo(3, -6); g.lineTo(-3, -6); g.lineTo(-3, -9); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .6; g.stroke();
      g.fillStyle = m.skin; g.beginPath(); g.arc(0, -15, 2.5, 0, 7); g.fill(); g.fillStyle = '#2a1c14'; g.beginPath(); g.arc(0, -15.6, 2.5, Math.PI, 0); g.fill();
      g.restore();
    }
    const [sx, sy] = M(this.ball.x, this.ball.y), lift = this.still ? 0 : Math.min(10, speed * 9);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(sx + 1, sy + 1, 3.4, 1.6, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 1; g.beginPath(); g.arc(sx, sy - 3 - lift, 3.4, 0, 7); g.fill(); g.stroke();
    this.weather(g, w, top, ph, t);
    this.momentum(g, w, h, foot);
    this.bits = this.bits.filter(b => (b.life -= 0.012) > 0);
    for (const b of this.bits) { b.x += b.vx * .4; b.y += b.vy * .5; b.vy += 0.0011; const [a, c] = M(b.x, b.y); g.fillStyle = b.c; g.fillRect(a, c, 4, 4); }
    if (this.flash > 0) {
      if (!this.still) { g.globalAlpha = Math.min(1, this.flash * 2); g.fillStyle = this.cheer ? this.mine.main : '#0c1f13'; g.fillRect(0, top + ph * .34, w, ph * .32); g.fillStyle = this.cheer ? this.mine.ink || '#fff' : '#fff'; g.font = `800 ${Math.round(ph * .27)}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.cheer ? 'GOAL!' : 'THEY SCORE', mid, top + ph * .51); g.globalAlpha = 1; }
      this.flash -= 0.012;
    }
  }
  crowd(g, hop) {
    this.fans.forEach((r, i) => { const row = i % 4, col = (i - row) / 4; if ((r * 7919 + row * .13) % 1 > this.full) { if (hop) return; g.fillStyle = '#1d3a29'; g.fillRect(col * 5 + (row % 2) * 2.5 - 1.5, 5 + row * 6, 3, 1.5); return; } g.fillStyle = r < 0.5 ? this.mine.main : r < 0.7 ? this.mine.trim : r < 0.85 ? '#d9d3c3' : '#55606b'; g.beginPath(); g.arc(col * 5 + (row % 2) * 2.5, 4 + row * 6 - (r > 0.3 ? hop : 0), 2.3, 0, 7); g.fill(); });
  }
  pitch(g, M, w, h, top, foot) {
    const path = (pts, close) => { g.beginPath(); pts.forEach((p, i) => { const [a, b] = M(...p); i ? g.lineTo(a, b) : g.moveTo(a, b); }); if (close) g.closePath(); };
    g.fillStyle = '#10261a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9ecec'; g.fillRect(0, top - 6, w, 3);
    g.fillStyle = '#357f38'; g.beginPath(); g.moveTo(0, top - 3); g.lineTo(w, top - 3); g.lineTo(w, h - foot + 8); g.lineTo(0, h - foot + 8); g.fill();
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#3f9340' : '#4aa349'; path([[i / 12, 0], [(i + 1) / 12, 0], [(i + 1) / 12, 1], [i / 12, 1]], true); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5;
    for (const l of [[[0, 0], [1, 0], [1, 1], [0, 1]], [[0.5, 0], [0.5, 1]], [[0, .2], [.15, .2], [.15, .8], [0, .8]], [[1, .2], [.85, .2], [.85, .8], [1, .8]]]) { path(l, l.length === 4 && l[0][0] === 0 && l[0][1] === 0); g.stroke(); }
    path(Array.from({ length: 33 }, (_, i) => [.5 + .1 * Math.cos(i * Math.PI / 16), .5 + .17 * Math.sin(i * Math.PI / 16)]), true); g.stroke();
    for (const side of [0, 1]) { const [a, b] = M(side, .42), [c, d] = M(side, .58), o = side ? 5 : -5; g.fillStyle = 'rgba(255,255,255,.35)'; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(a, b); g.lineTo(a + o, b - 9); g.lineTo(c + o, d - 11); g.lineTo(c, d); g.closePath(); g.fill(); g.stroke(); }
  }
  weather(g, w, top, ph, t) {
    if (this.night) { const l = g.createRadialGradient(w / 2, top + ph / 2, ph * .25, w / 2, top + ph / 2, w * .62); l.addColorStop(0, 'rgba(255,240,190,.08)'); l.addColorStop(1, 'rgba(5,14,40,.42)'); g.fillStyle = l; g.fillRect(0, 0, w, top + ph + 8); }
    if (this.sky === 'clear') return;
    const snow = this.sky === 'snow', n = snow ? 70 : 90, time = this.still ? 0 : t; g.fillStyle = 'rgba(255,255,255,.85)'; g.strokeStyle = 'rgba(205,225,240,.45)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < n; i++) { const r = this.fans[i], q = this.fans[i + n], x = (r * w + time * (snow ? .008 + q * .012 : .05)) % w, y = (q * 997 + time * (snow ? .045 + (i % 5) * .008 : .55)) % (top + ph); if (snow) { g.moveTo(x + 1.6, y); g.arc(x, y, 1.6, 0, 7); } else { g.moveTo(x, y); g.lineTo(x + 1.5, y + 11); } }
    snow ? g.fill() : g.stroke();
  }
  /** Who has been on top: bars above the line are you, below are them. */
  momentum(g, w, h, foot) {
    const y = h - foot / 2 + 3, step = (w - 20) / 90;
    g.fillStyle = '#10261a'; g.fillRect(0, h - foot + 8, w, foot); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(10, y, w - 20, 1);
    const v = new Float32Array(92); // each chance swells over a few minutes either side
    for (const e of this.live.events) if (!e.sub && !e.card) for (let d = -3; d <= 3; d++) if (v[e.min + d] !== undefined) v[e.min + d] += (e.side ? -1 : 1) * (e.goal ? 1.5 : e.big ? 1.2 : 0.8) * (1 - Math.abs(d) / 4);
    for (let i = 1; i <= this.live.min; i++) { const n = Math.max(-1, Math.min(1, v[i])) * 10; g.fillStyle = n > 0 ? this.mine.main === '#1b1b1b' ? '#fff' : this.mine.trim : '#c4d3c8'; g.fillRect(10 + (i - 1) * step, n > 0 ? y - n : y + 1, Math.max(1, step - 1), Math.abs(n)); }
    for (const e of this.live.events) if (e.goal) { g.fillStyle = '#fff'; g.beginPath(); g.arc(10 + (e.min - .5) * step, e.side ? y + 9 : y - 8, 2.6, 0, 7); g.fill(); }
  }
}
/** A strip for the other side that never clashes with yours. */
export function awayKit(name, mine) {
  const all = [['#f2f2f2', '#222222'], ['#1d6fb8', '#ffffff'], ['#d23b2f', '#ffffff'], ['#f2c12e', '#1b1b1b'], ['#2b2b2b', '#ffffff'], ['#7b3fa0', '#ffffff'], ['#1c8a5a', '#ffffff']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = rgb(mine.main), ok = all.filter(([m]) => rgb(m).reduce((t, v, i) => t + Math.abs(v - a[i]), 0) > 190);
  const n = [...name].reduce((t, c) => t + c.charCodeAt(0), 0), [main, trim] = ok[n % ok.length];
  return { main, trim };
}
