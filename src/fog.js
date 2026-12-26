// Condensation on the window: a small grid of fog and water that both the rules and the shader read.
// One grid covers the whole window (2.70 m by 0.95 m).

export const W = 432, H = 152, GLASS = { w: 2.7, h: .95 };
const PANE = [Math.round(W * (.69 / 2.7)), Math.round(W * (2.01 / 2.7))];   // columns of the centre pane

export class Fog {
  constructor() {
    this.fog = new Float32Array(W * H); this.wet = new Float32Array(W * H); this.hold = new Float32Array(W * H);
    this.data = new Uint8Array(W * H * 4); this.drips = []; this.rate = .02; this.low = 0; this.cover = 0; this.strokes = []; this.seed = 7; this.fade = 0;
    this.grain = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.grain[y * W + x] = .75 + .25 * Math.sin(x * .13 + 2 * Math.sin(y * .11)) * Math.cos(y * .17 + x * .031);
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  fill(v) { this.fog.fill(v); this.hold.fill(0); this.wet.fill(0); this.drips.length = 0; this.strokes.length = 0; }

  // Remove fog in a soft disc. u, v run 0 to 1 from the bottom left. keep: seconds the mark resists refogging.
  rub(u, v, r = .045, amount = 1, keep = 0, wet = 1) {
    const cx = u * W, cy = v * H, R = r * H / GLASS.h * 1, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(H - 1, Math.ceil(cy + R));
    let took = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / R; if (d > 1) continue;
      const k = amount * Math.min(1, (1 - d) * 2.4), i = y * W + x, was = this.fog[i], now = Math.min(was, 1 - k);
      took += was - now; this.fog[i] = now; if (wet) this.wet[i] = Math.min(1, this.wet[i] + k * .5 * was); if (keep) this.hold[i] = Math.max(this.hold[i], keep);
    }
    return took;
  }

  wipe(u0, v0, u1, v1, r = .06) {
    const dx = (u1 - u0) * GLASS.w, dy = (v1 - v0) * GLASS.h, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * .4))); let took = 0;
    for (let i = 1; i <= n; i++) took += this.rub(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n, r);
    if (took > 6 && this.rnd() < .3 && this.drips.length < 26) this.drips.push({ x: u1 * W + (this.rnd() - .5) * 8, y: v1 * H - r * H * .8, v: 0, s: 5 + this.rnd() * 9, r: 1.5 + this.rnd() });
    return took;
  }

  // Stamp a picture (Float32Array alpha, size n) as cleared glass: a palm.
  stamp(img, n, u, v, size, keep = 20, flip = false) {
    const w = size * W / GLASS.w, h = size * H / GLASS.h, cx = u * W, cy = v * H;
    for (let y = Math.floor(cy - h / 2); y < cy + h / 2; y++) for (let x = Math.floor(cx - w / 2); x < cx + w / 2; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      let sx = (x - cx) / w + .5; if (flip) sx = 1 - sx; const sy = .5 - (y - cy) / h, a = img[Math.min(n - 1, sy * n | 0) * n + Math.min(n - 1, sx * n | 0)], i = y * W + x;
      this.fog[i] = Math.min(this.fog[i], 1 - a * .95); if (a > .3) { this.hold[i] = Math.max(this.hold[i], keep); }
    }
  }

  // Queue a word to be written by an unseen finger, a few points per step.
  write(word, u, v, size, { speed = .55, keep = 40 } = {}) {
    const step = size * .78, total = word.length * step; let x = u - total / GLASS.w / 2;
    for (const c of word.toUpperCase()) {
      for (const line of GLYPH[c] || []) this.strokes.push({ pts: line.map(([a, b]) => [x + a * size * .58 / GLASS.w, v + (b - .5) * size / GLASS.h]), i: 0, f: 0, r: Math.max(.014, size * .115), speed, keep });
      x += step / GLASS.w;
    }
  }
  get writing() { return this.strokes.length > 0; }

  step(dt) {
    // The finger.
    let left = dt, moved = 0;
    while (this.strokes.length && left > 0) {
      const s = this.strokes[0], a = s.pts[s.i], b = s.pts[s.i + 1];
      if (!b) { this.rub(a[0], a[1], s.r, 1, s.keep, 0); this.strokes.shift(); left -= .09; continue; }
      const len = Math.hypot((b[0] - a[0]) * GLASS.w, (b[1] - a[1]) * GLASS.h) || .001, go = Math.min(1 - s.f, left * s.speed / len, s.r * .6 / len);
      s.f += go; left -= go * len / s.speed; moved = 1; this.rub(a[0] + (b[0] - a[0]) * s.f, a[1] + (b[1] - a[1]) * s.f, s.r, 1, s.keep, 0);
      if (s.f >= .999) { s.i++; s.f = 0; if (s.i >= s.pts.length - 1) this.strokes.shift(); }
    }
    // Water running down.
    this.drips = this.drips.filter(d => {
      if (d.s <= 0 || d.y < 1) return false;
      d.v += ((this.rnd() < .06 ? 0 : 24 + this.rnd() * 38) - d.v) * Math.min(1, dt * 3); const y1 = d.y - d.v * dt;
      for (let y = d.y; y >= y1; y -= .7) { this.rub(d.x / W, y / H, d.r * GLASS.h / H * 1.1, .9, 0, 1); d.x += (this.rnd() - .5) * .35; }
      d.y = y1; d.s -= dt * (1 + d.v * .04); return true;
    });
    // Breath coming back. `low` makes it rise from the bottom of the pane.
    const { fog, wet, hold, data, grain } = this; let sum = 0, cells = 0;
    for (let y = 0; y < H; y++) {
      const v = y / H, lift = 1 + this.low * (2.4 * Math.max(0, 1 - v * 1.7) - .55 * v);
      for (let x = 0; x < W; x++) {
        const i = y * W + x; if (this.fade) fog[i] = Math.max(0, fog[i] - dt * this.fade * (.6 + grain[i] * .5));
        else if (hold[i] > 0) hold[i] -= dt;
        else if (fog[i] < 1) {
          const l = x ? fog[i - 1] : fog[i], r = x < W - 1 ? fog[i + 1] : fog[i], d = y ? fog[i - W] : fog[i], u = y < H - 1 ? fog[i + W] : fog[i];
          fog[i] = Math.min(1, fog[i] + dt * (this.rate * lift * grain[i] + ((l + r + d + u) * .25 - fog[i]) * .5));
        }
        wet[i] = Math.max(0, wet[i] - dt * .035);
        if (x >= PANE[0] && x < PANE[1]) { sum += fog[i]; cells++; }
        const j = i * 4; data[j] = fog[i] * 255; data[j + 1] = wet[i] * 255; data[j + 3] = 255;
      }
    }
    this.cover = sum / cells; return moved;
  }
}

// A shaky single-line alphabet for a finger on glass. Units run 0 to 1, y up.
const L = (...p) => p.map(s => s.split(' ').map(q => q.split(',').map(Number)));
const GLYPH = {
  A: L('0,0 .5,1 1,0', '.2,.4 .82,.38'), B: L('0,0 0,1 .7,.95 .8,.7 .1,.52 .85,.4 .9,.12 0,0'), C: L('.95,.85 .5,1 .05,.6 .1,.2 .55,0 1,.15'), D: L('0,0 0,1 .6,.9 1,.5 .6,.08 0,0'),
  E: L('.95,1 0,.97 0,0 1,.04', '0,.5 .75,.54'), F: L('.95,1 0,.97 0,0', '0,.52 .7,.56'), G: L('.95,.85 .5,1 .05,.6 .1,.15 .6,0 .95,.2 .95,.45 .6,.45'), H: L('0,1 .02,0', '1,1 .97,0', '0,.52 1,.48'),
  I: L('.5,1 .48,0'), K: L('0,1 .02,0', '.9,1 .05,.45 1,0'), L: L('0,1 .02,0 .9,.03'), M: L('0,0 .08,1 .5,.4 .95,1 1,0'), N: L('0,0 .02,1 .95,0 1,1'), O: L('.5,1 .05,.65 .1,.2 .5,0 .95,.3 .9,.8 .5,1'),
  P: L('0,0 .02,1 .8,.93 .85,.62 .05,.48'), R: L('0,0 .02,1 .8,.93 .8,.62 .05,.5 .95,0'), S: L('.9,.88 .45,1 .08,.75 .85,.35 .6,.02 .05,.12'), T: L('0,.98 1,1', '.5,1 .48,0'), U: L('0,1 .05,.2 .5,0 .95,.2 1,1'),
  V: L('0,1 .5,0 1,1'), W: L('0,1 .25,0 .5,.6 .75,0 1,1'), Y: L('0,1 .5,.5 1,1', '.5,.5 .48,0'), J: L('.8,1 .78,.2 .4,0 .05,.2'), X: L('0,1 1,0', '1,1 0,0'), Z: L('0,.97 1,1 0,0 1,.03'), Q: L('.5,1 .05,.65 .1,.2 .5,0 .95,.3 .9,.8 .5,1', '.6,.3 1,-.05'),
  '1': L('.2,.8 .5,1 .5,0'), '2': L('.05,.8 .5,1 .9,.72 0,0 1,.03'), '3': L('.05,.9 .7,1 .75,.65 .3,.52 .9,.4 .7,.02 0,.1'), '4': L('.7,0 .7,1 0,.3 1,.32'), '5': L('.9,1 .15,.98 .1,.55 .7,.6 .9,.25 .55,0 .05,.1'), '?': L('.05,.8 .5,1 .9,.72 .5,.45 .5,.25', '.5,.04 .52,.0'), ' ': [],
};
