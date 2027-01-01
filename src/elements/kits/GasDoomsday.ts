import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { drawVoid } from './GasDoomsdayVisuals';
import type { GasColorFn } from './GasVisuals';

/**
 * Doomsday (Gas's Q upgrade): what is left of the arena once a match has gone down the fissure.
 *
 * The floor is one round island, broken into a middle slab and a ring of six. Nobody can walk over a crack or
 * off the edge; anybody moving faster than a walk (a dodge, a dash, a knockback) passes over the cracks and is
 * only held at the edge. The slabs are the same every time and mirrored left to right, because online each
 * player sees the arena flipped and both machines have to agree on the floor without asking.
 */

export type Pt = { x: number; y: number };
type Body = Phaser.Physics.Arcade.Body;

/** The island's radius, as a share of half the arena's shorter side. */
const ISLAND = 0.97;
const HUB_R = 0.4;
/** Half the width of a crack you can see. */
const CRACK = 12;
/** Feet stop this far short of an edge. */
const FOOT = 6;
/** Where the ring is split, right half only, from straight up to straight down. */
const SPLITS = [-90, -27, 34, 90].map((d) => (d * Math.PI) / 180);
export const SLIDE_MS = 520;

/** Over this much of a body's own walking speed it is being thrown or dashing. */
const LOOSE_MULT = 1.3;
const LOOSE_PX = 35;

// Bots have no Space: one pressed against a crack it wants over hops it.
const HOP_WAIT_MS = 170;
const HOP_MS = 260;
const HOP_EVERY_MS = 850;
const HOP_REACH = 80;
const HOP_IN = 14;

export interface DoomsdayHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  /** Every body this machine moves. */
  bodies(): Fighter[];
  readonly player: Fighter;
  readonly dodging: boolean;
  speedMultOf(f: Fighter): number;
  hopped(f: Fighter): void;
}

interface Hop { from: Pt; to: Pt; slab: number; born: number }
interface Foot { slab: number; x: number; y: number; blocked: number; hopAt: number; hop: Hop | null }

const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function inside(poly: Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

function nearestOn(poly: Pt[], x: number, y: number): Pt {
  let best: Pt = poly[0], bd = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b.x - a.x, dy = b.y - a.y;
    const k = Phaser.Math.Clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const q = { x: a.x + dx * k, y: a.y + dy * k }, d = Math.hypot(q.x - x, q.y - y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

const held = (poly: Pt[], x: number, y: number): Pt => (inside(poly, x, y) ? { x, y } : nearestOn(poly, x, y));

/** Jagged but smooth enough to walk along. `a` is folded into the right half, so left and right match. */
const rimAt = (a: number): number => 0.955 + 0.03 * Math.sin(a * 7 + 1) + 0.015 * Math.sin(a * 17);
const hubAt = (a: number): number => HUB_R + 0.028 * Math.sin(a * 5 + 2) + 0.016 * Math.sin(a * 11);

/** The island's outline and its seven slabs, `gap` px back from the middle of every crack and `lip` px in from the edge. */
function cut(c: Pt, R: number, gap: number, lip: number): { slabs: Pt[][]; rim: Pt[] } {
  const at = (r: number, a: number): Pt => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
  const flip = (p: Pt[]): Pt[] => p.map((q) => ({ x: 2 * c.x - q.x, y: q.y })).reverse();
  const arc = (from: number, to: number, r: (a: number) => number): Pt[] => {
    const n = Math.max(2, Math.round(Math.abs(to - from) / 0.12));
    return Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return at(r(a), a); });
  };
  const hub = (a: number): number => hubAt(a) * R - gap;
  const inner = (a: number): number => hubAt(a) * R + gap;
  const rim = (a: number): number => rimAt(a) * R - lip;
  const [up, down] = [-Math.PI / 2, Math.PI / 2];
  const half = arc(up, down, hub);
  const slabs: Pt[][] = [[...half, ...flip(half).slice(1, -1)]];
  // How far a split wanders off its own angle on the way out (none on the middle line, or left and right would differ).
  const wander = (i: number, k: number): number => (i === 0 || i === SPLITS.length - 1 ? 0 : 0.07 * Math.sin(k * 9 + i * 2));
  for (let i = 0; i < SPLITS.length - 1; i++) {
    const side = (s: number, dir: 1 | -1): Pt[] => Array.from({ length: 6 }, (_, n) => {
      const k = n / 5, base = SPLITS[s] + wander(s, k);
      const r = Phaser.Math.Linear(inner(base), rim(base), k);
      return at(r, base + (dir * gap) / r);
    });
    const a = side(i, 1), b = side(i + 1, -1);
    const ang = (p: Pt): number => Math.atan2(p.y - c.y, p.x - c.x);
    const slab = [...arc(ang(a[0]), ang(b[0]), inner), ...b.slice(1, -1), ...arc(ang(b[5]), ang(a[5]), rim), ...a.slice(1, -1).reverse()];
    slabs.push(slab, flip(slab));
  }
  const edge = arc(up, down, rim);
  return { slabs, rim: [...edge, ...flip(edge).slice(1, -1)] };
}

export class GasDoomsday {
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private full: Phaser.Geom.Rectangle | null = null;
  private centre: Pt = { x: 0, y: 0 };
  private art: Pt[][] = [];
  private walk: Pt[][] = [];
  private edge: Pt[] = [];
  private startedAt = 0;
  private settled = false;
  private rides = new Map<Fighter, { from: Pt; to: Pt }>();
  private drifts: { p: Pt; from: Pt; to: Pt }[] = [];
  private feet = new Map<Fighter, Foot>();

  constructor(private readonly host: DoomsdayHost, private readonly col: GasColorFn) {}

  /** The floor has broken (or is breaking). */
  get on(): boolean { return !!this.full; }

  reset(): void {
    // The arena sets its own walls again at every match start; this only drops ours.
    this.gfx?.destroy();
    this.gfx = null;
    this.full = null;
    this.settled = false;
    this.art = []; this.walk = []; this.edge = [];
    this.rides.clear();
    this.drifts = [];
    this.feet.clear();
  }

  /** Break the floor. Once a match: a second Doomsday finds it broken already. `lying` is what comes in with the slabs. */
  start(lying: Pt[] = []): void {
    if (this.on) return;
    const b = this.host.scene.physics.world.bounds;
    this.full = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
    this.centre = { x: b.centerX, y: b.centerY };
    const R = (Math.min(b.width, b.height) / 2) * ISLAND;
    this.art = cut(this.centre, R, CRACK, 0).slabs;
    const w = cut(this.centre, R, CRACK + FOOT, FOOT);
    this.walk = w.slabs;
    this.edge = w.rim;
    this.startedAt = this.host.now;
    this.gfx = this.host.scene.add.graphics().setDepth(0.5);
    for (const f of this.host.bodies()) {
      const from = { x: f.x, y: f.y };
      this.rides.set(f, { from, to: this.onSlab(from.x, from.y) });
    }
    // What lay across the whole arena is packed into the island, so it ends up closer together.
    const kx = Math.min(1, (2 * R) / b.width), ky = Math.min(1, (2 * R) / b.height);
    this.drifts = lying.map((p) => ({
      p, from: { x: p.x, y: p.y }, to: this.clamp(this.centre.x + (p.x - this.centre.x) * kx, this.centre.y + (p.y - this.centre.y) * ky),
    }));
  }

  private slabAt(x: number, y: number): number { return this.walk.findIndex((p) => inside(p, x, y)); }

  private nearestSlab(x: number, y: number): number {
    const i = this.slabAt(x, y);
    if (i >= 0) return i;
    let best = 0, bd = Infinity;
    this.walk.forEach((p, n) => { const d = dist(nearestOn(p, x, y), { x, y }); if (d < bd) { bd = d; best = n; } });
    return best;
  }

  /** The nearest place to stand. */
  private onSlab(x: number, y: number): Pt { return held(this.walk[this.nearestSlab(x, y)], x, y); }

  /** The nearest point still over the island, cracks included (where gas can lie). */
  clamp(x: number, y: number): Pt { return this.on ? held(this.edge, x, y) : { x, y }; }

  update(dt: number, t: number): void {
    if (!this.full || !this.gfx) return;
    const k = Math.min(1, (this.host.now - this.startedAt) / SLIDE_MS);
    if (!this.settled) this.slide(k);
    else for (const f of this.host.bodies()) this.hold(f, dt);
    drawVoid(this.gfx, this.col, this.full, this.centre, this.art, k, t);
  }

  /** The slabs close in on the middle, everybody carried with them. */
  private slide(k: number): void {
    const e = Phaser.Math.Easing.Cubic.Out(k);
    for (const [f, r] of this.rides) {
      if (!f.active || f.netGhost) continue;
      f.setPosition(r.from.x + (r.to.x - r.from.x) * e, r.from.y + (r.to.y - r.from.y) * e);
    }
    for (const d of this.drifts) { d.p.x = d.from.x + (d.to.x - d.from.x) * e; d.p.y = d.from.y + (d.to.y - d.from.y) * e; }
    if (k < 1) return;
    this.drifts = [];
    this.settled = true;
    this.rides.clear();
    // Every kit reads the arena's size off these walls, bots' footwork included.
    let [l, r, u, d] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of this.art.flat()) { l = Math.min(l, p.x); r = Math.max(r, p.x); u = Math.min(u, p.y); d = Math.max(d, p.y); }
    this.host.scene.physics.world.setBounds(l, u, r - l, d - u);
  }

  private hold(f: Fighter, dt: number): void {
    const body = f.body as Body | null;
    if (!f.active || f.hp <= 0 || f.netGhost || !body?.enable || !body.moves) { this.feet.delete(f); return; }
    const now = this.host.now;
    let s = this.feet.get(f);
    if (!s) { s = { slab: -1, x: f.x, y: f.y, blocked: 0, hopAt: 0, hop: null }; this.feet.set(f, s); }

    if (s.hop) {
      const h = s.hop, k = Math.min(1, (now - h.born) / HOP_MS);
      body.setVelocity(0, 0);
      f.setPosition(h.from.x + (h.to.x - h.from.x) * k, h.from.y + (h.to.y - h.from.y) * k);
      if (k >= 1) { s.slab = h.slab; s.hop = null; s.blocked = 0; }
      s.x = f.x; s.y = f.y;
      return;
    }

    const vx = body.velocity.x, vy = body.velocity.y, speed = Math.hypot(vx, vy);
    const walk = f.speed * this.host.speedMultOf(f) * LOOSE_MULT + LOOSE_PX;
    const moved = Math.hypot(f.x - s.x, f.y - s.y) / Math.max(dt, 0.001);
    const loose = (f === this.host.player && this.host.dodging) || speed > walk || moved > walk;
    if (loose) s.slab = -1;
    else if (s.slab < 0) s.slab = this.nearestSlab(f.x, f.y);
    const poly = loose ? this.edge : this.walk[s.slab];

    const at = held(poly, f.x, f.y);
    if (at.x !== f.x || at.y !== f.y) f.setPosition(at.x, at.y);
    // Trim the step they are about to take too, so they slide along the edge instead of shaking against it.
    const next = held(poly, at.x + vx * dt, at.y + vy * dt);
    const cut2 = Math.hypot(next.x - at.x - vx * dt, next.y - at.y - vy * dt);
    if (speed > 0 && cut2 > 0.01) body.setVelocity((next.x - at.x) / dt, (next.y - at.y) / dt);
    s.x = at.x; s.y = at.y;

    if (loose || f === this.host.player) return;
    s.blocked = speed > 20 && cut2 > 0.4 * speed * dt ? s.blocked + dt * 1000 : Math.max(0, s.blocked - dt * 500);
    if (s.blocked >= HOP_WAIT_MS && now >= s.hopAt) this.hop(f, s, vx / speed, vy / speed);
  }

  private hop(f: Fighter, s: Foot, dx: number, dy: number): void {
    for (let d = 12; d <= HOP_REACH; d += 6) {
      const slab = this.slabAt(f.x + dx * d, f.y + dy * d);
      if (slab < 0 || slab === s.slab) continue;
      const to = held(this.walk[slab], f.x + dx * (d + HOP_IN), f.y + dy * (d + HOP_IN));
      s.hop = { from: { x: f.x, y: f.y }, to, slab, born: this.host.now };
      s.hopAt = this.host.now + HOP_EVERY_MS;
      this.host.hopped(f);
      return;
    }
  }
}
