// Sound tests.   node tests/audio.mjs            run in headless Chrome
//                node tests/audio.mjs --webkit   live part only, in Playwright's WebKit
//                node tests/audio.mjs --serve    serve tests/audio.html for listening
//                node tests/audio.mjs --wav DIR  also save the renders to DIR
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  const file = path.join(root, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!file.startsWith(root + path.sep) || !types[path.extname(file)]) { res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end(); return; }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] }).end(body); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(args.includes('--serve') ? 8123 : 0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/tests/audio.html`;
if (args.includes('--serve')) { console.log(`Open ${url}`); await new Promise(() => {}); }

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const webkit = args.includes('--webkit');
const wavDir = args.includes('--wav') ? args[args.indexOf('--wav') + 1] : null;
if (wavDir) await mkdir(wavDir, { recursive: true });

const failures = [];
const check = (ok, text) => { if (!ok) failures.push(text); return ok ? 'ok  ' : 'FAIL'; };
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-inf').padStart(6);

const browser = webkit ? await pw.webkit.launch() : await pw.chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // Count live nodes from outside the module: made by create*, gone after disconnect().
  await page.addInitScript(() => {
    const alive = window.__alive = new Set();
    for (const proto of [window.BaseAudioContext, window.AudioContext].filter(Boolean).map((c) => c.prototype)) {
      for (const k of Object.getOwnPropertyNames(proto)) {
        if (!k.startsWith('create') || ['createBuffer', 'createPeriodicWave'].includes(k)) continue;
        const make = proto[k];
        proto[k] = function (...a) { const n = make.apply(this, a); if (!(this instanceof OfflineAudioContext)) alive.add(n); return n; };
      }
    }
    const cut = AudioNode.prototype.disconnect;
    AudioNode.prototype.disconnect = function (...a) { if (!a.length) alive.delete(this); return cut.apply(this, a); };
  });
  await page.goto(url);
  await page.waitForFunction(() => window.audio);

  // ---------------------------------------------------------------- live: every method, real time
  console.log(`\nLIVE (${webkit ? 'WebKit' : 'Chrome'} ${browser.version()})`);
  await page.evaluate(() => { audio.lever(1, true); audio.bell(2); audio.wipe(1); audio.setVolume(0.8); audio.suspend(); audio.resume(); }); // before unlock: harmless
  await page.click('text=Unlock');
  const live = await page.evaluate(async () => {
    const a = window.audio, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const called = new Set();
    const x = new Proxy(a, { get: (t, k) => (...args) => { called.add(k); return t[k](...args); } });
    await x.unlock(); await x.unlock();
    x.setVolume(1);
    x.ambience({ wind: 0.7, hum: 0.7, breath: 5, dread: 0.6, lamp: 1 });
    await wait(6000);
    let steady = 0;
    for (let i = 0; i < 20; i++) { steady = Math.max(steady, window.__alive.size); await wait(200); }
    for (let n = 1; n <= 6; n++) { x.lever(n, true); x.lever(n, false); x.leverJam(n); await wait(60); }
    for (const b of [true, false]) { x.signalArm(b); x.points(b); x.gate(b); x.bolt(b); await wait(60); }
    for (const from of ['tunnel', 'own', 'spur']) x.bell(2, { from });
    x.bell(1); x.knock(2); x.knock(5, { where: 'door' });
    x.phoneRing(true); await wait(900); x.phoneUp(); x.phoneVoice(2); await wait(500); x.phoneDown(); x.phoneRing(false);
    for (let i = 0; i < 20; i++) { x.wipe(i / 20); x.write(1 - i / 20); await wait(16); }
    x.steps(true, { pan: -0.5, near: 0.2 }); await wait(800); x.steps(true, { pan: 0.5, near: 1 }); await wait(800); x.steps(false);
    x.hatch(); x.glassTouch();
    for (const k of ['seen', 'fail', 'hour', 'reveal']) x.sting(k);
    for (const k of ['title', 'finale', 'clear', 'relieved', null]) { x.music(k); await wait(700); }
    // nonsense must not throw
    x.ambience(); x.lever(99, 1); x.bell(-3); x.wipe(NaN); x.sting('nope'); x.music('nope'); x.phoneVoice(0); x.setVolume(NaN); x.setVolume(1);
    x.suspend(); await wait(400); x.lever(1, true); x.resume(); await wait(14000);
    return { steady, after: window.__alive.size, missed: Object.keys(a).filter((k) => !called.has(k)) };
  });
  console.log(`${check(!live.missed.length, 'methods not called: ' + live.missed)} every method called`);
  console.log(`${check(live.steady <= 60, `steady nodes ${live.steady}`)} live nodes, full ambience with 5 breathing: ${live.steady}`);
  console.log(`${check(live.after <= live.steady + 4, `leak: ${live.after} nodes`)} live nodes after everything was played and stopped: ${live.after}`);

  // ---------------------------------------------------------------- offline renders
  if (!webkit) {
    await page.evaluate(() => {
      // K-weighting (BS.1770, 48 kHz), then the loudest window
      const biq = (x, [b0, b1, b2, a1, a2]) => {
        const y = new Float32Array(x.length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < x.length; i++) {
          const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
          x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
        }
        return y;
      };
      const band = (x, type, f) => {
        const w = 2 * Math.PI * f / 48000, al = Math.sin(w) / 1.414, c = Math.cos(w), a0 = 1 + al;
        const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -1 - c, (1 + c) / 2];
        return biq(x, [...b.map((v) => v / a0), -2 * c / a0, (1 - al) / a0]);
      };
      const power = (chs, from, to) => { let s = 0; for (const c of chs) for (let i = from; i < to; i++) s += c[i] * c[i]; return s / Math.max(1, to - from); };
      const window400 = 19200;
      const maxPower = (chs, from, to) => { let m = 0; for (let i = from; i + window400 <= to; i += 2400) m = Math.max(m, power(chs, i, i + window400)); return m; };
      window.renderSound = async (sec, code, measureFrom = 0, wav = false) => {
        const ctx = new OfflineAudioContext(2, sec * 48000, 48000);
        const a = createAudio({ context: ctx });
        await a.unlock();
        const script = new Function('a', 't', code); // called every 50 ms with the time
        for (let i = 1; i * 0.05 < sec - 0.01; i++) {
          const t = Math.ceil(i * 0.05 * 48000 / 128) * 128 / 48000;
          ctx.suspend(t).then(() => { script(a, i * 50); a.tick(); ctx.resume(); });
        }
        script(a, 0); a.tick();
        const out = await ctx.startRendering();
        const chs = [out.getChannelData(0), out.getChannelData(1)];
        const from = Math.round(measureFrom * 48000), to = chs[0].length;
        let peak = 0, bad = false;
        for (const c of chs) for (let i = 1; i < to; i++) { const v = Math.abs(c[i]); if (!(v < 10)) bad = true; if (v > peak) peak = v; }
        const k = chs.map((c) => biq(biq(c, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]));
        const mid = chs.map((c) => band(band(c, 'hp', 300), 'lp', 900));
        const r = { peak, bad, mean: Math.sqrt(power(k, from, to)), loud: Math.sqrt(maxPower(k, from, to)), mid: Math.sqrt(power(mid, from, to)), tail: Math.sqrt(power(chs, to - 9600, to)) };
        if (wav) { const pcm = new Int16Array(to * 2); for (let i = 0; i < to; i++) { pcm[2 * i] = chs[0][i] * 32767; pcm[2 * i + 1] = chs[1][i] * 32767; } let s = ''; const b = new Uint8Array(pcm.buffer); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); r.pcm = btoa(s); }
        return r;
      };
    });
    const render = async (name, sec, code, from = 0) => {
      const r = await page.evaluate(([s, c, f, w]) => renderSound(s, c, f, w), [sec, code, from, Boolean(wavDir)]);
      if (wavDir) {
        const pcm = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44);
        h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
        h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
        await writeFile(path.join(wavDir, name.replace(/[^\w.-]+/g, '_') + '.wav'), Buffer.concat([h, pcm]));
      }
      return r;
    };

    const night = 'if (t === 0) a.ambience({ wind: 0.5, hum: 0.5, breath: 1, dread: 0.2, lamp: 1 });';
    const base = await render('ambience typical', 30, night, 4);
    const bed = db(base.mean);
    const once = (call) => `if (t === 0) { ${call} }`;

    console.log('\nBEDS (K-weighted)                 peak dBFS   mean   loudest 400 ms');
    const row = (name, r, extra = '') => {
      const good = !r.bad && db(r.peak) <= -3 && db(r.loud) > -60;
      console.log(`${check(good, `${name}: peak ${f1(db(r.peak))}, loudest ${f1(db(r.loud))}`)} ${name.padEnd(28)} ${f1(db(r.peak))}   ${f1(db(r.mean))}   ${f1(db(r.loud))}  ${extra}`);
    };
    row('typical night', base);
    const beds = {
      'wind 1': '{ wind: 1 }', 'hum 1': '{ hum: 1 }', 'hum 1, lamp 0.3': '{ hum: 1, lamp: 0.3 }', 'dread 1': '{ dread: 1 }',
      'everything at full': '{ wind: 1, hum: 1, breath: 5, dread: 1, lamp: 1 }',
    };
    const bedResult = {};
    for (const [name, v] of Object.entries(beds)) row(name, bedResult[name] = await render(name, 20, once(`a.ambience(${v});`), 4));
    console.log(`${check(bedResult['hum 1, lamp 0.3'].mean < bedResult['hum 1'].mean * 0.5, 'hum does not drop with the lamp')} hum drops when the lamp gutters`);

    const mask = await render('mask', 24, once('a.ambience({ wind: 0.5, hum: 0.5, dread: 0.2 });'), 4);
    const b1 = await render('breath 1', 24, once('a.ambience({ breath: 1 });'), 4);
    const b5 = await render('breath 5', 24, once('a.ambience({ breath: 5 });'), 4);
    const under1 = db(b1.mid) - db(mask.mid), under5 = db(b5.mid) - db(mask.mid);
    console.log(`${check(under1 < -3 && under1 > -16, `breath 1 is ${under1}`)} breath 1 against the bed, 300-900 Hz: ${f1(under1)} dB`);
    console.log(`${check(under5 > 3, `breath 5 is ${under5}`)} breath 5 against the bed, 300-900 Hz: ${f1(under5)} dB`);

    console.log(`\nSOUNDS                            peak alone   over the night: loudest 400 ms, dB above bed (${f1(bed).trim()})`);
    const sounds = {
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap((n) => [[`lever ${n} pull`, `a.lever(${n}, true);`], [`lever ${n} back`, `a.lever(${n}, false);`]])),
      'leverJam 3': 'a.leverJam(3);',
      'signalArm clear': 'a.signalArm(true);', 'signalArm danger': 'a.signalArm(false);',
      'points to Spur': 'a.points(true);', 'points to Town': 'a.points(false);', 'gate open': 'a.gate(true);', 'gate shut': 'a.gate(false);',
      'bell 5 tunnel': 'a.bell(5);', 'bell 5 own': 'a.bell(5, { from: "own" });', 'bell 5 spur': 'a.bell(5, { from: "spur" });',
      'knock 2 floor': 'a.knock(2);', 'knock 5 door': 'a.knock(5, { where: "door" });',
      'phoneRing': 'a.phoneRing(true);', 'phoneUp': 'a.phoneUp();', 'phoneDown': 'a.phoneDown();', 'phoneVoice': 'a.phoneVoice(4);',
      'steps near 0': 'a.steps(true, { near: 0 });', 'steps near 1': 'a.steps(true, { near: 1 });',
      'hatch': 'a.hatch();', 'bolt shut': 'a.bolt(true);', 'bolt open': 'a.bolt(false);', 'glassTouch': 'a.glassTouch();',
      'sting seen': 'a.sting("seen");', 'sting fail': 'a.sting("fail");', 'sting hour': 'a.sting("hour");', 'sting reveal': 'a.sting("reveal");',
    };
    const report = async (name, alone, mixed) => {
      const a = await render(name, 8, alone), m = await render(name + ' over night', 12, night + mixed, 4);
      const over = db(m.loud) - bed;
      const good = !a.bad && db(a.peak) <= -3 && db(m.peak) <= -3 && db(a.loud) > -55 && over <= 11;
      console.log(`${check(good, `${name}: peak ${f1(db(a.peak))}, loudest ${f1(db(a.loud))}, over bed ${f1(over)}`)} ${name.padEnd(28)} ${f1(db(a.peak))}       ${f1(db(m.loud))}   +${f1(over).trim()}`);
    };
    for (const [name, call] of Object.entries(sounds)) await report(name, once(call), `if (t === 5000) { ${call} }`);
    for (const k of ['wipe', 'write']) await report(k, `if (t < 2000) a.${k}(0.5 + 0.5 * Math.sin(t / 200));`, `if (t > 5000 && t < 7000) a.${k}(0.5 + 0.5 * Math.sin(t / 200));`);

    const stop = await render('wipe stops', 2, 'if (t < 1000) a.wipe(1);');
    console.log(`${check(db(stop.tail) < -70, `wipe still sounding: ${db(stop.tail)}`)} wipe stops by itself: ${f1(db(stop.tail))} dBFS one second later`);

    console.log('\nMUSIC                             peak dBFS   mean   loudest 400 ms');
    for (const [k, sec] of [['title', 45], ['finale', 30], ['clear', 34], ['relieved', 45]]) {
      const r = await render('music ' + k, sec, once(`a.music('${k}');`));
      row('music ' + k, r);
      const looping = k === 'title' || k === 'finale';
      if (!looping) console.log(`${check(db(r.tail) < -60, `${k} has not ended by ${sec} s: ${db(r.tail)}`)}   ends within ${sec} s`);
      else console.log(`${check(db(r.tail) > -60, `${k} does not loop`)}   still playing after one pass`);
    }
    const fade = await render('music fades', 10, "if (t === 0) a.music('finale'); if (t === 4000) a.music(null);");
    console.log(`${check(db(fade.tail) < -50, `music(null) leaves ${db(fade.tail)}`)}   music(null) fades out`);

    const abuse = await render('pile-up', 8, 'if (t === 0) { a.ambience({ wind: 1, hum: 1, breath: 5, dread: 1 }); a.music("finale"); } if (t === 3000) { for (let n = 1; n < 7; n++) a.lever(n, true); a.hatch(); a.bell(3); a.knock(3); a.sting("fail"); a.sting("reveal"); a.bolt(true); }');
    row('worst-case pile-up', abuse);
  }

  console.log(`\n${check(!errors.length, 'page errors: ' + errors.join(' | '))} page errors: ${errors.length}`);
} finally {
  await browser.close();
  server.close();
}
if (failures.length) { console.log(`\n${failures.length} FAILED\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log('\nALL PASSED');
