// ALL CLEAR: every sound in the game, synthesized. No files, no network, no dependencies.
//
// How it is put together
//   1. Struck, scraped and breathed sounds are computed once into AudioBuffers (see "Baked sounds"),
//      so playing one costs two or three nodes. They are baked one at a time after unlock().
//   2. Beds (wind, hum, dread) are a few live nodes steered by setTargetAtTime.
//   3. tick() runs ten times a second and schedules irregular things a little ahead of time:
//      gusts, breaths, creaks, stove ticks, footsteps, the telephone and the music.
//   4. Everything goes  zone -> bus -> compressor -> shaper -> volume. The shaper's curve tops out at
//      0.69, so the output cannot pass -3.2 dBFS whatever is thrown at it.

const TAU = Math.PI * 2;
const CEILING = 0.69;
const LOOP_RATE = 24000; // long loops do not need the full rate
const LOOKAHEAD = 0.4;

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const lerp = (a, b, t) => a + (b - a) * t;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ Offline DSP kit

// State-variable filter. kind: 'lp' | 'bp' | 'hp'. bp has unity gain at the centre.
function filter(sr, kind, f, q = 0.7) {
  let s1 = 0, s2 = 0, g, k, a1;
  const set = (freq) => {
    g = Math.tan(Math.PI * Math.min(freq, sr * 0.45) / sr);
    k = 1 / q;
    a1 = 1 / (1 + g * (g + k));
  };
  set(f);
  const run = (x) => {
    const v1 = a1 * (s1 + g * (x - s2));
    const v2 = s2 + g * v1;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    return kind === 'lp' ? v2 : kind === 'bp' ? v1 * k : x - k * v1 - v2;
  };
  run.set = set;
  return run;
}

// Decaying partials: modes = [[hz, amp, t60], ...]
function strike(out, sr, at, modes, gain = 1) {
  const start = Math.max(0, Math.round(at * sr));
  for (const [f, amp, t60] of modes) {
    if (f > sr * 0.45) continue;
    const r = Math.exp(-6.91 / (t60 * sr));
    const w = TAU * f / sr;
    const c = 2 * r * Math.cos(w), d = r * r;
    let y2 = 0, y1 = gain * amp * r * Math.sin(w);
    const end = Math.min(out.length, start + Math.round(t60 * 1.4 * sr));
    for (let i = start + 1; i < end; i++) {
      out[i] += y1;
      const y = c * y1 - d * y2;
      y2 = y1;
      y1 = y;
    }
  }
}

// Add a layer so that its loudest point is exactly `gain`, whatever the filters did to it.
function mixIn(out, start, layer, gain) {
  let max = 1e-9;
  for (const x of layer) max = Math.max(max, Math.abs(x));
  for (let i = 0; i < layer.length; i++) out[start + i] += layer[i] * gain / max;
}

// Filtered noise with a shape: env(0..1) over dur seconds; f may be a number or a function of 0..1
function hiss(out, sr, rnd, at, dur, kind, f, q, gain, env) {
  const start = Math.max(0, Math.round(at * sr));
  const n = Math.min(out.length - start, Math.round(dur * sr));
  const moving = typeof f === 'function';
  const flt = filter(sr, kind, moving ? f(0) : f, q);
  const layer = new Float32Array(Math.max(0, n));
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if (moving && (i & 63) === 0) flt.set(f(u));
    layer[i] = flt(rnd() * 2 - 1) * env(u);
  }
  mixIn(out, start, layer, gain);
}
const hit = (u) => Math.min(1, u * 60) * Math.exp(-6 * u) * (1 - u);
const swell = (u) => Math.sin(Math.PI * u) ** 2;

// Stick-slip: a run of tiny slips through resonances. Creaks, hinges, squeaks.
function scrape(out, sr, rnd, at, dur, rate, modes, q, gain, env, rough = 0.35) {
  const start = Math.round(at * sr);
  const n = Math.min(out.length - start, Math.round(dur * sr));
  const flts = modes.map(([f]) => filter(sr, 'bp', f, q));
  const layer = new Float32Array(Math.max(0, n));
  let phase = 0, jitter = 1;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    phase += rate(u) * jitter / sr;
    let x = (rnd() - 0.5) * 0.04;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + (rnd() - 0.5) * rough * 2;
      x += 0.6 + rnd() * 0.8;
    }
    let y = 0;
    for (let m = 0; m < flts.length; m++) y += flts[m](x) * modes[m][1];
    layer[i] = y * env(u);
  }
  mixIn(out, start, layer, gain);
}

// Steady partial with a slowly moving level. Whole cycles per loop make it seamless.
function tone(out, sr, f, amp, phase = 0) {
  const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w);
  let s = Math.sin(phase), c = Math.cos(phase);
  let a = amp(0), step = 0;
  for (let i = 0; i < out.length; i++) {
    if (i % 64 === 0) step = (amp(Math.min(1, (i + 64) / out.length)) - a) / 64;
    out[i] += s * a;
    a += step;
    const ns = s * cw + c * sw;
    c = c * cw - s * sw;
    s = ns;
  }
}

// Take out rumble below 28 Hz, set the peak, and close both ends.
function finish(chans, sr, { peak = 1, fadeIn = 0.001, fadeOut = 0.03, loop = false } = {}) {
  let max = 1e-9;
  for (const ch of chans) {
    if (!loop) {
      const hp = filter(sr, 'hp', 28, 0.7);
      for (let i = 0; i < ch.length; i++) ch[i] = hp(ch[i]);
      const a = Math.max(1, Math.round(fadeIn * sr)), b = Math.round(fadeOut * sr);
      for (let i = 0; i < a; i++) ch[i] *= i / a;
      for (let i = 0; i < b; i++) ch[ch.length - 1 - i] *= i / b;
    }
    for (let i = 0; i < ch.length; i++) max = Math.max(max, Math.abs(ch[i]));
  }
  for (const ch of chans) for (let i = 0; i < ch.length; i++) ch[i] *= peak / max;
  return { chans, sr };
}

const mono = (sr, sec, seed, draw, opts) => {
  const out = new Float32Array(Math.round(sr * sec));
  draw(out, seeded(seed));
  return finish([out], sr, opts);
};

// ------------------------------------------------------------------ Baked sounds

const iron = (k, len = 1) => [
  [212 * k, 0.5, 0.5 * len], [387 * k, 0.6, 0.6 * len], [731 * k, 0.5, 0.55 * len],
  [1187 * k, 0.34, 0.42 * len], [1913 * k, 0.2, 0.3 * len], [3022 * k, 0.1, 0.16 * len],
];
const wood = (k, len = 1) => [
  [92 * k, 1, 0.16 * len], [171 * k, 0.8, 0.13 * len], [298 * k, 0.55, 0.1 * len],
  [463 * k, 0.32, 0.07 * len], [820 * k, 0.14, 0.04 * len],
];
const gong = (f, len = 1) => [
  [f, 1, 2.3 * len], [f * 1.0035, 0.45, 2.1 * len], [f * 2.71, 0.5, 1.15 * len],
  [f * 5.18, 0.24, 0.5 * len], [f * 8.3, 0.09, 0.2 * len],
];

const BAKE = {
  bellTunnel: (sr) => mono(sr, 2.8, 11, (o, r) => {
    strike(o, sr, 0, gong(1108));
    hiss(o, sr, r, 0, 0.03, 'hp', 3200, 0.7, 0.12, hit);
  }),
  bellOwn: (sr) => mono(sr, 2.3, 12, (o, r) => {
    strike(o, sr, 0, wood(1.7, 0.6), 0.35); // the plunger going home
    strike(o, sr, 0.035, gong(831, 0.8), 0.8);
    hiss(o, sr, r, 0.035, 0.02, 'bp', 2400, 0.7, 0.08, hit);
  }),

  lever: (sr, n, pulled) => mono(sr, 1.35, 40 + n * 2 + pulled, (o, r) => {
    const k = [1.12, 0.94, 1.04, 0.86, 0.99, 1.18][n - 1] * (pulled ? 1 : 1.05);
    const travel = (pulled ? 0.36 : 0.29) + n * 0.013;
    // catch handle squeezed
    strike(o, sr, 0, [[1420 * k, 0.5, 0.05], [2710 * k, 0.35, 0.05], [4300 * k, 0.15, 0.03]], 0.32);
    // lever sweeping through the quadrant
    hiss(o, sr, r, 0.05, travel, 'bp', (u) => (420 + 700 * u) * k, 1.4, 0.3, (u) => u ** 0.7 * (0.7 + 0.3 * Math.sin(u * 90)));
    hiss(o, sr, r, 0.05, travel, 'lp', 130, 0.8, 0.55, (u) => Math.sin(Math.PI * u ** 1.4));
    scrape(o, sr, r, 0.07, travel * 0.8, (u) => 26 + 34 * u, [[640 * k, 1], [1530 * k, 0.5]], 5, 0.22, swell);
    // the stop
    const t = 0.05 + travel;
    strike(o, sr, t, [[61 * k, 1, 0.26], [113 * k, 0.9, 0.22]], 0.9);
    strike(o, sr, t, iron(k, 0.7), 0.62);
    hiss(o, sr, r, t, 0.09, 'lp', 1100, 0.7, 0.9, hit);
    strike(o, sr, t + 0.055, iron(k * 1.02, 0.4), 0.2);
    strike(o, sr, t + 0.12, [[1510 * k, 0.5, 0.07], [2890 * k, 0.4, 0.06]], 0.24); // catch drops
  }),
  leverJam: (sr, n) => mono(sr, 0.85, 60 + n, (o, r) => {
    const k = [1.12, 0.94, 1.04, 0.86, 0.99, 1.18][n - 1];
    strike(o, sr, 0, [[1420 * k, 0.5, 0.05], [2710 * k, 0.3, 0.04]], 0.3);
    strike(o, sr, 0.09, iron(k * 0.9, 0.22), 0.8);
    strike(o, sr, 0.09, [[74 * k, 1, 0.14]], 0.8);
    hiss(o, sr, r, 0.09, 0.05, 'lp', 900, 0.7, 0.8, hit);
    scrape(o, sr, r, 0.13, 0.32, (u) => 60 - 30 * u, [[310 * k, 1], [905 * k, 0.5]], 7, 0.35, swell);
    strike(o, sr, 0.46, iron(k, 0.2), 0.34);
    strike(o, sr, 0.53, iron(k * 1.05, 0.16), 0.16);
  }),
  wireRun: (sr) => mono(sr, 2, 71, (o, r) => {
    hiss(o, sr, r, 0, 0.8, 'bp', (u) => 2600 - 1500 * u, 3, 0.22, (u) => swell(u) * (0.6 + 0.4 * Math.sin(u * 160)));
    strike(o, sr, 0.03, [[187, 0.4, 0.9], [377, 0.3, 0.8], [571, 0.3, 0.7], [1149, 0.16, 0.4]], 0.35);
    for (let i = 0; i < 5; i++) strike(o, sr, 0.1 + i * 0.13 + r() * 0.04, [[1300 + r() * 900, 0.4, 0.06]], 0.13); // pulleys
    strike(o, sr, 0.85, iron(0.82), 0.6);
    strike(o, sr, 0.97, iron(0.85, 0.6), 0.2);
  }),

  signalArm: (sr, clear) => mono(sr, 2.2, 80 + clear, (o, r) => {
    strike(o, sr, 0.05, [[233, 0.5, 0.8], [467, 0.3, 0.7], [941, 0.2, 0.4]], 0.4);
    scrape(o, sr, r, 0.12, 0.4, (u) => (clear ? 60 + 50 * u : 110 - 50 * u), [[720, 1], [1330, 0.7], [2100, 0.3]], 9, 0.35, swell);
    const t = clear ? 0.56 : 0.44;
    strike(o, sr, t, iron(clear ? 1.22 : 0.98), 0.8);
    hiss(o, sr, r, t, 0.05, 'lp', 1500, 0.7, 0.4, hit);
    strike(o, sr, t + 0.13, iron(clear ? 1.24 : 1, 0.7), 0.34);
    strike(o, sr, t + 0.21, iron(clear ? 1.25 : 1.01, 0.5), 0.15);
  }),
  points: (sr, toSpur) => mono(sr, 2, 90 + toSpur, (o, r) => {
    const k = toSpur ? 0.72 : 0.8;
    hiss(o, sr, r, 0, 0.5, 'bp', (u) => 260 + 240 * u, 1.6, 0.4, (u) => swell(u) * (0.5 + 0.5 * Math.abs(Math.sin(u * 40))));
    scrape(o, sr, r, 0.05, 0.42, (u) => 34 + 40 * u, [[430, 1], [990, 0.5]], 6, 0.35, swell);
    for (const [t, g] of [[0.5, 1], [0.64, 0.62]]) { // one blade, then the other
      strike(o, sr, t, iron(k, 0.8), 0.7 * g);
      strike(o, sr, t, [[79 * k, 1, 0.25], [148 * k, 0.8, 0.2]], 0.6 * g);
      hiss(o, sr, r, t, 0.07, 'lp', 1000, 0.7, 0.6 * g, hit);
    }
  }),
  gate: (sr, open) => mono(sr, 3.2, 100 + open, (o, r) => {
    const hinge = [[318, 1], [587, 0.8], [1043, 0.45], [1720, 0.16]];
    const at = open ? 0.3 : 0.05;
    if (open) strike(o, sr, 0.05, iron(1.3, 0.35), 0.4);
    scrape(o, sr, r, at, 1.6, (u) => (open ? 74 + 60 * Math.sin(u * 2.6) : 120 - 62 * u) * (1 + 0.1 * Math.sin(u * 23)), hinge, 14, 0.75, (u) => Math.min(1, u * 8) * (1 - u) ** 0.5);
    const t = at + 1.6;
    strike(o, sr, t, iron(0.66, open ? 0.8 : 1.3), open ? 0.35 : 0.8);
    strike(o, sr, t, [[68, 1, 0.3]], open ? 0.25 : 0.6);
    if (!open) strike(o, sr, t + 0.19, iron(1.3, 0.35), 0.35);
  }),

  knockFloor: (sr) => mono(sr, 0.6, 111, (o, r) => {
    strike(o, sr, 0, wood(1, 1.5));
    strike(o, sr, 0, [[238, 0.6, 0.2], [407, 0.4, 0.14]], 0.8);
    hiss(o, sr, r, 0, 0.03, 'bp', 700, 0.8, 0.6, hit);
    hiss(o, sr, r, 0.03, 0.2, 'hp', 1800, 0.7, 0.03, hit); // dust off the joists
  }),
  knockDoor: (sr) => mono(sr, 0.5, 112, (o, r) => {
    strike(o, sr, 0, wood(1.75, 1.2));
    strike(o, sr, 0, [[612, 0.4, 0.08], [1130, 0.2, 0.04]], 0.9);
    hiss(o, sr, r, 0, 0.02, 'bp', 1700, 0.8, 0.5, hit);
    strike(o, sr, 0.022, [[1890, 0.4, 0.05]], 0.12); // latch jumps
  }),
  hatch: (sr) => mono(sr, 1.9, 113, (o, r) => {
    let t = 0;
    for (let i = 0; i < 9; i++) {
      const g = [0.45, 0.8, 0.5, 1, 0.7, 0.35, 0.9, 0.55, 0.3][i];
      strike(o, sr, t, wood(0.95 + r() * 0.15, 1.2), 0.8 * g);
      hiss(o, sr, r, t, 0.04, 'lp', 900, 0.7, 0.7 * g, hit);
      strike(o, sr, t + 0.018, iron(1.7 + r() * 0.3, 0.28), 0.3 * g); // the ring
      t += [0.13, 0.12, 0.24, 0.13, 0.12, 0.36, 0.12, 0.13, 0][i] * (0.9 + r() * 0.2);
    }
  }),
  bolt: (sr, shut) => mono(sr, 1.1, 120 + shut, (o, r) => {
    if (!shut) strike(o, sr, 0, iron(1.35, 0.25), 0.4);
    hiss(o, sr, r, 0.04, 0.3, 'bp', (u) => 900 + 900 * u, 1.8, 0.4, (u) => u ** 0.5 * (1 - u) ** 0.3);
    scrape(o, sr, r, 0.04, 0.3, (u) => 70 + 90 * u, [[830, 1], [1660, 0.6], [2700, 0.3]], 8, 0.4, swell);
    strike(o, sr, 0.35, iron(shut ? 1.08 : 1.3, 0.6), shut ? 0.9 : 0.5);
    if (shut) strike(o, sr, 0.35, wood(0.9), 0.7);
    hiss(o, sr, r, 0.35, 0.05, 'lp', 1400, 0.7, 0.5, hit);
    strike(o, sr, 0.43, iron(1.4, 0.3), 0.16);
  }),
  glassTouch: (sr) => mono(sr, 1.3, 130, (o, r) => {
    strike(o, sr, 0.02, [[84, 1, 0.22], [143, 0.7, 0.18], [266, 0.3, 0.16]], 0.8);
    hiss(o, sr, r, 0, 0.12, 'lp', 700, 0.7, 0.7, (u) => Math.min(1, u * 8) * (1 - u) ** 2);
    strike(o, sr, 0.03, [[1240, 0.12, 0.5], [2060, 0.06, 0.4]], 0.5); // the pane answers
    scrape(o, sr, r, 0.35, 0.6, (u) => 210 + 130 * u, [[640, 1], [1290, 0.6]], 6, 0.12, swell, 0.1); // skin settling
  }, { fadeIn: 0.006 }),

  creak: (sr, v) => mono(sr, 1.8, 140 + v, (o, r) => {
    const k = [1, 0.78, 1.24][v];
    const dur = [1.5, 1.1, 0.7][v];
    scrape(o, sr, r, 0.02, dur, (u) => (v === 1 ? 46 - 26 * u : 16 + 44 * u * u) * k, [[236 * k, 1], [512 * k, 0.8], [894 * k, 0.4], [1480 * k, 0.12]], 11, 1, (u) => Math.min(1, u * 6) * (1 - u) ** 0.8, 0.5);
    if (v !== 1) strike(o, sr, dur * 0.93, wood(1.4, 0.8), 0.25);
  }),
  stove: (sr, v) => mono(sr, 0.4, 150 + v, (o, r) => {
    const k = [1, 1.31][v];
    strike(o, sr, 0, [[1730 * k, 0.8, 0.12], [2840 * k, 0.5, 0.1], [4410 * k, 0.2, 0.05], [610 * k, 0.4, 0.08]]);
    hiss(o, sr, r, 0, 0.01, 'hp', 2000, 0.7, 0.2, hit);
  }),
  step: (sr, v) => mono(sr, 0.5, 160 + v, (o, r) => {
    // heel, then the roll forward: many small stones, and the boot's weight
    strike(o, sr, 0.01, [[71 + v * 5, 1, 0.12], [128, 0.5, 0.08]], 0.6);
    for (let i = 0; i < 26; i++) {
      const late = i > 11;
      const t = late ? 0.13 + r() * 0.15 : r() * r() * 0.1;
      hiss(o, sr, r, t, 0.012 + r() * 0.03, 'bp', 700 + r() * r() * 3800, 2.2, (late ? 0.5 : 0.9) * (0.3 + r()), hit);
    }
  }, { fadeIn: 0.004 }),
  // One in-and-out breath, unlooped. Five people, five sizes of chest. The later ones shiver.
  breath: (sr, who) => {
    const [size, inn, rest, out, shiver, pan] = [
      [1, 1.5, 0.3, 2.2, 0.1, -0.2], [1.17, 1.2, 0.22, 1.7, 0.4, 0.35], [0.86, 1.8, 0.42, 2.5, 0.15, 0.05],
      [1.3, 1, 0.18, 1.5, 0.55, -0.5], [0.95, 1.4, 0.35, 2.1, 0.3, 0.6]][who];
    const baked = mono(sr, inn + rest + out + 0.1, 170 + who, (o, r) => {
      const inEnv = (u) => u ** 1.3 * (1 - u) ** 0.5 * 2 * (1 - shiver * 0.6 * (0.5 + 0.5 * Math.sin(u * inn * 7.5 * TAU)));
      const outEnv = (u) => Math.min(1, u * 7) * (1 - u) ** 1.7 * (1 - shiver * (0.5 + 0.5 * Math.sin(u * out * 6.1 * TAU)));
      hiss(o, sr, r, 0, inn, 'bp', (u) => (640 + 260 * u) * size, 2.4, 0.8, inEnv);
      hiss(o, sr, r, 0, inn, 'bp', 1500 * size, 3, 0.4, inEnv);
      hiss(o, sr, r, inn + rest, out, 'bp', (u) => (590 - 190 * u) * size, 1.9, 1.15, outEnv);
      hiss(o, sr, r, inn + rest, out, 'bp', 1120 * size, 3, 0.45, outEnv);
    }, { fadeIn: 0.05, fadeOut: 0.1 });
    const [m] = baked.chans;
    const l = Math.cos((pan + 1) * Math.PI / 4), rr = Math.sin((pan + 1) * Math.PI / 4);
    return { sr, chans: [m.map((x) => x * l), m.map((x) => x * rr)] };
  },

  phoneRing: (sr) => mono(sr, 1.1, 180, (o, r) => {
    for (let i = 0; i < 11; i++) {
      strike(o, sr, i * 0.038, gong(i % 2 ? 1390 : 1170, 0.24), 0.5 + r() * 0.12);
      hiss(o, sr, r, i * 0.038, 0.01, 'bp', 2600, 1, 0.12, hit);
    }
  }),
  phoneUp: (sr) => mono(sr, 0.7, 181, (o, r) => {
    strike(o, sr, 0, [[520, 0.8, 0.05], [1140, 0.5, 0.05], [2200, 0.2, 0.03]], 0.8);
    hiss(o, sr, r, 0, 0.03, 'bp', 1200, 0.9, 0.6, hit);
    strike(o, sr, 0.07, [[1880, 0.5, 0.04], [3100, 0.2, 0.03]], 0.45); // cradle springs up
    strike(o, sr, 0.08, gong(1170, 0.2), 0.1);
    hiss(o, sr, r, 0.12, 0.5, 'bp', 1700, 1.2, 0.05, (u) => Math.min(1, u * 5) * (1 - u));
  }),
  phoneDown: (sr) => mono(sr, 1, 182, (o, r) => {
    strike(o, sr, 0, [[430, 1, 0.06], [930, 0.6, 0.05], [1750, 0.2, 0.04], [128, 0.8, 0.09]], 0.9);
    hiss(o, sr, r, 0, 0.035, 'bp', 900, 0.8, 0.7, hit);
    strike(o, sr, 0.075, [[510, 0.6, 0.05], [1100, 0.4, 0.04]], 0.5);
    strike(o, sr, 0.085, gong(1390, 0.3), 0.14); // the gongs hum on
  }),
  // Stick-slip of skin on wet glass, 2 s loop, meant to be played at different rates.
  squeak: () => {
    const sr = LOOP_RATE, r = seeded(190), n = sr * 2;
    const o = new Float32Array(n);
    let phase = 0, wob = 0, lvl = 0.5, aim = 0.5;
    const body = filter(sr, 'bp', 1500, 1.1);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      if (i % 900 === 0) aim = r() < 0.3 ? 0.06 : 0.35 + r() * 0.65;
      lvl += (aim - lvl) * 0.0016;
      wob += (r() - 0.5) * 0.012 - wob * 0.002;
      phase += (790 + 70 * Math.sin(u * TAU * 3) + 45 * Math.sin(u * TAU * 7)) * (1 + wob) / sr;
      phase -= Math.floor(phase);
      const edge = Math.min(1, u * 40, (1 - u) * 40);
      o[i] = body((phase * 2 - 1) * 0.6 + (r() - 0.5) * 0.16) * lvl * edge;
    }
    return finish([o], sr, { loop: true });
  },

  noise: () => {
    const sr = LOOP_RATE, r = seeded(200);
    const chans = [0, 1].map(() => Float32Array.from({ length: sr * 7 }, () => r() * 2 - 1));
    return { chans, sr };
  },
  // Bowed metal that never settles, over a sub that beats every 1.6 s. 12.8 s loop.
  dread: () => {
    const sr = LOOP_RATE, len = 12.8, q = (f) => Math.round(f * len) / len;
    const chans = [0, 1].map((side) => {
      const o = new Float32Array(sr * len), r = seeded(210 + side);
      tone(o, sr, q(41.2), () => 0.5);
      tone(o, sr, q(41.825), () => 0.42);
      tone(o, sr, q(82.4), () => 0.2);
      tone(o, sr, q(83.025), () => 0.17);
      for (const [f, a] of [[138.6, 1], [146.1, 0.8], [207.6, 0.8], [219.3, 0.6], [311.8, 0.6], [329.9, 0.45], [467, 0.3], [523.6, 0.22], [698.9, 0.13], [1108, 0.05]]) {
        const c = 1 + Math.floor(r() * 4), p = r() * TAU, rough = 90 + Math.floor(r() * 160), rp = r() * TAU;
        tone(o, sr, q(f * (1 + (side - 0.5) * 0.004)), (u) => 0.12 * a * (0.5 + 0.5 * Math.sin(u * TAU * c + p)) ** 2 * (0.8 + 0.2 * Math.sin(u * TAU * rough + rp)), r() * TAU);
      }
      return o;
    });
    return finish(chans, sr, { loop: true });
  },
  // Two ranks of a harmonium, A3, 2 s loop.
  reed: () => {
    const sr = LOOP_RATE, r = seeded(220), o = new Float32Array(sr * 2);
    [1, 0.62, 0.5, 0.27, 0.2, 0.12, 0.09, 0.05, 0.035, 0.02].forEach((a, i) => {
      tone(o, sr, 220 * (i + 1), () => a, r() * TAU);
      tone(o, sr, 220.5 * (i + 1), () => a * 0.6, r() * TAU);
    });
    return finish([o], sr, { loop: true });
  },
  glass: (sr) => mono(sr, 4, 221, (o) => {
    strike(o, sr, 0, [[440, 1, 3.4], [440.9, 0.6, 3], [1214, 0.12, 1.2], [2370, 0.04, 0.5]]);
  }, { fadeIn: 0.02, fadeOut: 0.3 }),

  sting: (_sr, kind) => {
    const sr = LOOP_RATE;
    const spec = {
      // [seconds, where the swell peaks, partials]
      seen: [4.2, 0.45, [[55, 0.8], [55.7, 0.7], [110.3, 0.5], [155.6, 0.4], [164.8, 0.4], [233.1, 0.3], [246.9, 0.26], [370, 0.12], [392, 0.1]]],
      fail: [5.5, 0.35, [[49, 1], [49.5, 0.8], [98, 0.6], [103.8, 0.5], [146.8, 0.34], [155.6, 0.3], [207.7, 0.2], [311, 0.1]]],
      hour: [5, 0.4, [[65.4, 0.9], [65.8, 0.6], [98, 0.6], [130.8, 0.5], [196, 0.3], [261.9, 0.14]]],
      reveal: [8, 0.5, [[38.9, 0.8], [77.8, 0.8], [78.1, 0.5], [116.5, 0.5], [155.6, 0.45], [196, 0.36], [233.1, 0.3], [311.1, 0.16], [392, 0.1]]],
    }[kind];
    const [sec, top, parts] = spec;
    const chans = [0, 1].map((side) => {
      const o = new Float32Array(sr * sec), r = seeded(230 + side);
      const env = (u) => (u < top ? Math.sin(Math.PI / 2 * u / top) ** 2 : Math.cos(Math.PI / 2 * (u - top) / (1 - top)) ** 2);
      parts.forEach(([f, a], i) => {
        const p = r() * TAU, c = 1 + r() * 3;
        // 'reveal' opens from the bottom upward, into the home chord of the hymn
        const lag = kind === 'reveal' ? i * 0.03 : 0;
        tone(o, sr, f * (1 + (side - 0.5) * 0.003), (u) => a * env(clamp((u - lag) / (1 - lag))) * (0.7 + 0.3 * Math.sin(u * TAU * c + p)), p);
      });
      hiss(o, sr, r, 0, sec, 'bp', (u) => (kind === 'fail' ? 620 - 380 * u : 300 + 380 * env(u)), 1.4, 0.5, (u) => env(u) ** 1.5);
      return o;
    });
    return finish(chans, sr, { fadeIn: 0.05, fadeOut: 0.3 });
  },

  // Rooms, as impulse responses.
  irRoom: (sr) => impulse(sr, 0.55, 0.36, 5200, 900, [[0.0031, 0.7], [0.0067, 0.55], [0.0094, 0.5], [0.0142, 0.35]], 300),
  irMoor: (sr) => impulse(sr, 3.2, 2.9, 2100, 380, [[0.19, 0.12], [0.41, 0.09], [0.73, 0.05]], 310),
};

function impulse(sr, sec, t60, bright, dark, echoes, seed) {
  const chans = [0, 1].map((side) => {
    const r = seeded(seed + side), o = new Float32Array(Math.round(sr * sec));
    const lp = filter(sr, 'lp', bright, 0.6);
    for (let i = 0; i < o.length; i++) {
      if (i % 256 === 0) lp.set(dark + (bright - dark) * Math.exp(-4 * i / o.length));
      const t = i / sr;
      o[i] = lp(r() * 2 - 1) * Math.exp(-6.91 * t / t60) * Math.min(1, t / 0.004);
    }
    for (const [t, g] of echoes) o[Math.round((t * (1 + side * 0.06)) * sr)] += g;
    return o;
  });
  return finish(chans, sr);
}

// The voice of Control: a glottal buzz through moving formants, in the rhythm of someone reading orders.
function murmur(sec, seed) {
  const sr = LOOP_RATE, r = seeded(seed), o = new Float32Array(Math.ceil(sr * sec));
  const f = [500, 1200, 2300], aim = [500, 1200, 2300];
  const flts = f.map((x, i) => filter(sr, 'bp', x, [5, 8, 9][i]));
  const hp = filter(sr, 'hp', 380, 0.8), lp = filter(sr, 'lp', 2300, 0.8);
  let next = 0.12, left = 0, phase = 0, pitch = 96, pitchAim = 96, amp = 0, ampAim = 0, sylEnd = 0, hush = 0, crackle = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (t >= next && t < sec - 0.35) {
      if (left <= 0) left = 5 + Math.floor(r() * 7);
      left--;
      const len = 0.1 + r() * 0.13 + (left === 0 ? 0.14 : 0);
      sylEnd = t + len * 0.8;
      next = t + len + (left === 0 ? 0.35 + r() * 0.4 : 0);
      aim[0] = 300 + r() * 420; aim[1] = 850 + r() * 1000; aim[2] = 2100 + r() * 400;
      ampAim = 0.55 + r() * 0.45;
      pitchAim = 84 + left * 2.4 + r() * 9; // falls to the end of each phrase
      if (r() < 0.4) hush = 0.045 * sr;
    }
    if (t > sylEnd) ampAim = 0;
    amp += (ampAim - amp) * 0.0028;
    pitch += (pitchAim - pitch) * 0.0006;
    if ((i & 31) === 0) for (let m = 0; m < 3; m++) flts[m].set(f[m] += (aim[m] - f[m]) * 0.03);
    phase += pitch / sr;
    phase -= Math.floor(phase);
    const n = r() * 2 - 1;
    const src = ((1 - phase) ** 3 - 0.25) * amp + n * (hush-- > 0 ? 0.2 : 0.02 * amp);
    const v = flts[0](src) + flts[1](src) * 0.6 + flts[2](src) * 0.3;
    if (r() < 0.00012) crackle = 0.5;
    crackle *= 0.985;
    o[i] = lp(hp(Math.tanh(v * 5) * 0.8 + n * (0.018 + crackle * 0.4)));
  }
  return finish([o], sr, { fadeIn: 0.05, fadeOut: 0.12 });
}

// ------------------------------------------------------------------ Music
// One tune. 'relieved' is the only time it is in the major, and the only time it comes home.

const HOME = 63; // E flat 4
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const degree = (scale, d) => HOME + scale[(((d - 1) % 7) + 7) % 7] + 12 * Math.floor((d - 1) / 7);
// [melody degree, beats, chord root]
const TUNE_A = [[1, 1, 1], [2, 1, 5], [3, 1, 1], [5, 1, 1], [4, 1, 4], [3, 1, 1], [2, 2, 5], [3, 1, 1], [4, 1, 4], [5, 1, 1], [6, 1, 4], [5, 4, 5]];
const TUNE_B = [[8, 1, 1], [7, 1, 5], [6, 1, 6], [5, 1, 1], [6, 1, 4], [4, 1, 2], [3, 2, 1], [2, 1, 5], [3, 1, 6], [4, 1, 4], [2, 1, 5], [1, 4, 1]];

// A score is { length, loop, notes: [[time, voice, midi, seconds, level], ...] } in time order.
function hymn(scale, tune, beat, start, { inner = 1, level = 1, leading = false } = {}) {
  const notes = [];
  let t = start;
  for (const [d, beats, root] of tune) {
    const len = beats * beat;
    const mel = degree(scale, d);
    const chord = [root, root + 2, root + 4].map((x) => (degree(scale, x) + (leading && ((x - 1) % 7) === 6 ? 1 : 0)) % 12);
    notes.push([t, 'reed', mel, len, 0.5 * level]);
    let m = mel - 1, found = 0;
    while (inner && found < 2) {
      if (chord.includes(m % 12)) { notes.push([t, 'reed', m, len, 0.25 * inner * level]); found++; }
      m--;
    }
    let bass = degree(scale, root) - 12;
    if (bass > 56) bass -= 12;
    notes.push([t, 'reed', bass, len, 0.42 * level]);
    t += len;
  }
  return notes;
}

const SCORES = {
  title() {
    const b = 1.55, notes = [];
    const line = [[1, 0], [2, 1], [3, 2], [5, 3], [4, 4], [3, 5], [2, 6], [3, 12], [4, 13], [5, 14], [6, 15], [5, 16]];
    for (const [d, at] of line) notes.push([at * b, 'glass', degree(MINOR, d), 4, 0.6]);
    for (const [at, len, ...ms] of [[0, 11.5, 39, 51, 58], [12, 7.5, 44, 51, 59], [20, 4, 46, 53]]) {
      for (const m of ms) notes.push([at * b, 'pad', m, len * b, 0.2]);
    }
    return { length: 24 * b, loop: true, notes };
  },
  finale() {
    const b = 0.78, notes = [];
    const roots = [39, 44, 46, 46, 39, 47, 44, 46];
    roots.forEach((m, bar) => {
      for (let i = 0; i < 4; i++) notes.push([(bar * 4 + i) * b, 'pulse', m, 0.34, i === 0 ? 0.55 : 0.36]);
      notes.push([bar * 4 * b, 'pad', m + 12, 4 * b, 0.2], [bar * 4 * b, 'pad', m + 19, 4 * b, 0.15]);
    });
    let t = 0;
    for (const [d, beats] of TUNE_B) {
      // the last note asks again instead of landing
      notes.push([t * b, 'reed', degree(MINOR, d === 1 ? 2 : d), beats * b, 0.34]);
      t += beats;
    }
    return { length: 32 * b, loop: true, notes };
  },
  clear() {
    const b = 1.15;
    const notes = hymn(MINOR, TUNE_A, b, 0.1, { level: 0.75, inner: 0.8, leading: true });
    // where the answer should be there is one low chord, sinking out of tune
    for (const m of [35, 47, 54, 59, 63]) notes.push([16.4 * b, 'sink', m, 7, 0.24]);
    return { length: 27, loop: false, notes };
  },
  relieved() {
    const b = 0.98;
    const a = hymn(MAJOR, TUNE_A, b, 0.1, { inner: 0, level: 0.75 });
    const c = hymn(MAJOR, TUNE_B.slice(0, -1), b, 0.1 + 16 * b, { inner: 1, level: 0.95 });
    const end = 0.1 + 28.25 * b;
    const last = [39, 51, 58, 63, 67].map((m) => [end, 'reed', m, 7, 0.3]);
    return { length: 40, loop: false, notes: [...a, ...c, ...last] };
  },
};

// ------------------------------------------------------------------ The engine

// options.context is for tests: pass an OfflineAudioContext and call tick() yourself as it renders.
export function createAudio(options = {}) {
  const offline = Boolean(options.context);
  const amb = { wind: 0, hum: 0, breath: 0, dread: 0, lamp: 1 };
  const want = { ring: false, music: null, steps: null }; // remembered if asked for before unlock()
  let ctx = null, g = null;
  let volume = 1, paused = false, unlockedAt = -1e9, pauseTimer = 0;
  let voices = 0, warm = [];
  const cache = new Map();
  let deferred = []; // [context time, fn]
  const chance = Math.random;
  const between = (a, b) => a + (b - a) * chance();

  // ---- small helpers

  const now = () => ctx.currentTime;
  const later = (dt, fn) => deferred.push([now() + dt, fn]);
  // Move a parameter smoothly from wherever it is.
  const glide = (param, value, tau = 0.05, at = now()) => {
    param.cancelScheduledValues(at);
    param.setTargetAtTime(value, at, tau);
  };
  const gain = (value, ...to) => {
    const n = ctx.createGain();
    n.gain.value = value;
    to.forEach((d) => n.connect(d));
    return n;
  };
  const biquad = (type, f, q, ...to) => {
    const n = ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    to.forEach((d) => n.connect(d));
    return n;
  };
  const toBuffer = ({ chans, sr }) => {
    const b = ctx.createBuffer(chans.length, chans[0].length, sr);
    chans.forEach((c, i) => b.getChannelData(i).set(c));
    return b;
  };
  const baked = (name, ...args) => {
    const key = [name, ...args].join();
    if (!cache.has(key)) cache.set(key, toBuffer(BAKE[name](ctx.sampleRate, ...args)));
    return cache.get(key);
  };
  const looped = (buffer, ...to) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    to.forEach((d) => s.connect(d));
    s.start();
    return s;
  };
  // One-shots are dropped, not queued, while the context is not running, so nothing bursts out on resume.
  const live = () => ctx && !paused && (offline || ctx.state === 'running' || performance.now() - unlockedAt < 1500);

  // Free the nodes when the source ends. An owner (a piece of music) can also free them early:
  // Safari never reports the end of a source whose output has been unplugged.
  function freeWhenDone(src, nodes, owner, done) {
    const free = () => {
      if (!src.onended) return;
      src.onended = null;
      if (owner) owner.delete(free);
      nodes.forEach((n) => n.disconnect());
      if (done) done();
    };
    src.onended = free;
    if (owner) owner.add(free);
  }

  function play(buffer, dest, { at = now(), level = 0.2, rate = 1, pan = 0, owner = null } = {}) {
    if (voices > 36) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const amp = gain(level);
    const nodes = [src, amp];
    src.connect(amp);
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      amp.connect(p).connect(dest);
      nodes.push(p);
    } else amp.connect(dest);
    voices++;
    freeWhenDone(src, nodes, owner, () => { voices--; });
    src.start(Math.max(at, now()));
    return { src, amp };
  }

  // ---- the graph

  function build() {
    g = {};
    // master
    g.volume = gain(volume, ctx.destination);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1), a = Math.abs(x), knee = 0.5, room = CEILING - knee;
      curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room));
    }
    shaper.curve = curve;
    shaper.connect(g.volume);
    const trim = gain(0.57, shaper); // undoes the make-up gain browsers add to the compressor
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 4;
    comp.ratio.value = 14;
    comp.attack.value = 0.002;
    comp.release.value = 0.22;
    comp.connect(trim);
    g.bus = gain(1, comp);

    // rooms
    const reverb = (ir, wet) => {
      const c = ctx.createConvolver();
      c.buffer = baked(ir);
      c.connect(gain(wet, g.bus));
      return c;
    };
    const room = reverb('irRoom', 0.5), moor = reverb('irMoor', 0.9);
    // zones: where a sound happens
    g.room = gain(1, g.bus, room);
    g.floor = biquad('lowpass', 520, 0.6, g.bus, room);
    g.out = biquad('lowpass', 1900, 0.5, g.bus, moor);

    // wind: one stereo noise loop, a low body, and three telegraph wires
    g.noise = looped(baked('noise'));
    g.wind = gain(0, g.bus);
    g.gust = gain(0.4, g.wind);
    g.body = biquad('lowpass', 380, 0.4, g.gust);
    g.noise.connect(g.body);
    g.wires = [[217, 38], [326, 46], [489, 55]].map(([f, q]) => {
      const amp = gain(0, g.wind);
      const bp = biquad('bandpass', f, q, amp);
      g.noise.connect(bp);
      return { f, bp, amp };
    });

    // mains hum
    g.flicker = gain(1, g.bus);
    g.hum = gain(0, g.flicker);
    const partials = new Float32Array([0, 0.25, 1, 0.08, 0.55, 0.04, 0.42, 0.02, 0.2, 0, 0.09, 0, 0.12, 0, 0.05]);
    g.humOsc = ctx.createOscillator();
    g.humOsc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(partials.length), partials));
    g.humOsc.frequency.value = 50;
    g.humOsc.connect(g.hum);
    g.humOsc.start();

    // dread
    g.dread = gain(0, g.bus);
    g.dreadTone = biquad('lowpass', 200, 0.5, g.dread);
    looped(baked('dread'), g.dreadTone);

    // five people under the boards
    g.breathZone = biquad('lowpass', 760, 0.5, g.bus);
    g.people = [0, 1, 2, 3, 4].map((i) => ({ i, amp: gain(0, g.breathZone), next: 0, on: false }));

    const t = now();
    g.nextGust = t;
    g.nextFlicker = t;
    g.nextTick = t + between(1, 3);
    g.nextCreak = t + between(4, 9);

    // things worth having ready before they are needed, one per tick
    warm = [['breath', 0], ['bellTunnel'], ['bellOwn'], ['phoneRing'], ['phoneUp'], ['phoneDown'], ['squeak'], ['reed'], ['glass'], ['wireRun']];
    for (let n = 1; n <= 4; n++) warm.push(['lever', n, 1], ['lever', n, 0]);
    for (const n of ['signalArm', 'points', 'gate', 'bolt']) warm.push([n, 1], [n, 0]);
    warm.push(['stove', 0], ['stove', 1], ['creak', 0], ['creak', 1], ['creak', 2], ['step', 0], ['step', 1], ['step', 2], ['step', 3]);
    warm.push(['knockFloor'], ['knockDoor'], ['hatch'], ['glassTouch'], ['breath', 1], ['breath', 2], ['breath', 3], ['breath', 4]);
    warm.push(['sting', 'seen'], ['sting', 'hour'], ['sting', 'fail'], ['sting', 'reveal']);
    if (offline) warm = [];

    applyAmbience();
    if (want.ring) startRing();
    if (want.music) startMusic(want.music);
    if (want.steps) startSteps();
  }

  function applyAmbience() {
    const tau = 0.65; // about 95% there after 2 s
    glide(g.wind.gain, amb.wind * 0.42, tau);
    glide(g.hum.gain, amb.hum * amb.lamp * 0.02, amb.lamp < 0.5 ? 0.25 : tau);
    glide(g.humOsc.detune, (amb.lamp - 1) * 190, 0.4);
    if (amb.lamp > 0.95) glide(g.flicker.gain, 1, 0.3);
    glide(g.dread.gain, amb.dread ** 1.3 * 0.2, tau);
    glide(g.dreadTone.frequency, 200 + 1500 * amb.dread, tau);
    // each person is a little easier to hear for every other who is there
    const crowd = 0.08 + 0.042 * Math.max(0, amb.breath - 1);
    for (const p of g.people) {
      const here = clamp(amb.breath - p.i);
      if (here > 0 && !p.on) p.next = now() + between(0.2, 2.5);
      p.on = here > 0;
      glide(p.amp.gain, here * crowd * [1, 0.9, 1.1, 0.8, 1][p.i], tau);
    }
  }

  // ---- the scheduler

  function tick() {
    if (!ctx || !g) return;
    const t = now(), soon = t + LOOKAHEAD;
    if (deferred.length) {
      const due = deferred.filter(([at]) => at <= t);
      deferred = deferred.filter(([at]) => at > t);
      due.forEach(([, fn]) => fn());
    }
    if (!live()) return;
    if (warm.length) baked(...warm.shift());

    if (t >= g.nextGust) {
      const s = chance() ** 1.4, tau = between(0.9, 2.2);
      glide(g.gust.gain, 0.3 + 0.7 * s, tau);
      glide(g.body.frequency, 240 + 560 * s, tau);
      const bend = 0.9 + 0.24 * s;
      for (const w of g.wires) {
        glide(w.bp.frequency, w.f * bend * between(0.985, 1.015), tau * 1.3);
        glide(w.amp.gain, s * s * between(0.6, 3.4), tau * 1.2);
      }
      g.nextGust = t + between(2.2, 6.5);
    }
    if (amb.lamp <= 0.95 && t >= g.nextFlicker) {
      const dip = chance() < 0.45 ? between(0.1, 0.6) : between(0.75, 1);
      glide(g.flicker.gain, lerp(1, dip, 1 - amb.lamp * 0.5), 0.025);
      g.nextFlicker = t + between(0.07, 0.5);
    }
    for (const p of g.people) {
      if (!p.on || p.next > soon) continue;
      const rate = between(0.94, 1.05);
      const b = baked('breath', p.i);
      play(b, p.amp, { at: p.next, level: between(0.8, 1.1), rate });
      p.next = Math.max(p.next, t) + b.duration / rate + between(0.3, 1.5) + [0, 0.2, 0.6, 0.1, 0.4][p.i];
    }
    if (amb.wind + amb.hum > 0) {
      if (g.nextTick <= soon) {
        play(baked('stove', chance() < 0.5 ? 0 : 1), g.room, { at: g.nextTick, level: between(0.007, 0.022), rate: between(0.88, 1.15), pan: -0.7 });
        g.nextTick = Math.max(g.nextTick, t) + (chance() < 0.4 ? between(0.25, 0.8) : between(2, 8));
      }
      if (g.nextCreak <= soon) {
        play(baked('creak', Math.floor(chance() * 3)), g.room, { at: g.nextCreak, level: between(0.025, 0.06), rate: between(0.78, 1.15), pan: between(-0.8, 0.8) });
        g.nextCreak = Math.max(g.nextCreak, t) + between(8, 32) * (1 - 0.4 * amb.dread);
      }
    }
    if (ring && ring.next <= soon) {
      // British cadence: ring-ring, then two seconds of nothing
      const at = Math.max(ring.next, t);
      play(baked('phoneRing'), ring.out, { at, level: 0.5 });
      play(baked('phoneRing'), ring.out, { at: at + 0.6, level: 0.5 });
      ring.next = at + 3;
    }
    if (steps && steps.on && steps.next <= soon) {
      steps.count++;
      play(baked('step', (steps.count + Math.floor(chance() * 2) * 2) % 4), steps.lp, { at: steps.next, level: between(0.75, 1) * (steps.count % 2 ? 1 : 0.86), rate: between(0.92, 1.07) });
      steps.next = Math.max(steps.next, t) + between(0.64, 0.74);
    }
    for (const d of Object.values(drags)) if (d && t - d.last > 1.5) endDrag(d);
    if (song) runMusic(t, soon);
  }

  // ---- telephone

  let ring = null, voice = null;
  function startRing() {
    if (ring || !g) return;
    ring = { out: gain(0.3, g.room), next: now() + 0.05 };
  }
  function stopRing() {
    if (!ring) return;
    const { out } = ring;
    ring = null;
    glide(out.gain, 0, 0.03);
    later(2.5, () => out.disconnect());
  }
  function hush() {
    if (!voice) return;
    glide(voice.amp.gain, 0, 0.03);
    voice.src.stop(now() + 0.3);
    voice = null;
  }

  // ---- hands on glass

  const drags = { wipe: null, write: null };
  const DRAG = {
    // squeak level, squeak rate, rub level, rub band
    wipe: { squeak: 0.085, rate: [0.55, 1.05], rub: 0.04, band: [700, 1500] },
    write: { squeak: 0.05, rate: [1.15, 1.7], rub: 0.022, band: [1900, 3000] },
  };
  function drag(kind, speed) {
    if (!live()) return;
    const v = clamp(speed), spec = DRAG[kind], t = now();
    let d = drags[kind];
    if (!d) {
      const out = gain(0, g.room);
      const amp = gain(0, out), rubAmp = gain(spec.rub * 2, out);
      const rub = biquad('bandpass', spec.band[0], 0.9, rubAmp);
      g.noise.connect(rub);
      d = drags[kind] = { kind, out, amp, rub, rubAmp, src: looped(baked('squeak'), amp), last: t };
    }
    d.last = t;
    // The release is scheduled along with every push, so it stops by itself.
    const level = v < 0.02 ? 0 : 0.35 + 0.65 * v;
    glide(d.out.gain, level, 0.02);
    d.out.gain.setTargetAtTime(0, t + 0.1, 0.025);
    glide(d.amp.gain, spec.squeak * clamp((v - 0.12) * 2.2), 0.06); // slow hands do not squeak
    glide(d.src.playbackRate, lerp(...spec.rate, v) * between(0.96, 1.04), 0.05);
    glide(d.rub.frequency, lerp(...spec.band, v), 0.05);
  }
  function endDrag(d) {
    drags[d.kind] = null;
    g.noise.disconnect(d.rub);
    d.src.stop();
    [d.src, d.amp, d.rub, d.rubAmp, d.out].forEach((n) => n.disconnect());
  }

  // ---- footsteps

  let steps = null;
  function startSteps() {
    const { pan, near } = want.steps;
    if (!steps) {
      const amp = gain(0, g.out);
      let head = amp, p = null;
      if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(amp); head = p; }
      steps = { amp, p, lp: biquad('lowpass', 500, 0.5, head), next: now() + 0.1, count: 0, on: true };
    }
    glide(steps.amp.gain, 0.035 + 0.17 * near * near, 0.3);
    glide(steps.lp.frequency, 480 + 3600 * near, 0.3);
    if (steps.p) glide(steps.p.pan, pan, 0.3);
  }
  function stopSteps() {
    if (!steps) return;
    const s = steps;
    steps = null;
    glide(s.amp.gain, 0, 0.12);
    later(1.5, () => [s.amp, s.p, s.lp].forEach((n) => n && n.disconnect()));
  }

  // ---- music

  let song = null;
  function startMusic(kind) {
    if (song && song.kind === kind) return;
    stopMusic(kind ? 0.6 : 1);
    if (!kind) return;
    const out = gain(0, g.bus, g.musicRoom ||= sendToMoor());
    song = { kind, out, score: SCORES[kind](), start: now() + 0.15, i: 0, sounding: new Set() };
    song.score.notes.sort((a, b) => a[0] - b[0]);
    glide(out.gain, { title: 0.22, finale: 0.2, clear: 0.22, relieved: 0.24 }[kind], 0.25);
  }
  // music shares the long reverb through the outside zone, quietly
  function sendToMoor() { return gain(0.35, g.out); }
  function stopMusic(tau) {
    if (!song) return;
    const { out, sounding } = song;
    song = null;
    glide(out.gain, 0, tau);
    later(tau * 7, () => { [...sounding].forEach((free) => free()); out.disconnect(); });
  }
  function runMusic(t, soon) {
    const { score } = song;
    if (t - song.start > score.length + 5 && !score.loop) { stopMusic(0.2); want.music = null; return; }
    while (true) {
      if (song.i >= score.notes.length) {
        if (!score.loop) return;
        song.i = 0;
        song.start += score.length;
      }
      const [at, voiceName, midi, len, level] = score.notes[song.i];
      let when = song.start + at;
      if (when > soon) return;
      if (when < t - 0.5) { song.start += t - when; when = t; } // the page was asleep: carry on from here
      note(song, voiceName, midi, Math.max(when, t), len, level);
      song.i++;
    }
  }
  function note({ out, sounding }, kind, midi, at, len, level) {
    const f = hz(midi);
    if (kind === 'glass') { play(baked('glass'), out, { at, level: level * 0.8, rate: f / 440, owner: sounding }); return; }
    const src = ctx.createBufferSource();
    src.buffer = baked('reed');
    src.loop = true;
    src.playbackRate.value = f / 220;
    if (kind === 'sink') src.playbackRate.setTargetAtTime(f / 220 * 0.955, at + 1.5, 2.6);
    const [attack, release] = { reed: [0.09, 0.14], pad: [1.6, 0.9], pulse: [0.02, 0.09], sink: [0.8, 0.9] }[kind];
    const amp = gain(0, out);
    const rise = Math.min(attack, len * 0.6);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + rise);
    amp.gain.setTargetAtTime(0, at + len - 0.03, release);
    src.connect(amp);
    src.start(at, chance() * 1.5);
    src.stop(at + len + release * 7);
    freeWhenDone(src, [src, amp], sounding);
  }

  // ---- context life

  async function wake() {
    if (offline) return;
    // iOS can leave this promise hanging, so do not wait on it for ever
    const ok = ctx.resume();
    await Promise.race([Promise.resolve(ok).catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  }

  function open() {
    if (options.context) ctx = options.context;
    else {
      // play even when an iPhone's ring switch is on silent, where the browser allows it
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* not supported */ }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume(); // inside the gesture, before the slow work
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.onended = () => s.disconnect();
      s.start();
    }
    build();
    if (!offline) setInterval(tick, 100);
  }

  const zoneShot = (zone, name, args, opts) => { if (live()) play(baked(name, ...args), g[zone], opts); };
  const leverNo = (n) => Math.round(clamp(n, 1, 6));
  const flag = (b) => (b ? 1 : 0);

  const api = {
    async unlock() {
      unlockedAt = performance.now();
      if (!ctx) {
        open();
        if (paused) { g.volume.gain.value = 0; await ctx.suspend(); return; }
      }
      // an explicit suspend() wins: a stray tap on a pause screen must not start the sound
      if (!paused && ctx.state !== 'running') await wake();
    },
    setVolume(v) {
      volume = clamp(v);
      if (g && !paused) glide(g.volume.gain, volume, 0.05);
    },
    suspend() {
      if (paused) return;
      paused = true;
      if (!g || offline) return;
      glide(g.volume.gain, 0, 0.02);
      clearTimeout(pauseTimer);
      pauseTimer = setTimeout(() => { if (paused) ctx.suspend().catch(() => {}); }, 120);
    },
    resume() {
      if (!paused) { if (ctx && ctx.state !== 'running') wake(); return; }
      paused = false;
      clearTimeout(pauseTimer);
      if (!g) return;
      unlockedAt = performance.now();
      glide(g.volume.gain, volume, 0.15);
      wake();
    },

    ambience(targets = {}) {
      let changed = false;
      for (const key of Object.keys(amb)) {
        if (targets[key] == null) continue;
        const v = clamp(targets[key], 0, key === 'breath' ? 5 : 1);
        if (v !== amb[key]) { amb[key] = v; changed = true; }
      }
      if (changed && g) applyAmbience();
    },

    lever(n, pulled) {
      if (!live()) return;
      n = leverNo(n);
      play(baked('lever', n, flag(pulled)), g.room, { level: 0.25, rate: between(0.98, 1.02), pan: (n - 3.5) * 0.12 });
      if (pulled) play(baked('wireRun'), g.out, { at: now() + 0.42, level: 0.14, rate: 0.9 + n * 0.035, pan: (n - 3.5) * 0.15 });
    },
    leverJam(n) { zoneShot('room', 'leverJam', [leverNo(n)], { level: 0.24, pan: (leverNo(n) - 3.5) * 0.12 }); },

    signalArm(clear) { if (live()) play(baked('signalArm', flag(clear)), g.out, { at: now() + 0.35, level: 0.22, pan: 0.25 }); },
    points(toSpur) { if (live()) play(baked('points', flag(toSpur)), g.out, { at: now() + 0.3, level: 0.27, pan: -0.15 }); },
    gate(isOpen) { if (live()) play(baked('gate', flag(isOpen)), g.out, { at: now() + 0.45, level: 0.25, pan: -0.45 }); },

    bell(count, { from = 'tunnel', gap = 0.55 } = {}) {
      if (!live()) return;
      const [name, zone, level, pan] = { own: ['bellOwn', 'room', 0.11, 0.2], spur: ['bellTunnel', 'floor', 0.5, 0] }[from] || ['bellTunnel', 'room', 0.13, 0.2];
      const n = Math.round(clamp(count, 0, 16));
      for (let i = 0; i < n; i++) {
        play(baked(name), g[zone], { at: now() + 0.02 + i * clamp(gap, 0.1, 10) + (i ? between(-0.012, 0.012) : 0), level: level * between(0.88, 1), pan });
      }
    },
    knock(count, { where = 'floor' } = {}) {
      if (!live()) return;
      const door = where === 'door';
      const n = Math.round(clamp(count, 0, 16));
      let at = now() + 0.02;
      for (let i = 0; i < n; i++) {
        play(baked(door ? 'knockDoor' : 'knockFloor'), door ? g.room : g.floor, { at, level: (door ? 0.24 : 0.42) * between(0.85, 1), rate: between(0.96, 1.04) });
        at += (door ? 0.44 : 0.52) * between(0.93, 1.08);
      }
    },

    phoneRing(on) {
      want.ring = Boolean(on);
      if (on) startRing(); else stopRing();
    },
    phoneUp() { api.phoneRing(false); zoneShot('room', 'phoneUp', [], { level: 0.42, pan: -0.2 }); },
    phoneDown() {
      if (g) hush();
      zoneShot('room', 'phoneDown', [], { level: 0.34, pan: -0.2 });
    },
    phoneVoice(seconds = 3) {
      if (!live()) return;
      hush();
      const sec = clamp(seconds, 0, 40);
      if (sec < 0.2) return;
      const buffer = toBuffer(murmur(sec, Math.floor(chance() * 1e6) + 1));
      const v = play(buffer, g.room, { at: now() + 0.05, level: 0.15, pan: -0.2 });
      if (!v) return;
      voice = v;
      const cleanup = v.src.onended;
      v.src.onended = () => { if (voice === v) voice = null; cleanup(); };
    },

    wipe(speed = 0.5) { drag('wipe', speed); },
    write(speed = 0.5) { drag('write', speed); },

    steps(on, { pan = 0, near = 0 } = {}) {
      want.steps = on ? { pan: clamp(pan, -1, 1), near: clamp(near) } : null;
      if (!g) return;
      if (on) startSteps(); else stopSteps();
    },

    hatch() { zoneShot('room', 'hatch', [], { level: 0.25, rate: between(0.96, 1.04) }); },
    bolt(shut) { zoneShot('room', 'bolt', [flag(shut)], { level: 0.24 }); },
    glassTouch() { zoneShot('room', 'glassTouch', [], { level: 0.22, rate: between(0.95, 1.05) }); },

    sting(kind) {
      if (!['seen', 'fail', 'hour', 'reveal'].includes(kind)) return;
      zoneShot('room', 'sting', [kind], { level: { seen: 0.21, fail: 0.23, hour: 0.16, reveal: 0.23 }[kind] });
    },
    music(kind) {
      want.music = SCORES[kind] ? kind : null;
      if (g) startMusic(want.music);
    },
  };
  if (offline) api.tick = tick;
  return api;
}
