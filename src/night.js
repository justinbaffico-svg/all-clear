// The director. Runs the night hour by hour against the railway, the fog and the interface.
import { Rail } from './sim.js';
import { PHONE, HINT, CAPTION, FAIL, FOGWORD, END } from './story.js';

class Cancel extends Error {}

export function createNight({ fog, audio, view, ui, save, motion }) {
  let t = 0, run = 0, waits = [], sounds = new Set();
  const N = {
    hour: 0, clock: 23 * 60, clockTo: 23 * 60, playing: false, gentle: false, shift: save.data.endings.length ? 1 : 0, lampsDead: false, hatch: 'bolted', phone: null, bellWant: 0, bellGot: 0, lastTap: 0,
    lamp: 1, lampTo: 1, dread: 0, dreadTo: 0, dawn: 0, dawnTo: 0, door: 0, reveal: 0, belowLamps: 0, townLamps: 0, boxLamp: false, hint: null, wiped: 0, ringing: false, finale: false, rescue: 0, walkers: [], palmFor: null, night: save.data.nights || 1,
  };
  const rail = N.rail = new Rail(onRail);
  const say = (key, extra) => { const c = CAPTION[key]; if (c) ui.caption(c[N.shift], extra); };

  // ---- Waiting on game time, so pausing the game pauses the story
  const until = (test, { limit = Infinity, tick } = {}) => new Promise((ok, no) => waits.push({ test, ok, no, end: t + limit, tick, run }));
  const wait = s => until(() => false, { limit: s });
  const cancel = () => { run++; const old = waits; waits = []; for (const w of old) w.no(new Cancel()); };

  function onRail(kind, e) {
    if (kind === 'lever') { audio.lever(e.n, !!e.on); view.setLever(e.n, e.on); ui.buzz(18); if (e.n === 3) audio.points(!!e.on); if (e.n === 4) audio.gate(!!e.on); if (e.n === 5) audio.gate(!!e.on); }
    if (kind === 'jam') { audio.leverJam(e.n); view.kick(e.n); ui.buzz([12, 40, 12]); ui.caption(e.why); }
    if (kind === 'arm') audio.signalArm(e.clear);
    if (kind === 'near') { if (e.closer) { if (e.stage === 1) say('near1'); if (e.stage === 2) { say('near2'); audio.sting('seen'); N.palmFor = e.f; } } else if (e.stage === 0) { say('back'); } }
    if (kind === 'braced') { audio.leverJam(4); view.kick(4); ui.buzz([20, 60, 20]); say('braced'); audio.knock(1); }
    if (kind === 'spared') { say('spared'); N.townLamps++; }
    if (kind === 'overrun') say('overrun'); if (kind === 'escape') { say('escape'); audio.sting('seen'); }
    if (kind === 'section') { if (e.at === 'BANK') say('steps'); if (e.at === 'TOWN' && !N.finale) { say('town'); audio.sting(rail.mercy ? 'reveal' : 'seen'); } if (e.at === 'SPUR' && rail.below >= 2) rail.brace = 1; }
    if (kind === 'fail' && !N.finale) fail(e.why);
  }

  // ---- Telephone
  // hangUp() ends any call at once, so an ending can cut Control off mid-sentence.
  let callId = 0; const hangUp = () => { callId++; N.phone = null; N.ringing = false; audio.phoneRing(false); ui.phone(null); };
  async function call(lines, { ring = true } = {}) {
    const id = ++callId, over = () => id !== callId;
    if (ring) { N.ringing = true; audio.phoneRing(true); ui.sound('Telephone ringing'); N.hint = { kind: 'phone', text: HINT.phone, after: 3 }; await until(() => !N.ringing || over()); if (over()) return; N.hint = null; audio.phoneUp(); await wait(.5); if (over()) return; }
    for (const line of lines) { const ph = N.phone = { line, done: false }; ui.phone(line, () => { ph.done = true; }); audio.phoneVoice(Math.min(5, line.length * .045)); const from = t; await until(() => over() || (ph.done && t - from > .25), { limit: ui.auto ? Math.max(2.8, line.length * .075) : Infinity }); if (over()) return; }
    N.phone = null; ui.phone(null); audio.phoneDown(); await wait(.7);
  }

  // ---- Bell. Resolves true when the reply matches.
  async function bell(count, key, { from = 'tunnel', limit = 14 } = {}) {
    audio.bell(count, { from }); say(key || 'bell' + count, { bells: count }); N.bellWant = count; N.bellGot = 0; N.bellOk = null; await wait(count * .5 + .4);
    N.hint = { kind: 'bell', text: HINT.bell.replace('{n}', count === 1 ? 'once' : count === 2 ? 'twice' : count + ' times'), after: N.hour < 3 ? 2.5 : 7 };
    await until(() => N.bellOk != null, { limit }); const ok = N.bellOk === true; N.bellWant = 0; N.hint = null; return ok;
  }
  N.tapBell = () => { if (!N.playing) return; audio.bell(1, { from: 'own' }); ui.buzz(10); view.tapBell?.(); N.bellGot++; N.lastTap = t; };

  // Next lever to touch, for the hint ring.
  const nextLever = () => {
    const p = rail.pulled, f = rail.faults;
    if (N.finale) return !p[1] ? (p[3] ? (p[2] ? -2 : -3) : !p[4] ? 4 : !p[5] ? 5 : !p[2] ? 2 : 1) : 0;
    if (f.some(x => x.at === 'SPUR')) return p[1] ? -1 : p[4] ? -4 : 0;
    if (f.some(x => x.at === 'TUNNEL' || x.at === 'BANK')) return p[1] ? 0 : !p[3] ? (p[2] ? -2 : 3) : !p[2] ? 2 : !p[4] ? 4 : 1;
    if (!f.length) return p[1] ? -1 : p[4] ? -4 : p[2] ? -2 : p[3] ? -3 : 0; return 0;
  };
  const leverHint = after => { const n = nextLever(); if (!n) return null; const a = Math.abs(n); return { kind: 'lever', n: a, text: (n > 0 ? HINT.lever : HINT.back).replace('{n}', a), after }; };

  async function fogword() { const w = FOGWORD[N.hour]; if (!w || !rail.below) return; await until(() => fog.cover > .55 || N.hour === 5, { limit: 26 }); if (N.hour === 5) { fog.fill(1); fog.write('NOT YOUR', .5, .66, .17, { keep: 60 }); fog.write('BREATH', .5, .42, .17, { keep: 60 }); } else fog.write(w, .5, .44, .15, { keep: 26 }); await until(() => !fog.writing, { limit: 30 }); say('word'); }
  async function normal() { const from = t; await until(() => rail.normal && !rail.faults.length, { tick: () => { if (!rail.faults.length || rail.faults.some(f => f.at === 'SPUR')) N.hint = leverHint(t - from > 6 || N.hour < 2 ? 1.2 : 9); } }); N.hint = null; }
  async function knock(n) { n = Math.min(n, rail.below); if (!n) return; audio.knock(n); say('knock' + n, { bells: n }); await wait(n * .5 + 2.2); }
  const seen = from => { const f = rail.faults[0]; return f && f.at !== from; };

  const HOURS = [
    // 23:00 The shift begins. Once wiped, the glass stays clear: nobody is breathing on it.
    async () => {
      await wait(1.2); await call(PHONE.intro);
      N.wiped = 0; N.hint = { kind: 'glass', text: HINT.wipe, after: .5 }; await until(() => fog.cover < .34); N.hint = null; await wait(1.4);
      const ok = await bell(1, 'bell1', { limit: 40 }); if (ok) await wait(.8);
      await call(PHONE.prove); for (const n of [3, 2, 4, 1, -1, -4, -2, -3]) { const a = Math.abs(n); N.hint = { kind: 'lever', n: a, text: (n > 0 ? HINT.lever : HINT.back).replace('{n}', a), after: .3 }; await until(() => rail.pulled[a] === (n > 0 ? 1 : 0)); await wait(.25); }
      N.hint = null; await wait(1.2); await call(PHONE.orders, { ring: false });
    },
    // 00:00 One slow fault, exactly as the manual says.
    async () => {
      await call(PHONE[1]); rail.send({ pace: 15, patience: 90, nerve: 11 }); await wait(1.5); N.dreadTo = .25;
      await until(() => !rail.faults.length, { tick: () => { N.hint = leverHint(2.5); } }); N.hint = null; await wait(2.5); await normal(); await wait(1.5); await knock(1); await fogword(); await wait(2);
    },
    // 01:00 Answer the bell, keep the glass, and be slower to trust the timber.
    async () => {
      await call(PHONE[2]); const ok = await bell(2, 'bell2'); if (!ok) { ui.caption('No answer given. It comes on faster.'); }
      rail.send({ pace: ok ? 13 : 8.5, patience: 46, nerve: 6.5 }); N.dreadTo = .4;
      await until(() => !rail.faults.length, { tick: () => { N.hint = leverHint(14); } }); N.hint = null; await wait(1.5); if (fog.palm) { fog.stamp(fog.palm, fog.palmN, .585, .3, .19, 45); audio.glassTouch(); say('palm'); } await wait(3); await normal(); await knock(2); await fogword(); await wait(2);
    },
    // 02:00 The diagram goes blind. The arm sticks. The hatch.
    async () => {
      await call(PHONE[3]); N.lampsDead = true; N.dreadTo = .55; N.lampTo = .82; rail.sticky = 1; const ok = await bell(3, 'bell3'); rail.send({ pace: ok ? 13 : 9, patience: 60, nerve: 6 });
      let stuckAt = 0; await until(() => seen('TUNNEL'), { tick: () => { N.hint = { kind: 'glass', text: HINT.fog, after: 9 }; } }); N.hint = null;
      await until(() => rail.faults.some(f => f.at === 'JUNCTION') || !rail.faults.length, { tick: () => { if (rail.pulled[1] && !rail.arm) { stuckAt ||= t; N.hint = { kind: 'lever', n: 1, text: HINT.stuck, after: 7 }; } else { stuckAt = 0; N.hint = leverHint(16); } } }); N.hint = null;
      await until(() => !rail.faults.length, { tick: () => { N.hint = leverHint(12); } }); N.hint = null; N.lampsDead = false; await wait(2);
      if (rail.below) {
      N.hatch = 'loose'; audio.hatch(); say('hatch'); let next = t + 3.2, loud = 0;
      await until(() => N.hatch === 'bolted', { tick: () => { if (t > next) { next = t + 2.6 - Math.min(1.4, loud++ * .12); audio.hatch(); N.dreadTo = Math.min(.95, .55 + loud * .04); } N.hint = view.S.side === 'front' ? { kind: 'turn', text: HINT.turn, after: 3 } : { kind: 'hatch', text: HINT.bolt, after: 1.5 }; } });
      N.hint = null; N.dreadTo = .5; await wait(2.5); }
      await normal(); await knock(3); await fogword(); await wait(1.5);
    },
    // 03:00 Two together, in bad light. The second one knows the old code.
    async () => {
      await call(PHONE[4]); N.dreadTo = .7; const ok = await bell(2, 'bell4', { limit: 11 }); rail.send({ pace: ok ? 11 : 8, patience: 48, nerve: 5.5 });
      await until(() => seen('TUNNEL')); N.lampTo = .1; say('gutter'); await wait(1);
      rail.send({ pace: 21, patience: 80, nerve: 999, special: true });
      await until(() => rail.faults.length < 2, { tick: () => { N.hint = leverHint(18); } }); N.hint = null; N.lampTo = .55; knock(Math.max(0, rail.below)).catch(() => {});
      await until(() => { const f = rail.faults[0]; return !f || (f.at === 'BANK' && f.t > .55) || f.at === 'JUNCTION' || f.at === 'SPUR'; });
      if (rail.faults.length) { audio.bell(5); say('bell5', { bells: 5 }); N.bellWant = 5; N.bellGot = 0; N.bellOk = null; until(() => N.bellOk === true, { limit: 30 }).then(() => { if (N.bellOk === true) { N.answered = true; say('five'); audio.sting('reveal'); } N.bellWant = 0; }, () => {}); }
      await until(() => !rail.faults.length, { tick: () => { N.hint = leverHint(18); } }); N.hint = null; await wait(1.5); await normal(); await fogword(); await wait(1.5);
    },
    // 04:00 Obey, or do not.
    async () => {
      if (!rail.below) return endLine();
      N.lampTo = .7; N.dreadTo = .5; await call(PHONE[5]); rail.sixLocked = false; rail.sealed = false; view.seal(false); say('seal'); N.finale = true; audio.music('finale'); await wait(3.5);
      fogword().catch(() => {}); let knocks = t + 13, step = 0, rang = 0;
      const free = () => N.hatch !== 'bolted' && rail.roadHome;
      await until(() => rail.pulled[6] || free(), { tick: () => {
        N.hint = null; if (t > knocks && !N.phone && !N.ringing) { knocks = t + 24; audio.knock(rail.below); say('knock' + rail.below, { bells: rail.below }); step++; if (step === 2 && !N.rescue) ui.nudge(); }
        const stage = (N.hatch !== 'bolted' ? 1 : 0) + (rail.pulled[5] ? 1 : 0) + (rail.pulled[5] && rail.pulled[2] ? 1 : 0);
        if (stage > N.rescue) { N.rescue = stage; N.dreadTo = .5 + stage * .15; }
        if (N.rescue > rang && !N.phone && !N.ringing) { rang = N.rescue; call(PHONE['rescue' + rang]).catch(() => {}); }
      } });
      hangUp(); audio.phoneDown(); N.hint = null;
      return rail.pulled[6] ? endClear() : endRelieved();
    },
  ];

  async function endClear() {
    N.playing = false; audio.music('clear'); N.dreadTo = .2; N.lampsDead = 'all'; N.lampTo = .15; await wait(2.2); view.turn('back'); await wait(1.4); await ui.passage(END.clear, () => audio.sting('hour'));
    save.end('clear'); audio.phoneRing(true); await wait(2.6); audio.phoneRing(false); ui.ending('clear', { night: ++N.night });
  }

  async function endRelieved() {
    N.playing = false; N.rescue = 9; audio.sting('reveal'); audio.music(null); N.dreadTo = 0; N.reveal = 1; N.lampTo = .45; audio.gate(true); fog.rate = 0; const many = rail.below; ui.passage([END.relieved[0].replace('{N}', ['', 'One lamp goes', 'Two lamps go', 'Three lamps go', 'Four lamps go', 'Five lamps go'][many])], null, 9);
    if (view.S.side !== 'front') view.turn('front');
    for (let i = 0; i < many; i++) { N.walkers.push({ x: .585, y: -.3, t: -.0, i }); audio.steps(true, { near: .4 }); rail.below--; say('gone'); await wait(i < many - 1 ? 3.1 : 6.5); }
    await until(() => N.walkers.every(w => w.t > 1), { limit: 16 }); audio.steps(false); return dawn('relieved');
  }

  async function endLine() { N.playing = false; N.finale = true; N.dreadTo = 0; audio.music(null); audio.sting('reveal'); fog.rate = 0; await ui.passage(END.line, null, 6); return dawn('line'); }

  async function dawn(kind) {
    N.reveal = 1; N.dawnTo = .55; ui.passage(END.relieved.slice(1, 2), null, 7); await wait(8); N.boxLamp = true; audio.knock(5, { where: 'door' }); ui.caption(END.relieved[2], { bells: 5 }); await wait(3);
    N.playing = true; N.doorReady = true; await until(() => N.doorOpen, { tick: () => { N.hint = view.S.side === 'front' ? { kind: 'turn', text: HINT.turn, after: 1 } : { kind: 'door', text: HINT.door, after: 1 }; } });
    N.hint = null; N.playing = false; audio.bolt(false); audio.music('relieved'); N.dawnTo = 1; N.showRelief = true; await wait(3.2); await ui.dialogue(END.door); await wait(1); save.end(kind); ui.ending(kind, {});
  }

  function fail(why) { cancel(); hangUp(); N.playing = false; N.hint = null; audio.steps(false); audio.sting('fail'); audio.music(null); N.dreadTo = 1; N.lampTo = .05; const mine = run; N.failing = why; (async () => { await wait(2.4); await ui.fail(FAIL[why][N.shift], FAIL.line); if (mine === run) N.start(N.hour); })().catch(quiet); }
  const quiet = e => { if (!(e instanceof Cancel)) { console.error(e); } };

  N.start = async (hour = 0) => {
    cancel(); hangUp(); const mine = run; N.failing = null; N.finale = false; N.rescue = 0; N.walkers = []; N.doorReady = N.doorOpen = N.showRelief = N.boxLamp = N.answered = false; N.reveal = 0; N.door = 0; N.dawn = N.dawnTo = 0; N.lampsDead = false; N.hatch = 'bolted'; N.phone = null; N.ringing = false; N.bellWant = 0; N.palmFor = null; audio.music(null); audio.steps(false);
    N.shift = save.data.endings.length ? 1 : 0; { const due = Math.max(0, hour < 5 ? hour - 1 : 5), had = N.shift && save.data.at?.hour === hour ? save.data.at : null; rail.restore(had || { below: due }); rail.mercy = !!N.shift; } for (let n = 1; n < 7; n++) view.setLever(n, 0); view.seal(true); if (view.S.side !== 'front') view.turn('front');
    fog.fill(hour === 0 ? 1 : .12); N.lamp = 1; N.lampTo = 1; N.dreadTo = hour * .1;
    try {
      for (let h = hour; h < 6; h++) {
        N.hour = h; N.clock = N.clockTo = 23 * 60 + h * 60; N.lampTo = 1 - h * .035; save.hour(h, rail.below, rail.spared); N.playing = true; if (h) { audio.sting('hour'); await ui.hour(h); } if (mine !== run) return;
        N.clockTo = 23 * 60 + h * 60 + 52; await HOURS[h]();
      }
    } catch (e) { quiet(e); }
  };
  N.stop = () => { cancel(); hangUp(); N.playing = false; audio.steps(false); audio.music(null); N.hint = null; ui.phone(null); };

  // ---- Player actions
  N.act = (kind, n) => {
    if (!N.playing) return false;
    if (kind === 'lever') return rail.move(n);
    if (kind === 'bell') return N.tapBell(), true;
    if (kind === 'phone') { if (N.ringing) N.ringing = false; else if (!N.phone) { audio.phoneUp(); say(rail.below > 1 ? 'conduit' : 'deadline'); if (rail.below > 1) audio.phoneVoice(1.6); } return true; }
    if (kind === 'hatch') { if (N.hatch === 'loose') { N.hatch = 'bolted'; audio.bolt(true); ui.buzz(30); say('bolted'); } else if (N.finale) { N.hatch = N.hatch === 'bolted' ? 'open' : 'bolted'; audio.bolt(N.hatch === 'bolted'); ui.buzz(30); say(N.hatch === 'bolted' ? 'bolted' : 'unbolted'); } else ui.caption('Bolted. Keep it so.'); return true; }
    if (kind === 'door') { if (N.doorReady) N.doorOpen = true; else ui.caption('Locked. You may leave when you are relieved.'); return true; }
  };

  // Where each fault stands in the view through the fog.
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function figures(P) {
    const list = [];
    for (const f of rail.faults) {
      let [x, y] = P.TUNNEL, h = .30, pose = 'walk1', lamp = 1, dim = 1, close = 0; const stride = () => (Math.sin(t * 3.1 + f.id) > 0 ? 'walk1' : 'walk2');
      if (f.at === 'TUNNEL') { dim = Math.max(0, f.t * 1.6 - .6); h = .24; pose = 'stand'; lamp = .8; }
      else if (f.at === 'BANK') { [x, y] = lerp(P.TUNNEL, P.HOLD, f.t); h = .24 + .09 * f.t; pose = f.t < 1 ? stride() : f.special ? 'raise' : 'stand'; }
      else if (f.at === 'JUNCTION') { [x, y] = lerp(P.HOLD, P.JUNCTION, f.t); h = .33 + .02 * f.t; pose = f.held ? 'stand' : stride(); }
      else if (f.at === 'SPUR') { [x, y] = lerp(P.JUNCTION, P.SPUR, f.t); h = .35 + .35 * f.t; pose = 'stand'; dim = 1 - Math.max(0, f.t - .7) * 3.3; }
      else if (f.at === 'TOWN') { [x, y] = lerp(P.JUNCTION, P.TOWN, f.t); h = .34 - .08 * f.t; pose = stride(); }
      if (f.at !== 'TUNNEL') y += Math.abs(Math.sin(t * 3.1 + f.id)) * (pose.startsWith('walk') ? .006 : 0);
      if (f.near > 0) { const k = Math.min(1, f.near / 2.2), e = k * k * (3 - 2 * k); x += (.5 - x) * e; y += (-.62 - y) * e; h += (1.35 - h) * e; close = k; pose = f.near > 2.05 ? 'near' : f.near > .7 ? 'raise' : 'stand'; if (pose === 'near') { const g = f.near - 2.05; h = .98 + g * .22; y = -.12; x = .5; } lamp = 1 + k * .3; }
      list.push({ x, y, h, pose, lamp, dim, close });
    }
    for (const w of N.walkers) if (w.t < 1.02 && list.length < 3) { const k = w.t, a = Math.min(1, k / .3), b = Math.max(0, (k - .3) / .7), [x, y] = k < .3 ? lerp(P.SPUR, P.JUNCTION, a) : lerp(P.JUNCTION, P.TOWN, b); list.push({ x, y, h: k < .3 ? .66 - .32 * a : .34 - .07 * b, pose: k < .3 ? 'stand' : Math.sin(t * 3.2 + w.i) > 0 ? 'walk1' : 'walk2', lamp: 1, dim: k > .92 ? Math.max(0, (1.02 - k) * 10) : 1 }); }
    return list.sort((a, b) => a.h - b.h).slice(-3);
  }

  let breathT = 0;
  N.step = (dt, P) => {
    t += dt; N.t = t; const slow = N.gentle ? .72 : 1;
    if (N.playing || N.failing) { if (N.playing) rail.step(dt * slow, fog.cover); }
    if (N.bellWant && N.bellGot && t - N.lastTap > 1.15) { N.bellOk = N.bellGot === N.bellWant ? true : false; if (!N.bellOk && N.hour < 1) { N.bellOk = null; ui.caption('Not that. Same number of beats as the bell.'); } N.bellGot = 0; } else if (!N.bellWant && N.bellGot && t - N.lastTap > 1.15) N.bellGot = 0;
    // Only the living fog the glass: the one on the line, and the ones under the floor.
    const near = rail.faults.some(f => f.at === 'BANK' || f.at === 'JUNCTION' || f.at === 'SPUR') ? 1 : 0; if (N.playing || N.failing) { fog.rate = (near * (N.hour === 1 ? .055 : .040) + rail.below * .0062) * slow * (N.failing ? 4 : 1); fog.low = Math.min(1, rail.below * .24); }
    fog.fade = N.reveal ? .16 : 0; if (N.reveal) fog.rate = 0;
    for (const w of N.walkers) { w.t += dt / 12.5; if (w.t > 1 && !w.out) { w.out = true; N.townLamps++; } }
    N.door += ((N.showRelief ? 1 : 0) - N.door) * Math.min(1, dt * 1.1); N.lamp += (N.lampTo * (N.lampTo < .5 ? .9 + .1 * Math.sin(t * 9.1) * Math.sin(t * 3.7) : 1) - N.lamp) * Math.min(1, dt * 1.6); N.dread += (N.dreadTo - N.dread) * Math.min(1, dt * .7); N.dawn += (N.dawnTo - N.dawn) * Math.min(1, dt * .45); N.clock += (N.clockTo - N.clock) * Math.min(1, dt * .012);
    if (t > breathT) { breathT = t + .5; const f = rail.faults[0]; audio.ambience({ wind: .5 + N.dread * .3, hum: N.lamp * .6, breath: N.finale && N.rescue === 9 ? 0 : rail.below, dread: N.dread, lamp: N.lamp }); const walk = f && !f.held && f.at !== 'TUNNEL' && N.playing; if (walk || sounds.has('steps')) { if (walk) { audio.steps(true, { pan: f.at === 'BANK' ? -.5 : f.at === 'TOWN' ? .7 : .1, near: f.at === 'SPUR' ? .7 : .3 }); sounds.add('steps'); } else { audio.steps(false); sounds.delete('steps'); } } }
    view.figures(figures(P));
    const old = waits; waits = []; for (const w of old) { try { w.tick?.(); if (w.test()) w.ok(true); else if (t >= w.end) w.ok(false); else waits.push(w); } catch (e) { w.no(e); } }
  };
  N.cancel = cancel; return N;
}
