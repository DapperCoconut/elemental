import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { Projectile } from '../../combat/Projectile';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  BeamSeg, LaserAvatar, LaserColorFn,
  drawAimLine, drawBeam, drawEmitterShot, drawLaserField, drawMark, drawPhoton, drawRailgun, drawSplicerBeam,
  drawTripwire,
} from './LaserVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const LASER_ELEMENT_ID = 'laser';
export const LASER_ID = {
  refraction: 'laser-refraction',
  field: 'laser-field',
  tripwire: 'laser-tripwire',
  photon: 'laser-photon',
  splice: 'laser-splice',
};

// ── Reflection scaling (shared by every laser) ────────────────────────────────
/** Damage multiplier by reflections so far (walls, bounces inside a laser field and a tripwire crossing), capped at 4. */
const REFL_MULT = [1, 1.6, 2.3, 3.1, 4.0];
/** No beam is longer than this, however it bounces. */
const BEAM_MAX_LEN = 2600;
const MUZZLE = 18;

// ── Refraction (Click) ────────────────────────────────────────────────────────
const CLICK_DMG = 8;
const CLICK_WALLS = 3;
const CLICK_PAD = 5;
const CLICK_FX_MS = 320;

// ── Laser Field (E) ───────────────────────────────────────────────────────────
const FIELD_R = 85;
const FIELD_MS = 6000;
/** One field per caster: a new one replaces the old. */
const FIELD_MAX = 1;
const FIELD_TICK_MS = 500;
/** Per tick to each foe inside — a slight burn, not the point of the field. */
const FIELD_DMG = 2;
/** A laser that enters a field bounces round inside it this many times before it leaves. */
const FIELD_BOUNCES = 5;
/** A shot that crosses a field is chopped into this many pieces, the damage shared between them. */
const CHOP_PIECES = 6;
/** Total spread of the chopped pieces' fan, radians. */
const CHOP_FAN = 1.2;

// ── Tripwire (R) ──────────────────────────────────────────────────────────────
const TRIP_MS = 8000;
const TRIP_DMG = 6;
/** One body is tripped at most this often. */
const TRIP_REARM_MS = 1000;
const MARK_MS = 4000;
/** A marked body takes this much more from a reflected laser. */
const MARK_MULT = 1.25;

// ── Photon Step (F) ───────────────────────────────────────────────────────────
const PHOTON_DIST = 230;
const PHOTON_FX_MS = 380;

// ── Molecular Splicer (Q) ─────────────────────────────────────────────────────
const SPLICER_MS = 6000;
/** How fast the beam sweeps round, radians a second (about 43°/s). */
const SPLICER_TURN = 0.75;
const SPLICER_TICK_MS = 125;
/** Per tick to each body on the beam, × the reflection multiplier. */
const SPLICER_DMG = 4;
const SPLICER_PAD = 16;
/** Right-click can reverse the sweep at most this often. */
const SPLICER_SWAP_MS = 400;
/** The railgun's muzzle sits this far out from the body along the beam. */
const RAIL_LEN = 40;
const RAIL_LIFT = 6;

// Focuses
/** Trickshot: more walls, and one more reflection that counts. */
const TRICK_WALLS = 5;
const TRICK_MAX_LEN = 4200;
const TRICK_MULT = [0.5, ...REFL_MULT.slice(1), 5.0];
/** Lattice: a second field, and both of them burn. */
const LATTICE_FIELDS = 2;
const LATTICE_FIELD_DMG = 4;
const LATTICE_WALLS = 2;
/** Dragnet: the wire creeps after whoever is nearest, this many px a second. */
const DRAGNET_CRAWL = 70;
const DRAGNET_MARK_MULT = 1.6;
const DRAGNET_FIELD_MS = 3500;
const DRAGNET_CLICK_DMG = 6;

type LaserKind = 'click' | 'splicer';

interface Field {
  /** `r`: FIELD_R with the owner's splash radius on it, fixed when it is placed. */
  owner: Owner; x: number; y: number; r: number; born: number; until: number; seed: number; flashAt: number; tickAt: number;
}

interface Tripwire {
  ax: number; ay: number; bx: number; by: number;
  /** Where the emitter shot left from, for the flight streak. */
  fromX: number; fromY: number;
  born: number; until: number;
  rearm: Map<Fighter, number>;
  flashAt: number;
}

interface Hit { f: Fighter; refl: number; x: number; y: number }

interface Trace { segs: BeamSeg[]; hits: Hit[]; fields: Field[]; throughTrip: boolean }

interface Beam { segs: BeamSeg[]; born: number }
interface Blink { pts: { x: number; y: number }[]; born: number; seed: number }

interface Side {
  beams: Beam[];
  blinks: Blink[];
  trip: Tripwire | null;
  /** Molecular Splicer: the beam is up until this time (0 = off). */
  splicerUntil: number;
  splicerBorn: number;
  splicerAng: number;
  /** +1 clockwise (screen), -1 counter-clockwise. */
  splicerDir: number;
  splicerTickAt: number;
  splicerSwapAt: number;
  /** This frame's beam path, for drawing. */
  splicerSegs: BeamSeg[];
}

const makeSide = (): Side => ({
  beams: [], blinks: [], trip: null,
  splicerUntil: 0, splicerBorn: 0, splicerAng: 0, splicerDir: 1, splicerTickAt: 0, splicerSwapAt: 0, splicerSegs: [],
});

/**
 * Laser — a high-skill sniper. See `src/elements/laser.ts` for the keys.
 *
 * - **Reflection** (passive) — every laser hits harder for each reflection before it reaches a body:
 *   ×1 / 1.6 / 2.3 / 3.1 / 4.0. A wall bounce, a bounce inside a laser field and a pass through the
 *   owner's tripwire each count. Every laser pierces, hits a body at most once, and can hit its own caster once it has
 *   reflected at least once.
 * - **Refraction** — a hitscan laser, up to 3 wall bounces, with an aiming line for the owner.
 * - **Laser Field** — a circle of lasers at the cursor. Foes inside take a slight burn; any shot that
 *   crosses it is chopped into 6 pieces sharing its damage; a laser that enters it bounces round
 *   inside 5 times before it leaves, and a body it crosses in there is hit once, at the highest
 *   reflection count it reached. Any Laser user's beams use every field.
 * - **Tripwire** — an emitter shot to the wall along the aim; a beam straight across to the opposite
 *   wall hurts and marks enemies who cross it (+25% from reflected lasers for 4s).
 * - **Photon Step** — a 230px blink toward the cursor that bounces off one wall.
 * - **Molecular Splicer** — a railgun on the back fires a giant beam for 6s that sweeps slowly round
 *   the arena, shredding what it crosses (damage ticks). Right-click reverses the sweep. The caster
 *   keeps moving and casting. The beam stops at the wall but fields and the tripwire still work on it.
 *
 * Online the casts replay on both machines (the geometry is deterministic); only the owner's sim
 * deals damage. `lzr-mk:ms` tells the victim's machine to draw its mark; `lzr-sw:ang:dir` syncs a
 * Splicer reversal. Invasion: `api.enemies`.
 */
export class LaserKit implements KitModule {
  readonly id = LASER_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: LaserColorFn;
  private readonly ncol: LaserColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private fields: Field[] = [];
  /** Shots already chopped (or born of a chop): never chopped again. */
  private chopped = new WeakSet<Projectile>();
  private railGfx: Phaser.GameObjects.Graphics | null = null;
  private prevRight = false;
  /** Marks: body → (who marked it, until). */
  private marks: { f: Fighter; by: Owner; until: number }[] = [];
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): LaserColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'trickshot' | 'lattice' | 'dragnet'): boolean { return this.api.hasFocus(owner, `laser-${name}`); }
  private clickWalls(owner: Owner): number {
    return this.focus(owner, 'trickshot') ? TRICK_WALLS : this.focus(owner, 'lattice') ? LATTICE_WALLS : CLICK_WALLS;
  }

  private isLaser(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === LASER_ELEMENT_ID : this.api.npcElementId === LASER_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof LaserAvatar) av.flare = 1;
  }

  private isMarked(f: Fighter, by: Owner): boolean {
    return this.marks.some((m) => m.f === f && m.by === by && this.now < m.until);
  }

  private mark(by: Owner, f: Fighter): void {
    this.marks = this.marks.filter((m) => !(m.f === f && m.by === by));
    this.marks.push({ f, by, until: this.now + MARK_MS });
    if (f === this.api.npc) this.relay(by, `lzr-mk:${MARK_MS}`);
  }

  // ── Geometry ───────────────────────────────────────────────────────────────

  /** Distance along (dx, dy) from (x, y) to the arena edge, and which axis it meets. */
  private toWall(x: number, y: number, dx: number, dy: number, inset = 0): { t: number; axis: 'x' | 'y' } {
    const b = this.api.bounds;
    const tx = dx > 1e-9 ? (b.right - inset - x) / dx : dx < -1e-9 ? (b.left + inset - x) / dx : Infinity;
    const ty = dy > 1e-9 ? (b.bottom - inset - y) / dy : dy < -1e-9 ? (b.top + inset - y) / dy : Infinity;
    return tx <= ty ? { t: Math.max(0, tx), axis: 'x' } : { t: Math.max(0, ty), axis: 'y' };
  }

  /** Where segment p→p+d·len crosses segment a→b, as a distance along d, or null. */
  private crossAt(x: number, y: number, dx: number, dy: number, len: number, ax: number, ay: number, bx: number, by: number): number | null {
    const ex = bx - ax;
    const ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((ax - x) * ey - (ay - y) * ex) / den;
    const u = ((ax - x) * dy - (ay - y) * dx) / den;
    if (t < 0.5 || t > len || u < 0 || u > 1) return null;
    return t;
  }

  /** Where a ray from (x, y) along (dx, dy) enters field `fd`, or null (missed, or starts inside). */
  private fieldEntry(x: number, y: number, dx: number, dy: number, fd: Field): number | null {
    const fx = fd.x - x;
    const fy = fd.y - y;
    const d2 = fx * fx + fy * fy;
    if (d2 <= fd.r * fd.r) return null;
    const proj = fx * dx + fy * dy;
    if (proj <= 0.5) return null;
    const perp2 = d2 - proj * proj;
    if (perp2 >= fd.r * fd.r) return null;
    return Math.max(0.5, proj - Math.sqrt(fd.r * fd.r - perp2));
  }

  /**
   * Walk a laser from (ox, oy) along `ang`: wall bounces, bounces inside a laser field and a pass
   * through the owner's tripwire each add a reflection. A laser that enters a field bounces round
   * inside it `FIELD_BOUNCES` times, then leaves along its last chord; a body it crosses in there
   * is hit once, at the highest reflection count it reached. Returns the segments and, in path
   * order, every body it would hit with the reflections it had when it got there. Side-effect
   * free — the aiming line, the bot and the casts all use it.
   */
  trace(owner: Owner, ox: number, oy: number, ang: number, kind: LaserKind): Trace {
    const caster = this.fighter(owner);
    const maxWalls = kind === 'splicer' ? 0 : this.clickWalls(owner);
    const pad = kind === 'splicer' ? SPLICER_PAD : CLICK_PAD;
    const bodies = this.targetsOf(owner);
    if (this.alive(caster) && !bodies.includes(caster)) bodies.push(caster);
    const trip = this.side(owner).trip;
    const segs: BeamSeg[] = [];
    const hits: Hit[] = [];
    const usedFields: Field[] = [];
    const trapped: Field[] = [];
    const hitSet = new Set<Fighter>();
    let tripUsed = !trip;
    let through = false;
    let x = ox;
    let y = oy;
    let dx = Math.cos(ang);
    let dy = Math.sin(ang);
    let refl = 0;
    let walls = 0;
    let budget = this.focus(owner, 'trickshot') ? TRICK_MAX_LEN : BEAM_MAX_LEN;
    const live = this.fields.filter((fd) => this.now < fd.until);
    // A field the laser starts inside never traps it.
    for (const fd of live) if (Math.hypot(fd.x - ox, fd.y - oy) <= fd.r) usedFields.push(fd);

    /** Bodies crossed along x,y → +d·len that are not yet hit, as distances along it. */
    const crossed = (len: number): { t: number; f: Fighter }[] => {
      const out: { t: number; f: Fighter }[] = [];
      for (const f of bodies) {
        if (hitSet.has(f)) continue;
        const fx = f.x - x;
        const fy = f.y - y;
        const proj = fx * dx + fy * dy;
        if (proj < 0 || proj > len) continue;
        if (Math.abs(fx * dy - fy * dx) > this.bodyR(f) + pad) continue;
        out.push({ t: proj, f });
      }
      return out;
    };

    for (let guard = 0; guard < 16 && budget > 0; guard++) {
      const wall = this.toWall(x, y, dx, dy);
      let field: Field | null = null;
      let tField = Infinity;
      for (const fd of live) {
        if (usedFields.includes(fd)) continue;
        const tt = this.fieldEntry(x, y, dx, dy, fd);
        if (tt !== null && tt < tField) { tField = tt; field = fd; }
      }
      const tEnd = Math.min(wall.t, tField, budget);
      const startRefl = refl;

      // Events along this segment, in order.
      const evs: { t: number; f: Fighter | null }[] = crossed(tEnd);
      if (!tripUsed && trip) {
        const tc = this.crossAt(x, y, dx, dy, tEnd, trip.ax, trip.ay, trip.bx, trip.by);
        if (tc !== null) evs.push({ t: tc, f: null });
      }
      evs.sort((a, b) => a.t - b.t);
      for (const e of evs) {
        if (!e.f) { tripUsed = true; through = true; refl++; continue; }
        // A laser only turns on its caster once it has reflected.
        if (e.f === caster && refl === 0) continue;
        hitSet.add(e.f);
        hits.push({ f: e.f, refl, x: x + dx * e.t, y: y + dy * e.t });
      }

      segs.push({ x0: x, y0: y, x1: x + dx * tEnd, y1: y + dy * tEnd, refl: startRefl });
      const spent = budget <= tEnd;
      budget -= tEnd;
      x += dx * tEnd;
      y += dy * tEnd;
      if (spent) break;

      if (field && tField <= wall.t) {
        // Trapped: chord after chord round the inside of the circle, a reflection at each bounce.
        usedFields.push(field);
        trapped.push(field);
        const inside = new Map<Fighter, Hit>();
        for (let k = 0; k <= FIELD_BOUNCES && budget > 0; k++) {
          const len = Math.min(budget, Math.max(0, -2 * ((x - field.x) * dx + (y - field.y) * dy)));
          for (const c of crossed(len)) {
            if (c.f === caster && refl === 0) continue;
            const prev = inside.get(c.f);
            if (!prev || refl > prev.refl) inside.set(c.f, { f: c.f, refl, x: x + dx * c.t, y: y + dy * c.t });
          }
          segs.push({ x0: x, y0: y, x1: x + dx * len, y1: y + dy * len, refl });
          budget -= len;
          x += dx * len;
          y += dy * len;
          if (k === FIELD_BOUNCES) break;
          // Reflect off the rim: d' = d − 2(d·n)n.
          const nx = (x - field.x) / field.r;
          const ny = (y - field.y) / field.r;
          const dn = dx * nx + dy * ny;
          dx -= 2 * dn * nx;
          dy -= 2 * dn * ny;
          refl++;
        }
        for (const h of inside.values()) { hitSet.add(h.f); hits.push(h); }
        continue;
      }
      if (walls >= maxWalls) break;
      walls++;
      refl++;
      if (wall.axis === 'x') dx = -dx; else dy = -dy;
    }
    return { segs, hits, fields: trapped, throughTrip: through };
  }

  /** What a hit does: the base times the reflection multiplier (and the mark). */
  private hitDamage(owner: Owner, kind: LaserKind, h: Hit): number {
    const base = kind === 'splicer' ? SPLICER_DMG : this.focus(owner, 'dragnet') ? DRAGNET_CLICK_DMG : CLICK_DMG;
    const table = kind === 'click' && this.focus(owner, 'trickshot') ? TRICK_MULT : REFL_MULT;
    let d = base * table[Math.min(table.length - 1, h.refl)];
    if (h.refl > 0 && h.f !== this.fighter(owner) && this.isMarked(h.f, owner)) d *= this.focus(owner, 'dragnet') ? DRAGNET_MARK_MULT : MARK_MULT;
    return Math.round(d);
  }

  private muzzle(owner: Owner, ang: number): { x: number; y: number } {
    const f = this.fighter(owner);
    return { x: f.x + Math.cos(ang) * MUZZLE, y: f.y + Math.sin(ang) * MUZZLE };
  }

  /** The railgun's muzzle on `owner`'s back, pointing along `ang`. */
  private railMuzzle(owner: Owner, ang: number): { x: number; y: number } {
    const f = this.fighter(owner);
    return { x: f.x + Math.cos(ang) * RAIL_LEN, y: f.y - RAIL_LIFT + Math.sin(ang) * RAIL_LEN };
  }

  /** Light up what a traced laser touched, and on the owner's sim deal every hit. */
  private land(owner: Owner, kind: LaserKind, tr: Trace, loud: boolean): void {
    for (const fd of tr.fields) fd.flashAt = this.now;
    const trip = this.side(owner).trip;
    if (trip && tr.throughTrip) trip.flashAt = this.now;
    if (!this.simulates(owner)) return;
    const caster = this.fighter(owner);
    for (const h of tr.hits) {
      const dmg = this.hitDamage(owner, kind, h);
      if (dmg <= 0 || !this.alive(h.f)) continue;
      if (h.f === caster) {
        h.f.takeDamage(dmg, { selfInflicted: true });
      } else {
        h.f.takeDamage(dmg, { source: caster, sourceX: h.x, sourceY: h.y });
      }
      if (loud) this.sfx(owner, 'hit-heavy', h.f.x, 1.3 - Math.min(4, h.refl) * 0.08, 0.3 + Math.min(4, h.refl) * 0.07);
    }
  }

  /** Fire a Refraction for real: draw it, and on the owner's sim deal every hit. */
  private fire(owner: Owner, ang: number): void {
    const m = this.muzzle(owner, ang);
    const tr = this.trace(owner, m.x, m.y, ang, 'click');
    this.side(owner).beams.push({ segs: tr.segs, born: this.now });
    this.land(owner, 'click', tr, true);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the reflecting hitscan laser. */
  doRefraction(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.fire(owner, ang);
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'beam-fire', f.x, 1.6, 0.45);
    this.sfx(owner, 'air-snipe', f.x, 1.3, 0.3);
  }

  /** E: a circle of lasers at the cursor (inside the arena). */
  doField(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const x = Phaser.Math.Clamp(tx, b.left + FIELD_R * 0.5, b.right - FIELD_R * 0.5);
    const y = Phaser.Math.Clamp(ty, b.top + FIELD_R * 0.5, b.bottom - FIELD_R * 0.5);
    const mine = this.fields.filter((fd) => fd.owner === owner);
    if (mine.length >= (this.focus(owner, 'lattice') ? LATTICE_FIELDS : FIELD_MAX)) this.fields.splice(this.fields.indexOf(mine[0]), 1);
    const now = this.now;
    this.fields.push({ owner, x, y, r: splashOf(f, FIELD_R), born: now, until: now + (this.focus(owner, 'dragnet') ? DRAGNET_FIELD_MS : FIELD_MS), seed: Math.random() * 10, flashAt: now, tickAt: now + FIELD_TICK_MS });
    this.avatar(owner)?.play('punch', Math.atan2(y - f.y, x - f.x));
    this.flare(owner);
    this.sfx(owner, 'beam-charge', x, 1.5, 0.45);
    this.sfx(owner, 'zap', x, 0.9, 0.35);
  }

  /** E's burn and chop, every frame. */
  private tickFields(): void {
    const now = this.now;
    for (const fd of this.fields) {
      if (now >= fd.tickAt && this.simulates(fd.owner)) {
        fd.tickAt = now + FIELD_TICK_MS;
        const caster = this.fighter(fd.owner);
        for (const f of this.targetsOf(fd.owner)) {
          if (Math.hypot(f.x - fd.x, f.y - fd.y) > fd.r + this.bodyR(f) * 0.5) continue;
          f.takeDamage(this.focus(fd.owner, 'lattice') ? LATTICE_FIELD_DMG : FIELD_DMG, { source: caster, sourceX: fd.x, sourceY: fd.y, dot: true });
        }
      }
    }
    const group = this.api.projectiles;
    if (!group || !this.fields.length) return;
    for (const obj of group.getChildren().slice()) {
      if (!(obj instanceof Projectile) || !obj.active || this.chopped.has(obj)) continue;
      const fd = this.fields.find((q) => Math.hypot(obj.x - q.x, obj.y - q.y) <= q.r);
      if (fd) this.chop(obj, fd);
    }
  }

  /** Cut a shot into `CHOP_PIECES` that share its damage, fanned round its heading. */
  private chop(p: Projectile, fd: Field): void {
    this.chopped.add(p);
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const vx = body?.velocity.x ?? 0;
    const vy = body?.velocity.y ?? 0;
    const speed = Math.hypot(vx, vy);
    if (speed < 1) return;
    const base = Math.atan2(vy, vx);
    const dmg = Math.max(1, Math.round(p.damage / CHOP_PIECES));
    const { scene, projectiles } = this.api;
    for (let i = 0; i < CHOP_PIECES; i++) {
      const a = base + (i / (CHOP_PIECES - 1) - 0.5) * CHOP_FAN;
      const piece = new Projectile(scene, p.x, p.y, p.texture.key, dmg, p.isFromPlayer);
      piece.isPowered = p.isPowered;
      piece.perkBoost = p.perkBoost;
      piece.isHeal = p.isHeal;
      piece.portalUsed = p.portalUsed;
      piece.ruinRusted = p.ruinRusted;
      piece.hitOverride = p.hitOverride;
      piece.setScale(p.scaleX * 0.6, p.scaleY * 0.6);
      piece.setTint(p.tintTopLeft);
      piece.setRotation(a);
      this.chopped.add(piece);
      // The group's create-callback replaces the body on add: velocity only after.
      projectiles.add(piece);
      piece.launch(Math.cos(a) * speed, Math.sin(a) * speed);
    }
    p.destroy();
    fd.flashAt = this.now;
    this.sfx(fd.owner, 'zap', fd.x, 1.8, 0.3);
  }

  /** R: an emitter onto the wall along the aim, and a beam straight across from it. */
  doTripwire(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const w = this.toWall(f.x, f.y, dx, dy);
    const hx = f.x + dx * w.t;
    const hy = f.y + dy * w.t;
    const across = w.axis === 'x'
      ? { ax: hx, ay: hy, bx: hx > (b.left + b.right) / 2 ? b.left : b.right, by: hy }
      : { ax: hx, ay: hy, bx: hx, by: hy > (b.top + b.bottom) / 2 ? b.top : b.bottom };
    this.side(owner).trip = {
      ...across, fromX: f.x, fromY: f.y, born: this.now, until: this.now + TRIP_MS, rearm: new Map(), flashAt: this.now,
    };
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'trap-set', f.x, 1.4, 0.5);
    this.sfx(owner, 'digital-beep', f.x, 1.2, 0.3);
  }

  /** The blink path from (x, y) along `ang`: `dist` long, bouncing off one wall. */
  private photonPath(x: number, y: number, ang: number, dist: number, inset: number): { x: number; y: number }[] {
    const pts = [{ x, y }];
    let dx = Math.cos(ang);
    let dy = Math.sin(ang);
    let left = dist;
    for (let i = 0; i < 2 && left > 0; i++) {
      const w = this.toWall(x, y, dx, dy, inset);
      const step = Math.min(left, w.t);
      x += dx * step;
      y += dy * step;
      left -= step;
      pts.push({ x, y });
      if (w.axis === 'x') dx = -dx; else dy = -dy;
    }
    return pts;
  }

  /** F: a blink of light toward the cursor, bouncing off one wall. */
  doPhoton(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const pts = this.photonPath(f.x, f.y, ang, PHOTON_DIST, this.bodyR(f) + 2);
    this.side(owner).blinks.push({ pts, born: this.now, seed: Math.random() * 10 });
    this.sfx(owner, 'blink', f.x, 1.3, 0.55);
    this.flare(owner);
    if (!this.simulates(owner)) return;
    const end = pts[pts.length - 1];
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.reset(end.x, end.y); else f.setPosition(end.x, end.y);
  }

  /** Whether `owner`'s Molecular Splicer beam is up. */
  splicing(owner: Owner): boolean { return this.side(owner).splicerUntil > this.now; }

  /** Q: the railgun comes up on the back and the beam starts its sweep from the aim. */
  doSplice(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const now = this.now;
    s.splicerAng = Math.atan2(ty - f.y, tx - f.x);
    s.splicerDir = 1;
    s.splicerBorn = now;
    s.splicerUntil = now + SPLICER_MS;
    s.splicerTickAt = now;
    s.splicerSwapAt = 0;
    this.flare(owner);
    this.sfx(owner, 'beam-charge', f.x, 0.7, 0.7);
    this.sfx(owner, 'beam-fire', f.x, 0.6, 0.9);
    this.api.scene.cameras.main.shake(200, 0.005);
  }

  /** Right-click: reverse the sweep. Returns whether it turned. */
  swapSplicer(owner: Owner): boolean {
    const s = this.side(owner);
    if (!this.splicing(owner) || this.now < s.splicerSwapAt) return false;
    s.splicerDir = -s.splicerDir;
    s.splicerSwapAt = this.now + SPLICER_SWAP_MS;
    this.sfx(owner, 'gear-turn', this.fighter(owner).x, 1.6, 0.4);
    this.relay(owner, `lzr-sw:${s.splicerAng.toFixed(3)}:${s.splicerDir}`);
    return true;
  }

  /** The Splicer, every frame: turn, trace, and shred on the tick. */
  private tickSplicer(owner: Owner, dt: number): void {
    const s = this.side(owner);
    s.splicerSegs = [];
    if (s.splicerUntil <= 0) return;
    const f = this.fighter(owner);
    if (!this.splicing(owner) || !this.isLaser(owner) || !this.alive(f)) { s.splicerUntil = 0; return; }
    s.splicerAng = Phaser.Math.Angle.Wrap(s.splicerAng + s.splicerDir * SPLICER_TURN * dt);
    const m = this.railMuzzle(owner, s.splicerAng);
    const tr = this.trace(owner, m.x, m.y, s.splicerAng, 'splicer');
    s.splicerSegs = tr.segs;
    if (this.now < s.splicerTickAt) return;
    s.splicerTickAt = this.now + SPLICER_TICK_MS;
    this.land(owner, 'splicer', tr, false);
    if (tr.hits.length) this.sfx(owner, 'zap', tr.hits[0].f.x, 0.7 + Math.random() * 0.2, 0.25);
  }

  /** Code's Force Quit: a Splicer beam still sweeping is shut off. */
  cancelCharges(f: Fighter): string[] {
    const owner: Owner | null = f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
    if (!owner || !this.splicing(owner)) return [];
    this.side(owner).splicerUntil = 0;
    return ['Molecular Splicer'];
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.fields = [];
    this.chopped = new WeakSet();
    this.marks = [];
    this.t = 0;
    this.prevRight = false;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.railGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.railGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    // Over the fighter sprite, under the rig's body: the railgun rides behind the torso.
    if (!this.railGfx) this.railGfx = scene.add.graphics().setDepth(5.5);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new LaserAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isLaser('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isLaser('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isLaser('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isLaser('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isLaser('player') || this.isLaser('npc')) return false;
    if (this.fields.length || this.marks.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.beams.length || s.blinks.length || s.trip || s.splicerUntil;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.ensureLayers();
    this.ensureAvatars();
    this.fields = this.fields.filter((fd) => now < fd.until);
    for (const owner of BOTH) {
      const s = this.side(owner);
      this.tickSplicer(owner, dt);
      s.beams = s.beams.filter((b) => now - b.born < CLICK_FX_MS);
      s.blinks = s.blinks.filter((b) => now - b.born < PHOTON_FX_MS);
      if (s.trip && now >= s.trip.until) s.trip = null;
      this.tickTrip(owner, dt);
    }
    this.tickFields();
    this.marks = this.marks.filter((m) => now < m.until && this.alive(m.f));
    this.draw();
    this.updateAvatars(delta);
  }

  /** Dragnet: both ends slide along their walls toward the nearest enemy. */
  private crawl(owner: Owner, tr: Tripwire, dt: number): void {
    const flat = tr.ay === tr.by;
    let gap = Infinity;
    for (const f of this.targetsOf(owner)) {
      const d = flat ? f.y - tr.ay : f.x - tr.ax;
      if (Math.abs(d) < Math.abs(gap)) gap = d;
    }
    if (!Number.isFinite(gap)) return;
    const step = Phaser.Math.Clamp(gap, -DRAGNET_CRAWL * dt, DRAGNET_CRAWL * dt);
    if (flat) { tr.ay += step; tr.by += step; } else { tr.ax += step; tr.bx += step; }
  }

  /** Bodies on the tripwire beam are hurt and marked (once a second each). */
  private tickTrip(owner: Owner, dt: number): void {
    const tr = this.side(owner).trip;
    if (!tr) return;
    if (this.focus(owner, 'dragnet')) this.crawl(owner, tr, dt);
    if (!this.simulates(owner)) return;
    const now = this.now;
    const ex = tr.bx - tr.ax;
    const ey = tr.by - tr.ay;
    const len2 = ex * ex + ey * ey || 1;
    for (const f of this.targetsOf(owner)) {
      const u = Phaser.Math.Clamp(((f.x - tr.ax) * ex + (f.y - tr.ay) * ey) / len2, 0, 1);
      const d = Math.hypot(f.x - (tr.ax + ex * u), f.y - (tr.ay + ey * u));
      if (d > this.bodyR(f)) continue;
      if (now < (tr.rearm.get(f) ?? 0)) continue;
      tr.rearm.set(f, now + TRIP_REARM_MS);
      tr.flashAt = now;
      f.takeDamage(TRIP_DMG, { source: this.fighter(owner), sourceX: f.x, sourceY: f.y });
      this.mark(owner, f);
      this.sfx(owner, 'status-mark', f.x, 1.2, 0.45);
      this.sfx(owner, 'zap', f.x, 1.6, 0.3);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const rg = this.railGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    rg.clear();
    ag.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const fd of this.fields) {
      const fade = Math.min(1, (fd.until - now) / 400, (now - fd.born) / 180);
      const flash = Math.max(0, 1 - (now - fd.flashAt) / 280);
      drawLaserField(gg, this.col(fd.owner), fd.x, fd.y, fd.r, t, fd.seed, fade, flash);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      if (s.trip) {
        const tr = s.trip;
        const fly = Math.min(1, (now - tr.born) / 90);
        if (fly < 1) {
          drawEmitterShot(ag, col, tr.fromX, tr.fromY, tr.ax, tr.ay, fly);
        } else {
          const fade = Math.min(1, (tr.until - now) / 400);
          const flash = Math.max(0, 1 - (now - tr.flashAt) / 250);
          drawTripwire(gg, col, tr.ax, tr.ay, tr.bx, tr.by, t, fade, flash);
        }
      }
      for (const b of s.beams) drawBeam(ag, col, b.segs, (now - b.born) / CLICK_FX_MS, false, false);
      for (const bl of s.blinks) drawPhoton(ag, col, bl.pts, (now - bl.born) / PHOTON_FX_MS, bl.seed);
      if (this.splicing(owner)) {
        const f = this.fighter(owner);
        const rise = Math.min(1, (now - s.splicerBorn) / 220, (s.splicerUntil - now) / 220);
        if (f.visible) drawRailgun(rg, col, f.x, f.y - RAIL_LIFT, s.splicerAng, RAIL_LEN, t, rise, f.alpha);
        drawSplicerBeam(ag, col, s.splicerSegs, t, rise);
      }
    }

    for (const m of this.marks) {
      if (!m.f.visible) continue;
      drawMark(hg, this.col(m.by), m.f.x, m.f.y, this.bodyR(m.f), t, Math.min(1, (m.until - now) / 300));
    }

    // The aiming line — only the owner sees it.
    const me = this.api.player;
    if (this.isLaser('player') && this.alive(me)) {
      const p = this.api.pointer;
      const ang = Math.atan2(p.worldY - me.y, p.worldX - me.x);
      const m = this.muzzle('player', ang);
      const tr = this.trace('player', m.x, m.y, ang, 'click');
      drawAimLine(hg, this.pcol, tr.segs, t, me.getCooldownRatio(LASER_ID.refraction) >= 1);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold('gun', ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isLaser('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    // Right-click reverses the Splicer's sweep.
    const right = pointer.rightButtonDown();
    if (right && !this.prevRight) this.swapSplicer('player');
    this.prevRight = right;

    if (pointer.leftButtonDown()) p.castAbility(LASER_ID.refraction, ctx());
    if (just(eKey)) p.castAbility(LASER_ID.field, ctx());
    if (just(rKey)) p.castAbility(LASER_ID.tripwire, ctx());
    if (just(fKey)) p.castAbility(LASER_ID.photon, ctx());
    if (just(qKey) && !this.splicing('player')) p.castAbility(LASER_ID.splice, ctx());
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === LASER_ID.splice && s.splicerUntil > time) return Math.max(0, s.splicerUntil - time) / SPLICER_MS;
    if (abilityId === LASER_ID.tripwire && s.trip) return Math.max(0, s.trip.until - time) / TRIP_MS;
    if (abilityId === LASER_ID.field) {
      const fd = this.fields.find((q) => q.owner === 'player');
      if (fd) return Math.max(0, fd.until - time) / (fd.until - fd.born);
    }
    return null;
  }

  /** Online pseudo-casts: anything `lzr-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('lzr-')) return false;
    const parts = id.split(':');
    const me = this.api.player;
    if (parts[0] === 'lzr-mk' && this.alive(me)) {
      // Their tripwire marked us: drawn here, the bonus is counted on their machine.
      const ms = Number(parts[1]);
      this.marks = this.marks.filter((m) => !(m.f === me && m.by === 'npc'));
      this.marks.push({ f: me, by: 'npc', until: this.now + (Number.isFinite(ms) ? ms : MARK_MS) });
    } else if (parts[0] === 'lzr-sw') {
      // Their Splicer reversed: take their angle and direction so the beams agree.
      const s = this.side('npc');
      const ang = Number(parts[1]);
      const dir = Number(parts[2]);
      if (Number.isFinite(ang)) s.splicerAng = ang;
      if (dir === 1 || dir === -1) s.splicerDir = dir;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Walls → Refraction: search for a bank shot — the aim that reaches the target with the most
  //     reflections without crossing ourselves — before any straight shot.
  //   Laser Field → reflections: drop the field on the target; the bank-shot search then routes a
  //     laser into it (5 bounces inside), and the Splicer sweeping through it hits at ×4.
  //   Laser Field → chop: a hostile shot closing on us gets a field in its path.
  //   Tripwire → mark + reflection: lay the beam right across the target's row or column (instant
  //     mark), and the search counts the extra reflection of shooting through it.
  //   Splicer → right-click: reverse the sweep whenever the target is behind it (`npcSplicerShouldSwap`).
  //   Self-hits: every search scores our own crossing as a heavy penalty.

  /**
   * The best aim for a Refraction from the npc at `t`: the angle whose traced path deals the most
   * to the target net of what it would deal to us. Side-effect free.
   */
  npcBestAim(t: Fighter): { ang: number; score: number; refl: number } | null {
    const n = this.api.npc;
    let best: { ang: number; score: number; refl: number } | null = null;
    const direct = Math.atan2(t.y - n.y, t.x - n.x);
    const angles = [direct];
    const N = 72;
    for (let i = 0; i < N; i++) angles.push(i / N * Math.PI * 2);
    for (const ang of angles) {
      const m = this.muzzle('npc', ang);
      const tr = this.trace('npc', m.x, m.y, ang, 'click');
      let score = 0;
      let refl = -1;
      for (const h of tr.hits) {
        const d = this.hitDamage('npc', 'click', h);
        if (h.f === n) score -= d * 2;
        else if (h.f === t) { score += d; refl = h.refl; } else score += d * 0.5;
      }
      if (refl < 0) continue;
      if (!best || score > best.score) best = { ang, score, refl };
    }
    return best;
  }

  /** Whether the npc's sweeping beam is turning away from `t` (it should reverse). Side-effect free. */
  npcSplicerShouldSwap(t: Fighter): boolean {
    const s = this.sides.npc;
    if (!this.splicing('npc') || this.now < s.splicerSwapAt) return false;
    const n = this.api.npc;
    const to = Math.atan2(t.y - (n.y - RAIL_LIFT), t.x - n.x);
    const diff = Phaser.Math.Angle.Wrap(to - s.splicerAng);
    // Behind the sweep by more than a beam's width: turn back onto them.
    return diff * s.splicerDir < -0.12;
  }

  /** A hostile shot that will cross near the npc soon, or null. Side-effect free. */
  npcIncomingShot(): Projectile | null {
    if (this.api.isInvasion) return null;
    const n = this.api.npc;
    const group = this.api.projectiles;
    if (!group) return null;
    for (const obj of group.getChildren()) {
      if (!(obj instanceof Projectile) || !obj.active || !obj.isFromPlayer || obj.isHeal || this.chopped.has(obj)) continue;
      const body = obj.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const fx = n.x - obj.x;
      const fy = n.y - obj.y;
      const d = Math.hypot(fx, fy);
      if (d > 320 || d < 70) continue;
      const v = Math.hypot(body.velocity.x, body.velocity.y);
      if (v < 1) continue;
      const dot = (fx * body.velocity.x + fy * body.velocity.y) / (d * v);
      if (dot > 0.94) return obj;
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const aimAt = (ang: number): [number, number] => {
      const err = (Math.random() - 0.5) * this.api.npcSlack * 0.12;
      return [b.self.x + Math.cos(ang + err) * 120, b.self.y + Math.sin(ang + err) * 120];
    };
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;

    // The Splicer's right-click: keep the sweep on them.
    if (this.npcSplicerShouldSwap(t)) this.swapSplicer('npc');

    // Rushed: blink away.
    if (b.dist < 140 || (b.hpRatio < 0.35 && b.dist < 240)) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const c = cast(LASER_ID.photon, self.x + Math.cos(away) * 200, self.y + Math.sin(away) * 200);
      if (c) return c;
    }

    if (!b.skipSpecials) {
      const fieldReady = self.getCooldownRatio(LASER_ID.field) >= 1;
      // A shot closing on us: chop it with a field in its path.
      const shot = fieldReady ? this.npcIncomingShot() : null;
      if (shot) {
        const c = cast(LASER_ID.field, (shot.x + self.x) / 2, (shot.y + self.y) / 2);
        if (c) return c;
      }
      const splicerReady = self.getCooldownRatio(LASER_ID.splice) >= 1 && !this.splicing('npc');
      // A field on them first, so the Splicer (and the bank shots) bounce inside it.
      const fieldOnThem = this.fields.some((fd) => fd.owner === 'npc' && Math.hypot(fd.x - t.x, fd.y - t.y) < fd.r);
      if (fieldReady && !fieldOnThem && b.dist < 650) {
        const c = cast(LASER_ID.field, t.x, t.y);
        if (c) return c;
      }
      // Splicer: start the sweep right on them (best with the field on them).
      if (splicerReady && b.dist < 700 && (fieldOnThem || !fieldReady)) {
        const ang = Math.atan2(t.y - (self.y - RAIL_LIFT), t.x - self.x);
        const c = cast(LASER_ID.splice, self.x + Math.cos(ang) * 120, self.y + Math.sin(ang) * 120);
        if (c) return c;
      }
      // Tripwire across the target's row (or column), from the nearer side wall.
      if (!s.trip && b.dist > 120) {
        const horizontal = Math.abs(t.x - self.x) > Math.abs(t.y - self.y);
        const wx = horizontal ? (self.x < (bounds.left + bounds.right) / 2 ? bounds.left : bounds.right) : t.x;
        const wy = horizontal ? t.y : (self.y < (bounds.top + bounds.bottom) / 2 ? bounds.top : bounds.bottom);
        const c = cast(LASER_ID.tripwire, wx, wy);
        if (c) return c;
      }
    }

    // Keep sniper distance.
    const want = 380;
    if (b.dist < want - 90) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 160, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 160, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 160) {
      b.moveToward(t.x, t.y, want);
    }

    if (self.getCooldownRatio(LASER_ID.refraction) < 1) return null;
    const best = this.npcBestAim(t);
    if (best && best.score > 0) {
      const [x, y] = aimAt(best.ang);
      return cast(LASER_ID.refraction, x, y);
    }
    return null;
  }
}
