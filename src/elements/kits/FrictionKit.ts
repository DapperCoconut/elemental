import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  FRIC, FrictionAvatar, FrictionColorFn, RAINBOW, TrailPt,
  drawBlurGhost, drawBurst, drawDashLines, drawEightTrace, drawFault, drawHotZone, drawLoopBlast,
  drawMomentumArc, drawScratches, drawSlipShock, drawSpark, drawSparkStreak, drawTossed,
} from './FrictionVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const FRICTION_ELEMENT_ID = 'friction';
export const FRIC_ID = {
  slide: 'fric-slide',
  grind: 'fric-grind',
  eight: 'fric-eight',
  dance: 'fric-dance',
  fault: 'fric-fault',
};

/** Extras the kit needs from ArenaScene: hold the local player's body (WASD off) until a time. */
export interface FrictionExtras {
  setPlayerYankUntil(t: number): void;
}

// ── Build-up (passive) ────────────────────────────────────────────────────────
/** Scratches are laid at the blades, this far below the body's centre. */
const FOOT = 16;
const TRAIL_STEP = 12;
const TRAIL_LIFE_MS = 7000;
const TRAIL_MAX = 520;
/** A jump bigger than this between frames is a teleport: the scratch breaks there. */
const TRAIL_BREAK = 90;
/** A loop smaller than this (px²) is a wobble, not an enclosure. */
const LOOP_MIN_AREA = 3600;
const LOOP_DMG = 32;
const LOOP_FX_MS = 560;
const HOT_MS = 4500;
const HOT_TICK_MS = 500;
const HOT_DMG = 3;
const HOT_MAX = 4;
/** Momentum: seconds of skating to fill, seconds standing still to empty, and the cost of a hit. */
const MOM_FILL_S = 5;
const MOM_DRAIN_S = 0.9;
const MOM_HIT_LOSS = 0.3;
/** Full momentum moves you this much faster. */
const MOM_SPEED = 0.45;
const MOVE_EPS = 35;
/** The skating glide: how fast the player's velocity reaches what WASD asks (1/s). */
const GLIDE_ACCEL = 5.5;
const FAULT_ACCEL = 14;

// ── Spark Slide (Click) ───────────────────────────────────────────────────────
const SLIDE_PX = 230;
const SLIDE_MS = 190;
const SLIDE_HIT_DMG = 6;
const STREAK_MS = 1100;
const STREAK_TICK_MS = 250;
const STREAK_DMG = 2;
const STREAK_R = 16;
const STREAK_STEP = 24;

// ── Wall Grind (E) ────────────────────────────────────────────────────────────
const GRIND_REACH = 140;
const GRIND_RUSH_SPEED = 1500;
const GRIND_SPEED = 950;
const GRIND_TICK_MS = 110;
const GRIND_DMG = 3;
const GRIND_R = 60;
const GRIND_MAX_MS = 2200;
const CORNER_R = 140;
const CORNER_DMG = 30;
const CORNER_PUSH = 70;

// ── Figure 8 (R) ──────────────────────────────────────────────────────────────
const EIGHT_CHARGES = 2;
const EIGHT_RECHARGE_MS = 5000;
const EIGHT_MS = 520;
const EIGHT_A = 75;
const EIGHT_DMG = 10;

// ── Spark Dance (F) ───────────────────────────────────────────────────────────
const DANCE_CHARGES = 2;
const DANCE_RECHARGE_MS = 7000;
const DANCE_MS = 620;
/** A second dance this soon after the first is a forward flip. */
const DANCE_COMBO_MS = 1300;
const DANCE_SPARKS = 22;
const SPARK_SPEED = 330;
const SPARK_LIFE = 0.55;
const SPARK_DMG = 4;
/** Any spark of a dance that finds an enemy: every other cooldown −1.5s (once per dance). */
const DANCE_CDR_MS = 1500;
const FLIP_PX = 170;
const FLIP_SPARKS = 16;
const FLIP_HALF = 0.45;
const FLIP_SPARK_DMG = 6;
const FLIP_SPARK_SPEED = 520;
const FAULT_BARRAGE = 64;
const FAULT_SPARK_DMG = 5;

// ── Final Fault (Q) ───────────────────────────────────────────────────────────
const FAULT_BUILD_MS = 3000;
const FAULT_LIFE_MS = 11000;
const FAULT_RIDE_W = 30;
/** Riding the fault: extra speed, and momentum fills this many times faster. */
const FAULT_SPEED = 0.3;
const FAULT_MOM_MULT = 3;
const SLIP_DMG = 20;
const SLIP_FX_MS = 600;
const TOSS_MS = 3000;
const TOSS_R = 46;
const TOSS_STEP_MS = 160;
const TOSS_DMG = 1;

// Focuses
/** Hot Lap: closing a loop sets off every patch still burning, each patch this many times at most. */
const LAP_HOT_MS = 8000;
const LAP_AGAIN_DMG = 16;
const LAP_AGAIN_MAX = 2;
const LAP_SPARK_MULT = 0.5;
/** Top Speed: momentum counts for more, in the legs and in the slide. */
const TOP_SPEED = 0.8;
const TOP_SLIDE_DMG = 12;
const TOP_LOOP_DMG = 20;
const TOP_HIT_LOSS = 0.5;
/** Showstopper: dance, flip, then a barrage. No one body eats more than this many of its sparks. */
const SHOW_CHARGES = 3;
const SHOW_SPARK_CAP = 12;

const FX_MS = 520;

interface Pt { x: number; y: number }
interface TPt extends TrailPt { brk: boolean }

interface Zone { poly: Phaser.Geom.Point[]; cx: number; cy: number; born: number; tickAt: number; seed: number; /** Hot Lap: times it has gone off again. */ again: number }
interface Blast { poly: Phaser.Geom.Point[]; cx: number; cy: number; born: number; seed: number }
interface Streak { x1: number; y1: number; x2: number; y2: number; born: number; seed: number }

interface Dash {
  kind: 'slide' | 'grind' | 'eight' | 'flip';
  born: number;
  vx: number;
  vy: number;
  ms: number;
  hit: Set<Fighter>;
  canChain: boolean;
  chained: boolean;
  /** Grind: rushing to the wall, then sliding to the corner. */
  phase?: 'rush' | 'slide';
  cornerX?: number;
  cornerY?: number;
  slideVx?: number;
  slideVy?: number;
  tickAt?: number;
  /** Figure 8: where it started, its heading, and the traced path. */
  ox?: number;
  oy?: number;
  ang?: number;
  trace?: Pt[];
  /** Flip: the arc from (ox, oy) to (tx, ty). */
  tx?: number;
  ty?: number;
  streakFrom: Pt;
}

interface Jump { born: number; flip: boolean; ang: number; emitted: number; cdr: { done: boolean }; ownPhase: boolean }
interface Spark {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: number; dmg: number;
  size: number; cdr: { done: boolean } | null;
  /** Showstopper: how many of this barrage each body has taken. */
  taken?: Map<Fighter, number>;
}
interface Fault { born: number; x: number; seed: number; slipped: boolean }
interface Fx { x: number; y: number; born: number; seed: number; kind: 'burst' | 'small' | 'slip' }

interface Charges { n: number; prog: number }

interface Side {
  trail: TPt[];
  zones: Zone[];
  blasts: Blast[];
  streaks: Streak[];
  momentum: number;
  lastHp: number;
  lastX: number;
  lastY: number;
  glide: Pt;
  dash: Dash | null;
  eight: Charges;
  dance: Charges;
  lastDanceAt: number;
  lastFlipAt: number;
  jump: Jump | null;
  sparks: Spark[];
  fault: Fault | null;
  fx: Fx[];
  ghosts: { x: number; y: number; born: number }[];
  streakHitAt: Map<Fighter, number>;
  ownInvincible: boolean;
}

const makeSide = (): Side => ({
  trail: [], zones: [], blasts: [], streaks: [], momentum: 0, lastHp: -1, lastX: NaN, lastY: NaN,
  glide: { x: 0, y: 0 }, dash: null,
  eight: { n: EIGHT_CHARGES, prog: 0 }, dance: { n: DANCE_CHARGES, prog: 0 }, lastDanceAt: -1e9, lastFlipAt: -1e9,
  jump: null, sparks: [], fault: null, fx: [], ghosts: [], streakHitAt: new Map(), ownInvincible: false,
});

interface Toss { by: Owner; move: boolean; until: number; ax: number; ay: number; fx: number; fy: number; tx: number; ty: number; stepAt: number }

// ── Geometry ──────────────────────────────────────────────────────────────────

function segIntersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

function polyArea(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

function inPoly(p: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i].x, yi = p[i].y, xj = p[j].x, yj = p[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/**
 * Friction — a street thug on flint skates. See `src/elements/friction.ts` for the keys.
 *
 * - **Build-up** (passive) — every step scores a scratch into the floor. When the scratch crosses
 *   itself, the ground it encloses blows (enemies inside take a hit) and burns for a while. Skating
 *   builds momentum (up to +45% speed); standing still or getting hit bleeds it. The player's
 *   WASD becomes a skating glide (`playerVelocity`).
 * - **Spark Slide** — a dash that leaves fizzing sparks; through an enemy, it dashes again.
 * - **Wall Grind** — near the arena edge only: rush to the wall, grind along it to the corner in
 *   the aim's direction throwing sparks, and burst at the corner.
 * - **Figure 8** — a blur (untouchable) that traces a small figure 8 and ends where it began.
 *   Two charges.
 * - **Spark Dance** — a spinning jump (projectiles pass under) spraying sparks; any spark that
 *   finds an enemy takes 1.5s off every other cooldown. Two charges; the second straight after
 *   the first is a forward flip with a cone of sparks on landing. Off the fault line: a giant
 *   multicoloured barrage.
 * - **Final Fault** — a fault cracks down the middle of the arena, reddening for 3s, then slips:
 *   every enemy is tossed about in a small area. Riding the line is faster.
 *
 * Online: everything replays from the cast (the replica is drawn, the owner's sim hits); the
 * chained re-dash travels as `frc-re`. Bodies are only moved on the machine that owns them, so
 * the toss runs on the victim's own machine from the replayed Q.
 */
export class FrictionKit implements KitModule {
  readonly id = FRICTION_ELEMENT_ID;
  private api: KitArenaApi & FrictionExtras;
  private readonly pcol: FrictionColorFn;
  private readonly ncol: FrictionColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private tosses = new Map<Fighter, Toss>();
  private t = 0;

  constructor(api: KitArenaApi & FrictionExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): FrictionColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'hotlap' | 'topspeed' | 'showstopper'): boolean {
    return this.api.hasFocus(owner, `friction-${name}`);
  }
  private danceMax(owner: Owner): number { return this.focus(owner, 'showstopper') ? SHOW_CHARGES : DANCE_CHARGES; }
  private danceSpark(owner: Owner, dmg: number): number { return this.focus(owner, 'hotlap') ? dmg * LAP_SPARK_MULT : dmg; }
  private hotMs(owner: Owner): number { return this.focus(owner, 'hotlap') ? LAP_HOT_MS : HOT_MS; }
  /** Showstopper: the dance straight after a flip is the barrage. */
  private finaleReady(owner: Owner): boolean {
    return this.focus(owner, 'showstopper') && this.now - this.side(owner).lastFlipAt < DANCE_COMBO_MS;
  }

  private isFric(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === FRICTION_ELEMENT_ID : this.api.npcElementId === FRICTION_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private owns(f: Fighter): boolean { return !f.netGhost; }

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

  /** Every Friction hit on a body goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private place(f: Fighter, x: number, y: number): void {
    if (!this.owns(f)) return;
    const p = this.clampToArena(x, y, this.bodyR(f));
    f.setPosition(p.x, p.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.updateFromGameObject?.();
  }

  private setVel(f: Fighter, vx: number, vy: number): void {
    if (!this.owns(f)) return;
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(vx, vy);
  }

  private aimAt(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearest(owner, f.x, f.y);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private nearest(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number): void {
    this.side(owner).fx.push({ x, y, born: this.now, seed: Math.random() * 10, kind });
  }

  private hitCircle(owner: Owner, x: number, y: number, r: number, dmg: number, then?: (t: Fighter) => void): Fighter[] {
    const hit: Fighter[] = [];
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hit(owner, t, dmg);
      then?.(t);
      hit.push(t);
    }
    return hit;
  }

  /** Riding the fault line (either side's fault). */
  onFault(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (!this.alive(f)) return false;
    return BOTH.some((o) => {
      const fl = this.side(o).fault;
      return !!fl && o === owner && Math.abs(f.x - fl.x) <= FAULT_RIDE_W;
    });
  }

  /** The nearest arena wall within reach of a body: which, and how far. */
  private nearWall(f: Fighter): { wall: 'left' | 'right' | 'top' | 'bottom'; d: number } | null {
    const b = this.api.bounds;
    const opts: { wall: 'left' | 'right' | 'top' | 'bottom'; d: number }[] = [
      { wall: 'left', d: f.x - b.left }, { wall: 'right', d: b.right - f.x },
      { wall: 'top', d: f.y - b.top }, { wall: 'bottom', d: b.bottom - f.y },
    ];
    opts.sort((p, q) => p.d - q.d);
    return opts[0].d <= GRIND_REACH ? opts[0] : null;
  }

  /** Whether Wall Grind can be cast (the local player). */
  canGrind(): boolean {
    const p = this.api.player;
    return this.alive(p) && !!this.nearWall(p);
  }

  // ── Charges ────────────────────────────────────────────────────────────────

  private useCharge(owner: Owner, c: Charges): boolean {
    if (!this.simulates(owner)) return true; // a replica only replays what its owner decided
    if (c.n <= 0) return false;
    c.n--;
    return true;
  }

  private tickCharges(c: Charges, max: number, recharge: number, dms: number): void {
    if (c.n >= max) { c.prog = 0; return; }
    c.prog += dms;
    while (c.prog >= recharge && c.n < max) { c.prog -= recharge; c.n++; }
    if (c.n >= max) c.prog = 0;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a dash along the aim that leaves sparks; through an enemy, it goes again. */
  doSlide(owner: Owner, tx: number, ty: number): void {
    this.startSlide(owner, tx, ty, true);
  }

  private startSlide(owner: Owner, tx: number, ty: number, canChain: boolean): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.dash) this.endDash(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const v = SLIDE_PX / (SLIDE_MS / 1000);
    s.dash = {
      kind: 'slide', born: this.now, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, ms: SLIDE_MS,
      hit: new Set(), canChain, chained: false, streakFrom: { x: f.x, y: f.y },
    };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'skate', f.x, 1.3, 0.55);
    this.sfx(owner, 'zap', f.x, 1.8, 0.25);
  }

  /** E: rush to the nearest wall, then grind along it to a corner. */
  doGrind(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const w = this.nearWall(f);
    if (!w) return;
    const b = this.api.bounds;
    const r = this.bodyR(f) + 2;
    let rushVx = 0, rushVy = 0, slideVx = 0, slideVy = 0, cx = 0, cy = 0;
    if (w.wall === 'left' || w.wall === 'right') {
      rushVx = w.wall === 'left' ? -GRIND_RUSH_SPEED : GRIND_RUSH_SPEED;
      const up = ty < f.y;
      slideVy = up ? -GRIND_SPEED : GRIND_SPEED;
      cx = w.wall === 'left' ? b.left + r : b.right - r;
      cy = up ? b.top + r : b.bottom - r;
    } else {
      rushVy = w.wall === 'top' ? -GRIND_RUSH_SPEED : GRIND_RUSH_SPEED;
      const left = tx < f.x;
      slideVx = left ? -GRIND_SPEED : GRIND_SPEED;
      cx = left ? b.left + r : b.right - r;
      cy = w.wall === 'top' ? b.top + r : b.bottom - r;
    }
    const s = this.side(owner);
    if (s.dash) this.endDash(owner);
    s.dash = {
      kind: 'grind', born: this.now, vx: rushVx, vy: rushVy, ms: GRIND_MAX_MS, hit: new Set(), canChain: false,
      chained: false, phase: 'rush', cornerX: cx, cornerY: cy, slideVx, slideVy, tickAt: 0,
      streakFrom: { x: f.x, y: f.y },
    };
    this.avatar(owner)?.play('dash', Math.atan2(rushVy, rushVx));
    this.sfx(owner, 'skate', f.x, 0.9, 0.6);
  }

  /** R: a blur that traces a figure 8 and comes back to where it started. */
  doEight(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (!this.useCharge(owner, s.eight)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.endDash(owner);
    s.dash = {
      kind: 'eight', born: this.now, vx: 0, vy: 0, ms: EIGHT_MS, hit: new Set(), canChain: false, chained: false,
      ox: f.x, oy: f.y, ang, trace: [], streakFrom: { x: f.x, y: f.y },
    };
    if (this.owns(f) && !f.isInvincible) { f.isInvincible = true; s.ownInvincible = true; }
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.55);
    this.sfx(owner, 'skate', f.x, 1.6, 0.4);
  }

  /** F: a spinning jump that sprays sparks; straight after another, a forward flip. */
  doDance(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (!this.useCharge(owner, s.dance)) return;
    const now = this.now;
    const finale = this.finaleReady(owner);
    const flip = !finale && now - s.lastDanceAt < DANCE_COMBO_MS;
    s.lastFlipAt = flip ? now : -1e9;
    s.lastDanceAt = flip || finale ? -1e9 : now;
    if (s.jump?.ownPhase) f.projectilePhase = false;
    const ownPhase = !f.projectilePhase;
    if (ownPhase) f.projectilePhase = true;
    const cdr = { done: false };
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.jump = { born: now, flip, ang, emitted: 0, cdr, ownPhase };
    if (flip) {
      const to = this.clampToArena(f.x + Math.cos(ang) * FLIP_PX, f.y + Math.sin(ang) * FLIP_PX, this.bodyR(f));
      this.endDash(owner);
      s.dash = {
        kind: 'flip', born: now, vx: 0, vy: 0, ms: DANCE_MS, hit: new Set(), canChain: false, chained: false,
        ox: f.x, oy: f.y, tx: to.x, ty: to.y, ang, streakFrom: { x: f.x, y: f.y },
      };
    }
    // Off the fault line: everything it has, in every colour.
    if (finale || this.onFault(owner)) {
      const taken = finale ? new Map<Fighter, number>() : undefined;
      for (let i = 0; i < FAULT_BARRAGE; i++) {
        const a = (i / FAULT_BARRAGE) * Math.PI * 2 + Math.random() * 0.1;
        const v = SPARK_SPEED * (0.9 + Math.random() * 0.9);
        s.sparks.push({
          x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE * 1.5, max: SPARK_LIFE * 1.5,
          color: RAINBOW[i % RAINBOW.length], dmg: this.danceSpark(owner, FAULT_SPARK_DMG), size: 1.5, cdr, taken,
        });
      }
      this.addFx(owner, 'burst', f.x, f.y);
      this.sfx(owner, 'flame-burst', f.x, 1.4, 0.7);
      this.sfx(owner, 'sparkle', f.x, 0.8, 0.6);
    }
    this.avatar(owner)?.play(flip ? 'dash' : 'flex');
    this.sfx(owner, 'jump', f.x, flip ? 1.2 : 1, 0.6);
  }

  /** Q: the fault cracks down the middle of the arena. */
  doFault(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const b = this.api.bounds;
    this.side(owner).fault = { born: this.now, x: b.centerX, seed: Math.random() * 100, slipped: false };
    this.avatar(owner)?.play('slam');
    this.sfx(owner, 'quake', b.centerX, 0.6, 0.7);
    this.sfx(owner, 'electric-charge', b.centerX, 0.5, 0.4);
  }

  private endDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    s.dash = null;
    const f = this.fighter(owner);
    if (d.kind === 'eight' && s.ownInvincible) { f.isInvincible = false; s.ownInvincible = false; }
    if (this.alive(f)) this.setVel(f, 0, 0);
    if (owner === 'player') s.glide = { x: d.vx * 0.35, y: d.vy * 0.35 };
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) this.releaseFlags(owner);
    this.sides = { player: makeSide(), npc: makeSide() };
    this.tosses.clear();
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private releaseFlags(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    if (s.jump?.ownPhase) f.projectilePhase = false;
    if (s.ownInvincible) f.isInvincible = false;
    s.ownInvincible = false;
    if (s.jump) s.jump.ownPhase = false;
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new FrictionAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isFric('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isFric('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isFric('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isFric('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.trail.length || s.zones.length || s.blasts.length || s.streaks.length || s.dash || s.jump
      || s.sparks.length || s.fault || s.fx.length || s.ghosts.length);
  }

  private idle(): boolean {
    if (this.isFric('player') || this.isFric('npc')) return false;
    if (this.tosses.size || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isFric(owner) && this.alive(this.fighter(owner));
      if (!live) this.dropSide(owner);
      else {
        if (this.side(owner).lastHp < 0) this.side(owner).dance.n = this.danceMax(owner);
        this.tickMomentum(owner, dt);
        this.tickDash(owner);
        this.tickJump(owner);
        this.tickTrail(owner);
      }
      const s = this.side(owner);
      this.tickCharges(s.eight, EIGHT_CHARGES, EIGHT_RECHARGE_MS, dt * 1000);
      this.tickCharges(s.dance, this.danceMax(owner), DANCE_RECHARGE_MS, dt * 1000);
      this.tickZones(owner);
      this.tickStreaks(owner);
      this.tickSparks(owner, dt);
      this.tickFault(owner);
      this.tickEffects(owner);
    }
    this.tickTosses();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Friction on this side is gone: everything in flight stops; the marks fade on their own. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    if (s.dash || s.jump) this.releaseFlags(owner);
    s.dash = null;
    s.jump = null;
    s.fault = null;
    s.momentum = 0;
    s.lastX = NaN;
  }

  private tickMomentum(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.lastHp >= 0 && f.hp < s.lastHp) s.momentum = Math.max(0, s.momentum - (this.focus(owner, 'topspeed') ? TOP_HIT_LOSS : MOM_HIT_LOSS));
    s.lastHp = f.hp;
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    let sp = body ? Math.hypot(body.velocity.x, body.velocity.y) : 0;
    if (!this.owns(f) && Number.isFinite(s.lastX)) sp = Math.hypot(f.x - s.lastX, f.y - s.lastY) / Math.max(dt, 0.001);
    if (sp > MOVE_EPS || s.dash || s.jump) {
      s.momentum = Math.min(1, s.momentum + (dt / MOM_FILL_S) * (this.onFault(owner) ? FAULT_MOM_MULT : 1));
    } else {
      s.momentum = Math.max(0, s.momentum - dt / MOM_DRAIN_S);
    }
  }

  private tickDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    const f = this.fighter(owner);
    if (!d) return;
    const now = this.now;
    const el = now - d.born;

    if (d.kind === 'slide' || d.kind === 'grind') {
      // Sparks fizz along the path behind.
      if (Math.hypot(f.x - d.streakFrom.x, f.y - d.streakFrom.y) >= STREAK_STEP) {
        s.streaks.push({ x1: d.streakFrom.x, y1: d.streakFrom.y, x2: f.x, y2: f.y, born: now, seed: Math.random() * 10 });
        d.streakFrom = { x: f.x, y: f.y };
      }
    }

    if (d.kind === 'slide') {
      this.setVel(f, d.vx, d.vy);
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (d.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + this.bodyR(f) + 6) continue;
          d.hit.add(t);
          d.chained = true;
          this.hit(owner, t, SLIDE_HIT_DMG + (this.focus(owner, 'topspeed') ? TOP_SLIDE_DMG * s.momentum : 0));
          this.addFx(owner, 'small', t.x, t.y);
          this.sfx(owner, 'clang', t.x, 1.6, 0.4);
        }
      }
      if (el >= d.ms) {
        const chain = d.chained && d.canChain && this.simulates(owner);
        this.endDash(owner);
        if (chain) {
          const aim = this.aimAt(owner);
          this.startSlide(owner, aim.x, aim.y, false);
          this.relay(owner, `frc-re:${Math.round(aim.x)}:${Math.round(aim.y)}`);
        }
      }
      return;
    }

    if (d.kind === 'grind') {
      const b = this.api.bounds;
      const r = this.bodyR(f) + 4;
      if (d.phase === 'rush') {
        this.setVel(f, d.vx, d.vy);
        const atWall = f.x - b.left <= r || b.right - f.x <= r || f.y - b.top <= r || b.bottom - f.y <= r;
        if (atWall || el > 320) {
          d.phase = 'slide';
          d.vx = d.slideVx ?? 0;
          d.vy = d.slideVy ?? 0;
          this.addFx(owner, 'small', f.x, f.y);
          this.sfx(owner, 'clang', f.x, 0.8, 0.5);
        }
      } else {
        this.setVel(f, d.vx, d.vy);
        if ((d.tickAt ?? 0) <= now) {
          d.tickAt = now + GRIND_TICK_MS;
          this.hitCircle(owner, f.x, f.y, GRIND_R, GRIND_DMG);
          this.sfx(owner, 'skate', f.x, 1.9 + Math.random() * 0.3, 0.25);
        }
        const near = Math.hypot(f.x - (d.cornerX ?? f.x), f.y - (d.cornerY ?? f.y)) < 26
          || (d.vx !== 0 && (d.vx < 0 ? f.x - b.left <= r : b.right - f.x <= r))
          || (d.vy !== 0 && (d.vy < 0 ? f.y - b.top <= r : b.bottom - f.y <= r));
        if (near || el > d.ms) {
          this.endDash(owner);
          this.cornerBurst(owner, f.x, f.y);
        }
      }
      return;
    }

    if (d.kind === 'eight') {
      const k = Math.min(1, el / d.ms);
      const th = k * Math.PI * 2;
      const u = Math.sin(th) * EIGHT_A;
      const v = Math.sin(th) * Math.cos(th) * EIGHT_A * 0.9;
      const c = Math.cos(d.ang ?? 0);
      const sn = Math.sin(d.ang ?? 0);
      const x = (d.ox ?? f.x) + u * c - v * sn;
      const y = (d.oy ?? f.y) + u * sn + v * c;
      this.place(f, x, y);
      this.setVel(f, 0, 0);
      d.trace?.push({ x, y });
      s.ghosts.push({ x, y, born: now });
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (d.hit.has(t) || Math.hypot(t.x - x, t.y - y) > this.bodyR(t) + 22) continue;
          d.hit.add(t);
          this.hit(owner, t, EIGHT_DMG);
          this.addFx(owner, 'small', t.x, t.y);
          this.sfx(owner, 'slash', t.x, 1.5, 0.4);
        }
      }
      if (k >= 1) {
        this.place(f, d.ox ?? f.x, d.oy ?? f.y);
        this.eightLoops(owner, d.ox ?? f.x, d.oy ?? f.y, d.ang ?? 0);
        this.endDash(owner);
      }
      return;
    }

    // Flip: an arc forward; the landing is the jump's.
    const k = Math.min(1, el / d.ms);
    const e = Phaser.Math.Easing.Sine.InOut(k);
    this.place(f, (d.ox ?? f.x) + ((d.tx ?? f.x) - (d.ox ?? f.x)) * e, (d.oy ?? f.y) + ((d.ty ?? f.y) - (d.oy ?? f.y)) * e);
    this.setVel(f, 0, 0);
    if (k >= 1) this.endDash(owner);
  }

  private cornerBurst(owner: Owner, x: number, y: number): void {
    this.addFx(owner, 'burst', x, y);
    this.sfx(owner, 'explosion-medium', x, 1.2, 0.6);
    this.sfx(owner, 'sparkle', x, 0.7, 0.5);
    this.api.scene.cameras.main.shake(110, 0.004);
    const b = this.api.bounds;
    this.hitCircle(owner, x, y, splashOf(this.fighter(owner), CORNER_R), CORNER_DMG, (t) => {
      // Shoved out of the corner, toward the middle.
      if (!this.owns(t)) return;
      const ang = Math.atan2(b.centerY - t.y, b.centerX - t.x);
      this.place(t, t.x + Math.cos(ang) * CORNER_PUSH, t.y + Math.sin(ang) * CORNER_PUSH);
    });
    // A ring of sparks thrown out of the corner.
    const s = this.side(owner);
    for (let i = 0; i < 18; i++) {
      const a = Math.atan2(b.centerY - y, b.centerX - x) + (Math.random() - 0.5) * 1.8;
      const v = 200 + Math.random() * 260;
      s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, max: 0.4, color: FRIC.spark, dmg: 0, size: 1.2, cdr: null });
    }
  }

  private tickJump(owner: Owner): void {
    const s = this.side(owner);
    const j = s.jump;
    if (!j) return;
    const f = this.fighter(owner);
    const now = this.now;
    const k = (now - j.born) / DANCE_MS;
    // Spiral the barrage out over the jump.
    const due = Math.min(DANCE_SPARKS, Math.floor(Math.min(1, k) * DANCE_SPARKS));
    while (j.emitted < due) {
      const i = j.emitted++;
      const a = i * 2.39996 + this.t * 3;
      const v = SPARK_SPEED * (0.8 + Math.random() * 0.4);
      s.sparks.push({
        x: f.x, y: f.y - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE, max: SPARK_LIFE,
        color: i % 3 === 0 ? FRIC.sparkHot : FRIC.spark, dmg: this.danceSpark(owner, SPARK_DMG), size: 1, cdr: j.cdr,
      });
    }
    if (k < 1) return;
    // Landing.
    if (j.ownPhase) f.projectilePhase = false;
    s.jump = null;
    this.sfx(owner, 'land', f.x, 1.1, 0.5);
    if (j.flip) {
      const flipAng = Number.isFinite(j.ang) ? j.ang : 0;
      for (let i = 0; i < FLIP_SPARKS; i++) {
        const a = flipAng + (i / (FLIP_SPARKS - 1) - 0.5) * 2 * FLIP_HALF;
        const v = FLIP_SPARK_SPEED * (0.85 + Math.random() * 0.3);
        s.sparks.push({
          x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE, max: SPARK_LIFE,
          color: i % 2 ? FRIC.sparkOrange : FRIC.sparkHot, dmg: this.danceSpark(owner, FLIP_SPARK_DMG), size: 1.3, cdr: j.cdr,
        });
      }
      this.addFx(owner, 'small', f.x, f.y);
      this.sfx(owner, 'flame-burst', f.x, 1.6, 0.5);
    }
  }

  /** The scratch: lay a point every few px, and look for the new segment crossing an older one. */
  private tickTrail(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    while (s.trail.length && now - s.trail[0].born > TRAIL_LIFE_MS) s.trail.shift();
    if (s.trail.length > TRAIL_MAX) s.trail.splice(0, s.trail.length - TRAIL_MAX);
    const jumped = Number.isFinite(s.lastX) && Math.hypot(f.x - s.lastX, f.y - s.lastY) > TRAIL_BREAK;
    s.lastX = f.x;
    s.lastY = f.y;
    // Off the ground (dancing, flipping): no blade on the floor. The Figure 8's blur still scores it.
    if (s.jump || s.dash?.kind === 'flip') return;
    const p: TPt = { x: f.x, y: f.y + FOOT, born: now, brk: false };
    const last = s.trail[s.trail.length - 1];
    if (!last) { s.trail.push(p); return; }
    const dist = Math.hypot(p.x - last.x, p.y - last.y);
    if (jumped || dist > TRAIL_BREAK) { p.brk = true; s.trail.push(p); return; }
    if (dist < TRAIL_STEP) return;
    // Mid-8 the blur only lays marks; its own loops blow together when it finishes (eightLoops).
    if (s.dash?.kind === 'eight') { s.trail.push(p); return; }
    // Crossing test: the new segment against every older one since the last break (skipping the
    // two right behind it, which always touch).
    const n = s.trail.length;
    let from = 0;
    for (let i = n - 1; i > 0; i--) if (s.trail[i].brk) { from = i; break; }
    for (let j = n - 3; j >= from; j--) {
      const a = s.trail[j];
      const b = s.trail[j + 1];
      if (b.brk) continue;
      const hitPt = segIntersect(last, p, a, b);
      if (!hitPt) continue;
      const poly: Pt[] = [hitPt, ...s.trail.slice(j + 1, n).map((q) => ({ x: q.x, y: q.y }))];
      if (poly.length < 3 || polyArea(poly) < LOOP_MIN_AREA) continue;
      this.enclose(owner, poly);
      // The loop is spent: the scratch carries on from the crossing.
      s.trail = [{ x: hitPt.x, y: hitPt.y, born: now, brk: true }, p];
      return;
    }
    s.trail.push(p);
  }

  /** The finished Figure 8 closes both its lobes at once: each blows like any scratch loop. */
  private eightLoops(owner: Owner, ox: number, oy: number, ang: number): void {
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    const N = 18;
    for (const half of [0, 1]) {
      const poly: Pt[] = [];
      for (let i = 0; i <= N; i++) {
        const th = (half + i / N) * Math.PI;
        const u = Math.sin(th) * EIGHT_A;
        const v = Math.sin(th) * Math.cos(th) * EIGHT_A * 0.9;
        poly.push({ x: ox + u * c - v * sn, y: oy + FOOT + u * sn + v * c });
      }
      this.enclose(owner, poly);
    }
    // Both loops are spent: the scratch carries on fresh from the crossing.
    this.side(owner).trail = [{ x: ox, y: oy + FOOT, born: this.now, brk: true }];
  }

  /** A closed loop: the ground inside blows, then burns. */
  private enclose(owner: Owner, poly: Pt[]): void {
    const s = this.side(owner);
    const now = this.now;
    const cx = poly.reduce((a, q) => a + q.x, 0) / poly.length;
    const cy = poly.reduce((a, q) => a + q.y, 0) / poly.length;
    const gp = poly.map((q) => new Phaser.Geom.Point(q.x, q.y));
    s.blasts.push({ poly: gp, cx, cy, born: now, seed: Math.random() * 10 });
    if (this.focus(owner, 'hotlap')) this.setOffZones(owner);
    while (s.zones.length >= HOT_MAX) s.zones.shift();
    s.zones.push({ poly: gp, cx, cy, born: now, tickAt: now + HOT_TICK_MS, seed: Math.random() * 10, again: 0 });
    this.sfx(owner, 'explosion-medium', cx, 1.1, 0.65);
    this.sfx(owner, 'flame-burst', cx, 0.9, 0.5);
    this.api.scene.cameras.main.shake(100, 0.004);
    for (const t of this.targetsOf(owner)) {
      if (!inPoly(poly, t.x, t.y + FOOT) && !inPoly(poly, t.x, t.y)) continue;
      this.hit(owner, t, this.focus(owner, 'topspeed') ? TOP_LOOP_DMG : LOOP_DMG);
    }
  }

  /** Hot Lap: every patch still burning goes off again. */
  private setOffZones(owner: Owner): void {
    const s = this.side(owner);
    for (const z of s.zones) {
      if (z.again >= LAP_AGAIN_MAX) continue;
      z.again++;
      s.blasts.push({ poly: z.poly, cx: z.cx, cy: z.cy, born: this.now, seed: z.seed });
      for (const t of this.targetsOf(owner)) {
        if (inPoly(z.poly, t.x, t.y + FOOT) || inPoly(z.poly, t.x, t.y)) this.hit(owner, t, LAP_AGAIN_DMG);
      }
    }
  }

  private tickZones(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.zones = s.zones.filter((z) => now - z.born < this.hotMs(owner));
    s.blasts = s.blasts.filter((b) => now - b.born < LOOP_FX_MS);
    for (const z of s.zones) {
      if (now < z.tickAt) continue;
      z.tickAt = now + HOT_TICK_MS;
      for (const t of this.targetsOf(owner)) {
        if (inPoly(z.poly, t.x, t.y + FOOT)) this.hit(owner, t, HOT_DMG, { fireDot: true });
      }
    }
  }

  private tickStreaks(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.streaks = s.streaks.filter((k) => now - k.born < STREAK_MS);
    if (!s.streaks.length || !this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if ((s.streakHitAt.get(t) ?? 0) > now) continue;
      const r = STREAK_R + this.bodyR(t) * 0.5;
      if (!s.streaks.some((k) => distToSeg(t.x, t.y + FOOT * 0.5, k.x1, k.y1, k.x2, k.y2) <= r)) continue;
      s.streakHitAt.set(t, now + STREAK_TICK_MS);
      this.hit(owner, t, STREAK_DMG, { dot: true });
    }
  }

  private tickSparks(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.sparks.length) return;
    const b = this.api.bounds;
    const f = this.fighter(owner);
    const targets = this.simulates(owner) ? this.targetsOf(owner) : [];
    for (let i = s.sparks.length - 1; i >= 0; i--) {
      const sp = s.sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 1 - dt * 1.6;
      sp.vy *= 1 - dt * 1.6;
      let done = sp.life <= 0 || sp.x < b.left || sp.x > b.right || sp.y < b.top || sp.y > b.bottom;
      if (!done && sp.dmg > 0) {
        for (const t of targets) {
          if (Math.hypot(t.x - sp.x, t.y - sp.y) > this.bodyR(t) + 4) continue;
          done = true;
          if (sp.taken) {
            const n = sp.taken.get(t) ?? 0;
            if (n >= SHOW_SPARK_CAP) break;
            sp.taken.set(t, n + 1);
          }
          this.hit(owner, t, sp.dmg);
          if (sp.cdr && !sp.cdr.done && this.alive(f)) {
            // The dance found someone: every other cooldown (and the Figure 8 recharge) −1.5s.
            sp.cdr.done = true;
            f.reduceCooldowns(DANCE_CDR_MS, FRIC_ID.dance);
            if (s.eight.n < EIGHT_CHARGES) this.tickCharges(s.eight, EIGHT_CHARGES, EIGHT_RECHARGE_MS, DANCE_CDR_MS);
            this.sfx(owner, 'ability-ready', f.x, 1.6, 0.35);
          }
          break;
        }
      }
      if (done) s.sparks.splice(i, 1);
    }
    if (s.sparks.length > 260) s.sparks.splice(0, s.sparks.length - 260);
  }

  private tickFault(owner: Owner): void {
    const s = this.side(owner);
    const fl = s.fault;
    if (!fl) return;
    const now = this.now;
    const el = now - fl.born;
    // Sparks spit off the crack as it heats.
    if (!fl.slipped && Math.random() < 0.2 + 0.6 * (el / FAULT_BUILD_MS)) {
      const b = this.api.bounds;
      const y = b.top + Math.random() * b.height;
      const a = (Math.random() < 0.5 ? Math.PI : 0) + (Math.random() - 0.5) * 1.2;
      const v = 120 + Math.random() * 200;
      s.sparks.push({ x: fl.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.35, max: 0.35, color: FRIC.ember, dmg: 0, size: 1, cdr: null });
    }
    if (!fl.slipped && el >= FAULT_BUILD_MS) {
      fl.slipped = true;
      this.addFx(owner, 'slip', fl.x, 0);
      this.sfx(owner, 'quake', fl.x, 0.8, 1);
      this.sfx(owner, 'explosion-large', fl.x, 0.7, 0.6);
      this.api.scene.cameras.main.shake(500, 0.012);
      for (const t of this.targetsOf(owner)) {
        this.hit(owner, t, SLIP_DMG);
        this.toss(owner, t);
      }
    }
    if (el >= FAULT_LIFE_MS) s.fault = null;
  }

  /** Thrown about in a small area: the body's own machine moves it; the AI and WASD are held. */
  private toss(owner: Owner, t: Fighter): void {
    const now = this.now;
    // Online, the victim's own machine moves them (from the replayed Q); this side only deals the knocks.
    const move = this.owns(t);
    if (!move && !this.simulates(owner)) return;
    this.tosses.set(t, { by: owner, move, until: now + TOSS_MS, ax: t.x, ay: t.y, fx: t.x, fy: t.y, tx: t.x, ty: t.y, stepAt: now });
    if (!move) return;
    if (t === this.api.player) this.api.setPlayerYankUntil(now + TOSS_MS);
    else t.earthStunnedUntil = Math.max(t.earthStunnedUntil, now + TOSS_MS);
  }

  private tickTosses(): void {
    const now = this.now;
    for (const [f, ts] of this.tosses) {
      if (!this.alive(f) || now >= ts.until) { this.tosses.delete(f); continue; }
      if (now >= ts.stepAt) {
        ts.fx = f.x;
        ts.fy = f.y;
        const a = Math.random() * Math.PI * 2;
        const d = TOSS_R * (0.4 + Math.random() * 0.6);
        ts.tx = ts.ax + Math.cos(a) * d;
        ts.ty = ts.ay + Math.sin(a) * d;
        ts.stepAt = now + TOSS_STEP_MS;
        this.hit(ts.by, f, TOSS_DMG);
      }
      if (!ts.move) continue;
      const k = Phaser.Math.Easing.Quadratic.Out(1 - (ts.stepAt - now) / TOSS_STEP_MS);
      this.place(f, ts.fx + (ts.tx - ts.fx) * k, ts.fy + (ts.ty - ts.fy) * k);
      this.setVel(f, 0, 0);
    }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.fx = s.fx.filter((e) => now - e.born < (e.kind === 'slip' ? SLIP_FX_MS : FX_MS));
    s.ghosts = s.ghosts.filter((g) => now - g.born < 220);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      if (s.fault) {
        const el = now - s.fault.born;
        const k = Math.min(1, el / FAULT_BUILD_MS);
        const fade = Math.min(1, (FAULT_LIFE_MS - el) / 600, el / 200);
        const shift = s.fault.slipped ? Math.min(1, (el - FAULT_BUILD_MS) / 250) * 14 : 0;
        drawFault(gg, col, s.fault.x, b.top, b.bottom, k, s.fault.slipped, shift, t, s.fault.seed, fade);
      }
      for (const z of s.zones) {
        const a = Math.min(1, (this.hotMs(owner) - (now - z.born)) / 600);
        drawHotZone(gg, col, z.poly, z.cx, z.cy, t, a, z.seed);
      }
      drawScratches(gg, col, s.trail, now, TRAIL_LIFE_MS);
      for (const k of s.streaks) drawSparkStreak(gg, col, k.x1, k.y1, k.x2, k.y2, t, 1 - (now - k.born) / STREAK_MS, k.seed);
      for (const bl of s.blasts) drawLoopBlast(ag, col, bl.poly, bl.cx, bl.cy, (now - bl.born) / LOOP_FX_MS, bl.seed);

      const d = s.dash;
      if (d?.kind === 'eight' && d.trace) drawEightTrace(gg, col, d.trace, 1);
      for (const g of s.ghosts) drawBlurGhost(ag, col, g.x, g.y, 1 - (now - g.born) / 220);
      if (d && (d.kind === 'slide' || d.kind === 'grind') && this.alive(f)) {
        drawDashLines(ag, col, f.x, f.y, Math.atan2(d.vy, d.vx), 0.9);
      }
      for (const sp of s.sparks) drawSpark(ag, col, sp.x, sp.y, sp.vx, sp.vy, 1 - sp.life / sp.max, sp.color, sp.size);

      for (const e of s.fx) {
        if (e.kind === 'slip') drawSlipShock(ag, col, e.x, b.top, b.bottom, (now - e.born) / SLIP_FX_MS, b.width);
        else drawBurst(ag, col, e.x, e.y, e.kind === 'burst' ? splashOf(this.fighter(owner), CORNER_R) : 40, (now - e.born) / FX_MS, e.seed);
      }
      if (this.isFric(owner) && this.alive(f) && f.visible) drawMomentumArc(gg, col, f.x, f.y, s.momentum, f.alpha);
    }

    for (const [f, ts] of this.tosses) {
      if (f.visible) drawTossed(ag, this.col(ts.by), f.x, f.y, t, Math.min(1, (ts.until - now) / 300));
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const aim = this.aimAt(owner);
      const ang = Math.atan2(aim.y - f.y, aim.x - f.x);
      av.setFacing(ang);
      av.setMastered(false);
      const grinding = s.dash?.kind === 'grind' && s.dash.phase === 'slide';
      av.setHold(s.jump || grinding ? 'ride' : null, ang);
      if (av instanceof FrictionAvatar) {
        av.momentum = s.momentum;
        av.grinding = grinding;
        av.blur = s.dash?.kind === 'eight';
        av.air = s.jump ? Math.sin(Math.min(1, (this.now - s.jump.born) / DANCE_MS) * Math.PI) : 0;
        if (s.jump) av.spin += (delta / 1000) * (s.jump.flip ? 16 : 22);
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isFric('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;
    const tossed = !!this.tosses.get(p)?.move;

    if (pointer.leftButtonDown() && !tossed && s.dash?.kind !== 'eight') p.castAbility(FRIC_ID.slide, ctx());
    if (just(eKey) && !tossed && this.canGrind() && !s.dash) p.castAbility(FRIC_ID.grind, ctx());
    if (just(rKey) && s.eight.n > 0 && s.dash?.kind !== 'eight') p.castAbility(FRIC_ID.eight, ctx());
    if (just(fKey) && s.dance.n > 0 && !tossed) p.castAbility(FRIC_ID.dance, ctx());
    if (just(qKey) && !s.fault) p.castAbility(FRIC_ID.fault, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    if (!this.isFric(owner)) return 1;
    return 1 + (this.focus(owner, 'topspeed') ? TOP_SPEED : MOM_SPEED) * this.side(owner).momentum + (this.onFault(owner) ? FAULT_SPEED : 0);
  }

  /**
   * The player skates: WASD sets where the glide is heading and the velocity eases toward it
   * (quicker on the fault line). A dash, the grind or the blur drive the body outright.
   */
  playerVelocity(speed: number): { vx: number; vy: number } | null {
    if (!this.isFric('player')) return null;
    const p = this.api.player;
    const s = this.sides.player;
    if (!this.alive(p)) { s.glide = { x: 0, y: 0 }; return null; }
    if (this.tosses.get(p)?.move) { s.glide = { x: 0, y: 0 }; return { vx: 0, vy: 0 }; }
    const d = s.dash;
    if (d) {
      if (d.kind === 'eight' || d.kind === 'flip') return { vx: 0, vy: 0 };
      return { vx: d.vx, vy: d.vy };
    }
    const { wKey, aKey, sKey, dKey } = this.api;
    let vx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
    let vy = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
    if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }
    if (p.invertedControlsUntil > this.now) { vx = -vx; vy = -vy; }
    const dt = Math.min(0.05, this.api.scene.game.loop.delta / 1000);
    const rate = this.onFault('player') ? FAULT_ACCEL : GLIDE_ACCEL;
    const k = 1 - Math.exp(-rate * dt);
    s.glide.x += (vx * speed - s.glide.x) * k;
    s.glide.y += (vy * speed - s.glide.y) * k;
    if (!vx && !vy && Math.hypot(s.glide.x, s.glide.y) < 6) s.glide = { x: 0, y: 0 };
    return { vx: s.glide.x, vy: s.glide.y };
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    return !!me && (!!this.tosses.get(me)?.move || (this.isFric('player') && !!this.sides.player.dash));
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n) return false;
    if (this.tosses.get(n)?.move) return true;
    return this.isFric('npc') && !!this.sides.npc.dash;
  }

  getCharges(abilityId: string): AbilityCharges | null {
    const s = this.sides.player;
    if (abilityId === FRIC_ID.eight) return { have: s.eight.n, max: EIGHT_CHARGES, next: s.eight.prog / EIGHT_RECHARGE_MS };
    if (abilityId === FRIC_ID.dance) return { have: s.dance.n, max: this.danceMax('player'), next: s.dance.prog / DANCE_RECHARGE_MS };
    return null;
  }

  getBarRatio(abilityId: string): number | null {
    const s = this.sides.player;
    if (abilityId === FRIC_ID.eight) return Math.min(1, (s.eight.n + s.eight.prog / EIGHT_RECHARGE_MS) / EIGHT_CHARGES);
    if (abilityId === FRIC_ID.dance) return Math.min(1, (s.dance.n + s.dance.prog / DANCE_RECHARGE_MS) / this.danceMax('player'));
    return null;
  }

  /** Online pseudo-casts: anything `frc-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('frc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    if (parts[0] === 'frc-re' && this.isFric('npc')) this.startSlide('npc', this.api.width - n(1), n(2), false);
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Build-up → loop: skate a ring round the target so the scratch closes on them (npcLoopSteer).
  //   Spark Slide → re-dash: slide when the target is on the line, so it goes through and again.
  //   Wall Grind → corner burst: grind only when the corner (or the wall) it ends at has the target.
  //   Spark Dance → cooldowns: dance with the target inside the spray, so a spark lands and refunds.
  //   Spark Dance ×2 → flip: the second charge straight after, when the target is ahead in the cone.
  //   Showstopper focus: a third dance straight after the flip is the barrage.
  //   Final Fault → ride + barrage: skate to the line and dance off it.

  /** Where to steer to keep tracing a ring round the target (always the same way round). */
  npcLoopSteer(t: Fighter): Pt {
    const n = this.api.npc;
    const r = 120;
    const cur = Math.atan2(n.y - t.y, n.x - t.x);
    const next = cur + 0.9;
    return this.clampToArena(t.x + Math.cos(next) * r, t.y + Math.sin(next) * r, 40);
  }

  /** The target stands on the slide's line, close enough to go through. */
  npcSlideThrough(t: Fighter): boolean {
    const n = this.api.npc;
    return Math.hypot(t.x - n.x, t.y - n.y) <= SLIDE_PX - 20;
  }

  /** Wall Grind would pay: the aim point that sends the grind toward a corner near the target, or null. */
  npcGrindAim(t: Fighter): Pt | null {
    const n = this.api.npc;
    const w = this.nearWall(n);
    if (!w) return null;
    const b = this.api.bounds;
    const corners = w.wall === 'left' || w.wall === 'right'
      ? [{ x: w.wall === 'left' ? b.left : b.right, y: b.top }, { x: w.wall === 'left' ? b.left : b.right, y: b.bottom }]
      : [{ x: b.left, y: w.wall === 'top' ? b.top : b.bottom }, { x: b.right, y: w.wall === 'top' ? b.top : b.bottom }];
    for (const c of corners) {
      const alongWall = distToSeg(t.x, t.y, n.x, n.y, c.x, c.y) <= GRIND_R + this.bodyR(t) + GRIND_REACH * 0.5;
      if (Math.hypot(t.x - c.x, t.y - c.y) <= CORNER_R + this.bodyR(t) - 10 || alongWall) return { x: c.x, y: c.y };
    }
    return null;
  }

  /** The dance's sparks would reach the target. */
  npcDanceWorth(t: Fighter): boolean {
    const n = this.api.npc;
    return Math.hypot(t.x - n.x, t.y - n.y) <= SPARK_SPEED * SPARK_LIFE * 0.7;
  }

  /** A second dance now would flip into a cone that covers the target. */
  npcFlipWorth(t: Fighter): boolean {
    const s = this.sides.npc;
    if (s.dance.n <= 0 || this.now - s.lastDanceAt >= DANCE_COMBO_MS) return false;
    const n = this.api.npc;
    return Math.hypot(t.x - n.x, t.y - n.y) <= FLIP_PX + FLIP_SPARK_SPEED * SPARK_LIFE * 0.6;
  }

  /** A live fault the bot should get onto for the barrage: the point on the line, or null. */
  npcFaultSpot(): Pt | null {
    const fl = this.sides.npc.fault;
    if (!fl || this.sides.npc.dance.n <= 0) return null;
    const n = this.api.npc;
    return { x: fl.x, y: n.y };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    if (s.dash) return null;

    if (!b.skipSpecials) {
      if (!s.fault) { const c = cast(FRIC_ID.fault); if (c) return c; }
      if (this.npcFlipWorth(t)) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      if (this.finaleReady('npc') && s.dance.n > 0 && b.dist < 300) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      // On the fault line: dance for the barrage.
      if (s.fault && this.onFault('npc') && s.dance.n > 0 && b.dist < 420) {
        const c = cast(FRIC_ID.dance, t.x, t.y);
        if (c) return c;
      }
      if (this.npcDanceWorth(t) && s.dance.n > 0 && !s.jump) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      const grind = this.npcGrindAim(t);
      if (grind) { const c = cast(FRIC_ID.grind, grind.x, grind.y); if (c) return c; }
      // Figure 8 through them at close range (and out of trouble when hurt).
      if (s.eight.n > 0 && (b.dist < EIGHT_A + this.bodyR(t) || (b.hpRatio < 0.35 && b.dist < 200))) {
        const c = cast(FRIC_ID.eight, t.x, t.y);
        if (c) return c;
      }
    }
    if (this.npcSlideThrough(t)) { const c = cast(FRIC_ID.slide, t.x, t.y); if (c) return c; }
    // Steering: get on a live fault line, else skate rings round the target to close the scratch.
    const spot = this.npcFaultSpot();
    if (spot && Math.abs(b.self.x - spot.x) > FAULT_RIDE_W * 0.6) b.moveToward(spot.x, spot.y, 8);
    else if (b.dist < 260) { const p = this.npcLoopSteer(t); b.moveToward(p.x, p.y, 6); }
    else b.moveToward(t.x, t.y, 180);
    return null;
  }
}
