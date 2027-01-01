import type Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Owner } from './KitModule';
import { MushroomLook, SporeColorFn, rollLook } from './SporeVisuals';
import { RemainsKind, drawConsume, drawRemains } from './SporeUpgradeVisuals';

/**
 * Consumption (F+): bodies on the floor, and the one a Spore warrior is carrying.
 *
 * The drone's own body holds what it banked and only its owner may eat it. Anybody else who falls, on
 * either side, leaves one that any Spore with the upgrade may take. A teammate who can still be picked
 * up stays where they are: eating what they left does not cost them their revive.
 */

const EAT_MS = 10000;
const LIE_MS = 15000;
const REACH = 36;
const FRIEND_HEAL = 25;
const foeHeal = (maxHp: number): number => Math.max(10, Math.min(30, Math.round(maxHp * 0.15)));

export interface RemainsHost {
  now(): number;
  fighter(owner: Owner): Fighter;
  alive(f: Fighter | null | undefined): boolean;
  owns(owner: Owner): boolean;
  simulates(owner: Owner): boolean;
  /** Everybody who can leave a body: the player's enemies, and each side's teammates. */
  mortals(): { f: Fighter; side: Owner }[];
  col(owner: Owner): SporeColorFn;
  /** The local player picked one up / finished it, for the other machine to draw. */
  tell(id: string): void;
  sound(owner: Owner, name: string, x: number): void;
}

interface Remains { owner: Owner | null; kind: RemainsKind; side: Owner; x: number; y: number; heal: number; until: number; look: MushroomLook }
export interface Carry { kind: RemainsKind; heal: number; fed: number; from: number; look: MushroomLook }

export class SporeRemains {
  remains: Remains[] = [];
  readonly carry: Record<Owner, Carry | null> = { player: null, npc: null };
  private seen = new Map<Fighter, { x: number; y: number; up: boolean; side: Owner }>();

  constructor(private readonly host: RemainsHost) {}

  reset(): void {
    this.remains = [];
    this.carry.player = this.carry.npc = null;
    this.seen.clear();
  }

  dropDrone(owner: Owner, x: number, y: number, bank: number): void {
    const heal = Math.floor(bank);
    if (heal < 1 || !this.host.owns(owner)) return;
    this.lay(owner, 'drone', owner, x, y, heal);
  }

  /** The nearest body `owner` could eat now, for the bot. Side-effect free. */
  wanted(owner: Owner, reach: number): { x: number; y: number } | null {
    const f = this.host.fighter(owner);
    if (this.carry[owner] || !this.host.owns(owner) || f.hp >= f.maxHp) return null;
    let best: Remains | null = null;
    let bd = reach;
    for (const r of this.remains) {
      if (r.owner && r.owner !== owner) continue;
      const d = Math.hypot(r.x - f.x, r.y - f.y);
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }

  update(dt: number): void {
    const { host } = this;
    const now = host.now();
    this.remains = this.remains.filter((r) => now < r.until);
    if (host.owns('player') || host.owns('npc')) this.watch();
    for (const owner of ['player', 'npc'] as Owner[]) {
      const f = host.fighter(owner);
      if (!host.alive(f)) { this.carry[owner] = null; continue; }
      const c = this.carry[owner];
      if (c) { this.eat(owner, f, c, dt); continue; }
      if (!host.simulates(owner)) continue;
      const r = this.wanted(owner, REACH);
      if (r) this.take(owner, r as Remains);
    }
  }

  /** The other machine's Spore picked one up, or finished it. */
  netTake(x: number, y: number, kind: RemainsKind): void {
    const r = this.remains.find((v) => v.kind === kind && Math.hypot(v.x - x, v.y - y) < 60);
    this.carry.npc = { kind, heal: 0, fed: 0, from: this.host.now(), look: r?.look ?? rollLook(Math.random) };
    if (r) this.remains = this.remains.filter((v) => v !== r);
  }

  draw(floor: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, t: number): void {
    const now = this.host.now();
    for (const r of this.remains) {
      drawRemains(floor, this.host.col(r.owner ?? 'player'), r.x, r.y, r.kind, r.look, t, Math.min(1, (r.until - now) / 900));
    }
    for (const owner of ['player', 'npc'] as Owner[]) {
      const c = this.carry[owner];
      const f = this.host.fighter(owner);
      if (!c || !this.host.alive(f) || f.forceInvisible) continue;
      const left = 1 - (now - c.from) / EAT_MS;
      // Slung over the shoulder, on the side away from where the warrior faces; it shrinks as it is eaten.
      const back = Math.cos(f.facingAngle) >= 0 ? -1 : 1;
      drawRemains(floor, this.host.col(owner), f.x + back * 30, f.y + 3, c.kind, c.look, t, f.alpha, 0.55 + 0.45 * Math.max(0, left));
      drawConsume(air, this.host.col(owner), f.x, f.y, t, left);
    }
  }

  private lay(owner: Owner | null, kind: RemainsKind, side: Owner, x: number, y: number, heal: number): void {
    this.remains.push({ owner, kind, side, x, y, heal, until: this.host.now() + LIE_MS, look: rollLook(Math.random) });
  }

  private take(owner: Owner, r: Remains): void {
    this.remains = this.remains.filter((v) => v !== r);
    // A body is a friend's meal or a foe's by who is eating.
    const heal = r.kind === 'drone' ? r.heal : r.side === owner ? FRIEND_HEAL : r.heal;
    this.carry[owner] = { kind: r.kind, heal, fed: 0, from: this.host.now(), look: r.look };
    this.host.sound(owner, 'slime-splat', r.x);
    if (owner === 'player') this.host.tell(`spr-cg:${Math.round(r.x)}:${Math.round(r.y)}:${r.kind}`);
  }

  private eat(owner: Owner, f: Fighter, c: Carry, _dt: number): void {
    const k = Math.min(1, (this.host.now() - c.from) / EAT_MS);
    if (this.host.simulates(owner)) {
      const due = Math.floor(c.heal * k + 1e-6) - c.fed;
      if (due > 0) {
        c.fed += due;
        if (f.hp < f.maxHp) f.heal(due);
      }
    }
    if (k >= 1) this.carry[owner] = null;
  }

  /** Notice who fell since the last frame. Kept by body, not by list: the dead leave their lists first. */
  private watch(): void {
    for (const { f, side } of this.host.mortals()) if (!this.seen.has(f)) this.seen.set(f, { x: f.x, y: f.y, up: false, side });
    for (const [f, s] of this.seen) {
      const up = f.active && f.hp > 0 && !f.downed;
      if (up) { s.x = f.x; s.y = f.y; s.up = true; continue; }
      if (s.up && (f.hp <= 0 || f.downed)) {
        this.lay(null, s.side === 'player' ? 'friend' : 'foe', s.side, s.x, s.y, foeHeal(f.maxHp));
      }
      s.up = false;
      if (!f.active) this.seen.delete(f);
    }
  }
}
