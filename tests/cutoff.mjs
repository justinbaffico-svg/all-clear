// The good ending has to survive cutting Control off at any moment: while it rings, and during any line.
import { launch } from './lib.mjs';
let bad = 0; const t = await launch({ scale: 1, query: '&speed=8' }), { page } = t; await page.waitForTimeout(500);
for (const [ringing, lines] of [[true, 0], [false, 0], [false, 1], [false, 2]]) {
  const r = await page.evaluate(async ([ringing, lines]) => {
    const g = __game, n = g.night, sleep = ms => new Promise(ok => setTimeout(ok, ms)), until = async (f, ms = 40000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) return false; await sleep(15); } return true; }, talk = async () => { while (n.ringing || n.phone) { if (n.ringing) n.act('phone'); g.ui.phoneNext(); await sleep(15); } };
    document.querySelector('#end').hidden = true; g.save.data.endings = []; g.play(5); if (!await until(() => n.ringing)) return 'no first call'; const pump = setInterval(() => { if (!n.finale) { if (n.ringing) n.act('phone'); g.ui.phoneNext(); } }, 15); if (!await until(() => n.finale)) return 'no finale'; clearInterval(pump);
    n.act('hatch'); await sleep(200); await talk(); for (const k of [4, 5]) n.act('lever', k); await sleep(500); await talk(); n.act('lever', 2); if (!await until(() => n.ringing, 6000)) return 'no last call';
    if (!ringing) { n.act('phone'); if (!await until(() => n.phone, 5000)) return 'no voice'; for (let i = 0; i < lines; i++) { const was = n.phone; await until(() => { g.ui.phoneNext(); return n.phone !== was; }, 5000); } }
    n.act('lever', 1); if (!await until(() => n.doorReady)) return 'stalled'; if (n.phone || n.ringing || !document.querySelector('#phone').hidden) return 'still on the phone'; return 'ok';
  }, [ringing, lines]);
  console.log(`${r === 'ok' ? 'PASS' : 'FAIL'}  cut off ${ringing ? 'while ringing' : 'during line ' + (lines + 1)}`, r === 'ok' ? '' : r); if (r !== 'ok') bad++;
}
if (t.errors.length) { bad++; console.log('FAIL  page errors', t.errors.slice(0, 3).join('\n')); } await t.done(); process.exitCode = bad ? 1 : 0;
