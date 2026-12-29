import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { SubColorFn } from './SubterfugeVisuals';
import { RoundStyle, TOMMY_MUZZLE, drawRound } from './SubterfugeHeistVisuals';

type Owner = 'player' | 'npc';

/** Quick enough to feel like a gun, slow enough that a sidestep at range is worth making. */
const ROUND_SPEED = 1500;
const ROUND_HIT_R = 21;
const TRAIL_LEN = 96;
/** What is left of the trail once the slug has landed. */
const FADE_MS = 110;

export interface GunHost {
  foes(owner: Owner): Fighter[];
  reach(f: Fighter, normal: number): number;
  bounds(): Phaser.Geom.Rectangle;
  col(owner: Owner): SubColorFn;
  /** Where along (ax,ay)→(bx,by) this side's own safe is first touched, 0–1, or null. */
  safeOn(owner: Owner, ax: number, ay: number, bx: number, by: number): number | null;
  /** The other side's recruits a round could strike, and what one does to them. */
  marks(owner: Owner): Array<{ x: number; y: number; sting: () => void }>;
  onHit(r: Round, f: Fighter): void;
  onSafe(r: Round): void;
  onWall(r: Round): void;
}

export interface Round {
  owner: Owner;
  x: number; y: number;
  /** Where it was fired from: the trail never reaches back past the muzzle. */
  fromX: number; fromY: number;
  angle: number;
  dmg: number;
  style: RoundStyle;
  /** How far down the barrel it is first seen. */
  muzzle: number;
  /** Suppressing Fire: whoever it hits takes more from everybody. */
  suppress: boolean;
  /** Fired by a recruit rather than the boss. */
  crew: boolean;
  /** When it landed, or 0 in flight. */
  deadAt: number;
}

/** Where a circle is first met on the way from a to b, 0–1, or null. */
export function sweepCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number): number | null {
  const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  if (a <= 0) return null;
  const b = fx * dx + fy * dy, disc = b * b - a * c;
  if (disc < 0) return null;
  const k = (-b - Math.sqrt(disc)) / a;
  return k >= 0 && k <= 1 ? k : null;
}

/** Every round in the air: the boss's Tommy gun and his Thugs'. Each stops at the first thing it meets. */
export class SubterfugeGuns {
  private rounds: Round[] = [];

  constructor(private host: GunHost) {}

  reset(): void { this.rounds = []; }

  fire(o: { owner: Owner; x: number; y: number; angle: number; dmg: number; style: RoundStyle; suppress?: boolean; muzzle?: number }): void {
    this.rounds.push({
      owner: o.owner, x: o.x, y: o.y, fromX: o.x, fromY: o.y, angle: o.angle, dmg: o.dmg, style: o.style,
      muzzle: o.muzzle ?? TOMMY_MUZZLE, suppress: !!o.suppress, crew: o.style === 'crew', deadAt: 0,
    });
  }

  update(now: number, dt: number): void {
    const b = this.host.bounds();
    for (let i = this.rounds.length - 1; i >= 0; i--) {
      const r = this.rounds[i];
      if (r.deadAt > 0) { if (now - r.deadAt > FADE_MS) this.rounds.splice(i, 1); continue; }
      const ax = r.x, ay = r.y;
      const bx = ax + Math.cos(r.angle) * ROUND_SPEED * dt, by = ay + Math.sin(r.angle) * ROUND_SPEED * dt;
      let best = Infinity;
      let land: (() => void) | null = null;
      const meet = (k: number | null, then: () => void): void => { if (k !== null && k < best) { best = k; land = then; } };
      for (const f of this.host.foes(r.owner)) {
        if (!f.active || f.hp <= 0) continue;
        meet(sweepCircle(ax, ay, bx, by, f.x, f.y, this.host.reach(f, ROUND_HIT_R)), () => this.host.onHit(r, f));
      }
      for (const m of this.host.marks(r.owner)) meet(sweepCircle(ax, ay, bx, by, m.x, m.y, 18), m.sting);
      meet(this.host.safeOn(r.owner, ax, ay, bx, by), () => this.host.onSafe(r));
      if (land) {
        r.x = Phaser.Math.Linear(ax, bx, best); r.y = Phaser.Math.Linear(ay, by, best);
        r.deadAt = now;
        (land as () => void)();
        continue;
      }
      r.x = bx; r.y = by;
      if (bx < b.x || bx > b.right || by < b.y || by > b.bottom) {
        r.x = Phaser.Math.Clamp(bx, b.x, b.right); r.y = Phaser.Math.Clamp(by, b.y, b.bottom);
        r.deadAt = now;
        this.host.onWall(r);
      }
    }
  }

  paint(g: Phaser.GameObjects.Graphics, now: number): void {
    for (const r of this.rounds) {
      const gone = Math.hypot(r.x - r.fromX, r.y - r.fromY) - r.muzzle;
      if (gone <= 0) continue;
      const k = r.deadAt > 0 ? 1 - (now - r.deadAt) / FADE_MS : 1;
      if (k <= 0) continue;
      drawRound(g, this.host.col(r.owner), r.x, r.y, r.angle, Math.min(TRAIL_LEN, gone) * k, r.style, now / 1000, k, r.deadAt === 0);
    }
  }
}
