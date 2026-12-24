import type { Fighter } from '../entities/Fighter';
import type { Move } from './VoidMoves';
import {
  Blow, BRIDGE, BUTTON, FACE, FLOOR, FOES, FoeKind, freshWorld, Husk, PHASE_HP, RUNE_COST, Stage, TIRED_MS, VoidAsk, VoidEvent, VoidFoe, VoidSlot, WIPES, World,
} from './VoidTypes';

/**
 * Perfect Void himself: his health, his temper, his minions, the electric balls and the rune. Only the host's copy
 * thinks; everybody else is told. If the host goes, whoever is next picks this up from the last thing they were told.
 */

export interface Mate {
  i: number; slot: VoidSlot; f: Fighter;
  x: number; y: number; face: number; moving: boolean; hp: number; max: number;
  down: boolean; /** 0–1 of the way back up. */ rev: number; /** Ms of jump left. */ air: number;
  /** Earth's forcefield, 0–1. */ sh: number; /** Shocks Lightning has soaked up. */ aura: number;
  /** Over the bridge (1), or off it (2). */ out: number;
  /** This machine's own player. */ mine: boolean;
}

export interface SimWorld {
  mates: Mate[];
  moves: Move[];
  emit(a: VoidEvent, v: number[]): void;
}

const ORB_MS = [9000, 7600, 8600, 8600, 7000], MAX_ORBS = 6, ORB_DMG = 88, MAX_FOES = 12, OPEN_MS = 20_000, HEART_CAP = 100;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const clampX = (x: number): number => Math.max(FLOOR.l + 20, Math.min(FLOOR.r - 20, x));
const clampY = (y: number): number => Math.max(FLOOR.t + 16, Math.min(FLOOR.b - 16, y));

export class VoidSim {
  w: World = freshWorld();
  /** Works out this frame's boss, on the host only. */
  private queue: { in: number; run: () => void }[] = [];
  private rest = 2500;
  private orbIn = 5000;
  private waveIn = 9000;
  private wave = 0;
  private hand = 0;
  private ids = 1;
  private packs: { left: number; tick: number }[] = [];
  private lastFoe = 0;
  /** How the fight has gone, for the balance script. */
  readonly tally = { orbs: 0, rocks: 0, blows: 0, times: [] as number[] };
  private clock = 0;

  constructor(private api: SimWorld) {}
  get moves(): Move[] { return this.api.moves; }

  get up(): Mate[] { return this.api.mates.filter((m) => !m.down && !m.out && m.i !== this.w.husk?.slot); }
  private get lightning(): boolean { return this.up.some((m) => m.slot.el === 'electricity'); }
  /** Ordinary blows count now. */
  get open(): boolean { const { phase, stage } = this.w; return (phase === 3 && stage === 'open') || (phase === 4 && stage === 'fight'); }
  private set(stage: Stage): void { this.w.stage = stage; this.w.at = 0; }

  /** Taking over from a host who has gone. */
  adopt(): void {
    this.ids = 1 + Math.max(0, ...this.w.orbs.map((o) => o.id), ...this.w.foes.map((f) => f.id), ...this.w.rocks.map((r) => r.id));
    this.queue = []; this.winded = 0; this.rest = 1500; this.wave = 2;
    for (const o of this.w.orbs) { o.vx = rnd(-14, 14); o.vy = rnd(-14, 14); }
    for (const f of this.w.foes) f.cool = rnd(400, 1500);
  }

  // ── Blows ────────────────────────────────────────────────────────────

  strike([what, id, n, rock, slow]: Blow): void {
    const { w } = this;
    if (!(n > 0) || w.stage === 'over') return;
    if (what === 1) { this.launch(id, Math.max(1, Math.min(6, rock / 100))); return; }
    if (what === 0) { if (rock || this.open) this.wound(Math.min(400, n), rock ? 'rocks' : 'blows'); return; }
    if (what === 3) { if (w.husk && w.stage === 'fight') w.husk.hp -= Math.min(200, n); return; }
    const f = w.foes.find((x) => x.id === id);
    if (!f) return;
    // A brute's plate takes the worst off anything small.
    f.hp -= f.kind === 'brute' && n < 30 ? n * 0.65 : Math.min(400, n);
    if (slow < 1) { f.slow = Math.max(0.25, slow); f.act = Math.max(f.act, 0); }
  }

  private launch(id: number, power: number): void {
    const o = this.w.orbs.find((x) => x.id === id);
    if (!o || o.fly) return;
    o.fly = Math.round(ORB_DMG * (o.big ? 1.4 : 1) * power);
  }

  private wound(n: number, by: 'orbs' | 'rocks' | 'blows'): void {
    const { w } = this;
    if (w.phase > 4 || (w.stage !== 'fight' && w.stage !== 'shut' && w.stage !== 'open')) return;
    const got = n * (1 + Math.min(HEART_CAP, w.heart) / 100);
    if (this.lightning) w.heart = Math.min(HEART_CAP, w.heart + 1);
    w.hp = Math.max(0, w.hp - got);
    this.tally[by] += got;
  }

  // ── What the others ask for ──────────────────────────────────────────

  ask(slot: number, a: VoidAsk, v: number[]): void {
    const { w, api } = this, m = api.mates[slot];
    if (!m) return;
    switch (a) {
      case 'orb': this.orb(clampX(v[0]), clampY(v[1]), (v[2] ?? 0) > 0.5); return;
      case 'pay': {
        if (w.rune >= RUNE_COST.length || m.slot.el !== 'subterfuge') return;
        w.paid++;
        if (w.paid >= RUNE_COST[w.rune]) { w.rune++; w.paid = 0; this.orbIn = Math.min(this.orbIn, 1200); api.emit('upgrade', [w.rune]); }
        return;
      }
      case 'rock': w.rocks = w.rocks.filter((r) => r.id !== v[0]); return;
      case 'bribe': if (w.phase === 4) w.bribed = 4000; return;
      case 'horde': api.emit('horde', [v[0], v[1], slot]); this.packs.push({ left: 8000, tick: 700 }); return;
      case 'mash': if (w.husk?.slot === slot && w.husk.stun <= -600) w.husk.stun = 520; return;
      case 'press': if (w.stage === 'button' && !m.down && !m.out) { w.button = slot; this.set('bridge'); api.emit('pressed', [slot]); } return;
      case 'drop': if (w.stage === 'bridge' && w.button === slot && w.bridge >= 1) { this.set('over'); api.emit('end', [1, slot]); } return;
    }
  }

  private orb(x: number, y: number, big: boolean): void {
    if (this.w.phase > 4 || this.w.orbs.filter((o) => !o.fly).length >= MAX_ORBS) return;
    this.w.orbs.push({ id: this.ids++, x, y, vx: rnd(-16, 16), vy: rnd(-16, 16), big, fly: 0, age: 0 });
  }

  // ── Every frame ──────────────────────────────────────────────────────

  update(dt: number): void {
    const { w, api } = this;
    w.at += dt; this.clock += dt;
    w.bribed = Math.max(0, w.bribed - dt);
    this.floatOrbs(dt);
    if (w.stage === 'over') return;
    if (w.stage === 'intro' || w.stage === 'turn') {
      if (w.at < (w.stage === 'intro' ? 3600 : 3800)) return;
      if (w.stage === 'turn') this.nextPhase(); else { this.set('fight'); api.emit('phase', [1]); }
      return;
    }
    if (w.stage === 'button' || w.stage === 'bridge') { this.ending(dt); return; }

    if (!this.up.length) { this.wipe(); return; }
    this.runFoes(dt);
    if (w.phase === 5) { this.runHusk(dt); return; }
    if (w.hp <= 0) {
      this.tally.times.push(Math.round(this.clock / 1000)); this.clock = 0;
      this.clear();
      this.set('turn');
      api.emit('die', [FACE.x, FACE.y, w.phase]);
      return;
    }
    this.orbIn -= dt;
    if (this.orbIn <= 0) { this.orbIn = ORB_MS[w.rune]; for (let i = 0; i < (w.rune >= 2 ? 2 : 1); i++) this.orb(rnd(130, 960), rnd(350, 670), w.rune >= 3); }
    this.runPacks(dt);
    if (w.phase === 3) { this.swarm(dt); return; }
    if (w.phase === 4) this.reinforce(dt);
    this.temper(dt);
  }

  private clear(): void { this.queue = []; this.winded = 0; this.packs = []; Object.assign(this.w, { orbs: [], foes: [], tired: 0, bribed: 0 }); this.api.moves.length = 0; }

  private nextPhase(): void {
    const { w, api } = this;
    w.phase++; w.hp = PHASE_HP[w.phase]; w.heart = 0;
    this.rest = 1800; this.orbIn = 4000; this.waveIn = 5000; this.wave = 0;
    this.set(w.phase === 3 ? 'shut' : 'fight');
    if (w.phase === 5) {
      w.rocks = [];
      const m = pick(api.mates.filter((x) => x.slot.el !== 'gluttony' && !x.out)) ?? api.mates[0];
      w.husk = { slot: m.i, x: clampX(m.x), y: clampY(m.y), hp: PHASE_HP[5], max: PHASE_HP[5], face: 0, stun: 2200, cool: 1200 };
      api.emit('take', [m.i]);
    }
    api.emit('phase', [w.phase]);
  }

  private wipe(): void {
    const { w, api } = this;
    this.clear();
    if (++w.wipes > WIPES) { this.set('over'); api.emit('end', [2, -1]); return; }
    w.hp = PHASE_HP[w.phase]; w.heart = 0; w.rocks = [];
    if (w.husk) { w.husk.hp = w.husk.max; w.husk.stun = 2000; }
    this.rest = 2600; this.waveIn = 5000; this.wave = 0;
    this.set(w.phase === 3 ? 'shut' : 'fight');
    api.emit('wipe', [w.wipes]);
  }

  private floatOrbs(dt: number): void {
    const { w, api } = this, s = dt / 1000;
    w.orbs = w.orbs.filter((o) => {
      o.age += dt;
      if (!o.fly) {
        o.x += o.vx * s; o.y += o.vy * s;
        if (o.x < FLOOR.l + 40 || o.x > FLOOR.r - 40) { o.vx *= -1; o.x = clampX(o.x); }
        if (o.y < FLOOR.t + 40 || o.y > FLOOR.b - 40) { o.vy *= -1; o.y = clampY(o.y); }
        return true;
      }
      const dx = FACE.x - o.x, dy = FACE.y - o.y, d = Math.hypot(dx, dy) || 1, step = 680 * s;
      o.x += (dx / d) * step; o.y += (dy / d) * step;
      if (d > 60) return true;
      const tired = w.tired > 0;
      this.wound(o.fly * (tired ? 2 : 1), 'orbs');
      api.emit('hit', [o.x, o.y, +tired, +o.big]);
      return false;
    });
  }

  // ── His temper ───────────────────────────────────────────────────────

  /** Until he tires: his last blow has to land first. */
  private winded = 0;

  private temper(dt: number): void {
    const { w } = this;
    if (w.tired > 0) { w.tired = Math.max(0, w.tired - dt); return; }
    if (w.bribed > 0) return;
    if (this.queue.length) {
      this.queue[0].in -= dt;
      if (this.queue[0].in > 0) return;
      this.queue.shift()!.run();
      if (this.queue.length) return;
      // Everything he had: now he has to breathe. In the first phase he only waits.
      if (w.phase === 1) this.rest = 2400; else this.winded = 2300;
      return;
    }
    if (this.winded > 0) { this.winded -= dt; if (this.winded <= 0) { w.tired = TIRED_MS; this.rest = 900; this.api.emit('open', []); } return; }
    this.rest -= dt;
    if (this.rest <= 0) this.queue = this.combo();
  }

  private target(): Mate { return pick(this.up); }

  private combo(): { in: number; run: () => void }[] {
    const { w, api } = this, mad = w.phase === 1 ? 1 : 0.76, out: { in: number; run: () => void }[] = [];
    const punch = (gap: number): void => { out.push({ in: gap, run: () => { const m = this.target(), h = m.x < 480 ? 0 : m.x > 720 ? 1 : (this.hand ^= 1); if (m) api.emit('punch', [h, clampX(m.x), clampY(m.y), 1150 * mad]); } }); };
    const slam = (gap: number, n: number): void => { out.push({ in: gap, run: () => api.emit('slam', [1250 * mad, n]) }); };
    const sweep = (gap: number): void => { out.push({ in: gap, run: () => { const m = this.target(); api.emit('sweep', [Math.random() < 0.5 ? 1 : -1, clampY(m.y), 1000]); } }); };
    const fall = (gap: number, n: number, big: boolean): void => {
      out.push({
        in: gap, run: () => {
          const v = [1250, +big];
          for (let i = 0; i < n; i++) { const m = i < this.up.length ? this.up[i] : null; v.push(Math.round(m ? clampX(m.x + rnd(-30, 30)) : rnd(120, 1080)), Math.round(m ? clampY(m.y + rnd(-30, 30)) : rnd(320, 680))); }
          api.emit('fall', v);
          if (big) this.sow(v);
        },
      });
    };
    if (w.phase === 1) {
      const c = Math.random();
      if (c < 0.4) { punch(0); punch(1900); } else if (c < 0.7) { slam(0, 1); punch(2400); } else { punch(0); punch(1700); slam(1900, 1); }
      return out;
    }
    const four = w.phase === 4;
    fall(0, four ? 4 : 8, four);
    const c = Math.random();
    if (c < 0.34) { punch(900); punch(1150); punch(1150); slam(1500, 2); sweep(2400); }
    else if (c < 0.67) { sweep(900); punch(1500); slam(1300, four ? 3 : 2); fall(1900, 7, false); punch(1200); }
    else { slam(900, 2); fall(1500, 8, false); punch(1300); punch(1000); sweep(1500); punch(1500); }
    return out;
  }

  /** The great rocks stay where they land, for Earth. */
  private sow(v: number[]): void {
    const { w } = this;
    for (let i = 2; i + 1 < v.length; i += 2) {
      const x = v[i], y = v[i + 1];
      this.later(1250 + ((i - 2) / 2) * 120, () => { if (w.phase === 4 && w.stage === 'fight') w.rocks = [...w.rocks, { id: this.ids++, x, y }].slice(-6); });
    }
  }
  private timers: { in: number; run: () => void }[] = [];
  private later(ms: number, run: () => void): void { this.timers.push({ in: ms, run }); }

  // ── Minions ──────────────────────────────────────────────────────────

  private spawn(kind: FoeKind, x: number, y: number): void {
    if (this.w.foes.length >= MAX_FOES) return;
    const d = FOES[kind];
    this.w.foes.push({ id: this.ids++, kind, x, y, hp: d.hp, max: d.hp, face: Math.PI / 2, wind: 0, cool: rnd(500, 1800), act: 700, slow: 1, tx: x, ty: y, aim: 0 });
  }

  private swarm(dt: number): void {
    const { w, api } = this;
    if (w.stage === 'open') {
      if (w.at < OPEN_MS) return;
      this.set('shut'); this.waveIn = 1500; api.emit('shut', []);
      return;
    }
    if (this.waveIn > 0) {
      this.waveIn -= dt;
      if (this.waveIn > 0) return;
      const n = Math.min(MAX_FOES, 8 + this.wave * 2);
      for (let i = 0; i < n; i++) this.spawn(i % 3 === 2 ? 'hurler' : this.wave > 0 && i === 0 ? 'brute' : 'imp', 110 + ((i + 0.5) / n) * 980, rnd(290, 350));
      this.wave++; this.lastFoe = 0;
      return;
    }
    if (w.foes.length) {
      // He joins in while they are thick on the floor.
      this.rest -= dt;
      if (this.rest <= 0) { this.rest = 6500; const m = this.target(); api.emit('punch', [m.x < 600 ? 0 : 1, clampX(m.x), clampY(m.y), 1200]); }
      return;
    }
    if ((this.lastFoe += dt) > 500) { this.set('open'); api.emit('open', []); }
  }

  private reinforce(dt: number): void {
    this.waveIn -= dt;
    if (this.waveIn > 0) return;
    this.waveIn = 25_000;
    const set: FoeKind[] = [['laser', 'imp', 'imp', 'hurler'], ['caller', 'brute', 'imp'], ['laser', 'laser', 'imp', 'imp'], ['brute', 'caller', 'laser']][this.wave++ % 4] as FoeKind[];
    set.forEach((k, i) => this.spawn(k, 160 + ((i + 0.5) / set.length) * 880, rnd(290, 340)));
  }

  private runPacks(dt: number): void {
    this.packs = this.packs.filter((p) => {
      p.left -= dt; p.tick -= dt;
      if (p.tick <= 0) {
        p.tick = 500;
        for (let i = 0; i < 4; i++) { const f = this.w.foes.length && i < 2 ? pick(this.w.foes) : null; this.strike(f ? [2, f.id, 8, 0, 1] : [0, 0, 4, 0, 1]); }
      }
      return p.left > 0;
    });
  }

  private near(x: number, y: number): Mate | null { let best: Mate | null = null, bd = 1e9; for (const m of this.up) { const d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = m; } } return best; }

  private runFoes(dt: number): void {
    const { w, api } = this, s = dt / 1000;
    this.timers = this.timers.filter((t) => { t.in -= dt; if (t.in > 0) return true; t.run(); return false; });
    w.foes = w.foes.filter((f) => { if (f.hp > 0) return true; api.emit('pop', [f.x, f.y, f.id]); return false; });
    for (const f of w.foes) {
      const d = FOES[f.kind], m = this.near(f.x, f.y);
      f.slow = Math.min(1, f.slow + s * 0.9);
      if (!m) continue;
      const dx = m.x - f.x, dy = m.y - f.y, dist = Math.hypot(dx, dy) || 1;
      if (f.act > 0) { f.act -= dt; f.wind = Math.min(1, f.wind + s * 1.6); if (f.act <= 0) f.wind = 0; continue; }
      f.face = Math.atan2(dy, dx);
      f.cool -= dt * f.slow;
      const want = { imp: 34, hurler: 250, laser: 340, caller: 310, brute: 70 }[f.kind], go = dist > want + 14 ? 1 : dist < want - 50 && f.kind !== 'imp' && f.kind !== 'brute' ? -0.8 : 0;
      // Round one another, not through.
      let px = 0, py = 0;
      for (const o of w.foes) { if (o === f) continue; const ox = f.x - o.x, oy = f.y - o.y, od = Math.hypot(ox, oy) || 1, min = d.r + FOES[o.kind].r; if (od < min) { px += (ox / od) * 60; py += (oy / od) * 60; } }
      f.x = clampX(f.x + ((dx / dist) * d.speed * go * f.slow + px) * s); f.y = clampY(f.y + ((dy / dist) * d.speed * go * f.slow + py) * s);
      if (f.cool > 0) continue;
      switch (f.kind) {
        case 'imp': if (dist < 60) { api.emit('bite', [f.x, f.y, f.face, f.id]); f.cool = rnd(1100, 1700); f.act = 520; } break;
        case 'hurler': if (dist < 460) { api.emit('bolt', [f.x, f.y - 6, f.face, 290, 14]); f.cool = rnd(2200, 3200); f.act = 260; } break;
        case 'laser': api.emit('laser', [f.x, f.y - 8, f.face, f.id]); f.cool = rnd(5000, 6500); f.act = 1400; f.wind = 0; break;
        case 'caller': this.spawn('imp', clampX(f.x - 34), f.y); this.spawn('imp', clampX(f.x + 34), f.y); f.cool = rnd(8000, 10_000); f.act = 700; break;
        case 'brute': if (dist < 100) { api.emit('stomp', [f.x, f.y, f.id]); f.cool = rnd(2600, 3600); f.act = 900; } break;
      }
    }
  }

  // ── The heart ────────────────────────────────────────────────────────

  private runHusk(dt: number): void {
    const { w, api } = this, h = w.husk as Husk, s = dt / 1000, m = this.near(h.x, h.y);
    if (h.hp <= 0) {
      this.tally.times.push(Math.round(this.clock / 1000));
      const { slot, x, y } = h;
      w.husk = null; w.foes = []; w.orbs = []; api.moves.length = 0;
      this.set('button');
      api.emit('freed', [slot, x, y]);
      return;
    }
    // Below zero it counts how long since the last stumble.
    h.stun -= dt;
    if (h.stun > 0 || !m) return;
    const dx = m.x - h.x, dy = m.y - h.y, dist = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), el = api.mates[h.slot].slot.el, want = el === 'earth' ? 80 : el === 'subterfuge' ? 200 : 260;
    h.face = a;
    const go = dist > want ? 1 : dist < want - 70 ? -0.8 : 0, side = Math.sin(w.at / 900) * 0.6;
    h.x = clampX(h.x + (Math.cos(a) * go - Math.sin(a) * side) * 165 * s); h.y = clampY(h.y + (Math.sin(a) * go + Math.cos(a) * side) * 165 * s);
    h.cool -= dt;
    if (h.cool > 0) return;
    const n = ++this.wave, fan = (k: number, gap: number, speed: number, dmg: number): void => { for (let i = 0; i < k; i++) api.emit('bolt', [h.x, h.y, a + (i - (k - 1) / 2) * gap, speed, dmg]); };
    h.cool = 1500;
    if (n % 4 === 0) { api.emit('ring', [h.x, h.y, 550, 360]); h.cool = 1700; }
    else if (el === 'electricity') { if (n % 4 === 2) { api.emit('laser', [h.x, h.y, a, -1]); h.stun = 1300; } else fan(5, 0.24, 430, 16); }
    else if (el === 'earth') { if (dist < 130) { api.emit('stomp', [h.x, h.y, -1]); h.stun = 850; } else fan(3, 0.34, 360, 24); }
    else { fan(4, 0.1, 520, 12); h.cool = 900; }
  }

  // ── The bridge ───────────────────────────────────────────────────────

  private ending(dt: number): void {
    const { w, api } = this;
    if (w.stage === 'button') return;
    w.bridge = Math.min(1, w.bridge + dt / 1600);
    const left = api.mates.filter((m) => m.i !== w.button && !m.out);
    if (left.length && w.at < 75_000) return;
    this.set('over');
    api.emit('end', [0, w.button]);
  }

  /** A bot's way to the end: the button if it has been left to them, else over the bridge. */
  way(m: Mate, anyHuman: boolean): { x: number; y: number } | null {
    const { w, api } = this;
    if (w.stage === 'button') {
      const first = api.mates.find((x) => x.slot.bot);
      return first?.i === m.i && (!anyHuman || w.at > 15_000) ? BUTTON : null;
    }
    if (w.stage !== 'bridge' || w.button === m.i || w.bridge < 1 || w.at < 3200 + m.i * 900) return null;
    return Math.abs(m.x - BRIDGE.x) > 24 && m.y > FLOOR.t + 10 ? { x: BRIDGE.x, y: FLOOR.t + 30 } : { x: BRIDGE.x, y: BRIDGE.top - 10 };
  }
}

export type { VoidFoe };
