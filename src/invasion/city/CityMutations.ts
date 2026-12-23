import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { CharmPower } from '../../data/charms/CharmTypes';
import { canGrow, CityMutation, getMutation, MUTATION_NODES, mutationColor, MutationNode } from '../../data/MutationTree';
import { Husk } from '../Husk';

/**
 * Mutations, City-style. In a duel the tree grows on your opponent; in the City you climb it yourself, a node a
 * draft, for the rest of the run. A horde has no cooldowns to steal or ultimates to race, so every node is read as
 * a handful of plain primitives: a capstone brings its own (`MutationNode.city`), a stat growth is translated from
 * its `CharmEffect` below.
 *
 * Each human carries their own (co-op guests run their own copy against their
 * husk replicas — damage they deal there is relayed like any other hit).
 */

/** What a one-off power is worth against husks. */
const POWER_WORTH: Partial<Record<CharmPower, CityMutation>> = {
  heavy: { dmg: 0.1 }, bleed: { dmg: 0.12 }, ramp: { speed: 0.12 }, sureDodge: { hp: 0.15 }, momentum: { dmg: 0.1, speed: 0.05 },
  moveCdr: { speed: 0.05 }, castChain: { dmg: 0.1 }, freeCast: { dmg: 0.12 }, castHit: { dmg: 0.08 }, ignite: { trail: true }, castZap: { dmg: 0.1 },
  burnBack: { thorns: 0.2 }, bees: { dmg: 0.1 }, overheal: { regen: 0.5, hp: 0.1 }, secondHead: { hp: 0.15, regen: 0.5 },
  flat: { hp: 0.05 }, plate: { hp: 0.15 }, harden: { hp: 0.15 }, ambush: { dmg: 0.15 }, clock: { dmg: 0.12 }, fallout: { explode: true },
  dotSteal: { lifesteal: 0.06 }, shieldRegrow: { regen: 1.5 }, shieldDamage: { dmg: 0.1 },
};

function add(to: CityMutation, from: CityMutation): void {
  for (const k of ['hp', 'speed', 'dmg', 'regen', 'lifesteal', 'thorns'] as const) if (from[k]) to[k] = +((to[k] ?? 0) + from[k]!).toFixed(3);
  for (const k of ['explode', 'trail', 'enrage', 'pulse'] as const) if (from[k]) to[k] = true;
  if (from.slowOnHit) to.slowOnHit = Math.min(to.slowOnHit ?? 1, from.slowOnHit);
}

function translate(n: MutationNode): CityMutation {
  if (n.city) return n.city;
  const out: CityMutation = {}, s = n.effect?.stats ?? {}, pct = (v = 0): number => v / 100;
  add(out, {
    dmg: pct(s.damage) + pct(s.crit) + pct(s.cdr) + pct(s.splash) * 0.4 + pct(s.dotDmg) * 0.4 + pct(s.ultCost) * 0.4 + pct(s.ultStart) * 0.2,
    speed: pct(s.speed), hp: (s.maxHp ?? 0) / 200 + pct(s.armor) + pct(s.dodge) + (s.shieldHp ?? 0) / 200,
    regen: (s.regen ?? 0) + (s.heal ?? 0) / 50, lifesteal: pct(s.lifesteal),
  });
  if (n.effect?.when?.low) out.enrage = true;
  for (const p of Object.keys(n.effect?.powers ?? {}) as CharmPower[]) add(out, POWER_WORTH[p] ?? { dmg: 0.08 });
  return out;
}

const PLAYER_MUTATIONS = new Map(MUTATION_NODES.map((n) => [n.id, translate(n)]));

function describe(m: CityMutation): string {
  const pc = (v: number): string => `${Math.round(v * 100)}%`, out: string[] = [];
  if (m.dmg) out.push(`+${pc(m.dmg)} damage`);
  if (m.speed) out.push(`+${pc(m.speed)} speed`);
  if (m.hp) out.push(`+${pc(m.hp)} max health`);
  if (m.regen) out.push(`${m.regen} HP a second`);
  if (m.lifesteal) out.push(`heal ${pc(m.lifesteal)} of the damage you deal`);
  if (m.thorns) out.push(`husks that hurt you take ${pc(m.thorns)} of it back`);
  if (m.enrage) out.push('below a third of your health you hit 50% harder and move 30% faster');
  if (m.slowOnHit) out.push(`your hits slow husks by ${pc(1 - m.slowOnHit)}`);
  if (m.explode) out.push('husks you finish off burst');
  if (m.trail) out.push('the ground burns behind you');
  if (m.pulse) out.push('you erupt every 3 seconds');
  const text = out.join(', ');
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

const TRAIL_DROP_MS = 300;
const TRAIL_LIFE_MS = 2600;
const TRAIL_RADIUS = 34;
const TRAIL_TICK_MS = 400;
const TRAIL_TICK_DMG = 6;
const PULSE_EVERY_MS = 3000;
const PULSE_RADIUS = 115;
const PULSE_DMG = 24;
const PULSE_SELF_DMG = 5;
const BURST_RADIUS = 85;
const BURST_DMG = 28;
const THORN_REACH = 80;

/** What could grow next on a player who has `owned`. */
export function draftableMutations(owned: ReadonlySet<string>): MutationNode[] {
  return MUTATION_NODES.filter((n) => canGrow(n, owned));
}

/** The card text for a mutation, as the player carries it. */
export function playerMutationDesc(id: string): string {
  return describe(PLAYER_MUTATIONS.get(id) ?? { dmg: 0.1 });
}

/** What the mutations need from whichever side owns the local player. */
export interface CityMutationWorld {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  /** The room the local player stands in. */
  currentRoom(): number;
  /** Husks the local sim can hit (real ones on the host, replicas on a guest). */
  livingHusks(): Husk[];
  showFloatingText(x: number, y: number, text: string, color: string): void;
  /** True where husks are real — only there can a slow stick to one. */
  readonly authoritative: boolean;
}

interface Patch { x: number; y: number; room: number; bornAt: number; nextTickAt: number; color: number }
interface Ring { x: number; y: number; room: number; r: number; t: number; color: number }

export class CityMutations {
  private taken = new Set<string>();
  private hpApplied = 0;
  private baseMaxHp = 0;
  private patches: Patch[] = [];
  private rings: Ring[] = [];
  private bursts: Array<{ x: number; y: number }> = [];
  private lastDropAt = 0;
  private lastDropX = 0;
  private lastDropY = 0;
  private nextPulseAt = 0;
  private lastHp = -1;
  private g: Phaser.GameObjects.Graphics | null = null;

  constructor(private world: CityMutationWorld) {}

  reset(): void {
    this.taken.clear();
    this.hpApplied = 0;
    this.baseMaxHp = 0;
    this.patches = [];
    this.rings = [];
    this.bursts = [];
    this.lastHp = -1;
    this.nextPulseAt = 0;
    this.g?.destroy();
    this.g = null;
  }

  destroy(): void {
    this.g?.destroy();
    this.g = null;
  }

  has(id: string): boolean { return this.taken.has(id); }
  get active(): string[] { return [...this.taken]; }
  get owned(): ReadonlySet<string> { return this.taken; }

  take(id: string): void {
    this.taken.add(id);
    this.applyStats();
    const p = this.world.player;
    this.rings.push({ x: p.x, y: p.y, room: this.world.currentRoom(), r: 70, t: 0, color: this.tint(id) });
  }

  private of(id: string): CityMutation { return PLAYER_MUTATIONS.get(id) ?? {}; }
  private tint(id: string): number { const n = getMutation(id); return n ? mutationColor(n) : 0xcc8888; }

  private product(field: 'hp' | 'speed' | 'dmg', floor: number): number {
    let m = 1;
    for (const id of this.taken) m *= Math.max(floor, 1 + (this.of(id)[field] ?? 0));
    return m;
  }

  private sum(field: 'regen' | 'lifesteal' | 'thorns'): number {
    let s = 0;
    for (const id of this.taken) s += (this.of(id)[field] ?? 0);
    return s;
  }

  private any(field: 'explode' | 'enrage' | 'pulse'): boolean {
    for (const id of this.taken) if (this.of(id)[field]) return true;
    return false;
  }

  /** Health is set once per take, as a delta, so Vigor boons and the rest survive. */
  private applyStats(): void {
    const p = this.world.player;
    if (this.baseMaxHp <= 0) this.baseMaxHp = p.maxHp;
    const wantHp = Math.round(this.baseMaxHp * (this.product('hp', 0.3) - 1));
    const dHp = wantHp - this.hpApplied;
    this.hpApplied = wantHp;
    if (dHp > 0) { p.increaseMaxHp(dHp); p.heal(dHp); }
    else if (dHp < 0) p.reduceMaxHp(-dHp);
  }

  private enraged(): boolean {
    const p = this.world.player;
    return this.any('enrage') && p.hp > 0 && p.hp < p.maxHp / 3;
  }

  /** Walk speed, pulled by the arena's movement each frame. */
  speedMult(): number {
    if (this.taken.size === 0) return 1;
    return this.product('speed', 0.4) * (this.enraged() ? 1.3 : 1);
  }

  /** Damage the local player deals to husks. */
  damageMult(): number {
    if (this.taken.size === 0) return 1;
    return this.product('dmg', 0.3) * (this.enraged() ? 1.5 : 1);
  }

  /**
   * One of the local player's hits landed on `h` (post-mitigation `amount`). Bot
   * hits and relayed hits never arrive here — see `Husk.takeForeignDamage`.
   */
  onHuskHit(h: Husk, amount: number): void {
    if (this.taken.size === 0 || amount <= 0) return;
    const p = this.world.player;
    const steal = this.sum('lifesteal');
    if (steal > 0 && p.hp > 0 && !p.downed) p.heal(amount * steal);
    if (this.world.authoritative) {
      let slow = 1;
      for (const id of this.taken) {
        const s = this.of(id).slowOnHit;
        if (s !== undefined) slow = Math.min(slow, s);
      }
      if (slow < 1 && h.active && h.effectHasteUntil !== Number.MAX_SAFE_INTEGER) {
        h.effectSpeedMult = Math.min(h.effectSpeedMult >= 1 ? 1 : h.effectSpeedMult, slow);
        h.effectHasteUntil = this.world.scene.time.now + 1500;
      }
    }
    // A killing blow (a replica's health only moves when the host says so).
    const dead = this.world.authoritative ? h.hp <= 0 : amount >= h.hp;
    if (dead && this.any('explode')) this.bursts.push({ x: h.x, y: h.y });
  }

  update(time: number, delta: number): void {
    if (this.taken.size === 0) return;
    const w = this.world;
    const p = w.player;
    const room = w.currentRoom();
    const husks = w.livingHusks();
    const dt = delta / 1000;
    const alive = p.active && p.hp > 0 && !p.downed;

    // Damage rides on the husks' own intake, so every kit's hit is covered without
    // touching a kit. Bots and relayed hits divide it back out.
    const dmg = this.damageMult();
    for (const h of husks) h.mutationIncomingMult = dmg;

    if (alive) {
      const regen = this.sum('regen');
      if (regen > 0 && p.hp < p.maxHp) p.heal(regen * dt);

      // Thorns: whatever you just lost, the closest husk pays part of.
      const thorns = this.sum('thorns');
      if (thorns > 0 && this.lastHp > p.hp) {
        const near = this.nearest(husks, p.x, p.y, room, THORN_REACH);
        if (near) near.takeDamage(Math.max(1, Math.round((this.lastHp - p.hp) * thorns)));
      }

      // Trails.
      let trail: number | null = null;
      for (const id of this.taken) if (this.of(id).trail) trail = this.tint(id);
      if (trail !== null && time - this.lastDropAt >= TRAIL_DROP_MS
          && Phaser.Math.Distance.Between(p.x, p.y, this.lastDropX, this.lastDropY) > 20) {
        this.lastDropAt = time;
        this.lastDropX = p.x;
        this.lastDropY = p.y;
        this.patches.push({ x: p.x, y: p.y, room, bornAt: time, nextTickAt: time + TRAIL_TICK_MS, color: trail });
      }

      // A heartbeat of an explosion.
      if (this.any('pulse')) {
        if (this.nextPulseAt === 0) this.nextPulseAt = time + PULSE_EVERY_MS;
        if (time >= this.nextPulseAt) {
          this.nextPulseAt = time + PULSE_EVERY_MS;
          const r = PULSE_RADIUS;
          for (const h of husks) {
            if (h.roomIndex === room && Phaser.Math.Distance.Between(p.x, p.y, h.x, h.y) <= r) {
              h.takeDamage(PULSE_DMG);
            }
          }
          if (p.hp > PULSE_SELF_DMG * 3) Fighter.asNonAllyDamage(() => p.takeDamage(PULSE_SELF_DMG, { selfInflicted: true }));
          this.rings.push({ x: p.x, y: p.y, room, r, t: 0, color: 0xff3355 });
          w.scene.cameras.main.shake(90, 0.003);
        }
      }
    }
    this.lastHp = p.hp;

    // Trail ticks.
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const pt = this.patches[i];
      if (time - pt.bornAt >= TRAIL_LIFE_MS) { this.patches.splice(i, 1); continue; }
      if (time < pt.nextTickAt) continue;
      pt.nextTickAt = time + TRAIL_TICK_MS;
      const r = TRAIL_RADIUS;
      for (const h of husks) {
        if (h.roomIndex === pt.room && Phaser.Math.Distance.Between(pt.x, pt.y, h.x, h.y) <= r) h.takeDamage(TRAIL_TICK_DMG);
      }
    }

    // Death bursts, queued so one burst finishing a husk can chain into the next frame.
    if (this.bursts.length > 0) {
      const queue = this.bursts;
      this.bursts = [];
      for (const b of queue) {
        for (const h of husks) {
          if (h.hp > 0 && h.roomIndex === room && Phaser.Math.Distance.Between(b.x, b.y, h.x, h.y) <= BURST_RADIUS) {
            h.takeDamage(BURST_DMG);
          }
        }
        this.rings.push({ x: b.x, y: b.y, room, r: BURST_RADIUS, t: 0, color: 0x7cff3d });
      }
    }

    this.paint(time, delta, room);
  }

  private nearest(husks: Husk[], x: number, y: number, room: number, reach: number): Husk | null {
    let best: Husk | null = null;
    let bd = reach;
    for (const h of husks) {
      if (h.roomIndex !== room || h.possessing) continue;
      const d = Phaser.Math.Distance.Between(x, y, h.x, h.y);
      if (d <= bd) { bd = d; best = h; }
    }
    return best;
  }

  private paint(time: number, delta: number, room: number): void {
    if (!this.g) this.g = this.world.scene.add.graphics().setDepth(3);
    const g = this.g;
    g.clear();
    const life = TRAIL_LIFE_MS;
    const r0 = TRAIL_RADIUS;
    for (const pt of this.patches) {
      if (pt.room !== room) continue;
      const k = (time - pt.bornAt) / life;
      const fade = 1 - k;
      const flick = 0.85 + 0.15 * Math.sin(time / 90 + pt.x);
      g.fillStyle(pt.color, 0.22 * fade);
      g.fillCircle(pt.x, pt.y, r0 * flick);
      g.fillStyle(pt.color, 0.45 * fade);
      g.fillCircle(pt.x, pt.y, r0 * 0.62 * flick);
      g.fillStyle(0xffffff, 0.25 * fade);
      g.fillCircle(pt.x + Math.sin(time / 120 + pt.y) * 6, pt.y, r0 * 0.2);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.t += delta;
      if (rg.t >= 380) { this.rings.splice(i, 1); continue; }
      if (rg.room !== room) continue;
      const k = rg.t / 380;
      g.lineStyle(4 * (1 - k) + 1, rg.color, 0.9 * (1 - k));
      g.strokeCircle(rg.x, rg.y, rg.r * (0.35 + 0.65 * k));
      g.fillStyle(rg.color, 0.18 * (1 - k));
      g.fillCircle(rg.x, rg.y, rg.r * (0.35 + 0.65 * k));
    }
  }
}
