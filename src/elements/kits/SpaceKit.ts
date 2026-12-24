import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  SpaceAvatar, SpaceColorFn, CutGeom, CrumpleSlash,
  cutPolygon, drawBlitzTrail, drawBlock, drawCluster, drawCrumple, drawCrumpled, drawCut, drawCutPreview,
  drawDagger, drawEruption, drawStun, drawSwapFlash, drawTether,
} from './SpaceVisuals';
import { BaseAvatar } from './ElementVisuals';

type Body = Phaser.Physics.Arcade.Body;
const BOTH: Owner[] = ['player', 'npc'];

export const SPACE_ELEMENT_ID = 'space';
export const SPACE_ID = {
  slice: 'space-slice',
  constrict: 'space-constrict',
  swap: 'space-swap',
  blitz: 'space-blitz',
  crumple: 'space-crumple',
};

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

// ── Crumple (Q) ───────────────────────────────────────────────────────────────
const CRUMPLE_MS = 5000;
const CRUMPLE_R = 165;
const CRUMPLE_DPS = 34;
const CRUMPLE_TICK_MS = 200;
/** The caster's walk speed inside the frenzy. */
const CRUMPLE_SPEED = 0.15;
const CRUMPLE_SLASH_EVERY = 110;
const CRUMPLE_SLASH_MS = 260;
/** Hitbox shrink per second inside the circle; recovers at SHRINK_RECOVER once out. */
const SHRINK_RATE = 0.09;
const SHRINK_MAX = 0.4;
const SHRINK_RECOVER = 0.15;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Rebound: Blitz comes off a wall and goes again. */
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
interface Slice { x: number; y: number; ang: number; born: number; struck: number }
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
interface Blitz { ang: number; born: number; trail: Pt[]; lastX: number; lastY: number; struck: boolean; bounces: number }
interface Eruption { x: number; y: number; r: number; power: number; born: number; seed: number }
interface Flash { x: number; y: number; born: number }

interface Side {
  slices: Slice[];
  cut: Cut | null;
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
  crumpleUntil: number;
  crumpleBorn: number;
  crumpleTick: number;
  crumpleSlashClock: number;
  slashes: CrumpleSlash[];
  /** Latched `forceInvisible`: the Space user is gone from the floor while Crumple slashes. */
  hidden: boolean;
}

const makeSide = (): Side => ({
  slices: [], cut: null, pressAt: null, cluster: null, blocks: [], blitz: null, fadeTrail: [], fadeTrailAt: 0,
  eruptions: [], flashes: [], crumpleUntil: 0, crumpleBorn: 0, crumpleTick: 0, crumpleSlashClock: 0, slashes: [],
  hidden: false,
});

interface Victim {
  /** Body crumple, 0 … SHRINK_MAX. */
  shrink: number;
  /** The factor this kit currently has in the body's `spaceSizeMult` (sprite, rig and hitbox). */
  applied: number;
  stunUntil: number;
  /** Who stunned them (for the stun glyph's colour). */
  by: Owner;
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
 * - **Crumple** — a circle of squares around you and a frenzy of slashes across it: constant damage,
 *   you barely move, and anyone in it has their hitbox folded smaller.
 *
 * Online: each sim moves only its own bodies (pull, shove, blocks, stun on the local player); the
 * owner's sim decides damage. Cuts and eruptions travel as `spc-*` relays — never `space-*`, which
 * Gravity's Space Slash / Space Slam already use.
 */
export class SpaceKit implements KitModule {
  readonly id = SPACE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: SpaceColorFn;
  private readonly ncol: SpaceColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private t = 0;
  private scalerShutdownHooked = false;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  /**
   * Crumpled bodies shrink their whole character, not just the sprite: every element's rig is
   * its own kit's, so the shrink reaches it through `BaseAvatar.rigScalers`, matched by the
   * rig's anchor point (the same tolerance ArenaScene's Quantum rig filter uses).
   */
  private readonly rigScaler = (x: number, y: number): number => {
    let best = 1;
    let bestD = Infinity;
    for (const [f, v] of this.victims) {
      if (v.applied >= 1 || !f.active) continue;
      const dx = Math.abs(x - f.x);
      const dy = Math.abs(y - f.y);
      if (dx > 3 || dy > 48) continue;
      if (dx + dy < bestD) { bestD = dx + dy; best = v.applied; }
    }
    return best;
  };

  private hookRigScaler(): void {
    BaseAvatar.rigScalers.add(this.rigScaler);
    if (this.scalerShutdownHooked) return;
    this.scalerShutdownHooked = true;
    this.api.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      BaseAvatar.rigScalers.delete(this.rigScaler);
      this.scalerShutdownHooked = false;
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
  private mirrorX(x: number): number { return this.api.width - x; }

  private isSpace(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === SPACE_ELEMENT_ID : this.api.npcElementId === SPACE_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'rebound' | 'tesseract' | 'vise'): boolean {
    return this.api.hasFocus(owner, `space-${name}`);
  }
  private clusterReach(owner: Owner): number { return this.focus(owner, 'tesseract') ? TESSERACT_REACH : CLUSTER_REACH; }
  private clusterRest(owner: Owner): number { return this.focus(owner, 'tesseract') ? TESSERACT_REST_MS : CLUSTER_REST_MS; }
  private cutMs(owner: Owner): number { return this.focus(owner, 'vise') ? VISE_MS : CUT_MS; }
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
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Space hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private victim(f: Fighter, by: Owner): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = { shrink: 0, applied: 1, stunUntil: 0, by };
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
      const c = this.side(o).cut;
      if (c && now < c.until) out.push(c);
    }
    return out;
  }

  private liveBlocks(): Block[] {
    return [...this.sides.player.blocks, ...this.sides.npc.blocks];
  }

  /** Is a circle of radius `r` at (x, y) up against something solid? */
  private wallAt(x: number, y: number, r: number): boolean {
    const b = this.api.bounds;
    if (x - r < b.left + 2 || x + r > b.right - 2 || y - r < b.top + 2 || y + r > b.bottom - 2) return true;
    for (const c of this.liveCuts()) if (c.nx * x + c.ny * y - c.c > -r) return true;
    for (const k of this.liveBlocks()) if (this.blockOverlap(k, x, y, r)) return true;
    return false;
  }

  /** How far a circle of radius `r` from (x, y) can travel along `ang` before it meets a wall (≤ max). */
  private rayToWall(x: number, y: number, ang: number, r: number, max: number): number {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    for (let d = 0; d <= max; d += 10) if (this.wallAt(x + c * d, y + s * d, r)) return d;
    return Infinity;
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
    this.side(owner).slices.push({ x: f.x, y: f.y, ang, born: this.now, struck: 0 });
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
    if (cutPolygon(rect, { nx, ny, c }).length < 3) return null;
    return { nx, ny, c };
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
    s.cut = { ...geom, born: this.now, until: this.now + this.cutMs(owner), seed: Math.random() * 100, nextGrind: this.now + VISE_GRIND_MS };
    const seg = cutPolygon(this.api.bounds, geom);
    const mid = seg.length ? seg[0] : { x: this.fighter(owner).x, y: 0 };
    this.sfx(owner, 'space-slash', mid.x, 0.8, 0.8);
    // Whoever the seam lands on is cut, and thrown out of the severed side (the clamp moves them).
    for (const t of this.targetsOf(owner)) {
      if (geom.nx * t.x + geom.ny * t.y - geom.c > -this.bodyR(t)) this.hit(owner, t, CUT_DMG);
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
    s.blitz = { ang, born: this.now, trail: [{ x: f.x, y: f.y }], lastX: f.x, lastY: f.y, struck: false, bounces: this.focus(owner, 'rebound') ? REBOUND_BOUNCES : 0 };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'zap', f.x, 0.8, 0.7);
  }

  /** The dash met a wall `elapsed` ms in: lightning erupts, harder the earlier it came. */
  private erupt(owner: Owner, x: number, y: number, power: number): void {
    const s = this.side(owner);
    s.eruptions.push({ x, y, r: splashOf(this.fighter(owner), BLITZ_R) * (0.75 + 0.25 * power), power, born: this.now, seed: Math.random() * 50 });
    this.sfx(owner, power > 0.5 ? 'thunder' : 'explosion-medium', x, 1, 0.5 + 0.4 * power);
    this.api.scene.cameras.main.shake(140 + 160 * power, 0.004 + 0.008 * power);
    if (!this.simulates(owner)) return;
    const dmg = this.blitzDmg(owner, power);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= splashOf(this.fighter(owner), BLITZ_R) + this.bodyR(t)) this.hit(owner, t, dmg);
    }
    this.relay(owner, `spc-boom:${Math.round(x)}:${Math.round(y)}:${power.toFixed(2)}`);
  }

  private endBlitz(owner: Owner): void {
    const s = this.side(owner);
    if (!s.blitz) return;
    s.fadeTrail = s.blitz.trail;
    s.fadeTrailAt = this.now;
    s.blitz = null;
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
      if (!this.wallAt(f.x + Math.cos(a) * reach, f.y + Math.sin(a) * reach, 2)) continue;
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

  doCrumple(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.crumpleBorn = this.now;
    s.crumpleUntil = this.now + CRUMPLE_MS;
    s.crumpleTick = 0;
    s.crumpleSlashClock = 0;
    s.slashes = [];
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'blink', f.x, 0.7, 0.8);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const [f, v] of this.victims) this.applyShrink(f, v, 0);
    this.victims.clear();
    for (const o of BOTH) this.setHidden(o, false);
    BaseAvatar.rigScalers.delete(this.rigScaler);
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
    return !!(s.slices.length || s.cut || s.cluster || s.blocks.length || s.blitz || s.eruptions.length
      || s.flashes.length || s.fadeTrail.length || this.now < s.crumpleUntil || s.slashes.length);
  }

  private idle(): boolean {
    if (this.isSpace('player') || this.isSpace('npc')) return false;
    if (this.victims.size || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx || this.airGfx) {
        for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
        this.groundGfx = this.airGfx = null;
      }
      BaseAvatar.rigScalers.delete(this.rigScaler);
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.hookRigScaler();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isSpace(owner) && this.alive(this.fighter(owner));
      if (!live) {
        const s = this.side(owner);
        s.pressAt = null;
        if (s.blitz) this.endBlitz(owner);
        s.crumpleUntil = 0;
      }
      this.tickSlices(owner);
      this.tickCluster(owner, dt);
      this.tickBlocks(owner);
      this.tickBlitz(owner);
      this.tickCrumple(owner, dt);
      this.setHidden(owner, live && this.now < this.side(owner).crumpleUntil);
      this.tickEffects(owner);
    }
    for (const owner of BOTH) this.tickVise(owner, dt);
    this.enforceWalls();
    this.tickVictims(dt);
    this.draw();
    this.updateAvatars(delta);
  }

  private tickSlices(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const sl of s.slices) {
      while (sl.struck < SLICE_DMG.length && now - sl.born >= sl.struck * SLICE_GAP_MS) {
        const i = sl.struck++;
        const mid = SLICE_FIRST + i * SLICE_STEP;
        const c = Math.cos(sl.ang);
        const sn = Math.sin(sl.ang);
        const ax = sl.x + c * (mid - SLICE_LEN / 2);
        const ay = sl.y + sn * (mid - SLICE_LEN / 2);
        const bx = sl.x + c * (mid + SLICE_LEN / 2);
        const by = sl.y + sn * (mid + SLICE_LEN / 2);
        if (i > 0) this.sfx(owner, 'stab', ax, 1.25 + i * 0.12, 0.25);
        for (const t of this.targetsOf(owner)) {
          if (this.segDist(t.x, t.y, ax, ay, bx, by) <= this.bodyR(t) + SLICE_PAD) this.hit(owner, t, SLICE_DMG[i] * (this.focus(owner, 'tesseract') ? TESSERACT_SLICE_MULT : 1));
        }
      }
    }
    s.slices = s.slices.filter((sl) => now - sl.born < SLICE_GAP_MS * SLICE_DMG.length + DAGGER_MS);
  }

  private tickCluster(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const c = s.cluster;
    if (!c) return;
    const now = this.now;
    if (now >= c.until || !this.isSpace(owner)) { s.cluster = null; return; }
    if (now < c.restUntil) return;
    for (const t of this.targetsOf(owner)) {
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
    // A wall just ahead (or we stopped dead against one): erupt.
    const r = this.bodyR(f);
    const aheadX = f.x + Math.cos(b.ang) * 8;
    const aheadY = f.y + Math.sin(b.ang) * 8;
    const stalled = elapsed > 80 && Math.hypot(f.x - b.lastX, f.y - b.lastY) < 1.5;
    // A Constrict seam or a Swap block is not a physics wall: the dash carries the body into it
    // and `enforceWalls` pushes it back out afterwards, so by now we may already be inside — or,
    // on a long frame or a glancing pass over a block's corner, already out the other side. So
    // sweep the whole step since last frame: meeting a wall anywhere on it counts, as long as the
    // step started clear (one we were already brushing — dashing along it, or away — does not).
    const wr = r * 0.9;
    const wasClear = !this.wallAt(b.lastX, b.lastY, wr);
    if (wasClear) {
      const sx = f.x - b.lastX;
      const sy = f.y - b.lastY;
      const n = Math.max(1, Math.ceil(Math.hypot(sx, sy) / 6));
      for (let i = 1; i <= n && !b.struck; i++) {
        if (this.wallAt(b.lastX + (sx * i) / n, b.lastY + (sy * i) / n, wr)) b.struck = true;
      }
    }
    b.lastX = f.x;
    b.lastY = f.y;
    // A wall just ahead of a body standing clear: the arena edge, which physics stops us short of.
    if (this.wallAt(aheadX, aheadY, wr) && !this.wallAt(f.x, f.y, wr)) b.struck = true;
    // Latched: a wall met in the first few ms still erupts once the dash is under way.
    if (elapsed > 30 && (b.struck || stalled)) {
      const power = 1 - Phaser.Math.Clamp(elapsed / BLITZ_MS, 0, 1);
      this.erupt(owner, f.x + Math.cos(b.ang) * r, f.y + Math.sin(b.ang) * r, power);
      if (b.bounces > 0) this.bounceBlitz(owner, b);
      else this.endBlitz(owner);
      return;
    }
    if (elapsed >= BLITZ_MS) this.endBlitz(owner);
  }

  private tickCrumple(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    s.slashes = s.slashes.filter((sl) => now - sl.born < CRUMPLE_SLASH_MS);
    if (now >= s.crumpleUntil) return;
    const f = this.fighter(owner);
    // The frenzy: a new chord across the circle every beat.
    s.crumpleSlashClock += dt * 1000;
    while (s.crumpleSlashClock >= CRUMPLE_SLASH_EVERY) {
      s.crumpleSlashClock -= CRUMPLE_SLASH_EVERY;
      const a0 = Math.random() * Math.PI * 2;
      const a1 = a0 + Math.PI * (0.55 + Math.random() * 0.9);
      const r = CRUMPLE_R * 0.95;
      s.slashes.push({
        ax: f.x + Math.cos(a0) * r, ay: f.y + Math.sin(a0) * r,
        bx: f.x + Math.cos(a1) * r, by: f.y + Math.sin(a1) * r, born: now,
      });
      if (Math.random() < 0.4) this.sfx(owner, 'slash', f.x, 1.2 + Math.random() * 0.4, 0.22);
    }
    const inside = this.targetsOf(owner).filter((t) => Math.hypot(t.x - f.x, t.y - f.y) <= CRUMPLE_R + this.bodyR(t) * 0.5);
    for (const t of inside) {
      const v = this.victim(t, owner);
      v.by = owner;
      // The recovery in tickVictims runs every frame too, so add it back on top of the rate.
      v.shrink = Math.min(SHRINK_MAX, v.shrink + (SHRINK_RATE + SHRINK_RECOVER) * dt);
    }
    s.crumpleTick += dt * 1000;
    while (s.crumpleTick >= CRUMPLE_TICK_MS) {
      s.crumpleTick -= CRUMPLE_TICK_MS;
      for (const t of inside) this.hit(owner, t, CRUMPLE_DPS * (CRUMPLE_TICK_MS / 1000));
    }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.eruptions = s.eruptions.filter((e) => now - e.born < ERUPT_MS);
    s.flashes = s.flashes.filter((e) => now - e.born < SWAP_FLASH_MS);
    if (s.fadeTrail.length && now - s.fadeTrailAt > 400) s.fadeTrail = [];
    if (s.cut && now >= s.cut.until) s.cut = null;
  }

  /** Vise: the seam slides toward its caster's side, and grinds whoever it is pressed against. */
  private tickVise(owner: Owner, dt: number): void {
    const cut = this.side(owner).cut;
    if (!cut || this.now >= cut.until || !this.focus(owner, 'vise')) return;
    const rect = this.api.bounds;
    const next = { nx: cut.nx, ny: cut.ny, c: cut.c - VISE_CREEP * dt };
    if (this.polyArea(cutPolygon(rect, next)) <= rect.width * rect.height * CUT_MAX_FRAC) cut.c = next.c;
    if (this.now < cut.nextGrind) return;
    cut.nextGrind = this.now + VISE_GRIND_MS;
    for (const t of this.targetsOf(owner)) {
      if (rect.contains(t.x, t.y) && cut.nx * t.x + cut.ny * t.y - cut.c > -(this.bodyR(t) + 6)) this.hit(owner, t, VISE_GRIND_DMG);
    }
  }

  /** Nobody stands in a severed slice of the arena, nor inside a block. */
  private enforceWalls(): void {
    const cuts = this.liveCuts();
    const blocks = this.liveBlocks();
    if (!cuts.length && !blocks.length) return;
    const rect = this.api.bounds;
    for (const f of this.localBodies()) {
      // Only bodies on this floor (an Invasion husk in another room can sit outside the bounds).
      if (!rect.contains(f.x, f.y)) continue;
      const r = this.bodyR(f);
      let moved = false;
      for (const c of cuts) {
        const into = c.nx * f.x + c.ny * f.y - c.c + r * 0.9;
        if (into > 0) { this.nudge(f, -c.nx * into, -c.ny * into); moved = true; }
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
      if (!moved) continue;
      // Two cuts can pinch a body into a corner of each: keep it on the floor whatever happens.
      const p = this.clampToArena(f.x, f.y, r);
      if (p.x !== f.x || p.y !== f.y) f.setPosition(p.x, p.y);
      // Still inside a block after all that (wedged against a wall, a seam or another block):
      // let it walk out of that block rather than be squeezed back and forth.
      for (const k of blocks) if (this.blockOverlap(k, f.x, f.y, r * 0.6)) k.phasing.add(f);
    }
  }

  /** The body folds smaller — sprite, hitbox, and (through `rigScaler`) the character rig. */
  private applyShrink(f: Fighter, v: Victim, shrink: number): void {
    const want = shrink <= 0 ? 1 : 1 - shrink;
    if (Math.abs(want - v.applied) < 0.01 && !(want === 1 && v.applied !== 1)) return;
    f.spaceSizeMult = want;
    v.applied = want;
    if (f.active && f.body) f.applySizeMult();
  }

  /** Crumple: the Space user is off the floor, doing the slashing. Latched, like Air's cloak. */
  private setHidden(owner: Owner, want: boolean): void {
    const s = this.side(owner);
    if (s.hidden === want) return;
    s.hidden = want;
    const f = this.fighter(owner);
    if (!f) return;
    f.forceInvisible = want;
    if (f.active) f.setAlpha(want ? 0 : 1);
  }

  private tickVictims(dt: number): void {
    const now = this.now;
    for (const [f, v] of this.victims) {
      if (!f.active) { this.victims.delete(f); continue; }
      v.shrink = Math.max(0, v.shrink - SHRINK_RECOVER * dt);
      this.applyShrink(f, v, v.shrink);
      if (v.shrink <= 0 && v.applied === 1 && now >= v.stunUntil) this.victims.delete(f);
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

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      if (s.cut) {
        const appear = Math.min(1, (now - s.cut.born) / 260);
        const fade = Math.min(1, (s.cut.until - now) / 400);
        drawCut(gg, col, rect, s.cut, t, appear, fade, s.cut.seed);
      }
      if (s.pressAt && owner === 'player') {
        const ptr = this.api.pointer;
        const g = this.cutFor(f, s.pressAt, { x: ptr.worldX, y: ptr.worldY });
        if (g) drawCutPreview(gg, col, rect, g, t);
      }
      if (now < s.crumpleUntil && this.alive(f)) {
        const a = Math.min(1, (now - s.crumpleBorn) / 200, (s.crumpleUntil - now) / 300);
        drawCrumple(gg, col, f.x, f.y, CRUMPLE_R, t, s.slashes, now, CRUMPLE_SLASH_MS, a);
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
      for (const sl of s.slices) {
        const c = Math.cos(sl.ang);
        const sn = Math.sin(sl.ang);
        for (let i = 0; i < SLICE_DMG.length; i++) {
          const k = (now - sl.born - i * SLICE_GAP_MS) / DAGGER_MS;
          const mid = SLICE_FIRST + i * SLICE_STEP;
          drawDagger(ag, col, sl.x + c * mid, sl.y + sn * mid, sl.ang, SLICE_LEN, i / (SLICE_DMG.length - 1), k);
        }
      }
    }

    for (const [f, v] of this.victims) {
      if (!this.alive(f)) continue;
      const col = this.col(v.by);
      if (v.shrink > 0.01) drawCrumpled(ag, col, f.x, f.y, v.shrink / SHRINK_MAX, t);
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
      const crumpling = now < s.crumpleUntil;
      if (av instanceof SpaceAvatar) av.frenzy = crumpling ? 1 : 0;
      av.setFacing(s.blitz ? s.blitz.ang : ang);
      av.setMastered(false);
      av.setHold(s.blitz ? 'ride' : s.pressAt ? 'draw' : crumpling ? 'spray' : null, s.blitz ? s.blitz.ang : ang);
      // In the frenzy the Space user is gone: they are the slashes.
      av.update(delta, f.x, f.y, crumpling || f.forceInvisible ? 0 : f.alpha);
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
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && !s.blitz) p.castAbility(SPACE_ID.slice, ctx());
    // Constrict is a drag: press marks one end of the seam, release cuts through the cursor.
    if (just(eKey) && p.getCooldownRatio(SPACE_ID.constrict) >= 1) s.pressAt = { x: mouseX, y: mouseY };
    if (s.pressAt && !eKey.isDown) {
      if (!p.castAbility(SPACE_ID.constrict, ctx())) s.pressAt = null;
    }
    if (just(rKey)) p.castAbility(SPACE_ID.swap, ctx());
    if (just(fKey) && !s.blitz) p.castAbility(SPACE_ID.blitz, ctx());
    if (just(qKey) && this.now >= s.crumpleUntil) p.castAbility(SPACE_ID.crumple, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedFor('player'); }
  getNpcSpeedMult(): number { return this.speedFor('npc'); }

  private speedFor(owner: Owner): number {
    return this.isSpace(owner) && this.now < this.side(owner).crumpleUntil ? CRUMPLE_SPEED : 1;
  }

  /** Blitzing: the player rides the dash. Stunned on someone's cluster: held still. */
  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const v = this.victims.get(this.api.player);
    if (v && this.now < v.stunUntil) return { vx: 0, vy: 0 };
    if (!this.isSpace('player')) return null;
    const b = this.sides.player.blitz;
    if (!b) return null;
    return { vx: Math.cos(b.ang) * BLITZ_SPEED, vy: Math.sin(b.ang) * BLITZ_SPEED };
  }

  isPlayerControlLost(): boolean {
    const v = this.victims.get(this.api.player);
    return (!!v && this.now < v.stunUntil) || (this.isSpace('player') && !!this.sides.player.blitz);
  }

  locksNpc(_time: number): boolean {
    return this.isSpace('npc') && this.simulates('npc') && !!this.sides.npc.blitz;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === SPACE_ID.swap && s.cluster) return 1;
    if (abilityId === SPACE_ID.crumple && time < s.crumpleUntil) return (s.crumpleUntil - time) / CRUMPLE_MS;
    if (abilityId === SPACE_ID.constrict && s.cut && time < s.cut.until) return (s.cut.until - time) / this.cutMs('player');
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
        // Their line n·p = c, seen through the mirror x → W − x.
        const nx = n(1);
        this.landCut('npc', { nx: -nx, ny: n(2), c: n(3) - nx * this.api.width });
        break;
      }
      case 'spc-boom':
        this.erupt('npc', this.mirrorX(n(1)), n(2), Phaser.Math.Clamp(n(3), 0, 1));
        if (this.sides.npc.blitz && this.sides.npc.blitz.bounces > 0) this.bounceBlitz('npc', this.sides.npc.blitz);
        else this.endBlitz('npc');
        break;
      case 'spc-rest': {
        // Our cluster pulled them in on their machine.
        const c = this.sides.player.cluster;
        if (c) { c.restUntil = this.now + this.clusterRest('player'); c.dwell.clear(); }
        break;
      }
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Swap → recast: once the cluster has the target (stunned on it, or dragged next to it), teleport
  //     onto it and arrive on top of them.
  //   Swap → Crumple / Slice: the cluster drags the target into melee, which is where both live.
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
      const d = this.rayToWall(n.x, n.y, ang, r * 0.9, reach);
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

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const now = this.now;
    if (s.blitz) return null;
    if (now < s.crumpleUntil) {
      // Drag the circle onto them, and stab while it runs.
      b.moveToward(t.x, t.y, 20);
      return b.dist < 170 ? cast(SPACE_ID.slice) : null;
    }

    if (!b.skipSpecials) {
      if (this.npcSpaceSwapWorth(t)) { const c = cast(SPACE_ID.swap); if (c) return c; }
      if (b.dist < CRUMPLE_R * 0.75) { const c = cast(SPACE_ID.crumple); if (c) return c; }
      const blitz = this.npcSpaceBlitzAim(t);
      if (blitz) { const c = cast(SPACE_ID.blitz, blitz.x, blitz.y); if (c) return c; }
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
