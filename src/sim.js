// The railway: levers, interlocking and the faults that walk the line.
// No drawing, sound or DOM in here, so tests can run a whole night in Node.

export const LEVERS = [null,
  { n: 1, name: 'HOME', on: 'clear', off: 'danger' },
  { n: 2, name: 'LOCK', on: 'locked', off: 'free' },
  { n: 3, name: 'POINTS', on: 'to Spur 3', off: 'to Town' },
  { n: 4, name: 'SPUR GATE', on: 'open', off: 'shut' },
  { n: 5, name: 'CROSSING', on: 'open', off: 'shut' },
  { n: 6, name: 'ALL CLEAR', on: 'given', off: '' }];

export const FOG_COMES = .6, FOG_BACKS = .42;   // share of the pane that must be fogged for a figure to come on, or go back

export class Rail {
  constructor(emit = () => {}) {
    this.emit = emit; this.pulled = [0, 0, 0, 0, 0, 0, 0]; this.sealed = true; this.sixLocked = true;
    this.arm = false; this.sticky = 0; this.faults = []; this.below = 0; this.nextId = 1; this.mercy = false; this.spared = 0; this.brace = 0;
  }

  // Why lever n cannot move right now, or null when it can.
  jam(n) {
    const p = this.pulled;
    if (n === 1 && !p[1]) {
      if (!p[2]) return 'Lever 1 is held. The points are not locked. Pull 2 first.';
      if (p[3] && !p[4]) return 'Lever 1 is held. Spur gate is shut. Pull 4 first.';
      if (!p[3] && !p[5]) return this.sealed ? 'Lever 1 is held. The points are set for Town. Never give them Town.' : 'Lever 1 is held. The crossing is shut. Pull 5 first.';
    }
    if (n === 2 && p[1]) return 'Lever 2 is held. Put 1 back first.';
    if (n === 3 && p[2]) return 'Lever 3 is held. The points are locked. Put 2 back first.';
    if (n === 4 && p[1]) return 'Lever 4 is held. Put 1 back first.';
    if (n === 5 && this.sealed) return 'Lever 5 is sealed with wax. BY ORDER.';
    if (n === 5 && p[1]) return 'Lever 5 is held. Put 1 back first.';
    if (n === 6 && this.sixLocked) return 'Lever 6 is locked until 04:00.';
    return null;
  }

  move(n) {
    const why = this.jam(n);
    if (why) { this.emit('jam', { n, why }); return false; }
    if (n === 4 && this.pulled[4] && this.brace > 0) { this.brace--; this.emit('braced', { n }); return false; }
    const on = this.pulled[n] = this.pulled[n] ? 0 : 1;
    if (n === 1) {
      if (on && this.sticky > 0) { this.sticky--; this.emit('stuck', {}); }
      else if (this.arm !== !!on) { this.arm = !!on; this.emit('arm', { clear: this.arm }); }
    }
    this.emit('lever', { n, on });
    return true;
  }

  get normal() { return !this.pulled.slice(1, 5).some(Boolean); }

  // pace: seconds per section. patience: seconds held at the signal before it walks on regardless.
  send({ pace = 14, patience = 45, nerve = 6, special = false } = {}) {
    const f = { id: this.nextId++, at: 'TUNNEL', t: 0, pace, patience, nerve, special, waited: 0, near: 0, out: 0, held: false };
    this.faults.push(f); this.emit('enter', { f }); return f;
  }

  busy(at) { return this.faults.some(f => f.at === at); }
  to(f, at) { f.at = at; f.t = 0; f.held = false; this.emit('section', { f, at }); }

  step(dt, fog = 0) {
    const p = this.pulled;
    for (const f of [...this.faults]) {
      f.held = false;
      if (f.at === 'TUNNEL') { f.t += dt / f.pace; if (f.t >= 1) { if (this.busy('BANK')) f.t = 1; else this.to(f, 'BANK'); } }
      else if (f.at === 'BANK') {
        f.t = Math.min(1, f.t + dt / f.pace);
        if (f.t >= 1) {
          const clear = this.arm && !this.busy('JUNCTION');
          if (clear) this.to(f, 'JUNCTION');
          else { f.held = true; f.waited += dt; if (f.waited > f.patience && !this.busy('JUNCTION')) { this.emit('overrun', { f }); f.waited = 0; this.to(f, 'JUNCTION'); } }
        }
      }
      else if (f.at === 'JUNCTION') {
        const open = p[3] ? p[4] : 1;
        f.t = Math.min(open ? 1 : .6, f.t + dt / (f.pace * .8));
        if (f.t >= 1) this.to(f, p[3] ? 'SPUR' : 'TOWN');
        else if (!open && f.t >= .6) { f.held = true; f.waited += dt; }
      }
      else if (f.at === 'SPUR') {
        f.t = Math.min(1, f.t + dt / 4);
        if (f.t >= 1) {
          if (!p[4]) { this.faults = this.faults.filter(x => x !== f); this.below++; this.emit('grounded', { f, below: this.below }); continue; }
          f.out += dt;
          if (f.out > 16) { f.out = 0; f.waited = 0; this.emit('escape', { f }); this.to(f, 'JUNCTION'); }
        }
      }
      else if (f.at === 'TOWN') { f.t += dt / (f.pace * .9); if (f.t >= 1) {
        if (this.mercy) { this.faults = this.faults.filter(x => x !== f); this.spared++; this.emit('spared', { f }); continue; }
        this.emit('fail', { why: 'town', f }); f.t = 0;
      } }

      // Held in front of the box, it comes to the window whenever the glass is fogged over.
      if (f.held && !f.special) {
        if (fog > FOG_COMES) f.near += dt / f.nerve; else if (fog < FOG_BACKS) f.near -= dt / 1.6;
      } else f.near -= dt / 2;
      const was = f.stage || 0; f.near = Math.max(0, f.near); f.stage = Math.min(3, Math.floor(f.near));
      if (f.stage !== was) this.emit('near', { f, stage: f.stage, closer: f.stage > was });
      if (f.near >= 3) { f.near = 0; this.emit('fail', { why: 'glass', f }); }
    }
  }

  // The way out: gate 4 and crossing 5 open, points normal for Town, locked, signal 1 clear.
  get roadHome() { const p = this.pulled; return !!(p[4] && p[5] && !p[3] && p[2] && p[1] && this.arm); }

  restore(s) { this.faults = []; this.pulled.fill(0); this.arm = false; this.sticky = 0; this.sealed = this.sixLocked = true; this.below = s.below; this.spared = s.spared || 0; this.brace = 0; }
}
