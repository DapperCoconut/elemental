import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { DamageOpts } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  Sheen, SteelAvatar, SteelColorFn, TurretView,
  drawBehemothShadow, drawBullet, drawCrate, drawCrosshair, drawExplosion, drawMergeFlash, drawRocket,
  drawScaffold, drawTurret, drawTurretWreck, drawWrenchArc,
} from './SteelVisuals';
import { drawFlame, drawMechaCrate, drawMortar, drawShatter, drawShieldBubble, drawTinker } from './SteelUpgradeVisuals';
import {
  Build, CANNON, CHARGE_EVERY, CHARGE_RANGE, CHARGE_SPEED, FLAMER, FLAME_BURN, FLAME_BURN_EVERY, FLAME_BURN_MS, FLAME_HALF, FLAME_TICK,
  GUN, MECHA_DMG, MECHA_REACH, MECHA_SPEED, MIXED_CHARGE_EVERY, MIXED_HIT, MORTAR_DMG, MORTAR_GAP, MORTAR_MS, MORTAR_R, PUNISHER, RAM, RAM_HIT,
  ROCKET, ROCKET_R, SHIELD_HP, SHIELD_R, SHOTGUN, SHOTGUN_SPEED, SHOTGUN_SPREAD, TIERS, Tier, TierStats,
  fuse, hpOf, radiusOf, reachOf, standoffOf,
} from './SteelParts';

const BOTH: Owner[] = ['player', 'npc'];

export const STEEL_ELEMENT_ID = 'steel';
export const STEEL_ID = {
  wrench: 'steel-wrench',
  construct: 'steel-construct',
  strapon: 'steel-strapon',
  wrangle: 'steel-wrangle',
  behemoth: 'steel-behemoth',
};
/** The mastery ability (C). */
export const STEEL_DESTROYER_ID = 'steel-destroyer';

/** What the kit needs from ArenaScene besides the shared adapter: the mastery. */
export interface SteelExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

// ── Monkeying Around (Click) ──────────────────────────────────────────────────
const WRENCH_REACH = 78;
const WRENCH_HALF = 1.05;
const WRENCH_DMG = 11;
const WRENCH_PUSH_PX = 70;
const WRENCH_PUSH_MS = 180;
/** A turret the wrench catches leaves at this speed (heavier tiers a little slower). */
const LAUNCH_SPEED = 620;
const WRENCH_FX_MS = 260;

// ── Turrets ───────────────────────────────────────────────────────────────────
/** Elite (Behemoth) and hybrid turrets reach this much farther. */
const ELITE_RANGE = 1.45;
const BUILD_MS = 2000;
const BUILD_REACH = 140;
const MAX_TURRETS = 10;
const GUN_TURN = 7;
/** Sliding friction on a loose turret (per second, exponential). */
const SLIDE_FRICTION = 2.6;
const WALL_RESTITUTION = 0.55;
/** A moving turret faster than this rams whoever it meets. */
const RAM_SPEED = 220;
const RAM_DMG = 12;
const RAM_PUSH_PX = 60;
const RAM_REARM_MS = 650;

const ROCKET_GAP = 150;
const ROCKET_SPEED = 430;

// ── Tinker (Click upgrade) ───────────────────────────────────────────────────
const TINKER_REACH = 76;
const TINKER_MS = 1000;
/** Stage 1 heals this much of its health, a turret already at stage 3 this much. */
const TINKER_HEAL = 0.6;
const TINKER_TOUCH_UP = 0.35;
const TINKER_HP = 1.4;
const OVERCLOCK_DMG = 1.3;
const OVERCLOCK_LAUNCH = 1.35;

// ── Punisher (E upgrade) ─────────────────────────────────────────────────────
const PUNISHER_BUILD_MS = 3400;
/** E held this long turns the scaffold into a Punisher's. */
const PUNISHER_HOLD_MS = 320;

// ── Mount Wrangle (F upgrade) ────────────────────────────────────────────────
const MOUNT_REACH = 130;

// ── The Prototype (Q upgrade) ────────────────────────────────────────────────
const MECHA_FALL_MS = 2100;

// ── Destroyer (mastery) ──────────────────────────────────────────────────────
const DESTROYER_CD_MS = 16000;
const DESTROYER_REACH = 160;
const DESTROYER_BUILD_MS = 900;
const CHARGE_WIND_MS = 280;
const CHARGE_MS = 460;

// ── Strap-on (R) ─────────────────────────────────────────────────────────────
const STRAP_REACH = 220;
const BOOST_MS = 5500;
const BOOST_ACCEL = 540;
const BOOST_DRAG = 1.35;
/** Spin picked up from hitting a wall, and how fast it bleeds off. */
const WALL_SPIN = 2.4;
const SPIN_DECAY = 1.4;
/** Bashers (R upgrade): the booster turns toward the nearest enemy, with a bumper in front. */
const BASH_TURN = 4.2;
const BASH_SPEED = 90;
const BASH_EXTRA = 8;
const BASH_PUSH_PX = 90;
/** Torque that turns a booster pinned against a wall away from it, so nothing sticks in a corner. */
const PIN_TORQUE = 7;

// ── Wrangle (F) ──────────────────────────────────────────────────────────────
const WRANGLE_MS = 8000;
const WRANGLE_RANGE = 900;
const WRANGLE_RELAY_MS = 180;

// ── The Behemoth (Q) ─────────────────────────────────────────────────────────
const PLANE_MS = 2600;
const CRATES = 6;
const CRATE_FALL_MS = 1500;
const CRATE_OPEN_MS = 350;
const CRATE_SPREAD_X = 250;
const CRATE_SPREAD_Y = 80;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Percussive: hit it until it works. */
const PERC_DMG = 16;
const PERC_MS = 5000;
const PERC_REPAIR = 25;
const PERC_RATE = 0.5;
const PERC_LAUNCH = 0.5;
/** Derby: a booster for every turret in reach. */
const DERBY_BOOST_MS = 8000;
const DERBY_RAM_DMG = 16;
const DERBY_WRENCH_DMG = 7;
const DERBY_RATE = 1.4;
/** Overwatch: everything hangs on the joystick. */
const WATCH_MS = 12000;
const WATCH_RATE = 0.7;
const WATCH_RANGE = 0.7;

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 200;

interface Booster { ang: number; spin: number; until: number; bash?: boolean }

interface Turret {
  id: number;
  owner: Owner;
  tier: Tier;
  /** What is bolted on: `GUN`, `ROCKET`, `RAM`, or 0 for the Mecha on its own. */
  arms: number;
  /** Walks. */
  mecha: boolean;
  sheen: Sheen;
  x: number; y: number; vx: number; vy: number;
  hp: number; maxHp: number;
  /** 'build' assembling until `readyAt`; 'crate' falling/opening until `readyAt`; 'live'. */
  state: 'build' | 'crate' | 'live';
  readyAt: number;
  buildMs: number;
  born: number;
  /** Crate: where it was thrown out of the plane, and when it lands. */
  dropAt: number;
  aim: number;
  nextShot: number;
  burstLeft: number; burstNext: number; barrel: number;
  nextSalvo: number;
  salvoLeft: number; salvoNext: number; salvoX: number; salvoY: number;
  booster: Booster | null;
  ramRearm: Map<Fighter, number>;
  seed: number;
  legT: number;
  flashAt: number;
  hitAt: number;
  /** Online: position/health changed since the last sync batch. */
  dirty: boolean;
  bounces: number;
  /** Percussive: firing twice as fast until this time. */
  tunedUntil: number;
  /** Tinker: 0 untouched, 1 patched, 2 reinforced, 3 overclocked. */
  tinker: number;
  /** Shield Force. At 0 it has shattered. */
  shield: number; shieldMax: number; shieldHitAt: number;
  /** Mount Wrangle: riding on its owner. */
  mounted: boolean;
  /** A Destroyer's charge: winding up until, charging until, ready again at. */
  windUntil: number; chargeUntil: number; nextCharge: number;
  flameUntil: number; nextFlame: number;
}

interface Bullet {
  owner: Owner; sheen: Sheen;
  x: number; y: number; vx: number; vy: number;
  dmg: number; until: number; kind: 'shell' | 'round';
  /** Fired at the joystick's order. */
  ordered: boolean;
}

interface Rocket {
  owner: Owner; sheen: Sheen;
  x: number; y: number; sx: number; sy: number; tx: number; ty: number;
  born: number; ms: number;
  dmg: number;
  ordered: boolean;
}
/** A Punisher's last tier: a rocket that comes straight down at `at`. */
interface Mortar { owner: Owner; sheen: Sheen; x: number; y: number; born: number; at: number; dmg: number }
interface Burn { owner: Owner; until: number; next: number }
interface Shatter { x: number; y: number; r: number; born: number }

interface Boom { x: number; y: number; r: number; born: number; ms: number; big: boolean }
interface Swing { ang: number; born: number }
interface Merge { x: number; y: number; r: number; born: number; sheen: Sheen }
interface Wreck { x: number; y: number; tier: number; sheen: Sheen; born: number; seed: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }

interface Side {
  swings: Swing[];
  wrangleUntil: number;
  /** Wrangle: the crosshair is held down at (wx, wy). */
  wrangleHold: boolean;
  wx: number; wy: number;
  wrangleRelayAt: number;
  /** Behemoth: the plane's pass (0 = none). */
  planeBorn: number;
  planeY: number; planeDir: number; planeAng: number;
  nextId: number;
  /** Tinker: the turret being worked on, and since when. */
  tinkId: number; tinkAt: number;
  /** E held: the scaffold it put down, and when. */
  buildId: number; buildAt: number;
  destroyerAt: number;
}

const makeSide = (): Side => ({
  swings: [], wrangleUntil: 0, wrangleHold: false, wx: 0, wy: 0, wrangleRelayAt: 0,
  planeBorn: 0, planeY: 0, planeDir: 1, planeAng: 0, nextId: 1,
  tinkId: 0, tinkAt: 0, buildId: 0, buildAt: 0, destroyerAt: 0,
});

/**
 * Steel — a military mechanic with a giant wrench. See `src/elements/steel.ts` for the keys.
 *
 * - **Turrets** — kit-owned bodies with their own physics: a loose turret slides to a stop, a
 *   boosted one is pushed by real thrust, both bounce off the arena walls. Two of the owner's live
 *   turrets of the same tier that touch merge into the next tier (1 single → 2 double → 3 minigun
 *   → 4 twin minigun). What touching turrets become is `fuse` in `SteelParts.ts`. Elite (Behemoth) turrets reach farther and pass it on: elite + elite stays
 *   black, elite + ordinary is a hybrid. Turrets soak enemy shots and blasts and can be destroyed.
 * - **Monkeying Around** — a wrench arc: damage + knockback; any turret it catches is launched
 *   along the swing.
 * - **Construct** — a scaffold near the cursor that becomes a single turret after 2s.
 * - **Strap-on** — a booster on the turret nearest the cursor, thrusting from it toward the cursor. Wall hits
 *   reflect the turret and spin it (so the thrust changes direction); a booster pinned against a
 *   wall is torqued away from it, so it can never stick in a corner.
 * - **Wrangle** — 8s: holding click aims every turret at the cursor at any range.
 * - **The Behemoth** — a cargo plane's shadow sweeps the arena and 6 crates parachute down,
 *   each opening into an elite single.
 * - **Upgrades** — Tinker (right-click: patch, reinforce, overclock), Punisher (hold E: rockets), Bashers (boosters
 *   that steer and a bumper), Mount Wrangle (F puts a turret on your back), the Prototype (Q also drops a Mecha).
 * - **Mastery** — Shield Force (a bubble round every turret, which grows with its tier) and the Destroyer (C: a
 *   turret that charges; with guns it is a shotgun, with rockets a flamethrower).
 *
 * Online, casts replay on both machines; the owner's sim is the only one that deals damage, merges
 * turrets or decides their health. `stl-mg` (merge), `stl-dx` (destroyed), `stl-ps` (positions, health and
 * shields of changed turrets), `stl-wr` (the wrangle crosshair), `stl-tw/tk` (tinkering begun, done), `stl-pn` (a
 * scaffold became a Punisher's), `stl-mt` (mounted), `stl-ds` (a Destroyer), `stl-sh` (a hit one of their shields took)
 * keep the other machine's copy honest; every x is turned round on arrival in a duel, and a co-op ally shares our arena.
 * Invasion: `api.enemies`, and only shields are shot at.
 */
export class SteelKit implements KitModule {
  readonly id = STEEL_ELEMENT_ID;
  private api: KitArenaApi & SteelExtras;
  private readonly pcol: SteelColorFn;
  private readonly ncol: SteelColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private turrets: Turret[] = [];
  private bullets: Bullet[] = [];
  private rockets: Rocket[] = [];
  private mortars: Mortar[] = [];
  private burning = new Map<Fighter, Burn>();
  private shatters: Shatter[] = [];
  private covered = new Set<Fighter>();
  private booms: Boom[] = [];
  private merges: Merge[] = [];
  private wrecks: Wreck[] = [];
  private pushes: Push[] = [];
  private syncAt = 0;
  private t = 0;

  constructor(api: KitArenaApi & SteelExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): SteelColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private isSteel(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === STEEL_ELEMENT_ID : this.api.npcElementId === STEEL_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    // An ally's turrets aim at what ours do; `hurt` and `push` leave the damage to their own machine.
    if (owner === 'npc' && this.api.isInvasion && !this.api.isOnline) return [];
    const list = owner === 'player' || this.api.isInvasion ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clamp(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Shove a body over `ms` (only the machine that owns the body moves it). */
  private push(owner: Owner, f: Fighter, ang: number, px: number, ms: number): void {
    if (owner === 'npc' && this.api.isInvasion) return;
    if (f.netGhost || f.knockbackImmune || f.unstoppable) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  private up(owner: Owner, slot: string): boolean { return this.isSteel(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isSteel(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasDestroyer(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === STEEL_DESTROYER_ID;
  }
  private stat(owner: Owner, key: string): void { if (owner === 'player') this.api.addMasteryStat(key, 1); }
  private stunned(f: Fighter): boolean { return Date.now() < f.stunnedUntil || this.now < f.earthStunnedUntil; }
  private byId(owner: Owner, id: number): Turret | undefined { return this.turrets.find((t) => t.owner === owner && t.id === id); }

  private mine(owner: Owner): Turret[] { return this.turrets.filter((t) => t.owner === owner); }
  private liveMine(owner: Owner): Turret[] { return this.turrets.filter((t) => t.owner === owner && t.state === 'live'); }
  private rOf(t: Turret): number { return radiusOf(t); }
  private shieldR(t: Turret): number { return SHIELD_R[t.tier] + (t.mecha ? 12 : 0); }
  /** Everything that makes a turret hit harder: grafts, an overclock, the Mecha under it. */
  private power(t: Turret): number { return graftDamageMult(t) * (t.tinker >= 3 ? OVERCLOCK_DMG : 1) * (t.mecha && t.arms ? MECHA_DMG : 1); }
  /** What its weapons' own ranges are multiplied by. */
  private reachMult(t: Turret): number {
    return (this.focus(t.owner, 'overwatch') ? WATCH_RANGE : 1) * (t.sheen === 'plain' ? 1 : ELITE_RANGE) * (t.mecha && t.arms ? MECHA_REACH : 1);
  }
  private focus(owner: Owner, name: 'percussive' | 'derby' | 'overwatch'): boolean { return this.api.hasFocus(owner, `steel-${name}`); }
  private wrenchDmg(owner: Owner): number {
    return this.focus(owner, 'percussive') ? PERC_DMG : this.focus(owner, 'derby') ? DERBY_WRENCH_DMG : WRENCH_DMG;
  }
  private launchSpeed(owner: Owner, tier: Tier): number {
    return LAUNCH_SPEED * (1.15 - 0.15 * tier) * (this.focus(owner, 'percussive') ? PERC_LAUNCH : 1);
  }
  private wrangleMs(owner: Owner): number { return this.focus(owner, 'overwatch') ? WATCH_MS : WRANGLE_MS; }
  /** Multiplier on the time between a turret's shots. */
  private pace(t: Turret, wrangled: boolean): number {
    if (this.now < t.tunedUntil) return PERC_RATE;
    if (this.focus(t.owner, 'derby')) return DERBY_RATE;
    return wrangled && this.focus(t.owner, 'overwatch') ? WATCH_RATE : 1;
  }
  /** How far its longest weapon reaches. */
  private range(t: Turret): number { return reachOf({ tier: t.tier, arms: t.arms, mecha: false }) * this.reachMult(t); }
  private speedOf(t: Turret): number { return Math.hypot(t.vx, t.vy); }

  wrangling(owner: Owner): boolean { return this.now < this.side(owner).wrangleUntil; }

  private makeTurret(owner: Owner, id: number, x: number, y: number, tier: Tier, sheen: Sheen, state: Turret['state'], readyAt: number, arms = GUN, mecha = false): Turret {
    const hp = hpOf({ tier, arms, mecha });
    const shield = this.mastered(owner) ? SHIELD_HP[tier] * (mecha ? 1.5 : 1) : 0;
    return {
      id, owner, tier, arms, mecha, sheen, x, y, vx: 0, vy: 0,
      hp: state === 'build' ? Math.round(hp * 0.6) : hp, maxHp: hp,
      state, readyAt, buildMs: Math.max(1, readyAt - this.now), born: this.now, dropAt: this.now,
      aim: owner === 'player' ? -Math.PI / 2 : Math.PI / 2,
      nextShot: readyAt + 300, burstLeft: 0, burstNext: 0, barrel: 0,
      nextSalvo: readyAt + 500, salvoLeft: 0, salvoNext: 0, salvoX: 0, salvoY: 0,
      booster: null, ramRearm: new Map(),
      seed: Math.random() * 10, legT: 0, flashAt: 0, hitAt: 0, dirty: false, bounces: 0, tunedUntil: 0,
      tinker: 0, shield, shieldMax: shield, shieldHitAt: 0, mounted: false,
      windUntil: 0, chargeUntil: 0, nextCharge: readyAt + 400, flameUntil: 0, nextFlame: 0,
    };
  }

  private allocId(owner: Owner): number { return this.side(owner).nextId++; }

  /** Over the cap: the oldest ordinary turret of the lowest tier goes. Never the Mecha or the one on your back. */
  private enforceCap(owner: Owner): void {
    const mine = this.mine(owner).filter((t) => !t.mecha && !t.mounted);
    if (mine.length <= MAX_TURRETS) return;
    const pool = mine.filter((t) => t.sheen === 'plain');
    const victim = (pool.length ? pool : mine).reduce((a, b) => ((a.tier - b.tier || a.born - b.born) <= 0 ? a : b));
    this.destroyTurret(victim, false);
  }

  private destroyTurret(t: Turret, relay = true): void {
    const i = this.turrets.indexOf(t);
    if (i < 0) return;
    this.turrets.splice(i, 1);
    this.wrecks.push({ x: t.x, y: t.y, tier: t.tier, sheen: t.sheen, born: this.now, seed: t.seed });
    this.booms.push({ x: t.x, y: t.y, r: this.rOf(t) * 2.2, born: this.now, ms: 420, big: t.tier >= 3 || t.mecha });
    this.sfx(t.owner, 'explosion-small', t.x, 1.1, 0.45);
    if (relay && this.simulates(t.owner)) this.relay(t.owner, `stl-dx:${t.id}`);
  }

  /** Turret health is decided by the owner's sim only. Its shield takes everything until it shatters. */
  private damageTurret(t: Turret, dmg: number): void {
    if (t.shield > 0 && t.state === 'live') {
      t.shieldHitAt = this.now;
      if (!this.simulates(t.owner) || dmg <= 0) return;
      t.shield -= dmg;
      t.dirty = true;
      if (t.shield <= 0) this.shatter(t);
      return;
    }
    if (!this.simulates(t.owner) || dmg <= 0) return;
    t.hp -= dmg;
    t.hitAt = this.now;
    t.dirty = true;
    if (t.hp <= 0) this.destroyTurret(t);
  }

  private shatter(t: Turret): void {
    t.shield = 0;
    this.shatters.push({ x: t.x, y: t.y, r: this.shieldR(t), born: this.now });
    this.sfx(t.owner, 'ice-shatter', t.x, 0.9, 0.5);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the wrench arc. Bodies take damage and a shove; turrets are launched along the swing. */
  doWrench(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).swings.push({ ang, born: this.now });
    this.avatar(owner)?.play('sweep', ang);
    const av = this.avatar(owner);
    if (av instanceof SteelAvatar) av.swing = 1;
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.45);
    const inArc = (x: number, y: number, extra: number): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d > WRENCH_REACH + extra) return false;
      if (d < extra + 6) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= WRENCH_HALF;
    };
    let clang = false;
    for (const e of this.targetsOf(owner)) {
      if (!inArc(e.x, e.y, this.bodyR(e))) continue;
      this.hurt(owner, e, this.wrenchDmg(owner), e.x, e.y);
      this.push(owner, e, Math.atan2(e.y - f.y, e.x - f.x), WRENCH_PUSH_PX, WRENCH_PUSH_MS);
      this.sfx(owner, 'hit-heavy', e.x, 0.8, 0.5);
    }
    for (const t of this.turrets) {
      if (t.state === 'crate' || t.mounted || !inArc(t.x, t.y, this.rOf(t))) continue;
      if (t.state === 'build') continue;
      const sp = this.launchSpeed(owner, t.tier) * (t.tinker >= 3 ? OVERCLOCK_LAUNCH : 1) * (t.mecha ? 0.6 : 1);
      t.vx = Math.cos(ang) * sp;
      t.vy = Math.sin(ang) * sp;
      // A boostered turret has its booster knocked round to thrust along the swing too.
      if (t.booster) {
        t.booster.ang = ang;
        t.booster.spin = 0;
      }
      t.flashAt = this.now;
      t.dirty = true;
      t.ramRearm.clear();
      if (t.owner !== owner) this.damageTurret(t, this.wrenchDmg(owner));
      else if (this.focus(owner, 'percussive')) {
        t.tunedUntil = this.now + PERC_MS;
        t.hp = Math.min(t.maxHp, t.hp + PERC_REPAIR);
      }
      clang = true;
    }
    if (clang) this.sfx(owner, 'clang', f.x, 1, 0.6);
  }

  /** E: a scaffold near the cursor; a single turret two seconds later. */
  doConstruct(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    let dx = tx - f.x;
    let dy = ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > BUILD_REACH) { dx *= BUILD_REACH / d; dy *= BUILD_REACH / d; }
    const p = this.clamp(f.x + dx, f.y + dy, TIERS[1].r + 4);
    const t = this.makeTurret(owner, this.allocId(owner), p.x, p.y, 1, 'plain', 'build', this.now + BUILD_MS);
    this.turrets.push(t);
    this.side(owner).buildId = t.id;
    this.side(owner).buildAt = this.now;
    this.enforceCap(owner);
    this.avatar(owner)?.play('slam', Math.atan2(dy, dx));
    this.sfx(owner, 'gear-turn', p.x, 1, 0.5);
    this.sfx(owner, 'hammer-forge', p.x, 1.1, 0.35);
  }

  /** E held (upgrade): the scaffold just put down grows into a Punisher's, which takes longer. */
  developPunisher(owner: Owner, id: number, told = false): boolean {
    const t = this.byId(owner, id);
    if (!t || t.state !== 'build' || t.arms !== GUN || (!told && !this.up(owner, 'e'))) return false;
    t.arms = ROCKET;
    t.maxHp = hpOf(t);
    t.hp = Math.min(t.hp, t.maxHp);
    t.buildMs = PUNISHER_BUILD_MS;
    t.readyAt = t.born + PUNISHER_BUILD_MS;
    t.nextSalvo = t.readyAt + 500;
    t.flashAt = this.now;
    this.sfx(owner, 'gear-turn', t.x, 0.7, 0.5);
    this.relay(owner, `stl-pn:${id}`);
    return true;
  }

  /** The turret right-click would tinker with: the one nearest the cursor that is within arm's reach. */
  private tinkerTarget(owner: Owner, tx: number, ty: number): Turret | null {
    const f = this.fighter(owner);
    let best: Turret | null = null, bd = Infinity;
    for (const t of this.liveMine(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > TINKER_REACH + this.rOf(t)) continue;
      const d = Math.hypot(t.x - tx, t.y - ty);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** Right-click (upgrade): a second's work on a turret. `tickTinker` finishes it. */
  startTinker(owner: Owner, tx: number, ty: number): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.up(owner, 'click') || s.tinkId || this.wrangling(owner) || !this.alive(f) || this.stunned(f)) return false;
    const t = this.tinkerTarget(owner, tx, ty);
    if (!t) return false;
    s.tinkId = t.id;
    s.tinkAt = this.now;
    this.sfx(owner, 'gear-turn', t.x, 1.4, 0.45);
    this.relay(owner, `stl-tw:${t.id}`);
    return true;
  }

  private tickTinker(owner: Owner): void {
    const s = this.side(owner);
    if (!s.tinkId) return;
    const f = this.fighter(owner), t = this.byId(owner, s.tinkId);
    if (!t || t.state !== 'live' || !this.alive(f)) { s.tinkId = 0; return; }
    if (!this.simulates(owner)) { if (this.now - s.tinkAt > TINKER_MS + 400) s.tinkId = 0; return; }
    if (this.stunned(f) || Math.hypot(t.x - f.x, t.y - f.y) > TINKER_REACH + this.rOf(t) + 24) { s.tinkId = 0; this.relay(owner, 'stl-tw:0'); return; }
    if (this.now - s.tinkAt < TINKER_MS) return;
    s.tinkId = 0;
    this.finishTinker(t);
    this.relay(owner, `stl-tk:${t.id}`);
  }

  /** Patched, then reinforced, then overclocked. After that it is only touched up. The shield gets half of itself back each time. */
  private finishTinker(t: Turret): void {
    if (t.tinker === 1) {
      const extra = Math.round(t.maxHp * (TINKER_HP - 1));
      t.maxHp += extra;
      t.hp += extra;
    } else if (t.tinker !== 2) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * (t.tinker ? TINKER_TOUCH_UP : TINKER_HEAL));
    t.tinker = Math.min(3, t.tinker + 1);
    t.shield = Math.min(t.shieldMax, Math.max(0, t.shield) + t.shieldMax * 0.5);
    t.flashAt = this.now;
    t.dirty = true;
    this.merges.push({ x: t.x, y: t.y, r: this.rOf(t) * 1.3, born: this.now, sheen: t.sheen });
    this.sfx(t.owner, 'clang', t.x, 0.9 + t.tinker * 0.2, 0.55);
  }

  /** F (upgrade): the nearest turret climbs onto the caster's back. Whatever was there is left where that one stood. */
  mountNearest(owner: Owner, id = 0): boolean {
    const f = this.fighter(owner);
    const free = this.liveMine(owner).filter((t) => !t.mounted && (id ? t.id === id : Math.hypot(t.x - f.x, t.y - f.y) <= MOUNT_REACH + this.rOf(t)));
    if (!free.length) return false;
    const t = free.reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) <= Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
    const old = this.turrets.find((q) => q.owner === owner && q.mounted);
    if (old) { old.mounted = false; old.x = t.x; old.y = t.y; old.dirty = true; }
    t.mounted = true;
    t.vx = t.vy = 0;
    t.booster = null;
    t.chargeUntil = t.windUntil = 0;
    t.flashAt = this.now;
    this.sfx(owner, 'clang', f.x, 0.8, 0.5);
    this.relay(owner, `stl-mt:${t.id}`);
    return true;
  }

  /** C (mastery): a Destroyer unfolds near the cursor. */
  doDestroyer(owner: Owner, tx: number, ty: number, told = 0): boolean {
    const f = this.fighter(owner), s = this.side(owner), now = this.now;
    if (!told && (!this.hasDestroyer(owner) || now < s.destroyerAt || !this.alive(f) || this.stunned(f) || Date.now() < Math.max(f.disarmedUntil, f.silencedUntil))) return false;
    s.destroyerAt = now + DESTROYER_CD_MS * f.cooldownMult;
    const d = Math.max(1, Math.hypot(tx - f.x, ty - f.y)), k = told ? 1 : Math.min(1, DESTROYER_REACH / d);
    const p = this.clamp(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k, TIERS[1].r + 4);
    const id = told || this.allocId(owner);
    s.nextId = Math.max(s.nextId, id + 1);
    this.turrets.push(this.makeTurret(owner, id, p.x, p.y, 1, 'plain', 'build', now + DESTROYER_BUILD_MS, RAM));
    this.enforceCap(owner);
    this.avatar(owner)?.play('slam', Math.atan2(ty - f.y, tx - f.x));
    this.sfx(owner, 'hammer-forge', p.x, 0.7, 0.6);
    this.sfx(owner, 'engine', p.x, 1.5, 0.4);
    this.relay(owner, `stl-ds:${id}:${Math.round(p.x)}:${Math.round(p.y)}`);
    return true;
  }

  /** The turret a Strap-on cast at (tx, ty) would take: the live one nearest the cursor, within reach of the caster. */
  strapTarget(owner: Owner, tx: number, ty: number): Turret | null {
    const f = this.fighter(owner);
    let best: Turret | null = null;
    let bd = Infinity;
    for (const t of this.liveMine(owner)) {
      if (t.mounted || Math.hypot(t.x - f.x, t.y - f.y) > STRAP_REACH + this.rOf(t)) continue;
      const d = Math.hypot(t.x - tx, t.y - ty);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** R: a booster on a nearby turret, thrusting toward the cursor. */
  doStrapOn(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const t = this.strapTarget(owner, tx, ty);
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    if (!t) return;
    // Thrust from the turret toward the cursor (from the caster, if the cursor is on the turret).
    const ang = Math.hypot(tx - t.x, ty - t.y) > 24 ? Math.atan2(ty - t.y, tx - t.x) : Math.atan2(ty - f.y, tx - f.x);
    const derby = this.focus(owner, 'derby');
    for (const u of derby ? this.liveMine(owner) : [t]) {
      if (u.mounted || Math.hypot(u.x - f.x, u.y - f.y) > STRAP_REACH + this.rOf(u)) continue;
      u.booster = { ang: u === t ? ang : Math.atan2(ty - u.y, tx - u.x), spin: 0, until: this.now + (derby ? DERBY_BOOST_MS : BOOST_MS), bash: this.up(owner, 'r') };
      u.flashAt = this.now;
      u.dirty = true;
    }
    this.sfx(owner, 'mortar-launch', t.x, 1.2, 0.5);
  }

  /** F: the joystick comes out for 8 seconds. */
  doWrangle(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.wrangleUntil = this.now + this.wrangleMs(owner);
    s.wrangleHold = false;
    s.wx = f.x;
    s.wy = f.y;
    s.tinkId = 0;
    if (this.simulates(owner) && this.up(owner, 'f')) this.mountNearest(owner);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'digital-beep', f.x, 0.9, 0.5);
  }

  /** Q: the plane's pass and six crates. The crates are turrets in their 'crate' state. */
  doBehemoth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const b = this.api.bounds;
    s.planeBorn = this.now;
    s.planeDir = tx >= f.x ? 1 : -1;
    s.planeY = f.y;
    s.planeAng = 0;
    const span = b.width + 1400;
    // Crates leave the plane as its belly passes their x.
    for (let i = 0; i < CRATES; i++) {
      const u = (i + 0.5) / CRATES;
      const jx = (((i * 37 + 11) % 17) / 17 - 0.5) * 50;
      const jy = (((i * 53 + 7) % 13) / 13 - 0.5) * 2 * CRATE_SPREAD_Y;
      const p = this.clamp(f.x + (u - 0.5) * 2 * CRATE_SPREAD_X * s.planeDir + jx, f.y + jy, TIERS[1].r + 6);
      const startX = s.planeDir > 0 ? b.left - 700 : b.right + 700;
      const over = Phaser.Math.Clamp(Math.abs(p.x - startX) / span, 0, 1);
      const dropAt = this.now + over * PLANE_MS;
      const t = this.makeTurret(owner, this.allocId(owner), p.x, p.y, 1, 'elite', 'crate', dropAt + CRATE_FALL_MS + CRATE_OPEN_MS);
      t.dropAt = dropAt;
      this.turrets.push(t);
    }
    if (this.up(owner, 'q')) {
      // The Prototype goes out last, on two parachutes, in the middle of the drop.
      const p = this.clamp(f.x, f.y - 70, 34);
      const dropAt = this.now + PLANE_MS * 0.62;
      const t = this.makeTurret(owner, this.allocId(owner), p.x, p.y, 1, 'elite', 'crate', dropAt + MECHA_FALL_MS + CRATE_OPEN_MS, 0, true);
      t.dropAt = dropAt;
      this.turrets.push(t);
    }
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'engine', f.x, 0.6, 0.9);
    this.api.scene.cameras.main.shake(PLANE_MS * 0.6, 0.0025);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.turrets = [];
    this.bullets = [];
    this.rockets = [];
    this.mortars = [];
    this.burning.clear();
    this.shatters = [];
    for (const f of this.covered) f.steelCover = null;
    this.covered.clear();
    this.booms = [];
    this.merges = [];
    this.wrecks = [];
    this.pushes = [];
    this.syncAt = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(8.8);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SteelAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSteel('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSteel('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSteel('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSteel('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isSteel('player') || this.isSteel('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.turrets.length || this.bullets.length || this.rockets.length || this.booms.length
      || this.mortars.length || this.burning.size || this.shatters.length || this.covered.size
      || this.merges.length || this.wrecks.length || this.pushes.length
      || BOTH.some((o) => this.side(o).planeBorn || this.side(o).swings.length));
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
      s.swings = s.swings.filter((w) => now - w.born < WRENCH_FX_MS);
      if (s.planeBorn && now - s.planeBorn > PLANE_MS) s.planeBorn = 0;
      if (!this.wrangling(owner)) s.wrangleHold = false;
      // The bot's crosshair sits on its target.
      if (owner === 'npc' && this.simulates('npc') && this.wrangling('npc')) {
        const tg = this.nearestTarget('npc', this.api.npc.x, this.api.npc.y, Infinity);
        s.wrangleHold = !!tg;
        if (tg) { s.wx = tg.x; s.wy = tg.y; }
      }
      this.tickTinker(owner);
    }

    this.tickTurrets(dt);
    this.tickMerges();
    this.tickSoak();
    this.tickBullets(dt);
    this.tickRockets();
    this.tickMortars();
    this.tickBurns();
    this.tickCover();
    this.tickPushes();
    this.tickSync();

    this.booms = this.booms.filter((b) => now - b.born < b.ms);
    this.merges = this.merges.filter((m) => now - m.born < 420);
    this.shatters = this.shatters.filter((m) => now - m.born < 450);
    this.wrecks = this.wrecks.filter((w) => now - w.born < 2600);
    this.draw();
    this.updateAvatars(delta);
  }

  private nearestTarget(owner: Owner, x: number, y: number, within: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y) - this.bodyR(f);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private tickTurrets(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const t of [...this.turrets]) {
      if (!this.turrets.includes(t)) continue;
      const r = this.rOf(t);
      if (t.state !== 'live') {
        if (now >= t.readyAt) {
          if (t.state === 'crate') this.sfx(t.owner, 'gear-turn', t.x, 1.3, 0.4);
          t.state = 'live';
          t.flashAt = now;
          t.dirty = true;
          if (t.sheen !== 'plain') this.enforceCap(t.owner);
        }
        continue;
      }

      // ── On its owner's back ──
      if (t.mounted) {
        const f = this.fighter(t.owner);
        if (!this.alive(f)) { t.mounted = false; t.dirty = true; }
        else {
          t.x = f.x;
          t.y = f.y - 20 - r * 0.8;
          t.vx = t.vy = 0;
          this.tickGun(t, dt);
          continue;
        }
      }

      // ── Motion ──
      if (t.mecha) this.walk(t, dt);
      if (t.arms & RAM) this.tickCharge(t);
      if (t.booster && now >= t.booster.until) t.booster = null;
      if (t.booster) {
        const bo = t.booster;
        t.vx += Math.cos(bo.ang) * BOOST_ACCEL * dt;
        t.vy += Math.sin(bo.ang) * BOOST_ACCEL * dt;
        const k = Math.exp(-BOOST_DRAG * dt);
        t.vx *= k;
        t.vy *= k;
        const tg = bo.bash ? this.nearestTarget(t.owner, t.x, t.y, Infinity) : null;
        if (tg) bo.ang = Phaser.Math.Angle.RotateTo(bo.ang, Math.atan2(tg.y - t.y, tg.x - t.x), BASH_TURN * dt);
        else bo.ang += bo.spin * dt;
        bo.spin *= Math.exp(-SPIN_DECAY * dt);
      } else {
        const k = Math.exp(-SLIDE_FRICTION * dt);
        t.vx *= k;
        t.vy *= k;
        if (Math.hypot(t.vx, t.vy) < 6) { t.vx = 0; t.vy = 0; }
      }
      const moving = t.vx !== 0 || t.vy !== 0;
      if (moving) {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.legT += this.speedOf(t) * dt * 0.06;
        t.dirty = true;
      }
      this.wallBounce(t, b, dt);

      // ── Ramming ──
      const charging = now < t.chargeUntil, bash = !!t.booster?.bash;
      if (this.speedOf(t) > (charging || bash ? BASH_SPEED : RAM_SPEED)) {
        for (const e of this.targetsOf(t.owner)) {
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          if (d > r + this.bodyR(e)) continue;
          if (now < (t.ramRearm.get(e) ?? 0)) continue;
          t.ramRearm.set(e, now + RAM_REARM_MS);
          const a = Math.atan2(e.y - t.y, e.x - t.x);
          const plain = (this.focus(t.owner, 'derby') ? DERBY_RAM_DMG : RAM_DMG) + (bash ? BASH_EXTRA : 0);
          const hit = charging ? Math.max(plain, RAM_HIT[t.tier] * (t.arms === RAM ? 1 : MIXED_HIT)) : plain;
          this.hurt(t.owner, e, hit * this.power(t), e.x, e.y);
          this.stat(t.owner, 'ramHits');
          this.push(t.owner, e, a, bash || charging ? BASH_PUSH_PX : RAM_PUSH_PX, WRENCH_PUSH_MS);
          t.chargeUntil = 0;
          // The turret glances off.
          const vn = t.vx * Math.cos(a) + t.vy * Math.sin(a);
          if (vn > 0) { t.vx -= 1.4 * vn * Math.cos(a); t.vy -= 1.4 * vn * Math.sin(a); }
          if (t.booster) t.booster.spin += (t.bounces++ % 2 ? 1 : -1) * WALL_SPIN;
          t.flashAt = now;
          this.sfx(t.owner, 'clang', e.x, 0.8, 0.55);
        }
      }

      // ── Guns ──
      this.tickGun(t, dt);
    }
  }

  /** The Mecha: slow steps toward the nearest enemy, until its weapon is in range. */
  private walk(t: Turret, dt: number): void {
    if (t.booster || this.speedOf(t) > 60) return;
    const tg = this.nearestTarget(t.owner, t.x, t.y, Infinity);
    if (!tg) return;
    const d = Math.hypot(tg.x - t.x, tg.y - t.y);
    if (d <= standoffOf(t)) return;
    t.x += (tg.x - t.x) / d * MECHA_SPEED * dt;
    t.y += (tg.y - t.y) / d * MECHA_SPEED * dt;
    t.legT += dt * 1.3;
    t.dirty = true;
  }

  /** A Destroyer rears back when an enemy is near, then charges. */
  private tickCharge(t: Turret): void {
    const now = this.now;
    const tg = this.nearestTarget(t.owner, t.x, t.y, CHARGE_RANGE * this.reachMult(t));
    if (t.windUntil) {
      if (now < t.windUntil) return;
      t.windUntil = 0;
      if (!tg) return;
      const a = Math.atan2(tg.y - t.y, tg.x - t.x), sp = CHARGE_SPEED * (t.mecha ? 0.85 : 1);
      t.vx = Math.cos(a) * sp;
      t.vy = Math.sin(a) * sp;
      t.aim = a;
      t.chargeUntil = now + CHARGE_MS;
      t.nextCharge = now + (t.arms === RAM ? CHARGE_EVERY : MIXED_CHARGE_EVERY) * this.pace(t, false);
      t.ramRearm.clear();
      t.dirty = true;
      this.sfx(t.owner, 'engine', t.x, 1.8, 0.45);
      return;
    }
    if (!tg || t.booster || now < t.nextCharge || this.speedOf(t) > 60) return;
    // Already close enough for the weapon it was given: no need.
    if (t.arms !== RAM && Math.hypot(tg.x - t.x, tg.y - t.y) - this.bodyR(tg) < this.range(t) * 0.7) return;
    t.windUntil = now + CHARGE_WIND_MS;
  }

  /**
   * Walls: reflect with restitution and pick up spin from the hit, so a booster's thrust changes
   * direction as it bounces. A booster still thrusting into a wall it is touching is turned away
   * from it every frame — corners cannot hold it.
   */
  private wallBounce(t: Turret, b: Phaser.Geom.Rectangle, dt: number): void {
    const r = this.rOf(t);
    const hitNormals: { nx: number; ny: number }[] = [];
    if (t.x < b.left + r) { t.x = b.left + r; hitNormals.push({ nx: 1, ny: 0 }); }
    if (t.x > b.right - r) { t.x = b.right - r; hitNormals.push({ nx: -1, ny: 0 }); }
    if (t.y < b.top + r) { t.y = b.top + r; hitNormals.push({ nx: 0, ny: 1 }); }
    if (t.y > b.bottom - r) { t.y = b.bottom - r; hitNormals.push({ nx: 0, ny: -1 }); }
    for (const n of hitNormals) {
      const vn = t.vx * n.nx + t.vy * n.ny;
      if (vn < 0) {
        t.vx -= (1 + WALL_RESTITUTION) * vn * n.nx;
        t.vy -= (1 + WALL_RESTITUTION) * vn * n.ny;
        if (t.booster) {
          // Which way it spins: the side of the normal the thrust points to (head-on alternates).
          const cross = Math.cos(t.booster.ang) * n.ny - Math.sin(t.booster.ang) * n.nx;
          const sign = Math.abs(cross) > 0.08 ? Math.sign(cross) : (t.bounces % 2 ? 1 : -1);
          t.booster.spin += sign * WALL_SPIN * (0.6 + Math.min(1.4, -vn / 260));
        }
        t.bounces++;
        if (-vn > 120) this.sfx(t.owner, 'clang', t.x, 1.2, Math.min(0.5, -vn / 900));
      }
      if (t.booster) {
        const into = -(Math.cos(t.booster.ang) * n.nx + Math.sin(t.booster.ang) * n.ny);
        if (into > 0.05) {
          const cross = Math.cos(t.booster.ang) * n.ny - Math.sin(t.booster.ang) * n.nx;
          const sign = Math.abs(cross) > 0.02 ? Math.sign(cross) : (t.bounces % 2 ? 1 : -1);
          t.booster.ang += sign * PIN_TORQUE * into * dt;
        }
      }
    }
  }

  private tickGun(t: Turret, dt: number): void {
    const now = this.now;
    const s = this.side(t.owner);
    let aimX: number | null = null;
    let aimY = 0;
    let held = false;
    let dist = 0;
    if (this.wrangling(t.owner) && s.wrangleHold && Math.hypot(s.wx - t.x, s.wy - t.y) < WRANGLE_RANGE) {
      aimX = s.wx; aimY = s.wy;
      held = true;
    } else {
      const tg = this.nearestTarget(t.owner, t.x, t.y, this.range(t));
      if (tg) { aimX = tg.x; aimY = tg.y; dist = Math.hypot(tg.x - t.x, tg.y - t.y) - this.bodyR(tg); }
    }
    const pace = this.pace(t, held), st = TIERS[t.tier], mult = this.reachMult(t);
    /** Can it fire a weapon of this range now? The joystick asks no questions. */
    const within = (range: number): boolean => held || dist < range * mult;
    if (aimX !== null) {
      const want = Math.atan2(aimY - t.y, aimX - t.x);
      const diff = Phaser.Math.Angle.Wrap(want - t.aim);
      const step = GUN_TURN * dt;
      t.aim += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      if (Math.abs(diff) < 0.35) {
        const gun = now >= t.nextShot && t.burstLeft === 0;
        if (!t.arms) {
          if (gun) { t.nextShot = now + CANNON.every * pace; this.fireCannon(t, held); }
        } else if (t.arms & RAM) {
          const sg = SHOTGUN[t.tier];
          if (t.arms & GUN && gun && within(sg.range)) { t.nextShot = now + sg.every * pace; this.fireShotgun(t, held); }
          if (t.arms & ROCKET && within(FLAMER[t.tier].range)) this.breathe(t, pace, held);
        } else {
          if (t.arms & GUN && gun && within(st.range)) {
            t.nextShot = now + st.every * pace;
            t.burstLeft = st.burst;
            t.burstNext = now;
          }
          if (t.arms & ROCKET && now >= t.nextSalvo && !t.salvoLeft && within(PUNISHER[t.tier].range)) this.orderSalvo(t, aimX, aimY, pace, held);
        }
      }
    }
    while (t.burstLeft > 0 && now >= t.burstNext) {
      t.burstLeft--;
      t.burstNext += st.gap * pace;
      this.fireRound(t, st, held);
      if (st.gap === 0) break;
    }
    if (t.salvoLeft > 0 && now >= t.salvoNext) {
      t.salvoLeft--;
      t.salvoNext = now + ROCKET_GAP;
      this.fireRocket(t, t.salvoLeft, held);
    }
  }

  private orderSalvo(t: Turret, x: number, y: number, pace: number, held: boolean): void {
    const p = PUNISHER[t.tier], now = this.now;
    t.nextSalvo = now + p.every * pace;
    t.salvoLeft = p.count;
    t.salvoNext = now;
    t.salvoX = x;
    t.salvoY = y;
    for (let i = 0; i < p.mortars; i++) {
      // One on the spot, the rest round it.
      const a = t.seed + i * 2.4, d = i ? 62 : 0, q = this.clamp(x + Math.cos(a) * d, y + Math.sin(a) * d, 10);
      this.mortars.push({ owner: t.owner, sheen: t.sheen, x: q.x, y: q.y, born: now, at: now + MORTAR_MS + i * MORTAR_GAP, dmg: MORTAR_DMG * this.power(t) });
    }
    if (p.mortars) this.sfx(t.owner, 'mortar-launch', t.x, 0.8, 0.45);
    if (held) t.flashAt = now;
  }

  private shoot(t: Turret, ang: number, off: number, dmg: number, speed: number, reach: number, kind: 'shell' | 'round', ordered: boolean): void {
    const muzzle = this.rOf(t) + 8;
    this.bullets.push({
      owner: t.owner, sheen: t.sheen,
      x: t.x + Math.cos(t.aim) * muzzle - Math.sin(t.aim) * off, y: t.y + Math.sin(t.aim) * muzzle + Math.cos(t.aim) * off,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg: dmg * this.power(t), until: this.now + (reach / speed) * 1000, kind, ordered,
    });
    t.flashAt = this.now;
  }

  private fireRound(t: Turret, st: TierStats, held: boolean): void {
    // Doubles and the twin miniguns alternate sides.
    const twin = t.tier === 2 || t.tier === 4;
    const side = twin ? (t.barrel++ % 2 ? 1 : -1) : 0;
    const ang = t.aim + (Math.random() - 0.5) * 2 * st.spread;
    const reach = held ? WRANGLE_RANGE : st.range * this.reachMult(t) * 1.25;
    this.shoot(t, ang, (t.tier === 4 ? 11 : 6) * side, st.dmg, st.speed, reach, st.kind, held);
    if (st.kind === 'shell') this.sfx(t.owner, 'musket', t.x, t.tier === 2 ? 1.25 : 1, 0.32);
    else if (t.burstLeft % 3 === 0) this.sfx(t.owner, 'musket', t.x, 1.7, 0.2);
  }

  /** The Mecha's own arms, left and right. */
  private fireCannon(t: Turret, held: boolean): void {
    this.shoot(t, t.aim, t.barrel++ % 2 ? 15 : -15, CANNON.dmg, CANNON.speed, held ? WRANGLE_RANGE : CANNON.range * this.reachMult(t) * 1.25, 'shell', held);
    this.sfx(t.owner, 'musket', t.x, 0.7, 0.45);
  }

  /** Destroyer + guns. The joystick aims it, but it reaches no further. */
  private fireShotgun(t: Turret, held: boolean): void {
    const sg = SHOTGUN[t.tier];
    for (let i = 0; i < sg.pellets; i++) {
      const k = sg.pellets > 1 ? i / (sg.pellets - 1) - 0.5 : 0;
      this.shoot(t, t.aim + k * 2 * SHOTGUN_SPREAD + (Math.random() - 0.5) * 0.06, k * 10, sg.dmg, SHOTGUN_SPEED * (0.9 + Math.random() * 0.2), sg.range * this.reachMult(t) * 1.3, 'round', held);
    }
    // It kicks.
    if (!t.mounted) { t.vx -= Math.cos(t.aim) * 40; t.vy -= Math.sin(t.aim) * 40; }
    this.sfx(t.owner, 'explosion-small', t.x, 1.6, 0.4);
  }

  /** Destroyer + rockets: a cone of fire, and whoever it touches keeps burning. */
  private breathe(t: Turret, pace: number, held: boolean): void {
    const now = this.now, fl = FLAMER[t.tier], reach = fl.range * this.reachMult(t);
    if (now >= t.flameUntil) this.sfx(t.owner, 'fireball', t.x, 1, 0.45);
    t.flameUntil = now + 220;
    if (now < t.nextFlame) return;
    t.nextFlame = now + FLAME_TICK * pace;
    const inCone = (x: number, y: number, r: number): boolean => {
      const d = Math.hypot(x - t.x, y - t.y);
      return d - r < reach + this.rOf(t) && (d < r + this.rOf(t) || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - t.y, x - t.x) - t.aim)) < FLAME_HALF + r / Math.max(d, 1) * 0.5);
    };
    for (const e of this.targetsOf(t.owner)) {
      if (!inCone(e.x, e.y, this.bodyR(e))) continue;
      this.hurt(t.owner, e, fl.dmg * this.power(t), t.x, t.y);
      this.gunHit(t.owner, held);
      const b = this.burning.get(e);
      this.burning.set(e, { owner: t.owner, until: now + FLAME_BURN_MS * e.statusDurMult, next: b && now < b.until ? b.next : now + FLAME_BURN_EVERY });
    }
    if (!this.api.isInvasion) for (const q of [...this.turrets]) if (q.owner !== t.owner && q.state !== 'crate' && inCone(q.x, q.y, this.rOf(q))) this.damageTurret(q, fl.dmg * this.power(t));
  }

  private tickBurns(): void {
    const now = this.now;
    for (const [f, b] of this.burning) {
      if (!this.alive(f) || now >= b.until) { this.burning.delete(f); continue; }
      if (now < b.next) continue;
      b.next += FLAME_BURN_EVERY;
      this.hurt(b.owner, f, FLAME_BURN, f.x, f.y, true);
    }
  }

  private gunHit(owner: Owner, ordered: boolean): void {
    this.stat(owner, 'gunHits');
    if (ordered) this.stat(owner, 'wrangleHits');
  }

  private fireRocket(t: Turret, slot: number, held: boolean): void {
    // Out of its own tube and straight ahead, side by side with the others.
    const ang = Math.atan2(t.salvoY - t.y, t.salvoX - t.x), cos = Math.cos(ang), sin = Math.sin(ang);
    const r = TIERS[t.tier].r, mixed = !!(t.arms & GUN), size = mixed ? 0.56 + r * 0.006 : 0.78 + r * 0.014;
    const side = (slot - (PUNISHER[t.tier].count - 1) / 2) * 7.2 * size;
    const nose = (mixed ? -r * 0.42 : 2) + 13 * size, oy = mixed ? -3 : 0;
    const sx = t.x + cos * nose - sin * side, sy = t.y + sin * nose + cos * side + oy;
    const d = Math.max(12, Math.hypot(t.salvoX - t.x, t.salvoY - t.y) - nose);
    const tx = sx + cos * d, ty = sy + sin * d;
    this.rockets.push({ owner: t.owner, sheen: t.sheen, x: sx, y: sy, sx, sy, tx, ty, born: this.now, ms: d / ROCKET_SPEED * 1000, dmg: PUNISHER[t.tier].dmg * this.power(t), ordered: held });
    t.flashAt = this.now;
    this.sfx(t.owner, 'mortar-launch', sx, 1.4, 0.35);
  }

  /** Live turrets that touch and fit together (`fuse`) merge — on the owner's sim, relayed to the other. */
  private tickMerges(): void {
    for (let i = 0; i < this.turrets.length; i++) {
      for (let j = i + 1; j < this.turrets.length; j++) {
        const a = this.turrets[i];
        const c = this.turrets[j];
        if (a.state !== 'live' || c.state !== 'live' || a.mounted || c.mounted) continue;
        const ra = this.rOf(a);
        const rc = this.rOf(c);
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d >= ra + rc) continue;
        if (a.owner === c.owner && fuse(a, c)) {
          if (!this.simulates(a.owner)) continue;
          const id = this.allocId(a.owner);
          this.merge(a, c, id);
          this.relay(a.owner, `stl-mg:${a.id}:${c.id}:${id}`);
          return;
        }
        // Anything else bumps.
        const nx = d > 0.01 ? (c.x - a.x) / d : 1;
        const ny = d > 0.01 ? (c.y - a.y) / d : 0;
        const overlap = ra + rc - d;
        const ma = a.tier + (a.mecha ? 4 : 0);
        const mc = c.tier + (c.mecha ? 4 : 0);
        a.x -= nx * overlap * (mc / (ma + mc));
        a.y -= ny * overlap * (mc / (ma + mc));
        c.x += nx * overlap * (ma / (ma + mc));
        c.y += ny * overlap * (ma / (ma + mc));
        const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = (1.6 * rel) / (ma + mc);
          a.vx += imp * mc * nx; a.vy += imp * mc * ny;
          c.vx -= imp * ma * nx; c.vy -= imp * ma * ny;
        }
      }
    }
  }

  private merge(a: Turret, c: Turret, id: number): void {
    const made: Build = fuse(a, c) ?? a;
    const tier = made.tier;
    const sheen: Sheen = a.sheen === 'elite' && c.sheen === 'elite' ? 'elite'
      : a.sheen === 'plain' && c.sheen === 'plain' ? 'plain'
      : (a.sheen === 'elite' || c.sheen === 'elite') && (a.sheen !== 'plain' && c.sheen !== 'plain') ? 'elite' : 'hybrid';
    const x = (a.x + c.x) / 2;
    const y = (a.y + c.y) / 2;
    const n = this.makeTurret(a.owner, id, x, y, tier, sheen, 'live', this.now, made.arms, made.mecha);
    n.vx = (a.vx + c.vx) / 2;
    n.vy = (a.vy + c.vy) / 2;
    n.aim = a.aim;
    n.nextShot = this.now + 400;
    const bo = [a.booster, c.booster].filter((q): q is Booster => !!q).sort((p, q) => q.until - p.until)[0];
    n.booster = bo ? { ...bo } : null;
    n.tunedUntil = Math.max(a.tunedUntil, c.tunedUntil);
    // The better of the two's tinkering.
    n.tinker = Math.max(a.tinker, c.tinker);
    if (n.tinker >= 2) n.hp = n.maxHp = Math.round(n.maxHp * TINKER_HP);
    n.flashAt = this.now;
    n.dirty = true;
    this.stat(a.owner, 'merges');
    // A grafted turret keeps its graft through a merge.
    for (let k = Math.max(graftStacks(a), graftStacks(c)); k > 0 && graftBoost(n); k--) {
      n.maxHp *= GRAFT_HP_MULT;
      n.hp *= GRAFT_HP_MULT;
    }
    this.turrets = this.turrets.filter((q) => q !== a && q !== c);
    this.turrets.push(n);
    this.merges.push({ x, y, r: this.rOf(n) * 2, born: this.now, sheen });
    this.sfx(a.owner, 'clang', x, 0.7, 0.6);
    this.sfx(a.owner, 'gear-turn', x, 0.8, 0.5);
  }

  /** Enemy shots that cross a turret or its shield are stopped by it (both sims); only the owner's sim counts the damage. */
  private tickSoak(): void {
    const group = this.api.projectiles;
    if (!group || !this.turrets.length) return;
    for (const obj of [...group.getChildren()]) this.blocksProjectile(obj as Projectile);
  }

  /** Also asked from the physics overlap, so a shield beats the hit on whoever stands behind it. */
  blocksProjectile(p: Projectile): boolean {
    if (!this.turrets.length || !p.active || p.isHeal) return false;
    const allied = this.api.isInvasion;
    if (allied && p.isFromPlayer) return false;
    const from: Owner = p.isFromPlayer ? 'player' : 'npc';
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const pr = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
    const ox = p.x - (body?.deltaX() ?? 0), oy = p.y - (body?.deltaY() ?? 0);
    for (const t of this.turrets) {
      if ((!allied && t.owner === from) || t.state === 'crate') continue;
      const now = Math.hypot(p.x - t.x, p.y - t.y);
      const bubble = t.state === 'live' && t.shield > 0 ? this.shieldR(t) : 0;
      // Coming in from outside. A shot fired inside the bubble has only the turret in its way.
      const met = bubble > 0 && Math.hypot(ox - t.x, oy - t.y) > bubble - 2
        && Phaser.Math.Distance.BetweenPoints(Phaser.Geom.Line.GetNearestPoint(new Phaser.Geom.Line(ox, oy, p.x + 0.01, p.y), new Phaser.Geom.Point(t.x, t.y)), t) < bubble + pr
        && now <= Math.hypot(ox - t.x, oy - t.y) + bubble;
      if (!met && (allied || t.mounted || now > this.rOf(t) + 4)) continue;
      this.damageTurret(t, p.damage);
      if (!met) t.hitAt = this.now;
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    return false;
  }

  /** The shield a fighter is standing inside, or null. */
  private shelterOf(owner: Owner, f: Fighter): Turret | null {
    return this.turrets.find((t) => t.owner === owner && t.state === 'live' && t.shield > 0 && Math.hypot(t.x - f.x, t.y - f.y) <= this.shieldR(t) - 6) ?? null;
  }

  /** Standing in a shield: hits that come from outside it land on the shield. */
  private tickCover(): void {
    for (const owner of BOTH) {
      if (owner === 'npc' && this.api.isInvasion) continue;
      const f = this.fighter(owner);
      const want = this.alive(f) && !!this.shelterOf(owner, f);
      if (want && !this.covered.has(f)) { f.steelCover = (n, o) => this.takes(owner, f, n, o); this.covered.add(f); }
      else if (!want && this.covered.delete(f)) f.steelCover = null;
    }
  }

  private takes(owner: Owner, f: Fighter, amount: number, opts?: DamageOpts): boolean {
    const t = this.shelterOf(owner, f), src = opts?.source as { x?: number; y?: number } | undefined;
    const x = opts?.sourceX ?? src?.x, y = opts?.sourceY ?? src?.y;
    if (!t || typeof x !== 'number' || typeof y !== 'number') return false;
    // A source on the victim's own spot is where it landed, not where it came from.
    const far = Math.hypot(x - f.x, y - f.y) > 4 || !src || typeof src.x !== 'number' ? { x, y } : { x: src.x, y: src.y ?? y };
    if (Math.hypot(far.x - t.x, far.y - t.y) <= this.shieldR(t)) return false;
    this.damageTurret(t, amount);
    // Online we only see their shield; the hit is theirs to count.
    if (owner === 'npc' && this.api.isOnline) this.relay('player', `stl-sh:${t.id}:${Math.ceil(amount)}`);
    return true;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    if (this.api.isInvasion) return;
    for (const t of [...this.turrets]) {
      if (t.owner === attacker || t.state === 'crate') continue;
      if (Math.hypot(t.x - x, t.y - y) > radius + (t.shield > 0 ? this.shieldR(t) : this.rOf(t))) continue;
      this.damageTurret(t, damage);
    }
  }

  private tickBullets(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    const keep: Bullet[] = [];
    for (const u of this.bullets) {
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      if (now >= u.until || u.x < b.left || u.x > b.right || u.y < b.top || u.y > b.bottom) continue;
      let hit = false;
      for (const e of this.targetsOf(u.owner)) {
        const r = this.bodyR(e) + (u.kind === 'shell' ? 5 : 3);
        if (Math.abs(e.x - u.x) > r || Math.abs(e.y - u.y) > r) continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) > r) continue;
        this.hurt(u.owner, e, u.dmg, u.x, u.y);
        this.gunHit(u.owner, u.ordered);
        this.booms.push({ x: u.x, y: u.y, r: u.kind === 'shell' ? 12 : 6, born: now, ms: 160, big: false });
        hit = true;
        break;
      }
      if (!hit) keep.push(u);
    }
    this.bullets = keep;
  }

  private tickRockets(): void {
    const now = this.now;
    const keep: Rocket[] = [];
    for (const r of this.rockets) {
      const k = Math.min(1, (now - r.born) / r.ms);
      r.x = r.sx + (r.tx - r.sx) * k;
      r.y = r.sy + (r.ty - r.sy) * k;
      let boom = k >= 1;
      if (!boom) {
        for (const e of this.targetsOf(r.owner)) {
          if (Math.hypot(e.x - r.x, e.y - r.y) < this.bodyR(e)) { boom = true; break; }
        }
      }
      if (!boom) { keep.push(r); continue; }
      this.explode(r.owner, r.x, r.y, ROCKET_R, r.dmg, r.ordered);
    }
    this.rockets = keep;
  }

  private tickMortars(): void {
    const now = this.now;
    const due = this.mortars.filter((m) => now >= m.at);
    if (!due.length) return;
    this.mortars = this.mortars.filter((m) => now < m.at);
    for (const m of due) this.explode(m.owner, m.x, m.y, MORTAR_R, m.dmg, false);
  }

  private explode(owner: Owner, x: number, y: number, r: number, dmg: number, ordered: boolean): void {
    const blastR = splashOf(this.fighter(owner), r);
    this.booms.push({ x, y, r: blastR, born: this.now, ms: 380, big: true });
    this.sfx(owner, 'explosion-medium', x, 1.2, 0.45);
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - x, e.y - y) > blastR + this.bodyR(e) * 0.5) continue;
      this.hurt(owner, e, dmg, x, y);
      this.gunHit(owner, ordered);
    }
    if (this.api.isInvasion) return;
    for (const t of [...this.turrets]) {
      if (t.owner === owner || t.state === 'crate') continue;
      if (Math.hypot(t.x - x, t.y - y) < blastR + (t.shield > 0 ? this.shieldR(t) : this.rOf(t))) this.damageTurret(t, dmg);
    }
  }

  private tickPushes(): void {
    const now = this.now;
    for (let i = this.pushes.length - 1; i >= 0; i--) {
      const p = this.pushes[i];
      const k = Math.min(1, (now - p.born) / p.ms);
      const e = Phaser.Math.Easing.Quadratic.Out(k);
      const step = e - p.done;
      p.done = e;
      if (this.alive(p.f)) {
        const q = this.clamp(p.f.x + p.dx * step, p.f.y + p.dy * step, 24);
        p.f.setPosition(q.x, q.y);
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  /** Online: the owner sends where its moving or damaged turrets are, a few times a second. */
  private tickSync(): void {
    if (!this.api.isOnline) return;
    const now = this.now;
    if (now < this.syncAt) return;
    this.syncAt = now + SYNC_MS;
    const dirty = this.turrets.filter((t) => t.owner === 'player' && t.dirty && t.state === 'live' && !(t.mounted && t.hp === t.maxHp && t.shield === t.shieldMax));
    if (!dirty.length) return;
    const r = (v: number): number => Math.round(v);
    const body = dirty.slice(0, 10).map((t) => {
      t.dirty = this.speedOf(t) > 0;
      const h = t.booster ? t.booster.ang.toFixed(2) : 'x';
      return `${t.id},${r(t.x)},${r(t.y)},${r(t.vx)},${r(t.vy)},${r(t.hp)},${h},${r(t.shield)}`;
    }).join(';');
    this.api.broadcast(`stl-ps:${body}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private view(t: Turret): TurretView {
    const now = this.now;
    return {
      x: t.x, y: t.y, tier: t.tier, r: this.rOf(t), arms: t.arms, mecha: t.mecha, tinker: t.tinker, mounted: t.mounted,
      wind: t.windUntil > now ? 1 - (t.windUntil - now) / CHARGE_WIND_MS : 0, charge: Math.max(0, (t.chargeUntil - now) / CHARGE_MS),
      loaded: now >= t.nextSalvo ? 1 : Math.max(0, 1 - (t.nextSalvo - now) / PUNISHER[t.tier].every), sheen: t.sheen, aim: t.aim, t: this.t, seed: t.seed,
      legT: t.legT, moving: this.speedOf(t) > 8 || (t.mecha && !t.mounted),
      flash: Math.max(now < t.tunedUntil ? 0.3 + 0.25 * Math.sin(this.t * 12) : 0, 1 - (now - t.flashAt) / 120),
      hit: Math.max(0, 1 - (now - t.hitAt) / 200),
      hpFrac: Math.max(0, t.hp / t.maxHp),
      booster: t.booster ? { ang: t.booster.ang, fade: Math.min(1, (t.booster.until - now) / 300), bash: !!t.booster.bash } : null,
      sight: t.sheen !== 'plain' && t.arms !== RAM ? this.range(t) : 0,
    };
  }

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const w of this.wrecks) drawTurretWreck(gg, this.pcol, w.x, w.y, w.tier, w.sheen, Math.min(1, (2600 - (now - w.born)) / 600), w.seed);

    for (const tu of this.turrets) {
      const col = this.col(tu.owner);
      if (tu.state === 'build') {
        drawScaffold(gg, col, tu.x, tu.y, 1 - Math.max(0, tu.readyAt - now) / tu.buildMs, t, tu.seed, tu.arms);
      } else if (tu.state === 'crate') {
        if (now < tu.dropAt) continue;
        const fallMs = tu.mecha ? MECHA_FALL_MS : CRATE_FALL_MS;
        const fall = Math.min(1, (now - tu.dropAt) / fallMs);
        const open = fall < 1 ? 0 : Math.min(1, (now - tu.dropAt - fallMs) / CRATE_OPEN_MS);
        if (tu.mecha) { drawMechaCrate(ag, gg, tu.x, tu.y, fall, open, t, tu.seed); continue; }
        drawCrate(ag, gg, col, tu.x, tu.y, fall, open, t, tu.seed);
      } else {
        if (now < tu.flameUntil) drawFlame(ag, col, tu.x, tu.y, tu.aim, this.rOf(tu), FLAMER[tu.tier].range * this.reachMult(tu) + this.rOf(tu), FLAME_HALF, t, tu.seed);
        drawTurret(ag, gg, col, this.view(tu));
        if (tu.shield > 0) drawShieldBubble(ag, gg, col, tu.x, tu.y, this.shieldR(tu), tu.shield / tu.shieldMax, Math.max(0, 1 - (now - tu.shieldHitAt) / 220), t, tu.seed);
      }
    }

    for (const u of this.bullets) drawBullet(ag, this.col(u.owner), u.x, u.y, Math.atan2(u.vy, u.vx), u.kind, u.sheen);
    for (const r of this.rockets) {
      drawRocket(ag, this.col(r.owner), r);
    }
    for (const m of this.mortars) drawMortar(ag, gg, this.col(m.owner), m.x, m.y, MORTAR_R, (now - m.born) / (m.at - m.born), m.sheen);
    for (const q of this.shatters) drawShatter(ag, this.pcol, q.x, q.y, q.r, (now - q.born) / 450);
    for (const bm of this.booms) drawExplosion(ag, this.pcol, bm.x, bm.y, bm.r, (now - bm.born) / bm.ms, bm.big);
    for (const m of this.merges) drawMergeFlash(ag, this.pcol, m.x, m.y, m.r, (now - m.born) / 420, m.sheen);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.col(owner);
      for (const w of s.swings) {
        if (this.alive(f)) drawWrenchArc(ag, col, f.x, f.y, w.ang, WRENCH_REACH, WRENCH_HALF, (now - w.born) / WRENCH_FX_MS);
      }
      const work = s.tinkId ? this.byId(owner, s.tinkId) : undefined;
      if (work) drawTinker(ag, col, work.x, work.y, this.rOf(work), Math.min(1, (now - s.tinkAt) / TINKER_MS), Math.min(3, work.tinker + 1), t);
      if (s.planeBorn) {
        const b = this.api.bounds;
        drawBehemothShadow(sg, col, b, s.planeY, s.planeDir, (now - s.planeBorn) / PLANE_MS, t);
      }
      // The crosshair: the player sees theirs at the cursor; an opponent's is drawn where it is held.
      if (this.wrangling(owner)) {
        const left = Math.min(1, (s.wrangleUntil - now) / 400);
        if (owner === 'player' && this.simulates('player')) {
          const p = this.api.pointer;
          drawCrosshair(hg, col, p.worldX, p.worldY, t, s.wrangleHold, left);
        } else if (s.wrangleHold) {
          drawCrosshair(hg, col, s.wx, s.wy, t, true, left * 0.8);
        }
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const job = this.side(owner).tinkId ? this.byId(owner, this.side(owner).tinkId) : undefined;
      const ang = job ? Math.atan2(job.y - f.y, job.x - f.x) : this.aimOf(owner);
      const wr = this.wrangling(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      av.setHold(wr || job ? 'brace' : null, ang);
      if (av instanceof SteelAvatar) {
        av.joystick = wr ? 1 : 0;
        av.tinker = job ? 1 : 0;
        av.trigger = wr && this.side(owner).wrangleHold ? 1 : 0;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const tg = this.nearestTarget(owner, f.x, f.y, Infinity);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSteel('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    if (this.wrangling('player')) {
      // The joystick has the mouse: hold to aim every turret.
      const hold = pointer.leftButtonDown();
      s.wx = mouseX;
      s.wy = mouseY;
      if (hold !== s.wrangleHold || (hold && this.now >= s.wrangleRelayAt)) {
        s.wrangleRelayAt = this.now + WRANGLE_RELAY_MS;
        this.relay('player', hold ? `stl-wr:${Math.round(mouseX)}:${Math.round(mouseY)}` : 'stl-wr:off');
      }
      s.wrangleHold = hold;
    } else if (pointer.rightButtonDown() && !s.tinkId) this.startTinker('player', mouseX, mouseY);
    if (!this.wrangling('player') && !s.tinkId && pointer.leftButtonDown()) p.castAbility(STEEL_ID.wrench, ctx());
    if (just(eKey)) { if (p.castAbility(STEEL_ID.construct, ctx())) s.buildAt = this.now; else s.buildId = 0; }
    // Keep holding E and the scaffold grows into a Punisher's.
    if (!eKey.isDown) s.buildId = 0;
    else if (s.buildId && this.now - s.buildAt >= PUNISHER_HOLD_MS) { this.developPunisher('player', s.buildId); s.buildId = 0; }
    if (this.hasDestroyer('player') && just(this.api.masteryKey) && !this.doDestroyer('player', mouseX, mouseY)) Sfx.play('ui-denied', { volume: 0.3 });
    if (just(rKey) && this.strapTarget('player', mouseX, mouseY)) p.castAbility(STEEL_ID.strapon, ctx());
    if (just(fKey) && !this.wrangling('player')) p.castAbility(STEEL_ID.wrangle, ctx());
    if (just(qKey)) p.castAbility(STEEL_ID.behemoth, ctx());
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === STEEL_DESTROYER_ID && this.isSteel('player')) return Phaser.Math.Clamp(1 - (s.destroyerAt - time) / DESTROYER_CD_MS, 0, 1);
    if (abilityId === STEEL_ID.wrangle && time < s.wrangleUntil) return Math.max(0, s.wrangleUntil - time) / this.wrangleMs('player');
    return null;
  }

  /** Ruin's spikes and Gravity's Harvest: every enemy turret in the circle is wrecked. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const t of [...this.turrets]) {
      if (t.owner === exceptOwner || t.hp <= 0 || Math.hypot(t.x - x, t.y - y) > radius + this.rOf(t)) continue;
      report?.(t.x, t.y);
      this.destroyTurret(t, false);
      n++;
    }
    return n;
  }

  /**
   * Splice's Graft: enemy turrets in the circle (scaffolds and landed crates too) become the
   * caster's, with a fresh id on the caster's side and any burst/salvo called off; the caster's own
   * get more health and hit harder (shells, rounds, rockets and rams).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const t of this.turrets) {
      if (t.hp <= 0 || Math.hypot(t.x - x, t.y - y) > radius + this.rOf(t)) continue;
      if (t.owner !== caster) {
        if (!dryRun) {
          t.owner = caster;
          t.mounted = false;
          t.id = this.allocId(caster);
          t.burstLeft = 0;
          t.salvoLeft = 0;
          t.ramRearm = new Map();
          t.dirty = true;
        }
        report?.(t.x, t.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(t) >= GRAFT_MAX_STACKS) continue;
        report?.(t.x, t.y, false);
        n++;
      } else if (graftBoost(t)) {
        t.maxHp *= GRAFT_HP_MULT;
        t.hp *= GRAFT_HP_MULT;
        t.dirty = true;
        report?.(t.x, t.y, false);
        n++;
      }
    }
    return n;
  }

  /** Online pseudo-casts: anything `stl-`. They describe the sender's own turrets — our `npc` side — but for `stl-sh`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('stl-')) return false;
    const [head, ...rest] = id.split(':');
    const s = this.sides.npc;
    const find = (n: number): Turret | undefined => this.byId('npc', n);
    // In a duel each player sees the arena flipped left to right; an ally shares ours.
    const flip = !this.api.isInvasion;
    const mx = (x: number): number => (flip ? this.api.width - x : x);
    const ma = (a: number): number => (flip ? Math.PI - a : a);
    switch (head) {
      case 'stl-mg': {
        const [a, c, n] = rest.map(Number);
        const ta = find(a);
        const tc = find(c);
        s.nextId = Math.max(s.nextId, n + 1);
        if (ta && tc) {
          ta.state = tc.state = 'live';
          ta.mounted = tc.mounted = false;
          this.merge(ta, tc, n);
        }
        break;
      }
      case 'stl-dx': {
        const t = find(Number(rest[0]));
        if (t) this.destroyTurret(t, false);
        break;
      }
      case 'stl-ps': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          const t = find(Number(v[0]));
          if (!t || v.length < 7) continue;
          if (!t.mounted) { t.x = mx(Number(v[1])); t.y = Number(v[2]); }
          t.vx = flip ? -Number(v[3]) : Number(v[3]); t.vy = Number(v[4]);
          t.hp = Number(v[5]);
          if (v[6] !== 'x' && t.booster) t.booster.ang = ma(Number(v[6]));
          if (v.length > 7) { const sh = Number(v[7]); if (sh <= 0 && t.shield > 0) this.shatter(t); t.shield = sh; }
        }
        break;
      }
      case 'stl-wr': {
        if (rest[0] === 'off') { s.wrangleHold = false; break; }
        s.wrangleHold = true;
        s.wx = mx(Number(rest[0]));
        s.wy = Number(rest[1]);
        break;
      }
      case 'stl-tw': s.tinkId = Number(rest[0]) || 0; s.tinkAt = this.now; break;
      case 'stl-tk': { const t = find(Number(rest[0])); s.tinkId = 0; if (t) this.finishTinker(t); break; }
      case 'stl-pn': this.developPunisher('npc', Number(rest[0]), true); break;
      case 'stl-mt': this.mountNearest('npc', Number(rest[0])); break;
      case 'stl-ds': this.doDestroyer('npc', mx(Number(rest[1])), Number(rest[2]), Number(rest[0])); break;
      case 'stl-sh': { const t = this.byId('player', Number(rest[0])); if (t && t.shield > 0) this.damageTurret(t, Number(rest[1]) || 0); break; }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Construct → merge: a new scaffold goes right on top of a live single, so the pair merges
  //     into a double the moment it finishes.
  //   Wrench → merge: `npcMergeShot` finds two same-tier turrets, the spot behind one of them, and
  //     the swing that launches it into the other; the bot walks there and swings.
  //   Strap-on → ram: a booster on the turret nearest the target, thrusting at the target.
  //   Wrangle → reach: when the target is outside the turrets' own range, take the joystick (the
  //     kit holds the crosshair on the target). With F+ it also fetches the best turret onto its back.
  //   Construct held → Punisher when the target is far off; beside a Punisher of its tier, the pair merges.
  //   Tinker → whenever it has room, the best turret that is hurt or not yet overclocked.
  //   Destroyer → thrown at the target, or onto a gun turret near the fight (a shotgun).
  //   Behemoth → merge: the elites land in pairs; the merge search picks them up like any others.

  /**
   * A wrench launch that merges two of the npc's turrets: where to stand and which way to swing.
   * Prefers the highest tier. Side-effect free.
   */
  npcMergeShot(): { standX: number; standY: number; ang: number; tier: number } | null {
    const live = this.liveMine('npc').filter((t) => !t.mounted && this.speedOf(t) < 40);
    let best: { standX: number; standY: number; ang: number; tier: number; d: number } | null = null;
    const n = this.api.npc;
    for (let i = 0; i < live.length; i++) {
      for (let j = 0; j < live.length; j++) {
        const a = live[i];
        const c = live[j];
        if (i === j || a.mecha || !fuse(a, c)) continue;
        const gap = Math.hypot(c.x - a.x, c.y - a.y);
        // A launch slides ~ speed / friction; keep it to shots that will reach.
        const slide = this.launchSpeed('npc', a.tier) / SLIDE_FRICTION;
        if (gap > slide * 0.9) continue;
        const ang = Math.atan2(c.y - a.y, c.x - a.x);
        const p = this.clamp(a.x - Math.cos(ang) * (this.rOf(a) + 26), a.y - Math.sin(ang) * (this.rOf(a) + 26), 22);
        const d = Math.hypot(p.x - n.x, p.y - n.y);
        if (!best || a.tier > best.tier || (a.tier === best.tier && d < best.d)) best = { standX: p.x, standY: p.y, ang, tier: a.tier, d };
      }
    }
    return best ? { standX: best.standX, standY: best.standY, ang: best.ang, tier: best.tier } : null;
  }

  /** Where a new scaffold should go: on a live single within reach (it merges as it finishes), or null. */
  npcBuildSpot(arms = GUN): { x: number; y: number } | null {
    const n = this.api.npc;
    const singles = this.liveMine('npc').filter((t) => t.tier === 1 && t.arms & arms && !t.mounted && Math.hypot(t.x - n.x, t.y - n.y) < BUILD_REACH);
    const building = this.mine('npc').filter((t) => t.state === 'build');
    for (const s of singles) {
      if (building.some((b) => Math.hypot(b.x - s.x, b.y - s.y) < 30)) continue;
      return { x: s.x, y: s.y };
    }
    return null;
  }

  /** What Tinker is best spent on within reach: a hurt turret first, then the biggest one not yet overclocked. Side-effect free. */
  npcTinkerJob(): Turret | null {
    const n = this.api.npc;
    const need = (t: Turret): number => (t.hp < t.maxHp * 0.55 ? 10 : t.tinker < 3 ? 2 : 0) * (t.tier + (t.mecha ? 2 : 0));
    const list = this.liveMine('npc').filter((t) => need(t) > 0 && (t.tier > 1 || t.mecha) && Math.hypot(t.x - n.x, t.y - n.y) < 260);
    return list.length ? list.reduce((a, c) => (need(a) >= need(c) ? a : c)) : null;
  }

  /** The turret worth wearing: better than the one already on its back, and close enough to take. Side-effect free. */
  npcMountPick(): Turret | null {
    const n = this.api.npc, worth = (t: Turret): number => t.tier * 2 + (t.arms & ROCKET ? 1 : 0);
    const worn = this.turrets.find((t) => t.owner === 'npc' && t.mounted);
    const near = this.liveMine('npc').filter((t) => !t.mounted && !t.mecha && Math.hypot(t.x - n.x, t.y - n.y) <= MOUNT_REACH + this.rOf(t));
    if (!near.length) return null;
    // Wrangle takes whichever is nearest, so that is the one to judge.
    const t = near.reduce((a, c) => (Math.hypot(a.x - n.x, a.y - n.y) <= Math.hypot(c.x - n.x, c.y - n.y) ? a : c));
    return t.tier >= 2 && worth(t) > (worn ? worth(worn) : 0) ? t : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const live = this.liveMine('npc');
    const near = (t: Turret): boolean => Math.hypot(t.x - tgt.x, t.y - tgt.y) < this.range(t);

    if (this.sides.npc.tinkId) { b.stop(); return null; }

    // In the enemy's face: the wrench (knockback buys room for the turrets).
    if (b.dist < WRENCH_REACH + this.bodyR(tgt) - 6 && self.getCooldownRatio(STEEL_ID.wrench) >= 1) {
      return cast(STEEL_ID.wrench, tgt.x, tgt.y);
    }

    if (!b.skipSpecials) {
      // Behemoth: whenever charged.
      if (self.getCooldownRatio(STEEL_ID.behemoth) >= 1 && b.dist < 600) {
        const c = cast(STEEL_ID.behemoth, tgt.x, tgt.y);
        if (c) return c;
      }
      // Wrangle: turrets up, but the target is outside their reach.
      if (!this.wrangling('npc') && live.length >= 2 && (!live.some(near) || this.focus('npc', 'overwatch'))
        && live.some((t) => Math.hypot(t.x - tgt.x, t.y - tgt.y) < WRANGLE_RANGE * 0.7)) {
        const c = cast(STEEL_ID.wrangle);
        if (c) return c;
      }
      // Mount Wrangle: a good turret in reach and nothing as good on its back.
      if (!this.wrangling('npc') && this.up('npc', 'f') && this.npcMountPick()) {
        const c = cast(STEEL_ID.wrangle);
        if (c) return c;
      }
      // Destroyer: onto a gun turret by the fight, else straight at them.
      if (this.hasDestroyer('npc') && this.now >= this.sides.npc.destroyerAt && b.dist < 460) {
        const gun = live.find((t) => t.arms === GUN && !t.mounted && t.tier < 4 && Math.hypot(t.x - self.x, t.y - self.y) < DESTROYER_REACH && Math.hypot(t.x - tgt.x, t.y - tgt.y) < CHARGE_RANGE);
        if (this.doDestroyer('npc', gun?.x ?? tgt.x, gun?.y ?? tgt.y)) return STEEL_DESTROYER_ID;
      }
      // Strap-on: the turret nearest the target, thrust aimed at the target.
      if (live.length && b.dist > 140) {
        const pick = this.strapTarget('npc', tgt.x, tgt.y);
        if (pick && !pick.booster && Math.hypot(pick.x - tgt.x, pick.y - tgt.y) > 90) {
          const c = cast(STEEL_ID.strapon, tgt.x, tgt.y);
          if (c) return c;
        }
      }
    }

    // Construct: on top of a single when one is within reach (instant merge), else toward the target.
    if (self.getCooldownRatio(STEEL_ID.construct) >= 1 && this.mine('npc').length < MAX_TURRETS) {
      // From far off, rockets: one Punisher for every two guns.
      const rockets = live.filter((t) => t.arms & ROCKET).length, guns = live.filter((t) => t.arms & GUN).length;
      const punish = this.up('npc', 'e') && b.dist > 220 && rockets * 2 <= guns;
      const spot = this.npcBuildSpot(punish ? ROCKET : GUN);
      const ang = Math.atan2(tgt.y - self.y, tgt.x - self.x), d = punish ? 50 : 90;
      const c = cast(STEEL_ID.construct, spot?.x ?? self.x + Math.cos(ang) * d, spot?.y ?? self.y + Math.sin(ang) * d);
      if (c && punish) this.developPunisher('npc', this.sides.npc.buildId);
      return c;
    }

    // Tinker: nobody close, and something worth a second's work.
    if (this.up('npc', 'click') && !this.wrangling('npc') && b.dist > 210) {
      const job = this.npcTinkerJob();
      if (job) {
        if (this.startTinker('npc', job.x, job.y)) { b.stop(); return null; }
        b.moveToward(job.x, job.y, this.rOf(job) + 40);
        return null;
      }
    }

    // Wrench a turret into its twin.
    const shot = this.npcMergeShot();
    if (shot && b.dist > 160) {
      const d = Math.hypot(shot.standX - self.x, shot.standY - self.y);
      if (d > 14) { b.moveToward(shot.standX, shot.standY, 8); return null; }
      if (self.getCooldownRatio(STEEL_ID.wrench) >= 1) {
        return cast(STEEL_ID.wrench, self.x + Math.cos(shot.ang) * 60, self.y + Math.sin(shot.ang) * 60);
      }
      b.stop();
      return null;
    }

    // Percussive: give the nearest idle turret that can see them a knock.
    if (this.focus('npc', 'percussive')) {
      const dist = (t: Turret): number => Math.hypot(t.x - self.x, t.y - self.y);
      const idle = live.filter((t) => this.now >= t.tunedUntil && near(t)).sort((p, q) => dist(p) - dist(q))[0];
      if (idle) {
        if (dist(idle) > WRENCH_REACH - 10) { b.moveToward(idle.x, idle.y, 40); return null; }
        return cast(STEEL_ID.wrench, idle.x, idle.y);
      }
    }

    // Fight inside the turrets' cover: hold near them, let the target come.
    if (live.length) {
      let cx = 0;
      let cy = 0;
      for (const t of live) { cx += t.x; cy += t.y; }
      cx /= live.length;
      cy /= live.length;
      if (Math.hypot(cx - self.x, cy - self.y) > 90) b.moveToward(cx, cy, 60);
    } else if (b.dist > 160) {
      b.moveToward(tgt.x, tgt.y, 140);
    }
    return null;
  }
}

