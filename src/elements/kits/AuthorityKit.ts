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

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 200;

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
}

interface Thrown {
  owner: Owner;
  kind: ThrowKind;
  x: number; y: number; vx: number; vy: number;
  dmg: number; until: number; spin: number;
  /** Thrown by a Grafted-over protestor: it passes through its owner. */
  turned?: boolean;
}

interface Gas {
  owner: Owner;
  x: number; y: number; sx: number; sy: number;
  born: number; landAt: number;
  r: number; strong: boolean; seed: number;
  nextTick: number;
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
}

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
}

const makeSide = (): Side => ({
  swings: [], martialUntil: 0, chargedUntil: 0,
  pickupBorn: 0, pickupX: 0, pickupY: 0, pickupDir: 1,
  nextRevoAt: 0, shieldFlashAt: 0, nextId: 1, guard: 0,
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
 * Slows are `Fighter.authoritySlowMult` (this kit is the one writer), applied by each sim to the
 * bodies it owns. Online, casts replay on both machines; the summoner's sim alone decides hits,
 * protestor health and spawns. `ath-sp` (spawns), `ath-ps` (positions + health), `ath-dx`
 * (deaths), `ath-st` (stun the receiver) and `ath-sl` (Cripple's slow on the receiver) keep the
 * other machine honest.
 */
export class AuthorityKit implements KitModule {
  readonly id = AUTHORITY_ELEMENT_ID;
  private api: KitArenaApi;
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

  constructor(api: KitArenaApi) {
    this.api = api;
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
  private spares(p: Protestor): boolean { return !!p.turned || this.rallied(p); }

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
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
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
      v = { crippleUntil: 0, attackSlowUntil: 0, stamp: f.lastStampAt, taseUntil: 0 };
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
    const aim = this.aimOf(owner);
    const swat = this.martial(owner);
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
      if (agitator && p.owner === owner) {
        p.rallyUntil = this.now + RALLY_MS;
        p.retargetAt = 0;
        this.sfx(owner, 'roar', p.x, 1.7, 0.25);
        continue;
      }
      const base = this.batonDmg(owner);
      const dmg = this.now < p.stunUntil ? base * STUN_MULT : this.now < p.slowUntil ? base * (1 + SLOW_BONUS * CRIPPLE_SLOW) : base;
      p.slowUntil = this.now + CRIPPLE_SLOW_MS;
      if (charged) p.stunUntil = Math.max(p.stunUntil, this.now + CHARGED_STUN_MS);
      this.damageProtestor(p, dmg);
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
      hitAt: 0, fleeing: false, diedAt: 0, rallyUntil: 0,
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
      nextTick: this.now + GAS_FLIGHT_MS + 200,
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
    s.pickupBorn = this.now;
    s.pickupX = f.x;
    s.pickupY = f.y;
    s.pickupDir = f.x < b.centerX ? 1 : -1;
    this.nextFlybyAt = Math.min(this.nextFlybyAt || Infinity, this.now + 3200);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'engine', f.x, 0.55, 0.6);
    this.sfx(owner, 'status-buff', f.x, 0.8, 0.5);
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
      || this.flybys.length || this.flashes.length || this.slowed.size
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

    for (const owner of BOTH) {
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
    this.tickSlows();
    this.holdStunned();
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
          if (Math.hypot(e.x - g.x, e.y - g.y) <= g.r + this.bodyR(e) * 0.5) this.hurt(g.owner, e, dmg, g.x, g.y, true, true);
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
      const pool = this.spares(p) ? crowd.filter((f) => f !== this.fighter(p.owner)) : crowd;
      if (now >= p.retargetAt || !this.alive(p.target) || !pool.includes(p.target)) {
        p.retargetAt = now + RETARGET_MS;
        p.target = this.nearestOf(pool, p.x, p.y);
      }
      if (now < p.stunUntil) { p.fleeing = false; continue; }

      let slow = now < p.slowUntil ? CRIPPLE_SLOW : 0;
      const gas = this.gasAt(p.x, p.y, GAS_FLEE_PAD);
      p.fleeing = !!gas;
      if (gas) slow = Math.max(slow, gas.strong ? SWAT_GAS_SLOW : GAS_SLOW);
      const speed = st.speed * (1 - slow) * (p.fleeing ? 1.15 : 1) * (this.rallied(p) ? RALLY_SPEED : 1);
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
        if (now >= d.stuckUntil) d.dead = true;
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
        d.stuckUntil = now + ms;
        this.sfx(d.owner, 'status-shock', hitF.x, 1, 0.5);
        continue;
      }
      const hp = this.liveProtestors().find((p) => Math.hypot(p.x - d.x, p.y - d.y) <= PROTESTOR_R + 2);
      if (hp) {
        hp.stunUntil = Math.max(hp.stunUntil, now) + stunMs;
        d.stuckP = hp;
        d.stuckUntil = hp.stunUntil;
        this.damageProtestor(hp, 1);
      }
    }
    this.darts = this.darts.filter((d) => !d.dead || now < d.stuckUntil);
  }

  /** Any shot that crosses a protestor stops on him; blasts reach him through `notifyAoeDamage`. */
  private tickSoak(): void {
    const group = this.api.projectiles;
    if (!group || !this.protestors.length) return;
    const live = this.liveProtestors();
    for (const obj of group.getChildren()) {
      const pr = obj as Projectile;
      if (!pr.active || pr.isHeal) continue;
      for (const p of live) {
        if (Math.abs(pr.x - p.x) > PROTESTOR_R + 4 || Math.abs(pr.y - p.y) > PROTESTOR_R + 4) continue;
        if (Math.hypot(pr.x - p.x, pr.y - p.y) > PROTESTOR_R + 4) continue;
        this.damageProtestor(p, pr.damage);
        pr.destroy();
        break;
      }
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
    return n;
  }

  notifyAoeDamage(x: number, y: number, radius: number, _attacker: Owner, damage: number): void {
    for (const p of this.liveProtestors()) {
      if (Math.hypot(p.x - x, p.y - y) > radius + PROTESTOR_R) continue;
      this.damageProtestor(p, damage);
    }
  }

  /** Writes `authoritySlowMult` on every body this machine owns: Cripple, the gas, and the gas's after-attack slow. */
  private tickSlows(): void {
    const now = this.now;
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies]);
    const touched = new Set<Fighter>();
    for (const f of bodies) {
      if (!f?.active || f.netGhost) continue;
      // Gas thrown by this body's enemies (the player's enemies are the npc side and the husks).
      const enemyOwner: Owner | null = f === this.api.player ? 'npc' : (f === this.api.npc && this.api.isInvasion) ? null : 'player';
      const gas = enemyOwner ? this.gasAt(f.x, f.y, this.bodyR(f) * 0.5, enemyOwner) : null;
      const v = this.victims.get(f);
      if (!gas && !v) continue;
      const vv = v ?? this.victim(f);
      // Casting inside the cloud: the extra slow.
      if (vv.stamp !== f.lastStampAt) {
        vv.stamp = f.lastStampAt;
        if (gas) vv.attackSlowUntil = now + GAS_ATTACK_SLOW_MS;
      }
      let mult = 1;
      if (now < vv.crippleUntil) mult *= 1 - CRIPPLE_SLOW;
      if (gas) mult *= 1 - (gas.strong ? SWAT_GAS_SLOW : GAS_SLOW);
      if (now < vv.attackSlowUntil) mult *= 1 - (gas?.strong ? SWAT_GAS_ATTACK_SLOW : GAS_ATTACK_SLOW);
      if (f.unstoppable) mult = 1;
      f.authoritySlowMult = mult;
      this.slowed.add(f);
      touched.add(f);
      if (!gas && now >= vv.crippleUntil && now >= vv.attackSlowUntil && now >= vv.taseUntil) this.victims.delete(f);
    }
    for (const f of this.slowed) {
      if (touched.has(f)) continue;
      f.authoritySlowMult = 1;
      this.slowed.delete(f);
    }
    // Forget bodies that are gone, or whose every timer has run out.
    for (const [f, v] of this.victims) {
      if (!f.active || (now >= v.crippleUntil && now >= v.attackSlowUntil && now >= v.taseUntil && !touched.has(f))) this.victims.delete(f);
    }
  }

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
    if (!this.api.isOnline || this.api.isInvasion) return;
    if (this.now < this.syncAt) return;
    this.syncAt = this.now + SYNC_MS;
    const mine = this.liveProtestors().filter((p) => p.owner === 'player');
    if (!mine.length) return;
    this.api.broadcast(`ath-ps:${mine.map((p) => `${p.id},${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.hp * 10) / 10}`).join(';')}`);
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

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!f || !f.active || f.hp <= 0) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(null, ang);
      if (av instanceof AuthorityAvatar) {
        av.swat = this.martial(owner);
        av.charged = this.charged(owner) ? 1 : 0;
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
    if (just(rKey)) p.castAbility(AUTHORITY_ID.gas, ctx());
    if (just(fKey)) p.castAbility(AUTHORITY_ID.tase, ctx());
    if (just(qKey) && !this.martial('player')) p.castAbility(AUTHORITY_ID.martial, ctx());
  }

  getPlayerSpeedMult(): number { return this.api.player.authoritySlowMult; }
  getNpcSpeedMult(): number { return this.api.npc.authoritySlowMult; }

  /** Tased: the player stands still. */
  isPlayerControlLost(): boolean {
    const v = this.victims.get(this.api.player);
    return !!v && this.now < v.taseUntil && Date.now() < this.api.player.stunnedUntil && !this.api.player.unstoppable;
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.isPlayerControlLost() ? { vx: 0, vy: 0 } : null;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === AUTHORITY_ID.martial && time < s.martialUntil) return Math.max(0, s.martialUntil - time) / MARTIAL_MS;
    return null;
  }

  /** Online pseudo-casts: anything `ath-`. Crowd messages describe the sender's own protestors — our `npc` side. */
  replayNet(id: string): boolean {
    if (!id.startsWith('ath-')) return false;
    const [head, ...rest] = id.split(':');
    const find = (n: number): Protestor | undefined => this.protestors.find((p) => p.owner === 'npc' && p.id === n);
    switch (head) {
      case 'ath-sp': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          if (v.length < 4 || find(Number(v[0]))) continue;
          this.spawnProtestor('npc', v[3] === 't' ? 'thrower' : 'brawler', { x: Number(v[1]), y: Number(v[2]) }, Number(v[0]));
        }
        break;
      }
      case 'ath-ps': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          const p = find(Number(v[0]));
          if (!p || p.diedAt || v.length < 4) continue;
          p.x = Number(v[1]);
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

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const reach = (this.martial('npc') ? SWAT_BATON_REACH : BATON_REACH) + this.bodyR(tgt) - 6;
    const value = this.npcCrippleValue(tgt);
    const batonReady = self.getCooldownRatio(AUTHORITY_ID.cripple) >= 1;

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
