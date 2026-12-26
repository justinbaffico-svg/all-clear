// A bot plays whole nights by touching the screen where a person would.
// node tests/play.mjs [all|clear|relieved|line|fail] [screenshot folder] [speed]
import { launch } from './lib.mjs';

const [only = 'all', shots = '', speed = '5', engine = 'chromium'] = process.argv.slice(2); let bad = 0;
const ok = (name, pass, extra = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`, extra); if (!pass) bad++; };

async function night(goal, save) {
  const t = await launch({ engine, scale: shots ? 2 : 1, query: `&speed=${speed}`, save }), { page } = t, seen = new Set(), t0 = Date.now(); let fails = 0, end = null, lastLost = false;
  const tap = p => p && page.touchscreen.tap(p.x, p.y), snap = async name => { if (shots && !seen.has(name)) { seen.add(name); await page.screenshot({ path: `${shots}/${goal}-${name}.png` }); } };
  const swipe = async () => page.evaluate(() => { const c = document.querySelector('#scene'), a = __game.view, W = innerWidth, id = 77; const f = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); const m = a.where('glass'); for (let k = -4; k <= 4; k++) { const y = m.y + k * innerHeight * .031; f('pointerdown', W * .04, y); for (let i = 0; i <= 8; i++) f('pointermove', W * (.04 + .92 * i / 8), y); f('pointerup', W * .96, y); } });
  await page.waitForTimeout(600); await snap('title'); await page.locator('#begin').tap();
  while (Date.now() - t0 < 420000) {
    const s = await page.evaluate(() => { const g = __game, n = g.night, r = n.rail; return { end: !document.querySelector('#end').hidden && document.querySelector('#end h2').textContent, lost: !document.querySelector('#lost').hidden, phone: !document.querySelector('#phone').hidden, ringing: n.ringing, playing: n.playing, hour: n.hour, side: g.view.S.side, turning: g.view.turning, p: [...r.pulled], arm: r.arm, faults: r.faults.map(f => [f.at, f.t, f.near, f.held]), below: r.below, bell: n.bellWant, got: n.bellGot, hatch: n.hatch, finale: n.finale, door: !!n.doorReady && !n.doorOpen, hint: n.hint && { ...n.hint }, fog: g.fog.cover, talk: document.querySelector('#passage').classList.contains('talk'), dawn: n.dawn, writing: g.fog.writing, six: !r.sixLocked, reveal: n.reveal }; });
    if (s.end) { end = s.end; await page.waitForTimeout(500); await snap('end'); break; }
    if (s.lost && !lastLost) { fails++; await snap('lost'); if (goal === 'fail') { end = 'failed'; break; } } lastLost = s.lost;
    const at = (k, n) => page.evaluate(([k, n]) => __game.view.where(k, n), [k, n]), lever = async n => { if (s.side !== 'front') return page.locator('#turn').tap(); await tap(await at('lever', n)); };
    if (s.faults.some(f => f[0] === 'BANK')) await snap(`h${s.hour}-bank`); if (s.faults.some(f => f[2] > 1.3)) await snap(`h${s.hour}-close`); if (s.faults.some(f => f[2] > 2.3)) await snap(`h${s.hour}-glass`); if (s.reveal && s.dawn < .1) await snap('leaving'); if (s.dawn > .4 && s.side === 'front') await snap('dawn'); if (s.talk) await snap('door');
    if (s.talk) { await page.locator('#passage').tap({ timeout: 800 }).catch(() => {}); }
    else if (s.phone) { await snap('phone' + s.hour); await page.locator('#phone').tap({ timeout: 800 }).catch(() => {}); }
    else if (!s.playing || s.turning) { /* watching */ }
    else if (s.ringing) { if (s.side === 'front') await tap(await at('phone')); else await page.locator('#turn').tap(); }
    else if (s.door) { if (s.side === 'front') await page.locator('#turn').tap(); else { await snap('back-dawn'); await tap(await at('door')); } }
    else if (s.hatch === 'loose') { if (s.side === 'front') await page.locator('#turn').tap(); else { await snap('hatch'); await tap(await at('hatch')); } }
    else if (s.bell && s.got < s.bell && goal !== 'fail') { if (s.side === 'front') await tap(await at('bell')); else await page.locator('#turn').tap(); }
    else if (goal === 'fail') { if (s.hour === 0) { if (s.hint?.kind === 'glass') await swipe(); if (s.bell && !s.got) await tap(await at('bell')); if (s.hint?.kind === 'lever') await lever(s.hint.n); } }
    else if (s.finale) {
      if (goal === 'clear') { await snap('finale'); if (s.six) await lever(6); }
      else if (s.hatch === 'bolted') { if (s.side === 'front') await page.locator('#turn').tap(); else await tap(await at('hatch')); }
      else { await snap('finale'); const n = s.p[3] ? (s.p[2] ? 2 : 3) : !s.p[4] ? 4 : !s.p[5] ? 5 : !s.p[2] ? 2 : !s.p[1] ? 1 : 0; if (n) await lever(n); }
    }
    else if (s.hour === 0) { if (s.hint?.kind === 'glass') { await swipe(); await snap('wiped'); } else if (s.hint?.kind === 'lever') await lever(s.hint.n); }
    else {
      const f = s.faults, p = s.p; if (s.writing) await snap('word' + s.hour);
      if (f.some(x => x[0] === 'BANK') && s.fog > .5 && f.some(x => x[3])) await swipe();
      if (goal === 'line') { if (s.fog > .4) await swipe(); }
      else if (f.some(x => x[0] === 'SPUR')) { if (p[1]) await lever(1); else if (p[4]) await lever(4); }
      else if (f.some(x => x[0] === 'JUNCTION')) { /* let it pass */ }
      else if (f.length) { if (p[1] && !s.arm) await lever(1); else { const n = !p[3] ? 3 : !p[2] ? 2 : !p[4] ? 4 : !p[1] ? 1 : 0; if (n) await lever(n); } }
      else { const n = p[1] ? 1 : p[4] ? 4 : p[2] ? 2 : p[3] ? 3 : 0; if (n) await lever(n); }
    }
    await page.waitForTimeout(90);
  }
  const st = await page.evaluate(() => ({ h: __game.night.hour, b: __game.night.rail.below, sp: __game.night.rail.spared, hint: __game.night.hint, q: __game.view.S.quality, t: __game.night.t }));
  const want = { clear: 'All Clear', relieved: 'Relieved', line: 'Line Clear', fail: 'failed' }[goal];
  ok(`${engine} ${goal}: reaches "${want}"`, end === want, JSON.stringify({ end, fails, minutes: +(st.t / 60).toFixed(1), ...st })); ok(`${engine} ${goal}: no page errors`, !t.errors.length, t.errors.slice(0, 4).join('\n').slice(0, 1500)); await t.done();
}
const old = { endings: ['clear'], hour: 0, nights: 2, volume: .9, hints: true, rubbed: true };
if (only === 'all' || only === 'clear') await night('clear'); if (only === 'all' || only === 'relieved') await night('relieved'); if (only === 'all' || only === 'line') await night('line', old); if (only === 'all' || only === 'fail') await night('fail');
process.exitCode = bad ? 1 : 0;
