import Phaser from 'phaser';
import { splashOf, Fighter, DamageOpts } from '../../entities/Fighter';
import { Ability, CastContext } from '../Ability';
import type { CustomStatus } from './StatusHudKit';
import { Sfx } from '../../audio';
import {
  MEMORY, MemoryAvatar, MemoryColorFn, MemoryFx, flashCone, latchedShard, rebirthLine, saltBall, saltBorder, saltPhantom,
  staticBubble, staticDisc, staticEcho, staticGlitch, staticRect, viewfinder, woundMark,
} from './MemoryVisuals';

type Owner = 'player' | 'npc';

const BOTH: Owner[] = ['player', 'npc'];

const ID = {
  click: 'memory-forget',
  e: 'memory-snatch',
  r: 'memory-rebirth',
  f: 'memory-repression',
  q: 'memory-trauma',
};

// ── Click: the camera flash (id still `memory-forget`) ───────────────────────
/** Stand still this long with the camera up; the flash goes down the cone locked at the press. */
const FLASH_CHARGE_MS = 3000;
interface Lens { name: string; half: number; range: number; dmg: number; stunMs: number }
/** Right click cycles them. The tighter the cone, the harder the flash hits and the longer it stuns. */
export const LENSES: Lens[] = [
  { name: 'Wide', half: Phaser.Math.DegToRad(40), range: 300, dmg: 10, stunMs: 500 },
  { name: 'Standard', half: Phaser.Math.DegToRad(22), range: 400, dmg: 18, stunMs: 1000 },
  { name: 'Zoom', half: Phaser.Math.DegToRad(9), range: 520, dmg: 30, stunMs: 1700 },
];
const DEFAULT_LENS = 1;
/** The static a flash (or a glitch's shot) leaves in its victim: one stack per hit, as Forget's shards did. */
const LATCH_MS = 5000;
const MAX_LATCH = 3;
// One shard: a bot aiming at the Memory it carries a shard from goes wide 40% of the time (ArenaScene.scatterAim).
/** Three shards: how often a bot re-rolls whether it can read its bars, and how often it can't. */
const BLIND_ROLL_MS = 800;
const BLIND_CHANCE = 0.45;

// ── E: Memory Snatch ─────────────────────────────────────────────────────────
const SPIN_MS = 2000;
const SPIN_SPEED_MULT = 0.4;
const SNATCH_MAX = 560;
const SNATCH_MIN = 140;
const SNATCH_W = 22;
const SNATCH_DMG = 20;
const SLICE_DMG = 9;
const SLICE_HALF_ANGLE = Phaser.Math.DegToRad(30);
const SLICE_SWEEP_MS = 240;
const SLICE_W = 14;
/** The main line: each ready ability gives back at most this long, and all of them together at most this. */
const STEAL_PER_ABILITY_MS = 6000;
const STEAL_TOTAL_MS = 12000;
/** A replica's bars live on its own machine: what each ready one counts for. */
const STEAL_GHOST_MS = 2500;
const SLICE_LOCK_MS = 2000;
const SLICE_REFUND_MS = 2000;

// ── R: Practice (the sweep is still called Rebirth inside the kit) ───────────
const SWEEP_RAD_PER_S = Math.PI * 1.5;
const SWEEP_MAX_MS = 3000;
const REBIRTH_W = 40;
/** Practice's beam: the base, and what every strike adds for the rest of the match. */
const REBIRTH_DMG = 24;
const PRACTICE_DMG_PER_USE = 4;
/** Brain Drain (R+): the old Rebirth's seal on their passives, and how long it lasts. */
const SEAL_MS = 8000;

// ── F: Burning Memory (id still `memory-repression`) ─────────────────────────
const RECORD_MS = 5000;
const SAMPLE_MS = 50;
/** The frame dragged out: each side clamped to this, and given up on if never dragged. */
const FRAME_MIN = 70;
const FRAME_MAX = 440;
const FRAME_TIMEOUT_MS = 6000;
/** The purge tiles the frame with circles this far apart (ArenaScene only purges circles). */
const PURGE_CELL = 40;
/** Summons caught on film: static glitches that throw static shots for the length of the playback. */
const MAX_GLITCHES = 8;
const GLITCH_SHOT_MS = 900;
const GLITCH_REACH = 560;
const SHARD_SPEED = 640;
const SHARD_RANGE = 600;
const SHARD_R = 6;
const SHARD_DMG = 6;
const ECHO_R = 20;
const ECHO_BOLT_SPEED = 620;
const ECHO_BOLT_RANGE = 600;
/** The stand-in bolt, for the two clicks whose cast lives wholly in their kit's input (`KIT_DRIVEN_CLICKS`). */
const ECHO_CLICK_DMG = 7;
/** Clicks whose `cast()` is empty — their kit drives them off the held button — so the copy cannot run them. */
const KIT_DRIVEN_CLICKS = new Set(['bash', 'light-lance']);

// ── Q: Trauma ────────────────────────────────────────────────────────────────
const TRAUMA_MS = 5000;
const TRAUMA_SHARE = 0.05;
const WOUND_TICK_MS = 1000;

// ── Shop upgrades ────────────────────────────────────────────────────────────
// Click+: none yet.
// E+ Shutdown: each snatch also steals ultimate charge — a flat bite plus a share of the bank,
// so a fuller bank loses more. The beam takes more than a slice.
const SHUTDOWN_MAIN_FLAT = 14;
const SHUTDOWN_MAIN_SHARE = 0.3;
const SHUTDOWN_SLICE_FLAT = 6;
const SHUTDOWN_SLICE_SHARE = 0.15;
// R+ Brain Drain: Practice's strike seals their passives and drains their snowball (`SEAL_MS`).
// F+ Unforgettable: the copy lasts 8s, walking the recording back once it runs out; a recording
// also copies every static copy on the field; up to 10 at once.
const ECHO_UP_MS = 8000;
const MAX_ECHOES = 10;
/** Given back off Repression's cooldown when an Unforgettable recording ends, so the next one can catch the copy. */
const UNFORGETTABLE_REFUND_MS = 7000;
// Q+ Salt in the Wound: for the length of the window, red static along the walls and phantoms in
// it that throw static balls.
const SALT_PHANTOMS = 5;
const SALT_INSET = 30;
const SALT_BAND = 24;
const SALT_THROW_MS = 1700;
const SALT_SPEED = 950;
const SALT_R = 7;
const SALT_DMG = 12;
const SALT_RANGE = 1300;
const SALT_TRAIL = 7;
const SALT_BUBBLE_MS = 900;
/** What the phantoms used to be, before the static got them. */
const SALT_COLORS = [0xff6a2a, 0x3a8cff, 0x55d66b, 0xffe24a, 0x9b6a3c, 0x8a5cff, 0x7fe0ff, 0xff4fb8];

// Focuses
/** Paparazzi: a quick shutter, and static that makes the next picture hurt. */
const PAPARAZZI_CHARGE_MS = 2000;
const PAPARAZZI_LATCH_MS = 8000;
const PAPARAZZI_DMG_PER_STACK = 5;
const PAPARAZZI_PRACTICE = 2;
/** Drill: Practice strikes along a cross. */
const DRILL_PRACTICE = 6;
const DRILL_FLASH_MULT = 0.7;
/** Final Cut: every copy goes off when its tape ends. */
const CUT_BURST_DMG = 18;
const CUT_BURST_R = 90;
const CUT_FRAME_MAX = 600;
const CUT_SNATCH_DMG = 12;
const CUT_PRACTICE_BASE = 16;

// ── Bot ──────────────────────────────────────────────────────────────────────
const NPC_SNATCH_RANGE = 500;
const NPC_REBIRTH_OFFSET = 90;

// ── Types ────────────────────────────────────────────────────────────────────

interface Rect { x: number; y: number; w: number; h: number }

/** A glitch's static shot: flies, bites for a little and leaves a stack of static. */
interface Shard {
  owner: Owner;
  x: number;
  y: number;
  vx: number;
  vy: number;
  travelled: number;
}

interface Spin {
  start: number;
}

interface Sweep {
  start: number;
  ang: number;
  px: number;
  py: number;
  trail: { x0: number; y0: number; x1: number; y1: number }[];
}

/** Where a recorded body was, and whether it was inside the frame (a copy is only seen when it was). */
interface Sample { t: number; x: number; y: number; on: boolean }

/** One of their casts, made inside the frame: the real ability, run again from the copy. */
interface CastRec { t: number; ability: Ability }

/** One body being filmed: an enemy, the Memory itself, or (Unforgettable) a copy already out. */
interface Track {
  fighter: Fighter | null;
  echo: Echo | null;
  self: boolean;
  color: number;
  samples: Sample[];
  casts: CastRec[];
}

interface Recording {
  start: number;
  rect: Rect;
  tracks: Track[];
  nextSample: number;
  hooks: { f: Fighter; fn: (abilityId: string) => void }[];
}

/** A playback: the frame on the floor while its copies replay. */
interface Screen { owner: Owner; rect: Rect; start: number; until: number }

/** A camera flash winding up — Memory's own, or a copy of Memory's repeating one. */
interface Flash { owner: Owner; echo: Echo | null; start: number; ang: number; lens: number }

/** A copy of Memory repeating a Memory Snatch: the spin, then the beam from where the copy stands. */
interface EchoSpin { owner: Owner; echo: Echo; start: number }

interface Glitch { owner: Owner; x: number; y: number; color: number; until: number; nextShot: number; aim: number; seed: number }

interface Echo {
  start: number;
  color: number;
  samples: Sample[];
  /** Every click it will cast, by time since `start` — Unforgettable's walk back included. */
  casts: CastRec[];
  next: number;
  x: number;
  y: number;
  /** How long the recording runs, and how long the copy stays out. */
  dur: number;
  life: number;
  /** A copy of the Memory itself (drawn in its hat). */
  self: boolean;
  /** Inside the frame at this moment of the recording — out of it, the copy is not on the tape. */
  on: boolean;
}

interface Phantom {
  x: number;
  y: number;
  color: number;
  seed: number;
  nextThrow: number;
  throwAt: number;
  aim: number;
  nextBubble: number;
  bubbleUntil: number;
}

interface Salt {
  start: number;
  until: number;
  phantoms: Phantom[];
}

interface SaltBall {
  owner: Owner;
  x: number;
  y: number;
  vx: number;
  vy: number;
  travelled: number;
  trail: { x: number; y: number }[];
}

interface EchoBolt {
  owner: Owner;
  x: number;
  y: number;
  vx: number;
  vy: number;
  travelled: number;
  color: number;
}

interface Wound {
  owner: Owner;
  dps: number;
  next: number;
  carry: number;
}

interface Side {
  aimX: number;
  aimY: number;
  spin: Spin | null;
  sweep: Sweep | null;
  rec: Recording | null;
  echoes: Echo[];
  /** Salt in the Wound: the phantoms in the walls, while the window is open. */
  salt: Salt | null;
  /** Trauma: when the window shuts (0 = none), and what each enemy has taken in it so far. */
  traumaUntil: number;
  traumaTaken: Map<Fighter, number>;
  traumaLastHp: Map<Fighter, number>;
  /** `damaged` listeners counting each hit into `traumaTaken` while the window is open. */
  traumaHooks: Map<Fighter, (amount: number) => void>;
  wasLeft: boolean;
  /** Practice: strikes made this match — each one adds `PRACTICE_DMG_PER_USE` for good. */
  practice: number;
  /** Bot: where it plants Rebirth's pivot. */
  botPivot: { x: number; y: number } | null;
  /** The camera's lens (index into `LENSES`). */
  lens: number;
  wasRight: boolean;
  /** Burning Memory being framed: F pressed, the click drags the frame out (player only). */
  framing: { start: number; dragging: boolean; x0: number; y0: number; x1: number; y1: number } | null;
  /** The frame just dragged out (or relayed), for the cast to pick up. */
  pendingFrame: Rect | null;
}

function makeSide(): Side {
  return {
    aimX: 0, aimY: 0, spin: null, sweep: null, rec: null, echoes: [], salt: null, traumaUntil: 0,
    traumaTaken: new Map(), traumaLastHp: new Map(), traumaHooks: new Map(), wasLeft: false, practice: 0, botPivot: null,
    lens: DEFAULT_LENS, wasRight: false, framing: null, pendingFrame: null,
  };
}

export interface HudRect { x: number; y: number; w: number; h: number }

// ── Arena API ────────────────────────────────────────────────────────────────

export interface MemoryArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  get scene(): Phaser.Scene;
  get player(): Fighter;
  get npc(): Fighter;
  /** The player's enemies: `[npc]` in a duel, the husks in an Invasion. */
  get enemies(): Fighter[];
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  get elementId(): string;
  get npcElementId(): string;
  get bounds(): Phaser.Geom.Rectangle;
  get isOnline(): boolean;
  /** Invasion: the npc slot is a placeholder or a co-op *ally*, never an enemy. */
  get isInvasion(): boolean;
  /** Mirror an x across the arena — positions online are seen from the other side. */
  get worldW(): number;
  isTargetable(f: Fighter): boolean;
  memoryColor(owner: Owner, base: number): number;
  buildPlayerContext(x: number, y: number): CastContext;
  buildNpcContext(x: number, y: number): CastContext;
  setStatusIndicator(id: string, status: CustomStatus | null): void;
  /** Online: relay something only the owner's sim decides as a pseudo-cast. */
  broadcast(id: string): void;
  /** Rebirth, the victim's half: drain that side's snowball. Returns labels of what went. */
  rebirthDrain(owner: Owner): string[];
  hasUpgrade(owner: Owner, slot: string): boolean;
  /** The local player's HUD: the top health gauge and every ability card, in screen space. */
  hudRects(): { hpGauge: HudRect | null; cards: HudRect[] };
  /** Kill every summon in the circle not owned by `except`; `report` hears where each one was. */
  purgeSummons(x: number, y: number, r: number, except: Owner, report?: (px: number, py: number) => void): number;
}

// ── MemoryKit ────────────────────────────────────────────────────────────────

/**
 * Memory — the gentleman with a face of static.
 *
 * - **Guilt** (passive) — every hit an enemy of Memory takes is +1% on every hit after it. The
 *   kit only keeps `guiltMarked` on the right bodies; `Fighter.takeDamage` does the rest.
 * - **Camera flash** (Click, id `memory-forget`) — stand still 3s with the camera up, then the
 *   flash fills the cone locked at the press: damage and a stun by lens (Right click cycles wide /
 *   standard / zoom). Every camera hit latches a stack of static for 5s, up to three, drawn here on
 *   the *victim's* screen: one hides Memory and its bar, two the victim's own health, three their
 *   cooldown cards. Bots go wide on one (`ArenaScene.scatterAim`) and lose track of their bars on
 *   three (`memoryBlindUntil`).
 * - **Memory Snatch** — a two-second cane spin, then a static beam to the cursor that splits into
 *   two slices sweeping out into a cone. The beam resets their ready abilities and gives Memory the
 *   time they sat idle; the slices lock theirs for 2s and give 2s back.
 * - **Practice** — a wall-to-wall line through the cursor that sweeps round; Click strikes along it.
 *   Every strike adds damage for the rest of the match.
 * - **Burning Memory** (F, id `memory-repression`) — drag a frame; five seconds of everything in
 *   it are recorded. Then the tape plays back: a static copy of every enemy and of the Memory that
 *   was in frame walks its steps and casts each ability again when it did (enemy copies cast their
 *   real abilities at Memory's cursor; Memory's own copy repeats everything but R and F). Summons in
 *   the frame are burnt into static glitches that throw static shots for the playback.
 * - **Trauma** — a five-second window; afterwards each enemy relives 5% of what it took in it,
 *   every second, for the rest of the match. A new window replaces the old wounds.
 *
 * Shop upgrades: **Shutdown** (E+) — the snatch robs their ultimate bank too. **Brain Drain** (R+) —
 * Practice's strike seals their passives and drains their snowball (ArenaScene.memoryRebirthDrain),
 * pulled across into Memory. **Unforgettable** (F+) — 8s copies that walk the recording back, and a
 * recording copies the copies, up to 10. **Salt in the Wound** (Q+) — red static along the walls for
 * the window, with phantoms in it that throw static balls. Click+ is still to come.
 *
 * Online, the owner's sim decides every hit. What lands on the *victim's* own body — the snatched
 * cooldowns and Rebirth's drain — is relayed as `memory-*` pseudo-casts for the victim to apply.
 */
export class MemoryKit {
  private api: MemoryArenaApi;

  private readonly pcol: MemoryColorFn;
  private readonly ncol: MemoryColorFn;
  private readonly pfx: MemoryFx;
  private readonly nfx: MemoryFx;
  private playerAvatar: MemoryAvatar | null = null;
  private npcAvatar: MemoryAvatar | null = null;
  /** Shards in flight, latched shards, the copy, wound marks. */
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** Rebirth's line — over the bodies. */
  private lineGfx: Phaser.GameObjects.Graphics | null = null;
  /** The static over a Memory and its health bar, on the screen of someone carrying a shard. */
  private veilGfx: Phaser.GameObjects.Graphics | null = null;
  /** The static over the local player's own HUD. */
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private vizT = 0;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private shards: Shard[] = [];
  private flashes: Flash[] = [];
  private echoSpins: EchoSpin[] = [];
  private glitches: Glitch[] = [];
  private screens: Screen[] = [];
  /** Bodies this kit stunned, held still until then (scene clock). */
  private stuns = new Map<Fighter, number>();
  private echoBolts: EchoBolt[] = [];
  private saltBalls: SaltBall[] = [];
  /** Which way each latched shard sits on a body, parallel to `Fighter.memoryShards`. */
  private latchAngles = new Map<Fighter, number[]>();
  private wounds = new Map<Fighter, Wound>();
  private marked = new Set<Fighter>();
  private nextBlindRoll = 0;

  constructor(api: MemoryArenaApi) {
    this.api = api;
    this.pcol = (base) => api.memoryColor('player', base);
    this.ncol = (base) => api.memoryColor('npc', base);
    this.pfx = new MemoryFx(api.scene, this.pcol);
    this.nfx = new MemoryFx(api.scene, this.ncol);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): MemoryFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): MemoryColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): MemoryAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }

  private isMemory(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === 'memory' : this.api.npcElementId === 'memory';
  }

  private up(owner: Owner, slot: string): boolean {
    return this.isMemory(owner) && this.api.hasUpgrade(owner, slot);
  }

  private focus(owner: Owner, name: 'paparazzi' | 'drill' | 'final-cut'): boolean {
    return this.api.hasFocus(owner, `memory-${name}`);
  }
  private chargeMs(owner: Owner): number { return this.focus(owner, 'paparazzi') ? PAPARAZZI_CHARGE_MS : FLASH_CHARGE_MS; }
  /** What a flash through this lens does, to a body already carrying `stacks` of static. */
  private flashDmg(owner: Owner, L: Lens, stacks = 0): number {
    return L.dmg * (this.focus(owner, 'drill') ? DRILL_FLASH_MULT : 1)
      + (this.focus(owner, 'paparazzi') ? PAPARAZZI_DMG_PER_STACK * Math.min(MAX_LATCH, stacks) : 0);
  }
  private practiceStep(owner: Owner): number {
    return this.focus(owner, 'paparazzi') ? PAPARAZZI_PRACTICE : this.focus(owner, 'drill') ? DRILL_PRACTICE : PRACTICE_DMG_PER_USE;
  }
  /** Practice's line, wall to wall — and, for Drill, the one that crosses it. */
  private sweepLines(owner: Owner, sw: Sweep): { x0: number; y0: number; x1: number; y1: number }[] {
    const out = [this.chord(sw.px, sw.py, sw.ang)];
    if (this.focus(owner, 'drill')) out.push(this.chord(sw.px, sw.py, sw.ang + Math.PI / 2));
    return out;
  }

  /** Brain Drain: Practice's strike also seals their passives and drains their snowball. */
  private stripsKit(owner: Owner): boolean { return this.up(owner, 'r'); }

  /**
   * Whether this sim decides what this side's attacks do. An online opponent (or a co-op ally in
   * the npc slot of an Invasion) is simulated on its own machine: here it is drawn, nothing more.
   */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private allFighters(): Fighter[] {
    const out: Fighter[] = [];
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (f && !out.includes(f)) out.push(f);
    }
    return out;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private canAct(f: Fighter, slot: 'click' | 'other'): boolean {
    const wall = Date.now();
    if (wall < f.disarmedUntil || wall < f.stunnedUntil || wall < f.chickenUntil) return false;
    if (slot !== 'click' && wall < f.silencedUntil) return false;
    return true;
  }

  private hex(color: number): string { return `#${color.toString(16).padStart(6, '0')}`; }

  private announce(_x: number, _y: number, _text: string, _color: number, _size = 12): void {
    // Battle text pop-ups are disabled — they cluttered every attack.
  }

  private segDist(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
    return Phaser.Math.Distance.Between(ax + dx * u, ay + dy * u, px, py);
  }

  /** The chord a line through (px,py) at `ang` cuts across the arena. */
  private chord(px: number, py: number, ang: number): { x0: number; y0: number; x1: number; y1: number } {
    const b = this.api.bounds;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const reach = (sx: number, sy: number): number => {
      let best = Infinity;
      if (sx > 1e-6) best = Math.min(best, (b.right - px) / sx);
      if (sx < -1e-6) best = Math.min(best, (b.left - px) / sx);
      if (sy > 1e-6) best = Math.min(best, (b.bottom - py) / sy);
      if (sy < -1e-6) best = Math.min(best, (b.top - py) / sy);
      return Number.isFinite(best) ? Math.max(0, best) : 0;
    };
    const f = reach(dx, dy);
    const r = reach(-dx, -dy);
    return { x0: px - dx * r, y0: py - dy * r, x1: px + dx * f, y1: py + dy * f };
  }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Every Memory hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    const f = this.fighter(owner);
    t.takeDamage(Math.round(dmg), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  /** Where this side is aiming: the player's cursor, a bot's target. */
  private aimOf(owner: Owner): { x: number; y: number } {
    const s = this.side(owner);
    if (owner === 'npc') {
      const t = this.nearestTarget('npc');
      if (t) return { x: t.x, y: t.y };
    }
    return { x: s.aimX, y: s.aimY };
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only on whatever is still here.
    for (const owner of BOTH) { this.stopRecording(owner); this.unhookTrauma(owner); }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.shards = [];
    this.flashes = [];
    this.echoSpins = [];
    this.glitches = [];
    this.screens = [];
    this.stuns.clear();
    this.echoBolts = [];
    this.saltBalls = [];
    this.latchAngles.clear();
    this.wounds.clear();
    for (const f of [...this.marked, ...this.allFighters()]) {
      f.guiltMarked = false;
      f.guiltStacks = 0;
      f.memoryShards = [];
      f.memoryShardMirror = 0;
      f.memoryShardMirrorUntil = 0;
      f.passivesSealedUntil = 0;
      f.memoryBlindUntil = 0;
    }
    this.marked.clear();
    this.nextBlindRoll = 0;
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.airGfx, this.lineGfx, this.veilGfx, this.hudGfx]) g?.destroy();
    this.airGfx = this.lineGfx = this.veilGfx = this.hudGfx = null;
    for (const id of ['memory-spin', 'memory-sweep', 'memory-flash', 'memory-frame', 'memory-record', 'memory-replay', 'memory-trauma']) {
      this.api.setStatusIndicator(id, null);
    }
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9);
    if (!this.lineGfx) this.lineGfx = scene.add.graphics().setDepth(9.5);
    // Over the sprite, the rig and the over-head bars (depth 10).
    if (!this.veilGfx) this.veilGfx = scene.add.graphics().setDepth(10.5);
    // Over the tray and the top gauge.
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(26);
  }

  private ensureAvatars(): void {
    const { scene } = this.api;
    if (this.isMemory('player') && !this.playerAvatar) this.playerAvatar = new MemoryAvatar(scene, this.pcol);
    if (!this.isMemory('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isMemory('npc') && !this.npcAvatar) this.npcAvatar = new MemoryAvatar(scene, this.ncol);
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    void time;
    if (this.api.elementId !== 'memory') return;
    const s = this.sides.player;
    s.aimX = mouseX;
    s.aimY = mouseY;
    const p = this.api.player;
    const left = pointer.leftButtonDown();
    const leftJust = left && !s.wasLeft;
    s.wasLeft = left;
    const right = pointer.rightButtonDown();
    const rightJust = right && !s.wasRight;
    s.wasRight = right;
    if (!this.alive(p)) { s.framing = null; return; }

    // Right click: the next lens, whatever else is going on.
    if (rightJust) this.cycleLens('player');

    // Framing Burning Memory owns the mouse: press, drag, let go to take the picture.
    if (s.framing) {
      this.handleFraming(mouseX, mouseY, left, leftJust);
      return;
    }

    // Rebirth's sweep owns the click: the press strikes the line.
    if (s.sweep) {
      s.sweep.px = mouseX;
      s.sweep.py = mouseY;
      if (leftJust && this.canAct(p, 'click')) this.fireRebirth('player');
      return;
    }

    const flashing = this.bodyFlash('player') !== null;
    const busy = !!s.spin || flashing;
    if (left && !busy && this.canAct(p, 'click')) p.castAbility(ID.click, this.api.buildPlayerContext(mouseX, mouseY));
    if (Phaser.Input.Keyboard.JustDown(this.api.eKey) && !busy) p.castAbility(ID.e, this.api.buildPlayerContext(mouseX, mouseY));
    if (Phaser.Input.Keyboard.JustDown(this.api.rKey) && !busy) p.castAbility(ID.r, this.api.buildPlayerContext(mouseX, mouseY));
    if (Phaser.Input.Keyboard.JustDown(this.api.fKey) && p.getCooldownRatio(ID.f) >= 1 && this.canAct(p, 'other')) {
      s.framing = { start: this.now, dragging: false, x0: mouseX, y0: mouseY, x1: mouseX, y1: mouseY };
    }
    if (Phaser.Input.Keyboard.JustDown(this.api.qKey)) p.castAbility(ID.q, this.api.buildPlayerContext(mouseX, mouseY));
  }

  /**
   * Burning Memory's frame. F again (or six seconds idle, or a stun) puts the camera down with
   * nothing spent; a press anchors a corner, the drag pulls the frame out, and letting go takes the
   * picture — that is the cast.
   */
  private handleFraming(mouseX: number, mouseY: number, left: boolean, leftJust: boolean): void {
    const s = this.sides.player;
    const p = this.api.player;
    const fr = s.framing!;
    if (Phaser.Input.Keyboard.JustDown(this.api.fKey) || !this.canAct(p, 'other')
        || (!fr.dragging && this.now - fr.start > FRAME_TIMEOUT_MS)) {
      s.framing = null;
      return;
    }
    if (!fr.dragging) {
      fr.x0 = fr.x1 = mouseX;
      fr.y0 = fr.y1 = mouseY;
      if (leftJust) fr.dragging = true;
      return;
    }
    fr.x1 = mouseX;
    fr.y1 = mouseY;
    if (left) return;
    const rect = this.frameRect(fr.x0, fr.y0, fr.x1, fr.y1);
    s.framing = null;
    s.pendingFrame = rect;
    // Online the frame goes ahead of the cast, so the far side films the same patch.
    this.relay('player', `memory-frame:${Math.round(rect.x)}:${Math.round(rect.y)}:${Math.round(rect.w)}:${Math.round(rect.h)}`);
    if (!p.castAbility(ID.f, this.api.buildPlayerContext(rect.x + rect.w / 2, rect.y + rect.h / 2))) s.pendingFrame = null;
  }

  /** The frame between two dragged corners: at least `FRAME_MIN`, at most `FRAME_MAX` a side, inside the arena. */
  private frameRect(x0: number, y0: number, x1: number, y1: number, owner: Owner = 'player'): Rect {
    const b = this.api.bounds;
    const max = this.focus(owner, 'final-cut') ? CUT_FRAME_MAX : FRAME_MAX;
    const sideOf = (a: number, c: number): [number, number] => {
      let lo = Math.min(a, c);
      let len = Math.abs(c - a);
      if (len < FRAME_MIN) { lo -= (FRAME_MIN - len) / 2; len = FRAME_MIN; }
      // Clamped from the anchor, so the corner pressed first stays put.
      if (len > max) { lo = c < a ? a - max : a; len = max; }
      return [lo, len];
    };
    let [x, w] = sideOf(x0, x1);
    let [y, h] = sideOf(y0, y1);
    w = Math.min(w, b.width);
    h = Math.min(h, b.height);
    x = Phaser.Math.Clamp(x, b.left, b.right - w);
    y = Phaser.Math.Clamp(y, b.top, b.bottom - h);
    return { x, y, w, h };
  }

  private inRect(r: Rect, x: number, y: number, pad = 0): boolean {
    return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  }

  private cycleLens(owner: Owner, to?: number): void {
    const s = this.side(owner);
    s.lens = to ?? (s.lens + 1) % LENSES.length;
    this.avatar(owner)?.setLens(s.lens);
    if (owner === 'player' && this.isMemory('player')) {
      this.relay('player', `memory-lens:${s.lens}`);
      Sfx.playAt('glitch', this.api.player.x, { rate: 2.2, volume: 0.25 });
    }
  }

  /**
   * Online: what only the owner's sim decides. Gameplay was settled on their machine; this keeps
   * our picture of them honest — and the snatch and the drain land on *our* body, which only our
   * sim may rob.
   */
  replayNet(id: string): void {
    const parts = id.split(':');
    const head = parts[0];
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const f = this.api.npc;
    const me = this.api.player;
    this.ensureLayers();
    this.ensureAvatars();
    if (head === 'memory-fire') {
      // Their x is seen from the other side of the arena, and so is an angle.
      const s = this.sides.npc;
      if (!s.sweep) s.sweep = { start: this.now, ang: 0, px: 0, py: 0, trail: [] };
      s.sweep.px = this.api.worldW - n(1);
      s.sweep.py = n(2);
      s.sweep.ang = Math.PI - n(3) / 1000;
      if (this.alive(f)) this.fireRebirth('npc');
    } else if (head === 'memory-click') {
      // Their copy's click: the ability is one of ours, and their x is seen from across the arena.
      const ab = me.element.abilities.find((a) => a.id === parts[1]);
      if (ab && this.alive(f)) {
        this.castEchoClick('npc', ab, this.api.worldW - n(2), n(3), this.api.worldW - n(4), n(5), me.element.color);
      }
    } else if (head === 'memory-snatched') {
      if (!this.alive(me)) return;
      // Shutdown's half lands here too: our bank is ours. Whatever it took goes back to them.
      const took = this.robVictim('npc', me, parts[1] === 'main', parts[2] === '1');
      if (took > 0 && this.api.isOnline) this.api.broadcast(`memory-ultgive:${Math.round(took)}`);
    } else if (head === 'memory-ultgive') {
      // Our snatch robbed their bank on their machine; this is what came out of it.
      if (this.alive(me) && this.alive(f)) this.gainUlt('player', f, n(1), true);
    } else if (head === 'memory-reborn') {
      if (this.alive(me)) this.drain('npc', me, 'player');
    } else if (head === 'memory-salt') {
      this.replaySaltThrow(Math.floor(n(1)), this.api.worldW - n(2), n(3), Math.PI - n(4) / 1000);
    } else if (head === 'memory-lens') {
      this.cycleLens('npc', Phaser.Math.Clamp(Math.floor(n(1)), 0, LENSES.length - 1));
    } else if (head === 'memory-frame') {
      // Their frame, seen from across the arena. The cast may already have opened a guess at it.
      const rect = { x: this.api.worldW - n(1) - n(3), y: n(2), w: n(3), h: n(4) };
      const rec = this.sides.npc.rec;
      if (rec && this.now - rec.start < 1000) rec.rect = rect;
      else this.sides.npc.pendingFrame = rect;
    } else if (head === 'memory-stunned') {
      // Their flash caught us: our body is ours to hold still.
      if (this.alive(me)) this.stun('npc', me, n(1));
    }
  }

  // ── Ability entry points (called from build*Context) ───────────────────────

  /** Click — the camera comes up. The cone is locked now; the flash goes in three seconds. */
  doForget(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.ensureLayers();
    this.ensureAvatars();
    if (this.bodyFlash(owner)) return;
    // A bot picks its lens for the shot it is lining up.
    if (owner === 'npc' && this.simulates('npc')) this.cycleLens('npc', this.botLens());
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.flashes.push({ owner, echo: null, start: this.now, ang, lens: this.side(owner).lens });
    this.fx(owner).shutter(f.x + Math.cos(ang) * 22, f.y + Math.sin(ang) * 22);
  }

  /** E — Memory Snatch. The wind-up; the beam goes when it ends. */
  doSnatch(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.ensureLayers();
    const s = this.side(owner);
    s.aimX = tx;
    s.aimY = ty;
    s.spin = { start: this.now };
    this.avatar(owner)?.setSpin(true);
  }

  /** R — Rebirth. The line appears through the cursor and starts to sweep. */
  doRebirth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.ensureLayers();
    const s = this.side(owner);
    const t = owner === 'npc' ? this.nearestTarget('npc') : null;
    let px = tx;
    let py = ty;
    if (owner === 'npc' && t && this.simulates('npc')) {
      // A bot plants the pivot beside its target and waits for the sweep to cross them.
      const a = Math.random() * Math.PI * 2;
      const p = this.clampToArena(t.x + Math.cos(a) * NPC_REBIRTH_OFFSET, t.y + Math.sin(a) * NPC_REBIRTH_OFFSET, 30);
      px = p.x;
      py = p.y;
    }
    s.botPivot = owner === 'npc' ? { x: px, y: py } : null;
    s.sweep = { start: this.now, ang: Math.random() * Math.PI, px, py, trail: [] };
    this.avatar(owner)?.play('raise', -Math.PI / 2, 380);
  }

  /**
   * F — Burning Memory. The picture is taken: five seconds of everything inside the frame are
   * recorded. The player's frame was dragged out (`pendingFrame`); a bot's is chosen here; a
   * replica's arrives as `memory-frame`, and until it does the cast's aim point stands in.
   */
  doRepression(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.ensureLayers();
    const s = this.side(owner);
    let rect = s.pendingFrame;
    s.pendingFrame = null;
    if (!rect) rect = owner === 'npc' && this.simulates('npc') ? this.botFrame() : this.frameRect(tx - 130, ty - 100, tx + 130, ty + 100);
    this.startRecording(owner, rect);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const ang = Math.atan2(cy - f.y, cx - f.x);
    this.fx(owner).shutter(f.x + Math.cos(ang) * 22, f.y + Math.sin(ang) * 22);
    this.fx(owner).repressMark(cx, cy, true);
    this.avatar(owner)?.play('punch', ang);
  }

  /** Q — Trauma. The window opens. */
  doTrauma(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.ensureLayers();
    const s = this.side(owner);
    this.unhookTrauma(owner);
    s.traumaUntil = this.now + TRAUMA_MS;
    s.traumaTaken.clear();
    s.traumaLastHp.clear();
    this.hookTrauma(owner);
    this.fx(owner).traumaPulse(f.x, f.y);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 520);
    if (this.up(owner, 'q')) this.startSalt(owner);
  }

  // ── The camera flash ───────────────────────────────────────────────────────

  /** This side's own flash winding up, if any (a copy's flashes don't hold the body still). */
  private bodyFlash(owner: Owner): Flash | null {
    return this.flashes.find((fl) => fl.owner === owner && !fl.echo) ?? null;
  }

  /** Where a flash is shot from: the Memory's camera, or the copy repeating it. */
  private flashOrigin(fl: Flash): { x: number; y: number } | null {
    if (fl.echo) {
      if (!this.side(fl.owner).echoes.includes(fl.echo)) return null;
      return { x: fl.echo.x + Math.cos(fl.ang) * 16, y: fl.echo.y + Math.sin(fl.ang) * 16 };
    }
    const f = this.fighter(fl.owner);
    return { x: f.x + Math.cos(fl.ang) * 22, y: f.y - 2 + Math.sin(fl.ang) * 22 };
  }

  private updateFlashes(): void {
    for (const fl of this.flashes.slice()) {
      const drop = (): void => { this.flashes.splice(this.flashes.indexOf(fl), 1); };
      if (!this.isMemory(fl.owner)) { drop(); continue; }
      if (!fl.echo) {
        // Knocked out of the shot: a stun, a disarm or death puts the camera down.
        const f = this.fighter(fl.owner);
        if (!this.alive(f) || !this.canAct(f, 'click')) { drop(); continue; }
      }
      const o = this.flashOrigin(fl);
      if (!o) { drop(); continue; }
      if (this.now - fl.start < this.chargeMs(fl.owner)) continue;
      drop();
      this.fireFlash(fl, o.x, o.y);
    }
  }

  /** The flash: the cone goes white. Everyone in it is hurt, stunned and left with a stack of static. */
  private fireFlash(fl: Flash, ox: number, oy: number): void {
    const owner = fl.owner;
    const L = LENSES[fl.lens] ?? LENSES[DEFAULT_LENS];
    this.fx(owner).cameraFlash(ox, oy, fl.ang, L.half, L.range);
    if (!fl.echo) this.avatar(owner)?.play('punch', fl.ang, 160);
    Sfx.playAt('light-beam', ox, { rate: 1.9, volume: 0.65 });
    const inCone = (t: Fighter): boolean => {
      const r = this.bodyR(t);
      const d = Phaser.Math.Distance.Between(ox, oy, t.x, t.y);
      if (d > L.range + r) return false;
      if (d <= r) return true;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - oy, t.x - ox) - fl.ang));
      return off <= L.half + Math.asin(Math.min(1, r / Math.max(d, 1)));
    };
    // Caught in someone else's flash: our own screen goes white for a moment.
    const me = this.api.player;
    if (owner === 'npc' && !this.api.isInvasion && this.alive(me) && inCone(me)) {
      this.api.scene.cameras.main.flash(180, 255, 255, 255, false);
    }
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!inCone(t)) continue;
      this.fx(owner).flashHit(t.x, t.y);
      this.hit(owner, t, this.flashDmg(owner, L, t.memoryShards.filter((u) => u > Date.now()).length));
      this.stun(owner, t, L.stunMs);
      this.latch(owner, t, Math.atan2(oy - t.y, ox - t.x));
    }
  }

  /**
   * The flash's stun: a cast lock, the generic `stunnedUntil` and a post-movement hold. A replica's
   * body belongs to its own machine, so the stun is sent there (`memory-stunned`).
   */
  private stun(owner: Owner, t: Fighter, ms: number): void {
    if (ms <= 0 || t.unstoppable) return;
    if (t.netGhost) { this.relay(owner, `memory-stunned:${Math.round(ms)}`); return; }
    t.applyDisarm(ms);
    t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + ms);
    if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + ms);
    this.stuns.set(t, Math.max(this.stuns.get(t) ?? 0, this.now + ms));
  }

  private updateStuns(): void {
    for (const [f, until] of [...this.stuns]) {
      if (this.now < until && f.active && !f.unstoppable) {
        (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        continue;
      }
      this.stuns.delete(f);
    }
  }

  // ── Static stacks (the latch) ──────────────────────────────────────────────

  private latch(owner: Owner, t: Fighter, fromAng: number): void {
    const now = Date.now();
    t.memoryShards = t.memoryShards.filter((u) => u > now);
    const held = t.memoryShards.length;
    const angs = held ? (this.latchAngles.get(t) ?? []).slice(-held) : [];
    if (t.memoryShards.length >= MAX_LATCH) {
      t.memoryShards.shift();
      const old = angs.shift() ?? 0;
      const r = this.bodyR(t);
      this.fx(owner).shardBreak(t.x + Math.cos(old) * r, t.y + Math.sin(old) * r);
    }
    t.memoryShards.push(now + (this.focus(owner, 'paparazzi') ? PAPARAZZI_LATCH_MS : LATCH_MS));
    angs.push(fromAng);
    this.latchAngles.set(t, angs);
  }

  private updateShards(dt: number): void {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      const stepX = sh.vx * dt;
      const stepY = sh.vy * dt;
      sh.x += stepX;
      sh.y += stepY;
      sh.travelled += Math.hypot(stepX, stepY);
      const b = this.api.bounds;
      let done = sh.travelled > SHARD_RANGE || !b.contains(sh.x, sh.y);
      if (!done) {
        for (const t of this.targetsOf(sh.owner)) {
          if (Phaser.Math.Distance.Between(sh.x, sh.y, t.x, t.y) > SHARD_R + this.bodyR(t)) continue;
          done = true;
          this.fx(sh.owner).shardHit(sh.x, sh.y);
          if (this.simulates(sh.owner)) {
            this.hit(sh.owner, t, SHARD_DMG);
            this.latch(sh.owner, t, Math.atan2(sh.y - t.y, sh.x - t.x));
          }
          break;
        }
      }
      if (done) this.shards.splice(i, 1);
    }
  }

  /** Expired latches crumble; a bot on three rolls whether it can read its bars this beat. */
  private updateLatches(): void {
    const now = Date.now();
    for (const f of this.allFighters()) {
      if (!f.memoryShards.length) continue;
      const angs = this.latchAngles.get(f) ?? [];
      while (f.memoryShards.length && f.memoryShards[0] <= now) {
        f.memoryShards.shift();
        const a = angs.shift() ?? 0;
        if (this.alive(f)) {
          const r = this.bodyR(f);
          this.fx('player').shardBreak(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
        }
      }
      this.latchAngles.set(f, angs);
    }
    if (this.now >= this.nextBlindRoll) {
      this.nextBlindRoll = this.now + BLIND_ROLL_MS;
      for (const f of this.allFighters()) {
        if (f === this.api.player || f.netGhost) continue;
        if (f.memoryShardCount() >= MAX_LATCH && Math.random() < BLIND_CHANCE) f.memoryBlindUntil = Date.now() + BLIND_ROLL_MS;
      }
    }
  }

  // ── Memory Snatch ──────────────────────────────────────────────────────────

  private updateSpin(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.spin) return;
    if (!this.alive(f) || !this.canAct(f, 'other')) {
      s.spin = null;
      this.avatar(owner)?.setSpin(false);
      return;
    }
    if (this.now - s.spin.start < SPIN_MS) return;
    s.spin = null;
    this.avatar(owner)?.setSpin(false);
    const aim = this.aimOf(owner);
    this.releaseSnatch(owner, aim.x, aim.y);
  }

  /** A copy of Memory repeating a Snatch: it spins where it stands, then the beam goes from there. */
  private updateEchoSpins(): void {
    for (const sp of this.echoSpins.slice()) {
      const alive = this.side(sp.owner).echoes.includes(sp.echo) && this.alive(this.fighter(sp.owner));
      if (alive && this.now - sp.start < SPIN_MS) continue;
      this.echoSpins.splice(this.echoSpins.indexOf(sp), 1);
      if (!alive) continue;
      const aim = this.aimOf(sp.owner);
      this.releaseSnatch(sp.owner, aim.x, aim.y, { x: sp.echo.x, y: sp.echo.y });
    }
  }

  /** The beam and its slices, from the Memory — or from `from`, a copy of it. */
  private releaseSnatch(owner: Owner, tx: number, ty: number, from?: { x: number; y: number }): void {
    const f = this.fighter(owner);
    const o = from ?? { x: f.x, y: f.y };
    const ang = Math.atan2(ty - o.y, tx - o.x);
    const len = Phaser.Math.Clamp(Phaser.Math.Distance.Between(o.x, o.y, tx, ty), SNATCH_MIN, SNATCH_MAX);
    const x0 = o.x + Math.cos(ang) * 16;
    const y0 = o.y + Math.sin(ang) * 16;
    const x1 = o.x + Math.cos(ang) * len;
    const y1 = o.y + Math.sin(ang) * len;
    const fx = this.fx(owner);
    fx.snatchBeam(x0, y0, x1, y1, SNATCH_W);
    fx.snatchSlice(x0, y0, ang, ang - SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
    fx.snatchSlice(x0, y0, ang, ang + SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
    if (!from) this.avatar(owner)?.play('sweep', ang);
    // The cast's own voice played at the wind-up; the release gets one of its own.
    Sfx.playAt('glitch', f.x, { rate: 1.1, volume: 0.8 });
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const r = this.bodyR(t);
      // The main line first: anyone it touches is its, and the slices pass them by.
      if (this.segDist(x0, y0, x1, y1, t.x, t.y) <= SNATCH_W / 2 + r) {
        fx.snatchHit(t.x, t.y, true);
        this.hit(owner, t, this.focus(owner, 'final-cut') ? CUT_SNATCH_DMG : SNATCH_DMG);
        this.snatchCooldowns(owner, t, true);
        continue;
      }
      const d = Phaser.Math.Distance.Between(o.x, o.y, t.x, t.y);
      if (d > len + r) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - o.y, t.x - o.x) - ang));
      const pad = Math.asin(Math.min(1, r / Math.max(d, 1)));
      if (off > SLICE_HALF_ANGLE + pad) continue;
      // The blade reaches them partway through its swing.
      const delay = SLICE_SWEEP_MS * Phaser.Math.Clamp(off / SLICE_HALF_ANGLE, 0, 1);
      this.api.scene.time.delayedCall(delay, () => {
        if (!this.alive(t) || !this.alive(f)) return;
        fx.snatchHit(t.x, t.y, false);
        this.hit(owner, t, SLICE_DMG);
        this.snatchCooldowns(owner, t, false);
      });
    }
  }

  /**
   * The beam's theft. The main line: every ability they have ready goes back on cooldown, and
   * Memory's own cooldowns come down by how long each had sat ready. A slice: their ready
   * abilities are locked 2s, and Memory's come down 2s.
   */
  private snatchCooldowns(owner: Owner, t: Fighter, main: boolean): void {
    const f = this.fighter(owner);
    let gain = 0;
    if (main) {
      for (const a of t.element.abilities) {
        if (a.isUltimate || a.displayKey === 'Q') continue;
        if (t.getCooldownRatio(a.id) < 1) continue;
        gain += Math.min(STEAL_PER_ABILITY_MS, t.netGhost ? STEAL_GHOST_MS : Math.max(500, t.readyForMs(a.id)));
      }
      gain = Math.min(STEAL_TOTAL_MS, gain);
    } else {
      gain = SLICE_REFUND_MS;
    }
    // The victim's half lands on whichever sim owns their body. Shutdown's take comes back with
    // it: here at once, or from their machine as `memory-ultgive`.
    const shutdown = this.up(owner, 'e');
    if (t.netGhost) this.relay(owner, `memory-snatched:${main ? 'main' : 'slice'}:${shutdown ? 1 : 0}`);
    else {
      const took = this.robVictim(owner, t, main, shutdown);
      if (took > 0) this.gainUlt(owner, t, took, false);
    }
    if (gain > 0) {
      f.reduceCooldowns(gain, ID.e);
      this.fx(owner).timeSteal(t.x, t.y, () => ({ x: f.x, y: f.y }), gain / 1000);
      this.announce(f.x, f.y - 52, `-${(gain / 1000).toFixed(1)}s`, MEMORY.staticHi, 12);
    }
  }

  /**
   * The victim's half of the snatch, on the sim that owns their body. With Shutdown it also robs
   * their ultimate bank; returns the points taken.
   */
  private robVictim(thief: Owner, v: Fighter, main: boolean, shutdown: boolean): number {
    let taken = 0;
    for (const a of v.element.abilities) {
      if (a.isUltimate || a.displayKey === 'Q') continue;
      if (v.getCooldownRatio(a.id) < 1) continue;
      if (main) v.restampCooldown(a.id);
      else v.lockAbility(a.id, SLICE_LOCK_MS);
      taken++;
    }
    if (taken > 0) this.announce(v.x, v.y - 48, main ? 'FORGOTTEN' : '+2s', MEMORY.staticMid, main ? 13 : 11);
    if (!shutdown || !v.ultChargeEnabled) return 0;
    const bank = v.ultCharge;
    const take = Math.min(bank, main
      ? SHUTDOWN_MAIN_FLAT + bank * SHUTDOWN_MAIN_SHARE
      : SHUTDOWN_SLICE_FLAT + bank * SHUTDOWN_SLICE_SHARE);
    if (take < 1) return 0;
    v.ultCharge = bank - take;
    const thiefBody = this.fighter(thief);
    this.fx(thief).ultSteal(v.x, v.y, () => ({ x: thiefBody.x, y: thiefBody.y }), take);
    this.announce(v.x, v.y - 64, `-${Math.round(take)} ULT`, MEMORY.redHot, main ? 13 : 11);
    return take;
  }

  /**
   * Shutdown, the thief's half: bank what the snatch took. `motes` when the theft happened on the
   * victim's machine, so the sparks have not been drawn here yet.
   */
  private gainUlt(owner: Owner, from: Fighter, points: number, motes: boolean): void {
    if (!(points > 0)) return;
    const f = this.fighter(owner);
    f.addUltCharge(points);
    if (motes) this.fx(owner).ultSteal(from.x, from.y, () => ({ x: f.x, y: f.y }), points);
    this.api.scene.time.delayedCall(500, () => {
      if (this.alive(f)) this.announce(f.x, f.y - 66, `+${Math.round(points)} ULT`, MEMORY.bandLit, 12);
    });
  }

  // ── Rebirth ────────────────────────────────────────────────────────────────

  private updateSweep(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const sw = s.sweep;
    if (!sw) return;
    if (!this.alive(f)) { s.sweep = null; return; }
    const prev = this.chord(sw.px, sw.py, sw.ang);
    sw.trail.push(prev);
    if (sw.trail.length > 5) sw.trail.shift();
    sw.ang += SWEEP_RAD_PER_S * dt;
    if (owner === 'npc' && this.simulates('npc')) {
      if (s.botPivot) { sw.px = s.botPivot.x; sw.py = s.botPivot.y; }
      // The bot strikes when the line lies across its target.
      const t = this.nearestTarget('npc');
      if (t && this.canAct(f, 'click')) {
        if (this.sweepLines(owner, sw).some((e) => this.segDist(e.x0, e.y0, e.x1, e.y1, t.x, t.y) < this.bodyR(t) * 0.5)) { this.fireRebirth('npc'); return; }
      }
    }
    // Whoever never clicks gets it anyway, where the line has come to rest. A replica's strike
    // arrives as `memory-fire`; if it never does (they died mid-sweep), the line just goes.
    if (this.simulates(owner) && this.now - sw.start >= SWEEP_MAX_MS) this.fireRebirth(owner);
    else if (!this.simulates(owner) && this.now - sw.start >= SWEEP_MAX_MS + 1500) s.sweep = null;
  }

  private fireRebirth(owner: Owner): void {
    const s = this.side(owner);
    const sw = s.sweep;
    if (!sw) return;
    s.sweep = null;
    s.botPivot = null;
    const lines = this.sweepLines(owner, sw);
    for (const e of lines) this.fx(owner).rebirthBeam(e.x0, e.y0, e.x1, e.y1, REBIRTH_W);
    this.api.scene.cameras.main.flash(120, 255, 255, 255, false);
    const f = this.fighter(owner);
    Sfx.playAt('light-beam', f.x, { rate: 0.9, volume: 0.8 });
    // Practice: this strike lands at the old rate, the next one harder. Counted on every sim so a
    // replica's readout matches; only the owner's count ever deals damage.
    const dmg = this.practiceDamage(owner);
    s.practice++;
    if (this.alive(f)) this.announce(f.x, f.y - 52, `PRACTICE +${this.practiceStep(owner)}`, MEMORY.white, 11);
    if (!this.simulates(owner)) return;
    this.relay(owner, `memory-fire:${Math.round(sw.px)}:${Math.round(sw.py)}:${Math.round(Phaser.Math.Angle.Wrap(sw.ang) * 1000)}`);
    for (const t of this.targetsOf(owner)) {
      if (!lines.some((e) => this.segDist(e.x0, e.y0, e.x1, e.y1, t.x, t.y) <= REBIRTH_W / 2 + this.bodyR(t))) continue;
      this.fx(owner).rebirthHit(t.x, t.y);
      this.hit(owner, t, dmg);
      if (!this.stripsKit(owner)) continue;
      t.passivesSealedUntil = Math.max(t.passivesSealedUntil, Date.now() + SEAL_MS);
      if (t.netGhost) {
        // Their snowball is drained on their machine, which names what went; here it only goes.
        this.relay(owner, 'memory-reborn');
        this.fx(owner).brainDrain(t.x, t.y, () => ({ x: f.x, y: f.y }));
      } else if (t === this.api.npc) this.drain(owner, t, 'npc');
      else if (t === this.api.player) this.drain(owner, t, 'player');
      else this.drain(owner, t, null);
    }
  }

  /** Practice's beam damage for this side's next strike. */
  practiceDamage(owner: Owner): number {
    return (this.focus(owner, 'final-cut') ? CUT_PRACTICE_BASE : REBIRTH_DMG) + this.practiceStep(owner) * this.side(owner).practice;
  }

  /**
   * Brain Drain on a body this sim owns (`victim` null for a husk, which has no snowball). What
   * goes is pulled out of them and across into the Memory — the stream, and each label after it.
   */
  private drain(owner: Owner, t: Fighter, victim: Owner | null): void {
    const labels = victim ? this.api.rebirthDrain(victim) : [];
    const f = this.fighter(owner);
    this.announce(t.x, t.y - 50, 'DRAINED', MEMORY.white, 13);
    this.fx(owner).brainDrain(t.x, t.y, () => ({ x: f.x, y: f.y }));
    labels.slice(0, 3).forEach((l, i) => this.api.scene.time.delayedCall(160 * (i + 1), () => {
      if (this.alive(t)) this.suckLabel(owner, t.x, t.y - 34 + i * 12, l);
    }));
  }

  /** One drained thing, as its label, dragged out of the victim and swallowed by the Memory. */
  private suckLabel(owner: Owner, sx: number, sy: number, text: string): void {
    const { scene } = this.api;
    const f = this.fighter(owner);
    const t = scene.add.text(sx, sy, text, {
      fontSize: '11px', fontFamily: 'Arial Black', color: this.hex(MEMORY.staticHi),
      stroke: '#0d0b12', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(18);
    scene.tweens.addCounter({
      from: 0, to: 1, duration: 950, ease: 'Cubic.easeIn',
      onUpdate: (tw) => {
        if (!t.active) return;
        const k = Number(tw.getValue());
        const dx = f.x;
        const dy = f.y - 34;
        t.setPosition(sx + (dx - sx) * k, sy + (dy - sy) * k - Math.sin(k * Math.PI) * 26);
        t.setScale(1 - 0.65 * k);
        t.setAlpha(k < 0.85 ? 1 : (1 - k) / 0.15);
      },
      onComplete: () => t.destroy(),
    });
  }

  // ── Burning Memory ─────────────────────────────────────────────────────────

  /**
   * Start filming `rect`: every enemy, the Memory itself and (Unforgettable) every static copy
   * already out. Each is sampled all the way through; a cast counts only if it was made in frame.
   */
  private startRecording(owner: Owner, rect: Rect): void {
    this.stopRecording(owner);
    const s = this.side(owner);
    const me = this.fighter(owner);
    const rec: Recording = { start: this.now, rect, tracks: [], nextSample: this.now + SAMPLE_MS, hooks: [] };
    const film = (f: Fighter, self: boolean): void => {
      const tr: Track = {
        fighter: f, echo: null, self, color: self ? this.col(owner)(MEMORY.slate) : f.element.color,
        samples: [{ t: 0, x: f.x, y: f.y, on: this.inRect(rect, f.x, f.y) }], casts: [],
      };
      rec.tracks.push(tr);
      const fn = (abilityId: string): void => {
        if (!this.alive(f) || !this.inRect(rec.rect, f.x, f.y)) return;
        // The copy of Memory repeats everything but Practice and Burning Memory itself.
        if (self && (abilityId === ID.r || abilityId === ID.f)) return;
        const ab = f.element.abilities.find((x) => x.id === abilityId);
        if (ab) tr.casts.push({ t: this.now - rec.start, ability: ab });
      };
      f.on('cast', fn);
      rec.hooks.push({ f, fn });
    };
    for (const t of this.targetsOf(owner)) film(t, false);
    film(me, true);
    // Unforgettable: copies on the field are filmed too, and come back as copies of copies.
    if (this.up(owner, 'f')) {
      for (const e of s.echoes) {
        rec.tracks.push({
          fighter: null, echo: e, self: e.self, color: e.color,
          samples: [{ t: 0, x: e.x, y: e.y, on: e.on && this.inRect(rect, e.x, e.y) }], casts: [],
        });
      }
    }
    s.rec = rec;
  }

  private stopRecording(owner: Owner): void {
    const rec = this.sides[owner]?.rec;
    if (!rec) return;
    for (const h of rec.hooks) h.f.off('cast', h.fn);
    this.sides[owner].rec = null;
  }

  private updateRecording(owner: Owner): void {
    const s = this.side(owner);
    const rec = s.rec;
    if (!rec) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { this.stopRecording(owner); return; }
    while (this.now >= rec.nextSample) {
      rec.nextSample += SAMPLE_MS;
      const at = Math.min(RECORD_MS, rec.nextSample - SAMPLE_MS - rec.start);
      for (const tr of rec.tracks) {
        const last = tr.samples[tr.samples.length - 1];
        let x = last.x;
        let y = last.y;
        let live = false;
        if (tr.fighter && this.alive(tr.fighter)) { x = tr.fighter.x; y = tr.fighter.y; live = true; }
        else if (tr.echo && s.echoes.includes(tr.echo)) { x = tr.echo.x; y = tr.echo.y; live = tr.echo.on; }
        tr.samples.push({ t: at, x, y, on: live && this.inRect(rec.rect, x, y) });
      }
    }
    if (this.now - rec.start < RECORD_MS) return;
    // The tape runs out. Everything that was ever in frame comes back as a copy, and plays back
    // where it was filmed; the summons in frame are burnt into static glitches.
    this.stopRecording(owner);
    const unforgettable = this.up(owner, 'f');
    const life = unforgettable ? ECHO_UP_MS : RECORD_MS + 200;
    let any = false;
    for (const tr of rec.tracks) {
      if (!tr.samples.some((p) => p.on)) continue;
      this.addEcho(owner, tr);
      any = true;
    }
    const glitches = this.burnSummons(owner, rec.rect, life);
    if (any || glitches > 0) this.screens.push({ owner, rect: rec.rect, start: this.now, until: this.now + life });
    else this.fx(owner).echoFade(rec.rect.x + rec.rect.w / 2, rec.rect.y + rec.rect.h / 2, MEMORY.staticMid);
    // Unforgettable: most of the wait is given back, so the next recording catches these copies.
    if (unforgettable) f.reduceCooldown(ID.f, UNFORGETTABLE_REFUND_MS);
  }

  /**
   * A new static copy, playing its track back from the top. Plain, once. Unforgettable keeps it out
   * for 8s: when the tape runs out it plays it back the other way, casting again as it goes.
   */
  private addEcho(owner: Owner, tr: Track): void {
    const s = this.side(owner);
    const samples = tr.samples;
    const first = samples[0];
    const dur = samples[samples.length - 1].t;
    const unforgettable = this.up(owner, 'f');
    const life = unforgettable ? ECHO_UP_MS : dur + 200;
    let schedule: CastRec[] = tr.casts.slice();
    if (unforgettable && dur >= 300) {
      schedule = [];
      for (let pass = 0; pass * dur < life; pass++) {
        for (const c of tr.casts) {
          const at = pass % 2 === 0 ? pass * dur + c.t : (pass + 1) * dur - c.t;
          if (at <= life) schedule.push({ t: at, ability: c.ability });
        }
      }
      schedule.sort((a, b) => a.t - b.t);
    }
    s.echoes.push({
      start: this.now, color: tr.color, samples, casts: schedule, next: 0, x: first.x, y: first.y, dur, life,
      self: tr.self, on: first.on,
    });
    if (first.on) this.fx(owner).repressMark(first.x, first.y, false);
    while (s.echoes.length > MAX_ECHOES) {
      const old = s.echoes.shift()!;
      this.fx(owner).echoFade(old.x, old.y, old.color);
    }
  }

  private updateEchoes(owner: Owner): void {
    const s = this.side(owner);
    if (!s.echoes.length) return;
    const memoryAlive = this.alive(this.fighter(owner));
    for (const e of s.echoes.slice()) {
      const el = this.now - e.start;
      if (el > e.life || !memoryAlive) {
        if (e.on && memoryAlive && this.focus(owner, 'final-cut')) this.burstEcho(owner, e);
        else if (e.on) this.fx(owner).echoFade(e.x, e.y, e.color);
        s.echoes.splice(s.echoes.indexOf(e), 1);
        continue;
      }
      // Where they were at this moment of the recording — played back the other way once it runs out.
      const phase = e.dur > 0 ? el % (2 * e.dur) : 0;
      const r = Math.min(e.dur, phase <= e.dur ? phase : 2 * e.dur - phase);
      let i = 0;
      while (i < e.samples.length - 1 && e.samples[i + 1].t <= r) i++;
      const a = e.samples[i];
      const b = e.samples[Math.min(i + 1, e.samples.length - 1)];
      const k = b.t > a.t ? Phaser.Math.Clamp((r - a.t) / (b.t - a.t), 0, 1) : 0;
      const p = this.clampToArena(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 20);
      const wasOn = e.on;
      e.x = p.x;
      e.y = p.y;
      e.on = a.on;
      // Walking into or out of the picture: it tears in or out of the static.
      if (wasOn !== e.on) this.fx(owner).echoFade(e.x, e.y, e.color);
      while (e.next < e.casts.length && e.casts[e.next].t <= el) {
        this.echoCast(owner, e, e.casts[e.next]);
        e.next++;
      }
    }
  }

  /** Final Cut: a copy still in the picture when its tape ends takes whoever is near it along. */
  private burstEcho(owner: Owner, e: Echo): void {
    const r = splashOf(this.fighter(owner), CUT_BURST_R);
    this.fx(owner).echoBurst(e.x, e.y, r, this.col(owner)(MEMORY.staticHi));
    Sfx.playAt('explosion-small', e.x, { rate: 1.3, volume: 0.5 });
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Phaser.Math.Distance.Between(e.x, e.y, t.x, t.y) <= r + this.bodyR(t)) this.hit(owner, t, CUT_BURST_DMG, { aoe: true });
    }
  }

  /**
   * One cast off the tape. A copy of an enemy casts their real ability again at Memory's cursor
   * (online: the owner's sim casts it and relays `memory-click`). A copy of a Memory repeats the
   * Memory's own move from where it stands — on every sim, since only the owner's deals damage.
   */
  private echoCast(owner: Owner, e: Echo, c: CastRec): void {
    // Unforgettable: a recording running now copies this cast into the copy of this copy.
    const rec = this.side(owner).rec;
    if (rec && e.on && this.inRect(rec.rect, e.x, e.y)) {
      rec.tracks.find((tr) => tr.echo === e)?.casts.push({ t: this.now - rec.start, ability: c.ability });
    }
    if (c.ability.id.startsWith('memory-')) { this.memoryEchoCast(owner, e, c.ability.id); return; }
    if (owner === 'npc' && this.api.isOnline) return;
    const aim = this.aimOf(owner);
    this.castEchoClick(owner, c.ability, e.x, e.y, aim.x, aim.y, e.color);
    this.relay(owner, `memory-click:${c.ability.id}:${Math.round(e.x)}:${Math.round(e.y)}:${Math.round(aim.x)}:${Math.round(aim.y)}`);
  }

  /** A copy of a Memory, doing what the Memory did: the flash, the Snatch, Trauma. */
  private memoryEchoCast(owner: Owner, e: Echo, abilityId: string): void {
    if (!this.alive(this.fighter(owner))) return;
    const aim = this.aimOf(owner);
    if (abilityId === ID.click) {
      const ang = Math.atan2(aim.y - e.y, aim.x - e.x);
      this.flashes.push({ owner, echo: e, start: this.now, ang, lens: this.side(owner).lens });
      this.fx(owner).shutter(e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16);
    } else if (abilityId === ID.e) {
      this.echoSpins.push({ owner, echo: e, start: this.now });
    } else if (abilityId === ID.q) {
      this.fx(owner).traumaPulse(e.x, e.y);
      this.doTrauma(owner);
    }
  }

  /**
   * The summons in frame when the tape runs out are burnt: each one is purged, and a static glitch
   * stands where it was for the playback, throwing static shots. Returns how many.
   */
  private burnSummons(owner: Owner, rect: Rect, life: number): number {
    // An Invasion's npc slot is a co-op ally: its summons are friends, and husks build none.
    if (this.api.isInvasion) return 0;
    const spots: { x: number; y: number }[] = [];
    const cols = Math.max(1, Math.ceil(rect.w / PURGE_CELL));
    const rows = Math.max(1, Math.ceil(rect.h / PURGE_CELL));
    const cw = rect.w / cols;
    const ch = rect.h / rows;
    const r = Math.hypot(cw, ch) / 2;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const cx = rect.x + cw * (i + 0.5);
        const cy = rect.y + ch * (j + 0.5);
        let heard = 0;
        const n = this.api.purgeSummons(cx, cy, r, owner, (px, py) => {
          heard++;
          spots.push({ x: Phaser.Math.Clamp(px, rect.x, rect.x + rect.w), y: Phaser.Math.Clamp(py, rect.y, rect.y + rect.h) });
        });
        // A kit that purges without saying where: the glitch stands in the middle of the cell.
        for (let k = heard; k < n; k++) spots.push({ x: cx, y: cy });
      }
    }
    const n = Math.min(MAX_GLITCHES, spots.length);
    for (let i = 0; i < n; i++) {
      const p = spots[i];
      const color = SALT_COLORS[i % SALT_COLORS.length];
      this.glitches.push({
        owner, x: p.x, y: p.y, color, until: this.now + life, nextShot: this.now + 300 + i * 140, aim: 0, seed: i * 2.3 + Math.random(),
      });
      this.fx(owner).echoBurst(p.x, p.y, 26, color);
    }
    return n;
  }

  private updateGlitches(): void {
    for (const gl of this.glitches.slice()) {
      if (this.now >= gl.until || !this.alive(this.fighter(gl.owner))) {
        this.fx(gl.owner).echoFade(gl.x, gl.y, gl.color);
        this.glitches.splice(this.glitches.indexOf(gl), 1);
        continue;
      }
      let best: Fighter | null = null;
      let bestD = GLITCH_REACH;
      for (const t of this.targetsOf(gl.owner)) {
        const d = Phaser.Math.Distance.Between(gl.x, gl.y, t.x, t.y);
        if (d < bestD) { bestD = d; best = t; }
      }
      if (!best) continue;
      gl.aim = Math.atan2(best.y - gl.y, best.x - gl.x);
      if (this.now < gl.nextShot) continue;
      gl.nextShot = this.now + GLITCH_SHOT_MS;
      // Every sim throws its own (only the owner's bite); the shots fly at what each one sees.
      const x = gl.x + Math.cos(gl.aim) * 12;
      const y = gl.y + Math.sin(gl.aim) * 12;
      this.shards.push({ owner: gl.owner, x, y, vx: Math.cos(gl.aim) * SHARD_SPEED, vy: Math.sin(gl.aim) * SHARD_SPEED, travelled: 0 });
      this.fx(gl.owner).echoBolt(x, y, gl.aim, gl.color);
      Sfx.playAt('glitch', x, { rate: 1.7, volume: 0.3 });
    }
    this.screens = this.screens.filter((sc) => this.now < sc.until);
  }

  private castEchoClick(owner: Owner, ab: Ability, x: number, y: number, ax: number, ay: number, color: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (KIT_DRIVEN_CLICKS.has(ab.id)) {
      const ang = Math.atan2(ay - y, ax - x);
      this.fx(owner).echoBolt(x, y, ang, color);
      this.echoBolts.push({
        owner, x, y, vx: Math.cos(ang) * ECHO_BOLT_SPEED, vy: Math.sin(ang) * ECHO_BOLT_SPEED, travelled: 0, color,
      });
      return;
    }
    // Memory's body steps into the copy for the length of the cast, so whatever the click
    // spawns at its caster spawns at the copy; anything the click does to its caster's
    // position — a lunge, a velocity, a glide — is undone when it steps back.
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    const ox = f.x;
    const oy = f.y;
    const vx = body?.velocity.x ?? 0;
    const vy = body?.velocity.y ?? 0;
    const tweens = this.api.scene.tweens;
    const before = new Set(tweens.getTweensOf(f));
    f.x = x;
    f.y = y;
    try {
      ab.cast(owner === 'player' ? this.api.buildPlayerContext(ax, ay) : this.api.buildNpcContext(ax, ay));
    } catch (err) {
      console.warn(`Repression: ${ab.id} could not be copied`, err);
    } finally {
      for (const tw of tweens.getTweensOf(f)) if (!before.has(tw)) tw.remove();
      f.x = ox;
      f.y = oy;
      body?.velocity.set(vx, vy);
    }
  }

  private updateEchoBolts(dt: number): void {
    for (let i = this.echoBolts.length - 1; i >= 0; i--) {
      const b = this.echoBolts[i];
      const sx = b.vx * dt;
      const sy = b.vy * dt;
      b.x += sx;
      b.y += sy;
      b.travelled += Math.hypot(sx, sy);
      let done = b.travelled > ECHO_BOLT_RANGE || !this.api.bounds.contains(b.x, b.y);
      if (!done) {
        for (const t of this.targetsOf(b.owner)) {
          if (Phaser.Math.Distance.Between(b.x, b.y, t.x, t.y) > 7 + this.bodyR(t)) continue;
          done = true;
          this.fx(b.owner).echoBurst(b.x, b.y, 18, b.color);
          if (this.simulates(b.owner)) this.hit(b.owner, t, ECHO_CLICK_DMG);
          break;
        }
      }
      if (done) this.echoBolts.splice(i, 1);
    }
  }

  // ── Trauma ─────────────────────────────────────────────────────────────────

  /**
   * Count every hit each target takes in the window, whatever caused it. A body's own `damaged`
   * event carries the hit as dealt — which is what counts on a practice dummy, whose health never
   * actually falls. A replica never fires it (its health arrives over the wire), so its hp drops
   * are counted instead, in `updateTrauma`. Husks that appear mid-window are picked up there too.
   */
  private hookTrauma(owner: Owner): void {
    const s = this.side(owner);
    for (const t of this.targetsOf(owner)) {
      if (t.netGhost) { if (!s.traumaLastHp.has(t)) s.traumaLastHp.set(t, t.hp); continue; }
      if (s.traumaHooks.has(t)) continue;
      const hook = (amount: number): void => {
        if (amount > 0) s.traumaTaken.set(t, (s.traumaTaken.get(t) ?? 0) + amount);
      };
      t.on('damaged', hook);
      s.traumaHooks.set(t, hook);
    }
  }

  private unhookTrauma(owner: Owner): void {
    const s = this.sides[owner];
    if (!s) return;
    for (const [t, hook] of s.traumaHooks) t.off('damaged', hook);
    s.traumaHooks.clear();
  }

  private updateTrauma(owner: Owner): void {
    const s = this.side(owner);
    if (s.traumaUntil <= 0) return;
    this.hookTrauma(owner);
    for (const [t, last] of s.traumaLastHp) {
      if (t.hp < last) s.traumaTaken.set(t, (s.traumaTaken.get(t) ?? 0) + (last - t.hp));
      s.traumaLastHp.set(t, t.hp);
    }
    if (this.now < s.traumaUntil) return;
    s.traumaUntil = 0;
    this.unhookTrauma(owner);
    // The new wounds replace this Memory's old ones.
    for (const [t, w] of [...this.wounds]) if (w.owner === owner) this.wounds.delete(t);
    for (const [t, taken] of s.traumaTaken) {
      if (taken <= 0 || !this.alive(t)) continue;
      const dps = taken * TRAUMA_SHARE;
      this.wounds.set(t, { owner, dps, next: this.now + WOUND_TICK_MS, carry: 0 });
      this.fx(owner).traumaSeal(t.x, t.y);
      this.announce(t.x, t.y - 50, `TRAUMA  ${dps.toFixed(1)}/s`, MEMORY.redHot, 14);
    }
    s.traumaTaken.clear();
    s.traumaLastHp.clear();
  }

  private updateWounds(): void {
    for (const [t, w] of [...this.wounds]) {
      if (!t.active) { this.wounds.delete(t); continue; }
      if (t.hp <= 0 || this.now < w.next) continue;
      w.next += WOUND_TICK_MS;
      this.fx(w.owner).traumaTick(t.x, t.y);
      if (!this.simulates(w.owner)) continue;
      w.carry += w.dps;
      const dmg = Math.floor(w.carry);
      if (dmg < 1) continue;
      w.carry -= dmg;
      this.hit(w.owner, t, dmg, { dot: true });
      // Small numbers, every second, forever: the kit labels each one so the wound reads.
      const dealt = Math.round(t.lastIncomingDamage) || dmg;
      this.announce(t.x + 18, t.y - 30, `-${dealt}`, MEMORY.redHot, 13);
    }
  }

  // ── Salt in the Wound (Q+) ─────────────────────────────────────────────────

  /** A point `u` (0–1) of the way round the arena, just inside the walls. */
  private perimeterPoint(u: number): { x: number; y: number } {
    const b = this.api.bounds;
    const x0 = b.left + SALT_INSET;
    const y0 = b.top + SALT_INSET;
    const w = b.width - SALT_INSET * 2;
    const h = b.height - SALT_INSET * 2;
    let d = (((u % 1) + 1) % 1) * 2 * (w + h);
    if (d < w) return { x: x0 + d, y: y0 };
    d -= w;
    if (d < h) return { x: x0 + w, y: y0 + d };
    d -= h;
    if (d < w) return { x: x0 + w - d, y: y0 + h };
    d -= w;
    return { x: x0, y: y0 + h - d };
  }

  private startSalt(owner: Owner): void {
    const s = this.side(owner);
    const off = Math.random();
    const colors = Phaser.Utils.Array.Shuffle(SALT_COLORS.slice());
    const phantoms: Phantom[] = [];
    for (let i = 0; i < SALT_PHANTOMS; i++) {
      const p = this.perimeterPoint(off + i / SALT_PHANTOMS + (Math.random() - 0.5) * 0.06);
      phantoms.push({
        x: p.x, y: p.y, color: colors[i % colors.length], seed: i * 1.7 + Math.random(),
        nextThrow: this.now + 450 + i * 240, throwAt: -1e9, aim: 0,
        nextBubble: this.now + 150 + i * 330, bubbleUntil: 0,
      });
      this.fx(owner).phantomRise(p.x, p.y);
    }
    s.salt = { start: this.now, until: this.now + TRAUMA_MS, phantoms };
  }

  private updateSalt(owner: Owner): void {
    const s = this.side(owner);
    const salt = s.salt;
    if (!salt) return;
    if (this.now >= salt.until || !this.alive(this.fighter(owner))) {
      for (const ph of salt.phantoms) this.fx(owner).phantomFade(ph.x, ph.y, ph.color);
      s.salt = null;
      return;
    }
    for (let i = 0; i < salt.phantoms.length; i++) {
      const ph = salt.phantoms[i];
      const t = this.nearestTarget(owner);
      if (t) ph.aim = Math.atan2(t.y - ph.y, t.x - ph.x);
      // The insults: a bubble of red static, every so often.
      if (this.now >= ph.nextBubble) {
        ph.bubbleUntil = this.now + SALT_BUBBLE_MS;
        ph.nextBubble = this.now + SALT_BUBBLE_MS + 500 + Math.random() * 900;
      }
      if (!this.simulates(owner) || !t || this.now < ph.nextThrow) continue;
      ph.nextThrow = this.now + SALT_THROW_MS;
      // Thrown where they are going, not where they are.
      const body = t.body as Phaser.Physics.Arcade.Body | null;
      const lead = (Phaser.Math.Distance.Between(ph.x, ph.y, t.x, t.y) / SALT_SPEED) * 0.7;
      const ang = Math.atan2(t.y + (body?.velocity.y ?? 0) * lead - ph.y, t.x + (body?.velocity.x ?? 0) * lead - ph.x);
      this.throwSalt(owner, ph, ang);
      this.relay(owner, `memory-salt:${i}:${Math.round(ph.x)}:${Math.round(ph.y)}:${Math.round(Phaser.Math.Angle.Wrap(ang) * 1000)}`);
    }
  }

  private throwSalt(owner: Owner, ph: Phantom, ang: number): void {
    ph.throwAt = this.now;
    ph.aim = ang;
    const x = ph.x + Math.cos(ang) * 22;
    const y = ph.y + Math.sin(ang) * 22;
    this.saltBalls.push({ owner, x, y, vx: Math.cos(ang) * SALT_SPEED, vy: Math.sin(ang) * SALT_SPEED, travelled: 0, trail: [] });
    Sfx.playAt('glitch', x, { rate: 1.5, volume: 0.45 });
  }

  /** Online: a replica's phantom threw. Their phantoms stand where ours do not, so it moves to its throw. */
  private replaySaltThrow(i: number, x: number, y: number, ang: number): void {
    const salt = this.sides.npc.salt;
    const ph = salt?.phantoms[i];
    if (!ph) return;
    ph.x = x;
    ph.y = y;
    this.throwSalt('npc', ph, ang);
  }

  private updateSaltBalls(dt: number): void {
    for (let i = this.saltBalls.length - 1; i >= 0; i--) {
      const b = this.saltBalls[i];
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > SALT_TRAIL) b.trail.shift();
      const sx = b.vx * dt;
      const sy = b.vy * dt;
      b.x += sx;
      b.y += sy;
      b.travelled += Math.hypot(sx, sy);
      let done = b.travelled > SALT_RANGE || !this.api.bounds.contains(b.x, b.y);
      if (!done) {
        for (const t of this.targetsOf(b.owner)) {
          if (Phaser.Math.Distance.Between(b.x, b.y, t.x, t.y) > SALT_R + this.bodyR(t)) continue;
          done = true;
          this.fx(b.owner).saltBurst(b.x, b.y);
          if (this.simulates(b.owner)) this.hit(b.owner, t, SALT_DMG);
          break;
        }
      }
      if (done) this.saltBalls.splice(i, 1);
    }
  }

  // ── Guilt ──────────────────────────────────────────────────────────────────

  /** Keep `guiltMarked` on exactly the bodies a Memory is fighting. */
  private updateGuilt(): void {
    const want = new Set<Fighter>();
    if (this.isMemory('player')) for (const t of this.api.enemies) if (t) want.add(t);
    if (this.isMemory('npc') && !this.api.isInvasion && this.api.player) want.add(this.api.player);
    for (const f of this.marked) if (!want.has(f)) f.guiltMarked = false;
    for (const f of want) f.guiltMarked = true;
    this.marked = want;
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    void time;
    const playerIs = this.isMemory('player');
    const npcIs = this.isMemory('npc');
    const anyState = this.shards.length || this.echoBolts.length || this.saltBalls.length || this.wounds.size || this.playerAvatar
      || this.flashes.length || this.glitches.length || this.stuns.size || this.api.player?.memoryShardCount() > 0;
    if (!playerIs && !npcIs && !anyState) {
      if (this.marked.size) this.updateGuilt();
      return;
    }
    this.ensureLayers();
    this.ensureAvatars();
    const dt = delta / 1000;
    this.vizT += dt;

    this.updateGuilt();
    for (const owner of BOTH) {
      if (!this.isMemory(owner)) {
        if (this.side(owner).rec) this.stopRecording(owner);
        this.side(owner).framing = null;
        continue;
      }
      this.updateSpin(owner);
      this.updateSweep(owner, dt);
      this.updateRecording(owner);
      this.updateEchoes(owner);
      this.updateTrauma(owner);
      this.updateSalt(owner);
    }
    this.updateFlashes();
    this.updateEchoSpins();
    this.updateGlitches();
    this.updateStuns();
    this.updateShards(dt);
    this.updateEchoBolts(dt);
    this.updateSaltBalls(dt);
    this.updateLatches();
    this.updateWounds();
    this.paint();
    this.paintStatic();
    this.updateAvatars(delta);
    this.pushStatuses(playerIs);
  }

  // ── Paint ──────────────────────────────────────────────────────────────────

  private paint(): void {
    const air = this.airGfx!;
    const line = this.lineGfx!;
    air.clear();
    line.clear();
    const t = this.vizT;
    for (const owner of BOTH) {
      const salt = this.isMemory(owner) ? this.side(owner).salt : null;
      if (salt) this.paintSalt(air, owner, salt, t);
    }
    for (const b of this.saltBalls) saltBall(air, this.col(b.owner), b.x, b.y, b.trail, SALT_R, t);
    // The playbacks under everything else: the frame on the floor with the tape running in it.
    for (const sc of this.screens) {
      const k = Phaser.Math.Clamp((this.now - sc.start) / Math.max(1, sc.until - sc.start), 0, 1);
      const fade = Phaser.Math.Clamp((sc.until - this.now) / 250, 0, 1);
      viewfinder(air, this.col(sc.owner), sc.rect.x, sc.rect.y, sc.rect.w, sc.rect.h, 'play', k, t, 0.9 * fade);
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.rec) {
        const k = (this.now - s.rec.start) / RECORD_MS;
        viewfinder(air, this.col(owner), s.rec.rect.x, s.rec.rect.y, s.rec.rect.w, s.rec.rect.h, 'rec', k, t, 0.95);
      }
    }
    // The local player dragging a frame out.
    const fr = this.sides.player.framing;
    if (fr) {
      if (fr.dragging) {
        const r = this.frameRect(fr.x0, fr.y0, fr.x1, fr.y1);
        viewfinder(line, this.pcol, r.x, r.y, r.w, r.h, 'frame', 0, t, 0.95);
      } else {
        viewfinder(line, this.pcol, fr.x0 - 34, fr.y0 - 26, 68, 52, 'frame', 0, t, 0.5 + 0.3 * Math.sin(t * 6));
      }
    }
    for (const gl of this.glitches) {
      const a = Phaser.Math.Clamp((gl.until - this.now) / 300, 0, 1);
      staticGlitch(air, this.col(gl.owner), gl.x, gl.y, gl.color, gl.aim, t, a, gl.seed);
    }
    for (const sh of this.shards) {
      air.fillStyle(this.col(sh.owner)(MEMORY.white), 0.35);
      air.fillCircle(sh.x, sh.y, SHARD_R + 3);
      staticDisc(air, this.col(sh.owner), sh.x, sh.y, SHARD_R, t, 1, 2, 77);
    }
    // Shots being lined up: the cone the flash will fill.
    for (const fl of this.flashes) {
      const o = this.flashOrigin(fl);
      if (!o) continue;
      const L = LENSES[fl.lens] ?? LENSES[DEFAULT_LENS];
      const k = Phaser.Math.Clamp((this.now - fl.start) / this.chargeMs(fl.owner), 0, 1);
      flashCone(line, this.col(fl.owner), o.x, o.y, fl.ang, L.half, L.range, k, fl.echo ? 0.6 : 0.9);
    }
    for (const b of this.echoBolts) {
      air.fillStyle(b.color, 0.45);
      air.fillCircle(b.x, b.y, 8);
      staticDisc(air, this.col(b.owner), b.x, b.y, 5, t, 0.9, 2, 3);
    }
    // Shards latched into bodies, legs and all.
    const now = Date.now();
    for (const f of this.allFighters()) {
      if (!this.alive(f)) continue;
      const n = f.memoryShardCount();
      if (n <= 0) continue;
      const own = f.memoryShards.filter((u) => u > now).length;
      const angs = own === n ? (this.latchAngles.get(f) ?? []) : [];
      const r = this.bodyR(f);
      for (let i = 0; i < n; i++) {
        const a = angs[i] ?? (-2.4 + i * 2);
        latchedShard(air, this.pcol, f.x, f.y, r, a, t + i, f.alpha);
      }
    }
    for (const [f, w] of this.wounds) if (this.alive(f)) woundMark(air, this.col(w.owner), f.x + 20, f.y - 30, t, f.alpha);
    for (const owner of BOTH) {
      if (!this.isMemory(owner)) continue;
      const s = this.side(owner);
      if (s.sweep) {
        const [e, cross] = this.sweepLines(owner, s.sweep);
        rebirthLine(line, this.col(owner), s.sweep.px, s.sweep.py, e, s.sweep.trail, t, 1);
        if (cross) rebirthLine(line, this.col(owner), s.sweep.px, s.sweep.py, cross, [], t, 1);
      }
      const aim = this.aimOf(owner);
      for (const e of s.echoes) {
        if (!e.on) continue;
        staticEcho(air, this.col(owner), e.x, e.y, ECHO_R, e.color, Math.atan2(aim.y - e.y, aim.x - e.x), t, 0.92, e.self);
      }
    }
  }

  /** The walls in red static, the phantoms standing in it, and what they have to say. */
  private paintSalt(g: Phaser.GameObjects.Graphics, owner: Owner, salt: Salt, t: number): void {
    const tint = this.col(owner);
    const b = this.api.bounds;
    const fadeIn = Phaser.Math.Clamp((this.now - salt.start) / 300, 0, 1);
    const fadeOut = Phaser.Math.Clamp((salt.until - this.now) / 300, 0, 1);
    const a = Math.min(fadeIn, fadeOut);
    saltBorder(g, tint, b.left, b.top, b.width, b.height, SALT_BAND, t, a * 0.85);
    for (const ph of salt.phantoms) {
      const throwK = (this.now - ph.throwAt) / 420;
      saltPhantom(g, tint, ph.x, ph.y, ph.color, ph.aim, t, a, throwK >= 0 && throwK < 1 ? throwK : 0, ph.seed);
      if (this.now < ph.bubbleUntil) {
        // The bubble sits on the arena side of the phantom, so it never hangs off the wall.
        const inX = Phaser.Math.Clamp(b.centerX - ph.x, -1, 1);
        const inY = Phaser.Math.Clamp(b.centerY - ph.y, -1, 1);
        const bx = Phaser.Math.Clamp(ph.x + Math.sign(inX) * 44, b.left + 40, b.right - 40);
        const by = Phaser.Math.Clamp(ph.y + Math.sign(inY) * 36 - (Math.abs(inY) < 0.5 ? 34 : 0), b.top + 22, b.bottom - 22);
        const pop = Phaser.Math.Clamp((ph.bubbleUntil - this.now) / 120, 0, 1) * Phaser.Math.Clamp((SALT_BUBBLE_MS - (ph.bubbleUntil - this.now)) / 120, 0, 1);
        staticBubble(g, tint, bx, by, 62 * (0.6 + 0.4 * pop), 24 * (0.6 + 0.4 * pop), ph.x, ph.y, t, a * pop, ph.seed * 5);
      }
    }
  }

  /**
   * The static a shard puts on its victim's screen — drawn only for the local player, since only
   * the local player has a screen here. One: the Memory and its bar. Two: our own health. Three:
   * our cooldown cards.
   */
  private paintStatic(): void {
    const veil = this.veilGfx!;
    const hud = this.hudGfx!;
    veil.clear();
    hud.clear();
    const me = this.api.player;
    if (!this.alive(me)) return;
    const n = me.memoryShardCount();
    if (n <= 0) return;
    const t = this.vizT;
    const tint = this.ncol;
    if (this.isMemory('npc') && !this.api.isInvasion) {
      const m = this.api.npc;
      if (this.alive(m) && m.alpha > 0.05) {
        staticDisc(veil, tint, m.x, m.y - 4, 34, t, 0.9, 4, 21);
        staticRect(veil, tint, m.x - 28, m.y - 46, 56, 14, t, 0.95, 3, 22);
      }
    }
    if (n >= 2) {
      staticRect(veil, tint, me.x - 28, me.y - 41, 56, 11, t, 0.95, 3, 23);
      const g = this.api.hudRects().hpGauge;
      if (g) staticRect(hud, tint, g.x - 2, g.y - 2, g.w + 4, g.h + 4, t, 0.96, 4, 24);
    }
    if (n >= 3) {
      this.api.hudRects().cards.forEach((c, i) => staticRect(hud, tint, c.x, c.y, c.w, c.h, t, 0.93, 5, 30 + i));
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const aim = this.aimOf(owner);
      av.setFacing(Math.atan2(aim.y - f.y, aim.x - f.x));
      av.setSpin(!!s.spin);
      if (s.traumaUntil > 0) av.setAura('red', 1 - Phaser.Math.Clamp((s.traumaUntil - this.now) / TRAUMA_MS, 0, 1));
      else if (s.rec) av.setAura('grey');
      else av.setAura(null);
      const fl = this.bodyFlash(owner);
      av.setLens(s.lens);
      av.setShot(fl ? fl.ang : null, fl ? Phaser.Math.Clamp((this.now - fl.start) / this.chargeMs(fl.owner), 0, 1) : 0);
      if (fl) av.setFacing(fl.ang);
      if (s.spin) av.setHold('charge', Math.atan2(aim.y - f.y, aim.x - f.x));
      else if (s.sweep) av.setHold('reach', Math.atan2(s.sweep.py - f.y, s.sweep.px - f.x));
      else if (fl) av.setHold('gun', fl.ang);
      else av.setHold(null);
      av.setMastered(false);
      av.update(delta, f.x, f.y, f.alpha);
    }
  }

  private pushStatuses(playerIs: boolean): void {
    const s = this.sides.player;
    const set = this.api.setStatusIndicator.bind(this.api);
    set('memory-spin', playerIs && s.spin ? {
      name: 'Memory Snatch', emoji: '🎩', color: MEMORY.staticHi, priority: 150,
      description: 'Spinning the cane. The beam goes at your cursor when the spin ends.',
      until: s.spin.start + SPIN_MS,
    } : null);
    set('memory-sweep', playerIs && s.sweep ? {
      name: 'Practice', emoji: '⚪', color: MEMORY.white, priority: 151,
      description: `Click to strike the line (${this.practiceDamage('player')} damage). It strikes on its own when time runs out.`,
      until: s.sweep.start + SWEEP_MAX_MS,
    } : null);
    const fl = this.bodyFlash('player');
    const lens = LENSES[s.lens] ?? LENSES[DEFAULT_LENS];
    set('memory-flash', playerIs && fl ? {
      name: `Flash — ${lens.name} lens`, emoji: '📷', color: MEMORY.white, priority: 150,
      description: `Hold still. The flash fills the cone: ${Math.round(this.flashDmg('player', lens))} damage and a ${(lens.stunMs / 1000).toFixed(1)}s stun.`,
      until: fl.start + this.chargeMs('player'),
    } : null);
    set('memory-frame', playerIs && s.framing ? {
      name: 'Burning Memory', emoji: '🎞️', color: MEMORY.grey, priority: 153,
      description: s.framing.dragging ? 'Let go to take the picture.' : 'Click and drag over the area to film. F to put the camera down.',
    } : null);
    set('memory-record', playerIs && s.rec ? {
      name: 'Burning Memory', emoji: '📼', color: MEMORY.grey, priority: 152,
      description: 'Recording everything in the frame. Then it all plays back as static copies.',
      until: s.rec.start + RECORD_MS,
    } : null);
    set('memory-replay', playerIs && s.echoes.length ? {
      name: 'Playback', emoji: '📼', color: MEMORY.grey, priority: 152,
      description: s.echoes.length > 1
        ? `${s.echoes.length} static copies are replaying the tape — enemies' casts go at your cursor.`
        : 'A static copy is replaying the tape.',
      count: s.echoes.length > 1 ? s.echoes.length : undefined,
      until: Math.max(...s.echoes.map((e) => e.start + e.life)),
    } : null);
    set('memory-trauma', playerIs && s.traumaUntil > 0 ? {
      name: 'Trauma', emoji: '🩸', color: MEMORY.red, priority: 149,
      description: `Everything enemies take now, they will take 5% of every second for the rest of the match. Banked so far: ${Math.round(this.traumaBanked('player'))} damage.`,
      count: Math.round(this.traumaBanked('player')),
      until: s.traumaUntil,
    } : null);
  }

  /** Damage taken by every enemy so far in this side's open Trauma window. */
  private traumaBanked(owner: Owner): number {
    let sum = 0;
    for (const v of this.side(owner).traumaTaken.values()) sum += v;
    return sum;
  }

  // ── Arena readers ──────────────────────────────────────────────────────────

  /** Slowed through the Snatch wind-up. */
  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    if (!this.isMemory(owner)) return 1;
    // Standing still for the photo.
    if (this.bodyFlash(owner)) return 0;
    return this.side(owner).spin ? SPIN_SPEED_MULT : 1;
  }

  /** The ability cards: E fills with the spin, R lit while the line sweeps, Q counts the window. */
  getBarRatio(abilityId: string): number {
    const p = this.api.player;
    const s = this.sides.player;
    const fl = this.bodyFlash('player');
    if (abilityId === ID.click && fl) return Phaser.Math.Clamp((this.now - fl.start) / this.chargeMs('player'), 0, 1);
    if (abilityId === ID.e && s.spin) return Phaser.Math.Clamp((this.now - s.spin.start) / SPIN_MS, 0, 1);
    if (abilityId === ID.r && s.sweep) return 1;
    if (abilityId === ID.f && s.rec) return Phaser.Math.Clamp((this.now - s.rec.start) / RECORD_MS, 0, 1);
    if (abilityId === ID.q && s.traumaUntil > 0) return 1 - Phaser.Math.Clamp((s.traumaUntil - this.now) / TRAUMA_MS, 0, 1);
    return p.getCooldownRatio(abilityId);
  }

  // ── Readers for the bot (side-effect-free) ─────────────────────────────────

  /** Spinning the cane, sweeping the line or holding still for a photo — the kit has the bot's hands. */
  npcMemoryBusy(): boolean {
    const s = this.sides.npc;
    return !!s.spin || !!s.sweep || this.bodyFlash('npc') !== null;
  }

  /**
   * The lens for the shot: a target that will still be stunned when the flash goes (the last
   * flash's stun, a slice-lock stumble) gets the zoom; otherwise the widest lens that reaches.
   */
  private botLens(): number {
    const f = this.api.npc;
    const t = this.nearestTarget('npc');
    if (!t) return DEFAULT_LENS;
    const d = Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y);
    const heldFor = Math.max(t.stunnedUntil - Date.now(), (this.stuns.get(t) ?? 0) - this.now);
    if (heldFor > this.chargeMs('npc') * 0.85 && d < LENSES[2].range * 0.9) return 2;
    for (let i = 0; i < LENSES.length; i++) if (d < LENSES[i].range * 0.8) return i;
    return LENSES.length - 1;
  }

  /** The flash has a shot: the target is in reach of some lens, and the bot is not already lining one up. */
  npcMemoryFlashShot(): boolean {
    const f = this.api.npc;
    const t = this.nearestTarget('npc');
    if (!t || !this.alive(f) || this.bodyFlash('npc')) return false;
    return Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) < LENSES[LENSES.length - 1].range * 0.85;
  }

  /**
   * Burning Memory's frame for a bot: close, both of them — so its own copy repeats its casts and
   * theirs replays at it; far, the target and the ground around it (summons included).
   */
  private botFrame(): Rect {
    const f = this.api.npc;
    const t = this.nearestTarget('npc');
    if (!t) return this.frameRect(f.x - 120, f.y - 100, f.x + 120, f.y + 100);
    if (Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) < 380) {
      const pad = 70;
      return this.frameRect(Math.min(f.x, t.x) - pad, Math.min(f.y, t.y) - pad, Math.max(f.x, t.x) + pad, Math.max(f.y, t.y) + pad, 'npc');
    }
    return this.frameRect(t.x - 150, t.y - 120, t.x + 150, t.y + 120);
  }

  /**
   * Snatch is worth the wind-up: the target is in reach and has two or more abilities sitting
   * ready (that is what the beam steals), or is held still (stunned, slowed by a shard-blind
   * stumble) so the two seconds cannot be walked out of.
   */
  npcMemorySnatchShot(): boolean {
    const f = this.api.npc;
    const t = this.nearestTarget('npc');
    if (!t || !this.alive(f)) return false;
    if (Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) > NPC_SNATCH_RANGE) return false;
    const ready = t.element.abilities.filter((a) => a.displayKey !== 'Q' && !a.isUltimate && t.getCooldownRatio(a.id) >= 1).length;
    return ready >= 2 || Date.now() < t.stunnedUntil;
  }

  /** Practice is worth it: there is someone to strike (and, while it strips kits, their passives are live). */
  npcMemoryRebirthWorth(): boolean {
    const t = this.nearestTarget('npc');
    return !!t && (!this.stripsKit('npc') || !t.passivesSealed());
  }

  /**
   * Burning Memory is worth filming: the target is close and fighting, so its copy will have casts
   * to replay and the bot's own will too (the frame takes both) — or, with Unforgettable, copies
   * on the field still have time to walk.
   */
  npcMemoryRepressReady(): boolean {
    const f = this.api.npc;
    const t = this.nearestTarget('npc');
    if (!t || !this.alive(f)) return false;
    // Unforgettable: copies on the field are copied too — record while they still have time to walk.
    const s = this.sides.npc;
    if (this.up('npc', 'f') && s.echoes.some((e) => e.life - (this.now - e.start) > 2500)) return true;
    return Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) < 420;
  }

  /**
   * Trauma's window should cover a burst: the Snatch beam is about to go, the copy is replaying
   * (every echo is wound the target will relive), or Guilt has stacked high enough that any
   * three seconds hurt.
   */
  npcMemoryTraumaReady(): boolean {
    const s = this.sides.npc;
    const t = this.nearestTarget('npc');
    if (!t || s.traumaUntil > 0) return false;
    if (s.spin && this.now - s.spin.start > SPIN_MS - 900) return true;
    if (s.echoes.reduce((n, e) => n + e.casts.length - e.next, 0) >= 2) return true;
    if (s.rec && this.now - s.rec.start > RECORD_MS - 1200 && s.rec.tracks.reduce((n, tr) => n + tr.casts.length, 0) >= 2) return true;
    return t.guiltStacks >= 40;
  }

  /** In the Trauma window: spend everything. */
  npcMemoryInTrauma(): boolean { return this.sides.npc.traumaUntil > 0; }
}
