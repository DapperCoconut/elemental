import type Phaser from 'phaser';
import type { FishDef, Pt } from '../../isles/IslesTypes';
import { drawFish } from '../../isles/art/FishArt';
import { lit } from '../../isles/art/IsleArt';
import { can } from '../Ladders';

/** Rings of silver on the water, and the chain that is built inside them. `Fishing.ts` owns one and fills its rings with shadows. */

export interface Shoal {
  id: number; x: number; y: number; r: number;
  /** What is in it. A ghost shoal has nothing until night bait goes in. */
  fish: FishDef | null;
  pale: boolean; born: number; life: number; a: number;
  /** When a cast last landed in it: a ring that is kept up with lasts twice as long. */
  kept: number;
  /** Everything in it will bite at once. */
  boil: boolean;
}
const LIFE = 34, SQUASH = 0.62;
/** Seconds between shoals, and in Dynamo half that. */
const GAP = 38;

export class Shoals {
  list: Shoal[] = [];
  chain = 0;
  private next = 7;
  private ids = 0;
  constructor(private home: boolean) { this.chain = this.floor; if (home) this.next = 3; }

  /** The chain never falls below this. */
  get floor(): number { return this.home && can('shoal') ? 2 : 0; }
  get cap(): number { return can('shoal-long') ? 5 : 3; }
  /** More fish for the next one landed in a ring. */
  get extra(): number { return this.chain >= 5 ? 2 : this.chain >= 3 ? 1 : 0; }
  at(p: Pt): Shoal[] { return this.list.filter((s) => Math.hypot(p.x - s.x, (p.y - s.y) / SQUASH) < s.r); }

  tick(t: number, dt: number, spot: () => Pt, pick: () => FishDef | null, room: number): Shoal | null {
    for (const s of this.list) {
      const slow = can('shoal-move') && t - s.kept < 12 ? 0.5 : 1;
      s.life -= dt * slow;
      if (can('shoal-move') && !s.boil) {
        const other = this.list.find((o) => o !== s), to = other && !s.pale ? Math.atan2(other.y - s.y, other.x - s.x) : s.a;
        s.a += Math.atan2(Math.sin(to - s.a), Math.cos(to - s.a)) * dt * 0.8 + Math.sin(t * 0.7 + s.id) * dt * 0.5;
        const nx = s.x + Math.cos(s.a) * 15 * dt, ny = s.y + Math.sin(s.a) * 11 * dt, edge = this.bounds(nx, ny);
        if (edge) s.a += Math.PI * dt * 2; else { s.x = nx; s.y = ny; }
      }
    }
    const gone = this.list.some((s) => s.life <= 0);
    this.list = this.list.filter((s) => s.life > 0);
    if (gone && !this.list.length) this.chain = Math.max(this.floor, 0);
    if (!can('shoal') || t < this.next) return null;
    const most = can('shoal-cross') ? 2 : 1;
    if (this.list.length >= most) { this.next = t + 4; return null; }
    const p = spot(), pale = can('shoal-night') && !this.list.length && Math.random() < 0.24, fish = pale ? null : pick();
    // Where they can cross, a second one is never long after the first.
    this.next = t + (can('shoal-cross') && !this.list.length ? 7 : GAP) * (this.home ? 0.5 : 1) * (0.8 + Math.random() * 0.5);
    if (!pale && (!fish || this.list.some((s) => s.fish?.id === fish.id))) return null;
    const s: Shoal = { id: ++this.ids, x: p.x, y: p.y, r: Math.min(70, room), fish, pale, born: t, life: LIFE, a: Math.random() * 6.28, kept: -99, boil: false };
    this.list.push(s);
    return s;
  }
  bounds: (x: number, y: number) => boolean = () => false;

  /** One landed out of a ring. True when that made the chain full. */
  landed(): boolean { const was = this.chain; this.chain = Math.min(this.cap, was + 1); return was < this.cap && this.chain === this.cap; }
  lost(): void { this.chain = this.floor; }
  /** A frenzy empties the ring. */
  spent(s: Shoal): void { s.life = 0; this.chain = Math.max(this.floor, this.cap - 2); this.list = this.list.filter((o) => o !== s); this.next += 6; }
}

/** The ring, and the silver inside it turning over. */
export function drawShoal(g: Phaser.GameObjects.Graphics, s: Shoal, t: number): void {
  const grow = Math.min(1, (t - s.born) * 1.6), fade = Math.min(1, s.life / 4) * grow, r = s.r * grow, c = s.pale ? 0xc8b8ff : s.boil ? 0xfff2b0 : 0xe8f6ff, n = 26;
  g.fillStyle(c, (s.pale ? 0.1 : 0.13) * fade); g.fillEllipse(s.x, s.y, r * 2, r * 2 * SQUASH);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
    // A ring of backs, each a short curve, going round.
    const a = i / n * Math.PI * 2 + t * (k ? -0.5 : 0.7) * (s.boil ? 4 : 1), q = r * (k ? 0.84 : 1) + Math.sin(t * 3 + i * 2.1) * 2, x = s.x + Math.cos(a) * q, y = s.y + Math.sin(a) * q * SQUASH, tx = -Math.sin(a) * 7, ty = Math.cos(a) * 7 * SQUASH;
    g.lineStyle(k ? 1.6 : 2.6, c, fade * (0.45 + 0.45 * Math.sin(t * 5 + i * 1.7))); g.lineBetween(x - tx, y - ty, x + tx, y + ty);
  }
  if (!s.fish) { for (let i = 0; i < 4; i++) { const q = (t * 0.35 + i / 4) % 1, a = i * 1.9 + s.id; g.fillStyle(0xe8e0ff, 0.7 * (1 - q) * fade); g.fillCircle(s.x + Math.cos(a) * r * 0.5 + Math.sin(t * 2 + i) * 4, s.y + Math.sin(a) * r * 0.3 - q * 26, 3.2 * (1 - q) + 1); } return; }
  // Now and then one of them jumps.
  const jumps = s.boil ? 7 : 2;
  for (let i = 0; i < jumps; i++) {
    const k = (t * (s.boil ? 1.1 : 0.45) + i / jumps + s.id * 0.37) % 1, turn = Math.floor(t * (s.boil ? 1.1 : 0.45) + i / jumps + s.id * 0.37), a = turn * 2.4 + i * 1.7, x0 = s.x + Math.cos(a) * r * 0.55, y0 = s.y + Math.sin(a) * r * 0.34;
    if (k > 0.5) continue;
    const q = k * 2, d = i % 2 ? 1 : -1, x = x0 + d * (q - 0.5) * 34, y = y0 - Math.sin(q * Math.PI) * 26;
    g.save(); g.translateCanvas(x, y); if (d > 0) g.scaleCanvas(-1, 1); g.rotateCanvas((0.5 - q) * 1.5); drawFish(g, s.fish, 0, 0, 10, t); g.restore();
    g.fillStyle(lit(c, 0.5), 0.8 * fade); for (let j = 0; j < 4; j++) g.fillCircle(x0 + (j - 1.5) * 7 + d * (q - 0.5) * 30, y0 - Math.abs(Math.sin(q * 6.28)) * 7, 1.8);
  }
}
