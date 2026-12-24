import { danger } from './VoidMoves';
import type { Mate, VoidSim } from './VoidSim';
import { BRIDGE, BUTTON, FACE, FLOOR, JUMP_MS, RUNE, RUNE_COST } from './VoidTypes';

/**
 * The bots of the party, thought for by the host. Simple hands, but they know the job: Lightning soaks up shocks before it
 * sends the balls off, Earth stands where its shield covers people and throws the great rocks back, Subterfuge feeds the
 * rune, Wood keeps everybody on their feet.
 */

/** What a bot does with its hands, as everybody else sees it. */
export const ACT = { arc: 0, rock: 1, shot: 2, mend: 3, orb: 4, big: 5, thorn: 6, raise: 7 } as const;

export interface BotWorld {
  sim: VoidSim;
  mates: Mate[];
  act(m: Mate, a: number, x: number, y: number): void;
  heal(m: Mate, n: number): void;
  raise(m: Mate): void;
  anyHuman(): boolean;
}

interface Mind { cool: number; big: number; jumpAt: number; shards: number; shardIn: number; sx: number; sy: number; moveIn: number; stand: number; zapAt: number }

const SPEED = 214, MISREAD = 0.22;
const AURA = 0.01, AURA_CAP = 100;
/** What soaking shocks is worth. Shared with the player's own kit. */
export const powerOf = (aura: number): number => 1 + Math.min(AURA_CAP, aura) * AURA;

export class VoidBots {
  private minds = new Map<number, Mind>();
  constructor(private api: BotWorld) {}

  private mind(m: Mate): Mind {
    let q = this.minds.get(m.i);
    if (!q) { q = { cool: 800, big: 9000, jumpAt: 0, shards: 2, shardIn: 11_000, sx: 0, sy: 0, moveIn: 0, stand: 0, zapAt: 0 }; this.minds.set(m.i, q); }
    return q;
  }

  /** Which of them did not see an attack coming. */
  private missed = new WeakMap<object, number>();

  update(dt: number): void { for (const m of this.api.mates) if (m.slot.bot && !m.out && m.i !== this.api.sim.w.husk?.slot) this.think(m, dt); }

  private think(m: Mate, dt: number): void {
    const { sim } = this.api, { w } = sim, q = this.mind(m), s = dt / 1000;
    m.air = Math.max(0, m.air - dt);
    m.moving = false;
    if (m.down) return;
    q.cool -= dt; q.big -= dt; q.jumpAt -= dt; q.moveIn -= dt;
    let to: { x: number; y: number } | null = null, pace = SPEED;
    if (w.stage === 'button' || w.stage === 'bridge' || w.stage === 'over') {
      if (w.button === m.i) return;
      to = sim.way(m, this.api.anyHuman());
      if (w.stage === 'button' && to && Math.hypot(m.x - BUTTON.x, m.y - BUTTON.y) < 24) { sim.ask(m.i, 'press', []); return; }
      pace = w.stage === 'bridge' ? 118 : SPEED;
      this.walk(m, to, pace * s, true);
      if (w.stage === 'bridge' && m.y < BRIDGE.top + 6) m.out = 1;
      return;
    }
    if (w.stage === 'intro' || w.stage === 'turn') return;

    // Whatever is coming down on them comes first.
    let away: { x: number; y: number } | null = null;
    for (const mv of sim.moves) {
      let blind = this.missed.get(mv);
      if (blind === undefined) { blind = 0; for (let i = 0; i < 4; i++) if (Math.random() < MISREAD) blind |= 1 << i; this.missed.set(mv, blind); }
      if (blind & (1 << m.i)) continue;
      const d = danger(mv, m.x, m.y);
      if (d === 'jump') { if (m.air <= 0 && q.jumpAt <= 0) { q.jumpAt = 900; if (Math.random() < 0.86) m.air = JUMP_MS; } } else if (d && !away) away = d;
    }
    to = this.job(m, q, dt);
    if (away) this.walk(m, { x: m.x + away.x * 90, y: m.y + away.y * 90 }, SPEED * s); else this.walk(m, to, pace * s);
    // Shoulder to shoulder at the closest, so nobody disappears behind a friend.
    for (const o of this.api.mates) {
      const dx = m.x - o.x, dy = m.y - o.y, d = Math.hypot(dx, dy);
      if (o === m || o.out || o.down || d >= 46) continue;
      const a = d > 1 ? Math.atan2(dy, dx) : m.i * 1.57, k = Math.min(46 - d, 130 * s);
      m.x = Math.max(FLOOR.l + 16, Math.min(FLOOR.r - 16, m.x + Math.cos(a) * k)); m.y = Math.max(FLOOR.t + 10, Math.min(FLOOR.b - 12, m.y + Math.sin(a) * k));
    }
  }

  private walk(m: Mate, to: { x: number; y: number } | null, step: number, bridge = false): void {
    if (!to) return;
    const dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy);
    if (d < 7) return;
    const k = Math.min(1, step / d);
    m.x = Math.max(FLOOR.l + 16, Math.min(FLOOR.r - 16, m.x + dx * k));
    m.y = Math.max(bridge ? BRIDGE.top - 12 : FLOOR.t + 10, Math.min(FLOOR.b - 12, m.y + dy * k));
    m.moving = true;
    m.face = Math.atan2(dy, dx);
  }

  /** Somewhere of their own to be, moved every couple of seconds. */
  private roam(m: Mate, q: Mind, x: number, y: number, r: number): { x: number; y: number } {
    if (q.moveIn <= 0) { q.moveIn = 1400 + Math.random() * 1500; q.sx = (Math.random() - 0.5) * 2 * r; q.sy = (Math.random() - 0.5) * 1.3 * r; }
    return { x: Math.max(110, Math.min(1090, x + q.sx)), y: Math.max(340, Math.min(680, y + q.sy)) };
  }

  /** What there is to hit: a minion, the heart, or him when it would count. */
  private quarry(m: Mate): { x: number; y: number; hit: (n: number) => void } | null {
    const { sim } = this.api, { w } = sim;
    if (w.husk) { const h = w.husk; return { x: h.x, y: h.y, hit: (n) => sim.strike([3, 0, n, 0, 1]) }; }
    let best = null as (typeof w.foes)[number] | null, bd = 1e9;
    for (const f of w.foes) { const d = Math.hypot(f.x - m.x, f.y - m.y) - (f.kind === 'caller' ? 160 : 0); if (d < bd) { bd = d; best = f; } }
    if (best) { const f = best; return { x: f.x, y: f.y, hit: (n) => sim.strike([2, f.id, n, 0, 1]) }; }
    return sim.open ? { x: FACE.x, y: FACE.y, hit: (n) => sim.strike([0, 0, n, 0, 1]) } : null;
  }

  private job(m: Mate, q: Mind, dt: number): { x: number; y: number } | null {
    const { api } = this, { sim } = api, { w } = sim, face = (p: { x: number; y: number }): void => { m.face = Math.atan2(p.y - m.y, p.x - m.x); };
    // Somebody is down and nobody nearer is seeing to it. The last one standing sees to it whatever happens.
    const fallen = api.mates.filter((o) => o.down && !o.out && o.i !== w.husk?.slot).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    if (fallen && m.slot.el !== 'gluttony' && !api.mates.some((o) => o !== m && o.slot.bot && !o.down && !o.out && Math.hypot(o.x - fallen.x, o.y - fallen.y) < Math.hypot(m.x - fallen.x, m.y - fallen.y))) return Math.hypot(m.x - fallen.x, m.y - fallen.y) > 46 ? fallen : null;

    switch (m.slot.el) {
      case 'electricity': {
        const p = powerOf(m.aura), orb = [...w.orbs].filter((o) => !o.fly).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
        if (q.big <= 0 && w.phase < 5) { q.big = 15_000; const x = m.x + (Math.random() - 0.5) * 200, y = m.y - 60; api.act(m, ACT.orb, x, y); sim.ask(m.i, 'orb', [x, y, 0]); }
        if (q.cool <= 0) {
          const foe = this.quarry(m);
          // Let a ball feed the aura a while before sending it off, unless he is tired: then every one counts double.
          const ready = w.orbs.find((o) => !o.fly && (o.age > 5200 || (w.tired > 800 && o.age > 700)));
          if (ready) { face(ready); api.act(m, ACT.arc, ready.x, ready.y); sim.strike([1, ready.id, 1, p * 100, 1]); q.cool = 900; }
          else if (foe && Math.hypot(foe.x - m.x, foe.y - m.y) < 620) { face(foe); api.act(m, ACT.arc, foe.x, foe.y); foe.hit(15 * p); q.cool = 950; }
        }
        return orb ? (Math.hypot(orb.x - m.x, orb.y - m.y) > 110 ? orb : null) : this.roam(m, q, 560, 520, 210);
      }
      case 'earth': {
        const big = w.phase === 4 && !q.stand ? [...w.rocks].sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0] : undefined;
        if (big && Math.hypot(big.x - m.x, big.y - m.y) < 40) { sim.ask(m.i, 'rock', [big.id]); q.stand = 1; q.cool = Math.max(q.cool, 900); }
        if (q.cool <= 0) {
          const foe = this.quarry(m), him = { x: FACE.x, y: FACE.y + 30 };
          if (q.stand && w.phase === 4) { face(him); api.act(m, ACT.big, him.x, him.y); sim.strike([0, 0, 150, 1, 1]); q.stand = 0; q.cool = 1600; }
          else if (foe && w.phase !== 4 && Math.hypot(foe.x - m.x, foe.y - m.y) < 520) { face(foe); api.act(m, ACT.rock, foe.x, foe.y); foe.hit(22); q.cool = 1300; }
          else if (w.phase < 5 && w.stage !== 'shut') { face(him); api.act(m, ACT.rock, him.x, him.y); sim.strike([0, 0, 30, 1, 1]); q.cool = 3400; }
        }
        if (big) return big;
        const up = api.mates.filter((o) => o !== m && !o.down && !o.out && o.i !== w.husk?.slot), cx = up.reduce((n, o) => n + o.x, 0) / (up.length || 1), cy = up.reduce((n, o) => n + o.y, 0) / (up.length || 1);
        return this.roam(m, q, up.length ? cx : 600, up.length ? cy - 20 : 520, 60);
      }
      case 'subterfuge': {
        q.shardIn -= dt;
        if (q.shardIn <= 0) { q.shardIn = 11_000; q.shards = Math.min(3, q.shards + 1); }
        const feed = w.phase < 5 && w.rune < RUNE_COST.length && q.shards > 0;
        if (feed && Math.hypot(m.x - RUNE.x, m.y - RUNE.y) < 40) { q.zapAt += dt; if (q.zapAt > 900) { q.zapAt = 0; q.shards--; sim.ask(m.i, 'pay', []); } }
        if (q.cool <= 0) {
          const foe = this.quarry(m);
          if (foe && Math.hypot(foe.x - m.x, foe.y - m.y) < 480) { face(foe); api.act(m, ACT.shot, foe.x, foe.y); foe.hit(6); q.cool = 380; }
          else q.cool = 200;
        }
        if (feed && (!w.foes.length || w.phase < 3)) return Math.hypot(m.x - RUNE.x, m.y - RUNE.y) > 22 ? RUNE : null;
        return this.roam(m, q, 640, 520, 230);
      }
      default: {
        const hurt = api.mates.filter((o) => !o.down && !o.out && o.i !== w.husk?.slot).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
        if (fallen && q.big <= 0) { if (Math.hypot(fallen.x - m.x, fallen.y - m.y) > 250) return fallen; q.big = 13_000; face(fallen); api.act(m, ACT.raise, fallen.x, fallen.y); api.raise(fallen); }
        if (q.cool <= 0) {
          if (hurt && hurt.hp / hurt.max < 0.88 && Math.hypot(hurt.x - m.x, hurt.y - m.y) < 460) { face(hurt); api.act(m, ACT.mend, hurt.x, hurt.y); api.heal(hurt, 24); q.cool = 1250; }
          else { const foe = this.quarry(m); if (foe && Math.hypot(foe.x - m.x, foe.y - m.y) < 380) { face(foe); api.act(m, ACT.thorn, foe.x, foe.y); foe.hit(7); } q.cool = 1200; }
        }
        if (fallen) return Math.hypot(fallen.x - m.x, fallen.y - m.y) > 46 ? fallen : null;
        return this.roam(m, q, hurt && hurt !== m ? hurt.x : 600, hurt && hurt !== m ? Math.max(430, hurt.y + 30) : 560, 90);
      }
    }
  }
}
