import Phaser from 'phaser';
import { FONT_DISPLAY } from '../../ui/Theme';
import { Sfx } from '../../audio';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { CastContext } from '../Ability';
import type { CustomStatus } from './StatusHudKit';
import {
  ColiseumRing, FlamePillar, JUS, JusticeAvatar, JusticeColorFn, JusticeFx,
  blazePuddle, blueFlames, chainHead, chainRun, convictChains, executionerTint, holySpikes, lightStreak,
  spearShape, styleMeter, testamentAura, testamentSeat, testamentSpear, testamentWave, wallSlab, willMeter,
} from './JusticeVisuals';
import { EvidenceLocker, Exhibit, Weakness, noWeakness } from './JusticeEvidence';
import { CourtCase, JusticeCourt, caseWeight, convictionOdds } from './JusticeCourt';
import { EVIDENCE_KINDS } from '../../data/Evidence';
import {
  BEYOND_JUSTICE_RANK, STYLE_PER_RANK, STYLE_RANKS, getCombo,
} from '../../data/JusticeCombos';

type Owner = 'player' | 'npc';
export type JusticeForm = 'ground' | 'flight';
type Edge = 'top' | 'bottom' | 'left' | 'right';

// ── Willpower ────────────────────────────────────────────────────────────────
const WILL_MAX = 100;
const WILL_REGEN_PER_SEC = 5;
/** Getting hit makes you more determined, not less — 20% faster regen for 2s. */
const WILL_HURT_REGEN_BONUS = 0.2;
const WILL_HURT_WINDOW_MS = 2000;
const WILL_DRAIN_SHEER = 10;
const WILL_DRAIN_FLIGHT = 2;

// ── Sheer Will ───────────────────────────────────────────────────────────────
const SHEER_SPEED_MULT = 1.2;
/** How long an attacker stays cowed after landing a hit on a willing Justice. */
const SHEER_RETALIATE_MS = 3000;
const SHEER_ATTACKER_MULT = 0.75;
const SHEER_NEXT_HIT_MULT = 1.33;

// ── Flight ───────────────────────────────────────────────────────────────────
const FLIGHT_SPEED_MULT = 1.33;
const FLIGHT_VULN_MULT = 1.2;

// ── Ground click ─────────────────────────────────────────────────────────────
const STAB_DAMAGE = 20;
const STAB_REACH = 76;
const STAB_ARC = Math.PI / 3;
const STAB_PROJ_DAMAGE = 15;
const STAB_PROJ_SPEED = 620;

// ── Coliseum ─────────────────────────────────────────────────────────────────
const COLISEUM_RADIUS = 152;
const COLISEUM_MS = 8000;
const COLISEUM_RISE_MS = 320;
const COLISEUM_FADE_MS = 400;

// ── The sentence (Judge, Jury) ───────────────────────────────────────────────
/** Seconds a conviction lasts: a base and a second for every point of the case (1 an exhibit, 2 a reinforced one). */
const CONVICT_MS = 5000;
const CONVICT_MS_PER_WEIGHT = 1000;
/** Staked to the floor and disarmed first. */
const HELD_MS = 1200;
const HELD_MS_PER_WEIGHT = 200;
/** What the heaviest sentence takes. A lighter one takes {@link sentenceDepth} of it. */
const SENTENCE = { damage: 0.4, speed: 0.4, cooldown: 0.6, click: 0.3, armor: 0.3, heal: 0.8, ult: 0.7 };
const sentenceDepth = (weight: number): number => Math.min(1, 0.4 + weight * 0.1);
/** A case this heavy counts as damnation (three exhibits, two of them reinforced). */
const DAMNED_WEIGHT = 5;

// ── Executioner ──────────────────────────────────────────────────────────────
const EXEC_MS = 10000;
/** Every exhibit burned holds the form longer, and is worth this much power (a reinforced one, more). */
const EXEC_MS_PER_EXHIBIT = 2000;
const EXEC_POWER_BLUE = 1.6;
const EXEC_FEED_MAX = 3;
/** Base, then per point of power. */
const EXEC_DAMAGE = [1.1, 0.1] as const;
const EXEC_SPEED = [1.1, 0.06] as const;
const EXEC_COOLDOWN = [0.95, 0.06] as const;
const EXEC_ARMOR = [0.95, 0.06] as const;

// ── Click+ · Will Strike ─────────────────────────────────────────────────────
const STRIKE_COST = 20;
const STRIKE_DAMAGE_MULT = 1.25;
const BLUE_MS = 4000;
const BLUE_VULN = 1.2;
const BLUE_TICK_MS = 500;
const BLUE_TICK_DAMAGE = 3;
const BLAZE_R = 58;
const BLAZE_MS = 5000;
/** How close the thrust's flying spear has to get before it sets somebody alight. */
const STRIKE_CONTACT = 34;

// ── Q+ · Blind Justice ───────────────────────────────────────────────────────
const REINFORCE_COST = 20;

// ── Flight click ─────────────────────────────────────────────────────────────
const SPEAR_SPEED = 800;
const SPEAR_DAMAGE = 20;
const SPEAR_BLAST_RADIUS = 64;

// ── Bind ─────────────────────────────────────────────────────────────────────
const CHAIN_SPEED = 1050;
const CHAIN_PIERCE_DAMAGE = 10;
/** An anchored chain rots off on its own if it is never used. */
const CHAIN_HOLD_MS = 7000;
const WALL_SPEED = 300;
const WALL_THICK = 26;
const WALL_MISSING_MS = 15000;
const WALL_IMPACT_DAMAGE = 20;
const WALL_IMPACT_STUN_MS = 2000;

// ── Pillar of Flame ──────────────────────────────────────────────────────────
const PILLAR_MS = 8000;
const PILLAR_HALF_W = 26;
const PILLAR_TICK_MS = 500;
const PILLAR_DAMAGE_PER_TICK = 6;
const PILLAR_SLOW_MULT = 0.75;

// Focuses
/** Gladiator: the ring stands longer, and a missed spear comes back off it. */
const GLADIATOR_RING_MS = 12000;
const GLADIATOR_BOUNCES = 3;
const GLADIATOR_FLIGHT_DRAIN = 6;
const GLADIATOR_SPEAR = 14;
/** Samson: the facing wall comes too, and they meet in the middle. */
const SAMSON_MISSING_MS = 9000;
const SAMSON_PILLAR_MS = 4000;
const SAMSON_SPEAR = 14;
/** Martyr: Sheer Will barely drains, and pays double for being hit. */
const MARTYR_DRAIN = 6;
const MARTYR_NEXT_HIT = 2;
const MARTYR_RING_MS = 5000;
const MARTYR_THROWN = 9;

const ARENA_PAD = 32;
const OPPOSITE: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

// ── Mastery · Combo Excelsius ────────────────────────────────────────────────
export const EXCELSIUS_ID = 'combo-excelsius';
/** How long the meter glows after style is scored. */
const STYLE_HEAT_MS = 900;
/** Style a dropped rank lands on, so falling is not a cliff. */
const STYLE_ON_DEMOTION = 60;
/** How long the "I AM BEYOND JUSTICE" banner stays on screen. */
const BEYOND_BANNER_MS = 1800;
/** Untouched: how long without damage the combo wants, and at what rank it starts counting. */
const UNTOUCHED_MS = 15000;
const UNTOUCHED_MIN_RANK = 1;
/** Axe Chain: how many swings on one body inside the window, and what the window is. */
const AXE_CHAIN_HITS = 4;
const AXE_CHAIN_WINDOW_MS = 2500;
/** Held to the Fire: how long a body has to be pinned against a solid pillar. */
const PILLAR_PIN_MS = 1000;
/** Nothing Left / Grounded: how long after the event a kill still counts. */
const AFTER_EMPTY_MS = 2000;
const AFTER_LANDING_MS = 3000;
/** Both Feet: how close together the two stance changes have to be. */
const STANCE_DANCE_MS = 4000;

// ── Mastery · Testament ──────────────────────────────────────────────────────
export const TESTAMENT_ID = 'testament';

/** Ground half: an aura that turns distance into spears. */
const AURA_COST = 30;
const AURA_COOLDOWN_MS = 15000;
const AURA_MS = 4000;
const AURA_PX_PER_SPEAR = 26;
const AURA_MAX = 48;
const AURA_SPEAR_DAMAGE = 2;
const AURA_SPEAR_SPEED = 980;
/** Combo Excelsius: this many spears out of one aura. */
const AURA_VOLLEY = 25;

/** Air half: a dash with a wave in front of it. */
const WAVE_COST = 25;
const WAVE_COOLDOWN_MS = 9000;
const WAVE_DIST = 300;
const WAVE_MS = 280;
const WAVE_HALF = 58;
const WAVE_DAMAGE = 22;
const SHATTER_DAMAGE = 45;
const SHATTER_STUN_MS = 1200;
/** How far off the slab a body still counts as touching it when it breaks. */
const SHATTER_REACH = 62;

// ── E+ · World Maker ─────────────────────────────────────────────────────────
const WORLD_SPEED_MULT = 1.25;
const WORLD_DAMAGE_MULT = 1.25;
const SPIKE_DAMAGE = 20;
const SPIKE_CD_MS = 2000;
/** How far off a wall the spikes reach. A body's own radius is included. */
const SPIKE_REACH = 40;

// ── R+ · Indomitable Will ────────────────────────────────────────────────────
const INDOMITABLE_FLOOR = 1;
const INDOMITABLE_DRAIN_MULT = 2;

// ── F+ · Death from Above ────────────────────────────────────────────────────
const AXE_MS = 5000;
const AXE_DAMAGE = 5;
const AXE_REACH = 64;
const AXE_ARC = Math.PI / 2;
/** 800ms of Spear Thrust becomes about 100ms of axe. */
const AXE_COOLDOWN_MULT = 0.125;
const AXE_LUNGE_DIST = 22;
const AXE_LUNGE_MS = 110;

// ── World objects ────────────────────────────────────────────────────────────

interface Coliseum {
  owner: Owner;
  x: number; y: number;
  bornAt: number;
  until: number;
  ring: ColiseumRing;
  /** Which side of the wall each fighter was on when it went up. */
  inside: Map<Fighter, boolean>;
  /**
   * Which side of *this* ring each live projectile was on last frame. Per-ring rather
   * than per-kit, because with two rings up a shared map would have each one overwriting
   * the other's sample and neither would ever see a crossing.
   */
  projSide: WeakMap<Projectile, boolean>;
}

interface Chain {
  owner: Owner;
  x: number; y: number;
  vx: number; vy: number;
  /** Where the chain is paid out from — redrawn to the caster each frame. */
  hit: Set<Fighter>;
}

interface Anchor {
  owner: Owner;
  edge: Edge;
  x: number; y: number;
  until: number;
}

interface FlyingWall {
  owner: Owner;
  edge: Edge;
  /** Distance travelled inward from its home edge. */
  travelled: number;
  span: number;
  hit: Set<Fighter>;
  /** Samson: one of a pair, so it stops where the other one is. */
  paired: boolean;
}

interface ThrownSpear {
  owner: Owner;
  x: number; y: number;
  vx: number; vy: number;
  tx: number; ty: number;
  angle: number;
  /** Will Strike: it bursts blue and leaves the floor burning. */
  lit: boolean;
}

interface Pillar {
  owner: Owner;
  x: number;
  until: number;
  tickAccum: number;
  fx: FlamePillar;
  /**
   * R+ Indomitable Will: which side of a *solid* pillar each body was last seen on, so it can
   * be held there. Sampled every frame anyone is clear of the fire, which is the only moment
   * the answer is unambiguous.
   */
  side: Map<Fighter, number>;
}

/** The thrust's flying spear, watched so Will Strike can set light to whoever it reaches. */
interface StabShot {
  proj: Projectile;
  owner: Owner;
  lit: boolean;
  burnt: Set<Fighter>;
}

interface Sentence {
  until: number;
  /** Staked to the floor and disarmed until this. */
  heldUntil: number;
  weight: number;
  by: Owner;
}

/** Blue flame on a body. */
interface BlueBurn { until: number; nextTick: number; by: Owner }

/** The puddle an aerial Will Strike leaves. */
interface Blaze { owner: Owner; x: number; y: number; r: number; bornAt: number; until: number }

/** One spear of Testament, let go. */
interface TestamentShot { owner: Owner; x: number; y: number; angle: number; fireAt: number; target: Fighter; dead: boolean }

/** Testament in the air. */
interface Wave { angle: number; until: number; caught: Set<Fighter> }

// ── Per-side state ───────────────────────────────────────────────────────────

interface Side {
  owner: Owner;
  form: JusticeForm;
  will: number;
  sheerActive: boolean;
  /** `scene.time.now` until which regen runs hot after a hit. */
  hurtUntil: number;
  /** Last seen `rawDamageTaken`, so a hit can be detected without owning the callback. */
  lastRaw: number;
  /** Sheer Will: whoever hit us is cowed until this timestamp. */
  retaliateUntil: number;
  /** Sheer Will: the next hit we land is amplified. */
  nextHitBonus: boolean;
  /** Click+ Will Strike: the next spear is loaded with Willpower. */
  charged: boolean;
  /** Executioner: until when, how much power it has been fed, and how many exhibits. */
  execUntil: number;
  execPower: number;
  execFed: number;
  /** Testament, ground: running until, how far moved, and how many spears that has made. */
  auraUntil: number;
  auraMoved: number;
  auraSpears: number;
  lastX: number;
  lastY: number;
  /** Testament, air. */
  wave: Wave | null;
  /** Testament rides a private timer: it is not in `element.abilities`. */
  testamentReadyAt: number;
  testamentCd: number;
  /** Latch so dropping to zero Willpower announces itself once. */
  exhausted: boolean;
  /** NPC pacing — the AI is not allowed to spam stance changes. */
  nextStanceAt: number;
  /** F+ Death from Above: `scene.time.now` until which the ground click is an axe. */
  axeUntil: number;
  /** F+ : the short forward shove each axe swing carries, applied as a position delta. */
  lunge: { vx: number; vy: number; until: number } | null;
}

/**
 * Combo Excelsius' ledger. Player-only: a style meter nobody can see is not a passive.
 */
interface Style {
  /** Style inside the current rank, 0–100. */
  points: number;
  /** Index into {@link STYLE_RANKS}. */
  rank: number;
  /** `scene.time.now` the meter stops glowing after a score. */
  heatUntil: number;
  /** Per-combo re-award gates, keyed by combo id. */
  readyAt: Map<string, number>;
  /** `scene.time.now` the last combo name faded, so a chain of them stacks up the screen. */
  lastNameAt: number;
  nameStack: number;

  // ── Context the combos are watched from ──
  /** `scene.time.now` the caster was last hurt. Untouched counts from here. */
  lastHurtAt: number;
  /** `scene.time.now` the Willpower bar last hit zero. */
  emptiedAt: number;
  /** `scene.time.now` the caster last put its feet back on the floor. */
  landedAt: number;
  /** The two stance changes Both Feet wants, and whether a hit landed in each stance. */
  stanceChangedAt: number;
  stanceHits: number;
  /** Death from Above's chain: how many swings have landed on `axeTarget`, and when it started. */
  axeTarget: Fighter | null;
  axeHits: number;
  axeSince: number;
  /** How long each body has been held against a solid pillar face. */
  pinnedFor: Map<Fighter, number>;
  /** `scene.time.now` the beyond-justice banner clears. */
  beyondUntil: number;
}

function makeStyle(): Style {
  return {
    points: 0, rank: 0, heatUntil: 0, readyAt: new Map(), lastNameAt: 0, nameStack: 0,
    lastHurtAt: 0, emptiedAt: -Infinity, landedAt: -Infinity,
    stanceChangedAt: -Infinity, stanceHits: 0,
    axeTarget: null, axeHits: 0, axeSince: 0,
    pinnedFor: new Map(), beyondUntil: 0,
  };
}

function makeSide(owner: Owner): Side {
  return {
    owner,
    form: 'ground',
    will: WILL_MAX,
    sheerActive: false,
    hurtUntil: 0,
    lastRaw: 0,
    retaliateUntil: 0,
    nextHitBonus: false,
    charged: false,
    execUntil: 0,
    execPower: 0,
    execFed: 0,
    auraUntil: 0,
    auraMoved: 0,
    auraSpears: 0,
    lastX: 0,
    lastY: 0,
    wave: null,
    testamentReadyAt: 0,
    testamentCd: AURA_COOLDOWN_MS,
    exhausted: false,
    nextStanceAt: 0,
    axeUntil: 0,
    lunge: null,
  };
}

// ── Arena API ────────────────────────────────────────────────────────────────

export interface JusticeArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  get scene(): Phaser.Scene;
  get player(): Fighter;
  get npc(): Fighter;
  /** Everything the player is allowed to hurt — husks in Invasion, the npc in a plain 1v1. */
  get enemies(): Fighter[];
  get projectiles(): Phaser.Physics.Arcade.Group;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  get masteryKey(): Phaser.Input.Keyboard.Key;
  /** Justice is only lent to this player (Splice, Mirror), so none of its extra controls are on their keys. */
  get borrowed(): boolean;
  get elementId(): string;
  get npcElementId(): string;
  get width(): number;
  get height(): number;
  /** Skins: maps a Justice visual colour through that side's equipped skin. */
  justiceColor(owner: Owner, base: number): number;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  dealAoeDamageFromOwner(
    x: number, y: number, radius: number, damage: number, owner: Owner, except?: Fighter,
  ): void;
  getNearestEnemy(fromX: number, fromY: number): Fighter;
  buildPlayerContext(x: number, y: number): CastContext;
  /** Swap the ability tray to the stance the local player is in. */
  setHudForm(form: JusticeForm): void;
  setStatusIndicator(id: string, status: CustomStatus | null): void;
  hasUpgrade(slot: string): boolean;
  hasNpcUpgrade(slot: string): boolean;
  get masteryActive(): boolean;
  get npcMasteryActive(): boolean;
  /** The mastery ability on `slot` (only `'shift'` has one), or null. */
  masteryBindFor(slot: string): string | null;
  npcMasteryBindFor(slot: string): string | null;
  get isOnline(): boolean;
  get isInvasion(): boolean;
  /** How often a bot of this difficulty skips a special, 0–1. */
  get npcSlack(): number;
  /** Online: tell the other machine something only this one decided. */
  broadcast(id: string): void;
  recordMasteryStat(key: string, amount: number): void;
  recordMasteryBestStat(key: string, value: number): void;
}

// ── JusticeKit ───────────────────────────────────────────────────────────────

export class JusticeKit {
  private api: JusticeArenaApi;

  // ── Visuals ──
  private readonly pcol: JusticeColorFn;
  private readonly ncol: JusticeColorFn;
  private readonly pfx: JusticeFx;
  private readonly nfx: JusticeFx;
  private playerAvatar: JusticeAvatar | null = null;
  private npcAvatar: JusticeAvatar | null = null;
  /** Under the fighters: ripped walls, bind chains on the floor, arena border patches. */
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  /** Over them: thrown spears, live chains, trance beams. */
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** The Willpower meter. Depth 20 with the rest of the HUD. */
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private hudLabel: Phaser.GameObjects.Text | null = null;
  private vizT = 0;

  // ── Sim ──
  private sides: Record<Owner, Side> = { player: makeSide('player'), npc: makeSide('npc') };
  private coliseums: Coliseum[] = [];
  private chains: Chain[] = [];
  private anchors: Anchor[] = [];
  private walls: FlyingWall[] = [];
  private spears: ThrownSpear[] = [];
  private pillars: Pillar[] = [];
  private readonly locker: EvidenceLocker;
  private readonly court: JusticeCourt;
  private sentences = new Map<Fighter, Sentence>();
  private burns = new Map<Fighter, BlueBurn>();
  private blazes: Blaze[] = [];
  private shots: TestamentShot[] = [];
  private stabShots: StabShot[] = [];
  /** Bodies held out of the fight's reach while court sits. */
  private guarded = new Set<Fighter>();
  /** Bodies this kit has written a multiplier to, so it can be taken back. */
  private marked = new Set<Fighter>();
  /** Every relay carries a number: the wire drops the same id sent twice in a row. */
  private netSeq = 0;
  private sentDocket = '000';
  private leftWasDown = true;
  private rightWasDown = true;
  /** A press spent on an exhibit does not also swing. Held until the button comes up. */
  private swallow = false;
  private nextBotAt = 0;
  /** Gladiator: how many times each thrown spear may still come off the ring. */
  private bounces = new WeakMap<Projectile, number>();
  /** E+ : `scene.time.now` at which each body may be pricked by holy spikes again. */
  private spikeReadyAt = new Map<Fighter, number>();
  /** `scene.time.now` each arena edge is rebuilt at. 0 = the wall is standing. */
  private missingEdges: Record<Edge, number> = { top: 0, bottom: 0, left: 0, right: 0 };
  /** Last HUD stance pushed, so the tray is only swapped when it actually changes. */
  private hudForm: JusticeForm | null = null;
  private lastAimX = 0;
  private lastAimY = 0;

  // ── Mastery ──
  private style: Style = makeStyle();
  private styleLabel: Phaser.GameObjects.Text | null = null;
  private styleName: Phaser.GameObjects.Text | null = null;
  private beyondLabel: Phaser.GameObjects.Text | null = null;
  /** Health each live enemy had last frame, so a death can be attributed to its context. */
  private killWatch = new Map<Fighter, number>();

  constructor(api: JusticeArenaApi) {
    this.api = api;
    // Executioner turns that side's golds red for as long as it lasts, everywhere at once.
    const painter = (owner: Owner): JusticeColorFn => {
      const plain: JusticeColorFn = (base) => api.justiceColor(owner, base);
      const red = executionerTint(plain);
      return (base) => (this.isExecutioner(owner) ? red(base) : plain(base));
    };
    this.pcol = painter('player');
    this.ncol = painter('npc');
    this.pfx = new JusticeFx(api.scene, this.pcol);
    this.nfx = new JusticeFx(api.scene, this.ncol);
    this.locker = new EvidenceLocker(api.scene, (o) => this.col(o));
    this.court = new JusticeCourt(api.scene, {
      col: (o) => (base) => api.justiceColor(o, base),
      onPresent: (c) => this.relay(`jus-ans:${[...c.picked].join('')}:${c.guilty ? 1 : 0}:${c.votes}`),
      onVerdict: (c, items) => this.passSentence(c, items),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): JusticeFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): JusticeColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private body(f: Fighter): Phaser.Physics.Arcade.Body { return f.body as Phaser.Physics.Arcade.Body; }
  private isJustice(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === 'justice' : this.api.npcElementId === 'justice';
  }

  private get left(): number { return ARENA_PAD; }
  private get right(): number { return this.api.width - ARENA_PAD; }
  private get top(): number { return ARENA_PAD; }
  private get bottom(): number { return this.api.height - ARENA_PAD; }

  private focus(owner: Owner, name: 'gladiator' | 'samson' | 'martyr'): boolean {
    return this.api.hasFocus(owner, `justice-${name}`);
  }
  private ringMs(owner: Owner): number {
    return this.focus(owner, 'gladiator') ? GLADIATOR_RING_MS : this.focus(owner, 'martyr') ? MARTYR_RING_MS : COLISEUM_MS;
  }
  private spearDamage(owner: Owner): number {
    return this.focus(owner, 'gladiator') ? GLADIATOR_SPEAR : this.focus(owner, 'samson') ? SAMSON_SPEAR : SPEAR_DAMAGE;
  }
  private sheerDrain(owner: Owner): number { return this.focus(owner, 'martyr') ? MARTYR_DRAIN : WILL_DRAIN_SHEER; }
  private flightDrain(owner: Owner): number { return this.focus(owner, 'gladiator') ? GLADIATOR_FLIGHT_DRAIN : WILL_DRAIN_FLIGHT; }
  private nextHitMult(owner: Owner): number { return this.focus(owner, 'martyr') ? MARTYR_NEXT_HIT : SHEER_NEXT_HIT_MULT; }

  /** Whether this machine decides what that side does: a remote Justice's evidence and verdicts are relayed. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }
  private relay(id: string): void {
    if (this.api.isOnline && !this.api.isInvasion) this.api.broadcast(`${id}:${this.netSeq++}`);
  }
  private isExecutioner(owner: Owner): boolean { return this.side(owner).execUntil > this.now; }

  /** Everything this side is allowed to hurt. */
  private targetsOf(owner: Owner): Fighter[] {
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => f && f.active && f.hp > 0);
  }

  /**
   * Consume Sheer Will's stored retaliation, if any. Every Justice damage number passes
   * through here so the bonus is spent exactly once, on whatever lands next.
   */
  private boosted(owner: Owner, amount: number): number {
    const s = this.side(owner);
    // E+ World Maker: fighting inside your own arena is worth a quarter more of everything.
    let out = this.inOwnColiseum(owner) ? amount * WORLD_DAMAGE_MULT : amount;
    if (this.isExecutioner(owner)) out *= EXEC_DAMAGE[0] + EXEC_DAMAGE[1] * s.execPower;
    // Both Feet: a hit landed in this stance. Bumped here because every Justice damage figure
    // in the kit passes through this one function.
    if (owner === 'player' && this.mastered) this.style.stanceHits++;
    if (!s.nextHitBonus) return Math.round(out);
    s.nextHitBonus = false;
    const f = this.fighter(owner);
    this.api.showFloatingText(f.x, f.y - 44, `⚖️ RIGHTEOUS +${Math.round((this.nextHitMult(owner) - 1) * 100)}%`, '#a8ccff');
    this.awardStyle('righteous-spend', owner);
    out *= this.nextHitMult(owner);
    return Math.round(out);
  }

  /**
   * E+ World Maker: whether this side is standing inside a Coliseum ring of their own. Both
   * halves of the upgrade — the speed and the damage — hang off this one answer.
   */
  private inOwnColiseum(owner: Owner): boolean {
    if (!this.upgraded(owner, 'e')) return false;
    const f = this.fighter(owner);
    if (!f || !f.active) return false;
    return this.coliseums.some((c) => c.owner === owner
      && Phaser.Math.Distance.Between(c.x, c.y, f.x, f.y) <= COLISEUM_RADIUS);
  }

  // ── Willpower, spent on purpose ────────────────────────────────────────────

  /** Take `cost` off the bar, or refuse. */
  private pay(owner: Owner, cost: number): boolean {
    const s = this.side(owner);
    // A remote Justice's own machine already checked the price; this copy of the bar only follows.
    if (this.simulates(owner) && s.will < cost) { this.denied(owner); return false; }
    s.will = Math.max(0, s.will - cost);
    return true;
  }

  private denied(owner: Owner): void { if (owner === 'player') Sfx.play('ui-denied'); }

  // ── Will Strike (Click+) ───────────────────────────────────────────────────

  /** Right click: load the next spear strike. */
  private chargeStrike(owner: Owner): boolean {
    const s = this.side(owner);
    if (!this.upgraded(owner, 'click') || (owner === 'player' && this.api.borrowed) || s.charged) return false;
    if (!this.pay(owner, STRIKE_COST)) return false;
    s.charged = true;
    const f = this.fighter(owner);
    this.fx(owner).ignite(f.x, f.y, 24);
    Sfx.playAt('flame-burst', f.x, { rate: 1.5, volume: 0.6 });
    if (owner === 'player') this.relay('jus-wc');
    return true;
  }

  /** Whether this strike is a charged one. Asking spends it. */
  private takeCharge(owner: Owner): boolean {
    const s = this.side(owner);
    if (!s.charged) return false;
    s.charged = false;
    return true;
  }

  /** Blue flame: it burns, and everything else hurts them more while it does. */
  private ignite(target: Fighter, owner: Owner, quiet = false): void {
    if (!target.active || target.hp <= 0) return;
    // Co-op: the ally's fire has no business on you.
    if (owner === 'npc' && this.api.isInvasion) return;
    const time = this.now;
    const was = this.burns.get(target);
    this.burns.set(target, {
      until: Math.max(was?.until ?? 0, time + BLUE_MS * target.statusDurMult),
      nextTick: was && was.until > time ? was.nextTick : time + BLUE_TICK_MS,
      by: owner,
    });
    if (quiet) return;
    this.fx(owner).ignite(target.x, target.y, 22);
    Sfx.playAt('flame-burst', target.x, { rate: 1.2, volume: 0.7 });
  }

  /** The fires already lit, and the puddles that keep relighting them. */
  private updateBurns(time: number): void {
    if (this.blazes.length) {
      this.blazes = this.blazes.filter((b) => b.until > time);
      for (const b of this.blazes) {
        for (const t of this.targetsOf(b.owner)) {
          if (Math.hypot(t.x - b.x, (t.y - b.y) / 0.72) <= b.r + 12) this.ignite(t, b.owner, (this.burns.get(t)?.until ?? 0) > time);
        }
      }
    }
    for (const [f, b] of [...this.burns]) {
      if (!f.active || f.hp <= 0 || time >= b.until) { this.burns.delete(f); continue; }
      if (time < b.nextTick) continue;
      b.nextTick += BLUE_TICK_MS;
      f.takeDamage(BLUE_TICK_DAMAGE, { dot: true });
    }
  }

  /** Damage from a melee Justice swing. */
  private meleeStrike(target: Fighter, owner: Owner, damage: number, lit: boolean): void {
    // Contempt of Court, before the hit: a body the swing itself un-stuns still counts.
    if (this.isStunned(target)) this.awardStyle('stab-stunned', owner);
    // Through the Fire: a melee hit landed on somebody standing in your own wall of flame.
    if (this.pillars.some((p) => p.owner === owner && Math.abs(target.x - p.x) <= PILLAR_HALF_W + 16)) {
      this.awardStyle('stab-through-pillar', owner);
    }
    if (owner === 'player') this.noteAxeChain(target);
    target.takeDamage(damage);
    if (lit) this.ignite(target, owner);
  }

  /**
   * The ground click's thrown spear, watched from here rather than from a hook on the shot.
   *
   * That spear is a real arena `Projectile` and ArenaScene owns its collisions, so the fire is
   * applied on proximity a frame before the overlap resolves — the physics pass runs after the
   * scene's update, which is the only reason this ordering is reliable.
   */
  private updateStabShots(): void {
    if (!this.stabShots.length) return;
    this.stabShots = this.stabShots.filter((s) => s.proj.active);
    for (const s of this.stabShots) {
      if (!s.lit) continue;
      for (const t of this.targetsOf(s.owner)) {
        if (s.burnt.has(t) || Phaser.Math.Distance.Between(s.proj.x, s.proj.y, t.x, t.y) > STRIKE_CONTACT) continue;
        s.burnt.add(t);
        this.ignite(t, s.owner);
      }
    }
  }

  /**
   * Death from Above's chain: four swings on the same body inside the window, no misses. Only
   * counted while the axe is actually out — an ordinary spear thrust is not a chain of anything.
   */
  private noteAxeChain(target: Fighter): void {
    if (!this.mastered || this.sides.player.axeUntil <= this.now) return;
    const s = this.style;
    if (s.axeTarget !== target) {
      s.axeTarget = target;
      s.axeHits = 0;
      s.axeSince = this.now;
    }
    s.axeHits++;
    s.axeSince = this.now;
    if (s.axeHits >= AXE_CHAIN_HITS) {
      this.awardStyle('axe-chain');
      s.axeHits = 0;
    }
  }

  /**
   * Both Feet, Neither Floor: two stance changes inside four seconds with a hit landed in each.
   * The hit counter is bumped by `boosted`, which every Justice damage figure passes through —
   * so "landed a hit" means the same thing here as it does everywhere else in the kit.
   */
  private noteStanceChange(): void {
    if (!this.mastered) return;
    const s = this.style;
    const now = this.now;
    if (now - s.stanceChangedAt <= STANCE_DANCE_MS && s.stanceHits >= 2) {
      this.awardStyle('stance-dance');
    }
    s.stanceChangedAt = now;
    s.stanceHits = 0;
  }

  /** The banner. Its own object rather than an `announce`, because it holds rather than drifts. */
  private declareBeyondJustice(): void {
    this.style.beyondUntil = this.now + BEYOND_BANNER_MS;
    if (!this.beyondLabel) {
      this.beyondLabel = this.api.scene.add.text(this.api.width / 2, this.api.height / 2 - 60,
        'I AM BEYOND JUSTICE!', {
          fontSize: '30px',
          fontFamily: '"Arial Black", "Segoe UI Black", Impact, sans-serif',
          color: '#ff3b5c', stroke: '#05070f', strokeThickness: 7,
        }).setOrigin(0.5).setDepth(24).setScrollFactor(0);
    }
    this.beyondLabel.setVisible(true);
    this.beyondLabel.setAlpha(1);
    Sfx.playAt('roar', this.api.player.x, { rate: 0.6, volume: 1 });
  }

  /** Hard control. Skips anyone the game has declared unstoppable. */
  private stun(target: Fighter, ms: number): void {
    if (target.unstoppable) return;
    target.earthStunnedUntil = Math.max(target.earthStunnedUntil, this.now + ms);
  }

  private isStunned(f: Fighter): boolean {
    return !f.unstoppable && f.earthStunnedUntil > this.now;
  }

  private clampToArena(f: Fighter): void {
    f.x = Phaser.Math.Clamp(f.x, this.left + 16, this.right - 16);
    f.y = Phaser.Math.Clamp(f.y, this.top + 16, this.bottom - 16);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide('player'), npc: makeSide('npc') };
    for (const c of this.coliseums) c.ring.destroy();
    this.coliseums = [];
    for (const p of this.pillars) p.fx.destroy();
    this.pillars = [];
    this.chains = [];
    this.anchors = [];
    this.walls = [];
    this.spears = [];
    this.locker.reset();
    this.court.reset();
    this.sentences.clear();
    this.burns.clear();
    this.blazes = [];
    this.shots = [];
    this.stabShots = [];
    for (const f of this.guarded) f.setMenuGuard('justice-court', false);
    this.guarded.clear();
    for (const f of this.marked) this.unmark(f);
    this.marked.clear();
    this.netSeq = 0;
    this.sentDocket = '000';
    this.leftWasDown = true;
    this.rightWasDown = true;
    this.swallow = false;
    this.nextBotAt = 0;
    this.spikeReadyAt.clear();
    this.missingEdges = { top: 0, bottom: 0, left: 0, right: 0 };
    this.hudForm = null;
    this.vizT = 0;

    // ── Mastery ──
    this.style = makeStyle();
    this.killWatch.clear();

    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.groundGfx?.destroy(); this.groundGfx = null;
    this.airGfx?.destroy(); this.airGfx = null;
    this.hudGfx?.destroy(); this.hudGfx = null;
    this.hudLabel?.destroy(); this.hudLabel = null;
    this.styleLabel?.destroy(); this.styleLabel = null;
    this.styleName?.destroy(); this.styleName = null;
    this.beyondLabel?.destroy(); this.beyondLabel = null;

    // Anything we were holding on a fighter has to be handed back, or a Justice match
    // would leak its multipliers into whatever element is picked next.
    for (const f of [this.api.player, this.api.npc]) {
      if (!f) continue;
      this.unmark(f);
      f.levitating = false;
      f.minHpFloor = 0;
    }
  }

  // ── Upgrades ───────────────────────────────────────────────────────────────

  /**
   * Whether this side is a Justice carrying the shop upgrade in `slot`.
   *
   * The npc arm only ever answers true in online play, where the "npc" is a replica of a
   * remote player whose own casts are being replayed here — see `hasNpcUpgrade`.
   */
  private upgraded(owner: Owner, slot: string): boolean {
    if (!this.isJustice(owner)) return false;
    return owner === 'player' ? this.api.hasUpgrade(slot) : this.api.hasNpcUpgrade(slot);
  }

  /** True while anybody on the field is holding an upgrade — the cue to paint its world art. */
  private anyoneHas(slot: string): boolean {
    return this.upgraded('player', slot) || this.upgraded('npc', slot);
  }

  private announce(_x: number, _y: number, _text: string, _color: string, _size = 12, _life = 1100): void {
    // Battle text pop-ups are disabled — they cluttered every attack.
  }

  // ── Mastery: Combo Excelsius ───────────────────────────────────────────────

  /** Whether Element Mastery is on for the local Justice player. */
  private get mastered(): boolean {
    return this.api.elementId === 'justice' && this.api.masteryActive;
  }

  /** The rank the meter is currently sitting on. */
  private get rank(): typeof STYLE_RANKS[number] {
    return STYLE_RANKS[Phaser.Math.Clamp(this.style.rank, 0, STYLE_RANKS.length - 1)];
  }

  /** True at S and above, where the jury stops being asked. */
  private get beyondJustice(): boolean {
    return this.mastered && this.style.rank >= BEYOND_JUSTICE_RANK;
  }

  /** Only ever recorded for the player: the grind is the human's, not the bot's. */
  private record(owner: Owner, key: string, amount = 1): void {
    if (owner === 'player') this.api.recordMasteryStat(key, amount);
  }

  /**
   * Score a combo. Every style award in the kit comes through here, so the per-combo re-award
   * gate, the rank ladder and the on-screen name are all in one place — and a combo that is
   * awarded but has no row in `JUSTICE_COMBOS` scores nothing rather than crashing, which is
   * what makes the table the authority rather than a copy of one.
   */
  private awardStyle(id: string, owner: Owner = 'player'): void {
    if (owner !== 'player' || !this.mastered) return;
    const def = getCombo(id);
    if (!def) return;
    const s = this.style;
    const now = this.now;
    if ((s.readyAt.get(id) ?? 0) > now) return;
    if (def.cooldownMs) s.readyAt.set(id, now + def.cooldownMs);

    s.points += def.style;
    s.heatUntil = now + STYLE_HEAT_MS;
    while (s.points >= STYLE_PER_RANK && s.rank < STYLE_RANKS.length - 1) {
      s.points -= STYLE_PER_RANK;
      s.rank++;
      const r = this.rank;
      this.announce(this.api.width / 2, 116, `${r.letter}  ${r.name}`, r.text, 26, 1200);
      Sfx.playAt('ui-purchase', this.api.player.x, { rate: 1 + s.rank * 0.08, volume: 0.85 });
    }
    if (s.rank >= STYLE_RANKS.length - 1) s.points = Math.min(s.points, STYLE_PER_RANK);

    // The combo's name, stacking up the right of the screen so a chain reads as a chain.
    if (now - s.lastNameAt > 900) s.nameStack = 0;
    s.lastNameAt = now;
    s.nameStack = Math.min(5, s.nameStack + 1);
    this.announce(this.api.width - 96, 92 + s.nameStack * 17,
      `+${def.style}  ${def.name.toUpperCase()}`, this.rank.text, 12, 1000);
  }

  /** The style ledger: the bleed, the demotion, and the three things a rank pays for. */
  private updateStyle(time: number, delta: number): void {
    const s = this.style;
    const p = this.api.player;
    if (!this.mastered || !p) return;

    s.points -= this.rank.decay * (delta / 1000);
    if (s.points < 0) {
      if (s.rank > 0) { s.rank--; s.points = STYLE_ON_DEMOTION; }
      else s.points = 0;
    }

    // ── Untouched ──
    // `lastHurtAt` is stamped by `updateSide`, which owns the frame-over-frame comparison.
    if (s.rank >= UNTOUCHED_MIN_RANK && time - s.lastHurtAt >= UNTOUCHED_MS) {
      this.awardStyle('no-damage-window');
      s.lastHurtAt = time;
    }

    // ── Death from Above's chain: a swing that stops landing breaks it ──
    if (s.axeTarget && time - s.axeSince > AXE_CHAIN_WINDOW_MS) {
      s.axeTarget = null;
      s.axeHits = 0;
    }

    // ── Held to the Fire ──
    // Recomputed from the pillar pass, which is where the pin actually happens; anything not
    // touched this frame has let go and its clock is dropped.
    for (const [f, held] of [...s.pinnedFor]) {
      if (!f.active || f.hp <= 0) { s.pinnedFor.delete(f); continue; }
      if (held >= PILLAR_PIN_MS) {
        this.awardStyle('pillar-pin');
        s.pinnedFor.set(f, 0);
      }
    }

    if (s.beyondUntil > 0 && time >= s.beyondUntil) {
      s.beyondUntil = 0;
      this.beyondLabel?.setVisible(false);
    }
  }

  /**
   * Deaths, watched centrally rather than at each damage site.
   *
   * Four of the combos are "a kill made while X was true", and the kill can come from anything
   * — a projectile ArenaScene owns, a pillar tick, a barrage spear. Sampling health once a
   * frame catches all of them from one place and cannot double-count.
   */
  private updateKillWatch(time: number): void {
    if (!this.mastered) return;
    const p = this.api.player;
    const s = this.style;
    for (const t of [...this.api.enemies, this.api.npc]) {
      if (!t) continue;
      const before = this.killWatch.get(t);
      if (t.hp > 0) { this.killWatch.set(t, t.hp); continue; }
      if (before === undefined || before <= 0) continue;
      this.killWatch.set(t, 0);

      // What was true at the moment they went down.
      if (p && p.hp > 0 && p.hp <= p.maxHp * 0.1) this.awardStyle('low-hp-kill');
      if (time - s.emptiedAt <= AFTER_EMPTY_MS) this.awardStyle('empty-will-hold');
      if (time - s.landedAt <= AFTER_LANDING_MS) this.awardStyle('flight-descend-kill');
      const bind = this.sentences.get(t);
      if (bind && bind.by === 'player' && bind.until > time) this.awardStyle('verdict-kill');
      if ((this.burns.get(t)?.until ?? 0) > time) this.awardStyle('burn-kill');
      if (this.isExecutioner('player') && this.sides.player.execFed >= EXEC_FEED_MAX) this.awardStyle('executioner-kill');
      // The mastery requirement, on the same sample: the only body that can be sitting on
      // exactly one health and still swinging is one Indomitable Will is holding there.
      if (p && p.hp > 0 && p.hp <= INDOMITABLE_FLOOR && this.upgraded('player', 'r')
        && this.sides.player.sheerActive) {
        this.api.recordMasteryBestStat('lastStandKills', 1);
      }
    }
    for (const [f] of [...this.killWatch]) {
      if (!f.active) this.killWatch.delete(f);
    }
  }

  // ── Mastery: Testament ─────────────────────────────────────────────────────

  private testamentReady(owner: Owner): boolean {
    const s = this.side(owner);
    return this.now >= s.testamentReadyAt && !s.wave && s.auraUntil <= this.now;
  }

  /** The press. Which half it is depends entirely on whether your feet are on the floor. */
  private castTestament(owner: Owner, tx: number, ty: number): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.simulates(owner) && !this.testamentReady(owner)) return false;
    const air = s.form === 'flight';
    if (!this.pay(owner, air ? WAVE_COST : AURA_COST)) return false;
    const time = this.now;
    s.testamentCd = (air ? WAVE_COOLDOWN_MS : AURA_COOLDOWN_MS) * f.cooldownMult;
    s.testamentReadyAt = time + s.testamentCd;
    if (air) {
      const angle = Math.atan2(ty - f.y, tx - f.x);
      s.wave = { angle, until: time + WAVE_MS, caught: new Set() };
      this.avatar(owner)?.play('dash', angle);
      this.fx(owner).ring(f.x, f.y, 14, 70, JUS.will, 320, 5, 6);
      Sfx.playAt('whoosh', f.x, { rate: 0.8, volume: 0.9 });
    } else {
      s.auraUntil = time + AURA_MS;
      s.auraMoved = 0;
      s.auraSpears = 0;
      s.lastX = f.x;
      s.lastY = f.y;
      this.avatar(owner)?.play('flex');
      this.fx(owner).ignite(f.x, f.y, 34);
      Sfx.playAt('holy-chord', f.x, { rate: 1.2, volume: 0.7 });
    }
    if (owner === 'player') this.relay('jus-tst');
    return true;
  }

  private updateTestament(time: number, delta: number): void {
    for (const owner of ['player', 'npc'] as Owner[]) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f?.active) continue;
      if (s.auraUntil > 0) {
        // Ground covered is spears earned. A teleport is not a run, so one frame can only be worth so much.
        s.auraMoved += Math.min(60, Math.hypot(f.x - s.lastX, f.y - s.lastY));
        s.lastX = f.x;
        s.lastY = f.y;
        const n = Math.min(AURA_MAX, Math.floor(s.auraMoved / AURA_PX_PER_SPEAR));
        if (n > s.auraSpears && n % 4 === 0) Sfx.playAt('sparkle', f.x, { rate: 1 + n * 0.015, volume: 0.35 });
        s.auraSpears = n;
        if (time >= s.auraUntil) this.releaseAura(owner);
      }
      if (s.wave) this.stepWave(owner, s.wave, time, delta);
    }
    if (this.shots.length) this.stepShots(time, delta);
  }

  /** The aura burns out: everything it gathered goes for the nearest enemy, one after another. */
  private releaseAura(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const n = s.auraSpears;
    s.auraUntil = 0;
    s.auraSpears = 0;
    const near = this.nearest(owner, f.x, f.y);
    if (!near || !n) return;
    if (n >= AURA_VOLLEY) this.awardStyle('testament-volley', owner);
    for (let i = 0; i < n; i++) {
      const p = testamentSeat(f.x, f.y, i, this.vizT);
      this.shots.push({ owner, x: p.x, y: p.y, angle: p.a, fireAt: this.now + 120 + i * 35, target: near, dead: false });
    }
    Sfx.playAt('spear-throw', f.x, { rate: 1.3, volume: 0.9 });
  }

  private nearest(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null, bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Phaser.Math.Distance.Between(x, y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private stepShots(time: number, delta: number): void {
    const step = (AURA_SPEAR_SPEED * delta) / 1000;
    for (const s of this.shots) {
      if (!s.target.active || s.target.hp <= 0) {
        const next = this.nearest(s.owner, s.x, s.y);
        if (!next) { s.dead = true; continue; }
        s.target = next;
      }
      const want = Math.atan2(s.target.y - s.y, s.target.x - s.x);
      if (time < s.fireAt) { s.angle = Phaser.Math.Angle.RotateTo(s.angle, want, 0.25); continue; }
      s.angle = want;
      const d = Phaser.Math.Distance.Between(s.x, s.y, s.target.x, s.target.y);
      if (d > step + 14) { s.x += Math.cos(want) * step; s.y += Math.sin(want) * step; continue; }
      s.dead = true;
      s.target.takeDamage(this.boosted(s.owner, AURA_SPEAR_DAMAGE));
      this.fx(s.owner).pierce(s.target.x, s.target.y, want, true);
      Sfx.playAt('stab', s.target.x, { rate: 1.5, volume: 0.3 });
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  /**
   * The dash, walked out as position deltas: ArenaScene rebuilds velocity from the keys every
   * frame, so a shove pushed into the body would be erased. Whoever the wave meets goes with it.
   */
  private stepWave(owner: Owner, w: Wave, time: number, delta: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (time >= w.until || this.isStunned(f)) { s.wave = null; return; }
    const d = (WAVE_DIST / WAVE_MS) * delta;
    const c = Math.cos(w.angle), sn = Math.sin(w.angle);
    f.setPosition(f.x + c * d, f.y + sn * d);
    this.clampToArena(f);
    for (const t of this.targetsOf(owner)) {
      const ahead = (t.x - f.x) * c + (t.y - f.y) * sn;
      const off = Math.abs(-(t.x - f.x) * sn + (t.y - f.y) * c);
      if (off > WAVE_HALF + 14) continue;
      if (!w.caught.has(t)) {
        // Meeting the crest, or run over by it in one long frame.
        if (ahead < -20 || ahead > 52) continue;
        w.caught.add(t);
        t.takeDamage(this.boosted(owner, WAVE_DAMAGE));
        this.fx(owner).pierce(t.x, t.y, w.angle, true);
        Sfx.playAt('splash', t.x, { rate: 1.1, volume: 0.7 });
      }
      if (t.unstoppable || t.hp <= 0) continue;
      const push = Math.max(0, 46 - ahead);
      t.setPosition(t.x + c * push, t.y + sn * push);
      this.clampToArena(t);
    }
    for (const wall of [...this.walls]) {
      const face = this.wallFace(wall);
      const gap = face.nx !== 0 ? Math.abs(f.x + c * 30 - face.x) : Math.abs(f.y + sn * 30 - face.y);
      if (gap <= WALL_THICK / 2 + 34) this.shatterWall(owner, wall);
    }
  }

  /** A wall in flight, broken from behind: everybody pressed against it takes the pieces. */
  private shatterWall(owner: Owner, w: FlyingWall): void {
    const face = this.wallFace(w);
    this.walls = this.walls.filter((o) => o !== w);
    let hurt = false;
    for (const t of this.targetsOf(owner)) {
      const gap = face.nx !== 0 ? Math.abs(t.x - face.x) : Math.abs(t.y - face.y);
      if (gap > SHATTER_REACH) continue;
      hurt = true;
      t.takeDamage(this.boosted(owner, SHATTER_DAMAGE));
      this.stun(t, SHATTER_STUN_MS);
      this.fx(owner).spearBurst(t.x, t.y, 52, true);
    }
    if (hurt) this.awardStyle('testament-shatter', owner);
    const f = this.fighter(owner);
    const cx = face.nx !== 0 ? face.x : f.x;
    const cy = face.ny !== 0 ? face.y : f.y;
    for (const k of [-0.6, 0, 0.6]) {
      this.fx(owner).rubble(cx + (face.ny !== 0 ? k * w.span * 0.5 : 0), cy + (face.nx !== 0 ? k * w.span * 0.5 : 0), 16, 90);
    }
    this.fx(owner).shards(cx, cy, 22, 260, 620);
    this.fx(owner).ring(cx, cy, 20, 150, JUS.willPale, 460, 7, 8);
    this.api.scene.cameras.main.shake(180, 0.007);
    Sfx.playAt('stone-slam', cx, { rate: 0.8, volume: 1 });
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.api.elementId !== 'justice') return;
    const s = this.sides.player;
    const p = this.api.player;
    this.lastAimX = mouseX;
    this.lastAimY = mouseY;

    const left = pointer.leftButtonDown();
    const right = pointer.rightButtonDown();
    const clicked = left && !this.leftWasDown;
    const rightClicked = right && !this.rightWasDown;
    this.leftWasDown = left;
    this.rightWasDown = right;
    if (!left) this.swallow = false;

    // Court takes the controls entirely, whichever side of it you are on.
    this.locker.hover = null;
    if (this.court.isOpen()) return;

    // Q+ Blind Justice: an exhibit under the pointer is reinforced, and that press is spent on it.
    if (this.upgraded('player', 'q')) {
      const hit = this.locker.pick('player', mouseX, mouseY);
      if (hit) {
        this.locker.hover = { victim: hit.victim, slot: hit.item.slot };
        if (clicked) { this.reinforce('player', hit.victim, hit.item); this.swallow = true; }
      }
    }
    if (rightClicked) this.chargeStrike('player');

    const ctx = this.api.buildPlayerContext(mouseX, mouseY);
    if (this.api.masteryBindFor('shift') === TESTAMENT_ID && this.mastered && Phaser.Input.Keyboard.JustDown(this.api.masteryKey)) {
      this.castTestament('player', mouseX, mouseY);
      return;
    }
    // The wave owns the body while it is running.
    if (s.wave) return;

    if (s.form === 'ground') {
      if (s.axeUntil > time) {
        // F+ Death from Above: the axe auto-fires on a held button. Asking for ten distinct
        // clicks a second is not a rush-down, it is a wrist injury.
        //
        // The short cooldown rides `nextCastCooldownMult`, which `stampCast` banks per ability
        // and clears — and is put back by hand if the cast is refused, so a disarm cannot leave
        // a 0.125 armed for whatever key is pressed next. `Math.min` so a Quantum Ability Split
        // already banked on this body still wins.
        if (left && !this.swallow) {
          const banked = p.nextCastCooldownMult;
          p.nextCastCooldownMult = Math.min(banked, AXE_COOLDOWN_MULT);
          if (!p.castAbility('justice-stab', ctx)) p.nextCastCooldownMult = banked;
        }
      } else if (clicked && !this.swallow) {
        p.castAbility('justice-stab', ctx);
      }
      if (Phaser.Input.Keyboard.JustDown(this.api.eKey)) p.castAbility('justice-coliseum', ctx);
      if (Phaser.Input.Keyboard.JustDown(this.api.rKey)) p.castAbility('justice-sheer-will', ctx);
      if (Phaser.Input.Keyboard.JustDown(this.api.fKey)) p.castAbility('justice-flight', ctx);
      if (Phaser.Input.Keyboard.JustDown(this.api.qKey)) {
        // Nobody can be tried on no evidence, so the ultimate is not spent finding that out.
        if (this.trialTarget('player')) p.castAbility('justice-judgement-day', ctx);
        else this.denied('player');
      }
      return;
    }

    if (clicked && !this.swallow) p.castAbility('justice-spear-throw', ctx);
    if (Phaser.Input.Keyboard.JustDown(this.api.eKey)) {
      // A chain already hooked into a wall recasts for free — the cooldown bought the throw.
      if (this.anchors.some((a) => a.owner === 'player')) this.doBind(mouseX, mouseY, 'player');
      else p.castAbility('justice-bind', ctx);
    }
    if (Phaser.Input.Keyboard.JustDown(this.api.rKey)) p.castAbility('justice-pillar', ctx);
    if (Phaser.Input.Keyboard.JustDown(this.api.fKey)) p.castAbility('justice-descend', ctx);
    if (Phaser.Input.Keyboard.JustDown(this.api.qKey)) {
      // The angel is out: the same key burns an exhibit.
      if (this.isExecutioner('player')) { if (!this.feedExecutioner('player')) this.denied('player'); }
      else p.castAbility('justice-seraphim', ctx);
    }
  }

  // ── Ability entry points (called from build*Context) ───────────────────────

  doStab(tx: number, ty: number, owner: Owner): void {
    // F+ Death from Above: for five seconds after coming down, this key is an axe.
    if (this.side(owner).axeUntil > this.now) { this.doAxe(tx, ty, owner); return; }

    const f = this.fighter(owner);
    const angle = Math.atan2(ty - f.y, tx - f.x);
    const fx = this.fx(owner);

    const lit = this.takeCharge(owner);
    fx.thrust(f.x, f.y, angle, STAB_REACH, lit);
    this.avatar(owner)?.play('punch', angle);
    this.avatar(owner)?.loose(300);

    // The stab itself: a narrow wedge in front, not a circle around you.
    const dmg = this.boosted(owner, STAB_DAMAGE * (lit ? STRIKE_DAMAGE_MULT : 1));
    for (const t of this.targetsOf(owner)) {
      const d = Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y);
      if (d > STAB_REACH + 20) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - angle));
      if (off > STAB_ARC / 2) continue;
      fx.pierce(t.x, t.y, angle, lit);
      this.meleeStrike(t, owner, dmg, lit);
    }

    // ...and the spear that keeps going.
    const proj = new Projectile(
      this.api.scene,
      f.x + Math.cos(angle) * 30, f.y + Math.sin(angle) * 30,
      'proj-justice-spear',
      this.boosted(owner, (this.focus(owner, 'martyr') ? MARTYR_THROWN : STAB_PROJ_DAMAGE) * (lit ? STRIKE_DAMAGE_MULT : 1)), owner === 'player',
    );
    proj.setRotation(angle);
    this.api.projectiles.add(proj);
    if (this.focus(owner, 'gladiator')) this.bounces.set(proj, GLADIATOR_BOUNCES);
    proj.launch(Math.cos(angle) * STAB_PROJ_SPEED, Math.sin(angle) * STAB_PROJ_SPEED);
    this.stabShots.push({ proj, owner, lit, burnt: new Set() });
  }

  /**
   * F+ Death from Above. A fifth of the damage at eight times the rate, and every swing throws
   * you a little further along whatever direction you were already running — the whole point is
   * that you land out of the sky on somebody and do not stop moving until they are down.
   */
  private doAxe(tx: number, ty: number, owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const angle = Math.atan2(ty - f.y, tx - f.x);
    const fx = this.fx(owner);

    const lit = this.takeCharge(owner);
    fx.axeChop(f.x, f.y, angle, AXE_REACH);
    this.avatar(owner)?.play('punch', angle);
    this.avatar(owner)?.loose(220);

    const dmg = this.boosted(owner, AXE_DAMAGE * (lit ? STRIKE_DAMAGE_MULT : 1));
    for (const t of this.targetsOf(owner)) {
      const d = Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y);
      if (d > AXE_REACH + 20) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - angle));
      if (off > AXE_ARC / 2) continue;
      this.api.spawnHitFlash(t.x, t.y, this.col(owner)(JUS.pale));
      fx.shards(t.x, t.y, 4, 90, 300);
      this.meleeStrike(t, owner, dmg, lit);
    }

    // The rush. Taken from the body's own velocity so it extends the run you are already
    // making, and falls back to the aim when you swing standing still.
    const b = this.body(f);
    let vx = b.velocity.x;
    let vy = b.velocity.y;
    if (Math.hypot(vx, vy) < 1) { vx = Math.cos(angle); vy = Math.sin(angle); }
    const m = Math.hypot(vx, vy) || 1;
    s.lunge = { vx: vx / m, vy: vy / m, until: this.now + AXE_LUNGE_MS };
  }

  doColiseum(owner: Owner): void {
    const f = this.fighter(owner);
    // One ring per side. Raising a second drops the first — two overlapping cages
    // would carve the arena into pockets nobody can leave.
    this.dropColiseums(owner);

    const inside = new Map<Fighter, boolean>();
    for (const t of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (!t || !t.active) continue;
      inside.set(t, Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) <= COLISEUM_RADIUS);
    }

    this.coliseums.push({
      owner,
      x: f.x, y: f.y,
      bornAt: this.now,
      until: this.now + this.ringMs(owner),
      ring: new ColiseumRing(this.api.scene, this.col(owner), COLISEUM_RADIUS),
      inside,
      projSide: new WeakMap(),
    });

    this.avatar(owner)?.play('slam');
    this.fx(owner).ring(f.x, f.y, 20, COLISEUM_RADIUS, JUS.gold, 480, 6, 5);
    this.fx(owner).rubble(f.x, f.y, 12, 30);
    this.api.showFloatingText(f.x, f.y - 40, '🏛️ COLISEUM', '#f0d68a');
    // Court Is In Session: fencing somebody in. Fencing yourself in alone is not style.
    if (this.targetsOf(owner).some((t) => inside.get(t))) this.awardStyle('coliseum-trap', owner);
    if (this.upgraded(owner, 'e')) this.announce(f.x, f.y - 52, '🏛️ MY ARENA', '#f0d68a', 12);
  }

  doSheerWill(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.sheerActive) {
      s.sheerActive = false;
      this.api.showFloatingText(f.x, f.y - 40, 'Will released', '#a8ccff');
      return;
    }
    if (s.will < 5) {
      this.api.showFloatingText(f.x, f.y - 40, '💤 No willpower', '#7788aa');
      return;
    }
    s.sheerActive = true;
    s.exhausted = false;
    this.avatar(owner)?.play('flex');
    this.fx(owner).ring(f.x, f.y, 10, 62, JUS.will, 420, 5, 6);
    this.api.showFloatingText(f.x, f.y - 40, '💙 SHEER WILL', '#2f7bff');
  }

  doFlight(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.form === 'flight') return;
    if (s.will < 5) {
      this.api.showFloatingText(f.x, f.y - 40, '💤 Too spent to fly', '#7788aa');
      return;
    }
    s.form = 'flight';
    if (owner === 'player') this.noteStanceChange();
    this.avatar(owner)?.play('raise');
    this.fx(owner).ring(f.x, f.y, 12, 74, JUS.pale, 460, 5, 6);
    this.fx(owner).motes(f.x, f.y, 14, 40, 900);
    this.api.showFloatingText(f.x, f.y - 44, '🕊️ FLIGHT OF THE VALKYRIE', '#fff3cf');
    if (owner === 'player') this.pushHudForm();
  }

  doDescend(owner: Owner): void {
    const s = this.side(owner);
    if (s.form === 'ground') return;
    this.leaveFlight(owner, 'Descend');
    // F+ Death from Above. Deliberately only on the *pressed* landing — being dropped out of
    // the sky by an empty Willpower bar is not an entrance.
    if (!this.upgraded(owner, 'f')) return;
    s.axeUntil = this.now + AXE_MS;
    const f = this.fighter(owner);
    this.avatar(owner)?.play('slam');
    this.fx(owner).ring(f.x, f.y, 10, 96, JUS.flameCore, 420, 6, 6);
    this.fx(owner).rubble(f.x, f.y + 12, 14, 44);
    this.announce(f.x, f.y - 50, '🪓 DEATH FROM ABOVE', '#ffd24a', 13);
  }

  // ── Judge, Jury (Q, ground) ────────────────────────────────────────────────

  /** Whoever this side has the most on. Nearest, if it is a tie. Null: there is no case. */
  private trialTarget(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    let best: Fighter | null = null, bestScore = 0;
    for (const d of this.locker.victims()) {
      if (d.by !== owner || !d.items.length || !d.victim.active || d.victim.hp <= 0) continue;
      const score = caseWeight(d.items) + 0.5 / (1 + Phaser.Math.Distance.Between(f.x, f.y, d.victim.x, d.victim.y) / 100);
      if (score > bestScore) { bestScore = score; best = d.victim; }
    }
    return best;
  }

  private wounds(owner: Owner): number {
    const f = this.fighter(owner);
    return Phaser.Math.Clamp(1 - f.hp / Math.max(1, f.maxHp), 0, 1);
  }

  doJudgementDay(owner: Owner): void {
    if (this.court.isOpen()) return;
    const victim = this.trialTarget(owner);
    if (!victim) return;
    const beyond = owner === 'player' && this.beyondJustice;
    if (beyond) this.declareBeyondJustice();
    // Whatever either of them was in the middle of, they are in court now.
    this.side(owner).wave = null;
    this.court.begin({
      owner, victim, beyond, items: this.locker.items(victim), wounds: this.wounds(owner), spectator: !this.simulates(owner),
    });
  }

  /** The verdict has been read. Evidence shown is gone either way. */
  private passSentence(c: CourtCase, items: Exhibit[]): void {
    const v = c.victim;
    this.locker.spend(v, items.map((i) => i.slot));
    if (!c.guilty || !v.active || v.hp <= 0) return;
    const time = this.now;
    const weight = caseWeight(items);
    const heldMs = (HELD_MS + weight * HELD_MS_PER_WEIGHT) * v.statusDurMult;
    this.sentences.set(v, {
      by: c.owner, weight,
      heldUntil: v.unstoppable ? 0 : time + heldMs,
      until: time + (CONVICT_MS + weight * CONVICT_MS_PER_WEIGHT) * v.statusDurMult,
    });
    this.stun(v, heldMs);
    if (!v.unstoppable) v.applyDisarm(heldMs);
    this.fx(c.owner).verdictBeam(v.x, v.y, JUS.gold, this.api.height, 900, 11);
    Sfx.playAt('chain', v.x, { rate: 0.8, volume: 1 });
    this.record(c.owner, 'guiltyVerdicts');
    this.awardStyle('verdict-guilty', c.owner);
    if (weight >= DAMNED_WEIGHT) this.awardStyle('verdict-damned', c.owner);
    if (items.length >= 3 && items.every((i) => i.blue)) this.awardStyle('blind-verdict', c.owner);
  }

  /** Q+ Blind Justice: drive Willpower into an exhibit. */
  private reinforce(owner: Owner, victim: Fighter, item: Exhibit): boolean {
    if (item.blue || !this.upgraded(owner, 'q') || !this.pay(owner, REINFORCE_COST)) return false;
    const d = this.locker.docketOf(victim);
    const at = d ? this.locker.place(d)[d.items.indexOf(item)] : null;
    item.blue = true;
    if (at) this.fx(owner).ignite(at.x, at.y, 13, 11);
    Sfx.playAt('holy-chord', victim.x, { rate: 1.6, volume: 0.6 });
    return true;
  }

  doSpearThrow(tx: number, ty: number, owner: Owner): void {
    const f = this.fighter(owner);
    const angle = Math.atan2(ty - f.y, tx - f.x);
    this.spears.push({
      owner,
      x: f.x + Math.cos(angle) * 26,
      y: f.y + Math.sin(angle) * 26,
      vx: Math.cos(angle) * SPEAR_SPEED,
      vy: Math.sin(angle) * SPEAR_SPEED,
      tx, ty, angle,
      lit: this.takeCharge(owner),
    });
    this.avatar(owner)?.play('punch', angle);
    this.avatar(owner)?.loose(520);
  }

  doBind(tx: number, ty: number, owner: Owner): void {
    // Recast with a chain already sunk into a wall: rip it out.
    const anchor = this.anchors.find((a) => a.owner === owner);
    if (anchor) {
      this.anchors = this.anchors.filter((a) => a !== anchor);
      this.ripWall(anchor, owner);
      return;
    }

    const f = this.fighter(owner);
    const angle = Math.atan2(ty - f.y, tx - f.x);
    this.chains.push({
      owner,
      x: f.x + Math.cos(angle) * 24,
      y: f.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * CHAIN_SPEED,
      vy: Math.sin(angle) * CHAIN_SPEED,
      hit: new Set(),
    });
    this.avatar(owner)?.play('sweep', angle);
  }

  doPillar(tx: number, _ty: number, owner: Owner): void {
    const x = Phaser.Math.Clamp(tx, this.left + PILLAR_HALF_W, this.right - PILLAR_HALF_W);
    this.pillars.push({
      owner,
      x,
      until: this.now + (this.focus(owner, 'samson') ? SAMSON_PILLAR_MS : PILLAR_MS),
      tickAccum: 0,
      fx: new FlamePillar(this.api.scene, this.col(owner), PILLAR_HALF_W, this.top, this.bottom),
      side: new Map(),
    });
    const f = this.fighter(owner);
    this.avatar(owner)?.play('slam', Math.atan2(0, x - f.x));
    this.fx(owner).verdictBeam(x, this.bottom, JUS.flame, this.bottom - this.top, 600, 5);
    this.api.showFloatingText(x, this.top + 26, '🔥 PILLAR OF FLAME', '#ff7a1f');
    // Trial by Fire: a wall of flame raised through a ring somebody cannot walk out of.
    const caged = this.targetsOf(owner).some((t) => this.coliseums.some((c) => c.owner === owner
      && Phaser.Math.Distance.Between(c.x, c.y, t.x, t.y) <= COLISEUM_RADIUS
      && Math.abs(c.x - x) <= COLISEUM_RADIUS));
    if (caged) this.awardStyle('coliseum-pillar', owner);
    if (this.upgraded(owner, 'r')) this.announce(x, this.top + 40, '🧱 SOLID FIRE', '#ff9a3c', 11);
  }

  // ── Executioner (Q, air) ───────────────────────────────────────────────────

  doSeraphim(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.execUntil = this.now + EXEC_MS;
    s.execPower = 0;
    s.execFed = 0;
    this.avatar(owner)?.play('raise');
    this.fx(owner).transform(f.x, f.y);
    this.api.scene.cameras.main.shake(260, 0.006);
    Sfx.playAt('roar', f.x, { rate: 0.7, volume: 0.9 });
  }

  /** Burn one exhibit for power, best first. `slot`: the one the other machine says it burned. */
  private feedExecutioner(owner: Owner, slot = -1): boolean {
    const s = this.side(owner);
    if (!this.isExecutioner(owner) || s.execFed >= EXEC_FEED_MAX) return false;
    const victim = this.trialTarget(owner);
    const d = this.locker.docketOf(victim);
    if (!victim || !d) return false;
    const item = slot >= 0 ? d.items.find((i) => i.slot === slot) : d.items.find((i) => i.blue) ?? d.items[0];
    if (!item) return false;
    const at = this.locker.place(d)[d.items.indexOf(item)];
    this.locker.spend(victim, [item.slot]);
    s.execFed++;
    s.execPower += item.blue ? EXEC_POWER_BLUE : 1;
    s.execUntil += EXEC_MS_PER_EXHIBIT;
    const f = this.fighter(owner);
    const fx = this.fx(owner);
    fx.devour(at.x, at.y, () => f, item.blue);
    fx.ring(f.x, f.y, 14, 60 + s.execFed * 16, item.blue ? JUS.will : JUS.bright, 460, 6, 6);
    Sfx.playAt('flame-burst', f.x, { rate: 0.7 + s.execFed * 0.12, volume: 0.9 });
    if (s.execFed >= EXEC_FEED_MAX) this.awardStyle('executioner-fed', owner);
    if (owner === 'player') this.relay(`jus-dev:${item.slot}`);
    return true;
  }

  // ── Stance plumbing ────────────────────────────────────────────────────────

  private avatar(owner: Owner): JusticeAvatar | null {
    return owner === 'player' ? this.playerAvatar : this.npcAvatar;
  }

  private leaveFlight(owner: Owner, why: string): void {
    const s = this.side(owner);
    if (s.form === 'ground') return;
    s.form = 'ground';
    if (owner === 'player') {
      this.noteStanceChange();
      this.style.landedAt = this.now;
    }
    const f = this.fighter(owner);
    f.levitating = false;
    // Anything the flight stance was holding comes down with you.
    this.anchors = this.anchors.filter((a) => a.owner !== owner);
    this.chains = this.chains.filter((c) => c.owner !== owner);
    this.fx(owner).rubble(f.x, f.y + 14, 6, 22);
    this.api.showFloatingText(f.x, f.y - 40, `🪶 ${why}`, '#e6e1d2');
    if (owner === 'player') this.pushHudForm();
  }

  /**
   * Ruin Mastery — Second Skin. The flight stance is a whole second ability tray and a body
   * that no longer touches the floor, so it is a form in the strictest sense. `leaveFlight` is
   * the kit's own landing: it drops the levitation, cuts the anchors and chains the stance was
   * holding, and swaps the tray back.
   */
  revertForms(f: Fighter): string[] {
    const owner: Owner | null = f === this.api.player ? 'player'
      : f === this.api.npc ? 'npc' : null;
    if (!owner) return [];
    const out: string[] = [];
    if (this.isExecutioner(owner)) { this.side(owner).execUntil = 0; out.push('Executioner'); }
    if (this.side(owner).form === 'flight') { this.leaveFlight(owner, 'DRAGGED DOWN'); out.push('Flight'); }
    return out;
  }

  private pushHudForm(): void {
    const form = this.sides.player.form;
    if (form === this.hudForm) return;
    this.hudForm = form;
    this.api.setHudForm(form);
  }

  private dropColiseums(owner: Owner): void {
    for (const c of this.coliseums) {
      if (c.owner !== owner) continue;
      // Fade it out rather than deleting it, so the columns sink instead of blinking away.
      c.until = Math.min(c.until, this.now + 120);
    }
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    const playerIs = this.api.elementId === 'justice';
    const npcIs = this.api.npcElementId === 'justice';
    if (!playerIs && !npcIs) return;

    this.vizT += delta / 1000;
    this.ensureLayers();
    if (playerIs) this.pushHudForm();

    for (const owner of ['player', 'npc'] as Owner[]) {
      if (this.isJustice(owner)) this.updateSide(owner, time, delta);
    }

    if (this.court.isOpen()) {
      this.stopClock(delta);
    } else {
      this.updateColiseums(time, delta);
      this.updateChains(time, delta);
      this.updateWalls(delta);
      this.updateWallSpikes(time);
      this.updateSpears(delta);
      this.updateStabShots();
      this.updatePillars(time, delta);
      this.updateBurns(time);
      this.updateTestament(time, delta);
      this.updateEvidence(time);
      this.updateSentences(time);
      if (npcIs) this.tickBot(time);
      this.updateStyle(time, delta);
      this.updateKillWatch(time);
    }
    this.updateCourt(delta);
    this.updateMults();
    this.updateTray(time, playerIs);
    this.updateAvatars(delta, playerIs, npcIs);
    this.paintWorld();
    this.locker.draw(delta, time, this.court.isOpen());
    this.paintHud(playerIs);
    // After `paintHud`, not before: the style meter shares `hudGfx` with the Willpower bar, and
    // that method opens with a `clear()`.
    this.paintMastery();
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(7);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(20).setScrollFactor(0);
  }

  /** Willpower, stance upkeep, speed and the hit-detection that drives Sheer Will. */
  private updateSide(owner: Owner, time: number, delta: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f || !f.active) return;
    const dt = delta / 1000;

    // ── Did we just get hit? ──
    // Read off the fighter's own running tally rather than claiming its damage callback,
    // which ArenaScene already owns.
    if (f.rawDamageTaken > s.lastRaw + 0.5) {
      s.hurtUntil = time + WILL_HURT_WINDOW_MS;
      // Untouched counts from here. It has to be stamped inside this comparison — by the time
      // `updateStyle` runs, the line below has already caught `lastRaw` up and there is nothing
      // left to notice.
      if (owner === 'player') this.style.lastHurtAt = time;
      if (s.sheerActive) {
        s.retaliateUntil = time + SHEER_RETALIATE_MS;
        s.nextHitBonus = true;
        this.fx(owner).ring(f.x, f.y, 14, 46, JUS.will, 340, 3, 6);
      }
    }
    s.lastRaw = f.rawDamageTaken;

    // ── Indomitable Will (R+) ──
    // The floor is held on the fighter rather than checked here, because the only honest place
    // to stop a death is inside the subtraction that would have caused it.
    const indomitable = s.sheerActive && this.upgraded(owner, 'r');
    f.minHpFloor = indomitable ? INDOMITABLE_FLOOR : 0;
    const onTheFloor = indomitable && f.hp <= INDOMITABLE_FLOOR;
    // Sheer Will (the combo): the floor is the only reason you are still standing here.
    if (onTheFloor && owner === 'player') this.awardStyle('one-hp-survive');

    // ── Willpower ledger ──
    // Regen never stops — the drains are subtracted from it, so Sheer Will nets −5/s
    // while flight on its own is close to free. Combo Excelsius multiplies the regeneration
    // rather than the net, so a rank is worth more the harder you are already spending.
    const regen = WILL_REGEN_PER_SEC * (s.hurtUntil > time ? 1 + WILL_HURT_REGEN_BONUS : 1)
      * (owner === 'player' && this.mastered ? this.rank.will : 1);
    let drain = 0;
    // Refusing to die costs double: on one health the bar is the only thing keeping you there.
    if (s.sheerActive) drain += this.sheerDrain(owner) * (onTheFloor ? INDOMITABLE_DRAIN_MULT : 1);
    // Executioner's wings carry themselves.
    if (s.form === 'flight' && !this.isExecutioner(owner)) drain += this.flightDrain(owner);
    // Court stops the clock on everything, the bar included.
    if (!this.court.isOpen()) s.will = Phaser.Math.Clamp(s.will + (regen - drain) * dt, 0, WILL_MAX);

    if (s.will <= 0 && (s.sheerActive || s.form === 'flight')) {
      if (!s.exhausted) {
        s.exhausted = true;
        if (owner === 'player') this.style.emptiedAt = time;
        this.api.showFloatingText(f.x, f.y - 46, '💤 WILL SPENT', '#7788aa');
      }
      s.sheerActive = false;
      if (s.form === 'flight' && !this.isExecutioner(owner)) this.leaveFlight(owner, 'Grounded');
    } else if (s.will > 5) {
      s.exhausted = false;
    }

    // ── Stance upkeep ──
    // Speed itself is *pulled* by ArenaScene — see `speedMultFor`.
    f.levitating = s.form === 'flight';

    if (s.execUntil > 0 && time >= s.execUntil) {
      s.execUntil = 0;
      s.execPower = 0;
      s.execFed = 0;
      this.fx(owner).ring(f.x, f.y, 20, 90, JUS.pale, 420, 5, 8);
    }

    // ── Hard control from our own effects still applies to us ──
    if (this.isStunned(f)) this.body(f).setVelocity(0, 0);

    // ── F+ : the axe's lunge, written as a position delta ──
    // ArenaScene rebuilds velocity from WASD every frame long before this runs, so a shove
    // pushed into the body would simply be erased. Moving the body itself cannot be.
    if (s.lunge) {
      if (time >= s.lunge.until) {
        s.lunge = null;
      } else {
        const step = (AXE_LUNGE_DIST / AXE_LUNGE_MS) * delta;
        f.setPosition(f.x + s.lunge.vx * step, f.y + s.lunge.vy * step);
        this.clampToArena(f);
      }
    }

  }

  /** Everything the local player should be told about, whichever end of Justice they are on. */
  private updateTray(time: number, playerIs: boolean): void {
    const set = (id: string, status: CustomStatus | null) => this.api.setStatusIndicator(id, status);
    const p = this.api.player;
    const secs = (until: number) => Math.max(0, Math.ceil((until - time) / 1000));

    // ── Held against you ──
    const against = this.locker.docketOf(p)?.items ?? [];
    set('justice-evidence', against.length ? {
      name: 'Evidence', emoji: '🔍', color: JUS.gold, priority: 105, count: against.length, suffix: '/3',
      description: `Held against you until it is used: ${against.map((i) => `${i.name} (${EVIDENCE_KINDS[i.kind].text})`).join(', ')}.`,
    } : null);
    const sentence = this.sentences.get(p);
    set('justice-sentence', sentence ? {
      name: 'Convicted', emoji: '⛓️', color: JUS.damned, priority: 120, count: secs(sentence.until), suffix: 's',
      description: 'In gold chains: weaker, slower, easier to hurt, with longer cooldowns, less healing and a slower ultimate.',
    } : null);
    const burn = this.burns.get(p);
    set('justice-blue', burn ? {
      name: 'Blue Flame', emoji: '🔥', color: JUS.will, priority: 119, count: secs(burn.until), suffix: 's',
      description: `Burning, and taking ${Math.round((BLUE_VULN - 1) * 100)}% more damage from everything.`,
    } : null);
    if (!playerIs) return;

    const s = this.sides.player;
    const indomitable = s.sheerActive && this.upgraded('player', 'r');
    set('justice-sheer', s.sheerActive ? {
      name: 'Sheer Will', emoji: '💙', color: JUS.will,
      description: `+${Math.round((SHEER_SPEED_MULT - 1) * 100)}% speed. Attackers deal 25% less to you for 3s and eat +${Math.round((this.nextHitMult('player') - 1) * 100)}% on your next hit. Burns ${this.sheerDrain('player')} Willpower/s.`,
      count: Math.round(s.will), suffix: '', priority: 110,
    } : null);
    set('justice-flight', s.form === 'flight' && !this.isExecutioner('player') ? {
      name: 'Flight', emoji: '🕊️', color: JUS.pale,
      description: `+33% speed and you hover over ground hazards and your own walls — but you take 20% more damage and burn ${this.flightDrain('player')} Willpower/s.`,
      count: Math.round(s.will), suffix: '', priority: 111,
    } : null);
    set('justice-indomitable', indomitable ? {
      name: 'Indomitable Will', emoji: '🛡️', color: JUS.will,
      description: p.hp <= INDOMITABLE_FLOOR
        ? 'You cannot die. On 1 health the bar is all that is holding you there, and it is burning twice as fast.'
        : 'You cannot be taken below 1 health for as long as Sheer Will is burning. Down there the drain doubles.',
      count: Math.round(p.hp), suffix: ' hp', priority: 112,
    } : null);
    set('justice-arena', this.inOwnColiseum('player') ? {
      name: 'My Arena', emoji: '🏛️', color: JUS.gold,
      description: `Standing inside a Coliseum of your own: +${Math.round((WORLD_SPEED_MULT - 1) * 100)}% speed and +${Math.round((WORLD_DAMAGE_MULT - 1) * 100)}% damage on everything Justice deals.`,
      priority: 109,
    } : null);
    set('justice-axe', s.axeUntil > time ? {
      name: 'Death from Above', emoji: '🪓', color: JUS.flameCore,
      description: `Click is a ${AXE_DAMAGE}-damage axe on a ${Math.round(800 * AXE_COOLDOWN_MULT)}ms swing that drags you along the way you are already running. Hold the button.`,
      count: secs(s.axeUntil), suffix: 's', priority: 113,
    } : null);
    set('justice-strike', s.charged ? {
      name: 'Will Strike', emoji: '🔱', color: JUS.will, priority: 114,
      description: `Your next spear deals ${Math.round((STRIKE_DAMAGE_MULT - 1) * 100)}% more and sets them alight in blue. From the air it leaves the floor burning.`,
    } : null);
    const exec = this.isExecutioner('player');
    const pc = (m: number) => Math.round((m - 1) * 100);
    set('justice-exec', exec ? {
      name: 'Executioner', emoji: '👹', color: 0xff3b3b, count: secs(s.execUntil), suffix: 's', priority: 115,
      description: `+${pc(EXEC_DAMAGE[0] + EXEC_DAMAGE[1] * s.execPower)}% damage, +${pc(EXEC_SPEED[0] + EXEC_SPEED[1] * s.execPower)}% speed, `
        + `${-pc(EXEC_COOLDOWN[0] - EXEC_COOLDOWN[1] * s.execPower)}% off cooldowns and ${-pc(EXEC_ARMOR[0] - EXEC_ARMOR[1] * s.execPower)}% less damage taken. `
        + (s.execFed < EXEC_FEED_MAX ? `Q in the air burns evidence for more: ${s.execFed}/${EXEC_FEED_MAX}.` : 'Fed to the full.'),
    } : null);
    set('justice-testament', s.auraUntil > time ? {
      name: 'Testament', emoji: '✨', color: JUS.will, count: s.auraSpears, suffix: '', priority: 117,
      description: `Every step gathers a spear, ${AURA_MAX} at most. They all go when the aura does.`,
    } : null);
    const r = this.rank;
    set('justice-style', this.mastered ? {
      name: `${r.letter} — ${r.name}`, emoji: '🗡️', color: r.color,
      description: `Combo Excelsius. ${Math.round((r.will - 1) * 100)}% faster Willpower, `
        + `${Math.round((r.speed - 1) * 100)}% movement and ${Math.round((1 - r.cooldown) * 100)}% off every cooldown. `
        + `Bleeding ${r.decay} style a second`
        + (this.beyondJustice ? ' — and the jury will convict on anything.' : '.'),
      count: Math.round(this.style.points), suffix: `/${STYLE_PER_RANK}`, priority: 116,
    } : null);
  }

  /** The Coliseum: a wall that works in both directions, for everyone but its airborne owner. */
  private updateColiseums(time: number, delta: number): void {
    for (const c of this.coliseums) {
      const rise = Math.min(1, (time - c.bornAt) / COLISEUM_RISE_MS);
      const fade = c.until - time < COLISEUM_FADE_MS
        ? Math.min(1, (COLISEUM_FADE_MS - (c.until - time)) / COLISEUM_FADE_MS)
        : 0;
      c.ring.update(delta, c.x, c.y, rise, fade);
      if (rise < 0.6) continue;

      for (const [f, wasInside] of c.inside) {
        if (!f || !f.active || f.hp <= 0) continue;
        // Its owner flies over their own walls. Nobody else does.
        const ownerSide = this.side(c.owner);
        if (f === this.fighter(c.owner) && ownerSide.form === 'flight') continue;
        if (f.soulWalking) continue; // Bind's Blackened Eyes walks through.

        const d = Phaser.Math.Distance.Between(c.x, c.y, f.x, f.y);
        const ang = Math.atan2(f.y - c.y, f.x - c.x);
        const pad = 18;
        // Above the Law: your own ring is holding somebody who is not you while you fly over it.
        if (c.owner === 'player' && this.sides.player.form === 'flight'
          && f !== this.api.player && Math.abs(d - COLISEUM_RADIUS) <= pad * 2) {
          this.awardStyle('flight-over-own-wall');
        }
        if (wasInside && d > COLISEUM_RADIUS - pad) {
          f.setPosition(c.x + Math.cos(ang) * (COLISEUM_RADIUS - pad), c.y + Math.sin(ang) * (COLISEUM_RADIUS - pad));
          this.body(f).stop();
        } else if (!wasInside && d < COLISEUM_RADIUS + pad) {
          f.setPosition(c.x + Math.cos(ang) * (COLISEUM_RADIUS + pad), c.y + Math.sin(ang) * (COLISEUM_RADIUS + pad));
          this.body(f).stop();
        }
      }

      // Shots die on the wall. Tracked by which side of the ring they were on last
      // frame, so a fast projectile can't tunnel through between two samples.
      for (const child of this.api.projectiles.getChildren()) {
        const proj = child as Projectile;
        if (!proj.active) continue;
        const inside = Phaser.Math.Distance.Between(c.x, c.y, proj.x, proj.y) <= COLISEUM_RADIUS;
        const prev = c.projSide.get(proj);
        c.projSide.set(proj, inside);
        if (prev === undefined || prev === inside) continue;
        const ang = Math.atan2(proj.y - c.y, proj.x - c.x);
        const hx = c.x + Math.cos(ang) * COLISEUM_RADIUS;
        const hy = c.y + Math.sin(ang) * COLISEUM_RADIUS;
        if (prev && this.bounceSpear(c, proj, ang)) continue;
        this.fx(c.owner).shards(hx, hy, 4, 110, 380);
        this.api.spawnHitFlash(hx, hy, this.col(c.owner)(JUS.marble));
        // Objection: only a shot that was aimed at *you* is worth anything.
        if (c.owner === 'player' && !proj.isFromPlayer) this.awardStyle('coliseum-shot');
        proj.destroy();
      }
    }

    const dead = this.coliseums.filter((c) => time >= c.until);
    for (const c of dead) c.ring.destroy();
    if (dead.length) this.coliseums = this.coliseums.filter((c) => time < c.until);
  }

  /** Gladiator: a spear thrown inside your own ring comes back off the columns. */
  private bounceSpear(c: Coliseum, proj: Projectile, ang: number): boolean {
    const left = this.bounces.get(proj);
    if (left === undefined) return false;
    const v = (proj.body as Phaser.Physics.Arcade.Body).velocity;
    const nx = Math.cos(ang), ny = Math.sin(ang), dot = v.x * nx + v.y * ny;
    // Already turned: this frame's physics step still carried it over the line once more.
    if (dot <= 0) { c.projSide.set(proj, true); return true; }
    if (left <= 0) return false;
    this.bounces.set(proj, left - 1);
    const vx = v.x - 2 * dot * nx, vy = v.y - 2 * dot * ny;
    proj.setPosition(c.x + nx * (COLISEUM_RADIUS - 6), c.y + ny * (COLISEUM_RADIUS - 6));
    c.projSide.set(proj, true);
    v.set(vx, vy);
    proj.setRotation(Math.atan2(vy, vx));
    this.fx(c.owner).shards(proj.x, proj.y, 3, 100, 320);
    return true;
  }

  /** The grappling chain, out to whichever wall it finds. */
  private updateChains(time: number, delta: number): void {
    const dt = delta / 1000;
    const keep: Chain[] = [];
    for (const c of this.chains) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Pierces anything in the way — it does not stop for bodies, only for walls.
      for (const t of this.targetsOf(c.owner)) {
        if (c.hit.has(t)) continue;
        if (Phaser.Math.Distance.Between(c.x, c.y, t.x, t.y) > 26) continue;
        c.hit.add(t);
        t.takeDamage(this.boosted(c.owner, CHAIN_PIERCE_DAMAGE));
        this.api.spawnHitFlash(t.x, t.y, this.col(c.owner)(JUS.gold));
        this.fx(c.owner).shards(t.x, t.y, 5, 120, 360);
        // Strung Together: one throw, two bodies.
        if (c.hit.size >= 2) this.awardStyle('chain-pierce-two', c.owner);
      }

      const edge = this.edgeAt(c.x, c.y);
      if (!edge) { keep.push(c); continue; }

      this.anchors = this.anchors.filter((a) => a.owner !== c.owner);
      this.anchors.push({
        owner: c.owner, edge,
        x: Phaser.Math.Clamp(c.x, this.left, this.right),
        y: Phaser.Math.Clamp(c.y, this.top, this.bottom),
        until: time + CHAIN_HOLD_MS,
      });
      this.fx(c.owner).shards(c.x, c.y, 7, 150, 420);
      this.api.spawnHitFlash(c.x, c.y, this.col(c.owner)(JUS.gold));
      const f = this.fighter(c.owner);
      this.api.showFloatingText(f.x, f.y - 44, '⛓️ HOOKED — press E', '#f0d68a');
    }
    this.chains = keep;
    this.anchors = this.anchors.filter((a) => time < a.until);
  }

  /** Which arena edge a point has reached, or null while it is still in play. */
  private edgeAt(x: number, y: number): Edge | null {
    if (x <= this.left) return 'left';
    if (x >= this.right) return 'right';
    if (y <= this.top) return 'top';
    if (y >= this.bottom) return 'bottom';
    return null;
  }

  private ripWall(anchor: Anchor, owner: Owner): void {
    const f = this.fighter(owner);
    // You cannot rip out a wall that is already lying somewhere else. The chain simply
    // passes through the gap and comes back with nothing.
    if (this.missingEdges[anchor.edge] > this.now) {
      this.api.showFloatingText(f.x, f.y - 44, '⛓️ Nothing there', '#998877');
      this.fx(owner).motes(anchor.x, anchor.y, 5, 20, 460);
      return;
    }

    const samson = this.focus(owner, 'samson');
    const far = OPPOSITE[anchor.edge];
    const paired = samson && this.missingEdges[far] <= this.now;
    const vertical = anchor.edge === 'left' || anchor.edge === 'right';
    for (const edge of paired ? [anchor.edge, far] : [anchor.edge]) {
      this.missingEdges[edge] = this.now + (samson ? SAMSON_MISSING_MS : WALL_MISSING_MS);
      this.walls.push({
        owner,
        edge,
        travelled: 0,
        span: vertical ? this.bottom - this.top : this.right - this.left,
        hit: new Set(),
        paired,
      });
    }

    this.avatar(owner)?.play('dash', Math.atan2(anchor.y - f.y, anchor.x - f.x));
    this.fx(owner).rubble(anchor.x, anchor.y, 18, vertical ? 60 : 120);
    this.api.showFloatingText(f.x, f.y - 44, '⛓️ TEAR IT DOWN', '#c9a13a');
    this.awardStyle('chain-anchor-rip', owner);
  }

  /** The ripped-out wall crossing the arena, and what it does to anyone in the way. */
  private updateWalls(delta: number): void {
    const dt = delta / 1000;
    const keep: FlyingWall[] = [];
    for (const w of this.walls) {
      w.travelled += WALL_SPEED * dt;
      const limit = ((w.edge === 'left' || w.edge === 'right')
        ? this.right - this.left
        : this.bottom - this.top) * (w.paired ? 0.5 : 1);

      const face = this.wallFace(w);
      for (const t of this.targetsOf(w.owner)) {
        if (!this.wallTouches(w, t)) continue;
        // Into the Blaze: the wall is doing the moving and the fire is doing the rest.
        if (this.pillars.some((p) => p.owner === w.owner && Math.abs(t.x - p.x) <= PILLAR_HALF_W + 16)) {
          this.awardStyle('wall-pillar', w.owner);
        }
        // Between a Rock: crushed against the outside of one of your own rings.
        if (this.coliseums.some((c) => c.owner === w.owner
          && Math.abs(Phaser.Math.Distance.Between(c.x, c.y, t.x, t.y) - COLISEUM_RADIUS) <= 26)) {
          this.awardStyle('wall-coliseum', w.owner);
          this.awardStyle('arena-corner', w.owner);
        }
        // Sentenced and Served: still in the chains a verdict put them in.
        const bind = this.sentences.get(t);
        if (bind && bind.by === w.owner && bind.until > this.now) {
          this.awardStyle('bind-then-wall', w.owner);
        }
        // Shoved along in front of it and unable to do anything about it.
        t.setPosition(
          face.nx !== 0 ? face.x + face.nx * (WALL_THICK / 2 + 20) : t.x,
          face.ny !== 0 ? face.y + face.ny * (WALL_THICK / 2 + 20) : t.y,
        );
        this.clampToArena(t);
        this.body(t).setVelocity(face.nx * WALL_SPEED, face.ny * WALL_SPEED);
        this.stun(t, 260);
      }

      // E+ World Maker: a wall you ripped out brings its spikes with it.
      if (this.upgraded(w.owner, 'e')) {
        for (const t of this.targetsOf(w.owner)) {
          if (this.wallTouches(w, t)) this.prick(t, w.owner);
        }
      }

      if (w.travelled < limit) { keep.push(w); continue; }

      // It hits the far side and comes apart.
      const dmg = this.boosted(w.owner, WALL_IMPACT_DAMAGE);
      for (const t of this.targetsOf(w.owner)) {
        t.takeDamage(dmg);
        this.stun(t, WALL_IMPACT_STUN_MS);
        this.api.spawnHitFlash(t.x, t.y, this.col(w.owner)(JUS.stone));
        // Compacted: rode it the whole way, and was still in front of it at the far side.
        if (this.wallTouches(w, t)) this.awardStyle('wall-impact', w.owner);
      }
      const cx = face.nx !== 0 ? face.x : (this.left + this.right) / 2;
      const cy = face.ny !== 0 ? face.y : (this.top + this.bottom) / 2;
      this.fx(w.owner).rubble(cx, cy, 26, w.span * 0.6);
      this.fx(w.owner).flash(cx, cy, 70, 8);
      this.api.showFloatingText(cx, cy - 40, '💥 IMPACT', '#e6e1d2');
    }
    this.walls = keep;
  }

  /** The leading face of a flying wall, plus its inward normal. */
  private wallFace(w: FlyingWall): { x: number; y: number; nx: number; ny: number } {
    switch (w.edge) {
      case 'left':   return { x: this.left + w.travelled, y: 0, nx: 1, ny: 0 };
      case 'right':  return { x: this.right - w.travelled, y: 0, nx: -1, ny: 0 };
      case 'top':    return { x: 0, y: this.top + w.travelled, nx: 0, ny: 1 };
      default:       return { x: 0, y: this.bottom - w.travelled, nx: 0, ny: -1 };
    }
  }

  private wallTouches(w: FlyingWall, f: Fighter): boolean {
    const face = this.wallFace(w);
    if (face.nx !== 0) return Math.abs(f.x - face.x) <= WALL_THICK / 2 + 20;
    return Math.abs(f.y - face.y) <= WALL_THICK / 2 + 20;
  }

  // ── World Maker (E+) ───────────────────────────────────────────────────────

  /**
   * One body onto one set of holy spikes. The 2-second wait is per *body* rather than per
   * wall, so backing into a corner where two edges meet is not worth double.
   */
  private prick(target: Fighter, owner: Owner): void {
    const time = this.now;
    if ((this.spikeReadyAt.get(target) ?? 0) > time) return;
    this.spikeReadyAt.set(target, time + SPIKE_CD_MS);
    target.takeDamage(this.boosted(owner, SPIKE_DAMAGE));
    // Nailed to the World: the spikes took the last of them.
    if (target.hp <= 0) this.awardStyle('spike-kill', owner);
    this.api.spawnHitFlash(target.x, target.y, this.col(owner)(JUS.willPale));
    const fx = this.fx(owner);
    fx.shards(target.x, target.y, 6, 140, 360);
    fx.motes(target.x, target.y, 4, 20, 420);
  }

  /**
   * E+ World Maker: the arena border is a weapon now. Only the sides that are actually still
   * standing bite — a wall that has been torn out and driven across the map left a hole, and a
   * hole has no spikes in it.
   */
  private updateWallSpikes(time: number): void {
    for (const owner of ['player', 'npc'] as Owner[]) {
      if (!this.upgraded(owner, 'e')) continue;
      for (const t of this.targetsOf(owner)) {
        const near = (this.missingEdges.left <= time && t.x - this.left <= SPIKE_REACH)
          || (this.missingEdges.right <= time && this.right - t.x <= SPIKE_REACH)
          || (this.missingEdges.top <= time && t.y - this.top <= SPIKE_REACH)
          || (this.missingEdges.bottom <= time && this.bottom - t.y <= SPIKE_REACH);
        if (near) this.prick(t, owner);
      }
    }
    for (const [f] of [...this.spikeReadyAt]) {
      if (!f.active || f.hp <= 0) this.spikeReadyAt.delete(f);
    }
  }

  private updateSpears(delta: number): void {
    const dt = delta / 1000;
    const keep: ThrownSpear[] = [];
    for (const s of this.spears) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const reached = Phaser.Math.Distance.Between(s.x, s.y, s.tx, s.ty) < 18;
      const struck = this.targetsOf(s.owner).find(
        (t) => Phaser.Math.Distance.Between(s.x, s.y, t.x, t.y) < 24,
      );
      const outside = !!this.edgeAt(s.x, s.y);
      if (!reached && !struck && !outside) { keep.push(s); continue; }

      const fx = this.fx(s.owner);
      const blastR = splashOf(this.fighter(s.owner), SPEAR_BLAST_RADIUS);
      fx.spearBurst(s.x, s.y, blastR, s.lit);
      Sfx.playAt('explosion-small', s.x, { rate: 1.3, volume: 0.7 });
      // Spear of Heaven: two or more inside the burst. Counted before the damage, so a blast
      // that kills one of them still reads as having caught two.
      const caught = this.targetsOf(s.owner)
        .filter((t) => Phaser.Math.Distance.Between(s.x, s.y, t.x, t.y) <= blastR);
      if (caught.length >= 2) this.awardStyle('spear-airburst', s.owner);
      this.api.dealAoeDamageFromOwner(
        s.x, s.y, blastR, this.boosted(s.owner, this.spearDamage(s.owner) * (s.lit ? STRIKE_DAMAGE_MULT : 1)), s.owner,
      );
      if (s.lit) {
        for (const t of caught) this.ignite(t, s.owner);
        const time = this.now;
        this.blazes.push({
          owner: s.owner, bornAt: time, until: time + BLAZE_MS, r: splashOf(this.fighter(s.owner), BLAZE_R),
          x: Phaser.Math.Clamp(s.x, this.left, this.right), y: Phaser.Math.Clamp(s.y, this.top, this.bottom),
        });
      }
    }
    this.spears = keep;
  }

  private updatePillars(time: number, delta: number): void {
    for (const p of this.pillars) {
      p.fx.update(delta, p.x, p.until - time < 500 ? Math.max(0, (p.until - time) / 500) : 1);
      p.tickAccum += delta;
      const ticked = p.tickAccum >= PILLAR_TICK_MS;
      if (ticked) p.tickAccum -= PILLAR_TICK_MS;

      // R+ Indomitable Will: the fire is a wall. Held on whichever side each body was last
      // seen clear of it, so nobody is ever teleported across a pillar they were about to
      // walk into — and the face they are pressed against still burns them, which is the point.
      const solid = this.upgraded(p.owner, 'r');
      const band = PILLAR_HALF_W + 16;
      for (const t of this.targetsOf(p.owner)) {
        const off = t.x - p.x;
        if (Math.abs(off) > band) { p.side.set(t, Math.sign(off) || 1); continue; }
        if (!solid || t.unstoppable || t.soulWalking) continue; // Bind's Blackened Eyes walks through.
        const held = p.side.get(t) ?? (Math.sign(off) || 1);
        t.setPosition(p.x + held * band, t.y);
        this.body(t).setVelocityX(0);
        // Held to the Fire: the clock only runs while they are actually pressed against it.
        if (p.owner === 'player' && this.mastered) {
          this.style.pinnedFor.set(t, (this.style.pinnedFor.get(t) ?? 0) + delta);
        }
      }

      if (!ticked) continue;
      for (const t of this.targetsOf(p.owner)) {
        if (Math.abs(t.x - p.x) > PILLAR_HALF_W + 16) continue;
        if ((this.burns.get(t)?.until ?? 0) > time) this.awardStyle('blaze-pillar', p.owner);
        t.takeDamage(this.boosted(p.owner, PILLAR_DAMAGE_PER_TICK), { dot: true });
        this.api.spawnHitFlash(t.x, t.y, this.col(p.owner)(JUS.flame));
      }
    }
    const dead = this.pillars.filter((p) => time >= p.until);
    for (const p of dead) p.fx.destroy();
    if (dead.length) this.pillars = this.pillars.filter((p) => time < p.until);
  }

  // ── Evidence ───────────────────────────────────────────────────────────────

  private updateEvidence(time: number): void {
    this.locker.sweep();
    for (const owner of ['player', 'npc'] as Owner[]) {
      if (!this.isJustice(owner) || !this.simulates(owner)) continue;
      // The player's side of a swarm is still one accused.
      const accused = owner === 'player' ? this.targetsOf(owner) : [this.api.player];
      for (const t of accused) {
        if (t.hp <= 0) continue;
        for (const item of this.locker.bank(t, owner, time)) this.showEvidence(t, owner, item);
      }
    }
    if (this.isJustice('player') && this.api.isOnline && !this.api.isInvasion) {
      const code = this.locker.encode(this.api.npc);
      if (code !== this.sentDocket) { this.sentDocket = code; this.relay(`jus-ev:${code}`); }
    }
  }

  private showEvidence(t: Fighter, owner: Owner, item: Exhibit): void {
    this.fx(owner).evidence(t.x, t.y, t.y - 60, EVIDENCE_KINDS[item.kind].color);
    Sfx.playAt('ui-page', t.x, { rate: 1.1, volume: 0.8 });
    this.record(owner, 'evidence');
    if (this.locker.items(t).length >= 3) this.awardStyle('evidence-full', owner);
  }

  // ── Court ──────────────────────────────────────────────────────────────────

  /** Both parties held and out of the fight's reach for as long as the court sits. */
  private updateCourt(delta: number): void {
    const c = this.court.case;
    if (c) {
      const caster = this.fighter(c.owner);
      for (const f of [caster, c.victim]) {
        if (!this.guarded.has(f)) { this.guarded.add(f); f.setMenuGuard('justice-court', true); }
        this.body(f).setVelocity(0, 0);
        f.applyDisarm(120);
      }
      c.victim.earthStunnedUntil = Math.max(c.victim.earthStunnedUntil, this.now + 120);
      // Nothing that lands during a trial counts as fresh evidence.
      this.locker.skip(c.victim);
      if (c.owner === 'player') this.court.input(this.api.scene.input.activePointer, Phaser.Input.Keyboard.JustDown(this.api.qKey));
      this.court.update(delta);
    }
    if (!this.court.isOpen() && this.guarded.size) {
      for (const f of this.guarded) f.setMenuGuard('justice-court', false);
      this.guarded.clear();
      this.leftWasDown = true;
    }
  }

  /** Court is in session: everything Justice has running waits for it. */
  private stopClock(delta: number): void {
    for (const s of [this.sides.player, this.sides.npc]) {
      if (s.execUntil > 0) s.execUntil += delta;
      if (s.auraUntil > 0) s.auraUntil += delta;
      if (s.axeUntil > 0) s.axeUntil += delta;
      s.testamentReadyAt += delta;
    }
    for (const b of this.burns.values()) { b.until += delta; b.nextTick += delta; }
    for (const b of this.sentences.values()) { b.until += delta; b.heldUntil += delta; }
    for (const b of [...this.blazes, ...this.coliseums]) { b.until += delta; b.bornAt += delta; }
    for (const p of this.pillars) p.until += delta;
    for (const a of this.anchors) a.until += delta;
    for (const s of this.shots) s.fireAt += delta;
  }

  private updateSentences(time: number): void {
    for (const [f, b] of [...this.sentences]) {
      if (f.active && f.hp > 0 && time < b.until) continue;
      this.sentences.delete(f);
      if (f.active && f.hp > 0) this.fx(b.by).chainBurst(f.x, f.y);
    }
  }

  // ── What all of it does to a body ──────────────────────────────────────────

  private weaknessOf(f: Fighter): Weakness {
    const w = noWeakness();
    this.locker.weaken(f, w);
    const sentence = this.sentences.get(f);
    if (sentence) {
      const d = sentenceDepth(sentence.weight);
      w.damage *= 1 - SENTENCE.damage * d;
      w.speed *= 1 - SENTENCE.speed * d;
      w.cooldown *= 1 + SENTENCE.cooldown * d;
      w.click *= 1 + SENTENCE.click * d;
      w.armor *= 1 + SENTENCE.armor * d;
      w.heal *= 1 - SENTENCE.heal * d;
      w.ult *= 1 - SENTENCE.ult * d;
    }
    if (this.burns.has(f)) w.armor *= BLUE_VULN;
    return w;
  }

  /** Give a body back everything this kit writes to it. */
  private unmark(f: Fighter): void {
    f.justiceIncomingMult = 1;
    f.justiceOutgoingMult = 1;
    f.justiceCooldownMult = 1;
    f.justiceClickCooldownMult = 1;
    f.justiceSlowMult = 1;
    f.justiceHealMult = 1;
    f.justiceUltMult = 1;
  }

  /**
   * Every multiplier Justice owns, recomputed from scratch each frame and written to its own
   * `Fighter` fields, so it composes with whatever other systems hold.
   */
  private updateMults(): void {
    const time = this.now;
    const { player, npc, isInvasion } = this.api;
    const duel = this.api.isOnline && !isInvasion;
    const bodies = new Set<Fighter>([player, npc, ...this.api.enemies].filter((f) => !!f));
    for (const f of this.marked) if (!bodies.has(f)) { this.unmark(f); this.marked.delete(f); }
    const weak = new Map<Fighter, Weakness>();
    for (const f of bodies) weak.set(f, this.weaknessOf(f));

    for (const f of bodies) {
      this.marked.add(f);
      const w = weak.get(f)!;
      let incoming = w.armor;
      let cooldown = w.cooldown;
      for (const owner of ['player', 'npc'] as Owner[]) {
        if (!this.isJustice(owner) || this.fighter(owner) !== f) continue;
        const s = this.side(owner);
        if (this.isExecutioner(owner)) {
          incoming *= EXEC_ARMOR[0] - EXEC_ARMOR[1] * s.execPower;
          cooldown *= EXEC_COOLDOWN[0] - EXEC_COOLDOWN[1] * s.execPower;
        } else if (s.form === 'flight') incoming *= FLIGHT_VULN_MULT;
        if (s.retaliateUntil > time) incoming *= SHEER_ATTACKER_MULT;
        if (owner === 'player' && this.mastered) cooldown *= this.rank.cooldown;
        // A duellist's weakened blows are weakened at this end: most hits do not say who threw them.
        const foe = owner === 'player' ? npc : player;
        if (!isInvasion && foe) incoming *= weak.get(foe)?.damage ?? 1;
      }
      f.justiceIncomingMult = incoming;
      f.justiceOutgoingMult = f === player || f === npc ? 1 : w.damage;
      f.justiceCooldownMult = cooldown;
      f.justiceClickCooldownMult = w.click;
      // Online, the other machine already sends the slow it put on you.
      f.justiceSlowMult = duel && f === player ? 1 : w.speed;
      f.justiceHealMult = w.heal;
      f.justiceUltMult = w.ult;
    }
  }

  // ── The bot's extra hands ──────────────────────────────────────────────────

  /**
   * What a bot does with everything that is not on its five keys: load the spear, reinforce and
   * burn evidence, and Testament. NpcOpponent decides Q itself, off {@link getNpcTrialOdds}.
   */
  private tickBot(time: number): void {
    const f = this.api.npc;
    if (!this.simulates('npc') || !f?.active || f.hp <= 0 || time < this.nextBotAt) return;
    this.nextBotAt = time + 300;
    if (this.isStunned(f) || f.disarmedUntil > Date.now() || Math.random() < this.api.npcSlack) return;
    const s = this.sides.npc;
    const p = this.api.player;
    const dist = Phaser.Math.Distance.Between(f.x, f.y, p.x, p.y);
    const items = this.locker.items(p);

    if (this.isExecutioner('npc') && this.feedExecutioner('npc')) return;
    if (this.api.npcMasteryActive && this.api.npcMasteryBindFor('shift') === TESTAMENT_ID && this.testamentReady('npc')) {
      if (s.form === 'flight') {
        // Its own wall is already carrying them: go through it.
        const riding = this.walls.some((w) => w.owner === 'npc' && this.wallTouches(w, p));
        if ((riding && dist < WAVE_DIST + 60) || (dist < 240 && s.will > 35)) {
          if (this.castTestament('npc', p.x, p.y)) return;
        }
      } else if (s.will > 36 && dist < 460 && this.castTestament('npc', p.x, p.y)) return;
    }
    const plain = items.find((i) => !i.blue);
    if (plain && s.will > 45 && this.reinforce('npc', p, plain)) return;
    if (s.will > 34 && dist < 360) this.chargeStrike('npc');
  }

  /** The bot's own read of its case: the odds of a conviction now, or -1 with nothing to show. */
  getNpcTrialOdds(): number {
    if (!this.isJustice('npc') || this.court.isOpen()) return -1;
    const items = this.locker.items(this.trialTarget('npc'));
    return items.length ? convictionOdds(items, this.wounds('npc')) : -1;
  }
  getNpcEvidence(): number { return this.isJustice('npc') ? this.locker.items(this.api.player).length : 0; }
  isExecutionerActive(owner: Owner): boolean { return this.isExecutioner(owner); }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** Something the other Justice's machine decided. The trailing number only keeps repeats apart. */
  replayNet(id: string, tx: number, ty: number): void {
    if (this.api.isInvasion) return;
    const [kind, a = '', b = '', c = ''] = id.split(':');
    const p = this.api.player;
    switch (kind) {
      case 'jus-wc': this.chargeStrike('npc'); break;
      case 'jus-ev':
        for (const item of this.locker.decode(p, 'npc', a, this.now)) this.showEvidence(p, 'npc', item);
        break;
      case 'jus-ans': this.court.answer([...a].map(Number), b === '1', Number(c) || 0); break;
      case 'jus-dev': this.feedExecutioner('npc', Number(a)); break;
      case 'jus-tst': this.castTestament('npc', tx, ty); break;
      default: break;
    }
  }

  // ── Rig ────────────────────────────────────────────────────────────────────

  private updateAvatars(delta: number, playerIs: boolean, npcIs: boolean): void {
    const { player, npc, scene } = this.api;

    if (playerIs && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = new JusticeAvatar(scene, (c) => this.api.justiceColor('player', c));
      const s = this.sides.player;
      const ax = this.lastAimX || player.x + 1;
      const ay = this.lastAimY || player.y;
      this.playerAvatar.setFacing(Math.atan2(ay - player.y, ax - player.x));
      this.playerAvatar.setFlying(s.form === 'flight');
      this.playerAvatar.setWilling(s.sheerActive);
      this.playerAvatar.setIntensity(s.sheerActive ? 1.35 : 1);
      this.playerAvatar.setMastered(this.api.masteryActive);
      this.playerAvatar.setCharged(s.charged);
      this.playerAvatar.setExecutioner(this.isExecutioner('player'));
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (npcIs && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = new JusticeAvatar(scene, (c) => this.api.justiceColor('npc', c));
      const s = this.sides.npc;
      this.npcAvatar.setFacing(Math.atan2(player.y - npc.y, player.x - npc.x));
      this.npcAvatar.setFlying(s.form === 'flight');
      this.npcAvatar.setWilling(s.sheerActive);
      this.npcAvatar.setIntensity(s.sheerActive ? 1.35 : 1);
      this.npcAvatar.setMastered(this.api.npcMasteryActive);
      this.npcAvatar.setCharged(s.charged);
      this.npcAvatar.setExecutioner(this.isExecutioner('npc'));
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
  }

  // ── Painters ───────────────────────────────────────────────────────────────

  private paintWorld(): void {
    const gg = this.groundGfx;
    const ag = this.airGfx;
    if (!gg || !ag) return;
    gg.clear();
    ag.clear();
    const time = this.now;

    // ── Missing arena walls ──
    // The border is drawn once by ArenaScene, so a hole is painted rather than erased:
    // a strip of void over the edge, with a torn lip at each end.
    for (const edge of ['top', 'bottom', 'left', 'right'] as Edge[]) {
      const until = this.missingEdges[edge];
      if (until <= time) continue;
      const back = Math.min(1, (until - time) / 700);
      const vertical = edge === 'left' || edge === 'right';
      const ex = edge === 'left' ? this.left : edge === 'right' ? this.right : (this.left + this.right) / 2;
      const ey = edge === 'top' ? this.top : edge === 'bottom' ? this.bottom : (this.top + this.bottom) / 2;
      const len = vertical ? this.bottom - this.top : this.right - this.left;
      gg.fillStyle(0x0d0d1a, 1);
      if (vertical) gg.fillRect(ex - 5, this.top - 2, 10, len + 4);
      else gg.fillRect(this.left - 2, ey - 5, len + 4, 10);
      // Torn stubs where the wall used to key in, so it reads as broken, not missing.
      gg.fillStyle(this.pcol(JUS.stoneDark), 0.9 * back);
      for (const s of [-1, 1]) {
        const tx = vertical ? ex : ex + (s * len) / 2;
        const ty = vertical ? ey + (s * len) / 2 : ey;
        gg.fillTriangle(
          tx, ty,
          tx - (vertical ? 6 : s * 16), ty - (vertical ? s * 16 : 6),
          tx + (vertical ? 6 : 0), ty + (vertical ? 0 : 6),
        );
      }
    }

    // ── E+ World Maker: spiked arena border ──
    // Drawn per owner rather than once, so a skin recolours the right side's iron — and only
    // on edges that are still standing, because the spikes go with the wall when it is torn out.
    for (const owner of ['player', 'npc'] as Owner[]) {
      if (!this.upgraded(owner, 'e')) continue;
      const tint = this.col(owner);
      const w = this.right - this.left;
      const h = this.bottom - this.top;
      const mx = (this.left + this.right) / 2;
      const my = (this.top + this.bottom) / 2;
      const rows: [number, number, boolean, number, number, number][] = [
        [this.left, my, true, h, 1, 0],
        [this.right, my, true, h, -1, 0],
        [mx, this.top, false, w, 0, 1],
        [mx, this.bottom, false, w, 0, -1],
      ];
      const edges: Edge[] = ['left', 'right', 'top', 'bottom'];
      rows.forEach(([x, y, vertical, span, nx, ny], i) => {
        if (this.missingEdges[edges[i]] > time) return;
        holySpikes(gg, tint, { x, y, vertical, span, nx, ny, t: this.vizT, alpha: 0.9 });
      });
    }

    // ── Flying walls ──
    for (const w of this.walls) {
      const face = this.wallFace(w);
      const vertical = face.nx !== 0;
      wallSlab(gg, this.col(w.owner), {
        x: vertical ? face.x : (this.left + this.right) / 2,
        y: vertical ? (this.top + this.bottom) / 2 : face.y,
        vertical,
        span: w.span,
        thick: WALL_THICK,
        nx: face.nx, ny: face.ny,
        t: this.vizT,
      });
      // The spikes travel with the slab, on its leading face.
      if (!this.upgraded(w.owner, 'e')) continue;
      holySpikes(gg, this.col(w.owner), {
        x: vertical ? face.x + face.nx * (WALL_THICK / 2) : (this.left + this.right) / 2,
        y: vertical ? (this.top + this.bottom) / 2 : face.y + face.ny * (WALL_THICK / 2),
        vertical,
        span: w.span,
        nx: face.nx, ny: face.ny,
        t: this.vizT,
      });
    }

    // ── Blue fire on the floor ──
    for (const b of this.blazes) {
      const k = Math.min(1, (time - b.bornAt) / 200) * Math.min(1, (b.until - time) / 500);
      blazePuddle(gg, this.col(b.owner), b.x, b.y, b.r, this.vizT, k);
    }

    // ── The convicted, and the burning ──
    for (const [f, b] of this.burns) {
      if (f.active && !f.forceInvisible) blueFlames(ag, this.col(b.by), f.x, f.y, 21, this.vizT, Math.min(1, (b.until - time) / 300));
    }
    for (const [f, b] of this.sentences) {
      if (!f.active || f.forceInvisible) continue;
      convictChains(ag, this.col(b.by), f.x, f.y, 22, this.vizT, Phaser.Math.Clamp((b.heldUntil - time) / 200, 0, 1));
    }

    // ── Live chains, still flying ──
    for (const c of this.chains) {
      const f = this.fighter(c.owner);
      chainRun(ag, this.col(c.owner), f.x, f.y, c.x, c.y, 0.95, 11, 2.4, 6);
      chainHead(ag, this.col(c.owner), c.x, c.y, Math.atan2(c.vy, c.vx));
    }

    // ── Anchored chains, waiting on a recast ──
    for (const a of this.anchors) {
      const f = this.fighter(a.owner);
      const tug = Math.sin(this.vizT * 5) * 3;
      chainRun(ag, this.col(a.owner), f.x, f.y, a.x, a.y, 0.85, 11, 2.2, 10 + tug);
      const tint = this.col(a.owner);
      ag.fillStyle(tint(JUS.gold), 0.9);
      ag.fillCircle(a.x, a.y, 6);
      ag.lineStyle(2, tint(JUS.pale), 0.5 + 0.3 * Math.sin(this.vizT * 8));
      ag.strokeCircle(a.x, a.y, 11 + Math.sin(this.vizT * 8) * 2);
    }

    // ── Thrown spears ──
    for (const s of this.spears) {
      lightStreak(ag, this.col(s.owner), s.x, s.y, s.angle, 84, 9, 1, s.lit);
      spearShape(ag, this.col(s.owner), s.x - Math.cos(s.angle) * 42, s.y - Math.sin(s.angle) * 42, s.angle, 64, 1, 1.25, s.lit ? 1 : 0);
    }
    for (const s of this.stabShots) {
      if (!s.proj.active) continue;
      const a = s.proj.rotation;
      lightStreak(ag, this.col(s.owner), s.proj.x, s.proj.y, a, 58, 6, 0.9, s.lit);
      spearShape(ag, this.col(s.owner), s.proj.x - Math.cos(a) * 26, s.proj.y - Math.sin(a) * 26, a, 46, 1, 1, s.lit ? 1 : 0);
    }

    // ── Testament ──
    for (const owner of ['player', 'npc'] as Owner[]) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f?.active) continue;
      if (s.auraUntil > time) testamentAura(ag, this.col(owner), f.x, f.y, this.vizT, s.auraSpears, (s.auraUntil - time) / AURA_MS);
      if (s.wave) testamentWave(ag, this.col(owner), f.x + Math.cos(s.wave.angle) * 14, f.y + Math.sin(s.wave.angle) * 14, s.wave.angle, WAVE_HALF, this.vizT);
    }
    for (const s of this.shots) if (!s.dead) testamentSpear(ag, this.col(s.owner), s.x, s.y, s.angle, time < s.fireAt ? 20 : 26);
  }

  /** The style meter. Its own pass, after the Willpower bar has cleared the layer they share. */
  private paintMastery(): void {
    const hg = this.hudGfx;
    const time = this.now;
    if (!hg || !this.mastered) {
      this.styleLabel?.setVisible(false);
      this.styleName?.setVisible(false);
      return;
    }
    const s = this.style;
    const r = this.rank;
    const w = 190, h = 11;
    const x = this.api.width - w - 62;
    const y = this.top + 10;
    const heat = Phaser.Math.Clamp((s.heatUntil - time) / STYLE_HEAT_MS, 0, 1);
    styleMeter(hg, this.pcol, x, y, w, h, s.points / STYLE_PER_RANK, r.color, heat, s.points < 18 && s.rank > 0, this.vizT);
    if (!this.styleLabel) {
      this.styleLabel = this.api.scene.add.text(x + w + 27, y + h / 2 + 1, '', {
        fontSize: '26px', fontFamily: FONT_DISPLAY, color: '#ffffff', stroke: '#05070f', strokeThickness: 5,
      }).setOrigin(0.5, 0.5).setDepth(21).setScrollFactor(0);
    }
    if (!this.styleName) {
      this.styleName = this.api.scene.add.text(x + w, y + h + 8, '', {
        fontSize: '10px', fontFamily: FONT_DISPLAY, color: '#8a8f9c', stroke: '#05070f', strokeThickness: 3,
      }).setOrigin(1, 0).setDepth(21).setScrollFactor(0);
    }
    this.styleLabel.setVisible(true).setText(r.letter).setColor(r.text).setScale(1 + heat * 0.18);
    this.styleName.setVisible(true).setText(r.name).setColor(r.text);

    if (this.beyondLabel && s.beyondUntil > 0) {
      this.beyondLabel.setAlpha(Phaser.Math.Clamp((s.beyondUntil - time) / 600, 0, 1));
      this.beyondLabel.setScale(1 + Math.sin(this.vizT * 14) * 0.03);
    }
  }

  /** The Willpower meter — the one number both stances spend. */
  private paintHud(playerIsJustice: boolean): void {
    const g = this.hudGfx;
    if (!g) return;
    g.clear();
    if (!playerIsJustice) {
      this.hudLabel?.setVisible(false);
      return;
    }

    const s = this.sides.player;
    const w = 190, h = 12;
    const x = this.left + 8;
    const y = this.top + 8;
    const ratio = s.will / WILL_MAX;

    // Draining reads red-hot at the bottom of the bar; regen glows.
    const low = ratio < 0.25;
    willMeter(g, this.pcol, x, y, w, h, ratio, this.vizT);

    if (!this.hudLabel) {
      this.hudLabel = this.api.scene.add.text(x - 2, y + h + 8, '', {
        fontSize: '10px',
        fontFamily: FONT_DISPLAY,
        color: '#a8ccff',
        stroke: '#2b2010',
        strokeThickness: 3,
      }).setDepth(21).setScrollFactor(0);
    }
    const p = this.api.player;
    const indomitable = s.sheerActive && this.upgraded('player', 'r');
    const regen = WILL_REGEN_PER_SEC * (s.hurtUntil > this.now ? 1 + WILL_HURT_REGEN_BONUS : 1);
    const sheerDrain = s.sheerActive
      ? this.sheerDrain('player') * (indomitable && p.hp <= INDOMITABLE_FLOOR ? INDOMITABLE_DRAIN_MULT : 1)
      : 0;
    const net = regen - sheerDrain - (s.form === 'flight' && !this.isExecutioner('player') ? this.flightDrain('player') : 0);
    this.hudLabel.setVisible(true);
    this.hudLabel.setText(`WILLPOWER ${Math.round(s.will)}  ${net >= 0 ? '+' : '−'}${Math.abs(net).toFixed(1)}/s`);
    this.hudLabel.setColor(low ? '#ff8899' : '#a8ccff');
  }

  // ── Accessors read by ArenaScene / the NPC ─────────────────────────────────

  /**
   * Everything Justice does to one fighter's movement, as a single factor.
   *
   * ArenaScene *pulls* this while it rebuilds the frame's speed multipliers, because that
   * block runs long before `update()` does — a push from here would be wiped before it was
   * ever read.
   */
  private speedMultFor(f: Fighter, owner: Owner): number {
    let m = f.justiceSlowMult;
    if (this.isJustice(owner) && this.fighter(owner) === f) {
      const s = this.side(owner);
      if (s.sheerActive) m *= SHEER_SPEED_MULT;
      if (s.form === 'flight') m *= FLIGHT_SPEED_MULT;
      // E+ World Maker: your own arena carries you.
      if (this.inOwnColiseum(owner)) m *= WORLD_SPEED_MULT;
      // Combo Excelsius: style is speed.
      if (owner === 'player' && this.mastered) m *= this.rank.speed;
      if (this.isExecutioner(owner)) m *= EXEC_SPEED[0] + EXEC_SPEED[1] * s.execPower;
      // The wave drives the body itself, as a position delta; WASD must not fight it.
      if (s.wave) m = 0;
    }
    // Anything standing in a hostile wall of fire wades.
    for (const p of this.pillars) {
      if (p.owner === owner) continue;
      if (Math.abs(f.x - p.x) <= PILLAR_HALF_W + 16) { m *= PILLAR_SLOW_MULT; break; }
    }
    return m;
  }

  /** Memory's Rebirth: the struck side loses part of what it has built up. Returns a label, or null. */
  rebirthDrain(owner: Owner): string | null {
    const s = this.side(owner);
    const take = Math.ceil(s.will * 0.4);
    if (take <= 0) return null;
    s.will -= take;
    return `−${take} WILL`;
  }

  getPlayerSpeedMult(): number { return this.speedMultFor(this.api.player, 'player'); }
  getNpcSpeedMult(): number { return this.speedMultFor(this.api.npc, 'npc'); }

  /** Which stance a side is in. */
  getForm(owner: Owner): JusticeForm { return this.side(owner).form; }

  getWill(owner: Owner): number { return this.side(owner).will; }

  isSheerWillActive(owner: Owner): boolean { return this.side(owner).sheerActive; }

  /** True while a set piece owns the caster — ArenaScene must not let it move or act. */
  isLocked(owner: Owner): boolean {
    return !!this.side(owner).wave || this.court.case?.owner === owner;
  }

  /** True while this fighter is in the dock. */
  isOnTrial(f: Fighter): boolean { return this.court.case?.victim === f; }

  /** X of the nearest hostile flame pillar to `f`, or null. Drives the NPC's avoidance. */
  getHostilePillarX(f: Fighter): number | null {
    let best: number | null = null;
    let bestD = Infinity;
    for (const p of this.pillars) {
      if (!this.targetsOf(p.owner).includes(f)) continue;
      const d = Math.abs(f.x - p.x);
      if (d < bestD) { bestD = d; best = p.x; }
    }
    return best;
  }

  /** Half-width of a pillar's danger band, including a body's worth of margin. */
  get pillarAvoidHalfWidth(): number { return PILLAR_HALF_W + 34; }

  /** Whether a chain is hooked and waiting on a recast — the NPC's cue to pull. */
  hasAnchor(owner: Owner): boolean { return this.anchors.some((a) => a.owner === owner); }

  /**
   * Ability tray fill. Sheer Will and Flight are toggles, so their cards read "on"
   * rather than counting down a cooldown nobody is waiting for.
   */
  getBarRatio(abilityId: string, time: number): number {
    const s = this.sides.player;
    const p = this.api.player;
    if (abilityId === 'justice-sheer-will' && s.sheerActive) return 1;
    if (abilityId === 'justice-flight' && s.form === 'flight') return 1;
    if (abilityId === 'justice-bind' && this.hasAnchor('player')) return 1;
    if (abilityId === 'justice-seraphim' && this.isExecutioner('player')) {
      return Phaser.Math.Clamp((s.execUntil - time) / (EXEC_MS + s.execFed * EXEC_MS_PER_EXHIBIT), 0, 1);
    }
    if (abilityId === TESTAMENT_ID) return Phaser.Math.Clamp(1 - (s.testamentReadyAt - time) / s.testamentCd, 0, 1);
    return p.getCooldownRatio(abilityId);
  }
}
