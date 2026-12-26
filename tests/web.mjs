// Production-build checks: layout, dialogs, saving, offline play, keyboard, Safari's engine.
import { launch } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

execFileSync(process.execPath, [path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tools/build.mjs')]);
let bad = 0; const shots = process.argv[2], ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`, x); if (!c) bad++; };
for (const engine of ['chromium', 'webkit']) {
  const t = await launch({ dist: true, engine }), { page } = t, tap = s => page.locator(s).tap();
  await tap('#begin'); await page.waitForTimeout(4800); ok(engine + ' shift starts by touch', await page.evaluate(() => __game.mode === 'play' && __game.night.ringing));
  for (const [w, h] of [[360, 640], [390, 844], [430, 932], [844, 390], [768, 1024], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(450);
    const r = await page.evaluate(() => { const v = __game.view, off = [], names = [['phone'], ['bell'], ['card'], ['glass'], ...[1, 2, 3, 4, 5, 6].map(n => ['lever', n])]; for (const [k, n] of names) { const p = v.where(k, n); if (!p || p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) { off.push(k + (n || '')); continue; } const hit = v.pick(p.x, p.y); if (hit?.kind !== k || (n && hit.n !== n)) off.push(`${k}${n || ''}->${hit?.kind}${hit?.n || ''}`); } for (const s of ['#pause', '#turn']) { const b = document.querySelector(s).getBoundingClientRect(); if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) off.push(s); } const gap = Math.abs(v.where('lever', 2).x - v.where('lever', 1).x); return { off, gap: Math.round(gap), scroll: document.documentElement.scrollWidth > innerWidth }; });
    ok(`${engine} ${w}x${h} everything is on screen and touchable`, !r.off.length && !r.scroll && r.gap >= 30, `lever gap ${r.gap}px ${r.off.join(' ')}`); if (shots) await page.screenshot({ path: `${shots}/${engine}-${w}x${h}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300); await tap('#pause'); ok(engine + ' pauses', await page.evaluate(() => __game.paused)); await tap('#s-card'); await page.waitForTimeout(200); if (shots) await page.screenshot({ path: `${shots}/${engine}-card.png` });
  const box = await page.locator('.rub canvas').boundingBox(); await page.evaluate(b => { const c = document.querySelector('.rub canvas'), f = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 5, clientX: x, clientY: y, bubbles: true })); f('pointerdown', b.x + 5, b.y + 10); for (let i = 0; i < 14; i++) f('pointermove', i % 2 ? b.x + 8 : b.x + b.width - 8, b.y + 8 + i * (b.height - 16) / 14); f('pointerup', b.x + 5, b.y + 50); }, box); await page.waitForTimeout(1100);
  ok(engine + ' the inked-out code rubs clean', await page.evaluate(() => !document.querySelector('.rub canvas') && JSON.parse(localStorage['allclear.v1']).rubbed)); if (shots) await page.screenshot({ path: `${shots}/${engine}-card2.png` });
  await page.locator('#card .close').tap(); await tap('#s-back'); await page.waitForTimeout(150); ok(engine + ' resumes', await page.evaluate(() => !__game.paused)); await page.evaluate(() => { __game.night.act('phone'); __game.save.hour(3, 2, 0); }); await page.reload(); await page.waitForFunction(() => window.__game); ok(engine + ' remembers the hour', /02:00/.test(await page.locator('#resume-night').textContent()));
  if (engine === 'chromium') { await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => caches.keys().then(k => k.length > 0)); await page.waitForTimeout(500); t.srv.kill(); await t.ctx.setOffline(true); await page.reload(); await page.waitForFunction(() => window.__game, null, { timeout: 15000 }).catch(() => {}); ok('plays offline after the first visit', await page.evaluate(() => !!window.__game)); }
  ok(engine + ' no page errors', !t.errors.length, t.errors.slice(0, 4).join('\n').slice(0, 1200)); await t.done();
}
{ const t = await launch({ dist: true, touch: false, width: 1280, height: 720 }), { page } = t; await page.locator('#begin').click(); await page.waitForTimeout(4500); await page.keyboard.press('Space'); await page.waitForTimeout(700); for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(600); } await page.waitForTimeout(1200); await page.keyboard.press('3'); await page.keyboard.press('2'); await page.keyboard.press('w'); await page.waitForTimeout(400);
  const s = await page.evaluate(() => ({ p: __game.night.rail.pulled.slice(1, 4), fog: __game.fog.cover, line: !!__game.night.phone })); ok('keyboard answers, pulls and wipes', s.p[1] && s.p[2] && s.fog < .6 && !s.line, JSON.stringify(s)); ok('desktop no page errors', !t.errors.length, t.errors.join('\n')); if (shots) await page.screenshot({ path: `${shots}/desktop.png` }); await t.done(); }
process.exitCode = bad ? 1 : 0;
