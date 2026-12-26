import { createView, PATH } from './view.js';
import { Fog } from './fog.js';
import { createAudio } from './audio.js';
import { createNight } from './night.js';
import { createUI, drawBoard } from './ui.js';
import { HOUR } from './story.js';

const $ = s => document.querySelector(s), KEY = 'allclear.v1', q = new URLSearchParams(location.search);
const save = {
  data: { endings: [], hour: 0, nights: 1, volume: .9, gentle: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, hints: true },
  write() { try { localStorage.setItem(KEY, JSON.stringify(save.data)); } catch {} },
  hour(h, below = 0, spared = 0) { save.data.hour = h; save.data.at = { hour: h, below, spared }; save.write(); },
  end(kind) { if (!save.data.endings.includes(kind)) save.data.endings.push(kind); save.data.hour = 0; save.data.at = null; save.data.nights++; save.write(); },
};
try { Object.assign(save.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}

const audio = createAudio(), ui = createUI(save), fog = new Fog(); fog.fill(1);
let view, night, mode = 'title', paused = false, last = 0, boardT = 0, clockT = 0, fade = 0;

function apply() { audio.setVolume(save.data.volume); if (view) view.S.calm = save.data.calm; if (night) night.gentle = save.data.gentle; $('#s-volume').value = save.data.volume; $('#s-gentle').checked = save.data.gentle; $('#s-calm').checked = save.data.calm; $('#s-hints').checked = save.data.hints; }
function pause(on) { if (on === paused || (on && mode !== 'play')) return; paused = on; if (on) audio.suspend(); else audio.resume(); }

function showTitle() {
  mode = 'title'; night?.stop(); $('#hud').hidden = true; $('#end').hidden = true; $('#title').classList.remove('gone'); $('#title').hidden = false; ui.ring(null); ui.hint(null); $('#caption').classList.remove('on'); $('#passage').replaceChildren();
  fog.fill(1); fog.rate = .004; fog.low = 0; const wide = view.S.wide; fog.write(wide ? 'ALL CLEAR' : 'ALL', .5, wide ? .56 : .68, wide ? .19 : .30, { speed: 1.5, keep: 1e9 }); if (!wide) fog.write('CLEAR', .5, .32, .27, { speed: 1.5, keep: 1e9 });
  if (night) { night.lampTo = .85; night.dreadTo = .2; night.dawnTo = night.dawn = 0; night.reveal = 0; night.door = 0; night.showRelief = false; night.lampsDead = false; night.finale = false; night.rail.restore({ below: 0 }); if (view.S.side !== 'front') view.turn('front'); for (let n = 1; n < 7; n++) view.setLever(n, 0); }
  const h = save.data.hour, r = $('#resume-night'); r.hidden = !h; if (h) r.textContent = `Continue from ${HOUR[h][0]}`; $('#begin').textContent = h ? 'Start from 23:00' : save.data.endings.length ? 'Work the shift again' : 'Begin the shift';
  const names = { clear: 'All Clear', relieved: 'Relieved', line: 'Line Clear' }; $('#marks').textContent = save.data.endings.length ? 'Endings found: ' + save.data.endings.map(e => names[e]).join(', ') : '';
}
async function play(hour) { await audio.unlock(); audio.music(null); $('#title').classList.add('gone'); setTimeout(() => { $('#title').hidden = mode !== 'title'; }, 800); $('#end').hidden = true; $('#hud').hidden = false; mode = 'play'; paused = false; $('#scene').focus({ preventScroll: true }); night.start(hour); }

// ---- Hands
const touches = new Map(), c = $('#scene');
c.addEventListener('pointerdown', e => {
  if (e.button) return; audio.unlock(); e.preventDefault(); const hit = view?.pick(e.clientX, e.clientY); if (!hit) return; try { c.setPointerCapture(e.pointerId); } catch {}
  const h = { ...hit, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; touches.set(e.pointerId, h);
  if (mode !== 'play') { if (hit.kind === 'glass') h.glass = true; return; }
  if (hit.kind === 'lever') { h.from = night.rail.pulled[hit.n]; if (night.playing) view.dragLever(hit.n, h.from); }
  else if (hit.kind === 'bell') night.act('bell');
});
c.addEventListener('pointermove', e => {
  const h = touches.get(e.pointerId); if (!h) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; h.moved += Math.hypot(dx, dy);
  if (h.kind === 'glass') { const a = view.glassAt(h.x, h.y), b = view.glassAt(e.clientX, e.clientY); if (a && b) { const took = fog.wipe(a.u, a.v, b.u, b.v, .062); audio.wipe(Math.min(1, Math.hypot(dx, dy) / 26) * (took > 1 ? 1 : .6)); if (took > 8) ui.buzz(3); } }
  if (h.kind === 'lever' && night.playing && !h.done) { const k = h.from + (e.clientY - h.y0) / 84, jam = night.rail.jam(h.n), lim = jam ? .16 : 1, v = Math.min(h.from ? 1.05 : lim, Math.max(h.from ? 1 - lim : -.05, k)); view.dragLever(h.n, v); if (Math.abs(e.clientY - h.y0) > 14 && (h.from ? k < .45 : k > .55)) { h.done = true; view.dragLever(h.n, null); night.act('lever', h.n); } }
  h.x = e.clientX; h.y = e.clientY;
});
const lift = e => {
  const h = touches.get(e.pointerId); if (!h) return; touches.delete(e.pointerId); if (h.kind === 'lever') view.dragLever(h.n, null); if (mode !== 'play' || e.type === 'pointercancel') return; const tap = h.moved < 14;
  if (h.kind === 'lever' && tap && !h.done) night.act('lever', h.n);
  else if (tap && h.kind === 'card') { if (night.playing) open('card'); } else if (tap && h.kind === 'book') { if (night.playing) open('book'); }
  else if (tap && ['phone', 'hatch', 'door'].includes(h.kind)) night.act(h.kind);
  else if (h.kind === 'none' && Math.abs(h.x - h.x0) > 70 && Math.abs(h.x - h.x0) > Math.abs(h.y - h.y0) * 1.5) turn();
};
c.addEventListener('pointerup', lift); c.addEventListener('pointercancel', lift); c.addEventListener('contextmenu', e => e.preventDefault());

function turn() { if (mode !== 'play' || !night.playing) return; if (view.turn(view.S.side === 'front' ? 'back' : 'front')) { touches.clear(); for (let n = 1; n < 7; n++) view.dragLever(n, null); $('#turn').setAttribute('aria-label', view.S.side === 'front' ? 'Turn round' : 'Turn back to the frame'); } }
function open(what) { touches.clear(); for (let n = 1; n < 7; n++) view.dragLever(n, null); pause(true); if (what === 'card') ui.openCard(); else if (what === 'book') ui.openBook(night); else { const inPlay = mode === 'play'; for (const id of ['#s-card', '#s-hour', '#s-quit']) $(id).hidden = !inPlay; $('#settings').showModal(); } }
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('close', () => { if (![...document.querySelectorAll('dialog')].some(x => x.open)) pause(false); }); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.querySelectorAll('.close').forEach(b => b.addEventListener('click', () => d.close())); }
$('#turn').onclick = turn; $('#pause').onclick = () => open('settings'); document.querySelectorAll('.open-settings').forEach(b => { b.onclick = () => open('settings'); });
$('#s-back').onclick = () => $('#settings').close(); $('#s-card').onclick = () => { ui.openCard(); }; $('#s-hour').onclick = () => { $('#settings').close(); night.start(night.hour); }; $('#s-quit').onclick = () => { $('#settings').close(); showTitle(); };
for (const [id, k] of [['#s-gentle', 'gentle'], ['#s-calm', 'calm'], ['#s-hints', 'hints']]) $(id).onchange = e => { save.data[k] = e.target.checked; save.write(); apply(); };
$('#s-volume').oninput = e => { save.data.volume = +e.target.value; save.write(); apply(); };
$('#begin').onclick = () => play(0); $('#resume-night').onclick = () => play(save.data.hour); $('#again').onclick = () => play(0); $('#home').onclick = showTitle;

addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || mode !== 'play' || e.repeat || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(), onButton = document.activeElement?.tagName === 'BUTTON';
  if (/^[1-6]$/.test(k)) { if (view.S.side === 'front') night.act('lever', +k); } else if (k === 'b') night.act('bell'); else if (k === 't' || k === 'tab' && !onButton) { e.preventDefault(); turn(); } else if (k === 'c') { if (night.playing) open('card'); } else if (k === 'r') { if (night.playing) open('book'); }
  else if ((k === ' ' || k === 'enter') && !onButton) { e.preventDefault(); if (!ui.phoneNext()) { if (ui.next) ui.next(); else if (night.ringing) night.act('phone'); else if (view.S.side === 'back') night.act(night.doorReady ? 'door' : 'hatch'); } }
  else if (k === 'p') night.act('phone'); else if (k === 'w') { for (let i = 0; i < 5; i++) fog.wipe(.28, .15 + i * .175, .72, .15 + i * .175, .1); audio.wipe(.8); } else if (k === 'escape') open('settings');
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !document.querySelector('dialog[open]')) open('settings'); audio.suspend(); } else if (!paused) audio.resume(); });

let hintKey = '', hintAt = 0;
function hints() {
  const h = night.hint, key = h ? h.kind + (h.n || '') + h.text : ''; if (key !== hintKey) { hintKey = key; hintAt = night.t; }
  for (let n = 1; n < 7; n++) view.levers[n].glow = 0; $('#turn').classList.toggle('call', !!h && h.kind === 'turn');
  const early = night.hour === 0 || h?.kind === 'phone' || h?.kind === 'door' || h?.kind === 'hatch' || h?.kind === 'turn'; if (!h || night.phone || paused || (!save.data.hints && !early) || night.t - hintAt < h.after) { ui.ring(null); ui.hint(null); return; }
  if (!view.S.wide) { const s = view.S.side === 'front' && !view.turning && view.where('strip'); document.body.style.setProperty('--strip', s ? `${Math.round(innerHeight - s.y - 18)}px` : 'auto'); document.body.classList.toggle('strip', !!s); } else document.body.classList.remove('strip');
  ui.hint(h.text); if (h.kind === 'lever') view.levers[h.n].glow = 1; const wrong = view.S.side !== (['hatch', 'door'].includes(h.kind) ? 'back' : 'front'); if (h.kind !== 'turn' && wrong) $('#turn').classList.add('call'); ui.ring(h.kind === 'turn' || wrong || view.turning || h.kind === 'glass' ? null : view.where(h.kind, h.n));
}

const step = dt => { fog.step(dt); night.step(dt, PATH); };
function frame(ms) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (ms - last) / 1000 || 0); last = ms; const dt = Math.min(.05, raw), n = night, U = view.uniforms;
  if (!paused) { const s = Number(q.get('speed')) || 1; for (let i = 0; i < s; i++) step(dt); clockT += dt; }
  const L = view.light; L.uLamp.value = n.lamp * .86; U.post.uWarm.value = n.dawn * .8; L.uDawn.value = n.dawn; view.door.value = n.door; const ease = (u, v, r) => { u.value += (v - u.value) * Math.min(1, dt * r); };
  ease(U.out.uArm, n.rail.arm ? 1 : 0, 5); U.out.uPoints.value = n.rail.pulled[3]; ease(U.glass.uReveal, n.reveal, .8); U.glass.uBelow.value = n.rail.below / 5; U.post.uDread.value = save.data.calm ? n.dread * .5 : n.dread; U.out.uMist.value = .7 + n.dread * .5;
  fade += ((mode === 'load' ? 0 : 1) - fade) * Math.min(1, dt * 1.4); U.post.uFade.value = fade * (n.failing ? .5 : 1);
  if (view.props.Bolt) view.props.Bolt.visible = n.door < .3; if (view.props.Bolt) view.props.Bolt.position.x = view.boltX + (n.hatch === 'bolted' ? 0 : view.boltOut); view.relief.visible = !!n.showRelief && view.relief.material.map; if (view.relief.visible) view.relief.material.opacity = Math.min(1, view.relief.material.opacity + dt * .5); else view.relief.material.opacity = 0;
  if ((boardT += dt) > .1) { boardT = 0; drawBoard(view.boardCanvas, n); view.boardTex.needsUpdate = true; }
  if (mode === 'play') hints(); view.render(clockT, dt, fog);
}

(async () => {
  try {
    mode = 'load'; await Promise.all([document.fonts.load('700 40px "Cabin Condensed"'), document.fonts.load('400 20px "Cabin Condensed"')]).catch(() => {});
    view = await createView(c, k => { $('#begin').textContent = `Loading ${Math.round(k * 100)}%`; });
    view.boltX = view.props.Bolt?.position.x || 0; view.boltOut = .13; view.tapBell = () => { const p = view.props.Plunger; if (!p) return; const y = p.userData.y ??= p.position.y; p.position.y = y - .012; setTimeout(() => { p.position.y = y; }, 90); };
    const img = new Image(); img.src = 'assets/paint/hand.webp'; await img.decode().then(() => { const n = 128, k = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data; fog.palm = Float32Array.from({ length: n * n }, (_, i) => d[i * 4 + 3] / 255 * d[i * 4] / 255); fog.palmN = n; }).catch(() => {});
    night = createNight({ fog, audio, view, ui, save }); apply(); drawBoard(view.boardCanvas, night); view.boardTex.needsUpdate = true; showTitle(); $('#begin').disabled = false; document.body.classList.add('ready'); requestAnimationFrame(frame);
    if (q.has('test')) { window.__game = { night, view, fog, ui, audio, save, step, play, turn, get mode() { return mode; }, get paused() { return paused; } }; ui.auto = q.has('auto'); ui.speed = Number(q.get('speed')) || 1; }
  } catch (e) { console.error(e); $('#begin').textContent = 'This device cannot show the game'; }
})();
c.addEventListener('webglcontextlost', e => { e.preventDefault(); if (mode === 'play') save.write(); location.reload(); });
if (window.ALLCLEAR_SW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
