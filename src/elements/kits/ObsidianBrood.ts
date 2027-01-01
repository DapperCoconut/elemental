import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { ColorFn } from './ElementVisuals';
import type { Owner } from './KitModule';
import { drawBroodBird } from './ObsidianUpgradeVisuals';

export const BROOD_ID = 'obsidian-brood';
export const BROOD_MS = 12000;
export const BROOD_CD_MS = 22000;
const PER_EAGLE = 3;
/** How long the flock works over the spot an arrow landed, and how far from it it will go for somebody. */
const HARASS_MS = 3000, HARASS_R = 130;
const PECK_DMG = 3, PECK_MS = 1000, DIVE_SPEED = 620, DIVE_MAX_MS = 900;
/** Perch: pecks at the marked come this much sooner. */
const FAST_MS = 4000, FAST_MULT = 0.5;
const MOLT_MS = 1200, MOLT_GAP_MS = 90, MOLT_SPIN = 0.006;

interface Bird { owner: Owner; x: number; y: number; dir: number; flap: number; phase: number; target: Fighter | null; diveUntil: number; nextAt: number }
interface Flock {
  /** Named apart from an `until` clock: Blast Infuse should catch birds, never the flock as a whole. */
  endsOn: number;
  focus: { x: number; y: number; on: number } | null;
  fastOn: number;
  molt: { on: number; nextAt: number; start: number; spin: number } | null;
}

export interface BroodHost {
  clock(): number;
  fighter(owner: Owner): Fighter;
  nearestTarget(owner: Owner, x: number, y: number, within: number): Fighter | null;
  alive(f: Fighter | null): f is Fighter;
  bodyR(f: Fighter): number;
  isMarked(owner: Owner, f: Fighter): boolean;
  /** A peck landed (the kit decides whether this machine's word counts). */
  peck(owner: Owner, f: Fighter, dmg: number, x: number, y: number): void;
  /** One blade of the small molt. */
  blade(owner: Owner, x: number, y: number, ang: number): void;
}

/**
 * Mastery: Brood. The eagle (or each of the four) is three small birds of prey for a while. They circle their archer
 * until an arrow lands, then go to where it did and dive at whoever is near it for 3 seconds.
 */
export class ObsidianBrood {
  readonly birds: Bird[] = [];
  private flocks: Record<Owner, Flock | null> = { player: null, npc: null };

  constructor(private host: BroodHost) {}

  reset(): void { this.birds.length = 0; this.flocks = { player: null, npc: null }; }

  on(owner: Owner): boolean { return !!this.flocks[owner]; }
  leftMs(owner: Owner): number { return Math.max(0, (this.flocks[owner]?.endsOn ?? 0) - this.host.clock()); }
  /** Whether the flock is over a landed arrow just now. */
  working(owner: Owner): boolean { return (this.flocks[owner]?.focus?.on ?? 0) > this.host.clock(); }

  start(owner: Owner, from: { x: number; y: number }[]): void {
    this.flocks[owner] = { endsOn: this.host.clock() + BROOD_MS, focus: null, fastOn: 0, molt: null };
    for (const p of from) this.hatch(owner, p.x, p.y);
  }

  hatch(owner: Owner, x: number, y: number): void {
    for (let i = 0; i < PER_EAGLE; i++) {
      const a = (i / PER_EAGLE) * Math.PI * 2 + Math.random();
      this.birds.push({ owner, x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, dir: a, flap: Math.random(), phase: a, target: null, diveUntil: 0, nextAt: this.host.clock() + 200 + i * 180 });
    }
  }

  /** They Watch On ended mid-brood: only one eagle's worth of birds stays. */
  thin(owner: Owner): void {
    const mine = this.birds.filter((b) => b.owner === owner);
    for (const b of mine.slice(PER_EAGLE)) this.birds.splice(this.birds.indexOf(b), 1);
  }

  end(owner: Owner): void {
    this.flocks[owner] = null;
    for (let i = this.birds.length - 1; i >= 0; i--) if (this.birds[i].owner === owner) this.birds.splice(i, 1);
  }

  /** An arrow came down here: that is where they go. */
  land(owner: Owner, x: number, y: number, ms = HARASS_MS): void {
    const fl = this.flocks[owner];
    if (fl) fl.focus = { x, y, on: this.host.clock() + ms };
  }

  hurry(owner: Owner): void { const fl = this.flocks[owner]; if (fl) fl.fastOn = this.host.clock() + FAST_MS; }

  molt(owner: Owner): void {
    const fl = this.flocks[owner], now = this.host.clock();
    if (fl) fl.molt = { on: now + MOLT_MS, nextAt: now, start: now, spin: Math.random() * 6 };
  }

  centre(owner: Owner): { x: number; y: number } {
    const mine = this.birds.filter((b) => b.owner === owner);
    if (!mine.length) { const f = this.host.fighter(owner); return { x: f.x, y: f.y }; }
    return { x: mine.reduce((n, b) => n + b.x, 0) / mine.length, y: mine.reduce((n, b) => n + b.y, 0) / mine.length };
  }

  /** Become: the flock is where its archer was. */
  swapTo(owner: Owner, x: number, y: number): void {
    for (const b of this.birds) if (b.owner === owner) { b.x = x + Math.cos(b.phase) * 20; b.y = y + Math.sin(b.phase) * 20; b.target = null; }
    this.land(owner, x, y, HARASS_MS / 2);
  }

  /** Returns the sides whose brood ended this frame. */
  update(dt: number): Owner[] {
    const now = this.host.clock(), over: Owner[] = [];
    for (const owner of ['player', 'npc'] as Owner[]) {
      const fl = this.flocks[owner];
      if (!fl) continue;
      // Every bird gone (blown up, say) ends it too.
      if (now >= fl.endsOn || !this.birds.some((b) => b.owner === owner)) { over.push(owner); continue; }
      const m = fl.molt;
      if (m) {
        const c = this.centre(owner);
        while (now >= m.nextAt && m.nextAt < m.on) {
          const a = m.spin + (m.nextAt - m.start) * MOLT_SPIN;
          this.host.blade(owner, c.x, c.y, a);
          this.host.blade(owner, c.x, c.y, a + Math.PI);
          m.nextAt += MOLT_GAP_MS;
        }
        if (now >= m.on) fl.molt = null;
      }
      this.fly(owner, fl, dt);
    }
    return over;
  }

  private fly(owner: Owner, fl: Flock, dt: number): void {
    const now = this.host.clock(), h = this.host, mine = this.birds.filter((b) => b.owner === owner);
    const focus = fl.focus && fl.focus.on > now ? fl.focus : null, me = h.fighter(owner), at = focus ?? me;
    // Four eagles' worth of birds is twice as many pecks as one's, not four times.
    const gap = PECK_MS * Math.sqrt(mine.length / PER_EAGLE);
    for (const b of mine) {
      b.flap = (b.flap + dt * (b.target ? 5 : 2.6)) % 1;
      b.phase += dt * 2.4;
      if (!b.target && focus && now >= b.nextAt) {
        const t = h.nearestTarget(owner, focus.x, focus.y, HARASS_R);
        if (t) {
          b.target = t; b.diveUntil = now + DIVE_MAX_MS;
          b.nextAt = now + gap * (now < fl.fastOn && h.isMarked(owner, t) ? FAST_MULT : 1) * (0.9 + Math.random() * 0.2);
        }
      }
      const t = b.target;
      if (t && (!h.alive(t) || now >= b.diveUntil)) { b.target = null; continue; }
      const ring = 30 + 16 * Math.sin(b.phase * 0.7 + b.nextAt % 7);
      const gx = t ? t.x : at.x + Math.cos(b.phase) * (focus ? ring + 12 : 50), gy = t ? t.y : at.y + Math.sin(b.phase) * (focus ? ring : 38) - (focus ? 0 : 10);
      const dx = gx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy), step = Math.min(d, (t ? DIVE_SPEED : Math.max(240, d * 4)) * dt);
      if (d > 0.5) { b.x += (dx / d) * step; b.y += (dy / d) * step; b.dir = Phaser.Math.Angle.RotateTo(b.dir, Math.atan2(dy, dx), dt * 14); }
      if (t && d <= h.bodyR(t) + 5) { h.peck(owner, t, PECK_DMG, b.x, b.y); b.target = null; }
    }
  }

  draw(g: Phaser.GameObjects.Graphics, col: (o: Owner) => ColorFn): void {
    for (const b of this.birds) drawBroodBird(g, col(b.owner), b.x, b.y, b.dir, b.flap, !!b.target, (this.flocks[b.owner]?.fastOn ?? 0) > this.host.clock(), 1);
  }
}
