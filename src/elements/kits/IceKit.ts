import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { CastContext } from '../Ability';
import { Projectile } from '../../combat/Projectile';
import { meterStep } from '../../combat/Meters';
import {
  FROST_TONES, ICE, IceArmor, IceAvatar, IceColorFn, IceFx, iceShard, tonesFor,
  drawPiton, drawTether, drawIceRifle, drawSculpture, drawRimeFlake, brittleBurst,
} from './IceVisuals';
import { FONT_DISPLAY } from '../../ui/Theme';
import type { CustomStatus } from './StatusHudKit';

type StackKind = 'frost' | 'permafrost' | 'permavoid' | 'voidfrost';
type Owner = 'player' | 'npc';

/**
 * Ice — every ability, the player's and the opponent's alike, is cast through one owner-taking
 * `do*` method, so each drives its own arm gesture right where it fires. That covers the local
 * player, the AI opponent and an online peer's replayed casts from one place.
 *
 * Frost stacks live on `Fighter.frostStacks` for everyone (the local player included). Brittle
 * health lives on `Fighter.brittleChunks`; this kit parks, shatters and pays it out.
 */

// ── Ice type definitions ────────────────────────────────────────────────────

export interface IcyTrail {
  /** Redrawn every frame — a fractured plate with glints crawling across it. */
  gfx: Phaser.GameObjects.Graphics;
  expiresAt: number;
  spawnAt: number;
  /** Per-patch offset so a field of trails never fractures to the same pattern. */
  seed: number;
  x: number;
  y: number;
  radius: number;
  frostTickAccum: number;
  owner: Owner;
  isVoid: boolean;
  rink?: boolean;
  /** Melt Collection (Q+): the long-lasting slick a fully melted sculpture leaves you trailing. */
  melt?: boolean;
  /** Frostmetal Tips (F+): the sheet growing round a wall piton. Grows toward `maxRadius`. */
  growTo?: number;
}

/**
 * Snow perk — a turret packed out of snow where Frozen Solid used to freeze. It holds no
 * ammunition of its own: every frost stack shot into it is one round it can throw back.
 */
interface SnowTurret {
  gfx: Phaser.GameObjects.Graphics;
  x: number; y: number;
  ammo: number;
  /** Where the barrel is pointing, eased toward whatever it is tracking. */
  aim: number;
  t: number;
  nextFireAt: number;
  expiresAt: number;
  owner: Owner;
  ammoLabel: Phaser.GameObjects.Text | null;
}

/** One round in flight from a snow turret. */
interface Snowball {
  gfx: Phaser.GameObjects.Graphics;
  x: number; y: number;
  vx: number; vy: number;
  t: number;
  expiresAt: number;
  owner: Owner;
}

/**
 * Ice Mastery — Curling Bomb: a packed-ice bomb set down in front of its owner. It is inert
 * until one of the owner's own shots strikes it: that lights the wick and launches it the way
 * the shot was travelling, and a second and a half later it goes off — damage, two stacks, and
 * a permanently slower thaw on everyone it catches. Crackshot paints it black ice.
 */
interface CurlingBomb {
  gfx: Phaser.GameObjects.Graphics;
  x: number; y: number;
  vx: number; vy: number;
  /** Accumulated roll, so the band and rime turn as it travels. */
  spin: number;
  isVoid: boolean;
  owner: Owner;
  /** An unlit bomb melts away at this time. */
  expiresAt: number;
  /** Set the moment a shot lights the wick; the blast goes off at this time. */
  detonateAt: number | null;
  /** Shots that already struck this bomb — a piercing spike passes through but only counts once. */
  struck: WeakSet<Phaser.GameObjects.GameObject>;
  chipAccum: number;
}

/** A piton: in flight, driven into a wall, stuck in a fighter, or (mastery) in a Curling Bomb. */
interface Piton {
  gfx: Phaser.GameObjects.Graphics;
  owner: Owner;
  state: 'flying' | 'wall' | 'body' | 'bomb';
  x: number; y: number;
  vx: number; vy: number;
  angle: number;
  /** The fighter it is stuck in (state 'body'), with the angle it went in at. */
  host: Fighter | null;
  /** The bomb it is stuck in (state 'bomb'). */
  bomb: CurlingBomb | null;
  stuckAt: number;
  expiresAt: number;
  /** No kick-off for a moment after it lands, so the throw itself is never a kick. */
  graceUntil: number;
  /** Frostmetal Tips: time to the next stack on its host. */
  frostAccum: number;
  /** Frostmetal Tips: the ice sheet growing round it on a wall. */
  sheet: IcyTrail | null;
  /** Range left in flight. */
  travel: number;
}

/** Hanging off a piton. Only one at a time per side. */
interface Mount {
  piton: Piton;
  until: number;
  /** Where the body hangs (beside a wall piton) — or, riding a bomb, the offset from it. */
  x: number; y: number;
  /** Whether we were the ones who set `levitating` / `airborne` on, so we only clear our own. */
  setLev: boolean;
  setAir: boolean;
}

/** One side's own state — the player and the npc each get one. */
interface Side {
  crackOn: boolean;
  /** Hits in a row while Crackshot is on; the next crack is bigger by one step for each. */
  crackCombo: number;
  mount: Mount | null;
  /** Kick-off dash: the body is thrown along (vx, vy) until this time. */
  kickUntil: number;
  kickVx: number; kickVy: number;
  /** Melt Collection (Q+): buffs until this time, and whether it was a full five-stack melt. */
  meltUntil: number;
  meltFull: boolean;
  meltTrailAccum: number;
  /** Rink perk: the speed bonus for a moment after a piton throw. */
  pitonRecentUntil: number;
}

/** An Ice Shot fired under Crackshot. A miss is a shot that ends without ever having hit. */
interface CrackRecord { proj: Projectile; owner: Owner; hit: boolean; }

/** A fighter carved into a statue by Frozen Solid. */
interface Sculpture {
  f: Fighter;
  owner: Owner;
  at: number;
  until: number;
  stackAccum: number;
  noFrost: boolean;
  gfx: Phaser.GameObjects.Graphics;
}

const BIG_HIT_THRESHOLD = 50;

// ── Frost ────────────────────────────────────────────────────────────────────
/** Every frost stack lasts this long... */
const FROST_STACK_MS = 8000;
/** ...the usual cap... */
const FROST_CAP = 5;
/** ...and the cap on a rimed target. */
const RIME_CAP = 8;
const RIME_MS = 6000;
/**
 * Deep frost — every stack past the usual cap (6, 7, 8): Crackshot cracks this much more of the
 * target's health per extra stack, and the target slides — its steering only takes hold at the
 * grip for its stack count (lower = slipperier; Ink's banana peel is 1.7).
 */
const DEEP_FROST_CRACK_PER_STACK = 0.3;
const DEEP_FROST_GRIP: Record<number, number> = { 6: 3.0, 7: 1.8, 8: 1.0 };

// ── Brittle health / Crackshot ───────────────────────────────────────────────
const BRITTLE_MS = 30000;
/** First crack, and how much more each further hit in a row cracks. */
const CRACK_BASE = 4;
const CRACK_STEP = 3;
const CRACK_MAX = 22;
/** Arctic Survival (R+): this much of the brittle health a Frost Blast breaks comes back to you. */
const ARCTIC_RETURN = 0.2;

// ── Piton ────────────────────────────────────────────────────────────────────
const PITON_SPEED = 760;
const PITON_RANGE = 1300;
const PITON_HIT_RADIUS = 24;
const PITON_DAMAGE = 10;
const PITON_BODY_MS = 8000;
const PITON_WALL_MS = 12000;
const PITON_MAX = 3;
/** Impaled: damage taken ×(1 + base + per stack). */
const IMPALE_BASE = 0.10;
const IMPALE_PER_STACK = 0.04;
const KICK_RANGE = 44;
const KICK_DAMAGE = 8;
const KICK_DAMAGE_PER_STACK = 4;
const KICK_SPEED = 380;
const KICK_SPEED_PER_STACK = 55;
const KICK_MS = 260;
const MOUNT_RANGE = 34;
const MOUNT_MS = 6000;
const MOUNT_DODGE = 0.33;
// ── Focuses ──
/** Fracture: how much more each crack takes, and what a Frost Blast's stacks are worth. */
const FRACTURE_CRACK = 1.6;
const FRACTURE_BLAST = 0.5;
/** Summit: the longer, safer hang, the harder rifle, the weaker spike thrown from the ground. */
const SUMMIT_MOUNT_MS = 10000;
const SUMMIT_DODGE = 0.5;
const SUMMIT_RIFLE = 1.4;
const SUMMIT_SPIKE = 0.7;
/** Permafrost: how long stacks hold, the wider sculpting cone, the shallower cracks. */
const PERMAFROST_THAW = 2;
const PERMAFROST_CONE = 1.6;
const PERMAFROST_CRACK = 0.5;
/** Frostmetal Tips (F+). */
const TIPS_STACK_MS = 3000;
const DEEP_FREEZE_MS = 6000;
const SHEET_START_R = 22;
const SHEET_MAX_R = 92;

// ── Ice rifle (Ice Spike while mounted) ──────────────────────────────────────
const SPIKE_DAMAGE = 8;
const RIFLE_DAMAGE = 14;
const RIFLE_SPEED = 780;

// ── Frozen Solid — the sculpture ─────────────────────────────────────────────
const SCULPT_MS = 5000;
const SCULPT_STACK_MS = 1000;
/** Shatter multiplier: ×3 up to 1s in, easing to ×1.5 by 4s. */
const SCULPT_MULT_HI = 3;
const SCULPT_MULT_LO = 1.5;

// ── Melt Collection (Q+) ─────────────────────────────────────────────────────
const MELT_MS_PER_STACK = 1500;
const MELT_DAMAGE = 1.25;
const MELT_SPEED = 1.25;
/** Ice Spike's cooldown is cut by this much a cast while melted (600 → 400ms). */
const MELT_SPIKE_CUT_MS = 200;
const MELT_TRAIL_MS = 10000;
/** A Curling Bomb gliding over a melt trail barely slows at all. */
const MELT_TRAIL_DRAG = 0.12;

// ── Viral Frost (mastery passive) ────────────────────────────────────────────
const VIRAL_RADIUS = 110;
const VIRAL_COOLDOWN_MS = 2000;

// ── Snow perk (divine) ───────────────────────────────────────────────────────
const SNOW_TURRET_MS = 30000;
const SNOW_FIRE_INTERVAL_MS = 5000;
const SNOW_TURRET_RANGE = 460;
const SNOW_FEED_RADIUS = 30;
const SNOW_AMMO_MAX = 5;
const SNOW_BALL_SPEED = 460;
const SNOW_BALL_HIT_RADIUS = 24;
const SNOW_BALL_DAMAGE = 15;
const SNOW_SLOW_MULT = 0.5;
const SNOW_SLOW_MS = 3000;

const CURLING_BOMB_COOLDOWN_MS = 20000;
/** An unlit bomb melts after this long. */
const CURLING_BOMB_LIFETIME_MS = 20000;
/** Half-width of the bomb, used for wall bounces and for catching shots. */
const CURLING_BOMB_RADIUS = 15;
const CURLING_BOMB_FUSE_MS = 1500;
/** Launch speed for an 8-damage shot; harder shots throw it faster (see `launchCurlingBomb`). */
const CURLING_BOMB_LAUNCH_SPEED = 330;
/** Drag on a lit bomb — it runs most of the fuse before it slows, about 260px in all. */
const CURLING_BOMB_DRAG = 0.9;
const CURLING_BOMB_BLAST_RADIUS = 110;
const CURLING_BOMB_DAMAGE = 35;
const CURLING_BOMB_STACKS = 2;
/** ...plus this, for the rest of the match, on anyone a Curling Bomb has caught. */
const CURLING_BOMB_THAW_BONUS_MS = 2000;
/** Bot: the bomb is set down with the player this far away, and lit by the next spike. */
const NPC_BOMB_MIN_RANGE = 140;
const NPC_BOMB_MAX_RANGE = 420;

/** Online pseudo-casts (see `replayNet`). */
const NET = 'icx-';

// ── IceArenaApi ──────────────────────────────────────────────────────────────

export interface IceArenaApi {
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly enemies: Fighter[];
  readonly scene: Phaser.Scene;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly eKey: Phaser.Input.Keyboard.Key;
  readonly fKey: Phaser.Input.Keyboard.Key;
  readonly rKey: Phaser.Input.Keyboard.Key;
  readonly qKey: Phaser.Input.Keyboard.Key;
  readonly spaceKey: Phaser.Input.Keyboard.Key;
  readonly pointerWasDown: boolean;
  readonly nukeChanneling: boolean;
  readonly isInvasion: boolean;
  readonly isOnline: boolean;
  hasUpgrade(slot: string): boolean;
  /** The opponent's upgrades (a bot's loadout or an online peer's). */
  hasNpcUpgrade(slot: string): boolean;
  hasPerk(owner: Owner, perkId: string): boolean;
  hasFocus(owner: Owner, focusId: string): boolean;
  /** Skins: maps an ice visual color through the owner's skin. */
  iceColor(owner: Owner, base: number): number;
  applyNpcSpeedMult(factor: number): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  buildPlayerContext(x: number, y: number): CastContext;
  pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number;
  /** True only when the player is ice AND Ice Mastery is switched on. */
  get masteryActive(): boolean;
  /** Mastery enhancement id bound over the given ability slot, or null if that slot is unchanged. */
  masteryBindFor(slot: string): string | null;
  recordMasteryStat(key: string, amount: number): void;
  /** True when the opponent is ice with Element Mastery on (a Nightmare bot or an online peer). */
  get npcMasteryActive(): boolean;
  /** The opponent's mastery bind over `slot`, or null — drives the bot's own Curling Bomb. */
  npcMasteryBindFor(slot: string): string | null;
  /** True when the opponent is driven by the local AI rather than replayed from a peer. */
  readonly npcAutonomous: boolean;
  /** Online: send a pseudo-cast to the other machine (`replayNet` there). */
  broadcast(id: string): void;
  /** The local player's top-right status tray. Call every frame while it lasts. */
  setStatusIndicator(id: string, status: CustomStatus | null): void;
}

// ── IceKit ───────────────────────────────────────────────────────────────────

export class IceKit {
  // ── Visuals ───────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a skin recolours one side. */
  private readonly pcol: IceColorFn;
  private readonly ncol: IceColorFn;
  private readonly pfx: IceFx;
  private readonly nfx: IceFx;
  /** The ice character rig (ball arms, eyes, shard crown) for each ice-element fighter. */
  private playerAvatar: IceAvatar | null = null;
  private npcAvatar: IceAvatar | null = null;
  /** Last aim point, cached in handleInput so the per-frame avatar update can face it. */
  private aimX = 0;
  private aimY = 0;
  private projTrailAccum = 0;
  /** Ice Mastery — Viral Frost: an always-on rime shell while mastery is enabled. */
  private masteryArmor: IceArmor | null = null;
  /** Frost badges, rime flakes and turret ammo racks, wiped and repainted every `update`. */
  private hudG: Phaser.GameObjects.Graphics | null = null;
  /** Pitons, tethers and the ice rifle, wiped and repainted every `update`. */
  private gearG: Phaser.GameObjects.Graphics | null = null;
  private hudT = 0;
  private playerSlushLastTick = 0;

  // ── Sides ─────────────────────────────────────────────────────────────
  private sides: Record<Owner, Side> = { player: IceKit.freshSide(), npc: IceKit.freshSide() };
  private static freshSide(): Side {
    return {
      crackOn: false, crackCombo: 0, mount: null,
      kickUntil: 0, kickVx: 0, kickVy: 0,
      meltUntil: 0, meltFull: false, meltTrailAccum: 0, pitonRecentUntil: 0,
    };
  }

  // ── Shared world ──────────────────────────────────────────────────────
  private icyTrails: IcyTrail[] = [];
  private pitons: Piton[] = [];
  private crackShots: CrackRecord[] = [];
  private crackProj = new WeakMap<Projectile, CrackRecord>();
  /** Ice Spikes fired from a mounted rifle: they rime what they hit. */
  private rifleShots = new WeakSet<Projectile>();
  private sculptures: Sculpture[] = [];
  /** Fighters whose heal gate this kit turned on, so it can turn exactly those off again. */
  private gated = new Set<Fighter>();
  /** Fighters this kit wrote a piton multiplier onto. */
  private impaledMult = new Set<Fighter>();
  private mountDodged = new Set<Fighter>();

  // ── Ice Mastery — Viral Frost passive ───────────────────────────────
  private viralFrostCooldowns: Map<Fighter, number> = new Map();
  /** Deep frost slide: each sliding body's carried velocity. */
  private deepSlideVel: Map<Fighter, { vx: number; vy: number }> = new Map();

  // ── Ice Mastery — Curling Bomb ──────────────────────────────────────
  /** At most one bomb per owner; the npc entry exists for a bot's or an online peer's cast. */
  private curlingBombs: CurlingBomb[] = [];
  private curlingBombLastCastAt = -999999;
  private npcBombLastCastAt = -999999;
  /** Fighters a Curling Bomb has caught: their frost thaws 2s slower for the rest of the match. */
  private slowThaw = new WeakSet<Fighter>();

  // ── Snow perk — turrets, their rounds, and who they have slowed ─────
  private snowTurrets: SnowTurret[] = [];
  private snowballs: Snowball[] = [];
  private snowSlowUntil = new Map<Fighter, number>();

  constructor(private arena: IceArenaApi) {
    this.pcol = (base) => arena.iceColor('player', base);
    this.ncol = (base) => arena.iceColor('npc', base);
    this.pfx = new IceFx(arena.scene, this.pcol);
    this.nfx = new IceFx(arena.scene, this.ncol);
  }

  /** Colour mapper for a side. */
  private col(owner: Owner): IceColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  /** Effect painter for a side. */
  private fx(owner: Owner): IceFx { return owner === 'player' ? this.pfx : this.nfx; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.arena.player : this.arena.npc; }
  private avatar(owner: Owner): IceAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  /** Who an owner's ice hurts. */
  private targetsOf(owner: Owner): Fighter[] { return owner === 'player' ? this.arena.enemies : [this.arena.player]; }
  private hasUp(owner: Owner, slot: string): boolean {
    return owner === 'player' ? this.arena.hasUpgrade(slot) : this.arena.hasNpcUpgrade(slot);
  }
  private now(): number { return this.arena.scene.time.now; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  /** Melt Collection's damage bonus for whatever this side deals right now. */
  private dmgMult(owner: Owner): number { return this.sides[owner].meltUntil > this.now() ? MELT_DAMAGE : 1; }

  // ── Public accessors ──────────────────────────────────────────────────

  getPlayerFrostStacks(): number { return this.arena.player.frostStacks; }
  /** The player's freeze is the ordinary `Fighter.frozenUntil` (scene time). */
  getPlayerFrozenUntil(): number {
    // A timer can arrive in the wall clock (an online mirror); read it back into scene time.
    const v = this.arena.player.frozenUntil;
    return v > 1e11 ? this.now() + (v - Date.now()) : v;
  }
  setPlayerFrozenUntil(v: number): void { this.arena.player.frozenUntil = v; }
  isCrackshotOn(owner: Owner): boolean { return this.sides[owner].crackOn; }
  isMounted(owner: Owner): boolean { return !!this.sides[owner].mount; }
  /** Space dismounts while the player hangs off a piton, so the dodge roll must leave it alone. */
  claimsSpace(): boolean { return !!this.sides.player.mount; }

  /** 0 = just cast, 1 = ready. Drives the HUD bar when Curling Bomb is bound to a slot. */
  getCurlingBombCooldownRatio(time: number): number {
    return Math.min(1, (time - this.curlingBombLastCastAt) / CURLING_BOMB_COOLDOWN_MS);
  }

  /** Frost slow (capped at five stacks' worth), permafrost, Melt Collection and Rink, for the npc. */
  getNpcSpeedMultContribution(time: number): number {
    return this.speedMultFor('npc', time);
  }

  /** Same for the player. */
  getPlayerSpeedMultContribution(time: number, _isPlayerIce: boolean): number {
    return this.speedMultFor('player', time);
  }

  private speedMultFor(owner: Owner, time: number): number {
    const f = this.fighter(owner);
    const s = this.sides[owner];
    let mult = 1;
    if (f.frostStacks > 0) mult *= (1 - Math.min(FROST_CAP, f.frostStacks) * 0.1);
    if (f.permafrostStacks > 0) mult *= (1 - f.permafrostStacks * 0.10);
    if (s.meltUntil > time) mult *= MELT_SPEED;
    if (this.arena.hasPerk(owner, 'rink') && this.icyTrails.some((t) => t.owner === owner && Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) <= t.radius)) {
      mult *= 1.25;
      if (s.pitonRecentUntil > time) mult *= 1.25;
    }
    return mult;
  }

  reset(): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    if (this.masteryArmor) { this.masteryArmor.destroy(); this.masteryArmor = null; }
    if (this.hudG) { this.hudG.destroy(); this.hudG = null; }
    if (this.gearG) { this.gearG.destroy(); this.gearG = null; }
    this.aimX = 0;
    this.aimY = 0;
    this.projTrailAccum = 0;
    this.playerSlushLastTick = 0;

    for (const o of ['player', 'npc'] as const) this.dismount(o, false);
    this.sides = { player: IceKit.freshSide(), npc: IceKit.freshSide() };
    this.icyTrails.forEach((t) => t.gfx.destroy());
    this.icyTrails = [];
    this.pitons.forEach((p) => p.gfx.destroy());
    this.pitons = [];
    this.crackShots = [];
    this.crackProj = new WeakMap();
    this.rifleShots = new WeakSet();
    for (const sc of this.sculptures) { sc.gfx.destroy(); if (sc.f.iceSculptureFilter) sc.f.iceSculptureFilter = null; }
    this.sculptures = [];
    for (const f of this.gated) f.brittleHealGate = false;
    this.gated.clear();
    for (const f of this.impaledMult) f.iceIncomingMult = 1;
    this.impaledMult.clear();
    for (const f of this.mountDodged) f.iceMountDodge = 0;
    this.mountDodged.clear();
    this.viralFrostCooldowns.clear();
    this.deepSlideVel.clear();
    this.curlingBombs.forEach((b) => b.gfx.destroy());
    this.curlingBombs = [];
    this.curlingBombLastCastAt = -999999;
    this.npcBombLastCastAt = -999999;
    this.slowThaw = new WeakSet();
    this.snowTurrets.forEach((t) => { t.gfx.destroy(); t.ammoLabel?.destroy(); });
    this.snowTurrets = [];
    this.snowballs.forEach((b) => b.gfx.destroy());
    this.snowballs = [];
    for (const f of this.snowSlowUntil.keys()) if (f.active) f.walkSpeedMult = 1;
    this.snowSlowUntil.clear();
    // Brittle health and rime are per-match; the fighters are rebuilt each match, but a reused
    // body (Invasion rooms) must not carry them over.
    for (const f of [this.arena.player, this.arena.npc]) {
      if (!f) continue;
      f.brittleChunks = [];
      f.rimeUntil = 0;
      f.rimeHalf = 0;
      f.deepFrozenUntil = 0;
    }
  }

  // ── Per-frame update (called when either side is playing Ice) ─────────

  update(time: number, delta: number, isPlayerIce: boolean, isNpcIce = false): void {
    const { player, npc, enemies, scene } = this.arena;

    if (!this.hudG || !this.hudG.active) this.hudG = scene.add.graphics().setDepth(9.8);
    if (!this.gearG || !this.gearG.active) this.gearG = scene.add.graphics().setDepth(6.5);
    this.hudG.clear();
    this.gearG.clear();
    this.hudT += delta / 1000;

    this.updateAvatars(delta, isPlayerIce, isNpcIce);
    this.updateSpikeTrails(delta);
    this.updateCrackShots();
    this.updateSculptures(time, delta);
    // Owner-agnostic, so a bot's or an online peer's bomb runs on this sim too.
    this.updateCurlingBombs(time, delta);
    if (isNpcIce) this.updateNpcBomb(time);
    this.updatePitons(time, delta);
    this.updateMounts(time);
    this.updateKicks(time);
    this.updateMelt(time, delta);
    this.updateSnowTurrets(time, delta);
    this.updateBrittle(isPlayerIce, isNpcIce);
    this.updateTrails(time, delta);
    this.updateDeepFrostSlide(delta);

    // ── Ice Mastery — Viral Frost: frost spreads to anyone standing near a carrier ──
    if (isPlayerIce && this.arena.masteryActive) {
      const vfNow = Date.now();
      for (const source of enemies) {
        if (!this.alive(source) || source.frostStacks === 0) continue;
        for (const victim of enemies) {
          if (victim === source || !this.alive(victim)) continue;
          if (vfNow < (this.viralFrostCooldowns.get(victim) ?? 0)) continue;
          if (Phaser.Math.Distance.Between(source.x, source.y, victim.x, victim.y) > VIRAL_RADIUS) continue;
          this.viralFrostCooldowns.set(victim, vfNow + VIRAL_COOLDOWN_MS);
          this.addFrostStackTo(victim);
          this.pfx.wake(source.x, source.y, victim.x, victim.y, 4);
        }
      }
    }

    // Frost stack expiry — each stack fades 8s after it was laid. While frozen solid (or deeply
    // frozen), the countdown is held: timers are nudged forward by the frame so they keep pace.
    const fnow = Date.now();
    for (const t of this.everyone()) {
      if (t.frostStackTimers.length === 0) continue;
      if (t.frozenUntil > time || t.deepFrozenUntil > time) {
        t.frostStackTimers = t.frostStackTimers.map((ts) => ts + delta);
        continue;
      }
      const before = t.frostStackTimers.length;
      t.frostStackTimers = t.frostStackTimers.filter((ts) => ts > fnow);
      if (t.frostStackTimers.length === before) continue;
      t.frostStacks = t.frostStackTimers.length;
      t.incomingDamageMultiplier = this.frostDamageMultiplier(t.frostStacks);
    }

    // Frost badges above every frosted fighter, and the rime flake over the rimed.
    for (const t of this.everyone()) {
      if (!t.active) continue;
      t.frostVisual = this.stackLabel(t.frostVisual, t.frostStacks, t.x, t.y - 42, 'frost', t.alpha);
      t.permafrostVisual = this.stackLabel(t.permafrostVisual, t.permafrostStacks, t.x, t.y - 78, 'permafrost', t.alpha);
      if (t.rimeUntil > time && t.alpha > 0.05) {
        drawRimeFlake(this.hudG, t === player ? this.ncol : this.pcol, t.x, t.y - 62, this.hudT, t.alpha);
      }
    }

    // Player status tray: what Ice is doing for you right now.
    if (!isPlayerIce) {
      for (const id of ['ice-mount', 'ice-melt', 'ice-crack']) this.arena.setStatusIndicator(id, null);
    } else {
      const s = this.sides.player;
      this.arena.setStatusIndicator('ice-mount', s.mount ? {
        name: 'On a Piton', emoji: '📌', color: 0x9fd8ff, until: s.mount.until,
        description: 'Levitating with 33% dodge. Ice Spikes fire from the ice rifle and rime what they hit. Space to drop.',
      } : null);
      this.arena.setStatusIndicator('ice-melt', s.meltUntil > time ? {
        name: 'Melt Collection', emoji: '💧', color: 0x88ccff, until: s.meltUntil,
        description: s.meltFull ? '+25% damage, speed and attack speed, and you leave ice behind you.' : '+25% damage, speed and attack speed.',
      } : null);
      this.arena.setStatusIndicator('ice-crack', s.crackOn ? {
        name: 'Crackshot', emoji: '🖤', color: 0x3f7aa8, count: s.crackCombo,
        description: 'Each hit cracks health into brittle health, more for every hit in a row. A miss heals the cracks.',
      } : null);
    }

    // Frozen overlays clear themselves.
    for (const f of [npc, player]) {
      if (f.frozenUntil > 0 && f.frozenUntil < 1e11 && time >= f.frozenUntil) f.frozenUntil = 0;
    }
  }

  /** The two duellists plus every enemy, once each. */
  private everyone(): Fighter[] {
    const out: Fighter[] = [this.arena.player];
    if (this.arena.npc && this.arena.npc !== this.arena.player) out.push(this.arena.npc);
    for (const e of this.arena.enemies) if (!out.includes(e)) out.push(e);
    return out;
  }

  /**
   * Deep frost (6+ stacks): the velocity this frame's steering asked for is only reached slowly,
   * slower the deeper the frost. Runs after movement, like the rink.
   */
  private updateDeepFrostSlide(delta: number): void {
    const dt = delta / 1000;
    for (const f of this.everyone()) {
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      const grip = DEEP_FROST_GRIP[Math.min(RIME_CAP, f.frostStacks)];
      if (!grip || !body || !f.active || f.netGhost) { this.deepSlideVel.delete(f); continue; }
      const want = { vx: body.velocity.x, vy: body.velocity.y };
      const prev = this.deepSlideVel.get(f) ?? want;
      const k = 1 - Math.exp(-dt * grip);
      const v = { vx: prev.vx + (want.vx - prev.vx) * k, vy: prev.vy + (want.vy - prev.vy) * k };
      body.setVelocity(v.vx, v.vy);
      this.deepSlideVel.set(f, v);
    }
  }

  // ── Trails ────────────────────────────────────────────────────────────

  private updateTrails(time: number, delta: number): void {
    const { player, npc, enemies } = this.arena;
    for (let ti = this.icyTrails.length - 1; ti >= 0; ti--) {
      const trail = this.icyTrails[ti];
      if (time >= trail.expiresAt) {
        trail.gfx.destroy();
        this.icyTrails.splice(ti, 1);
        continue;
      }
      // The plate keeps growing for its first frames and thins out over its last second.
      // Rink tiles are seeded with a future spawnAt so the sheet freezes outward.
      const grow = Phaser.Math.Clamp((time - trail.spawnAt) / 220, 0, 1);
      const left = trail.expiresAt - time;
      trail.gfx.clear();
      IceFx.drawRink(
        trail.gfx, this.col(trail.owner), tonesFor(trail.isVoid),
        trail.x, trail.y, trail.radius * (0.55 + grow * 0.45),
        time / 1000, left < 1000 ? Math.max(0, left / 1000) : 1, trail.seed,
      );
      if (trail.owner === 'player') {
        const inTrail: Fighter[] = [];
        for (const t of enemies) {
          if (!this.alive(t)) continue;
          if (Phaser.Math.Distance.Between(trail.x, trail.y, t.x, t.y) > trail.radius) continue;
          const eb = t.body as Phaser.Physics.Arcade.Body;
          eb.velocity.x *= 0.8; eb.velocity.y *= 0.8;
          if (!this.arena.isInvasion) this.arena.applyNpcSpeedMult(0.8);
          inTrail.push(t);
        }
        if (inTrail.length > 0) {
          trail.frostTickAccum += delta;
          if (trail.frostTickAccum >= 1200) {
            trail.frostTickAccum -= 1200;
            for (const t of inTrail) this.addFrostStackTo(t);
          }
        }
      } else if (Phaser.Math.Distance.Between(trail.x, trail.y, player.x, player.y) <= trail.radius) {
        const pb = player.body as Phaser.Physics.Arcade.Body;
        pb.velocity.x *= 0.8; pb.velocity.y *= 0.8;
        trail.frostTickAccum += delta;
        if (trail.frostTickAccum >= 1200) {
          trail.frostTickAccum -= 1200;
          this.addFrostStackTo(player);
        }
      }
      // Rink perk: slippery physics — both fighters slide (low friction) on rink tiles.
      if (trail.rink) {
        for (const f of [player, npc]) {
          if (Phaser.Math.Distance.Between(trail.x, trail.y, f.x, f.y) > trail.radius) continue;
          const b = f.body as Phaser.Physics.Arcade.Body;
          b.velocity.x *= 0.985; b.velocity.y *= 0.985;
        }
      }
    }
  }

  // ── Ice character rig ─────────────────────────────────────────────────

  /**
   * Builds (on first frame) and drives the ball-arm avatar for whichever fighters are ice.
   * The player faces the cursor; the NPC faces whoever it is fighting. Crackshot turns the rig
   * black ice, and the mastery passive keeps a rime shell round the player.
   */
  private updateAvatars(delta: number, isPlayerIce: boolean, isNpcIce: boolean): void {
    const { player, npc, scene } = this.arena;

    if (isPlayerIce && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = new IceAvatar(scene, this.pcol);
      const aimX = this.aimX || player.x + 1;
      const aimY = this.aimY || player.y;
      this.playerAvatar.setFacing(Math.atan2(aimY - player.y, aimX - player.x));
      this.playerAvatar.setVoid(this.sides.player.crackOn);
      this.playerAvatar.setIntensity(this.sides.player.meltUntil > this.now() ? 1.35 : this.sides.player.mount ? 1.2 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);

      if (this.arena.masteryActive) {
        if (!this.masteryArmor) this.masteryArmor = new IceArmor(scene, this.pcol, FROST_TONES, 44, 0.7, 2, 6);
        this.masteryArmor.update(delta, player.x, player.y, player.alpha);
      } else if (this.masteryArmor) {
        this.masteryArmor.destroy();
        this.masteryArmor = null;
      }
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
      if (this.masteryArmor) { this.masteryArmor.destroy(); this.masteryArmor = null; }
    }

    if (isNpcIce && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = new IceAvatar(scene, this.ncol);
      this.npcAvatar.setFacing(Math.atan2(player.y - npc.y, player.x - npc.x));
      this.npcAvatar.setVoid(this.sides.npc.crackOn);
      this.npcAvatar.setIntensity(this.sides.npc.meltUntil > this.now() ? 1.35 : 1);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
  }

  /** Every live ice spike drags a shrinking tail of frost chips behind it. */
  private updateSpikeTrails(delta: number): void {
    this.projTrailAccum += delta;
    if (this.projTrailAccum < 45) return;
    this.projTrailAccum = 0;
    for (const child of this.arena.projectiles.getChildren()) {
      const proj = child as Projectile;
      if (!proj.active || proj.texture?.key !== 'proj-ice') continue;
      const fx = proj.isFromPlayer ? this.pfx : this.nfx;
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      const back = body ? Math.atan2(-body.velocity.y, -body.velocity.x) : 0;
      fx.shards(proj.x, proj.y, 2, {
        angle: back, spread: 0.4, speed: 34, size: 2.4, life: 300, fall: 6, depth: 4,
        isVoid: this.crackProj.has(proj),
      });
    }
  }

  // ── Input ────────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.arena.nukeChanneling) return;
    const { player, fKey, eKey, rKey, qKey, spaceKey } = this.arena;
    const playerCtx = this.arena.buildPlayerContext(mouseX, mouseY);
    this.aimX = mouseX;
    this.aimY = mouseY;
    // Space drops off a piton (the dodge roll stands aside while mounted — see claimsSpace).
    if (this.sides.player.mount && Phaser.Input.Keyboard.JustDown(spaceKey)) this.dismount('player', true);
    // Ice Mastery abilities may be bound over any of E/R/F/Q, suppressing that slot's base ability.
    if (Phaser.Input.Keyboard.JustDown(fKey) && !this.castMasteryBind('f', time)) {
      player.castAbility('piton', playerCtx);
    }
    if (Phaser.Input.Keyboard.JustDown(eKey) && !this.castMasteryBind('e', time)) {
      player.castAbility('frost-blast', playerCtx);
    }
    if (Phaser.Input.Keyboard.JustDown(rKey) && !this.castMasteryBind('r', time)) {
      player.castAbility('crackshot', playerCtx);
    }
    if (Phaser.Input.Keyboard.JustDown(qKey) && !this.castMasteryBind('q', time)) {
      player.castAbility('frozen-solid', playerCtx);
    }
    // Mounted, the click is the ice rifle — no slush spray from the wall.
    const slush = this.arena.hasUpgrade('click') && !this.sides.player.mount;
    if (pointer.isDown) {
      if (slush) {
        if (!this.arena.pointerWasDown) {
          player.castAbility('ice-spike', playerCtx);
          this.playerSlushLastTick = time;
        } else if (time - this.playerSlushLastTick >= 200) {
          this.playerSlushLastTick = time;
          this.fireSlushThrower(mouseX, mouseY);
        }
      } else {
        player.castAbility('ice-spike', playerCtx);
      }
    } else if (slush) {
      this.playerAvatar?.setHold(null);
    }
  }

  // ── Projectile hit reactions ────────────────────────────────────────

  private mountDodge(owner: Owner): number { return this.arena.hasFocus(owner, 'ice-summit') ? SUMMIT_DODGE : MOUNT_DODGE; }

  /** The npc's ice shot hit the player. */
  onIceSpikeHitPlayer(_time: number, proj?: Projectile): void {
    this.onIceShotHit(this.arena.player, proj ?? null, 'npc');
  }

  /** The player's ice shot hit an enemy. */
  onIceSpikeHitEnemy(target: Fighter, _time: number, proj?: Projectile): void {
    this.onIceShotHit(target, proj ?? null, 'player');
  }

  /**
   * Any ice shot landing: a frost stack, rime's extra stack (half a stack past five), the rifle's
   * rime, and Crackshot's crack.
   */
  private onIceShotHit(target: Fighter, proj: Projectile | null, owner: Owner): void {
    const now = this.now();
    const rimed = target.rimeUntil > now;
    this.addFrostStackTo(target);
    if (this.arena.hasFocus(owner, 'ice-permafrost')) this.addFrostStackTo(target);
    if (rimed) {
      if (target.frostStacks < FROST_CAP) this.addFrostStackTo(target, RIME_CAP);
      else if (++target.rimeHalf >= 2) { target.rimeHalf = 0; this.addFrostStackTo(target, RIME_CAP); }
    }
    if (proj && this.rifleShots.has(proj)) {
      if (!rimed) this.fx(owner).bloom(target.x, target.y - 30, 16, 6, 9);
      target.rimeUntil = Math.max(target.rimeUntil, now + RIME_MS);
    }
    const rec = proj ? this.crackProj.get(proj) : undefined;
    if (rec && !rec.hit) {
      rec.hit = true;
      this.crack(target, owner);
    }
  }

  // ── Crackshot & brittle health ───────────────────────────────────────

  doToggleCrackshot(owner: Owner): void {
    const s = this.sides[owner];
    const f = this.fighter(owner);
    s.crackOn = !s.crackOn;
    if (!s.crackOn) s.crackCombo = 0;
    this.avatar(owner)?.play('flex');
    const fx = this.fx(owner);
    if (s.crackOn) {
      fx.bloom(f.x, f.y, 36, 10, 4, true);
      fx.rime(f.x, f.y, 34, 2, true);
    } else {
      fx.shards(f.x, f.y, 8, { speed: 110, size: 2.8, life: 480, fall: 40, depth: 5, isVoid: true });
    }
  }

  /** A Crackshot hit: this much of the target's health turns brittle, more each hit in a row. */
  private crack(target: Fighter, owner: Owner): void {
    const s = this.sides[owner];
    const deep = Math.max(0, Math.min(RIME_CAP, target.frostStacks) - FROST_CAP);
    const amt = Math.round(Math.min(CRACK_MAX, CRACK_BASE + CRACK_STEP * s.crackCombo) * this.dmgMult(owner)
      * (1 + DEEP_FROST_CRACK_PER_STACK * deep)
      * (this.arena.hasFocus(owner, 'ice-fracture') ? FRACTURE_CRACK : this.arena.hasFocus(owner, 'ice-permafrost') ? PERMAFROST_CRACK : 1));
    s.crackCombo++;
    if (target.netGhost) {
      // Online: their health is theirs to move. They crack it on their own machine; this side
      // only keeps a copy so the bar shows it and a Frost Blast knows what it broke.
      this.arena.broadcast(`${NET}crack:${amt}`);
      target.brittleChunks.push({ amt, until: Date.now() + BRITTLE_MS, crack: true });
    } else {
      this.applyCrack(target, amt);
    }
    if (owner === 'player') this.arena.recordMasteryStat('brittleCracked', amt);
    const fx = this.fx(owner);
    fx.shards(target.x, target.y, 4 + Math.min(8, s.crackCombo), { speed: 90, size: 2.4, life: 380, fall: 18, depth: 8, isVoid: true });
    fx.ring(target.x, target.y, 6, 22 + Math.min(30, s.crackCombo * 4), ICE.voidPale, 260, 2, 8);
  }

  /** Moves `amt` of `f`'s health into a brittle chunk — never the last point of it. */
  private applyCrack(f: Fighter, amt: number): void {
    const take = Math.max(0, Math.min(amt, Math.floor(f.hp) - 1));
    if (take <= 0) return;
    f.hp -= take;
    f.brittleChunks.push({ amt: take, until: Date.now() + BRITTLE_MS, crack: true });
  }

  /** Every Crackshot shot that ended without hitting anything is a miss. */
  private updateCrackShots(): void {
    for (let i = this.crackShots.length - 1; i >= 0; i--) {
      const rec = this.crackShots[i];
      if (rec.proj.active && rec.proj.visible) continue;
      this.crackShots.splice(i, 1);
      if (!rec.hit) this.crackMiss(rec.owner, true);
    }
  }

  /** A miss: the streak resets and every crack the shooter made heals over at once. */
  private crackMiss(owner: Owner, relay: boolean): void {
    const s = this.sides[owner];
    const had = s.crackCombo > 0;
    s.crackCombo = 0;
    // Fracture: a miss only costs the streak; what is cracked stays cracked.
    if (!this.arena.hasFocus(owner, 'ice-fracture')) for (const t of this.targetsOf(owner)) this.healCracks(t);
    if (relay && had && owner === 'player' && this.arena.isOnline) this.arena.broadcast(`${NET}miss`);
  }

  private healCracks(f: Fighter): void {
    if (f.brittleChunks.length === 0) return;
    let back = 0;
    f.brittleChunks = f.brittleChunks.filter((c) => {
      if (!c.crack) return true;
      back += c.amt;
      return false;
    });
    if (back > 0) {
      f.restoreBrittle(back);
      this.fx(f === this.arena.player ? 'npc' : 'player').vapor(f.x, f.y, 4, 22, 9);
    }
  }

  /**
   * Brittle health: the E+ gate on whoever an ice user with Brittle Shatter is fighting, and
   * every chunk on every body coming due.
   */
  private updateBrittle(isPlayerIce: boolean, isNpcIce: boolean): void {
    const want = new Set<Fighter>();
    if (isPlayerIce && this.arena.hasUpgrade('e')) for (const t of this.arena.enemies) if (!t.netGhost) want.add(t);
    if (isNpcIce && this.arena.hasNpcUpgrade('e')) want.add(this.arena.player);
    for (const f of this.gated) if (!want.has(f)) f.brittleHealGate = false;
    for (const f of want) f.brittleHealGate = true;
    this.gated = want;

    const now = Date.now();
    for (const f of this.everyone()) {
      if (f.brittleChunks.length === 0) continue;
      let due = 0;
      f.brittleChunks = f.brittleChunks.filter((c) => {
        if (c.until > now) return true;
        due += c.amt;
        return false;
      });
      if (due > 0 && f.active && f.hp > 0) f.restoreBrittle(due);
    }
  }

  // ── Cast context implementations ────────────────────────────────────

  doFireIceSpike(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.sides[owner];
    const { scene, projectiles } = this.arena;
    const dx = tx - f.x;
    const dy = ty - f.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const angle = Math.atan2(dy, dx);
    const rifle = !!s.mount;
    const av = this.avatar(owner);
    if (rifle) av?.setHold('gun', angle);
    else av?.play('punch', angle);
    const hand = av?.castHand() ?? { x: f.x, y: f.y };
    const fx = this.fx(owner);
    fx.muzzleFrost(hand.x, hand.y, angle, rifle ? 1.4 : 1, 8, s.crackOn);
    const summit = this.arena.hasFocus(owner, 'ice-summit');
    const damage = Math.round((rifle ? RIFLE_DAMAGE * (summit ? SUMMIT_RIFLE : 1) : SPIKE_DAMAGE * (summit ? SUMMIT_SPIKE : 1)) * this.dmgMult(owner));
    const proj = new Projectile(scene, f.x, f.y, 'proj-ice', damage, owner === 'player');
    if (s.crackOn) proj.setTint(ICE.voidBody);
    if (rifle) { proj.setScale(1.35, 0.8); if (!s.crackOn) proj.setTint(ICE.pale); }
    projectiles.add(proj);
    const speed = rifle ? RIFLE_SPEED : owner === 'player' ? 520 : 480;
    proj.launch((dx / len) * speed, (dy / len) * speed);
    if (rifle) this.rifleShots.add(proj);
    // An online peer's replica only tints its shots: their cracks and misses arrive as relays.
    if (s.crackOn && (owner === 'player' || this.arena.npcAutonomous)) {
      const rec: CrackRecord = { proj, owner, hit: false };
      this.crackShots.push(rec);
      this.crackProj.set(proj, rec);
    }
    // Melt Collection: attack speed — the spike comes back a third sooner.
    if (s.meltUntil > this.now()) f.reduceCooldown('ice-spike', MELT_SPIKE_CUT_MS);
  }

  doFireFrostBlast(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const targets = this.targetsOf(owner);
    const time = this.now();
    const worth = (t: Fighter): boolean => t.frostStacks > 0 || t.brittleChunks.length > 0;
    if (!targets.some((t) => this.alive(t) && worth(t))) return;
    const dx = tx - f.x;
    const dy = ty - f.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const angle = Math.atan2(dy / len, dx / len);
    const endX = f.x + Math.cos(angle) * 1200;
    const endY = f.y + Math.sin(angle) * 1200;
    const isBlack = this.sides[owner].crackOn;
    const fx = this.fx(owner);
    this.avatar(owner)?.play('sweep', angle);
    fx.beam(f.x, f.y, endX, endY, isBlack);
    let broken = 0;
    for (const t of targets) {
      if (!this.alive(t) || !worth(t)) continue;
      if (this.arena.pointToSegmentDist(t.x, t.y, f.x, f.y, endX, endY) > 32) continue;
      this.arena.spawnHitFlash(t.x, t.y, this.col(owner)(ICE.sky));
      const stacks = t.frostStacks;
      // Brittle health shatters first — it was never theirs yet.
      const brittle = t.brittleChunks.length > 0 ? t.brittleHp : 0;
      if (brittle > 0) {
        t.brittleChunks = [];
        broken += brittle;
        brittleBurst(fx, t.x, t.y, brittle);
      }
      if (stacks > 0) {
        fx.shatter(t.x, t.y, 50 + stacks * 12, {
          shards: 8 + stacks * 3, vapor: 1 + Math.floor(stacks / 2), duration: 340 + stacks * 40, isVoid: isBlack,
        });
        if (owner === 'player' && stacks >= 5) this.arena.recordMasteryStat('frostBlast5StackHits', 1);
        const dmg = Math.round(stacks * 7.5 * this.dmgMult(owner) * (this.arena.hasFocus(owner, 'ice-fracture') ? FRACTURE_BLAST : 1));
        t.takeDamage(dmg);
        if (owner === 'player') this.recordBigHit(dmg);
      }
      // Spends every stack — unless they are deeply frozen (F+), which keeps one behind.
      const keep = t.deepFrozenUntil > time && stacks > 0 ? 1 : 0;
      t.frostStacks = keep;
      t.frostStackTimers = keep > 0 ? t.frostStackTimers.slice(-1) : [];
      t.incomingDamageMultiplier = this.frostDamageMultiplier(keep);
      t.frostImmuneUntil = Math.max(t.frostImmuneUntil, Date.now() + 3000);
    }
    if (broken > 0) {
      if (owner === 'player') this.arena.recordMasteryStat('brittleShattered', Math.round(broken));
      // Arctic Survival (R+): a fifth of what broke comes back to you, as brittle health of your own.
      if (this.hasUp(owner, 'r')) {
        const back = Math.round(broken * ARCTIC_RETURN);
        if (back > 0) {
          f.brittleChunks.push({ amt: back, until: Date.now() + BRITTLE_MS, crack: false });
          fx.wake(f.x + Math.cos(angle) * 60, f.y + Math.sin(angle) * 60, f.x, f.y, 6);
          fx.bloom(f.x, f.y, 28, 8, 9);
        }
      }
    }
  }

  /** `noFrost` — Subterfuge's Dark Treachery copy: the statue never gathers frost. */
  doFireFrozenSolid(owner: Owner, tx: number, ty: number, noFrost = false): void {
    const f = this.fighter(owner);
    const time = this.now();
    // Snow perk: nothing freezes any more — the cone's worth of cold is packed into a turret.
    if (this.arena.hasPerk(owner, 'snow')) { this.buildSnowTurret(tx, ty, owner); return; }
    const angle = Math.atan2(ty - f.y, tx - f.x);
    this.avatar(owner)?.play('raise', angle, 900);
    const half = (Math.PI / 8) * (this.arena.hasFocus(owner, 'ice-permafrost') ? PERMAFROST_CONE : 1);
    this.fx(owner).frostCone(f.x, f.y, angle, 1200, half, 7, this.sides[owner].crackOn);
    this.arena.scene.cameras.main.shake(200, 0.005);
    for (const t of this.targetsOf(owner)) {
      if (!this.alive(t)) continue;
      const tAngle = Math.atan2(t.y - f.y, t.x - f.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(tAngle - angle)) > half) continue;
      this.sculpt(t, owner, time, noFrost);
    }
    if (this.arena.hasPerk(owner, 'rink')) this.spawnRinkConeTiles(f.x, f.y, angle, owner);
  }

  // ── Frozen Solid: the ice sculpture ──────────────────────────────────

  /**
   * Carve `t` into a statue: frozen for up to five seconds, a frost stack a second while it
   * stands, and the first real hit shatters it for ×3 falling to ×1.5 as it melts.
   */
  private sculpt(t: Fighter, owner: Owner, time: number, noFrost: boolean): void {
    const old = this.sculptures.findIndex((sc) => sc.f === t);
    if (old >= 0) { this.sculptures[old].gfx.destroy(); this.sculptures.splice(old, 1); }
    t.frozenUntil = time + SCULPT_MS;
    const sc: Sculpture = {
      f: t, owner, at: time, until: time + SCULPT_MS, stackAccum: 0, noFrost,
      gfx: this.arena.scene.add.graphics().setDepth(9),
    };
    this.sculptures.push(sc);
    t.iceSculptureFilter = (amount, opts) => this.shatterSculpture(sc, amount, opts);
    const fx = this.fx(owner);
    fx.icePillar(t.x, t.y, 26, 64);
    fx.bloom(t.x, t.y, 38, 10, 9);
    this.arena.spawnHitFlash(t.x, t.y, this.col(owner)(ICE.sky));
  }

  /** ×3 for the first second, easing down to ×1.5 at four seconds. */
  private sculptMult(sc: Sculpture): number {
    const s = (this.now() - sc.at) / 1000;
    if (s <= 1) return SCULPT_MULT_HI;
    if (s >= 4) return SCULPT_MULT_LO;
    return SCULPT_MULT_HI - (SCULPT_MULT_HI - SCULPT_MULT_LO) * ((s - 1) / 3);
  }

  /**
   * The statue's damage hook (`Fighter.iceSculptureFilter`): the hit is scaled and the statue
   * breaks. A relayed hit was already scaled on the attacker's machine, so it only breaks it.
   */
  private shatterSculpture(sc: Sculpture, amount: number, opts?: DamageOpts): number {
    const mult = opts?.netApplied ? 1 : this.sculptMult(sc);
    const out = Math.round(amount * mult);
    const f = sc.f;
    const stacks = f.frostStacks;
    this.endSculpture(sc, true);
    if (sc.owner === 'player' && !opts?.netApplied) this.recordBigHit(out);
    // Melt Collection (Q+): what the statue was holding is yours for a while.
    if (this.hasUp(sc.owner, 'q') && stacks > 0) {
      const s = this.sides[sc.owner];
      const live = s.meltUntil > this.now();
      s.meltFull = (live && s.meltFull) || stacks >= FROST_CAP;
      s.meltUntil = Math.max(s.meltUntil, this.now() + stacks * MELT_MS_PER_STACK);
      const c = this.fighter(sc.owner);
      this.fx(sc.owner).wake(f.x, f.y, c.x, c.y, 6);
      this.fx(sc.owner).bloom(c.x, c.y, 34, 10, 9);
    }
    return out;
  }

  private endSculpture(sc: Sculpture, shattered: boolean): void {
    const i = this.sculptures.indexOf(sc);
    if (i >= 0) this.sculptures.splice(i, 1);
    sc.gfx.destroy();
    const f = sc.f;
    if (f.iceSculptureFilter) f.iceSculptureFilter = null;
    if (f.frozenUntil > 0) f.frozenUntil = 0;
    if (!f.active) return;
    const fx = this.fx(sc.owner);
    if (shattered) {
      fx.shatter(f.x, f.y, 70, { shards: 18, vapor: 3, duration: 460 });
      fx.flash(f.x, f.y, 34, 9);
      this.arena.scene.cameras.main.shake(140, 0.005);
    } else {
      fx.vapor(f.x, f.y, 6, 30, 9);
      fx.shards(f.x, f.y, 6, { speed: 60, size: 2.6, life: 520, fall: 40, depth: 8 });
    }
  }

  private updateSculptures(time: number, delta: number): void {
    for (const sc of [...this.sculptures]) {
      const f = sc.f;
      // Melted, broken out by something else (an unstoppable, a cleanse), or gone.
      if (!f.active || f.hp <= 0 || time >= sc.until || f.frozenUntil <= time) {
        this.endSculpture(sc, false);
        continue;
      }
      if (!sc.noFrost) {
        sc.stackAccum += delta;
        while (sc.stackAccum >= SCULPT_STACK_MS) {
          sc.stackAccum -= SCULPT_STACK_MS;
          this.addFrostStackTo(f);
        }
      }
      sc.gfx.clear();
      drawSculpture(sc.gfx, this.col(sc.owner), f.x, f.y, time / 1000, (time - sc.at) / SCULPT_MS, f.alpha);
    }
  }

  // ── Piton ─────────────────────────────────────────────────────────────

  doFirePiton(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const angle = Math.atan2(ty - f.y, tx - f.x);
    this.avatar(owner)?.play('punch', angle);
    const mine = this.pitons.filter((p) => p.owner === owner);
    if (mine.length >= PITON_MAX) this.dropPiton(mine[0], false);
    this.pitons.push({
      gfx: this.arena.scene.add.graphics().setDepth(7),
      owner, state: 'flying',
      x: f.x + Math.cos(angle) * 18, y: f.y + Math.sin(angle) * 18,
      vx: Math.cos(angle) * PITON_SPEED, vy: Math.sin(angle) * PITON_SPEED, angle,
      host: null, bomb: null, stuckAt: 0, expiresAt: 0, graceUntil: 0, frostAccum: 0, sheet: null,
      travel: PITON_RANGE,
    });
    this.fx(owner).muzzleFrost(f.x, f.y, angle, 0.8, 8);
    if (this.arena.hasPerk(owner, 'rink')) this.sides[owner].pitonRecentUntil = this.now() + 2000;
  }

  private updatePitons(time: number, delta: number): void {
    const dt = delta / 1000;
    const wb = this.arena.scene.physics.world.bounds;
    const g = this.gearG!;
    for (const p of [...this.pitons]) {
      const tips = this.hasUp(p.owner, 'f');
      const fx = this.fx(p.owner);
      if (p.state === 'flying') {
        const step = Math.hypot(p.vx, p.vy) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.travel -= step;
        // Into a body.
        const hit = this.targetsOf(p.owner).find((t) => this.alive(t)
          && Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) <= PITON_HIT_RADIUS);
        // Into its owner's own Curling Bomb (mastery): it sticks, and the bomb can be ridden.
        const bomb = this.curlingBombs.find((b) => b.owner === p.owner
          && Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) <= CURLING_BOMB_RADIUS + 6);
        if (hit) {
          this.impale(p, hit, time);
        } else if (bomb) {
          p.state = 'bomb';
          p.bomb = bomb;
          p.stuckAt = time;
          p.expiresAt = bomb.expiresAt + 4000;
          fx.shards(bomb.x, bomb.y, 6, { angle: p.angle + Math.PI, spread: 0.8, speed: 90, size: 2.4, life: 300, fall: 18, depth: 8 });
        } else if (p.x <= wb.x || p.x >= wb.right || p.y <= wb.y || p.y >= wb.bottom) {
          p.x = Phaser.Math.Clamp(p.x, wb.x + 2, wb.right - 2);
          p.y = Phaser.Math.Clamp(p.y, wb.y + 2, wb.bottom - 2);
          p.state = 'wall';
          p.stuckAt = time;
          p.expiresAt = time + PITON_WALL_MS;
          fx.shards(p.x, p.y, 7, { angle: p.angle + Math.PI, spread: 0.9, speed: 120, size: 2.6, life: 360, fall: 22, depth: 8 });
          fx.ring(p.x, p.y, 4, 22, ICE.pale, 220, 2, 8);
          if (tips) this.growSheet(p, time);
        } else if (p.travel <= 0) {
          fx.vapor(p.x, p.y, 2, 10, 6);
          this.dropPiton(p, false);
          continue;
        }
      }

      if (p.state === 'body') {
        const h = p.host!;
        if (!this.alive(h) || time >= p.expiresAt) { this.dropPiton(p, true); continue; }
        p.x = h.x - Math.cos(p.angle) * 10;
        p.y = h.y - Math.sin(p.angle) * 10;
        // Frostmetal Tips: the blade keeps freezing whoever it is in.
        if (tips) {
          p.frostAccum += delta;
          if (p.frostAccum >= TIPS_STACK_MS) { p.frostAccum -= TIPS_STACK_MS; this.addFrostStackTo(h); }
        }
        // Kick-off: its thrower touching them rips it out.
        const c = this.fighter(p.owner);
        const s = this.sides[p.owner];
        if (time >= p.graceUntil && !s.mount && this.alive(c) && this.ownsKicks(p.owner)
            && Phaser.Math.Distance.Between(c.x, c.y, h.x, h.y) <= KICK_RANGE) {
          this.kickOff(p, time);
          continue;
        }
      } else if (p.state === 'bomb') {
        const b = p.bomb!;
        if (!this.curlingBombs.includes(b) || time >= p.expiresAt) { this.dropPiton(p, true); continue; }
        p.x = b.x - Math.cos(p.angle) * 6;
        p.y = b.y - Math.sin(p.angle) * 6;
        this.tryMount(p, time, true);
      } else if (p.state === 'wall') {
        if (time >= p.expiresAt) { this.dropPiton(p, true); continue; }
        if (p.sheet) {
          // The sheet grows the whole time the piton stands, twice as fast with someone on it.
          const maxR = splashOf(this.fighter(p.owner), SHEET_MAX_R);
          const rate = (this.sides[p.owner].mount?.piton === p ? 2 : 1) * splashOf(this.fighter(p.owner), SHEET_MAX_R - SHEET_START_R) / (PITON_WALL_MS / 1000);
          p.sheet.radius = Math.min(maxR, p.sheet.radius + rate * dt);
          p.sheet.expiresAt = p.expiresAt + 4000;
        }
        this.tryMount(p, time, false);
      }

      const left = p.expiresAt - time;
      const alpha = p.state !== 'flying' && left < 800 ? Math.max(0.2, left / 800) : 1;
      drawPiton(g, this.col(p.owner), p.x, p.y, p.angle, time / 1000, tips,
        p.state === 'flying' ? 0 : Math.min(1, (time - p.stuckAt) / 4000), alpha);
    }

    // Impaled bodies take more from everything — more for every frost stack on them.
    const want = new Map<Fighter, number>();
    for (const p of this.pitons) {
      if (p.state !== 'body' || !p.host) continue;
      want.set(p.host, Math.max(want.get(p.host) ?? 1, 1 + IMPALE_BASE + IMPALE_PER_STACK * p.host.frostStacks));
    }
    for (const f of this.impaledMult) if (!want.has(f)) f.iceIncomingMult = 1;
    for (const [f, m] of want) f.iceIncomingMult = m;
    this.impaledMult = new Set(want.keys());
  }

  /**
   * Whether this sim decides the side's kick-offs and mounts: always for the local player and
   * for a bot; an online peer's replica follows their relays instead.
   */
  private ownsKicks(owner: Owner): boolean {
    return owner === 'player' || this.arena.npcAutonomous;
  }

  private impale(p: Piton, t: Fighter, time: number): void {
    p.state = 'body';
    p.host = t;
    p.stuckAt = time;
    p.expiresAt = time + PITON_BODY_MS;
    p.graceUntil = time + 300;
    p.angle = Math.atan2(t.y - p.y, t.x - p.x);
    t.takeDamage(Math.round(PITON_DAMAGE * this.dmgMult(p.owner)));
    this.arena.spawnHitFlash(t.x, t.y, this.col(p.owner)(ICE.frost));
    this.fx(p.owner).shards(t.x, t.y, 6, { angle: p.angle, spread: 0.7, speed: 120, size: 2.6, life: 320, fall: 16, depth: 8 });
  }

  /**
   * Kick off an impaled body: the thrower springs away, tearing the piton out. Both the damage
   * and the spring scale with the frost on them; Frostmetal Tips leaves them deeply frozen.
   */
  private kickOff(p: Piton, time: number): void {
    const h = p.host!;
    const owner = p.owner;
    const c = this.fighter(owner);
    const s = this.sides[owner];
    const stacks = h.frostStacks;
    const dmg = Math.round((KICK_DAMAGE + KICK_DAMAGE_PER_STACK * stacks) * this.dmgMult(owner));
    h.takeDamage(dmg);
    if (owner === 'player') {
      this.recordBigHit(dmg);
      this.arena.recordMasteryStat('pitonKicks', 1);
    }
    const a = Math.atan2(c.y - h.y, c.x - h.x);
    const speed = KICK_SPEED + KICK_SPEED_PER_STACK * stacks;
    s.kickVx = Math.cos(a) * speed;
    s.kickVy = Math.sin(a) * speed;
    s.kickUntil = time + KICK_MS;
    this.avatar(owner)?.play('dash', a);
    if (this.hasUp(owner, 'f')) {
      h.deepFrozenUntil = Math.max(h.deepFrozenUntil, time + DEEP_FREEZE_MS);
      this.fx(owner).rime(h.x, h.y, 40, 9);
    }
    const fx = this.fx(owner);
    fx.shatter(h.x, h.y, 40 + stacks * 6, { shards: 8 + stacks * 2, vapor: 1, duration: 320 });
    fx.wake(h.x, h.y, c.x + Math.cos(a) * 60, c.y + Math.sin(a) * 60, 5);
    this.arena.scene.cameras.main.shake(120, 0.004);
    this.dropPiton(p, false);
  }

  /** The kick-off spring: the body rides the dash out, overriding its own movement. */
  private updateKicks(time: number): void {
    for (const o of ['player', 'npc'] as const) {
      const s = this.sides[o];
      if (s.kickUntil <= time) continue;
      const f = this.fighter(o);
      if (!this.alive(f)) { s.kickUntil = 0; continue; }
      (f.body as Phaser.Physics.Arcade.Body).setVelocity(s.kickVx, s.kickVy);
    }
  }

  private dropPiton(p: Piton, fall: boolean): void {
    const i = this.pitons.indexOf(p);
    if (i >= 0) this.pitons.splice(i, 1);
    for (const o of ['player', 'npc'] as const) if (this.sides[o].mount?.piton === p) this.dismount(o, false);
    if (p.sheet) p.sheet.expiresAt = Math.min(p.sheet.expiresAt, this.now() + 4000);
    p.gfx.destroy();
    if (fall) this.fx(p.owner).shards(p.x, p.y, 4, { speed: 50, size: 2.4, life: 420, fall: 60, depth: 7 });
  }

  /** Frostmetal Tips: a wall piton freezes the floor round itself, wider the longer it stands. */
  private growSheet(p: Piton, time: number): void {
    const sheet: IcyTrail = {
      gfx: this.arena.scene.add.graphics().setDepth(2),
      expiresAt: p.expiresAt + 4000, spawnAt: time, seed: Math.random() * 100,
      x: p.x, y: p.y, radius: splashOf(this.fighter(p.owner), SHEET_START_R), frostTickAccum: 0, owner: p.owner, isVoid: false,
      growTo: splashOf(this.fighter(p.owner), SHEET_MAX_R),
    };
    this.icyTrails.push(sheet);
    p.sheet = sheet;
  }

  // ── Mounting ──────────────────────────────────────────────────────────

  private tryMount(p: Piton, time: number, onBomb: boolean): void {
    const owner = p.owner;
    const s = this.sides[owner];
    if (s.mount || s.kickUntil > time || !this.ownsKicks(owner)) return;
    const c = this.fighter(owner);
    if (!this.alive(c) || c.frozenUntil > time) return;
    if (time - p.stuckAt < 250) return;
    if (Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y) > MOUNT_RANGE) return;
    // Bot: only climbs on when it means to (see npcMountPoint); never by stumbling into one.
    if (owner === 'npc' && !this.npcWantsMount(p)) return;
    this.mount(owner, p, time, onBomb);
    if (owner === 'player' && this.arena.isOnline) {
      const b = this.arena.scene.physics.world.bounds;
      this.arena.broadcast(`${NET}mount:${Math.round(b.x + b.right - p.x)}:${Math.round(p.y)}:${onBomb ? 1 : 0}`);
    }
  }

  private mount(owner: Owner, p: Piton, time: number, onBomb: boolean): void {
    const c = this.fighter(owner);
    const wb = this.arena.scene.physics.world.bounds;
    // Hang just inside the wall the piton is in; on a bomb, ride right on top of it.
    let x = p.x, y = p.y;
    if (!onBomb) {
      x = Phaser.Math.Clamp(p.x, wb.x + 22, wb.right - 22);
      y = Phaser.Math.Clamp(p.y, wb.y + 22, wb.bottom - 22);
    }
    const hang = this.arena.hasFocus(owner, 'ice-summit') ? SUMMIT_MOUNT_MS : MOUNT_MS;
    // The piton holds for as long as the hang does.
    p.expiresAt = Math.max(p.expiresAt, time + hang);
    const m: Mount = { piton: p, until: time + hang, x, y, setLev: !c.levitating, setAir: !c.airborne };
    this.sides[owner].mount = m;
    c.levitating = true;
    c.airborne = true;
    c.iceMountDodge = this.mountDodge(owner);
    this.mountDodged.add(c);
    this.fx(owner).ring(x, y, 6, 30, ICE.pale, 260, 3, 8);
    this.avatar(owner)?.setHold('reach', p.angle);
  }

  private dismount(owner: Owner, relay: boolean): void {
    const s = this.sides[owner];
    const m = s.mount;
    if (!m) return;
    s.mount = null;
    const c = this.fighter(owner);
    if (c) {
      if (m.setLev) c.levitating = false;
      if (m.setAir) c.airborne = false;
      c.iceMountDodge = 0;
      this.mountDodged.delete(c);
    }
    this.avatar(owner)?.setHold(null);
    // A wall piton comes out with you; a bomb's stays in the bomb.
    if (m.piton.state === 'wall' && this.pitons.includes(m.piton)) this.dropPiton(m.piton, true);
    if (relay && owner === 'player' && this.arena.isOnline) this.arena.broadcast(`${NET}down`);
  }

  private updateMounts(time: number): void {
    const g = this.gearG!;
    for (const o of ['player', 'npc'] as const) {
      const s = this.sides[o];
      const m = s.mount;
      if (!m) continue;
      const c = this.fighter(o);
      const bomb = m.piton.state === 'bomb' ? m.piton.bomb : null;
      if (!this.alive(c) || time >= m.until || !this.pitons.includes(m.piton) || (bomb && !this.curlingBombs.includes(bomb))) {
        this.dismount(o, true);
        continue;
      }
      // Bot: drop off once the hang has done its job, or when they come for it.
      if (o === 'npc' && this.arena.npcAutonomous && this.npcShouldDrop(m)) { this.dismount(o, false); continue; }
      const x = bomb ? bomb.x : m.x;
      const y = bomb ? bomb.y - 14 : m.y;
      c.setPosition(x, y);
      (c.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      c.levitating = true;
      c.airborne = true;
      c.iceMountDodge = this.mountDodge(o);
      // The line to the piton, and the rifle along the aim.
      drawTether(g, this.col(o), x, y - 4, m.piton.x, m.piton.y, time / 1000);
      const aim = o === 'player'
        ? Math.atan2((this.aimY || y) - y, (this.aimX || x + 1) - x)
        : Math.atan2(this.arena.player.y - y, this.arena.player.x - x);
      drawIceRifle(g, this.col(o), x + Math.cos(aim) * 10, y + 4 + Math.sin(aim) * 10, aim, time / 1000);
      this.avatar(o)?.setHold('gun', aim);
    }
  }

  // ── Melt Collection (Q+) ──────────────────────────────────────────────

  private updateMelt(time: number, delta: number): void {
    for (const o of ['player', 'npc'] as const) {
      const s = this.sides[o];
      if (s.meltUntil <= time) { s.meltFull = false; continue; }
      if (!s.meltFull) continue;
      const f = this.fighter(o);
      const b = f.body as Phaser.Physics.Arcade.Body | null;
      if (!b || Math.hypot(b.velocity.x, b.velocity.y) < 30) continue;
      s.meltTrailAccum += delta;
      if (s.meltTrailAccum < 90) continue;
      s.meltTrailAccum = 0;
      this.icyTrails.push({
        gfx: this.arena.scene.add.graphics().setDepth(2),
        expiresAt: time + MELT_TRAIL_MS, spawnAt: time, seed: Math.random() * 100,
        x: f.x, y: f.y + 10, radius: splashOf(f, 30), frostTickAccum: 0, owner: o, isVoid: false, melt: true,
      });
    }
  }

  // ── Frost helpers ─────────────────────────────────────────────────────

  private frostDamageMultiplier(stacks: number): number {
    if (stacks >= 8) return 1.90;
    if (stacks >= 7) return 1.75;
    if (stacks >= 6) return 1.60;
    if (stacks >= 5) return 1.45;
    if (stacks >= 4) return 1.30;
    if (stacks >= 3) return 1.20;
    return 1.0;
  }

  /** How long a fresh stack lasts on `f`: 8s, or 10s for good once a Curling Bomb has caught them. */
  private stackMsFor(f: Fighter): number {
    const froster: Owner = f === this.arena.player ? 'npc' : 'player';
    return FROST_STACK_MS * (this.arena.hasFocus(froster, 'ice-permafrost') ? PERMAFROST_THAW : 1)
      + (this.slowThaw.has(f) ? CURLING_BOMB_THAW_BONUS_MS : 0);
  }

  /** Ice Mastery requirement: deal over 50 damage in a single hit, 5 times. */
  private recordBigHit(amount: number): void {
    if (amount > BIG_HIT_THRESHOLD) this.arena.recordMasteryStat('bigHits', 1);
  }

  /**
   * Public: applies one frost stack to any fighter, up to `cap` (5; rime lets ice shots push to
   * 8) — used by InvasionKit for husk status effects too.
   */
  addFrostStackTo(f: Fighter, cap = FROST_CAP): void {
    // Ruin's Combo Breaker halves every meter in the game, and a frost stack is one — carried
    // rather than rounded, because each stack has a timer of its own that a fraction would
    // desync. The bar belongs to whoever is freezing them, which in every mode this kit runs
    // in is simply the other side.
    const froster = f === this.arena.player ? this.arena.npc : this.arena.player;
    // Memory's Rebirth: a sealed froster lays no stacks.
    if (froster?.passivesSealed()) return;
    if (froster && meterStep(froster, 'frost') <= 0) return;
    if (Date.now() < f.frostImmuneUntil) return;
    if (f.frostStacks >= cap) return;
    f.frostStackTimers.push(Date.now() + this.stackMsFor(f));
    f.frostStacks++;
    f.incomingDamageMultiplier = this.frostDamageMultiplier(f.frostStacks);
    this.frostSnap(f, f.frostStacks);
  }

  /**
   * Rime cracking across a target as a stack lands. Scales with the stack count so the fifth
   * one visibly hits harder than the first.
   */
  private frostSnap(f: Fighter, stacks: number): void {
    const fx = f === this.arena.player ? this.nfx : this.pfx;
    fx.ring(f.x, f.y, 6, 26 + stacks * 5, tonesFor(false).lit, 300, 3, 8);
    fx.shards(f.x, f.y, 2 + stacks, { speed: 60 + stacks * 12, size: 2.2, life: 420, fall: 22, depth: 8 });
  }

  /** Click+ Slush Thrower: close-range cone, low damage, refreshes (doesn't add) frost stack duration on hit. */
  private fireSlushThrower(tx: number, ty: number): void {
    const { player, enemies } = this.arena;
    const range = 150;
    const halfAngleCos = 0.8; // ~37° half-angle
    const halfAngleRad = Math.acos(halfAngleCos);
    const damage = 2;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = dx / len;
    const ny = dy / len;
    const baseAngle = Math.atan2(ny, nx);
    const isBlack = this.sides.player.crackOn;

    // A churning cone of slush: nested wedges of shard-flecked ice that re-roll every tick.
    this.playerAvatar?.setHold('spray', baseAngle);
    const tones = tonesFor(isBlack);
    const wedges = Array.from({ length: 5 }, (_, i) => ({
      off: ((i / 4) - 0.5) * 1.7 * halfAngleRad,
      len: range * (0.55 + Math.random() * 0.5),
      w: 10 + Math.random() * 9,
      skew: (Math.random() - 0.5) * 1.3,
    }));
    this.pfx.anim(8, 200, (g, t) => {
      const grow = 0.6 + t * 0.5;
      const fade = 1 - t * t;
      for (const w of wedges) {
        g.fillStyle(this.pcol(tones.shell), 0.45 * fade);
        iceShard(g, player.x + Math.cos(baseAngle + w.off) * 14, player.y + Math.sin(baseAngle + w.off) * 14,
          baseAngle + w.off, w.len * grow, w.w * 1.4, w.skew);
        g.fillStyle(this.pcol(tones.body), 0.7 * fade);
        iceShard(g, player.x + Math.cos(baseAngle + w.off) * 14, player.y + Math.sin(baseAngle + w.off) * 14,
          baseAngle + w.off, w.len * grow * 0.92, w.w, w.skew);
      }
      g.fillStyle(this.pcol(tones.lit), 0.5 * fade);
      g.fillCircle(player.x + Math.cos(baseAngle) * 18, player.y + Math.sin(baseAngle) * 18, 9 * grow);
    });
    this.pfx.shards(
      player.x + Math.cos(baseAngle) * range * 0.6, player.y + Math.sin(baseAngle) * range * 0.6,
      3, { angle: baseAngle, spread: halfAngleRad, speed: 90, size: 2.6, life: 340, fall: 28, depth: 8, isVoid: isBlack },
    );
    this.slushNudgeCurlingBomb(baseAngle, range, halfAngleCos);

    for (const t of enemies) {
      if (!this.alive(t)) continue;
      const dist = Phaser.Math.Distance.Between(player.x, player.y, t.x, t.y);
      if (dist > range) continue;
      const dot = (nx * (t.x - player.x) + ny * (t.y - player.y)) / dist;
      if (dot < halfAngleCos) continue;
      t.takeDamage(damage);
      this.arena.spawnHitFlash(t.x, t.y, this.pcol(ICE.sky));
      if (t.frostStackTimers.length > 0) {
        const freshExpiry = Date.now() + this.stackMsFor(t);
        t.frostStackTimers = t.frostStackTimers.map(() => freshExpiry);
      }
    }
  }

  // ── Ice Mastery: bound slot ─────────────────────────────────────────

  /**
   * Fires whichever mastery ability is bound over `slot` and reports whether the slot was
   * taken over — a bound slot swallows the keypress even on cooldown.
   */
  private castMasteryBind(slot: 'e' | 'r' | 'f' | 'q', time: number): boolean {
    if (!this.arena.masteryActive) return false;
    switch (this.arena.masteryBindFor(slot)) {
      case 'curling-bomb':
        this.tryCastCurlingBomb(time);
        return true;
      default: return false;
    }
  }

  // ── Ice Mastery: Curling Bomb ───────────────────────────────────────

  private tryCastCurlingBomb(time: number): void {
    if (time - this.curlingBombLastCastAt < CURLING_BOMB_COOLDOWN_MS) return;
    this.curlingBombLastCastAt = time;
    const { player, scene } = this.arena;
    // triggerCooldown already broadcasts the cast id online; the peer replays via doNpcCurlingBomb.
    player.triggerCooldown('curling-bomb');
    const ptr = scene.input.activePointer;
    const angle = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
    // Both arms set it down in front — the bomb is placed, not thrown.
    this.playerAvatar?.play('raise', angle, 420);
    this.spawnCurlingBomb(player.x + Math.cos(angle) * 62, player.y + Math.sin(angle) * 62, 'player');
  }

  /** Online replay and the bot's own cast: the opposing ice player set their bomb down. */
  doNpcCurlingBomb(tx: number, ty: number): void {
    const { npc } = this.arena;
    const angle = Math.atan2(ty - npc.y, tx - npc.x);
    this.npcAvatar?.play('raise', angle, 420);
    this.spawnCurlingBomb(npc.x + Math.cos(angle) * 62, npc.y + Math.sin(angle) * 62, 'npc');
  }

  /** The slot the bot's Curling Bomb is bound over, so the AI leaves that base ability alone. */
  npcBombSlot(): 'r' | 'f' | 'q' | undefined {
    if (!this.arena.npcMasteryActive) return undefined;
    for (const sl of ['r', 'f', 'q'] as const) {
      if (this.arena.npcMasteryBindFor(sl) === 'curling-bomb') return sl;
    }
    return undefined;
  }

  /**
   * Bot synergy — a shot through the bomb is a launch. Where the bot's next spike should go:
   * its own bomb, whenever the player stands beyond it inside a 35° cone, so the spike lights
   * the wick and sends the bomb on into them (or steers a lit one back onto them). Null when
   * there is no bomb or the line through it misses. Side-effect-free.
   */
  npcBombShotAim(): { x: number; y: number } | null {
    const bomb = this.curlingBombs.find((b) => b.owner === 'npc');
    if (!bomb) return null;
    const { npc, player } = this.arena;
    if (!this.alive(player)) return null;
    const dBomb = Phaser.Math.Distance.Between(npc.x, npc.y, bomb.x, bomb.y);
    const dPlayer = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    if (dPlayer <= dBomb + 20) return null;
    const toBomb = Math.atan2(bomb.y - npc.y, bomb.x - npc.x);
    const toPlayer = Math.atan2(player.y - npc.y, player.x - npc.x);
    if (Math.abs(Phaser.Math.Angle.Wrap(toPlayer - toBomb)) > Phaser.Math.DegToRad(35)) return null;
    return { x: bomb.x, y: bomb.y };
  }

  /** Nightmare bot: sets its bomb down ahead of itself when the player is in launch range. */
  private updateNpcBomb(time: number): void {
    if (!this.arena.npcAutonomous || !this.npcBombSlot()) return;
    if (time - this.npcBombLastCastAt < CURLING_BOMB_COOLDOWN_MS) return;
    const { npc, player } = this.arena;
    if (!this.alive(npc) || !this.alive(player)) return;
    if (this.curlingBombs.some((b) => b.owner === 'npc')) return;
    const d = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    if (d < NPC_BOMB_MIN_RANGE || d > NPC_BOMB_MAX_RANGE) return;
    this.npcBombLastCastAt = time;
    // Stamped so the cast sounds like one; the bot has no peer to relay it to.
    npc.triggerCooldown('curling-bomb');
    this.doNpcCurlingBomb(player.x, player.y);
  }

  private spawnCurlingBomb(x: number, y: number, owner: Owner): void {
    const { scene } = this.arena;
    // One bomb per owner — a fresh one replaces whatever is still sitting there.
    const existing = this.curlingBombs.findIndex((b) => b.owner === owner);
    if (existing >= 0) {
      this.curlingBombs[existing].gfx.destroy();
      this.curlingBombs.splice(existing, 1);
    }
    const wb = scene.physics.world.bounds;
    const isVoid = this.sides[owner].crackOn;
    const bx = Phaser.Math.Clamp(x, wb.x + CURLING_BOMB_RADIUS, wb.right - CURLING_BOMB_RADIUS);
    const by = Phaser.Math.Clamp(y, wb.y + CURLING_BOMB_RADIUS, wb.bottom - CURLING_BOMB_RADIUS);
    this.curlingBombs.push({
      gfx: scene.add.graphics().setDepth(5),
      x: bx, y: by, vx: 0, vy: 0, spin: 0, isVoid, owner,
      expiresAt: scene.time.now + CURLING_BOMB_LIFETIME_MS,
      detonateAt: null, struck: new WeakSet(), chipAccum: 0,
    });
    const fx = this.fx(owner);
    fx.bloom(bx, by, 26, 8, 4, isVoid);
    fx.rime(bx, by, 28, 1, isVoid);
    scene.cameras.main.shake(110, 0.003);
  }

  /**
   * Light, slide, bounce, blow. Owner-agnostic: the player's bomb answers to their shots and
   * hurts the enemies, the opponent's bomb answers to theirs and hurts us. A melt trail under
   * it (Q+) takes almost all the drag off, so it runs the length of the slick.
   */
  private updateCurlingBombs(time: number, delta: number): void {
    if (this.curlingBombs.length === 0) return;
    const { scene } = this.arena;
    const wb = scene.physics.world.bounds;
    const dt = delta / 1000;

    for (let bi = this.curlingBombs.length - 1; bi >= 0; bi--) {
      const bomb = this.curlingBombs[bi];
      const tones = tonesFor(bomb.isVoid);
      const fx = this.fx(bomb.owner);

      if (bomb.detonateAt !== null && time >= bomb.detonateAt) {
        this.detonateCurlingBomb(bomb);
        bomb.gfx.destroy();
        this.curlingBombs.splice(bi, 1);
        continue;
      }
      if (bomb.detonateAt === null && time >= bomb.expiresAt) {
        fx.vapor(bomb.x, bomb.y, 5, 26, 4, bomb.isVoid);
        fx.shatter(bomb.x, bomb.y, 40, { shards: 8, vapor: 2, duration: 420, isVoid: bomb.isVoid });
        bomb.gfx.destroy();
        this.curlingBombs.splice(bi, 1);
        continue;
      }

      // Shots light it, and a later shot steers a lit bomb the way it was struck. A piercing
      // spike carries on through, but only counts once.
      for (const child of this.arena.projectiles.getChildren()) {
        const proj = child as Projectile;
        if (!proj.active || proj.isFromPlayer !== (bomb.owner === 'player')) continue;
        if (bomb.struck.has(proj)) continue;
        if (Phaser.Math.Distance.Between(proj.x, proj.y, bomb.x, bomb.y) > CURLING_BOMB_RADIUS + 8) continue;
        bomb.struck.add(proj);
        this.launchCurlingBomb(bomb, time, proj.x, proj.y, this.projAngle(proj), proj.damage);
      }

      const onSlick = this.icyTrails.some((t) => t.melt && t.owner === bomb.owner
        && Phaser.Math.Distance.Between(t.x, t.y, bomb.x, bomb.y) <= t.radius);
      const speed = Math.hypot(bomb.vx, bomb.vy);
      if (speed > 1) {
        bomb.x += bomb.vx * dt;
        bomb.y += bomb.vy * dt;
        bomb.spin += speed * dt * 0.03;
        const decay = Math.exp(-(onSlick ? MELT_TRAIL_DRAG : CURLING_BOMB_DRAG) * dt);
        bomb.vx *= decay;
        bomb.vy *= decay;
        if (Math.hypot(bomb.vx, bomb.vy) < 6) { bomb.vx = 0; bomb.vy = 0; }
      }

      let bounced = false;
      if (bomb.x <= wb.x + CURLING_BOMB_RADIUS) {
        bomb.x = wb.x + CURLING_BOMB_RADIUS; bomb.vx = Math.abs(bomb.vx) * 0.86; bounced = true;
      } else if (bomb.x >= wb.right - CURLING_BOMB_RADIUS) {
        bomb.x = wb.right - CURLING_BOMB_RADIUS; bomb.vx = -Math.abs(bomb.vx) * 0.86; bounced = true;
      }
      if (bomb.y <= wb.y + CURLING_BOMB_RADIUS) {
        bomb.y = wb.y + CURLING_BOMB_RADIUS; bomb.vy = Math.abs(bomb.vy) * 0.86; bounced = true;
      } else if (bomb.y >= wb.bottom - CURLING_BOMB_RADIUS) {
        bomb.y = wb.bottom - CURLING_BOMB_RADIUS; bomb.vy = -Math.abs(bomb.vy) * 0.86; bounced = true;
      }
      if (bounced && speed > 60) {
        fx.shards(bomb.x, bomb.y, 5, { speed: 120, size: 2.8, life: 360, fall: 26, depth: 7, isVoid: bomb.isVoid });
        fx.ring(bomb.x, bomb.y, 5, 28, tones.lit, 260, 3, 6);
      }

      if (bomb.detonateAt !== null) {
        bomb.chipAccum += delta;
        if (bomb.chipAccum >= 70) {
          bomb.chipAccum = 0;
          fx.shards(bomb.x, bomb.y - 20, 2, {
            angle: -Math.PI / 2, spread: 1.1, speed: 70, size: 1.8, life: 240, fall: -8, depth: 8, isVoid: bomb.isVoid,
          });
          if (speed > 30) {
            fx.shards(bomb.x, bomb.y + 6, 2, {
              angle: Math.atan2(-bomb.vy, -bomb.vx), spread: 0.5,
              speed: 70, size: 2.4, life: 320, fall: 12, depth: 4, isVoid: bomb.isVoid,
            });
          }
        }
      }

      const fuse = bomb.detonateAt === null ? -1 : 1 - Math.max(0, bomb.detonateAt - time) / CURLING_BOMB_FUSE_MS;
      const left = bomb.expiresAt - time;
      bomb.gfx.clear();
      IceFx.drawCurlingBomb(
        bomb.gfx, this.col(bomb.owner), tones,
        bomb.x, bomb.y, bomb.spin, time / 1000, fuse, bomb.isVoid,
        bomb.detonateAt === null && left < 1500 ? Math.max(0.2, left / 1500) : 1,
      );
    }
  }

  /** Direction a shot is travelling, for anything that needs to be pushed the way it was hit. */
  private projAngle(proj: Projectile): number {
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    if (!body || (body.velocity.x === 0 && body.velocity.y === 0)) return 0;
    return Math.atan2(body.velocity.y, body.velocity.x);
  }

  /**
   * One shot's worth of launch. The first strike lights the wick and starts the fuse; every
   * strike sends the bomb off the way the shot was going — harder shots throw it faster (an
   * 8-damage spike at 330 px/s, the 14-damage rifle at ~580). Crackshot turns it black ice.
   */
  private launchCurlingBomb(bomb: CurlingBomb, time: number, hitX: number, hitY: number, angle: number, power = SPIKE_DAMAGE): void {
    bomb.isVoid = this.sides[bomb.owner].crackOn;
    const first = bomb.detonateAt === null;
    if (first) bomb.detonateAt = time + CURLING_BOMB_FUSE_MS;
    const speed = CURLING_BOMB_LAUNCH_SPEED * Phaser.Math.Clamp(power / SPIKE_DAMAGE, 0.8, 2.2);
    bomb.vx = Math.cos(angle) * speed;
    bomb.vy = Math.sin(angle) * speed;

    const tones = tonesFor(bomb.isVoid);
    const fx = this.fx(bomb.owner);
    this.arena.spawnHitFlash(hitX, hitY, this.col(bomb.owner)(bomb.isVoid ? ICE.voidGlow : ICE.frost));
    fx.shards(bomb.x, bomb.y, 5, { angle, spread: 0.7, speed: 110, size: 2.6, life: 340, fall: 24, depth: 7, isVoid: bomb.isVoid });
    fx.ring(bomb.x, bomb.y, 6, 30, tones.lit, 260, 3, 6);
    if (first) fx.flash(bomb.x, bomb.y - 16, 12, 8, bomb.isVoid);
  }

  /** Click+ Slush Thrower has no projectile to strike with, so the spray itself lights and steers the bomb. */
  private slushNudgeCurlingBomb(baseAngle: number, range: number, halfAngleCos: number): void {
    const { player, scene } = this.arena;
    const bomb = this.curlingBombs.find((b) => b.owner === 'player');
    if (!bomb) return;
    const dist = Phaser.Math.Distance.Between(player.x, player.y, bomb.x, bomb.y);
    if (dist > range || dist < 1) return;
    const dot = (Math.cos(baseAngle) * (bomb.x - player.x) + Math.sin(baseAngle) * (bomb.y - player.y)) / dist;
    if (dot < halfAngleCos) return;
    this.launchCurlingBomb(bomb, scene.time.now, bomb.x, bomb.y, baseAngle);
  }

  /** The blast: damage, two stacks, and the slow thaw, on everyone inside the radius. */
  private detonateCurlingBomb(bomb: CurlingBomb): void {
    const blastR = splashOf(this.fighter(bomb.owner), CURLING_BOMB_BLAST_RADIUS);
    const fx = this.fx(bomb.owner);
    const tones = tonesFor(bomb.isVoid);
    fx.flash(bomb.x, bomb.y, blastR * 0.6, 8, bomb.isVoid);
    fx.shatter(bomb.x, bomb.y, blastR * 0.8, { shards: 20, vapor: 4, duration: 560, isVoid: bomb.isVoid });
    fx.ring(bomb.x, bomb.y, 10, blastR * 1.15, tones.lit, 420, 5, 8);
    fx.rime(bomb.x, bomb.y, blastR * 0.7, 1, bomb.isVoid);
    fx.vapor(bomb.x, bomb.y, 8, blastR * 0.5, 4, bomb.isVoid);
    this.arena.scene.cameras.main.shake(220, 0.007);
    for (const t of this.targetsOf(bomb.owner)) {
      if (!this.alive(t)) continue;
      if (Phaser.Math.Distance.Between(bomb.x, bomb.y, t.x, t.y) > blastR) continue;
      t.takeDamage(Math.round(CURLING_BOMB_DAMAGE * this.dmgMult(bomb.owner)));
      this.arena.spawnHitFlash(t.x, t.y, this.col(bomb.owner)(ICE.sky));
      this.catchInBlast(t);
    }
  }

  /**
   * What the blast leaves on a fighter: every stack they already carry gets two more seconds,
   * every stack they are given from now on lasts ten instead of eight, and two fresh stacks land.
   */
  private catchInBlast(t: Fighter): void {
    this.slowThaw.add(t);
    t.frostStackTimers = t.frostStackTimers.map((ts) => ts + CURLING_BOMB_THAW_BONUS_MS);
    for (let i = 0; i < CURLING_BOMB_STACKS; i++) this.addFrostStackTo(t);
  }

  private spawnRinkConeTiles(ox: number, oy: number, angle: number, owner: Owner): void {
    const { scene } = this.arena;
    const half = Math.PI / 8;
    const steps = [0.15, 0.3, 0.45, 0.6, 0.72, 0.84, 0.92, 1.0];
    const offsets = [-0.6, -0.25, 0.25, 0.6];
    for (const t of steps) {
      const r = t * 1200;
      for (const ao of offsets) {
        const a = angle + ao * half;
        this.icyTrails.push({
          gfx: scene.add.graphics().setDepth(2),
          expiresAt: scene.time.now + 8000,
          // Staggered by distance so the rink visibly freezes outward from the caster.
          spawnAt: scene.time.now + t * 220,
          seed: Math.random() * 100,
          x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r, radius: splashOf(this.fighter(owner), 28), frostTickAccum: 0, owner, isVoid: false, rink: true,
        });
      }
    }
  }

  // ── Bot reads (side-effect-free; NpcAiStateBuilder publishes them) ─────

  /**
   * Bot synergy — cash in what the kit built. True when a Frost Blast now pays more than it ever
   * will: the player is the bot's fresh sculpture (×3 for the first second — wait a beat so a
   * stack or two has formed), or carries enough brittle health that shattering it is a real hit,
   * or is deeply frozen with stacks to spend.
   */
  npcBlastNow(): boolean {
    const p = this.arena.player;
    if (!this.alive(p)) return false;
    const sc = this.sculptures.find((s) => s.f === p && s.owner === 'npc');
    if (sc && this.now() - sc.at >= 700) return true;
    if (p.brittleChunks.length > 0 && p.brittleHp >= 18) return true;
    return false;
  }

  /**
   * Bot synergy — the kick-off pays with stacks on them: where to walk while the bot's piton is
   * in the player and they carry 3+ frost (or the piton is about to fall out). Null otherwise.
   */
  npcKickPoint(): { x: number; y: number } | null {
    const p = this.arena.player;
    const pit = this.pitons.find((q) => q.owner === 'npc' && q.state === 'body' && q.host === p);
    if (!pit || !this.alive(p) || this.sides.npc.mount) return null;
    if (p.frostStacks >= 3 || pit.expiresAt - this.now() < 1500) return { x: p.x, y: p.y };
    return null;
  }

  /**
   * Bot synergy — a wall piton is a sniper's perch. Where to walk to climb its own wall piton:
   * the player is far enough that a 6-second hang with the rifle (and its rime) out-trades them.
   */
  npcMountPoint(): { x: number; y: number } | null {
    if (this.sides.npc.mount) return null;
    const p = this.pitons.find((q) => q.owner === 'npc' && (q.state === 'wall' || q.state === 'bomb'));
    if (!p || !this.npcWantsMount(p)) return null;
    return { x: p.x, y: p.y };
  }

  private npcWantsMount(p: Piton): boolean {
    const { npc, player } = this.arena;
    if (!this.alive(player)) return false;
    // A bomb is worth riding whenever it points at them; a wall only when they are out of reach.
    if (p.state === 'bomb') return true;
    return Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) > 240
      && Phaser.Math.Distance.Between(npc.x, npc.y, p.x, p.y) < 260;
  }

  private npcShouldDrop(m: Mount): boolean {
    const { npc, player } = this.arena;
    if (m.piton.state === 'bomb') return m.piton.bomb?.detonateAt !== null && (m.piton.bomb!.detonateAt! - this.now()) < 200;
    return Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) < 130;
  }

  /**
   * Where the bot's piton should go: into the player when they are in reach (impale → kick);
   * when it is hurt and they are not, into the wall behind it, for a perch to snipe from (the
   * hang's dodge and levitation are its defence). Null — hold it — otherwise.
   */
  npcPitonAim(): { x: number; y: number } | null {
    const { npc, player } = this.arena;
    if (!this.alive(player)) return null;
    const d = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    // Summit: the perch is the whole plan, hurt or not; one good wall piton is enough.
    const summit = this.arena.hasFocus('npc', 'ice-summit');
    if (summit && this.pitons.some((q) => q.owner === 'npc' && q.state === 'wall' && this.npcWantsMount(q))) return null;
    if (d <= (summit ? 240 : 420)) return { x: player.x, y: player.y };
    if (!summit && npc.hp / Math.max(1, npc.maxHp) >= 0.6) return null;
    const a = Math.atan2(npc.y - player.y, npc.x - player.x);
    return { x: npc.x + Math.cos(a) * 600, y: npc.y + Math.sin(a) * 600 };
  }

  // ── Online ────────────────────────────────────────────────────────────

  /**
   * The ice player on the other machine did something only their sim decides: cracked our
   * health, missed (the cracks heal), climbed onto a piton or dropped off one.
   */
  replayNet(id: string): void {
    if (!id.startsWith(NET)) return;
    const parts = id.slice(NET.length).split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const { player, npc } = this.arena;
    const b = this.arena.scene.physics.world.bounds;
    switch (parts[0]) {
      case 'crack':
        this.applyCrack(player, n(1));
        this.sides.npc.crackCombo++;
        this.fx('npc').shards(player.x, player.y, 6, { speed: 90, size: 2.4, life: 380, fall: 18, depth: 8, isVoid: true });
        break;
      case 'miss':
        this.crackMiss('npc', false);
        break;
      case 'mount': {
        // Their arena is ours seen from the far side.
        const x = b.x + b.right - n(1), y = n(2);
        let p = this.pitons
          .filter((q) => q.owner === 'npc' && q.state !== 'flying' && q.state !== 'body')
          .sort((a, c) => Phaser.Math.Distance.Between(a.x, a.y, x, y) - Phaser.Math.Distance.Between(c.x, c.y, x, y))[0];
        if (!p || Phaser.Math.Distance.Between(p.x, p.y, x, y) > 80) {
          // Our replay never drove that piton in; plant one where theirs is.
          p = {
            gfx: this.arena.scene.add.graphics().setDepth(7), owner: 'npc', state: 'wall',
            x, y, vx: 0, vy: 0, angle: Math.atan2(y - npc.y, x - npc.x),
            host: null, bomb: null, stuckAt: this.now(), expiresAt: this.now() + PITON_WALL_MS,
            graceUntil: 0, frostAccum: 0, sheet: null, travel: 0,
          };
          this.pitons.push(p);
        }
        this.dismount('npc', false);
        this.mount('npc', p, this.now(), n(3) === 1);
        break;
      }
      case 'down':
        this.dismount('npc', false);
        break;
    }
  }

  // ── Snow perk: the snowball turret ──────────────────────────────────

  /**
   * Frozen Solid with Snow equipped: instead of a cone that locks people in place, the whole
   * cast is packed into an emplacement standing where you aimed. It arrives empty — the frost
   * it throws is frost you have to shoot into it.
   */
  private buildSnowTurret(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const { scene } = this.arena;
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const wb = scene.physics.world.bounds;
    const x = Phaser.Math.Clamp(tx, wb.x + 34, wb.right - 34);
    const y = Phaser.Math.Clamp(ty, wb.y + 34, wb.bottom - 34);
    const angle = Math.atan2(y - caster.y, x - caster.x);
    (owner === 'player' ? this.playerAvatar : this.npcAvatar)?.play('raise', angle, 800);

    this.snowTurrets.push({
      gfx: scene.add.graphics().setDepth(5),
      x, y, ammo: 0, aim: angle, t: 0,
      nextFireAt: scene.time.now + SNOW_FIRE_INTERVAL_MS,
      expiresAt: scene.time.now + SNOW_TURRET_MS,
      owner,
      ammoLabel: scene.add.text(x + 30, y - 46, `0/${SNOW_AMMO_MAX}`, {
        fontSize: '10px', fontFamily: FONT_DISPLAY,
        color: '#e6f7ff', stroke: '#062338', strokeThickness: 3,
      }).setOrigin(0, 0.5).setDepth(12),
    });

    // It is thrown up out of the floor: a pillar of snow that packs itself down into a turret.
    const fx = this.fx(owner);
    fx.icePillar(x, y, 24, 66);
    fx.bloom(x, y, 42, 11, 4);
    fx.rime(x, y, 40, 1);
    scene.cameras.main.shake(120, 0.004);
    this.arena.showFloatingText(x, y - 62, '⛄ SNOW TURRET!', '#cceeff');
  }

  /** Feeds, aims, fires and finally melts every turret, then flies its rounds. */
  private updateSnowTurrets(time: number, delta: number): void {
    if (this.snowTurrets.length > 0) {
      const dt = delta / 1000;
      for (let i = this.snowTurrets.length - 1; i >= 0; i--) {
        const turret = this.snowTurrets[i];
        const fx = this.fx(turret.owner);

        if (time >= turret.expiresAt) {
          fx.shatter(turret.x, turret.y, 70, { shards: 14, vapor: 3, duration: 460 });
          turret.gfx.destroy();
          turret.ammoLabel?.destroy();
          this.snowTurrets.splice(i, 1);
          continue;
        }

        // Loading: every round its owner shoots into it is one round it can throw back.
        for (const child of this.arena.projectiles.getChildren()) {
          const proj = child as Projectile;
          if (!proj.active || proj.isFromPlayer !== (turret.owner === 'player')) continue;
          if (Phaser.Math.Distance.Between(proj.x, proj.y, turret.x, turret.y) > SNOW_FEED_RADIUS) continue;
          proj.destroy();
          if (turret.ammo >= SNOW_AMMO_MAX) {
            this.arena.showFloatingText(turret.x, turret.y - 58, 'FULL', '#88aacc');
            continue;
          }
          turret.ammo++;
          fx.bloom(turret.x, turret.y - 10, 26, 7, 6);
          this.arena.showFloatingText(turret.x, turret.y - 58, `❄️ +1 (${turret.ammo})`, '#cceeff');
        }

        // Tracking: the barrel swings round rather than snapping, so it can be walked around.
        const mark = this.snowTurretTarget(turret);
        if (mark) {
          const want = Math.atan2(mark.y - turret.y, mark.x - turret.x);
          turret.aim += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - turret.aim), -2.4 * dt, 2.4 * dt);
        }

        turret.t += dt;
        const ready = Phaser.Math.Clamp(1 - (turret.nextFireAt - time) / SNOW_FIRE_INTERVAL_MS, 0, 1);
        if (turret.gfx.active) {
          turret.gfx.clear();
          const left = turret.expiresAt - time;
          IceFx.drawSnowTurret(
            turret.gfx, this.col(turret.owner), FROST_TONES,
            turret.x, turret.y, turret.aim, turret.t, turret.ammo, ready,
            left < 1200 ? Math.max(0.15, left / 1200) : 1,
          );
        }
        {
          const left = turret.expiresAt - time;
          const fade = left < 1200 ? Math.max(0.15, left / 1200) : 1;
          this.paintAmmoRack(turret.x, turret.y - 46, turret.ammo, ready, fade, this.col(turret.owner));
          turret.ammoLabel?.setPosition(turret.x + 30, turret.y - 46).setText(`${turret.ammo}/${SNOW_AMMO_MAX}`).setAlpha(fade);
        }

        if (mark && turret.ammo > 0 && time >= turret.nextFireAt) {
          turret.nextFireAt = time + SNOW_FIRE_INTERVAL_MS;
          turret.ammo--;
          this.fireSnowball(turret, mark);
        } else if (turret.ammo <= 0) {
          // An empty turret never comes off cooldown early — it waits for its next round.
          turret.nextFireAt = Math.max(turret.nextFireAt, time + 400);
        }
      }
    }

    this.updateSnowballs(time, delta);

    // The chill the rounds leave behind, ticked here so it lapses even after the turret melts.
    for (const [f, until] of this.snowSlowUntil) {
      if (!f.active) { this.snowSlowUntil.delete(f); continue; }
      if (time >= until) { f.walkSpeedMult = 1; this.snowSlowUntil.delete(f); }
      else f.walkSpeedMult = Math.min(f.walkSpeedMult, SNOW_SLOW_MULT);
    }
  }

  /** Nearest live target in range for a turret, or null if it has nothing to shoot at. */
  private snowTurretTarget(turret: SnowTurret): Fighter | null {
    const candidates = turret.owner === 'player' ? this.arena.enemies : [this.arena.player];
    let best: Fighter | null = null;
    let bestD = SNOW_TURRET_RANGE;
    for (const t of candidates) {
      if (!t.active || t.hp <= 0) continue;
      const d = Phaser.Math.Distance.Between(turret.x, turret.y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private fireSnowball(turret: SnowTurret, mark: Fighter): void {
    const { scene } = this.arena;
    const angle = Math.atan2(mark.y - turret.y, mark.x - turret.x);
    turret.aim = angle;
    const mx = turret.x + Math.cos(angle) * 34;
    const my = turret.y - 16 + Math.sin(angle) * 34;
    this.snowballs.push({
      gfx: scene.add.graphics().setDepth(8),
      x: mx, y: my,
      vx: Math.cos(angle) * SNOW_BALL_SPEED,
      vy: Math.sin(angle) * SNOW_BALL_SPEED,
      t: 0,
      expiresAt: scene.time.now + 2500,
      owner: turret.owner,
    });
    const fx = this.fx(turret.owner);
    fx.muzzleFrost(mx, my, angle, 0.9, 7);
    fx.vapor(turret.x, turret.y - 12, 3, 18, 6);
  }

  private updateSnowballs(time: number, delta: number): void {
    if (this.snowballs.length === 0) return;
    const dt = delta / 1000;
    const wb = this.arena.scene.physics.world.bounds;

    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const ball = this.snowballs[i];
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.t += dt;
      if (ball.gfx.active) {
        ball.gfx.clear();
        IceFx.drawSnowball(ball.gfx, this.col(ball.owner), FROST_TONES, ball.x, ball.y, Math.atan2(ball.vy, ball.vx), ball.t);
      }

      const targets: Fighter[] = ball.owner === 'player' ? this.arena.enemies : [this.arena.player];
      let struck: Fighter | null = null;
      for (const t of targets) {
        if (!t.active || t.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(ball.x, ball.y, t.x, t.y) <= SNOW_BALL_HIT_RADIUS) { struck = t; break; }
      }

      if (struck) {
        struck.takeDamage(SNOW_BALL_DAMAGE);
        if (ball.owner === 'player') { this.addFrostStackTo(struck); this.recordBigHit(SNOW_BALL_DAMAGE); }
        else this.addFrostStackTo(this.arena.player);
        this.snowSlowUntil.set(struck, Math.max(this.snowSlowUntil.get(struck) ?? 0, time + SNOW_SLOW_MS));
        this.arena.spawnHitFlash(struck.x, struck.y, this.col(ball.owner)(ICE.pale));
        this.fx(ball.owner).shatter(struck.x, struck.y, 40, { shards: 8, vapor: 2, rime: false, duration: 300 });
        this.arena.showFloatingText(struck.x, struck.y - 30, '⛄ SNOWBALL! -50%', '#cceeff');
      }

      const outside = ball.x < wb.x || ball.x > wb.right || ball.y < wb.y || ball.y > wb.bottom;
      if (struck || outside || time >= ball.expiresAt) {
        if (!struck) this.fx(ball.owner).vapor(ball.x, ball.y, 3, 14, 6);
        ball.gfx.destroy();
        this.snowballs.splice(i, 1);
      }
    }
  }

  /**
   * Create/update/destroy one stack-count label and paint its badge: a frosted pill with a
   * glyph chip on the left — a snowflake for frost, an ice cube for permafrost, a void
   * crystal for permavoid, a dark-hearted void flake for void frost — and the count beside it.
   * Returns the (possibly new, possibly null) label for the caller to store back.
   */
  private stackLabel(
    cur: Phaser.GameObjects.Text | null, n: number, x: number, y: number, kind: StackKind, alpha: number,
  ): Phaser.GameObjects.Text | null {
    if (n <= 0) { cur?.destroy(); return null; }
    const isVoid = kind === 'permavoid' || kind === 'voidfrost';
    const txt = `×${n}`;
    if (!cur || !cur.active) {
      cur = this.arena.scene.add.text(x, y, txt, {
        fontSize: '11px', fontFamily: FONT_DISPLAY,
        color: isVoid ? '#f0d8ff' : '#e6f7ff', stroke: isVoid ? '#220044' : '#062338', strokeThickness: 3,
      }).setDepth(10);
    }
    cur.setOrigin(0, 0.5).setText(txt);
    const w = 20 + cur.width;
    const x0 = x - w / 2;
    cur.setPosition(x0 + 17, y).setAlpha(alpha);
    const g = this.hudG;
    if (!g || alpha <= 0.05) return cur;
    const c = this.pcol;
    const shell = isVoid ? ICE.voidDeep : ICE.abyss;
    const body = isVoid ? ICE.voidCore : ICE.deep;
    const rim = isVoid ? ICE.voidPale : ICE.frost;
    const glyph = isVoid ? ICE.voidPale : ICE.mist;
    const h = 15;
    g.fillStyle(0x000000, 0.3 * alpha);
    g.fillRoundedRect(x0 + 1, y - h / 2 + 2, w, h, h / 2);
    g.fillStyle(c(shell), 0.88 * alpha);
    g.fillRoundedRect(x0, y - h / 2, w, h, h / 2);
    g.fillStyle(c(body), 0.9 * alpha);
    g.fillRoundedRect(x0 + 1, y - h / 2 + 1, w - 2, h / 2, { tl: h / 2 - 1, tr: h / 2 - 1, bl: 0, br: 0 });
    g.lineStyle(1, c(rim), 0.8 * alpha);
    g.strokeRoundedRect(x0, y - h / 2, w, h, h / 2);
    // Rime frost crusting the bottom edge.
    g.fillStyle(c(isVoid ? ICE.voidBody : ICE.pale), 0.5 * alpha);
    for (let k = 0; k < 4; k++) g.fillTriangle(x0 + 8 + k * 6, y + h / 2 - 0.5, x0 + 11 + k * 6, y + h / 2 - 0.5, x0 + 9.5 + k * 6, y + h / 2 - 3);
    // Glyph chip.
    const ix = x0 + 8, iy = y;
    g.fillStyle(c(isVoid ? ICE.voidBody : ICE.steel), alpha);
    g.fillCircle(ix, iy, 6.2);
    const spin = this.hudT * 0.6;
    if (kind === 'frost' || kind === 'voidfrost') {
      g.lineStyle(1.2, c(glyph), alpha);
      for (let k = 0; k < 6; k++) {
        const a = spin + (k / 6) * Math.PI * 2;
        const ex = ix + Math.cos(a) * 4.6, ey = iy + Math.sin(a) * 4.6;
        g.lineBetween(ix, iy, ex, ey);
        const mx = ix + Math.cos(a) * 2.8, my = iy + Math.sin(a) * 2.8;
        g.lineBetween(mx, my, mx + Math.cos(a + 0.8) * 1.4, my + Math.sin(a + 0.8) * 1.4);
        g.lineBetween(mx, my, mx + Math.cos(a - 0.8) * 1.4, my + Math.sin(a - 0.8) * 1.4);
      }
      if (kind === 'voidfrost') { g.fillStyle(c(ICE.voidDeep), alpha); g.fillCircle(ix, iy, 1.8); }
    } else if (kind === 'permafrost') {
      // Isometric ice cube.
      g.fillStyle(c(ICE.pale), alpha);
      g.fillTriangle(ix, iy - 4.5, ix + 4, iy - 2.2, ix, iy);
      g.fillTriangle(ix, iy - 4.5, ix - 4, iy - 2.2, ix, iy);
      g.fillStyle(c(ICE.sky), alpha);
      g.fillTriangle(ix - 4, iy - 2.2, ix, iy, ix - 4, iy + 2.4);
      g.fillTriangle(ix, iy, ix, iy + 4.6, ix - 4, iy + 2.4);
      g.fillStyle(c(ICE.ice), alpha);
      g.fillTriangle(ix + 4, iy - 2.2, ix, iy, ix + 4, iy + 2.4);
      g.fillTriangle(ix, iy, ix, iy + 4.6, ix + 4, iy + 2.4);
    } else {
      // Void crystal: a tall faceted diamond with a glowing heart.
      g.fillStyle(c(ICE.voidGlow), alpha);
      g.fillTriangle(ix, iy - 5, ix + 3, iy, ix, iy + 5);
      g.fillStyle(c(ICE.voidPale), alpha);
      g.fillTriangle(ix, iy - 5, ix - 3, iy, ix, iy + 5);
      g.fillStyle(0xffffff, alpha * (0.5 + 0.5 * Math.sin(this.hudT * 4)));
      g.fillCircle(ix, iy, 1);
    }
    return cur;
  }

  /**
   * Snow turret ammo: a little ice tray hung over the turret with five sockets, each holding a
   * packed snowball while loaded, and a frost line along the tray filling as the next throw
   * readies.
   */
  private paintAmmoRack(x: number, y: number, ammo: number, ready: number, alpha: number, c: IceColorFn): void {
    const g = this.hudG;
    if (!g) return;
    const n = SNOW_AMMO_MAX, step = 9, w = n * step + 6, h = 13;
    const x0 = x - w / 2, y0 = y - h / 2;
    g.fillStyle(0x000000, 0.3 * alpha);
    g.fillRoundedRect(x0 + 1, y0 + 2, w, h, 5);
    g.fillStyle(c(ICE.abyss), 0.88 * alpha);
    g.fillRoundedRect(x0, y0, w, h, 5);
    g.lineStyle(1, c(ICE.frost), 0.75 * alpha);
    g.strokeRoundedRect(x0, y0, w, h, 5);
    for (let i = 0; i < n; i++) {
      const sx = x0 + 3 + step / 2 + i * step, sy = y - 0.5;
      // Socket.
      g.fillStyle(c(ICE.deep), alpha);
      g.fillCircle(sx, sy, 3.6);
      if (i < ammo) {
        const bob = i === ammo - 1 ? Math.sin(this.hudT * 6) * 0.5 : 0;
        g.fillStyle(c(ICE.pale), alpha);
        g.fillCircle(sx, sy + bob, 3.4);
        g.fillStyle(c(ICE.sky), alpha * 0.8);
        g.fillCircle(sx + 0.8, sy + 0.9 + bob, 2.2);
        g.fillStyle(c(ICE.white), alpha);
        g.fillCircle(sx - 1, sy - 1 + bob, 1.3);
      }
    }
    // Reload frost line under the sockets.
    g.fillStyle(c(ICE.teal), alpha);
    g.fillRect(x0 + 4, y0 + h - 2.6, w - 8, 1.6);
    g.fillStyle(c(ammo > 0 ? ICE.white : ICE.sky), alpha);
    g.fillRect(x0 + 4, y0 + h - 2.6, (w - 8) * ready, 1.6);
  }
}
