import { voidFight } from '../../voidboss/VoidHooks';
import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { RageAvatar } from './skins/RageAvatar';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import { BoltTones, ElectricColorFn, ElectricityFx, LIVE_TONES, NPC_TONES, PLASMA_TONES, Pt } from './ElectricityVisuals';
import {
  ElectricityAvatar, drawBattery, drawConduit, drawCord, drawDragon, drawEmberBurn, drawLanding, drawLeader, drawLightningBall,
  drawShocked, drawSpark, drawStrikeMark,
} from './ElectricityRoman';

const BOTH: Owner[] = ['player', 'npc'];
const TAU = Math.PI * 2;

export const ELECTRICITY_ELEMENT_ID = 'electricity';
export const ELECTRICITY_ID = {
  click: 'zeus-spear', e: 'lightning-ball', r: 'discharge', f: 'flash-step', q: 'lightning-dragon',
} as const;
/** Mastery bindable. */
export const THESEUS_BINDS_ID = 'theseus-binds';

// ── Battery ──────────────────────────────────────────────────────────────────
const BATTERY_MAX = 5;
const REGEN_PER_SEC = 0.5;
const RIDE_REGEN_MULT = 2.2;
/** Slots above the cap the dragon can fill. */
const OVERCHARGE = 2;
const COST = { spear: 1, strike: 2, ball: 2, binds: 2 } as const;

// ── Zeus Spear (Click) ───────────────────────────────────────────────────────
const SPEAR_DMG = 13;
const SPEAR_SPEED = 780;
const STRIKE_DELAY_MS = 260;
const STRIKE_R = 58;
const STRIKE_DMG = 12;
const CONDUIT_MS = 15000;
/** How close a spear's flight has to pass to hit a planted one. */
const CONDUIT_HIT_R = 24;
const CONDUIT_MAX_CHARGES = 6;
/** Shock Seek. */
const AURA_R = 135;

// ── Shock ────────────────────────────────────────────────────────────────────
const SHOCK_MS = 1000;
const VOID_SHOCK_MS = 3000;
const SHOCK_DMG = 7;
const SHOCK_R = 165;
const SHOCK_SLOW = 0.5;
const SHOCK_MAX_HELD = 8;

// ── Lightning Ball (E) ───────────────────────────────────────────────────────
const BALL_SPEED = 62;
const BALL_MS = 9000;
const BALL_REACH = 92;
const BALL_TICK_MS = 700;
const BALL_DMG = 3;
/** E+: the most extra battery a charge can take, and how fast it takes it. */
const BALL_EXTRA_MAX = 3;
const BALL_CHARGE_PER_SEC = 2;

// ── Discharge (R) ────────────────────────────────────────────────────────────
const DISCHARGE_DRAIN = 1.3;
const SPARK_EVERY_MS = 65;
const SPARK_DMG = 3;
/** Sparks thrown all round (off the dragon, Skyfall's landing) rather than sprayed. */
const LOOSE_SPARK_DMG = 2;
const SPARK_MS = 1500;
/** A sprayed spark's life: it goes somewhere, so it covers more ground than a loose one. */
const SPRAY_MS = 1100;
/** Half the angle the spray leaves in. */
const SPRAY_CHOKE = 0.1;
/** Each spurt kicks this far off the line, to the other side from the last: `min + random * var`. */
const SPRAY_KICK_MIN = 0.2;
const SPRAY_KICK_VAR = 0.65;
const SPARK_BURST = 780;
/** Speed lost per second (exponential) between spurts. */
const SPARK_DRAG = 9;
const AFTERSHOCK_MS = 1000;
const AFTERSHOCK_DMG = 1;

// ── Flash Step (F) ───────────────────────────────────────────────────────────
const FLASH_MS = 2000;
/** The landing spot stops moving this long before the bolt. */
const FLASH_LOCK_MS = 300;
/** Fast enough that it is always on the cursor by the time it locks. The bot's is slower, so it can be outrun. */
const FLASH_STEER = 900;
const FLASH_BOT_STEER = 420;
/** The faint leader that feels its way down before the bolt. */
const FLASH_LEADER_MS = 420;
const FLASH_R = 92;
const FLASH_DMG = 16;
const FLASH_GAIN = 2;

// ── Lightning Dragon (Q) ─────────────────────────────────────────────────────
const DRAGON_MS = 16000;
const DRAGON_NODES = 28;
const DRAGON_SEG = 11.5;
const DRAGON_SPEED = 330;
const DRAGON_RIDE_SPEED = 390;
const DRAGON_TURN = 3.4;
const DRAGON_RAM_R = 24;
const DRAGON_RAM_DMG = 10;
const DRAGON_RAM_CD_MS = 800;
const DRAGON_BALL_REACH = 84;
const DRAGON_BALL_TICK_MS = 550;
const DRAGON_STORE = 2;
const DRAGON_MOUNT_R = 75;
/** Which vertebra the rider hangs from. */
const DRAGON_SEAT = 7;
const RIDE_SPARK_MS = 420;
const RIDE_SPARK_MAX = 28;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Grid: conduits land charged and stand longer. */
const GRID_CONDUIT_MS = 25000;
const GRID_SPEAR_DMG = 8;
const GRID_BALL_TICK_MS = 1100;
/** Overload: a thicker spray that feeds itself, never as fast as it drains. */
const OVERLOAD_SPARK_EVERY_MS = 43;
const OVERLOAD_SPARK_BACK = 0.15;
const OVERLOAD_BACK_PER_SEC = 0.9;
const OVERLOAD_SPEAR_DMG = 7;
const OVERLOAD_CONDUIT_MS = 8000;
/** Skyfall: down sooner, harder, and in pieces. */
const SKYFALL_FLASH_MS = 1000;
const SKYFALL_R = 125;
const SKYFALL_DMG = 24;
const SKYFALL_SPARKS = 16;
const SKYFALL_REGEN_MULT = 0.7;

// ── Theseus' Binds (mastery) ─────────────────────────────────────────────────
const CORD_SPEED = 1150;
const CORD_RANGE = 480;
const CORD_WIDTH = 16;
const BIND_MS = 3000;
const BIND_TICK_MS = 300;
const BIND_DMG = 2;
const JITTER_EVERY_MS = 430;
const JITTER_STUN_MS = 120;
const EMBER_MS = 3000;
const EMBER_DMG = 1;
const EMBER_EVERY_MS = 700;
const EMBER_MIN_MS = 90;
const FIELD_MS = 4000;
const FIELD_DMG = 6;

const SYNC_MS = 130;

export interface ElectricityArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  addMasteryStat(key: string, amount: number): void;
  npcMasteryBind(slot: string): string | null;
}

/**
 * One release of current, however many bodies it has split into. A body holds one copy of a wave at a
 * time, so a wave runs for as long as it has somewhere to go but never multiplies past one per body.
 */
interface Wave { mult: number; /** Perfect Void's: purple, slow, and the owner soaks it up. */ dark?: boolean }
interface Shock { owner: Owner; leaveAt: number; wave: Wave }
interface Held { list: Shock[]; x: number; y: number }
/** `waiting`: it was ready to go and found nothing in reach. */
interface Charge { readyAt: number; wave: Wave; waiting?: boolean }

interface Conduit {
  owner: Owner;
  x: number; y: number;
  born: number; until: number;
  seed: number;
  charges: Charge[];
  fieldUntil: number;
  fieldAt: number;
}
interface Strike { owner: Owner; x: number; y: number; at: number }
interface Ball {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  power: number;
  until: number;
  tickAt: number;
}
interface Spark {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  born: number;
  spurtAt: number;
  /** The line a sprayed spark keeps to; null for a loose one, which goes anywhere. */
  dir: number | null;
  /** Which side of that line the next spurt goes. */
  side: number;
  trail: Pt[];
}
const sparkLife = (k: Spark): number => (k.dir === null ? SPARK_MS : SPRAY_MS);
interface Aftershock { owner: Owner; f: Fighter; at: number }
interface Flash { x: number; y: number; at: number; wasInvisible: boolean }
interface Dragon {
  owner: Owner;
  spine: Pt[];
  ang: number;
  born: number; until: number;
  charges: Charge[];
  rammed: Map<Fighter, number>;
  ballAt: number;
  /** Flying straight through whatever it just rammed until this time. */
  passUntil: number;
  ridden: boolean;
  /** Online copy: where the owner's sim says the head is. */
  net: { x: number; y: number; ang: number } | null;
}
interface Bind { owner: Owner; until: number; tickAt: number; jitterAt: number }
interface Ember { owner: Owner; stacks: number[]; nextAt: number }
interface Cord {
  ang: number;
  len: number;
  bound: Fighter[];
  until: number;
  touched: Set<object>;
  out: boolean;
}

interface Side {
  charge: number;
  discharging: boolean;
  sparkAt: number;
  /** Overload: battery its sparks may still give back; refills with time. */
  sparkBack: number;
  chargingBall: boolean;
  ballExtra: number;
  /** The next click cast is the right-click strike. */
  strikeNext: boolean;
  /** Set by the relay: how far the next ball was charged. */
  nextPower: number;
  flash: Flash | null;
  /** Flash Step stays shut until the shocks it gave have left. */
  flashReadyAt: number;
  stored: number;
  storeAt: number;
  cord: Cord | null;
  botFlashAt: number;
}
const makeSide = (): Side => ({
  charge: BATTERY_MAX, discharging: false, sparkAt: 0, sparkBack: OVERLOAD_BACK_PER_SEC, chargingBall: false, ballExtra: 0, strikeNext: false, nextPower: 0,
  flash: null, flashReadyAt: 0, stored: 0, storeAt: 0, cord: null, botFlashAt: 0,
});

/**
 * Electricity — a Roman legionary of living current. See `src/elements/electricity.ts`.
 *
 * Nothing has a real cooldown (0.2s); everything is paid for out of a five-segment **battery**.
 *
 * - **Heart Shock** (passive) lives in `Fighter.takeDamage`; the kit keeps `heartShockMarked` on
 *   the bodies an Electricity is fighting. Every hit is +1% damage taken, for the whole match.
 * - A **shock** sits in a body for a second (half speed), hurts it on the way out, and jumps to
 *   everything near: enemies, conduits, the dragon, and the owner with Conductive Armor. It keeps
 *   going until it leaves a body with nothing in reach. Each release carries its `Wave`, and a
 *   body holds one copy of a wave at a time, which is what stops it multiplying.
 * - **Conduits** hold charges (a spear, or a passing shock) until something is in reach.
 *
 * Online, both machines run the whole simulation and only the owner's deals damage, slows or
 * spends. The slow reaches the victim through OnlineKit's own speed channel. Relays, all `elx-`
 * (positions mirrored on arrival): `sk` next click is a strike, `ec:p` next ball's charge, `rx:0|1`
 * discharge, `bt:n` battery, `fm:x:y` landing mark, `dg:x:y:a` dragon head, `rd:0|1:n` riding (and
 * how many sparks were let go), `cd:a` cord, `ji:ms` a jitter stun for the victim's own sim. All but
 * `ji` also go to a co-op partner, whose copy only draws.
 */
export class ElectricityKit implements KitModule {
  readonly id = ELECTRICITY_ELEMENT_ID;
  private readonly api: ElectricityArenaApi;
  private readonly cols: Record<Owner, ElectricColorFn>;
  private fxs: Record<Owner, ElectricityFx> | null = null;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private objGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private held = new Map<Fighter, Held>();
  private binds = new Map<Fighter, Bind>();
  private embers = new Map<Fighter, Ember>();
  private stuns = new Map<Fighter, number>();
  private slowed = new Set<Fighter>();
  private marked = new Set<Fighter>();
  /** Heart Shock read-outs over the player's enemies. */
  private vulnTexts = new Map<Fighter, Phaser.GameObjects.Text>();
  private conduits: Conduit[] = [];
  private strikes: Strike[] = [];
  private balls: Ball[] = [];
  private sparks: Spark[] = [];
  private aftershocks: Aftershock[] = [];
  private dragons: Dragon[] = [];
  /** Spears in flight, and where each was last frame (for the sweep against conduits). */
  private spears = new Map<Projectile, Pt>();
  /** Conduit auras each shot has already been turned by. */
  private turned = new WeakMap<Projectile, Set<Conduit>>();
  private leftWas = false;
  private rightWas = false;
  private syncAt = 0;
  private dt = 0.016;
  private t = 0;

  constructor(api: ElectricityArenaApi) {
    this.api = api;
    this.cols = { player: (b) => api.color('player', b), npc: (b) => api.color('npc', b) };
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private tones(owner: Owner): BoltTones { return owner === 'player' ? LIVE_TONES : NPC_TONES; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  /** A relayed position or angle as this screen has it: a duel is mirrored, a co-op run is not. */
  private mx(x: number): number { return this.online ? this.api.width - x : x; }
  private ma(a: number): number { return this.online ? Math.PI - a : a; }

  private fx(owner: Owner): ElectricityFx {
    if (!this.fxs) {
      const { scene } = this.api;
      this.fxs = { player: new ElectricityFx(scene, this.cols.player), npc: new ElectricityFx(scene, this.cols.npc) };
    }
    return this.fxs[owner];
  }

  private isEl(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return (owner === 'player' ? this.api.elementId : this.api.npcElementId) === ELECTRICITY_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'grid' | 'overload' | 'skyfall'): boolean {
    return this.api.hasFocus(owner, `electricity-${name}`);
  }
  private spearDmg(owner: Owner): number {
    return this.focus(owner, 'grid') ? GRID_SPEAR_DMG : this.focus(owner, 'overload') ? OVERLOAD_SPEAR_DMG : SPEAR_DMG;
  }
  private conduitMs(owner: Owner): number {
    return this.focus(owner, 'grid') ? GRID_CONDUIT_MS : this.focus(owner, 'overload') ? OVERLOAD_CONDUIT_MS : CONDUIT_MS;
  }
  private flashMs(owner: Owner): number { return this.focus(owner, 'skyfall') ? SKYFALL_FLASH_MS : FLASH_MS; }
  private flashR(owner: Owner): number { return this.focus(owner, 'skyfall') ? SKYFALL_R : FLASH_R; }

  /** Whether this machine decides what this side's kit does (an online opponent's is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.glassAway);
  }

  private nearest(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private send(owner: Owner, id: string): void { if (owner === 'player' && this.api.isOnline) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.5): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean {
    return this.isEl(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }
  private stat(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && this.isEl('player')) this.api.addMasteryStat(key, n);
  }
  /** The slot Theseus' Binds sits on, or null. */
  private bindSlot(owner: Owner): string | null {
    if (!this.mastered(owner)) return null;
    for (const s of ['r', 'f', 'q']) {
      const b = owner === 'player' ? this.api.masteryBind(s) : this.api.npcMasteryBind(s);
      if (b === THESEUS_BINDS_ID) return s;
    }
    return null;
  }

  private clamp(x: number, y: number, pad: number): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax, ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, opts: { aoe?: boolean; dot?: boolean } = {}): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.lastDamageOwner = owner;
    if (voidFight && owner === 'player') dmg *= voidFight.power();
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, ...opts });
  }

  private blast(owner: Owner, x: number, y: number, baseR: number, dmg: number, onHit?: (f: Fighter) => void): void {
    const r = splashOf(this.fighter(owner), baseR);
    for (const f of this.targetsOf(owner)) {
      if (Math.hypot(f.x - x, f.y - y) > r + this.bodyR(f) * 0.5) continue;
      this.hurt(owner, f, dmg, x, y, { aoe: true });
      onHit?.(f);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
  }

  // ── Battery ────────────────────────────────────────────────────────────────

  private canPay(owner: Owner, cost: number): boolean { return this.side(owner).charge >= cost - 0.001; }

  /**
   * Take `cost` segments. A borrowed ability (another element casting this one) has no battery and
   * is never charged; an online copy pays without asking, since its owner already did.
   */
  private pay(owner: Owner, cost: number): boolean {
    if (!this.isEl(owner)) return true;
    const s = this.side(owner);
    if (this.simulates(owner) && !this.canPay(owner, cost)) return false;
    s.charge = Math.max(0, s.charge - cost);
    return true;
  }

  private tickBattery(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.discharging = false; s.chargingBall = false; return; }
    if (!this.isEl(owner)) return;
    const riding = this.riding(owner);
    s.sparkBack = Math.min(OVERLOAD_BACK_PER_SEC, s.sparkBack + OVERLOAD_BACK_PER_SEC * this.dt);
    if (s.discharging) {
      s.charge = Math.max(0, s.charge - DISCHARGE_DRAIN * this.dt);
      if (this.simulates(owner) && s.charge <= 0) this.setDischarge(owner, false);
      return;
    }
    if (s.chargingBall) return;
    const cap = BATTERY_MAX + (riding ? OVERCHARGE : 0);
    if (s.charge < cap) s.charge = Math.min(cap, s.charge + REGEN_PER_SEC * (riding ? RIDE_REGEN_MULT : 1) * (this.focus(owner, 'skyfall') ? SKYFALL_REGEN_MULT : 1) * this.dt);
  }

  /** Memory's Rebirth: the struck side loses what it has banked. */
  rebirthDrain(owner: Owner): string | null {
    const s = this.side(owner);
    if (s.charge < 1) return null;
    const n = Math.floor(s.charge);
    s.charge -= n;
    return `−${n} BATTERY`;
  }

  // ── Shock ──────────────────────────────────────────────────────────────────

  private newWave(mult = 1): Wave { return { mult }; }
  /** Whether a conduit or the dragon can take this wave: not while it has a copy, unless that one is leaving this very moment. */
  private accepts(charges: Charge[], w: Wave): boolean {
    return !charges.some((c) => c.wave === w && (this.now < c.readyAt || c.waiting));
  }

  private applyShock(owner: Owner, f: Fighter, wave: Wave, delay = SHOCK_MS): boolean {
    if (!this.alive(f)) return false;
    let h = this.held.get(f);
    if (!h) { h = { list: [], x: f.x, y: f.y }; this.held.set(f, h); }
    // One that is due out this frame has as good as left: two bodies can swap theirs.
    const staying = h.list.filter((s) => s.leaveAt > this.now);
    if (staying.length >= SHOCK_MAX_HELD || staying.some((s) => s.wave === wave)) return false;
    h.list.push({ owner, leaveAt: this.now + delay, wave });
    if (f !== this.fighter(owner)) {
      this.stat(owner, 'shocksApplied');
      // Bound in Theseus' cord: every shock is another orange stack.
      if (this.binds.get(f)?.owner === owner) this.addEmber(owner, f);
    }
    return true;
  }

  private addEmber(owner: Owner, f: Fighter): void {
    const until = this.now + EMBER_MS * f.statusDurMult;
    const e = this.embers.get(f);
    if (e) { e.owner = owner; e.stacks.push(until); return; }
    this.embers.set(f, { owner, stacks: [until], nextAt: this.now + EMBER_EVERY_MS });
  }

  /** Let a shock go at (x, y): it jumps to everything in reach that is not already carrying it. Returns whether it found anything. */
  private release(owner: Owner, x: number, y: number, from: object, wave: Wave, spine?: Pt[]): boolean {
    const me = this.fighter(owner);
    const r = splashOf(me, SHOCK_R);
    const fx = this.fx(owner);
    const tones = wave.dark ? PLASMA_TONES : this.tones(owner);
    /** The point the arc leaves from: the nearest vertebra for the dragon. */
    const origin = (tx: number, ty: number): Pt => {
      if (!spine) return { x, y };
      let b = spine[0], bd = Infinity;
      for (const p of spine) { const d = Math.hypot(p.x - tx, p.y - ty); if (d < bd) { bd = d; b = p; } }
      return b;
    };
    const reach = (tx: number, ty: number, pad = 0): Pt | null => {
      const o = origin(tx, ty);
      return Math.hypot(o.x - tx, o.y - ty) <= r + pad ? o : null;
    };
    let any = false;
    let body = false;
    const jump = (o: Pt, tx: number, ty: number): void => {
      any = true;
      fx.arc(o.x, o.y, tx, ty, { width: 2.6, depth: 5.5, tones: tones });
    };
    for (const f of this.targetsOf(owner)) {
      if (f === from) continue;
      const o = reach(f.x, f.y, this.bodyR(f) * 0.5);
      if (o && this.applyShock(owner, f, wave)) { jump(o, f.x, f.y); body = true; }
    }
    // Only a release that reaches somebody counts: two conduits trade a charge between them all day.
    if (body && this.conduits.includes(from as Conduit)) this.stat(owner, 'conduitReleases');
    for (const c of this.conduits) {
      if (c === from || c.owner !== owner) continue;
      const o = reach(c.x, c.y);
      if (o && this.chargeConduit(c, wave)) jump(o, c.x, c.y - 22);
    }
    for (const d of this.dragons) {
      if (d === from || d.owner !== owner) continue;
      if (this.shockDragon(d, wave, x, y, r)) jump({ x, y }, d.spine[4].x, d.spine[4].y);
    }
    // Conductive Armor: the owner is one more body for it to run through.
    if (me !== from && (this.mastered(owner) || wave.dark) && this.alive(me) && !me.glassAway) {
      const o = reach(me.x, me.y);
      if (o && this.applyShock(owner, me, wave, wave.dark ? VOID_SHOCK_MS : SHOCK_MS)) jump(o, me.x, me.y);
    }
    if (any) this.sfx(owner, 'zap', x, 1.2 + Math.random() * 0.3, 0.3);
    return any;
  }

  private tickShocks(): void {
    const now = this.now;
    // Every shock that is due leaves its body before any of them lands, so bodies can swap them.
    const leaving: { f: Fighter; h: Held; out: Shock[] }[] = [];
    for (const [f, h] of this.held) {
      if (f.active) { h.x = f.x; h.y = f.y; }
      const out = h.list.filter((s) => now >= s.leaveAt);
      if (!out.length) continue;
      h.list = h.list.filter((s) => now < s.leaveAt);
      leaving.push({ f, h, out });
    }
    for (const { f, h, out } of leaving) {
      for (const s of out) {
        const mine = f === this.fighter(s.owner);
        this.fx(s.owner).sparks(h.x, h.y, 5, { speed: 150, size: 2, life: 260, tones: s.wave.dark ? PLASMA_TONES : this.tones(s.owner) });
        if (mine && s.wave.dark) voidFight?.absorbed();
        if (!mine) this.hurt(s.owner, f, SHOCK_DMG * s.wave.mult, h.x, h.y);
        this.release(s.owner, h.x, h.y, f, s.wave);
      }
    }
    for (const [f, h] of [...this.held]) if (!h.list.length) this.held.delete(f);

    // Heavy slow while shocked or bound. Written only where the shock is decided.
    const slow = new Set<Fighter>();
    for (const [f, h] of this.held) {
      if (h.list.some((s) => this.simulates(s.owner) && f !== this.fighter(s.owner))) slow.add(f);
    }
    for (const [f, b] of this.binds) if (this.simulates(b.owner)) slow.add(f);
    for (const f of this.slowed) if (!slow.has(f)) f.voltSlowMult = 1;
    for (const f of slow) f.voltSlowMult = f.unstoppable ? 1 : 1 - SHOCK_SLOW;
    this.slowed = slow;
    for (const owner of BOTH) {
      const foe = owner === 'player' ? this.api.npc : this.api.player;
      if (foe) foe.voltShocks = this.held.get(foe)?.list.filter((s) => s.owner === owner).length ?? 0;
    }
    for (const [f, until] of [...this.stuns]) if (!f.active || now >= until || f.unstoppable) this.stuns.delete(f);
  }

  /** Keep `heartShockMarked` on exactly the bodies an Electricity is fighting. */
  private tickHeart(): void {
    const want = new Set<Fighter>();
    if (this.isEl('player')) for (const f of this.api.enemies) if (f) want.add(f);
    if (this.isEl('npc') && this.api.player) for (const f of this.api.player.bodies()) want.add(f);
    for (const f of this.marked) if (!want.has(f)) f.heartShockMarked = false;
    for (const f of want) f.heartShockMarked = true;
    this.marked = want;
  }

  // ── Zeus Spear (Click) ─────────────────────────────────────────────────────

  doSpear(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.strikeNext) { s.strikeNext = false; this.doStrike(owner, tx, ty); return; }
    if (!this.pay(owner, COST.spear)) return;
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const x = f.x + Math.cos(ang) * 30, y = f.y + Math.sin(ang) * 30;
    const p = new Projectile(this.api.scene, x, y, 'proj-zeus-spear', this.spearDmg(owner), owner === 'player');
    this.api.projectiles.add(p);
    p.setRotation(ang);
    p.launch(Math.cos(ang) * SPEAR_SPEED, Math.sin(ang) * SPEAR_SPEED);
    this.spears.set(p, { x, y });
    this.avatars[owner]?.play('punch', ang);
    this.fx(owner).muzzleArc(f.x, f.y, ang, 1, 7, this.tones(owner));
  }

  /** Right click: a bolt at the cursor that leaves one of his spears standing. */
  private doStrike(owner: Owner, tx: number, ty: number): void {
    if (!this.pay(owner, COST.strike)) return;
    const p = this.clamp(tx, ty, 18);
    const f = this.fighter(owner);
    this.strikes.push({ owner, x: p.x, y: p.y, at: this.now + STRIKE_DELAY_MS });
    this.avatars[owner]?.play('raise', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'electric-charge', p.x, 1.5, 0.35);
  }

  private tickStrikes(): void {
    const now = this.now;
    this.strikes = this.strikes.filter((s) => {
      if (now < s.at) return true;
      this.fx(s.owner).skyStrike(s.x, s.y, 420, 7, this.tones(s.owner));
      this.sfx(s.owner, 'thunder', s.x, 1.25, 0.5);
      this.blast(s.owner, s.x, s.y, STRIKE_R, STRIKE_DMG);
      this.conduits.push({
        owner: s.owner, x: s.x, y: s.y, born: now, until: now + this.conduitMs(s.owner), seed: Math.random() * 10,
        charges: this.focus(s.owner, 'grid') ? [{ readyAt: now + SHOCK_MS, wave: this.newWave() }] : [], fieldUntil: 0, fieldAt: 0,
      });
      return false;
    });
  }

  private chargeConduit(c: Conduit, wave: Wave): boolean {
    if (c.charges.length >= CONDUIT_MAX_CHARGES || !this.accepts(c.charges, wave)) return false;
    c.charges.push({ readyAt: this.now + (wave.dark ? VOID_SHOCK_MS : SHOCK_MS), wave });
    return true;
  }

  /** Perfect Void: one of the boss's electric balls arcs into the player and any conduit within `r` of it. */
  voidZap(x: number, y: number, r: number): boolean {
    if (!this.isEl('player')) return false;
    const me = this.api.player, wave: Wave = { mult: 2, dark: true }, fx = this.fx('player');
    let any = false;
    const arc = (tx: number, ty: number): void => { any = true; fx.arc(x, y, tx, ty, { width: 3.4, depth: 5.6, tones: PLASMA_TONES }); };
    if (this.alive(me) && !me.downed && Math.hypot(me.x - x, me.y - y) <= r && this.applyShock('player', me, wave, VOID_SHOCK_MS)) arc(me.x, me.y);
    for (const c of this.conduits) if (c.owner === 'player' && Math.hypot(c.x - x, c.y - y) <= r && this.chargeConduit(c, wave)) arc(c.x, c.y - 22);
    if (any) this.sfx('player', 'plasma-arc', x, 0.8, 0.4);
    return any;
  }

  private tickConduits(): void {
    const now = this.now;
    this.conduits = this.conduits.filter((c) => {
      if (now < c.until) return true;
      this.fx(c.owner).smoke(c.x, c.y, 3, 14);
      return false;
    });
    for (const c of this.conduits) {
      // A ready charge waits for something to reach.
      c.charges = c.charges.filter((ch) => {
        if (now < ch.readyAt) return true;
        if (!this.release(c.owner, c.x, c.y - 20, c, ch.wave)) { ch.waiting = true; return true; }
        this.fx(c.owner).ring(c.x, c.y, 10, 60, this.tones(c.owner).hot, 260, 3, 4.6);
        return false;
      });
      if (now < c.fieldUntil && now >= c.fieldAt) {
        c.fieldAt = now + 1000;
        this.fx(c.owner).discharge(c.x, c.y, AURA_R, { tones: this.tones(c.owner) });
        this.sfx(c.owner, 'plasma-arc', c.x, 1.1, 0.4);
        this.blast(c.owner, c.x, c.y, AURA_R, FIELD_DMG * graftDamageMult(c));
      }
    }
  }

  /** The conduit of `owner` whose Shock Seek aura covers (x, y), if any. */
  private auraAt(owner: Owner, x: number, y: number): Conduit | null {
    if (!this.up(owner, 'click')) return null;
    return this.conduits.find((c) => c.owner === owner && Math.hypot(c.x - x, c.y - y) <= AURA_R) ?? null;
  }

  /** Where Shock Seek sends a shot: somebody inside the aura first, then the nearest enemy anywhere. */
  private seekTarget(c: Conduit, x: number, y: number): Fighter | null {
    const inside = this.targetsOf(c.owner).filter((f) => Math.hypot(f.x - c.x, f.y - c.y) <= AURA_R + this.bodyR(f));
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of inside) { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } }
    return best ?? this.nearest(c.owner, x, y);
  }

  private steer(p: Projectile, c: Conduit): void {
    let set = this.turned.get(p);
    if (!set) { set = new Set(); this.turned.set(p, set); }
    if (set.has(c)) return;
    const f = this.seekTarget(c, p.x, p.y);
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    if (!f || !body) return;
    set.add(c);
    const sp = body.velocity.length();
    const a = Math.atan2(f.y - p.y, f.x - p.x);
    p.setRotation(a);
    body.setVelocity(Math.cos(a) * sp, Math.sin(a) * sp);
    this.fx(c.owner).arc(c.x, c.y - 24, p.x, p.y, { width: 1.8, depth: 5.5, tones: this.tones(c.owner) });
    this.sfx(c.owner, 'zap', p.x, 1.7, 0.25);
  }

  private tickSpears(): void {
    for (const [p, last] of [...this.spears]) {
      if (!p.active || !p.body) { this.spears.delete(p); continue; }
      const owner: Owner = p.isFromPlayer ? 'player' : 'npc';
      for (const c of this.conduits) {
        if (c.owner !== owner || this.now - c.born < 60) continue;
        if (this.segDist(c.x, c.y - 10, last.x, last.y, p.x, p.y) > CONDUIT_HIT_R) continue;
        if (this.turned.get(p)?.has(c)) continue;
        this.chargeConduit(c, this.newWave(graftDamageMult(c)));
        this.fx(owner).flash(c.x, c.y - 20, 16, 6, this.tones(owner));
        this.sfx(owner, 'status-shock', c.x, 1.3, 0.45);
        // Without Shock Seek the spear is spent in the conduit; with it, it comes out aimed.
        if (this.up(owner, 'click') && this.seekTarget(c, p.x, p.y)) this.steer(p, c);
        else { this.spears.delete(p); p.destroy(); }
        break;
      }
      if (p.active) { last.x = p.x; last.y = p.y; }
    }
  }

  /** Shock Seek: any shot of the owner's, from any element, is turned as it enters an aura. */
  private tickSeek(): void {
    if (!this.conduits.length) return;
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || !p.body || p.isHeal) continue;
      const c = this.auraAt(p.isFromPlayer ? 'player' : 'npc', p.x, p.y);
      if (!c) continue;
      // A spear on its way into the planted one is left alone: it charges it, then gets turned.
      const v = (p.body as Phaser.Physics.Arcade.Body).velocity;
      if (this.spears.has(p) && (c.x - p.x) * v.x + (c.y - p.y) * v.y > 0
        && this.segDist(c.x, c.y - 10, p.x, p.y, p.x + v.x, p.y + v.y) <= CONDUIT_HIT_R) continue;
      this.steer(p, c);
    }
  }

  // ── Lightning Ball (E) ─────────────────────────────────────────────────────

  doBall(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const extra = this.simulates(owner) ? s.ballExtra / BALL_EXTRA_MAX : s.nextPower;
    s.ballExtra = 0;
    s.nextPower = 0;
    s.chargingBall = false;
    if (!this.pay(owner, COST.ball)) return;
    const power = Phaser.Math.Clamp(extra, 0, 1);
    const f = this.fighter(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    if (voidFight && owner === 'player') {
      voidFight.summonOrb(tx, ty, power);
      this.avatars[owner]?.play('clap', a);
      this.fx(owner).muzzleArc(f.x, f.y, a, 1.6, 7, PLASMA_TONES);
      return;
    }
    const sp = BALL_SPEED * (1 + 1.6 * power);
    this.balls.push({
      owner, x: f.x + Math.cos(a) * 34, y: f.y + Math.sin(a) * 34, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      power, until: this.now + BALL_MS, tickAt: this.now + 200,
    });
    this.avatars[owner]?.play('clap', a);
    this.fx(owner).muzzleArc(f.x, f.y, a, 1.6, 7, this.tones(owner));
  }

  private tickBalls(): void {
    const now = this.now;
    const b = this.api.bounds;
    this.balls = this.balls.filter((o) => {
      o.x += o.vx * this.dt;
      o.y += o.vy * this.dt;
      const gone = o.x < b.left - 30 || o.x > b.right + 30 || o.y < b.top - 30 || o.y > b.bottom + 30;
      if (now >= o.until || gone) {
        this.fx(o.owner).ring(o.x, o.y, 26, 4, this.tones(o.owner).hot, 260, 3, 5);
        return false;
      }
      if (now >= o.tickAt) {
        o.tickAt = now + (this.focus(o.owner, 'grid') ? GRID_BALL_TICK_MS : BALL_TICK_MS) * (1 - 0.55 * o.power);
        this.crackle(o.owner, o.x, o.y, BALL_REACH, BALL_DMG);
      }
      return true;
    });
  }

  /** One beat of a ball: everything in reach is hurt and shocked, and anything that conducts takes one too. */
  private crackle(owner: Owner, x: number, y: number, baseR: number, dmg: number, mult = 1, skip?: Dragon): void {
    const r = splashOf(this.fighter(owner), baseR);
    const wave = this.newWave(mult);
    const fx = this.fx(owner);
    const tones = this.tones(owner);
    let hit = false;
    for (const f of this.targetsOf(owner)) {
      if (Math.hypot(f.x - x, f.y - y) > r + this.bodyR(f)) continue;
      hit = true;
      fx.arc(x, y, f.x, f.y, { width: 3, depth: 6, tones: tones });
      this.hurt(owner, f, dmg * mult, x, y, { aoe: true });
      this.applyShock(owner, f, wave);
    }
    for (const c of this.conduits) {
      if (c.owner === owner && Math.hypot(c.x - x, c.y - y) <= r && this.chargeConduit(c, wave)) { hit = true; fx.arc(x, y, c.x, c.y - 22, { width: 2, depth: 6, tones: tones }); }
    }
    for (const d of this.dragons) if (d !== skip && d.owner === owner) this.shockDragon(d, wave, x, y, r);
    const me = this.fighter(owner);
    if (this.mastered(owner) && this.alive(me) && !me.glassAway && Math.hypot(me.x - x, me.y - y) <= r && this.applyShock(owner, me, wave)) {
      fx.arc(x, y, me.x, me.y, { width: 2, depth: 6, tones: tones });
    }
    if (hit) this.sfx(owner, 'zap', x, 0.9 + Math.random() * 0.3, 0.35);
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg * mult);
  }

  // ── Discharge (R) ──────────────────────────────────────────────────────────

  doDischarge(owner: Owner): void {
    // The copy waits for the owner's word on whether it is running.
    if (!this.simulates(owner)) return;
    if (!this.isEl(owner)) { for (let i = 0; i < 24; i++) this.spray(owner); return; }
    this.setDischarge(owner, !this.side(owner).discharging);
  }

  private setDischarge(owner: Owner, on: boolean): void {
    const s = this.side(owner);
    if (on && this.simulates(owner) && s.charge < 1) return;
    if (s.discharging === on) return;
    s.discharging = on;
    s.sparkAt = this.now;
    this.send(owner, `elx-rx:${on ? 1 : 0}`);
    const f = this.fighter(owner);
    if (on) { this.fx(owner).ignite(f.x, f.y, 34, 6, this.tones(owner)); this.sfx(owner, 'plasma-arc', f.x, 1.2, 0.5); }
  }

  /** One spark down the line he is facing. */
  private spray(owner: Owner): void {
    const ang = this.aimOf(owner) + (Math.random() - 0.5) * 2 * SPRAY_CHOKE;
    this.spawnSpark(owner, ang, ang);
  }

  private spawnSpark(owner: Owner, ang: number, dir: number | null = null): void {
    const f = this.fighter(owner);
    const x = f.x + Math.cos(ang) * 24, y = f.y + Math.sin(ang) * 24;
    this.sparks.push({
      owner, x, y, vx: Math.cos(ang) * SPARK_BURST, vy: Math.sin(ang) * SPARK_BURST, born: this.now,
      spurtAt: this.now + 90 + Math.random() * 130, dir, side: Math.random() < 0.5 ? 1 : -1, trail: [{ x, y }],
    });
  }

  /** Loose `n` sparks at once, all round. */
  private letFly(owner: Owner, n: number): void {
    for (let i = 0; i < n; i++) this.spawnSpark(owner, (i / n) * TAU + Math.random() * 0.4);
  }

  /** Overload: a spark that lands puts a little back, up to `OVERLOAD_BACK_PER_SEC`. */
  private sparkFeed(owner: Owner): void {
    const s = this.side(owner);
    const n = Math.min(OVERLOAD_SPARK_BACK, s.sparkBack, BATTERY_MAX - s.charge);
    if (n <= 0) return;
    s.sparkBack -= n;
    s.charge += n;
  }

  private tickSparks(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.discharging) continue;
      const every = this.focus(owner, 'overload') ? OVERLOAD_SPARK_EVERY_MS : SPARK_EVERY_MS;
      while (now >= s.sparkAt) { s.sparkAt += every; this.spray(owner); }
    }
    if (this.sparks.length) {
      const b = this.api.bounds;
      const keep = Math.exp(-SPARK_DRAG * this.dt);
      const foes: Record<Owner, Fighter[]> = { player: this.targetsOf('player'), npc: this.targetsOf('npc') };
      this.sparks = this.sparks.filter((k) => {
        if (now - k.born > sparkLife(k)) return false;
        if (now >= k.spurtAt) {
          // A new spurt: zigzagging down its line, or anywhere at all if loose, unless a conduit's aura has hold of it.
          k.spurtAt = now + 120 + Math.random() * 170;
          const c = this.auraAt(k.owner, k.x, k.y);
          const f = c ? this.seekTarget(c, k.x, k.y) : null;
          k.side = -k.side;
          const a = f ? Math.atan2(f.y - k.y, f.x - k.x)
            : k.dir === null ? Math.random() * TAU
              : k.dir + k.side * (SPRAY_KICK_MIN + Math.random() * SPRAY_KICK_VAR);
          const v = SPARK_BURST * (0.7 + Math.random() * 0.6);
          k.vx = Math.cos(a) * v; k.vy = Math.sin(a) * v;
          k.trail.unshift({ x: k.x, y: k.y });
          if (k.trail.length > 4) k.trail.pop();
        }
        k.vx *= keep; k.vy *= keep;
        const ox = k.x, oy = k.y;
        k.x += k.vx * this.dt; k.y += k.vy * this.dt;
        if (k.x < b.left + 4 || k.x > b.right - 4) { k.vx = -k.vx; if (k.dir !== null) k.dir = Math.PI - k.dir; k.x = Phaser.Math.Clamp(k.x, b.left + 4, b.right - 4); }
        if (k.y < b.top + 4 || k.y > b.bottom - 4) { k.vy = -k.vy; if (k.dir !== null) k.dir = -k.dir; k.y = Phaser.Math.Clamp(k.y, b.top + 4, b.bottom - 4); }
        for (const f of foes[k.owner]) {
          if (this.segDist(f.x, f.y, ox, oy, k.x, k.y) > this.bodyR(f) + 5) continue;
          this.hurt(k.owner, f, k.dir === null ? LOOSE_SPARK_DMG : SPARK_DMG, k.x, k.y);
          this.stat(k.owner, 'sparkHits');
          if (this.focus(k.owner, 'overload')) this.sparkFeed(k.owner);
          if (this.up(k.owner, 'r')) this.aftershocks.push({ owner: k.owner, f, at: now + AFTERSHOCK_MS });
          this.fx(k.owner).sparks(k.x, k.y, 3, { speed: 110, size: 1.6, life: 180, tones: this.tones(k.owner) });
          return false;
        }
        return true;
      });
    }
    this.aftershocks = this.aftershocks.filter((a) => {
      if (now < a.at) return true;
      if (this.alive(a.f)) {
        this.hurt(a.owner, a.f, AFTERSHOCK_DMG, a.f.x, a.f.y);
        this.fx(a.owner).arcStar(a.f.x, a.f.y, 20, 4, 220, 6, this.tones(a.owner));
      }
      return false;
    });
  }

  // ── Flash Step (F) ─────────────────────────────────────────────────────────

  doFlash(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.flash || !this.alive(f) || (this.simulates(owner) && this.now < s.flashReadyAt)) return;
    this.dismount(owner);
    if (s.discharging) this.setDischarge(owner, false);
    s.chargingBall = false;
    this.fx(owner).ascend(f.x, f.y, 7, this.tones(owner));
    this.sfx(owner, 'thunder', f.x, 1.4, 0.4);
    s.flash = { x: f.x, y: f.y, at: this.now + this.flashMs(owner), wasInvisible: f.forceInvisible };
    f.glassAway = true;
    f.forceInvisible = true;
    f.setAlpha(0);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.setVelocity(0, 0); body.enable = false; }
    if (this.isEl(owner) && this.up(owner, 'f')) s.charge = Math.max(s.charge, Math.min(BATTERY_MAX, s.charge + FLASH_GAIN));
  }

  /** Bring him back to the ground, his body his own again. */
  private endFlash(owner: Owner, land: boolean): void {
    const s = this.side(owner);
    const fl = s.flash;
    if (!fl) return;
    s.flash = null;
    const f = this.fighter(owner);
    if (!f) return;
    f.glassAway = false;
    f.forceInvisible = fl.wasInvisible;
    if (f.active) f.setAlpha(f.forceInvisible ? 0 : 1);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.enable = true; body.reset(fl.x, fl.y); }
    if (!land || !this.alive(f)) return;
    this.fx(owner).thunderbolt(fl.x, fl.y, this.flashR(owner), 7, this.tones(owner));
    this.fx(owner).ring(fl.x, fl.y, 12, this.flashR(owner), this.tones(owner).hot, 420, 5, 4.6);
    this.sfx(owner, 'thunder', fl.x, 0.9, 0.7);
    this.avatars[owner]?.play('slam');
    if (owner === 'player') this.api.scene.cameras.main.shake(240, 0.009);
    const wave = this.newWave();
    this.blast(owner, fl.x, fl.y, this.flashR(owner), this.focus(owner, 'skyfall') ? SKYFALL_DMG : FLASH_DMG, (t) => {
      this.applyShock(owner, t, wave);
      this.stat(owner, 'flashHits');
    });
    if (this.focus(owner, 'skyfall')) this.letFly(owner, SKYFALL_SPARKS);
    // Two shocks of his own, leaving one after the other.
    this.applyShock(owner, f, this.newWave(), SHOCK_MS);
    this.applyShock(owner, f, this.newWave(), SHOCK_MS * 2);
    s.flashReadyAt = this.now + SHOCK_MS * 2;
  }

  private tickFlash(owner: Owner): void {
    const s = this.side(owner);
    const fl = s.flash;
    if (!fl) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { this.endFlash(owner, false); return; }
    if (this.simulates(owner) && this.now < fl.at - FLASH_LOCK_MS) {
      const g = owner === 'player' ? { x: this.api.pointer.worldX, y: this.api.pointer.worldY } : this.nearest(owner, fl.x, fl.y);
      if (g) {
        const d = Math.hypot(g.x - fl.x, g.y - fl.y);
        const step = Math.min(d, (owner === 'player' ? FLASH_STEER : FLASH_BOT_STEER) * this.dt);
        if (d > 0.5) Object.assign(fl, this.clamp(fl.x + ((g.x - fl.x) / d) * step, fl.y + ((g.y - fl.y) / d) * step, 22));
      }
    }
    f.setPosition(fl.x, fl.y);
    // Held every frame: other things (an online state packet, a hit's blink) put a body's alpha back.
    f.forceInvisible = true;
    f.setAlpha(0);
    if (this.now >= fl.at) this.endFlash(owner, true);
  }

  // ── Lightning Dragon (Q) ───────────────────────────────────────────────────

  doDragon(owner: Owner): void {
    const f = this.fighter(owner);
    // One at a time: a second call replaces the first.
    for (const d of this.dragons.filter((o) => o.owner === owner)) this.killDragon(d);
    const t = this.nearest(owner, f.x, f.y);
    const ang = t ? Math.atan2(t.y - f.y, t.x - f.x) : -Math.PI / 2;
    const spine: Pt[] = [];
    // It pours up out of him: the whole length starts coiled at his feet.
    for (let i = 0; i < DRAGON_NODES; i++) {
      const p = i * 0.55, r = 18 + i * 1.6;
      spine.push({ x: f.x + Math.cos(ang - p) * r, y: f.y + Math.sin(ang - p) * r });
    }
    this.dragons.push({
      owner, spine, ang, born: this.now, until: this.now + DRAGON_MS, charges: [], rammed: new Map(), ballAt: this.now + 500,
      passUntil: 0, ridden: false, net: null,
    });
    this.avatars[owner]?.play('raise');
    this.fx(owner).skyStrike(f.x, f.y, 520, 7, this.tones(owner));
    this.sfx(owner, 'roar', f.x, 1.5, 0.6);
    this.api.scene.cameras.main.shake(260, 0.005);
  }

  private dragonOf(owner: Owner): Dragon | undefined { return this.dragons.find((d) => d.owner === owner); }
  private riding(owner: Owner): boolean { return this.dragonOf(owner)?.ridden ?? false; }

  private killDragon(d: Dragon): void {
    if (d.ridden) this.dismount(d.owner);
    this.dragons = this.dragons.filter((o) => o !== d);
    for (let i = 0; i < d.spine.length; i += 3) this.fx(d.owner).sparks(d.spine[i].x, d.spine[i].y, 4, { speed: 130, size: 2.2, life: 380, tones: this.tones(d.owner) });
  }

  private dragonDist(d: Dragon, x: number, y: number): number {
    let m = Infinity;
    for (const p of d.spine) m = Math.min(m, Math.hypot(p.x - x, p.y - y));
    return m;
  }

  /** Give the dragon a shock to hold (two at most) if any of it is within `r` of the source. */
  private shockDragon(d: Dragon, wave: Wave, x: number, y: number, r: number): boolean {
    if (d.charges.length >= DRAGON_STORE || !this.accepts(d.charges, wave) || this.dragonDist(d, x, y) > r) return false;
    d.charges.push({ readyAt: this.now + SHOCK_MS, wave });
    return true;
  }

  private tickDragons(): void {
    const now = this.now;
    for (const d of [...this.dragons]) {
      if (now >= d.until) { this.killDragon(d); continue; }
      this.flyDragon(d);
      const head = d.spine[0];
      const mult = graftDamageMult(d);
      for (const f of this.targetsOf(d.owner)) {
        if (Math.hypot(f.x - head.x, f.y - head.y) > DRAGON_RAM_R + this.bodyR(f) || now < (d.rammed.get(f) ?? 0)) continue;
        d.rammed.set(f, now + DRAGON_RAM_CD_MS);
        d.passUntil = now + 420;
        this.hurt(d.owner, f, DRAGON_RAM_DMG * mult, head.x, head.y);
        this.stat(d.owner, 'dragonHits');
        this.fx(d.owner).flash(f.x, f.y, 26, 7, this.tones(d.owner));
        this.sfx(d.owner, 'explosion-small', f.x, 1.3, 0.4);
      }
      if (now >= d.ballAt) {
        d.ballAt = now + DRAGON_BALL_TICK_MS;
        this.crackle(d.owner, head.x + Math.cos(d.ang) * 28, head.y + Math.sin(d.ang) * 28, DRAGON_BALL_REACH, 1, mult, d);
      }
      d.charges = d.charges.filter((c) => {
        if (now < c.readyAt) return true;
        c.waiting = !this.release(d.owner, head.x, head.y, d, c.wave, d.spine);
        return c.waiting;
      });
    }
    for (const owner of BOTH) this.tickRide(owner);
  }

  private flyDragon(d: Dragon): void {
    const head = d.spine[0];
    const now = this.now;
    const b = this.api.bounds;
    let want: number | null = null;
    if (!this.simulates(d.owner)) {
      if (d.net) {
        const k = Math.min(1, this.dt * 9);
        head.x += (d.net.x - head.x) * k; head.y += (d.net.y - head.y) * k;
        d.ang += Phaser.Math.Angle.Wrap(d.net.ang - d.ang) * k;
        d.net.x += Math.cos(d.net.ang) * DRAGON_SPEED * this.dt; d.net.y += Math.sin(d.net.ang) * DRAGON_SPEED * this.dt;
        this.trail(d);
        return;
      }
    } else if (d.ridden && d.owner === 'player') {
      // The rider steers with the movement keys; hands off, it hunts.
      const { wKey, aKey, sKey, dKey } = this.api;
      const kx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0), ky = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
      if (kx || ky) want = Math.atan2(ky, kx);
    }
    if (want === null && now >= d.passUntil) {
      const f = this.nearest(d.owner, head.x, head.y);
      if (f) want = Math.atan2(f.y - head.y, f.x - head.x);
    }
    const m = 26;
    if (head.x < b.left + m || head.x > b.right - m || head.y < b.top + m || head.y > b.bottom - m) {
      const inward = Math.atan2(b.centerY - head.y, b.centerX - head.x);
      if (want === null || !d.ridden) want = inward;
    }
    if (want !== null) d.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - d.ang), -DRAGON_TURN * this.dt, DRAGON_TURN * this.dt);
    // The noodle: it swims rather than flies straight.
    const swim = d.ang + Math.sin(this.t * 6) * 0.45;
    const sp = d.ridden ? DRAGON_RIDE_SPEED : DRAGON_SPEED;
    head.x = Phaser.Math.Clamp(head.x + Math.cos(swim) * sp * this.dt, b.left + 10, b.right - 10);
    head.y = Phaser.Math.Clamp(head.y + Math.sin(swim) * sp * this.dt, b.top + 10, b.bottom - 10);
    this.trail(d);
  }

  /** Every vertebra follows the one ahead of it. */
  private trail(d: Dragon): void {
    for (let i = 1; i < d.spine.length; i++) {
      const p = d.spine[i - 1], q = d.spine[i];
      const dx = q.x - p.x, dy = q.y - p.y;
      const l = Math.hypot(dx, dy) || 1;
      if (l > DRAGON_SEG) { q.x = p.x + (dx / l) * DRAGON_SEG; q.y = p.y + (dy / l) * DRAGON_SEG; }
    }
  }

  private seat(d: Dragon): Pt {
    const p = d.spine[DRAGON_SEAT - 1], q = d.spine[DRAGON_SEAT + 1], m = d.spine[DRAGON_SEAT];
    const a = Math.atan2(p.y - q.y, p.x - q.x);
    const s = Math.cos(a) >= 0 ? -1 : 1;
    return this.clamp(m.x - Math.sin(a) * 18 * s, m.y + Math.cos(a) * 18 * s, 20);
  }

  private mount(owner: Owner, d: Dragon): void {
    if (d.ridden || this.side(owner).flash) return;
    const f = this.fighter(owner);
    const s = this.side(owner);
    d.ridden = true;
    s.stored = 0;
    s.storeAt = this.now + RIDE_SPARK_MS;
    this.send(owner, 'elx-rd:1:0');
    this.fx(owner).teleport(f.x, f.y, d.spine[DRAGON_SEAT].x, d.spine[DRAGON_SEAT].y, 5, this.tones(owner));
    this.sfx(owner, 'electric-charge', f.x, 1.3, 0.5);
  }

  /** Off the dragon: everything he picked up on the way goes off at once. */
  private dismount(owner: Owner, loose = this.side(owner).stored): void {
    const d = this.dragonOf(owner);
    if (!d?.ridden) return;
    const s = this.side(owner);
    d.ridden = false;
    this.send(owner, `elx-rd:0:${loose}`);
    s.stored = 0;
    if (loose > 0) {
      const f = this.fighter(owner);
      this.letFly(owner, loose);
      this.fx(owner).ring(f.x, f.y, 14, 70, this.tones(owner).hot, 320, 4, 6);
      this.sfx(owner, 'plasma-arc', f.x, 1.4, 0.55);
    }
  }

  private tickRide(owner: Owner): void {
    const d = this.dragonOf(owner);
    if (!d?.ridden) return;
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.stored = 0; this.dismount(owner); return; }
    if (this.now >= s.storeAt) { s.storeAt = this.now + RIDE_SPARK_MS; s.stored = Math.min(RIDE_SPARK_MAX, s.stored + 1); }
    // The player rides through `playerVelocity`; the bot's body is carried here.
    if (owner === 'npc' && this.simulates('npc')) {
      const p = this.seat(d);
      const k = Math.min(1, this.dt * 14);
      f.setPosition(f.x + (p.x - f.x) * k, f.y + (p.y - f.y) * k);
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  playerVelocity(): { vx: number; vy: number } | null {
    const d = this.dragonOf('player');
    const f = this.api.player;
    if (!d?.ridden || !this.alive(f)) return null;
    const p = this.seat(d);
    const v = { x: (p.x - f.x) * 14, y: (p.y - f.y) * 14 };
    const l = Math.hypot(v.x, v.y);
    const k = l > 1000 ? 1000 / l : 1;
    return { vx: v.x * k, vy: v.y * k };
  }

  // ── Theseus' Binds (mastery) ───────────────────────────────────────────────

  private doBinds(owner: Owner, ang: number): boolean {
    const s = this.side(owner);
    if (s.cord || !this.pay(owner, COST.binds)) return false;
    s.cord = { ang, len: 20, bound: [], until: 0, touched: new Set(), out: true };
    this.send(owner, `elx-cd:${ang.toFixed(3)}`);
    this.avatars[owner]?.play('sweep', ang);
    this.sfx(owner, 'whip', this.fighter(owner).x, 1.1, 0.6);
    return true;
  }

  private tickCord(owner: Owner): void {
    const s = this.side(owner);
    const c = s.cord;
    if (!c) return;
    const f = this.fighter(owner);
    const now = this.now;
    if (!this.alive(f) || s.flash) {
      for (const t of c.bound) this.binds.delete(t);
      s.cord = null;
      return;
    }
    if (c.out) {
      c.len += CORD_SPEED * this.dt;
      const ux = Math.cos(c.ang), uy = Math.sin(c.ang);
      const hx = f.x + ux * c.len, hy = f.y + uy * c.len;
      const near = (x: number, y: number, r: number): boolean => this.segDist(x, y, f.x, f.y, hx, hy) <= r + CORD_WIDTH;
      for (const t of this.targetsOf(owner)) {
        if (c.touched.has(t) || !near(t.x, t.y, this.bodyR(t))) continue;
        c.touched.add(t);
        c.bound.push(t);
        c.until = now + BIND_MS;
        this.binds.set(t, { owner, until: now + BIND_MS * t.statusDurMult, tickAt: now, jitterAt: now });
        this.applyShock(owner, t, this.newWave());
        this.sfx(owner, 'grapple', t.x, 1.1, 0.5);
      }
      for (const k of this.conduits) {
        if (k.owner !== owner || c.touched.has(k) || !near(k.x, k.y - 14, 12)) continue;
        c.touched.add(k);
        k.fieldUntil = now + FIELD_MS;
        k.fieldAt = now;
        k.until = Math.max(k.until, k.fieldUntil);
        this.sfx(owner, 'electric-charge', k.x, 1.1, 0.5);
      }
      for (const o of this.balls) {
        if (o.owner !== owner || c.touched.has(o) || !near(o.x, o.y, 18)) continue;
        c.touched.add(o);
        const sp = Math.hypot(o.vx, o.vy);
        const d = Math.hypot(f.x - o.x, f.y - o.y) || 1;
        o.vx = ((f.x - o.x) / d) * sp; o.vy = ((f.y - o.y) / d) * sp;
        // Long enough to get all the way back and past him.
        o.until = Math.max(o.until, now + ((d + 160) / sp) * 1000);
        this.sfx(owner, 'grapple', o.x, 1.3, 0.5);
      }
      const dr = this.dragonOf(owner);
      if (dr && !dr.ridden && dr.spine.some((p) => near(p.x, p.y, 10))) {
        s.cord = null;
        for (const t of c.bound) this.binds.delete(t);
        if (this.simulates(owner)) this.mount(owner, dr);
        return;
      }
      if (c.len >= CORD_RANGE) { c.out = false; if (!c.bound.length) c.until = now + 160; }
    }
    c.bound = c.bound.filter((t) => this.alive(t) && this.binds.has(t));
    if (!c.out && (now >= c.until || (!c.bound.length && c.until - now > 200))) s.cord = null;
  }

  private tickBinds(): void {
    const now = this.now;
    for (const [f, b] of [...this.binds]) {
      if (!this.alive(f) || now >= b.until) { this.binds.delete(f); continue; }
      const me = this.fighter(b.owner);
      if (now >= b.tickAt) {
        b.tickAt = now + BIND_TICK_MS;
        this.hurt(b.owner, f, BIND_DMG, me.x, me.y, { dot: true });
        this.fx(b.owner).sparks(f.x, f.y, 3, { speed: 120, size: 2, life: 220, tones: this.tones(b.owner) });
        this.stat(b.owner, 'shocksApplied');
      }
      if (now >= b.jitterAt) {
        b.jitterAt = now + JITTER_EVERY_MS;
        if (this.simulates(b.owner)) this.jitter(f, JITTER_STUN_MS);
      }
    }
    for (const [f, e] of [...this.embers]) {
      e.stacks = e.stacks.filter((u) => now < u);
      if (!e.stacks.length || !this.alive(f)) { this.embers.delete(f); continue; }
      if (now < e.nextAt) continue;
      // More stacks do not bite harder, only more often.
      e.nextAt = now + Math.max(EMBER_MIN_MS, EMBER_EVERY_MS / e.stacks.length);
      this.hurt(e.owner, f, EMBER_DMG, f.x, f.y, { dot: true });
    }
  }

  /** A moment's stop in the legs. */
  private jitter(f: Fighter, ms: number): void {
    if (f.netGhost) { if (this.online) this.api.broadcast(`elx-ji:${ms}`); return; }
    if (f.unstoppable) return;
    const until = this.now + ms;
    this.stuns.set(f, until);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, until);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (this.side(owner).flash && f) { f.glassAway = false; f.forceInvisible = false; }
      if (f) { f.heartShockMarked = false; f.heartShockStacks = 0; f.voltSlowMult = 1; f.voltShocks = 0; }
      this.avatars[owner]?.destroy();
    }
    for (const f of this.marked) { f.heartShockMarked = false; f.heartShockStacks = 0; }
    for (const f of this.slowed) f.voltSlowMult = 1;
    this.avatars = { player: null, npc: null };
    this.fxs = null;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.held = new Map();
    this.binds = new Map();
    this.embers = new Map();
    this.stuns = new Map();
    this.slowed = new Set();
    this.marked = new Set();
    this.conduits = [];
    this.strikes = [];
    this.balls = [];
    this.sparks = [];
    this.aftershocks = [];
    this.dragons = [];
    this.spears = new Map();
    this.leftWas = this.rightWas = false;
    this.syncAt = 0;
    this.t = 0;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const tx of this.vulnTexts.values()) tx.destroy();
    this.vulnTexts.clear();
    for (const g of [this.groundGfx, this.objGfx, this.fxGfx, this.skyGfx]) g?.destroy();
    this.groundGfx = this.objGfx = this.fxGfx = this.skyGfx = null;
  }

  private idle(): boolean {
    if (this.isEl('player') || this.isEl('npc') || this.avatars.player || this.avatars.npc) return false;
    if (this.sides.player.flash || this.sides.npc.flash) return false;
    return !(this.held.size || this.binds.size || this.embers.size || this.stuns.size || this.slowed.size || this.marked.size
      || this.conduits.length || this.strikes.length || this.balls.length || this.sparks.length || this.aftershocks.length
      || this.dragons.length || this.spears.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) { if (this.groundGfx) this.destroyLayers(); return; }
    this.dt = Math.min(0.05, delta / 1000);
    this.t += this.dt;
    const { scene } = this.api;
    this.groundGfx ??= scene.add.graphics().setDepth(3.3);
    this.objGfx ??= scene.add.graphics().setDepth(4.7);
    this.fxGfx ??= scene.add.graphics().setDepth(6.4);
    this.skyGfx ??= scene.add.graphics().setDepth(6.9);

    this.tickHeart();
    for (const owner of BOTH) {
      this.tickBattery(owner);
      this.tickFlash(owner);
      this.tickCord(owner);
    }
    this.tickStrikes();
    this.tickSpears();
    this.tickSeek();
    this.tickConduits();
    this.tickBalls();
    this.tickSparks();
    this.tickDragons();
    this.tickBinds();
    this.tickShocks();
    this.tickSync();
    this.updateAvatars(delta);
    this.draw();
    this.drawVulnerability();
  }

  private tickSync(): void {
    if (!this.api.isOnline || !this.isEl('player') || this.now < this.syncAt) return;
    this.syncAt = this.now + SYNC_MS;
    const s = this.sides.player;
    const r = Math.round;
    this.api.broadcast(`elx-bt:${s.charge.toFixed(1)}`);
    if (s.flash) this.api.broadcast(`elx-fm:${r(s.flash.x)}:${r(s.flash.y)}`);
    const d = this.dragonOf('player');
    if (d) this.api.broadcast(`elx-dg:${r(d.spine[0].x)}:${r(d.spine[0].y)}:${d.ang.toFixed(2)}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!, og = this.objGfx!, fg = this.fxGfx!, sg = this.skyGfx!;
    for (const g of [gg, og, fg, sg]) g.clear();
    const now = this.now;
    const t = this.t;

    for (const s of this.strikes) drawStrikeMark(gg, this.cols[s.owner], this.tones(s.owner), s.x, s.y, STRIKE_R, 1 - Math.max(0, s.at - now) / STRIKE_DELAY_MS, t);
    for (const c of [...this.conduits].sort((a, b) => a.y - b.y)) {
      drawConduit(gg, og, this.cols[c.owner], this.tones(c.owner), {
        x: c.x, y: c.y, seed: c.seed, t,
        born: Math.min(1, (now - c.born) / 90),
        charges: c.charges.length,
        life: Math.max(0, (c.until - now) / this.conduitMs(c.owner)),
        aura: this.up(c.owner, 'click') ? AURA_R : 0,
        field: Phaser.Math.Clamp((c.fieldUntil - now) / 400, 0, 1),
        fieldR: AURA_R,
        gold: this.mastered(c.owner),
      });
    }
    for (const b of this.balls) {
      drawLightningBall(og, this.cols[b.owner], this.tones(b.owner), b.x, b.y, 17 + b.power * 4, t, b.power, BALL_REACH);
    }
    for (const k of this.sparks) drawSpark(fg, this.cols[k.owner], this.tones(k.owner), k.trail, k.x, k.y, Math.min(1, (sparkLife(k) - (now - k.born)) / 250));
    for (const [f, h] of this.held) {
      const by = h.list[0]?.owner;
      if (!by || !this.alive(f) || f.glassAway || f.alpha <= 0) continue;
      const dark = h.list.some((s) => s.wave.dark);
      if (f === this.fighter(by) && !dark) continue;
      drawShocked(fg, dark ? (c) => c : this.cols[by], dark ? PLASMA_TONES : this.tones(by), f.x, f.y, this.bodyR(f), h.list.length, t);
    }
    for (const [f, e] of this.embers) if (this.alive(f)) drawEmberBurn(fg, this.cols[e.owner], f.x, f.y, this.bodyR(f), e.stacks.length, t);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.cols[owner], tones = this.tones(owner);
      const d = this.dragonOf(owner);
      if (d) {
        const f2 = this.alive(f) ? this.dragonDist(d, f.x, f.y) : Infinity;
        drawDragon(sg, col, tones, {
          spine: d.spine, ang: d.ang, t, charges: d.charges.length,
          a: Math.min(1, (now - d.born) / 350, (d.until - now) / 500),
          ridable: owner === 'player' && !d.ridden && this.up(owner, 'q') && f2 <= DRAGON_MOUNT_R,
        });
      }
      if (s.flash) {
        const left = s.flash.at - now;
        if (left < FLASH_LEADER_MS) drawLeader(sg, col, tones, s.flash.x, s.flash.y, 1 - Math.max(0, left) / FLASH_LEADER_MS);
      }
      if (s.flash) drawLanding(gg, col, tones, s.flash.x, s.flash.y, this.flashR(owner), 1 - Phaser.Math.Clamp((s.flash.at - now) / this.flashMs(owner), 0, 1), t);
      if (!this.alive(f) || s.flash) continue;
      const a = f.forceInvisible ? 0 : f.alpha;
      if (a <= 0.05) continue;
      if (s.cord) {
        const c = s.cord;
        const pts: Pt[] = [{ x: f.x, y: f.y }];
        if (c.out) pts.push({ x: f.x + Math.cos(c.ang) * c.len, y: f.y + Math.sin(c.ang) * c.len });
        else pts.push(...c.bound.map((b) => ({ x: b.x, y: b.y })));
        if (pts.length > 1) drawCord(fg, col, pts, t, !c.out, true);
      }
      if (!this.isEl(owner)) continue;
      drawBattery(sg, col, tones, f.x - 47, f.y, s.charge, BATTERY_MAX, t, s.discharging || s.chargingBall, this.mastered(owner), a);
      if (s.chargingBall) {
        const ang = this.aimOf(owner);
        const p = s.ballExtra / BALL_EXTRA_MAX;
        drawLightningBall(fg, col, tones, f.x + Math.cos(ang) * 34, f.y + Math.sin(ang) * 34, 9 + 12 * p, t, p);
      }
      for (let i = 0; i < s.stored; i++) {
        const p = t * (2.2 + (i % 3) * 0.5) + i * 2.4;
        const r = 30 + (i % 4) * 6;
        const q = { x: f.x + Math.cos(p) * r, y: f.y + Math.sin(p) * r };
        drawSpark(fg, col, tones, [{ x: f.x + Math.cos(p - 0.3) * (r + 4), y: f.y + Math.sin(p - 0.3) * (r + 4) }], q.x, q.y, 0.9);
      }
    }
  }

  /** How much extra damage each enemy takes from Heart Shock, over its head. Only the Electricity playing sees it. */
  private drawVulnerability(): void {
    const seen = new Set<Fighter>();
    if (this.isEl('player')) {
      for (const f of this.targetsOf('player')) {
        const n = f.heartShockStacks;
        if (n <= 0 || f.forceInvisible || f.alpha <= 0.05) continue;
        seen.add(f);
        let tx = this.vulnTexts.get(f);
        if (!tx) {
          tx = this.api.scene.add.text(0, 0, '', { fontFamily: 'Arial Black', fontSize: '13px', color: '#ffee00', stroke: '#1a1200', strokeThickness: 4 })
            .setOrigin(0.5).setDepth(7);
          this.vulnTexts.set(f, tx);
        }
        const label = `+${n}%`;
        if (tx.text !== label) tx.setText(label).setScale(1.3);
        tx.setScale(Math.max(1, tx.scaleX - this.dt * 1.8)).setPosition(f.x, f.y - this.bodyR(f) - 34)
          // The body blinks when it is hit; the number has to stay readable through that.
          .setAlpha(Math.min(1, f.alpha * 4));
      }
    }
    for (const [f, tx] of this.vulnTexts) if (!seen.has(f)) { tx.destroy(); this.vulnTexts.delete(f); }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player') { const p = this.api.pointer; return Math.atan2(p.worldY - f.y, p.worldX - f.x); }
    // Online the owner sends where he is looking, which is where his spray goes.
    if (f.netGhost) return f.facingAngle;
    const t = this.nearest(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      const want = this.isEl(owner) && !!f?.active;
      if (want && !this.avatars[owner]) {
        this.avatars[owner] = makeSkinAvatar(this.api.skinId(owner), this.api.scene)
          ?? new ElectricityAvatar(this.api.scene, this.cols[owner], this.tones(owner));
      }
      if (!want && this.avatars[owner]) { this.avatars[owner]!.destroy(); this.avatars[owner] = null; }
      const av = this.avatars[owner];
      if (!av) continue;
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      // Winded by Air, his facing is Air's to turn.
      if (owner === 'player' && Date.now() >= f.airWindedUntil) f.facingAngle = ang;
      if (av instanceof RageAvatar) av.setHealth(f.hp, f.maxHp);
      if (av instanceof ElectricityAvatar) {
        av.spear += ((s.charge >= 1 ? 1 : 0) - av.spear) * Math.min(1, this.dt * 14);
        av.held = this.held.get(f)?.list.length ?? 0;
      }
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      av.setIntensity(s.discharging ? 1.35 : 1);
      av.setHold(s.chargingBall ? 'charge' : s.discharging ? 'brace' : this.riding(owner) ? 'ride' : s.cord ? 'reach' : null, ang);
      av.update(delta, f.x, f.y, !this.alive(f) || f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isEl('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const left = pointer.leftButtonDown(), right = pointer.rightButtonDown();
    const leftHit = left && !this.leftWas, rightHit = right && !this.rightWas;
    this.leftWas = left;
    this.rightWas = right;
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, spaceKey } = this.api;
    if (!this.alive(p) || s.flash) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const cast = (id: string, cost: number): boolean => {
      if (!this.canPay('player', cost)) { denied(); return false; }
      return p.castAbility(id, ctx());
    };
    if (leftHit) cast(ELECTRICITY_ID.click, COST.spear);
    if (rightHit) {
      if (!this.canPay('player', COST.strike)) denied();
      else if (p.getCooldownRatio(ELECTRICITY_ID.click) >= 1 && Date.now() >= p.disarmedUntil) {
        s.strikeNext = true;
        this.send('player', 'elx-sk');
        if (!p.castAbility(ELECTRICITY_ID.click, ctx())) s.strikeNext = false;
      }
    }

    // E: a tap, or with Overcharge a hold that keeps feeding it.
    if (s.chargingBall) {
      if (eKey.isDown && s.ballExtra < BALL_EXTRA_MAX && s.charge > COST.ball) {
        const step = Math.min(BALL_CHARGE_PER_SEC * this.dt, s.charge - COST.ball, BALL_EXTRA_MAX - s.ballExtra);
        s.charge -= step;
        s.ballExtra += step;
      }
      if (!eKey.isDown) {
        const spent = s.ballExtra;
        this.send('player', `elx-ec:${(spent / BALL_EXTRA_MAX).toFixed(2)}`);
        if (!p.castAbility(ELECTRICITY_ID.e, ctx())) { s.charge += spent; s.ballExtra = 0; s.chargingBall = false; }
      }
    } else if (just(eKey)) {
      if (!this.up('player', 'e')) cast(ELECTRICITY_ID.e, COST.ball);
      else if (!this.canPay('player', COST.ball)) denied();
      else if (Date.now() >= Math.max(p.disarmedUntil, p.silencedUntil)) {
        s.chargingBall = true;
        s.ballExtra = 0;
        this.sfx('player', 'electric-charge', p.x, 0.9, 0.45);
      }
    }

    const bound = this.bindSlot('player');
    for (const [slot, key] of [['r', rKey], ['f', fKey], ['q', qKey]] as const) {
      if (!just(key)) continue;
      if (slot === bound) {
        if (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil)) continue;
        if (!this.doBinds('player', Math.atan2(mouseY - p.y, mouseX - p.x))) denied();
      } else if (slot === 'r') {
        // Stopping is not a cast.
        if (s.discharging) this.setDischarge('player', false); else cast(ELECTRICITY_ID.r, 1);
      }
      else if (slot === 'f') { if (this.now < s.flashReadyAt) denied(); else p.castAbility(ELECTRICITY_ID.f, ctx()); }
      else p.castAbility(ELECTRICITY_ID.q, ctx());
    }

    const d = this.dragonOf('player');
    if (d && this.claimsSpace() && just(spaceKey)) { if (d.ridden) this.dismount('player'); else this.mount('player', d); }
  }

  claimsSpace(): boolean {
    const d = this.dragonOf('player');
    const p = this.api.player;
    if (!d || !this.isEl('player') || !this.alive(p)) return false;
    return d.ridden || (this.up('player', 'q') && this.dragonDist(d, p.x, p.y) <= DRAGON_MOUNT_R);
  }

  getPlayerSpeedMult(): number { return this.api.player?.voltSlowMult ?? 1; }
  getNpcSpeedMult(): number { return this.api.npc?.voltSlowMult ?? 1; }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!this.sides.player.flash || (!!p && (this.stuns.get(p) ?? 0) > this.now);
  }

  locksNpc(): boolean { return !!this.sides.npc.flash; }

  getBarRatio(id: string, time: number): number | null {
    if (!this.isEl('player')) return null;
    const s = this.sides.player;
    const afford = (cost: number): number => Math.min(1, s.charge / cost);
    switch (id) {
      case ELECTRICITY_ID.click: return afford(COST.spear);
      case ELECTRICITY_ID.e: return s.chargingBall ? s.ballExtra / BALL_EXTRA_MAX : afford(COST.ball);
      case ELECTRICITY_ID.r: return s.discharging ? s.charge / BATTERY_MAX : afford(1);
      case ELECTRICITY_ID.f:
        return s.flash ? 0 : Phaser.Math.Clamp(1 - (s.flashReadyAt - time) / (SHOCK_MS * 2), 0, 1);
      case THESEUS_BINDS_ID: return s.cord ? 0 : afford(COST.binds);
      default: return null;
    }
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (f !== this.fighter(owner)) continue;
      const s = this.side(owner);
      if (s.chargingBall) { s.chargingBall = false; s.ballExtra = 0; out.push('Lightning Ball'); }
      if (s.discharging) { this.setDischarge(owner, false); out.push('Discharge'); }
    }
    return out;
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    this.conduits = this.conduits.filter((c) => {
      if (c.owner === exceptOwner || Math.hypot(c.x - x, c.y - y) > radius + 10) return true;
      report?.(c.x, c.y);
      n++;
      return false;
    });
    for (const d of [...this.dragons]) {
      if (d.owner === exceptOwner || this.dragonDist(d, x, y) > radius) continue;
      report?.(d.spine[0].x, d.spine[0].y);
      this.killDragon(d);
      n++;
    }
    return n;
  }

  /** Splice's Graft: a stolen conduit or dragon works for its new side; one's own lasts longer and shocks harder. */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const touch = (o: Conduit | Dragon, px: number, py: number, ms: number): void => {
      if (o.owner !== caster) {
        if (!dryRun) {
          if ('spine' in o) { this.dismount(o.owner); for (const d of this.dragons.filter((q) => q.owner === caster)) this.killDragon(d); o.net = null; }
          o.owner = caster;
          o.charges = [];
        }
        report?.(px, py, true);
        n++;
        return;
      }
      if (dryRun ? graftStacks(o) >= GRAFT_MAX_STACKS : !graftBoost(o)) return;
      if (!dryRun) o.until += ms / 2;
      report?.(px, py, false);
      n++;
    };
    for (const c of this.conduits) if (Math.hypot(c.x - x, c.y - y) <= radius + 10) touch(c, c.x, c.y, this.conduitMs(c.owner));
    for (const d of [...this.dragons]) if (this.dragons.includes(d) && this.dragonDist(d, x, y) <= radius) touch(d, d.spine[0].x, d.spine[0].y, DRAGON_MS);
    return n;
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('elx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => { const v = Number(rest[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    switch (head) {
      case 'elx-sk': s.strikeNext = true; break;
      case 'elx-ec': s.nextPower = Phaser.Math.Clamp(n(0), 0, 1); break;
      case 'elx-rx': this.setDischarge('npc', n(0) === 1); break;
      case 'elx-bt': s.charge = Phaser.Math.Clamp(n(0), 0, BATTERY_MAX + OVERCHARGE); break;
      case 'elx-fm': if (s.flash) Object.assign(s.flash, this.clamp(this.mx(n(0)), n(1), 10)); break;
      case 'elx-dg': {
        const d = this.dragonOf('npc');
        if (d) d.net = { x: this.mx(n(0)), y: n(1), ang: this.ma(n(2)) };
        break;
      }
      case 'elx-rd': {
        const d = this.dragonOf('npc');
        if (!d) break;
        if (n(0) === 1) this.mount('npc', d);
        else this.dismount('npc', Phaser.Math.Clamp(n(1), 0, RIDE_SPARK_MAX));
        break;
      }
      case 'elx-cd': s.cord = null; this.doBinds('npc', this.ma(n(0))); break;
      case 'elx-ji': if (this.alive(this.api.player)) this.jitter(this.api.player, Phaser.Math.Clamp(n(0), 0, 400)); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Strike → Spear: `npcConduitAim` finds an own conduit with the target in its reach and room for a
  //     charge → a spear goes into it instead of at them.
  //   Strike → everything: `npcWantsConduit` says the target is standing out of reach of every conduit.
  //   Binds → Shock: while the target is bound (`npcBound`) every shock is an orange stack → feed it.
  //   Binds → Conduit / Dragon: `npcCordAim` throws the cord down a line that also catches one.
  //   Flash Step → Shocks: it lands with two of its own, worth most where conduits stand by the target.
  //   Dragon → Battery (Q+): `npcWantsRide` mounts to refill, and gets off next to the target to spill the sparks.

  /** An own conduit worth charging: the target is in its reach. */
  npcConduitAim(f: Fighter): Pt | null {
    const c = this.conduits.filter((o) => o.owner === 'npc' && o.charges.length < 2 && Math.hypot(o.x - f.x, o.y - f.y) <= SHOCK_R - 15)
      .sort((a, b) => a.charges.length - b.charges.length)[0];
    return c ? { x: c.x, y: c.y - 10 } : null;
  }

  npcWantsConduit(f: Fighter): boolean {
    return !this.strikes.some((s) => s.owner === 'npc')
      && !this.conduits.some((c) => c.owner === 'npc' && Math.hypot(c.x - f.x, c.y - f.y) < SHOCK_R - 30);
  }

  npcBound(f: Fighter): boolean { return this.binds.get(f)?.owner === 'npc'; }

  /** A cord line that reaches the target, bent to also catch a conduit when one lies close to it. */
  npcCordAim(f: Fighter): Pt | null {
    const n = this.api.npc;
    const d = Math.hypot(f.x - n.x, f.y - n.y);
    if (d > CORD_RANGE - 40) return null;
    for (const c of this.conduits) {
      if (c.owner !== 'npc' || Math.hypot(c.x - n.x, c.y - n.y) > CORD_RANGE) continue;
      const mid = { x: (c.x + f.x) / 2, y: (c.y - 14 + f.y) / 2 };
      const a = Math.atan2(mid.y - n.y, mid.x - n.x);
      const ex = n.x + Math.cos(a) * CORD_RANGE, ey = n.y + Math.sin(a) * CORD_RANGE;
      if (this.segDist(c.x, c.y - 14, n.x, n.y, ex, ey) < 24 && this.segDist(f.x, f.y, n.x, n.y, ex, ey) < this.bodyR(f) + 10) return mid;
    }
    return { x: f.x, y: f.y };
  }

  /** 'on' to mount now, 'off' to get down now, null to leave things as they are. */
  npcWantsRide(f: Fighter): 'on' | 'off' | null {
    const d = this.dragonOf('npc');
    const n = this.api.npc;
    if (!d || !this.up('npc', 'q')) return null;
    const s = this.sides.npc;
    if (d.ridden) return s.stored >= 12 && s.charge >= BATTERY_MAX && Math.hypot(n.x - f.x, n.y - f.y) < 150 ? 'off' : null;
    return s.charge < 3 && d.until - this.now > 4000 && this.dragonDist(d, n.x, n.y) <= DRAGON_MOUNT_R ? 'on' : null;
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    const f = b.target;
    if (s.flash) return null;
    const cast = (id: string, cost: number, x?: number, y?: number): string | null =>
      (this.canPay('npc', cost) && b.cast(id, x, y) ? id : null);
    const bound = this.bindSlot('npc');
    const has = (slot: string): boolean => bound !== slot;
    const strike = (x: number, y: number): string | null => {
      if (!this.canPay('npc', COST.strike)) return null;
      s.strikeNext = true;
      if (b.cast(ELECTRICITY_ID.click, x, y)) return ELECTRICITY_ID.click;
      s.strikeNext = false;
      return null;
    };

    const ride = this.npcWantsRide(f);
    const dragon = this.dragonOf('npc');
    if (ride && dragon) { if (ride === 'on') this.mount('npc', dragon); else this.dismount('npc'); }

    // Stop spraying once they are out of it, or before it runs him dry.
    if (s.discharging) {
      if (b.dist > 290 || s.charge < 0.8) this.setDischarge('npc', false);
      if (b.dist > 70) b.moveToward(f.x, f.y, 60);
      return null;
    }

    if (!b.skipSpecials) {
      if (has('q') && !dragon && b.self.getCooldownRatio(ELECTRICITY_ID.q) >= 1) {
        const c = cast(ELECTRICITY_ID.q, 0);
        if (c) return c;
      }
      // Bound: a ball or a strike on top of them, every beat of it another orange stack.
      if (this.npcBound(f)) {
        const c = b.dist < 200 ? cast(ELECTRICITY_ID.e, COST.ball, f.x, f.y) : null;
        if (c) return c;
      } else if (bound && !s.cord && this.canPay('npc', COST.binds)) {
        const aim = this.npcCordAim(f);
        if (aim) {
          const err = Math.atan2(b.aimY - b.self.y, b.aimX - b.self.x) - Math.atan2(f.y - b.self.y, f.x - b.self.x);
          if (this.doBinds('npc', Math.atan2(aim.y - b.self.y, aim.x - b.self.x) + err)) return THESEUS_BINDS_ID;
        }
      }
      // Up and out when hurt or crowded, coming down among his conduits.
      if (has('f') && b.time >= s.botFlashAt && b.time >= s.flashReadyAt
        && (b.hpRatio < 0.45 || b.dist < 90 || this.focus('npc', 'skyfall') || (s.charge < 1 && !this.npcWantsConduit(f)))) {
        const c = cast(ELECTRICITY_ID.f, 0);
        if (c) { s.botFlashAt = b.time + (this.focus('npc', 'skyfall') ? 5000 : 9000); return c; }
      }
    }

    // A charged conduit beside them beats a spear in the chest.
    const at = this.npcConduitAim(f);
    if (at) { const c = cast(ELECTRICITY_ID.click, COST.spear, at.x, at.y); if (c) return c; }
    if (!b.skipSpecials) {
      if (s.charge >= 3 && this.npcWantsConduit(f)) {
        const v = (f.body as Phaser.Physics.Arcade.Body | null)?.velocity;
        const c = strike(b.aimX + (v?.x ?? 0) * 0.26, b.aimY + (v?.y ?? 0) * 0.26);
        if (c) return c;
      }
      const spray = this.focus('npc', 'overload');
      if (has('r') && b.dist < (spray ? 250 : 210) && s.charge >= (spray ? 2 : 3)) { const c = cast(ELECTRICITY_ID.r, 1); if (c) return c; }
      if (b.dist < 330 && s.charge >= 3 && !this.balls.some((o) => o.owner === 'npc')) {
        // E+: whatever is over the price and one spear goes into it.
        const extra = this.up('npc', 'e') ? Math.min(BALL_EXTRA_MAX, Math.max(0, s.charge - COST.ball - 1)) : 0;
        s.ballExtra = extra;
        s.charge -= extra;
        const c = cast(ELECTRICITY_ID.e, COST.ball, b.aimX, b.aimY);
        if (c) return c;
        s.charge += extra;
        s.ballExtra = 0;
      }
    }
    // Always keep one back for a conduit unless there is nothing better coming.
    return s.charge >= 2 || b.dist < 260 ? cast(ELECTRICITY_ID.click, COST.spear, b.aimX, b.aimY) : null;
  }
}
