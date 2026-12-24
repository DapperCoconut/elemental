import Phaser from 'phaser';
import { type DamageOpts, type Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { cloneProjectile } from '../../combat/CloneProjectile';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { gravityElement } from '../gravity';
import { GRAVITY, GravityAvatar, GravityFx, METEOR_TONES, NPC_TONES, VOID_TONES, rnd, type GravityTones } from './GravityVisuals';
import {
  METEOR_ENTRY, drawCataGhost, drawComet, drawMeteorMark, drawOrbitHalo, drawScorch, drawSkyBar, drawSlamGrip,
  drawMassiveCrust, drawMassiveMark, drawTrail, meteorPos,
} from './GravityMeteorVisuals';
import {
  drawFloating, drawHoverShadow, drawJetOver, drawJetUnder, drawReapSweep, drawRocket, drawScythe, drawTentacle,
  drawTracer, drawUprooted, drawWallFloor, drawWind, jetWingTips,
} from './GravityBoundVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const GRAVITY_ELEMENT_ID = 'gravity';
export const GRAVITY_ID = {
  click: 'grav-pierce',
  e: 'grav-meteor',
  r: 'grav-reap',
  f: 'grav-slam',
  q: 'grav-unbound',
};
export const APOCALYPSE_ID = 'apocalypse';

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface GravityExtras {
  /** Under the top health bar, where Apocalypse's budget sits. */
  stripTop(): number;
  hasPerk(owner: Owner, perkId: string): boolean;
  /** The Quake perk's ridge (EarthKit's tsunami slab, repainted). */
  spawnQuakeWave(owner: Owner, x: number, y: number): void;
  /** Splice or Mirror is holding this kit: the player keeps their own legs. */
  carried(): boolean;
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  purgeSummons(x: number, y: number, r: number, except: Owner, report: (px: number, py: number) => void): number;
  /** `dryRun` only reports: how the bot counts what it could uproot. */
  graftSummons(
    x: number, y: number, r: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean,
  ): number;
}

// ── Passive: Bound ────────────────────────────────────────────────────────────
/** Where each tentacle stands off the body at rest. They sum to nothing, so the body hangs in the middle. */
const STANCE = [[58, -36], [-58, -36], [58, 36], [-58, 36]] as const;
const WIGGLE = 16;
/** How hard the tentacles haul the body to the middle of their claws, and how fast at most. */
const HAUL = 9;
const HAUL_MAX = 620;
/** Farther than this from where the claws would have it, for this long: they let go and re-plant. */
const TORN_DIST = 130;
const TORN_MS = 200;
/** Moved this far in one frame: a teleport, so the claws re-plant there at once. */
const BLINK_DIST = 60;
const STEP_MS = 150;
const SETTLE_MS = 650;
const HOVER_LIFT = 30;

// ── Click: Gravity Pierce ─────────────────────────────────────────────────────
const PIERCE_REACH = 240;
const PIERCE_DMG = 11;
const PIERCE_HW = 15;
const PIERCE_WIND_MS = 60;
const PIERCE_MS = 165;
const PIERCE_SLOW = 0.68;
const PIERCE_SLOW_MS = 1200;

// ── Click+: Gravity Fields ────────────────────────────────────────────────────
const WIND_R = 150;
const WIND_PUSH = 620;
const WIND_LINGER_MS = 900;

// ── E: Meteor Fall ────────────────────────────────────────────────────────────
const METEOR_FALL_MS = 2200;
const METEOR_R = 80;
const METEOR_DMG = 24;
const METEOR_DIST = 420;
const METEOR_ROCK = 21;
/** E+, Requiem Point. */
const CORE_FRAC = 0.34;
const CORE_MAX = 60;
const CORE_MULT = 2.2;
const SHOCK_FRAC = 2.6;
const SHOCK_DMG = 6;

// ── R: Gravity Reap ───────────────────────────────────────────────────────────
const REAP_R = 180;
const REAP_HALF = 1.25;
const REAP_DMG = 16;
const REAP_MS = 300;
const REAP_HIT_MS = 110;
const FLOAT_MS = 5000;
const FLOAT_SPEED = 1050;
const SHARDS = 7;
const SHARD_FALL_MS = 650;
const SHARD_R = 42;
const SHARD_DMG = 11;
const SHARD_DIST = 200;
const SHARD_ROCK = 8;
/** R+, Harvest. */
const LIFT_MS = 12000;
const LIFT_R = 24;
const LIFT_H = 30;
const LIFT_SPEED = 1150;
const LIFT_DMG = 32;
const LIFT_BLAST = 58;

// ── F: Gravity Slam ───────────────────────────────────────────────────────────
const SLAM_ARM_MS = 2000;
const SLAM_SPEED = 1500;
const SLAM_MAX_MS = 1400;
const SLAM_WALL_DMG = 26;
const SLAM_STUN_MS = 600;
/** F+, Gravity Shift. */
const WALL_MS = 5000;
const WALL_JUMP = 430;
const WALL_PULL = 1150;

// ── Q: Unbounded ──────────────────────────────────────────────────────────────
const JET_MS = 8000;
const JET_SPEED = 540;
const JET_TURN = 4.6;
const JET_RED_SPEED = 1.3;
const GUN_MS = 130;
const GUN_RANGE = 340;
const GUN_SPEED = 1150;
const GUN_DMG = 2;
const GUN_SLOW = 0.75;
const GUN_SLOW_MS = 800;
const STRIKE_MS = 2500;
const STRIKE_N = 5;
const STRIKE_N_RED = 8;
const STRIKE_GAP_MS = 170;
const STRIKE_R = 58;
const STRIKE_DMG = 14;
const RAM_R = 48;
const RAM_DMG = 40;
const RAM_EVERY_MS = 1000;
const ROCKET_MS = 1800;
const ROCKET_SPEED = 720;
const ROCKET_DMG = 16;
const GROUNDED_MS = 2500;
const CRASH_SPEED = 1200;
const CRASH_MAX_MS = 1300;
const CRASH_R = 150;
const CRASH_DMG = 60;

// ── Focuses ─────────────────────────────────────────────────────────────────
/** Starfall: the sky does the work. */
const STARFALL_FALL_MS = 1500;
const STARFALL_DMG_MULT = 1.35;
const STARFALL_SHARDS = 10;
const STARFALL_PIERCE_MULT = 0.6;
/** Crush: the walls do. */
const CRUSH_WALL_DMG = 38;
const CRUSH_FLOAT_DMG = 8;
/** Ace: the jet does. */
const ACE_JET_MS = 12000;
const ACE_ARMS_MULT = 1.25;
const ACE_GUN_DMG = 3;
const ACE_GROUND_MULT = 0.75;

// ── Mastery: Force of Nature ──────────────────────────────────────────────────
const CATCH_R = 115;
const HOLD_R = 52;
const CAPTURE_EASE_MS = 300;
/** After a held shot leaves, the field needs this long before it takes another. */
const RECATCH_MS = 1500;
/** "300% more damage". */
const LAUNCH_MULT = 4;
const LAUNCH_SPEED = 900;
const BURST_N = 5;
const BURST_FRAC = 1 / 3;
const BURST_CHOKE = 0.055;
const RELEASE_TRAIL_MS = 1500;

// ── Mastery: Apocalypse ───────────────────────────────────────────────────────
interface SkyTier { cost: number; r: number; dmg: number; rock: number }
const SKY_BUDGET = 100;
const SKY_TIERS: SkyTier[] = [
  { cost: 6, r: 42, dmg: 12, rock: 9 },
  { cost: 10, r: 60, dmg: 18, rock: 12 },
  { cost: 18, r: 85, dmg: 28, rock: 16 },
  { cost: 30, r: 120, dmg: 42, rock: 22 },
  { cost: 50, r: 170, dmg: 64, rock: 30 },
  // Its radius is the screen's: see `skyOf`.
  { cost: SKY_BUDGET, r: 480, dmg: 110, rock: 130 },
];
const MASSIVE = SKY_TIERS.length - 1;
const MASSIVE_ULT = 25;
const SKY_DEFAULT_TIER = 2;
const SKY_PLACE_MS = 12000;
const SKY_CD_MS = 12000;
const SKY_FALL_MS = 1500;
const MASSIVE_FALL_MS = 2600;
const SKY_STAGGER_MS = 220;
const SKY_DIST = 560;
/** A remote placement that never hears its go signal is dropped this long after the last mark. */
const SKY_GRACE_MS = 14000;

interface Pt { x: number; y: number }
interface Claw {
  /** Where it holds the ground; the body hangs from the middle of these. */
  px: number; py: number;
  /** Where it is drawn. */
  x: number; y: number;
  mode: 'plant' | 'step' | 'thrust';
  t0: number; fx: number; fy: number;
  /** Where a thrust is going. */
  to: Pt;
  hit: Set<Fighter>;
}
type MeteorKind = 'meteor' | 'shard' | 'strike' | 'sky' | 'massive';
interface Meteor {
  owner: Owner; kind: MeteorKind;
  x: number; y: number; r: number; dmg: number; rock: number;
  born: number; fireAt: number; seed: number;
  /** Apocalypse: placed, not yet falling. */
  held: boolean;
  dist: number;
}
interface Scorch { x: number; y: number; r: number; born: number; ms: number; seed: number }
interface Flight { kind: 'slam' | 'float'; by: Owner; vx: number; vy: number; until: number; trail: Pt[]; selfApplied: boolean }
type WallSide = 'l' | 'r' | 't' | 'b';
interface Wallbound { by: Owner; side: WallSide; until: number; off: number; vel: number; hopAt: number }
interface Swing { owner: Owner; ang: number; dir: number; born: number; landed: boolean }
interface Lifted {
  owner: Owner; x: number; y: number; born: number; seed: number;
  img: Phaser.GameObjects.Image | null;
  shot: Snapshot | null;
  vx: number; vy: number; flying: boolean; until: number;
}
/** One picture of the field, shared by everything uprooted in the same swing. */
interface Snapshot { rt: Phaser.GameObjects.RenderTexture; users: number }
interface Bullet { owner: Owner; x: number; y: number; vx: number; vy: number; until: number }
interface Rocket { owner: Owner; x: number; y: number; ang: number; target: Fighter; until: number }
interface Strike { owner: Owner; x: number; y: number; ang: number; n: number; i: number; nextAt: number; red: boolean }
interface Jet {
  born: number; until: number; ang: number; bank: number; burn: number; red: boolean;
  gunAt: number; strikeAt: number; rocketAt: number; side: number;
  rammed: Map<Fighter, number>;
  trails: [Pt[], Pt[]];
  /** Q+: on the way down. */
  crash: (Pt & { until: number }) | null;
  lx: number; ly: number;
}
interface HeldShot { p: Projectile; fromX: number; fromY: number; born: number; mirror: boolean }
interface Released { owner: Owner; p: Projectile; until: number; trail: Pt[] }
interface SkyMark { dx: number; dy: number; tier: number }
interface Fx { kind: 'flash'; owner: Owner; x: number; y: number; r: number; born: number; ms: number }
interface Side {
  claws: Claw[];
  planted: boolean;
  nextClaw: number;
  lastPierce: number;
  /** The middle the claws are walking back to standing round, once things are quiet. */
  stance: Pt | null;
  tornSince: number;
  /** Where the body was last frame. */
  lastX: number; lastY: number;
  hover: boolean;
  wishX: number; wishY: number;
  windAng: number; windUntil: number;
  slamArmedUntil: number;
  slamVictim: Fighter | null;
  swingDir: number;
  jet: Jet | null;
  held: HeldShot | null;
  recatchAt: number;
  placing: boolean;
  placeUntil: number;
  budget: number;
  tier: number;
  skyReadyAt: number;
  pattern: SkyMark[] | null;
}
function makeSide(): Side {
  return {
    claws: [], planted: false, nextClaw: 0, lastPierce: -99999, stance: null, tornSince: 0, lastX: 0, lastY: 0, hover: false, wishX: 0, wishY: 0,
    windAng: 0, windUntil: 0, slamArmedUntil: 0, slamVictim: null, swingDir: 1, jet: null, held: null, recatchAt: 0,
    placing: false, placeUntil: 0, budget: 0, tier: SKY_DEFAULT_TIER, skyReadyAt: 0, pattern: null,
  };
}
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);

/**
 * Gravity (element id `gravity`) — reworked 2026-12-23. The Natural Field, tension, Handicap,
 * Crumple and Cataclysm are gone (Cataclysm lives on as the mastery's Apocalypse).
 *
 * - Bound (passive): four metal tentacles hold the caster off the floor. They hover (`airborne` +
 *   `levitating`: the shared melee swings and settled floor hazards miss), but cannot walk: the
 *   body hangs from the middle of the four claws and the movement keys only sway it.
 * - Click, Gravity Pierce: the next tentacle is thrust at the cursor, hurting and slowing everyone
 *   along it, and plants there — which drags the middle, and so the body, that way. Click+ (Gravity
 *   Fields): moving stirs a wind that pushes enemy shots the way the caster is going.
 * - E, Meteor Fall: one meteor at the cursor, 2.2s to fall. E+ (Requiem Point): the dead centre of
 *   every impact hits far harder, and every landing throws a wide, weak shockwave.
 * - R, Gravity Reap: a scythe swing. Own meteors in reach (the rock or its mark) shatter into 7
 *   widely scattered shards; enemies float for 5s, and any hit throws a floating body into the wall
 *   (`Fighter.gravityFloatHit`). R+ (Harvest): enemy summons and buildings in the swing are purged
 *   and come up as floating wrecks; reaping or slamming those fires them.
 * - F, Gravity Slam: the next direction pressed (the cursor after 2s) throws the enemy into that
 *   wall. F+ (Gravity Shift): they are held to that wall for 5s, walking on it, able only to jump.
 * - Q, Unbounded: 8s as a jet. Steered by the cursor with a limited turn rate; fires on its own,
 *   calls 5-meteor airstrikes, rams anyone in the air, and rockets them down (`highGravityUntil`).
 *   Q+: red, 30% faster, 8 meteors with shards round each, and it ends in a crash on the cursor.
 * - Mastery, Force of Nature: one incoming shot is caught and held; right-click throws it back for
 *   4× damage, Reap splits it into five. Apocalypse (bindable): set a pattern of meteors from a
 *   budget once, then every use drops the same pattern on the cursor; right-click plans a new one.
 *
 * Online: each sim decides its own Gravity's hits; victims' bodies are moved only by the machine
 * that owns them. Relays, all `grv-`: `cp:x:y` the shooter's sim says its shot was caught; `fl:ang`
 * the held shot was thrown; `sd:ang` slam direction; `lz:ang` a hit threw a floating body; `gd` a
 * rocket brought them down; `as:x:y:ang` an airstrike; `cr:x:y` / `ue` the jet crashes / ends;
 * `cm:x:y:tier`, `cg`, `pt:x,y,tier;…` Apocalypse's marks, go, and a whole pattern.
 */
export class GravityKit implements KitModule {
  readonly id = GRAVITY_ELEMENT_ID;
  private api: KitArenaApi & GravityExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, GravityFx | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private skyText: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private meteors: Meteor[] = [];
  private scorches: Scorch[] = [];
  private released: Released[] = [];
  private flights = new Map<Fighter, Flight>();
  private floats = new Map<Fighter, { by: Owner; until: number; lockUntil: number }>();
  private walls = new Map<Fighter, Wallbound>();
  private swings: Swing[] = [];
  private lifted: Lifted[] = [];
  private bullets: Bullet[] = [];
  private rockets: Rocket[] = [];
  private strikes: Strike[] = [];
  private slows = new Map<Fighter, { mult: number; until: number }>();
  /** Fighters whose `gravitySlowMult` we wrote, so it can be put back. */
  private slowed = new Set<Fighter>();
  private fx: Fx[] = [];
  private wheelBound = false;
  private barsMode = '';
  private t = 0;
  private dt = 1 / 60;
  private hitN = 0;
  private leftWas = false;
  private rightWas = false;

  constructor(api: KitArenaApi & GravityExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyOf(f: Fighter): Phaser.Physics.Arcade.Body | null { return f.body as Phaser.Physics.Arcade.Body | null; }
  private bodyR(f: Fighter): number { return this.bodyOf(f)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private ma(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private tones(owner: Owner): GravityTones { return owner === 'player' ? VOID_TONES : NPC_TONES; }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean {
    return this.isGrav(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player' && this.isGrav('player')) this.api.addMasteryStat(key, n); }
  /** The replica of a remote Gravity plays everything left-to-right mirrored; seeded scatter must flip with it. */
  private scatterAng(owner: Owner, a: number): number { return owner === 'npc' && this.online ? Math.PI - a : a; }

  private isGrav(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === GRAVITY_ELEMENT_ID : this.api.npcElementId === GRAVITY_ELEMENT_ID;
  }

  /** The tentacles are this body's only legs (not while Splice or Mirror is borrowing the kit). */
  private bound(owner: Owner): boolean {
    return this.isGrav(owner) && (owner === 'npc' || !this.api.carried());
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private gfx(owner: Owner): GravityFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new GravityFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Off the floor by any means: flying, hovering, or made weightless by Gravity Reap. */
  isAloft(f: Fighter): boolean { return f.airborne || f.levitating || f.gravityFloatUntil > Date.now(); }

  /** Every hit the Gravity's own sim decides. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    // The nudge keeps a hovering victim from reading a Gravity who has stood still as a settled
    // floor hazard (`isStationaryFor`): none of these hits are something lying on the ground.
    this.hitN = (this.hitN + 1) % 2;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x + this.hitN * 2.5, sourceY: y, aoe });
    return Math.max(0, t.lastIncomingDamage);
  }

  private focus(owner: Owner, name: 'starfall' | 'crush' | 'ace'): boolean {
    return this.api.hasFocus(owner, `gravity-${name}`);
  }
  private pierceDmg(owner: Owner): number {
    return PIERCE_DMG * (this.focus(owner, 'starfall') ? STARFALL_PIERCE_MULT : this.focus(owner, 'ace') ? ACE_GROUND_MULT : 1);
  }
  private meteorDmg(owner: Owner): number {
    return METEOR_DMG * (this.focus(owner, 'starfall') ? STARFALL_DMG_MULT : this.focus(owner, 'ace') ? ACE_GROUND_MULT : 1);
  }
  private fallMs(owner: Owner): number { return this.focus(owner, 'starfall') ? STARFALL_FALL_MS : METEOR_FALL_MS; }
  private jetMs(owner: Owner): number { return this.focus(owner, 'ace') ? ACE_JET_MS : JET_MS; }
  /** The jet's ram, strikes and rockets. */
  private jetArms(owner: Owner): number { return this.focus(owner, 'ace') ? ACE_ARMS_MULT : 1; }

  private blast(owner: Owner, x: number, y: number, r: number, dmg: number): Fighter[] {
    const hit: Fighter[] = [];
    if (!this.simulates(owner)) return hit;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      hit.push(t);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
    return hit;
  }

  /** Online the victim's sim gets the slow mirrored, so only the owner's sim keeps it. */
  private slow(owner: Owner, t: Fighter, mult: number, ms: number): void {
    if (!this.simulates(owner)) return;
    const cur = this.slows.get(t);
    const live = cur && cur.until > this.now ? cur : null;
    this.slows.set(t, { mult: Math.min(live?.mult ?? 1, mult), until: Math.max(live?.until ?? 0, this.now + ms) });
  }

  private applyMults(): void {
    for (const f of this.slowed) f.gravitySlowMult = 1;
    this.slowed.clear();
    for (const [f, s] of this.slows) {
      if (!f.active || this.now >= s.until) { this.slows.delete(f); continue; }
      f.gravitySlowMult = s.mult;
      this.slowed.add(f);
    }
  }

  // ── Passive: Bound ─────────────────────────────────────────────────────────

  private plantAround(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.claws = STANCE.map(([ox, oy]) => {
      const p = this.clamp(f.x + ox, f.y + oy, 10);
      return { px: p.x, py: p.y, x: p.x, y: p.y, mode: 'plant' as const, t0: 0, fx: p.x, fy: p.y, to: p, hit: new Set<Fighter>() };
    });
    s.planted = true;
    s.stance = null;
    s.tornSince = 0;
    s.lastX = f.x; s.lastY = f.y;
  }

  /** Where the body hangs: the middle of the four claws. */
  private middle(s: Side): Pt {
    let x = 0, y = 0;
    for (const c of s.claws) { x += c.px; y += c.py; }
    return { x: x / 4, y: y / 4 };
  }

  /** The claws are carrying this body right now, on the machine that owns it. */
  private hauling(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    return this.bound(owner) && s.planted && !s.jet && this.alive(f) && !f.netGhost && !this.flights.has(f) && !this.walls.has(f);
  }

  /** The haul toward the middle of the claws, plus the sway of whatever way they lean. `scale` is every speed multiplier. */
  private haul(owner: Owner, scale: number): { vx: number; vy: number } {
    const s = this.side(owner), f = this.fighter(owner);
    const m = this.middle(s);
    const home = this.clamp(m.x + s.wishX * WIGGLE, m.y + s.wishY * WIGGLE, this.bodyR(f));
    const dx = home.x - f.x, dy = home.y - f.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.5) return { vx: 0, vy: 0 };
    const v = Math.min(HAUL_MAX, d * HAUL) * Phaser.Math.Clamp(scale, 0, 2);
    return { vx: (dx / d) * v, vy: (dy / d) * v };
  }

  private rooted(f: Fighter): boolean {
    return f.stunnedUntil > Date.now() || f.frozenUntil > this.now;
  }

  private tickBound(): void {
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      const on = this.isGrav(owner) && this.alive(f);
      // Hovering, on both machines: the attacker's sim asks its replica whether a swing passes under.
      const hover = on && (this.bound(owner) || !!s.jet);
      if (hover) { f.airborne = true; f.levitating = true; s.hover = true; }
      else if (s.hover) { s.hover = false; if (f) { f.airborne = false; f.levitating = false; } }
      if (!on) { s.planted = false; s.claws = []; continue; }
      if (s.jet || this.flights.has(f) || this.walls.has(f)) { s.planted = false; continue; }
      if (!s.planted) this.plantAround(owner);

      if (owner === 'player') {
        const dir = this.moveDir();
        s.wishX = dir === null ? 0 : Math.cos(dir);
        s.wishY = dir === null ? 0 : Math.sin(dir);
      }
      if (this.hauling(owner)) {
        if (Math.hypot(f.x - s.lastX, f.y - s.lastY) > BLINK_DIST) this.plantAround(owner);
        s.lastX = f.x; s.lastY = f.y;
        if (owner === 'npc') {
          // The AI has steered already; for a Gravity that is only a lean.
          const b = this.bodyOf(f);
          if (b && f.puppetControlledUntil <= this.now) {
            const sp = Math.hypot(b.velocity.x, b.velocity.y);
            s.wishX = sp > 20 ? b.velocity.x / sp : 0;
            s.wishY = sp > 20 ? b.velocity.y / sp : 0;
            const v = this.rooted(f) ? { vx: 0, vy: 0 } : this.haul(owner, this.api.speedMultOf(f));
            b.setVelocity(v.vx, v.vy);
          }
        }
        // Dragged off, teleported or blocked by a wall: let go and stand where they are.
        const m = this.middle(s);
        if (Math.hypot(m.x - f.x, m.y - f.y) > TORN_DIST) {
          if (s.tornSince <= 0) s.tornSince = this.now;
          else if (this.now - s.tornSince > TORN_MS) this.plantAround(owner);
        } else s.tornSince = 0;
      }
      this.tickClaws(owner);
    }
  }

  private tickClaws(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner), now = this.now;
    // Legs only for show (a replica, or a borrowed kit) walk after the body; real ones settle round the middle.
    const follow = !this.hauling(owner);
    const quiet = now - s.lastPierce > SETTLE_MS;
    if (!quiet) s.stance = null;
    else if (!s.stance) s.stance = this.middle(s);
    let stepping = s.claws.some((c) => c.mode !== 'plant');
    s.claws.forEach((c, i) => {
      if (c.mode === 'plant') {
        c.x = c.px; c.y = c.py;
        const base = follow ? { x: f.x, y: f.y } : quiet ? s.stance : null;
        if (!base || (stepping && !follow)) return;
        const want = this.clamp(base.x + STANCE[i][0], base.y + STANCE[i][1], 10);
        const off = Math.hypot(want.x - c.px, want.y - c.py);
        if (off < (follow ? (quiet ? 34 : 190) : 14)) return;
        c.mode = 'step'; c.t0 = now; c.fx = c.px; c.fy = c.py; c.px = want.x; c.py = want.y;
        stepping = true;
        return;
      }
      if (c.mode === 'step') {
        const k = Math.min(1, (now - c.t0) / STEP_MS);
        c.x = c.fx + (c.px - c.fx) * k;
        c.y = c.fy + (c.py - c.fy) * k - Math.sin(k * Math.PI) * 16;
        if (k >= 1) c.mode = 'plant';
        return;
      }
      this.tickThrust(owner, c);
    });
  }

  // ── Click: Gravity Pierce ──────────────────────────────────────────────────

  doPierce(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.jet || !this.alive(f)) return;
    if (!s.planted) this.plantAround(owner);
    const c = s.claws[s.nextClaw];
    s.nextClaw = (s.nextClaw + 1) % 4;
    if (c.mode === 'thrust') this.plantClaw(owner, c, true);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const d = Phaser.Math.Clamp(Math.hypot(tx - f.x, ty - f.y), 46, PIERCE_REACH);
    const to = this.clamp(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, 10);
    c.mode = 'thrust'; c.t0 = this.now; c.fx = c.x; c.fy = c.y;
    // The hold on the ground moves when it lands (`plantClaw`), not when it leaves.
    c.hit.clear();
    c.to = to;
    s.lastPierce = this.now;
    this.avatarOf(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.25, 0.3);
  }

  private tickThrust(owner: Owner, c: Claw): void {
    const f = this.fighter(owner);
    const { to } = c;
    const el = this.now - c.t0;
    const ang = Math.atan2(to.y - f.y, to.x - f.x);
    const bx = f.x + Math.cos(ang) * 24, by = f.y + Math.sin(ang) * 24;
    if (el < PIERCE_WIND_MS) {
      const k = easeOut(el / PIERCE_WIND_MS);
      c.x = c.fx + (bx - c.fx) * k; c.y = c.fy + (by - c.fy) * k;
      return;
    }
    const k = Math.min(1, (el - PIERCE_WIND_MS) / (PIERCE_MS - PIERCE_WIND_MS));
    const e = easeOut(k);
    c.x = bx + (to.x - bx) * e; c.y = by + (to.y - by) * e;
    if (this.simulates(owner)) {
      const seg = new Phaser.Geom.Line(f.x, f.y, c.x, c.y);
      for (const t of this.targetsOf(owner)) {
        if (c.hit.has(t)) continue;
        const near = Phaser.Geom.Line.GetNearestPoint(seg, new Phaser.Geom.Point(t.x, t.y));
        const len = Phaser.Geom.Line.Length(seg) || 1;
        const along = ((near.x - f.x) * (c.x - f.x) + (near.y - f.y) * (c.y - f.y)) / (len * len);
        const px = along <= 0 ? f.x : along >= 1 ? c.x : near.x, py = along <= 0 ? f.y : along >= 1 ? c.y : near.y;
        if (Math.hypot(t.x - px, t.y - py) > PIERCE_HW + this.bodyR(t) * 0.85) continue;
        c.hit.add(t);
        this.slow(owner, t, PIERCE_SLOW, PIERCE_SLOW_MS);
        this.hurt(owner, t, this.pierceDmg(owner), f.x, f.y);
        this.gfx(owner).flash(t.x, t.y, 14, 8, this.tones(owner));
        this.stat(owner, 'pierceHits');
      }
    }
    if (k >= 1) this.plantClaw(owner, c);
  }

  private plantClaw(owner: Owner, c: Claw, quiet = false): void {
    const { to } = c;
    c.mode = 'plant';
    c.px = c.x = to.x; c.py = c.y = to.y;
    if (quiet) return;
    this.gfx(owner).dust(to.x, to.y, 2, 16, 3);
    this.gfx(owner).ring(to.x, to.y, 4, 26, this.tones(owner).lit, 220, 2.4, 4);
    this.sfx(owner, 'stab', to.x, 0.75, 0.35);
    if (this.simulates(owner)) this.api.notifyAoe(to.x, to.y, 26, owner, this.pierceDmg(owner));
  }

  // ── Click+: Gravity Fields ─────────────────────────────────────────────────

  private tickWind(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!this.isGrav(owner) || !this.alive(f) || !this.up(owner, 'click')) { s.windUntil = 0; continue; }
      // What they press counts first (a sway is a move too), then where the body is really going.
      const b = this.bodyOf(f);
      const wish = Math.hypot(s.wishX, s.wishY) > 0.3 && !s.jet;
      const speed = b ? Math.hypot(b.velocity.x, b.velocity.y) : 0;
      if (wish || (b && speed > 45)) {
        s.windAng = wish ? Math.atan2(s.wishY, s.wishX) : Math.atan2(b!.velocity.y, b!.velocity.x);
        s.windUntil = now + WIND_LINGER_MS;
      }
      if (now >= s.windUntil) continue;
      const foe = this.other(owner);
      const px = Math.cos(s.windAng) * WIND_PUSH * dt, py = Math.sin(s.windAng) * WIND_PUSH * dt;
      for (const p of this.shots()) {
        if (!p.active || p.isHeal || this.shotOwner(p) !== foe || !p.body || this.isHeld(p)) continue;
        if (Math.hypot(p.x - f.x, p.y - f.y) > WIND_R) continue;
        const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
        v.x += px; v.y += py;
      }
    }
  }

  // ── Mastery: Force of Nature ───────────────────────────────────────────────

  private shots(): Projectile[] { return this.api.projectiles.getChildren() as Projectile[]; }
  private shotOwner(p: Projectile): Owner { return p.isFromPlayer ? 'player' : 'npc'; }
  private isHeld(p: Projectile): boolean { return BOTH.some((o) => this.side(o).held?.p === p); }

  private tickCatches(): void {
    for (const g of BOTH) {
      const s = this.side(g);
      if (!this.mastered(g) || s.held || this.now < s.recatchAt) continue;
      const shooter = this.other(g);
      // The shooter's sim owns its shots; online our replicas of theirs wait for its relay.
      if (!this.simulates(shooter)) continue;
      const gf = this.fighter(g);
      if (!this.alive(gf)) continue;
      for (const p of this.shots()) {
        if (!p.active || p.isHeal || !p.body || this.shotOwner(p) !== shooter) continue;
        const dx = gf.x - p.x, dy = gf.y - p.y;
        if (Math.hypot(dx, dy) > CATCH_R) continue;
        const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
        if (v.x * dx + v.y * dy <= 0) continue; // going past, or away
        this.capture(g, p, false);
        if (g === 'npc') this.send(`grv-cp:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
        break;
      }
    }
  }

  /**
   * The shot stops dead and is taken: it is the Gravity's now. `mirror` is the Gravity's own sim
   * copying a catch the shooter's sim decided — a picture only.
   */
  private capture(g: Owner, p: Projectile, mirror: boolean): void {
    (p as unknown as { isFromPlayer: boolean }).isFromPlayer = g === 'player';
    this.bodyOfShot(p)?.stop();
    this.arm(g, p, mirror);
    this.side(g).held = { p, fromX: p.x, fromY: p.y, born: this.now, mirror };
    this.gfx(g).bloom(p.x, p.y, 20, 6, 9, this.tones(g));
    this.sfx(g, 'black-hole', p.x, 1.9, 0.35);
  }

  /** Who decides this taken shot's hit online: the machine it came from. */
  private arm(g: Owner, p: Projectile, mirror: boolean): void {
    if (mirror) {
      p.hitOverride = () => { this.spend(p); return true; };
    } else if (this.online && g === 'npc') {
      // The shot was ours: our sim decides its hit on our own body, past the authority gate.
      p.hitOverride = (target) => {
        const me = this.api.player;
        if (target === me || (me.bodies() as Phaser.GameObjects.GameObject[]).includes(target)) {
          me.takeDamage(Math.max(1, Math.round(p.damage)), { source: this.api.npc, sourceX: p.x, sourceY: p.y, netApplied: true });
        }
        this.spend(p);
        return true;
      };
    }
  }

  private bodyOfShot(p: Projectile): Phaser.Physics.Arcade.Body | null { return p.body as Phaser.Physics.Arcade.Body | null; }

  private spend(p: Projectile): void {
    p.setActive(false).setVisible(false);
    this.bodyOfShot(p)?.stop();
  }

  private tickHeld(): void {
    for (const g of BOTH) {
      const s = this.side(g), h = s.held;
      if (!h) continue;
      const f = this.fighter(g);
      if (!h.p.active || !h.p.body || !this.isGrav(g) || !this.alive(f)) {
        if (h.p.active && h.p.body) this.spend(h.p);
        s.held = null;
        s.recatchAt = this.now + RECATCH_MS;
        continue;
      }
      const aim = this.aimPoint(g);
      const back = Math.atan2(aim.y - f.y, aim.x - f.x) + Math.PI;
      let x = f.x + Math.cos(back) * HOLD_R, y = f.y + Math.sin(back) * HOLD_R + Math.sin(this.t * 3) * 3;
      const k = Phaser.Math.Clamp((this.now - h.born) / CAPTURE_EASE_MS, 0, 1);
      if (k < 1) { const e = easeOut(k); x = h.fromX + (x - h.fromX) * e; y = h.fromY + (y - h.fromY) * e; }
      this.bodyOfShot(h.p)?.reset(x, y);
      h.p.setRotation(back + Math.PI);
    }
  }

  /** One taken shot let go along `ang`, tinted and trailing. */
  private loose(g: Owner, p: Projectile, ang: number, damage: number): void {
    p.damage = Math.max(1, Math.round(damage));
    this.bodyOfShot(p)?.setVelocity(Math.cos(ang) * LAUNCH_SPEED, Math.sin(ang) * LAUNCH_SPEED);
    p.setRotation(ang);
    p.setTint(this.api.color(g, GRAVITY.lilac));
    this.released.push({ owner: g, p, until: this.now + RELEASE_TRAIL_MS, trail: [{ x: p.x, y: p.y }] });
  }

  /** Right-click: the held shot goes back where the caster points. */
  private launchHeld(g: Owner, ang: number, relay = true): boolean {
    const s = this.side(g), h = s.held;
    if (!h || !h.p.active || !h.p.body) return false;
    s.held = null;
    s.recatchAt = this.now + RECATCH_MS;
    const f = this.fighter(g);
    this.bodyOfShot(h.p)?.reset(f.x + Math.cos(ang) * 26, f.y + Math.sin(ang) * 26);
    this.loose(g, h.p, ang, h.p.damage * LAUNCH_MULT);
    this.avatarOf(g)?.play('punch', ang);
    this.gfx(g).arms(f.x, f.y, 6, { speed: 240, angle: ang, spread: 0.35, size: 3, life: 340, depth: 8, tones: this.tones(g) });
    this.sfx(g, 'gravity-slam', f.x, 1.5, 0.5);
    if (relay && g === 'player') this.send(`grv-fl:${this.ma(ang).toFixed(3)}`);
    return true;
  }

  /** Gravity Reap through the held shot: five of it, barely apart, each a third as strong. */
  private burstHeld(g: Owner, ang: number): void {
    const s = this.side(g), h = s.held;
    if (!h || !h.p.active || !h.p.body) return;
    s.held = null;
    s.recatchAt = this.now + RECATCH_MS;
    const f = this.fighter(g);
    const x = f.x + Math.cos(ang) * 30, y = f.y + Math.sin(ang) * 30;
    const dmg = h.p.damage * LAUNCH_MULT * BURST_FRAC;
    for (let i = 0; i < BURST_N; i++) {
      const k = i - (BURST_N - 1) / 2;
      const a = ang + k * BURST_CHOKE;
      const px = x - Math.sin(ang) * k * 7, py = y + Math.cos(ang) * k * 7;
      if (k === 0) { this.bodyOfShot(h.p)?.reset(px, py); this.loose(g, h.p, a, dmg); continue; }
      const c = cloneProjectile(this.api.scene, this.api.projectiles, h.p, px, py, a, LAUNCH_SPEED, dmg, 0.9);
      if (!c) continue;
      this.arm(g, c, h.mirror);
      this.loose(g, c, a, dmg);
    }
    this.gfx(g).flash(x, y, 22, 9, this.tones(g));
    this.sfx(g, 'shotgun', f.x, 1.2, 0.45);
  }

  private tickReleased(): void {
    const now = this.now;
    this.released = this.released.filter((r) => {
      if (!r.p.active || now >= r.until) { if (r.p.active) r.p.clearTint(); return false; }
      r.trail.push({ x: r.p.x, y: r.p.y });
      if (r.trail.length > 9) r.trail.shift();
      return true;
    });
  }

  // ── E: Meteor Fall ─────────────────────────────────────────────────────────

  doMeteor(owner: Owner, tx: number, ty: number): void {
    const p = this.clamp(tx, ty, 10);
    this.addMeteor(owner, 'meteor', p.x, p.y, METEOR_R, this.meteorDmg(owner), METEOR_ROCK, this.fallMs(owner), METEOR_DIST);
    this.avatarOf(owner)?.play('raise');
  }

  private addMeteor(
    owner: Owner, kind: MeteorKind, x: number, y: number, baseR: number, dmg: number, rock: number,
    fallMs: number, dist: number, held = false,
  ): Meteor {
    const m: Meteor = {
      owner, kind, x, y, r: kind === 'massive' ? baseR : splashOf(this.fighter(owner), baseR), dmg, rock,
      born: this.now, fireAt: held ? Infinity : this.now + fallMs, seed: Math.random() * 100, held, dist,
    };
    this.meteors.push(m);
    return m;
  }

  /** 0 at placement → 1 at impact. */
  private fallProgress(m: Meteor): number {
    if (m.held) return 0;
    return Phaser.Math.Clamp((this.now - m.born) / Math.max(1, m.fireAt - m.born), 0, 1);
  }

  private tickMeteors(): void {
    const now = this.now;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.held) {
        if (!this.isGrav(m.owner) || now - m.born > SKY_GRACE_MS) this.meteors.splice(i, 1);
        continue;
      }
      if (now < m.fireAt) continue;
      this.meteors.splice(i, 1);
      this.impact(m);
    }
  }

  /** Whether an impact reaches a body: a circle, or for the massive one the whole screen but its corners. */
  private underMeteor(m: Meteor, t: Fighter): boolean {
    if (m.kind === 'massive') {
      const v = this.view();
      return Math.hypot((t.x - m.x) / (v.w / 2), (t.y - m.y) / (v.h / 2)) <= 1.04;
    }
    return Math.hypot(t.x - m.x, t.y - m.y) <= m.r + this.bodyR(t) * 0.5;
  }

  private impact(m: Meteor): void {
    const fx = this.gfx(m.owner);
    const shard = m.kind === 'shard', massive = m.kind === 'massive', big = m.r >= 120;
    const requiem = this.up(m.owner, 'e');
    const core = Math.min(CORE_MAX, m.r * CORE_FRAC);
    fx.impact(m.x, m.y, m.r, {
      tones: METEOR_TONES, rocks: Math.min(34, Math.round(6 + m.r / 7)), dust: shard ? 1 : 2 + Math.round(m.r / 60),
      duration: 380 + m.r * 2.4, crater: false,
    });
    fx.ring(m.x, m.y, m.r * 0.2, m.r * 1.35, GRAVITY.fire, 340 + m.r * 2, 5, 7);
    fx.ring(m.x, m.y, m.r * 0.1, m.r * 1.7, this.tones(m.owner).lit, 460 + m.r * 2.5, 3, 7);
    if (requiem) fx.flash(m.x, m.y, core * 1.3, 9, this.tones(m.owner));
    this.fx.push({ kind: 'flash', owner: m.owner, x: m.x, y: m.y, r: m.r, born: this.now, ms: massive ? 420 : 180 });
    this.scorches.push({ x: m.x, y: m.y, r: m.r * (massive ? 0.5 : 0.75), born: this.now, ms: shard ? 2500 : 5000, seed: m.seed });
    if (this.scorches.length > 40) this.scorches.shift();
    this.shake(m.owner, shard ? 90 : massive ? 900 : big ? 380 : 200, shard ? 0.003 : massive ? 0.03 : big ? 0.014 : 0.008);
    this.sfx(m.owner, shard ? 'explosion-medium' : 'explosion-large', m.x, shard ? 1.3 : massive ? 0.55 : 0.9, shard ? 0.35 : massive ? 1 : 0.65);

    if (this.simulates(m.owner)) {
      const hit = new Set<Fighter>();
      for (const t of this.targetsOf(m.owner)) {
        if (!this.underMeteor(m, t)) continue;
        hit.add(t);
        const dead = requiem && Math.hypot(t.x - m.x, t.y - m.y) <= core + this.bodyR(t) * 0.4;
        this.hurt(m.owner, t, m.dmg * (dead ? CORE_MULT : 1), m.x, m.y, true);
      }
      this.api.notifyAoe(m.x, m.y, m.r, m.owner, m.dmg);
      if (requiem && !shard && !massive) {
        const sr = m.r * SHOCK_FRAC;
        for (const t of this.targetsOf(m.owner)) {
          if (!hit.has(t) && Math.hypot(t.x - m.x, t.y - m.y) <= sr) this.hurt(m.owner, t, SHOCK_DMG, m.x, m.y, true);
        }
      }
    }
    if (requiem && !shard && !massive) {
      fx.ring(m.x, m.y, m.r, m.r * SHOCK_FRAC, this.tones(m.owner).hot, 420, 6, 7);
      if (m.kind !== 'strike') fx.ring(m.x, m.y, m.r * 0.8, m.r * SHOCK_FRAC * 0.94, this.tones(m.owner).body, 480, 11, 6);
    }
    if (this.api.hasPerk(m.owner, 'quake') && this.simulates(m.owner)) this.api.spawnQuakeWave(m.owner, m.x, m.y);
  }

  // ── R: Gravity Reap ────────────────────────────────────────────────────────

  doReap(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.swingDir = -s.swingDir;
    this.swings.push({ owner, ang, dir: s.swingDir, born: this.now, landed: false });
    this.avatarOf(owner)?.play('sweep', ang);
    this.sfx(owner, 'slash', f.x, 0.55, 0.55);
  }

  private reapR(owner: Owner): number { return splashOf(this.fighter(owner), REAP_R); }

  /** Whether a point (with `pad` of its own) is in a swing's reach. */
  private inSwing(owner: Owner, ang: number, x: number, y: number, pad: number): boolean {
    const f = this.fighter(owner);
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > this.reapR(owner) + pad) return false;
    if (d < 34) return true;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= REAP_HALF + Math.atan2(pad, d);
  }

  private tickSwings(): void {
    const now = this.now;
    this.swings = this.swings.filter((sw) => {
      if (!sw.landed && now - sw.born >= REAP_HIT_MS) { sw.landed = true; this.landReap(sw); }
      return now - sw.born < REAP_MS;
    });
  }

  private landReap(sw: Swing): void {
    const { owner, ang } = sw;
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const r = this.reapR(owner);
    this.shake(owner, 120, 0.005);

    // Wrecks already floating are sent off first, so a swing never throws what it has just pulled up.
    for (const l of this.lifted) {
      if (l.owner === owner && !l.flying && this.inSwing(owner, ang, l.x, l.y, LIFT_R)) this.fireLifted(l, ang);
    }
    if (this.up(owner, 'r')) this.uproot(owner, f.x + Math.cos(ang) * r * 0.52, f.y + Math.sin(ang) * r * 0.52, r * 0.56);

    if (this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if (!this.inSwing(owner, ang, t.x, t.y, this.bodyR(t))) continue;
        this.hurt(owner, t, REAP_DMG, f.x, f.y);
        if (this.alive(t)) this.setFloating(t, owner);
      }
      this.api.notifyAoe(f.x + Math.cos(ang) * r * 0.5, f.y + Math.sin(ang) * r * 0.5, r * 0.55, owner, REAP_DMG);
    }

    // Our own rocks still in the air come apart, wide.
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.owner !== owner || m.kind === 'shard' || m.held) continue;
      const rock = meteorPos(m.x, m.y, m.dist, this.fallProgress(m));
      if (!this.inSwing(owner, ang, rock.x, rock.y, m.rock) && !this.inSwing(owner, ang, m.x, m.y, Math.min(60, m.r * 0.5))) continue;
      this.meteors.splice(i, 1);
      this.shatter(m, rock.x, rock.y);
    }

    if (this.side(owner).held) this.burstHeld(owner, ang);
  }

  private shatter(m: Meteor, rx: number, ry: number): void {
    const { owner } = m;
    this.gfx(owner).rocks(rx, ry, 14, Math.min(60, m.rock * 1.8), 9);
    this.gfx(owner).flash(rx, ry, Math.min(70, m.rock * 1.6), 9, METEOR_TONES);
    this.sfx(owner, 'rock-throw', rx, 0.8, 0.6);
    const spread = Math.min(260, m.r * 1.3 + 70);
    // Seeded off the mark, so both machines scatter the same shards.
    const seed = Math.round(m.y);
    const shards = this.focus(owner, 'starfall') ? STARFALL_SHARDS : SHARDS;
    for (let k = 0; k < shards; k++) {
      const a = this.scatterAng(owner, (k / shards) * TAU + rnd(seed + k) * 0.8);
      const d = spread * (0.3 + rnd(seed + k * 3 + 1) * 0.7);
      const p = this.clamp(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.85, 10);
      this.addMeteor(owner, 'shard', p.x, p.y, SHARD_R, SHARD_DMG, SHARD_ROCK, SHARD_FALL_MS + k * 45, SHARD_DIST);
    }
    this.stat(owner, 'meteorsReaped');
  }

  /** Weightless for 5s. Only the sim that decides `by`'s hits listens for the one that throws them. */
  private setFloating(t: Fighter, by: Owner): void {
    if (t.unstoppable || this.walls.has(t)) return;
    this.floats.set(t, { by, until: this.now + FLOAT_MS, lockUntil: this.now + 60 });
    t.gravityFloatUntil = Date.now() + FLOAT_MS;
    t.gravityFloatHit = (_amount, opts) => this.floatStruck(t, opts);
    this.gfx(by).bloom(t.x, t.y, 30, 8, 8, this.tones(by));
  }

  private clearFloating(t: Fighter): void {
    this.floats.delete(t);
    t.gravityFloatUntil = 0;
    t.gravityFloatHit = null;
  }

  private floatStruck(t: Fighter, opts?: DamageOpts): void {
    const fl = this.floats.get(t);
    if (!fl || opts?.dot || opts?.fireDot || opts?.selfInflicted || this.now < fl.lockUntil) return;
    if (this.flights.has(t) || t.unstoppable || t.knockbackImmune || t.hp <= 0) return;
    fl.lockUntil = this.now + 350;
    // Away from what hit them; from the Gravity's own body when the hit does not say.
    const by = this.fighter(fl.by);
    let dx = t.x - (opts?.sourceX ?? by.x), dy = t.y - (opts?.sourceY ?? by.y);
    if (Math.hypot(dx, dy) < 6) { dx = t.x - by.x; dy = t.y - by.y; }
    const ang = Math.atan2(dy, dx);
    this.stat(fl.by, 'floatLaunches');
    this.gfx(fl.by).arms(t.x, t.y, 7, { speed: 220, angle: ang + Math.PI, spread: 0.6, size: 3, life: 340, depth: 8, tones: this.tones(fl.by) });
    this.sfx(fl.by, 'gravity-slam', t.x, 1.3, 0.55);
    if (t.netGhost) { this.send(`grv-lz:${this.ma(ang).toFixed(3)}`); return; }
    this.startFlight(t, fl.by, ang, false, 'float');
  }

  private tickFloats(): void {
    for (const [t, fl] of this.floats) {
      if (!this.alive(t) || this.now >= fl.until || t.unstoppable) this.clearFloating(t);
    }
  }

  // ── R+: Harvest ────────────────────────────────────────────────────────────

  /** Everything the enemy has standing in the circle comes out of the ground and hangs there. */
  private uproot(owner: Owner, x: number, y: number, r: number): void {
    // The picture has to be taken before the purge destroys what it is of.
    const spots: Pt[] = [];
    const count = this.api.graftSummons(x, y, r, owner, undefined, true);
    const snap = count > 0 ? this.photograph(x, y, r + 40) : null;
    this.api.purgeSummons(x, y, r, owner, (px, py) => { spots.push({ x: px, y: py }); });
    spots.slice(0, 12).forEach((p, i) => this.lift(owner, p, i, snap, x - (r + 40), y - (r + 40)));
    if (snap && snap.users === 0) snap.rt.destroy();
    if (spots.length) this.sfx(owner, 'stone-rise', x, 0.8, 0.7);
  }

  private lift(owner: Owner, p: Pt, i: number, snap: Snapshot | null, left: number, top: number): void {
    const l: Lifted = {
      owner, x: p.x, y: p.y, born: this.now, seed: Math.round(p.y) + i * 7, img: null, shot: null,
      vx: 0, vy: 0, flying: false, until: this.now + LIFT_MS,
    };
    if (snap) {
      const size = LIFT_R * 2 + 14;
      const key = `up${snap.users}`;
      const fx = Phaser.Math.Clamp(Math.round(p.x - left - size / 2), 0, snap.rt.width - size);
      const fy = Phaser.Math.Clamp(Math.round(p.y - top - size / 2), 0, snap.rt.height - size);
      snap.rt.texture.add(key, 0, fx, fy, size, size);
      l.img = this.api.scene.add.image(p.x, p.y, snap.rt.texture, key).setDepth(9.5);
      l.shot = snap;
      snap.users++;
    }
    this.lifted.push(l);
    this.gfx(owner).dust(p.x, p.y, 3, 26, 4);
    this.gfx(owner).rocks(p.x, p.y, 6, 22, 6);
  }

  /** The field as drawn this instant, without fighters, floors or interface. Null if it cannot be taken. */
  private photograph(cx: number, cy: number, half: number): Snapshot | null {
    const { scene } = this.api;
    const size = Math.ceil(half * 2);
    try {
      const skip = BaseAvatar.layersIn(scene);
      for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) skip.add(f);
      for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) if (g) skip.add(g);
      for (const p of this.shots()) skip.add(p);
      const rt = new Phaser.GameObjects.RenderTexture(scene, 0, 0, size, size);
      rt.camera.setScroll(cx - half, cy - half);
      const draw = scene.children.list.filter((o) => {
        const d = o as Phaser.GameObjects.GameObject & { visible?: boolean; depth?: number; scrollFactorX?: number };
        const depth = d.depth ?? 0;
        return d.visible !== false && depth >= 3 && depth <= 9.4 && d.scrollFactorX !== 0 && !skip.has(o);
      }).sort((a, b) => ((a as unknown as { depth: number }).depth) - ((b as unknown as { depth: number }).depth));
      if (draw.length) rt.draw(draw);
      return { rt, users: 0 };
    } catch {
      return null; // the clod of earth alone still says what happened
    }
  }

  private dropLifted(l: Lifted): void {
    l.img?.destroy();
    l.img = null;
    if (l.shot && --l.shot.users <= 0) l.shot.rt.destroy();
    l.shot = null;
  }

  private fireLifted(l: Lifted, ang: number): void {
    l.flying = true;
    l.vx = Math.cos(ang) * LIFT_SPEED; l.vy = Math.sin(ang) * LIFT_SPEED;
    l.until = this.now + 1600;
    this.gfx(l.owner).ring(l.x, l.y, 6, 44, this.tones(l.owner).hot, 260, 4, 8);
    this.sfx(l.owner, 'rock-throw', l.x, 0.7, 0.7);
  }

  private tickLifted(dt: number): void {
    const b = this.api.bounds, now = this.now;
    this.lifted = this.lifted.filter((l) => {
      if (!l.flying) {
        if (now < l.until) return true;
        this.gfx(l.owner).rocks(l.x, l.y, 8, 24, 6);
        this.dropLifted(l);
        return false;
      }
      l.x += l.vx * dt; l.y += l.vy * dt;
      const out = l.x < b.left + 10 || l.x > b.right - 10 || l.y < b.top + 10 || l.y > b.bottom - 10;
      const hit = this.targetsOf(l.owner).some((t) => Math.hypot(t.x - l.x, t.y - l.y) <= LIFT_R + this.bodyR(t));
      if (!out && !hit && now < l.until) return true;
      const p = this.clamp(l.x, l.y, 10);
      const r = splashOf(this.fighter(l.owner), LIFT_BLAST);
      this.gfx(l.owner).impact(p.x, p.y, r, { tones: this.tones(l.owner), rocks: 14, dust: 3, crater: false });
      this.shake(l.owner, 180, 0.008);
      this.sfx(l.owner, 'explosion-medium', p.x, 0.8, 0.6);
      // Backed off along its path, so whoever it struck is thrown on ahead of it and not sideways.
      const sp = Math.hypot(l.vx, l.vy) || 1;
      this.blast(l.owner, p.x - (l.vx / sp) * 14, p.y - (l.vy / sp) * 14, r, LIFT_DMG);
      this.dropLifted(l);
      return false;
    });
  }

  // ── F: Gravity Slam ────────────────────────────────────────────────────────

  doSlam(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.slamVictim = this.nearest(this.targetsOf(owner), f.x, f.y);
    s.slamArmedUntil = this.now + SLAM_ARM_MS;
    this.avatarOf(owner)?.play('punch', f.facingAngle);
    this.sfx(owner, 'black-hole', f.x, 1.3, 0.4);
    // A local bot picks its direction straight away; the player's comes from their next move.
    if (owner === 'npc' && this.simulates('npc')) {
      const tg = s.slamVictim;
      this.fireSlam('npc', tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle);
    }
  }

  /** The direction is known: the victim flies, and everything uprooted flies the same way. */
  private fireSlam(owner: Owner, ang: number, relay = true): void {
    const s = this.side(owner);
    const v = s.slamVictim;
    s.slamArmedUntil = 0;
    s.slamVictim = null;
    const f = this.fighter(owner);
    this.avatarOf(owner)?.play('slam', ang);
    this.gfx(owner).arms(f.x, f.y, 10, { speed: 260, angle: ang, spread: 0.5, size: 3, life: 420, depth: 8, tones: this.tones(owner) });
    this.sfx(owner, 'gravity-slam', f.x, 1, 0.7);
    for (const l of this.lifted) if (l.owner === owner && !l.flying) this.fireLifted(l, ang);
    if (relay && owner === 'player') this.send(`grv-sd:${this.ma(ang).toFixed(3)}`);
    if (!v || !this.alive(v)) return;
    this.clearFloating(v);
    if (v.netGhost) return; // the victim's own sim flies its body on `grv-sd`
    this.startFlight(v, owner, ang, false, 'slam');
  }

  private startFlight(v: Fighter, by: Owner, ang: number, selfApplied: boolean, kind: Flight['kind']): void {
    const speed = kind === 'slam' ? SLAM_SPEED : FLOAT_SPEED;
    const fl: Flight = {
      kind, by, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      until: this.now + SLAM_MAX_MS, trail: [{ x: v.x, y: v.y }], selfApplied,
    };
    if (v.unstoppable || v.knockbackImmune) {
      // Too heavy to throw: the slam lands where they stand.
      if (kind === 'slam') this.wallHit(v, fl, v.x, v.y, null);
      return;
    }
    this.releaseWall(v);
    this.flights.set(v, fl);
  }

  private tickFlights(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const [v, fl] of this.flights) {
      if (!this.alive(v)) { this.flights.delete(v); continue; }
      const r = this.bodyR(v);
      // The player's body is driven by `playerVelocity`; everyone else is carried here.
      if (v !== this.api.player) {
        const c = this.clamp(v.x + fl.vx * dt, v.y + fl.vy * dt, r);
        v.setPosition(c.x, c.y);
        this.bodyOf(v)?.setVelocity(0, 0);
      }
      const pad = r + 4;
      const wall: WallSide | null = fl.vx < -1 && v.x <= b.left + pad ? 'l' : fl.vx > 1 && v.x >= b.right - pad ? 'r'
        : fl.vy < -1 && v.y <= b.top + pad ? 't' : fl.vy > 1 && v.y >= b.bottom - pad ? 'b' : null;
      fl.trail.push({ x: v.x, y: v.y });
      if (fl.trail.length > 10) fl.trail.shift();
      if (!wall && now < fl.until) continue;
      this.flights.delete(v);
      this.wallHit(v, fl, v.x, v.y, wall);
    }
  }

  private wallHit(v: Fighter, fl: Flight, x: number, y: number, wall: WallSide | null): void {
    const { by, selfApplied } = fl;
    const slam = fl.kind === 'slam';
    const fx = this.gfx(by);
    fx.impact(x, y, slam ? 70 : 44, { tones: this.tones(by), rocks: slam ? 10 : 5, dust: 2, duration: 420, crater: false });
    fx.ring(x, y, 10, slam ? 110 : 70, GRAVITY.violet, 380, 5, 8);
    this.shake(by, slam ? 220 : 110, slam ? 0.01 : 0.005);
    this.sfx(by, 'gravity-slam', x, slam ? 0.8 : 1.1, slam ? 0.8 : 0.45);
    const crush = this.focus(by, 'crush');
    if (!slam) {
      if (!crush) return; // being thrown is the whole of it
      // Still weightless: the wall must not count as the hit that throws them again.
      const float = this.floats.get(v);
      if (float) float.lockUntil = this.now + 350;
    }
    const dmg = slam ? (crush ? CRUSH_WALL_DMG : SLAM_WALL_DMG) : CRUSH_FLOAT_DMG;
    if (selfApplied) {
      // Online: a slam the remote Gravity threw at us. Our own sim lands it on our own body.
      v.takeDamage(dmg, { source: this.api.npc, sourceX: x, sourceY: y, netApplied: true });
    } else {
      this.hurt(by, v, dmg, x, y);
    }
    if (!slam) return;
    if (!this.alive(v) || v.unstoppable || !(selfApplied || this.simulates(by))) return;
    v.stunnedUntil = Math.max(v.stunnedUntil, Date.now() + SLAM_STUN_MS);
    if (wall && this.up(by, 'f')) {
      this.walls.set(v, { by, side: wall, until: this.now + WALL_MS, off: 0, vel: 0, hopAt: this.now + 1200 + Math.random() * 1200 });
      v.gravityWallUntil = Date.now() + WALL_MS;
    }
  }

  /** The player's next movement direction, or null while they are not pressing one. */
  private moveDir(): number | null {
    const { wKey, aKey, sKey, dKey } = this.api;
    const dx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
    const dy = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
    if (dx === 0 && dy === 0) return null;
    return Math.atan2(dy, dx);
  }

  private tickSlamArm(): void {
    const s = this.side('player');
    if (s.slamArmedUntil <= 0) return;
    const dir = this.moveDir();
    if (dir !== null) { this.fireSlam('player', dir); return; }
    if (this.now >= s.slamArmedUntil) {
      const p = this.aimPoint('player'), f = this.api.player;
      this.fireSlam('player', Math.atan2(p.y - f.y, p.x - f.x));
    }
  }

  // ── F+: Gravity Shift ──────────────────────────────────────────────────────

  /** Out of the wall, into the room. */
  private wallNormal(side: WallSide): Pt {
    return side === 'l' ? { x: 1, y: 0 } : side === 'r' ? { x: -1, y: 0 } : side === 't' ? { x: 0, y: 1 } : { x: 0, y: -1 };
  }

  /** Where the wall puts a body: its own place along it, `off` from it. */
  private wallSpot(v: Fighter, w: Wallbound): Pt {
    const b = this.api.bounds, r = this.bodyR(v) + 2 + w.off;
    const c = this.clamp(v.x, v.y, this.bodyR(v));
    if (w.side === 'l') return { x: b.left + r, y: c.y };
    if (w.side === 'r') return { x: b.right - r, y: c.y };
    if (w.side === 't') return { x: c.x, y: b.top + r };
    return { x: c.x, y: b.bottom - r };
  }

  private releaseWall(v: Fighter): void {
    if (!this.walls.delete(v)) return;
    v.gravityWallUntil = 0;
  }

  private tickWalls(dt: number): void {
    for (const [v, w] of this.walls) {
      if (!this.alive(v) || this.now >= w.until || v.unstoppable) { this.releaseWall(v); continue; }
      const mine = v === this.api.player;
      const grounded = w.off <= 0 && w.vel <= 0;
      const jump = mine ? Phaser.Input.Keyboard.JustDown(this.api.spaceKey) : this.now >= w.hopAt;
      if (jump && grounded && !this.rooted(v)) {
        w.vel = WALL_JUMP;
        w.hopAt = this.now + 1600 + Math.random() * 1200;
        Sfx.playAt('jump', v.x, { volume: 0.4 });
      }
      w.vel -= WALL_PULL * dt;
      w.off = Math.max(0, w.off + w.vel * dt);
      if (w.off <= 0) w.vel = 0;
      if (mine) continue; // `playerVelocity` walks it
      const body = this.bodyOf(v);
      const p = this.wallSpot(v, w);
      v.setPosition(p.x, p.y);
      if (body) { if (w.side === 'l' || w.side === 'r') body.velocity.x = 0; else body.velocity.y = 0; }
    }
  }

  // ── Q: Unbounded ───────────────────────────────────────────────────────────

  doUnbound(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.jet) return;
    const p = this.aimPoint(owner);
    const ang = Math.atan2(p.y - f.y, p.x - f.x);
    s.jet = {
      born: this.now, until: this.now + this.jetMs(owner), ang, bank: 0, burn: 1, red: this.up(owner, 'q'),
      gunAt: 0, strikeAt: this.now + 700, rocketAt: this.now + 500, side: 1, rammed: new Map(), trails: [[], []],
      crash: null, lx: f.x, ly: f.y,
    };
    s.planted = false;
    this.gfx(owner).bloom(f.x, f.y, 60, 12, 8, this.tones(owner));
    this.gfx(owner).ring(f.x, f.y, 20, 150, s.jet.red ? GRAVITY.magma : GRAVITY.violet, 420, 6, 8);
    this.shake(owner, 260, 0.008);
    this.sfx(owner, 'engine', f.x, 1.6, 0.7);
  }

  private jetSpeed(j: Jet): number { return JET_SPEED * (j.red ? JET_RED_SPEED : 1) * (0.7 + 0.3 * j.burn + Math.max(0, j.burn - 1) * 0.5); }

  /** The velocity the jet wants, on the machine that flies it. */
  private jetVelocity(owner: Owner, scale: number): { vx: number; vy: number } {
    const j = this.side(owner).jet!;
    const f = this.fighter(owner);
    if (j.crash) {
      const d = Math.hypot(j.crash.x - f.x, j.crash.y - f.y);
      const v = Math.min(CRASH_SPEED, d / Math.max(0.008, this.dt));
      return { vx: Math.cos(j.ang) * v, vy: Math.sin(j.ang) * v };
    }
    const v = this.jetSpeed(j) * Phaser.Math.Clamp(scale, 0.45, 1.6);
    return { vx: Math.cos(j.ang) * v, vy: Math.sin(j.ang) * v };
  }

  private tickJets(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner), j = s.jet, f = this.fighter(owner);
      if (!j) continue;
      if (!this.isGrav(owner) || !this.alive(f)) { s.jet = null; continue; }
      const now = this.now;
      if (f.netGhost) {
        // A replica only shows where it is going.
        const mvx = f.x - j.lx, mvy = f.y - j.ly;
        if (Math.hypot(mvx, mvy) > 1) {
          const d = Phaser.Math.Angle.Wrap(Math.atan2(mvy, mvx) - j.ang);
          j.bank += (Phaser.Math.Clamp(d * 3, -1, 1) - j.bank) * Math.min(1, dt * 8);
          j.ang += d * Math.min(1, dt * 12);
        }
      } else this.steerJet(owner, j, f, dt);
      j.lx = f.x; j.ly = f.y;
      const tips = jetWingTips(f.x, f.y, j.ang, j.bank);
      j.trails.forEach((tr, i) => { tr.push(tips[i]); if (tr.length > 16) tr.shift(); });

      if (j.crash) {
        if (Math.hypot(j.crash.x - f.x, j.crash.y - f.y) < 26 || now >= j.crash.until) this.crashLand(owner);
        continue;
      }
      if (now >= j.until) {
        // The replica waits for the word that says how it ends; a second late, it just ends.
        if (f.netGhost && j.red && now < j.until + 1000) continue;
        if (j.red && !f.netGhost) {
          const p = this.clamp(this.aimPoint(owner).x, this.aimPoint(owner).y, 30);
          this.startCrash(owner, p.x, p.y);
          if (owner === 'player') this.send(`grv-cr:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
        } else this.endJet(owner);
        continue;
      }
      this.jetWeapons(owner, j, f);
    }
  }

  private steerJet(owner: Owner, j: Jet, f: Fighter, dt: number): void {
    const p = j.crash ?? this.aimPoint(owner);
    const d = Math.hypot(p.x - f.x, p.y - f.y);
    const off = Phaser.Math.Angle.Wrap(Math.atan2(p.y - f.y, p.x - f.x) - j.ang);
    if (j.crash) {
      if (d > 4) j.ang = Math.atan2(p.y - f.y, p.x - f.x);
      j.burn = 1.6;
    } else {
      // Over the cursor it flies on through rather than spinning on the spot.
      const b = this.api.bounds, r = this.bodyR(f) + 6;
      const scraping = f.x < b.left + r || f.x > b.right - r || f.y < b.top + r || f.y > b.bottom - r;
      const turn = d < 50 ? 0 : Phaser.Math.Clamp(off, -1, 1) * JET_TURN * (scraping ? 2.2 : 1);
      j.ang = Phaser.Math.Angle.Wrap(j.ang + Phaser.Math.Clamp(turn * dt, -Math.abs(off), Math.abs(off)));
      j.bank += (Phaser.Math.Clamp(turn / JET_TURN, -1, 1) - j.bank) * Math.min(1, dt * 7);
      const { wKey, sKey } = this.api;
      const want = owner === 'player' ? (wKey.isDown ? 1.6 : sKey.isDown ? 0.2 : 1) : d > 260 ? 1.4 : 1;
      j.burn += (want - j.burn) * Math.min(1, dt * 5);
    }
    if (owner === 'npc') {
      const v = this.jetVelocity('npc', this.api.speedMultOf(f));
      this.bodyOf(f)?.setVelocity(v.vx, v.vy);
    }
  }

  private jetWeapons(owner: Owner, j: Jet, f: Fighter): void {
    const now = this.now;
    const foes = this.targetsOf(owner);
    const near = this.nearest(foes, f.x, f.y, GUN_RANGE);
    if (near && now >= j.gunAt) {
      j.gunAt = now + GUN_MS;
      j.side = -j.side;
      const tip = jetWingTips(f.x, f.y, j.ang, j.bank)[j.side > 0 ? 1 : 0];
      const b = this.bodyOf(near);
      const lead = Math.hypot(near.x - tip.x, near.y - tip.y) / GUN_SPEED;
      const a = Math.atan2(near.y + (b?.velocity.y ?? 0) * lead - tip.y, near.x + (b?.velocity.x ?? 0) * lead - tip.x);
      this.bullets.push({ owner, x: tip.x, y: tip.y, vx: Math.cos(a) * GUN_SPEED, vy: Math.sin(a) * GUN_SPEED, until: now + 420 });
      this.sfx(owner, 'musket', tip.x, 2.2, 0.13);
    }
    const mark = this.nearest(foes, f.x, f.y);
    if (mark && now >= j.strikeAt && this.simulates(owner)) {
      j.strikeAt = now + STRIKE_MS;
      this.callStrike(owner, mark.x, mark.y, j.ang, j.red);
      if (owner === 'player') this.send(`grv-as:${Math.round(this.mx(mark.x))}:${Math.round(mark.y)}:${this.ma(j.ang).toFixed(3)}`);
    }
    const flier = this.nearest(foes.filter((t) => this.isAloft(t)), f.x, f.y);
    if (flier && now >= j.rocketAt) {
      j.rocketAt = now + ROCKET_MS;
      this.rockets.push({ owner, x: f.x, y: f.y, ang: j.ang, target: flier, until: now + 3000 });
      this.sfx(owner, 'mortar-launch', f.x, 1.5, 0.5);
    }
    if (!this.simulates(owner)) return;
    for (const t of foes) {
      if (!this.isAloft(t) || Math.hypot(t.x - f.x, t.y - f.y) > RAM_R + this.bodyR(t) * 0.6) continue;
      if (now < (j.rammed.get(t) ?? 0)) continue;
      j.rammed.set(t, now + RAM_EVERY_MS);
      // Struck from behind the nose, so a weightless body is thrown on ahead of the jet.
      this.hurt(owner, t, RAM_DMG * this.jetArms(owner), f.x - Math.cos(j.ang) * 60, f.y - Math.sin(j.ang) * 60);
      this.gfx(owner).impact(t.x, t.y, 52, { tones: this.tones(owner), rocks: 6, dust: 1, crater: false });
      this.shake(owner, 220, 0.012);
      this.sfx(owner, 'hit-heavy', t.x, 0.7, 0.9);
      this.stat(owner, 'jetRams');
    }
  }

  private callStrike(owner: Owner, x: number, y: number, ang: number, red: boolean): void {
    this.strikes.push({ owner, x, y, ang, n: red ? STRIKE_N_RED : STRIKE_N, i: 0, nextAt: this.now, red });
    this.sfx(owner, 'whistle', x, 0.8, 0.35);
  }

  private tickStrikes(): void {
    this.strikes = this.strikes.filter((st) => {
      if (this.now < st.nextAt) return true;
      st.nextAt = this.now + STRIKE_GAP_MS;
      const k = st.i - (st.n - 1) / 2;
      const p = this.clamp(st.x + Math.cos(st.ang) * k * 56, st.y + Math.sin(st.ang) * k * 56, 10);
      this.addMeteor(st.owner, 'strike', p.x, p.y, STRIKE_R, STRIKE_DMG * this.jetArms(st.owner), 14, 950, 460);
      if (st.red) {
        for (let c = 0; c < 3; c++) {
          const a = this.scatterAng(st.owner, (c / 3) * TAU + rnd(st.i * 5 + c) * 1.4);
          const q = this.clamp(p.x + Math.cos(a) * (STRIKE_R + 18), p.y + Math.sin(a) * (STRIKE_R + 18), 10);
          this.addMeteor(st.owner, 'shard', q.x, q.y, 30, 5, 6, 1010 + c * 60, 420);
        }
      }
      return ++st.i < st.n;
    });
  }

  private tickBullets(dt: number): void {
    const b = this.api.bounds;
    this.bullets = this.bullets.filter((u) => {
      u.x += u.vx * dt; u.y += u.vy * dt;
      if (this.now >= u.until || u.x < b.left || u.x > b.right || u.y < b.top || u.y > b.bottom) return false;
      for (const t of this.targetsOf(u.owner)) {
        if (Math.hypot(t.x - u.x, t.y - u.y) > this.bodyR(t) + 7) continue;
        this.slow(u.owner, t, GUN_SLOW, GUN_SLOW_MS);
        this.hurt(u.owner, t, this.focus(u.owner, 'ace') ? ACE_GUN_DMG : GUN_DMG, u.x - u.vx * 0.05, u.y - u.vy * 0.05);
        return false;
      }
      return true;
    });
  }

  private tickRockets(dt: number): void {
    this.rockets = this.rockets.filter((k) => {
      const t = k.target;
      if (!this.alive(t) || this.now >= k.until) { this.gfx(k.owner).flash(k.x, k.y, 16, 8, this.tones(k.owner)); return false; }
      const off = Phaser.Math.Angle.Wrap(Math.atan2(t.y - k.y, t.x - k.x) - k.ang);
      k.ang += Phaser.Math.Clamp(off, -7 * dt, 7 * dt);
      k.x += Math.cos(k.ang) * ROCKET_SPEED * dt; k.y += Math.sin(k.ang) * ROCKET_SPEED * dt;
      if (Math.hypot(t.x - k.x, t.y - k.y) > this.bodyR(t) + 12) return true;
      this.gfx(k.owner).impact(t.x, t.y, 46, { tones: this.tones(k.owner), rocks: 4, dust: 2, crater: false });
      this.gfx(k.owner).well(t.x, t.y, 60, 360, undefined, 8, this.tones(k.owner));
      this.sfx(k.owner, 'gravity-slam', t.x, 0.9, 0.7);
      if (this.simulates(k.owner)) {
        this.bringDown(t);
        this.hurt(k.owner, t, ROCKET_DMG * this.jetArms(k.owner), k.x, k.y);
      }
      return false;
    });
  }

  /** Out of the air at once, and kept out: no hover, no dash (`highGravityUntil`), any flying form over. */
  private bringDown(t: Fighter): void {
    const own = t.airborne || t.levitating;
    this.clearFloating(t);
    if (t.unstoppable) return;
    if (t.netGhost) { this.send('grv-gd'); return; }
    if (this.flights.get(t)?.kind === 'float') this.flights.delete(t);
    if (own) this.api.interruptBody(t);
    t.highGravityUntil = Math.max(t.highGravityUntil, this.now + GROUNDED_MS);
  }

  private startCrash(owner: Owner, x: number, y: number): void {
    const j = this.side(owner).jet;
    if (!j) return;
    j.crash = { x, y, until: this.now + CRASH_MAX_MS };
    this.sfx(owner, 'whistle', x, 0.6, 0.6);
  }

  private crashLand(owner: Owner): void {
    const f = this.fighter(owner), j = this.side(owner).jet;
    if (!j) return;
    const at = j.crash ?? { x: f.x, y: f.y };
    this.side(owner).jet = null;
    const r = splashOf(f, CRASH_R);
    const fx = this.gfx(owner);
    fx.impact(at.x, at.y, r, { tones: METEOR_TONES, rocks: 24, dust: 6, duration: 760, crater: false });
    fx.ring(at.x, at.y, 30, r * 1.5, GRAVITY.magma, 620, 9, 8);
    fx.ring(at.x, at.y, 10, r * 1.15, this.tones(owner).hot, 460, 5, 8);
    this.fx.push({ kind: 'flash', owner, x: at.x, y: at.y, r, born: this.now, ms: 260 });
    this.scorches.push({ x: at.x, y: at.y, r: r * 0.7, born: this.now, ms: 6000, seed: at.y });
    this.shake(owner, 520, 0.02);
    this.sfx(owner, 'explosion-large', at.x, 0.7, 0.9);
    if (!f.netGhost) this.bodyOf(f)?.reset(at.x, at.y);
    this.plantAround(owner);
    this.blast(owner, at.x, at.y, r, CRASH_DMG);
  }

  private endJet(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!s.jet) return;
    s.jet = null;
    if (!this.alive(f)) return;
    this.plantAround(owner);
    this.gfx(owner).bloom(f.x, f.y, 46, 8, 8, this.tones(owner));
    this.sfx(owner, 'stone-slam', f.x, 1.3, 0.5);
  }

  // ── Mastery: Apocalypse ────────────────────────────────────────────────────

  private bindSlot(owner: Owner): string | null {
    if (!this.mastered(owner)) return null;
    for (const s of ['r', 'f', 'q']) {
      if ((owner === 'player' ? this.api.masteryBind(s) : this.api.npcMasteryBind(s)) === APOCALYPSE_ID) return s;
    }
    return null;
  }

  /** What the camera shows. */
  private view(): { x: number; y: number; w: number; h: number } {
    const v = this.api.scene.cameras.main.worldView;
    if (v.width > 1) return { x: v.centerX, y: v.centerY, w: v.width, h: v.height };
    const b = this.api.bounds;
    return { x: b.centerX, y: b.centerY, w: b.width, h: b.height };
  }

  private canMassive(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !f.ultChargeEnabled || f.ultCharge >= MASSIVE_ULT;
  }

  private payMassive(owner: Owner): void {
    const f = this.fighter(owner);
    if (f.ultChargeEnabled) f.ultCharge = Math.max(0, f.ultCharge - MASSIVE_ULT);
  }

  private addSky(owner: Owner, x: number, y: number, tier: number, held: boolean): Meteor {
    const tr = SKY_TIERS[tier];
    const massive = tier === MASSIVE;
    const v = this.view();
    const m = massive
      ? this.addMeteor(owner, 'massive', v.x, v.y, v.w / 2, tr.dmg, tr.rock, MASSIVE_FALL_MS, 900, held)
      : this.addMeteor(owner, 'sky', x, y, tr.r, tr.dmg, tr.rock, SKY_FALL_MS + Math.random() * SKY_STAGGER_MS, SKY_DIST, held);
    return m;
  }

  private startPlacing(owner: Owner): void {
    const s = this.side(owner);
    s.placing = true;
    s.budget = SKY_BUDGET;
    s.placeUntil = this.now + SKY_PLACE_MS;
    if (owner === 'player') s.pattern = null;
    this.avatarOf(owner)?.play('raise');
    this.sfx(owner, 'black-hole', this.fighter(owner).x, 0.8, 0.5);
  }

  /** The bound key: set the pattern, send it, or call it again. */
  private pressApocalypse(): boolean {
    const s = this.side('player'), p = this.api.player;
    if (s.placing) { this.skyGo('player'); return true; }
    if (this.now < s.skyReadyAt || Date.now() < Math.max(p.disarmedUntil, p.silencedUntil)) return false;
    if (!s.pattern) { this.startPlacing('player'); return true; }
    if (s.pattern.some((m) => m.tier === MASSIVE)) {
      if (!this.canMassive('player')) return false;
      this.payMassive('player');
    }
    const c = this.aimPoint('player');
    const b = this.api.bounds;
    const marks = s.pattern.map((m) => ({ x: c.x + m.dx, y: c.y + m.dy, tier: m.tier }))
      .filter((m) => m.tier === MASSIVE || (m.x > b.left && m.x < b.right && m.y > b.top && m.y < b.bottom));
    this.dropPattern('player', marks);
    this.send(`grv-pt:${marks.map((m) => `${Math.round(this.mx(m.x))},${Math.round(m.y)},${m.tier}`).join(';')}`);
    return true;
  }

  private dropPattern(owner: Owner, marks: { x: number; y: number; tier: number }[]): void {
    for (const m of marks) this.addSky(owner, m.x, m.y, m.tier, false);
    this.skySent(owner);
  }

  private skySent(owner: Owner): void {
    const f = this.fighter(owner);
    this.side(owner).skyReadyAt = this.now + SKY_CD_MS;
    this.avatarOf(owner)?.play('raise');
    this.shake(owner, 600, 0.004);
    this.sfx(owner, 'moon-landing', f.x, 1, 0.8);
  }

  private placeMark(owner: Owner, x: number, y: number, tier: number, relay = true): boolean {
    const s = this.side(owner);
    const tr = SKY_TIERS[Phaser.Math.Clamp(tier, 0, MASSIVE)];
    if (this.simulates(owner)) {
      if (s.budget + 0.001 < tr.cost) return false;
      if (tier === MASSIVE) { if (!this.canMassive(owner)) return false; this.payMassive(owner); }
    }
    s.budget = Math.max(0, s.budget - tr.cost);
    const p = this.clamp(x, y, 10);
    this.addSky(owner, p.x, p.y, tier, true);
    this.gfx(owner).bloom(p.x, p.y, Math.min(120, tr.r) * 0.5, 6, 3, this.tones(owner));
    this.sfx(owner, 'ui-click', p.x, 0.8, 0.3);
    if (relay && owner === 'player') this.send(`grv-cm:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${tier}`);
    return true;
  }

  /** Every placed mark falls, and (for the player) becomes the pattern later uses repeat. */
  private skyGo(owner: Owner, relay = true): void {
    const s = this.side(owner);
    s.placing = false;
    const now = this.now;
    const mine = this.meteors.filter((m) => m.owner === owner && m.held);
    for (const m of mine) {
      m.held = false;
      m.born = now;
      m.fireAt = now + (m.kind === 'massive' ? MASSIVE_FALL_MS : SKY_FALL_MS + Math.random() * SKY_STAGGER_MS);
    }
    if (relay && owner === 'player') this.send('grv-cg');
    if (!mine.length) return;
    if (owner === 'player') {
      const cx = mine.reduce((a, m) => a + m.x, 0) / mine.length, cy = mine.reduce((a, m) => a + m.y, 0) / mine.length;
      s.pattern = mine.map((m) => ({
        dx: m.x - cx, dy: m.y - cy,
        tier: m.kind === 'massive' ? MASSIVE : Math.max(0, SKY_TIERS.findIndex((t) => t.dmg === m.dmg)),
      }));
    }
    this.skySent(owner);
  }

  private tickPlacing(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.placing) continue;
      if (!this.isGrav(owner) || !this.alive(this.fighter(owner))) { this.dropPlacing(owner); continue; }
      if (owner === 'npc' && !this.simulates('npc')) continue; // the remote calls its own go
      if (this.now >= s.placeUntil || s.budget + 0.001 < SKY_TIERS[0].cost) this.skyGo(owner);
    }
  }

  private dropPlacing(owner: Owner): void {
    this.side(owner).placing = false;
    this.meteors = this.meteors.filter((m) => !(m.owner === owner && m.held));
  }

  private onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number): void => {
    const s = this.side('player');
    if (!s.placing || !this.isGrav('player') || dy === 0) return;
    s.tier = Phaser.Math.Clamp(s.tier + (dy < 0 ? 1 : -1), 0, MASSIVE);
  };

  /** A bot sets its whole sky down at once and calls it a moment later. */
  private botApocalypse(tgt: Fighter): void {
    const s = this.side('npc');
    this.startPlacing('npc');
    const b = this.api.npc;
    if (this.api.npcLevel >= 4 && b.ultChargeEnabled && b.ultCharge >= MASSIVE_ULT * 2 && this.npcPinned(tgt)) {
      this.placeMark('npc', tgt.x, tgt.y, MASSIVE, false);
    } else {
      // The big one on them, then a ring on everywhere they could run.
      this.placeMark('npc', tgt.x, tgt.y, 4, false);
      for (let a = Math.random() * TAU; s.budget >= SKY_TIERS[1].cost; a += TAU / 5) {
        this.placeMark('npc', tgt.x + Math.cos(a) * 170, tgt.y + Math.sin(a) * 140, 1, false);
      }
    }
    this.api.scene.time.delayedCall(700, () => { if (this.side('npc').placing) this.skyGo('npc'); });
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.gravitySlowMult = 1;
    for (const f of [...this.floats.keys()]) this.clearFloating(f);
    for (const l of this.lifted) this.dropLifted(l);
    this.slowed.clear();
    this.slows.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.meteors = [];
    this.scorches = [];
    this.released = [];
    this.flights.clear();
    this.walls.clear();
    this.swings = [];
    this.lifted = [];
    this.bullets = [];
    this.rockets = [];
    this.strikes = [];
    this.fx = [];
    this.barsMode = '';
    this.t = 0;
    this.leftWas = this.rightWas = false;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.api.scene.input?.off('wheel', this.onWheel);
    this.wheelBound = false;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
    this.skyText?.destroy(); this.skyText = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.wheelBound && this.isGrav('player')) {
      scene.input.on('wheel', this.onWheel);
      this.wheelBound = true;
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GravityAvatar(this.api.scene, this.col(owner), this.tones(owner));
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private updateAvatars(delta: number): void {
    if (this.isGrav('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGrav('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGrav('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGrav('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner), j = this.side(owner).jet;
      const p = this.aimPoint(owner);
      av.setFacing(j ? j.ang : Math.atan2(p.y - f.y, p.x - f.x));
      av.setMastered(this.mastered(owner));
      av.setHold(j ? 'behind' : null);
      if (av instanceof GravityAvatar) av.setRiding(!!j);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private idle(): boolean {
    if (BOTH.some((o) => this.isGrav(o) || this.side(o).hover) || this.playerAvatar || this.npcAvatar) return false;
    return !(this.meteors.length || this.scorches.length || this.released.length || this.flights.size || this.floats.size
      || this.walls.size || this.swings.length || this.lifted.length || this.bullets.length || this.rockets.length
      || this.strikes.length || this.fx.length || this.slows.size || this.slowed.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.dt = Math.max(0.004, dt);
    this.t += dt;
    this.ensureLayers();
    this.tickBound();
    this.tickCatches();
    this.tickHeld();
    this.tickReleased();
    this.tickWind(dt);
    this.tickSwings();
    this.tickMeteors();
    this.tickStrikes();
    this.tickPlacing();
    this.tickJets(dt);
    this.tickBullets(dt);
    this.tickRockets(dt);
    this.tickLifted(dt);
    this.tickFloats();
    this.tickFlights(dt);
    this.tickWalls(dt);
    this.applyMults();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.scorches = this.scorches.filter((s) => now - s.born < s.ms);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The bound card says what the next press will do. */
  private relabelBars(): void {
    if (!this.isGrav('player')) { this.barsMode = ''; return; }
    const s = this.side('player');
    const slot = this.bindSlot('player');
    const mode = slot ? (s.placing ? 'Apocalypse: drop' : s.pattern ? 'Apocalypse' : 'Apocalypse: plan') : '';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    if (slot) for (const bar of this.api.abilityBars) if (bar.abilityId === APOCALYPSE_ID) bar.lbl?.setText(`${slot.toUpperCase()}  ${mode}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !bg || !ag || !ug) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now, t = this.t;

    for (const sc of this.scorches) drawScorch(gg, this.col('player'), sc.x, sc.y, sc.r, (now - sc.born) / sc.ms, sc.seed, t);
    for (const m of this.meteors) {
      if (m.kind === 'massive') {
        const v = this.view();
        drawMassiveMark(gg, this.col(m.owner), this.tones(m.owner), m.x, m.y, v.w / 2, v.h / 2, this.fallProgress(m), t);
        continue;
      }
      drawMeteorMark(gg, this.col(m.owner), this.tones(m.owner), m.x, m.y, m.r, this.fallProgress(m), t, m.held);
      if (this.up(m.owner, 'e')) {
        gg.lineStyle(1.6, this.api.color(m.owner, this.tones(m.owner).hot), 0.75);
        const core = Math.min(CORE_MAX, m.r * CORE_FRAC);
        gg.strokeEllipse(m.x, m.y, core * 2, core * 1.3);
      }
    }
    for (const [v, w] of this.walls) {
      const n = this.wallNormal(w.side);
      const r = this.bodyR(v) + w.off;
      drawWallFloor(gg, this.col(w.by), this.tones(w.by), v.x - n.x * r, v.y - n.y * r, n.x, n.y, (w.until - now) / 400, t);
    }

    for (const owner of BOTH) {
      if (!this.isGrav(owner)) continue;
      const f = this.fighter(owner), s = this.side(owner);
      if (!this.alive(f) || f.forceInvisible) continue;
      const col = this.col(owner), tones = this.tones(owner);
      if (s.windUntil > now) drawWind(gg, col, tones, f.x, f.y, WIND_R, s.windAng, Phaser.Math.Clamp((s.windUntil - now) / 400, 0, 1), t);
      if (s.jet) {
        s.jet.trails.forEach((tr) => drawTrail(bg, col, tones, tr, 2.4));
        drawJetUnder(bg, col, tones, f.x, f.y, s.jet.ang, s.jet.bank, Phaser.Math.Clamp(s.jet.burn - 0.4, 0, 1.2), s.jet.red, t);
        drawJetOver(ag, col, tones, f.x, f.y, s.jet.ang, s.jet.red, t);
        continue;
      }
      if (!f.airborne && !this.api.carried()) { /* brought down: no cushion under it */ } else drawHoverShadow(gg, col, tones, f.x, f.y, HOVER_LIFT, t);
      s.claws.forEach((c, i) => {
        const strike = c.mode === 'thrust' ? Math.sin(Phaser.Math.Clamp((now - c.t0) / PIERCE_MS, 0, 1) * Math.PI * 0.7 + 0.3) : 0;
        const rx = f.x + (STANCE[i][0] > 0 ? 9 : -9), ry = f.y + (STANCE[i][1] > 0 ? 9 : 1);
        drawTentacle(bg, col, tones, rx, ry, c.x, c.y, strike, c.mode === 'plant', t, i, f.alpha);
      });
    }

    for (const m of this.meteors) {
      if (m.held) continue;
      const p = this.fallProgress(m);
      const pos = meteorPos(m.x, m.y, m.dist, p);
      drawComet(ag, this.col(m.owner), this.tones(m.owner), pos.x, pos.y, m.rock * pos.scale, METEOR_ENTRY, t, p, m.seed);
      if (m.kind === 'massive') drawMassiveCrust(ag, this.col(m.owner), pos.x, pos.y, m.rock * pos.scale, t, m.seed);
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.held?.p.active) drawOrbitHalo(ag, this.col(owner), this.tones(owner), s.held.p.x, s.held.p.y, t);
      if (s.slamArmedUntil > now && s.slamVictim && this.alive(s.slamVictim)) {
        drawSlamGrip(ag, this.col(owner), this.tones(owner), s.slamVictim.x, s.slamVictim.y, this.bodyR(s.slamVictim), t);
      }
    }
    for (const r of this.released) drawTrail(ag, this.col(r.owner), this.tones(r.owner), r.trail, 5);
    for (const [v, fl] of this.flights) drawTrail(ag, this.col(fl.by), this.tones(fl.by), fl.trail, this.bodyR(v) * 0.6);
    // Weightless bodies: everyone we made so, and ourselves when the word came over the wire.
    const wall = Date.now();
    const floating = new Map<Fighter, Owner>();
    for (const [v, fl] of this.floats) floating.set(v, fl.by);
    const me = this.api.player;
    if (me && me.gravityFloatUntil > wall && !floating.has(me)) floating.set(me, 'npc');
    for (const [v, by] of floating) {
      if (this.alive(v) && !v.forceInvisible) drawFloating(ag, this.col(by), this.tones(by), v.x, v.y, this.bodyR(v), (v.gravityFloatUntil - wall) / 400, t);
    }
    for (const l of this.lifted) {
      const rise = l.flying ? 1 : easeOut(Math.min(1, (now - l.born) / 500));
      const y = l.y - (l.flying ? 0 : rise * LIFT_H + Math.sin(t * 2 + l.seed) * 4);
      if (!l.flying) {
        gg.fillStyle(this.api.color(l.owner, GRAVITY.void), 0.4);
        gg.fillEllipse(l.x, l.y + 12, 40, 14);
      } else drawTrail(ag, this.col(l.owner), this.tones(l.owner), [{ x: l.x - l.vx * 0.07, y: l.y - l.vy * 0.07 }, { x: l.x - l.vx * 0.035, y: l.y - l.vy * 0.035 }, { x: l.x, y: l.y }], 16);
      const spin = l.flying ? t * 14 : Math.sin(t * 0.8 + l.seed) * 0.25;
      // Under its picture, which sits just below the air layer.
      drawUprooted(bg, this.col(l.owner), this.tones(l.owner), l.x, y, LIFT_R, spin, l.seed, t, l.flying);
      l.img?.setPosition(l.x, y - 4).setRotation(spin).setTint(this.api.color(l.owner, GRAVITY.pale));
    }
    for (const u of this.bullets) drawTracer(ag, this.col(u.owner), this.tones(u.owner), u.x, u.y, Math.atan2(u.vy, u.vx));
    for (const k of this.rockets) drawRocket(ag, this.col(k.owner), this.tones(k.owner), k.x, k.y, k.ang, t);
    for (const sw of this.swings) {
      const f = this.fighter(sw.owner);
      if (!this.alive(f)) continue;
      const k = (now - sw.born) / REAP_MS;
      const e = easeOut(Math.min(1, k * 1.35));
      const from = sw.ang - sw.dir * REAP_HALF, at = from + sw.dir * REAP_HALF * 2 * e;
      const fade = k < 0.7 ? 1 : (1 - k) / 0.3;
      const r = this.reapR(sw.owner);
      drawReapSweep(ag, this.col(sw.owner), this.tones(sw.owner), f.x, f.y, r, from, at, fade);
      drawScythe(ag, this.col(sw.owner), this.tones(sw.owner), f.x, f.y, at, r, sw.dir, fade, t);
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      ag.fillStyle(this.api.color(e.owner, GRAVITY.ember), 0.35 * (1 - k));
      ag.fillCircle(e.x, e.y, e.r * (0.45 + k * 0.4));
      ag.fillStyle(this.api.color(e.owner, GRAVITY.white), 0.85 * (1 - k));
      ag.fillCircle(e.x, e.y, e.r * (0.22 + k * 0.25));
    }
    this.drawPlacing(ag, ug);
  }

  /** Apocalypse being set: the ghost under the cursor, its cost beside it, and the budget under the health bar. */
  private drawPlacing(ag: Phaser.GameObjects.Graphics, ug: Phaser.GameObjects.Graphics): void {
    const s = this.side('player');
    if (!s.placing || !this.isGrav('player')) { this.skyText?.setVisible(false); return; }
    const massive = s.tier === MASSIVE;
    const tr = SKY_TIERS[s.tier];
    const v = this.view();
    const at = massive ? { x: v.x, y: v.y } : this.aimPoint('player');
    const r = massive ? v.w / 2 : splashOf(this.api.player, tr.r);
    const can = s.budget + 0.001 >= tr.cost && (!massive || this.canMassive('player'));
    if (massive) {
      ag.lineStyle(5, this.api.color('player', can ? GRAVITY.lilac : GRAVITY.magma), 0.75);
      ag.strokeEllipse(at.x, at.y, v.w - 8, v.h - 8, 96);
    } else drawCataGhost(ag, this.col('player'), VOID_TONES, at.x, at.y, r, this.t, can);
    if (!this.skyText) {
      this.skyText = this.api.scene.add.text(0, 0, '', {
        fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#e8dcff', stroke: '#1a0a2e', strokeThickness: 4,
      }).setOrigin(0.5, 1).setDepth(10.3);
    }
    const label = massive ? `${tr.cost} / ${Math.floor(s.budget)}  ·  and ${MASSIVE_ULT} ultimate` : `${tr.cost} / ${Math.floor(s.budget)}  ·  scroll to size`;
    this.skyText.setText(label).setColor(can ? '#e8dcff' : '#ff8866')
      .setPosition(at.x, massive ? at.y - 20 : Math.max(this.api.bounds.top + 40, at.y - r - 8)).setVisible(true);
    drawSkyBar(ug, this.col('player'), this.api.width / 2, this.api.stripTop() + 6, 300, s.budget / SKY_BUDGET, tr.cost / SKY_BUDGET, this.t);
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGrav('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown(), right = pointer.rightButtonDown();
    const pressed = down && !this.leftWas, rightHit = right && !this.rightWas;
    this.leftWas = down;
    this.rightWas = right;
    if (!this.alive(p)) return;
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const cast = (id: string): boolean => p.castAbility(id, this.api.buildPlayerContext(mouseX, mouseY));

    if (s.placing) {
      if (pressed && !this.placeMark('player', this.api.pointer.worldX, this.api.pointer.worldY, s.tier)) denied();
    } else if (down && !s.jet && p.getCooldownRatio(GRAVITY_ID.click) >= 1) cast(GRAVITY_ID.click);

    const bound = this.bindSlot('player');
    if (rightHit && !s.placing) {
      // A shot in hand goes first; with nothing held, right-click plans a new Apocalypse.
      if (s.held) this.launchHeld('player', Math.atan2(mouseY - p.y, mouseX - p.x));
      else if (bound && s.pattern) {
        if (this.now < s.skyReadyAt || Date.now() < Math.max(p.disarmedUntil, p.silencedUntil)) denied();
        else this.startPlacing('player');
      }
    }

    if (just(eKey) && !cast(GRAVITY_ID.e)) denied();
    for (const [slot, key] of [['r', rKey], ['f', fKey], ['q', qKey]] as const) {
      if (!just(key)) continue;
      if (slot === bound) { if (!this.pressApocalypse()) denied(); }
      else if (slot === 'f') { if (s.slamArmedUntil <= this.now && !cast(GRAVITY_ID.f)) denied(); }
      else if (slot === 'q') { if (s.jet || !cast(GRAVITY_ID.q)) denied(); }
      else if (!cast(GRAVITY_ID.r)) denied();
    }
    this.tickSlamArm();
  }

  getPlayerSpeedMult(): number { return this.api.player?.gravitySlowMult ?? 1; }

  getNpcSpeedMult(): number { return this.api.isInvasion ? 1 : this.api.npc?.gravitySlowMult ?? 1; }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    const fl = this.flights.get(p);
    if (fl) return { vx: fl.vx, vy: fl.vy };
    const w = this.walls.get(p);
    if (w) {
      const at = this.wallSpot(p, w);
      const { wKey, aKey, sKey, dKey } = this.api;
      const pull = (d: number): number => Phaser.Math.Clamp(d / this.dt, -900, 900);
      const v = this.rooted(p) ? 0 : speed;
      return w.side === 'l' || w.side === 'r'
        ? { vx: pull(at.x - p.x), vy: ((sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0)) * v }
        : { vx: ((dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0)) * v, vy: pull(at.y - p.y) };
    }
    if (!this.isGrav('player')) return null;
    const scale = speed / Math.max(1, p.speed);
    if (this.side('player').jet) return this.jetVelocity('player', scale);
    if (!this.hauling('player')) return null;
    return this.rooted(p) ? { vx: 0, vy: 0 } : this.haul('player', scale);
  }

  isPlayerControlLost(): boolean { return this.flights.has(this.api.player) || !!this.side('player').jet; }

  /** Held to a wall, Space is the jump. */
  claimsSpace(): boolean { return this.walls.has(this.api.player); }

  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && !n.netGhost && this.flights.has(n);
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isGrav('player')) return null;
    const s = this.side('player');
    switch (abilityId) {
      case GRAVITY_ID.click: return s.jet ? 0 : null;
      case GRAVITY_ID.f: return s.slamArmedUntil > this.now ? 1 : null;
      case GRAVITY_ID.q: return s.jet ? Phaser.Math.Clamp((s.jet.until - this.now) / this.jetMs('player'), 0, 1) : null;
      case APOCALYPSE_ID: return s.placing ? 1 : Phaser.Math.Clamp(1 - (s.skyReadyAt - this.now) / SKY_CD_MS, 0, 1);
    }
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.slamArmedUntil > this.now) { s.slamArmedUntil = 0; s.slamVictim = null; out.push('Gravity Slam'); }
      if (s.placing) { this.dropPlacing(owner); out.push('Apocalypse'); }
    }
    return out;
  }

  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).jet) continue;
      this.endJet(owner);
      if (owner === 'player') this.send('grv-ue');
      return ['Unbounded'];
    }
    return [];
  }

  /** Online pseudo-casts, all `grv-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('grv-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    switch (head) {
      case 'grv-cp': {
        // The shooter's sim caught one of its own shots in our field: take our copy of it.
        const x = this.mx(n(0)), y = n(1);
        let best: Projectile | null = null, bd = 90;
        for (const p of this.shots()) {
          if (!p.active || !p.body || p.isFromPlayer || this.isHeld(p)) continue;
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = p; }
        }
        if (best && this.isGrav('player') && !this.side('player').held) this.capture('player', best, true);
        break;
      }
      case 'grv-fl': this.launchHeld('npc', n(0), false); break;
      case 'grv-sd': {
        // The remote Gravity threw its slam: our body flies.
        const ang = n(0);
        const s = this.side('npc');
        s.slamVictim = null;
        this.fireSlam('npc', ang, false);
        if (this.alive(me)) { this.clearFloating(me); this.startFlight(me, 'npc', ang, true, 'slam'); }
        break;
      }
      case 'grv-lz': if (this.alive(me)) this.startFlight(me, 'npc', n(0), true, 'float'); break;
      case 'grv-gd': if (this.alive(me)) this.bringDown(me); break;
      case 'grv-as': this.callStrike('npc', this.mx(n(0)), n(1), n(2), this.up('npc', 'q')); break;
      case 'grv-cr': this.startCrash('npc', this.mx(n(0)), n(1)); break;
      case 'grv-ue': this.endJet('npc'); break;
      case 'grv-cm': {
        const s = this.side('npc');
        if (!s.placing) this.startPlacing('npc');
        this.placeMark('npc', this.mx(n(0)), n(1), Math.round(n(2)), false);
        break;
      }
      case 'grv-cg': this.skyGo('npc', false); break;
      case 'grv-pt': {
        const marks = (rest[0] ?? '').split(';').filter(Boolean).map((m) => m.split(',').map(Number));
        this.dropPattern('npc', marks.map(([x, y, tier]) => ({ x: this.mx(x), y, tier: Phaser.Math.Clamp(Math.round(tier) || 0, 0, MASSIVE) })));
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Pierce → movement: a Gravity only travels by thrusting, so the click is also the footwork:
  //     at the target in reach, toward it out of reach, away when hurt and crowded (`npcFooting`).
  //   Meteor → Reap: a rock of ours in reach of the scythe is shattered over them (`npcReapWorth`).
  //   Reap → Pierce: a weightless target is stabbed at once, for the throw (`npcFloating`).
  //   Force of Nature → Reap / throw: a held shot is burst up close, or thrown back from range.
  //   Harvest → Reap / Slam: summons in the swing are uprooted; wrecks floating are fired when the
  //     target is lined up behind them, or slammed at them (`npcWrecksReady`).
  //   Reap / Shift → Meteor, Apocalypse: a floating or wallbound target is aimed at dead on (`npcPinned`).
  //   Reap → Unbounded: with somebody in the air, the jet can ram and rocket them.

  npcFloating(t: Fighter): boolean { return this.floats.has(t) && !this.flights.has(t); }

  npcPinned(t: Fighter): boolean { return this.walls.has(t) || this.floats.has(t) || t.stunnedUntil > Date.now(); }

  /** What a swing toward `t` right now would do that a plain hit would not. Side-effect free. */
  npcReapWorth(t: Fighter): boolean {
    const f = this.api.npc;
    const ang = Math.atan2(t.y - f.y, t.x - f.x);
    for (const m of this.meteors) {
      if (m.owner !== 'npc' || m.kind === 'shard' || m.held || this.fallProgress(m) < 0.2) continue;
      if (this.inSwing('npc', ang, m.x, m.y, 30) && Math.hypot(m.x - t.x, m.y - t.y) < 190) return true;
    }
    if (this.lifted.some((l) => l.owner === 'npc' && !l.flying && this.inSwing('npc', ang, l.x, l.y, 0)
      && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - l.y, t.x - l.x) - ang)) < 0.3)) return true;
    if (!this.up('npc', 'r')) return false;
    let n = 0;
    const r = this.reapR('npc');
    this.api.graftSummons(f.x + Math.cos(ang) * r * 0.52, f.y + Math.sin(ang) * r * 0.52, r * 0.56, 'npc', (_x, _y, theirs) => { if (theirs) n++; }, true);
    return n > 0;
  }

  npcWrecksReady(): boolean { return this.lifted.some((l) => l.owner === 'npc' && !l.flying); }

  /** Where the next thrust should go. */
  private npcFooting(b: KitBot): Pt {
    const { self, target } = b;
    const away = Math.atan2(self.y - target.y, self.x - target.x);
    if (b.hpRatio < 0.35 && b.dist < 150 && !this.npcFloating(target)) {
      // Toward the open side of the room, not into the corner behind.
      const bd = this.api.bounds;
      const mid = Math.atan2(bd.centerY - self.y, bd.centerX - self.x);
      const a = away + Phaser.Math.Angle.Wrap(mid - away) * 0.45;
      return { x: self.x + Math.cos(a) * PIERCE_REACH, y: self.y + Math.sin(a) * PIERCE_REACH };
    }
    return { x: b.aimX, y: b.aimY };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.placing) return null;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    const bound = this.bindSlot('npc');
    const aim = Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x);

    if (!b.skipSpecials) {
      if (s.held && this.now - s.held.born > 350) {
        const burst = bound !== 'r' && ready(GRAVITY_ID.r) && b.dist < 260;
        if (burst) { const c = cast(GRAVITY_ID.r, tgt.x, tgt.y); if (c) return c; }
        else if (b.dist < 650) this.launchHeld('npc', aim);
      }
      if (bound !== 'q' && !s.jet && ready(GRAVITY_ID.q) && (this.isAloft(tgt) || b.dist < 420 || b.hpRatio < 0.5)) {
        const c = cast(GRAVITY_ID.q, tgt.x, tgt.y); if (c) return c;
      }
      if (bound && this.now >= s.skyReadyAt && b.dist < 700 && (this.npcPinned(tgt) || Math.random() < 0.12)) {
        this.botApocalypse(tgt);
        return APOCALYPSE_ID;
      }
      if (bound !== 'r' && ready(GRAVITY_ID.r) && !this.npcFloating(tgt)
        && (this.npcReapWorth(tgt) || this.inSwing('npc', Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x), tgt.x, tgt.y, 0))) {
        const c = cast(GRAVITY_ID.r, tgt.x, tgt.y); if (c) return c;
      }
      if (bound !== 'f' && ready(GRAVITY_ID.f) && !this.npcFloating(tgt) && (this.npcWrecksReady() || b.dist < 260)) {
        const c = cast(GRAVITY_ID.f); if (c) return c;
      }
      if (ready(GRAVITY_ID.e) && b.dist < 750 && !(this.npcFloating(tgt) && b.dist < PIERCE_REACH)) {
        if (this.npcPinned(tgt)) return cast(GRAVITY_ID.e, tgt.x, tgt.y);
        // With the scythe coming up, set the rock where the swing will find it.
        if (bound !== 'r' && b.dist < 300 && b.self.getCooldownRatio(GRAVITY_ID.r) > 0.7) {
          const d = Math.min(130, b.dist);
          return cast(GRAVITY_ID.e, b.self.x + Math.cos(aim) * d, b.self.y + Math.sin(aim) * d);
        }
        // Lead a moving target by half the fall.
        const body = this.bodyOf(tgt);
        const lead = (this.fallMs('npc') / 1000) * 0.5;
        return cast(GRAVITY_ID.e, b.aimX + (body?.velocity.x ?? 0) * lead, b.aimY + (body?.velocity.y ?? 0) * lead);
      }
    }
    if (!s.jet && ready(GRAVITY_ID.click)) {
      const p = this.npcFooting(b);
      return cast(GRAVITY_ID.click, p.x, p.y);
    }
    return null;
  }
}
