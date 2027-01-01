import Phaser from 'phaser';
import type { DamageOpts, Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import type { Owner } from './KitModule';

/**
 * Snow Fort (Snow's E upgrade): wet snow thrown onto a snow pile packs it into a wall that stands until it is
 * broken. Shots stop in it, enemies cannot walk through it, and a hit whose line from its source to its owner
 * crosses it lands on the wall. The owner and their snow pass over it.
 *
 * Online, whoever attacks decides, as with every hit: their machine reports what a wall took (`snow-wh`) and the
 * owner's machine keeps the real health and says when one falls (`snow-wx`).
 */

type Body = Phaser.Physics.Arcade.Body;

export const WALL_THICK = 20;
const WALL_CAP = 3;
const wallHp = (size: number): number => 60 + 60 * size;
const wallLen = (size: number): number => 90 + 50 * size;
/** Wet snow thrown on a wall that already stands. */
const WALL_MEND = 40;
/** What an enemy leaning on a wall wears off it, a second. */
const WALL_LEAN = 6;
/** A body that jumps further than this in a frame has teleported, not walked into the wall. */
const TELEPORT_STEP = 90;

export interface Wall {
  id: number; x: number; y: number;
  /** Which way the wall runs. */
  ang: number; len: number; hp: number; maxHp: number; born: number; hurtAt: number; seed: number;
  /** Which side of the wall each enemy is on, and where it stood. */
  stood: Map<Fighter, { side: number; x: number; y: number }>;
}

export interface FortHost {
  readonly now: number;
  readonly bounds: Phaser.Geom.Rectangle;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly online: boolean;
  /** Co-op or solo Invasion: the npc side is a friend. */
  readonly allied: boolean;
  walls(owner: Owner): Wall[];
  fighter(owner: Owner): Fighter;
  foesOf(owner: Owner): Fighter[];
  send(id: string): void;
  crumbled(owner: Owner, w: Wall): void;
  sfx(name: string, x: number, rate: number, volume: number): void;
}

export class SnowForts {
  private seq = 0;
  private covered = new Set<Fighter>();

  constructor(private readonly host: FortHost) {}

  reset(): void {
    for (const f of this.covered) f.snowCover = null;
    this.covered.clear();
  }

  build(owner: Owner, x: number, y: number, ang: number, size: number, id = ++this.seq): Wall {
    const list = this.host.walls(owner);
    if (list.length >= WALL_CAP) this.host.crumbled(owner, list.shift()!);
    const w: Wall = { id, x, y, ang, len: wallLen(size), hp: wallHp(size), maxHp: wallHp(size), born: this.host.now, hurtAt: -9999, seed: Math.random() * 10, stood: new Map() };
    list.push(w);
    this.host.sfx('stone-rise', x, 1.3, 0.6);
    return w;
  }

  mend(w: Wall): void { w.hp = Math.min(w.maxHp, w.hp + WALL_MEND); this.host.sfx('land', w.x, 1.2, 0.5); }

  /** A point in the wall's own frame: `u` along it, `v` across. */
  private local(w: Wall, x: number, y: number): { u: number; v: number } {
    const dx = x - w.x, dy = y - w.y, c = Math.cos(w.ang), s = Math.sin(w.ang);
    return { u: c * dx + s * dy, v: -s * dx + c * dy };
  }

  /** How far a point is from the wall. */
  away(w: Wall, x: number, y: number): number {
    const p = this.local(w, x, y);
    return Math.hypot(Math.max(0, Math.abs(p.u) - w.len / 2), Math.max(0, Math.abs(p.v) - WALL_THICK / 2));
  }

  /** Does the line from a to b pass through it? */
  crosses(w: Wall, ax: number, ay: number, bx: number, by: number, pad = 0): boolean {
    const a = this.local(w, ax, ay), b = this.local(w, bx, by), hu = w.len / 2 + pad, hv = WALL_THICK / 2 + pad;
    return Phaser.Geom.Intersects.LineToRectangle(new Phaser.Geom.Line(a.u, a.v, b.u, b.v), new Phaser.Geom.Rectangle(-hu, -hv, hu * 2, hv * 2));
  }

  update(dt: number): void {
    const { host } = this;
    for (const owner of ['player', 'npc'] as Owner[]) {
      const list = host.walls(owner), f = host.fighter(owner);
      const cover = list.length > 0 && f?.active && (owner === 'player' || !host.allied);
      if (cover && !this.covered.has(f)) { f.snowCover = (n, o) => this.takes(owner, f, n, o); this.covered.add(f); }
      else if (!cover && this.covered.delete(f)) f.snowCover = null;
      for (const w of [...list]) if (this.repel(owner, w)) this.lose(owner, w, WALL_LEAN * dt, true);
    }
    if (!host.walls('player').length && !host.walls('npc').length) return;
    for (const obj of [...(host.projectiles?.getChildren?.() ?? [])]) this.blocksProjectile(obj as Projectile);
  }

  /** Keep enemies off it. Returns whether one is leaning on it. */
  private repel(owner: Owner, w: Wall): boolean {
    const nx = -Math.sin(w.ang), ny = Math.cos(w.ang), b = this.host.bounds;
    let leaning = false;
    for (const e of this.host.foesOf(owner)) {
      if (e instanceof TroopBody) continue;
      const r = (e.body as Body | null)?.halfWidth || 20, p = this.local(w, e.x, e.y), half = WALL_THICK / 2 + r;
      if (this.away(w, e.x, e.y) < r + 4) leaning = true;
      // Another machine moves this one.
      if (e.netGhost) continue;
      const was = w.stood.get(e);
      let side = was && Math.hypot(e.x - was.x, e.y - was.y) <= TELEPORT_STEP ? was.side : p.v >= 0 ? 1 : -1;
      if (Math.abs(p.u) > w.len / 2 + r * 0.6) side = p.v >= 0 ? 1 : -1;
      else if (p.v * side < half) {
        const push = side * half - p.v;
        e.setPosition(Phaser.Math.Clamp(e.x + nx * push, b.x + r, b.right - r), Phaser.Math.Clamp(e.y + ny * push, b.y + r, b.bottom - r));
        const vel = (e.body as Body | null)?.velocity;
        if (vel) { const into = (vel.x * nx + vel.y * ny) * side; if (into < 0) { vel.x -= nx * into * side; vel.y -= ny * into * side; } }
      }
      w.stood.set(e, { side, x: e.x, y: e.y });
    }
    return leaning;
  }

  /** The shot's path this step, at its own size. Runs in the overlap too, so it beats the hit. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    const guards: Owner[] = p.isFromPlayer ? (this.host.allied ? [] : ['npc']) : this.host.allied ? ['player', 'npc'] : ['player'];
    for (const owner of guards) for (const w of this.host.walls(owner)) {
      const body = p.body as Body | null, r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
      if (!this.crosses(w, p.x - (body?.deltaX() ?? 0), p.y - (body?.deltaY() ?? 0), p.x, p.y, r)) continue;
      this.hurt(owner, w, p.damage);
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    return false;
  }

  blast(x: number, y: number, r: number, attacker: Owner, damage: number): void {
    if (attacker === 'player' && this.host.allied) return;
    const guards: Owner[] = attacker === 'player' ? ['npc'] : this.host.allied ? ['player', 'npc'] : ['player'];
    for (const owner of guards) for (const w of [...this.host.walls(owner)]) if (this.away(w, x, y) <= r) this.hurt(owner, w, damage);
  }

  /** A hit about to land on the owner: true when a wall stands between them and where it came from. */
  private takes(owner: Owner, f: Fighter, amount: number, opts?: DamageOpts): boolean {
    const src = opts?.source as { x?: number; y?: number } | undefined;
    const x = opts?.sourceX ?? src?.x, y = opts?.sourceY ?? src?.y;
    if (typeof x !== 'number' || typeof y !== 'number') return false;
    const w = this.host.walls(owner).find((q) => this.crosses(q, x, y, f.x, f.y));
    if (!w) return false;
    this.hurt(owner, w, amount);
    return true;
  }

  private hurt(owner: Owner, w: Wall, amount: number): void {
    w.hurtAt = this.host.now;
    this.host.sfx('hit-light', w.x, 0.7, 0.4);
    if (!(amount > 0)) return;
    if (owner === 'player' && this.host.online && !this.host.allied) return; // the other machine says
    if (owner === 'npc' && this.host.online) {
      w.hp = Math.max(1, w.hp - amount);
      this.host.send(`snow-wh:${w.id}:${Math.round(amount)}:${this.seq++}`);
      return;
    }
    this.lose(owner, w, amount);
  }

  private lose(owner: Owner, w: Wall, amount: number, quiet = false): void {
    if (owner === 'npc' && this.host.online) return;
    w.hp -= amount;
    if (!quiet) w.hurtAt = this.host.now;
    if (w.hp <= 0) { this.fall(owner, w); if (owner === 'player') this.host.send(`snow-wx:${w.id}`); }
  }

  private fall(owner: Owner, w: Wall): void {
    const list = this.host.walls(owner), i = list.indexOf(w);
    if (i < 0) return;
    list.splice(i, 1);
    this.host.crumbled(owner, w);
  }

  /** The other machine: a wall of ours took a hit. */
  told(id: number, amount: number): void { const w = this.host.walls('player').find((q) => q.id === id); if (w) this.lose('player', w, amount); }
  /** The other machine: one of theirs fell. */
  fell(id: number): void { const w = this.host.walls('npc').find((q) => q.id === id); if (w) this.fall('npc', w); }
}
