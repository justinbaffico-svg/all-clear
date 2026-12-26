// Text, menus, the instruction card, the register, and the live diagram.
import { HOUR, CARD, BOOK, FIVE } from './story.js';

const $ = s => document.querySelector(s), esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), sleep = ms => new Promise(r => setTimeout(r, ms));

export function createUI(save) {
  let capT = 0, phoneCb = null;
  const ui = {
    auto: false, speed: 1,
    buzz(p) { if (save.data.buzz !== false) try { navigator.vibrate?.(p); } catch {} },
    caption(text, { bells = 0 } = {}) {
      if (!text) return; const el = $('#caption'); el.innerHTML = (bells ? `<span class="pips" aria-hidden="true">${'●'.repeat(bells)}</span>` : '') + esc(text); el.classList.add('on'); clearTimeout(capT); capT = setTimeout(() => el.classList.remove('on'), 3200 + text.length * 55);
    },
    sound(text) { ui.caption(text); },
    hint(text) { const el = $('#hint'); if (text) { if (el.textContent !== text) el.textContent = text; el.classList.add('on'); } else el.classList.remove('on'); },
    ring(at) { const r = $('#ring'); r.hidden = !at; if (at) r.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`; },
    phone(line, cb) { const el = $('#phone'); phoneCb = cb || null; el.hidden = !line; if (line) { $('#line').textContent = line; $('#caption').classList.remove('on'); } },
    phoneNext() { const cb = phoneCb; if (cb) { phoneCb = null; cb(); return true; } return false; },
    async hour(h) { const el = $('#hour'); el.children[0].textContent = HOUR[h][0]; el.children[1].textContent = HOUR[h][1]; el.classList.add('on'); await sleep(2100 / ui.speed); el.classList.remove('on'); await sleep(700 / ui.speed); },
    async passage(lines, each, hold) {
      const box = $('#passage'); box.classList.remove('talk');
      for (const l of lines) { each?.(); const p = document.createElement('p'); p.textContent = l; box.replaceChildren(p); await sleep(40); p.classList.add('on'); await sleep((hold ? hold * 1000 : 1900 + l.length * 48) / ui.speed); p.classList.remove('on'); await sleep(900 / ui.speed); if (p.parentNode) p.remove(); }
    },
    async dialogue(lines) {
      const box = $('#passage'); box.classList.add('talk');
      for (const [who, l] of lines) { const p = document.createElement('p'); p.innerHTML = (who ? `<b>${esc(who)}</b>` : '') + esc(l); box.replaceChildren(p); await sleep(40); p.classList.add('on'); const go = new Promise(ok => { box.onclick = ok; ui.next = ok; }); await sleep(350 / ui.speed); await Promise.race([go, sleep((3600 + l.length * 75) / ui.speed)]); p.classList.remove('on'); await sleep(420 / ui.speed); }
      box.onclick = ui.next = null; box.classList.remove('talk'); box.replaceChildren();
    },
    async fail(why, line) { const el = $('#lost'); el.children[0].textContent = why; el.children[1].textContent = ''; el.hidden = false; await sleep(2200 / ui.speed); el.children[1].textContent = line; await sleep(2600 / ui.speed); el.hidden = true; },
    nudge() { ui.caption('There is a line on the instruction card that somebody did not want read.'); },
    ending(kind, { night = 2 } = {}) {
      $('#passage').replaceChildren(); const el = $('#end'), n = save.data.endings.length;
      const E = {
        clear: ['All Clear', `<p>The five are still in Spur 3. It is eleven o’clock.</p><p>Look again at who is breathing on the glass. Look again at the card.</p>`, `Begin night ${night}`],
        relieved: ['Relieved', `<ul>${FIVE.map(f => `<li><b>${f[0]}</b>, ${f[1]}, ${f[2]}.</li>`).join('')}</ul>${save.data.endings.includes('line') ? '' : '<p>On a second shift you can hear what they are saying. You do not have to pull anything.</p>'}`, 'Work the shift again'],
        line: ['Line Clear', `<ul>${FIVE.map(f => `<li><b>${f[0]}</b>, ${f[1]}, walked home.</li>`).join('')}</ul><p>Nobody was ever under the floor.</p>`, 'Work the shift again'],
      }[kind];
      el.children[0].textContent = E[0]; el.children[1].innerHTML = E[1] + `<p>Endings found: ${n} of 3</p>`; $('#again').textContent = E[2]; el.hidden = false; $('#hud').hidden = true; $('#again').focus({ preventScroll: true });
    },
    openCard() {
      const pips = n => '●'.repeat(n);
      $('#card .sheet').innerHTML = `<h2>${CARD.title}</h2><p class="sub">${CARD.sub}</p><ol>${CARD.rules.map(r => `<li>${esc(r).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</li>`).join('')}</ol><h3>Block bell</h3><div class="codes">${CARD.bells.map((b, i) => `<b>${pips(i + 1)}</b><span>${b}</span>`).join('')}</div><div class="rub"><b>${pips(5)}</b> ${CARD.five}<ol>${CARD.how.map(h => `<li>${h}</li>`).join('')}</ol><canvas role="button" tabindex="0" aria-label="Code five, inked out by order. Rub it, or press Enter, to read it."></canvas></div>`;
      $('#card').showModal(); $('#card').scrollTop = 0; ink($('.rub canvas'), save);
    },
    openBook(night) {
      const s = $('#book .sheet'), tonight = () => { const rows = []; for (let h = 0; h <= night.hour; h++) if (h < night.hour || h === 0) rows.push([HOUR[h][0], BOOK.tonight[h]]); if (night.hour === 5) rows.push(['04:00', BOOK.tonight[5]]); s.innerHTML = `<h2>Train register</h2><p class="sub">14 November 1965</p>${rows.map(r => `<div class="row"><b>${r[0]}</b><p>${r[1]}</p><i>E. Aldous</i></div>`).join('')}`; $('#newer').disabled = true; $('#older').disabled = false; };
      const old = () => { const n = night.shift ? 5 : Math.min(5, night.hour + 1); s.innerHTML = `<h2>Earlier pages</h2><p class="sub">Harrow Moss</p>${BOOK.old.slice(0, n).map(r => `<div class="row"><b>${r[0]}, ${r[1]}</b><p>${r[2]}</p><i>${r[3]}</i></div>`).join('')}${n < 5 ? '<p>The next pages are stuck together with damp.</p>' : ''}`; $('#newer').disabled = false; $('#older').disabled = true; };
      $('#older').onclick = old; $('#newer').onclick = tonight; tonight(); $('#book').showModal();
    },
  };
  $('#phone').addEventListener('click', () => ui.phoneNext());
  return ui;
}

// The struck-out code. Rub the ink away with a thumb.
function ink(c, save) {
  const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = c.width = r.width * k, h = c.height = r.height * k, x = c.getContext('2d'); if (save.data.rubbed) { c.remove(); return; }
  x.fillStyle = '#1b1a17'; x.beginPath(); x.moveTo(4, 9); for (let i = 0; i <= 24; i++) x.lineTo(4 + (w - 8) * i / 24, 4 + Math.random() * 7 * k); for (let i = 24; i >= 0; i--) x.lineTo(4 + (w - 8) * i / 24, h - 4 - Math.random() * 8 * k); x.fill();
  for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(${i % 2 ? '60,54,44' : '8,8,7'},.5)`; x.lineWidth = 1 + Math.random() * 3 * k; x.beginPath(); const y = Math.random() * h; x.moveTo(0, y); x.lineTo(w, y + (Math.random() - .5) * 14 * k); x.stroke(); }
  x.fillStyle = 'rgba(207,195,160,.75)'; x.font = `${15 * k}px "Cabin Condensed"`; x.textAlign = 'center'; x.fillText(CARD.rub, w / 2, h / 2);
  let last = null, moves = 0; const done = () => { save.data.rubbed = true; save.write(); c.style.transition = 'opacity .8s'; c.style.opacity = 0; setTimeout(() => c.remove(), 850); };
  const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
  c.onpointerdown = e => { last = at(e); try { c.setPointerCapture(e.pointerId); } catch {} }; c.onpointerup = c.onpointercancel = () => { last = null; };
  c.onpointermove = e => { if (!last) return; const p = at(e); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineWidth = 34 * k; x.strokeStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke(); moves += Math.hypot(p[0] - last[0], p[1] - last[1]) / k; last = p; if (moves > 1500) { c.onpointermove = null; done(); } };
  c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(); } };
}

// The track diagram, drawn on the board above the window.
export function drawBoard(cv, N) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, r = N.rail, t = N.t, p = r.pulled, all = N.lampsDead === 'all';
  g.fillStyle = '#15231d'; g.fillRect(0, 0, W, H); const v = g.createRadialGradient(W / 2, H * .9, 60, W / 2, H * .6, W * .62); v.addColorStop(0, 'rgba(255,196,120,.13)'); v.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d9d0b4'; g.textBaseline = 'middle'; g.font = '700 46px "Cabin Condensed",sans-serif'; g.textAlign = 'left'; g.fillText('HARROW MOSS', 40, 52);
  g.textAlign = 'right'; const c = Math.floor(N.clock) % 1440; g.font = '700 64px "Cabin Condensed",sans-serif'; g.fillStyle = '#f0c27c'; g.fillText(`${String(c / 60 | 0).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`, W - 168, 56);
  const Y = 205, jx = 690, sy = 400, cream = '#d9d0b4'; g.lineCap = 'butt'; g.lineWidth = 17;
  const line = (col, ...q) => { g.strokeStyle = col; g.beginPath(); g.moveTo(...q[0]); for (const a of q.slice(1)) g.lineTo(...a); g.stroke(); };
  line(cream, [40, Y], [jx - 6, Y]); line(p[3] ? '#6c6b5b' : cream, [jx + 30, Y], [W - 40, Y]); line(p[3] ? cream : '#6c6b5b', [jx + 22, Y + 36], [jx - 62, sy], [jx - 190, sy]); line(cream, [jx - 6, Y], p[3] ? [jx + 22, Y + 36] : [jx + 30, Y]);
  g.fillStyle = '#080d0b'; g.beginPath(); g.moveTo(40, Y - 34); g.lineTo(104, Y - 34); g.arc(104, Y, 34, -Math.PI / 2, Math.PI / 2); g.lineTo(40, Y + 34); g.fill();
  // The box itself, above the spur. Its lamp has never been lit.
  g.strokeStyle = cream; g.lineWidth = 4; g.strokeRect(150, sy - 62, 340, 122);
  const lamp = (x, y, on, name, { col = [255, 70, 38], R = 25, dy = 50, dead = false } = {}) => {
    const k = all || dead ? 0 : on; g.fillStyle = '#0a0d0b'; g.beginPath(); g.arc(x, y, R + 6, 0, 7); g.fill(); g.fillStyle = `rgb(${60 + (col[0] - 60) * k},${26 + (col[1] - 26) * k},${20 + (col[2] - 20) * k})`; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
    if (k > .05) { const h = g.createRadialGradient(x, y, 4, x, y, R * 3.4); h.addColorStop(0, `rgba(${Math.min(255, col[0] + 60)},${col[1] + 110},${col[2] + 90},${.85 * k})`); h.addColorStop(.3, `rgba(${col},${.5 * k})`); h.addColorStop(1, `rgba(${col},0)`); g.fillStyle = h; g.beginPath(); g.arc(x, y, R * 3.4, 0, 7); g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.arc(x - 8, y - 9, 6, 0, 7); g.fill(); }
    if (name) { g.fillStyle = cream; g.font = '700 33px "Cabin Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(name, x, y + dy); }
  };
  const lit = at => { const f = r.faults.find(q => q.at === at); return f ? .8 + .2 * Math.sin(t * 2.4) : 0; }, dead = N.lampsDead === true;
  lamp(150, Y, lit('TUNNEL'), 'TUNNEL', { dy: -56 }); lamp(390, Y, lit('BANK'), 'BANK', { dy: -56, dead }); lamp(jx - 6, Y, lit('JUNCTION'), 'JUNCTION', { dy: -56, dead }); lamp(W - 130, Y, Math.max(lit('TOWN'), Math.min(1, N.townLamps)), 'TOWN', { dy: -56, col: N.finale ? [255, 214, 130] : [255, 70, 38] });
  // Signal 1 repeats the lever, not the arm.
  g.strokeStyle = cream; g.lineWidth = 6; g.beginPath(); g.moveTo(540, Y + 14); g.lineTo(540, Y + 92); g.stroke(); g.save(); g.translate(540, Y + 84); g.rotate(p[1] ? .75 : 0); g.fillStyle = p[1] ? '#3fae6e' : '#c5392a'; g.fillRect(-62, -11, 62, 22); g.restore(); g.fillStyle = cream; g.font = '700 30px "Cabin Condensed",sans-serif'; g.textAlign = 'left'; g.fillText('1', 554, Y + 74);
  const n = r.below, spur = lit('SPUR'); for (let i = 0; i < 5; i++) lamp(196 + i * 62, sy, i < n ? .62 + .1 * Math.sin(t * 1.3 + i * 2) : i === n ? spur : 0, '', { R: 17, col: [255, 150, 52] });
  g.fillStyle = cream; g.font = '700 33px "Cabin Condensed",sans-serif'; g.textAlign = 'left'; g.fillText('SPUR 3', 162, sy - 38); g.textAlign = 'right'; g.fillText(p[4] ? 'GATE OPEN' : 'GATE SHUT', 482, sy + 38);
  lamp(W - 130, sy - 16, N.boxLamp ? 1 : 0, 'BOX MANNED', { col: [255, 214, 130], dy: 56 });
  g.fillStyle = p[5] ? '#3fae6e' : '#c5392a'; g.fillRect(W - 262, Y - 30, 10, 60); g.fillStyle = cream; g.font = '700 28px "Cabin Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(p[5] ? 'CROSSING OPEN' : 'CROSSING SHUT', W - 256, Y + 54);
}
