import Phaser from 'phaser';
import type { FishDef, FisheryDef, Pt, Rect, RodDef } from '../../isles/IslesTypes';
import { fishIn, rodPull } from '../../isles/content/stores';
import { drawShadow } from '../../isles/art/FishArt';
import { fishLuck, seaCall } from '../../potions/PotionSave';
import { can } from '../Ladders';
import { doneToday, SK } from '../Skills';
import { bellyOf, hasTag } from './Belly';
import type { BaitId } from './Bait';
import { gearLuck } from './Gear';
import { legendOf, SPIRITS } from './Kinds';
import type { Shoal } from './Shoals';
import { drawGlades, drawLurker, drawRipple, type Glade } from './WaterArt';
import { learnt, rulesOf, type WaterRule } from './Waters';

/** What is under the surface: who is there, where they are going, and what they make of a bobber. */

export const CAST_REACH = 270, SPOOK = 26, NOTICE = 130, QUIET = 58;
/** How far off a sunk line may be from a fish's depth. */
export const LEVEL = 0.22;
/** How many catches in a water make its Legend certain. */
export const LEGEND_SURE = 200;

/** Pools with no corners, whatever box they are drawn in. */
const ROUND = new Set(['caldera-lava', 'arcane-font', 'hush-mere', 'umbral-mere', 'web-pool', 'superposition-well']);
/** Where the water is too dark for a shadow, they are pale instead. */
const INK: Record<string, number> = { 'abyssal-trench': 0x6ab0e0, 'umbral-mere': 0x8a7ac8, 'dynamo-race': 0x8ac4dc, 'sea-dark': 0x7a90d0 };

/** A fish under the surface. */
export interface Shade {
  fish: FishDef; x: number; y: number; tx: number; ty: number; a: number; scared: number; born: number;
  depth: number;
  /** The shoal it belongs to. */
  ring?: number;
  /** Twin water: this one is not there, and is the double of that. */
  double?: Shade;
  /** The biggest of its kind there is. */
  big?: boolean;
  seed: number;
}
export interface Thrown { id: BaitId; x: number; y: number; at: number; casts: number }

export class School {
  shades: Shade[] = [];
  glades: Glade[] = [];
  /** A thief that can be seen: in the Wildhunt always, and anywhere one carries your tag. */
  lurker: (Pt & { a: number; tx: number; ty: number; trail: Pt[] }) | null = null;
  bait: Thrown | null = null;
  readonly rules: readonly WaterRule[];
  constructor(readonly w: FisheryDef, readonly shape: Rect, public round: boolean, private campaign: boolean, private rod: () => RodDef | undefined, public from: Pt) {
    this.rules = rulesOf(w.id);
    this.round ||= ROUND.has(w.id) || w.kind === 'lava';
    if (this.has('light')) this.glades = Array.from({ length: Math.max(2, Math.round(shape.w / 190)) }, (_, i) => ({ x: shape.x + shape.w * (i + 0.5) / Math.max(2, Math.round(shape.w / 190)), y: shape.y + shape.h * (0.3 + 0.4 * (i % 2)), r: Math.min(62, shape.h * 0.3), a: i * 2.2 }));
    if (campaign && (w.id === 'wildhunt-ford' ? can('snatch') : hasTag(w.id))) { const p = this.spot(), q = this.spot(); this.lurker = { ...p, a: 0, tx: q.x, ty: q.y, trail: [] }; }
  }
  has(r: WaterRule): boolean { return this.rules.includes(r); }

  /** Somewhere in this water that a line can reach. */
  spot(): Pt {
    const { shape } = this, ell = (x: number, y: number): boolean => ((x - shape.x - shape.w / 2) / (shape.w / 2)) ** 2 + ((y - shape.y - shape.h / 2) / (shape.h / 2)) ** 2 < 0.72;
    for (let i = 0; i < 60; i++) {
      const x = shape.x + 16 + Math.random() * Math.max(1, shape.w - 32), y = shape.y + 14 + Math.random() * Math.max(1, shape.h - 28);
      if (Math.hypot(x - this.from.x, y - this.from.y) < CAST_REACH - 20 && (ell(x, y) || (!this.round && (shape.h < 130 || i > 40)))) return { x, y };
    }
    return this.clampTo(this.from.x, this.from.y);
  }
  /** The nearest place to this that is water. A round one has no corners. */
  clampTo(x: number, y: number): Pt {
    const { shape } = this;
    x = Phaser.Math.Clamp(x, shape.x + 8, shape.x + shape.w - 8); y = Phaser.Math.Clamp(y, shape.y + 8, shape.y + shape.h - 8);
    const a = shape.w / 2 - 14, b = shape.h / 2 - 14, cx = shape.x + shape.w / 2, cy = shape.y + shape.h / 2, k = Math.hypot((x - cx) / a, (y - cy) / b);
    return !this.round || k <= 1 ? { x, y } : { x: cx + (x - cx) / k, y: cy + (y - cy) / k };
  }
  outside(x: number, y: number): boolean { const p = this.clampTo(x, y); return Math.hypot(p.x - x, p.y - y) > 1 || Math.hypot(x - this.from.x, y - this.from.y) > CAST_REACH - 10; }

  // ── Who comes ────────────────────────────────────────────────────────

  pool(): { fish: FishDef; weight: number }[] {
    const rod = this.rod(), sea = seaCall(), luck = fishLuck(this.campaign) * gearLuck(), pull = rod ? rodPull(rod, this.w.isle) : 1, freed = SK().freed;
    return fishIn(this.w.isle, this.w.ocean, this.w.id).map((fish) => ({
      fish, weight: fish.weight * (fish.home === 'rare' || fish.wild === 1 ? luck * pull : fish.home === 'isle' ? pull : 1) * (sea?.fish === fish.id ? sea.pull : 1) * (freed[fish.id] ? (this.w.id === 'remembrance-lethe' ? 6 : 2.5) : 1),
    }));
  }
  pick(of: (f: FishDef) => boolean = () => true): FishDef | null {
    const all = this.pool(), some = all.filter((p) => of(p.fish)), pool = some.length ? some : all;
    let r = Math.random() * pool.reduce((a, f) => a + f.weight, 0);
    for (const f of pool) { r -= f.weight; if (r <= 0) return f.fish; }
    return pool.length ? pool[pool.length - 1].fish : null;
  }
  spirit(): FishDef { let r = Math.random() * SPIRITS.reduce((n, f) => n + f.weight, 0); return SPIRITS.find((f) => (r -= f.weight) <= 0) ?? SPIRITS[0]; }
  /** What turns up by itself. */
  private next(): FishDef | null {
    const l = legendOf(this.w.id);
    if (l && can('legend') && learnt('legend', 'arcane-font', this.w.id) && !doneToday(`legend:${this.w.id}`) && !this.shades.some((s) => s.fish.legend) && (Math.random() < 0.004 || (SK().dry[`legend:${this.w.id}`] ?? 0) >= LEGEND_SURE)) return l;
    if (can('spirit') && learnt('spirit', 'lantern-lake', this.w.id) && Math.random() < (this.w.id === 'lantern-lake' ? 0.18 : 0.04)) return this.spirit();
    return this.pick();
  }
  add(t: number, o: { fish?: FishDef | null; at?: Pt; ring?: number; big?: boolean; here?: boolean } = {}): Shade | null {
    const fish = o.fish ?? this.next();
    if (!fish) return null;
    const at = o.at ?? this.spot(), to = o.at ?? this.spot(), deep = this.has('deep');
    const s: Shade = { fish, ...this.clampTo(at.x, at.y), tx: to.x, ty: to.y, a: Math.random() * 6.28, scared: 0, born: o.here ? t - 1 : t, seed: Math.random() * 9, depth: o.ring !== undefined ? 0 : deep ? (Math.random() < 0.35 ? Math.random() * 0.2 : Math.random()) : learnt('depth', 'abyssal-trench', this.w.id) && Math.random() < 0.3 ? 0.35 + Math.random() * 0.45 : 0, ...(o.ring !== undefined ? { ring: o.ring } : {}), ...(o.big ? { big: true } : {}) };
    this.shades.push(s);
    if (this.has('twin')) { const q = this.clampTo(s.x + (Math.random() < 0.5 ? -60 : 60), s.y + (Math.random() - 0.5) * 50); this.shades.push({ ...s, ...q, double: s, a: Math.random() * 6.28, seed: Math.random() * 9 }); }
    return s;
  }
  /** Up to `n` of them, not counting doubles or the ones in a ring. */
  fill(t: number, n: number, here = false): void { for (let i = this.shades.filter((s) => !s.double && s.ring === undefined).length; i < n; i++) if (!this.add(t, { here })) return; }
  drop(s: Shade): void { const real = s.double ?? s; this.shades = this.shades.filter((x) => x !== real && x.double !== real); }
  scare(s: Shade, t: number): void { const p = this.spot(); s.tx = p.x; s.ty = p.y; s.scared = t + 1.6; }

  // ── Swimming ─────────────────────────────────────────────────────────

  swim(t: number, dt: number, hooked: Shade | null, bob: Pt | null, rings: readonly Shoal[]): void {
    const slow = this.w.id === 'confection-syrup' ? 0.5 : 1, b = this.bait;
    for (const s of this.shades) {
      const lured = s === hooked && !!bob, ring = s.ring !== undefined ? rings.find((r) => r.id === s.ring) : undefined;
      if (s.ring !== undefined && !ring && !lured) { delete s.ring; }
      if (lured) { s.tx = bob!.x; s.ty = bob!.y + 6; } else if (ring) {
        // Round and round inside the silver.
        const q = t * (ring.boil ? 3.4 : 1.1) + s.seed; s.tx = ring.x + Math.cos(q) * ring.r * 0.72; s.ty = ring.y + Math.sin(q) * ring.r * 0.42;
      } else if (Math.hypot(s.tx - s.x, s.ty - s.y) < 12) {
        const p = b && b.id !== 'goldbait' && t >= s.scared ? this.clampTo(b.x + Math.cos(s.seed + t) * (45 + s.seed * 5), b.y + Math.sin(s.seed + t) * (28 + s.seed * 4)) : this.spot(); s.tx = p.x; s.ty = p.y;
      }
      const d = Math.hypot(s.tx - s.x, s.ty - s.y), want = Math.atan2(s.ty - s.y, s.tx - s.x), bolt = t < s.scared;
      s.a += Phaser.Math.Angle.Wrap(want - s.a) * Math.min(1, dt * (bolt ? 9 : ring ? 6 : 3));
      const v = Math.min(d * (lured ? 2.2 : 4), (bolt ? 230 : lured ? 60 : ring ? 75 : 20 + s.fish.fight * 7) * slow);
      s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
      if (lured && d < 10) { s.x += (s.tx - s.x) * dt * 6; s.y += (s.ty - s.y) * dt * 6; }
    }
    for (const m of this.glades) { m.a += dt * 0.16; const q = this.clampTo(m.x + Math.cos(m.a * 1.3) * 16 * dt, m.y + Math.sin(m.a) * 9 * dt); m.x = q.x; m.y = q.y; }
    const k = this.lurker;
    if (k) {
      if (Math.hypot(k.tx - k.x, k.ty - k.y) < 16) { const p = this.spot(); k.tx = p.x; k.ty = p.y; }
      k.a += Phaser.Math.Angle.Wrap(Math.atan2(k.ty - k.y, k.tx - k.x) - k.a) * Math.min(1, dt * 2); k.x += Math.cos(k.a) * 30 * dt; k.y += Math.sin(k.a) * 30 * dt;
      const last = k.trail[k.trail.length - 1];
      if (!last || Math.hypot(last.x - k.x, last.y - k.y) > 11) { k.trail.push({ x: k.x, y: k.y }); if (k.trail.length > 16) k.trail.shift(); }
    }
  }
  inLight(p: Pt): boolean { return this.glades.some((m) => Math.hypot(p.x - m.x, (p.y - m.y) / 0.62) < m.r); }
  /** Is this on the thief, or where it has just been? */
  onTrail(p: Pt): boolean { const k = this.lurker; return !!k && [k, ...k.trail].some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 34); }

  // ── Bait ─────────────────────────────────────────────────────────────

  throwIn(id: BaitId, p: Pt, t: number, casts: number, rings: readonly Shoal[]): void {
    this.bait = { id, ...p, at: t, casts };
    const near = (): Pt => this.clampTo(p.x + (Math.random() - 0.5) * 120, p.y + (Math.random() - 0.5) * 70), call = (s: Shade): void => { if (s.ring !== undefined) return; const q = near(); s.tx = q.x; s.ty = q.y; s.scared = 0; };
    if (id === 'groundbait') { for (let i = 0; i < 3; i++) this.add(t, {}); this.shades.forEach(call); }
    if (id === 'sweetbait') { for (const s of this.shades.filter((x) => !x.double && x.ring === undefined && x.fish.home === 'any').slice(0, 3)) this.drop(s); for (let i = 0; i < 3; i++) this.add(t, { fish: this.pick((f) => f.home === 'isle' || f.home === 'rare' || f.home === 'court') }); this.shades.forEach(call); }
    if (id === 'nightbait') { const ghost = rings.find((r) => r.pale && !r.fish && Math.hypot(r.x - p.x, r.y - p.y) < r.r + 30); if (ghost) { ghost.fish = this.spirit(); for (let i = 0; i < 3; i++) this.add(t, { fish: ghost.fish, at: { x: ghost.x, y: ghost.y }, ring: ghost.id }); } else { const s = this.add(t, { fish: this.spirit() }); if (s) { s.depth = 0; call(s); } } }
    if (id === 'bloodbait') { const top = Math.max(...this.pool().map((f) => f.fish.size[1] * (1 + f.fish.fight * 0.3))), s = this.add(t, { fish: this.pick((f) => f.size[1] * (1 + f.fight * 0.3) >= top), big: true }); if (s) { s.depth = 0; call(s); } const k = this.lurker; if (k) { k.tx = p.x; k.ty = p.y; } }
  }

  // ── Looks ────────────────────────────────────────────────────────────

  draw(g: Phaser.GameObjects.Graphics, t: number, tint: number, hidden: boolean): void {
    const ink = this.w.kind === 'lava' ? 0x4a0c04 : INK[this.w.id] ?? 0x0a1a2a;
    if (this.glades.length) drawGlades(g, this.glades, t, hidden);
    for (const s of this.shades) {
      const a = Math.min(1, t - s.born) * (1 - s.depth * 0.62);
      if (this.has('ripple')) { const age = (t * 0.8 + s.seed) % 1.25; drawRipple(g, s.x, s.y, age, 9 + Math.sqrt(s.fish.size[1]) * 0.7, tint); continue; }
      if (s.fish.home === 'spirit') { g.fillStyle(s.fish.color, 0.24 + Math.sin(t * 3 + s.seed) * 0.08); g.fillEllipse(s.x, s.y, 54, 30); }
      if (s.fish.legend) { for (let i = 0; i < 8; i++) { const q = (t * 0.6 + i / 8) % 1, b = i * 0.785 + t * 0.3; g.fillStyle(0xffd86a, 1 - q); g.fillCircle(s.x + Math.cos(b) * (18 + q * 26), s.y + Math.sin(b) * (10 + q * 15), 2.6 * (1 - q) + 0.5); } g.lineStyle(1.5, 0xffd86a, 0.5 + Math.sin(t * 3) * 0.25); g.strokeEllipse(s.x, s.y, 86, 46); }
      drawShadow(g, s.fish, s.x, s.y, s.a, t, a, s.fish.home === 'spirit' ? s.fish.fin : ink, s.fish.home === 'rare' || s.fish.home === 'spirit' || !!s.fish.legend || s.fish.wild === 1 || !!s.big);
      if (s.big) { g.lineStyle(1.6, 0xff6a6a, 0.5 + Math.sin(t * 4) * 0.25); g.strokeEllipse(s.x, s.y, 70, 36); }
      if (SK().freed[s.fish.id] && !s.double) { g.lineStyle(1.6, 0x9ab8ff, 0.8); g.strokeCircle(s.x, s.y - 20 + Math.sin(t * 2) * 2, 4); }
      // The real one breathes.
      if (this.has('twin') && !s.double) for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3 + s.seed) % 1; const x = s.x + Math.cos(s.a) * 12 + Math.sin(i * 5 + t * 2) * 5, y = s.y - q * 24; g.lineStyle(3.4, 0x2a3a8a, 0.75 * (1 - q)); g.strokeCircle(x, y, 1.8 + q * 2.8); g.lineStyle(1.4, 0xffffff, 1 - q); g.strokeCircle(x, y, 1.8 + q * 2.8); }
    }
    const k = this.lurker;
    if (k) drawLurker(g, k.x, k.y, k.a, t, 26 + Math.min(16, bellyOf(this.w.id).ate.length * 1.4), k.trail, hasTag(this.w.id), ink);
  }
}
