import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  GOO, GooAvatar, GooColorFn, KIND_COLORS, MUT_COLOR, SlimeKind, SlimeMut,
  drawCaught, drawMark, drawPuddle, drawRainShadow, drawRainSky, drawSlam, drawSpit, drawSplat, drawTreat,
} from './GooVisuals';
import { SlimeLook, drawMutBurst, drawSlime } from './GooSlimeArt';
import { drawCake, drawCharging, drawCut, drawShredSparks, drawSwallow, drawZapLine, drawZapRing } from './GooUpgradeVisuals';
import { ShelfSlot, ShelfZone, drawPips, drawShelf, shelfRects } from './GooShelf';

const BOTH: Owner[] = ['player', 'npc'];
/** The three everyone has, and the two that come with Slime Time+. Indexes travel online: only ever append. */
const BASE_KINDS: SlimeKind[] = ['slammy', 'sticky', 'stocky'];
const KINDS: SlimeKind[] = [...BASE_KINDS, 'sparky', 'shreddy'];
const ZONES: ShelfZone[] = ['queue', 'queue', 'queue', 'bench', 'bench', 'nursery'];
const MUTS: SlimeMut[] = ['frosty', 'fiery', 'friendly', 'furious'];

export const GOO_ELEMENT_ID = 'goo';
export const GOO_ID = {
  launch: 'goo-launch',
  snack: 'goo-snack',
  shield: 'goo-shield',
  slide: 'goo-slide',
  rain: 'goo-rain',
};

// ── Slimes (Click) ───────────────────────────────────────────────────────────
const LAUNCH_RANGE = 520;
const OUT_SPEED = 560;
const BACK_SPEED = 470;
const SIT_MS = 3000;
/** A slime has arrived when it is this close to its spot (or to a marked target's body). */
const ARRIVE_PX = 10;
const HOME_PX = 20;
/** A flying slime bonks each enemy it passes through once per trip. */
const BONK_DMG = 5;
const BONK_PAD = 12;
const STICKY_BONK_SLOW = 0.3;
const STICKY_BONK_MS = 1500;
const SLAM_WINDUP_MS = 220;
const SLAM_R = 70;
const SLAM_DMG = 24;
/** Frosty Slammy: a slowed enemy under the hammer shatters the slow for this much more. */
const FROST_DETONATE = [26, 40];
const STICKY_TRAIL_STEP = 20;
const TRAIL_R = 16;
const TRAIL_SLOW = 0.25;
const TRAIL_MS = 3000;
const PUDDLE_R = 62;
const PUDDLE_SLOW = 0.4;
const PUDDLE_MS = 4500;
const CUBE_R = 30;
const CAUGHT_MAX = 8;
const SPIT_SPEED = 640;
const SPIT_RANGE = 620;
const SPIT_GAP_MS = 110;
const SPIT_MIN = 4;
const SPIT_MAX = 26;

// ── Mutations ────────────────────────────────────────────────────────────────
const SNACK_MUT_MS = 30000;
const SLIDE_MUT_MS = 20000;
/** Each number is [mutated, evolved]. */
const FROST_SLOW = [0.45, 0.55];
const FROST_SLOW_MS = 2500;
/** An evolved Frosty also freezes solid, this often at most on one body. */
const FREEZE_MS = 700;
const FREEZE_EVERY = 4000;
const FIERY_DMG = [1.4, 1.6];
const BURN_DPS = [7, 11];
const BURN_MS = 3000;
const BURN_TICK_MS = 500;
const FURIOUS_DMG = [1.25, 1.45];
const FURIOUS_BONK = 3;
const FURIOUS_SIZE = [1.4, 1.7];
const FURIOUS_TIRED_MAX = [5000, 2500];
/** Every mutated slime announces itself where it lands. */
const LAND_R = [58, 76];
const LAND_FIERY = [6, 12];
const LAND_FURIOUS = [8, 14];
/** Frosty and Fiery leave their own trail wherever they fly. */
const MUT_TRAIL_STEP = 24;
const MUT_TRAIL_R = [17, 23];
const MUT_TRAIL_MS = 2200;
/** Friendly brings some of it home to you. */
const FRIENDLY_HEAL = [4, 8];
const FIRE_PATCH_R = 50;
const FIRE_PATCH_DPS = 6;
const FIRE_PATCH_MS = 4000;
const FROSTY_PUDDLE_SLOW = 0.55;
const FROSTY_PUDDLE_MS = 1.6;
const FROSTY_AURA_R = 120;
const FROSTY_AURA_SLOW = 0.4;
const FIERY_CUBE_DMG = 6;
const FIERY_CUBE_TICK = 500;
/** Friendly: the three bits land this far from the spot, and do this much of the slime's work each. */
const BIT_SPREAD = 56;
const BIT_OUT_MS = 180;
const BIT_SCALE = 0.65;
const BIT_COUNT = [3, 5];
const BIT_REACH = 0.72;

// ── Slime Time+: Sparky, Shreddy and the bench ───────────────────────────────
/** Sparky does not fly, it arrives: everyone on the line is zapped, then three zaps, a blink between each. */
const SPARK_LINE_DMG = 5;
const SPARK_LINE_PAD = 14;
const SPARK_ZAPS = 3;
const SPARK_GAP_MS = 330;
const SPARK_DMG = 5;
const SPARK_R = 46;
const SPARK_HOP = 150;
/** It is home at once, and has to recharge. */
const SPARK_REST_MS = 2000;
/** Shreddy latches on to the first body it meets and saws. */
const SHRED_MS = 2600;
const SHRED_TICK_MS = 260;
const SHRED_DMG = 3;
const SHRED_LUNGE_R = 95;
/** What each benched slime gives you while it is awake. */
const BENCH_DMG = 1.1;
const BENCH_SLOW = 0.12;
const BENCH_SLOW_MS = 1000;
const BENCH_RESIST = 0.9;
const BENCH_SPEED = 1.12;
const BENCH_BLEED_DPS = 2;
const BENCH_BLEED_MS = 2000;
const BOOST_TEXT: Record<SlimeKind, string> = {
  slammy: '+10% damage', sticky: 'your hits slow', stocky: '10% less damage taken', sparky: '+12% speed', shreddy: 'your hits bleed',
};
const EVO_NAME: Record<SlimeMut, string> = { frosty: 'Glacial', fiery: 'Infernal', friendly: 'Beloved', furious: 'Berserk' };
const cap = (w: string): string => w[0].toUpperCase() + w.slice(1);

// ── Nursery (E+) ─────────────────────────────────────────────────────────────
const GROW_MS = 24000;
const FADE_MS = 40000;
/** A fully grown slime: this much more damage and size. */
const GROWN_DMG = 0.5;
const GROWN_SIZE = 0.25;
const EVOLVE_MS = 9000;
const EVO_MUT_MS = 30000;

// ── Layer Cake (R+) ──────────────────────────────────────────────────────────
const CAKE_MAX = 3;
/** While there is room for another layer, R comes back this much sooner. */
const CAKE_COOLDOWN_CUT = 2000;
const KING_SPEED = 0.85;
const KING_R = 62;
const KING_DMG = 10;
const KING_EVERY = 1000;
const KING_PUSH_SPEED = 620;
const KING_PUSH_MS = 190;
const SHIELD_BLINK_MS = 4000;
const SHIELD_BLINK_PX = 110;
const SHIELD_SAW_R = 60;
const SHIELD_SAW_MS = 350;
const SHIELD_SAW_DMG = 4;

// ── Swallow (F+) ─────────────────────────────────────────────────────────────
/** A press shorter than this is still a slide. */
const TAP_MS = 200;
const CHARGE_MS = 1000;
const CHARGE_SPEED = 0.8;
const GULP_DMG = 8;
const GULP_CHARGE_DMG = 10;
const GULP_MS = 2000;
const GULP_CHARGE_MS = 1500;
const GULP_SLOW = 0.4;
const GULP_STICKY_SLOW = 0.65;
const GULP_STOCKY_HITBOX = 1.45;
const GULP_STOCKY_VULN = 1.25;
const GULP_STUN_MS = 450;
const GULP_STUN_GAP = [700, 1300];
const GULP_SPARK_DMG = 1.4;
const GULP_SPARK_SPEED = 1.7;
const GULP_SHRED_DMG = 4;
const GULP_SHRED_MS = 300;
const SPENT_MS = 8000;

// ── Slime Snack (E) ──────────────────────────────────────────────────────────
const SNACK_SPEED = 600;
const SNACK_RANGE = 480;
const SNACK_DMG = 4;
const MARK_MS = 8000;

// ── Slime Shield (R) ─────────────────────────────────────────────────────────
const SHIELD_HP = 70;
const SHIELD_FRIENDLY_HP = 105;
const SHIELD_TIRED_MS = 12000;
const SHIELD_SLAM_R = 85;
const SHIELD_SLAM_DMG = 14;
const SHIELD_SLAM_STUN = 700;
const SHIELD_SLAM_MS = 1400;
const SHIELD_CATCH_R = 56;
const SHIELD_CATCH_MS = 5000;
const SHIELD_SPIT_DELAY = 350;
const SHIELD_PUDDLE_MS = 500;
const SHIELD_FURIOUS_SPEED = 1.25;
const SHIELD_ATTACKER_R = 460;

// ── Slippery Slide (F) ───────────────────────────────────────────────────────
const SLIDE_SPEED = 640;
const SLIDE_MS = 620;
const SLIDE_FURIOUS_SPEED = 2;
const SLIDE_FURIOUS_MS = 0.6;
const SLIDE_DROP = 18;
const SLIDE_TRAIL_R = 22;
const SLIDE_TRAIL_SLOW = 0.35;
const SLIDE_TRAIL_MS = 3500;
const SLIDE_STICKY_SLOW = 0.5;
const SLIDE_STICKY_MS = 5000;
const SLIDE_FROSTY_SLOW = 0.65;
const SLIDE_FIERY_DPS = 6;
const SLIDE_SLAM_MS = 230;
const SLIDE_SLAM_R = 55;
const SLIDE_SLAM_DMG = 9;
const SLIDE_STOCKY_RESIST = 0.5;
const SLIDE_RAM_DMG = 18;
const SLIDE_PICK_R = 38;
const SLIDE_SIDE_PX = 34;
/** Sparky's slide is one blink, as far as the others slide, zapping whoever is on the line. */
const SLIDE_SPARK_DMG = 14;
const SLIDE_SHRED_DMG = 16;

// ── Slime Rain (Q) ───────────────────────────────────────────────────────────
const RAIN_COUNT = 50;
const RAIN_NEAR = 32;
const RAIN_NEAR_R = 170;
const RAIN_FALL_MS = 360;
const RAIN_STAY_MS = 3000;
const RAIN_BACK_SPEED = 720;
const RAIN_SLAM_R = 46;
const RAIN_SLAM_DMG = 9;
const RAIN_PUDDLE_R = 40;
const RAIN_PUDDLE_SLOW = 0.35;
const RAIN_PUDDLE_MS = 3000;
const RAIN_CUBE_R = 22;
const RAIN_ZAP_DMG = 6;
const RAIN_SHRED_DMG = 8;
const RAIN_SHRED_R = 60;
/** Super Slime: a rain slime's mutation lands at this scale, and shatters a slow for this much. */
const RAIN_MUT_SCALE = 0.5;
const RAIN_SHATTER = 8;

// Focuses
/** Sledge: Slammy keeps pounding for as long as he sits there. */
const SLEDGE_SLAMS = 3;
const SLEDGE_GAP_MS = 800;
const SLEDGE_SLAM_R = 84;
const SLEDGE_CAUGHT_MAX = 3;
const SLEDGE_PUDDLE_MS = 2500;
/** Treat Bag: one treat feeds the whole litter; a hungry slime hardly tries. */
const TREAT_HUNGRY = 0.6;
const TREAT_SHIELD_HP = 45;
/** Fall Guy: a broken shield bursts, and the next slime steps in. */
const FALLGUY_BURST_R = 110;
const FALLGUY_BURST_DMG = 25;
const FALLGUY_TIRED_MS = 16000;
const FALLGUY_SLAM_DMG = 16;

const SLOW_CAP = 0.75;
const FX_MS = 480;

type FocusName = 'sledge' | 'treatbag' | 'fallguy';
const FOCUS_NAMES: FocusName[] = ['sledge', 'treatbag', 'fallguy'];
const MUT_HUES = new Set<number>(MUTS.map((m) => MUT_COLOR[m]));

interface Pt { x: number; y: number }
/** What makes one slime's work stronger than another's: its mutation, whether that has evolved, and how grown it is. */
interface Strain { mut: SlimeMut | null; evo: boolean; power: number }
const PLAIN: Strain = { mut: null, evo: false, power: 0 };
/** Reads the [mutated, evolved] pairs above. */
const tier = (pair: readonly number[], st: Strain): number => pair[st.evo ? 1 : 0];
const grown = (st: Strain): number => 1 + GROWN_DMG * st.power;

type SlimeState = 'home' | 'out' | 'sit' | 'back' | 'shield' | 'ride' | 'tired' | 'charge' | 'eat';

interface Bit { x: number; y: number; fx: number; fy: number; tx: number; ty: number; born: number; acted: boolean }

interface Slime extends Strain {
  kind: SlimeKind;
  state: SlimeState;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Chasing a marked enemy instead of a spot. */
  homing: Fighter | null;
  arrivedAt: number;
  sitUntil: number;
  acted: boolean;
  slams: number;
  tiredUntil: number;
  tiredMs: number;
  mutUntil: number;
  mutMs: number;
  /** Time in the Nursery with this mutation, towards evolving it. */
  brew: number;
  /** Shreddy: the body it is sawing at. */
  latch: Fighter | null;
  latchUntil: number;
  nextTick: number;
  /** Flung with F held: 0 = an ordinary launch, else how charged. */
  fling: number;
  /** Swallowing this body. */
  prey: Fighter | null;
  preyUntil: number;
  preyMs: number;
  nextStun: number;
  /** It has eaten: exhausted when it gets home. */
  spent: boolean;
  hits: Set<Fighter>;
  caught: number[];
  bits: Bit[] | null;
  dropX: number;
  dropY: number;
  touchAt: number;
  hop: number;
  seed: number;
}

interface Puddle {
  x: number; y: number; r: number; slow: number; born: number; until: number;
  burn: number; frost: boolean; seed: number; base: number;
}

interface Treat { x: number; y: number; vx: number; vy: number; traveled: number }
interface Spit { x: number; y: number; vx: number; vy: number; dmg: number; traveled: number }
interface Shield extends Strain {
  kind: SlimeKind; hp: number; max: number;
  nextSlam: number; nextCatch: number; held: { dmg: number; at: number } | null;
  hurtAt: number; lastPuddle: number; nextBlink: number; nextSaw: number;
}
/** The one absorber behind every layer: only ever swapped back out if it is still the one there. */
interface Guard { prev: ((amount: number) => boolean) | null; fn: (amount: number) => boolean; on: Fighter }
interface Slide extends Strain {
  kind: SlimeKind; ang: number; born: number; ms: number; speed: number;
  lastX: number; lastY: number; nextSlam: number; hits: Set<Fighter>;
}
interface Drop {
  kind: SlimeKind; mut: SlimeMut | null; x: number; y: number; landAt: number; landed: boolean; seed: number;
  back: boolean; bx: number; by: number; gone: boolean;
}
interface Rain { born: number; drops: Drop[] }
interface Fx { kind: 'slam' | 'splat' | 'burst' | 'zap' | 'line' | 'cut'; x: number; y: number; x1?: number; y1?: number; r: number; born: number; seed: number; frost: boolean; fire: boolean; color: number }

interface Side {
  slimes: Slime[];
  /** The three that may be out at once, first up first. Null is an empty cushion. */
  order: (SlimeKind | null)[];
  bench: (SlimeKind | null)[];
  nursery: SlimeKind | null;
  treats: Treat[];
  puddles: Puddle[];
  spits: Spit[];
  spitQueue: { dmg: number; at: number }[];
  /** The outermost layer: the one hits land on. */
  shield: Shield | null;
  /** Layer Cake: the layers beneath it, innermost first. */
  under: Shield[];
  guard: Guard | null;
  /** F held (Swallow). */
  charge: { kind: SlimeKind; born: number } | null;
  /** The release, waiting for its cast. */
  pending: { kind: SlimeKind; power: number; at: number } | null;
  bounced: Map<Fighter, number>;
  slide: Slide | null;
  rain: Rain | null;
  mark: { target: Fighter; until: number } | null;
  fx: Fx[];
}

const makeSlime = (kind: SlimeKind, i: number): Slime => ({
  kind, state: 'home', x: 0, y: 0, tx: 0, ty: 0, homing: null, arrivedAt: 0, sitUntil: 0, acted: false, slams: 0,
  tiredUntil: 0, tiredMs: 1, mut: null, mutUntil: 0, mutMs: 1, hits: new Set(), caught: [], bits: null, evo: false, power: 0, brew: 0,
  latch: null, latchUntil: 0, nextTick: 0, fling: 0, prey: null, preyUntil: 0, preyMs: 1, nextStun: 0, spent: false,
  dropX: 0, dropY: 0, touchAt: 0, hop: 0, seed: i * 2.3 + Math.random(),
});

const makeSide = (): Side => ({
  slimes: KINDS.map((k, i) => makeSlime(k, i)), order: [...BASE_KINDS], bench: [null, null], nursery: null, treats: [], puddles: [], spits: [], spitQueue: [],
  shield: null, under: [], guard: null, charge: null, pending: null, bounced: new Map(), slide: null, rain: null, mark: null, fx: [],
});

interface Dot { dps: number; until: number; by: Owner; acc: number }
interface Victim { slows: { pct: number; until: number }[]; burn: Dot | null; bleed: Dot | null; thawAt: number }

/** How the player last arranged their five slimes, kept between fights: queue first, then bench. */
let arranged: SlimeKind[] | null = null;

/** A small seeded generator, so both machines can lay the same rain from one number. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far a point is from a segment. */
function offLine(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const k = Phaser.Math.Clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - x0 - dx * k, py - y0 - dy * k);
}

/** The kit's one arena extra: where the slime strip sits, under the top health bar. */
export interface GooExtras { stripTop: () => number }

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of three slimes. See `src/elements/goo.ts`.
 *
 * - **Slime Time** (passive) — Slammy, Sticky and Stocky wait in a queue, shown as a strip under the
 *   top health bar; drag them there to reorder. A launched slime flies to the cursor, does its job,
 *   sits 3s and comes home. Slammy slams; Sticky leaves a slowing trail and puddle; Stocky puffs
 *   into a cube that catches enemy shots and spits them all back when it gets home.
 * - **Slime Snack** — a treat. On one of your slimes out in the field: a random mutation (Frosty,
 *   Fiery, Friendly, Furious) for 30s. On an enemy: marked 8s, and every slime homes on them.
 * - **Slime Shield** — the next slime becomes a shield that soaks hits until it breaks, then is
 *   exhausted 12s. Each kind and mutation adds its own trick.
 * - **Slippery Slide** — ride the next slime forward on a slowing trail; slimes you run over come
 *   straight home (and catch the rider's mutation for 20s).
 * - **Slime Rain** — fifty slimes of every kind fall from the sky, then hop back home and vanish.
 *
 * Upgrades: **Slime Time+** (Sparky, Shreddy and a bench whose slimes only boost you), **Nursery** (a slot that
 * grows a slime and evolves its mutation), **Layer Cake** (stack the shield up to three deep: a King Slime),
 * **Swallow** (hold F: the next slime closes over whoever it hits), **Super Slime** (the rain is all mutated).
 *
 * Slows land on `Fighter.gooSlowMult` (one writer: this kit), resists and Stocky's swallow on
 * `Fighter.gooIncomingMult` and `gooHitboxMult`, all worked out once a frame in `tickBodies`. Online the owner's sim decides every hit, slow and mutation; what the
 * other machine cannot derive travels as `goox-*` pseudo-casts (see `replayNet`).
 */
export class GooKit implements KitModule {
  readonly id = GOO_ELEMENT_ID;
  private api: KitArenaApi & GooExtras;
  private readonly pcol: GooColorFn;
  private readonly ncol: GooColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private slimeGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private stripGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private slowed = new Set<Fighter>();
  private holds = new Map<Fighter, number>();
  private chilledShots = new WeakSet<Projectile>();
  private ptrWas = false;
  private pushes = new Map<Fighter, { vx: number; vy: number; until: number }>();
  private swollen = new Set<Fighter>();
  private slowSentAt = new Map<number, number>();
  private orderSentAt = 0;
  private label: Phaser.GameObjects.Text | null = null;
  private drag: { index: number; x: number; y: number; hover: number } | null = null;
  private t = 0;

  constructor(api: KitArenaApi & GooExtras) {
    this.api = api;
    this.pcol = (base) => this.paint('player', base);
    this.ncol = (base) => this.paint('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): GooColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  /** Mutation colours say which mutation it is, so a focus leaves them alone. */
  private paint(owner: Owner, base: number): number {
    return MUT_HUES.has(base) && this.focused(owner) ? base : this.api.color(owner, base);
  }
  private focus(owner: Owner, name: FocusName): boolean { return this.api.hasFocus(owner, `goo-${name}`); }
  private focused(owner: Owner): boolean { return FOCUS_NAMES.some((n) => this.focus(owner, n)); }
  private slamDmg(owner: Owner): number { return this.focus(owner, 'fallguy') ? FALLGUY_SLAM_DMG : SLAM_DMG; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private slime(owner: Owner, kind: SlimeKind): Slime { return this.side(owner).slimes.find((s) => s.kind === kind)!; }

  private isGoo(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === GOO_ELEMENT_ID : this.api.npcElementId === GOO_ELEMENT_ID;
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

  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    if (this.benched(owner, 'slammy')) dmg *= BENCH_DMG;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
    if (opts?.dot) return;
    if (this.benched(owner, 'sticky')) this.slow(owner, t, BENCH_SLOW, BENCH_SLOW_MS);
    if (this.benched(owner, 'shreddy')) {
      const v = this.victim(t);
      v.bleed = { dps: BENCH_BLEED_DPS, until: this.now + BENCH_BLEED_MS * t.statusDurMult, by: owner, acc: v.bleed?.acc ?? 0 };
    }
  }

  /** A hit from a slime: a Fiery one hits harder and burns, a Frosty one slows, a Furious one just hits harder. */
  private slimeHit(owner: Owner, t: Fighter, dmg: number, from: Strain | null): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    const st = from ?? PLAIN;
    dmg *= grown(st);
    if (!st.mut && this.focus(owner, 'treatbag')) dmg *= TREAT_HUNGRY;
    if (st.mut === 'fiery') dmg *= tier(FIERY_DMG, st);
    if (st.mut === 'furious') dmg *= tier(FURIOUS_DMG, st);
    if (this.preyKind(owner, t) === 'sparky') dmg *= GULP_SPARK_DMG;
    this.hit(owner, t, dmg);
    if (st.mut === 'fiery') this.burn(owner, t, tier(BURN_DPS, st), BURN_MS);
    if (st.mut === 'frosty') this.chill(owner, t, st);
  }

  /** A Frosty touch; an evolved one freezes the body solid now and then. */
  private chill(owner: Owner, t: Fighter, st: Strain): void {
    this.slow(owner, t, tier(FROST_SLOW, st), FROST_SLOW_MS);
    if (!st.evo || !this.simulates(owner)) return;
    const v = this.victim(t);
    if (this.now < v.thawAt) return;
    v.thawAt = this.now + FREEZE_EVERY;
    this.stun(owner, t, FREEZE_MS);
    this.addFx(owner, 'slam', t.x, t.y, 34, GOO.frosty, true, false);
    this.sfx(owner, 'status-freeze', t.x, 1.1, 0.6);
  }

  private stun(owner: Owner, t: Fighter, ms: number): void {
    if (!this.simulates(owner)) return;
    this.hold(t, ms);
    if (t === this.api.npc) this.relay(owner, `goox-st:${ms}`);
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

  /** Stun a body for `ms` (its own machine holds it; the local player loses WASD through `isPlayerControlLost`). */
  private hold(f: Fighter, ms: number): void {
    if (!this.owns(f)) return;
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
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

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearest(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, r = 0, color: number = GOO.lime, frost = false, fire = false): void {
    this.side(owner).fx.push({ kind, x, y, r, born: this.now, seed: Math.random() * 10, frost, fire, color });
  }

  private addLine(owner: Owner, kind: 'line' | 'cut', x: number, y: number, x1: number, y1: number): void {
    this.side(owner).fx.push({ kind, x, y, x1, y1, r: 0, born: this.now, seed: Math.random() * 10, frost: false, fire: false, color: GOO.bolt });
  }

  private wobble(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof GooAvatar) av.wobble = 1;
  }

  // ── The queue ──────────────────────────────────────────────────────────────

  /** The first slime in the queue that is home. */
  private nextHome(owner: Owner): Slime | null {
    const s = this.side(owner);
    for (const k of s.order) {
      if (!k) continue;
      const sl = this.slime(owner, k);
      if (sl.state === 'home') return sl;
    }
    return null;
  }

  hasHome(owner: Owner): boolean { return !!this.nextHome(owner); }

  private sitMs(owner: Owner, sl: Slime): number {
    const ms = sl.kind === 'sparky' ? SPARK_GAP_MS * SPARK_ZAPS + 60 : SIT_MS;
    const hurry = this.sparked(owner) ? 2 : 1;
    return (sl.mut === 'furious' ? ms / 2 : ms) / (sl.kind === 'sparky' ? 1 : hurry);
  }
  private size(st: Strain): number { return (st.mut === 'furious' ? tier(FURIOUS_SIZE, st) : 1) * (1 + GROWN_SIZE * st.power); }

  // ── The shelf: queue, bench, nursery ───────────────────────────────────────

  private has(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private kinds(owner: Owner): SlimeKind[] { return this.has(owner, 'click') ? KINDS : BASE_KINDS; }

  /** Awake on the bench: its boost is on. */
  private benched(owner: Owner, kind: SlimeKind): boolean {
    return this.side(owner).bench.includes(kind) && this.isGoo(owner) && this.slime(owner, kind).state === 'home';
  }

  /** The zones this side has, in slot order. */
  private zones(owner: Owner): ShelfZone[] {
    return ZONES.filter((z) => z === 'queue' || (z === 'bench' ? this.has(owner, 'click') : this.has(owner, 'e')));
  }

  private slotKind(owner: Owner, zone: ShelfZone, i: number): SlimeKind | null {
    const s = this.side(owner);
    return zone === 'queue' ? s.order[i] ?? null : zone === 'bench' ? s.bench[i] : s.nursery;
  }

  private setSlot(owner: Owner, zone: ShelfZone, i: number, k: SlimeKind | null): void {
    const s = this.side(owner);
    if (zone === 'queue') s.order[i] = k;
    else if (zone === 'bench') s.bench[i] = k;
    else {
      s.nursery = k;
      if (k) this.sfx(owner, 'dream-chime', this.fighter(owner).x, 1.4, 0.4);
    }
  }

  private where(owner: Owner, kind: SlimeKind): { zone: ShelfZone; i: number } | null {
    const s = this.side(owner);
    if (s.nursery === kind) return { zone: 'nursery', i: 0 };
    const b = s.bench.indexOf(kind);
    if (b >= 0) return { zone: 'bench', i: b };
    const q = s.order.indexOf(kind);
    return q >= 0 ? { zone: 'queue', i: q } : null;
  }

  /** Every slime this side owns sits somewhere it is allowed to; any that does not is given a free seat. */
  private syncShelf(owner: Owner): void {
    const s = this.side(owner);
    const mine = this.kinds(owner);
    const ok = (k: SlimeKind | null): SlimeKind | null => (k && mine.includes(k) ? k : null);
    while (s.order.length < 3) s.order.push(null);
    s.order = s.order.map(ok);
    s.bench = this.has(owner, 'click') ? s.bench.map(ok) : [null, null];
    s.nursery = this.has(owner, 'e') ? ok(s.nursery) : null;
    const lost = mine.filter((k) => !this.where(owner, k));
    if (!lost.length) return;
    if (owner === 'player' && lost.includes('sparky') && lost.includes('shreddy') && arranged) {
      s.order = arranged.slice(0, 3);
      s.bench = arranged.slice(3, 5);
      return;
    }
    for (const k of lost) {
      const q = s.order.indexOf(null);
      const b = s.bench.indexOf(null);
      if (q >= 0) s.order[q] = k;
      else if (b >= 0) s.bench[b] = k;
    }
  }

  /**
   * Move what is in one slot to another, swapping with whoever is there; inside the queue the others shuffle
   * along. Only a slime that is home (or asleep) can go to or come off the bench or the nursery.
   */
  private move(owner: Owner, from: { zone: ShelfZone; i: number }, to: { zone: ShelfZone; i: number }): boolean {
    const s = this.side(owner);
    const a = this.slotKind(owner, from.zone, from.i);
    const b = this.slotKind(owner, to.zone, to.i);
    if (!a || (from.zone === to.zone && from.i === to.i)) return false;
    if (from.zone === 'queue' && to.zone === 'queue') {
      s.order.splice(from.i, 1);
      s.order.splice(to.i, 0, a);
    } else {
      const free = (k: SlimeKind | null): boolean => !k || this.slime(owner, k).state === 'home' || this.slime(owner, k).state === 'tired';
      if (!free(a) || !free(b)) return false;
      this.setSlot(owner, to.zone, to.i, a);
      this.setSlot(owner, from.zone, from.i, b);
    }
    this.sendOrder(owner);
    return true;
  }

  private sendOrder(owner: Owner): void {
    const s = this.side(owner);
    const n = (k: SlimeKind | null): number => (k ? KINDS.indexOf(k) : -1);
    this.orderSentAt = this.now;
    this.relay(owner, `goox-ord:${s.order.map(n).join('.')}:${s.bench.map(n).join('.')}:${n(s.nursery)}`);
  }

  /** The nursery grows whoever sleeps in it and, given long enough, evolves the mutation it came in with. */
  private tickNursery(owner: Owner, dt: number): void {
    const s = this.side(owner);
    for (const sl of s.slimes) {
      if (s.nursery !== sl.kind) {
        sl.power = Math.max(0, sl.power - (dt * 1000) / FADE_MS);
        sl.brew = 0;
        continue;
      }
      if (sl.state !== 'home') continue;
      sl.power = Math.min(1, sl.power + (dt * 1000) / GROW_MS);
      // Its mutation keeps while it is in there.
      sl.mutUntil += dt * 1000;
      if (!sl.mut || sl.evo) { sl.brew = 0; continue; }
      sl.brew += dt * 1000;
      if (sl.brew >= EVOLVE_MS && this.simulates(owner)) this.mutate(owner, sl, sl.mut, EVO_MUT_MS, true);
    }
  }

  private mutate(owner: Owner, sl: Slime, mut: SlimeMut, ms: number, evo = false): void {
    sl.evo = evo || (sl.evo && sl.mut === mut);
    sl.mut = mut;
    sl.mutMs = ms;
    sl.mutUntil = this.now + ms;
    sl.brew = 0;
    const f = this.fighter(owner);
    const out = sl.state !== 'home' && sl.state !== 'tired';
    this.addFx(owner, 'burst', out ? sl.x : f.x, out ? sl.y : f.y, evo ? 1 : 0, MUT_COLOR[mut]);
    this.sfx(owner, 'mutate', f.x, evo ? 0.8 : 1.2, 0.6);
    if (evo) this.sfx(owner, 'sparkle', f.x, 1, 0.6);
    this.relay(owner, `goox-mut:${KINDS.indexOf(sl.kind)}:${MUTS.indexOf(mut)}:${ms}:${sl.evo ? 1 : 0}`);
  }

  // ── Swallowed bodies ───────────────────────────────────────────────────────

  /** The slime of `owner`'s that has swallowed `f`, if one has. */
  private eater(owner: Owner, f: Fighter): Slime | null {
    return this.side(owner).slimes.find((sl) => sl.state === 'eat' && sl.prey === f) ?? null;
  }
  private preyKind(owner: Owner, f: Fighter): SlimeKind | null { return this.eater(owner, f)?.kind ?? null; }
  /** Sparky has somebody: the other slimes hurry. */
  private sparked(owner: Owner): boolean { return this.slime(owner, 'sparky').state === 'eat'; }

  private exhaust(owner: Owner, sl: Slime, ms: number): void {
    const f = this.fighter(owner);
    const dur = sl.mut === 'furious' ? Math.min(ms, tier(FURIOUS_TIRED_MAX, sl)) : ms;
    sl.state = 'tired';
    sl.tiredUntil = this.now + dur;
    sl.tiredMs = dur;
    sl.x = f.x;
    sl.y = f.y;
  }

  /** A slime is home: back in the queue. Stocky spits out everything it caught. */
  private goHome(owner: Owner, sl: Slime): void {
    const s = this.side(owner);
    if (sl.bits) this.reform(owner, sl);
    sl.state = 'home';
    sl.homing = null;
    sl.latch = null;
    sl.prey = null;
    sl.fling = 0;
    sl.hits.clear();
    if (sl.mut === 'friendly' && this.simulates(owner)) this.fighter(owner).heal(tier(FRIENDLY_HEAL, sl));
    if (sl.caught.length) {
      let at = Math.max(this.now, ...s.spitQueue.map((q) => q.at)) + 60;
      for (const dmg of sl.caught) { s.spitQueue.push({ dmg, at }); at += SPIT_GAP_MS; }
      sl.caught = [];
    }
    sl.hop = 1;
    if (sl.spent) { sl.spent = false; this.exhaust(owner, sl, SPENT_MS); }
    else if (sl.kind === 'sparky') this.exhaust(owner, sl, SPARK_REST_MS * (sl.mut === 'furious' ? 0.5 : 1));
  }

  private reform(owner: Owner, sl: Slime): void {
    for (const b of sl.bits ?? []) this.addFx(owner, 'splat', b.x, b.y, 0, KIND_COLORS[sl.kind].body);
    sl.bits = null;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the next slime in the queue flies to the cursor (or after a marked enemy). */
  doLaunch(owner: Owner, tx: number, ty: number): void {
    const sl = this.nextHome(owner);
    if (sl) this.send(owner, sl, tx, ty, 0);
  }

  private send(owner: Owner, sl: Slime, tx: number, ty: number, fling: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > LAUNCH_RANGE ? LAUNCH_RANGE / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k);
    sl.state = 'out';
    sl.x = f.x;
    sl.y = f.y;
    sl.tx = p.x;
    sl.ty = p.y;
    sl.dropX = f.x;
    sl.dropY = f.y;
    sl.hits.clear();
    sl.caught = [];
    sl.bits = null;
    sl.acted = false;
    sl.fling = fling;
    sl.latch = null;
    sl.spent = false;
    sl.homing = s.mark && this.alive(s.mark.target) && this.now < s.mark.until ? s.mark.target : null;
    this.avatar(owner)?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.wobble(owner);
    if (sl.kind === 'sparky') { this.blinkOut(owner, sl); return; }
    this.sfx(owner, 'boing', f.x, (sl.kind === 'stocky' ? 0.8 : sl.kind === 'slammy' ? 1 : 1.3) * (fling ? 0.7 : 1), 0.5);
  }

  /** Sparky is simply there, and everyone it went through knows about it. */
  private blinkOut(owner: Owner, sl: Slime): void {
    const x0 = sl.x;
    const y0 = sl.y;
    if (sl.homing) { sl.tx = sl.homing.x; sl.ty = sl.homing.y; }
    const hit = this.targetsOf(owner)
      .filter((t) => offLine(t.x, t.y, x0, y0, sl.tx, sl.ty) <= this.bodyR(t) + SPARK_LINE_PAD * this.size(sl))
      .sort((a, b) => Math.hypot(a.x - x0, a.y - y0) - Math.hypot(b.x - x0, b.y - y0));
    sl.x = sl.tx;
    sl.y = sl.ty;
    this.addLine(owner, 'line', x0, y0, sl.x, sl.y);
    this.sfx(owner, 'zap', sl.x, 1.4, 0.55);
    if (sl.fling && hit.length && this.simulates(owner)) { this.swallow(owner, sl, hit[0]); return; }
    for (const t of hit) this.slimeHit(owner, t, SPARK_LINE_DMG, sl);
    this.arrive(owner, sl);
  }

  /** E: throw a treat. */
  doSnack(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).treats.push({
      x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * SNACK_SPEED, vy: Math.sin(ang) * SNACK_SPEED, traveled: 0,
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.6, 0.35);
  }

  private layers(owner: Owner): Shield[] {
    const s = this.side(owner);
    return s.shield ? [...s.under, s.shield] : [];
  }

  /** Whether R would do something: no shield up, or (Layer Cake) room for another layer. */
  private canShield(owner: Owner): boolean {
    const n = this.layers(owner).length;
    return !!this.nextHome(owner) && (n === 0 || (n < CAKE_MAX && this.has(owner, 'r')));
  }

  isKing(owner: Owner): boolean { return this.layers(owner).length >= CAKE_MAX; }

  /** R: the next slime in the queue becomes a shield, or (Layer Cake) the next layer of the one that is up. */
  doShield(owner: Owner): void {
    const s = this.side(owner);
    if (!this.canShield(owner)) return;
    const sl = this.nextHome(owner)!;
    const f = this.fighter(owner);
    sl.state = 'shield';
    const base = (this.focus(owner, 'treatbag') ? TREAT_SHIELD_HP : SHIELD_HP) * grown(sl);
    const max = Math.round(sl.mut === 'friendly' ? base * SHIELD_FRIENDLY_HP / SHIELD_HP : base);
    const now = this.now;
    const sh: Shield = {
      kind: sl.kind, mut: sl.mut, evo: sl.evo, power: sl.power, hp: max, max, nextSlam: now + 400, nextCatch: now, held: null,
      hurtAt: 0, lastPuddle: 0, nextBlink: now, nextSaw: now + 200,
    };
    if (s.shield) {
      s.under.push(s.shield);
    } else {
      const guard: Guard = { prev: f.damageAbsorber, on: f, fn: (amount) => this.absorb(owner, amount) };
      s.guard = guard;
      f.damageAbsorber = guard.fn;
    }
    s.shield = sh;
    // Room for another layer: R is back sooner.
    if (this.has(owner, 'r') && !this.isKing(owner) && this.simulates(owner)) f.reduceCooldown(GOO_ID.shield, CAKE_COOLDOWN_CUT);
    this.avatar(owner)?.play('flex');
    this.wobble(owner);
    this.sfx(owner, 'shield-up', f.x, 1.1, 0.6);
    this.sfx(owner, 'slime-splat', f.x, 0.9, 0.4);
    if (!this.isKing(owner)) return;
    this.sfx(owner, 'level-up', f.x, 0.8, 0.6);
    this.addFx(owner, 'burst', f.x, f.y, 1, GOO.lime);
  }

  /** F: hop on the next slime and slide forward. */
  doSlide(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const pending = s.pending && this.now - s.pending.at < 600 ? s.pending : null;
    s.pending = null;
    if (pending) {
      // Swallow: F was held, so the slime goes instead of you.
      const fed = this.slime(owner, pending.kind);
      if (s.charge?.kind === pending.kind) s.charge = null;
      if (fed.state === 'charge') fed.state = 'home';
      if (fed.state === 'home') this.send(owner, fed, tx, ty, Math.max(0.05, pending.power));
      return;
    }
    if (s.slide) return;
    const sl = this.nextHome(owner);
    if (!sl) return;
    const f = this.fighter(owner);
    if (sl.kind === 'sparky') { this.sparkSlide(owner, sl, Math.atan2(ty - f.y, tx - f.x)); return; }
    sl.state = 'ride';
    const furious = sl.mut === 'furious';
    s.slide = {
      kind: sl.kind, mut: sl.mut, evo: sl.evo, power: sl.power, ang: Math.atan2(ty - f.y, tx - f.x), born: this.now,
      ms: SLIDE_MS * (furious ? SLIDE_FURIOUS_MS : 1), speed: SLIDE_SPEED * (furious ? SLIDE_FURIOUS_SPEED : 1),
      lastX: f.x, lastY: f.y, nextSlam: this.now + 80, hits: new Set(),
    };
    this.avatar(owner)?.play('dash', s.slide.ang);
    this.sfx(owner, 'slime-splat', f.x, 0.8, 0.6);
    this.sfx(owner, 'skate', f.x, 1.3, 0.4);
  }

  /** Riding Sparky: you are at the other end already, and so is everything the slide would have done on the way. */
  private sparkSlide(owner: Owner, sl: Slime, ang: number): void {
    const f = this.fighter(owner);
    const x0 = f.x;
    const y0 = f.y;
    const far = (SLIDE_SPEED * SLIDE_MS / 1000) * (sl.mut === 'furious' ? 1.2 : 1);
    const end = this.clampToArena(x0 + Math.cos(ang) * far, y0 + Math.sin(ang) * far, this.bodyR(f));
    const wide = sl.mut === 'friendly' ? SLIDE_SIDE_PX : 0;
    const d = Math.hypot(end.x - x0, end.y - y0);
    for (let q = 0; q <= d; q += SLIDE_DROP * 1.6) {
      this.addPuddle(owner, x0 + Math.cos(ang) * q, y0 + Math.sin(ang) * q + 10, SLIDE_TRAIL_R, sl.mut === 'frosty' ? SLIDE_FROSTY_SLOW : SLIDE_TRAIL_SLOW,
        SLIDE_TRAIL_MS, sl.mut === 'fiery' ? SLIDE_FIERY_DPS : 0, sl.mut === 'frosty', GOO.sparky);
    }
    for (const t of this.targetsOf(owner)) {
      if (offLine(t.x, t.y, x0, y0, end.x, end.y) <= this.bodyR(t) + 18 + wide) this.slimeHit(owner, t, SLIDE_SPARK_DMG, sl);
    }
    if (this.simulates(owner)) {
      for (const other of this.side(owner).slimes) {
        if (other !== sl && this.afield(other) && offLine(other.x, other.y, x0, y0, end.x, end.y) <= SLIDE_PICK_R + wide) this.pickUp(owner, other, sl);
      }
    }
    this.place(f, end.x, end.y);
    this.addLine(owner, 'line', x0, y0, end.x, end.y);
    this.addFx(owner, 'zap', end.x, end.y, 40, GOO.sparky);
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'zap', end.x, 1.1, 0.7);
    sl.hop = 1;
  }

  private afield(sl: Slime): boolean { return sl.state === 'out' || sl.state === 'sit' || sl.state === 'back'; }

  /** Run over by the caretaker: straight home, with the ridden slime's mutation. */
  private pickUp(owner: Owner, sl: Slime, ride: Strain): void {
    this.goHome(owner, sl);
    this.addFx(owner, 'splat', sl.x, sl.y, 0, KIND_COLORS[sl.kind].body);
    this.sfx(owner, 'bubble', sl.x, 1.5, 0.5);
    this.relay(owner, `goox-home:${KINDS.indexOf(sl.kind)}`);
    if (ride.mut) this.mutate(owner, sl, ride.mut, SLIDE_MUT_MS);
  }

  /** Q: fifty slimes fall from the sky. */
  doRain(owner: Owner): void {
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.wobble(owner);
    this.sfx(owner, 'rain', f.x, 1.2, 0.7);
    // Only the owner lays the rain; the other machine gets the seed.
    if (!this.simulates(owner)) return;
    const seed = Math.floor(Math.random() * 1e9);
    const t = this.nearest(owner, f.x, f.y);
    let cx = t ? t.x : f.x;
    let cy = t ? t.y : f.y;
    if (owner === 'player' && !t) { cx = this.api.pointer.worldX; cy = this.api.pointer.worldY; }
    const flags = (this.has(owner, 'q') ? 1 : 0) + (this.has(owner, 'click') ? 2 : 0);
    this.spawnRain(owner, seed, cx, cy, false, flags);
    this.relay(owner, `goox-rain:${seed}:${Math.round(cx)}:${Math.round(cy)}:${flags}`);
  }

  private spawnRain(owner: Owner, seed: number, cx: number, cy: number, mirror: boolean, flags: number): void {
    const r = rng(seed);
    const pool = flags & 2 ? KINDS : BASE_KINDS;
    const b = this.api.bounds;
    const born = this.now;
    const drops: Drop[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      let x: number;
      let y: number;
      if (i < RAIN_NEAR) {
        const ang = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * RAIN_NEAR_R;
        x = cx + Math.cos(ang) * d;
        y = cy + Math.sin(ang) * d;
      } else {
        x = b.left + 30 + r() * (b.width - 60);
        y = b.top + 30 + r() * (b.height - 60);
      }
      const p = this.clampToArena(x, y, 20);
      drops.push({
        kind: pool[i % pool.length], mut: flags & 1 ? MUTS[Math.floor(r() * MUTS.length)] : null, x: mirror ? this.api.width - p.x : p.x, y: p.y,
        landAt: born + 250 + i * 34 + r() * 80, landed: false, seed: r() * 10, back: false, bx: 0, by: 0, gone: false,
      });
    }
    // Shuffle the landing order so it is not all Slammy, then Sticky, then Stocky in a ring.
    for (let i = drops.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const la = drops[i].landAt;
      drops[i].landAt = drops[j].landAt;
      drops[j].landAt = la;
    }
    this.side(owner).rain = { born, drops };
  }

  // ── What the slimes do ─────────────────────────────────────────────────────

  private victim(f: Fighter): Victim {
    let v = this.victims.get(f);
    if (!v) { v = { slows: [], burn: null, bleed: null, thawAt: 0 }; this.victims.set(f, v); }
    return v;
  }

  private slow(owner: Owner, t: Fighter, pct: number, ms: number): void {
    if (!this.simulates(owner)) return;
    this.victim(t).slows.push({ pct, until: this.now + ms });
    // Their own machine does the walking. The same slow over and over is told of a few times a second at most.
    const key = Math.round(pct * 100);
    if (t !== this.api.npc || this.now - (this.slowSentAt.get(key) ?? -1e9) < 300) return;
    this.slowSentAt.set(key, this.now);
    this.relay(owner, `goox-sl:${key}:${Math.round(ms)}`);
  }

  private burn(owner: Owner, t: Fighter, dps: number, ms: number): void {
    if (!this.simulates(owner)) return;
    ms = Math.round(ms * t.statusDurMult);
    const v = this.victim(t);
    if (v.burn && v.burn.dps > dps && v.burn.until > this.now + ms) return;
    v.burn = { dps: Math.max(dps, v.burn?.dps ?? 0), until: this.now + ms, by: owner, acc: v.burn?.acc ?? 0 };
  }

  /** Every Goo slow on a body right now — timed ones and the puddles it stands in. */
  private slowOf(f: Fighter): number {
    const v = this.victims.get(f);
    let keep = 1;
    if (v) for (const s of v.slows) if (this.now < s.until) keep *= 1 - s.pct;
    let puddle = 0;
    for (const owner of BOTH) {
      if (!this.targetsOf(owner).includes(f)) continue;
      const ate = this.eater(owner, f);
      if (ate) keep *= (1 - (ate.kind === 'sticky' ? GULP_STICKY_SLOW : GULP_SLOW)) * (ate.mut === 'frosty' ? 0.75 : 1);
      for (const p of this.side(owner).puddles) {
        if (Math.hypot(f.x - p.x, (f.y - p.y) / 0.62) <= p.r + this.bodyR(f) * 0.5) puddle = Math.max(puddle, p.slow);
      }
    }
    keep *= 1 - puddle;
    return Math.min(SLOW_CAP, 1 - keep);
  }

  isSlowed(f: Fighter): boolean { return this.slowOf(f) > 0.01; }

  private slamAt(owner: Owner, x: number, y: number, r: number, dmg: number, from: Strain | null, shatter?: number): void {
    const st = from ?? PLAIN;
    const mut = st.mut;
    r = splashOf(this.fighter(owner), r);
    this.addFx(owner, 'slam', x, y, r, GOO.slammy, mut === 'frosty', mut === 'fiery');
    this.sfx(owner, 'stone-slam', x, 1.3, 0.55);
    this.sfx(owner, 'slime-splat', x, 0.8, 0.45);
    if (mut === 'fiery') this.addPuddle(owner, x, y, FIRE_PATCH_R, 0, FIRE_PATCH_MS, FIRE_PATCH_DPS, false, GOO.fiery);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      if (mut === 'frosty' && this.isSlowed(t)) {
        // Shatter the slow for a big hit.
        const v = this.victims.get(t);
        if (v) v.slows = [];
        this.addFx(owner, 'slam', t.x, t.y, 40, GOO.frosty, true, false);
        this.sfx(owner, 'ice-shatter', t.x, 1.1, 0.6);
        this.hit(owner, t, (dmg + (shatter ?? tier(FROST_DETONATE, st))) * grown(st));
        continue;
      }
      this.slimeHit(owner, t, dmg, st);
    }
  }

  /**
   * A mutated slime touching down, whatever its kind: a ring of frost, a burst of flame, a furious stomp.
   * (Friendly splits instead.) `k` scales the lot for the rain.
   */
  private landing(owner: Owner, x: number, y: number, st: Strain, k = 1): void {
    if (!st.mut || st.mut === 'friendly') return;
    const r = splashOf(this.fighter(owner), tier(LAND_R, st) * (k < 1 ? 0.75 : 1));
    this.addFx(owner, 'slam', x, y, r, MUT_COLOR[st.mut], st.mut === 'frosty', st.mut === 'fiery');
    this.sfx(owner, st.mut === 'frosty' ? 'frost-blast' : st.mut === 'fiery' ? 'flame-burst' : 'stone-slam', x, 1.4, 0.4 * (k < 1 ? 0.5 : 1));
    if (st.mut === 'furious' && k === 1) this.api.scene.cameras.main.shake(90, 0.003);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      if (st.mut === 'frosty') this.chill(owner, t, st);
      else this.slimeHit(owner, t, tier(st.mut === 'fiery' ? LAND_FIERY : LAND_FURIOUS, st) * k, st);
    }
  }

  private addPuddle(owner: Owner, x: number, y: number, r: number, slow: number, ms: number, burn: number, frost: boolean, base: number = GOO.lime): void {
    const s = this.side(owner);
    r = splashOf(this.fighter(owner), r);
    s.puddles.push({ x, y, r, slow, born: this.now, until: this.now + ms, burn, frost, seed: Math.random() * 10, base });
    if (s.puddles.length > 140) s.puddles.shift();
  }

  /** Sticky's big puddle where it lands. */
  private puddleAt(owner: Owner, x: number, y: number, st: Strain, scale: number): void {
    const frosty = st.mut === 'frosty';
    this.addPuddle(owner, x, y, PUDDLE_R * scale * this.size(st), frosty ? FROSTY_PUDDLE_SLOW : PUDDLE_SLOW,
      (this.focus(owner, 'sledge') ? SLEDGE_PUDDLE_MS : PUDDLE_MS) * (frosty ? FROSTY_PUDDLE_MS : 1) * grown(st), st.mut === 'fiery' ? FIRE_PATCH_DPS : 0, frosty, GOO.sticky);
    this.sfx(owner, 'slime-splat', x, 1.1, 0.5);
    this.addFx(owner, 'splat', x, y, 0, GOO.sticky);
  }

  /** A hostile shot (aimed at `owner`'s side) that is still live. */
  private hostile(p: Projectile, owner: Owner): boolean {
    if (!p.active || p.isHeal || p.damage <= 0) return false;
    const shooter: Owner = p.isFromPlayer ? 'player' : 'npc';
    if (shooter === owner) return false;
    // Invasion: the npc slot is a co-op ally, and its shots are friendly.
    return !(this.api.isInvasion && shooter === 'npc');
  }

  private kill(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  /** Every hostile shot inside one of these circles is swallowed; returns their damage. */
  private catchShots(owner: Owner, zones: { x: number; y: number; r: number }[], max = Infinity): number[] {
    const got: number[] = [];
    if (!zones.length) return got;
    for (const go of this.api.projectiles.getChildren()) {
      if (got.length >= max) break;
      const p = go as Projectile;
      if (!this.hostile(p, owner)) continue;
      const pr = Math.max(4, p.displayWidth * 0.4);
      if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) <= z.r + pr)) continue;
      got.push(p.damage);
      this.kill(p);
    }
    return got;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) this.dropShield(owner);
    this.sides = { player: makeSide(), npc: makeSide() };
    for (const f of this.slowed) f.gooSlowMult = 1;
    this.slowed.clear();
    this.victims.clear();
    this.holds.clear();
    this.chilledShots = new WeakSet();
    this.ptrWas = false;
    this.drag = null;
    this.t = 0;
    this.pushes.clear();
    this.slowSentAt.clear();
    this.orderSentAt = 0;
    for (const f of [...this.swollen, this.api.player, this.api.npc]) {
      if (!f) continue;
      f.gooIncomingMult = 1;
      f.gooSlowMult = 1;
      this.swell(f, 1);
    }
    this.swollen.clear();
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.slimeGfx, this.airGfx, this.skyGfx, this.stripGfx]) g?.destroy();
    this.groundGfx = this.slimeGfx = this.airGfx = this.skyGfx = this.stripGfx = null;
    this.label?.destroy();
    this.label = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(2.2).setScrollFactor(0);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.slimeGfx) this.slimeGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.stripGfx) this.stripGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GooAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isGoo('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGoo('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGoo('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGoo('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.puddles.length || s.treats.length || s.spits.length || s.spitQueue.length || s.shield || s.slide
      || s.rain || s.fx.length || s.charge || s.slimes.some((sl) => sl.state !== 'home'));
  }

  private idle(): boolean {
    if (this.isGoo('player') || this.isGoo('npc')) return false;
    if (this.victims.size || this.slowed.size || this.swollen.size || this.playerAvatar || this.npcAvatar) return false;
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
      const up = this.isGoo(owner) && this.alive(this.fighter(owner));
      if (!up) this.dropSide(owner);
      else this.syncShelf(owner);
      this.tickMark(owner);
      this.tickNursery(owner, dt);
      this.tickCharge(owner);
      this.tickSlimes(owner, dt, up);
      this.tickTreats(owner, dt);
      this.tickShield(owner);
      this.tickSlide(owner, dt);
      this.tickRain(owner, dt);
      this.tickSpits(owner, dt);
      this.tickPuddles(owner);
      const s = this.side(owner);
      s.fx = s.fx.filter((e) => this.now - e.born < FX_MS);
    }
    if (this.isGoo('player') && this.now - this.orderSentAt > 4000) this.sendOrder('player');
    this.tickPushes(dt);
    this.tickVictims(dt);
    this.tickBodies();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The Slime on this side is gone: the slimes go home, the shield drops, the ride stops. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    this.dropShield(owner);
    s.slide = null;
    s.charge = null;
    s.pending = null;
    s.spitQueue = [];
    s.mark = null;
    for (const sl of s.slimes) {
      if (sl.state === 'home' || sl.state === 'tired') continue;
      sl.state = 'home';
      sl.bits = null;
      sl.caught = [];
      sl.latch = null;
      sl.prey = null;
      sl.fling = 0;
      sl.spent = false;
    }
  }

  private tickMark(owner: Owner): void {
    const s = this.side(owner);
    if (s.mark && (this.now >= s.mark.until || !this.alive(s.mark.target))) s.mark = null;
  }

  private tickSlimes(owner: Owner, dt: number, up: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    let homeIdx = 0;
    for (const sl of [...s.slimes].sort((a, b) => s.order.indexOf(a.kind) - s.order.indexOf(b.kind))) {
      if (sl.mut && now >= sl.mutUntil) { sl.mut = null; sl.evo = false; }
      sl.hop = Math.max(0, sl.hop - dt * 3);
      switch (sl.state) {
        case 'home': {
          // Trailing the caretaker in a little line.
          const ang = (f?.facingAngle ?? 0) + Math.PI + (homeIdx - 1) * 0.55;
          const d = 30 + homeIdx * 4;
          const hx = (f?.x ?? 0) + Math.cos(ang) * d;
          const hy = (f?.y ?? 0) + Math.sin(ang) * d * 0.7 + 6;
          const kk = Math.min(1, dt * 9);
          sl.x += (hx - sl.x) * kk;
          sl.y += (hy - sl.y) * kk;
          if (!Number.isFinite(sl.x)) { sl.x = hx; sl.y = hy; }
          if (s.order.includes(sl.kind)) homeIdx++;
          break;
        }
        case 'tired':
          sl.x = f?.x ?? sl.x;
          sl.y = f?.y ?? sl.y;
          if (now >= sl.tiredUntil) { sl.state = 'home'; sl.hop = 1; this.sfx(owner, 'bubble', sl.x, 1.3, 0.35); }
          break;
        case 'out':
          if (s.mark && this.alive(s.mark.target) && !sl.homing) sl.homing = s.mark.target;
          this.tickOut(owner, sl, dt);
          break;
        case 'sit':
          this.tickSit(owner, sl, dt);
          break;
        case 'back':
          this.tickBack(owner, sl, dt, up);
          break;
        case 'eat':
          this.tickEat(owner, sl);
          break;
        default: {
          // Shield or ride: riding with the caretaker.
          sl.x = f?.x ?? sl.x;
          sl.y = f?.y ?? sl.y;
          break;
        }
      }
    }
  }

  /** Sticky lays a trail behind it as it goes, and so does anything Frosty or Fiery. */
  private trail(owner: Owner, sl: Slime): void {
    const marked = sl.mut === 'frosty' || sl.mut === 'fiery';
    if (sl.kind !== 'sticky' && !marked) return;
    if (Math.hypot(sl.x - sl.dropX, sl.y - sl.dropY) < (sl.kind === 'sticky' ? STICKY_TRAIL_STEP : MUT_TRAIL_STEP)) return;
    sl.dropX = sl.x;
    sl.dropY = sl.y;
    const frosty = sl.mut === 'frosty';
    if (sl.kind !== 'sticky') {
      this.addPuddle(owner, sl.x, sl.y + 6, tier(MUT_TRAIL_R, sl), frosty ? TRAIL_SLOW * 1.4 : 0, MUT_TRAIL_MS, frosty ? 0 : FIRE_PATCH_DPS, frosty, MUT_COLOR[sl.mut!]);
      return;
    }
    this.addPuddle(owner, sl.x, sl.y, TRAIL_R * this.size(sl), frosty ? TRAIL_SLOW * 1.6 : TRAIL_SLOW,
      TRAIL_MS * (frosty ? FROSTY_PUDDLE_MS : 1), sl.mut === 'fiery' ? FIRE_PATCH_DPS : 0, frosty, GOO.sticky);
  }

  /** On its way: bonking enemies it passes through. */
  private bonk(owner: Owner, sl: Slime, x: number, y: number): void {
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (sl.hits.has(t) || Math.hypot(t.x - x, t.y - y) > this.bodyR(t) + BONK_PAD * this.size(sl)) continue;
      sl.hits.add(t);
      this.slimeHit(owner, t, BONK_DMG * (sl.mut === 'furious' ? FURIOUS_BONK : 1), sl);
      if (sl.kind === 'sticky') this.slow(owner, t, STICKY_BONK_SLOW, STICKY_BONK_MS);
      this.addFx(owner, 'splat', t.x, t.y, 0, KIND_COLORS[sl.kind].body);
      this.sfx(owner, 'slime-splat', t.x, 1.4, 0.4);
    }
  }

  private tickOut(owner: Owner, sl: Slime, dt: number): void {
    let tx = sl.tx;
    let ty = sl.ty;
    let reach = ARRIVE_PX;
    if (sl.homing) {
      if (this.alive(sl.homing)) { tx = sl.homing.x; ty = sl.homing.y; reach = this.bodyR(sl.homing) * 0.6 + ARRIVE_PX; }
      else sl.homing = null;
    }
    const d = Math.hypot(tx - sl.x, ty - sl.y);
    const step = OUT_SPEED * (1 + sl.fling * 0.3) * (this.sparked(owner) ? GULP_SPARK_SPEED : 1) * dt;
    if (d <= Math.max(step, reach)) {
      sl.x = sl.homing ? sl.x + (tx - sl.x) * Math.min(1, step / Math.max(d, 1)) : tx;
      sl.y = sl.homing ? sl.y + (ty - sl.y) * Math.min(1, step / Math.max(d, 1)) : ty;
      if (this.catchBody(owner, sl)) return;
      this.arrive(owner, sl);
      return;
    }
    sl.x += ((tx - sl.x) / d) * step;
    sl.y += ((ty - sl.y) / d) * step;
    this.trail(owner, sl);
    if (this.catchBody(owner, sl)) return;
    this.bonk(owner, sl, sl.x, sl.y);
  }

  /** A flung slime closes over the first body it reaches; Shreddy bites into it. */
  private catchBody(owner: Owner, sl: Slime): boolean {
    if (sl.fling) {
      if (!this.simulates(owner)) return false;
      const t = this.nearest(owner, sl.x, sl.y, 90);
      if (!t || Math.hypot(t.x - sl.x, t.y - sl.y) > this.bodyR(t) + 14 * this.size(sl)) return false;
      this.swallow(owner, sl, t);
      return true;
    }
    if (sl.kind !== 'shreddy') return false;
    const t = this.nearest(owner, sl.x, sl.y, 90);
    if (!t || Math.hypot(t.x - sl.x, t.y - sl.y) > this.bodyR(t) + 14 * this.size(sl)) return false;
    this.arrive(owner, sl);
    this.bite(owner, sl, t);
    return true;
  }

  private bite(owner: Owner, sl: Slime, t: Fighter): void {
    sl.latch = t;
    sl.latchUntil = this.now + SHRED_MS;
    sl.sitUntil = sl.latchUntil;
    sl.nextTick = this.now + 60;
    sl.acted = true;
    this.sfx(owner, 'clang', t.x, 1.5, 0.45);
    if (t === this.api.npc && this.simulates(owner)) this.relay(owner, `goox-la:${KINDS.indexOf(sl.kind)}`);
  }

  // ── Swallow (F+) ───────────────────────────────────────────────────────────

  private swallow(owner: Owner, sl: Slime, t: Fighter): void {
    const ms = Math.round((GULP_MS + GULP_CHARGE_MS * sl.fling) * t.statusDurMult);
    this.slimeHit(owner, t, GULP_DMG + GULP_CHARGE_DMG * sl.fling, sl);
    if (!this.alive(t)) { this.arrive(owner, sl); return; }
    this.engulf(owner, sl, t, ms);
    if (t === this.api.npc) this.relay(owner, `goox-eat:${KINDS.indexOf(sl.kind)}:${ms}`);
  }

  private engulf(owner: Owner, sl: Slime, t: Fighter, ms: number): void {
    sl.state = 'eat';
    sl.prey = t;
    sl.preyMs = ms;
    sl.preyUntil = this.now + ms;
    sl.nextTick = this.now + GULP_SHRED_MS;
    sl.nextStun = this.now + 350;
    sl.x = t.x;
    sl.y = t.y;
    this.addFx(owner, 'splat', t.x, t.y, 0, KIND_COLORS[sl.kind].body);
    this.addFx(owner, 'burst', t.x, t.y, 0, sl.mut ? MUT_COLOR[sl.mut] : KIND_COLORS[sl.kind].body);
    this.sfx(owner, 'slime-splat', t.x, 0.5, 0.8);
    this.sfx(owner, 'stretch', t.x, 0.7, 0.5);
  }

  private tickEat(owner: Owner, sl: Slime): void {
    const t = sl.prey;
    const now = this.now;
    if (!t || !this.alive(t) || now >= sl.preyUntil) {
      sl.state = 'back';
      sl.prey = null;
      sl.fling = 0;
      sl.spent = true;
      sl.dropX = sl.x;
      sl.dropY = sl.y;
      this.addFx(owner, 'splat', sl.x, sl.y, 0, KIND_COLORS[sl.kind].body);
      this.sfx(owner, 'bubble', sl.x, 0.7, 0.6);
      return;
    }
    sl.x = t.x;
    sl.y = t.y;
    if (!this.simulates(owner)) return;
    if (sl.mut === 'fiery') this.burn(owner, t, tier(BURN_DPS, sl), 600);
    if (sl.kind === 'slammy' && now >= sl.nextStun) {
      sl.nextStun = now + GULP_STUN_MS + GULP_STUN_GAP[0] + Math.random() * (GULP_STUN_GAP[1] - GULP_STUN_GAP[0]);
      this.stun(owner, t, GULP_STUN_MS);
      this.sfx(owner, 'stone-slam', t.x, 1.5, 0.5);
    }
    if (sl.kind === 'shreddy' && now >= sl.nextTick) {
      sl.nextTick = now + GULP_SHRED_MS;
      this.slimeHit(owner, t, GULP_SHRED_DMG, sl);
    }
  }

  private startCharge(owner: Owner): void {
    const s = this.side(owner);
    const sl = this.nextHome(owner);
    if (!sl || s.charge || s.slide) return;
    sl.state = 'charge';
    s.charge = { kind: sl.kind, born: this.now };
    this.sfx(owner, 'stretch', this.fighter(owner).x, 1.3, 0.35);
    this.relay(owner, `goox-cs:${KINDS.indexOf(sl.kind)}`);
  }

  private chargeK(owner: Owner): number {
    const c = this.side(owner).charge;
    return c ? Phaser.Math.Clamp((this.now - c.born - TAP_MS) / (CHARGE_MS - TAP_MS), 0, 1) : 0;
  }

  /** Put the charged slime back, unthrown. */
  private dropCharge(owner: Owner): boolean {
    const s = this.side(owner);
    if (!s.charge) return false;
    const sl = this.slime(owner, s.charge.kind);
    if (sl.state === 'charge') sl.state = 'home';
    s.charge = null;
    this.relay(owner, 'goox-cx');
    return true;
  }

  /** Let go: the ability is cast now, and `doSlide` finds the charged slime waiting. */
  private readyFling(owner: Owner): void {
    const s = this.side(owner);
    if (!s.charge) return;
    s.pending = { kind: s.charge.kind, power: this.chargeK(owner), at: this.now };
    this.relay(owner, `goox-ch:${KINDS.indexOf(s.charge.kind)}:${s.pending.power.toFixed(2)}`);
  }

  private tickCharge(owner: Owner): void {
    const s = this.side(owner);
    if (!s.charge) return;
    // A replica whose release never arrived; the player's own charge can be held as long as they like.
    if (!this.simulates(owner) && this.now - s.charge.born > 15000) this.dropCharge(owner);
    if (owner === 'player' && this.isPlayerControlLost()) this.dropCharge(owner);
  }

  cancelCharges(f: Fighter): string[] {
    const owner: Owner = f === this.api.player ? 'player' : 'npc';
    if (f !== this.fighter(owner)) return [];
    return this.dropCharge(owner) ? ['Swallow'] : [];
  }

  /** Where it lands, it gets to work. Friendly splits into three bits that each do it. */
  private arrive(owner: Owner, sl: Slime): void {
    sl.state = 'sit';
    sl.arrivedAt = this.now;
    sl.sitUntil = this.now + this.sitMs(owner, sl);
    sl.fling = 0;
    sl.latch = null;
    sl.nextTick = this.now + 90;
    sl.acted = false;
    sl.slams = 0;
    sl.homing = null;
    sl.hop = 1;
    this.sfx(owner, 'slime-splat', sl.x, 1, 0.45);
    this.landing(owner, sl.x, sl.y, sl);
    if (sl.mut === 'friendly') {
      const base = Math.random() * Math.PI * 2;
      const n = tier(BIT_COUNT, sl);
      sl.bits = Array.from({ length: n }, (_, i) => {
        const a = base + (i * Math.PI * 2) / n;
        const p = this.clampToArena(sl.x + Math.cos(a) * BIT_SPREAD, sl.y + Math.sin(a) * BIT_SPREAD, 16);
        return { x: sl.x, y: sl.y, fx: sl.x, fy: sl.y, tx: p.x, ty: p.y, born: this.now, acted: false };
      });
      this.sfx(owner, 'bubble', sl.x, 1.4, 0.45);
    }
  }

  /** The spots doing this slime's work right now: its three bits, or itself. */
  private spots(sl: Slime): { x: number; y: number; scale: number; ready: boolean }[] {
    if (!sl.bits) return [{ x: sl.x, y: sl.y, scale: 1, ready: true }];
    return sl.bits.map((b) => ({ x: b.x, y: b.y, scale: BIT_SCALE, ready: this.now - b.born >= BIT_OUT_MS }));
  }

  private tickSit(owner: Owner, sl: Slime, _dt: number): void {
    const now = this.now;
    if (sl.bits) {
      for (const b of sl.bits) {
        const k = Phaser.Math.Easing.Quadratic.Out(Math.min(1, (now - b.born) / BIT_OUT_MS));
        b.x = b.fx + (b.tx - b.fx) * k;
        b.y = b.fy + (b.ty - b.fy) * k;
      }
    }
    const mut = sl.mut;
    const sz = this.size(sl);
    if (sl.kind === 'shreddy') { this.tickShred(owner, sl); return; }
    const spots = this.spots(sl);
    const allReady = spots.every((p) => p.ready);

    if (sl.kind === 'slammy') {
      const slams = this.focus(owner, 'sledge') ? SLEDGE_SLAMS : 1;
      if (sl.slams < slams && allReady && now - sl.arrivedAt >= SLAM_WINDUP_MS + (sl.bits ? BIT_OUT_MS : 0) + sl.slams * SLEDGE_GAP_MS) {
        sl.slams++;
        sl.acted = sl.slams >= slams;
        for (const p of spots) {
          this.slamAt(owner, p.x, p.y, (this.focus(owner, 'sledge') ? SLEDGE_SLAM_R : SLAM_R) * sz * (sl.bits ? BIT_REACH : 1), this.slamDmg(owner) * p.scale, sl);
        }
        this.api.scene.cameras.main.shake(70, 0.0025);
      }
    } else if (sl.kind === 'sticky') {
      if (!sl.acted && allReady) {
        sl.acted = true;
        for (const p of spots) this.puddleAt(owner, p.x, p.y, sl, sl.bits ? BIT_REACH : 1);
      }
    } else if (sl.kind === 'sparky') {
      this.tickSpark(owner, sl, spots, allReady);
    } else if (allReady) {
      // Stocky: puffed up into a cube that swallows enemy shots.
      const r = CUBE_R * sz * (sl.bits ? BIT_REACH : 1);
      const zones = spots.map((p) => ({ x: p.x, y: p.y - r * 0.6, r }));
      if (!sl.acted) { sl.acted = true; this.sfx(owner, 'stretch', sl.x, 0.8, 0.5); }
      const room = (this.focus(owner, 'sledge') ? SLEDGE_CAUGHT_MAX : CAUGHT_MAX) - sl.caught.length;
      if (room > 0) {
        const got = this.catchShots(owner, zones, room);
        if (got.length) {
          sl.caught.push(...got);
          sl.hop = 0.6;
          this.sfx(owner, 'shield-absorb', sl.x, 1.3, 0.5);
        }
      }
      if (mut === 'frosty') this.chillShots(owner, spots.map((p) => ({ x: p.x, y: p.y, r: FROSTY_AURA_R * (sl.bits ? BIT_REACH : 1) })));
      if (mut === 'fiery' && this.simulates(owner) && now - sl.touchAt >= FIERY_CUBE_TICK) {
        sl.touchAt = now;
        for (const t of this.targetsOf(owner)) {
          if (!zones.some((z) => Math.hypot(t.x - z.x, t.y - (z.y + r * 0.6)) <= z.r + this.bodyR(t))) continue;
          this.slimeHit(owner, t, FIERY_CUBE_DMG, sl);
        }
      }
    }

    if (now >= sl.sitUntil) this.headHome(owner, sl);
  }

  private headHome(owner: Owner, sl: Slime): void {
    if (sl.bits) this.reform(owner, sl);
    sl.latch = null;
    sl.state = 'back';
    sl.dropX = sl.x;
    sl.dropY = sl.y;
    sl.hop = 1;
  }

  /** Sparky: three zaps, blinking on to the nearest body between them. */
  private tickSpark(owner: Owner, sl: Slime, spots: { x: number; y: number; scale: number }[], ready: boolean): void {
    const gap = SPARK_GAP_MS * (sl.mut === 'furious' ? 0.5 : 1);
    if (sl.slams >= SPARK_ZAPS || !ready || this.now < sl.arrivedAt + 90 + sl.slams * gap) return;
    sl.slams++;
    sl.acted = sl.slams >= SPARK_ZAPS;
    if (sl.slams > 1) {
      const t = this.nearest(owner, sl.x, sl.y, SPARK_HOP);
      const to = t ? this.clampToArena(t.x + (Math.random() - 0.5) * 44, t.y + (Math.random() - 0.5) * 44, 16)
        : this.clampToArena(sl.x + (Math.random() - 0.5) * 90, sl.y + (Math.random() - 0.5) * 90, 16);
      this.addLine(owner, 'line', sl.x, sl.y, to.x, to.y);
      for (const p of [...spots, ...(sl.bits ?? [])]) { p.x += to.x - sl.x; p.y += to.y - sl.y; }
      for (const b of sl.bits ?? []) { b.fx += to.x - sl.x; b.fy += to.y - sl.y; b.tx += to.x - sl.x; b.ty += to.y - sl.y; }
      sl.x = to.x;
      sl.y = to.y;
      sl.hop = 1;
    }
    const r = splashOf(this.fighter(owner), SPARK_R * this.size(sl) * (sl.bits ? BIT_REACH : 1));
    this.sfx(owner, 'zap', sl.x, 1.5 + sl.slams * 0.15, 0.4);
    for (const p of spots) {
      this.addFx(owner, 'zap', p.x, p.y, r, GOO.sparky);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - p.x, t.y - p.y) <= r + this.bodyR(t)) this.slimeHit(owner, t, SPARK_DMG * p.scale, sl);
      }
    }
  }

  /** Shreddy: hanging on to a body and sawing, or waiting on the floor for one to come near. */
  private tickShred(owner: Owner, sl: Slime): void {
    const now = this.now;
    if (sl.latch && (!this.alive(sl.latch) || !this.api.isTargetable(sl.latch))) { this.headHome(owner, sl); return; }
    if (!sl.latch) {
      const t = this.nearest(owner, sl.x, sl.y, SHRED_LUNGE_R);
      if (t && now - sl.arrivedAt > 150) this.bite(owner, sl, t);
      else if (now >= sl.sitUntil) this.headHome(owner, sl);
      return;
    }
    const t = sl.latch;
    const ang = this.t * 5 + sl.seed;
    const ride = this.bodyR(t) + 4;
    sl.x = t.x + Math.cos(ang) * ride;
    sl.y = t.y + Math.sin(ang) * ride * 0.8;
    const n = sl.bits?.length ?? 1;
    sl.bits?.forEach((b, i) => {
      b.x = t.x + Math.cos(ang + (i * Math.PI * 2) / n) * ride;
      b.y = t.y + Math.sin(ang + (i * Math.PI * 2) / n) * ride * 0.8;
    });
    if (now >= sl.nextTick) {
      sl.nextTick = now + SHRED_TICK_MS;
      this.slimeHit(owner, t, SHRED_DMG * (sl.bits ? n * BIT_SCALE : 1), sl);
      if (sl.mut === 'fiery') this.addPuddle(owner, t.x, t.y + 8, 20, 0, 1500, FIRE_PATCH_DPS, false, GOO.fiery);
      this.sfx(owner, 'claw', t.x, 1.8, 0.22);
    }
    if (now >= sl.latchUntil) this.headHome(owner, sl);
  }

  private tickBack(owner: Owner, sl: Slime, dt: number, up: boolean): void {
    const f = this.fighter(owner);
    if (!up || !f) { sl.state = 'home'; return; }
    const d = Math.hypot(f.x - sl.x, f.y - sl.y);
    if (sl.kind === 'sparky') {
      this.addLine(owner, 'line', sl.x, sl.y, f.x, f.y);
      this.sfx(owner, 'zap', f.x, 1.8, 0.3);
      this.goHome(owner, sl);
      return;
    }
    const step = BACK_SPEED * (sl.mut === 'furious' ? (sl.evo ? 3 : 2) : 1) * (this.sparked(owner) ? GULP_SPARK_SPEED : 1) * dt;
    if (d <= Math.max(step, HOME_PX)) {
      this.goHome(owner, sl);
      this.sfx(owner, 'bubble', f.x, 1.1, 0.35);
      return;
    }
    sl.x += ((f.x - sl.x) / d) * step;
    sl.y += ((f.y - sl.y) / d) * step;
    this.trail(owner, sl);
  }

  /** Frosty Stocky: hostile shots near the cube crawl. */
  private chillShots(owner: Owner, zones: { x: number; y: number; r: number }[]): void {
    for (const go of this.api.projectiles.getChildren()) {
      const p = go as Projectile;
      if (this.chilledShots.has(p) || !this.hostile(p, owner)) continue;
      if (!zones.some((z) => Math.hypot(p.x - z.x, p.y - z.y) <= z.r)) continue;
      this.chilledShots.add(p);
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (body) body.velocity.scale(FROSTY_AURA_SLOW);
      p.setTint(0xbfe9ff);
    }
  }

  private tickTreats(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    for (let i = s.treats.length - 1; i >= 0; i--) {
      const tr = s.treats[i];
      tr.x += tr.vx * dt;
      tr.y += tr.vy * dt;
      tr.traveled += SNACK_SPEED * dt;
      let done = tr.traveled >= SNACK_RANGE || tr.x < b.left || tr.x > b.right || tr.y < b.top || tr.y > b.bottom;
      if (!done) {
        // One of our own slimes out in the field gobbles it up.
        const fed = s.slimes.find((sl) => this.afield(sl)
          && (Math.hypot(sl.x - tr.x, sl.y - tr.y) <= 20 * this.size(sl)
            || (sl.bits?.some((bt) => Math.hypot(bt.x - tr.x, bt.y - tr.y) <= 14) ?? false)));
        if (fed) {
          done = true;
          if (this.simulates(owner)) {
            for (const sl of this.focus(owner, 'treatbag') ? s.slimes.filter((x) => s.order.includes(x.kind)) : [fed]) {
              const pool = MUTS.filter((m) => m !== sl.mut);
              this.mutate(owner, sl, pool[Math.floor(Math.random() * pool.length)], SNACK_MUT_MS);
            }
          }
          fed.hop = 1;
          this.sfx(owner, 'bubble', tr.x, 0.9, 0.5);
        }
      }
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - tr.x, t.y - tr.y) > this.bodyR(t) + 8) continue;
          done = true;
          this.addFx(owner, 'splat', tr.x, tr.y, 0, GOO.treat);
          if (!this.simulates(owner)) break;
          this.hit(owner, t, SNACK_DMG);
          s.mark = { target: t, until: this.now + MARK_MS };
          this.sfx(owner, 'status-mark', t.x, 1.2, 0.6);
          if (t === this.api.npc) this.relay(owner, `goox-mk:${MARK_MS}`);
          break;
        }
      }
      if (done) s.treats.splice(i, 1);
    }
  }

  // ── Shield ─────────────────────────────────────────────────────────────────

  /** A hit on the shield: the outermost layer takes it, and every layer answers in its own way. */
  private absorb(owner: Owner, amount: number): boolean {
    const s = this.side(owner);
    const sh = s.shield;
    if (amount <= 0) return false;
    if (!sh) return s.guard?.prev?.(amount) ?? false;
    const f = this.fighter(owner);
    const all = this.layers(owner);
    const now = this.now;
    const attacker = this.nearest(owner, f.x, f.y, SHIELD_ATTACKER_R);
    const dodger = all.find((l) => l.kind === 'sparky' && now >= l.nextBlink);
    if (dodger) {
      dodger.nextBlink = now + SHIELD_BLINK_MS;
      this.blinkAway(owner, attacker);
      return true;
    }
    sh.hp -= amount;
    sh.hurtAt = now;
    this.sfx(owner, 'shield-absorb', f.x, 1.1, 0.5);
    for (const l of all) {
      if (attacker && l.mut === 'fiery') this.burn(owner, attacker, tier(BURN_DPS, l), BURN_MS);
      if (attacker && l.mut === 'frosty') this.chill(owner, attacker, l);
      if (l.kind === 'sticky' && now - l.lastPuddle >= SHIELD_PUDDLE_MS) {
        l.lastPuddle = now;
        this.addPuddle(owner, f.x, f.y, 50, 0.4, 3500, l.mut === 'fiery' ? FIRE_PATCH_DPS : 0, l.mut === 'frosty', GOO.sticky);
      }
    }
    if (sh.hp <= 0) {
      this.breakShield(owner);
      this.relay(owner, 'goox-sx');
    } else {
      this.relay(owner, `goox-shp:${Math.round(sh.hp)}`);
    }
    return true;
  }

  /** Sparky's layer: out of the way of a hit, to whichever side has the room. */
  private blinkAway(owner: Owner, from: Fighter | null): void {
    const f = this.fighter(owner);
    const away = from ? Math.atan2(f.y - from.y, f.x - from.x) : Math.random() * Math.PI * 2;
    const spots = [0.9, -0.9, 0].map((d) => this.clampToArena(f.x + Math.cos(away + d) * SHIELD_BLINK_PX, f.y + Math.sin(away + d) * SHIELD_BLINK_PX, this.bodyR(f)));
    const to = spots.reduce((a, b) => (Math.hypot(b.x - f.x, b.y - f.y) > Math.hypot(a.x - f.x, a.y - f.y) + 1 ? b : a));
    this.addLine(owner, 'line', f.x, f.y, to.x, to.y);
    this.sfx(owner, 'zap', to.x, 1.3, 0.6);
    this.relay(owner, `goox-bk:${Math.round(to.x - f.x)}:${Math.round(to.y - f.y)}`);
    this.place(f, to.x, to.y);
  }

  /** The outermost layer bursts. Whatever is under it is now what hits land on. */
  private breakShield(owner: Owner): void {
    const s = this.side(owner);
    const sh = s.shield;
    if (!sh) return;
    const f = this.fighter(owner);
    s.shield = s.under.pop() ?? null;
    if (!s.shield) this.dropGuard(owner);
    const sl = this.slime(owner, sh.kind);
    const fallguy = this.focus(owner, 'fallguy');
    this.exhaust(owner, sl, fallguy ? FALLGUY_TIRED_MS : SHIELD_TIRED_MS);
    this.addFx(owner, 'splat', f.x, f.y, 0, KIND_COLORS[sh.kind].body);
    this.sfx(owner, 'shield-break', f.x, 1.2, 0.6);
    this.sfx(owner, 'slime-splat', f.x, 0.7, 0.6);
    if (fallguy) {
      this.slamAt(owner, f.x, f.y, FALLGUY_BURST_R, FALLGUY_BURST_DMG, sh);
      if (!s.shield) this.doShield(owner);
    }
  }

  private dropGuard(owner: Owner): void {
    const s = this.side(owner);
    const g = s.guard;
    s.guard = null;
    if (g && g.on.damageAbsorber === g.fn) g.on.damageAbsorber = g.prev;
  }

  /** Every layer off at once, their slimes back home. */
  private dropShield(owner: Owner): void {
    const s = this.side(owner);
    for (const sh of this.layers(owner)) {
      const sl = this.slime(owner, sh.kind);
      if (sl.state === 'shield') sl.state = 'home';
    }
    s.shield = null;
    s.under = [];
    this.dropGuard(owner);
  }

  private tickShield(owner: Owner): void {
    for (const sh of this.layers(owner)) this.tickLayer(owner, sh);
    if (this.isKing(owner)) this.tickKing(owner);
  }

  private tickLayer(owner: Owner, sh: Shield): void {
    const f = this.fighter(owner);
    const now = this.now;
    if (sh.kind === 'slammy' && now >= sh.nextSlam) {
      const slamR = splashOf(f, SHIELD_SLAM_R);
      const t = this.nearest(owner, f.x, f.y, slamR);
      if (t) {
        sh.nextSlam = now + SHIELD_SLAM_MS;
        const x = (f.x + t.x) / 2;
        const y = (f.y + t.y) / 2;
        this.addFx(owner, 'slam', x, y, splashOf(f, 55), GOO.slammy, sh.mut === 'frosty', sh.mut === 'fiery');
        this.sfx(owner, 'stone-slam', x, 1.2, 0.55);
        if (this.simulates(owner)) {
          for (const v of this.targetsOf(owner)) {
            if (Math.hypot(v.x - f.x, v.y - f.y) > slamR + this.bodyR(v)) continue;
            this.slimeHit(owner, v, SHIELD_SLAM_DMG, sh);
            this.stun(owner, v, SHIELD_SLAM_STUN);
          }
        }
      }
    }
    if (sh.kind === 'shreddy' && now >= sh.nextSaw) {
      const r = splashOf(f, SHIELD_SAW_R + (this.isKing(owner) ? 14 : 0));
      const near = this.targetsOf(owner).filter((v) => Math.hypot(v.x - f.x, v.y - f.y) <= r + this.bodyR(v));
      if (near.length) {
        sh.nextSaw = now + SHIELD_SAW_MS;
        this.sfx(owner, 'claw', f.x, 1.7, 0.25);
        for (const v of near) this.slimeHit(owner, v, SHIELD_SAW_DMG, sh);
      }
    }
    if (sh.kind === 'stocky') {
      if (!sh.held && now >= sh.nextCatch) {
        const got = this.catchShots(owner, [{ x: f.x, y: f.y, r: SHIELD_CATCH_R + (this.isKing(owner) ? 14 : 0) }], 1);
        if (got.length) {
          sh.held = { dmg: got[0], at: now + SHIELD_SPIT_DELAY };
          sh.nextCatch = now + SHIELD_CATCH_MS;
          this.sfx(owner, 'shield-absorb', f.x, 1.4, 0.55);
        }
      }
      if (sh.held && now >= sh.held.at) {
        this.spit(owner, sh.held.dmg);
        sh.held = null;
      }
    }
  }

  /** King Slime: whoever it wobbles into is bounced off. */
  private tickKing(owner: Owner): void {
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    const f = this.fighter(owner);
    for (const t of this.targetsOf(owner)) {
      if (this.now - (s.bounced.get(t) ?? -1e9) < KING_EVERY) continue;
      if (Math.hypot(t.x - f.x, t.y - f.y) > KING_R + this.bodyR(t)) continue;
      s.bounced.set(t, this.now);
      const ang = Math.atan2(t.y - f.y, t.x - f.x);
      this.slimeHit(owner, t, KING_DMG, null);
      this.push(t, Math.cos(ang) * KING_PUSH_SPEED, Math.sin(ang) * KING_PUSH_SPEED);
      if (t === this.api.npc) this.relay(owner, `goox-bn:${Math.round(Math.cos(ang) * KING_PUSH_SPEED)}:${Math.round(Math.sin(ang) * KING_PUSH_SPEED)}`);
      this.addFx(owner, 'splat', (t.x + f.x) / 2, (t.y + f.y) / 2, 0, GOO.lime);
      this.wobble(owner);
      this.sfx(owner, 'boing', t.x, 0.7, 0.7);
    }
  }

  private push(f: Fighter, vx: number, vy: number): void {
    if (this.owns(f)) this.pushes.set(f, { vx, vy, until: this.now + KING_PUSH_MS });
  }

  private tickPushes(dt: number): void {
    for (const [f, p] of this.pushes) {
      if (this.now >= p.until || !this.alive(f)) { this.pushes.delete(f); continue; }
      this.place(f, f.x + p.vx * dt, f.y + p.vy * dt);
    }
  }

  // ── Spits (Stocky's caught shots, sent back) ───────────────────────────────

  private spit(owner: Owner, dmg: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = this.aimOf(owner);
    this.side(owner).spits.push({
      x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * SPIT_SPEED, vy: Math.sin(ang) * SPIT_SPEED,
      dmg: Phaser.Math.Clamp(dmg, SPIT_MIN, SPIT_MAX), traveled: 0,
    });
    this.sfx(owner, 'snap-back', f.x, 1.2, 0.4);
  }

  private tickSpits(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    while (s.spitQueue.length && now >= s.spitQueue[0].at) this.spit(owner, s.spitQueue.shift()!.dmg);
    const b = this.api.bounds;
    for (let i = s.spits.length - 1; i >= 0; i--) {
      const p = s.spits[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.traveled += SPIT_SPEED * dt;
      let done = p.traveled >= SPIT_RANGE || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > this.bodyR(t) + 6) continue;
          done = true;
          this.hit(owner, t, p.dmg);
          this.addFx(owner, 'splat', p.x, p.y, 0, GOO.stocky);
          this.sfx(owner, 'projectile-impact', p.x, 1.1, 0.5);
          break;
        }
      }
      if (done) s.spits.splice(i, 1);
    }
  }

  // ── Slide ──────────────────────────────────────────────────────────────────

  private tickSlide(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const sd = s.slide;
    const f = this.fighter(owner);
    if (!sd || !f) return;
    const now = this.now;
    const cx = Math.cos(sd.ang);
    const cy = Math.sin(sd.ang);
    // The npc slides on its own here; the player through `playerVelocity`.
    if (owner === 'npc' && this.simulates('npc')) this.place(f, f.x + cx * sd.speed * dt, f.y + cy * sd.speed * dt);
    const riders: Pt[] = [{ x: f.x, y: f.y }];
    if (sd.mut === 'friendly') {
      riders.push({ x: f.x - cy * SLIDE_SIDE_PX, y: f.y + cx * SLIDE_SIDE_PX });
      riders.push({ x: f.x + cy * SLIDE_SIDE_PX, y: f.y - cx * SLIDE_SIDE_PX });
    }
    // The trail.
    if (Math.hypot(f.x - sd.lastX, f.y - sd.lastY) >= SLIDE_DROP) {
      if (sd.kind === 'shreddy') this.addLine(owner, 'cut', sd.lastX, sd.lastY + 10, f.x, f.y + 10);
      sd.lastX = f.x;
      sd.lastY = f.y;
      const sticky = sd.kind === 'sticky';
      let slow = sticky ? SLIDE_STICKY_SLOW : SLIDE_TRAIL_SLOW;
      if (sd.mut === 'frosty') slow = Math.max(slow, SLIDE_FROSTY_SLOW);
      const ms = sticky ? SLIDE_STICKY_MS : SLIDE_TRAIL_MS;
      const r = (sticky ? SLIDE_TRAIL_R + 4 : SLIDE_TRAIL_R) * (sd.mut === 'furious' ? 1.2 : 1);
      for (const p of riders) {
        this.addPuddle(owner, p.x, p.y + 10, r, slow, ms, sd.mut === 'fiery' ? SLIDE_FIERY_DPS : 0, sd.mut === 'frosty', KIND_COLORS[sd.kind].body);
      }
    }
    // Slammy pounds the floor as it goes.
    if (sd.kind === 'slammy' && now >= sd.nextSlam) {
      sd.nextSlam = now + SLIDE_SLAM_MS;
      this.slamAt(owner, f.x + cx * 20, f.y + cy * 20, SLIDE_SLAM_R, SLIDE_SLAM_DMG, sd);
    }
    // Shreddy cuts through whoever is in the way.
    if (sd.kind === 'shreddy' && this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (sd.hits.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 26) continue;
        this.slimeHit(owner, t, SLIDE_SHRED_DMG, sd);
        this.sfx(owner, 'slash', t.x, 1, 0.5);
        if (sd.mut !== 'furious') sd.hits.add(t);
      }
    }
    // Furious rams.
    if (sd.mut === 'furious' && this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (sd.hits.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 24) continue;
        sd.hits.add(t);
        this.hit(owner, t, SLIDE_RAM_DMG);
        this.addFx(owner, 'splat', t.x, t.y, 0, GOO.furious);
        this.sfx(owner, 'hit-heavy', t.x, 1, 0.5);
      }
    }
    // Run over your own slimes: home they come, with the rider's mutation.
    if (this.simulates(owner)) {
      for (const sl of s.slimes) {
        if (!this.afield(sl)) continue;
        const near = riders.some((p) => Math.hypot(sl.x - p.x, sl.y - p.y) <= SLIDE_PICK_R
          || (sl.bits?.some((b) => Math.hypot(b.x - p.x, b.y - p.y) <= SLIDE_PICK_R) ?? false));
        if (near) this.pickUp(owner, sl, sd);
      }
    }
    if (now - sd.born >= sd.ms) {
      s.slide = null;
      const sl = this.slime(owner, sd.kind);
      if (sl.state === 'ride') { sl.state = 'home'; sl.hop = 1; }
      this.addFx(owner, 'splat', f.x, f.y + 10, 0, KIND_COLORS[sd.kind].body);
      this.sfx(owner, 'slime-splat', f.x, 1.2, 0.4);
    }
  }

  // ── Rain ───────────────────────────────────────────────────────────────────

  private tickRain(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const rain = s.rain;
    if (!rain) return;
    const now = this.now;
    const f = this.fighter(owner);
    const stocky: { x: number; y: number; r: number }[] = [];
    let live = 0;
    for (const d of rain.drops) {
      if (d.gone) continue;
      live++;
      if (!d.landed) {
        if (now < d.landAt + RAIN_FALL_MS) continue;
        d.landed = true;
        this.rainLand(owner, d);
        if (Math.random() < 0.3) this.sfx(owner, 'slime-splat', d.x, 0.9 + Math.random() * 0.6, 0.35);
        continue;
      }
      if (!d.back) {
        if (now - rain.born < RAIN_STAY_MS + (d.landAt - rain.born) * 0.3) {
          if (d.kind === 'stocky') stocky.push({ x: d.x, y: d.y - RAIN_CUBE_R * 0.6, r: RAIN_CUBE_R });
          continue;
        }
        d.back = true;
        d.bx = d.x;
        d.by = d.y;
      }
      // Hopping home, and gone when they get there — they do not join the queue.
      const tx = f?.x ?? d.bx;
      const ty = f?.y ?? d.by;
      const dist = Math.hypot(tx - d.bx, ty - d.by);
      const step = RAIN_BACK_SPEED * dt;
      if (dist <= Math.max(step, HOME_PX) || !this.alive(f)) {
        d.gone = true;
        if (d.mut === 'friendly' && this.alive(f) && this.simulates(owner)) f.heal(1);
        continue;
      }
      d.bx += ((tx - d.bx) / dist) * step;
      d.by += ((ty - d.by) / dist) * step;
    }
    if (stocky.length) this.catchShots(owner, stocky);
    if (!live) s.rain = null;
  }

  /** One rain slime touching down. Super Slime: a mutated one lands its mutation too, and a Friendly one lands three times. */
  private rainLand(owner: Owner, d: Drop): void {
    const st: Strain = { mut: d.mut, evo: false, power: 0 };
    const big = d.mut === 'furious' ? FURIOUS_SIZE[0] : 1;
    const spots = d.mut === 'friendly'
      ? [0, 1, 2].map((i) => ({ x: d.x + Math.cos(d.seed + i * 2.09) * 38, y: d.y + Math.sin(d.seed + i * 2.09) * 38, k: RAIN_MUT_SCALE }))
      : [{ x: d.x, y: d.y, k: 1 }];
    this.landing(owner, d.x, d.y, st, RAIN_MUT_SCALE);
    for (const p of spots) {
      if (d.kind === 'slammy') this.slamAt(owner, p.x, p.y, RAIN_SLAM_R * big, RAIN_SLAM_DMG * p.k, st, RAIN_SHATTER);
      else if (d.kind === 'sticky') {
        this.addPuddle(owner, p.x, p.y, RAIN_PUDDLE_R * big * (p.k < 1 ? BIT_REACH : 1), d.mut === 'frosty' ? FROSTY_PUDDLE_SLOW : RAIN_PUDDLE_SLOW, RAIN_PUDDLE_MS,
          d.mut === 'fiery' ? FIRE_PATCH_DPS : 0, d.mut === 'frosty', GOO.sticky);
        this.addFx(owner, 'splat', p.x, p.y, 0, GOO.sticky);
      } else if (d.kind === 'sparky') {
        this.addFx(owner, 'zap', p.x, p.y, RAIN_SLAM_R * big, GOO.sparky);
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) <= RAIN_SLAM_R * big + this.bodyR(t)) this.slimeHit(owner, t, RAIN_ZAP_DMG * p.k, st);
        }
      } else if (d.kind === 'shreddy') {
        this.addFx(owner, 'splat', p.x, p.y, 0, GOO.shreddy);
        const t = this.nearest(owner, p.x, p.y, RAIN_SHRED_R * big);
        if (t) {
          this.addLine(owner, 'cut', p.x, p.y, t.x, t.y);
          this.slimeHit(owner, t, RAIN_SHRED_DMG * p.k, st);
        }
      } else this.addFx(owner, 'splat', p.x, p.y, 0, GOO.stocky);
    }
  }

  private tickPuddles(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.puddles = s.puddles.filter((p) => now < p.until);
    if (!this.simulates(owner)) return;
    // Burning ground keeps a burn on whoever stands in it.
    for (const p of s.puddles) {
      if (p.burn <= 0) continue;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - p.x, (t.y - p.y) / 0.62) > p.r + this.bodyR(t) * 0.5) continue;
        this.burn(owner, t, p.burn, 600);
      }
    }
  }

  /** Slows and burns for everyone the slimes have touched. */
  private tickVictims(dt: number): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    const bodies = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.simulates(owner)) continue;
      for (const t of this.targetsOf(owner)) bodies.add(t);
    }
    for (const f of this.victims.keys()) bodies.add(f);
    for (const f of bodies) {
      if (!this.alive(f)) { this.victims.delete(f); continue; }
      const v = this.victims.get(f);
      if (v) {
        v.slows = v.slows.filter((s) => now < s.until);
        for (const key of ['burn', 'bleed'] as const) {
          const b = v[key];
          if (!b) continue;
          if (now >= b.until) { v[key] = null; continue; }
          b.acc += dt * 1000;
          while (b.acc >= BURN_TICK_MS) {
            b.acc -= BURN_TICK_MS;
            this.hit(b.by, f, b.dps * (BURN_TICK_MS / 1000), { dot: true });
          }
        }
        if (!v.slows.length && !v.burn && !v.bleed && now >= v.thawAt) this.victims.delete(f);
      }
      const slow = this.slowOf(f);
      if (slow > 0) {
        f.gooSlowMult = 1 - slow;
        this.slowed.add(f);
        touched.add(f);
      }
    }
    for (const f of this.slowed) {
      if (touched.has(f)) continue;
      f.gooSlowMult = 1;
      this.slowed.delete(f);
    }
    for (const [f, until] of this.holds) if (!this.alive(f) || now >= until) this.holds.delete(f);
  }

  /** What a body takes and how big it is, both sides' slimes counted. */
  private tickBodies(): void {
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.swollen]);
    for (const o of BOTH) for (const sl of this.side(o).slimes) if (sl.state === 'eat' && sl.prey) bodies.add(sl.prey);
    for (const f of bodies) {
      if (!f) continue;
      let take = 1;
      let big = 1;
      for (const o of BOTH) {
        if (f === this.fighter(o)) {
          if (this.side(o).slide?.kind === 'stocky') take *= SLIDE_STOCKY_RESIST;
          if (this.benched(o, 'stocky')) take *= BENCH_RESIST;
        }
        if (this.preyKind(o, f) === 'stocky') { take *= GULP_STOCKY_VULN; big = GULP_STOCKY_HITBOX; }
      }
      f.gooIncomingMult = take;
      this.swell(f, big);
      if (take !== 1 || big !== 1) this.swollen.add(f); else this.swollen.delete(f);
    }
  }

  private swell(f: Fighter, k: number): void {
    if (f.gooHitboxMult === k) return;
    f.gooHitboxMult = k;
    if (f.active && f.body) f.applySizeMult();
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private shelfSlots(owner: Owner): ShelfSlot[] {
    const now = this.now;
    const count: Record<ShelfZone, number> = { queue: 0, bench: 0, nursery: 0 };
    return this.zones(owner).map((zone) => {
      const kind = this.slotKind(owner, zone, count[zone]++);
      if (!kind) return { zone, kind: null, mut: null, evo: false, state: 'ready', tired: 0, mutLeft: 0, power: 0, brew: 0 };
      const sl = this.slime(owner, kind);
      const state = sl.state === 'home' ? 'ready' : sl.state === 'tired' || sl.state === 'shield' || sl.state === 'ride' ? sl.state : 'out';
      return {
        zone, kind, mut: sl.mut, evo: sl.evo, state,
        tired: sl.state === 'tired' ? Math.max(0, (sl.tiredUntil - now) / sl.tiredMs) : 0,
        mutLeft: sl.mut ? Math.min(1, Math.max(0, (sl.mutUntil - now) / sl.mutMs)) : 0,
        power: sl.power, brew: Math.min(1, sl.brew / EVOLVE_MS),
      };
    });
  }

  private rects(): Phaser.Geom.Rectangle[] {
    return shelfRects(this.api.width / 2, this.api.stripTop(), this.zones('player'));
  }

  private draw(): void {
    const gg = this.groundGfx!;
    const sg = this.slimeGfx!;
    const ag = this.airGfx!;
    const kg = this.skyGfx!;
    const hg = this.stripGfx!;
    for (const g of [gg, sg, ag, kg, hg]) g.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);

      if (s.rain) {
        const age = now - s.rain.born;
        const a = Math.min(1, age / 300) * Math.min(1, Math.max(0, (RAIN_STAY_MS + 1800 - age) / 600));
        drawRainSky(kg, col, this.api.width, this.api.height, a, t);
      }

      for (const p of s.puddles) {
        drawPuddle(gg, col, p.x, p.y, p.r, (p.until - now) / 1000, t, p.seed, p.burn > 0, p.frost, p.base);
      }

      if (s.mark && this.alive(s.mark.target)) {
        const m = s.mark.target;
        drawMark(ag, col, m.x, m.y, this.bodyR(m), t, Math.min(1, (s.mark.until - now) / 400));
      }

      // The slimes out in the field.
      for (const sl of s.slimes) {
        if (sl.state === 'home' && (!this.isGoo(owner) || !s.order.includes(sl.kind))) continue;
        if (sl.state === 'tired' || sl.state === 'ride' || sl.state === 'shield' || sl.state === 'charge' || sl.state === 'eat') continue;
        const look = sl.state === 'home' ? (f?.facingAngle ?? 0) : Math.atan2(sl.ty - sl.y, sl.tx - sl.x);
        const flying = sl.state === 'out' || sl.state === 'back';
        const bob = flying ? -Math.abs(Math.sin(t * 14 + sl.seed)) * 8 : 0;
        const home = sl.state === 'home';
        const base = {
          kind: sl.kind, mut: sl.mut, evo: sl.evo, size: (home ? 0.62 : 1 + sl.fling * 0.5) * this.size(sl), look, sawing: !!sl.latch || sl.state === 'out', alpha: 1, seed: sl.seed,
        };
        if (sl.state === 'sit' && sl.bits) {
          for (const b of sl.bits) {
            drawSlime(sg, col, b.x, b.y, { ...base, size: BIT_SCALE * this.size(sl), squash: 0.1, puff: sl.kind === 'stocky' ? 0.5 : 0 }, t);
          }
          if (sl.latch) drawShredSparks(ag, col, sl.x, sl.y, t);
          continue;
        }
        if (sl.latch) drawShredSparks(ag, col, sl.x, sl.y, t);
        let squash = flying ? -0.25 : sl.hop * 0.5 * Math.sin(sl.hop * Math.PI);
        let raise = 0;
        let puff = 0;
        if (sl.state === 'sit') {
          const age = now - sl.arrivedAt;
          if (sl.kind === 'slammy') {
            const beat = age - Math.max(0, sl.slams - (sl.acted ? 1 : 0)) * SLEDGE_GAP_MS;
            raise = sl.acted ? 0 : Phaser.Math.Clamp(beat / SLAM_WINDUP_MS, 0, 1);
            if (sl.slams && age - SLAM_WINDUP_MS - (sl.slams - 1) * SLEDGE_GAP_MS < 200) squash = 0.6;
          }
          if (sl.kind === 'stocky') puff = Math.min(1, age / 160);
        }
        if (home) squash += Math.sin(t * 5 + sl.seed) * 0.08 - sl.hop * 0.3;
        drawSlime(sg, col, sl.x, sl.y + bob, { ...base, squash, raise, puff }, t);
        if (sl.kind === 'stocky' && sl.caught.length) {
          sl.caught.forEach((_, i) => drawCaught(ag, col, sl.x, sl.y - 14 - (puff * 12), t, i));
        }
      }

      // The shield: a ring of jelly for each layer, and its slime (or three) orbiting.
      const layers = this.layers(owner);
      if (layers.length && this.alive(f)) {
        drawCake(ag, col, f.x, f.y, layers.map((l) => ({ kind: l.kind, mut: l.mut, frac: l.hp / l.max, hurt: Math.max(0, 1 - (now - l.hurtAt) / 250) })), t);
        layers.forEach((sh, li) => {
          const n = sh.mut === 'friendly' ? Math.max(1, Math.ceil((sh.hp / sh.max) * 3)) : 1;
          for (let i = 0; i < n; i++) {
            const ang = (li % 2 ? -1 : 1) * t * 2.2 + (i * Math.PI * 2) / n + li * 2.1;
            drawSlime(ag, col, f.x + Math.cos(ang) * (34 + li * 9), f.y + Math.sin(ang) * (24 + li * 8), {
              kind: sh.kind, mut: sh.mut, evo: sh.evo, bare: true, size: n > 1 ? 0.55 : 0.75, squash: 0, look: ang, alpha: 0.95, seed: i,
              puff: sh.kind === 'stocky' && sh.held ? 0.4 : 0, raise: sh.kind === 'slammy' ? Math.max(0, 1 - (sh.nextSlam - now) / SHIELD_SLAM_MS) : 0,
              sawing: sh.kind === 'shreddy',
            }, t);
          }
        });
      }

      // F held: the next slime swelling overhead.
      if (s.charge && this.alive(f)) {
        const sl = this.slime(owner, s.charge.kind);
        const k = this.chargeK(owner);
        const y = f.y - 52 - k * 8;
        drawCharging(ag, col, f.x, y, sl.kind, sl.mut, k, t);
        drawSlime(ag, col, f.x, y, { kind: sl.kind, mut: sl.mut, evo: sl.evo, bare: true, size: 0.8 + k * 0.6, squash: Math.sin(t * 12) * 0.1 * (1 + k), look: Math.PI / 2, alpha: 1, seed: 2, sawing: true }, t);
      }

      // Swallowed whole.
      for (const sl of s.slimes) {
        if (sl.state !== 'eat' || !sl.prey) continue;
        drawSwallow(ag, col, sl.prey.x, sl.prey.y, this.bodyR(sl.prey), sl.kind, sl.mut, sl.evo, (sl.preyUntil - now) / sl.preyMs, t);
      }

      // The ride: the slime under the caretaker, and the two Friendly outriders.
      if (s.slide && this.alive(f)) {
        const sd = s.slide;
        const cx = Math.cos(sd.ang);
        const cy = Math.sin(sd.ang);
        const look = { kind: sd.kind, mut: sd.mut, evo: sd.evo, sawing: true, size: 1.05, squash: 0.45, look: sd.ang, alpha: 1, seed: 3 };
        drawSlime(sg, col, f.x, f.y + 14, look, t);
        if (sd.mut === 'friendly') {
          drawSlime(sg, col, f.x - cy * SLIDE_SIDE_PX, f.y + cx * SLIDE_SIDE_PX + 8, { ...look, size: 0.7 }, t);
          drawSlime(sg, col, f.x + cy * SLIDE_SIDE_PX, f.y - cx * SLIDE_SIDE_PX + 8, { ...look, size: 0.7 }, t);
        }
      }

      // The rain: shadows, falling slimes, the landed ones, and the hop home.
      if (s.rain) {
        for (const d of s.rain.drops) {
          if (d.gone) continue;
          const look: Omit<SlimeLook, 'squash'> = { kind: d.kind, mut: d.mut, size: d.mut === 'furious' ? 0.95 : 0.72, look: Math.PI / 2, alpha: 1, seed: d.seed };
          if (!d.landed) {
            const k = Phaser.Math.Clamp((now - d.landAt) / RAIN_FALL_MS, 0, 1);
            if (now < d.landAt - 200) continue;
            drawRainShadow(gg, d.x, d.y, k);
            if (k > 0) drawSlime(ag, col, d.x, d.y - (1 - k) * (1 - k) * 420, { ...look, squash: -0.4 }, t);
          } else if (!d.back) {
            const age = now - (d.landAt + RAIN_FALL_MS);
            drawSlime(sg, col, d.x, d.y, {
              ...look, squash: Math.max(0, 0.6 - age / 300) + Math.sin(t * 5 + d.seed) * 0.06,
              puff: d.kind === 'stocky' ? Math.min(1, age / 160) * 0.5 : 0,
            }, t);
          } else {
            const bob = -Math.abs(Math.sin(t * 16 + d.seed)) * 7;
            drawSlime(sg, col, d.bx, d.by + bob, { ...look, squash: -0.25, alpha: 0.9 }, t);
          }
        }
      }

      for (const tr of s.treats) drawTreat(ag, col, tr.x, tr.y, t);
      for (const p of s.spits) drawSpit(ag, col, p.x, p.y, Math.atan2(p.vy, p.vx));
      for (const e of s.fx) {
        const k = (now - e.born) / FX_MS;
        if (e.kind === 'burst') drawMutBurst(ag, e.x, e.y, k, e.color, e.r > 0);
        else if (e.kind === 'line') drawZapLine(ag, col, e.x, e.y, e.x1!, e.y1!, k, e.seed);
        else if (e.kind === 'cut') drawCut(gg, col, e.x, e.y, e.x1!, e.y1!, k);
        else if (e.kind === 'zap') drawZapRing(ag, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'slam') drawSlam(ag, col, e.x, e.y, e.r, k, e.seed, e.frost, e.fire);
        else drawSplat(ag, col, e.x, e.y, k, e.seed, e.color);
      }

      // The npc's slimes as pips under its own health bar.
      if (owner === 'npc' && this.isGoo('npc') && this.alive(f) && f.visible) {
        drawPips(ag, col, f.x, f.y - 26, this.shelfSlots('npc'));
      }
    }

    // The player's shelf under the top health bar. It is where you tell the slimes apart, so it keeps their own colours.
    if (this.isGoo('player') && this.alive(this.api.player)) {
      drawShelf(hg, this.focused('player') ? (c) => c : this.pcol, this.rects(), this.shelfSlots('player'), this.api.stripTop() - 8, t, this.drag);
    }
    this.drawLabel();
  }

  /** Point at a slime on the shelf and a tag says who it is, and what it does for you from there. */
  private drawLabel(): void {
    const p = this.api.pointer;
    const cam = this.api.scene.cameras.main;
    const i = this.isGoo('player') && !this.drag ? this.shelfSlotAt(p.worldX - cam.scrollX, p.worldY - cam.scrollY) : -1;
    const slot = i >= 0 ? this.shelfSlots('player')[i] : null;
    if (!slot) { this.label?.setVisible(false); return; }
    if (!this.label) {
      this.label = this.api.scene.add.text(0, 0, '', {
        fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: '12px', color: '#fff3d8', backgroundColor: '#3b2314', padding: { x: 7, y: 4 }, align: 'center',
      }).setOrigin(0.5, 0).setDepth(23).setScrollFactor(0);
    }
    const what = slot.zone === 'nursery' ? 'Nursery' : slot.zone === 'bench' ? 'Bench' : 'Empty';
    const name = slot.kind ? `${slot.mut ? `${slot.evo ? EVO_NAME[slot.mut] : cap(slot.mut)} ` : ''}${cap(slot.kind)}` : what;
    const more = !slot.kind ? '' : slot.zone === 'bench' ? `\n${BOOST_TEXT[slot.kind]}`
      : slot.zone === 'nursery' ? `\ngrown ${Math.round(slot.power * 100)}%${slot.evo || !slot.mut ? '' : `, evolving ${Math.round(slot.brew * 100)}%`}`
        : slot.power > 0.05 ? `\ngrown ${Math.round(slot.power * 100)}%` : '';
    const r = this.rects()[i];
    this.label.setText(name + more).setPosition(r.centerX, r.bottom + 14).setVisible(true);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = s.slide ? s.slide.ang : this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(s.rain && !s.rain.drops.some((d) => d.landed) ? 'charge' : null, ang);
      if (av instanceof GooAvatar) av.riding = !!s.slide;
      av.update(delta, f.x, f.y - (s.slide ? 6 : this.isKing(owner) ? 5 + Math.sin(this.t * 5) * 3 : 0), f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The shelf slot under a screen point, or -1. */
  private shelfSlotAt(sx: number, sy: number): number {
    return this.rects().findIndex((r) => sx >= r.x - 3 && sx <= r.right + 3 && sy >= r.y - 6 && sy <= r.bottom + 7);
  }

  /** A slot's zone and its place within it. */
  private slotAt(owner: Owner, index: number): { zone: ShelfZone; i: number } {
    const z = this.zones(owner);
    return { zone: z[index], i: z.slice(0, index).filter((q) => q === z[index]).length };
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGoo('player')) { this.ptrWas = false; this.drag = null; return; }
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    // Screen position for the strip (worldX/worldY are logical; the strip does not scroll).
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - cam.scrollX;
    const sy = pointer.worldY - cam.scrollY;
    const down = pointer.leftButtonDown();
    const pressed = down && !this.ptrWas;
    this.ptrWas = down;

    if (this.drag) {
      this.drag.x = sx;
      this.drag.y = sy;
      this.drag.hover = this.shelfSlotAt(sx, sy);
      if (!down) {
        const from = this.drag.index;
        const to = this.drag.hover;
        this.drag = null;
        if (to >= 0 && to !== from) {
          const moved = this.move('player', this.slotAt('player', from), this.slotAt('player', to));
          Sfx.playAt(moved ? 'ui-drop' : 'ui-denied', p.x, { volume: 0.5 });
          if (moved && this.has('player', 'click')) {
            const list = [...s.order, ...s.bench].filter((k): k is SlimeKind => !!k);
            arranged = [...list, ...KINDS.filter((k) => !list.includes(k))];
          }
        }
      }
    } else if (pressed) {
      const slot = this.shelfSlotAt(sx, sy);
      if (slot >= 0) {
        if (this.shelfSlots('player')[slot].kind) this.drag = { index: slot, x: sx, y: sy, hover: slot };
        if (this.drag) Sfx.playAt('ui-drag', p.x, { volume: 0.5 });
      } else if (this.nextHome('player')) {
        p.castAbility(GOO_ID.launch, ctx());
      }
    }
    if (just(eKey)) p.castAbility(GOO_ID.snack, ctx());
    if (just(rKey) && this.canShield('player')) p.castAbility(GOO_ID.shield, ctx());
    if (this.has('player', 'f') || s.charge) {
      // Swallow: a tap still slides; held, the next slime swells until F is let go.
      if (just(fKey) && !s.slide && !s.charge && p.getCooldownRatio(GOO_ID.slide) >= 1) this.startCharge('player');
      if (s.charge && !fKey.isDown) {
        if (this.now - s.charge.born >= TAP_MS) this.readyFling('player');
        else this.dropCharge('player');
        if (!p.castAbility(GOO_ID.slide, ctx())) s.pending = null;
        if (s.charge) this.dropCharge('player');
      }
    } else if (just(fKey) && !s.slide && this.nextHome('player')) p.castAbility(GOO_ID.slide, ctx());
    if (just(qKey)) p.castAbility(GOO_ID.rain, ctx());
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    if (!this.isGoo('player')) return null;
    const sd = this.sides.player.slide;
    if (!sd) return null;
    return { vx: Math.cos(sd.ang) * sd.speed, vy: Math.sin(sd.ang) * sd.speed };
  }

  private speedMult(owner: Owner): number {
    const s = this.side(owner);
    return this.fighter(owner).gooSlowMult * (this.layers(owner).some((l) => l.mut === 'furious') ? SHIELD_FURIOUS_SPEED : 1)
      * (this.isKing(owner) ? KING_SPEED : 1) * (s.charge ? CHARGE_SPEED : 1) * (this.benched(owner, 'sparky') ? BENCH_SPEED : 1);
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  locksNpc(_time: number): boolean {
    return !!this.sides.npc.slide && this.isGoo('npc');
  }

  getBarRatio(abilityId: string, _time: number): number | null {
    if (!this.isGoo('player')) return null;
    if (abilityId === GOO_ID.launch || abilityId === GOO_ID.slide || abilityId === GOO_ID.shield) {
      if (abilityId === GOO_ID.slide && this.sides.player.charge) return this.chargeK('player');
      if (abilityId === GOO_ID.shield && this.sides.player.shield && !this.canShield('player')) {
        const sh = this.sides.player.shield;
        return Math.max(0, sh.hp / sh.max);
      }
      return this.nextHome('player') ? null : 0;
    }
    return null;
  }

  /** Online pseudo-casts: anything `goox-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('goox-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'goox-ord': {
        const kind = (x: string): SlimeKind | null => KINDS[Number(x)] ?? null;
        const order = (parts[1] ?? '').split('.').map(kind);
        const bench = (parts[2] ?? '').split('.').map(kind);
        const nursery = kind(parts[3] ?? '');
        const all = [...order, ...bench, nursery].filter(Boolean);
        if (order.length !== 3 || bench.length !== 2 || new Set(all).size !== all.length) break;
        s.order = order;
        s.bench = bench;
        s.nursery = nursery;
        break;
      }
      case 'goox-mut': {
        const kind = KINDS[n(1)];
        const mut = MUTS[n(2)];
        if (kind && mut) this.mutate('npc', this.slime('npc', kind), mut, n(3) || SNACK_MUT_MS, n(4) === 1);
        break;
      }
      case 'goox-sl':
        // The caster decided this slow; it is this machine that walks it.
        if (this.alive(me)) this.victim(me).slows.push({ pct: Phaser.Math.Clamp(n(1) / 100, 0, SLOW_CAP), until: this.now + n(2) });
        break;
      case 'goox-la': {
        const sl = KINDS[n(1)] && this.slime('npc', KINDS[n(1)]);
        if (sl && this.alive(me) && !sl.latch) {
          if (sl.state !== 'sit') this.arrive('npc', sl);
          this.bite('npc', sl, me);
        }
        break;
      }
      case 'goox-cs': {
        const kind = KINDS[n(1)];
        if (!kind || s.charge) break;
        this.slime('npc', kind).state = 'charge';
        s.charge = { kind, born: this.now };
        break;
      }
      case 'goox-cx':
        this.dropCharge('npc');
        break;
      case 'goox-ch':
        if (KINDS[n(1)]) s.pending = { kind: KINDS[n(1)], power: Phaser.Math.Clamp(n(2), 0, 1), at: this.now };
        break;
      case 'goox-eat': {
        const kind = KINDS[n(1)];
        if (kind && this.alive(me)) this.engulf('npc', this.slime('npc', kind), me, n(2));
        break;
      }
      case 'goox-bn':
        // Each player sees the arena flipped left to right.
        if (this.alive(me)) this.push(me, -n(1), n(2));
        break;
      case 'goox-bk': {
        const f = this.api.npc;
        this.addLine('npc', 'line', f.x, f.y, f.x - n(1), f.y + n(2));
        for (const l of this.layers('npc')) if (l.kind === 'sparky') l.nextBlink = this.now + SHIELD_BLINK_MS;
        break;
      }
      case 'goox-mk':
        if (this.alive(me)) s.mark = { target: me, until: this.now + (n(1) || MARK_MS) };
        break;
      case 'goox-st':
        if (this.alive(me)) this.hold(me, n(1));
        break;
      case 'goox-rain':
        this.spawnRain('npc', n(1), n(2), n(3), true, n(4));
        break;
      case 'goox-home': {
        const kind = KINDS[n(1)];
        if (kind) {
          const sl = this.slime('npc', kind);
          if (this.afield(sl)) this.goHome('npc', sl);
        }
        break;
      }
      case 'goox-shp':
        if (s.shield) s.shield.hp = n(1);
        break;
      case 'goox-sx':
        this.breakShield('npc');
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Slime Snack → mark: mark the target first, then every launched slime homes in (no aim needed).
  //   Slime Snack → mutation: feed a slime sitting out in the field (a still target) for a mutation.
  //   Sticky → Slammy: Sticky's slows set up a Frosty Slammy's shatter, so the queue puts Slammy
  //     first on a slowed target and Sticky first on a fresh one.
  //   Slippery Slide → recall: ride through slimes sitting out in the field to bring them straight
  //     home (and hand them the rider's mutation).
  //   Bench → queue: an exhausted slime goes to lie on the bench and a rested one takes its cushion.
  //   Mutation → Nursery: a mutated slime sleeps in the Nursery until it evolves, then comes back out.
  //   Range → Sparky: a target far off is reached by the one that does not have to fly there.
  //   Shield → Layer Cake: more layers while it is hurt or crowded, the King Slime once it is low.
  //   Swallow → everything: swallow a target in reach; while Sparky has somebody, empty the queue at them,
  //     and a Sticky swallow holds them still for the rest.
  //   Stocky → spits: Stocky goes out first against a shooter, to catch and return their shots.

  /** A slime of ours out in the field, standing still, that a treat could reach: its position. */
  npcFeedSpot(): Pt | null {
    const n = this.api.npc;
    for (const sl of this.sides.npc.slimes) {
      if (sl.state !== 'sit' || sl.mut || this.now > sl.sitUntil - 600) continue;
      if (Math.hypot(sl.x - n.x, sl.y - n.y) > SNACK_RANGE - 40) continue;
      return { x: sl.x, y: sl.y };
    }
    return null;
  }

  /** A slide aim that runs over two or more of our slimes out in the field, or null. */
  npcSlideAim(): Pt | null {
    const n = this.api.npc;
    const field = this.sides.npc.slimes.filter((sl) => sl.state === 'sit' || sl.state === 'back');
    if (field.length < 2) return null;
    const len = SLIDE_SPEED * SLIDE_MS / 1000;
    for (const a of field) {
      const ang = Math.atan2(a.y - n.y, a.x - n.x);
      const cx = Math.cos(ang);
      const cy = Math.sin(ang);
      const hits = field.filter((sl) => {
        const along = (sl.x - n.x) * cx + (sl.y - n.y) * cy;
        const off = Math.abs(-(sl.x - n.x) * cy + (sl.y - n.y) * cx);
        return along > 0 && along < len && off < SLIDE_PICK_R;
      }).length;
      if (hits >= 2) return { x: n.x + cx * 100, y: n.y + cy * 100 };
    }
    return null;
  }

  /** Put the right slime at the front of the queue for this target. */
  private npcOrderQueue(t: Fighter): void {
    const s = this.sides.npc;
    const slammy = this.slime('npc', 'slammy');
    const sticky = this.slime('npc', 'sticky');
    const stocky = this.slime('npc', 'stocky');
    const shooting = this.api.projectiles.getChildren().some((go) => this.hostile(go as Projectile, 'npc'));
    let first: SlimeKind | null = null;
    if (shooting && stocky.state === 'home') first = 'stocky';
    else if (this.isSlowed(t) && slammy.state === 'home') first = 'slammy';
    else if (Math.hypot(t.x - this.api.npc.x, t.y - this.api.npc.y) > 280 && s.order.includes('sparky') && this.slime('npc', 'sparky').state === 'home') first = 'sparky';
    else if (!this.isSlowed(t) && sticky.state === 'home') first = 'sticky';
    if (!first || s.order[0] === first) return;
    const i = s.order.indexOf(first);
    if (i > 0) this.move('npc', { zone: 'queue', i }, { zone: 'queue', i: 0 });
  }

  /** The bot's housekeeping on its own shelf. One move a decision, and only slimes that are home. */
  private npcTidyShelf(): void {
    const s = this.sides.npc;
    const at = (k: SlimeKind | null): Slime | null => (k ? this.slime('npc', k) : null);
    if (this.has('npc', 'e')) {
      const baby = at(s.nursery);
      const spare = s.order.findIndex((k) => !k);
      if (baby) {
        const done = baby.evo || (!baby.mut && baby.power >= 0.5);
        const asleep = s.order.findIndex((k) => at(k)?.state === 'tired');
        const to = spare >= 0 ? spare : asleep;
        if (done && to >= 0) { this.move('npc', { zone: 'nursery', i: 0 }, { zone: 'queue', i: to }); return; }
        const seat = s.bench.indexOf(null);
        if (done && seat >= 0 && this.has('npc', 'click')) { this.move('npc', { zone: 'nursery', i: 0 }, { zone: 'bench', i: seat }); return; }
        // One that is only growing gives up its bed to one with something to evolve.
        const next = baby.mut ? undefined : [...s.order, ...s.bench].map(at).find((sl) => sl?.state === 'home' && sl.mut && !sl.evo);
        const from = next && this.where('npc', next.kind);
        if (from) { this.move('npc', from, { zone: 'nursery', i: 0 }); return; }
      } else {
        const home = s.order.filter((k) => at(k)?.state === 'home').length;
        const pick = [...s.bench, ...(home >= 2 ? s.order : [])].map(at)
          .filter((sl): sl is Slime => !!sl && sl.state === 'home' && ((!!sl.mut && !sl.evo) || (s.bench.includes(sl.kind) && sl.power < 0.2)))
          .sort((a, b) => Number(!!b.mut) - Number(!!a.mut))[0];
        const from = pick && this.where('npc', pick.kind);
        if (from) { this.move('npc', from, { zone: 'nursery', i: 0 }); return; }
      }
    }
    if (!this.has('npc', 'click')) return;
    const rested = s.bench.findIndex((k) => at(k)?.state === 'home');
    // Sparky's two-second breather is not worth a swap.
    const worn = s.order.findIndex((k) => !k || (at(k)!.state === 'tired' && at(k)!.tiredUntil - this.now > 2500));
    if (rested >= 0 && worn >= 0) this.move('npc', { zone: 'bench', i: rested }, { zone: 'queue', i: worn });
  }

  /** Worth another layer: low for the crown, hurt or crowded for two. */
  private npcWantsLayer(b: KitBot): boolean {
    const n = this.layers('npc').length;
    if (!n || !this.canShield('npc')) return false;
    return n === 1 ? b.hpRatio < 0.7 || b.dist < 150 : b.hpRatio < 0.5 || (b.dist < 110 && b.hpRatio < 0.75);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    this.npcTidyShelf();
    const homeCount = s.order.filter((k) => k && this.slime('npc', k).state === 'home').length;
    const prey = !!this.eater('npc', t);

    // F held: let go once it has swelled enough for the range.
    if (s.charge) {
      if (this.chargeK('npc') < Math.min(1, 0.4 + b.dist / 600)) return null;
      this.readyFling('npc');
      const c = cast(GOO_ID.slide, t.x, t.y);
      if (!c) { s.pending = null; this.dropCharge('npc'); }
      return c;
    }
    this.npcOrderQueue(t);

    if (!b.skipSpecials) {
      if (b.dist < 420) { const c = cast(GOO_ID.rain, t.x, t.y); if (c) return c; }
      if (!s.shield && homeCount && (b.hpRatio < 0.6 || (b.dist < SHIELD_SLAM_R + 40 && this.nextHome('npc')?.kind === 'slammy'))) {
        const c = cast(GOO_ID.shield);
        if (c) return c;
      }
      if (this.npcWantsLayer(b)) { const c = cast(GOO_ID.shield); if (c) return c; }
      // Fall Guy: a shield is worth having up whenever another slime can step in behind it.
      if (!s.shield && homeCount >= 2 && this.focus('npc', 'fallguy')) { const c = cast(GOO_ID.shield); if (c) return c; }
      // With a Nursery, somebody mutated to put in it comes before the mark.
      const hungry = this.has('npc', 'e') && !s.slimes.some((sl) => sl.mut && !sl.evo);
      const treatSpot = hungry || this.focus('npc', 'treatbag') ? this.npcFeedSpot() : null;
      if (treatSpot) { const c = cast(GOO_ID.snack, treatSpot.x, treatSpot.y); if (c) return c; }
      if (this.has('npc', 'f') && !prey && homeCount && !s.slide && b.dist < 340 && b.hpRatio > 0.3 && b.self.getCooldownRatio(GOO_ID.slide) >= 1) {
        this.startCharge('npc');
        return null;
      }
      const slideAim = this.npcSlideAim();
      if (slideAim && homeCount && !s.slide) { const c = cast(GOO_ID.slide, slideAim.x, slideAim.y); if (c) return c; }
      if (!s.mark && homeCount >= 2 && b.dist < SNACK_RANGE - 40 && (!hungry || b.hpRatio < 0.5)) { const c = cast(GOO_ID.snack, t.x, t.y); if (c) return c; }
      const feed = this.npcFeedSpot();
      if (feed && s.mark) { const c = cast(GOO_ID.snack, feed.x, feed.y); if (c) return c; }
      // Running low with the target on top of us: slide away on a slowing trail.
      if (b.hpRatio < 0.35 && b.dist < 120 && homeCount && !s.slide) {
        const a = Math.atan2(b.self.y - t.y, b.self.x - t.x);
        const c = cast(GOO_ID.slide, b.self.x + Math.cos(a) * 100, b.self.y + Math.sin(a) * 100);
        if (c) return c;
      }
    }
    // Keep at slime range.
    const want = 260;
    if (b.dist > want + 60) b.moveToward(t.x, t.y, want);
    if (homeCount && b.dist < LAUNCH_RANGE) return cast(GOO_ID.launch, b.aimX, b.aimY);
    return null;
  }
}
