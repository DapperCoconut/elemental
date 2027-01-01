import Phaser from 'phaser';
import type { DamageOpts, Fighter } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';
import type { Owner } from './KitModule';
import type { WoodColorFn, WoodFx } from './GluttonyVisuals';
import { rootWall } from './WoodUpgradeVisuals';

/**
 * Root Protect (Wood's mastery ability): a long wall of roots held up in front of the ent.
 *
 * It is a thing in the way, three times over: shots that cross it stop in it, enemies cannot walk or dash
 * through it, and a hit whose line from its source to its victim crosses it lands on the wall. A blast that
 * touches it is taken by it whole, once, and hurts nobody it was guarding.
 *
 * Online the machine of whoever attacks decides, as with every hit: it charges its copy and reports the damage
 * (`wdx-sd`); the owner's machine keeps the real health and sends the wall's state (`wdx-sh`).
 */

type Body = Phaser.Physics.Arcade.Body;
type Pt = { x: number; y: number };

export const WALL_HP = 100;
export const WALL_COOLDOWN_MS = 12000;
const WALL_LEN = 150;
const WALL_THICK = 18;
const WALL_DIST = 40;
/** Radians a second: the wall swings after the cursor, it does not snap to it. */
const WALL_TURN = 6.5;
const WALL_RISE_MS = 130;
const SNAP_MS = 80;
/** A body that jumps further than this in a frame has teleported, not walked into the wall. */
const TELEPORT_STEP = 90;

export interface WallHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly bounds: Phaser.Geom.Rectangle;
  readonly online: boolean;
  /** Another machine is on the other end of a one-on-one bout. */
  readonly duelOnline: boolean;
  /** The npc side is a friend (co-op). */
  readonly allied: boolean;
  fighter(owner: Owner): Fighter;
  foesOf(owner: Owner): Fighter[];
  broadcast(id: string): void;
  /** An angle as the other machine sees it. */
  mirrorAng(a: number): number;
  fx(owner: Owner): WoodFx;
  col(owner: Owner): WoodColorFn;
  sfx(name: string, x: number, rate: number, volume: number): void;
}

interface Wall {
  up: boolean; upAt: number; ang: number; hp: number; brokenUntil: number; hurtAt: number; snapAt: number; sentUp: boolean;
  /** Which side of the wall each enemy is on (+1 outside), and where it stood. */
  sides: Map<Fighter, { side: number; x: number; y: number }>;
  blasts: { x: number; y: number; r: number; at: number }[];
}
const makeWall = (): Wall => ({ up: false, upAt: 0, ang: 0, hp: WALL_HP, brokenUntil: 0, hurtAt: -9999, snapAt: 0, sentUp: false, sides: new Map(), blasts: [] });

export class WoodWall {
  private walls: Record<Owner, Wall> = { player: makeWall(), npc: makeWall() };
  private seq = 0;

  constructor(private readonly host: WallHost) {}

  reset(): void { this.walls = { player: makeWall(), npc: makeWall() }; }

  isUp(owner: Owner): boolean { return this.walls[owner].up; }
  health(owner: Owner): number { return this.walls[owner].hp; }
  canRaise(owner: Owner): boolean { const w = this.walls[owner]; return w.hp > 0 && this.host.now >= w.brokenUntil; }

  /** The card: what the wall has left, or how far back it has grown. */
  ratio(owner: Owner): number {
    const w = this.walls[owner];
    if (this.host.now < w.brokenUntil) return 1 - (w.brokenUntil - this.host.now) / WALL_COOLDOWN_MS;
    return w.hp / WALL_HP;
  }

  centre(owner: Owner): Pt {
    const f = this.host.fighter(owner), a = this.walls[owner].ang;
    return { x: f.x + Math.cos(a) * WALL_DIST, y: f.y + Math.sin(a) * WALL_DIST };
  }

  /** Every frame for a side this machine runs: `want` is the key held. */
  hold(owner: Owner, want: boolean, aim: number, dt: number): void {
    const w = this.walls[owner];
    if (w.brokenUntil && this.host.now >= w.brokenUntil) { w.brokenUntil = 0; w.hp = WALL_HP; }
    const on = want && this.canRaise(owner);
    if (on && !w.up) this.raise(owner, aim);
    else if (!on && w.up) this.lower(owner);
    if (w.up) w.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(aim - w.ang), -WALL_TURN * dt, WALL_TURN * dt);
    if (owner === 'player' && this.host.online && (w.up !== w.sentUp || (w.up && this.host.now >= w.snapAt))) this.send();
  }

  private raise(owner: Owner, ang: number): void {
    const w = this.walls[owner];
    w.up = true; w.upAt = this.host.now; w.ang = ang; w.sides.clear();
    const c = this.centre(owner);
    this.host.fx(owner).splinters(c.x, c.y + 6, 10, 40, 380, 5);
    this.host.sfx('vine-grow', c.x, 0.7, 0.6);
  }

  private lower(owner: Owner): void {
    const w = this.walls[owner], c = this.centre(owner);
    w.up = false; w.sides.clear();
    this.host.fx(owner).leaves(c.x, c.y, 5, 40, 500, 5);
  }

  /** After everything has moved: keep enemies off it and stop shots in it. */
  update(): void {
    for (const owner of ['player', 'npc'] as Owner[]) {
      const w = this.walls[owner];
      w.blasts = w.blasts.filter((b) => this.host.now - b.at < 40);
      if (!w.up) continue;
      this.repel(owner);
    }
    if (!this.walls.player.up && !this.walls.npc.up) return;
    for (const obj of [...(this.host.projectiles?.getChildren?.() ?? [])]) this.blocksProjectile(obj as Projectile);
  }

  /** A point in the wall's own frame: `u` along it, `v` out from it. */
  private local(owner: Owner, x: number, y: number): { u: number; v: number } {
    const c = this.centre(owner), a = this.walls[owner].ang, dx = x - c.x, dy = y - c.y;
    return { u: -Math.sin(a) * dx + Math.cos(a) * dy, v: Math.cos(a) * dx + Math.sin(a) * dy };
  }

  /** Does the line from a to b pass through the wall? */
  crosses(owner: Owner, ax: number, ay: number, bx: number, by: number, pad = 0): boolean {
    if (!this.walls[owner].up) return false;
    const a = this.local(owner, ax, ay), b = this.local(owner, bx, by), hu = WALL_LEN / 2 + pad, hv = WALL_THICK / 2 + pad;
    return Phaser.Geom.Intersects.LineToRectangle(new Phaser.Geom.Line(a.u, a.v, b.u, b.v), new Phaser.Geom.Rectangle(-hu, -hv, hu * 2, hv * 2));
  }

  /** How far a point is from the wall. */
  private away(owner: Owner, x: number, y: number): number {
    const p = this.local(owner, x, y);
    return Math.hypot(Math.max(0, Math.abs(p.u) - WALL_LEN / 2), Math.max(0, Math.abs(p.v) - WALL_THICK / 2));
  }

  private repel(owner: Owner): void {
    const w = this.walls[owner], a = w.ang, nx = Math.cos(a), ny = Math.sin(a), b = this.host.bounds;
    for (const e of this.host.foesOf(owner)) {
      if (e.netGhost || e instanceof TroopBody) continue;
      const r = (e.body as Body | null)?.radius || 20, p = this.local(owner, e.x, e.y), half = WALL_THICK / 2 + r;
      const was = w.sides.get(e);
      const jumped = was && Math.hypot(e.x - was.x, e.y - was.y) > TELEPORT_STEP;
      let side = was && !jumped ? was.side : p.v > -r ? 1 : -1;
      const beside = Math.abs(p.u) > WALL_LEN / 2 + r * 0.6;
      if (beside) side = p.v >= 0 ? 1 : -1;
      else if (p.v * side < half) {
        const push = side * half - p.v;
        e.setPosition(Phaser.Math.Clamp(e.x + nx * push, b.x + r, b.right - r), Phaser.Math.Clamp(e.y + ny * push, b.y + r, b.bottom - r));
        const vel = (e.body as Body | null)?.velocity;
        if (vel) { const into = (vel.x * nx + vel.y * ny) * side; if (into < 0) { vel.x -= nx * into * side; vel.y -= ny * into * side; } }
      }
      w.sides.set(e, { side, x: e.x, y: e.y });
    }
  }

  private guards(attackerIsPlayer: boolean): Owner[] {
    if (attackerIsPlayer) return this.host.allied ? [] : ['npc'];
    return this.host.allied ? ['player', 'npc'] : ['player'];
  }

  /** KitModule hook and the per-frame sweep: the path the shot moved this step, at its own size. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    for (const owner of this.guards(p.isFromPlayer)) {
      if (!this.walls[owner].up) continue;
      const body = p.body as Body | null, r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
      if (!this.crosses(owner, p.x - (body?.deltaX() ?? 0), p.y - (body?.deltaY() ?? 0), p.x, p.y, r)) continue;
      this.hurt(owner, p.damage, p.x, p.y);
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    return false;
  }

  /** A blast has gone off. If the wall is in it, the wall takes it. */
  blast(x: number, y: number, r: number, attacker: Owner, damage: number): void {
    for (const owner of this.guards(attacker === 'player')) {
      const w = this.walls[owner];
      if (!w.up || this.away(owner, x, y) > r || w.blasts.some((b) => b.x === x && b.y === y && b.r === r)) continue;
      w.blasts.push({ x, y, r, at: this.host.now });
      this.hurt(owner, damage, x, y);
    }
  }

  /** A hit about to land on somebody this wall guards: true when the wall takes it instead. */
  takes(owner: Owner, victim: Fighter, amount: number, opts?: DamageOpts): boolean {
    const w = this.walls[owner];
    if (w.blasts.some((b) => this.host.now - b.at < 20 && Math.hypot(victim.x - b.x, victim.y - b.y) <= b.r + 40)) return true;
    if (!w.up) return false;
    let from: Pt | null = null;
    const s = opts?.source as Partial<Pt> | undefined;
    if (opts?.sourceX !== undefined && opts.sourceY !== undefined) from = { x: opts.sourceX, y: opts.sourceY };
    else if (s && typeof s.x === 'number' && typeof s.y === 'number') from = { x: s.x, y: s.y };
    else if (amount >= 4) {
      // It does not say where it came from: whoever is nearest threw it.
      let best = Infinity;
      for (const e of this.host.foesOf(owner)) {
        if (e instanceof TroopBody) continue;
        const d = Math.hypot(e.x - victim.x, e.y - victim.y);
        if (d < best) { best = d; from = { x: e.x, y: e.y }; }
      }
    }
    if (!from) return false;
    const between = this.crosses(owner, from.x, from.y, victim.x, victim.y);
    const caught = !!opts?.aoe && this.away(owner, from.x, from.y) < Math.hypot(victim.x - from.x, victim.y - from.y);
    if (!between && !caught) return false;
    const c = this.centre(owner);
    this.hurt(owner, amount, c.x, c.y);
    return true;
  }

  private hurt(owner: Owner, amount: number, x: number, y: number): void {
    const w = this.walls[owner];
    w.hurtAt = this.host.now;
    this.host.fx(owner).splinters(x, y, 5, 22, 320, 9);
    this.host.sfx('hit', x, 0.6, 0.4);
    if (!(amount > 0)) return;
    // Ours in an online bout loses only what the other machine says it took.
    if (owner === 'player' && this.host.duelOnline) return;
    if (owner === 'npc' && this.host.online) {
      w.hp = Math.max(1, w.hp - amount);
      this.host.broadcast(`wdx-sd:${Math.round(amount)}:${this.seq++}`);
      return;
    }
    this.lose(owner, amount);
  }

  /** Broken outright (Blast Infuse). */
  destroy(owner: Owner): void { this.lose(owner, WALL_HP); }

  private lose(owner: Owner, amount: number): void {
    const w = this.walls[owner];
    if (w.hp <= 0) return;
    w.hp = Math.max(0, w.hp - amount);
    if (w.hp > 0) return;
    w.brokenUntil = this.host.now + WALL_COOLDOWN_MS;
    this.shatter(owner);
    if (owner === 'player' && this.host.online) this.send();
  }

  private shatter(owner: Owner): void {
    const w = this.walls[owner], c = this.centre(owner);
    if (w.up) for (const k of [-0.4, 0, 0.4]) {
      const x = c.x - Math.sin(w.ang) * WALL_LEN * k, y = c.y + Math.cos(w.ang) * WALL_LEN * k;
      this.host.fx(owner).splinters(x, y, 12, 58, 620, 9);
      this.host.fx(owner).leaves(x, y, 5, 44, 900, 9);
    }
    w.up = false; w.sides.clear();
    this.host.sfx('shield-break', c.x, 0.7, 0.8);
  }

  // ── Online ─────────────────────────────────────────────────────────────

  private send(): void {
    const w = this.walls.player;
    w.snapAt = this.host.now + SNAP_MS;
    w.sentUp = w.up;
    this.host.broadcast(`wdx-sh:${w.up ? 1 : 0}:${Math.round(this.host.mirrorAng(w.ang) * 100)}:${Math.round(w.hp)}:${this.seq++}`);
  }

  applyState(up: boolean, ang: number, hp: number): void {
    const w = this.walls.npc;
    if (hp <= 0 && w.hp > 0 && w.up) { w.hp = 0; this.shatter('npc'); return; }
    if (up && !w.up) this.raise('npc', ang);
    else if (!up && w.up) this.lower('npc');
    w.hp = hp; w.ang = ang;
  }

  applyDamage(amount: number): void {
    this.walls.player.hurtAt = this.host.now;
    this.lose('player', amount);
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  paint(g: Phaser.GameObjects.Graphics, t: number): void {
    for (const owner of ['player', 'npc'] as Owner[]) {
      const w = this.walls[owner];
      if (!w.up) continue;
      const c = this.centre(owner);
      rootWall(g, this.host.col(owner), c.x, c.y, w.ang, WALL_LEN, WALL_THICK, Math.min(1, (this.host.now - w.upAt) / WALL_RISE_MS),
        w.hp / WALL_HP, Math.max(0, 1 - (this.host.now - w.hurtAt) / 180), t);
    }
  }
}
