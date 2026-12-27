import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { LIGHT, LightColorFn, LightFx } from './LightVisuals';

/**
 * What Light leaves loose on the field while it drives: the photons a trick summons, the solar
 * bombs it sheds in the air (R+) and the light rails a Supernova burns behind it (Q+). LightKit
 * decides when each one appears and what the car does about it; this file only runs them.
 */

type Owner = 'player' | 'npc';

// ── Photons (F) ──────────────────────────────────────────────────────────
export const PHOTONS_PER_TRICK = 3;
const PHOTON = {
  white: { speed: 300, damage: 6, give: 45 },
  orange: { speed: 470, damage: 12, give: 70 },
};
/** They burst outward first, so a slow caster doesn't swallow them on the spot. */
const PHOTON_ARM_MS = 700;
const PHOTON_LIFE_MS = 15000;
const PHOTON_MAX = 12;
const PHOTON_HIT_R = 27;
const PHOTON_CATCH_R = 26;
const PHOTON_REHIT_MS = 450;
/** A photon that crosses one of its owner's ramps becomes two, and neither can split again for this long. */
const PHOTON_SPLIT_MS = 2000;

// ── Solar bombs (R+) ─────────────────────────────────────────────────────
const BOMB_FALL_MS = 420;
const BOMB_DAMAGE = 18;
const BOMB_RADIUS = 72;

// ── Light rails (Q+) ─────────────────────────────────────────────────────
export const RAIL_LIFE_MS = 14000;
export const RAIL_HALF_WIDTH = 26;
const RAIL_MAX = 6;

interface Photon {
  owner: Owner; orange: boolean;
  x: number; y: number; vx: number; vy: number;
  bornAt: number; seed: number;
  trail: { x: number; y: number }[];
  hits: Map<Fighter, number>;
  splitAt: number;
}
interface SolarBomb { owner: Owner; x: number; y: number; lift: number; goAt: number }
export interface LightRail { owner: Owner; x1: number; y1: number; x2: number; y2: number; until: number; seed: number }

export interface StuntHooks {
  fighter(owner: Owner): Fighter;
  targets(owner: Owner): Fighter[];
  fx(owner: Owner): LightFx;
  tint(owner: Owner): LightColorFn;
  /** A photon caught its summoner: this much speed. */
  give(owner: Owner, speed: number): void;
  /** One of that side's ramps is under this point. */
  onRamp(owner: Owner, x: number, y: number): boolean;
}

export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export class LightStunts {
  photons: Photon[] = [];
  bombs: SolarBomb[] = [];
  rails: LightRail[] = [];

  constructor(private readonly h: StuntHooks) {}

  reset(): void { this.photons = []; this.bombs = []; this.rails = []; }
  get busy(): boolean { return this.photons.length + this.bombs.length + this.rails.length > 0; }

  summon(owner: Owner, orange: boolean, time: number): void {
    const f = this.h.fighter(owner);
    const from = Math.random() * Math.PI * 2;
    for (let i = 0; i < PHOTONS_PER_TRICK; i++) {
      const a = from + (i / PHOTONS_PER_TRICK) * Math.PI * 2;
      this.photons.push({
        owner, orange, x: f.x, y: f.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
        bornAt: time, seed: Math.random() * 99, trail: [], hits: new Map(), splitAt: 0,
      });
    }
    const mine = this.photons.filter((p) => p.owner === owner);
    for (const p of mine.slice(0, Math.max(0, mine.length - PHOTON_MAX))) this.photons.splice(this.photons.indexOf(p), 1);
  }

  dropBomb(owner: Owner, x: number, y: number, lift: number, time: number): void {
    this.bombs.push({ owner, x, y, lift, goAt: time + BOMB_FALL_MS });
  }

  layRail(owner: Owner, x1: number, y1: number, x2: number, y2: number, time: number): void {
    this.rails.push({ owner, x1, y1, x2, y2, until: time + RAIL_LIFE_MS, seed: Math.random() * 99 });
    const mine = this.rails.filter((r) => r.owner === owner);
    if (mine.length > RAIL_MAX) this.rails.splice(this.rails.indexOf(mine[0]), 1);
  }

  /** The rail under a point, if that side has one there. */
  railAt(owner: Owner, x: number, y: number): LightRail | null {
    for (const r of this.rails) {
      if (r.owner === owner && distToSegment(x, y, r.x1, r.y1, r.x2, r.y2) <= RAIL_HALF_WIDTH) return r;
    }
    return null;
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    this.rails = this.rails.filter((r) => time < r.until);

    this.bombs = this.bombs.filter((b) => {
      if (time < b.goAt) return true;
      const r = splashOf(this.h.fighter(b.owner), BOMB_RADIUS);
      this.h.fx(b.owner).boom(b.x, b.y, r, { color: LIGHT.gold, shards: 8 });
      for (const t of [...this.h.targets(b.owner)]) {
        if (t.active && t.hp > 0 && Math.hypot(t.x - b.x, t.y - b.y) <= r) t.takeDamage(BOMB_DAMAGE);
      }
      return false;
    });

    const split: Photon[] = [];
    this.photons = this.photons.filter((p) => {
      const f = this.h.fighter(p.owner);
      const k = p.orange ? PHOTON.orange : PHOTON.white;
      const age = time - p.bornAt;
      if (!f?.active || f.hp <= 0 || age > PHOTON_LIFE_MS) {
        this.h.fx(p.owner).sparkle(p.x, p.y, 3, 14);
        return false;
      }
      const dx = f.x - p.x, dy = f.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const armed = age >= PHOTON_ARM_MS;
      if (armed) {
        // Steer, don't snap: they swing wide round the corners you take tight.
        const pull = Math.min(1, dt * 5);
        p.vx += (dx / d * k.speed - p.vx) * pull;
        p.vy += (dy / d * k.speed - p.vy) * pull;
      } else {
        p.vx *= Math.max(0, 1 - dt * 2.2);
        p.vy *= Math.max(0, 1 - dt * 2.2);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();

      for (const t of [...this.h.targets(p.owner)]) {
        if (!t.active || t.hp <= 0 || time < (p.hits.get(t) ?? 0)) continue;
        if (Math.hypot(t.x - p.x, t.y - p.y) > PHOTON_HIT_R) continue;
        p.hits.set(t, time + PHOTON_REHIT_MS);
        this.h.fx(p.owner).shards(p.x, p.y, p.orange ? 6 : 4, { speed: 200, size: 11, color: p.orange ? LIGHT.ember : LIGHT.pale, depth: 10 });
        t.takeDamage(k.damage);
      }
      if (armed && Math.hypot(f.x - p.x, f.y - p.y) <= PHOTON_CATCH_R) {
        this.h.give(p.owner, k.give);
        this.h.fx(p.owner).ring(f.x, f.y, 34, 10, p.orange ? LIGHT.ember : LIGHT.gold, 260, 3, 8);
        return false;
      }
      // Only once it is chasing: the burst off a jump would otherwise double on the ramp it left.
      if (armed && time >= p.splitAt && this.h.onRamp(p.owner, p.x, p.y)) {
        p.splitAt = time + PHOTON_SPLIT_MS;
        if (this.photons.filter((o) => o.owner === p.owner).length + split.length < PHOTON_MAX) {
          // The pair peel apart. The new one is as old as the first, so splitting never outlives the trick.
          const turn = 0.6, c = Math.cos(turn), s = Math.sin(turn), { vx, vy } = p;
          p.vx = vx * c - vy * s; p.vy = vx * s + vy * c;
          split.push({ ...p, vx: vx * c + vy * s, vy: vy * c - vx * s, seed: Math.random() * 99, trail: [], hits: new Map(p.hits) });
          this.h.fx(p.owner).flare(p.x, p.y, 0.5, 11, p.orange ? LIGHT.ember : LIGHT.cyan);
        }
      }
      return true;
    });
    this.photons.push(...split);
  }

  paintGround(g: Phaser.GameObjects.Graphics, time: number, t: number): void {
    for (const r of this.rails) {
      LightFx.drawRail(g, this.h.tint(r.owner), r.x1, r.y1, r.x2, r.y2, RAIL_HALF_WIDTH,
        Phaser.Math.Clamp((r.until - time) / RAIL_LIFE_MS, 0, 1), t, r.seed);
    }
    for (const b of this.bombs) {
      const k = Phaser.Math.Clamp(1 - (b.goAt - time) / BOMB_FALL_MS, 0, 1);
      LightFx.drawSolarBombMark(g, this.h.tint(b.owner), b.x, b.y, splashOf(this.h.fighter(b.owner), BOMB_RADIUS), k);
    }
  }

  paintAir(g: Phaser.GameObjects.Graphics, time: number, t: number): void {
    for (const b of this.bombs) {
      const k = Phaser.Math.Clamp(1 - (b.goAt - time) / BOMB_FALL_MS, 0, 1);
      LightFx.drawSolarBomb(g, this.h.tint(b.owner), b.x, b.y - b.lift * (1 - k * k), t);
    }
    for (const p of this.photons) LightFx.drawPhoton(g, this.h.tint(p.owner), p.x, p.y, p.trail, p.orange, t + p.seed);
  }
}
