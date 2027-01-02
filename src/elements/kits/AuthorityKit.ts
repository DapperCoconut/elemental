import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  AuthorityAvatar, AuthorityColorFn, ProtestorKind, ThrowKind,
  drawBatonArc, drawDart, drawGasBottle, drawGasCloud, drawHelicopter, drawLiftedOfficer,
  drawPoliceLights, drawProtestor, drawShield, drawThrow, drawZap,
} from './AuthorityVisuals';
import {
  RAGE, drawAngry, drawArc, drawArrest, drawBarricades, drawCuffs, drawEmbolden, drawLiveWire, drawSearchlight, drawStrafeHit, drawVehicle, VEHICLE,
} from './AuthorityUpgradeVisuals';
import { AuthorityPrecinct, type Offence } from './AuthorityPrecinct';

const BOTH: Owner[] = ['player', 'npc'];

/** The taser's spark. */
const AUTHORITY_SPARK = 0xbfe8ff;

export const AUTHORITY_ELEMENT_ID = 'authority';
export const AUTHORITY_ID = {
  cripple: 'authority-cripple',
  riot: 'authority-riot',
  gas: 'authority-gas',
  tase: 'authority-tase',
  martial: 'authority-martial',
};
/** The mastery ability (C). */
export const AUTHORITY_EMBOLDEN_ID = 'authority-embolden';

/** What the kit needs from ArenaScene besides the shared adapter: the mastery. */
export interface AuthorityExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

// ── Shield Force (passive) ───────────────────────────────────────────────────
/** The shield sits this far out from the body, this far round to the right of the aim. */
const SHIELD_DIST = 25;
const SHIELD_SIDE = 0.8;
/** It faces a little right of the aim (held, not squared up). */
const SHIELD_FACE = 0.35;
const SHIELD_LEN = 42;
const SWAT_SHIELD_LEN = 78;
const SHIELD_THICK = 6;
const SHIELD_FLASH_MS = 220;

// ── Cripple (Click) ──────────────────────────────────────────────────────────
const BATON_REACH = 76;
const SWAT_BATON_REACH = 88;
const BATON_HALF = 1.0;
const BATON_DMG = 8;
const SWAT_BATON_MULT = 1.6;
const CRIPPLE_SLOW = 0.15;
const CRIPPLE_SLOW_MS = 1500;
/** Damage × (1 + this × how slowed the victim already is, 0–0.8). */
const SLOW_BONUS = 2.5;
const MAX_SLOWNESS = 0.8;
/** A stunned victim takes this many times the base hit (more than the slowest possible). */
const STUN_MULT = 3;
const BATON_FX_MS = 260;
/** Martial Law: Tase electrifies the baton this long; a charged hit stuns this long. */
const CHARGE_MS = 5000;
const CHARGED_STUN_MS = 450;

// ── Riot Break (E) — protestors ─────────────────────────────────────────────
const RIOT_COUNT = 3;
const MAX_PROTESTORS = 12;
/** Protestors hit the officer who called them this much harder. */
const SUMMONER_MULT = 1.5;
const RETARGET_MS = 400;
const FADE_IN_MS = 400;
const DEATH_MS = 380;
interface ProtestorStats { hp: number; speed: number; reach: number; every: number; dmg: number; burst: number; gap: number; throwSpeed: number }
const STATS: Record<ProtestorKind, { calm: ProtestorStats; revo: ProtestorStats }> = {
  thrower: {
    calm: { hp: 20, speed: 85, reach: 230, every: 1500, dmg: 5, burst: 1, gap: 0, throwSpeed: 330 },
    revo: { hp: 40, speed: 100, reach: 300, every: 1300, dmg: 3.5, burst: 3, gap: 110, throwSpeed: 640 },
  },
  brawler: {
    calm: { hp: 26, speed: 105, reach: 26, every: 950, dmg: 6, burst: 1, gap: 0, throwSpeed: 0 },
    revo: { hp: 48, speed: 125, reach: 28, every: 800, dmg: 11, burst: 1, gap: 0, throwSpeed: 0 },
  },
};
const PROTESTOR_R = 12;
/** Martial Law: a revolutionary turns up on his own this often. */
const REVO_SPAWN_MS = 2200;

// ── Tear Gas (R) ─────────────────────────────────────────────────────────────
const GAS_REACH = 300;
const GAS_FLIGHT_MS = 520;
const GAS_R = 95;
const SWAT_GAS_R = 125;
const GAS_LIFE_MS = 5000;
const GAS_SLOW = 0.1;
const SWAT_GAS_SLOW = 0.2;
const GAS_ATTACK_SLOW = 0.1;
const SWAT_GAS_ATTACK_SLOW = 0.15;
const GAS_ATTACK_SLOW_MS = 2000;
const GAS_TICK_MS = 500;
const GAS_TICK_DMG = 2;
const SWAT_GAS_TICK_DMG = 3.5;
/** Protestors start running this far outside the cloud. */
const GAS_FLEE_PAD = 16;

// ── Tase (F) ─────────────────────────────────────────────────────────────────
const DARTS = 3;
const DART_SPREAD = (2 * Math.PI) / 180;
const DART_RANGE = 250;
const DART_SPEED = 1000;
const DART_STUN_MS = 1000;

// ── Martial Law (Q) ──────────────────────────────────────────────────────────
const MARTIAL_MS = 12000;
const PICKUP_MS = 2400;
const FLYBY_MS = 2600;

// Focuses
/** Phalanx: a longer shield, and every stop goes into the next baton swing. */
const PHALANX_LEN = 72;
const PHALANX_SWAT_LEN = 110;
const PHALANX_PER_STOP = 0.4;
const PHALANX_STOPS = 5;
/** Agitator: the baton points your own crowd at the enemy. */
const RALLY_MS = 8000;
const RALLY_SPEED = 1.4;
const RALLY_DMG = 1.25;
const AGITATOR_PROTESTORS = 8;
const AGITATOR_BATON_DMG = 6;
/** Riot Act: a taser dart sets the gas off. */
const FLASH_DMG = 45;
const FLASH_STUN_MS = 500;
const FLASH_FX_MS = 420;

// ── Upgrades ─────────────────────────────────────────────────────────────────
/** Shield Bash (Click+): a lunge behind the shield. */
const BASH_CD_MS = 4000;
const BASH_MS = 220;
const BASH_SPEED = 700;
const BASH_DMG = 10;
const BASH_REACH = 26;
const SHOVE_MS = 240;
const SHOVE_SPEED = 620;
const SLAM_STUN_MS = 600;
const SLAM_CROWD_DMG = 8;
/** Every stun from an upgrade on a body stunned this recently is shorter, so they do not chain into one. */
const TIRED_MS = 6000;
const TIRED = [1, 0.6, 0.35, 0.2];
/** Paddy Wagon (E+): a protestor the baton leaves under this share of its health is arrested. */
const ARREST_AT = 0.3;
const ARRESTS = 3;
const WAGON_SPEED = 640;
const WAGON_DMG = 42;
const WAGON_CROWD_DMG = 60;
const ARREST_FX_MS = 900;
/** Kettling (R+). */
const KETTLE_MS = 3000;
/** Farther out than this in one step is a blink or a dash, and gets away. */
const KETTLE_SLIP = 60;
const GAS_BUILD_PER_S = 0.05;
const GAS_BUILD_MAX = 0.25;
/** Live Wire (F+). */
const HOOK_MS = 4000;
const HOOK_RANGE = 330;
const SHOCK_EVERY_MS = 900;
const SHOCKS = 3;
const SHOCK_DMG = 8;
const SHOCK_PER_DART = 3;
const SHOCK_JUMP = 125;
const SHOCK_JUMP_DMG = 8;
const SHOCK_STUN_MS = 400;
const ARC_MS = 260;
/** Air Support (Q+). */
const LIGHT_R = 78;
const LIGHT_SPEED = 420;
const LIGHT_SLOW = 0.15;
const LIGHT_AFTER_MS = 1300;
const STRAFE_MS = 900;
const STRAFE_LEN = 440;
const STRAFE_ROUNDS = 16;
const STRAFE_R = 46;
const STRAFE_DMG = 9;
/** Called in early, it is worth up to this much more. */
const STRAFE_EARLY = 0.5;

// ── Mastery ──────────────────────────────────────────────────────────────────
/** Rap Sheet: each star on an enemy makes our slows and stuns on them this much stronger. */
const STAR_SLOW = 0.1;
const STAR_STUN = 0.08;
/** Embolden (C). */
const BOLD_CD_MS = 14000;
const BOLD_MS = 6000;
const BOLD_R = 260;
const BOLD_DMG = 1.3;
const BOLD_SPEED = 1.35;
const BOLD_FX_MS = 650;

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 200;
/** Relays a co-op ally may see too: on their machine our side hurts nobody, so these only draw. */
const SHARED_RELAY = /^ath-(sp|ps|dx|ar|vn|kt|bh|lw|sf|lt|em|pc|un)(:|$)/;

interface Protestor {
  id: number;
  owner: Owner;
  kind: ProtestorKind;
  revo: boolean;
  x: number; y: number;
  hp: number; maxHp: number;
  facing: number;
  target: Fighter | null;
  retargetAt: number;
  nextAttack: number;
  burstLeft: number; burstNext: number;
  attackAt: number;
  stunUntil: number;
  slowUntil: number;
  born: number;
  seed: number;
  walkT: number;
  hitAt: number;
  fleeing: boolean;
  /** Death: fading out from this time (0 = alive). */
  diedAt: number;
  /** Grafted over by Splice: it fights for its new owner and leaves that owner alone. */
  turned?: boolean;
  /** Agitator: sent after the enemy until this time. */
  rallyUntil: number;
  /** Embolden. */
  rageUntil: number;
  /** Shield Bash: knocked along (sx, sy) until this time. */
  shoveUntil: number; sx: number; sy: number;
  /** Air Support: going for whoever the searchlight is on. */
  onLit: boolean;
}

interface Thrown {
  owner: Owner;
  kind: ThrowKind;
  x: number; y: number; vx: number; vy: number;
  dmg: number; until: number; spin: number;
  /** Thrown by a Grafted-over protestor: it passes through its owner. */
  turned?: boolean;
  /** One of the Rap Sheet's officers fired it. */
  police?: boolean;
}

interface Gas {
  owner: Owner;
  x: number; y: number; sx: number; sy: number;
  born: number; landAt: number;
  r: number; strong: boolean; seed: number;
  nextTick: number;
  /** Kettling: the slow builds the longer someone is inside. */
  builds: boolean;
  kettled: boolean;
}

interface Dart {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  travelled: number;
  /** Stuck in a body or protestor until `stuckUntil`, or spent (stopped short / blocked). */
  stuckIn: Fighter | null;
  stuckP: Protestor | null;
  stuckUntil: number;
  dead: boolean;
  seed: number;
}

interface Swing { ang: number; born: number; reach: number; swat: boolean; charged: boolean }
interface Flyby { born: number; y: number; dir: number; s: number }

interface Victim {
  crippleUntil: number;
  attackSlowUntil: number;
  /** The fighter's cast stamp last time we looked, to notice it attacking inside gas. */
  stamp: number;
  taseUntil: number;
  /** How many upgrade stuns have landed close together, and until when that counts. */
  tired: number; tiredUntil: number;
  /** Kettling: seconds spent in a cloud that builds. */
  gasS: number;
  rageUntil: number;
}

interface Bash { ang: number; until: number; hit: Set<object> }
interface Shove { by: Owner; vx: number; vy: number; until: number; from: Set<object> | null }
interface Wagon { owner: Owner; x: number; y: number; ang: number; left: number; hit: Set<object> }
interface Kettle { owner: Owner; x: number; y: number; r: number; born: number; until: number; held: Set<Fighter> }
interface Strafe { owner: Owner; x: number; y: number; ang: number; born: number; fired: number; mult: number }

interface Side {
  swings: Swing[];
  martialUntil: number;
  chargedUntil: number;
  /** Martial Law pickup: the helicopter's pass (0 = none). */
  pickupBorn: number; pickupX: number; pickupY: number; pickupDir: number;
  nextRevoAt: number;
  shieldFlashAt: number;
  nextId: number;
  /** Phalanx: shots stopped since the last Cripple that hit. */
  guard: number;
  bash: Bash | null;
  bashAt: number;
  arrests: number;
  shockAt: number; shocks: number;
  light: { x: number; y: number } | null;
  /** Where the other machine says its searchlight is heading. */
  lightTo: { x: number; y: number } | null;
  boldUntil: number; boldAt: number;
  /** Health at the last look, and how much of any drop since was our own riot's doing. */
  lastHp: number; riotHurt: number;
}

const makeSide = (): Side => ({
  swings: [], martialUntil: 0, chargedUntil: 0,
  pickupBorn: 0, pickupX: 0, pickupY: 0, pickupDir: 1,
  nextRevoAt: 0, shieldFlashAt: 0, nextId: 1, guard: 0,
  bash: null, bashAt: 0, arrests: 0, shockAt: 0, shocks: 0, light: null, lightTo: null, boldUntil: 0, boldAt: 0, lastHp: -1, riotHurt: 0,
});

/**
 * Authority — a riot cop. See `src/elements/authority.ts` for the keys.
 *
 * - **Shield Force** — a riot shield held out to the right of the aim, always. Infinite health:
 *   every enemy projectile, thrown junk and taser dart that meets it is stopped (both sims).
 * - **Cripple** — a baton arc: a 15% slow, and damage that scales with how slowed the victim
 *   already is (read through `api.speedMultOf`), tripled on the stunned.
 * - **Riot Break** — three protestors from random arena edges. They are kit-owned bodies (not
 *   Fighters) that go for whoever is nearest of the two duellists (husks and the player in an
 *   Invasion), hit their own summoner 50% harder, and take damage from every projectile, AoE,
 *   baton, dart and gas cloud. Up to 12 per side.
 * - **Tear Gas** — a lobbed bottle and a cloud: slow + tick damage to the caster's enemies, and
 *   an extra slow for 2s after any of them casts inside it (`Fighter.lastStampAt`). Protestors in
 *   it are slowed, choke, and run.
 * - **Tase** — three kit-owned darts 2° apart, 250px. Each hit stuns for 1s; hits on one body
 *   stack.
 * - **Martial Law** — 12s of SWAT: longer shield, ×1.6 baton, stronger gas, Tase charges the
 *   baton (stun on hit). The owner's protestors are revolutionaries (guns, machetes, more
 *   health) and one more turns up every 2.2s. A helicopter takes the officer away; police lights
 *   wash in from the edges and helicopters pass over.
 *
 * Upgrades: **Shield Bash** (right click: `bash`, then `shoves`), **Paddy Wagon** (`arrest`, `wagons`), **Kettling** (R again:
 * `kettles`), **Live Wire** (F again: darts that stay `stuckIn`), **Air Support** (`light`, and Q again: `strafes`).
 * Mastery: **Rap Sheet** is `AuthorityPrecinct`, fed by `offend`; **Embolden** is `rageUntil` on everything near.
 *
 * Slows are `Fighter.authoritySlowMult` (this kit is the one writer), applied by each sim to the
 * bodies it owns. Online, casts replay on both machines; the summoner's sim alone decides hits,
 * protestor health and spawns. `ath-sp` (spawns), `ath-ps` (positions + health), `ath-dx`
 * (deaths), `ath-st` (stun the receiver) and `ath-sl` (Cripple's slow on the receiver) keep the
 * other machine honest. In a duel each player sees the arena flipped left to right, so `replayNet` turns every x and angle
 * round; a co-op ally shares our arena and is sent only what is in `SHARED_RELAY`.
 */
export class AuthorityKit implements KitModule {
  readonly id = AUTHORITY_ELEMENT_ID;
  private api: KitArenaApi & AuthorityExtras;
  private readonly pcol: AuthorityColorFn;
  private readonly ncol: AuthorityColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private protestors: Protestor[] = [];
  private thrown: Thrown[] = [];
  private gases: Gas[] = [];
  private darts: Dart[] = [];
  private flybys: Flyby[] = [];
  private flashes: { owner: Owner; x: number; y: number; r: number; born: number }[] = [];
  private nextFlybyAt = 0;
  private victims = new Map<Fighter, Victim>();
  private slowed = new Set<Fighter>();
  private syncAt = 0;
  private t = 0;

  readonly precinct: AuthorityPrecinct;
  private shoves = new Map<Fighter, Shove>();
  private wagons: Wagon[] = [];
  private kettles: Kettle[] = [];
  private strafes: Strafe[] = [];
  private arrestFx: { owner: Owner; x: number; y: number; born: number }[] = [];
  private arcFx: { x0: number; y0: number; x1: number; y1: number; born: number; seed: number }[] = [];
  private strafeFx: { x: number; y: number; born: number; seed: number }[] = [];
  private boldFx: { x: number; y: number; r: number; born: number; seed: number }[] = [];
  private rightWas = false;
  private castEars = new Map<Fighter, (id: string) => void>();

  constructor(api: KitArenaApi & AuthorityExtras) {
    this.api = api;
    const kit = this;
    this.precinct = new AuthorityPrecinct({
      get now() { return kit.now; },
      get bounds() { return kit.api.bounds; },
      simulates: (o) => this.simulates(o),
      targetsOf: (o) => this.targetsOf(o),
      bodyR: (f) => this.bodyR(f),
      hurt: (o, f, d, x, y, k) => this.hurt(o, f, d, x, y, k ?? false),
      shoot: (owner, x, y, a, v, dmg, ms) => {
        this.thrown.push({ owner, kind: 'bullet', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg, until: this.now + ms, spin: 0, turned: true, police: true });
      },
      sfx: (o, n, x, r, v) => this.sfx(o, n, x, r, v),
      relay: (o, id) => this.relay(o, id),
      col: (o) => this.col(o),
      edgePoint: () => this.edgePoint(),
      rageSpeed: BOLD_SPEED,
    });
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): AuthorityColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'phalanx' | 'agitator' | 'riotact'): boolean {
    return this.api.hasFocus(owner, `authority-${name}`);
  }
  private up(owner: Owner, slot: string): boolean { return this.isAuthority(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isAuthority(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasEmbolden(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === AUTHORITY_EMBOLDEN_ID;
  }
  private bold(owner: Owner): boolean { return this.now < this.side(owner).boldUntil; }
  private stat(owner: Owner, key: string): void { if (owner === 'player') this.api.addMasteryStat(key, 1); }
  /** Silenced or disarmed: the extra buttons go by the same rule as the abilities. */
  private free(f: Fighter): boolean { return Date.now() >= Math.max(f.disarmedUntil, f.silencedUntil); }
  private batonDmg(owner: Owner): number {
    return (this.focus(owner, 'agitator') ? AGITATOR_BATON_DMG : BATON_DMG) * (this.martial(owner) ? SWAT_BATON_MULT : 1);
  }
  private shieldLen(owner: Owner): number {
    const long = this.focus(owner, 'phalanx');
    return this.martial(owner) ? (long ? PHALANX_SWAT_LEN : SWAT_SHIELD_LEN) : long ? PHALANX_LEN : SHIELD_LEN;
  }
  /** Phalanx: what the stopped shots add to the next Cripple. */
  private guardMult(owner: Owner): number { return 1 + PHALANX_PER_STOP * this.side(owner).guard; }
  private protestorCap(owner: Owner): number { return this.focus(owner, 'agitator') ? AGITATOR_PROTESTORS : MAX_PROTESTORS; }
  private rallied(p: Protestor): boolean { return this.now < p.rallyUntil; }
  /** Grafted over, or sent by an Agitator: it won't touch the side it fights for. */
  private spares(p: Protestor): boolean { return !!p.turned || this.rallied(p) || p.onLit; }

  private isAuthority(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === AUTHORITY_ELEMENT_ID : this.api.npcElementId === AUTHORITY_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** The caster's enemies. */
  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : [this.api.player];
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** Everyone a protestor might go for: both duellists, or the player and the husks. */
  private crowd(): Fighter[] {
    const list = this.api.isInvasion ? [this.api.player, ...this.api.enemies] : [this.api.player, this.api.npc];
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && (!this.api.isInvasion || SHARED_RELAY.test(id))) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clamp(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  martial(owner: Owner): boolean { return this.now < this.side(owner).martialUntil; }
  private charged(owner: Owner): boolean { return this.martial(owner) && this.now < this.side(owner).chargedUntil; }

  private victim(f: Fighter): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = { crippleUntil: 0, attackSlowUntil: 0, stamp: f.lastStampAt, taseUntil: 0, tired: 0, tiredUntil: 0, gasS: 0, rageUntil: 0 };
      this.victims.set(f, v);
    }
    return v;
  }

  private stunned(f: Fighter): boolean {
    return Date.now() < f.stunnedUntil || this.now < f.earthStunnedUntil;
  }

  /** Damage from the owner's sim only. Hits on the owner's own body (protestors) count as self-inflicted online. */
  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, fromKit = true, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    const self = f === this.fighter(owner);
    if (self) this.side(owner).riotHurt += dmg * 3;
    if (fromKit && !self && this.bold(owner)) dmg = Math.round(dmg * BOLD_DMG);
    f.takeDamage(dmg, {
      source: fromKit && !self ? this.fighter(owner) : undefined,
      sourceX: x, sourceY: y,
      selfInflicted: self && this.api.isOnline ? true : undefined,
      dot: dot && !self,
    });
  }

  /** A hard stun (mirrored online as `stunned`); the receiver's own machine stuns itself, told by `ath-st`. */
  private stun(owner: Owner, f: Fighter, ms: number): void {
    if (ms <= 0 || !this.alive(f)) return;
    const v = this.victim(f);
    if (this.mastered(owner)) ms *= 1 + STAR_STUN * this.precinct.starsOn(owner, f);
    v.taseUntil = Math.max(v.taseUntil, this.now + ms);
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(owner, `ath-st:${Math.round(ms)}`);
      return;
    }
    if (f.unstoppable) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  /** A stun from an upgrade: shorter each time it lands on a body that was only just stunned. */
  private stunTired(owner: Owner, f: Fighter, ms: number): void {
    const v = this.victim(f), n = this.now < v.tiredUntil ? Math.min(TIRED.length - 1, v.tired) : 0;
    v.tired = n + 1;
    v.tiredUntil = this.now + TIRED_MS;
    this.stun(owner, f, ms * TIRED[n]);
  }

  // ── Shield geometry ────────────────────────────────────────────────────────

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const tg = this.nearestOf(this.targetsOf(owner), f.x, f.y);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  /** The shield's centre, the way it faces, and its length — or null when nobody holds one. */
  private shield(owner: Owner): { x: number; y: number; face: number; len: number } | null {
    if (!this.isAuthority(owner)) return null;
    const f = this.fighter(owner);
    if (!this.alive(f)) return null;
    const swat = this.martial(owner);
    // Bashing: squared up, straight ahead.
    const bash = this.side(owner).bash;
    if (bash) return { x: f.x + Math.cos(bash.ang) * BASH_REACH, y: f.y + Math.sin(bash.ang) * BASH_REACH, face: bash.ang, len: this.shieldLen(owner) + 14 };
    const aim = this.aimOf(owner);
    const dist = swat ? SHIELD_DIST + 4 : SHIELD_DIST;
    const at = aim + (swat ? SHIELD_SIDE * 0.8 : SHIELD_SIDE);
    return { x: f.x + Math.cos(at) * dist, y: f.y + Math.sin(at) * dist, face: aim + SHIELD_FACE, len: this.shieldLen(owner) };
  }

  /**
   * Whether a point moving from (px, py) to (x, y) with radius `r` meets `owner`'s shield: in the
   * slab now, or it crossed the slab's face this step.
   */
  private shieldStops(owner: Owner, px: number, py: number, x: number, y: number, r: number): boolean {
    const s = this.shield(owner);
    if (!s) return false;
    const fx = Math.cos(s.face);
    const fy = Math.sin(s.face);
    const local = (qx: number, qy: number): [number, number] => {
      const dx = qx - s.x;
      const dy = qy - s.y;
      return [dx * fx + dy * fy, -dx * fy + dy * fx];
    };
    const [u1, v1] = local(x, y);
    const halfLen = s.len / 2 + r + 2;
    const halfT = SHIELD_THICK / 2 + r + 3;
    if (Math.abs(u1) <= halfT && Math.abs(v1) <= halfLen) return true;
    const [u0, v0] = local(px, py);
    if ((u0 > 0) === (u1 > 0)) return false;
    const k = u0 / (u0 - u1);
    return Math.abs(v0 + (v1 - v0) * k) <= halfLen;
  }

  private flashShield(owner: Owner, x: number): void {
    const s = this.side(owner);
    if (this.now - s.shieldFlashAt > 90) this.sfx(owner, 'shield-block', x, 1.1, 0.4);
    s.shieldFlashAt = this.now;
    if (this.focus(owner, 'phalanx')) s.guard = Math.min(PHALANX_STOPS, s.guard + 1);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** How slowed a body already is, 0 (full speed) … 0.8. */
  private slowness(f: Fighter): number {
    const fromChain = 1 - this.api.speedMultOf(f);
    const ours = 1 - f.authoritySlowMult;
    return Phaser.Math.Clamp(Math.max(fromChain, ours), 0, MAX_SLOWNESS);
  }

  /** What a Cripple would deal to `f` right now. Side-effect free. */
  crippleDamage(owner: Owner, f: Fighter): number {
    const base = this.batonDmg(owner) * this.guardMult(owner);
    if (this.stunned(f)) return base * STUN_MULT;
    return base * (1 + SLOW_BONUS * this.slowness(f));
  }

  /** Click: the baton arc. */
  doCripple(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const swat = this.martial(owner);
    const reach = swat ? SWAT_BATON_REACH : BATON_REACH;
    const charged = this.charged(owner);
    this.side(owner).swings.push({ ang, born: this.now, reach, swat, charged });
    const av = this.avatar(owner);
    av?.play('sweep', ang);
    if (av instanceof AuthorityAvatar) av.swing = 1;
    this.sfx(owner, 'whoosh', f.x, swat ? 0.75 : 0.9, 0.45);
    const inArc = (x: number, y: number, extra: number): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d > reach + extra) return false;
      if (d < extra + 6) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= BATON_HALF;
    };
    let landed = false;
    for (const e of this.targetsOf(owner)) {
      if (!inArc(e.x, e.y, this.bodyR(e))) continue;
      landed = true;
      const dmg = this.crippleDamage(owner, e);
      if (this.stunned(e) || this.slowness(e) > 0) this.stat(owner, 'batonHits');
      this.hurt(owner, e, dmg, f.x, f.y);
      this.cripple(owner, e);
      if (charged) this.stun(owner, e, CHARGED_STUN_MS);
      this.sfx(owner, dmg > BATON_DMG * 2 ? 'crit' : 'hit-heavy', e.x, 0.9, 0.5);
      if (charged) this.sfx(owner, 'zap', e.x, 1.2, 0.4);
    }
    if (landed) this.side(owner).guard = 0;
    const agitator = this.focus(owner, 'agitator');
    for (const p of this.liveProtestors()) {
      if (!inArc(p.x, p.y, PROTESTOR_R)) continue;
      const held = this.batonDmg(owner) * (this.now < p.stunUntil ? STUN_MULT : this.now < p.slowUntil ? 1 + SLOW_BONUS * CRIPPLE_SLOW : 1);
      const mine = agitator && p.owner === owner;
      if (this.up(owner, 'e') && this.simulates(owner) && (p.hp - (mine ? 0 : held)) / p.maxHp < ARREST_AT) { this.arrest(owner, p, ang); continue; }
      if (mine) {
        p.rallyUntil = this.now + RALLY_MS;
        p.retargetAt = 0;
        this.sfx(owner, 'roar', p.x, 1.7, 0.25);
        continue;
      }
      p.slowUntil = this.now + CRIPPLE_SLOW_MS;
      if (charged) p.stunUntil = Math.max(p.stunUntil, this.now + CHARGED_STUN_MS);
      this.damageProtestor(p, held);
    }
  }

  /** Cripple's slow, on whichever machine owns the body. */
  private cripple(owner: Owner, f: Fighter): void {
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(owner, `ath-sl:${CRIPPLE_SLOW_MS}`);
      return;
    }
    this.victim(f).crippleUntil = this.now + CRIPPLE_SLOW_MS;
  }

  /** E: three protestors from the edges (decided by the summoner's sim and relayed). */
  doRiot(owner: Owner): void {
    const f = this.fighter(owner);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'roar', f.x, 1.3, 0.35);
    if (!this.simulates(owner)) return;
    const spawned: Protestor[] = [];
    for (let i = 0; i < RIOT_COUNT; i++) spawned.push(this.spawnProtestor(owner, Math.random() < 0.45 ? 'thrower' : 'brawler'));
    this.relaySpawns(owner, spawned);
  }

  private edgePoint(): { x: number; y: number } {
    const b = this.api.bounds;
    const pad = 14;
    const per = 2 * (b.width + b.height);
    let d = Math.random() * per;
    if (d < b.width) return { x: b.left + d, y: b.top + pad };
    d -= b.width;
    if (d < b.height) return { x: b.right - pad, y: b.top + d };
    d -= b.height;
    if (d < b.width) return { x: b.right - d, y: b.bottom - pad };
    d -= b.width;
    return { x: b.left + pad, y: b.bottom - d };
  }

  private spawnProtestor(owner: Owner, kind: ProtestorKind, at?: { x: number; y: number }, id?: number): Protestor {
    const p0 = at ?? this.edgePoint();
    const pt = this.clamp(p0.x, p0.y, PROTESTOR_R);
    const revo = this.martial(owner);
    const st = STATS[kind][revo ? 'revo' : 'calm'];
    const b = this.api.bounds;
    const p: Protestor = {
      id: id ?? this.side(owner).nextId++,
      owner, kind, revo,
      x: pt.x, y: pt.y,
      hp: st.hp, maxHp: st.hp,
      facing: Math.atan2(b.centerY - pt.y, b.centerX - pt.x),
      target: null, retargetAt: 0,
      nextAttack: this.now + 700 + Math.random() * 400,
      burstLeft: 0, burstNext: 0, attackAt: 0,
      stunUntil: 0, slowUntil: 0,
      born: this.now, seed: Math.random() * 1000, walkT: Math.random() * 3,
      hitAt: 0, fleeing: false, diedAt: 0, rallyUntil: 0, rageUntil: 0, shoveUntil: 0, sx: 0, sy: 0, onLit: false,
    };
    if (id !== undefined) this.side(owner).nextId = Math.max(this.side(owner).nextId, id + 1);
    this.protestors.push(p);
    // Over the cap: the oldest of this side's crowd goes home.
    const mine = this.liveProtestors().filter((q) => q.owner === owner);
    if (mine.length > this.protestorCap(owner)) {
      const oldest = mine.reduce((a, c) => (a.born <= c.born ? a : c));
      this.killProtestor(oldest, false);
    }
    return p;
  }

  private relaySpawns(owner: Owner, list: Protestor[]): void {
    if (!list.length) return;
    this.relay(owner, `ath-sp:${list.map((p) => `${p.id},${Math.round(p.x)},${Math.round(p.y)},${p.kind === 'thrower' ? 't' : 'b'}`).join(';')}`);
  }

  /** R: a bottle lobbed toward the cursor; the cloud opens where it lands. */
  doGas(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    let dx = tx - f.x;
    let dy = ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > GAS_REACH) { dx *= GAS_REACH / d; dy *= GAS_REACH / d; }
    const p = this.clamp(f.x + dx, f.y + dy, 10);
    const strong = this.martial(owner);
    this.gases.push({
      owner, x: p.x, y: p.y, sx: f.x, sy: f.y,
      born: this.now, landAt: this.now + GAS_FLIGHT_MS,
      r: splashOf(f, strong ? SWAT_GAS_R : GAS_R), strong, seed: Math.random() * 1000,
      nextTick: this.now + GAS_FLIGHT_MS + 200, builds: this.up(owner, 'r'), kettled: false,
    });
    this.avatar(owner)?.play('punch', Math.atan2(dy, dx));
    this.sfx(owner, 'grenade-throw', f.x, 1, 0.5);
  }

  /** F: three darts, 2° apart. */
  doTase(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const darts = this.focus(owner, 'phalanx') ? 1 : DARTS;
    for (let i = 0; i < darts; i++) {
      const a = ang + (i - (darts - 1) / 2) * DART_SPREAD;
      this.darts.push({
        owner, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16,
        vx: Math.cos(a) * DART_SPEED, vy: Math.sin(a) * DART_SPEED,
        travelled: 0, stuckIn: null, stuckP: null, stuckUntil: 0, dead: false, seed: Math.random() * 10,
      });
    }
    this.side(owner).shocks = 0;
    this.side(owner).shockAt = this.now + 700;
    const av = this.avatar(owner);
    av?.play('punch', ang);
    if (av instanceof AuthorityAvatar) av.taser = 1;
    if (this.martial(owner)) this.side(owner).chargedUntil = this.now + CHARGE_MS;
    this.sfx(owner, 'zap', f.x, 1.4, 0.5);
  }

  /** Q: Martial Law. */
  doMartialLaw(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const b = this.api.bounds;
    s.martialUntil = this.now + MARTIAL_MS;
    s.nextRevoAt = this.now + 900;
    s.light = s.lightTo = null;
    s.pickupBorn = this.now;
    s.pickupX = f.x;
    s.pickupY = f.y;
    s.pickupDir = f.x < b.centerX ? 1 : -1;
    this.nextFlybyAt = Math.min(this.nextFlybyAt || Infinity, this.now + 3200);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'engine', f.x, 0.55, 0.6);
    this.sfx(owner, 'status-buff', f.x, 0.8, 0.5);
  }

  // ── Shield Bash (Click+) ───────────────────────────────────────────────────

  /** Right click: lunge behind the shield, shoving whoever is in front. */
  startBash(owner: Owner, ang: number, told = false): boolean {
    const f = this.fighter(owner), s = this.side(owner);
    if (!told && (!this.up(owner, 'click') || this.now < s.bashAt || s.bash || this.shoves.has(f) || !this.alive(f) || !this.free(f) || this.stunned(f))) return false;
    s.bashAt = this.now + BASH_CD_MS;
    s.bash = { ang, until: this.now + BASH_MS, hit: new Set() };
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'dash', f.x, 0.8, 0.5);
    this.relay(owner, `ath-bh:${ang.toFixed(3)}`);
    return true;
  }

  private tickBash(owner: Owner): void {
    const s = this.side(owner), b = s.bash, f = this.fighter(owner);
    if (!b) return;
    if (this.now >= b.until || !this.alive(f)) { s.bash = null; return; }
    if (owner === 'npc' && !f.netGhost) (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(Math.cos(b.ang) * BASH_SPEED, Math.sin(b.ang) * BASH_SPEED);
    const x = f.x + Math.cos(b.ang) * BASH_REACH, y = f.y + Math.sin(b.ang) * BASH_REACH;
    for (const e of this.targetsOf(owner)) {
      if (b.hit.has(e) || Math.hypot(e.x - x, e.y - y) > this.bodyR(e) + 22) continue;
      b.hit.add(e);
      this.hurt(owner, e, BASH_DMG, x, y);
      this.shove(owner, e, b.ang, b.hit);
      this.flashShield(owner, x);
      this.sfx(owner, 'hit-heavy', e.x, 0.7, 0.6);
    }
    for (const p of this.liveProtestors()) {
      if (b.hit.has(p) || Math.hypot(p.x - x, p.y - y) > PROTESTOR_R + 22) continue;
      b.hit.add(p);
      this.damageProtestor(p, SLAM_CROWD_DMG);
      this.shoveProtestor(p, b.ang);
      this.sfx(owner, 'hit-medium', p.x, 0.8, 0.4);
    }
    for (const c of this.precinct.within(x, y, 20)) {
      if (c.owner === owner || b.hit.has(c)) continue;
      b.hit.add(c);
      this.precinct.damage(c, BASH_DMG, f);
      c.stunUntil = Math.max(c.stunUntil, this.now + SLAM_STUN_MS);
    }
  }

  private shoveProtestor(p: Protestor, ang: number): void {
    p.shoveUntil = this.now + SHOVE_MS;
    p.sx = Math.cos(ang) * SHOVE_SPEED;
    p.sy = Math.sin(ang) * SHOVE_SPEED;
  }

  /** Send a body flying. Whichever machine owns it flies it, and sees what it hits. */
  private shove(by: Owner, f: Fighter, ang: number, from: Set<object> | null): void {
    if (!this.simulates(by) || f.unstoppable) return;
    if (f.netGhost) { if (f === this.api.npc) this.relay(by, `ath-kb:${ang.toFixed(3)}`); return; }
    this.shoves.set(f, { by, vx: Math.cos(ang) * SHOVE_SPEED, vy: Math.sin(ang) * SHOVE_SPEED, until: this.now + SHOVE_MS, from });
  }

  private tickShoves(): void {
    const b = this.api.bounds;
    for (const [f, s] of this.shoves) {
      if (!this.alive(f) || this.now >= s.until || f.unstoppable) { this.shoves.delete(f); continue; }
      const r = this.bodyR(f) + 7, body = f.body as Phaser.Physics.Arcade.Body | null;
      const wall = (s.vx < -90 && (f.x - r <= b.left || body?.blocked.left)) || (s.vx > 90 && (f.x + r >= b.right || body?.blocked.right))
        || (s.vy < -90 && (f.y - r <= b.top || body?.blocked.up)) || (s.vy > 90 && (f.y + r >= b.bottom || body?.blocked.down));
      const into = this.liveProtestors().find((p) => !s.from?.has(p) && Math.hypot(p.x - f.x, p.y - f.y) <= PROTESTOR_R + this.bodyR(f) + 3);
      if (wall || into) {
        this.shoves.delete(f);
        body?.setVelocity(0, 0);
        if (into) { this.damageProtestor(into, SLAM_CROWD_DMG); into.stunUntil = Math.max(into.stunUntil, this.now + SLAM_STUN_MS); this.shoveProtestor(into, Math.atan2(s.vy, s.vx)); }
        this.stunTired(s.by, f, SLAM_STUN_MS);
        this.sfx(s.by, 'stone-slam', f.x, 1.1, 0.55);
        this.api.scene.cameras.main.shake(110, 0.005);
        continue;
      }
      if (f !== this.api.player) body?.setVelocity(s.vx, s.vy);
    }
  }

  // ── Paddy Wagon (E+) ───────────────────────────────────────────────────────

  private arrest(owner: Owner, p: Protestor, ang: number): void {
    const s = this.side(owner);
    this.cuff(owner, p);
    this.relay(owner, `ath-ar:${p.owner === owner ? 1 : 0}:${p.id}`);
    if (s.arrests < ARRESTS) return;
    s.arrests -= ARRESTS;
    // In from behind the officer, and out past wherever they are pointing.
    const f = this.fighter(owner), b = this.api.bounds, c = Math.cos(ang), n = Math.sin(ang);
    const run = (x: number, y: number, dx: number, dy: number): number => Math.min(
      dx > 0.001 ? (b.right - x) / dx : dx < -0.001 ? (b.left - x) / dx : Infinity, dy > 0.001 ? (b.bottom - y) / dy : dy < -0.001 ? (b.top - y) / dy : Infinity);
    const back = Math.max(0, run(f.x, f.y, -c, -n)) + 60;
    const x = f.x - c * back, y = f.y - n * back, left = back + Math.max(0, run(f.x, f.y, c, n)) + 70;
    this.callWagon(owner, x, y, ang, left);
    this.relay(owner, `ath-vn:${Math.round(x)}:${Math.round(y)}:${ang.toFixed(3)}:${Math.round(left)}`);
  }

  private cuff(owner: Owner, p: Protestor): void {
    this.protestors = this.protestors.filter((q) => q !== p);
    this.side(owner).arrests++;
    this.arrestFx.push({ owner, x: p.x, y: p.y, born: this.now });
    this.sfx(owner, 'chain', p.x, 1.5, 0.5);
  }

  private callWagon(owner: Owner, x: number, y: number, ang: number, left: number): void {
    this.wagons.push({ owner, x, y, ang, left, hit: new Set() });
    this.sfx(owner, 'train-horn', x, 1.5, 0.4);
    this.sfx(owner, 'engine', x, 1.2, 0.6);
  }

  private tickWagons(dt: number): void {
    for (const w of this.wagons) {
      const step = WAGON_SPEED * dt, c = Math.cos(w.ang), n = Math.sin(w.ang), [hl, hw] = VEHICLE.wagon;
      w.x += c * step; w.y += n * step; w.left -= step;
      const under = (x: number, y: number, r: number): number | null => {
        const u = (x - w.x) * c + (y - w.y) * n, v = -(x - w.x) * n + (y - w.y) * c;
        return Math.abs(u) <= hl + r && Math.abs(v) <= hw + r ? v : null;
      };
      for (const e of this.targetsOf(w.owner)) {
        const v = w.hit.has(e) ? null : under(e.x, e.y, this.bodyR(e));
        if (v === null) continue;
        w.hit.add(e);
        this.hurt(w.owner, e, WAGON_DMG, w.x, w.y);
        this.shove(w.owner, e, w.ang + (v < 0 ? -0.7 : 0.7), null);
        this.sfx(w.owner, 'crit', e.x, 0.7, 0.6);
        this.api.scene.cameras.main.shake(160, 0.007);
      }
      for (const p of this.liveProtestors()) {
        const v = w.hit.has(p) ? null : under(p.x, p.y, PROTESTOR_R);
        if (v === null) continue;
        w.hit.add(p);
        this.shoveProtestor(p, w.ang + (v < 0 ? -0.9 : 0.9));
        this.damageProtestor(p, WAGON_CROWD_DMG);
      }
      for (const k of this.precinct.live()) {
        if (k.owner === w.owner || k.kind === 'heli' || w.hit.has(k) || under(k.x, k.y, 14) === null) continue;
        w.hit.add(k);
        this.precinct.damage(k, WAGON_CROWD_DMG, this.fighter(w.owner));
      }
    }
    this.wagons = this.wagons.filter((w) => w.left > 0);
  }

  // ── Kettling (R+) ──────────────────────────────────────────────────────────

  /** The cloud R would fence in now, or null. */
  kettleTarget(owner: Owner): Gas | null {
    if (!this.up(owner, 'r')) return null;
    return [...this.gases].reverse().find((g) => g.owner === owner && !g.kettled && this.now >= g.landAt) ?? null;
  }

  doKettle(owner: Owner, told = false): boolean {
    const g = told ? [...this.gases].reverse().find((q) => q.owner === owner && !q.kettled) : this.kettleTarget(owner);
    if (!g || (!told && !this.free(this.fighter(owner)))) return false;
    g.kettled = true;
    // The gas lasts at least as long as the fence does.
    g.landAt = Math.max(Math.min(g.landAt, this.now), this.now + KETTLE_MS - GAS_LIFE_MS);
    const held = new Set(this.targetsOf(owner).filter((e) => Math.hypot(e.x - g.x, e.y - g.y) <= g.r));
    this.kettles.push({ owner, x: g.x, y: g.y, r: g.r, born: this.now, until: this.now + KETTLE_MS, held });
    this.avatar(owner)?.play('slam');
    this.sfx(owner, 'clang', g.x, 0.7, 0.6);
    this.sfx(owner, 'shield-up', g.x, 0.8, 0.5);
    this.relay(owner, 'ath-kt');
    return true;
  }

  private tickKettles(): void {
    this.kettles = this.kettles.filter((k) => this.now < k.until && this.gases.some((g) => g.kettled && g.x === k.x && g.y === k.y));
    for (const k of this.kettles) for (const f of k.held) {
      if (!this.alive(f)) { k.held.delete(f); continue; }
      if (f.netGhost || f.unstoppable) continue;
      const dx = f.x - k.x, dy = f.y - k.y, d = Math.hypot(dx, dy), room = Math.max(10, k.r - this.bodyR(f));
      if (d <= room) continue;
      if (d > k.r + KETTLE_SLIP) { k.held.delete(f); continue; }
      this.place(f, k.x + (dx / d) * room, k.y + (dy / d) * room);
    }
  }

  /** Put a body somewhere without the physics adding this step on top of it. */
  private place(f: Fighter, x: number, y: number): void {
    f.setPosition(x, y);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    body.updateFromGameObject();
    body.prevFrame.copy(body.position);
  }

  // ── Live Wire (F+) ─────────────────────────────────────────────────────────

  /** Darts still hooked into something, with their wires whole. */
  hooked(owner: Owner): Dart[] {
    if (!this.up(owner, 'f') || this.side(owner).shocks >= SHOCKS) return [];
    return this.darts.filter((d) => d.owner === owner && !d.dead && (d.stuckIn || d.stuckP));
  }

  /** F again: a shock down every wire, leaping on to whoever stands near. */
  doShock(owner: Owner, told = false): boolean {
    const s = this.side(owner), wires = this.hooked(owner);
    if (!wires.length || (!told && (this.now < s.shockAt || !this.free(this.fighter(owner))))) return false;
    s.shockAt = this.now + SHOCK_EVERY_MS;
    s.shocks++;
    this.relay(owner, 'ath-lw');
    const av = this.avatar(owner);
    av?.play('punch', this.aimOf(owner));
    if (av instanceof AuthorityAvatar) av.taser = 1;
    const count = new Map<Fighter | Protestor, number>();
    for (const d of wires) { const on = (d.stuckIn ?? d.stuckP)!; count.set(on, (count.get(on) ?? 0) + 1); }
    const struck = new Set<object>(count.keys());
    for (const [on, n] of count) {
      const dmg = SHOCK_DMG + SHOCK_PER_DART * n;
      if ('owner' in on) { this.damageProtestor(on, dmg * 2); on.stunUntil = Math.max(on.stunUntil, this.now + SHOCK_STUN_MS); } else if (this.simulates(owner)) { this.hurt(owner, on, dmg, on.x, on.y); this.stunTired(owner, on, SHOCK_STUN_MS); }
      const leap = (q: { x: number; y: number }, r: number): boolean => {
        if (struck.has(q) || Math.hypot(q.x - on.x, q.y - on.y) > SHOCK_JUMP + r) return false;
        struck.add(q);
        this.arcFx.push({ x0: on.x, y0: on.y, x1: q.x, y1: q.y, born: this.now, seed: Math.random() * 50 });
        return true;
      };
      for (const e of this.targetsOf(owner)) if (leap(e, this.bodyR(e)) && this.simulates(owner)) { this.hurt(owner, e, SHOCK_JUMP_DMG, on.x, on.y); this.stunTired(owner, e, SHOCK_STUN_MS); }
      for (const p of this.liveProtestors()) if (leap(p, PROTESTOR_R)) { this.damageProtestor(p, SHOCK_JUMP_DMG * 2); p.stunUntil = Math.max(p.stunUntil, this.now + SHOCK_STUN_MS); }
      this.sfx(owner, 'plasma-arc', on.x, 1.2, 0.5);
    }
    if (s.shocks >= SHOCKS) for (const d of wires) d.stuckUntil = Math.min(d.stuckUntil, this.now + 250);
    return true;
  }

  // ── Air Support (Q+) ───────────────────────────────────────────────────────

  private tickLight(owner: Owner, dt: number): void {
    const s = this.side(owner), started = s.martialUntil - MARTIAL_MS;
    if (!this.martial(owner) || !this.up(owner, 'q') || this.now < started + LIGHT_AFTER_MS) { s.light = null; return; }
    const f = this.fighter(owner), ptr = this.api.pointer;
    const tg = owner === 'player' ? { x: ptr.worldX, y: ptr.worldY } : f.netGhost || this.api.isInvasion ? s.lightTo : this.nearestOf(this.targetsOf(owner), f.x, f.y);
    if (!s.light) { s.light = { x: f.x, y: f.y }; this.sfx(owner, 'light-beam', f.x, 0.7, 0.5); }
    if (!tg) return;
    const at = this.clamp(tg.x, tg.y, 10), d = Math.hypot(at.x - s.light.x, at.y - s.light.y), step = Math.min(d, LIGHT_SPEED * dt);
    if (d > 0.5) { s.light.x += ((at.x - s.light.x) / d) * step; s.light.y += ((at.y - s.light.y) / d) * step; }
  }

  /** In `owner`'s searchlight. */
  private lit(owner: Owner, f: Fighter): boolean {
    const l = this.side(owner).light;
    return !!l && Math.hypot(f.x - l.x, f.y - l.y) <= LIGHT_R + this.bodyR(f) * 0.5;
  }

  /** Q again: the helicopter rakes the ground under its light and takes the SWAT officer home. */
  doStrafe(owner: Owner, told?: { x: number; y: number; ang: number; mult: number }): boolean {
    const s = this.side(owner), f = this.fighter(owner), l = s.light;
    if (!told && (!l || !this.martial(owner) || !this.free(f))) return false;
    const ang = told?.ang ?? (Math.hypot(l!.x - f.x, l!.y - f.y) > 4 ? Math.atan2(l!.y - f.y, l!.x - f.x) : this.aimOf(owner));
    const x = told?.x ?? l!.x, y = told?.y ?? l!.y, mult = told?.mult ?? 1 + STRAFE_EARLY * ((s.martialUntil - this.now) / MARTIAL_MS);
    this.strafes.push({ owner, x: x - Math.cos(ang) * STRAFE_LEN / 2, y: y - Math.sin(ang) * STRAFE_LEN / 2, ang, born: this.now, fired: 0, mult });
    s.martialUntil = this.now;
    s.light = null;
    this.sfx(owner, 'engine', x, 0.8, 0.7);
    this.relay(owner, `ath-sf:${Math.round(x)}:${Math.round(y)}:${ang.toFixed(3)}:${mult.toFixed(2)}`);
    return true;
  }

  private tickStrafes(): void {
    for (const r of this.strafes) {
      const want = Math.min(STRAFE_ROUNDS, Math.floor(((this.now - r.born) / STRAFE_MS) * STRAFE_ROUNDS) + 1);
      while (r.fired < want) {
        const u = (r.fired / (STRAFE_ROUNDS - 1)) * STRAFE_LEN, off = r.fired % 2 ? 11 : -11;
        const x = r.x + Math.cos(r.ang) * u - Math.sin(r.ang) * off, y = r.y + Math.sin(r.ang) * u + Math.cos(r.ang) * off;
        r.fired++;
        this.strafeFx.push({ x, y, born: this.now, seed: r.fired });
        this.sfx(r.owner, 'musket', x, 1.8, 0.3);
        const rad = splashOf(this.fighter(r.owner), STRAFE_R);
        for (const e of this.targetsOf(r.owner)) if (Math.hypot(e.x - x, e.y - y) <= rad + this.bodyR(e) * 0.5) this.hurt(r.owner, e, Math.round(STRAFE_DMG * r.mult), x, y);
        for (const p of this.liveProtestors()) if (Math.hypot(p.x - x, p.y - y) <= rad) this.damageProtestor(p, STRAFE_DMG);
        for (const c of this.precinct.within(x, y, rad)) if (c.owner !== r.owner) this.precinct.damage(c, STRAFE_DMG, this.fighter(r.owner));
      }
    }
    this.strafes = this.strafes.filter((r) => this.now - r.born < STRAFE_MS + 700);
  }

  // ── Rap Sheet and Embolden (mastery) ───────────────────────────────────────

  /** `f` broke the law in front of a mastered officer. */
  private offend(owner: Owner, f: Fighter | null, what: Offence): void {
    if (f && this.mastered(owner) && f !== this.fighter(owner) && this.targetsOf(owner).includes(f)) this.precinct.offend(owner, f, what);
  }

  /** Whoever most likely did something to `at`, when nothing says who: the only enemy, or the nearest. */
  private suspect(owner: Owner, at: { x: number; y: number }): Fighter | null { return this.nearestOf(this.targetsOf(owner), at.x, at.y); }

  private tickSheet(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!f) return;
    // Our own riot's blows are not assault on an officer by the enemy.
    if (s.lastHp > 0 && s.lastHp - f.hp > s.riotHurt + 0.5) this.offend(owner, this.suspect(owner, f), 'assault');
    s.lastHp = f.hp;
    s.riotHurt = 0;
  }

  /** Ultimates are heard as they are cast. */
  private syncEars(): void {
    const want = new Set<Fighter>();
    for (const o of BOTH) if (this.mastered(o)) for (const f of this.targetsOf(o)) want.add(f);
    for (const [f, fn] of this.castEars) if (!want.has(f)) { f.off('cast', fn); this.castEars.delete(f); }
    for (const f of want) {
      if (this.castEars.has(f)) continue;
      const fn = (id: string): void => {
        if (!f.element?.abilities.some((a) => a.id === id && (a.isUltimate || a.displayKey === 'Q'))) return;
        for (const o of BOTH) this.offend(o, f, 'ultimate');
      };
      f.on('cast', fn);
      this.castEars.set(f, fn);
    }
  }

  /** C: baton on shield. Us: harder and faster. Everything else near, whoever's it is: faster. */
  doEmbolden(owner: Owner, told = false): boolean {
    const f = this.fighter(owner), s = this.side(owner), now = this.now;
    if (!told && (!this.hasEmbolden(owner) || now < s.boldAt || !this.alive(f) || !this.free(f) || this.stunned(f))) return false;
    s.boldAt = now + BOLD_CD_MS * f.cooldownMult;
    s.boldUntil = now + BOLD_MS;
    const r = splashOf(f, BOLD_R), near = (q: { x: number; y: number }): boolean => Math.hypot(q.x - f.x, q.y - f.y) <= r;
    for (const b of new Set<Fighter>([f, this.api.player, this.api.npc, ...this.api.enemies])) if (this.alive(b) && (b === f || near(b))) this.victim(b).rageUntil = now + BOLD_MS;
    for (const p of this.liveProtestors()) if (near(p)) p.rageUntil = now + BOLD_MS;
    for (const c of this.precinct.live()) if (near(c)) c.rageUntil = now + BOLD_MS;
    this.boldFx.push({ x: f.x, y: f.y, r, born: now, seed: Math.random() * 6 });
    this.avatar(owner)?.play('clap');
    s.shieldFlashAt = now;
    this.sfx(owner, 'anvil', f.x, 1.3, 0.6);
    this.sfx(owner, 'roar', f.x, 0.9, 0.5);
    this.api.scene.cameras.main.shake(140, 0.005);
    this.relay(owner, 'ath-em');
    return true;
  }

  private tickTray(): void {
    const me = this.api.player, now = this.now, rage = me ? this.victims.get(me)?.rageUntil ?? 0 : 0;
    this.api.setStatusIndicator('ath-bold', now < rage ? (this.bold('player')
      ? { name: 'Emboldened', emoji: '💢', color: RAGE, until: rage, description: '30% more damage and 35% faster. Everything that was near you is faster too.' }
      : { name: 'Angry', emoji: '💢', color: RAGE, until: rage, description: 'An officer wound you up: you are 35% faster.' }) : null);
    const stars = me ? this.precinct.starsOn('npc', me) : 0;
    this.api.setStatusIndicator('ath-wanted', stars ? {
      name: 'Wanted', emoji: '⭐', color: 0xffd23a, count: stars, description: 'The police are after you, and their slows and stuns are stronger on you. Stop breaking the law for 6 seconds and it starts to wear off.',
    } : null);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.authoritySlowMult = 1;
    this.slowed.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.protestors = [];
    this.thrown = [];
    this.gases = [];
    this.darts = [];
    this.flybys = [];
    this.flashes = [];
    this.nextFlybyAt = 0;
    this.victims.clear();
    for (const [f, fn] of this.castEars) f.off('cast', fn);
    this.castEars.clear();
    this.precinct.reset();
    this.shoves.clear();
    this.wagons = []; this.kettles = []; this.strafes = [];
    this.arrestFx = []; this.arcFx = []; this.strafeFx = []; this.boldFx = [];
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
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AuthorityAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAuthority('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAuthority('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAuthority('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAuthority('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAuthority('player') || this.isAuthority('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.protestors.length || this.thrown.length || this.gases.length || this.darts.length
      || this.flybys.length || this.flashes.length || this.slowed.size || this.victims.size || this.precinct.busy || this.wagons.length || this.strafes.length || this.castEars.size
      || BOTH.some((o) => this.side(o).pickupBorn || this.side(o).swings.length));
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

    this.syncEars();
    for (const owner of BOTH) {
      this.tickBash(owner);
      this.tickLight(owner, dt);
      if (this.mastered(owner)) this.tickSheet(owner);
      const s = this.side(owner);
      s.swings = s.swings.filter((w) => now - w.born < BATON_FX_MS);
      if (s.pickupBorn && now - s.pickupBorn > PICKUP_MS) s.pickupBorn = 0;
      // Martial Law: revolutionaries keep turning up.
      if (this.martial(owner) && this.simulates(owner) && now >= s.nextRevoAt) {
        s.nextRevoAt = now + REVO_SPAWN_MS;
        this.relaySpawns(owner, [this.spawnProtestor(owner, Math.random() < 0.55 ? 'thrower' : 'brawler')]);
      }
    }

    this.tickShieldBlocks(dt);
    this.tickGas();
    this.tickProtestors(dt);
    this.tickThrown(dt);
    this.tickDarts(dt);
    this.tickSoak();
    this.tickSlows(dt);
    this.tickShoves();
    this.tickWagons(dt);
    this.tickKettles();
    this.tickStrafes();
    this.precinct.update(dt, (o) => this.mastered(o) || (o === 'npc' && this.isAuthority('npc') && !this.simulates('npc')));
    this.holdStunned();
    this.tickTray();
    this.arrestFx = this.arrestFx.filter((f) => now - f.born < ARREST_FX_MS);
    this.arcFx = this.arcFx.filter((f) => now - f.born < ARC_MS);
    this.strafeFx = this.strafeFx.filter((f) => now - f.born < 380);
    this.boldFx = this.boldFx.filter((f) => now - f.born < BOLD_FX_MS);
    this.tickFlybys();
    this.tickSync();
    this.flashes = this.flashes.filter((f) => now - f.born < FLASH_FX_MS);

    this.protestors = this.protestors.filter((p) => !p.diedAt || now - p.diedAt < DEATH_MS);
    this.draw();
    this.updateAvatars(delta);
  }

  private nearestOf(list: Fighter[], x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private liveProtestors(): Protestor[] { return this.protestors.filter((p) => !p.diedAt); }

  /** Protestor health is decided by the summoner's sim only. */
  private damageProtestor(p: Protestor, dmg: number): void {
    if (p.diedAt || dmg <= 0) return;
    p.hitAt = this.now;
    if (!this.simulates(p.owner)) return;
    p.hp -= dmg;
    if (p.hp <= 0) this.killProtestor(p);
  }

  private killProtestor(p: Protestor, relay = true): void {
    if (p.diedAt) return;
    p.diedAt = this.now;
    p.hp = 0;
    this.sfx(p.owner, 'hit-medium', p.x, 0.8, 0.35);
    if (relay && this.simulates(p.owner)) this.relay(p.owner, `ath-dx:${p.id}`);
  }

  /** Enemy projectiles that meet a riot shield stop there (both sims). */
  private tickShieldBlocks(_dt: number): void {
    const group = this.api.projectiles;
    if (!group || !BOTH.some((o) => this.isAuthority(o))) return;
    for (const obj of group.getChildren()) this.blocksProjectile(obj as Projectile);
  }

  /**
   * KitModule hook, also the per-frame sweep: an enemy shot that meets a riot shield stops there.
   * Called from the physics overlap too, so a shot that reaches the shield and the body in the
   * same step is caught before the hit lands. Tests the path the body moved this step, at the
   * shot's own size.
   */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    const holder: Owner = p.isFromPlayer ? 'npc' : 'player';
    if (!this.isAuthority(holder)) return false;
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
    const px = p.x - (body?.deltaX() ?? 0);
    const py = p.y - (body?.deltaY() ?? 0);
    if (!this.shieldStops(holder, px, py, p.x, p.y, r)) return false;
    this.flashShield(holder, p.x);
    p.setActive(false).setVisible(false);
    body?.stop();
    return true;
  }

  private tickGas(): void {
    const now = this.now;
    this.gases = this.gases.filter((g) => now - g.landAt < GAS_LIFE_MS);
    for (const g of this.gases) {
      if (now < g.landAt) continue;
      if (now >= g.nextTick) {
        g.nextTick = now + GAS_TICK_MS;
        const dmg = g.strong ? SWAT_GAS_TICK_DMG : GAS_TICK_DMG;
        for (const e of this.targetsOf(g.owner)) {
          if (Math.hypot(e.x - g.x, e.y - g.y) <= g.r + this.bodyR(e) * 0.5) { this.hurt(g.owner, e, dmg, g.x, g.y, true, true); this.stat(g.owner, 'gasHits'); }
        }
        for (const p of this.liveProtestors()) {
          if (Math.hypot(p.x - g.x, p.y - g.y) <= g.r) this.damageProtestor(p, dmg);
        }
      }
    }
  }

  /** The cloud a point stands in (the strongest), or null. */
  private gasAt(x: number, y: number, pad: number, enemyOf?: Owner): Gas | null {
    let best: Gas | null = null;
    for (const g of this.gases) {
      if (this.now < g.landAt) continue;
      if (enemyOf !== undefined && g.owner !== enemyOf) continue;
      if (Math.hypot(x - g.x, y - g.y) > g.r + pad) continue;
      if (!best || (g.strong && !best.strong)) best = g;
    }
    return best;
  }

  private tickProtestors(dt: number): void {
    const now = this.now;
    const crowd = this.crowd();
    const live = this.liveProtestors();
    for (const p of live) {
      // Martial Law turns the crowd into revolutionaries (and back when it lifts).
      const revo = this.martial(p.owner);
      if (revo !== p.revo) {
        const st = STATS[p.kind][revo ? 'revo' : 'calm'];
        const maxHp = st.hp * GRAFT_HP_MULT ** graftStacks(p);
        p.hp = (p.hp / p.maxHp) * maxHp;
        p.maxHp = maxHp;
        p.revo = revo;
      }
      const st = STATS[p.kind][p.revo ? 'revo' : 'calm'];
      // Air Support: the crowd goes for whoever is in the light, and nobody else.
      const inLight = this.side(p.owner).light ? this.targetsOf(p.owner).filter((f) => this.lit(p.owner, f)) : [];
      if (p.onLit !== !!inLight.length) { p.onLit = !p.onLit; p.retargetAt = 0; }
      const pool = p.onLit ? inLight : this.spares(p) ? crowd.filter((f) => f !== this.fighter(p.owner)) : crowd;
      if (now >= p.retargetAt || !this.alive(p.target) || !pool.includes(p.target)) {
        p.retargetAt = now + RETARGET_MS;
        p.target = this.nearestOf(pool, p.x, p.y);
      }
      if (now < p.shoveUntil) {
        const at = this.clamp(p.x + p.sx * dt, p.y + p.sy * dt, PROTESTOR_R);
        if (Math.hypot(at.x - p.x - p.sx * dt, at.y - p.y - p.sy * dt) > 1) { p.shoveUntil = 0; p.stunUntil = Math.max(p.stunUntil, now + SLAM_STUN_MS); }
        p.x = at.x; p.y = at.y;
        continue;
      }
      if (now < p.stunUntil) { p.fleeing = false; continue; }

      let slow = now < p.slowUntil ? CRIPPLE_SLOW : 0;
      const gas = this.gasAt(p.x, p.y, GAS_FLEE_PAD);
      p.fleeing = !!gas;
      if (gas) slow = Math.max(slow, gas.strong ? SWAT_GAS_SLOW : GAS_SLOW);
      const speed = st.speed * (1 - slow) * (p.fleeing ? 1.15 : 1) * (this.rallied(p) ? RALLY_SPEED : 1) * (now < p.rageUntil ? BOLD_SPEED : 1);
      let mx = 0;
      let my = 0;
      const tg = p.target;
      if (gas) {
        // Run from the cloud.
        const a = Math.atan2(p.y - gas.y, p.x - gas.x);
        mx = Math.cos(a);
        my = Math.sin(a);
        p.facing = a;
      } else if (tg) {
        const d = Math.hypot(tg.x - p.x, tg.y - p.y) - this.bodyR(tg);
        p.facing = Math.atan2(tg.y - p.y, tg.x - p.x);
        if (p.kind === 'brawler') {
          if (d > st.reach - 4) { mx = Math.cos(p.facing); my = Math.sin(p.facing); }
        } else if (d > st.reach * 0.85) {
          mx = Math.cos(p.facing); my = Math.sin(p.facing);
        } else if (d < st.reach * 0.45) {
          mx = -Math.cos(p.facing); my = -Math.sin(p.facing);
        }
      }
      // Keep a little room from the rest of the crowd.
      for (const q of live) {
        if (q === p) continue;
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < PROTESTOR_R * 2) { mx += (dx / d) * 0.6; my += (dy / d) * 0.6; }
      }
      const m = Math.hypot(mx, my);
      if (m > 0.01) {
        const pt = this.clamp(p.x + (mx / m) * speed * dt, p.y + (my / m) * speed * dt, PROTESTOR_R);
        p.x = pt.x;
        p.y = pt.y;
        p.walkT += dt * (speed / 90);
      }

      // Attack: a swing in reach, or a throw (a three-round burst for a revolutionary's rifle).
      if (p.fleeing || !tg || now - p.born < FADE_IN_MS) continue;
      const d = Math.hypot(tg.x - p.x, tg.y - p.y) - this.bodyR(tg);
      if (p.burstLeft > 0 && now >= p.burstNext) {
        p.burstLeft--;
        p.burstNext = now + st.gap;
        this.throwAt(p, tg, st);
      }
      if (now < p.nextAttack || d > st.reach) continue;
      p.nextAttack = now + st.every * (0.85 + Math.random() * 0.3);
      p.attackAt = now;
      // Attacking inside gas: the extra slow.
      if (gas) p.slowUntil = Math.max(p.slowUntil, now + GAS_ATTACK_SLOW_MS);
      if (p.kind === 'brawler') {
        const mult = tg === this.fighter(p.owner) ? SUMMONER_MULT : 1;
        if (tg !== this.fighter(p.owner)) this.stat(p.owner, 'riotHits');
        this.hurt(p.owner, tg, st.dmg * mult * graftDamageMult(p) * (this.rallied(p) ? RALLY_DMG : 1), p.x, p.y, false);
        this.sfx(p.owner, 'hit-medium', p.x, p.revo ? 1.1 : 0.9, 0.35);
      } else {
        this.throwAt(p, tg, st);
        if (st.burst > 1) { p.burstLeft = st.burst - 1; p.burstNext = now + st.gap; }
      }
    }
  }

  private throwAt(p: Protestor, tg: Fighter, st: ProtestorStats): void {
    const lead = p.revo ? 0 : 0.18;
    const body = tg.body as Phaser.Physics.Arcade.Body | null;
    const ax = tg.x + (body?.velocity.x ?? 0) * lead;
    const ay = tg.y + (body?.velocity.y ?? 0) * lead;
    const a = Math.atan2(ay - p.y, ax - p.x) + (Math.random() - 0.5) * (p.revo ? 0.08 : 0.16);
    const kinds: ThrowKind[] = ['bottle', 'brick', 'shoe'];
    const kind: ThrowKind = p.revo ? 'bullet' : kinds[Math.floor(p.seed) % 3];
    this.thrown.push({
      owner: p.owner, kind,
      x: p.x + Math.cos(a) * 12, y: p.y + Math.sin(a) * 12,
      vx: Math.cos(a) * st.throwSpeed, vy: Math.sin(a) * st.throwSpeed,
      dmg: st.dmg * graftDamageMult(p) * (this.rallied(p) ? RALLY_DMG : 1), until: this.now + (st.reach * 1.4 / st.throwSpeed) * 1000, spin: Math.random() * 6,
      turned: this.spares(p),
    });
    p.attackAt = this.now;
    this.sfx(p.owner, p.revo ? 'musket' : 'whoosh', p.x, p.revo ? 1.4 : 1.3, p.revo ? 0.3 : 0.25);
  }

  private tickThrown(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    const keep: Thrown[] = [];
    const crowd = this.crowd();
    for (const u of this.thrown) {
      const px = u.x;
      const py = u.y;
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      u.spin += dt * 14;
      if (now >= u.until || u.x < b.left || u.x > b.right || u.y < b.top || u.y > b.bottom) continue;
      // Riot shields stop junk and bullets alike.
      const blocker = BOTH.find((o) => this.shieldStops(o, px, py, u.x, u.y, 3));
      if (blocker) { this.flashShield(blocker, u.x); continue; }
      let hit = false;
      for (const f of crowd) {
        if (u.turned && f === this.fighter(u.owner)) continue;
        if (Math.hypot(f.x - u.x, f.y - u.y) > this.bodyR(f) + 5) continue;
        const mult = f === this.fighter(u.owner) ? SUMMONER_MULT : 1;
        if (mult === 1 && !u.police) this.stat(u.owner, 'riotHits');
        this.hurt(u.owner, f, u.dmg * mult, u.x, u.y, false);
        hit = true;
        break;
      }
      if (!hit) keep.push(u);
    }
    this.thrown = keep;
  }

  /** Riot Act: a dart at (x, y) inside its side's own cloud sets the cloud off. */
  private igniteGas(owner: Owner, x: number, y: number): void {
    const g = this.gases.find((q) => q.owner === owner && this.now >= q.landAt && Math.hypot(x - q.x, y - q.y) <= q.r);
    if (!g) return;
    this.gases.splice(this.gases.indexOf(g), 1);
    this.flashes.push({ owner, x: g.x, y: g.y, r: g.r, born: this.now });
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - g.x, e.y - g.y) <= g.r + this.bodyR(e) * 0.5) this.hurt(owner, e, FLASH_DMG, g.x, g.y);
    }
    for (const p of this.liveProtestors()) if (Math.hypot(p.x - g.x, p.y - g.y) <= g.r) this.damageProtestor(p, FLASH_DMG);
    this.sfx(owner, 'explosion-medium', g.x, 1.2, 0.6);
    this.api.scene.cameras.main.shake(160, 0.006);
  }

  private tickDarts(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const d of this.darts) {
      if (d.dead) continue;
      if (d.stuckIn || d.stuckP) {
        const on = d.stuckIn ?? d.stuckP!, f = this.fighter(d.owner), dead = d.stuckIn ? !this.alive(d.stuckIn) : !!d.stuckP?.diedAt || !this.protestors.includes(d.stuckP!);
        if (now >= d.stuckUntil || (this.up(d.owner, 'f') && (dead || Math.hypot(on.x - f.x, on.y - f.y) > HOOK_RANGE))) { d.dead = true; d.stuckUntil = now + 250; }
        else if (d.stuckIn) { d.x = d.stuckIn.x; d.y = d.stuckIn.y; }
        else if (d.stuckP) { d.x = d.stuckP.x; d.y = d.stuckP.y; }
        continue;
      }
      const px = d.x;
      const py = d.y;
      const step = DART_SPEED * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.travelled += step;
      if (d.travelled > DART_RANGE || d.x < b.left || d.x > b.right || d.y < b.top || d.y > b.bottom) {
        d.dead = true;
        d.stuckUntil = now + 250;
        continue;
      }
      const other: Owner = d.owner === 'player' ? 'npc' : 'player';
      if (this.shieldStops(other, px, py, d.x, d.y, 2)) { this.flashShield(other, d.x); d.dead = true; d.stuckUntil = now + 250; continue; }
      const flash = this.focus(d.owner, 'riotact');
      if (flash) this.igniteGas(d.owner, d.x, d.y);
      const stunMs = flash ? FLASH_STUN_MS : DART_STUN_MS;
      let hitF: Fighter | null = null;
      for (const e of this.targetsOf(d.owner)) {
        if (Math.hypot(e.x - d.x, e.y - d.y) <= this.bodyR(e) + 2) { hitF = e; break; }
      }
      if (hitF) {
        const v = this.victim(hitF);
        // Darts on one body stack.
        const ms = Math.max(0, v.taseUntil - now) + stunMs;
        if (this.simulates(d.owner)) this.stun(d.owner, hitF, ms);
        else v.taseUntil = now + ms;
        d.stuckIn = hitF;
        d.stuckUntil = now + Math.max(ms, this.up(d.owner, 'f') ? HOOK_MS : 0);
        this.stat(d.owner, 'dartHits');
        this.sfx(d.owner, 'status-shock', hitF.x, 1, 0.5);
        continue;
      }
      const hp = this.liveProtestors().find((p) => Math.hypot(p.x - d.x, p.y - d.y) <= PROTESTOR_R + 2);
      // An enemy officer's own police can be tased too.
      const cop = hp ? undefined : this.precinct.within(d.x, d.y, 2).find((c) => c.owner !== d.owner);
      if (cop) { cop.stunUntil = Math.max(cop.stunUntil, now) + stunMs; d.dead = true; d.stuckUntil = now + 250; continue; }
      if (hp) {
        hp.stunUntil = Math.max(hp.stunUntil, now) + stunMs;
        d.stuckP = hp;
        d.stuckUntil = this.up(d.owner, 'f') ? now + HOOK_MS : hp.stunUntil;
        this.damageProtestor(hp, 1);
      }
    }
    this.darts = this.darts.filter((d) => !d.dead || now < d.stuckUntil);
  }

  /** Any shot that crosses a protestor stops on him; blasts reach him through `notifyAoeDamage`. */
  private tickSoak(): void {
    const group = this.api.projectiles;
    if (!group || (!this.protestors.length && !this.precinct.cops.length)) return;
    const live = this.liveProtestors();
    for (const obj of group.getChildren()) {
      const pr = obj as Projectile;
      if (!pr.active || pr.isHeal) continue;
      for (const p of live) {
        if (Math.abs(pr.x - p.x) > PROTESTOR_R + 4 || Math.abs(pr.y - p.y) > PROTESTOR_R + 4) continue;
        if (Math.hypot(pr.x - p.x, pr.y - p.y) > PROTESTOR_R + 4) continue;
        this.damageProtestor(p, pr.damage);
        for (const o of BOTH) if ((o === 'player') !== pr.isFromPlayer) this.offend(o, this.suspect(o, pr), 'riot');
        pr.destroy();
        break;
      }
      if (pr.active && this.precinct.soak(pr, (o) => this.suspect(o, pr))) pr.destroy();
    }
  }

  /** Ruin's spikes and Gravity's Harvest: enemy protestors in the circle go down. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const p of this.liveProtestors()) {
      if (p.owner === exceptOwner || Math.hypot(p.x - x, p.y - y) > radius + PROTESTOR_R) continue;
      report?.(p.x, p.y);
      this.killProtestor(p, false);
      n++;
    }
    for (const c of this.precinct.within(x, y, radius)) {
      if (c.owner === exceptOwner) continue;
      report?.(c.x, c.y);
      this.precinct.kill(c);
      n++;
    }
    return n;
  }

  /**
   * Splice's Graft: enemy protestors in the circle are turned — they change hands (fresh id on the
   * caster's side) and from then on go for the caster's enemies only. The caster's own get tougher
   * and hit harder (blows and throws).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const p of this.liveProtestors()) {
      if (Math.hypot(p.x - x, p.y - y) > radius + PROTESTOR_R) continue;
      if (p.owner !== caster) {
        if (!dryRun) {
          p.owner = caster;
          p.id = this.side(caster).nextId++;
          p.turned = true;
          p.target = null;
          p.retargetAt = 0;
          p.burstLeft = 0;
        }
        report?.(p.x, p.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(p) >= GRAFT_MAX_STACKS) continue;
        report?.(p.x, p.y, false);
        n++;
      } else if (graftBoost(p)) {
        p.maxHp *= GRAFT_HP_MULT;
        p.hp *= GRAFT_HP_MULT;
        report?.(p.x, p.y, false);
        n++;
      }
    }
    for (const c of this.precinct.within(x, y, radius)) {
      const how = this.precinct.graft(c, caster, !!dryRun);
      if (!how) continue;
      report?.(c.x, c.y, how === 'turned');
      n++;
    }
    return n;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const p of this.liveProtestors()) {
      if (Math.hypot(p.x - x, p.y - y) > radius + PROTESTOR_R) continue;
      this.damageProtestor(p, damage);
      const o: Owner = attacker === 'player' ? 'npc' : 'player';
      this.offend(o, this.suspect(o, p), 'riot');
    }
    for (const c of this.precinct.within(x, y, radius)) if (c.owner !== attacker) this.precinct.damage(c, damage, this.suspect(c.owner, c));
  }

  /** Writes `authoritySlowMult` on every body this machine owns: Cripple, the gas, and the gas's after-attack slow. */
  private tickSlows(dt: number): void {
    const now = this.now;
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies]);
    const touched = new Set<Fighter>();
    for (const f of bodies) {
      if (!f?.active || f.netGhost) continue;
      // Gas thrown by this body's enemies (the player's enemies are the npc side and the husks).
      const enemyOwner: Owner | null = f === this.api.player ? 'npc' : (f === this.api.npc && this.api.isInvasion) ? null : 'player';
      const gas = enemyOwner ? this.gasAt(f.x, f.y, this.bodyR(f) * 0.5, enemyOwner) : null;
      const light = !!enemyOwner && this.lit(enemyOwner, f);
      const v = this.victims.get(f);
      if (!gas && !light && !v) continue;
      const vv = v ?? this.victim(f);
      // Casting inside the cloud: the extra slow.
      if (vv.stamp !== f.lastStampAt) {
        vv.stamp = f.lastStampAt;
        if (gas) { vv.attackSlowUntil = now + GAS_ATTACK_SLOW_MS; if (enemyOwner) this.offend(enemyOwner, f, 'gas'); }
      }
      // Kettling: it gets worse the longer they stay in.
      vv.gasS = gas?.builds ? vv.gasS + dt : 0;
      const worse = 1 + (enemyOwner ? STAR_SLOW * this.precinct.starsOn(enemyOwner, f) : 0);
      const slow = (k: number): void => { mult *= 1 - Math.min(0.9, k * worse); };
      let mult = 1;
      if (now < vv.crippleUntil) slow(CRIPPLE_SLOW);
      if (gas) slow((gas.strong ? SWAT_GAS_SLOW : GAS_SLOW) + Math.min(GAS_BUILD_MAX, vv.gasS * GAS_BUILD_PER_S));
      if (now < vv.attackSlowUntil) slow(gas?.strong ? SWAT_GAS_ATTACK_SLOW : GAS_ATTACK_SLOW);
      if (light) slow(LIGHT_SLOW);
      if (f.unstoppable) mult = 1;
      if (now < vv.rageUntil) mult *= BOLD_SPEED;
      f.authoritySlowMult = mult;
      this.slowed.add(f);
      touched.add(f);
      if (!gas && !light && this.over(vv)) this.victims.delete(f);
    }
    for (const f of this.slowed) {
      if (touched.has(f)) continue;
      f.authoritySlowMult = 1;
      this.slowed.delete(f);
    }
    // Forget bodies that are gone, or whose every timer has run out.
    for (const [f, v] of this.victims) {
      if (!f.active || (this.over(v) && !touched.has(f))) this.victims.delete(f);
    }
  }

  /** Nothing left running on this body. */
  private over(v: Victim): boolean { return this.now >= Math.max(v.crippleUntil, v.attackSlowUntil, v.taseUntil, v.tiredUntil, v.rageUntil); }

  /** Tased bodies this machine owns stand still (after movement). */
  private holdStunned(): void {
    const now = this.now;
    const wall = Date.now();
    for (const [f, v] of this.victims) {
      if (!f?.active || f.netGhost || f.unstoppable || now >= v.taseUntil || wall >= f.stunnedUntil) continue;
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  private tickFlybys(): void {
    const now = this.now;
    this.flybys = this.flybys.filter((f) => now - f.born < FLYBY_MS);
    if (!BOTH.some((o) => this.martial(o))) return;
    if (now >= this.nextFlybyAt) {
      const b = this.api.bounds;
      this.nextFlybyAt = now + 3500 + Math.random() * 2000;
      this.flybys.push({ born: now, y: b.top + 60 + Math.random() * (b.height - 120), dir: Math.random() < 0.5 ? 1 : -1, s: 0.75 + Math.random() * 0.35 });
      this.sfx('player', 'engine', b.centerX, 0.45, 0.25);
    }
  }

  /** Online: positions and health of the summoner's crowd, a few times a second. */
  private tickSync(): void {
    if (!this.api.isOnline || this.now < this.syncAt) return;
    this.syncAt = this.now + SYNC_MS;
    const light = this.sides.player.light;
    if (light) this.relay('player', `ath-lt:${Math.round(light.x)}:${Math.round(light.y)}`);
    const police = this.mastered('player') || this.precinct.busy ? this.precinct.wire() : null;
    if (police) this.relay('player', police);
    const mine = this.liveProtestors().filter((p) => p.owner === 'player');
    if (!mine.length) return;
    this.relay('player', `ath-ps:${mine.map((p) => `${p.id},${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.hp * 10) / 10}`).join(';')}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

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

    this.drawUpgrades(gg, ag, sg, hg);
    for (const g of this.gases) {
      if (now < g.landAt) {
        const k = (now - g.born) / (g.landAt - g.born);
        drawGasBottle(ag, this.col(g.owner), g.sx + (g.x - g.sx) * k, g.sy + (g.y - g.sy) * k, k, t, g.strong);
      } else {
        drawGasCloud(sg, this.col(g.owner), { x: g.x, y: g.y, r: g.r, age: now - g.landAt, life: GAS_LIFE_MS, seed: g.seed, strong: g.strong, t });
      }
    }

    // Riot Act: the cloud going up.
    for (const f of this.flashes) {
      const k = (now - f.born) / FLASH_FX_MS;
      const col = this.col(f.owner);
      sg.fillStyle(col(AUTHORITY_SPARK), 0.5 * (1 - k));
      sg.fillCircle(f.x, f.y, f.r * (0.5 + 0.5 * k));
      sg.fillStyle(0xffffff, 0.7 * Math.max(0, 1 - k * 2.5));
      sg.fillCircle(f.x, f.y, f.r * 0.55 * (1 - k * 0.5));
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + f.born;
        const r = f.r * (0.3 + 0.75 * k);
        sg.fillStyle(col(i % 2 ? 0x5b86f0 : AUTHORITY_SPARK), 0.75 * (1 - k));
        sg.fillCircle(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 13 * (1 - k * 0.6));
      }
      sg.lineStyle(4 * (1 - k), col(0x5b86f0), 1 - k);
      sg.strokeCircle(f.x, f.y, f.r * (0.6 + 0.45 * k));
    }

    for (const p of this.protestors) {
      if (this.rallied(p) && !p.diedAt) {
        // Agitator: whose orders they are on.
        gg.lineStyle(2.5, this.col(p.owner)(0x5b86f0), 0.6 + 0.3 * Math.sin(t * 8 + p.seed));
        gg.strokeEllipse(p.x, p.y + PROTESTOR_R - 1, 32, 14);
      }
      if (now < p.rageUntil && !p.diedAt) drawAngry(gg, ag, p.x, p.y, PROTESTOR_R, t, 1);
      const st = STATS[p.kind][p.revo ? 'revo' : 'calm'];
      const atk = p.attackAt ? Math.max(0, 1 - (now - p.attackAt) / 320) : 0;
      const alpha = p.diedAt ? Math.max(0, 1 - (now - p.diedAt) / DEATH_MS) : Math.min(1, (now - p.born) / FADE_IN_MS);
      drawProtestor(gg, ag, {
        x: p.x, y: p.y, kind: p.kind, revo: p.revo, facing: p.facing, seed: p.seed, walkT: p.walkT,
        attack: p.kind === 'brawler' ? atk : 1 - atk, hit: Math.max(0, 1 - (now - p.hitAt) / 160),
        hpFrac: p.hp / Math.max(1, p.maxHp || st.hp), stunned: now < p.stunUntil, fleeing: p.fleeing, coughing: p.fleeing,
        alpha, t,
      });
    }

    for (const u of this.thrown) drawThrow(ag, u.kind, u.x, u.y, Math.atan2(u.vy, u.vx), u.spin);

    for (const d of this.darts) {
      const f = this.fighter(d.owner);
      const hand = this.avatar(d.owner)?.handPos(0) ?? { x: f.x, y: f.y };
      const a = d.dead ? Math.max(0, (d.stuckUntil - now) / 250) : 1;
      drawDart(ag, d.x, d.y, Math.atan2(d.vy, d.vx), hand.x, hand.y, a, t, d.seed);
      if (!d.dead && (d.stuckIn || d.stuckP) && this.up(d.owner, 'f')) drawLiveWire(ag, hand.x, hand.y, d.x, d.y, this.side(d.owner).shocks < SHOCKS && now >= this.side(d.owner).shockAt, t);
    }
    // Shocked bodies crackle.
    for (const [f, v] of this.victims) {
      if (now < v.taseUntil && f.active) drawZap(ag, f.x, f.y, this.bodyR(f) + 4, t, 1);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.col(owner);
      for (const w of s.swings) drawBatonArc(ag, col, f.x, f.y, w.ang, w.reach, BATON_HALF, (now - w.born) / BATON_FX_MS, w.swat, w.charged);
      const sh = this.shield(owner);
      if (sh) {
        const flash = Math.max((s.guard / PHALANX_STOPS) * 0.6, 1 - (now - s.shieldFlashAt) / SHIELD_FLASH_MS);
        drawShield(ag, col, sh.x, sh.y, sh.face, sh.len, this.martial(owner), flash, f.forceInvisible ? 0 : f.alpha, t);
      }
      // The pickup: the helicopter swoops in, winches the blue officer up and leaves.
      if (s.pickupBorn) {
        const k = (now - s.pickupBorn) / PICKUP_MS;
        const b = this.api.bounds;
        const hoverX = s.pickupX;
        const hoverY = s.pickupY - 70;
        const startX = s.pickupDir > 0 ? b.left - 160 : b.right + 160;
        const endX = s.pickupDir > 0 ? b.right + 200 : b.left - 200;
        let hx: number;
        let hy = hoverY;
        if (k < 0.33) {
          const e = Phaser.Math.Easing.Cubic.Out(k / 0.33);
          hx = startX + (hoverX - startX) * e;
          hy = hoverY - 60 * (1 - e);
        } else if (k < 0.62) {
          hx = hoverX + Math.sin(t * 3) * 3;
        } else {
          const e = Phaser.Math.Easing.Cubic.In((k - 0.62) / 0.38);
          hx = hoverX + (endX - hoverX) * e;
          hy = hoverY - 80 * e;
        }
        const ang = s.pickupDir > 0 ? 0 : Math.PI;
        drawHelicopter(sg, gg, hx, hy, ang, 1, t, 1, 110);
        if (k >= 0.33) {
          const lift = Phaser.Math.Clamp((k - 0.33) / 0.29, 0, 1);
          const ox = k < 0.62 ? s.pickupX + (hx - s.pickupX) * lift * 0.2 : hx;
          const oy = k < 0.62 ? s.pickupY + (hy + 8 - s.pickupY) * lift : hy + 8;
          if (k < 0.85) drawLiftedOfficer(sg, col, hx, hy + 4, ox, oy, 1 - lift * 0.5, 1 - Math.max(0, (k - 0.7) / 0.15));
        }
      }
    }

    for (const fb of this.flybys) {
      const k = (now - fb.born) / FLYBY_MS;
      const b = this.api.bounds;
      const x = fb.dir > 0 ? b.left - 200 + (b.width + 400) * k : b.right + 200 - (b.width + 400) * k;
      drawHelicopter(sg, gg, x, fb.y, fb.dir > 0 ? 0 : Math.PI, fb.s, t, 0.95, 120 * fb.s);
    }

    // Police lights from off screen while anyone has Martial Law.
    const left = Math.max(...BOTH.map((o) => this.side(o).martialUntil - now));
    if (left > 0) {
      const strength = Math.min(1, left / 600, (MARTIAL_MS - left) / 400 + 0.2);
      drawPoliceLights(hg, this.api.scene.cameras.main.worldView, t, strength);
    }
  }

  private drawUpgrades(gg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, sg: Phaser.GameObjects.Graphics, hg: Phaser.GameObjects.Graphics): void {
    const now = this.now, t = this.t;
    for (const f of this.boldFx) drawEmbolden(gg, ag, f.x, f.y, f.r, (now - f.born) / BOLD_FX_MS, f.seed);
    for (const [f, v] of this.victims) if (now < v.rageUntil && this.alive(f) && !f.forceInvisible) drawAngry(gg, ag, f.x, f.y, this.bodyR(f), t, f.alpha);
    for (const k of this.kettles) drawBarricades(ag, gg, k.x, k.y, k.r, Math.min(1, (now - k.born) / 180, (k.until - now) / 220), t);
    for (const w of this.wagons) drawVehicle(gg, ag, this.col(w.owner), 'wagon', w.x, w.y, w.ang, t, 1, 1);
    for (const f of this.arrestFx) drawArrest(ag, this.col(f.owner), f.x, f.y, (now - f.born) / ARREST_FX_MS);
    for (const f of this.arcFx) drawArc(ag, f.x0, f.y0, f.x1, f.y1, f.seed, 1 - (now - f.born) / ARC_MS);
    for (const f of this.strafeFx) drawStrafeHit(ag, f.x, f.y, (now - f.born) / 380, f.seed);
    for (const r of this.strafes) {
      const u = ((now - r.born) / STRAFE_MS) * STRAFE_LEN - 60;
      drawHelicopter(sg, gg, r.x + Math.cos(r.ang) * u, r.y + Math.sin(r.ang) * u - 90, r.ang, 1, t, Math.min(1, (STRAFE_MS + 700 - (now - r.born)) / 400), 100);
    }
    this.precinct.draw(gg, ag, sg, hg, t);
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (s.light) {
        const hx = s.light.x - 46, hy = s.light.y - 150;
        drawSearchlight(gg, sg, hx, hy, s.light.x, s.light.y, LIGHT_R, t, this.targetsOf(owner).some((e) => this.lit(owner, e)));
        drawHelicopter(sg, gg, hx, hy, 0.5, 0.9, t, 0.95, 170);
      }
      if (!this.alive(f) || f.forceInvisible) continue;
      // Arrests so far, cuffs under the feet.
      if (this.up(owner, 'e')) for (let i = 0; i < ARRESTS; i++) drawCuffs(gg, f.x + (i - 1) * 19, f.y + this.bodyR(f) + 16, 0.72, i < s.arrests ? 1 : 0.45, i < s.arrests);
      // The shield's edge shines when a bash is ready.
      const sh = owner === 'player' && this.up(owner, 'click') && now >= s.bashAt ? this.shield(owner) : null;
      if (sh) {
        const c = Math.cos(sh.face), n = Math.sin(sh.face), at = (u: number, v: number): [number, number] => [sh.x + c * u - n * v, sh.y + n * u + c * v];
        ag.lineStyle(2, 0xffffff, 0.55 + 0.3 * Math.sin(t * 5));
        ag.lineBetween(...at(10, -sh.len * 0.32), ...at(10, sh.len * 0.32));
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!f || !f.active || f.hp <= 0) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      av.setHold(null, ang);
      if (av instanceof AuthorityAvatar) {
        av.swat = this.martial(owner);
        av.charged = this.charged(owner) ? 1 : 0;
        av.rage = Math.min(1, Math.max(0, this.side(owner).boldUntil - this.now) / 400);
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAuthority('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown()) p.castAbility(AUTHORITY_ID.cripple, ctx());
    if (just(eKey)) p.castAbility(AUTHORITY_ID.riot, ctx());
    if (just(rKey) && !this.doKettle('player')) p.castAbility(AUTHORITY_ID.gas, ctx());
    if (just(fKey) && !this.hooked('player').length) p.castAbility(AUTHORITY_ID.tase, ctx());
    else if (fKey.isDown) this.doShock('player');
    if (just(qKey)) { if (this.martial('player')) this.doStrafe('player'); else p.castAbility(AUTHORITY_ID.martial, ctx()); }
    const right = pointer.rightButtonDown();
    if (right && !this.rightWas) this.startBash('player', Math.atan2(mouseY - p.y, mouseX - p.x));
    this.rightWas = right;
    if (this.hasEmbolden('player') && just(this.api.masteryKey) && !this.doEmbolden('player')) Sfx.play('ui-denied', { volume: 0.3 });
  }

  getPlayerSpeedMult(): number { return this.api.player.authoritySlowMult; }
  getNpcSpeedMult(): number { return this.api.npc.authoritySlowMult; }

  /** Tased: the player stands still. Bashing or shoved, they go where they are sent. */
  isPlayerControlLost(): boolean { return this.held() || !!this.sides.player.bash || this.shoves.has(this.api.player); }

  /** A bash goes through a horde, not into it. */
  passesBodies(): boolean { return !!this.sides.player.bash; }
  locksNpc(): boolean { return !!this.api.npc && (!!this.sides.npc.bash || this.shoves.has(this.api.npc)); }

  private held(): boolean {
    const v = this.victims.get(this.api.player);
    return !!v && this.now < v.taseUntil && Date.now() < this.api.player.stunnedUntil && !this.api.player.unstoppable;
  }

  playerVelocity(): { vx: number; vy: number } | null {
    if (this.held()) return { vx: 0, vy: 0 };
    const sh = this.shoves.get(this.api.player), b = this.sides.player.bash;
    if (sh) return { vx: sh.vx, vy: sh.vy };
    return b ? { vx: Math.cos(b.ang) * BASH_SPEED, vy: Math.sin(b.ang) * BASH_SPEED } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === AUTHORITY_EMBOLDEN_ID && this.isAuthority('player')) return Phaser.Math.Clamp(1 - (s.boldAt - time) / BOLD_CD_MS, 0, 1);
    if (abilityId === AUTHORITY_ID.martial && time < s.martialUntil) return Math.max(0, s.martialUntil - time) / MARTIAL_MS;
    return null;
  }

  /** Online pseudo-casts: anything `ath-`. Crowd messages describe the sender's own protestors — our `npc` side. */
  replayNet(id: string): boolean {
    if (!id.startsWith('ath-')) return false;
    const [head, ...rest] = id.split(':');
    if (!this.isAuthority('npc') && !['ath-st', 'ath-sl', 'ath-kb'].includes(head)) return true;
    // In a duel each player sees the arena flipped left to right; an ally shares ours.
    const flip = !this.api.isInvasion, mx = (x: number): number => (flip ? this.api.width - x : x), ma = (a: number): number => (flip ? Math.PI - a : a);
    const n = (i: number): number => { const v = Number(rest[i]); return Number.isFinite(v) ? v : 0; };
    const find = (n: number): Protestor | undefined => this.protestors.find((p) => p.owner === 'npc' && p.id === n);
    switch (head) {
      case 'ath-sp': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          if (v.length < 4 || find(Number(v[0]))) continue;
          this.spawnProtestor('npc', v[3] === 't' ? 'thrower' : 'brawler', { x: mx(Number(v[1])), y: Number(v[2]) }, Number(v[0]));
        }
        break;
      }
      case 'ath-ps': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          const p = find(Number(v[0]));
          if (!p || p.diedAt || v.length < 4) continue;
          p.x = mx(Number(v[1]));
          p.y = Number(v[2]);
          if (Number(v[3]) < p.hp) p.hitAt = this.now;
          p.hp = Number(v[3]);
        }
        break;
      }
      case 'ath-dx': {
        const p = find(Number(rest[0]));
        if (p) this.killProtestor(p, false);
        break;
      }
      case 'ath-ar': {
        const p = n(0) ? find(n(1)) : this.protestors.find((q) => q.owner === 'player' && q.id === n(1));
        const s = this.sides.npc;
        if (p) this.cuff('npc', p); else s.arrests++;
        if (s.arrests >= ARRESTS) s.arrests -= ARRESTS;
        break;
      }
      case 'ath-vn': this.callWagon('npc', mx(n(0)), n(1), ma(n(2)), n(3)); break;
      case 'ath-kt': this.doKettle('npc', true); break;
      case 'ath-bh': this.startBash('npc', ma(n(0)), true); break;
      case 'ath-lw': this.doShock('npc', true); break;
      case 'ath-sf': this.doStrafe('npc', { x: mx(n(0)), y: n(1), ang: ma(n(2)), mult: n(3) || 1 }); break;
      case 'ath-lt': this.sides.npc.lightTo = { x: mx(n(0)), y: n(1) }; break;
      case 'ath-em': this.doEmbolden('npc', true); break;
      case 'ath-pc': this.precinct.hear(n(0), rest[1] ?? '', mx, this.api.isInvasion ? null : this.api.player); break;
      case 'ath-un': this.precinct.hearUnit(rest[0] ?? '', mx, flip); break;
      case 'ath-kb': {
        const me = this.api.player, a = ma(n(0));
        if (this.alive(me) && !me.unstoppable) this.shoves.set(me, { by: 'npc', vx: Math.cos(a) * SHOVE_SPEED, vy: Math.sin(a) * SHOVE_SPEED, until: this.now + SHOVE_MS, from: this.sides.npc.bash?.hit ?? null });
        break;
      }
      case 'ath-st': {
        const me = this.api.player;
        const ms = Number(rest[0]) || 0;
        if (this.alive(me) && !me.unstoppable && ms > 0) {
          this.victim(me).taseUntil = Math.max(this.victim(me).taseUntil, this.now + ms);
          me.applyDisarm(ms);
          me.stunnedUntil = Math.max(me.stunnedUntil, Date.now() + ms);
        }
        break;
      }
      case 'ath-sl': {
        const me = this.api.player;
        if (this.alive(me)) this.victim(me).crippleUntil = this.now + (Number(rest[0]) || CRIPPLE_SLOW_MS);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Tase → Cripple: a stunned target takes the baton ×3 — the bot closes in and swings while
  //     the stun lasts (`npcCrippleValue` reads stun and slow owner-side).
  //   Gas → Cripple: a target slowed in the bot's gas takes more from the baton; same read.
  //   Gas → protestors: a crowd closing on the bot is gassed at the bot's own feet — they run, and
  //     a target in reach chokes too (`npcCrowdOnMe`).
  //   Riot → nearest: protestors go for whoever is nearest, so the bot calls them when the target
  //     is the likelier pick — nearer the arena edges than the bot, or the bot is in its own gas
  //     (`npcRiotFavoured`).
  //   Shield Bash → wall or crowd: it lunges when something solid is behind the target, or a shot is on its way (`npcBashWorth`).
  //   Cripple → arrest → wagon: a beaten protestor in reach is cuffed while the target is down the aim (`npcArrestable`).
  //   Gas → Kettle, Tase → shock: fenced in, or shocked, as soon as there is somebody on the end of it.
  //   Searchlight → strafe: the run is called at the end of Martial Law, or early on someone who cannot move.
  //   Embolden: when our own crowd and police near us outnumber what would be sped up at us.
  //   Martial Law → Tase → charged baton: under Martial Law the bot tases from close range so the
  //     electrified baton follows straight after.

  /** How much a Cripple would be worth on the target, ×base (1 = nothing special). Side-effect free. */
  npcCrippleValue(target: Fighter): number {
    return this.crippleDamage('npc', target) / this.batonDmg('npc');
  }

  /** Protestors whose current target is the npc and who are close to it. Side-effect free. */
  npcCrowdOnMe(within = 170): number {
    const n = this.api.npc;
    return this.liveProtestors().filter((p) => p.target === n && !p.fleeing && Math.hypot(p.x - n.x, p.y - n.y) < within).length;
  }

  /** Whether protestors called now would more likely go for the target than the bot. Side-effect free. */
  npcRiotFavoured(target: Fighter): boolean {
    const n = this.api.npc;
    if (this.gasAt(n.x, n.y, 0, 'npc')) return true;
    const b = this.api.bounds;
    const edge = (x: number, y: number): number => Math.min(x - b.left, b.right - x, y - b.top, b.bottom - y);
    return edge(target.x, target.y) + 40 < edge(n.x, n.y);
  }

  /** A bash at the target would end in a wall or a protestor. Side-effect free. */
  npcBashWorth(t: Fighter): boolean {
    const n = this.api.npc, a = Math.atan2(t.y - n.y, t.x - n.x), b = this.api.bounds, r = this.bodyR(t);
    if (Math.hypot(t.x - n.x, t.y - n.y) > BASH_SPEED * (BASH_MS / 1000) + 20) return false;
    for (let d = 30; d <= 140; d += 22) {
      const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
      if (x < b.left + r || x > b.right - r || y < b.top + r || y > b.bottom - r) return true;
      if (this.liveProtestors().some((p) => Math.hypot(p.x - x, p.y - y) < PROTESTOR_R + r)) return true;
    }
    return false;
  }

  /** A protestor one swing would put in cuffs. Side-effect free. */
  npcArrestable(): Protestor | null {
    if (!this.up('npc', 'e')) return null;
    const n = this.api.npc, reach = this.martial('npc') ? SWAT_BATON_REACH : BATON_REACH, dmg = this.focus('npc', 'agitator') ? 0 : this.batonDmg('npc');
    return this.liveProtestors().find((p) => Math.hypot(p.x - n.x, p.y - n.y) < reach && (p.hp - dmg) / p.maxHp < ARREST_AT) ?? null;
  }

  /** Embolden now would help the bot's side more than the target's. Side-effect free. */
  npcEmboldenWorth(t: Fighter): boolean {
    const n = this.api.npc, near = (q: { x: number; y: number }): boolean => Math.hypot(q.x - n.x, q.y - n.y) < BOLD_R;
    const ours = this.precinct.live().filter((c) => c.owner === 'npc' && near(c)).length + this.liveProtestors().filter((p) => near(p) && p.target === t).length;
    const theirs = this.liveProtestors().filter((p) => near(p) && p.target === n).length;
    return ours > theirs || (!theirs && Math.hypot(t.x - n.x, t.y - n.y) < 150);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const reach = (this.martial('npc') ? SWAT_BATON_REACH : BATON_REACH) + this.bodyR(tgt) - 6;
    const value = this.npcCrippleValue(tgt);
    const batonReady = self.getCooldownRatio(AUTHORITY_ID.cripple) >= 1;

    if (this.sides.npc.bash) return null;
    if (!b.skipSpecials) {
      if (this.doShock('npc')) return AUTHORITY_ID.tase;
      if (this.kettleTarget('npc') && this.gasAt(tgt.x, tgt.y, -20, 'npc') && this.doKettle('npc')) return AUTHORITY_ID.gas;
      const left = this.sides.npc.martialUntil - this.now;
      if (this.sides.npc.light && this.lit('npc', tgt) && (left < 1800 || (left < 6000 && this.stunned(tgt))) && this.doStrafe('npc')) return AUTHORITY_ID.martial;
      if (this.npcBashWorth(tgt) && this.startBash('npc', Math.atan2(tgt.y - self.y, tgt.x - self.x))) return AUTHORITY_ID.cripple;
      if (b.dist < 420 && this.npcEmboldenWorth(tgt) && this.doEmbolden('npc')) return AUTHORITY_EMBOLDEN_ID;
    }
    const nick = batonReady ? this.npcArrestable() : null;
    if (nick && b.dist > reach) {
      // The wagon comes down the line of the last swing: point it at the target if both are in the arc.
      const a = Math.atan2(nick.y - self.y, nick.x - self.x), want = Math.atan2(tgt.y - self.y, tgt.x - self.x);
      const turn = Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - a), -BATON_HALF * 0.9, BATON_HALF * 0.9);
      const c = cast(AUTHORITY_ID.cripple, self.x + Math.cos(a + turn) * 60, self.y + Math.sin(a + turn) * 60);
      if (c) return c;
    }

    // Agitator: Riot → Cripple. Swing at our own crowd whenever some of it is in reach and not yet sent.
    const agitator = this.focus('npc', 'agitator');
    if (agitator && batonReady) {
      const idle = this.liveProtestors().find((p) => p.owner === 'npc' && this.now > p.rallyUntil - 1500
        && Math.hypot(p.x - self.x, p.y - self.y) <= (this.martial('npc') ? SWAT_BATON_REACH : BATON_REACH));
      if (idle) { const c = cast(AUTHORITY_ID.cripple, idle.x, idle.y); if (c) return c; }
    }

    // Tase/Gas → Cripple: a stunned or slowed target is worth closing on.
    if (value >= 1.5) {
      if (b.dist <= reach && batonReady) return cast(AUTHORITY_ID.cripple, tgt.x, tgt.y);
      if (b.dist < 220) { b.moveToward(tgt.x, tgt.y, reach - 10); if (!batonReady) return null; }
    }

    if (!b.skipSpecials) {
      // Martial Law whenever charged and the fight is on.
      if (!this.martial('npc') && self.getCooldownRatio(AUTHORITY_ID.martial) >= 1 && b.dist < 420) {
        const c = cast(AUTHORITY_ID.martial);
        if (c) return c;
      }
      // Gas → protestors: a crowd on the bot gets gassed at its feet.
      if (this.npcCrowdOnMe() >= 2) {
        const c = cast(AUTHORITY_ID.gas, self.x, self.y);
        if (c) return c;
      }
      // Tase: in range and not already stunned (under Martial Law, close — the charged baton follows).
      const taseRange = this.martial('npc') ? 150 : DART_RANGE * 0.85;
      // Riot Act: Gas → Tase. The darts wait for a cloud on them unless none is coming soon.
      const wait = this.focus('npc', 'riotact') && !this.gasAt(tgt.x, tgt.y, 0, 'npc') && self.getCooldownRatio(AUTHORITY_ID.gas) > 0.6;
      if (b.dist < taseRange && !this.stunned(tgt) && !wait) {
        const c = cast(AUTHORITY_ID.tase, tgt.x, tgt.y);
        if (c) return c;
      }
      // Gas on the target.
      if (b.dist < GAS_REACH && !this.gasAt(tgt.x, tgt.y, 0, 'npc')) {
        const c = cast(AUTHORITY_ID.gas, tgt.x, tgt.y);
        if (c) return c;
      }
      // Riot when the crowd will go for the target.
      const mine = this.liveProtestors().filter((p) => p.owner === 'npc').length;
      if (mine < 6 && (agitator || this.npcRiotFavoured(tgt))) {
        const c = cast(AUTHORITY_ID.riot);
        if (c) return c;
      }
    }

    if (b.dist <= reach && batonReady) return cast(AUTHORITY_ID.cripple, tgt.x, tgt.y);
    if (b.dist > reach - 10) b.moveToward(tgt.x, tgt.y, reach - 12);
    return null;
  }
}
