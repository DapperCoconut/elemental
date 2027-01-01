import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { BaseAvatar, TAU } from './ElementVisuals';
import type { Owner } from './KitModule';
import { SLAB_DEEP, SND, SandFx, dropOf } from './SandVisuals';
import { Box, Course, Slab, Wall } from './SandCourse';

/**
 * Sand's feet: height, jumps, dashes, walls, landings and falls, for both sides, and the bot that plays them.
 *
 * Height is a sim of its own (`z`, `vz`) beside the body's x and y. Only the picture goes up: hits, aim and landings
 * all use the ground point. What keeps it from being fiddly: a press just before landing is kept, a press just after
 * walking off still jumps, a slab catches you a little past its lip, a dash holds your height and never drops you,
 * and letting go of Space early makes a short hop.
 */

export const GRAVITY = 900, JUMP_V = 384, FALL_GRAVITY = 1260;
const TAP_GRAVITY = 1800, TAP_MIN_MS = 90;
const JUMP_BUFFER_MS = 130, COYOTE_MS = 110, LAND_LIP = 12;
/** A foot this far past a slab's lip still counts. */
const EDGE = 11;
export const DASH_MS = 150, DASH_SPEED = 620, DASH_SAFE_MS = 210;
/** From the floor a dash only comes back this long after the last, or Space twice would be a dodge with no cooldown. */
const FLOOR_REFILL_MS = 900;
const CARRY_MS = 190;
export const GRIP_MS = 1400;
const WALL_LOCK_MS = 450, WALL_REACH = 30;
const HOP_LIFT = 0.55, HOP_LIFT_MAX = 64;
const SAND_HOLDS_MS = 950, SAND_BACK_MS = 2600;
const LIFT_MS = 520, LIFT_REACH = 30;
const HAZARD_DMG = 6, HAZARD_GATE_MS = 800;
const BOTH: Owner[] = ['player', 'npc'];

export interface Mover {
  z: number; vz: number;
  refZ: number; lift: number;
  standing: Slab | null;
  wall: Wall | null; grabAt: number; wallLock: Wall | null; wallLockUntil: number;
  coyoteUntil: number; coyoteZ: number; bufferUntil: number; tapFrom: number;
  dashes: number; dashAt: number; dashUntil: number; safeUntil: number; dx: number; dy: number; ghostAt: number;
  /** The last high place stood on, and how high it was: what a fall is measured from. */
  from: Slab | null; fromZ: number;
  /** The ground went out from under them on its own: this landing is free. */
  mercy: boolean;
  carry: { x: number; y: number; z: number; to: Slab; at: number; ms: number } | null;
  hazardAt: number; landedAt: number;
  /** Online: where the other machine says they are. */
  netZ: number; netSurf: number;
  pilot: { to: number; wall: Wall | null; hopAt: number; ox: number; oy: number };
}

const makeMover = (): Mover => ({
  z: 0, vz: 0, refZ: 0, lift: 0, standing: null, wall: null, grabAt: 0, wallLock: null, wallLockUntil: 0, coyoteUntil: 0, coyoteZ: 0, bufferUntil: 0, tapFrom: 0,
  dashes: 1, dashAt: -1e9, dashUntil: 0, safeUntil: 0, dx: 0, dy: 0, ghostAt: 0, from: null, fromZ: 0, mercy: false, carry: null, hazardAt: 0, landedAt: 0,
  netZ: 0, netSurf: 0, pilot: { to: -1, wall: null, hopAt: 0, ox: 0, oy: 0 },
});

export interface ParkourHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly bounds: Box;
  readonly npcLevel: number;
  fighter(o: Owner): Fighter;
  live(o: Owner): boolean;
  simulates(o: Owner): boolean;
  fx(o: Owner): SandFx;
  sfx(o: Owner, name: string, rate?: number, volume?: number): void;
  spaceHeld(): boolean;
  /** WASD as a direction, {0,0} when nothing is held. */
  keys(): { x: number; y: number };
  dashesMax(o: Owner): number;
  jumpMult(o: Owner): number;
  fallMult(o: Owner): number;
  white(o: Owner): boolean;
  /** Winged Boots: true when they caught this fall. */
  caught(o: Owner): boolean;
  jumped(o: Owner): void;
  dashed(o: Owner, ang: number): void;
  landed(o: Owner, slab: Slab | null, course: Course | null, hard: boolean): void;
  spent(o: Owner, c: Course, i: number, ms: number): void;
}

export class SandParkour {
  m: Record<Owner, Mover> = { player: makeMover(), npc: makeMover() };
  courses: Record<Owner, Course[]> = { player: [], npc: [] };

  constructor(private h: ParkourHost) {}

  reset(): void {
    for (const o of BOTH) { this.endSafe(o); this.m[o] = makeMover(); this.courses[o] = []; this.applyLift(o, 0); }
  }

  // ── Reads ───────────────────────────────────────────────────────────────

  grounded(o: Owner): boolean { const m = this.m[o]; return !!m.standing || (m.z <= 1 && m.vz === 0 && !m.wall && !m.carry); }
  airborne(o: Owner): boolean { const m = this.m[o]; return !this.grounded(o) && !m.wall && !m.carry; }
  dashing(o: Owner): boolean { return this.h.now < this.m[o].dashUntil; }
  onTop(o: Owner): { course: Course; i: number } | null {
    const s = this.m[o].standing;
    for (const course of this.courses[o]) { const i = s ? course.slabs.indexOf(s) : -1; if (i >= 0) return { course, i }; }
    return null;
  }
  solid(s: Slab): boolean { return s.goneUntil <= this.h.now && this.h.now >= s.bornAt + 160; }
  private on(s: Slab, x: number, y: number, pad = EDGE): boolean { return Math.abs(x - s.x) <= s.r + pad && Math.abs(y - s.y) <= s.r * SLAB_DEEP + pad; }

  /** The highest slab under a point that is no higher than `maxZ`. */
  under(o: Owner, x: number, y: number, maxZ: number): Slab | null {
    let best: Slab | null = null;
    for (const c of this.courses[o]) for (const s of c.slabs) if (s.z <= maxZ && (!best || s.z > best.z) && this.solid(s) && this.on(s, x, y)) best = s;
    return best;
  }
  private surfZ(o: Owner): number {
    if (!this.h.simulates(o)) return this.m[o].netSurf;
    const f = this.h.fighter(o); return this.under(o, f.x, f.y, this.m[o].z + LAND_LIP)?.z ?? 0;
  }
  /** Where a slab's column meets the floor. */
  foot(s: Slab): { x: number; y: number } { return { x: s.x, y: Math.min(this.h.bounds.bottom - 24, s.y + dropOf(s.z)) }; }
  /** How far below the drawn feet the surface under them is. */
  drop(o: Owner): number { const m = this.m[o], lo = this.surfZ(o); return m.lift + Math.max(0, dropOf(Math.max(lo, Math.min(m.z, m.refZ))) - dropOf(lo)); }
  surface(o: Owner): number { return this.surfZ(o); }

  // ── Space ───────────────────────────────────────────────────────────────

  /** One press. On your feet or a wall it jumps, in the air it dashes. */
  press(o: Owner, dir: { x: number; y: number }, aim: number): void {
    const m = this.m[o], now = this.h.now;
    if (m.carry) return;
    if (m.wall) { this.wallJump(o, dir); return; }
    if (this.grounded(o) || now < m.coyoteUntil) { this.jump(o); return; }
    // About to touch down: they mean to jump again, not to throw the dash away.
    const gap = m.z - this.surfZ(o);
    if (m.vz < 0 && !this.dashing(o) && gap / -m.vz < 0.085) { m.bufferUntil = now + JUMP_BUFFER_MS; return; }
    if (m.dashes > 0 && !this.dashing(o)) this.dash(o, dir.x || dir.y ? Math.atan2(dir.y, dir.x) : aim);
    else m.bufferUntil = now + JUMP_BUFFER_MS;
  }

  jump(o: Owner, v = JUMP_V * this.h.jumpMult(o)): void {
    const m = this.m[o];
    if (!this.grounded(o)) m.z = Math.max(m.z, m.coyoteZ);
    this.leave(o);
    m.vz = v; m.coyoteUntil = 0; m.bufferUntil = 0; m.tapFrom = this.h.now;
    const f = this.h.fighter(o);
    this.h.fx(o).puff(f.x, f.y + 12, 8, 12, 300); this.h.sfx(o, 'jump', 1.15, 0.5);
    this.h.jumped(o);
  }

  /** Thrown upward by something other than legs: no short hop, and the dashes come back. */
  launch(o: Owner, v: number): void {
    const m = this.m[o];
    if (m.carry) return;
    this.letGo(o); this.leave(o); m.vz = Math.max(m.vz, v); m.tapFrom = 0; m.dashUntil = 0; m.dashes = this.h.dashesMax(o);
  }

  dash(o: Owner, ang: number): void {
    const m = this.m[o], now = this.h.now, f = this.h.fighter(o);
    m.dashes--; m.dashAt = now; m.dashUntil = now + DASH_MS; m.safeUntil = now + DASH_SAFE_MS; m.dx = Math.cos(ang); m.dy = Math.sin(ang); m.vz = 0; m.ghostAt = 0; m.tapFrom = 0;
    f.isInvincible = true;
    this.h.fx(o).dash(f.x, f.y - m.lift, ang, this.h.white(o)); this.h.sfx(o, 'dash', 1.25, 0.6);
    this.h.dashed(o, ang);
  }

  private wallJump(o: Owner, dir: { x: number; y: number }): void {
    const m = this.m[o], w = m.wall as Wall;
    this.letGo(o);
    m.vz = JUMP_V * this.h.jumpMult(o); m.tapFrom = this.h.now;
    // Off the wall the way they are leaning, or straight away from it.
    const f = this.h.fighter(o), n = { x: -Math.sin(w.ang), y: Math.cos(w.ang) }, side = (f.x - w.x) * n.x + (f.y - w.y) * n.y >= 0 ? 1 : -1;
    const a = dir.x || dir.y ? Math.atan2(dir.y, dir.x) : Math.atan2(n.y * side, n.x * side);
    m.dx = Math.cos(a) * 0.5; m.dy = Math.sin(a) * 0.5; m.dashUntil = 0; m.dashAt = this.h.now - DASH_MS;
    this.h.fx(o).puff(f.x, f.y, 12, 16, 320); this.h.sfx(o, 'jump', 1.3, 0.55);
    this.h.jumped(o);
  }

  private letGo(o: Owner): void { const m = this.m[o]; if (!m.wall) return; m.wallLock = m.wall; m.wallLockUntil = this.h.now + WALL_LOCK_MS; m.wall = null; }
  private leave(o: Owner): void { const m = this.m[o]; if (m.standing) { m.from = m.standing; m.fromZ = Math.max(m.fromZ, m.standing.z); m.standing = null; } }
  private endSafe(o: Owner): void { const m = this.m[o]; if (m.safeUntil) { m.safeUntil = 0; const f = this.h.fighter(o); if (f) f.isInvincible = false; } }

  /** Ride a pillar of sand (or the boots) to a slab. */
  ride(o: Owner, to: Slab, ms = LIFT_MS): void {
    const m = this.m[o], f = this.h.fighter(o);
    this.letGo(o); m.standing = null; m.dashUntil = 0; m.vz = 0;
    m.carry = { x: f.x, y: f.y, z: m.z, to, at: this.h.now, ms };
  }

  // ── Velocity ────────────────────────────────────────────────────────────

  /** The player's velocity while a dash, a wall or a lift has them, or null to walk. */
  velocity(speed: number): { vx: number; vy: number } | null {
    const m = this.m.player, now = this.h.now;
    if (!this.h.live('player')) return null;
    if (m.wall || m.carry) return { vx: 0, vy: 0 };
    if (now < m.dashUntil) return { vx: m.dx * DASH_SPEED, vy: m.dy * DASH_SPEED };
    // What is left of a dash runs on into the walk instead of stopping dead.
    const k = 1 - (now - m.dashAt - DASH_MS) / CARRY_MS;
    if (k <= 0 || k > 1 || this.grounded('player')) return null;
    const d = this.h.keys(); return { vx: d.x * speed + m.dx * 300 * k, vy: d.y * speed + m.dy * 300 * k };
  }

  // ── Every frame ─────────────────────────────────────────────────────────

  update(dt: number): void {
    const t = this.h.now / 1000;
    for (const o of BOTH) for (const c of this.courses[o]) for (const s of c.slabs) {
      if (!s.dx && !s.dy) continue;
      const k = Math.sin(t * 1.35 + s.phase), nx = s.x0 + s.dx * k, ny = s.y0 + s.dy * k;
      if (this.m[o].standing === s && this.h.simulates(o)) { const f = this.h.fighter(o); f.setPosition(f.x + nx - s.x, f.y + ny - s.y); }
      s.x = nx; s.y = ny;
    }
    for (const o of BOTH) this.step(o, dt);
  }

  private step(o: Owner, dt: number): void {
    const m = this.m[o], f = this.h.fighter(o), now = this.h.now;
    if (!this.h.live(o)) { if (m.z || m.lift || m.wall || m.carry || m.safeUntil) { this.endSafe(o); this.m[o] = makeMover(); this.applyLift(o, 0); } return; }
    if (!this.h.simulates(o)) { m.z += (m.netZ - m.z) * Math.min(1, dt * 16); this.updateLift(o, dt); return; }
    if (m.safeUntil && now >= m.safeUntil) this.endSafe(o);
    m.dashes = Math.min(m.dashes, this.h.dashesMax(o));

    if (m.carry) {
      const c = m.carry, k = Math.min(1, (now - c.at) / c.ms), e = k * k * (3 - 2 * k);
      f.setPosition(c.x + (c.to.x - c.x) * e, c.y + (c.to.y - c.y) * e); m.z = c.z + (c.to.z - c.z) * (1 - (1 - k) ** 2);
      this.stopBody(f);
      if (k >= 1 || !this.solid(c.to)) { m.carry = null; m.fromZ = 0; if (this.solid(c.to)) this.land(o, c.to); else { m.vz = 0; m.mercy = true; } }
      this.updateLift(o, dt); return;
    }
    if (m.wall) { this.hang(o, dt); this.updateLift(o, dt); return; }

    const prev = m.z;
    // Taken out from under them (Blast Infuse, a purge): they drop, unhurt.
    if (m.standing && !this.onTop(o)) { this.leave(o); m.vz = 0; m.mercy = true; }
    if (m.standing) {
      const s = m.standing;
      if (!this.solid(s) || !this.on(s, f.x, f.y)) {
        // A slab that gave way is their own doing; walking off still leaves a moment to jump.
        this.leave(o); m.vz = 0; m.coyoteUntil = now + COYOTE_MS; m.coyoteZ = s.z;
      } else {
        m.z = s.z;
        if (s.kind === 'sand' && s.stoodAt && now - s.stoodAt > SAND_HOLDS_MS) {
          const c = this.courses[o].find((q) => q.slabs.includes(s)) as Course;
          s.goneUntil = now + SAND_BACK_MS; s.stoodAt = 0; this.h.spent(o, c, c.slabs.indexOf(s), SAND_BACK_MS);
        }
      }
    } else if (now < m.dashUntil) {
      if (now >= m.ghostAt) { m.ghostAt = now + 28; this.h.fx(o).ghost(f.x, f.y - m.lift, 20, this.h.white(o)); }
    } else if (m.z > 0 || m.vz !== 0) {
      const short = o === 'player' && m.vz > 0 && m.tapFrom > 0 && now - m.tapFrom > TAP_MIN_MS && !this.h.spaceHeld();
      m.vz -= (m.vz > 0 ? (short ? TAP_GRAVITY : GRAVITY) : FALL_GRAVITY) * dt; m.z += m.vz * dt;
      if (m.vz <= 0) {
        const s = this.under(o, f.x, f.y, prev + LAND_LIP);
        if (s && m.z <= s.z) this.land(o, s);
        else if (m.z <= 0) this.land(o, null);
      }
    }
    if (!this.grounded(o)) this.tryGrab(o);
    else {
      if (m.standing) m.dashes = this.h.dashesMax(o);
      else if (m.dashes < this.h.dashesMax(o) && now - m.dashAt > FLOOR_REFILL_MS) m.dashes = this.h.dashesMax(o);
      if (now < m.bufferUntil) { this.jump(o); if (o === 'player' && !this.h.spaceHeld()) m.tapFrom = 0; }
      else if (!m.standing) this.tryLift(o);
    }
    if (m.standing) this.hazards(o, m.standing);
    this.updateLift(o, dt);
  }

  private stopBody(f: Fighter): void { (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0); }

  private tryGrab(o: Owner): void {
    const m = this.m[o], f = this.h.fighter(o), now = this.h.now;
    for (const c of this.courses[o]) for (const w of c.walls) {
      if (now < w.bornAt + 200 || (w === m.wallLock && now < m.wallLockUntil) || m.z < w.grip - 48 || m.z > w.top) continue;
      const ca = Math.cos(w.ang), sa = Math.sin(w.ang), u = (f.x - w.x) * ca + (f.y - w.y) * sa, v = -(f.x - w.x) * sa + (f.y - w.y) * ca;
      if (Math.abs(u) > w.half + 8 || Math.abs(v) > WALL_REACH) continue;
      m.wall = w; m.grabAt = now; m.vz = 0; m.dashUntil = 0; m.dashAt = -1e9; m.dashes = this.h.dashesMax(o); m.fromZ = Math.max(m.fromZ, w.grip);
      this.h.fx(o).puff(f.x, f.y, 10, 12, 300); this.h.sfx(o, 'sand', 1.2, 0.6);
      return;
    }
  }

  private hang(o: Owner, dt: number): void {
    const m = this.m[o], w = m.wall as Wall, f = this.h.fighter(o), now = this.h.now, held = now - m.grabAt;
    if (!this.courses[o].some((c) => c.walls.includes(w))) { m.wall = null; m.vz = 0; m.mercy = true; return; }
    const slipping = held > GRIP_MS * 0.5;
    m.z += slipping ? -20 * dt : (w.grip - m.z) * Math.min(1, dt * 18);
    const ca = Math.cos(w.ang), sa = Math.sin(w.ang), u = Phaser.Math.Clamp((f.x - w.x) * ca + (f.y - w.y) * sa, -w.half, w.half), side = -(f.x - w.x) * sa + (f.y - w.y) * ca >= 0 ? 1 : -1;
    const k = Math.min(1, dt * 16); f.setPosition(f.x + (w.x + ca * u - sa * side * 17 - f.x) * k, f.y + (w.y + sa * u + ca * side * 17 - f.y) * k);
    this.stopBody(f);
    if (slipping && Math.random() < dt * 20) this.h.fx(o).puff(f.x, f.y + 6, 3, 6, 260);
    if (held > GRIP_MS) { this.letGo(o); m.vz = 0; }
  }

  private land(o: Owner, slab: Slab | null): void {
    const m = this.m[o], f = this.h.fighter(o), now = this.h.now, vz = m.vz;
    m.z = slab?.z ?? 0; m.vz = 0; m.standing = slab; m.tapFrom = 0; m.landedAt = now; m.pilot.hopAt = 0; m.coyoteUntil = 0;
    let course: Course | null = null;
    if (slab) {
      m.dashes = this.h.dashesMax(o); m.from = slab; m.fromZ = 0; m.mercy = false;
      if (!slab.stoodAt) slab.stoodAt = now;
      course = this.courses[o].find((c) => c.slabs.includes(slab)) ?? null;
      if (course) { const i = course.slabs.indexOf(slab); course.reached = Math.max(course.reached, i); if (slab.check) course.check = Math.max(course.check, i); }
    } else {
      const high = m.fromZ, free = m.mercy; m.fromZ = 0; m.mercy = false;
      if (high > 30 && !free) {
        if (m.from && this.solid(m.from) && this.h.caught(o)) { this.ride(o, m.from, 700); return; }
        // A dash right at the end breaks the fall.
        const broke = now - m.dashAt < 380 ? 0.5 : 1;
        this.hurtSelf(f, Math.min(25, 7 + high / 11) * broke * this.h.fallMult(o));
        this.h.fx(o).blast(f.x, f.y + 10, 30); this.h.scene.cameras.main.shake(90, 0.003);
      }
    }
    this.h.fx(o).puff(f.x, f.y + 13, slab ? 9 : 6, 14, 320); this.h.sfx(o, 'land', slab ? 1.2 : 0.85, 0.45);
    this.h.landed(o, slab, course, vz < -260);
  }

  /** Falls and traps hurt, but never finish anyone off. */
  private hurtSelf(f: Fighter, dmg: number): void { const d = Math.min(Math.round(dmg), Math.ceil(f.hp) - 1); if (d > 0) f.applySelfDamage(d); }

  /** The pillar of sand under the last checkpoint. */
  liftOf(o: Owner): { slab: Slab; x: number; y: number } | null {
    if (!this.grounded(o) || this.m[o].standing) return null;
    for (const c of this.courses[o]) { const s = c.slabs[c.check]; if (s && this.solid(s)) return { slab: s, ...this.foot(s) }; }
    return null;
  }
  private tryLift(o: Owner): void {
    const l = this.liftOf(o), f = this.h.fighter(o);
    if (l && this.h.now - this.m[o].landedAt > 350 && Math.hypot(f.x - l.x, f.y - l.y) < LIFT_REACH) { this.ride(o, l.slab); this.h.sfx(o, 'stone-rise', 1.5, 0.6); }
  }

  // ── Traps ───────────────────────────────────────────────────────────────

  spinAngle(s: Slab): number { return (this.h.now / 1000) * 1.7 * (s.seed % 2 < 1 ? 1 : -1) + s.seed; }
  /** `on` 0…1 while it burns, `warm` 0…1 as it winds up. */
  flame(s: Slab, ahead = 0): { on: number; warm: number } {
    const p = ((this.h.now + ahead) / 1000 + s.seed) % 2.8;
    return p < 1 ? { on: Math.min(1, p * 8, (1 - p) * 8), warm: 1 } : { on: 0, warm: Math.max(0, (p - 2.2) / 0.6) };
  }

  private hazards(o: Owner, s: Slab): void {
    const m = this.m[o], f = this.h.fighter(o), now = this.h.now;
    if (now < m.hazardAt || now < m.safeUntil || (s.kind !== 'spin' && s.kind !== 'flame')) return;
    let hit = false;
    if (s.kind === 'spin') { const a = this.spinAngle(s); hit = Math.abs(-(f.x - s.x) * Math.sin(a) + (f.y - s.y) * Math.cos(a)) < 8 && Math.hypot(f.x - s.x, f.y - s.y) > 9; } else hit = this.flame(s).on > 0.6 && Math.abs(f.y - s.y) < 13;
    if (!hit) return;
    m.hazardAt = now + HAZARD_GATE_MS;
    this.hurtSelf(f, HAZARD_DMG); this.h.fx(o).ping(f.x, f.y, 18, SND.laser);
  }

  // ── Courses ─────────────────────────────────────────────────────────────

  collapse(o: Owner, c: Course): void {
    const m = this.m[o], now = this.h.now;
    this.courses[o] = this.courses[o].filter((q) => q !== c);
    for (const s of c.slabs) if (s.goneUntil <= now) this.h.fx(o).collapse(s, c.gauntlet);
    // Nobody is hurt because a course ran out.
    if (this.h.simulates(o) && !this.grounded(o)) m.mercy = true;
    if (m.standing && c.slabs.includes(m.standing)) { m.standing = null; m.vz = 0; m.mercy = true; m.fromZ = 0; }
  }

  // ── The picture ─────────────────────────────────────────────────────────

  /**
   * How high the body is drawn: measured from where the jump began, easing to a taller slab once they are over it,
   * so touching down never snaps.
   */
  private updateLift(o: Owner, dt: number): void {
    const m = this.m[o], down = this.grounded(o) || !!m.wall || !!m.carry, want = down ? m.z : Math.max(m.refZ, this.surfZ(o));
    m.refZ += (want - m.refZ) * (1 - Math.exp(-dt * 1000 / (down ? 35 : 80))); m.refZ = Math.min(m.refZ, m.z);
    const lift = HOP_LIFT_MAX * (1 - Math.exp(-(m.z - m.refZ) * HOP_LIFT / HOP_LIFT_MAX));
    this.applyLift(o, lift < 0.3 ? 0 : lift);
  }

  private applyLift(o: Owner, px: number): void {
    const m = this.m[o], f = this.h.fighter(o) as Fighter | null;
    if (!f || (px === 0 && m.lift === 0 && f.drawnLift === 0)) return;
    m.lift = px; f.drawnLift = px;
    if (!BaseAvatar.rigLifts.has(this.rigLift)) { BaseAvatar.rigLifts.add(this.rigLift); this.h.scene.events.once('shutdown', () => BaseAvatar.rigLifts.delete(this.rigLift)); }
    const b = f.body as Phaser.Physics.Arcade.Body | null;
    if (!b) return;
    // The sprite goes up by its display origin, and the body is shifted back by as much.
    const off = px / Math.max(0.05, f.scaleY);
    f.setDisplayOrigin(f.width / 2, f.height / 2 + off); b.setOffset(b.offset.x, f.height / 2 - b.sourceHeight / 2 + off);
  }

  private readonly rigLift = (x: number, y: number): number => {
    for (const o of BOTH) { const f = this.h.fighter(o); if (this.m[o].lift > 0 && f && Math.abs(f.x - x) < 6 && Math.abs(f.y - y) < 6) return this.m[o].lift; }
    return 0;
  };

  // ── The bot's feet ──────────────────────────────────────────────────────

  private timeTo(z: number, vz: number, to: number): number {
    const up = Math.max(0, vz) / GRAVITY, top = z + (vz > 0 ? vz * vz / (2 * GRAVITY) : 0);
    return top <= to ? 0.05 : up + Math.sqrt(2 * (top - to) / FALL_GRAVITY);
  }

  /** Top of its course: nowhere further to hop. */
  botAtTop(o: Owner): boolean { const at = this.onTop(o); return !!at && at.i === at.course.slabs.length - 1; }

  /**
   * Hops a bot along its course, steering each jump by the time it has left in the air. Runs after the bot's own
   * footwork and overrides it; returns false when it has nowhere to climb. `fast`: how far past walking speed it may drift.
   */
  pilot(o: Owner, dwellMs: number, fast = 1.3): boolean {
    const m = this.m[o], f = this.h.fighter(o), body = f.body as Phaser.Physics.Arcade.Body | null, now = this.h.now, p = m.pilot;
    if (!body) return false;
    if (m.carry) return true;
    if (now < m.dashUntil) { body.setVelocity(m.dx * DASH_SPEED, m.dy * DASH_SPEED); return true; }
    const c = this.courses[o].find((q) => q.gauntlet) ?? this.courses[o][0];
    if (!c) return false;
    const go = (x: number, y: number, v: number): void => { const d = Math.hypot(x - f.x, y - f.y); if (d < 3) body.setVelocity(0, 0); else body.setVelocity((x - f.x) / d * v, (y - f.y) / d * v); };
    const speed = Math.max(150, f.speed);

    if (m.wall) {
      if (now - m.grabAt > 320) { const s = c.slabs[m.wall.to]; p.wall = null; if (s) this.wallJump(o, { x: s.x - f.x, y: s.y - f.y }); }
      return true;
    }
    if (this.grounded(o)) {
      const at = this.onTop(o), i = at && at.course === c ? at.i : -1;
      if (!p.hopAt) p.hopAt = now + (i < 0 ? 200 : m.standing?.kind === 'sand' ? Math.min(420, dwellMs) : dwellMs);
      if (i >= c.slabs.length - 1) { p.to = i; p.wall = null; const s = c.slabs[i]; go(s.x, s.y, Math.min(60, Math.hypot(s.x - f.x, s.y - f.y) * 4)); return true; }
      if (i < 0) {
        const lift = this.liftOf(o);
        if (lift) { go(lift.x, lift.y, speed); return true; }
      }
      const next = c.slabs[i + 1], d = Math.hypot(next.x - f.x, next.y - f.y), wall = c.walls.find((w) => w.to === i + 1) ?? null;
      if (i < 0 && d > 104) { go(next.x, next.y, speed); return true; }
      const wait = !this.solid(next) || (next.kind === 'flame' && this.flame(next, 700).on > 0 && m.standing?.kind !== 'sand');
      if (now < p.hopAt || wait) { const s = m.standing; if (s) go(s.x, s.y + (s.kind === 'flame' ? s.r * 0.72 : 0), 70); else body.setVelocity(0, 0); return true; }
      p.to = i + 1; p.wall = wall;
      // Now and then it misjudges one, less often the better it is.
      const miss = Math.random() < [0.15, 0.11, 0.07, 0.04, 0.02][Phaser.Math.Clamp(this.h.npcLevel, 0, 4)] ? 62 : 0, a = Math.random() * TAU;
      p.ox = Math.cos(a) * miss; p.oy = Math.sin(a) * miss + (next.kind === 'flame' ? next.r * 0.72 : 0);
      this.jump(o);
      return true;
    }
    const s = c.slabs[p.to];
    if (!s) return false;
    const w = p.wall, tx = w ? w.x : s.x + p.ox, ty = w ? w.y : s.y + p.oy, left = this.timeTo(m.z, m.vz, w ? w.grip - 40 : s.z), d = Math.hypot(tx - f.x, ty - f.y), need = d / Math.max(0.05, left);
    if (need > speed * fast && d > 60 && m.vz < 40 && m.dashes > 0) { this.dash(o, Math.atan2(ty - f.y, tx - f.x)); body.setVelocity(m.dx * DASH_SPEED, m.dy * DASH_SPEED); } else {
      const k = Phaser.Math.Clamp(1 - (now - m.dashAt - DASH_MS) / CARRY_MS, 0, 1);
      go(tx, ty, Math.min(need, speed * fast + 300 * k));
    }
    return true;
  }
}
