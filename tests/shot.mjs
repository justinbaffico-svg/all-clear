// node tests/shot.mjs out.png [width height] [js to run in the page] [wait ms]
import { launch } from './lib.mjs';
const [out, w = 390, h = 844, js = '', ms = 1500, query = ''] = process.argv.slice(2);
const t = await launch({ width: +w, height: +h, touch: +w < 1000, scale: 2, query }); await t.page.waitForTimeout(2500);
if (js) { const r = await t.page.evaluate(js); if (r !== undefined) console.log(r); } await t.page.waitForTimeout(+ms); await t.page.screenshot({ path: out }); if (t.errors.length) console.log(t.errors.slice(0, 6).join('\n').slice(0, 3000)); await t.done();
