import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  BeamSeg, LaserAvatar, LaserColorFn,
  drawAimLine, drawBeam, drawEmitterShot, drawMark, drawPhoton, drawPrism, drawTripwire,
} from './LaserVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const LASER_ELEMENT_ID = 'laser';
export const LASER_ID = {
  refraction: 'laser-refraction',
  prism: 'laser-prism',
  tripwire: 'laser-tripwire',
  photon: 'laser-photon',
  splice: 'laser-splice',
};

// ── Reflection scaling (shared by every laser) ────────────────────────────────
/** Damage multiplier by reflections so far (walls, prisms and a tripwire crossing), capped at 4. */
const REFL_MULT = [1, 1.6, 2.3, 3.1, 4.0];
const REFL_CAP = REFL_MULT.length - 1;
/** No beam is longer than this, however it bounces. */
const BEAM_MAX_LEN = 2600;
const MUZZLE = 18;

// ── Refraction (Click) ────────────────────────────────────────────────────────
const CLICK_DMG = 8;
const CLICK_WALLS = 3;
const CLICK_PAD = 5;
const CLICK_FX_MS = 320;

// ── Prism (E) ─────────────────────────────────────────────────────────────────
const PRISM_R = 16;
const PRISM_MS = 12000;
const PRISM_MAX = 2;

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

// ── Molecular Splice (Q) ──────────────────────────────────────────────────────
const SPLICE_DMG = 20;
const SPLICE_WALLS = 4;
const SPLICE_PAD = 13;
const SPLICE_CHARGE_MS = 1000;
const SPLICE_SPEED_MULT = 0.45;
const SPLICE_FX_MS = 700;

type LaserKind = 'click' | 'splice';

interface Prism { owner: Owner; x: number; y: number; ang: number; until: number; seed: number; flashAt: number }

interface Tripwire {
  ax: number; ay: number; bx: number; by: number;
  /** Where the emitter shot left from, for the flight streak. */
  fromX: number; fromY: number;
  born: number; until: number;
  rearm: Map<Fighter, number>;
  flashAt: number;
}

interface Hit { f: Fighter; refl: number; x: number; y: number }

interface Trace { segs: BeamSeg[]; hits: Hit[]; prisms: Prism[]; throughTrip: boolean }

interface Beam { kind: LaserKind; segs: BeamSeg[]; born: number }
interface Blink { pts: { x: number; y: number }[]; born: number; seed: number }

interface Side {
  beams: Beam[];
  blinks: Blink[];
  trip: Tripwire | null;
  /** Molecular Splice: fires at this time (0 = not charging), along `spliceAng`. */
  spliceAt: number;
  spliceAng: number;
}

const makeSide = (): Side => ({ beams: [], blinks: [], trip: null, spliceAt: 0, spliceAng: 0 });

/**
 * Laser — a high-skill sniper. See `src/elements/laser.ts` for the keys.
 *
 * - **Reflection** (passive) — every laser hits harder for each reflection before it reaches a body:
 *   ×1 / 1.6 / 2.3 / 3.1 / 4.0. A wall bounce, a prism and a pass through the owner's tripwire each
 *   count. Every laser pierces, hits a body at most once, and can hit its own caster once it has
 *   reflected at least once.
 * - **Refraction** — a hitscan laser, up to 3 wall bounces, with an aiming line for the owner.
 * - **Prism** — set down where you stand, facing the cursor; a laser that meets it leaves along its
 *   facing. Up to two, 12s each. Any Laser user's beams use every prism on the field.
 * - **Tripwire** — an emitter shot to the wall along the aim; a beam straight across to the opposite
 *   wall hurts and marks enemies who cross it (+25% from reflected lasers for 4s).
 * - **Photon Step** — a 230px blink toward the cursor that bounces off one wall.
 * - **Molecular Splice** — 1s charge (slowed), then a heavy laser along the aim locked at cast: no
 *   damage until its first reflection, ×reflections after, 4 wall bounces, no aiming line.
 *
 * Online the casts replay on both machines (the geometry is deterministic); only the owner's sim
 * deals damage. `lzr-mk:ms` tells the victim's machine to draw its mark. Invasion: `api.enemies`.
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
  private prisms: Prism[] = [];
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

  /**
   * Walk a laser from (ox, oy) along `ang`: wall bounces, prism redirects and a pass through the
   * owner's tripwire each add a reflection. Returns the segments and, in path order, every body it
   * would hit with the reflections it had when it got there. Side-effect free — the aiming line,
   * the bot and the cast all use it.
   */
  trace(owner: Owner, ox: number, oy: number, ang: number, kind: LaserKind): Trace {
    const caster = this.fighter(owner);
    const maxWalls = kind === 'splice' ? SPLICE_WALLS : CLICK_WALLS;
    const pad = kind === 'splice' ? SPLICE_PAD : CLICK_PAD;
    const bodies = this.targetsOf(owner);
    if (this.alive(caster) && !bodies.includes(caster)) bodies.push(caster);
    const trip = this.side(owner).trip;
    const segs: BeamSeg[] = [];
    const hits: Hit[] = [];
    const usedPrisms: Prism[] = [];
    const hitSet = new Set<Fighter>();
    let tripUsed = !trip;
    let through = false;
    let x = ox;
    let y = oy;
    let dx = Math.cos(ang);
    let dy = Math.sin(ang);
    let refl = 0;
    let walls = 0;
    let budget = BEAM_MAX_LEN;

    for (let guard = 0; guard < 16 && budget > 0; guard++) {
      const wall = this.toWall(x, y, dx, dy);
      let prism: Prism | null = null;
      let tPrism = Infinity;
      for (const p of this.prisms) {
        if (usedPrisms.includes(p) || this.now >= p.until) continue;
        const fx = p.x - x;
        const fy = p.y - y;
        const proj = fx * dx + fy * dy;
        if (proj <= 0.5) continue;
        const perp2 = fx * fx + fy * fy - proj * proj;
        if (perp2 > PRISM_R * PRISM_R) continue;
        const tt = Math.max(0.5, proj - Math.sqrt(PRISM_R * PRISM_R - perp2));
        if (tt < tPrism) { tPrism = tt; prism = p; }
      }
      const tEnd = Math.min(wall.t, tPrism, budget);
      const startRefl = refl;

      // Events along this segment, in order.
      const evs: { t: number; f: Fighter | null }[] = [];
      for (const f of bodies) {
        if (hitSet.has(f)) continue;
        const fx = f.x - x;
        const fy = f.y - y;
        const proj = fx * dx + fy * dy;
        if (proj < 0 || proj > tEnd) continue;
        if (Math.abs(fx * dy - fy * dx) > this.bodyR(f) + pad) continue;
        evs.push({ t: proj, f });
      }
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

      if (prism && tPrism <= wall.t) {
        usedPrisms.push(prism);
        refl++;
        x = prism.x;
        y = prism.y;
        dx = Math.cos(prism.ang);
        dy = Math.sin(prism.ang);
        continue;
      }
      if (walls >= maxWalls) break;
      walls++;
      refl++;
      if (wall.axis === 'x') dx = -dx; else dy = -dy;
    }
    return { segs, hits, prisms: usedPrisms, throughTrip: through };
  }

  /** What a hit does: the base times the reflection multiplier (and the mark), nothing for a cold splice. */
  private hitDamage(owner: Owner, kind: LaserKind, h: Hit): number {
    if (kind === 'splice' && h.refl === 0) return 0;
    const base = kind === 'splice' ? SPLICE_DMG : CLICK_DMG;
    let d = base * REFL_MULT[Math.min(REFL_CAP, h.refl)];
    if (h.refl > 0 && h.f !== this.fighter(owner) && this.isMarked(h.f, owner)) d *= MARK_MULT;
    return Math.round(d);
  }

  private muzzle(owner: Owner, ang: number): { x: number; y: number } {
    const f = this.fighter(owner);
    return { x: f.x + Math.cos(ang) * MUZZLE, y: f.y + Math.sin(ang) * MUZZLE };
  }

  /** Fire a laser for real: draw it, and on the owner's sim deal every hit. */
  private fire(owner: Owner, ang: number, kind: LaserKind): void {
    const m = this.muzzle(owner, ang);
    const tr = this.trace(owner, m.x, m.y, ang, kind);
    this.side(owner).beams.push({ kind, segs: tr.segs, born: this.now });
    for (const p of tr.prisms) p.flashAt = this.now;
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
      this.sfx(owner, 'hit-heavy', h.f.x, 1.3 - Math.min(4, h.refl) * 0.08, 0.3 + Math.min(4, h.refl) * 0.07);
    }
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the reflecting hitscan laser. */
  doRefraction(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.fire(owner, ang, 'click');
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'beam-fire', f.x, 1.6, 0.45);
    this.sfx(owner, 'air-snipe', f.x, 1.3, 0.3);
  }

  /** E: a prism where the caster stands, facing the cursor. */
  doPrism(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const mine = this.prisms.filter((p) => p.owner === owner && this.now < p.until);
    if (mine.length >= PRISM_MAX) this.prisms.splice(this.prisms.indexOf(mine[0]), 1);
    this.prisms.push({ owner, x: f.x, y: f.y, ang, until: this.now + PRISM_MS, seed: Math.random() * 10, flashAt: this.now });
    this.avatar(owner)?.play('slam', ang);
    this.sfx(owner, 'prism', f.x, 1, 0.5);
    this.sfx(owner, 'gear-turn', f.x, 1.4, 0.3);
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

  /** Q: lock the aim and start the charge. It fires in `update`. */
  doSplice(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    s.spliceAng = Math.atan2(ty - f.y, tx - f.x);
    s.spliceAt = this.now + SPLICE_CHARGE_MS;
    this.avatar(owner)?.setHold('charge', s.spliceAng);
    this.sfx(owner, 'beam-charge', f.x, 0.8, 0.7);
  }

  /** Whether `owner` is charging a splice. */
  charging(owner: Owner): boolean { return this.side(owner).spliceAt > 0; }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.prisms = [];
    this.marks = [];
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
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
    if (this.prisms.length || this.marks.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.beams.length || s.blinks.length || s.trip || s.spliceAt;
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
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!(this.isLaser(owner) && this.alive(f))) s.spliceAt = 0;
      if (s.spliceAt > 0 && now >= s.spliceAt) {
        s.spliceAt = 0;
        this.fire(owner, s.spliceAng, 'splice');
        this.avatar(owner)?.play('punch', s.spliceAng, 500);
        this.flare(owner);
        this.sfx(owner, 'beam-fire', f.x, 0.7, 0.9);
        this.sfx(owner, 'explosion-medium', f.x, 1.4, 0.4);
        this.api.scene.cameras.main.shake(180, 0.006);
      }
      s.beams = s.beams.filter((b) => now - b.born < (b.kind === 'splice' ? SPLICE_FX_MS : CLICK_FX_MS));
      s.blinks = s.blinks.filter((b) => now - b.born < PHOTON_FX_MS);
      if (s.trip && now >= s.trip.until) s.trip = null;
      this.tickTrip(owner);
    }
    this.prisms = this.prisms.filter((p) => now < p.until);
    this.marks = this.marks.filter((m) => now < m.until && this.alive(m.f));
    this.draw();
    this.updateAvatars(delta);
  }

  /** Bodies on the tripwire beam are hurt and marked (once a second each). */
  private tickTrip(owner: Owner): void {
    const tr = this.side(owner).trip;
    if (!tr || !this.simulates(owner)) return;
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
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.prisms) {
      const fade = Math.min(1, (p.until - now) / 400);
      const flash = Math.max(0, 1 - (now - p.flashAt) / 300);
      drawPrism(gg, this.col(p.owner), p.x, p.y, p.ang, t, p.seed, fade, flash);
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
      for (const b of s.beams) {
        const k = (now - b.born) / (b.kind === 'splice' ? SPLICE_FX_MS : CLICK_FX_MS);
        drawBeam(ag, col, b.segs, k, b.kind === 'splice', b.kind === 'splice');
      }
      for (const bl of s.blinks) drawPhoton(ag, col, bl.pts, (now - bl.born) / PHOTON_FX_MS, bl.seed);
    }

    for (const m of this.marks) {
      if (!m.f.visible) continue;
      drawMark(hg, this.col(m.by), m.f.x, m.f.y, this.bodyR(m.f), t, Math.min(1, (m.until - now) / 300));
    }

    // The aiming line — only the owner sees it, and never for the splice.
    const me = this.api.player;
    if (this.isLaser('player') && this.alive(me) && !this.charging('player')) {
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
      const s = this.side(owner);
      const ang = s.spliceAt > 0 ? s.spliceAng : this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(s.spliceAt > 0 ? 'charge' : 'gun', ang);
      if (av instanceof LaserAvatar) av.charge = s.spliceAt > 0 ? 1 - Math.max(0, s.spliceAt - this.now) / SPLICE_CHARGE_MS : 0;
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
    const charging = this.charging('player');

    if (pointer.leftButtonDown() && !charging) p.castAbility(LASER_ID.refraction, ctx());
    if (just(eKey)) p.castAbility(LASER_ID.prism, ctx());
    if (just(rKey)) p.castAbility(LASER_ID.tripwire, ctx());
    if (just(fKey)) p.castAbility(LASER_ID.photon, ctx());
    if (just(qKey) && !charging) p.castAbility(LASER_ID.splice, ctx());
  }

  getPlayerSpeedMult(): number { return this.charging('player') ? SPLICE_SPEED_MULT : 1; }
  getNpcSpeedMult(): number { return this.charging('npc') ? SPLICE_SPEED_MULT : 1; }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === LASER_ID.splice && s.spliceAt > 0) return 1 - Math.max(0, s.spliceAt - time) / SPLICE_CHARGE_MS;
    if (abilityId === LASER_ID.tripwire && s.trip) return Math.max(0, s.trip.until - time) / TRIP_MS;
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
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Walls → Refraction: search for a bank shot — the aim that reaches the target with the most
  //     reflections without crossing ourselves — before any straight shot.
  //   Prism → reflections: set a prism facing the target, then the bank-shot search routes through it.
  //   Tripwire → mark + reflection: lay the beam right across the target's row or column (instant
  //     mark), and the search counts the extra reflection of shooting through it.
  //   Molecular Splice: only fire when a searched path reaches the target after a wall, and not us.
  //   Self-hits: every search scores our own crossing as a heavy penalty.

  /**
   * The best aim for `kind` from the npc at `t`: the angle whose traced path deals the most to the
   * target net of what it would deal to us. Side-effect free.
   */
  npcBestAim(t: Fighter, kind: LaserKind): { ang: number; score: number; refl: number } | null {
    const n = this.api.npc;
    let best: { ang: number; score: number; refl: number } | null = null;
    const direct = Math.atan2(t.y - n.y, t.x - n.x);
    const angles = [direct];
    const N = 72;
    for (let i = 0; i < N; i++) angles.push(i / N * Math.PI * 2);
    for (const ang of angles) {
      const m = this.muzzle('npc', ang);
      const tr = this.trace('npc', m.x, m.y, ang, kind);
      let score = 0;
      let refl = -1;
      for (const h of tr.hits) {
        const d = this.hitDamage('npc', kind, h);
        if (h.f === n) score -= d * 2;
        else if (h.f === t) { score += d; refl = h.refl; } else score += d * 0.5;
      }
      if (refl < 0) continue;
      if (!best || score > best.score) best = { ang, score, refl };
    }
    return best;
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
    if (s.spliceAt > 0) { b.stop(); return null; }
    const bounds = this.api.bounds;

    // Rushed: blink away.
    if (b.dist < 140 || (b.hpRatio < 0.35 && b.dist < 240)) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const c = cast(LASER_ID.photon, self.x + Math.cos(away) * 200, self.y + Math.sin(away) * 200);
      if (c) return c;
    }

    if (!b.skipSpecials) {
      // Splice: a searched path that reaches them after a wall.
      if (self.getCooldownRatio(LASER_ID.splice) >= 1) {
        const sp = this.npcBestAim(t, 'splice');
        if (sp && sp.refl >= 1 && sp.score >= SPLICE_DMG * REFL_MULT[1]) {
          const [x, y] = aimAt(sp.ang);
          const c = cast(LASER_ID.splice, x, y);
          if (c) return c;
        }
      }
      // Tripwire across the target's row (or column), from the nearer side wall.
      if (!s.trip && b.dist > 120) {
        const horizontal = Math.abs(t.x - self.x) > Math.abs(t.y - self.y);
        const wx = horizontal ? (self.x < (bounds.left + bounds.right) / 2 ? bounds.left : bounds.right) : t.x;
        const wy = horizontal ? t.y : (self.y < (bounds.top + bounds.bottom) / 2 ? bounds.top : bounds.bottom);
        const c = cast(LASER_ID.tripwire, wx, wy);
        if (c) return c;
      }
      // A prism facing the target.
      const mine = this.prisms.filter((p) => p.owner === 'npc').length;
      if (mine < 1 && b.dist > 180 && b.dist < 650) {
        const c = cast(LASER_ID.prism, t.x, t.y);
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
    const best = this.npcBestAim(t, 'click');
    if (best && best.score > 0) {
      const [x, y] = aimAt(best.ang);
      return cast(LASER_ID.refraction, x, y);
    }
    return null;
  }
}
