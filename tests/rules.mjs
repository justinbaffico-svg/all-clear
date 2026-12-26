// The railway rules, without a browser.
import { Rail } from '../src/sim.js';
import { Fog } from '../src/fog.js';
import * as story from '../src/story.js';

let bad = 0; const ok = (name, pass, extra = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}`, extra); if (!pass) bad++; };
const run = (r, s, fog = 0) => { for (let t = 0; t < s; t += .05) r.step(.05, fog); };
const make = () => { const log = []; const r = new Rail((k, e) => log.push([k, e])); r.log = log; return r; };
const pull = (r, ...n) => n.map(x => r.move(x));

{ const r = make(); ok('signal 1 needs the lock', !r.move(1)); ok('order 3 2 4 1 works', pull(r, 3, 2, 4, 1).every(Boolean)); ok('points are held while locked', !r.move(3)); ok('gate is held while 1 is pulled', !r.move(4)); ok('order 1 4 2 3 restores', pull(r, 1, 4, 2, 3).every(Boolean) && r.normal); }
{ const r = make(); pull(r, 2); ok('signal never clears for Town while sealed', !r.move(1)); ok('5 is sealed', !r.move(5)); ok('6 is locked', !r.move(6)); }
{ const r = make(); r.send({ pace: 5 }); pull(r, 3, 2, 4, 1); run(r, 18); ok('fault reaches the spur', r.faults[0]?.at === 'SPUR', r.faults[0]?.at); pull(r, 1, 4); run(r, 5); ok('and is grounded when the gate shuts', r.below === 1 && !r.faults.length); }
{ const r = make(); r.send({ pace: 5 }); pull(r, 3, 2, 4, 1); run(r, 40); ok('an open gate lets it out again', r.log.some(l => l[0] === 'escape')); }
{ const r = make(); r.send({ pace: 5, patience: 20, nerve: 5 }); run(r, 14, 0); ok('held at danger with clear glass is safe', r.faults[0].at === 'BANK' && !r.faults[0].near); run(r, 16, .9); ok('fogged glass brings it to the window', r.log.some(l => l[0] === 'fail' && l[1].why === 'glass')); }
{ const r = make(); r.send({ pace: 5, patience: 10 }); run(r, 40); ok('ignored, it walks to Town', r.log.some(l => l[0] === 'fail' && l[1].why === 'town')); }
{ const r = make(); r.mercy = true; r.send({ pace: 5, patience: 10 }); run(r, 40); ok('second shift lets it go home', r.spared === 1 && !r.faults.length && !r.log.some(l => l[0] === 'fail')); }
{ const r = make(); r.sticky = 1; pull(r, 3, 2, 4, 1); ok('arm sticks once', !r.arm && r.pulled[1]); pull(r, 1, 1); ok('second pull frees it', r.arm); }
{ const r = make(); r.restore({ below: 5 }); r.sealed = r.sixLocked = false; pull(r, 4, 5, 2, 1); ok('the road home opens', r.roadHome); }
{ const f = new Fog(); f.fill(1); f.step(.016); ok('full fog covers the pane', f.cover > .95); for (let i = 0; i < 12; i++) f.wipe(.25, i / 11, .75, i / 11, .08); f.rate = 0; f.step(.016); ok('a thorough wipe clears it', f.cover < .2, f.cover.toFixed(2)); const c = f.cover; for (let i = 0; i < 300; i++) f.step(.05); ok('nobody breathing: the glass stays clear', f.cover < c + .2, f.cover.toFixed(2)); f.rate = .06; for (let i = 0; i < 400; i++) f.step(.05); ok('someone breathing: it fogs', f.cover > .8, f.cover.toFixed(2)); }
{ const lines = []; const walk = v => { if (typeof v === 'string') lines.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; Object.values(story).forEach(walk); ok('every line fits a phone', lines.every(l => l.length <= 120), lines.filter(l => l.length > 120).join(' | ')); ok('no em dashes', !lines.some(l => /—/.test(l))); }
process.exitCode = bad ? 1 : 0;
