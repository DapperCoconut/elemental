import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { Projectile } from '../../combat/Projectile';
import { BodySection } from '../../entities/BodySection';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  OB, ObsidianAvatar, ObsidianColorFn, drawEagle, drawEyeMark, drawPerchBeam, drawSlash, drawSpark,
} from './ObsidianVisuals';
import { BROOD_CD_MS, BROOD_ID, BROOD_MS, ObsidianBrood } from './ObsidianBrood';
import {
  OBU, QUIVER, TIP_COLOR, Tip, drawHoming, drawNet, drawQuiverFan, drawStray, drawTip, drawWeakSpot,
} from './ObsidianUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const OBSIDIAN_ELEMENT_ID = 'obsidian';
export const OBSIDIAN_ID = {
  arrow: 'obsidian-arrow',
  perch: 'obsidian-perch',
  molt: 'obsidian-molt',
  become: 'obsidian-become',
  watch: 'obsidian-watch',
};

export const TEX_OBS_ARROW = 'proj-obs-arrow';
export const TEX_OBS_SHARD = 'proj-obs-shard';

// ── Passive: Eagle Eyed ───────────────────────────────────────────────────────
/** How far in from the arena's edge the eagle circles. */
const EAGLE_INSET = 34;
const EAGLE_SPEED = 135;
const EAGLE_MAX_SHARDS = 3;
const CATCH_R = 32;
/** They Watch On: the eagles are easier to feed. */
const CATCH_R_WATCH = 52;
/** An enemy this close to an eagle with shards gets them thrown at it. */
const GUARD_R = 140;
const GUARD_PER_SHARD = 3;
const GUARD_DMG = 4;
const GUARD_SPEED = 520;
const GUARD_SPREAD = 0.32;
const GUARD_CD_MS = 900;
const GUARD_LIFE_MS = 900;
/** A guard shard must be this old before another eagle may catch it. */
const GUARD_CATCH_AFTER_MS = 120;

// ── Click: the bow ────────────────────────────────────────────────────────────
const DRAW_MS = 1000;
const ARROW_DMG = 6;
const ARROW_DMG_FULL = 20;
const ARROW_SPEED = 640;
const ARROW_SPEED_FULL = 1150;
const ARROW_LIFE_MS = 1500;

// ── Eye mark: homing ──────────────────────────────────────────────────────────
const EYE_MS = 5000;
/** Your shots within this range of a marked foe bend onto it. */
const HOME_R = 140;
/** Radians per second a homing shot can turn. */
const HOME_TURN = 5;

// ── E: Perch ──────────────────────────────────────────────────────────────────
const PERCH_MS = 3000;
/** Half the cone's angle: half a degree all told. */
const PERCH_HALF_ANG = (0.5 * Math.PI / 180) / 2;
const SWOOP_RANGE = 560;
const SWOOP_SPEED = 600;
const SWOOP_BACK_SPEED = 520;
const SWOOP_DMG = 6;
const SWOOP_DMG_PER_SHARD = 2;
const SWOOP_CD_MS = 1800;
const SWOOP_TIMEOUT_MS = 1600;

// ── R: Molt ───────────────────────────────────────────────────────────────────
const MOLT_MS = 2000;
const MOLT_GAP_MS = 80;
/** Blade streams per maelstrom, evenly spaced. */
const MOLT_ARMS = 3;
/** Radians per millisecond the maelstrom's arms turn. */
const MOLT_SPIN = 0.0042;
const MOLT_DMG = 2;
const MOLT_SPEED = 330;
const MOLT_LIFE_MS = 800;
/** One enemy is cut by at most one molted blade this often, however many birds are molting over them. */
const MOLT_HIT_GAP_MS = 110;

// ── F: Become ─────────────────────────────────────────────────────────────────
const BOOST_MS = 2500;
const BOOST_MULT = 1.25;
const SLASH_R = 110;
const SLASH_DMG = 8;
const SLASH_DMG_PER_SHARD = 4;
const SLASH_HOLD_MS = 380;

// ── Q: They Watch On ──────────────────────────────────────────────────────────
const WATCH_MS = 12000;
const WATCH_EAGLES = 4;
/** Four eagles each hit this hard. */
const WATCH_MULT = 0.65;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Falconer: the eagle circles its archer, a little fuller. */
const FALCON_ORBIT_R = 110;
const FALCON_SHARDS = 4;
const FALCON_ARROW_MULT = 0.75;
/** Longbow: weak when hurried, and a full draw marks. */
const LONGBOW_DMG = 4;
const LONGBOW_DMG_FULL = 30;
const LONGBOW_EYE_MS = 3000;
const LONGBOW_SHARDS = 1;
/** A bot has no string to pull, so under Longbow it waits out the draw. */
const LONGBOW_BOT_GAP_MS = 1150;
/** Switchblade: slash where you land as well. */
const SWITCH_BOOST_MS = 4000;
const SWITCH_PERCH_MS = 2000;

// ── Click+: Loaded Quiver ─────────────────────────────────────────────────────
const TIP_MULT: Record<Tip, number> = { plain: 1, scorch: 1, shrapnel: 0.75, trap: 0.8 };
const BURN_DMG = 2, BURN_TICK_MS = 500, BURN_MS = 3000, BURN_SHARD_MS = 1500;
/** Shrapnel: the arrowhead breaks into this many, 1 damage each on a tap and 3 at full draw. */
const SPLIT_N = 3, SPLIT_SPREAD = 0.42, SPLIT_SPEED = 480, SPLIT_LIFE_MS = 520;
const NET_HALF = 65, NET_HALF_SMALL = 42, NET_MS = 2500, NET_SLOW = 0.6, NET_MAX = 3;
const FAN_MS = 1100;

// ── E+: Falconry ──────────────────────────────────────────────────────────────
const RIDE_MS = 6000;
const RIDE_SHARDS = 2, RIDE_SHARD_DMG = 3;

// ── R+: Recall ────────────────────────────────────────────────────────────────
/** A shard that hits nobody stays where it came down this long. */
const STRAY_MS = 4000;
const STRAY_MAX = 60;
const RECALL_DMG = 2;
/** One enemy is cut by at most this many shards per Recall. */
const RECALL_HITS = 8;
const RECALL_GAP_MS = 1000;
/** Shards home for one back in the beak, and the most one Recall gives. */
const RECALL_PER_SHARD = 6, RECALL_STOCK = 2;

// ── F+: Animorph ──────────────────────────────────────────────────────────────
const FORM_MS = 6000, FORM_SWITCH_MS = 4000, FORM_SPEED = 1.12;
const LINE_ARM_MS = 350, LINE_MS = 3000, LINE_EYE_MS = 8000, LINE_SHARDS = 6, LINE_DMG = 3;
const OWN_MOLT_MS = 1500, OWN_MOLT_GAP_MS = 100;

// ── Q+: Divebomb ──────────────────────────────────────────────────────────────
const DIVE_SPEED = 560, DIVE_COMMIT_R = 130, DIVE_BLAST_R = 62, DIVE_DMG = 7, DIVE_SHARDS = 8, DIVE_SHARD_DMG = 2, DIVE_SHARD_HITS = 3, DIVE_MS = 1900;

// ── Mastery: Crow's Cry ───────────────────────────────────────────────────────
const MASK_OFF_MS = 20000, MASK_SHARDS = 7, MASK_DMG = 4;
const WEAK_MULT = 1.5, WEAK_HALF = 0.55, WEAK_MOVE_MS = 5000;
const BARRAGE_GAP_MS = 60, BARRAGE_SPEED = 620, BARRAGE_LIFE_MS = 750;
/** Become while the brood is out: small birds, small cuts. */
const BROOD_SLASH_R = 80, BROOD_SLASH_DMG = 6;

const TIP_NAMES: Record<Tip, string> = { plain: 'Obsidian Arrow', scorch: 'Scorching Arrow', shrapnel: 'Shrapnel Arrow', trap: 'Trap Arrow' };

type EagleState = 'patrol' | 'swoop' | 'return' | 'slash';

interface Eagle {
  owner: Owner;
  /** 0 is the eagle you always have; the rest come from They Watch On. */
  idx: number;
  /** Distance along the perimeter path. */
  s: number;
  x: number; y: number;
  dir: number;
  flap: number;
  shards: number;
  /** What each held shard was cut from; a gap is a plain one. */
  tips: Tip[];
  /** E+: sitting on its archer until then. */
  rideUntil: number;
  state: EagleState;
  target: Fighter | null;
  stateUntil: number;
  perchUntil: number;
  perchStart: number;
  perchX: number; perchY: number;
  nextSwoopAt: number;
  nextGuardAt: number;
  molt: { start: number; until: number; nextAt: number; spin: number; count: number; tips: Tip[] } | null;
  slashAt: number;
  slashPower: number;
  caughtAt: number;
  born: number;
  seed: number;
}

/** `loose`: any other thrown shard. No eagle catches those. */
type ShotKind = 'arrow' | 'guard' | 'molt' | 'loose';

interface Shot {
  p: Projectile;
  owner: Owner;
  kind: ShotKind;
  dieAt: number;
  bornAt: number;
  px: number; py: number;
  from: Eagle | null;
  tip: Tip;
  dmg: number;
  /** Draw it was loosed at (arrows). */
  k: number;
  pierce: boolean;
  /** Recall takes it back to the archer rather than to a bird. */
  mine: boolean;
  hit: Set<Fighter>;
  /** Divebomb: how many of the same burst each body has taken already. */
  burst: Map<Fighter, number> | null;
}

interface ShotOpts { burst?: Map<Fighter, number>; tip?: Tip; pierce?: boolean; mine?: boolean; k?: number }

/** R+: a shard on the floor, or (once called) on its way home. */
interface Stray {
  owner: Owner; x: number; y: number; ang: number; until: number; tip: Tip; mine: boolean;
  /** Which Recall took it; 0 while it lies there. */
  call: number; speed: number; hit: Set<Fighter>;
}
interface Net { owner: Owner; x: number; y: number; half: number; born: number; until: number }
interface Diver { owner: Owner; x: number; y: number; dir: number; flap: number; startAt: number; until: number; target: Fighter | null; aim: { x: number; y: number } | null }
interface Line { x: number; y: number; ang: number; born: number; until: number; hit: Set<Fighter> }
interface Barrage { left: number; nextAt: number; at: Fighter | null; dmg: number; mine: boolean }

interface Fx { owner: Owner; kind: 'spark' | 'slash' | 'puff' | 'weak'; x: number; y: number; r: number; born: number; ms: number; power: number; seed: number }

interface Side {
  drawing: boolean;
  drawStart: number;
  /** Bow draw (0…1) for the next arrow: set by the input, the bot, or an online relay. */
  pendingPower: number;
  boostUntil: number;
  watchUntil: number;
  shotAt: number;
  tip: Tip;
  tipAt: number;
  formUntil: number;
  flying: boolean;
  line: Line | null;
  molt: { start: number; until: number; nextAt: number; spin: number } | null;
  barrages: Barrage[];
  recallAt: number;
  calls: number;
  recall: { id: number; home: number; stocked: number; hits: Map<Fighter, number> } | null;
  maskOffUntil: number;
  broodReadyAt: number;
}

const makeSide = (): Side => ({
  drawing: false, drawStart: 0, pendingPower: 0, boostUntil: 0, watchUntil: 0, shotAt: -1e9,
  tip: 'scorch', tipAt: -1e9, formUntil: 0, flying: false, line: null, molt: null, barrages: [], recallAt: -1e9, calls: 0, recall: null,
  maskOffUntil: 0, broodReadyAt: 0,
});

export interface ObsidianArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

/**
 * Obsidian — an archer of black volcanic glass. See `src/elements/obsidian.ts`.
 *
 * - **Eagle Eyed** — an eagle of obsidian circles the arena's edge. Shoot it with an arrow and it
 *   catches the arrowhead in its beak (up to 3 shards). An enemy that comes near a stocked eagle
 *   gets 3 shards thrown at it per shard stored. Every eagle attack scales with stored shards.
 * - **Bow (click)** — tap for a quick arrow, or hold to pull back for more damage and speed.
 * - **Perch** — every eagle stops and shines a half-degree cone toward the arena's centre for 3s.
 *   A foe it touches is marked with an eye: the eagle swoops on them, and your shots near them home.
 * - **Molt** — every eagle sheds a blade maelstrom: two spinning arms of shards, plus another
 *   maelstrom for every stored shard (the shards are spent).
 * - **Become** — swap places with your eagle and get a short speed boost; the eagle slashes round
 *   where you stood before flying home.
 * - **They Watch On** — four eagles for 15s. Each perches, molts and slashes on its own, and they
 *   catch each other's thrown shards. Become puts you on the eagle farthest from the enemy and sends
 *   every eagle to slash where you were.
 *
 * Upgrades: **Loaded Quiver** (right click cycles three arrowheads, and an eagle keeps what the head does), **Falconry**
 * (walk into your own perch light and the eagle rides you), **Recall** (shards that miss stay down; R again calls them
 * home through whoever is in the way), **Animorph** (Become gives wings, a perch line and a molt of your own),
 * **Divebomb** (the extra eagles end as bombs). Mastery: **Crow's Cry** (the mask and the weak spot) and **Brood**
 * (`ObsidianBrood.ts`). Their art is in `ObsidianUpgradeVisuals.ts`.
 *
 * Damage is decided on the owner's sim (arrows and shards are real projectiles, so the arena's own
 * hit pipeline handles them); the eagles fly on both sims for show. Online relays: `obs-pw:<k>` (the
 * bow draw of the next arrow) and `obs-eye:<ms>` (the receiver was marked), and `obs-tp/rd/rc/ln/ba/nt/bn/bd/ld` for the upgrades. An online
 * opponent's eagle flies the mirrored path, so it is where they see it. Invasion: `api.enemies`.
 */
export class ObsidianKit implements KitModule {
  readonly id = OBSIDIAN_ELEMENT_ID;
  private api: ObsidianArenaApi;
  private readonly pcol: ObsidianColorFn;
  private readonly ncol: ObsidianColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private eagles: Eagle[] = [];
  private shots: Shot[] = [];
  private fx: Fx[] = [];
  /** Who each side has marked with the eye, and until when. */
  private marks: Record<Owner, Map<Fighter, number>> = { player: new Map(), npc: new Map() };
  private t = 0;

  private nets: Net[] = [];
  private strays: Stray[] = [];
  private divers: Diver[] = [];
  private burns: Record<Owner, Map<Fighter, { until: number; next: number }>> = { player: new Map(), npc: new Map() };
  private weak: Record<Owner, Map<Fighter, { ang: number; until: number }>> = { player: new Map(), npc: new Map() };
  private moltGate: Record<Owner, Map<Fighter, number>> = { player: new Map(), npc: new Map() };
  private slowed = new Set<Fighter>();
  /** Shots a hit asked for: made in `update`, never inside the physics overlap. */
  private pending: Array<() => void> = [];
  private rmbLatched = false;
  private barMode = '';
  private readonly brood = new ObsidianBrood({
    clock: () => this.now,
    fighter: (o) => this.fighter(o),
    nearestTarget: (o, x, y, within) => this.nearestTarget(o, x, y, within),
    alive: (f): f is Fighter => this.alive(f),
    bodyR: (f) => this.bodyR(f),
    isMarked: (o, f) => this.isMarked(o, f),
    peck: (o, f, dmg, x, y) => { this.hurt(o, f, dmg, x, y); this.addFx(o, 'slash', f.x, f.y, 18, 200); this.sfx(o, 'claw', f.x, 1.6, 0.2); },
    blade: (o, x, y, ang) => { this.spawnShot(o, 'molt', TEX_OBS_SHARD, x, y, ang, MOLT_SPEED, MOLT_DMG, MOLT_LIFE_MS, null).setScale(0.75); },
  });

  constructor(api: ObsidianArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): ObsidianColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private up(owner: Owner, slot: string): boolean { return this.isObsidian(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isObsidian(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasBrood(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === BROOD_ID;
  }
  private stat(owner: Owner, key: string): void { if (owner === 'player' && this.isObsidian('player')) this.api.addMasteryStat(key, 1); }
  /** A body's own fighter, when what was hit is a section of it. */
  private root(f: Fighter): Fighter { return f instanceof BodySection ? f.owner : f; }
  private formed(owner: Owner): boolean { return this.now < this.side(owner).formUntil; }
  private masked(owner: Owner): boolean { return this.mastered(owner) && this.now >= this.side(owner).maskOffUntil; }
  /** The eagles are a brood of small birds for now. */
  private away(owner: Owner): boolean { return this.brood.on(owner); }
  private riding(e: Eagle): boolean { return this.now < e.rideUntil; }
  private rider(owner: Owner): Eagle | undefined { return this.away(owner) ? undefined : this.eagles.find((e) => e.owner === owner && this.riding(e)); }
  private power(e: Eagle): number { return graftDamageMult(e) * (this.watching(e.owner) ? WATCH_MULT : 1); }
  /** What an eagle's shards carry, best of what it holds. */
  private tipsOf(e: Eagle): Tip[] { return Array.from({ length: e.shards }, (_, i) => e.tips[i] ?? 'plain'); }
  /** An online opponent sees the arena the other way round. */
  private mirrored(owner: Owner): boolean { return owner === 'npc' && this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'falconer' | 'longbow' | 'switchblade'): boolean {
    return this.api.hasFocus(owner, `obsidian-${name}`);
  }
  private maxShards(owner: Owner): number {
    return this.focus(owner, 'falconer') ? FALCON_SHARDS : this.focus(owner, 'longbow') ? LONGBOW_SHARDS : EAGLE_MAX_SHARDS;
  }
  private perchMs(owner: Owner): number { return this.focus(owner, 'switchblade') ? SWITCH_PERCH_MS : PERCH_MS; }
  /** Falconer: the eagle flies round its archer. They Watch On still sends all four to the edge. */
  private heeled(owner: Owner): boolean { return this.focus(owner, 'falconer') && !this.watching(owner); }

  private isObsidian(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === OBSIDIAN_ELEMENT_ID : this.api.npcElementId === OBSIDIAN_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof ObsidianAvatar) av.flare = 1;
  }

  private aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner, f.x, f.y);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  /** Every non-projectile Obsidian hit goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, r: number, ms: number, power = 0): void {
    this.fx.push({ owner, kind, x, y, r, born: this.now, ms, power, seed: Math.random() * Math.PI * 2 });
  }

  watching(owner: Owner): boolean { return this.now < this.side(owner).watchUntil; }
  boosted(owner: Owner): boolean { return this.now < this.side(owner).boostUntil; }

  // ── The perimeter path ─────────────────────────────────────────────────────

  private pathRect(): { x0: number; y0: number; w: number; h: number; len: number } {
    const b = this.api.bounds;
    const x0 = b.left + EAGLE_INSET;
    const y0 = b.top + EAGLE_INSET;
    const w = Math.max(10, b.width - EAGLE_INSET * 2);
    const h = Math.max(10, b.height - EAGLE_INSET * 2);
    return { x0, y0, w, h, len: 2 * (w + h) };
  }

  /** Where `owner`'s eagle is on its rounds: the arena's edge, or a ring round a Falconer. */
  private roundPoint(owner: Owner, s: number): { x: number; y: number; dir: number } {
    if (this.mirrored(owner)) {
      const q = this.heeled(owner) ? this.ringPoint(owner, s) : this.pathPoint(s);
      const f = this.fighter(owner);
      return this.heeled(owner) ? { x: 2 * f.x - q.x, y: q.y, dir: Math.PI - q.dir } : { x: this.api.width - q.x, y: q.y, dir: Math.PI - q.dir };
    }
    return this.heeled(owner) ? this.ringPoint(owner, s) : this.pathPoint(s);
  }

  private ringPoint(owner: Owner, s: number): { x: number; y: number; dir: number } {
    const f = this.fighter(owner);
    const a = s / FALCON_ORBIT_R;
    const p = this.clampToArena(f.x + Math.cos(a) * FALCON_ORBIT_R, f.y + Math.sin(a) * FALCON_ORBIT_R);
    return { ...p, dir: a + Math.PI / 2 };
  }

  /** The point `s` px clockwise round the path from its top-left corner, and the heading there. */
  private pathPoint(s: number): { x: number; y: number; dir: number } {
    const { x0, y0, w, h, len } = this.pathRect();
    let d = ((s % len) + len) % len;
    if (d < w) return { x: x0 + d, y: y0, dir: 0 };
    d -= w;
    if (d < h) return { x: x0 + w, y: y0 + d, dir: Math.PI / 2 };
    d -= h;
    if (d < w) return { x: x0 + w - d, y: y0 + h, dir: Math.PI };
    d -= w;
    return { x: x0, y: y0 + h - d, dir: -Math.PI / 2 };
  }

  private eaglesOf(owner: Owner): Eagle[] { return this.eagles.filter((e) => e.owner === owner); }

  private makeEagle(owner: Owner, idx: number, s: number): Eagle {
    const p = this.roundPoint(owner, s);
    return {
      owner, idx, s, x: p.x, y: p.y, dir: p.dir, flap: Math.random(), shards: 0, tips: [], rideUntil: 0,
      state: 'patrol', target: null, stateUntil: 0, perchUntil: 0, perchStart: 0, perchX: p.x, perchY: p.y,
      nextSwoopAt: 0, nextGuardAt: 0, molt: null, slashAt: -1e9, slashPower: 0, caughtAt: -1e9,
      born: this.now, seed: Math.random() * 10,
    };
  }

  private ensureEagles(): void {
    for (const owner of BOTH) {
      const has = this.eagles.some((e) => e.owner === owner);
      if (this.isObsidian(owner) && !has) {
        // The two sides start on opposite corners.
        const { len } = this.pathRect();
        this.eagles.push(this.makeEagle(owner, 0, owner === 'player' || this.mirrored(owner) ? 0 : len / 2));
      } else if (!this.isObsidian(owner) && has) {
        this.eagles = this.eagles.filter((e) => e.owner !== owner);
        this.brood.end(owner);
      }
    }
  }

  private perched(e: Eagle): boolean { return this.now < e.perchUntil; }

  /** Where the eagle belongs when it is not off attacking. */
  private home(e: Eagle): { x: number; y: number } {
    if (this.riding(e)) { const f = this.fighter(e.owner); return { x: f.x, y: f.y - 30 }; }
    if (this.perched(e)) return { x: e.perchX, y: e.perchY };
    return this.roundPoint(e.owner, e.s);
  }

  /** The eye mark's beam: from the perch toward the arena's centre, out to the far wall. */
  private beamOf(e: Eagle): { x: number; y: number; ang: number; len: number } {
    const b = this.api.bounds;
    const ang = Math.atan2(b.centerY - e.perchY, b.centerX - e.perchX);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const tx = dx > 1e-6 ? (b.right - e.perchX) / dx : dx < -1e-6 ? (b.left - e.perchX) / dx : Infinity;
    const ty = dy > 1e-6 ? (b.bottom - e.perchY) / dy : dy < -1e-6 ? (b.top - e.perchY) / dy : Infinity;
    return { x: e.perchX, y: e.perchY, ang, len: Math.max(0, Math.min(tx, ty)) };
  }

  private beamLive(e: Eagle): boolean {
    return this.perched(e) && !this.away(e.owner) && e.state === 'patrol' && Math.hypot(e.x - e.perchX, e.y - e.perchY) < 4;
  }

  // ── Eye marks ──────────────────────────────────────────────────────────────

  isMarked(owner: Owner, f: Fighter): boolean { return (this.marks[owner].get(f) ?? 0) > this.now; }

  private markedTargets(owner: Owner): Fighter[] {
    const now = this.now;
    const out: Fighter[] = [];
    for (const [f, until] of this.marks[owner]) if (until > now && this.alive(f)) out.push(f);
    return out;
  }

  private mark(owner: Owner, t: Fighter, ms = EYE_MS): void {
    if (!this.simulates(owner)) return;
    const now = this.now;
    const prev = this.marks[owner].get(t) ?? 0;
    this.marks[owner].set(t, Math.max(prev, now + ms));
    if (prev <= now) this.sfx(owner, 'status-mark', t.x, 1, 0.5);
    if (t.netGhost && t === this.api.npc && prev < now + ms - 600) this.relay(owner, `obs-eye:${ms}`);
  }

  // ── Click: the bow ─────────────────────────────────────────────────────────

  /** Set the draw (0…1) the next arrow from `owner` flies with. */
  setDraw(owner: Owner, k: number): void { this.side(owner).pendingPower = Phaser.Math.Clamp(k, 0, 1); }

  doArrow(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const k = s.pendingPower;
    s.pendingPower = 0;
    s.shotAt = this.now;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const long = this.focus(owner, 'longbow');
    const tip: Tip = this.up(owner, 'click') ? s.tip : 'plain';
    const mult = (this.focus(owner, 'falconer') ? FALCON_ARROW_MULT : 1) * TIP_MULT[tip];
    const dmg = Math.round(Phaser.Math.Linear(long ? LONGBOW_DMG : ARROW_DMG, long ? LONGBOW_DMG_FULL : ARROW_DMG_FULL, k) * mult);
    const speed = Phaser.Math.Linear(ARROW_SPEED, ARROW_SPEED_FULL, k);
    const sx = f.x + Math.cos(ang) * 22;
    const sy = f.y + Math.sin(ang) * 22;
    const p = this.spawnShot(owner, 'arrow', TEX_OBS_ARROW, sx, sy, ang, speed, dmg, ARROW_LIFE_MS, null, { tip, k });
    p.setScale(1 + 0.25 * k);
    // Falconry: the eagle on your shoulder throws along with you.
    const e = this.rider(owner);
    if (e && e.state === 'patrol') {
      const ea = Math.atan2(ty - e.y, tx - e.x);
      for (let i = 0; i < RIDE_SHARDS; i++) this.spawnShot(owner, 'loose', TEX_OBS_SHARD, e.x, e.y, ea + (i - (RIDE_SHARDS - 1) / 2) * 0.22, GUARD_SPEED, RIDE_SHARD_DMG * this.power(e), GUARD_LIFE_MS, e);
    }
    this.sfx(owner, 'crossbow', f.x, 1.25 - 0.25 * k, 0.35 + 0.2 * k);
    this.avatar(owner)?.play('punch', ang, 260);
  }

  private spawnShot(
    owner: Owner, kind: ShotKind, tex: string, x: number, y: number, ang: number, speed: number, dmg: number,
    life: number, from: Eagle | null, o: ShotOpts = {},
  ): Projectile {
    const p = new Projectile(this.api.scene, x, y, tex, dmg, owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.setRotation(ang);
    const sh: Shot = {
      p, owner, kind, dieAt: this.now + life, bornAt: this.now, px: x, py: y, from,
      tip: o.tip ?? 'plain', dmg, k: o.k ?? 0, pierce: !!o.pierce, mine: !!o.mine, hit: new Set(), burst: o.burst ?? null,
    };
    p.hitOverride = (t) => this.onShotHit(sh, t);
    this.shots.push(sh);
    return p;
  }

  /** One of ours is touching a body. True: no hit after all (it flies on). False: the ordinary hit follows. */
  private onShotHit(sh: Shot, t: Phaser.GameObjects.GameObject): boolean {
    if (!(t instanceof Fighter) || !this.simulates(sh.owner)) return false;
    const { owner, p } = sh, f = this.root(t);
    if (sh.hit.has(f)) return true;
    if (!this.alive(f)) return false;
    if (sh.kind === 'molt') {
      if (this.now < (this.moltGate[owner].get(f) ?? 0)) return true;
      this.moltGate[owner].set(f, this.now + MOLT_HIT_GAP_MS);
      this.stat(owner, 'moltHits');
    }
    if (sh.burst) {
      const n = sh.burst.get(f) ?? 0;
      if (n >= DIVE_SHARD_HITS) return true;
      sh.burst.set(f, n + 1);
    }
    sh.hit.add(f);
    p.damage = sh.dmg * this.weakMult(owner, f, p.x, p.y, sh.kind === 'arrow');
    if (sh.tip === 'scorch') this.ignite(owner, f, sh.kind === 'arrow' ? BURN_MS : BURN_SHARD_MS);
    if (sh.tip === 'trap' && (sh.kind === 'arrow' || !this.netted(owner, f))) this.castNet(owner, f.x, f.y, sh.kind === 'arrow' ? NET_HALF : NET_HALF_SMALL);
    if (sh.kind === 'arrow') {
      if (sh.tip === 'shrapnel') this.split(sh, f);
      if (sh.k >= 0.99 && this.focus(owner, 'longbow')) this.mark(owner, f, LONGBOW_EYE_MS);
    }
    // The player's hits have a way through a body already; the npc's shot has only one body to hit.
    if (sh.pierce && owner === 'player') (p as Projectile & { demonPierceLeft?: number }).demonPierceLeft = 99;
    return false;
  }

  /** Shrapnel: the head breaks up inside the body and carries on out of it. */
  private split(sh: Shot, f: Fighter): void {
    const b = sh.p.body as Phaser.Physics.Arcade.Body | null, ang = b && b.velocity.length() > 1 ? Math.atan2(b.velocity.y, b.velocity.x) : sh.p.rotation;
    const x = f.x, y = f.y, dmg = 1 + 2 * sh.k;
    this.pending.push(() => {
      for (let i = 0; i < SPLIT_N; i++) this.spawnShot(sh.owner, 'loose', TEX_OBS_SHARD, x, y, ang + (i - (SPLIT_N - 1) / 2) * SPLIT_SPREAD, SPLIT_SPEED, dmg, SPLIT_LIFE_MS, null, { pierce: true });
      this.addFx(sh.owner, 'spark', x, y, 22, 300);
      this.sfx(sh.owner, 'crystal-shatter', x, 1.6, 0.3);
    });
  }

  private ignite(owner: Owner, f: Fighter, ms: number): void {
    const until = this.now + ms * f.statusDurMult, was = this.burns[owner].get(f);
    this.burns[owner].set(f, { until: Math.max(until, was?.until ?? 0), next: was?.next ?? this.now + BURN_TICK_MS });
    if (f.netGhost && f === this.api.npc) this.relay(owner, `obs-bn:${Math.round(until - this.now)}`);
  }

  private netted(owner: Owner, f: Fighter): boolean {
    return this.nets.some((n) => n.owner === owner && Math.abs(f.x - n.x) <= n.half + this.bodyR(f) * 0.5 && Math.abs(f.y - n.y) <= n.half + this.bodyR(f) * 0.5);
  }

  private castNet(owner: Owner, x: number, y: number, half: number): void {
    const mine = this.nets.filter((n) => n.owner === owner);
    if (mine.length >= NET_MAX) this.nets.splice(this.nets.indexOf(mine[0]), 1);
    this.nets.push({ owner, x, y, half, born: this.now, until: this.now + NET_MS });
    this.sfx(owner, 'whoosh', x, 0.8, 0.4);
    if (this.simulates(owner)) this.relay(owner, `obs-nt:${Math.round(x)}:${Math.round(y)}:${half}`);
  }

  /** Burns, nets, and the slow the nets lay: this kit is the one writer of `obsidianSlowMult`. */
  private updateAfflictions(): void {
    const now = this.now;
    this.nets = this.nets.filter((n) => now < n.until);
    const caught = new Set<Fighter>();
    for (const owner of BOTH) {
      for (const [f, b] of this.burns[owner]) {
        if (now >= b.until || !this.alive(f)) { this.burns[owner].delete(f); continue; }
        if (now >= b.next) { b.next = now + BURN_TICK_MS; this.hurt(owner, f, BURN_DMG, f.x, f.y, true); }
      }
      if (this.nets.some((n) => n.owner === owner)) for (const f of this.targetsOf(owner)) if (this.netted(owner, f)) caught.add(this.root(f));
    }
    for (const f of this.slowed) if (!caught.has(f)) { f.obsidianSlowMult = 1; this.slowed.delete(f); }
    for (const f of caught) { f.obsidianSlowMult = f.unstoppable ? 1 : NET_SLOW; this.slowed.add(f); }
  }

  /** Right click with the quiver: the next arrowhead. */
  switchTip(owner: Owner, tip?: Tip): void {
    const s = this.side(owner);
    const next = tip ?? QUIVER[(QUIVER.indexOf(s.tip) + 1) % QUIVER.length];
    if (next === s.tip) return;
    s.tip = next;
    s.tipAt = this.now;
    this.sfx(owner, 'ui-click', this.fighter(owner).x, 1.2, 0.4);
    this.relay(owner, `obs-tp:${QUIVER.indexOf(next)}`);
  }

  // ── R+: Recall ─────────────────────────────────────────────────────────────

  /** A shard came down without finding anybody. */
  private strand(sh: Shot, x: number, y: number): void {
    if (sh.kind === 'arrow' || !this.up(sh.owner, 'r')) return;
    const mine = this.strays.filter((s) => s.owner === sh.owner && !s.call);
    if (mine.length >= STRAY_MAX) this.strays.splice(this.strays.indexOf(mine[0]), 1);
    this.strays.push({ owner: sh.owner, x, y, ang: sh.p.rotation, until: this.now + STRAY_MS, tip: sh.tip, mine: sh.mine, call: 0, speed: 0, hit: new Set() });
  }

  private canRecall(owner: Owner): boolean {
    return this.up(owner, 'r') && this.now - this.side(owner).recallAt >= RECALL_GAP_MS && this.strays.some((s) => s.owner === owner && !s.call);
  }

  /** Where a called shard is going: its archer (their own molt and perch line), the flock, or the nearest bird. */
  private homeFor(s: { owner: Owner; x: number; y: number; mine: boolean }): { x: number; y: number } {
    if (s.mine) return this.fighter(s.owner);
    if (this.away(s.owner)) return this.brood.centre(s.owner);
    let best: { x: number; y: number } = this.fighter(s.owner), bd = Infinity;
    for (const e of this.eaglesOf(s.owner)) { const d = Math.hypot(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  /** R again: everything lying about comes home, through whoever is in the way. */
  doRecall(owner: Owner): boolean {
    if (!this.canRecall(owner)) return false;
    const s = this.side(owner);
    s.recallAt = this.now;
    s.recall = { id: ++s.calls, home: 0, stocked: 0, hits: new Map() };
    for (const st of this.strays) if (st.owner === owner && !st.call) { st.call = s.calls; st.speed = 60; st.until = this.now + 3000; }
    this.relay(owner, 'obs-rc');
    this.flare(owner);
    this.avatar(owner)?.play('clap', this.aimOf(owner), 380);
    this.sfx(owner, 'screech', this.fighter(owner).x, 1.5, 0.35);
    this.sfx(owner, 'ice-shard', this.fighter(owner).x, 0.7, 0.5);
    return true;
  }

  private updateStrays(dt: number): void {
    const now = this.now;
    this.strays = this.strays.filter((st) => {
      if (now >= st.until) return false;
      if (!st.call) return true;
      const h = this.homeFor(st), dx = h.x - st.x, dy = h.y - st.y, d = Math.hypot(dx, dy);
      st.speed = Math.min(760, st.speed + 1500 * dt);
      const step = Math.min(d, st.speed * dt), ox = st.x, oy = st.y;
      st.ang = Math.atan2(dy, dx);
      st.x += Math.cos(st.ang) * step; st.y += Math.sin(st.ang) * step;
      const rc = this.side(st.owner).recall, live = rc?.id === st.call ? rc : null;
      if (this.simulates(st.owner) && live) for (const t of this.targetsOf(st.owner)) {
        const f = this.root(t), n = live.hits.get(f) ?? 0;
        if (n >= RECALL_HITS || st.hit.has(f) || this.segDist(t.x, t.y, ox, oy, st.x, st.y) > this.bodyR(t) + 6) continue;
        st.hit.add(f);
        live.hits.set(f, n + 1);
        this.hurt(st.owner, t, RECALL_DMG * this.weakMult(st.owner, f, ox, oy, false), st.x, st.y);
        if (st.tip === 'scorch') this.ignite(st.owner, f, BURN_SHARD_MS);
        this.stat(st.owner, 'moltHits');
        this.addFx(st.owner, 'spark', t.x, t.y, 12, 200);
      }
      if (d > step + 8) return true;
      if (live) {
        live.home++;
        if (live.home % RECALL_PER_SHARD === 0 && live.stocked < RECALL_STOCK) {
          const e = this.eaglesOf(st.owner).filter((q) => q.shards < this.maxShards(st.owner)).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
          if (e) { live.stocked++; this.stock(e, 'plain'); }
        }
      }
      return false;
    });
  }

  private stock(e: Eagle, tip: Tip): void {
    e.tips = this.tipsOf(e);
    e.tips.push(tip);
    e.shards++;
    e.caughtAt = this.now;
    this.addFx(e.owner, 'spark', e.x, e.y, 18, 320);
    this.sfx(e.owner, 'crystal-chime', e.x, 1 + e.shards * 0.12, 0.45);
  }

  // ── Mastery: Crow's Cry ────────────────────────────────────────────────────

  /** What a shot touching `f` from (x, y) is worth: more on the weak spot, while the mask is on. */
  private weakMult(owner: Owner, f: Fighter, x: number, y: number, arrow: boolean): number {
    const w = this.masked(owner) ? this.weak[owner].get(f) : undefined;
    if (!w || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - w.ang)) > WEAK_HALF) return 1;
    this.addFx(owner, 'weak', f.x + Math.cos(w.ang) * this.bodyR(f), f.y + Math.sin(w.ang) * this.bodyR(f), 22, 320);
    this.sfx(owner, 'crystal-shatter', f.x, 1.9, 0.3);
    // An arrow in it closes it: the next one is somewhere else.
    if (arrow) w.until = 0;
    return WEAK_MULT;
  }

  private updateWeak(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const m = this.weak[owner];
      if (!this.masked(owner) || !this.simulates(owner)) { m.clear(); continue; }
      const here = new Set(this.targetsOf(owner).map((t) => this.root(t)));
      for (const f of m.keys()) if (!here.has(f)) m.delete(f);
      for (const f of here) {
        const w = m.get(f);
        if (w && now < w.until) continue;
        const ang = w ? w.ang + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.FloatBetween(1, 2.4) : Math.random() * Math.PI * 2;
        m.set(f, { ang, until: now + WEAK_MOVE_MS });
      }
    }
  }

  // ── Shards by the handful ──────────────────────────────────────────────────

  private barrage(owner: Owner, n: number, dmg: number, at: Fighter | null, mine: boolean): void {
    this.side(owner).barrages.push({ left: n, nextAt: this.now, at, dmg, mine });
  }

  private updateBarrages(): void {
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!this.alive(f)) { s.barrages = []; continue; }
      for (const b of s.barrages) while (b.left > 0 && this.now >= b.nextAt) {
        b.left--; b.nextAt += BARRAGE_GAP_MS;
        const to = this.alive(b.at) ? b.at : this.aimPoint(owner), a = Math.atan2(to.y - f.y, to.x - f.x) + (Math.random() - 0.5) * 0.24;
        this.spawnShot(owner, 'loose', TEX_OBS_SHARD, f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, a, BARRAGE_SPEED, b.dmg, BARRAGE_LIFE_MS, null, { mine: b.mine });
        this.sfx(owner, 'ice-shard', f.x, 1.3 + Math.random() * 0.3, 0.2);
      }
      s.barrages = s.barrages.filter((b) => b.left > 0);
    }
  }

  // ── E+ and F+: what the archer does as the bird's half ─────────────────────

  /** Falconry: an archer in their own eagle's light. */
  private updateRides(): void {
    for (const e of this.eagles) {
      const o = e.owner, f = this.fighter(o);
      if (!this.simulates(o) || !this.up(o, 'e') || !this.alive(f) || !this.beamLive(e) || this.rider(o)) continue;
      const bm = this.beamOf(e);
      if (this.segDist(f.x, f.y, bm.x, bm.y, bm.x + Math.cos(bm.ang) * bm.len, bm.y + Math.sin(bm.ang) * bm.len) > this.bodyR(f) + 2) continue;
      this.ride(e);
      this.relay(o, `obs-rd:${e.idx}`);
    }
  }

  private ride(e: Eagle): void {
    e.rideUntil = this.now + RIDE_MS;
    e.perchUntil = 0;
    if (e.state !== 'slash') { e.state = 'return'; e.target = null; }
    this.sfx(e.owner, 'screech', e.x, 1.1, 0.4);
    this.flare(e.owner);
  }

  private updateForms(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner), on = this.formed(owner) && this.alive(f) && this.isObsidian(owner);
      if (on) { f.levitating = true; s.flying = true; }
      else if (s.flying) this.land(owner);
      const l = s.line;
      if (l && now >= l.until) s.line = null;
      else if (l && now >= l.born + LINE_ARM_MS && this.simulates(owner)) {
        const len = this.rayLen(l.x, l.y, l.ang), ex = l.x + Math.cos(l.ang) * len, ey = l.y + Math.sin(l.ang) * len;
        for (const t of this.targetsOf(owner)) {
          const r = this.root(t);
          if (l.hit.has(r) || this.segDist(t.x, t.y, l.x, l.y, ex, ey) > this.bodyR(t) + 2) continue;
          l.hit.add(r);
          this.mark(owner, r, LINE_EYE_MS);
          this.barrage(owner, LINE_SHARDS, LINE_DMG, r, true);
          this.relay(owner, `obs-ba:${LINE_SHARDS}`);
        }
      }
      const m = s.molt;
      if (m && (now >= m.until || !this.alive(f))) s.molt = null;
      else if (m) while (now >= m.nextAt) {
        for (const arm of [0, Math.PI]) {
          const a = m.spin + (m.nextAt - m.start) * MOLT_SPIN * 1.4 + arm;
          this.spawnShot(owner, 'molt', TEX_OBS_SHARD, f.x + Math.cos(a) * 18, f.y + Math.sin(a) * 18, a, MOLT_SPEED, MOLT_DMG, MOLT_LIFE_MS, null, { mine: true });
        }
        m.nextAt += OWN_MOLT_GAP_MS;
      }
    }
  }

  /** The Animorph is over, however it ended. */
  private land(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner) as Fighter | null;
    s.formUntil = 0; s.flying = false; s.line = null; s.molt = null;
    if (f) { f.levitating = false; this.addFx(owner, 'puff', f.x, f.y, 26, 360); }
  }

  private rayLen(x: number, y: number, ang: number): number {
    const b = this.api.bounds, dx = Math.cos(ang), dy = Math.sin(ang);
    const tx = dx > 1e-6 ? (b.right - x) / dx : dx < -1e-6 ? (b.left - x) / dx : Infinity;
    const ty = dy > 1e-6 ? (b.bottom - y) / dy : dy < -1e-6 ? (b.top - y) / dy : Infinity;
    return Math.max(0, Math.min(tx, ty));
  }

  // ── Q+: Divebomb ───────────────────────────────────────────────────────────

  private updateDivers(dt: number): void {
    const now = this.now;
    this.divers = this.divers.filter((d) => {
      d.flap = (d.flap + dt * 3.6) % 1;
      if (now < d.startAt) return true;
      if (!d.aim && !this.alive(d.target)) d.target = this.nearestTarget(d.owner, d.x, d.y);
      if (!d.aim && !d.target) { this.addFx(d.owner, 'puff', d.x, d.y, 20, 420); return false; }
      // It follows them only until it is close: the last stretch is a straight line, and can be side-stepped.
      if (!d.aim && Math.hypot(d.target!.x - d.x, d.target!.y - d.y) < DIVE_COMMIT_R) d.aim = { x: d.target!.x, y: d.target!.y };
      const to = d.aim ?? d.target!, dx = to.x - d.x, dy = to.y - d.y, dist = Math.hypot(dx, dy), step = Math.min(dist, DIVE_SPEED * dt);
      if (dist > 0.5) { d.x += (dx / dist) * step; d.y += (dy / dist) * step; d.dir = Math.atan2(dy, dx); }
      if (now < d.until && dist > step + 4) return true;
      this.explode(d);
      return false;
    });
  }

  private explode(d: Diver): void {
    const r = splashOf(this.fighter(d.owner), DIVE_BLAST_R);
    this.addFx(d.owner, 'slash', d.x, d.y, r, 380, 1);
    this.addFx(d.owner, 'spark', d.x, d.y, r * 0.8, 420);
    for (const t of this.targetsOf(d.owner)) if (Math.hypot(t.x - d.x, t.y - d.y) <= r + this.bodyR(t)) this.hurt(d.owner, t, DIVE_DMG, d.x, d.y);
    if (this.simulates(d.owner)) this.api.notifyAoe(d.x, d.y, r, d.owner, DIVE_DMG);
    const a0 = Math.random() * Math.PI, burst = new Map<Fighter, number>();
    for (let i = 0; i < DIVE_SHARDS; i++) this.spawnShot(d.owner, 'loose', TEX_OBS_SHARD, d.x, d.y, a0 + (i / DIVE_SHARDS) * Math.PI * 2, 420, DIVE_SHARD_DMG, 420, null, { burst });
    this.sfx(d.owner, 'crystal-shatter', d.x, 0.8, 0.6);
  }

  // ── Mastery: Brood ─────────────────────────────────────────────────────────

  doBrood(owner: Owner): boolean {
    const s = this.side(owner), mine = this.eaglesOf(owner);
    if (!this.hasBrood(owner) || this.now < s.broodReadyAt || this.away(owner) || !mine.length) return false;
    s.broodReadyAt = this.now + BROOD_CD_MS;
    this.brood.start(owner, mine);
    for (const e of mine) { e.rideUntil = e.perchUntil = 0; e.molt = null; e.target = null; e.state = 'patrol'; this.addFx(owner, 'puff', e.x, e.y, 24, 420); }
    this.relay(owner, 'obs-bd');
    this.flare(owner);
    this.avatar(owner)?.play('raise', this.aimOf(owner), 600);
    this.sfx(owner, 'screech', mine[0].x, 1.6, 0.5);
    this.sfx(owner, 'crystal-shatter', mine[0].x, 1.3, 0.4);
    return true;
  }

  private updateBrood(dt: number): void {
    for (const owner of BOTH) if (this.away(owner)) { const c = this.brood.centre(owner); for (const e of this.eaglesOf(owner)) { e.x = c.x; e.y = c.y; } }
    for (const owner of this.brood.update(dt)) {
      this.brood.end(owner);
      for (const e of this.eaglesOf(owner)) { e.state = 'return'; e.target = null; e.born = this.now; this.addFx(owner, 'puff', e.x, e.y, 24, 420); }
      this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 0.8, 0.4);
    }
  }

  /** With the brood out, wherever an arrow ends up is where they go. */
  private arrowDown(sh: Shot, x: number, y: number): void {
    if (sh.kind !== 'arrow' || !this.away(sh.owner) || !this.simulates(sh.owner)) return;
    const p = this.clampToArena(x, y, 10);
    this.brood.land(sh.owner, p.x, p.y);
    this.relay(sh.owner, `obs-ld:${Math.round(p.x)}:${Math.round(p.y)}`);
  }

  private updateShots(dt: number): void {
    for (const make of this.pending.splice(0)) make();
    const now = this.now;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const p = sh.p;
      if (!p.active || !p.scene) { this.arrowDown(sh, sh.px, sh.py); this.shots.splice(i, 1); continue; }
      const wall = this.api.bounds, out = p.x < wall.left || p.x > wall.right || p.y < wall.top || p.y > wall.bottom;
      if (now >= sh.dieAt || (out && (sh.kind !== 'arrow' || this.away(sh.owner)))) {
        const at = this.clampToArena(p.x, p.y, 6);
        if (!sh.hit.size) this.strand(sh, at.x, at.y);
        this.arrowDown(sh, at.x, at.y);
        p.destroy(); this.shots.splice(i, 1); continue;
      }
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      // Caught by an eagle?
      if (this.tryCatch(sh)) { p.destroy(); this.shots.splice(i, 1); continue; }
      // Home onto a marked foe close by.
      if (body) {
        const t = this.nearestMarked(sh.owner, p.x, p.y, HOME_R);
        if (t) {
          const vx = body.velocity.x, vy = body.velocity.y;
          const sp = Math.hypot(vx, vy);
          if (sp > 1) {
            const cur = Math.atan2(vy, vx);
            const want = Math.atan2(t.y - p.y, t.x - p.x);
            const diff = Phaser.Math.Angle.Wrap(want - cur);
            const step = Phaser.Math.Clamp(diff, -HOME_TURN * dt, HOME_TURN * dt);
            const na = cur + step;
            body.setVelocity(Math.cos(na) * sp, Math.sin(na) * sp);
            p.setRotation(na);
          }
        }
      }
      sh.px = p.x;
      sh.py = p.y;
    }
  }

  private nearestMarked(owner: Owner, x: number, y: number, within: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.markedTargets(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  /** An arrow (or, under They Watch On, another eagle's thrown shard) flying through one of its owner's eagles. */
  private tryCatch(sh: Shot): boolean {
    if (sh.kind === 'molt' || sh.kind === 'loose' || this.away(sh.owner)) return false;
    const watch = this.watching(sh.owner);
    if (sh.kind === 'guard' && (!watch || this.now - sh.bornAt < GUARD_CATCH_AFTER_MS)) return false;
    const r = watch ? CATCH_R_WATCH : CATCH_R;
    const p = sh.p;
    for (const e of this.eagles) {
      if (e.owner !== sh.owner || e.shards >= this.maxShards(sh.owner) || e === sh.from) continue;
      if (e.state === 'slash') continue;
      if (this.segDist(e.x, e.y, sh.px, sh.py, p.x, p.y) > r) continue;
      this.stock(e, sh.tip);
      if (sh.kind === 'arrow') this.stat(sh.owner, 'shardsFed');
      return true;
    }
    return false;
  }

  // ── E: Perch ───────────────────────────────────────────────────────────────

  doPerch(owner: Owner): void {
    const now = this.now, me = this.fighter(owner);
    // Animorph: a light of your own as well, thrown from where you stand toward the cursor.
    if (this.formed(owner) && this.simulates(owner)) {
      const ang = this.aimOf(owner);
      this.side(owner).line = { x: me.x, y: me.y, ang, born: now, until: now + LINE_ARM_MS + LINE_MS, hit: new Set() };
      this.relay(owner, `obs-ln:${Math.round(me.x)}:${Math.round(me.y)}:${ang.toFixed(3)}`);
    }
    // A brood has no light to shine: it goes harder at whoever is already marked.
    if (this.away(owner)) this.brood.hurry(owner);
    for (const e of this.eaglesOf(owner)) {
      if (this.away(owner)) break;
      const h = this.roundPoint(owner, e.s);
      e.rideUntil = 0;
      // An eagle off attacking perches back on its path.
      const atHome = e.state === 'patrol';
      e.perchX = atHome ? e.x : h.x;
      e.perchY = atHome ? e.y : h.y;
      e.perchStart = now;
      e.perchUntil = now + this.perchMs(owner);
    }
    this.flare(owner);
    this.avatar(owner)?.play('raise', this.aimOf(owner), 500);
    this.sfx(owner, 'light-beam', this.fighter(owner).x, 1.5, 0.4);
    this.sfx(owner, 'screech', this.fighter(owner).x, 1.2, 0.35);
  }

  private updatePerchBeams(): void {
    for (const e of this.eagles) {
      if (!this.beamLive(e) || !this.simulates(e.owner)) continue;
      const bm = this.beamOf(e);
      const c = Math.cos(bm.ang), s = Math.sin(bm.ang);
      for (const t of this.targetsOf(e.owner)) {
        const rx = t.x - bm.x, ry = t.y - bm.y;
        const along = rx * c + ry * s;
        if (along < 0 || along > bm.len) continue;
        const off = Math.abs(rx * -s + ry * c);
        if (off <= this.bodyR(t) + Math.tan(PERCH_HALF_ANG) * along + 2) this.mark(e.owner, t);
      }
    }
  }

  // ── R: Molt ────────────────────────────────────────────────────────────────

  doMolt(owner: Owner): void {
    const now = this.now;
    if (this.formed(owner)) this.side(owner).molt = { start: now, until: now + OWN_MOLT_MS, nextAt: now, spin: Math.random() * Math.PI * 2 };
    if (this.masked(owner)) {
      this.side(owner).maskOffUntil = now + MASK_OFF_MS;
      this.barrage(owner, MASK_SHARDS, MASK_DMG, null, false);
      const f = this.fighter(owner);
      this.addFx(owner, 'weak', f.x, f.y - 8, 34, 420);
    }
    if (this.away(owner)) this.brood.molt(owner);
    for (const e of this.eaglesOf(owner)) {
      if (this.away(owner)) break;
      const count = 1 + e.shards;
      const tips = this.tipsOf(e);
      e.shards = 0;
      e.tips = [];
      if (e.state !== 'slash') { e.state = 'patrol'; e.target = null; }
      e.molt = { start: now, until: now + MOLT_MS, nextAt: now, spin: Math.random() * Math.PI * 2, count, tips: ['plain', ...tips] };
      this.addFx(owner, 'spark', e.x, e.y, 26, 400);
    }
    this.flare(owner);
    this.avatar(owner)?.play('flex', this.aimOf(owner), 420);
    this.sfx(owner, 'crystal-shatter', this.fighter(owner).x, 1.1, 0.45);
  }

  private updateMolts(): void {
    const now = this.now;
    for (const e of this.eagles) {
      const m = e.molt;
      if (!m) continue;
      if (now >= m.until) { e.molt = null; continue; }
      let n = 0;
      while (now >= m.nextAt && n < 3) {
        n++;
        const age = m.nextAt - m.start;
        for (let k = 0; k < m.count; k++) {
          for (let arm = 0; arm < MOLT_ARMS; arm++) {
            const ang = m.spin + age * MOLT_SPIN + (k / m.count + arm) * (Math.PI * 2 / MOLT_ARMS);
            this.spawnShot(e.owner, 'molt', TEX_OBS_SHARD, e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16, ang, MOLT_SPEED, MOLT_DMG * this.power(e), MOLT_LIFE_MS, e, { tip: m.tips[k], pierce: m.tips[k] === 'shrapnel' });
          }
        }
        m.nextAt += MOLT_GAP_MS;
      }
      if (n) this.sfx(e.owner, 'ice-shard', e.x, 1.5 + Math.random() * 0.3, 0.12);
    }
  }

  // ── F: Become ──────────────────────────────────────────────────────────────

  doBecome(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const mine = this.eaglesOf(owner);
    if (!mine.length) return;
    const now = this.now;
    const ox = f.x, oy = f.y;
    const watch = this.watching(owner);
    // Under They Watch On: the eagle farthest from the enemy.
    let pick = mine.find((e) => e.idx === 0) ?? mine[0];
    if (watch) {
      const foe = this.nearestTarget(owner, f.x, f.y);
      let best = -1;
      for (const e of mine) {
        const d = foe ? Math.hypot(e.x - foe.x, e.y - foe.y) : Math.hypot(e.x - ox, e.y - oy);
        if (d > best) { best = d; pick = e; }
      }
    }
    const away = this.away(owner), ridden = this.riding(pick) && !away;
    // An eagle on your own shoulder has nowhere to take you: it cuts where you both are.
    const dest = ridden ? { x: ox, y: oy } : this.clampToArena(pick.x, pick.y);
    this.addFx(owner, 'puff', ox, oy, 26, 420);
    if (!f.netGhost && !ridden) {
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      f.setPosition(dest.x, dest.y);
    }
    this.addFx(owner, 'puff', dest.x, dest.y, 26, 420);
    const twice = this.focus(owner, 'switchblade');
    this.side(owner).boostUntil = now + (twice ? SWITCH_BOOST_MS : BOOST_MS);
    if (this.up(owner, 'f')) {
      this.side(owner).formUntil = now + (twice ? FORM_SWITCH_MS : FORM_MS);
      this.sfx(owner, 'screech', dest.x, 0.8, 0.45);
    }
    if (away) {
      this.brood.swapTo(owner, ox, oy);
      for (const p of twice ? [{ x: ox, y: oy }, dest] : [{ x: ox, y: oy }]) {
        this.addFx(owner, 'slash', p.x, p.y, BROOD_SLASH_R, 380, 0);
        for (const t of this.targetsOf(owner)) if (Math.hypot(t.x - p.x, t.y - p.y) <= BROOD_SLASH_R + this.bodyR(t)) { this.hurt(owner, t, BROOD_SLASH_DMG, p.x, p.y); this.stat(owner, 'slashHits'); }
      }
      this.flare(owner);
      this.sfx(owner, 'teleport', dest.x, 1.4, 0.45);
      return;
    }
    if (twice && !ridden) this.slashAt(owner, dest.x, dest.y, pick);
    const slashers = watch ? mine : [pick];
    for (const e of slashers) {
      e.x = ox + (slashers.length > 1 ? Math.cos(e.idx * 1.57) * 14 : 0);
      e.y = oy + (slashers.length > 1 ? Math.sin(e.idx * 1.57) * 14 : 0);
      e.state = 'slash';
      e.target = null;
      e.stateUntil = now + SLASH_HOLD_MS;
      e.slashAt = now;
      e.slashPower = e.shards / this.maxShards(owner);
      this.slashAt(owner, ox, oy, e);
    }
    this.flare(owner);
    this.sfx(owner, 'teleport', dest.x, 1.2, 0.45);
    this.sfx(owner, 'slash', ox, 0.9 + slashers.length * 0.05, 0.5);
  }

  private slashAt(owner: Owner, x: number, y: number, e: Eagle): void {
    this.addFx(owner, 'slash', x, y, SLASH_R, 420, e.shards / this.maxShards(owner));
    const dmg = (SLASH_DMG + SLASH_DMG_PER_SHARD * e.shards) * this.power(e);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= SLASH_R + this.bodyR(t)) { this.hurt(owner, t, dmg, x, y); this.claw(e, t); this.stat(owner, 'slashHits'); }
    }
  }

  /** An eagle's own claws carry what its shards do. */
  private claw(e: Eagle, t: Fighter): void {
    if (!this.simulates(e.owner)) return;
    const f = this.root(t), tips = this.tipsOf(e);
    if (tips.includes('scorch')) this.ignite(e.owner, f, BURN_SHARD_MS);
    if (tips.includes('trap') && !this.netted(e.owner, f)) this.castNet(e.owner, f.x, f.y, NET_HALF_SMALL);
    if (tips.includes('shrapnel')) {
      const a = Math.random() * 6;
      for (let i = 0; i < SPLIT_N; i++) this.spawnShot(e.owner, 'loose', TEX_OBS_SHARD, t.x, t.y, a + i * 2.1, SPLIT_SPEED, 1, SPLIT_LIFE_MS, e, { pierce: true });
    }
  }

  /** Switchblade: whether Become would land its slash on `t`. Side-effect free. */
  landsOn(owner: Owner, t: Fighter): boolean {
    if (!this.focus(owner, 'switchblade') || this.watching(owner) || this.away(owner)) return false;
    const e = this.eaglesOf(owner)[0];
    return !!e && Math.hypot(e.x - t.x, e.y - t.y) < SLASH_R;
  }

  // ── Q: They Watch On ───────────────────────────────────────────────────────

  doWatch(owner: Owner): void {
    const now = this.now;
    this.ensureEagles();
    const mine = this.eaglesOf(owner);
    const first = mine.find((e) => e.idx === 0) ?? mine[0];
    if (!first) return;
    this.eagles = this.eagles.filter((e) => e.owner !== owner || e === first);
    const { len } = this.pathRect();
    for (let i = 1; i < WATCH_EAGLES; i++) {
      const e = this.makeEagle(owner, i, first.s + (len / WATCH_EAGLES) * i);
      // They split off the first eagle and fly out to their places.
      e.x = first.x;
      e.y = first.y;
      e.state = 'return';
      e.perchUntil = first.perchUntil;
      e.perchStart = first.perchStart;
      const hp = this.roundPoint(owner, e.s);
      e.perchX = hp.x;
      e.perchY = hp.y;
      this.eagles.push(e);
      if (this.away(owner)) this.brood.hatch(owner, first.x, first.y);
    }
    this.side(owner).watchUntil = now + WATCH_MS;
    this.addFx(owner, 'spark', first.x, first.y, 30, 500);
    this.flare(owner);
    this.avatar(owner)?.play('raise', this.aimOf(owner), 900);
    this.sfx(owner, 'screech', first.x, 0.9, 0.55);
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 0.7, 0.5);
  }

  private endWatches(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.watchUntil === 0 || this.now < s.watchUntil) continue;
      s.watchUntil = 0;
      for (const e of this.eagles) {
        if (e.owner !== owner || e.idx === 0) continue;
        if (this.up(owner, 'q')) this.divers.push({ owner, x: e.x, y: e.y, dir: e.dir, flap: e.flap, startAt: this.now + e.idx * 170, until: this.now + e.idx * 170 + DIVE_MS, target: null, aim: null });
        else this.addFx(owner, 'puff', e.x, e.y, 20, 420);
      }
      if (this.up(owner, 'q')) this.sfx(owner, 'screech', this.fighter(owner).x, 1.25, 0.55);
      if (this.away(owner)) this.brood.thin(owner);
      this.eagles = this.eagles.filter((e) => e.owner !== owner || e.idx === 0);
    }
  }

  // ── The eagles ─────────────────────────────────────────────────────────────

  private moveEagle(e: Eagle, x: number, y: number, speed: number, dt: number): number {
    const dx = x - e.x, dy = y - e.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.5) {
      const step = Math.min(d, speed * dt);
      e.x += (dx / d) * step;
      e.y += (dy / d) * step;
      e.dir = Math.atan2(dy, dx);
    }
    return d;
  }

  private updateEagles(dt: number): void {
    const now = this.now;
    for (const e of this.eagles) {
      if (this.away(e.owner)) continue;
      e.flap = (e.flap + dt * (e.state === 'patrol' && !this.perched(e) ? 1.6 : 3.2)) % 1;
      switch (e.state) {
        case 'patrol': {
          if (this.riding(e)) {
            // On its archer's shoulder, molting or not.
            const h = this.home(e);
            e.x = h.x;
            e.y = h.y;
            e.dir = this.aimOf(e.owner);
          } else if (e.molt) {
            // Molting: the eagle hangs where it is, wings spread, and sheds its blades.
          } else if (Math.hypot(e.x - this.home(e).x, e.y - this.home(e).y) > 8) {
            // Done molting off its path: fly back before patrolling on.
            e.state = 'return';
            break;
          } else if (this.perched(e)) {
            e.x = e.perchX;
            e.y = e.perchY;
            e.dir = this.beamOf(e).ang;
          } else {
            e.s += EAGLE_SPEED * dt;
            const p = this.roundPoint(e.owner, e.s);
            e.x = p.x;
            e.y = p.y;
            e.dir = p.dir;
          }
          // Swoop on a marked foe.
          if (!e.molt && now >= e.nextSwoopAt) {
            const t = this.nearestMarked(e.owner, e.x, e.y, SWOOP_RANGE);
            if (t) {
              e.state = 'swoop';
              e.target = t;
              e.stateUntil = now + SWOOP_TIMEOUT_MS;
              e.nextSwoopAt = now + SWOOP_CD_MS;
              this.sfx(e.owner, 'screech', e.x, 1.3 + Math.random() * 0.2, 0.25);
            }
          }
          break;
        }
        case 'swoop': {
          const t = e.target;
          if (!this.alive(t) || now >= e.stateUntil) { e.state = 'return'; e.target = null; break; }
          const d = this.moveEagle(e, t.x, t.y, SWOOP_SPEED, dt);
          if (d <= this.bodyR(t) + 6) {
            this.hurt(e.owner, t, (SWOOP_DMG + SWOOP_DMG_PER_SHARD * e.shards) * this.power(e), e.x, e.y);
            this.claw(e, t);
            this.stat(e.owner, 'swoopHits');
            this.addFx(e.owner, 'slash', t.x, t.y, 30, 260, e.shards / this.maxShards(e.owner));
            this.sfx(e.owner, 'claw', t.x, 1.2, 0.4);
            e.state = 'return';
            e.target = null;
          }
          break;
        }
        case 'slash':
          // A slash that ends mid-molt hovers right there (patrol holds a molting eagle in place).
          if (now >= e.stateUntil) e.state = e.molt ? 'patrol' : 'return';
          break;
        case 'return': {
          // Molting: hang where it is — wherever that is — until the blades are spent.
          if (e.molt && !this.riding(e)) break;
          const h = this.home(e);
          if (this.moveEagle(e, h.x, h.y, SWOOP_BACK_SPEED, dt) <= 6) e.state = 'patrol';
          break;
        }
      }
      this.guard(e);
    }
  }

  /** A stocked eagle throws its shards at any enemy that comes near. */
  private guard(e: Eagle): void {
    const now = this.now;
    if (e.shards <= 0 || now < e.nextGuardAt || e.state === 'slash') return;
    const t = this.nearestTarget(e.owner, e.x, e.y, GUARD_R);
    if (!t) return;
    const n = e.shards * GUARD_PER_SHARD, tips = this.tipsOf(e);
    e.shards = 0;
    e.tips = [];
    e.nextGuardAt = now + GUARD_CD_MS;
    const ang = Math.atan2(t.y - e.y, t.x - e.x);
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * GUARD_SPREAD * Math.min(1, n / 3);
      this.spawnShot(e.owner, 'guard', TEX_OBS_SHARD, e.x, e.y, ang + off, GUARD_SPEED + (i % 3) * 30, GUARD_DMG * this.power(e), GUARD_LIFE_MS, e, { tip: tips[i % tips.length], pierce: tips[i % tips.length] === 'shrapnel' });
    }
    this.addFx(e.owner, 'spark', e.x, e.y, 20, 300);
    this.sfx(e.owner, 'ice-shard', e.x, 1.2, 0.4);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | null;
      if (this.sides[owner].flying && f) f.levitating = false;
    }
    for (const f of this.slowed) f.obsidianSlowMult = 1;
    this.slowed.clear();
    this.nets = []; this.strays = []; this.divers = []; this.pending = [];
    this.burns = { player: new Map(), npc: new Map() };
    this.weak = { player: new Map(), npc: new Map() };
    this.moltGate = { player: new Map(), npc: new Map() };
    this.brood.reset();
    this.barMode = '';
    for (const sh of this.shots) if (sh.p.active) sh.p.destroy();
    this.shots = [];
    this.sides = { player: makeSide(), npc: makeSide() };
    this.eagles = [];
    this.fx = [];
    this.marks = { player: new Map(), npc: new Map() };
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.3);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(9.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new ObsidianAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isObsidian('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isObsidian('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isObsidian('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isObsidian('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isObsidian('player') || this.isObsidian('npc')) return false;
    if (this.eagles.length || this.shots.length || this.fx.length || this.nets.length || this.strays.length || this.divers.length || this.slowed.size) return false;
    if (this.burns.player.size || this.burns.npc.size || this.sides.player.flying || this.sides.npc.flying || this.brood.birds.length) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return true;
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
    this.ensureEagles();
    this.endWatches();
    this.updateBrood(dt);
    this.updateEagles(dt);
    this.updateRides();
    this.updateForms();
    this.updateWeak();
    this.updateBarrages();
    this.updateDivers(dt);
    this.updatePerchBeams();
    this.updateMolts();
    this.updateShots(dt);
    this.updateStrays(dt);
    this.updateAfflictions();
    this.relabelBars();
    this.showStatus();
    const now = this.now;
    this.fx = this.fx.filter((f) => now - f.born < f.ms);
    for (const owner of BOTH) {
      const m = this.marks[owner];
      for (const [f, until] of m) if (until <= now || !f.active) m.delete(f);
    }
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    const now = this.now;
    const t = this.t;

    for (const n of this.nets) drawNet(gg, this.col(n.owner), n.x, n.y, n.half, (now - n.born) / (n.until - n.born), now - n.born);
    for (const st of this.strays) {
      const col = this.col(st.owner);
      if (st.call) drawHoming(ag, col, st.x, st.y, st.ang, st.speed);
      else drawStray(gg, col, st.x, st.y, st.ang, 1 - (st.until - now) / STRAY_MS, t, this.canRecall(st.owner));
      drawTip(st.call ? ag : gg, col, st.tip === 'scorch' ? 'scorch' : 'plain', st.x, st.y, st.ang, 0.6, t);
    }
    for (const owner of BOTH) {
      const l = this.side(owner).line;
      if (!l) continue;
      const k = (now - l.born) / (l.until - l.born), armed = now >= l.born + LINE_ARM_MS;
      drawPerchBeam(gg, this.col(owner), l.x, l.y, l.ang, this.rayLen(l.x, l.y, l.ang), armed ? PERCH_HALF_ANG * 2 : PERCH_HALF_ANG * 0.3, armed ? k : Math.min(k, 0.03), t);
    }
    for (const sh of this.shots) {
      if (sh.tip === 'plain' || !sh.p.active || (sh.kind !== 'arrow' && sh.tip !== 'scorch')) continue;
      const a = sh.p.rotation, l = sh.kind === 'arrow' ? 10 : 6;
      drawTip(ag, this.col(sh.owner), sh.tip, sh.p.x + Math.cos(a) * l, sh.p.y + Math.sin(a) * l, a, sh.kind === 'arrow' ? 1 : 0.6, t + sh.bornAt);
    }
    for (const owner of BOTH) for (const [f, b] of this.burns[owner]) {
      if (!this.alive(f) || f.forceInvisible) continue;
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.6 + i / 4) % 1, a = Math.min(1, (b.until - now) / 300) * (1 - k);
        ag.fillStyle(this.col(owner)(TIP_COLOR.scorch), 0.8 * a);
        ag.fillCircle(f.x + Math.sin(i * 2.4 + t * 3) * this.bodyR(f) * 0.8, f.y + 10 - k * 34, 5 - 3 * k);
      }
    }
    for (const e of this.eagles) {
      if (!this.beamLive(e)) continue;
      const bm = this.beamOf(e);
      drawPerchBeam(gg, this.col(e.owner), bm.x, bm.y, bm.ang, bm.len, PERCH_HALF_ANG, (now - e.perchStart) / this.perchMs(e.owner), t + e.seed);
    }
    for (const f of this.fx) {
      const k = (now - f.born) / f.ms;
      const col = this.col(f.owner);
      if (f.kind === 'slash') drawSlash(ag, col, f.x, f.y, f.r, k, f.power, f.seed);
      else if (f.kind === 'weak') {
        ag.lineStyle(3, col(OBU.red), 1 - k); ag.strokeCircle(f.x, f.y, f.r * (0.3 + k));
        for (let i = 0; i < 7; i++) { const a = f.seed + i * 0.9, r0 = f.r * k, r1 = f.r * (0.5 + 1.1 * k); ag.lineBetween(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); }
      } else if (f.kind === 'spark') drawSpark(ag, col, f.x, f.y, f.r, k, f.seed);
      else {
        ag.fillStyle(col(OB.sheen), 0.35 * (1 - k));
        ag.fillCircle(f.x, f.y, f.r * (0.4 + 0.8 * k));
        drawSpark(ag, col, f.x, f.y, f.r * 1.2, k, f.seed);
      }
    }
    for (const d of this.divers) drawEagle(ag, this.col(d.owner), d.x, d.y, d.dir, d.flap, 0.95, 0, now >= d.startAt ? 1 : 0, false, 1);
    this.brood.draw(ag, (o) => this.col(o));
    const order = this.eagles.filter((e) => !this.away(e.owner)).sort((a, b) => a.y - b.y);
    for (const e of order) {
      const col = this.col(e.owner);
      const dive = e.state === 'swoop' ? 1 : e.state === 'slash' ? 0.6 : 0;
      const born = Math.min(1, (now - e.born) / 300);
      const scale = (e.idx === 0 ? 1 : 0.9) * (0.5 + 0.5 * born);
      drawEagle(ag, col, e.x, e.y, e.dir, e.flap, scale, e.shards, dive, this.perched(e) && e.state === 'patrol', 1);
      this.tipsOf(e).forEach((tip, i) => {
        if (tip === 'plain') return;
        const a = e.dir + (i - (e.shards - 1) / 2) * 0.5;
        drawTip(ag, col, tip, e.x + Math.cos(a) * 34 * scale, e.y + Math.sin(a) * 34 * scale, a, 0.65, t + i);
      });
      if (now - e.caughtAt < 260) {
        ag.fillStyle(col(OB.lightCore), 0.5 * (1 - (now - e.caughtAt) / 260));
        ag.fillCircle(e.x, e.y, 16);
      }
    }
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      const fan = (now - s.tipAt) / FAN_MS;
      if (owner === 'player' && fan < 1 && this.alive(f)) drawQuiverFan(sg, this.col(owner), f.x, f.y, s.tip, fan, t);
      for (const [v, w] of this.weak[owner]) if (this.alive(v) && !v.forceInvisible) drawWeakSpot(sg, this.col(owner), v.x, v.y, this.bodyR(v), w.ang, WEAK_HALF, t, owner === 'player' ? 1 : 0.55);
    }
    // Eye marks over the spotted.
    for (const owner of BOTH) {
      for (const [f, until] of this.marks[owner]) {
        if (!this.alive(f) || f.forceInvisible) continue;
        drawEyeMark(sg, this.col(owner), f.x, f.y - this.bodyR(f) - 22, Math.min(1, (until - now) / EYE_MS), t);
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      const s = this.side(owner);
      if (av instanceof ObsidianAvatar) {
        const k = Math.min(1, delta / 120);
        const pull = s.drawing ? this.drawK(owner) : 0;
        av.pull += (pull - av.pull) * (s.drawing ? 1 : k);
        av.wings += ((this.formed(owner) ? 1 : 0) - av.wings) * Math.min(1, delta / 160);
        av.mask += ((this.masked(owner) ? 1 : 0) - av.mask) * Math.min(1, delta / 140);
        av.tip = this.up(owner, 'click') ? s.tip : 'plain';
        av.rush += ((this.boosted(owner) ? 1 : 0) - av.rush) * Math.min(1, delta / 250);
      }
      av.setHold(s.drawing ? 'draw' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private drawK(owner: Owner): number {
    const s = this.side(owner);
    return s.drawing ? Math.min(1, (this.now - s.drawStart) / DRAW_MS) : 0;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isObsidian('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const rmb = pointer.rightButtonDown(), pressed = rmb && !this.rmbLatched;
    this.rmbLatched = rmb;
    if (!this.alive(p)) { s.drawing = false; return; }
    if (pressed && this.up('player', 'click')) this.switchTip('player');
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    // The bow: press to start pulling back, release to loose.
    const down = pointer.leftButtonDown();
    if (down && !s.drawing && p.getCooldownRatio(OBSIDIAN_ID.arrow) >= 1) {
      s.drawing = true;
      s.drawStart = this.now;
    } else if (!down && s.drawing) {
      const k = this.drawK('player');
      s.drawing = false;
      this.setDraw('player', k);
      if (this.api.isOnline && !this.api.isInvasion) this.api.broadcast(`obs-pw:${k.toFixed(2)}`);
      p.castAbility(OBSIDIAN_ID.arrow, ctx());
    }
    if (just(eKey)) p.castAbility(OBSIDIAN_ID.perch, ctx());
    // R molts when it can, and calls the shards home when it cannot.
    if (just(rKey) && !p.castAbility(OBSIDIAN_ID.molt, ctx())) this.doRecall('player');
    if (just(fKey)) p.castAbility(OBSIDIAN_ID.become, ctx());
    if (just(qKey)) p.castAbility(OBSIDIAN_ID.watch, ctx());
    if (this.hasBrood('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil) || !this.doBrood('player'))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  private speedOf(owner: Owner): number {
    const f = this.fighter(owner) as Fighter | null, own = this.isObsidian(owner);
    return (f?.obsidianSlowMult ?? 1) * (own && this.boosted(owner) ? BOOST_MULT : 1) * (own && this.formed(owner) ? FORM_SPEED : 1);
  }
  getPlayerSpeedMult(): number { return this.speedOf('player'); }
  getNpcSpeedMult(): number { return this.speedOf('npc'); }

  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) if (this.fighter(owner) === f && this.formed(owner)) { this.land(owner); return ['Animorph']; }
    return [];
  }

  /** The cards say which arrow is on the string, and when R would call instead of molt. */
  private relabelBars(): void {
    if (!this.isObsidian('player')) return;
    const s = this.side('player'), p = this.api.player;
    const tip = this.up('player', 'click') ? TIP_NAMES[s.tip] : '', call = p.getCooldownRatio(OBSIDIAN_ID.molt) < 1 && this.canRecall('player');
    const mode = `${tip}|${call}`;
    if (mode === this.barMode) return;
    this.barMode = mode;
    for (const bar of this.api.abilityBars) {
      const def = p.element.abilities.find((a) => a.id === bar.abilityId);
      const name = def?.id === OBSIDIAN_ID.arrow ? tip || def.name : def?.id === OBSIDIAN_ID.molt ? (call ? 'Recall' : def.name) : null;
      if (def && name) bar.lbl?.setText(`${def.displayKey}  ${name}`);
    }
  }

  private showStatus(): void {
    const me = this.api.player, s = this.side('player'), mine = this.isObsidian('player'), e = mine ? this.rider('player') : undefined;
    const set = (id: string, on: boolean, name: string, emoji: string, color: number, description: string, until: number): void =>
      this.api.setStatusIndicator(id, on ? { name, emoji, color, description, until } : null);
    set('obs-ride', !!e, 'Falconry', '🦅', OB.beak, 'Your eagle is on your shoulder. It attacks from there, and throws shards with every arrow.', e?.rideUntil ?? 0);
    set('obs-form', mine && this.formed('player'), 'Animorph', '🪽', OB.sheen, 'You have wings: faster, floating over the ground. Perch and Molt work from you as well.', s.formUntil);
    set('obs-mask', this.mastered('player') && !this.masked('player'), 'Unmasked', '🎭', OBU.red, 'No crow mask, so no weak spots, until it grows back.', s.maskOffUntil);
    const burn = this.burns.npc.get(me);
    set('obs-burn', !!burn, 'Scorching Tip', '🔥', OBU.ember, 'A hot obsidian tip is burning you.', burn?.until ?? 0);
    set('obs-net', me.obsidianSlowMult < 1, 'Netted', '🕸️', OBU.rope, 'Slowed by 40% while you stand in the net.', Math.max(0, ...this.nets.filter((n) => n.owner === 'npc').map((n) => n.until)));
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isObsidian('player')) return null;
    if (abilityId === BROOD_ID) return this.away('player') ? this.brood.leftMs('player') / BROOD_MS : Phaser.Math.Clamp(1 - (this.side('player').broodReadyAt - this.now) / BROOD_CD_MS, 0, 1);
    if (abilityId === OBSIDIAN_ID.molt && this.api.player.getCooldownRatio(OBSIDIAN_ID.molt) < 1 && this.canRecall('player')) return 1;
    if (abilityId !== OBSIDIAN_ID.arrow || !this.side('player').drawing) return null;
    return this.drawK('player');
  }

  /**
   * Splice's Graft. The eagles are Obsidian's own passive (they only exist for an Obsidian side and
   * Become swaps the body with them), so an enemy's never changes sides; the caster's own are grafted
   * (no health: harder swoops, slashes and shards).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const e of this.eagles) {
      if (e.owner !== caster || Math.hypot(e.x - x, e.y - y) > radius) continue;
      if (dryRun ? graftStacks(e) >= GRAFT_MAX_STACKS : !graftBoost(e)) continue;
      n++;
      report?.(e.x, e.y, false);
    }
    return n;
  }

  /** Online pseudo-casts: anything `obs-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('obs-')) return false;
    const [head, a, b, c] = id.split(':');
    const v = Number(a), w = Number(b), mx = this.api.width - v, ok = Number.isFinite(v) && Number.isFinite(w);
    if (head === 'obs-pw' && Number.isFinite(v)) this.setDraw('npc', v);
    else if (head === 'obs-eye' && Number.isFinite(v)) this.marks.npc.set(this.api.player, this.now + v);
    else if (head === 'obs-tp') { this.side('npc').tip = QUIVER[v] ?? 'scorch'; }
    else if (head === 'obs-rd') { const e = this.eagles.find((q) => q.owner === 'npc' && q.idx === v); if (e) this.ride(e); }
    else if (head === 'obs-rc') this.doRecall('npc');
    else if (head === 'obs-bd') { this.side('npc').broodReadyAt = 0; this.doBrood('npc'); }
    else if (head === 'obs-ba') this.barrage('npc', Phaser.Math.Clamp(v || 0, 0, 12), LINE_DMG, this.api.player, true);
    else if (head === 'obs-bn' && Number.isFinite(v)) this.burns.npc.set(this.api.player, { until: this.now + v, next: Infinity });
    else if (head === 'obs-nt' && ok) this.castNet('npc', mx, w, Number(c) || NET_HALF);
    else if (head === 'obs-ld' && ok) this.brood.land('npc', mx, w);
    else if (head === 'obs-ln' && ok) this.side('npc').line = { x: mx, y: w, ang: Math.PI - (Number(c) || 0), born: this.now, until: this.now + LINE_ARM_MS + LINE_MS, hit: new Set() };
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Arrow → eagle: an arrow shot into an eagle stocks a shard, so a bot with a hungry eagle and
  //     no target close by feeds it (`feedShot`).
  //   Shards → guard / Molt / Become / swoops: everything scales with stored shards, so Molt waits
  //     for a stocked eagle near the target (`moltValue`) and Become fires when the target is in
  //     slash range of where the bot stands (`becomeValue`).
  //   Perch → eye mark → swoops + homing: perch when the target is near an eagle's beam line
  //     (`beamNear`); then loose arrows at a marked target, which home onto it.
  //   Quiver: a net for someone far and loose, shrapnel up close, fire for whoever is not burning (`pickTip`).
  //   Own light → the eagle on the shoulder: perch with a beam near itself too, and walk into it (`ownLight`).
  //   Shards on the floor → Recall, when enough of them would fly home through the target (`recallValue`).
  //   Animorph → its own perch line at the target, and Molt from its own body up close.
  //   Brood → every arrow at the target, never at the eagle; Perch once they are marked; Molt with the flock on them.
  //   They Watch On multiplies all of the above: thrown when the target is close and hurt, or to
  //     escape — and Become then lands on the eagle farthest from the target.

  /** Where to shoot to feed one of `owner`'s eagles: a hungry eagle in range, led for its flight. Side-effect free. */
  feedShot(owner: Owner, from: Fighter, within = 520): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = within;
    if (this.away(owner)) return null;
    for (const e of this.eagles) {
      if (e.owner !== owner || e.shards >= this.maxShards(owner) || this.riding(e) || e.state !== 'patrol') continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (d >= bd) continue;
      // Lead the eagle along its path by the arrow's flight time.
      const lead = this.perched(e) ? 0 : (d / ARROW_SPEED_FULL) * EAGLE_SPEED;
      const p = this.perched(e) ? { x: e.x, y: e.y } : this.roundPoint(owner, e.s + lead);
      bd = d;
      best = { x: p.x, y: p.y };
    }
    return best;
  }

  /** Shards stored across `owner`'s eagles within `r` of (x, y). Side-effect free. */
  moltValue(owner: Owner, x: number, y: number, r = 300): number {
    let n = 0;
    for (const e of this.eagles) if (e.owner === owner && Math.hypot(e.x - x, e.y - y) <= r) n += 1 + e.shards;
    return n;
  }

  /** Total shards stored by `owner`'s eagles. Side-effect free. */
  shardTotal(owner: Owner): number {
    return this.eagles.reduce((n, e) => n + (e.owner === owner ? e.shards : 0), 0);
  }

  /** Whether `t` stands within `slack` px of the line an eagle's perch beam would shine along. Side-effect free. */
  beamNear(owner: Owner, t: Fighter, slack = 70): boolean {
    const b = this.api.bounds;
    for (const e of this.eagles) {
      if (e.owner !== owner) continue;
      const ang = Math.atan2(b.centerY - e.y, b.centerX - e.x);
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = t.x - e.x, ry = t.y - e.y;
      if (rx * c + ry * s < 0) continue;
      if (Math.abs(rx * -s + ry * c) <= slack) return true;
    }
    return false;
  }

  /** How many of the shards lying about would pass through `t` on their way home. Side-effect free. */
  recallValue(owner: Owner, t: Fighter): number {
    if (!this.canRecall(owner)) return 0;
    let n = 0;
    for (const s of this.strays) {
      if (s.owner !== owner || s.call) continue;
      const h = this.homeFor(s);
      if (this.segDist(t.x, t.y, s.x, s.y, h.x, h.y) <= this.bodyR(t) + 6) n++;
    }
    return n;
  }

  /** The nearest point of one of `owner`'s own lights, if stepping into it would bring the eagle down. Side-effect free. */
  ownLight(owner: Owner, within = 220): { x: number; y: number } | null {
    if (!this.up(owner, 'e') || this.rider(owner)) return null;
    const f = this.fighter(owner);
    let best: { x: number; y: number } | null = null, bd = within;
    for (const e of this.eaglesOf(owner)) {
      if (!this.beamLive(e)) continue;
      const bm = this.beamOf(e), c = Math.cos(bm.ang), s = Math.sin(bm.ang), u = Phaser.Math.Clamp((f.x - bm.x) * c + (f.y - bm.y) * s, 40, bm.len - 40);
      const x = bm.x + c * u, y = bm.y + s * u, d = Math.hypot(x - f.x, y - f.y);
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best;
  }

  private pickTip(t: Fighter, dist: number): Tip {
    if (dist > 170 && !this.netted('npc', t)) return 'trap';
    if (dist < 170 || this.burns.npc.has(t)) return 'shrapnel';
    return 'scorch';
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const bounds = this.api.bounds;
    const marked = this.isMarked('npc', t);
    const watch = this.watching('npc'), away = this.away('npc'), formed = this.formed('npc');

    if (!b.skipSpecials) {
      if (this.recallValue('npc', t) >= 3) this.doRecall('npc');
      // Brood: to follow up a target it can hit, and not while a stocked eagle is about to be of use.
      if (!away && b.dist < 480 && this.shardTotal('npc') < 2 && Date.now() >= Math.max(self.disarmedUntil, self.silencedUntil)) this.doBrood('npc');
      if (away || formed) {
        if ((formed && b.dist < 420) || (away && marked && this.brood.working('npc'))) {
          const c = cast(OBSIDIAN_ID.perch, t.x, t.y);
          if (c) return c;
        }
        const flock = away ? this.brood.centre('npc') : null;
        if ((formed && b.dist < 270) || (flock && !(this.up('npc', 'f') && self.getCooldownRatio(OBSIDIAN_ID.become) > 0.7) && Math.hypot(flock.x - t.x, flock.y - t.y) < 150)) {
          const c = cast(OBSIDIAN_ID.molt);
          if (c) return c;
        }
      }
      // They Watch On: to press a hurt target, or to get out of trouble.
      if ((t.hp / Math.max(1, t.maxHp) < 0.55 && b.dist < 420) || (b.hpRatio < 0.3 && b.dist < 200)) {
        const c = cast(OBSIDIAN_ID.watch, t.x, t.y);
        if (c) return c;
      }
      // Perch when the target stands near a beam line.
      if (!away && !marked && (this.beamNear('npc', t, watch ? 110 : 70) || (this.up('npc', 'e') && !this.rider('npc') && this.beamNear('npc', self, 90)))) {
        const c = cast(OBSIDIAN_ID.perch);
        if (c) return c;
      }
      // Molt with stocked eagles close to the target.
      // With wings nearly ready, hold it: a molt from both is worth the wait.
      const wingsSoon = this.up('npc', 'f') && !formed && self.getCooldownRatio(OBSIDIAN_ID.become) > 0.7;
      if (!away && !wingsSoon && this.moltValue('npc', t.x, t.y) >= (watch ? 4 : 2)) {
        const c = cast(OBSIDIAN_ID.molt);
        if (c) return c;
      }
      // Become: the eagle slashes where the bot stands, so do it with the target close — or to escape.
      if (this.landsOn('npc', t) || (b.dist < SLASH_R && (this.shardTotal('npc') > 0 || watch)) || (b.hpRatio < 0.4 && b.dist < 160) || (this.up('npc', 'f') && !formed && b.dist > 180 && b.dist < 420)) {
        const c = cast(OBSIDIAN_ID.become);
        if (c) return c;
      }
    }

    // The bow. Feed a hungry eagle when the target is far; otherwise shoot the target, pulling
    // back harder the farther it stands (a marked target gets quick homing shots).
    let shot: string | null = null;
    const long = this.focus('npc', 'longbow');
    const feed = b.dist > (this.heeled('npc') ? 160 : 300) ? this.feedShot('npc', self) : null;
    if (this.up('npc', 'click') && self.getCooldownRatio(OBSIDIAN_ID.arrow) >= 1) this.switchTip('npc', this.pickTip(t, b.dist));
    if (feed) {
      this.setDraw('npc', 0.6);
      shot = cast(OBSIDIAN_ID.arrow, feed.x, feed.y);
    } else if (long && this.now - this.side('npc').shotAt < LONGBOW_BOT_GAP_MS) {
      // Still pulling the string back.
    } else if (long && b.dist < 640) {
      this.setDraw('npc', 1);
      shot = cast(OBSIDIAN_ID.arrow, b.aimX, b.aimY);
    } else if (b.dist < 640) {
      this.setDraw('npc', marked ? 0.2 : Phaser.Math.Clamp((b.dist - 120) / 400, 0.15, 1) * (0.6 + 0.4 * (1 - this.api.npcSlack)));
      shot = cast(OBSIDIAN_ID.arrow, b.aimX, b.aimY);
    }
    if (!shot) this.setDraw('npc', 0);

    // An archer's distance.
    const want = 300, light = this.ownLight('npc');
    if (light) b.moveToward(light.x, light.y, 4);
    // On the wing with a molt to give: in close.
    else if (formed && b.hpRatio > 0.35 && self.getCooldownRatio(OBSIDIAN_ID.molt) >= 1) b.moveToward(t.x, t.y, 190);
    else if (b.dist < want - 100) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 180) {
      b.moveToward(t.x, t.y, want);
    }
    return shot;
  }
}
