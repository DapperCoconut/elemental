import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  SpaceAvatar, SpaceColorFn, CutGeom,
  cutPolygon, drawBlitzTrail, drawBlock, drawCluster, drawCut, drawCutPreview,
  drawDagger, drawEruption, drawStun, drawSwapFlash, drawTether,
} from './SpaceVisuals';
import { drawCurse, drawRedAir, drawRicochet, drawRush, drawThrownDagger } from './SpaceUpgradeVisuals';
import { SpaceWorld, LITTER_HALF, STABILITY_MAX, type Box } from './SpaceWorld';
import { drainDebuffs } from '../../combat/StatusEffects';
import { BaseAvatar } from './ElementVisuals';

type Body = Phaser.Physics.Arcade.Body;
const BOTH: Owner[] = ['player', 'npc'];

export const SPACE_ELEMENT_ID = 'space';
export const SPACE_ID = {
  slice: 'space-slice',
  constrict: 'space-constrict',
  swap: 'space-swap',
  blitz: 'space-blitz',
  reform: 'space-reform',
};
export const SPACE_PATHS_ID = 'space-paths';

// ── Spatial Slice (Click) ─────────────────────────────────────────────────────
/** Five daggers, each stabbed in front of the last; red by the hand, near-white at the end. */
const SLICE_DMG = [9, 7, 5, 3.5, 2.5];
const SLICE_FIRST = 30;
const SLICE_STEP = 30;
const SLICE_LEN = 30;
const SLICE_GAP_MS = 45;
const SLICE_PAD = 9;
const DAGGER_MS = 260;

// ── Constrict (E) ─────────────────────────────────────────────────────────────
const CUT_MS = 5000;
const CUT_DMG = 16;
/** The caster always keeps at least this much floor between them and their own cut. */
const CUT_CASTER_GAP = 50;
/** At most this share of the arena can be cut off. */
const CUT_MAX_FRAC = 0.6;
/** A drag shorter than this is a tap: the cut runs through the cursor, square to the aim. */
const CUT_MIN_DRAG = 30;

// ── Spatial Swap (R) ──────────────────────────────────────────────────────────
const SWAP_RANGE = 360;
const CLUSTER_MS = 12000;
const CLUSTER_REACH = 250;
const PULL_START = 40;      // px/s the moment they are in reach
const PULL_GROW = 120;      // px/s added per second they stay
const PULL_MAX = 340;
const CLUSTER_TOUCH = 14;   // + body radius
const CLUSTER_STUN_MS = 500;
const CLUSTER_REST_MS = 5000;
const BLOCK_COUNT = 4;
const BLOCK_SIZE = 36;
const BLOCK_MS = 5000;
const BLOCK_FLING = 62;
const SWAP_FLASH_MS = 380;

// ── Blitz (F) ─────────────────────────────────────────────────────────────────
const BLITZ_SPEED = 900;
const BLITZ_MS = 620;
const BLITZ_R = 150;
/** The eruption hits this hard off a wall struck at once, falling to BLITZ_DMG_MIN at the dash's end. */
const BLITZ_DMG_MAX = 70;
const BLITZ_DMG_MIN = 18;
const ERUPT_MS = 520;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** Dance of the Daggers: a fresh burst off every surface, at most this many in one stab. */
const DANCE_BOUNCES = 2;
const DANCE_MULT = 0.8;
/** World Eater. */
const EATER_CUT_MULT = 2;
/** Two cuts together always leave this much of the arena. */
const EATER_LEAVE = 0.28;
const EDGE_RUSH_MS = 1000;
const EDGE_RUSH = 1.4;
/** Cubical Curse: how much bigger the body gets, and the cube it is for walls and blitzes. */
const CURSE_MS = 5000;
const CURSE_MS_TESSERACT = 7000;
const CURSE_HITBOX = 1.5;
const CURSE_HALF = 31;
/** Kugel Blitz: each dash off the last is worth this much of it. */
const KUGEL_DECAY = 0.55;
const KUGEL_MAX = 8;

// ── Mastery ───────────────────────────────────────────────────────────────────
/** Inside one cut, and where two meet: speed, damage, how much faster cooldowns and ills run. */
const DEPTHS = [
  { speed: 1, dmg: 1, cdr: 0, drain: 0 },
  { speed: EDGE_RUSH, dmg: 1.1, cdr: 0.6, drain: 1 },
  { speed: 1.8, dmg: 1.4, cdr: 1.5, drain: 2.5 },
];
const PATHS_R = 210;
const PATHS_CD_MS = 13000;
const PATHS_STEP_MS = 70;
const PATHS_MAX = 16;
const PATHS_DMG = 8;
const PATHS_SPEED = 950;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Rebound: Blitz comes off a wall and goes again (with Kugel Blitz, those first two are not worth any less). */
const REBOUND_BOUNCES = 2;
const REBOUND_DMG_MAX = 40;
const REBOUND_DMG_MIN = 10;
/** Tesseract: a wider, quicker cluster, and squares that burst when they go. */
const TESSERACT_REACH = 330;
const TESSERACT_REST_MS = 2500;
const TESSERACT_BLOCKS = 6;
const TESSERACT_FLING = 95;
const TESSERACT_BURST_R = 85;
const TESSERACT_BURST_DMG = 9;
const TESSERACT_SLICE_MULT = 0.75;
/** Vise: the seam closes in, and grinds whoever it is pressed against. */
const VISE_MS = 7000;
const VISE_CREEP = 20;       // px/s
const VISE_GRIND_MS = 500;
const VISE_GRIND_DMG = 6;
const VISE_BLITZ_MAX = 45;

interface Pt { x: number; y: number }
interface Slice { x: number; y: number; ang: number; born: number; struck: number; bounces: number; mult: number; /** The dagger it ends on: the rest of the line went off a surface. */ last: number }
interface Knife { x: number; y: number; vx: number; vy: number; until: number; struck: Set<Fighter> }
interface Paths { home: Pt; stops: Pt[]; done: number; next: number }
interface Cut extends CutGeom { born: number; until: number; seed: number; nextGrind: number }
interface Cluster { x: number; y: number; born: number; until: number; restUntil: number; seed: number; dwell: Map<Fighter, number> }
interface Block {
  x: number; y: number; rot: number; born: number; until: number; red: boolean;
  /**
   * Bodies this block lets walk out of it: anyone it appeared on, or who got wedged into it (against
   * a wall, a seam or another block). A block only stops bodies coming *in*, so nobody is ever trapped.
   */
  phasing: Set<Fighter>;
}
interface Blitz {
  ang: number; born: number; trail: Pt[]; lastX: number; lastY: number; struck: boolean; bounces: number;
  /** Kugel Blitz: how many times it has gone again, and what it is worth by now. */
  kugels: number; worth: number;
  /** Since when it has not got anywhere (physics skips a frame now and then, and more on a fast screen). */
  stillAt: number;
  /** Cut space it is dashing out of (mastery): each goes off as it is left. */
  leaving: Set<Cut>; fromVoid: boolean;
}
interface Eruption { x: number; y: number; r: number; power: number; born: number; seed: number }
interface Flash { x: number; y: number; born: number }

interface Side {
  slices: Slice[];
  cuts: Cut[];
  /** E held: where the drag began. */
  pressAt: Pt | null;
  cluster: Cluster | null;
  blocks: Block[];
  blitz: Blitz | null;
  /** The trail keeps crackling a moment after the dash. */
  fadeTrail: Pt[];
  fadeTrailAt: number;
  eruptions: Eruption[];
  flashes: Flash[];
  ricochets: Flash[];
  /** World Eater: running on the speed of an edge. */
  rushUntil: number;
  /** Mastery: how many layers of cut space they stand in (0 to 2). */
  depth: number;
  wrapAt: number;
  knives: Knife[];
  paths: Paths | null;
  pathsReadyAt: number;
  /** Latched `forceInvisible`: gone through the portal. */
  hidden: boolean;
}

const makeSide = (): Side => ({
  slices: [], cuts: [], pressAt: null, cluster: null, blocks: [], blitz: null, fadeTrail: [], fadeTrailAt: 0,
  eruptions: [], flashes: [], ricochets: [], rushUntil: 0, depth: 0, wrapAt: 0, knives: [], paths: null, pathsReadyAt: 0, hidden: false,
});

interface Victim {
  /** Cubical Curse: a cube until then, and for how long it was put on. */
  curseUntil: number;
  curseMs: number;
  curseAt: number;
  cursed: boolean;
  /** Where a cursed body last stood clear: a cube that does not fit does not go. */
  clear: Pt | null;
  stunUntil: number;
  /** Who did it (for the colours). */
  by: Owner;
}

export interface SpaceExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  stripTop(): number;
  /** The floor is an ordinary arena's, so its walls may be moved and walked round. */
  ownsFloor(): boolean;
}

/**
 * Space — space as the concept: what things take up. Red and white, built of hollow squares.
 * See `src/elements/space.ts` for the five keys.
 *
 * - **Spatial Slice** — five daggers stabbed in a line, each in front of the last; the red ones by
 *   the hand hit hardest, the white ones at the end least.
 * - **Constrict** — drag E to slice the arena: the side away from you is cut off for 5s and nobody
 *   may stand in it (anyone there is shoved out across the seam and cut).
 * - **Spatial Swap** — a cluster of squares at the cursor pulls enemies in, harder the longer they
 *   stay; touching it stuns for 0.5s and rests the pull for 5s. Recast to teleport onto it,
 *   scattering big squares that are solid for 5s.
 * - **Blitz** — a dash with lightning behind it; strike a wall (the arena edge, a Constrict seam or
 *   a Swap square) and the lightning erupts, hardest when the wall comes early.
 * - **Reformation** — a portal that opens until it has swallowed everybody, and a small world of its
 *   own on the other side (`SpaceWorld.ts`) with effects to switch on at the cost of its stability.
 *
 * Upgrades: Dance of the Daggers, World Eater, Cubical Curse, Kugel Blitz and Reality Throne. Mastery:
 * Unconstricted (walk off one side and in at the other, and into your own cuts) and Thousand Paths on C.
 * What counts as solid is asked in one place, `wallAt`, and what Thousand Paths can land on in `surfaces`:
 * a new solid thing goes in both.
 *
 * Online: each sim moves only its own bodies (pull, shove, blocks, stun on the local player); the
 * owner's sim decides damage. Cuts, eruptions and the world travel as `spc-*` relays — never `space-*`, which
 * Gravity's Space Slash / Space Slam already use. A co-op ally is sent the same relays, and shares our arena, so
 * only a duel turns an x round (`mx`). There the ally's side moves the husks on whichever machine owns them.
 */
export class SpaceKit implements KitModule {
  readonly id = SPACE_ELEMENT_ID;
  private api: KitArenaApi & SpaceExtras;
  private readonly pcol: SpaceColorFn;
  private readonly ncol: SpaceColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private t = 0;
  private readonly world: SpaceWorld;

  constructor(api: KitArenaApi & SpaceExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    const kit = this;
    this.world = new SpaceWorld({
      api, get now() { return kit.now; },
      ownsFloor: () => api.ownsFloor(), stripTop: () => api.stripTop(),
      fighter: (o) => this.fighter(o), simulates: (o) => this.simulates(o), targetsOf: (o) => this.targetsOf(o), movable: (o) => this.movable(o),
      localBodies: () => this.localBodies(), hit: (o, t, d, opts) => this.hit(o, t, d, opts), stun: (f, ms, by) => this.stun(f, ms, by),
      place: (f, x, y) => this.place(f, x, y), bodyR: (f) => this.bodyR(f), alive: (f) => this.alive(f), col: (o) => this.col(o),
      sfx: (o, name, x, rate, volume) => this.sfx(o, name, x, rate, volume), relay: (o, id) => this.relay(o, id),
      up: (o, slot) => this.up(o, slot), tesseract: (o) => this.focus(o, 'tesseract'), walksVoid: (o) => this.mastered(o),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): SpaceColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.halfWidth || 20; }
  /** An online opponent sees the arena the other way round; a co-op ally shares ours. */
  private get flips(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.flips ? this.api.width - x : x; }
  private up(owner: Owner, slot: string): boolean { return this.isSpace(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isSpace(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasPaths(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === SPACE_PATHS_ID;
  }
  private stat(owner: Owner, key: string): void { if (owner === 'player' && this.isSpace('player')) this.api.addMasteryStat(key, 1); }

  private isSpace(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === SPACE_ELEMENT_ID : this.api.npcElementId === SPACE_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'rebound' | 'tesseract' | 'vise'): boolean {
    return this.api.hasFocus(owner, `space-${name}`);
  }
  private clusterReach(owner: Owner): number { return this.focus(owner, 'tesseract') ? TESSERACT_REACH : CLUSTER_REACH; }
  private clusterRest(owner: Owner): number { return this.focus(owner, 'tesseract') ? TESSERACT_REST_MS : CLUSTER_REST_MS; }
  private cutMs(owner: Owner): number { return (this.focus(owner, 'vise') ? VISE_MS : CUT_MS) * (this.up(owner, 'e') ? EATER_CUT_MULT : 1); }
  /** An eruption's damage off a wall met at `power` (1 at once, 0 at the dash's end). */
  private blitzDmg(owner: Owner, power: number): number {
    const rebound = this.focus(owner, 'rebound');
    const min = rebound ? REBOUND_DMG_MIN : BLITZ_DMG_MIN;
    const max = rebound ? REBOUND_DMG_MAX : this.focus(owner, 'vise') ? VISE_BLITZ_MAX : BLITZ_DMG_MAX;
    return min + (max - min) * power;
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

  /** The bodies this side's pull and walls may move. A co-op ally has no targets here, but the husks it hauls are ours to move. */
  private movable(owner: Owner): Fighter[] {
    return owner === 'npc' && this.api.isInvasion ? this.api.enemies.filter((f) => this.alive(f) && this.api.isTargetable(f)) : this.targetsOf(owner);
  }

  /** Every body on the floor that this sim moves (never a replica: its position is someone else's stream). */
  private localBodies(): Fighter[] {
    const out = new Set<Fighter>();
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (this.alive(f) && !f.netGhost) out.add(f);
    }
    return [...out];
  }

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  /** Our own sim decided something the other machine has to be told. */
  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Space hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg * DEPTHS[this.side(owner).depth].dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private victim(f: Fighter, by: Owner): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = { curseUntil: 0, curseMs: CURSE_MS, curseAt: 0, cursed: false, clear: null, stunUntil: 0, by };
      this.victims.set(f, v);
    }
    return v;
  }

  private stun(f: Fighter, ms: number, by: Owner): void {
    if (f.netGhost || ms <= 0) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    const v = this.victim(f, by);
    v.by = by;
    v.stunUntil = Math.max(v.stunUntil, this.now + ms);
  }

  /** Cubical Curse: they take up a cube's worth of room, and the room takes them for a wall. */
  private curse(f: Fighter, by: Owner): void {
    const v = this.victim(f, by), ms = this.focus(by, 'tesseract') ? CURSE_MS_TESSERACT : CURSE_MS;
    v.by = by; v.curseMs = ms; v.curseAt = this.now; v.curseUntil = this.now + ms; v.clear = { x: f.x, y: f.y };
    this.setCursed(f, v, true);
    this.sfx(by, 'stone-slam', f.x, 1.5, 0.5);
  }
  private setCursed(f: Fighter, v: Victim, on: boolean): void {
    if (v.cursed === on) return;
    v.cursed = on;
    f.spaceHitboxMult = on ? CURSE_HITBOX : 1;
    if (f.active && f.body) f.applySizeMult();
  }
  private isCursed(f: Fighter): boolean { return !!this.victims.get(f)?.cursed; }

  /** Shift a body by (dx, dy) without touching its velocity (WASD keeps working against a pull). */
  private nudge(f: Fighter, dx: number, dy: number): void {
    if (f.netGhost || (dx === 0 && dy === 0)) return;
    f.setPosition(f.x + dx, f.y + dy);
  }

  private place(f: Fighter, x: number, y: number): void {
    if (f.netGhost) return;
    const body = f.body as Body | null;
    if (body) body.reset(x, y); else f.setPosition(x, y);
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Distance from (x, y) to the segment a→b. */
  private segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const k = Phaser.Math.Clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    return Math.hypot(x - (ax + dx * k), y - (ay + dy * k));
  }

  // ── Walls: the arena edge, every live cut, every block ──────────────────────

  private liveCuts(): Cut[] {
    const now = this.now;
    const out: Cut[] = [];
    for (const o of BOTH) {
      for (const c of this.side(o).cuts) if (now < c.until) out.push(c);
    }
    return out;
  }

  private liveBlocks(): Block[] {
    return [...this.sides.player.blocks, ...this.sides.npc.blocks];
  }

  /**
   * Is a circle of radius `r` at (x, y) up against something solid? `o.self` is whoever asks (a cursed body is a wall
   * to everyone but itself), `o.through` cuts that are open to them, and `o.void` says they are still out in the nothing.
   */
  private wallAt(x: number, y: number, r: number, o: { self?: Fighter; through?: Set<Cut>; void?: boolean; fixed?: boolean } = {}): boolean {
    const b = this.api.bounds, out = o.void ? this.world.outer() : null;
    const [l, t, rt, bt] = out ? [out.l, out.t, out.r, out.b] : [b.left, b.top, b.right, b.bottom];
    if (x - r < l + 2 || x + r > rt - 2 || y - r < t + 2 || y + r > bt - 2) return true;
    const held = this.world.outer() ? null : this.world.box();
    if (held && this.world.owner && o.self === this.fighter(this.world.owner) && (x - r < held.l + 2 || x + r > held.r - 2 || y - r < held.t + 2 || y + r > held.b - 2)) return true;
    for (const c of this.liveCuts()) if (!o.through?.has(c) && c.nx * x + c.ny * y - c.c > -r) return true;
    if (o.fixed) return false;
    for (const k of this.liveBlocks()) if (this.blockOverlap(k, x, y, r)) return true;
    for (const q of this.world.litter) if (Math.hypot(q.x - x, q.y - y) < LITTER_HALF + r) return true;
    for (const q of this.world.saws) if (Math.hypot(q.x - x, q.y - y) < this.world.sawRadius + r) return true;
    for (const [f, v] of this.victims) {
      if (!v.cursed || f === o.self || !this.alive(f)) continue;
      if (Math.abs(f.x - x) < CURSE_HALF + r && Math.abs(f.y - y) < CURSE_HALF + r) return true;
    }
    return false;
  }

  /** How far a circle of radius `r` from (x, y) can travel along `ang` before it meets a wall (≤ max). */
  private rayToWall(x: number, y: number, ang: number, r: number, max: number, self?: Fighter): number {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (let d = 0; d <= max; d += 10) if (this.wallAt(x + c * d, y + s * d, r, { self })) return d;
    return Infinity;
  }

  /** Every face within `r` of (x, y) that somebody of radius `br` could stand against, as the spot they would stand on. */
  private surfaces(owner: Owner, x: number, y: number, r: number, br: number): Pt[] {
    const out: Pt[] = [], f = this.fighter(owner), gap = br + 3;
    const box = this.world.owns(owner) || this.world.outer() ? this.world.box() : null, b = this.api.bounds;
    const room: Box = box ?? { l: b.left, t: b.top, r: b.right, b: b.bottom };
    const add = (px: number, py: number): void => {
      if (Math.hypot(px - x, py - y) > r + gap) return;
      if (px < room.l + br || px > room.r - br || py < room.t + br || py > room.b - br) return;
      if (this.liveCuts().some((c) => c.nx * px + c.ny * py - c.c > -br * 0.5 && !(this.mastered(owner) && this.side(owner).cuts.includes(c)))) return;
      out.push({ x: px, y: py });
    };
    const cube = (cx: number, cy: number, half: number, rot: number): void => {
      for (let i = 0; i < 4; i++) { const a = rot + (i * Math.PI) / 2; add(cx + Math.cos(a) * (half + gap), cy + Math.sin(a) * (half + gap)); }
    };
    const cx = Phaser.Math.Clamp(x, room.l + gap, room.r - gap), cy = Phaser.Math.Clamp(y, room.t + gap, room.b - gap);
    add(room.l + gap, cy); add(room.r - gap, cy); add(cx, room.t + gap); add(cx, room.b - gap);
    for (const c of this.liveCuts()) { const d = c.nx * x + c.ny * y - c.c + gap; add(x - c.nx * d, y - c.ny * d); }
    for (const k of this.liveBlocks()) cube(k.x, k.y, BLOCK_SIZE / 2, k.rot);
    for (const q of this.world.litter) cube(q.x, q.y, LITTER_HALF, q.rot);
    for (const [t, v] of this.victims) if (v.cursed && t !== f && this.alive(t)) cube(t.x, t.y, CURSE_HALF, 0);
    return out.sort((p, q) => Math.atan2(p.y - y, p.x - x) - Math.atan2(q.y - y, q.x - x));
  }

  /** A block is a square turned by `rot`; test a circle against it in the block's own frame. */
  private blockLocal(k: Block, x: number, y: number): Pt {
    const c = Math.cos(-k.rot);
    const s = Math.sin(-k.rot);
    const dx = x - k.x;
    const dy = y - k.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  private blockOverlap(k: Block, x: number, y: number, r: number): boolean {
    const p = this.blockLocal(k, x, y);
    const h = BLOCK_SIZE / 2;
    const qx = Phaser.Math.Clamp(p.x, -h, h);
    const qy = Phaser.Math.Clamp(p.y, -h, h);
    return Math.hypot(p.x - qx, p.y - qy) < r;
  }

  /**
   * Push a body out of a block through the nearest face. Moves the position only (never the
   * velocity, so WASD keeps working), and returns the outward normal in world space, or null.
   */
  private pushOutOfBlock(k: Block, f: Fighter): Pt | null {
    const r = this.bodyR(f) * 0.85;
    const p = this.blockLocal(k, f.x, f.y);
    const h = BLOCK_SIZE / 2;
    const qx = Phaser.Math.Clamp(p.x, -h, h);
    const qy = Phaser.Math.Clamp(p.y, -h, h);
    let dx = p.x - qx;
    let dy = p.y - qy;
    let d = Math.hypot(dx, dy);
    if (d >= r) return null;
    if (d < 0.001) {
      // The centre is inside the square: out through the nearest face.
      const ex = h - Math.abs(p.x);
      const ey = h - Math.abs(p.y);
      if (ex < ey) { dx = Math.sign(p.x) || 1; dy = 0; d = -ex; } else { dx = 0; dy = Math.sign(p.y) || 1; d = -ey; }
    } else { dx /= d; dy /= d; }
    const push = r - d + 0.5;
    const c = Math.cos(k.rot);
    const s = Math.sin(k.rot);
    const wx = dx * c - dy * s;
    const wy = dx * s + dy * c;
    this.nudge(f, wx * push, wy * push);
    return { x: wx, y: wy };
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  doSlice(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.avatar(owner)?.play('punch', ang, 200);
    this.side(owner).slices.push({ x: f.x, y: f.y, ang, born: this.now, struck: 0, bounces: this.up(owner, 'click') ? DANCE_BOUNCES : 0, mult: 1, last: SLICE_DMG.length });
    this.sfx(owner, 'stab', f.x, 1.25, 0.45);
  }

  /** The cut line for a drag from `a` to `b` by `f` (null if it cannot be cut). */
  private cutFor(f: Fighter, a: Pt | null, b: Pt): CutGeom | null {
    let dx: number;
    let dy: number;
    let ox: number;
    let oy: number;
    if (a && Math.hypot(b.x - a.x, b.y - a.y) >= CUT_MIN_DRAG) {
      dx = b.x - a.x; dy = b.y - a.y; ox = a.x; oy = a.y;
    } else {
      // A tap: the seam runs through the cursor, square to the aim.
      const ang = Math.atan2(b.y - f.y, b.x - f.x);
      dx = -Math.sin(ang); dy = Math.cos(ang); ox = b.x; oy = b.y;
    }
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len;
    let ny = dx / len;
    let c = nx * ox + ny * oy;
    // The normal points into the cut-off side: away from the caster.
    if (nx * f.x + ny * f.y - c > 0) { nx = -nx; ny = -ny; c = -c; }
    // Keep floor under the caster.
    const gap = c - (nx * f.x + ny * f.y);
    if (gap < CUT_CASTER_GAP) c = nx * f.x + ny * f.y + CUT_CASTER_GAP;
    // Never more than CUT_MAX_FRAC of the arena.
    const rect = this.api.bounds;
    const total = rect.width * rect.height;
    for (let i = 0; i < 80 && this.polyArea(cutPolygon(rect, { nx, ny, c })) > total * CUT_MAX_FRAC; i++) c += 10;
    // And two of them (World Eater) always leave a room worth the name.
    const others = this.liveCuts().filter((k) => this.sharesCut(f, k));
    for (let i = 0; i < 80 && others.length && this.floorLeft([...others, { nx, ny, c }]) < total * EATER_LEAVE; i++) c += 10;
    if (cutPolygon(rect, { nx, ny, c }).length < 3) return null;
    return { nx, ny, c };
  }

  /** Would this live cut still be there beside `f`'s next one? (Its own oldest goes when it has all it can hold.) */
  private sharesCut(f: Fighter, k: Cut): boolean {
    const o: Owner = f === this.api.npc ? 'npc' : 'player', mine = this.side(o).cuts;
    return !mine.includes(k) || (this.up(o, 'e') && mine.indexOf(k) >= mine.length - 1);
  }

  /** The floor left once all of these are cut off. */
  private floorLeft(cuts: CutGeom[]): number {
    const b = this.api.bounds;
    let poly: Pt[] = [{ x: b.left, y: b.top }, { x: b.right, y: b.top }, { x: b.right, y: b.bottom }, { x: b.left, y: b.bottom }];
    for (const k of cuts) {
      const side = (p: Pt): number => k.nx * p.x + k.ny * p.y - k.c, out: Pt[] = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length], a = side(p), e = side(q);
        if (a <= 0) out.push(p);
        if (a > 0 !== e > 0) { const u = a / (a - e); out.push({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u }); }
      });
      poly = out;
    }
    return poly.length < 3 ? 0 : this.polyArea(poly);
  }

  private polyArea(p: Pt[]): number {
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      a += p[i].x * q.y - q.x * p[i].y;
    }
    return Math.abs(a) / 2;
  }

  doConstrict(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const press = s.pressAt;
    s.pressAt = null;
    this.avatar(owner)?.play('sweep', Math.atan2(ty - f.y, tx - f.x));
    if (!this.simulates(owner)) return; // the seam arrives as `spc-cut`
    const geom = this.cutFor(f, press, { x: tx, y: ty });
    if (!geom) { f.resetCooldown(SPACE_ID.constrict); return; }
    this.landCut(owner, geom);
    this.relay(owner, `spc-cut:${geom.nx.toFixed(4)}:${geom.ny.toFixed(4)}:${geom.c.toFixed(1)}`);
  }

  private landCut(owner: Owner, geom: CutGeom): void {
    const s = this.side(owner);
    if (!this.up(owner, 'e')) s.cuts = [];
    else if (s.cuts.length > 1) s.cuts.shift();
    s.cuts.push({ ...geom, born: this.now, until: this.now + this.cutMs(owner), seed: Math.random() * 100, nextGrind: this.now + VISE_GRIND_MS });
    const seg = cutPolygon(this.api.bounds, geom);
    const mid = seg.length ? seg[0] : { x: this.fighter(owner).x, y: 0 };
    this.sfx(owner, 'space-slash', mid.x, 0.8, 0.8);
    // Whoever the seam lands on is cut, and thrown out of the severed side (the clamp moves them).
    for (const t of this.targetsOf(owner)) {
      if (geom.nx * t.x + geom.ny * t.y - geom.c > -this.bodyR(t)) { this.hit(owner, t, CUT_DMG); this.stat(owner, 'cutHits'); }
    }
  }

  doSwap(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const now = this.now;
    if (s.cluster) {
      // Recast: teleport onto the cluster, scattering big squares that are solid for a while.
      const c = s.cluster;
      s.cluster = null;
      s.flashes.push({ x: f.x, y: f.y, born: now }, { x: c.x, y: c.y, born: now });
      this.place(f, c.x, c.y);
      // Deterministic scatter (both machines lay the same blocks from the same cluster).
      const base = (Math.round(c.x) * 0.013 + Math.round(c.y) * 0.029) % (Math.PI * 2);
      const wide = this.focus(owner, 'tesseract');
      const count = wide ? TESSERACT_BLOCKS : BLOCK_COUNT;
      for (let i = 0; i < count; i++) {
        const ang = base + (i / count) * Math.PI * 2 + ((i * 37) % 7) * 0.08;
        const d = (wide ? TESSERACT_FLING : BLOCK_FLING) + ((i * 53) % 5) * 6;
        const p = this.clampToArena(c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d, BLOCK_SIZE / 2 + 4);
        const k: Block = { x: p.x, y: p.y, rot: ang, born: now, until: now + BLOCK_MS, red: i % 2 === 0, phasing: new Set() };
        // Appearing on someone never traps them: they may walk out of it.
        for (const b of this.localBodies()) if (this.blockOverlap(k, b.x, b.y, this.bodyR(b) * 0.85)) k.phasing.add(b);
        s.blocks.push(k);
      }
      this.avatar(owner)?.play('clap');
      this.sfx(owner, 'teleport', c.x, 1.2, 0.7);
      return;
    }
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > SWAP_RANGE ? SWAP_RANGE / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k, 30);
    s.cluster = { x: p.x, y: p.y, born: now, until: now + CLUSTER_MS, restUntil: 0, seed: Math.random() * 10, dwell: new Map() };
    this.avatar(owner)?.play('punch', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'portal', p.x, 1.3, 0.55);
    // The swap is the recast: it must not wait out the placement's cooldown.
    if (this.simulates(owner)) f.resetCooldown(SPACE_ID.swap);
  }

  doBlitz(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.blitz = { ang, born: this.now, trail: [{ x: f.x, y: f.y }], lastX: f.x, lastY: f.y, struck: false, bounces: this.focus(owner, 'rebound') ? REBOUND_BOUNCES : 0,
      kugels: 0, worth: 1, stillAt: 0, leaving: new Set(), fromVoid: false };
    this.markLeaving(owner, s.blitz);
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'zap', f.x, 0.8, 0.7);
  }

  /** Unconstricted: what cut space this dash starts in. It is open to it, until it has left. */
  private markLeaving(owner: Owner, b: Blitz): void {
    const f = this.fighter(owner);
    b.leaving.clear();
    b.fromVoid = false;
    if (!this.mastered(owner)) return;
    for (const c of this.side(owner).cuts) if (c.nx * f.x + c.ny * f.y - c.c > 0) b.leaving.add(c);
    b.fromVoid = this.world.inVoid(f.x, f.y);
  }

  /** Lightning erupts, harder the earlier in the dash it came (`power`) and the fewer dashes went before it (`worth`). */
  private erupt(owner: Owner, x: number, y: number, power: number, worth = 1): void {
    const s = this.side(owner);
    s.eruptions.push({ x, y, r: splashOf(this.fighter(owner), BLITZ_R) * (0.75 + 0.25 * power) * (0.7 + 0.3 * worth), power: power * (0.4 + 0.6 * worth), born: this.now, seed: Math.random() * 50 });
    this.sfx(owner, power * worth > 0.5 ? 'thunder' : 'explosion-medium', x, 1, (0.5 + 0.4 * power) * (0.5 + 0.5 * worth));
    this.api.scene.cameras.main.shake(140 + 160 * power, (0.004 + 0.008 * power) * worth);
    this.world.kick(x, y, BLITZ_R, 420);
    if (!this.simulates(owner)) return;
    const dmg = this.blitzDmg(owner, power) * worth;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= splashOf(this.fighter(owner), BLITZ_R) + this.bodyR(t)) { this.hit(owner, t, dmg); this.stat(owner, 'eruptHits'); }
    }
  }

  /** Tell the other machine: it went off here, and where it is headed now (nowhere, if that was the end of it). */
  private tellBoom(owner: Owner, x: number, y: number, power: number, worth: number): void {
    const b = this.side(owner).blitz;
    this.relay(owner, `spc-boom:${Math.round(x)}:${Math.round(y)}:${power.toFixed(2)}:${worth.toFixed(2)}:${b ? b.ang.toFixed(2) : 'x'}`);
  }

  /** Kugel Blitz: off again at once, any way that is open. */
  private kugel(owner: Owner, b: Blitz): void {
    const f = this.fighter(owner);
    b.kugels++;
    b.stillAt = 0;
    b.worth *= KUGEL_DECAY;
    b.born = this.now;
    b.struck = false;
    this.markLeaving(owner, b);
    let ang = Math.random() * Math.PI * 2;
    for (let i = 0; i < 24; i++) {
      const d = this.bodyR(f) + 26;
      if (!this.wallAt(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, 6, { self: f, through: b.leaving, void: b.fromVoid })) break;
      ang = Math.random() * Math.PI * 2;
    }
    b.ang = ang;
    b.lastX = f.x; b.lastY = f.y;
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'zap', f.x, 1 + b.kugels * 0.12, 0.5);
  }

  /** F again on a Kugel Blitz: it ends where you are. */
  private stopBlitz(owner: Owner): void {
    if (!this.side(owner).blitz) return;
    this.endBlitz(owner);
    this.relay(owner, 'spc-stop');
  }

  private endBlitz(owner: Owner): void {
    const s = this.side(owner);
    if (!s.blitz) return;
    s.fadeTrail = s.blitz.trail;
    s.fadeTrailAt = this.now;
    s.blitz = null;
    s.wrapAt = this.now + 120; // the edge that stopped it is not a door until they walk at it
    const f = this.fighter(owner);
    if (owner === 'npc' && this.simulates('npc')) (f.body as Body | null)?.setVelocity(0, 0);
  }

  /** Rebound: off the wall it met and away again, as if the dash had just begun. */
  private bounceBlitz(owner: Owner, b: Blitz): void {
    const f = this.fighter(owner);
    b.bounces--;
    b.born = this.now;
    b.struck = false;
    if (!this.simulates(owner)) return; // the replica's body is moved by its own machine
    // The way out: away from every side something solid is on.
    const reach = this.bodyR(f) + 10;
    let nx = 0;
    let ny = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (!this.wallAt(f.x + Math.cos(a) * reach, f.y + Math.sin(a) * reach, 2, { self: f, through: b.leaving, void: b.fromVoid })) continue;
      nx -= Math.cos(a);
      ny -= Math.sin(a);
    }
    const l = Math.hypot(nx, ny);
    let dx = Math.cos(b.ang);
    let dy = Math.sin(b.ang);
    const into = l > 0.01 ? (dx * nx + dy * ny) / l : -1;
    if (l > 0.01 && into < 0) { dx -= 2 * into * (nx / l); dy -= 2 * into * (ny / l); }
    else if (l <= 0.01) { dx = -dx; dy = -dy; }
    b.ang = Math.atan2(dy, dx);
    this.avatar(owner)?.play('dash', b.ang);
  }

  /** False when there is a world already, and it is theirs. */
  doReform(owner: Owner): void {
    const s = this.side(owner);
    if (s.blitz) this.endBlitz(owner);
    s.paths = null;
    if (this.world.open(owner)) this.avatar(owner)?.play('raise');
  }

  // ── Thousand Paths (C) ─────────────────────────────────────────────────────

  castPaths(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.hasPaths(owner) || !this.simulates(owner) || s.paths || s.blitz || this.now < s.pathsReadyAt || !this.alive(f) || this.world.scripted(owner)) return false;
    let stops = this.surfaces(owner, f.x, f.y, PATHS_R, this.bodyR(f));
    if (!stops.length) return false;
    // Too many to visit: an even share of them, all the way round.
    if (stops.length > PATHS_MAX) { const all = stops; stops = Array.from({ length: PATHS_MAX }, (_, i) => all[Math.floor((i * all.length) / PATHS_MAX)]); }
    this.beginPaths(owner, { x: f.x, y: f.y }, stops);
    this.relay(owner, `spc-pa:${Math.round(f.x)},${Math.round(f.y)};${stops.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';')}`);
    return true;
  }

  private beginPaths(owner: Owner, home: Pt, stops: Pt[]): void {
    const s = this.side(owner);
    s.paths = { home, stops, done: 0, next: this.now + 160 };
    s.pathsReadyAt = this.now + PATHS_CD_MS;
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'portal', home.x, 1.6, 0.7);
  }

  private tickPaths(owner: Owner): void {
    const s = this.side(owner), p = s.paths, f = this.fighter(owner), now = this.now;
    if (!p) return;
    if (this.simulates(owner) && Date.now() < f.stunnedUntil) { s.paths = null; return; }
    while (s.paths && now >= p.next) {
      p.next += PATHS_STEP_MS;
      if (p.done >= p.stops.length) {
        if (!f.netGhost) this.place(f, p.home.x, p.home.y);
        s.flashes.push({ x: p.home.x, y: p.home.y, born: now });
        s.paths = null;
        return;
      }
      const at = p.stops[p.done++];
      if (!f.netGhost) this.place(f, at.x, at.y);
      s.flashes.push({ x: at.x, y: at.y, born: now - SWAP_FLASH_MS * 0.35 });
      const t = owner === 'npc' && !this.simulates('npc') ? this.api.player : this.nearestTarget(owner, at.x, at.y);
      const ang = t ? Math.atan2(t.y - at.y, t.x - at.x) : Math.atan2(p.home.y - at.y, p.home.x - at.x);
      this.avatar(owner)?.play('punch', ang, 120);
      if (!(this.api.isInvasion && owner === 'npc')) s.knives.push({ x: at.x, y: at.y, vx: Math.cos(ang) * PATHS_SPEED, vy: Math.sin(ang) * PATHS_SPEED, until: now + 900, struck: new Set() });
      this.sfx(owner, 'stab', at.x, 1.2 + p.done * 0.04, 0.45);
    }
  }

  private tickKnives(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.knives.length) return;
    const foes = this.targetsOf(owner);
    for (const k of s.knives) {
      const ax = k.x, ay = k.y;
      k.x += k.vx * dt; k.y += k.vy * dt;
      for (const t of foes) {
        if (k.struck.has(t) || this.segDist(t.x, t.y, ax, ay, k.x, k.y) > this.bodyR(t) + 7) continue;
        k.struck.add(t);
        k.until = 0;
        this.hit(owner, t, PATHS_DMG);
        break;
      }
    }
    s.knives = s.knives.filter((k) => this.now < k.until && k.x > -40 && k.x < this.api.width + 40 && k.y > -40 && k.y < this.api.height + 40);
  }

  // ── Unconstricted ──────────────────────────────────────────────────────────

  /** How many layers of their own cut space this side stands in. The nothing round their world is one. */
  private depthOf(owner: Owner): number {
    if (!this.mastered(owner) || this.world.scripted(owner)) return 0;
    const f = this.fighter(owner), now = this.now;
    if (!this.alive(f)) return 0;
    let n = this.world.owns(owner) && this.world.inVoid(f.x, f.y) ? 1 : 0;
    for (const c of this.side(owner).cuts) if (now < c.until && c.nx * f.x + c.ny * f.y - c.c > 0) n++;
    return Math.min(2, n);
  }

  private tickMastery(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now;
    s.depth = this.depthOf(owner);
    if (!this.alive(f) || f.netGhost) return;
    // World Eater: an edge underhand is a second of speed.
    if (this.up(owner, 'e') && !s.blitz && !this.world.scripted(owner) && this.wallAt(f.x, f.y, this.bodyR(f) + 4, { self: f, fixed: true, void: this.world.inVoid(f.x, f.y) && this.mastered(owner) })) s.rushUntil = now + EDGE_RUSH_MS;
    if (!this.mastered(owner)) return;
    const d = DEPTHS[s.depth];
    if (d.cdr > 0) {
      f.reduceCooldowns(dt * 1000 * d.cdr, SPACE_ID.reform);
      s.pathsReadyAt -= dt * 1000 * d.cdr;
      drainDebuffs(f, Date.now(), now, dt * 1000 * d.drain);
    }
    this.goRound(owner, f);
  }

  /** Off one side of the arena and in at the other. Blitz and everything that carries them stop at the edge as ever. */
  private goRound(owner: Owner, f: Fighter): void {
    const s = this.side(owner), out = this.world.owns(owner) ? this.world.outer() : null, b = this.api.bounds;
    if (!this.api.ownsFloor() || this.world.scripted(owner) || s.paths) return;
    const room: Box = out ?? { l: b.left, t: b.top, r: b.right, b: b.bottom }, r = this.bodyR(f), body = f.body as Body | null;
    if (!body) return;
    const past = { l: out ? f.x < room.l + r : body.blocked.left, r: out ? f.x > room.r - r : body.blocked.right, t: out ? f.y < room.t + r : body.blocked.up, b: out ? f.y > room.b - r : body.blocked.down };
    if (!past.l && !past.r && !past.t && !past.b) return;
    // Somebody else's world is a box, not an arena: there is no other side to it.
    const shut = !!s.blitz || this.world.flying(f) || this.now < s.wrapAt || (this.world.formed && !this.world.owns(owner));
    const x = past.l ? (shut ? room.l + r : room.r - r - 3) : past.r ? (shut ? room.r - r : room.l + r + 3) : f.x;
    const y = past.t ? (shut ? room.t + r : room.b - r - 3) : past.b ? (shut ? room.b - r : room.t + r + 3) : f.y;
    if (shut) { if (out) f.setPosition(x, y); return; }
    // A cut that is not ours may hold the far side.
    if (this.liveCuts().some((c) => !s.cuts.includes(c) && c.nx * x + c.ny * y - c.c > 0)) { if (out) f.setPosition(Phaser.Math.Clamp(f.x, room.l + r, room.r - r), Phaser.Math.Clamp(f.y, room.t + r, room.b - r)); return; }
    const vx = body.velocity.x, vy = body.velocity.y;
    s.flashes.push({ x: f.x, y: f.y, born: this.now }, { x, y, born: this.now });
    s.wrapAt = this.now + 120;
    this.place(f, x, y);
    body.setVelocity(vx, vy);
    this.sfx(owner, 'blink', x, 1.5, 0.45);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, v] of this.victims) this.setCursed(f, v, false);
    this.victims.clear();
    for (const o of BOTH) this.setHidden(o, false);
    this.world.reset();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.3);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SpaceAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSpace('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSpace('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSpace('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSpace('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.slices.length || s.cuts.length || s.cluster || s.blocks.length || s.blitz || s.eruptions.length
      || s.flashes.length || s.ricochets.length || s.fadeTrail.length || s.knives.length || s.paths);
  }

  private idle(): boolean {
    if (this.isSpace('player') || this.isSpace('npc')) return false;
    if (this.victims.size || this.playerAvatar || this.npcAvatar) return false;
    return !this.world.busy && !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    this.world.restoreWalls();
    if (this.idle()) {
      if (this.groundGfx || this.airGfx) {
        for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
        this.groundGfx = this.airGfx = null;
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isSpace(owner) && this.alive(this.fighter(owner));
      if (!live) {
        const s = this.side(owner);
        s.pressAt = null;
        if (s.blitz) this.endBlitz(owner);
        s.paths = null;
        if (this.world.owns(owner)) this.world.end();
      }
      this.tickSlices(owner);
      this.tickCluster(owner, dt);
      this.tickBlocks(owner);
      this.tickBlitz(owner);
      this.tickPaths(owner);
      this.tickKnives(owner, dt);
      this.tickMastery(owner, dt);
      this.setHidden(owner, live && this.world.hides(owner));
      this.tickEffects(owner);
    }
    this.world.update(dt);
    for (const owner of BOTH) this.tickVise(owner, dt);
    this.enforceWalls();
    this.tickVictims();
    this.draw();
    this.updateAvatars(delta);
  }

  private tickSlices(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const sl of [...s.slices]) {
      while (sl.struck < sl.last && now - sl.born >= sl.struck * SLICE_GAP_MS) {
        const i = sl.struck++;
        const mid = SLICE_FIRST + i * SLICE_STEP;
        const c = Math.cos(sl.ang);
        const sn = Math.sin(sl.ang);
        const ax = sl.x + c * (mid - SLICE_LEN / 2);
        const ay = sl.y + sn * (mid - SLICE_LEN / 2);
        const bx = sl.x + c * (mid + SLICE_LEN / 2);
        const by = sl.y + sn * (mid + SLICE_LEN / 2);
        if (i > 0) this.sfx(owner, 'stab', ax, 1.25 + i * 0.12, 0.25);
        if (sl.bounces > 0) this.bounceSlice(owner, sl, i, ax, ay, bx, by);
        for (const t of this.targetsOf(owner)) {
          if (this.segDist(t.x, t.y, ax, ay, bx, by) <= this.bodyR(t) + SLICE_PAD) { this.hit(owner, t, SLICE_DMG[i] * sl.mult * (this.focus(owner, 'tesseract') ? TESSERACT_SLICE_MULT : 1)); if (i === 0) this.stat(owner, 'redHits'); }
        }
      }
    }
    s.slices = s.slices.filter((sl) => now - sl.born < SLICE_GAP_MS * SLICE_DMG.length + DAGGER_MS);
  }

  /** Dance of the Daggers: the line meets something solid, and a whole new burst comes off it at the nearest enemy. */
  private bounceSlice(owner: Owner, sl: Slice, i: number, ax: number, ay: number, bx: number, by: number): void {
    const f = this.fighter(owner), opts = { self: f, void: this.mastered(owner) && this.world.inVoid(sl.x, sl.y), through: this.mastered(owner) ? new Set(this.side(owner).cuts) : undefined };
    // A cursed enemy is who they are for, not what they come off.
    const aimAt = this.api.isInvasion && owner === 'npc' ? null : this.nearestTarget(owner, ax, ay);
    const solid = (x: number, y: number): boolean => this.wallAt(x, y, 2, opts) && !(aimAt && this.isCursed(aimAt) && Math.abs(aimAt.x - x) < CURSE_HALF + 4 && Math.abs(aimAt.y - y) < CURSE_HALF + 4);
    let px = ax, py = ay;
    for (let k = 0; k <= 5; k++) {
      const x = ax + ((bx - ax) * k) / 5, y = ay + ((by - ay) * k) / 5;
      if (!solid(x, y)) { px = x; py = y; continue; }
      if (k === 0) { px = ax - Math.cos(sl.ang) * 8; py = ay - Math.sin(sl.ang) * 8; }
      sl.last = i + 1;
      const ang = aimAt ? Math.atan2(aimAt.y - py, aimAt.x - px) : sl.ang + Math.PI;
      // The first of the new daggers starts at the bounce, not a hand's reach away from it.
      const back = SLICE_FIRST - SLICE_LEN / 2;
      this.side(owner).slices.push({ x: px - Math.cos(ang) * back, y: py - Math.sin(ang) * back, ang, born: this.now, struck: 0, bounces: sl.bounces - 1, mult: sl.mult * DANCE_MULT, last: SLICE_DMG.length });
      this.side(owner).ricochets.push({ x: px, y: py, born: this.now });
      this.sfx(owner, 'clang', px, 1.5, 0.35);
      return;
    }
  }

  private tickCluster(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const c = s.cluster;
    if (!c) return;
    const now = this.now;
    if (now >= c.until || !this.isSpace(owner)) { s.cluster = null; return; }
    if (now < c.restUntil) return;
    for (const t of this.movable(owner)) {
      const d = Math.hypot(t.x - c.x, t.y - c.y);
      const dwell = c.dwell.get(t) ?? 0;
      if (d > this.clusterReach(owner)) {
        c.dwell.set(t, Math.max(0, dwell - dt * 2));
        continue;
      }
      const w = dwell + dt;
      c.dwell.set(t, w);
      if (t.netGhost) continue; // that body's own machine pulls it
      if (d <= this.bodyR(t) + CLUSTER_TOUCH) {
        // Pulled all the way in: stunned, and the cluster rests.
        this.stun(t, CLUSTER_STUN_MS, owner);
        if (this.up(owner, 'r')) this.curse(t, owner);
        this.stat(owner, 'clusterHits');
        c.restUntil = now + this.clusterRest(owner);
        c.dwell.clear();
        this.sfx(owner, 'status-stun', c.x, 1.2, 0.6);
        if (owner === 'npc' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast('spc-rest');
        return;
      }
      const pull = Math.min(PULL_MAX, PULL_START + PULL_GROW * w) * dt;
      const step = Math.min(pull, d - (this.bodyR(t) + CLUSTER_TOUCH) + 1);
      this.nudge(t, ((c.x - t.x) / d) * step, ((c.y - t.y) / d) * step);
    }
  }

  private tickBlocks(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    const gone = s.blocks.filter((k) => now >= k.until);
    if (!gone.length) return;
    s.blocks = s.blocks.filter((k) => now < k.until);
    if (!this.isSpace(owner) || !this.focus(owner, 'tesseract')) return;
    // Tesseract: a square whose time is up bursts.
    const r = splashOf(this.fighter(owner), TESSERACT_BURST_R);
    for (const k of gone) {
      s.flashes.push({ x: k.x, y: k.y, born: now });
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - k.x, t.y - k.y) <= r + this.bodyR(t)) this.hit(owner, t, TESSERACT_BURST_DMG, { aoe: true });
      }
    }
    this.sfx(owner, 'explosion-small', gone[0].x, 1.4, 0.5);
  }

  private leaveBoom(owner: Owner, b: Blitz, elapsed: number): void {
    const f = this.fighter(owner), power = 1 - Phaser.Math.Clamp(elapsed / BLITZ_MS, 0, 1);
    this.erupt(owner, f.x, f.y, power, b.worth);
    this.tellBoom(owner, f.x, f.y, power, b.worth);
  }

  private tickBlitz(owner: Owner): void {
    const s = this.side(owner);
    const b = s.blitz;
    if (!b) return;
    const f = this.fighter(owner);
    const now = this.now;
    const elapsed = now - b.born;
    const last = b.trail[b.trail.length - 1];
    if (Math.hypot(f.x - last.x, f.y - last.y) > 14) {
      b.trail.push({ x: f.x, y: f.y });
      if (b.trail.length > 40) b.trail.shift();
    }
    if (!this.simulates(owner)) {
      // Someone else's dash: we draw it; the owner says when it erupts (`spc-boom`).
      if (elapsed > BLITZ_MS + 200) this.endBlitz(owner);
      return;
    }
    if (owner === 'npc') {
      const sp = BLITZ_SPEED;
      (f.body as Body | null)?.setVelocity(Math.cos(b.ang) * sp, Math.sin(b.ang) * sp);
    }
    // Unconstricted: out of cut space, and it goes off behind them on the way to whatever is next.
    for (const c of [...b.leaving]) {
      if (c.nx * f.x + c.ny * f.y - c.c > 0 && now < c.until) continue;
      b.leaving.delete(c);
      if (now < c.until) this.leaveBoom(owner, b, elapsed);
    }
    if (b.fromVoid && !this.world.inVoid(f.x, f.y)) { b.fromVoid = false; if (this.world.formed) this.leaveBoom(owner, b, elapsed); }
    const open = { self: f, through: b.leaving, void: b.fromVoid };
    // A wall just ahead (or we stopped dead against one): erupt.
    const r = this.bodyR(f);
    const aheadX = f.x + Math.cos(b.ang) * 8;
    const aheadY = f.y + Math.sin(b.ang) * 8;
    if (Math.hypot(f.x - b.lastX, f.y - b.lastY) >= 1.5) b.stillAt = 0; else if (!b.stillAt) b.stillAt = now;
    const stalled = elapsed > 80 && b.stillAt > 0 && now - b.stillAt > 45;
    // A Constrict seam or a Swap block is not a physics wall: the dash carries the body into it
    // and `enforceWalls` pushes it back out afterwards, so by now we may already be inside — or,
    // on a long frame or a glancing pass over a block's corner, already out the other side. So
    // sweep the whole step since last frame: meeting a wall anywhere on it counts, as long as the
    // step started clear (one we were already brushing — dashing along it, or away — does not).
    const wr = r * 0.9;
    const wasClear = !this.wallAt(b.lastX, b.lastY, wr, open);
    if (wasClear) {
      const sx = f.x - b.lastX;
      const sy = f.y - b.lastY;
      const n = Math.max(1, Math.ceil(Math.hypot(sx, sy) / 6));
      for (let i = 1; i <= n && !b.struck; i++) {
        if (this.wallAt(b.lastX + (sx * i) / n, b.lastY + (sy * i) / n, wr, open)) b.struck = true;
      }
    }
    b.lastX = f.x;
    b.lastY = f.y;
    // A wall just ahead of a body standing clear: the arena edge, which physics stops us short of.
    if (this.wallAt(aheadX, aheadY, wr, open) && !this.wallAt(f.x, f.y, wr, open)) b.struck = true;
    // Latched: a wall met in the first few ms still erupts once the dash is under way.
    if (elapsed > 30 && (b.struck || stalled)) {
      const power = 1 - Phaser.Math.Clamp(elapsed / BLITZ_MS, 0, 1);
      const x = f.x + Math.cos(b.ang) * r, y = f.y + Math.sin(b.ang) * r, worth = b.worth;
      this.erupt(owner, x, y, power, worth);
      this.world.burstSawNear(f.x, f.y, r + 16);
      // Off the walls nothing but the kit holds them to: back to where there is floor.
      if (!b.fromVoid && this.world.inVoid(f.x, f.y)) { const q = this.world.box()!; f.setPosition(Phaser.Math.Clamp(f.x, q.l + r, q.r - r), Phaser.Math.Clamp(f.y, q.t + r, q.b - r)); }
      if (b.bounces > 0) this.bounceBlitz(owner, b);
      else if (this.up(owner, 'f') && b.kugels < KUGEL_MAX) this.kugel(owner, b);
      else this.endBlitz(owner);
      this.tellBoom(owner, x, y, power, worth);
      return;
    }
    if (elapsed >= BLITZ_MS) this.endBlitz(owner);
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.eruptions = s.eruptions.filter((e) => now - e.born < ERUPT_MS);
    s.flashes = s.flashes.filter((e) => now - e.born < SWAP_FLASH_MS);
    if (s.fadeTrail.length && now - s.fadeTrailAt > 400) s.fadeTrail = [];
    s.ricochets = s.ricochets.filter((e) => now - e.born < 260);
    if (s.cuts.length) s.cuts = s.cuts.filter((c) => now < c.until);
  }

  /** Vise: the seam slides toward its caster's side, and grinds whoever it is pressed against. */
  private tickVise(owner: Owner, dt: number): void {
    if (this.focus(owner, 'vise')) for (const cut of this.side(owner).cuts) this.squeeze(owner, cut, dt);
  }

  private squeeze(owner: Owner, cut: Cut, dt: number): void {
    const rect = this.api.bounds, total = rect.width * rect.height, mine = this.side(owner).cuts;
    const next = { nx: cut.nx, ny: cut.ny, c: cut.c - VISE_CREEP * dt };
    if (this.polyArea(cutPolygon(rect, next)) <= total * CUT_MAX_FRAC && (mine.length < 2 || this.floorLeft(mine.map((c) => (c === cut ? next : c))) >= total * EATER_LEAVE)) cut.c = next.c;
    if (this.now < cut.nextGrind) return;
    cut.nextGrind = this.now + VISE_GRIND_MS;
    for (const t of this.targetsOf(owner)) {
      if (rect.contains(t.x, t.y) && cut.nx * t.x + cut.ny * t.y - cut.c > -(this.bodyR(t) + 6)) this.hit(owner, t, VISE_GRIND_DMG);
    }
  }

  /** Nobody stands in a severed slice of the arena, nor inside a block. */
  private enforceWalls(): void {
    const blocks = this.liveBlocks(), cursed = [...this.victims].filter(([f, v]) => v.cursed && this.alive(f));
    const any = this.liveCuts().length > 0;
    if (!any && !blocks.length && !cursed.length && !this.world.formed) return;
    const rect = this.api.bounds, outer = this.world.outer();
    for (const f of this.localBodies()) {
      // Only bodies on this floor (an Invasion husk in another room can sit outside the bounds).
      if (!rect.contains(f.x, f.y) && !outer) continue;
      const mine: Owner | null = BOTH.find((o) => this.isSpace(o) && f === this.fighter(o)) ?? null;
      if (mine && this.world.scripted(mine)) continue;
      const r = this.bodyR(f), v = this.victims.get(f);
      let moved = false;
      this.world.holdIn(f);
      // Two seams can push against each other, so go round twice.
      for (let pass = 0; pass < (any ? 2 : 1); pass++) for (const o of BOTH) {
        // Unconstricted walks into its own; an ally's cut is for the husks.
        if ((o === mine && this.mastered(o)) || (o === 'npc' && this.api.isInvasion && f === this.api.player)) continue;
        for (const c of this.side(o).cuts) {
          const into = c.nx * f.x + c.ny * f.y - c.c + r * 0.9;
          if (into > 0) { this.nudge(f, -c.nx * into, -c.ny * into); moved = true; }
        }
      }
      for (const k of blocks) {
        if (k.phasing.has(f)) {
          // Walking out of a block it was caught in: free to go, solid again once clear.
          if (!this.blockOverlap(k, f.x, f.y, r)) k.phasing.delete(f);
          continue;
        }
        const n = this.pushOutOfBlock(k, f);
        if (!n) continue;
        moved = true;
        // A bot or husk pressing head-on into a face would stand there forever: slide it round.
        if (f !== this.api.player) {
          const side = (f.x - k.x) * -n.y + (f.y - k.y) * n.x >= 0 ? 1 : -1;
          this.nudge(f, -n.y * side * 2.5, n.x * side * 2.5);
        }
      }
      // The loose cubes give way, unless they are up against something.
      for (const q of this.world.litter) {
        const dx = f.x - q.x, dy = f.y - q.y, d = Math.hypot(dx, dy) || 1, gap = LITTER_HALF + r * 0.82 - d;
        if (gap > 0) { this.nudge(f, (dx / d) * gap, (dy / d) * gap); moved = true; }
      }
      // A cursed body is a cube: nobody walks through it.
      for (const [t] of cursed) {
        if (t === f) continue;
        const dx = f.x - t.x, dy = f.y - t.y, px = CURSE_HALF + r * 0.8 - Math.abs(dx), py = CURSE_HALF + r * 0.8 - Math.abs(dy);
        if (px <= 0 || py <= 0) continue;
        if (px < py) this.nudge(f, (dx < 0 ? -1 : 1) * px, 0); else this.nudge(f, 0, (dy < 0 ? -1 : 1) * py);
        moved = true;
      }
      if (moved && !(mine && this.world.inVoid(f.x, f.y))) {
        // Two cuts can pinch a body into a corner of each: keep it on the floor whatever happens.
        const p = this.clampToArena(f.x, f.y, r);
        if (p.x !== f.x || p.y !== f.y) f.setPosition(p.x, p.y);
      }
      const wedged = blocks.filter((k) => !k.phasing.has(f) && this.blockOverlap(k, f.x, f.y, r * 0.6));
      if (v?.cursed && v.clear) {
        // A cube that does not fit does not go: it stays stuck where it last did.
        if (wedged.length) f.setPosition(v.clear.x, v.clear.y); else v.clear = { x: f.x, y: f.y };
        // Once it is off them, whatever they were stuck in lets them walk out.
      } else for (const k of moved ? wedged : []) k.phasing.add(f);
    }
  }

  /** Gone through the portal. Latched, like Air's cloak. */
  private setHidden(owner: Owner, want: boolean): void {
    const s = this.side(owner);
    if (s.hidden === want) return;
    s.hidden = want;
    const f = this.fighter(owner);
    if (!f) return;
    f.forceInvisible = want;
    f.healthBarGfx.setVisible(!want);
    if (f.active) f.setAlpha(want ? 0 : 1);
  }

  private tickVictims(): void {
    const now = this.now;
    for (const [f, v] of this.victims) {
      if (!f.active) { this.victims.delete(f); continue; }
      if (v.cursed && (now >= v.curseUntil || !this.alive(f))) this.setCursed(f, v, false);
      if (!v.cursed && now >= v.stunUntil) this.victims.delete(f);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;
    const rect = this.api.bounds;
    this.world.draw(t);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      for (const c of s.cuts) {
        const appear = Math.min(1, (now - c.born) / 260);
        const fade = Math.min(1, (c.until - now) / 400);
        drawCut(gg, col, rect, c, t, appear, fade, c.seed);
      }
      if (s.paths) drawRedAir(gg, col, s.paths.home.x, s.paths.home.y, PATHS_R, s.paths.stops, s.paths.done, 1, t);
      const body = f?.body as Body | null;
      if (body && this.alive(f) && !f.forceInvisible && (now < s.rushUntil || s.depth > 0)) drawRush(ag, col, f.x, f.y, body.velocity.x, body.velocity.y, s.depth > 1 ? 1.5 : 1, t);
      if (s.pressAt && owner === 'player') {
        const ptr = this.api.pointer;
        const g = this.cutFor(f, s.pressAt, { x: ptr.worldX, y: ptr.worldY });
        if (g) drawCutPreview(gg, col, rect, g, t);
      }
      if (s.cluster) {
        const c = s.cluster;
        const pulling = now >= c.restUntil;
        const fade = Math.min(1, (c.until - now) / 500);
        drawCluster(gg, col, c.x, c.y, t, pulling, this.clusterReach(owner), (now - c.born) / 260, c.seed, fade);
        if (pulling) {
          for (const tg of this.targetsOf(owner)) {
            const w = c.dwell.get(tg) ?? 0;
            if (w > 0 && Math.hypot(tg.x - c.x, tg.y - c.y) <= this.clusterReach(owner)) {
              drawTether(ag, col, tg.x, tg.y, c.x, c.y, Math.min(1, (PULL_START + PULL_GROW * w) / PULL_MAX), t);
            }
          }
        }
      }
      for (const k of s.blocks) {
        drawBlock(gg, col, k.x, k.y, BLOCK_SIZE, k.rot, t, (now - k.born) / 160, Math.min(1, (k.until - now) / 400), k.red);
      }
      if (s.blitz) drawBlitzTrail(ag, col, s.blitz.trail, t, 1);
      if (s.fadeTrail.length) drawBlitzTrail(ag, col, s.fadeTrail, t, 1 - (now - s.fadeTrailAt) / 400);
      for (const e of s.eruptions) drawEruption(ag, col, e.x, e.y, e.r, (now - e.born) / ERUPT_MS, e.power, e.seed);
      for (const fl of s.flashes) drawSwapFlash(ag, col, fl.x, fl.y, (now - fl.born) / SWAP_FLASH_MS);
      for (const e of s.ricochets) drawRicochet(ag, col, e.x, e.y, (now - e.born) / 260);
      for (const k of s.knives) drawThrownDagger(ag, col, k.x, k.y, Math.atan2(k.vy, k.vx));
      for (const sl of s.slices) {
        const c = Math.cos(sl.ang);
        const sn = Math.sin(sl.ang);
        for (let i = 0; i < sl.last; i++) {
          const k = (now - sl.born - i * SLICE_GAP_MS) / DAGGER_MS;
          const mid = SLICE_FIRST + i * SLICE_STEP;
          drawDagger(ag, col, sl.x + c * mid, sl.y + sn * mid, sl.ang, SLICE_LEN, i / (SLICE_DMG.length - 1), k);
        }
      }
    }

    for (const [f, v] of this.victims) {
      if (!this.alive(f)) continue;
      const col = this.col(v.by);
      if (v.cursed) drawCurse(ag, col, f.x, f.y, CURSE_HALF, (v.curseUntil - now) / v.curseMs, (now - v.curseAt) / 240, t);
      if (now < v.stunUntil) drawStun(ag, col, f.x, f.y, t, Math.min(1, (v.stunUntil - now) / 150));
    }
  }

  private updateAvatars(delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      let ang = f.facingAngle;
      if (owner === 'npc') {
        const t = this.nearestTarget('npc', f.x, f.y) ?? this.api.player;
        if (t) ang = Math.atan2(t.y - f.y, t.x - f.x);
      }
      if (av instanceof SpaceAvatar) { av.frenzy = s.paths ? 1 : 0; av.power = s.blitz || s.paths ? 1 : s.depth / 2; }
      av.setFacing(s.blitz ? s.blitz.ang : this.world.scripted(owner) ? Math.PI / 2 : ang);
      av.setMastered(this.mastered(owner));
      av.setHold(s.blitz ? 'ride' : s.pressAt ? 'draw' : null, s.blitz ? s.blitz.ang : ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The player's keys. Click (hold to keep stabbing), E (drag to cut), R, F, Q. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSpace('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.sides.player;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    this.world.handleKeys();
    if (this.world.scripted('player')) { s.pressAt = null; return; }
    if (s.paths) return;
    if (pointer.leftButtonDown() && !s.blitz) p.castAbility(SPACE_ID.slice, ctx());
    // Constrict is a drag: press marks one end of the seam, release cuts through the cursor.
    if (just(eKey) && p.getCooldownRatio(SPACE_ID.constrict) >= 1) s.pressAt = { x: mouseX, y: mouseY };
    if (s.pressAt && !eKey.isDown) {
      if (!p.castAbility(SPACE_ID.constrict, ctx())) s.pressAt = null;
    }
    if (just(rKey)) p.castAbility(SPACE_ID.swap, ctx());
    if (just(fKey)) {
      if (!s.blitz) p.castAbility(SPACE_ID.blitz, ctx());
      else if (this.up('player', 'f')) this.stopBlitz('player');
    }
    if (just(qKey) && !this.world.owns('player')) p.castAbility(SPACE_ID.reform, ctx());
    if (this.hasPaths('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil, p.stunnedUntil) || !this.castPaths('player'))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  getPlayerSpeedMult(): number { return this.speedFor('player'); }
  getNpcSpeedMult(): number { return this.speedFor('npc'); }

  private speedFor(owner: Owner): number {
    if (!this.isSpace(owner)) return 1;
    const s = this.side(owner);
    return Math.max(DEPTHS[s.depth].speed, this.now < s.rushUntil ? EDGE_RUSH : 1);
  }

  capturesPointer(pointer: Phaser.Input.Pointer): boolean { return this.world.capturesPointer(pointer); }

  /** Blitzing: the player rides the dash. Stunned on someone's cluster: held still. */
  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const v = this.victims.get(this.api.player);
    if (v && this.now < v.stunUntil) return { vx: 0, vy: 0 };
    if (this.world.flying(this.api.player)) return { vx: 0, vy: 0 };
    if (!this.isSpace('player')) return null;
    if (this.world.scripted('player') || this.sides.player.paths) return { vx: 0, vy: 0 };
    const b = this.sides.player.blitz;
    if (!b) return null;
    return { vx: Math.cos(b.ang) * BLITZ_SPEED, vy: Math.sin(b.ang) * BLITZ_SPEED };
  }

  isPlayerControlLost(): boolean {
    const v = this.victims.get(this.api.player);
    return (!!v && this.now < v.stunUntil) || this.world.flying(this.api.player)
      || (this.isSpace('player') && (!!this.sides.player.blitz || !!this.sides.player.paths || this.world.scripted('player')));
  }

  locksNpc(_time: number): boolean {
    if (this.world.flying(this.api.npc)) return true;
    return this.isSpace('npc') && this.simulates('npc') && (!!this.sides.npc.blitz || !!this.sides.npc.paths || this.world.scripted('npc'));
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === SPACE_ID.swap && s.cluster) return 1;
    if (abilityId === SPACE_ID.reform && this.world.owns('player')) return Math.max(0, this.world.stability / STABILITY_MAX);
    if (abilityId === SPACE_ID.constrict && s.cuts.length && !this.up('player', 'e')) return Math.max(0, (s.cuts[0].until - time) / this.cutMs('player'));
    if (abilityId === SPACE_PATHS_ID && this.isSpace('player')) return Phaser.Math.Clamp(1 - (s.pathsReadyAt - time) / PATHS_CD_MS, 0, 1);
    return null;
  }

  /** The cluster and the blocks are made things; a cut is a wound in the floor and stays. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let killed = 0;
    for (const owner of BOTH) {
      if (owner === exceptOwner) continue;
      const s = this.side(owner);
      if (s.cluster && Math.hypot(s.cluster.x - x, s.cluster.y - y) <= radius) {
        report?.(s.cluster.x, s.cluster.y);
        s.cluster = null;
        killed++;
      }
      s.blocks = s.blocks.filter((k) => {
        if (Math.hypot(k.x - x, k.y - y) > radius) return true;
        killed++;
        report?.(k.x, k.y);
        return false;
      });
    }
    return killed;
  }

  /** Online pseudo-casts: `spc-*` only (Gravity owns `space-slash` / `space-slam`). */
  replayNet(id: string): boolean {
    if (!id.startsWith('spc-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    switch (parts[0]) {
      case 'spc-cut': {
        // Their line n·p = c, seen through the mirror x → W − x when the arena is flipped.
        const nx = n(1);
        this.landCut('npc', this.flips ? { nx: -nx, ny: n(2), c: n(3) - nx * this.api.width } : { nx, ny: n(2), c: n(3) });
        break;
      }
      case 'spc-boom':
        this.erupt('npc', this.mx(n(1)), n(2), Phaser.Math.Clamp(n(3), 0, 1), Phaser.Math.Clamp(n(4), 0, 1));
        if (parts[5] === 'x') this.endBlitz('npc');
        else if (this.sides.npc.blitz) { const b = this.sides.npc.blitz; b.born = this.now; b.ang = this.flips ? Math.PI - n(5) : n(5); }
        break;
      case 'spc-stop': this.endBlitz('npc'); break;
      case 'spc-pa': {
        const at = (parts[1] ?? '').split(';').map((q) => { const [x, y] = q.split(',').map(Number); return { x: this.mx(x || 0), y: y || 0 }; });
        if (at.length > 1) this.beginPaths('npc', at[0], at.slice(1, PATHS_MAX + 1));
        break;
      }
      case 'spc-rest': {
        // Our cluster pulled them in on their machine.
        const c = this.sides.player.cluster;
        if (c) { c.restUntil = this.now + this.clusterRest('player'); c.dwell.clear(); }
        if (this.up('player', 'r')) this.curse(this.api.npc, 'player');
        this.stat('player', 'clusterHits');
        break;
      }
      default:
        this.world.replay(parts, this.flips);
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Swap → recast: once the cluster has the target (stunned on it, or dragged next to it), teleport
  //     onto it and arrive on top of them.
  //   Swap → Slice: the cluster drags the target into melee.
  //   Cubical Curse → Blitz: a cursed target is a wall standing on top of itself.
  //   Anything solid → Reformation: a small world is walls all round, so it opens with Blitz ready, and Shatter goes on
  //     for it. By a wall, the cubes outside come through it (`SpaceWorld.bot`).
  //   Cut space → rest: mastered and hurt, or waiting on cooldowns, it steps into its own cut, deepest first.
  //   Surfaces → Thousand Paths: only where there are enough of them to be worth it.
  //   Constrict / Swap blocks → Blitz: a seam or a block is a wall, and a wall close by is a big
  //     eruption — dash at the target when a wall sits just past them.
  //   Constrict → squeeze: seam just past the target shoves them back toward us, into Slice range.

  /** The cluster has them: worth teleporting onto it now. */
  npcSpaceSwapWorth(target: Fighter): boolean {
    const c = this.sides.npc.cluster;
    const n = this.api.npc;
    if (!c || !this.alive(n)) return false;
    if (Math.hypot(n.x - c.x, n.y - c.y) < 110) return false;
    const v = this.victims.get(target);
    if (v && this.now < v.stunUntil + 300) return true;
    return Math.hypot(target.x - c.x, target.y - c.y) < 80;
  }

  /** Where to dash so a wall stops us next to the target early in the dash, or null. */
  npcSpaceBlitzAim(target: Fighter): Pt | null {
    const n = this.api.npc;
    if (!this.alive(n)) return null;
    const r = this.bodyR(n);
    const reach = BLITZ_SPEED * BLITZ_MS / 1000;
    const base = Math.atan2(target.y - n.y, target.x - n.x);
    for (const off of [0, 0.25, -0.25, 0.5, -0.5]) {
      const ang = base + off;
      const d = this.rayToWall(n.x, n.y, ang, r * 0.9, reach, n);
      if (!Number.isFinite(d) || d < 40) continue;
      const ix = n.x + Math.cos(ang) * d;
      const iy = n.y + Math.sin(ang) * d;
      const power = 1 - d / reach;
      if (Math.hypot(target.x - ix, target.y - iy) <= BLITZ_R * 0.8 && power > 0.35) return { x: ix, y: iy };
    }
    return null;
  }

  /** A seam just past the target, square to us: they are shoved back toward us. A drag from a to b. */
  npcSpaceCutLine(target: Fighter): { a: Pt; b: Pt } | null {
    const n = this.api.npc;
    const d = Math.hypot(target.x - n.x, target.y - n.y);
    if (d < 130 || d > 420) return null;
    const ang = Math.atan2(target.y - n.y, target.x - n.x);
    const k = d - 45;
    const mx = n.x + Math.cos(ang) * k;
    const my = n.y + Math.sin(ang) * k;
    const px = -Math.sin(ang) * 80;
    const py = Math.cos(ang) * 80;
    return { a: { x: mx - px, y: my - py }, b: { x: mx + px, y: my + py } };
  }

  /** Where to drop the cluster: between us, near us, so it hauls the target into melee. */
  npcSpaceClusterAt(target: Fighter): Pt | null {
    const n = this.api.npc;
    const d = Math.hypot(target.x - n.x, target.y - n.y);
    if (this.sides.npc.cluster || d > this.clusterReach('npc') + 160) return null;
    const k = Math.min(d * 0.35, 120);
    const ang = Math.atan2(target.y - n.y, target.x - n.x);
    return { x: n.x + Math.cos(ang) * k, y: n.y + Math.sin(ang) * k };
  }

  /** Mastered: the nearest spot inside our own cut space, where they cannot follow. Both cuts at once if they cross. */
  npcSpaceRefuge(): Pt | null {
    const n = this.api.npc, s = this.sides.npc, b = this.api.bounds, now = this.now;
    if (!this.mastered('npc')) return null;
    const cuts = s.cuts.filter((c) => c.until - now > 900);
    let best: Pt | null = null, score = -Infinity;
    for (let gx = 1; gx < 10; gx++) for (let gy = 1; gy < 7; gy++) {
      const x = b.left + (b.width * gx) / 10, y = b.top + (b.height * gy) / 7, d = cuts.filter((c) => c.nx * x + c.ny * y - c.c > 26).length;
      if (!d) continue;
      const v = d * 400 - Math.hypot(x - n.x, y - n.y);
      if (v > score) { score = v; best = { x, y }; }
    }
    return best;
  }

  /** How many daggers Thousand Paths would throw from here. */
  npcSpacePathsWorth(): number { const n = this.api.npc; return this.hasPaths('npc') && this.now >= this.sides.npc.pathsReadyAt ? this.surfaces('npc', n.x, n.y, PATHS_R, this.bodyR(n)).length : 0; }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const blitzReady = b.self.getCooldownRatio(SPACE_ID.blitz) >= 1;
    if (this.world.owns('npc')) this.world.bot(t, b.dist, blitzReady);
    if (s.blitz) {
      // A Kugel Blitz that has run down, or carried us off: get out of it.
      if (s.blitz.kugels > 3 || (s.blitz.kugels > 1 && b.dist > 300)) this.stopBlitz('npc');
      return null;
    }
    if (s.paths || this.world.scripted('npc')) return null;
    // Cut space: in to mend when it is going badly or there is nothing to press, out again when there is.
    const spent = !blitzReady && b.self.getCooldownRatio(SPACE_ID.constrict) < 1;
    const refuge = b.hpRatio < 0.45 || spent ? this.npcSpaceRefuge() : null;
    if (refuge) b.moveToward(refuge.x, refuge.y, 24);

    if (!b.skipSpecials) {
      if (this.npcSpaceSwapWorth(t)) { const c = cast(SPACE_ID.swap); if (c) return c; }
      const ways = this.npcSpacePathsWorth();
      if (ways >= 3 && b.dist < 420 && Date.now() >= Math.max(b.self.silencedUntil, b.self.disarmedUntil) && this.castPaths('npc')) return SPACE_PATHS_ID;
      const blitz = this.npcSpaceBlitzAim(t);
      if (blitz) { const c = cast(SPACE_ID.blitz, blitz.x, blitz.y); if (c) return c; }
      if (!this.world.owns('npc') && (blitzReady || b.hpRatio < 0.5)) { const c = cast(SPACE_ID.reform); if (c) return c; }
      if (b.self.getCooldownRatio(SPACE_ID.constrict) >= 1) {
        const line = this.npcSpaceCutLine(t);
        if (line) {
          s.pressAt = line.a;
          const c = cast(SPACE_ID.constrict, line.b.x, line.b.y);
          s.pressAt = null;
          if (c) return c;
        }
      }
      const at = this.npcSpaceClusterAt(t);
      if (at) { const c = cast(SPACE_ID.swap, at.x, at.y); if (c) return c; }
    }
    if (b.dist < 175) return cast(SPACE_ID.slice);
    return null;
  }
}
