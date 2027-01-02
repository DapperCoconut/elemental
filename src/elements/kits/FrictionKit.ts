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
  drawBlurGhost, drawBurst, drawDashLines, drawEightTrace, drawHotZone, drawLoopBlast,
  drawMomentumArc, drawScratches, drawSpark, drawSparkStreak,
} from './FrictionVisuals';
import {
  SUSP, TAG_KINDS, drawChasm, drawDeepCut, drawHotScratch, drawLift, drawMagmaBlast, drawMagmaBomb, drawMagmaPool, drawMagmaSplat,
  drawPark, drawRedZone, drawSprayCloud, drawSuspenseAura, drawSuspenseBurst, drawSuspenseCard, drawTagBoost, drawTagLit, drawWipeout, paintTag,
} from './FrictionUpgradeVisuals';
import {
  Berm, FloorLine, Park, Pt, along, closeOnLines, distToSeg, inPoly, layPark, nearestOn, onBerm, packPts, pathLen, polyArea,
  railFrom, segIntersect, thin, unpackPts,
} from './FrictionLines';

const BOTH: Owner[] = ['player', 'npc'];

export const FRICTION_ELEMENT_ID = 'friction';
export const FRIC_ID = {
  slide: 'fric-slide',
  grind: 'fric-grind',
  eight: 'fric-eight',
  dance: 'fric-dance',
  fault: 'fric-fault',
};
/** The mastery ability (C). */
export const FRIC_TAG_ID = 'fric-tag';

/** What the kit needs from ArenaScene besides the shared adapter: the mastery. */
export interface FrictionExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

// ── Build-up (passive) ────────────────────────────────────────────────────────
/** Scratches are laid at the blades, this far below the body's centre. */
const FOOT = 16;
const TRAIL_STEP = 12;
const TRAIL_LIFE_MS = 12000;
const TRAIL_MAX = 900;
/** A jump bigger than this between frames is a teleport: the scratch breaks there. */
const TRAIL_BREAK = 90;
/** A loop smaller than this (px²) is a wobble, not an enclosure. */
const LOOP_MIN_AREA = 3600;
const LOOP_DMG = 44;
const LOOP_FX_MS = 560;
const HOT_MS = 4500;
const HOT_TICK_MS = 500;
const HOT_DMG = 4;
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
const EIGHT_A = 82;
/** How fat its lobes are, against how long. */
const EIGHT_FAT = 1.5;
const EIGHT_REACH = 28;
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

// ── Final Fault (Q) ───────────────────────────────────────────────────────────
const FAULT_MS = 10000;
const FAULT_OPEN_MS = 450;
/** Tearing open hurts whoever is standing on it. */
const FAULT_OPEN_R = 46;
const FAULT_OPEN_DMG = 20;
/** A loop closed on the fault. */
const MAGMA_DMG = 85;
const MAGMA_FX_MS = 1000;
const MAGMA_HOT_MS = 6000;
const MAGMA_HOT_DMG = 8;
/** The clods it throws: how many, and how many of one eruption's can land on the same body. */
const BOMBS = 7;
const BOMB_MAX = 3;
const BOMB_DMG = 22;
const BOMB_R = 58;
const BOMB_MS = 620;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** Suspense (Click+): a ready ability left alone starts to fill after this long, and is full this much later. */
const SUSP_WAIT_MS = 600;
const SUSP_FULL_MS = 4000;
/** What a full one is worth. A loop, which hits everyone in it, gets half the damage. */
const SUSP_DMG = 1;
const SUSP_SPEED = 0.5;
const SUSP_CDR = 0.4;
/** Deep Grind (E+): hold E this long next to a wall before it cuts instead of grinding. */
const CUT_HOLD_MS = 180;
const CUT_SLOW = 0.45;
const CUT_MAX = 2;
const CUT_MIN_PX = 70;
const CUT_MAX_PX = 1100;
/** The clover (R+): another 8 this soon after one turns a quarter from it. */
const CLOVER_CHARGES = 3;
const CLOVER_MS = 1200;
/** Pickpocket (F+). */
const PICK_CHARGES = 1;
const PICK_MS = 1500;
const PICK_BODIES = 3;
const LIFT_MS = 520;
/** Mountain Range (Q+): a berm's speed, and momentum round it. */
const BERM_SPEED = 1.4;
const BERM_MOM_MULT = 3;
const PARK_RISE_MS = 450;

// ── Mastery ───────────────────────────────────────────────────────────────────
/** Burnout: momentum goes this far past full, for this long at most. */
const RED_MAX = 1.3;
const RED_MS = 5000;
const RED_LOOP_MULT = 1.5;
const RED_SPENT = 0.8;
const RED_TRAIL_MS = 4000;
const RED_TRAIL_R = 16;
const RED_TRAIL_DMG = 3;
const RED_TICK_MS = 500;
/** Tag: its cooldown, and what circling one is worth (`tagBuff`). */
const TAG_CD_MS = 10000;
const TAG_BOOST_MS = 8000;
const TAG_STACKS = 5;
/** Never goes away; this is only a guard on the drawing. */
const TAG_KEEP = 40;

// Focuses
/** Hot Lap: closing a loop sets off every patch still burning, each patch this many times at most. */
const LAP_HOT_MS = 8000;
const LAP_AGAIN_DMG = 22;
const LAP_AGAIN_MAX = 2;
const LAP_SPARK_MULT = 0.5;
/** Top Speed: momentum counts for more, in the legs and in the slide. */
const TOP_SPEED = 0.8;
const TOP_SLIDE_DMG = 12;
const TOP_LOOP_DMG = 28;
const TOP_HIT_LOSS = 0.5;
/** Showstopper: dance, flip, then a barrage. No one body eats more than this many of its sparks. */
const SHOW_CHARGES = 3;
const SHOW_BARRAGE = 64;
const SHOW_SPARK_DMG = 5;
const SHOW_SPARK_CAP = 12;

const FX_MS = 520;

/** `hot`: laid in the red, so it burns for a while. */
interface TPt extends TrailPt { brk: boolean; hot?: boolean }

interface Zone { poly: Phaser.Geom.Point[]; cx: number; cy: number; born: number; tickAt: number; seed: number; /** Hot Lap: times it has gone off again. */ again: number; magma: boolean; ms: number; /** For the floor's hazard table. */ owner: Owner; x: number; y: number; r: number }
interface Blast { poly: Phaser.Geom.Point[]; cx: number; cy: number; born: number; seed: number; magma: boolean }
interface Streak { x1: number; y1: number; x2: number; y2: number; born: number; seed: number; dmg: number }
/** A clod of magma on its way to where it lands. */
interface Bomb { x0: number; y0: number; x: number; y: number; born: number; lands: number; seed: number; mult: number; taken: Map<Fighter, number> }
interface Cut { pts: Pt[]; seed: number; len: number }
interface Tag { x: number; y: number; kind: number; until: number; gfx: Phaser.GameObjects.Graphics }
interface Ride { berm: Berm; dir: 1 | -1; keys: string }

interface Dash {
  kind: 'slide' | 'grind' | 'eight' | 'flip';
  born: number;
  vx: number;
  vy: number;
  ms: number;
  hit: Set<Fighter>;
  canChain: boolean;
  chained: boolean;
  /** Suspense it was let go with, 0…1. */
  susp: number;
  /** Grind: rushing to the rail, then along `way` to its end, `run` px so far. */
  phase?: 'rush' | 'slide';
  way?: Pt[];
  run?: number;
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

/** What one dance has paid out: its own refund, and whose cooldowns it has lifted. */
interface Cdr { done: boolean; robbed: Set<Fighter> }
interface Jump { born: number; flip: boolean; ang: number; emitted: number; cdr: Cdr; ownPhase: boolean; susp: number }
interface Spark {
  x: number; y: number; vx: number; vy: number; life: number; max: number; color: number; dmg: number;
  size: number; cdr: Cdr | null;
  /** Showstopper: how many of this barrage each body has taken. */
  taken?: Map<Fighter, number>;
}
interface Fault extends FloorLine { born: number; x: number; seed: number; mult: number; park: Park | null }
type FxKind = 'burst' | 'small' | 'splat' | 'susp' | 'lift' | 'wipe' | 'spray';
/** `power`: a suspense burst's strength. `to`: who a lifted watch flies to. */
interface Fx { x: number; y: number; born: number; seed: number; kind: FxKind; power: number; to?: Fighter }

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
  bombs: Bomb[];
  /** Suspense: since when each ability has been ready and left alone (0: it is not). */
  idleSince: Map<string, number>;
  /** When E went down, while it may still turn into a cut. */
  eDown: number;
  cutting: Cut | null;
  cuts: Cut[];
  toldCutAt: number;
  /** The last Figure 8: when it ended, and its heading. */
  lastEight: { at: number; ang: number } | null;
  /** R pressed again in the middle of one. */
  nextEight: boolean;
  ride: Ride | null;
  noRideUntil: number;
  /** Burnout: how long it has been in the red. */
  redMs: number;
  redHitAt: Map<Fighter, number>;
  tags: Tag[];
  tagAt: number;
}

const makeSide = (): Side => ({
  trail: [], zones: [], blasts: [], streaks: [], momentum: 0, lastHp: -1, lastX: NaN, lastY: NaN,
  glide: { x: 0, y: 0 }, dash: null,
  eight: { n: EIGHT_CHARGES, prog: 0 }, dance: { n: DANCE_CHARGES, prog: 0 }, lastDanceAt: -1e9, lastFlipAt: -1e9,
  jump: null, sparks: [], fault: null, fx: [], ghosts: [], streakHitAt: new Map(), ownInvincible: false,
  bombs: [], idleSince: new Map(), eDown: 0, cutting: null, cuts: [], toldCutAt: 0, lastEight: null, nextEight: false, ride: null, noRideUntil: 0,
  redMs: 0, redHitAt: new Map(), tags: [], tagAt: 0,
});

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
 * - **Final Fault** — for 10s a chasm runs down the middle of the arena. It is a line on the floor like a scratch that never
 *   fades: skate away from it and back and the ground between blows, packed with magma, and throws clods that blow again.
 *   Wall Grind rides it like a wall.
 *
 * Everything a loop can close on or a grind can ride is a `FloorLine` (`FrictionLines.ts`): `lines` and `rails` are the lists.
 *
 * Upgrades: **Suspense** (`idleSince`, spent by `spend`), **Deep Grind** (hold E: `cutting`, then `cuts`, for the match),
 * **the clover** (an 8 soon after an 8 turns a quarter), **Pickpocket** (`lift`), **Mountain Range** (`Fault.park`).
 * Mastery: **Burnout** (momentum past 1, `redMs`) and **Tag** (C: `tags`; a loop round one is `encircle`).
 *
 * Online: everything replays from the cast (the replica is drawn, the owner's sim hits). What a replica could only guess at is
 * told, to a co-op ally as well: `frc-re` the chained re-dash, `frc-lp` a closed loop, `frc-ct` a deep cut, `frc-su` Suspense let
 * go, `frc-tg` a tag. `frc-st` lifts the victim's cooldowns on their own machine.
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
  private cardGfx: Phaser.GameObjects.Graphics | null = null;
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
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isFric(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasTag(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === FRIC_TAG_ID;
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player') this.api.addMasteryStat(key, n); }
  private danceMax(owner: Owner): number { return (this.focus(owner, 'showstopper') ? SHOW_CHARGES : DANCE_CHARGES) + (this.up(owner, 'f') ? PICK_CHARGES : 0); }
  private eightMax(owner: Owner): number { return this.up(owner, 'r') ? CLOVER_CHARGES : EIGHT_CHARGES; }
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
  /** `relay`, but a co-op ally hears it as well. */
  private tell(owner: Owner, id: string): void { if (owner === 'player' && this.api.isOnline) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Friction hit on a body goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    dmg *= this.tagBuff(owner).dmg;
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
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    body.updateFromGameObject();
    // Or the physics adds this step on top of itself after the frame.
    body.prevFrame.copy(body.position);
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

  private addFx(owner: Owner, kind: FxKind, x: number, y: number, power = 1, to?: Fighter): void {
    this.side(owner).fx.push({ x, y, born: this.now, seed: Math.random() * 10, kind, power, to });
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

  // ── Lines and rails ────────────────────────────────────────────────────────

  private park(owner: Owner): Park | null { return this.side(owner).fault?.park ?? null; }

  /** What a scratch can close a loop on: the open fault, and finished deep cuts. */
  private lines(owner: Owner): FloorLine[] {
    const s = this.side(owner);
    return s.fault && this.now - s.fault.born > FAULT_OPEN_MS * 0.6 ? [s.fault, ...s.cuts] : s.cuts;
  }

  /** The way Wall Grind would go from where a body is, as places for its centre: the nearest wall, fault, cut or bar. */
  private railAt(owner: Owner, f: Fighter, ax: number, ay: number): Pt[] | null {
    let best: Pt[] | null = null;
    let bd = GRIND_REACH;
    const b = this.api.bounds, r = this.bodyR(f) + 2;
    const l = b.left + r, rt = b.right - r, tp = b.top + r, bt = b.bottom - r;
    for (const [d, x0, y0, x1, y1] of [
      [f.x - b.left, l, f.y, l, ay < f.y ? tp : bt], [b.right - f.x, rt, f.y, rt, ay < f.y ? tp : bt],
      [f.y - b.top, f.x, tp, ax < f.x ? l : rt, tp], [b.bottom - f.y, f.x, bt, ax < f.x ? l : rt, bt],
    ]) if (d < bd || (!best && d <= bd)) { bd = d; best = [{ x: x0, y: y0 }, { x: x1, y: y1 }]; }
    const s = this.side(owner);
    for (const line of [...(s.fault ? [s.fault] : []), ...s.cuts, ...(this.park(owner)?.bars ?? [])]) {
      const d = nearestOn(line, f.x, f.y + FOOT).d;
      if (d >= bd) continue;
      bd = d;
      best = railFrom(line, f.x, f.y + FOOT, ax, ay + FOOT).map((q) => this.clampToArena(q.x, q.y - FOOT, r));
    }
    return best;
  }

  /** Whether Wall Grind can be cast (the local player). */
  canGrind(): boolean {
    const p = this.api.player;
    return this.alive(p) && !!this.railAt('player', p, p.x, p.y);
  }

  /** The berm a side's blades are on, if the park is up. */
  private bermAt(owner: Owner): Berm | null {
    const park = this.park(owner), f = this.fighter(owner);
    return (park && this.alive(f) && park.berms.find((m) => onBerm(m, f.x, f.y + FOOT) !== null)) || null;
  }

  // ── Suspense (Click+) ──────────────────────────────────────────────────────

  private tickSuspense(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.simulates(owner) || !this.up(owner, 'click')) { if (s.idleSince.size) s.idleSince.clear(); return; }
    for (const id of Object.values(FRIC_ID)) {
      const ready = id === FRIC_ID.eight ? s.eight.n > 0 : id === FRIC_ID.dance ? s.dance.n > 0 : f.getCooldownRatio(id) >= 1;
      if (!ready) s.idleSince.set(id, 0);
      else if (!s.idleSince.get(id)) s.idleSince.set(id, this.now);
    }
  }

  /** How much suspense an ability holds, 0…1. */
  suspense(owner: Owner, id: string): number {
    const since = this.side(owner).idleSince.get(id);
    return since ? Phaser.Math.Clamp((this.now - since - SUSP_WAIT_MS) / SUSP_FULL_MS, 0, 1) : 0;
  }

  /** The ability is cast: let its suspense go. The next cooldown is shorter for it, and the caller makes the attack stronger. */
  private spend(owner: Owner, id: string): number {
    const k = this.suspense(owner, id), s = this.side(owner), f = this.fighter(owner);
    s.idleSince.set(id, 0);
    if (k < 0.05) return 0;
    if (id === FRIC_ID.eight) s.eight.prog += EIGHT_RECHARGE_MS * SUSP_CDR * k;
    else if (id === FRIC_ID.dance) s.dance.prog += DANCE_RECHARGE_MS * SUSP_CDR * k;
    else if (id === FRIC_ID.fault) {
      const q = f.element.abilities.find((a) => a.id === id);
      if (q) f.addUltCharge(f.ultCost(q) * SUSP_CDR * k);
    } else f.scaleStampedCooldown(id, 1 - SUSP_CDR * k);
    this.letGo(owner, k);
    this.tell(owner, `frc-su:${Math.round(k * 100)}`);
    return k;
  }
  private letGo(owner: Owner, k: number): void {
    const f = this.fighter(owner);
    this.addFx(owner, 'susp', f.x, f.y, k);
    this.sfx(owner, 'electric-charge', f.x, 1.6, 0.3 + 0.3 * k);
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

  // ── Tag (C) ────────────────────────────────────────────────────────────────

  /** What the tags circled lately are worth: the first is a lot, and every further one adds to it. */
  private tagBuff(owner: Owner): { n: number; dmg: number; speed: number; cd: number } {
    const tags = this.side(owner).tags;
    let n = 0;
    for (const g of tags) if (g.until > this.now) n++;
    n = Math.min(TAG_STACKS, n);
    return n ? { n, dmg: 1.2 + 0.1 * n, speed: 1.2 + 0.05 * n, cd: 0.8 - 0.05 * n } : { n: 0, dmg: 1, speed: 1, cd: 1 };
  }

  /** C: spray a piece where you stand. It stays for the match. */
  doTag(owner: Owner): boolean {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f) || !this.hasTag(owner) || this.now < s.tagAt) return false;
    const last = s.tags[s.tags.length - 1]?.kind ?? -1;
    const kind = last < 0 ? Math.floor(Math.random() * TAG_KINDS) : (last + 1 + Math.floor(Math.random() * (TAG_KINDS - 1))) % TAG_KINDS;
    s.tagAt = this.now + TAG_CD_MS * this.tagBuff(owner).cd;
    this.layTag(owner, kind, f.x, f.y + FOOT);
    this.tell(owner, `frc-tg:${kind}:${Math.round(f.x)}:${Math.round(f.y + FOOT)}`);
    return true;
  }

  private layTag(owner: Owner, kind: number, x: number, y: number): void {
    const s = this.side(owner);
    const gfx = this.api.scene.add.graphics().setDepth(2.4).setPosition(x, y).setAngle((Math.random() - 0.5) * 16);
    paintTag(gfx, this.col(owner), kind);
    s.tags.push({ x, y, kind, until: 0, gfx });
    while (s.tags.length > TAG_KEEP) s.tags.shift()?.gfx.destroy();
    this.addFx(owner, 'spray', x, y);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'smoke', x, 1.7, 0.6);
  }

  /** A loop has closed: every tag inside it pays out. */
  private encircle(owner: Owner, poly: Pt[]): void {
    const now = this.now;
    let n = 0;
    for (const g of this.side(owner).tags) if (inPoly(poly, g.x, g.y)) { g.until = now + TAG_BOOST_MS; n++; }
    if (!n) return;
    this.stat(owner, 'tagged', n);
    this.sfx(owner, 'sparkle', this.fighter(owner).x, 1.3, 0.6);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a dash along the aim that leaves sparks; through an enemy, it goes again. */
  doSlide(owner: Owner, tx: number, ty: number): void {
    this.startSlide(owner, tx, ty, true, this.spend(owner, FRIC_ID.slide));
  }

  private startSlide(owner: Owner, tx: number, ty: number, canChain: boolean, susp = 0): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    if (s.dash) this.endDash(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const v = (SLIDE_PX / (SLIDE_MS / 1000)) * (1 + SUSP_SPEED * susp);
    s.dash = {
      kind: 'slide', born: this.now, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, ms: SLIDE_MS,
      hit: new Set(), canChain, chained: false, susp, streakFrom: { x: f.x, y: f.y },
    };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'skate', f.x, 1.3, 0.55);
    this.sfx(owner, 'zap', f.x, 1.8, 0.25);
  }

  /** E: rush to the nearest rail (a wall, the fault, a deep cut, a bar), then grind along it to its end. */
  doGrind(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const way = this.railAt(owner, f, tx, ty);
    if (!way) return;
    const s = this.side(owner);
    const susp = this.spend(owner, FRIC_ID.grind);
    this.endDash(owner);
    const ang = Math.atan2(way[0].y - f.y, way[0].x - f.x);
    s.dash = {
      kind: 'grind', born: this.now, vx: Math.cos(ang) * GRIND_RUSH_SPEED, vy: Math.sin(ang) * GRIND_RUSH_SPEED, ms: GRIND_MAX_MS, hit: new Set(),
      canChain: false, chained: false, susp, phase: 'rush', way, run: 0, tickAt: 0, ox: f.x, oy: f.y, streakFrom: { x: f.x, y: f.y },
    };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'skate', f.x, 0.9, 0.6);
  }

  /** R: a blur that traces a figure 8 and comes back to where it started. */
  doEight(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const susp = this.spend(owner, FRIC_ID.eight);
    if (!this.useCharge(owner, s.eight)) return;
    const turned = this.cloverNext(owner);
    const ang = turned ?? Math.atan2(ty - f.y, tx - f.x);
    s.nextEight = false;
    this.endDash(owner);
    s.dash = {
      kind: 'eight', born: this.now, vx: 0, vy: 0, ms: EIGHT_MS / (1 + SUSP_SPEED * susp), hit: new Set(), canChain: false, chained: false, susp,
      ox: f.x, oy: f.y, ang, trace: [], streakFrom: { x: f.x, y: f.y },
    };
    if (this.owns(f) && !f.isInvincible) { f.isInvincible = true; s.ownInvincible = true; }
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.55);
    this.sfx(owner, 'skate', f.x, 1.6, 0.4);
  }

  /** The clover (R+): the heading of an 8 cast now, if it follows another closely enough to turn a quarter from it. */
  private cloverNext(owner: Owner): number | null {
    const last = this.side(owner).lastEight;
    return last && this.up(owner, 'r') && this.now - last.at < CLOVER_MS ? last.ang + Math.PI / 2 : null;
  }

  /** F: a spinning jump that sprays sparks; straight after another, a forward flip. */
  doDance(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const susp = this.spend(owner, FRIC_ID.dance);
    if (!this.useCharge(owner, s.dance)) return;
    const now = this.now;
    const finale = this.finaleReady(owner);
    const flip = !finale && now - s.lastDanceAt < DANCE_COMBO_MS;
    s.lastFlipAt = flip ? now : -1e9;
    s.lastDanceAt = flip || finale ? -1e9 : now;
    if (s.jump?.ownPhase) f.projectilePhase = false;
    const ownPhase = !f.projectilePhase;
    if (ownPhase) f.projectilePhase = true;
    const cdr: Cdr = { done: false, robbed: new Set() };
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.jump = { born: now, flip, ang, emitted: 0, cdr, ownPhase, susp };
    if (flip) {
      const to = this.clampToArena(f.x + Math.cos(ang) * FLIP_PX, f.y + Math.sin(ang) * FLIP_PX, this.bodyR(f));
      this.endDash(owner);
      s.dash = {
        kind: 'flip', born: now, vx: 0, vy: 0, ms: DANCE_MS, hit: new Set(), canChain: false, chained: false, susp,
        ox: f.x, oy: f.y, tx: to.x, ty: to.y, ang, streakFrom: { x: f.x, y: f.y },
      };
    }
    // Showstopper: everything it has, in every colour.
    if (finale) {
      const taken = new Map<Fighter, number>();
      for (let i = 0; i < SHOW_BARRAGE; i++) {
        const a = (i / SHOW_BARRAGE) * Math.PI * 2 + Math.random() * 0.1;
        const v = SPARK_SPEED * (0.9 + Math.random() * 0.9) * (1 + SUSP_SPEED * susp);
        s.sparks.push({
          x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE * 1.5, max: SPARK_LIFE * 1.5,
          color: RAINBOW[i % RAINBOW.length], dmg: this.danceSpark(owner, SHOW_SPARK_DMG) * (1 + SUSP_DMG * susp), size: 1.5, cdr, taken,
        });
      }
      this.addFx(owner, 'burst', f.x, f.y);
      this.sfx(owner, 'flame-burst', f.x, 1.4, 0.7);
      this.sfx(owner, 'sparkle', f.x, 0.8, 0.6);
    }
    this.avatar(owner)?.play(flip ? 'dash' : 'flex');
    this.sfx(owner, 'jump', f.x, flip ? 1.2 : 1, 0.6);
  }

  /** Q: a chasm tears open down the middle of the arena, and with Mountain Range the floor rises into a skate park round it. */
  doFault(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const b = this.api.bounds, x = b.centerX, n = 26, mult = 1 + 0.5 * this.spend(owner, FRIC_ID.fault);
    const pts = Array.from({ length: n + 1 }, (_, i) => ({ x: x + (i % 2 ? 1 : -1) * (2 + Math.random() * 7), y: b.top + (b.height * i) / n }));
    this.side(owner).fault = { born: this.now, x, seed: Math.random() * 100, mult, pts, magma: true, park: this.up(owner, 'q') ? layPark(b) : null };
    for (const t of this.targetsOf(owner)) if (Math.abs(t.x - x) <= FAULT_OPEN_R + this.bodyR(t)) this.hit(owner, t, FAULT_OPEN_DMG * mult);
    this.avatar(owner)?.play('slam');
    this.sfx(owner, 'quake', x, 0.6, 0.9);
    this.sfx(owner, 'explosion-large', x, 0.7, 0.5);
    this.api.scene.cameras.main.shake(420, 0.009);
  }

  // ── Deep Grind (E+) ────────────────────────────────────────────────────────

  private startCut(owner: Owner): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (s.cutting || s.dash || s.jump || !this.alive(f) || !this.up(owner, 'e')) return;
    s.cutting = { pts: [{ x: f.x, y: f.y + FOOT }], seed: Math.random() * 50, len: 0 };
    this.sfx(owner, 'stone-rise', f.x, 0.8, 0.5);
  }

  /** Done, or too short to be one. The oldest gives way to a third. */
  private endCut(owner: Owner): void {
    const s = this.side(owner), c = s.cutting;
    s.cutting = null;
    if (!c) return;
    if (c.len < CUT_MIN_PX) { this.tell(owner, 'frc-ct:0'); return; }
    this.addCut(owner, c);
    this.tell(owner, `frc-ct:2:${packPts(thin(c.pts, 44))}`);
    this.sfx(owner, 'stone-rise', c.pts[c.pts.length - 1].x, 0.6, 0.6);
  }
  private addCut(owner: Owner, c: Cut): void {
    const s = this.side(owner);
    s.cuts.push(c);
    while (s.cuts.length > CUT_MAX) s.cuts.shift();
  }

  private tickCut(owner: Owner): void {
    const s = this.side(owner), c = s.cutting, f = this.fighter(owner);
    if (!c || !this.simulates(owner)) return;
    if (s.dash || s.jump) { this.endCut(owner); return; }
    const p = { x: f.x, y: f.y + FOOT }, last = c.pts[c.pts.length - 1], d = Math.hypot(p.x - last.x, p.y - last.y);
    if (d > TRAIL_BREAK) { this.endCut(owner); return; }
    if (d >= TRAIL_STEP) {
      c.pts.push(p);
      c.len += d;
      if (c.pts.length % 4 === 0) this.sfx(owner, 'skate', f.x, 0.55 + Math.random() * 0.15, 0.35);
    }
    if (this.now - s.toldCutAt > 350) { s.toldCutAt = this.now; this.tell(owner, `frc-ct:1:${packPts(thin(c.pts, 44))}`); }
    if (c.len >= CUT_MAX_PX) this.endCut(owner);
  }

  private endDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    s.dash = null;
    const f = this.fighter(owner);
    if (d.kind === 'eight' && s.ownInvincible) { f.isInvincible = false; s.ownInvincible = false; }
    if (d.kind === 'eight') s.lastEight = { at: this.now, ang: d.ang ?? 0 };
    if (this.alive(f)) this.setVel(f, 0, 0);
    if (owner === 'player') s.glide = { x: d.vx * 0.35, y: d.vy * 0.35 };
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) { this.releaseFlags(owner); for (const g of this.sides[owner].tags) g.gfx.destroy(); }
    this.sides = { player: makeSide(), npc: makeSide() };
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
    f.tagCooldownMult = 1;
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.cardGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.cardGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.cardGfx) this.cardGfx = scene.add.graphics().setDepth(24);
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
      || s.sparks.length || s.fault || s.fx.length || s.ghosts.length || s.bombs.length || s.cuts.length || s.cutting || s.tags.length);
  }

  private idle(): boolean {
    if (this.isFric('player') || this.isFric('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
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
        const fresh = this.side(owner);
        if (fresh.lastHp < 0) { fresh.dance.n = this.danceMax(owner); fresh.eight.n = this.eightMax(owner); }
        this.tickSuspense(owner);
        this.tickMomentum(owner, dt);
        this.tickDash(owner, dt);
        this.tickCut(owner);
        this.tickJump(owner);
        this.tickTrail(owner);
      }
      const s = this.side(owner);
      const buff = live ? this.tagBuff(owner) : null;
      if (this.simulates(owner) && this.fighter(owner)) this.fighter(owner).tagCooldownMult = buff?.cd ?? 1;
      this.tickCharges(s.eight, this.eightMax(owner), EIGHT_RECHARGE_MS, (dt * 1000) / (buff?.cd ?? 1));
      this.tickCharges(s.dance, this.danceMax(owner), DANCE_RECHARGE_MS, (dt * 1000) / (buff?.cd ?? 1));
      this.tickZones(owner);
      this.tickStreaks(owner);
      this.tickSparks(owner, dt);
      this.tickFault(owner);
      this.tickBombs(owner);
      this.tickRedTrail(owner);
      this.tickEffects(owner);
    }
    this.showStatus();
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
    s.cutting = null;
    s.ride = null;
    s.nextEight = false;
    s.eDown = 0;
    s.redMs = 0;
    s.idleSince.clear();
    s.momentum = 0;
    s.lastX = NaN;
  }

  private tickMomentum(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    // Living on a tag, a hit does not slow you.
    if (s.lastHp >= 0 && f.hp < s.lastHp && !this.tagBuff(owner).n) s.momentum = Math.max(0, s.momentum - (this.focus(owner, 'topspeed') ? TOP_HIT_LOSS : MOM_HIT_LOSS));
    s.lastHp = f.hp;
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    let sp = body ? Math.hypot(body.velocity.x, body.velocity.y) : 0;
    if (!this.owns(f) && Number.isFinite(s.lastX)) sp = Math.hypot(f.x - s.lastX, f.y - s.lastY) / Math.max(dt, 0.001);
    if (sp > MOVE_EPS || s.dash || s.jump) {
      s.momentum = Math.min(this.mastered(owner) ? RED_MAX : 1, s.momentum + (dt / MOM_FILL_S) * (this.bermAt(owner) ? BERM_MOM_MULT : 1));
    } else {
      s.momentum = Math.max(0, s.momentum - dt / MOM_DRAIN_S);
    }
    if (s.momentum <= 1) { s.redMs = 0; return; }
    s.redMs += dt * 1000;
    if (s.redMs >= RED_MS) this.wipeOut(owner);
  }

  /** Burnout: too long in the red. */
  private wipeOut(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.momentum = 0;
    s.redMs = 0;
    s.ride = null;
    if (s.dash?.kind !== 'eight') this.endDash(owner);
    s.glide = { x: 0, y: 0 };
    this.addFx(owner, 'wipe', f.x, f.y + 8);
    this.sfx(owner, 'stone-slam', f.x, 1.1, 0.6);
    this.sfx(owner, 'sizzle', f.x, 0.8, 0.4);
  }

  /** Burnout: scratches laid in the red burn whoever stands on them. */
  private tickRedTrail(owner: Owner): void {
    const s = this.side(owner), now = this.now;
    if (!this.simulates(owner) || !s.trail.some((p) => p.hot && now - p.born < RED_TRAIL_MS)) return;
    for (const t of this.targetsOf(owner)) {
      if ((s.redHitAt.get(t) ?? 0) > now) continue;
      for (let i = 1; i < s.trail.length; i++) {
        const a = s.trail[i - 1], b = s.trail[i];
        if (!b.hot || b.brk || now - b.born >= RED_TRAIL_MS || distToSeg(t.x, t.y + FOOT * 0.5, a.x, a.y, b.x, b.y) > RED_TRAIL_R + this.bodyR(t) * 0.5) continue;
        s.redHitAt.set(t, now + RED_TICK_MS);
        this.hit(owner, t, RED_TRAIL_DMG, { dot: true, fireDot: true });
        break;
      }
    }
  }

  private tickDash(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const d = s.dash;
    const f = this.fighter(owner);
    if (!d) return;
    const now = this.now;
    const el = now - d.born;

    if (d.kind === 'slide' || d.kind === 'grind') {
      // Sparks fizz along the path behind.
      if (Math.hypot(f.x - d.streakFrom.x, f.y - d.streakFrom.y) >= STREAK_STEP) {
        s.streaks.push({ x1: d.streakFrom.x, y1: d.streakFrom.y, x2: f.x, y2: f.y, born: now, seed: Math.random() * 10, dmg: STREAK_DMG * (1 + SUSP_DMG * d.susp) });
        d.streakFrom = { x: f.x, y: f.y };
      }
    }

    if (d.kind === 'slide') {
      // Fast enough to be through a wall in one step: no further than it.
      const b = this.api.bounds, c = (f.body as Phaser.Physics.Arcade.Body | null)?.center ?? f, r = this.bodyR(f);
      this.setVel(f, Phaser.Math.Clamp(d.vx, Math.min(0, (b.left + r - c.x) * 60), Math.max(0, (b.right - r - c.x) * 60)),
        Phaser.Math.Clamp(d.vy, Math.min(0, (b.top + r - c.y) * 60), Math.max(0, (b.bottom - r - c.y) * 60)));
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (d.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + this.bodyR(f) + 6) continue;
          d.hit.add(t);
          d.chained = true;
          this.hit(owner, t, (SLIDE_HIT_DMG + (this.focus(owner, 'topspeed') ? TOP_SLIDE_DMG * Math.min(1, s.momentum) : 0)) * (1 + SUSP_DMG * d.susp));
          this.stat(owner, 'slideHits');
          this.addFx(owner, 'small', t.x, t.y);
          this.sfx(owner, 'clang', t.x, 1.6, 0.4);
        }
      }
      if (el >= d.ms) {
        const chain = d.chained && d.canChain && this.simulates(owner);
        this.endDash(owner);
        if (chain) {
          const aim = this.aimAt(owner);
          this.startSlide(owner, aim.x, aim.y, false, d.susp);
          this.tell(owner, `frc-re:${Math.round(aim.x)}:${Math.round(aim.y)}`);
        }
      }
      return;
    }

    if (d.kind === 'grind') {
      const way = d.way ?? [], k = 1 + SUSP_SPEED * d.susp;
      if (d.phase === 'rush') {
        const far = Math.hypot(way[0].x - (d.ox ?? f.x), way[0].y - (d.oy ?? f.y));
        const u = far > 0 ? Math.min(1, ((el / 1000) * GRIND_RUSH_SPEED * k) / far) : 1;
        this.place(f, (d.ox ?? f.x) + (way[0].x - (d.ox ?? f.x)) * u, (d.oy ?? f.y) + (way[0].y - (d.oy ?? f.y)) * u);
        this.setVel(f, 0, 0);
        if (u >= 1) {
          d.phase = 'slide';
          this.addFx(owner, 'small', f.x, f.y);
          this.sfx(owner, 'clang', f.x, 0.8, 0.5);
        }
        return;
      }
      d.run = (d.run ?? 0) + GRIND_SPEED * k * dt;
      const to = along(way, d.run);
      d.vx = Math.cos(to.ang) * GRIND_SPEED * k;
      d.vy = Math.sin(to.ang) * GRIND_SPEED * k;
      this.place(f, to.x, to.y);
      this.setVel(f, 0, 0);
      if ((d.tickAt ?? 0) <= now) {
        d.tickAt = now + GRIND_TICK_MS;
        this.hitCircle(owner, f.x, f.y, GRIND_R, GRIND_DMG * (1 + SUSP_DMG * d.susp));
        this.sfx(owner, 'skate', f.x, 1.9 + Math.random() * 0.3, 0.25);
      }
      if (d.run >= pathLen(way) || el > d.ms) {
        this.endDash(owner);
        this.cornerBurst(owner, f.x, f.y, d.susp);
      }
      return;
    }

    if (d.kind === 'eight') {
      const k = Math.min(1, el / d.ms);
      const th = k * Math.PI * 2;
      const u = Math.sin(th) * EIGHT_A;
      const v = Math.sin(th) * Math.cos(th) * EIGHT_A * EIGHT_FAT;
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
          if (d.hit.has(t) || Math.hypot(t.x - x, t.y - y) > this.bodyR(t) + EIGHT_REACH) continue;
          d.hit.add(t);
          this.hit(owner, t, EIGHT_DMG * (1 + SUSP_DMG * d.susp));
          this.addFx(owner, 'small', t.x, t.y);
          this.sfx(owner, 'slash', t.x, 1.5, 0.4);
        }
      }
      if (k >= 1) {
        this.place(f, d.ox ?? f.x, d.oy ?? f.y);
        this.eightLoops(owner, d.ox ?? f.x, d.oy ?? f.y, d.ang ?? 0, 1 + 0.5 * SUSP_DMG * d.susp);
        this.endDash(owner);
        // Pressed again on the way round: straight into the next leaves.
        if (s.nextEight && owner === 'player' && s.eight.n > 0) { const aim = this.aimAt(owner); f.castAbility(FRIC_ID.eight, this.api.buildPlayerContext(aim.x, aim.y)); }
        s.nextEight = false;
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

  private cornerBurst(owner: Owner, x: number, y: number, susp = 0): void {
    this.addFx(owner, 'burst', x, y);
    this.sfx(owner, 'explosion-medium', x, 1.2, 0.6);
    this.sfx(owner, 'sparkle', x, 0.7, 0.5);
    this.api.scene.cameras.main.shake(110, 0.004);
    const b = this.api.bounds;
    this.hitCircle(owner, x, y, splashOf(this.fighter(owner), CORNER_R), CORNER_DMG * (1 + SUSP_DMG * susp), (t) => {
      this.stat(owner, 'cornerHits');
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
      const v = SPARK_SPEED * (0.8 + Math.random() * 0.4) * (1 + SUSP_SPEED * j.susp);
      s.sparks.push({
        x: f.x, y: f.y - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE, max: SPARK_LIFE,
        color: j.susp > 0.3 ? (i % 3 ? SUSP.mid : SUSP.lit) : i % 3 === 0 ? FRIC.sparkHot : FRIC.spark, dmg: this.danceSpark(owner, SPARK_DMG) * (1 + SUSP_DMG * j.susp), size: 1, cdr: j.cdr,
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
        const v = FLIP_SPARK_SPEED * (0.85 + Math.random() * 0.3) * (1 + SUSP_SPEED * j.susp);
        s.sparks.push({
          x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SPARK_LIFE, max: SPARK_LIFE,
          color: i % 2 ? FRIC.sparkOrange : FRIC.sparkHot, dmg: this.danceSpark(owner, FLIP_SPARK_DMG) * (1 + SUSP_DMG * j.susp), size: 1.3, cdr: j.cdr,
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
    const p: TPt = { x: f.x, y: f.y + FOOT, born: now, brk: false, hot: s.momentum > 1 };
    const last = s.trail[s.trail.length - 1];
    if (!last) { s.trail.push(p); return; }
    const dist = Math.hypot(p.x - last.x, p.y - last.y);
    if (jumped || dist > TRAIL_BREAK) { p.brk = true; s.trail.push(p); return; }
    if (dist < TRAIL_STEP) return;
    // Mid-8 the blur only lays marks; its own loops blow together when it finishes (eightLoops).
    // A replica hears about each loop from its owner (`frc-lp`).
    if (s.dash?.kind === 'eight' || !this.simulates(owner)) { s.trail.push(p); return; }
    // Crossing test: the new segment against every older one since the last break (skipping the
    // two right behind it, which always touch).
    const n = s.trail.length;
    let from = 0;
    for (let i = n - 1; i > 0; i--) if (s.trail[i].brk) { from = i; break; }
    for (let j = n - 3; j >= from; j--) {
      const a = s.trail[j];
      const b = s.trail[j + 1];
      if (b.brk) continue;
      const hitPt = segIntersect(last, p, a, b)?.p;
      if (!hitPt) continue;
      const poly: Pt[] = [hitPt, ...s.trail.slice(j + 1, n).map((q) => ({ x: q.x, y: q.y }))];
      if (poly.length < 3 || polyArea(poly) < LOOP_MIN_AREA) continue;
      this.close(owner, poly, false);
      // The loop is spent: the scratch carries on from the crossing.
      s.trail = [{ x: hitPt.x, y: hitPt.y, born: now, brk: true }, p];
      return;
    }
    s.trail.push(p);
    // Back to the fault or a deep cut: that line is the missing side. It stays; only the scratch is spent.
    const shut = closeOnLines(s.trail, from, this.lines(owner), LOOP_MIN_AREA);
    if (!shut) return;
    this.close(owner, shut.poly, shut.magma);
    s.trail = [{ x: shut.at.x, y: shut.at.y, born: now, brk: true }, p];
  }

  /** The finished Figure 8 closes both its lobes at once: each blows like any scratch loop. */
  private eightLoops(owner: Owner, ox: number, oy: number, ang: number, mult = 1): void {
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    const N = 18;
    for (const half of [0, 1]) {
      const poly: Pt[] = [];
      for (let i = 0; i <= N; i++) {
        const th = (half + i / N) * Math.PI;
        const u = Math.sin(th) * EIGHT_A;
        const v = Math.sin(th) * Math.cos(th) * EIGHT_A * EIGHT_FAT;
        poly.push({ x: ox + u * c - v * sn, y: oy + FOOT + u * sn + v * c });
      }
      this.enclose(owner, poly, false, mult, half === 1);
    }
    // Both loops are spent: the scratch carries on fresh from the crossing.
    this.side(owner).trail = [{ x: ox, y: oy + FOOT, born: this.now, brk: true }];
  }

  /** Our own scratch has closed: blow it, and tell whoever is drawing us. */
  private close(owner: Owner, poly: Pt[], magma: boolean): void {
    const seed = Math.floor(Math.random() * 1000);
    this.tell(owner, `frc-lp:${magma ? 1 : 0}:${seed}:${packPts(thin(poly, 30))}`);
    this.enclose(owner, poly, magma, magma ? this.side(owner).fault?.mult ?? 1 : 1, true, seed);
  }

  /**
   * A closed loop: the ground inside blows, then burns. Packed with magma, it hits far harder, erupts, and throws clods that
   * blow again round it. `last`: the cast that closed it is over, so a skater in the red has let the heat go.
   */
  private enclose(owner: Owner, poly: Pt[], magma = false, mult = 1, last = true, seed = Math.random() * 1000, flip = false): void {
    const s = this.side(owner);
    const now = this.now;
    const cx = poly.reduce((a, q) => a + q.x, 0) / poly.length;
    const cy = poly.reduce((a, q) => a + q.y, 0) / poly.length;
    const gp = poly.map((q) => new Phaser.Geom.Point(q.x, q.y));
    const red = s.momentum > 1 && this.mastered(owner);
    if (red) mult *= RED_LOOP_MULT;
    const r = Math.sqrt(polyArea(poly) / Math.PI);
    s.blasts.push({ poly: gp, cx, cy, born: now, seed, magma });
    if (this.focus(owner, 'hotlap')) this.setOffZones(owner);
    while (s.zones.length >= HOT_MAX) s.zones.shift();
    const ms = magma ? Math.max(MAGMA_HOT_MS, this.hotMs(owner)) : this.hotMs(owner);
    s.zones.push({ poly: gp, cx, cy, born: now, tickAt: now + HOT_TICK_MS, seed, again: 0, magma, ms, owner, x: cx, y: cy, r });
    this.sfx(owner, magma ? 'explosion-large' : 'explosion-medium', cx, magma ? 0.9 : 1.1, magma ? 0.8 : 0.65);
    this.sfx(owner, magma ? 'inferno' : 'flame-burst', cx, 0.9, 0.5);
    this.api.scene.cameras.main.shake(magma ? 260 : 100, magma ? 0.009 : 0.004);
    const dmg = magma ? MAGMA_DMG : this.focus(owner, 'topspeed') ? TOP_LOOP_DMG : LOOP_DMG;
    for (const t of this.targetsOf(owner)) {
      if (!inPoly(poly, t.x, t.y + FOOT) && !inPoly(poly, t.x, t.y)) continue;
      this.hit(owner, t, dmg * mult);
      this.stat(owner, 'loopHits');
      if (magma) this.stat(owner, 'magmaHits');
    }
    if (magma) {
      // Where each clod lands follows from the seed, so the other machine throws the same ones (flipped, in a duel).
      const taken = new Map<Fighter, number>();
      for (let i = 0; i < BOMBS; i++) {
        const a = (i / BOMBS) * Math.PI * 2 + seed, d = Math.min(210, r * 0.55) + 30 + ((seed * 7 + i * 37) % 50);
        const to = this.clampToArena(cx + Math.cos(a) * d * (flip ? -1 : 1), cy + Math.sin(a) * d, 10);
        s.bombs.push({ x0: cx, y0: cy, x: to.x, y: to.y, born: now + i * 55, lands: now + BOMB_MS + i * 75, seed: seed + i, mult, taken });
      }
    }
    this.encircle(owner, poly);
    if (red && last) { s.momentum = RED_SPENT; s.redMs = 0; }
  }

  private tickBombs(owner: Owner): void {
    const s = this.side(owner), now = this.now;
    if (!s.bombs.length) return;
    for (const b of s.bombs) {
      if (now < b.lands) continue;
      this.addFx(owner, 'splat', b.x, b.y);
      this.sfx(owner, 'explosion-small', b.x, 0.8, 0.45);
      const r = splashOf(this.fighter(owner), BOMB_R);
      for (const t of this.targetsOf(owner)) {
        const n = b.taken.get(t) ?? 0;
        if (n >= BOMB_MAX || Math.hypot(t.x - b.x, t.y - b.y) > r + this.bodyR(t)) continue;
        b.taken.set(t, n + 1);
        this.hit(owner, t, BOMB_DMG * b.mult);
      }
    }
    s.bombs = s.bombs.filter((b) => now < b.lands);
  }

  /** Hot Lap: every patch still burning goes off again. */
  private setOffZones(owner: Owner): void {
    const s = this.side(owner);
    for (const z of s.zones) {
      if (z.again >= LAP_AGAIN_MAX) continue;
      z.again++;
      s.blasts.push({ poly: z.poly, cx: z.cx, cy: z.cy, born: this.now, seed: z.seed, magma: z.magma });
      for (const t of this.targetsOf(owner)) {
        if (inPoly(z.poly, t.x, t.y + FOOT) || inPoly(z.poly, t.x, t.y)) this.hit(owner, t, LAP_AGAIN_DMG);
      }
    }
  }

  private tickZones(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.zones = s.zones.filter((z) => now - z.born < z.ms);
    s.blasts = s.blasts.filter((b) => now - b.born < (b.magma ? MAGMA_FX_MS : LOOP_FX_MS));
    for (const z of s.zones) {
      if (now < z.tickAt) continue;
      z.tickAt = now + HOT_TICK_MS;
      for (const t of this.targetsOf(owner)) {
        if (inPoly(z.poly, t.x, t.y + FOOT)) this.hit(owner, t, z.magma ? MAGMA_HOT_DMG : HOT_DMG, { dot: true, fireDot: true });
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
      const on = s.streaks.find((k) => distToSeg(t.x, t.y + FOOT * 0.5, k.x1, k.y1, k.x2, k.y2) <= r);
      if (!on) continue;
      s.streakHitAt.set(t, now + STREAK_TICK_MS);
      this.hit(owner, t, on.dmg, { dot: true });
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
          if (sp.cdr && this.alive(f)) this.payDance(owner, f, t, sp.cdr);
          this.stat(owner, 'sparkHits');
          break;
        }
      }
      if (done) s.sparks.splice(i, 1);
    }
    if (s.sparks.length > 260) s.sparks.splice(0, s.sparks.length - 260);
  }

  /** A dance's spark found somebody: every other cooldown drops, once a dance. With Pickpocket it comes out of theirs. */
  private payDance(owner: Owner, f: Fighter, t: Fighter, cdr: Cdr): void {
    const s = this.side(owner), thief = this.up(owner, 'f');
    if (thief ? cdr.robbed.has(t) || cdr.robbed.size >= PICK_BODIES : cdr.done) return;
    cdr.done = true;
    cdr.robbed.add(t);
    f.reduceCooldowns(DANCE_CDR_MS, FRIC_ID.dance);
    this.tickCharges(s.eight, this.eightMax(owner), EIGHT_RECHARGE_MS, DANCE_CDR_MS);
    this.sfx(owner, 'ability-ready', f.x, 1.6, 0.35);
    if (!thief) return;
    this.lift(owner, t);
    if (t === this.api.npc) this.relay(owner, `frc-st:${PICK_MS}`);
  }

  /** Pickpocket: everything but their click gets further from ready, a ready ability included. What has no cooldown has none to steal. */
  private lift(owner: Owner, t: Fighter): void {
    if (this.owns(t)) for (const a of t.element?.abilities ?? []) if (a.displayKey !== 'Click' && a.cooldown > 0) t.addCooldownDelay(a.id, PICK_MS);
    this.addFx(owner, 'lift', t.x, t.y, 1, this.fighter(owner));
    this.sfx(owner, 'money', t.x, 1.3, 0.5);
  }

  private tickFault(owner: Owner): void {
    const s = this.side(owner);
    const fl = s.fault;
    if (!fl) return;
    const el = this.now - fl.born;
    // Sparks spit off the crack.
    if (Math.random() < 0.5) {
      const p = fl.pts[Math.floor(Math.random() * fl.pts.length)];
      const a = (Math.random() < 0.5 ? Math.PI : 0) + (Math.random() - 0.5) * 1.2;
      const v = 120 + Math.random() * 200;
      s.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.35, max: 0.35, color: FRIC.ember, dmg: 0, size: 1, cdr: null });
    }
    if (el >= FAULT_MS) { s.fault = null; s.ride = null; }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.fx = s.fx.filter((e) => now - e.born < (e.kind === 'lift' ? LIFT_MS : FX_MS));
    s.ghosts = s.ghosts.filter((g) => now - g.born < 220);
  }

  private showStatus(): void {
    const s = this.sides.player, on = this.isFric('player') && this.alive(this.api.player);
    const tag = on ? this.tagBuff('player') : null;
    const until = tag?.n ? Math.max(...s.tags.map((g) => g.until)) : 0;
    this.api.setStatusIndicator('friction-tag', tag?.n ? { name: 'Repping the Tag', emoji: '🎨', color: 0xff5fc8, until, count: tag.n,
      description: `+${Math.round((tag.dmg - 1) * 100)}% damage, +${Math.round((tag.speed - 1) * 100)}% speed, cooldowns ${Math.round((1 - tag.cd) * 100)}% shorter.` } : null);
    this.api.setStatusIndicator('friction-red', on && s.redMs > 0 ? { name: 'In the Red', emoji: '🔥', color: FRIC.faultRed, until: this.now + RED_MS - s.redMs,
      description: 'Loops deal 50% more and your scratches burn. Close a loop before it runs out, or you wipe out.' } : null);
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
        const el = now - s.fault.born, a = Math.min(1, (FAULT_MS - el) / 500);
        if (s.fault.park) drawPark(gg, col, s.fault.park, Phaser.Math.Easing.Back.Out(Math.min(1, el / PARK_RISE_MS)), a, t);
        drawChasm(gg, col, s.fault.pts, Phaser.Math.Easing.Cubic.Out(Math.min(1, el / FAULT_OPEN_MS)) * (0.4 + 0.6 * a), a, t, s.fault.seed);
      }
      for (const g of s.tags) if (g.until > now) drawTagLit(gg, col, g.x, g.y, Math.min(1, (g.until - now) / 800), t);
      for (const c of s.cuts) drawDeepCut(gg, col, c.pts, 0, t, c.seed);
      if (s.cutting) drawDeepCut(gg, col, s.cutting.pts, 1, t, s.cutting.seed);
      for (const z of s.zones) {
        const a = Math.min(1, (z.ms - (now - z.born)) / 600);
        if (z.magma) drawMagmaPool(gg, col, z.poly, z.cx, z.cy, t, a, z.seed);
        else drawHotZone(gg, col, z.poly, z.cx, z.cy, t, a, z.seed);
      }
      drawScratches(gg, col, s.trail, now, TRAIL_LIFE_MS);
      for (const p of s.trail) if (p.hot && now - p.born < RED_TRAIL_MS) drawHotScratch(gg, col, p.x, p.y, Math.min(1, (RED_TRAIL_MS - (now - p.born)) / 900), t, (p.x * 0.37 + p.y * 0.11) % 10);
      for (const k of s.streaks) drawSparkStreak(gg, col, k.x1, k.y1, k.x2, k.y2, t, 1 - (now - k.born) / STREAK_MS, k.seed);
      for (const bl of s.blasts) {
        if (bl.magma) drawMagmaBlast(ag, col, bl.poly, bl.cx, bl.cy, (now - bl.born) / MAGMA_FX_MS, bl.seed);
        else drawLoopBlast(ag, col, bl.poly, bl.cx, bl.cy, (now - bl.born) / LOOP_FX_MS, bl.seed);
      }
      for (const m of s.bombs) if (now >= m.born) drawMagmaBomb(gg, ag, col, m.x0, m.y0, m.x, m.y, (now - m.born) / (m.lands - m.born), BOMB_R, t, m.seed);

      const d = s.dash;
      if (d?.kind === 'eight' && d.trace) drawEightTrace(gg, col, d.trace, 1);
      for (const g of s.ghosts) drawBlurGhost(ag, col, g.x, g.y, 1 - (now - g.born) / 220);
      if (d && (d.kind === 'slide' || d.kind === 'grind') && this.alive(f)) {
        drawDashLines(ag, col, f.x, f.y, Math.atan2(d.vy, d.vx), 0.9, d.susp > 0.1 ? SUSP.hot : undefined, d.susp > 0.1 ? SUSP.mid : undefined);
      }
      for (const sp of s.sparks) drawSpark(ag, col, sp.x, sp.y, sp.vx, sp.vy, 1 - sp.life / sp.max, sp.color, sp.size);

      for (const e of s.fx) {
        const k = (now - e.born) / FX_MS;
        if (e.kind === 'splat') drawMagmaSplat(ag, col, e.x, e.y, splashOf(f, BOMB_R), k, e.seed);
        else if (e.kind === 'susp') drawSuspenseBurst(ag, col, e.x, e.y, k, e.power, e.seed);
        else if (e.kind === 'wipe') drawWipeout(ag, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'spray') drawSprayCloud(ag, col, e.x, e.y, k, e.seed);
        else if (e.kind === 'lift') { if (e.to) drawLift(ag, col, e.x, e.y, e.to.x, e.to.y, (now - e.born) / LIFT_MS, t); }
        else drawBurst(ag, col, e.x, e.y, e.kind === 'burst' ? splashOf(f, CORNER_R) : 40, k, e.seed);
      }
      if (!this.isFric(owner) || !this.alive(f) || !f.visible) continue;
      const a = f.forceInvisible ? 0 : f.alpha;
      const held = this.up(owner, 'click') && this.simulates(owner) ? Object.values(FRIC_ID).map((id) => this.suspense(owner, id)) : [];
      if (held.length) drawSuspenseAura(gg, col, f.x, f.y + 18, held, t, a);
      const buff = this.tagBuff(owner);
      if (buff.n) drawTagBoost(ag, col, f.x, f.y, buff.n, t, a);
      if (s.momentum > 1) drawRedZone(gg, col, f.x, f.y, (s.momentum - 1) / (RED_MAX - 1), 1 - s.redMs / RED_MS, t, a);
      else drawMomentumArc(gg, col, f.x, f.y, s.momentum, a);
    }
    this.drawCards();
  }

  /** Suspense on the tray: the card itself holds its breath. */
  private drawCards(): void {
    const g = this.cardGfx!;
    g.clear();
    if (!this.isFric('player') || !this.up('player', 'click')) return;
    this.api.abilityBars.forEach((bar, i) => {
      if (!bar.fill?.visible || !bar.maxWidth) return;
      drawSuspenseCard(g, bar.fill.x, bar.fill.y - bar.fill.height / 2, bar.maxWidth, bar.fill.height, this.suspense('player', bar.abilityId), this.t, i * 3.1);
    });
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
      av.setMastered(this.mastered(owner));
      const grinding = s.dash?.kind === 'grind' && s.dash.phase === 'slide';
      av.setHold(s.jump || grinding || s.ride || s.cutting ? 'ride' : null, ang);
      if (av instanceof FrictionAvatar) {
        av.momentum = s.momentum;
        av.grinding = grinding || !!s.cutting;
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
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown() && s.dash?.kind !== 'eight' && !s.cutting) p.castAbility(FRIC_ID.slide, ctx());
    this.pressE(just(eKey), eKey.isDown, ctx);
    if (just(rKey)) {
      if (s.dash?.kind !== 'eight') { if (s.eight.n > 0) p.castAbility(FRIC_ID.eight, ctx()); } else if (this.up('player', 'r')) s.nextEight = true;
    }
    if (just(fKey) && s.dance.n > 0) p.castAbility(FRIC_ID.dance, ctx());
    if (just(qKey) && !s.fault) p.castAbility(FRIC_ID.fault, ctx());
    if (this.hasTag('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil) || !this.doTag('player'))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  /** E grinds. With Deep Grind, held, it cuts: at once out in the open, or after a moment next to something that could be ground. */
  private pressE(pressed: boolean, down: boolean, ctx: () => CastContext): void {
    const p = this.api.player, s = this.sides.player;
    const grind = (): void => { if (this.canGrind() && !s.dash) p.castAbility(FRIC_ID.grind, ctx()); };
    if (!this.up('player', 'e')) { if (pressed) grind(); return; }
    if (pressed) s.eDown = this.now;
    if (!s.eDown) return;
    if (!down) {
      s.eDown = 0;
      if (s.cutting) this.endCut('player');
      else grind();
      return;
    }
    if (s.cutting || Date.now() < Math.max(p.disarmedUntil, p.silencedUntil)) return;
    if (this.now - s.eDown >= CUT_HOLD_MS || !this.canGrind()) {
      this.startCut('player');
      // One cut a press: reaching the limit does not start another.
      if (!s.cutting) s.eDown = 0;
    }
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    if (!this.isFric(owner)) return 1;
    const s = this.side(owner);
    // The arena scales the bot's velocity after the kit has set it, and a dash has a speed of its own, as the player's does.
    if (owner === 'npc' && s.dash) return 1;
    const berm = owner === 'npc' && this.bermAt(owner) ? BERM_SPEED : 1; // The player's is in `playerVelocity`, which carries them round.
    return (1 + (this.focus(owner, 'topspeed') ? TOP_SPEED : MOM_SPEED) * s.momentum) * this.tagBuff(owner).speed * (s.cutting ? CUT_SLOW : 1) * berm;
  }

  /**
   * The player skates: WASD sets where the glide is heading and the velocity eases toward it
   * toward it. A berm carries them round its curve. A dash, the grind or the blur drive the body outright.
   */
  playerVelocity(speed: number): { vx: number; vy: number } | null {
    if (!this.isFric('player')) return null;
    const p = this.api.player;
    const s = this.sides.player;
    if (!this.alive(p)) { s.glide = { x: 0, y: 0 }; return null; }
    const d = s.dash;
    if (d) {
      s.ride = null;
      if (d.kind !== 'slide') return { vx: 0, vy: 0 };
      return { vx: d.vx, vy: d.vy };
    }
    const { wKey, aKey, sKey, dKey } = this.api;
    let vx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
    let vy = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
    if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }
    if (p.invertedControlsUntil > this.now) { vx = -vx; vy = -vy; }
    const dt = Math.min(0.05, this.api.scene.game.loop.delta / 1000);
    if (this.rideBerm(p, speed, vx, vy)) return { vx: s.glide.x, vy: s.glide.y };
    const k = 1 - Math.exp(-GLIDE_ACCEL * dt);
    s.glide.x += (vx * speed - s.glide.x) * k;
    s.glide.y += (vy * speed - s.glide.y) * k;
    if (!vx && !vy && Math.hypot(s.glide.x, s.glide.y) < 6) s.glide = { x: 0, y: 0 };
    return { vx: s.glide.x, vy: s.glide.y };
  }

  /**
   * Mountain Range: skate onto a berm along its curve and it takes you round, fast, until it ends or you press another way.
   * Writes the glide and returns true while it has hold of you.
   */
  private rideBerm(p: Fighter, speed: number, ix: number, iy: number): boolean {
    const s = this.sides.player, now = this.now, keys = `${Math.sign(ix)},${Math.sign(iy)}`;
    if (!this.park('player') || s.cutting || s.jump || speed <= 0) { s.ride = null; return false; }
    const x = p.x, y = p.y + FOOT, go = Math.hypot(s.glide.x, s.glide.y);
    if (!s.ride) {
      if (now < s.noRideUntil || go < 120) return false;
      const m = this.bermAt('player');
      if (!m) return false;
      const a = Math.atan2(y - m.y, x - m.x), turn = (-Math.sin(a) * s.glide.x + Math.cos(a) * s.glide.y) / go;
      if (Math.abs(turn) < 0.5) return false;
      s.ride = { berm: m, dir: turn > 0 ? 1 : -1, keys };
      this.sfx('player', 'skate', p.x, 0.8, 0.45);
    }
    const { berm: m, dir } = s.ride, a = Math.atan2(y - m.y, x - m.x), tx = -Math.sin(a) * dir, ty = Math.cos(a) * dir;
    const left = keys !== s.ride.keys && (ix || iy) && ix * tx + iy * ty < 0.25;
    if (left || onBerm(m, x, y, 44) === null) { s.ride = null; s.noRideUntil = now + 260; return false; }
    if (ix || iy) s.ride.keys = keys;
    // Along the curve, and back onto the middle of its face.
    const v = speed * BERM_SPEED, off = Phaser.Math.Clamp((m.r - Math.hypot(x - m.x, y - m.y)) * 7, -160, 160);
    s.glide = { x: tx * v + Math.cos(a) * off, y: ty * v + Math.sin(a) * off };
    return true;
  }

  isPlayerControlLost(): boolean { return this.isFric('player') && !!this.sides.player.dash; }

  /** Every dash cuts through a horde, not into it. */
  passesBodies(): boolean { return !!this.sides.player.dash; }

  /** For the floor's hazard table: the ground still burning. */
  get hotGround(): Zone[] { return [...this.sides.player.zones, ...this.sides.npc.zones]; }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n) return false;
    return this.isFric('npc') && !!this.sides.npc.dash;
  }

  getCharges(abilityId: string): AbilityCharges | null {
    const s = this.sides.player;
    if (abilityId === FRIC_ID.eight) return { have: s.eight.n, max: this.eightMax('player'), next: s.eight.prog / EIGHT_RECHARGE_MS };
    if (abilityId === FRIC_ID.dance) return { have: s.dance.n, max: this.danceMax('player'), next: s.dance.prog / DANCE_RECHARGE_MS };
    return null;
  }

  getBarRatio(abilityId: string): number | null {
    const s = this.sides.player;
    if (abilityId === FRIC_ID.eight) return Math.min(1, (s.eight.n + s.eight.prog / EIGHT_RECHARGE_MS) / this.eightMax('player'));
    if (abilityId === FRIC_ID.dance) return Math.min(1, (s.dance.n + s.dance.prog / DANCE_RECHARGE_MS) / this.danceMax('player'));
    if (abilityId === FRIC_TAG_ID && this.isFric('player')) return Phaser.Math.Clamp(1 - (s.tagAt - this.now) / TAG_CD_MS, 0, 1);
    return null;
  }

  /** Online pseudo-casts: anything `frc-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('frc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    if (!this.isFric('npc')) return true;
    // In a duel each player sees the arena flipped left to right; an ally shares ours.
    const flip = !this.api.isInvasion, mx = (x: number): number => (flip ? this.api.width - x : x);
    const s = this.sides.npc, me = this.api.player;
    switch (parts[0]) {
      case 'frc-re': this.startSlide('npc', mx(n(1)), n(2), false); break;
      case 'frc-lp': {
        const poly = unpackPts(parts[3] ?? '', mx);
        if (poly.length < 3) break;
        this.enclose('npc', poly, n(1) === 1, 1, true, n(2), flip);
        s.trail = [];
        break;
      }
      case 'frc-ct': {
        const pts = unpackPts(parts[2] ?? '', mx);
        if (pts.length < 2) { s.cutting = null; break; }
        const c: Cut = { pts, seed: s.cutting?.seed ?? Math.random() * 50, len: pathLen(pts) };
        if (n(1) === 2) { s.cutting = null; this.addCut('npc', c); } else s.cutting = c;
        break;
      }
      case 'frc-su': {
        const k = Phaser.Math.Clamp(n(1) / 100, 0, 1);
        if (s.dash) s.dash.susp = k;
        if (s.jump) s.jump.susp = k;
        if (this.alive(this.api.npc)) this.letGo('npc', k);
        break;
      }
      case 'frc-tg': this.layTag('npc', Phaser.Math.Clamp(Math.round(n(1)), 0, TAG_KINDS - 1), mx(n(2)), n(3)); break;
      case 'frc-st':
        // Their spark found us: it is our own machine that pushes our cooldowns back.
        if (flip && this.alive(me)) this.lift('npc', me);
        break;
      default: break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Build-up → loop: skate a ring round the target so the scratch closes on them (npcLoopSteer).
  //   Spark Slide → re-dash: slide when the target is on the line, so it goes through and again.
  //   Wall Grind → end burst: grind only when the rail, or the end it goes to, has the target (walls, the fault, cuts, bars).
  //   Spark Dance → cooldowns: dance with the target inside the spray, so a spark lands and refunds (and steals).
  //   Spark Dance ×2 → flip: the second charge straight after, when the target is ahead in the cone.
  //   Showstopper focus: a third dance straight after the flip is the barrage.
  //   Final Fault → magma: open it when the target is near enough the middle for the ring round them to cross it, then keep ringing.
  //   Suspense: with the target not on top of us, let the slide fill before spending it.
  //   Deep Grind → loops: cut a side next to the target first, then ring them, closing on the cut.
  //   Figure 8 → clover: again straight after one, while they are still in reach.
  //   Tag → boost: spray close to the target, so the ring round them goes round it too; or an 8 with a tag in its near lobe.
  //   Burnout → loop: in the red, close something (an 8 will do) before the fuse runs out.

  /** Where to steer to keep tracing a ring round the target (always the same way round), wide enough to take in a tag beside them. */
  npcLoopSteer(t: Fighter): Pt {
    const n = this.api.npc;
    const tag = this.sides.npc.tags.find((g) => g.until < this.now && Math.hypot(g.x - t.x, g.y - t.y) < 90);
    const cx = tag ? (t.x + tag.x) / 2 : t.x, cy = tag ? (t.y + tag.y) / 2 : t.y;
    const r = tag ? 135 : 120;
    const cur = Math.atan2(n.y - cy, n.x - cx);
    const next = cur + 0.9;
    return this.clampToArena(cx + Math.cos(next) * r, cy + Math.sin(next) * r, 40);
  }

  /** The fault would run through the ring we would skate round them, or they are standing where it opens. */
  npcFaultWorth(t: Fighter): boolean { return Math.abs(t.x - this.api.bounds.centerX) < 190; }

  /** A tag the near lobe of an 8 cast now would go round: where to aim it. */
  npcEightTag(): Pt | null {
    const n = this.api.npc, buff = this.tagBuff('npc').n;
    const g = buff ? null : this.sides.npc.tags.find((q) => { const d = Math.hypot(q.x - n.x, q.y - n.y - FOOT); return d > 26 && d < EIGHT_A - 12; });
    return g ? { x: g.x, y: g.y - FOOT } : null;
  }

  /** The target stands on the slide's line, close enough to go through. */
  npcSlideThrough(t: Fighter): boolean {
    const n = this.api.npc;
    return Math.hypot(t.x - n.x, t.y - n.y) <= SLIDE_PX - 20;
  }

  /** Wall Grind would pay: the aim point that sends the grind past the target, or ends it next to them, or null. */
  npcGrindAim(t: Fighter): Pt | null {
    const n = this.api.npc;
    for (const [ax, ay] of [[t.x, t.y], [2 * n.x - t.x, 2 * n.y - t.y]]) {
      const way = this.railAt('npc', n, ax, ay);
      if (!way) return null;
      const end = way[way.length - 1], r = this.bodyR(t);
      if (Math.hypot(t.x - end.x, t.y - end.y) <= CORNER_R + r - 10) return { x: ax, y: ay };
      for (let i = 1; i < way.length; i++) if (distToSeg(t.x, t.y, way[i - 1].x, way[i - 1].y, way[i].x, way[i].y) <= GRIND_R + r + 20) return { x: ax, y: ay };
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

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    if (s.dash) return null;
    const free = Date.now() >= Math.max(b.self.disarmedUntil, b.self.silencedUntil);
    // Cutting a side: see it through, round them, and stop once it is long enough to close on.
    if (s.cutting) {
      const p = this.npcLoopSteer(t);
      b.moveToward(p.x, p.y, 6);
      if (s.cutting.len > 260 || b.dist > 340) this.endCut('npc');
      return null;
    }

    if (!b.skipSpecials) {
      const near = b.dist < EIGHT_A + this.bodyR(t);
      if (s.eight.n > 0) {
        const tag = this.npcEightTag();
        if (tag) { const c = cast(FRIC_ID.eight, tag.x, tag.y); if (c) return c; }
        if ((near && this.cloverNext('npc') !== null) || s.redMs > RED_MS * 0.6) { const c = cast(FRIC_ID.eight, t.x, t.y); if (c) return c; }
      }
      if (free && b.dist < 75 && this.doTag('npc')) return FRIC_TAG_ID;
      if (free && this.up('npc', 'e') && s.cuts.length < CUT_MAX && !s.jump && b.dist > 70 && b.dist < 190) { this.startCut('npc'); if (s.cutting) return null; }
      if (!s.fault && this.npcFaultWorth(t)) { const c = cast(FRIC_ID.fault); if (c) return c; }
      if (this.npcFlipWorth(t)) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      if (this.finaleReady('npc') && s.dance.n > 0 && b.dist < 300) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      if (this.npcDanceWorth(t) && s.dance.n > 0 && !s.jump) { const c = cast(FRIC_ID.dance, t.x, t.y); if (c) return c; }
      const grind = this.npcGrindAim(t);
      if (grind) { const c = cast(FRIC_ID.grind, grind.x, grind.y); if (c) return c; }
      // Figure 8 through them at close range (and out of trouble when hurt).
      if (s.eight.n > 0 && (b.dist < EIGHT_A + this.bodyR(t) || (b.hpRatio < 0.35 && b.dist < 200))) {
        const c = cast(FRIC_ID.eight, t.x, t.y);
        if (c) return c;
      }
    }
    // Suspense: from a distance, a slide is worth holding until it is half full.
    const hold = this.up('npc', 'click') && b.dist > 110 && this.suspense('npc', FRIC_ID.slide) < 0.5;
    if (!hold && this.npcSlideThrough(t)) { const c = cast(FRIC_ID.slide, t.x, t.y); if (c) return c; }
    // Steering: skate rings round the target, to close the scratch on itself, the fault or a cut.
    if (b.dist < 260) { const p = this.npcLoopSteer(t); b.moveToward(p.x, p.y, 6); }
    else b.moveToward(t.x, t.y, 180);
    return null;
  }
}
