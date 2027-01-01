import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { CastContext } from '../Ability';
import { Projectile } from '../../combat/Projectile';
import type { CustomStatus } from './StatusHudKit';
import { lightAim } from '../light';
import { LightRail, LightStunts, RAIL_LIFE_MS, distToSegment } from './LightStunts';
import {
  ArmGesture, LIGHT, LightAura, LightAvatar, LightColorFn, LightFx, mixColor,
} from './LightVisuals';

// ── LightArenaApi ─────────────────────────────────────────────────────────

type Owner = 'player' | 'npc';
const BOTH: readonly Owner[] = ['player', 'npc'];

export interface LightArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly enemies: Fighter[];
  readonly scene: Phaser.Scene;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly eKey: Phaser.Input.Keyboard.Key;
  readonly fKey: Phaser.Input.Keyboard.Key;
  readonly rKey: Phaser.Input.Keyboard.Key;
  readonly qKey: Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  readonly masteryKey: Phaser.Input.Keyboard.Key;
  readonly npcCastId: string | null;
  readonly width: number;
  readonly height: number;
  readonly hpBarY: number;
  readonly hpBarW: number;
  readonly hpBarH: number;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  buildPlayerContext(x: number, y: number): CastContext;
  getNearestEnemy(x: number, y: number): Fighter;
  hasUpgrade(slot: string): boolean;
  /** The opponent's equipped upgrade slots — an online player's loadout or a Hard+ bot's. */
  hasNpcUpgrade(slot: string): boolean;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  /** `(owner, base) => displayed` — the owner's skin, or the identity. */
  lightColor(owner: 'player' | 'npc', base: number): number;
  /** True only when the player is light AND Light Mastery is switched on. */
  get masteryActive(): boolean;
  /** True only when the online opponent is light AND has Light Mastery on. */
  get npcMasteryActive(): boolean;
  masteryBindFor(slot: string): string | null;
  recordMasteryStat(key: string, amount: number): void;
  broadcastMasteryCast(enhId: string): void;
  /** Online the npc is a replica: its jumps, landings, tricks and rails arrive over the wire. */
  readonly isOnline: boolean;
  setStatusIndicator(id: string, status: CustomStatus | null): void;
}

// ── Tuning ──────────────────────────────────────────────────────────────

const CAR_MAX_SPEED = 620;
const CAR_MIN_COAST = 160;
const CAR_ACCEL_RATE = 175; // px/s^2 gained while roughly aimed straight (quartered from the original 700)
const CAR_TURN_BRAKE_RATE = 3600; // px/s^2 lost while cutting a hard turn (quadrupled from the original 900)
const CAR_BASE_TURN_RATE = Math.PI * 2.6; // rad/s turn cap while slow
const CAR_FAST_TURN_RATE = Math.PI * 1.1; // rad/s turn cap at max speed (drift, but still responsive)
const STRAIGHT_THRESHOLD = 0.4; // rad (~23°) — below this counts as a straightaway

const BLINK_MAX_CHARGES = 2;
const BLINK_RECHARGE_MS = 5000;

// Flicker perk: one more charge, a faster refill, and a burning afterimage left behind.
const FLICKER_MAX_CHARGES = 3;
const FLICKER_RECHARGE_MS = 3000;
const FLICKER_FLARE_DELAY_MS = 400;
const FLICKER_FLARE_RADIUS = 62;
const FLICKER_FLARE_DAMAGE = 12;
const BLINK_BOOST_MS = 600;

/** Blink holds you where you are for this long, so there is time to turn the mouse round. */
const BLINK_HOLD_MS = 1000;

// ── Click: sun blast + phase ────────────────────────────────────────────
const BLAST_DAMAGE = 6;
const BLAST_SPEED = 680;
/** Held past this, the press becomes the lance; the blast has already gone. */
const LANCE_HOLD_MS = 120;
const PHASE_MAX = 3;
const PHASE_MS = 15000;
/** Chance, per stack, that a phased foe's shot comes out phased. */
const PHASE_SHOT_CHANCE = 0.2;
/** A phased shot passes through a Light moving at least this fast. */
const PHASE_SHOT_SPEED = CAR_MAX_SPEED / 2;
/** Share of your speed a lance hit costs, and what each phase stack takes off that. */
const RAM_SPEED_LOSS = 0.4;
const RAM_LOSS_PER_PHASE = 0.1;

// ── R: ramps, air time and the landing blast ────────────────────────────
const MAX_RAMPS = 5;
const RAMP_TRIGGER_RADIUS = 46;
const RAMP_OFFSET = 74;
/** How close a photon has to pass to split on a ramp. */
const RAMP_SPLIT_RADIUS = 34;
const RAMP_BOOST_MS = 1500;
const RAMP_LANCE_SPEED = 520;
const RAMP_LANCE_SPREAD_DEG = 22;
const AIR_MS = 900;
/** Extra hang time at the stock top speed. */
const AIR_BONUS_MS = 500;
const AIR_ACCEL_MULT = 2.4;
const AIR_HEIGHT = 48;
const LAND_DAMAGE = 15;
const LAND_BONUS_DAMAGE = 45;       // at the stock top speed; Redline can carry it to 1.5×
const LAND_RADIUS = 80;
const LAND_BONUS_RADIUS = 45;
const LAND_RATIO_CAP = 1.5;

// ── R+ Solar Bombs ──────────────────────────────────────────────────────
const BOMB_EVERY_MS = 500;
const BOMB_FIRST_MS = 200;

// ── F: tricks ───────────────────────────────────────────────────────────
const TRICK_RADIUS = 70;
const TRICK_BOOST_MS = 1200;
const TRICK_SPEED = 80;

// ── F+ Perfect Landing ──────────────────────────────────────────────────
/** The second trick counts this long before touchdown, and a hair after it. */
const PERFECT_BEFORE_MS = 240;
const PERFECT_AFTER_MS = 140;
const PERFECT_SPEED = 200;
const PERFECT_DAMAGE_MULT = 1.8;
const PERFECT_RADIUS_MULT = 1.5;
/** How often a bot sticks it. */
const PERFECT_BOT_CHANCE = 0.55;

// ── Q: Supernova ────────────────────────────────────────────────────────
/** Time bought by speed: a car at the stock top speed gets six seconds of it. */
const NOVA_MS_AT_TOP_SPEED = 6000;
/** Redline banks past the stock top end; this is the longest a run will ever be. */
const NOVA_MAX_MS = 9000;
/** Below this there is nothing to convert, and the press is refused rather than wasted. */
const NOVA_MIN_SPEED = 40;
/** Subterfuge's Dark Treachery puts it on a body that was never driving. */
const NOVA_FOREIGN_MS = 3000;
const NOVA_SPEED = 1500;
const NOVA_HIT_RADIUS = 44;
const NOVA_DAMAGE = 6;
/** One pass is one strike: a body can't be struck again by the same star inside this. */
const NOVA_REHIT_MS = 200;
/** Neither axis ever gets less than this share of the speed, or it would shuttle down one line. */
const NOVA_MIN_AXIS = 0.42;
/** A bot only spends its speed once it has this much of its top speed banked. */
const NOVA_BOT_MIN_RATIO = 0.6;

// ── Q+ Light Rail ───────────────────────────────────────────────────────
const RAIL_EVERY_DASHES = 3;
/** Speed gained per second on your own rail — on top of the car's own, turning or not. */
const RAIL_ACCEL = 240;
/** Time on a rail before it takes you. Drains at the same rate off it. */
const RAIL_ENGAGE_MS = 1400;
const RAIL_RIDE_SPEED = 1500;
const RAIL_SLAM_DAMAGE = 40;
const RAIL_SLAM_RADIUS = 110;

const BOOST_TARGET_SPEED = CAR_MAX_SPEED / 3; // Prism Ramp / Light Trick boosts now only push you to 1/3 top speed

const LANCE_COLOR_SLOW = LIGHT.pale;
const LANCE_COLOR_FAST = LIGHT.red;

const LANCE_HIT_RADIUS = 30;
const LANCE_BASE_DAMAGE = 6;
const LANCE_MAX_BONUS_DAMAGE = 100; // scales with accel ratio^2, so a max-speed lance hits for 106 vs. ~6 at a crawl
const LANCE_HIT_COOLDOWN_MS = 250;

// ── Click+ Redline ──────────────────────────────────────────────────────
const CLICK_PLUS_MAX_SPEED_MULT = 2;
const CLICK_PLUS_DANGER_RATIO = 0.75;
const CLICK_PLUS_WALL_DAMAGE = 50;

// ── E+ Steam Charge ─────────────────────────────────────────────────────
/** Counted from the end of the first second, which every Blink holds. */
const E_PLUS_MAX_HOLD_MS = 1500;
const E_PLUS_BOOST_MIN_MS = 400;
const E_PLUS_BOOST_MAX_MS = 1600;
const E_PLUS_STEAM_INTERVAL_MS = 130;

// ── Aurora (divine perk) ────────────────────────────────────────────────
/** Speed handed over for being hit at all, before the size of the hit is counted. */
const AURORA_BASE_ACCEL = 70;
/** Extra speed per point of damage taken — a big hit is worth far more than a chip. */
const AURORA_ACCEL_PER_DAMAGE = 4;

// ── Mastery: Unstoppable + Killer Kebab ─────────────────────────────────
/** Unstoppable: hard turns bleed off only a fraction of the usual acceleration. */
const UNSTOPPABLE_BRAKE_MULT = 0.35;
const KEBAB_COOLDOWN_MS = 20000;
const KEBAB_WINDOW_MS = 5000;   // how long the lance stays enhanced and can skewer
const KEBAB_CARRY_MS = 12000;   // a rider slides free on its own after this long
const KEBAB_MAX_RIDERS = 3;
const KEBAB_RIDER_SPACING = 30; // gap between riders along the shaft
const KEBAB_FIRST_OFFSET = 46;  // distance from the caster to the first rider
const KEBAB_BASE_DAMAGE = 25;
const KEBAB_MAX_BONUS_DAMAGE = 130; // added at full acceleration (scales with ratio^2)
/** Dead weight: speed lost a second with one rider on, and for each one after. */
const KEBAB_DRAIN = 240;
const KEBAB_DRAIN_EXTRA = 60;
/** Share of a rider's drag each stack of phase on them takes off. */
const KEBAB_LIGHTER_PER_PHASE = 0.3;
const KEBAB_COLOR = LIGHT.amber;

// ── Focuses ─────────────────────────────────────────────────────────────
/** Prismatic: the landing blast throws a fan of lances, and one that flies into a ramp sets it off. */
const PRISMATIC_LANCES = 5;
const PRISMATIC_CHAIN_DAMAGE = 12;
const PRISMATIC_LANCE_BONUS = 60;
/** Pulsar: a second star goes the other way, and both move faster. */
const PULSAR_SPEED_MULT = 1.25;
/** Afterimage: more blinks, each leaving a burst where it started. */
const AFTERIMAGE_CHARGES = 4;
const AFTERIMAGE_RECHARGE_MS = 3000;
const AFTERIMAGE_DAMAGE = 18;
const AFTERIMAGE_NOVA_MS = 4000;
const AFTERIMAGE_RAMPS = 3;

/** Every ability drives an arm gesture, on the NPC rig as well as the player's. */
const CAST_GESTURES: Record<string, ArmGesture> = {
  'light-lance': 'punch',
  blink: 'dash',
  'prism-ramp': 'slam',
  'light-trick': 'clap',
};

// Every world object below is plain data painted into the kit's own Graphics layers — nothing
// here owns a sprite, so a ramp can refract instead of sitting there.

interface KebabRider {
  fighter: Fighter;
  until: number;
}

interface LightRamp {
  x: number;
  y: number;
  angle: number;
  owner: 'player' | 'npc';
  /** Its owner is standing in it. */
  overlapping: boolean;
}

/** Prismatic: a landing's lance in flight, and every ramp its chain has already set off. */
interface PrismLance { proj: Projectile; owner: Owner; spent: Set<LightRamp> }

/** Click: a sun blast in flight and where it has been. */
interface SunBlast { proj: Projectile; owner: Owner; trail: { x: number; y: number }[] }

/** One star of a Supernova: the caster's own body, or Pulsar's twin. */
interface NovaStar {
  x: number; y: number;
  dx: number; dy: number;
  trail: { x: number; y: number }[];
  hits: Map<Fighter, number>;
}

/** A live Supernova. Owner-agnostic: the NPC's (bot or online replica) runs here too. */
interface LightNova {
  owner: Owner;
  startedAt: number;
  /** The banked speed, spent: it is over at this timestamp whatever happens. */
  endsAt: number;
  star: NovaStar;
  twin: NovaStar | null;
  dashes: number;
  /** Where the current dash left the wall. */
  fromX: number;
  fromY: number;
}

/** Everything a side is in the middle of: held by Blink, in the air, or locked to a rail. */
interface Stunt {
  /** Blink (or a rail's end) is holding the body still. `key` = E+ is waiting on the key. */
  hold: { from: number; until: number; key: boolean } | null;
  /** In the air off a ramp, or null on the ground. */
  air: { from: number; until: number; height: number; nextBombAt: number; tricks: number; fluffed: boolean; perfect: boolean; botPerfect: boolean } | null;
  /** Touched down at this time having done a trick, so a hair-late second one still counts. */
  graceUntil: number;
  /** We raised this fighter's hover flags, so we take them down again. */
  hovering: boolean;
  railMs: number;
  ride: { toX: number; toY: number; until: number } | null;
  /** Last position and measured speed: a replica's speed is only visible in how it moves. */
  lastX: number;
  lastY: number;
}
const newStunt = (): Stunt => ({
  hold: null, air: null, graceUntil: 0, hovering: false, railMs: 0, ride: null, lastX: NaN, lastY: NaN,
});

/** What the lance looks like this frame, or null when it isn't out. */
interface LanceView {
  x: number;
  y: number;
  angle: number;
  ratio: number;
  enhanced: boolean;
}

// ── LightKit ──────────────────────────────────────────────────────────────

export class LightKit {
  // ── Visuals ────────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a skin recolours one side. */
  private readonly pcol: LightColorFn;
  private readonly ncol: LightColorFn;
  private readonly pfx: LightFx;
  private readonly nfx: LightFx;
  /** The racer rig (lamp hands, eyes, prism crest) for each light fighter. */
  private playerAvatar: LightAvatar | null = null;
  private npcAvatar: LightAvatar | null = null;
  /** Stance tells, per side where both can run one. */
  private boostAura: LightAura | null = null;
  private redlineAura: LightAura | null = null;
  private chargeAura: LightAura | null = null;
  private kebabAura: LightAura | null = null;
  private npcKebabAura: LightAura | null = null;
  /**
   * Two layers, because these objects are not all in the same place. Ramps and Solar Dynamo
   * rails lie on the floor and must pass *under* the fighters; lances, photons and the kebab
   * shaft are held out in front of them and must pass over.
   */
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** Shared animation clock for every per-frame painter in this kit. */
  private vizT = 0;
  /** Last cursor position, cached in handleInput — `update` faces the heading instead. */
  private lastAimX = 0;
  private lastAimY = 0;
  /** This frame's lance pose per side, filled in by update() and painted at the end of it. */
  private lanceView: LanceView | null = null;
  private npcLanceView: LanceView | null = null;

  // ── Player car state ───────────────────────────────────────────────────
  private lanceHeld = false;
  private carAngle = 0;
  private carSpeed = 0;
  private carBoostUntil = 0;

  private blinkCharges = BLINK_MAX_CHARGES;
  private blinkRechargeQueue: number[] = [];
  /** Flicker perk: afterimages waiting to flare where a blink left from. */
  private flickerGhosts: Array<{ x: number; y: number; angle: number; owner: 'player' | 'npc'; bornAt: number; flareAt: number }> = [];

  private ramps: LightRamp[] = [];
  private prismLances: PrismLance[] = [];
  private lanceHitCooldowns: Map<Fighter, number> = new Map();

  /** Q — Supernova, per side. Null when no beam is open. */
  private playerNova: LightNova | null = null;
  private npcNova: LightNova | null = null;
  private stunts: Record<Owner, Stunt> = { player: newStunt(), npc: newStunt() };
  /** Photons, solar bombs and light rails. */
  private readonly loose: LightStunts;
  private blasts: SunBlast[] = [];
  /** Shots already rolled for phase. */
  private seenShots = new WeakSet<Projectile>();
  private clickAt = -1;
  private netSeq = 0;
  /** The star layer: over the floor, under the fighters' held-out layer. */
  private novaGfx: Phaser.GameObjects.Graphics | null = null;

  /** The lance tachometer under the HP bar — one Graphics repainted every frame it is shown. */
  private accelGfx: Phaser.GameObjects.Graphics | null = null;

  // ── Click+ Redline ───────────────────────────────────────────────────────
  private dangerVignette: Phaser.GameObjects.Graphics | null = null;

  private nextSteamAt = 0;

  // ── Aurora (perk) ────────────────────────────────────────────────────────
  /** Last seen player HP, so a drop can be read as "you were hit" without a damage hook. */
  private auroraLastHp = -1;
  /** 0–1 flare on the curtain, spiked by a hit and bled off over the following second. */
  private auroraSurge = 0;

  // ── Mastery: Killer Kebab ────────────────────────────────────────────────
  private kebabLastCastAt = -KEBAB_COOLDOWN_MS;
  private kebabWindowUntil = 0;
  private kebabRiders: KebabRider[] = [];
  private npcKebabWindowUntil = 0;
  private npcKebabRiders: KebabRider[] = [];

  // ── NPC mirror state ────────────────────────────────────────────────────
  private npcCarAngle = 0;
  private npcCarSpeed = 0;
  private npcCarBoostUntil = 0;
  private npcRamps: LightRamp[] = [];
  private npcLanceHitCooldowns: Map<Fighter, number> = new Map();

  constructor(private arena: LightArenaApi) {
    // Built here, not as field initialisers, so they see the injected arena.
    this.pcol = (base) => arena.lightColor('player', base);
    this.ncol = (base) => arena.lightColor('npc', base);
    this.pfx = new LightFx(arena.scene, this.pcol);
    this.nfx = new LightFx(arena.scene, this.ncol);
    this.blinkCharges = this.blinkMaxCharges();
    this.loose = new LightStunts({
      fighter: (o) => this.body(o),
      targets: (o) => this.targets(o),
      fx: (o) => this.fx(o),
      tint: (o) => this.col(o),
      give: (o, speed) => this.addSpeed(o, speed),
      onRamp: (o, x, y) => (o === 'player' ? this.ramps : this.npcRamps)
        .some((r) => Phaser.Math.Distance.Between(r.x, r.y, x, y) <= RAMP_SPLIT_RADIUS),
    });
  }

  // ── Either side ────────────────────────────────────────────────────────

  private body(owner: Owner): Fighter { return owner === 'player' ? this.arena.player : this.arena.npc; }
  private targets(owner: Owner): Fighter[] { return owner === 'player' ? this.arena.enemies : [this.arena.player]; }
  /** The other player's half of an online match: it only shows what their machine decided. */
  private isReplica(owner: Owner): boolean { return owner === 'npc' && this.arena.isOnline; }
  private speedOf(owner: Owner): number { return owner === 'player' ? this.carSpeed : this.npcCarSpeed; }
  private setSpeed(owner: Owner, v: number): void { if (owner === 'player') this.carSpeed = v; else this.npcCarSpeed = v; }
  private angleOf(owner: Owner): number { return owner === 'player' ? this.carAngle : this.npcCarAngle; }
  private setAngle(owner: Owner, a: number): void { if (owner === 'player') this.carAngle = a; else this.npcCarAngle = a; }
  private boost(owner: Owner, until: number): void {
    if (owner === 'player') this.carBoostUntil = Math.max(this.carBoostUntil, until);
    else this.npcCarBoostUntil = Math.max(this.npcCarBoostUntil, until);
  }
  /** Click+ Redline doubles the top end of the player's meter. */
  private maxSpeed(owner: Owner): number {
    return owner === 'player' && this.arena.hasUpgrade('click') ? CAR_MAX_SPEED * CLICK_PLUS_MAX_SPEED_MULT : CAR_MAX_SPEED;
  }
  private addSpeed(owner: Owner, v: number): void {
    if (this.isReplica(owner)) return;
    this.setSpeed(owner, Math.min(this.maxSpeed(owner), this.speedOf(owner) + v));
  }
  /** How fast that side is really moving, whatever is moving it. */
  private movingAt(owner: Owner): number {
    if (this.isReplica(owner)) return this.npcCarSpeed;
    const v = (this.body(owner).body as Phaser.Physics.Arcade.Body | null)?.velocity;
    return v ? Math.hypot(v.x, v.y) : 0;
  }
  /** Tell the peer. Ids are deduped by text over there, so each one carries a counter. */
  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.arena.isOnline) this.arena.broadcastMasteryCast(`${id}:${this.netSeq++}`);
  }

  private focus(owner: 'player' | 'npc', name: 'prismatic' | 'pulsar' | 'afterimage'): boolean {
    return this.arena.hasFocus(owner, `light-${name}`);
  }
  private maxRamps(owner: 'player' | 'npc'): number { return this.focus(owner, 'afterimage') ? AFTERIMAGE_RAMPS : MAX_RAMPS; }

  // ── Visual helpers ─────────────────────────────────────────────────────

  /** Effect painter for a side. */
  private fx(owner: 'player' | 'npc'): LightFx { return owner === 'player' ? this.pfx : this.nfx; }
  /** Colour mapper for a side. */
  private col(owner: 'player' | 'npc'): LightColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  /** The rig for a side, if that side is playing Light. */
  private avatar(owner: 'player' | 'npc'): LightAvatar | null {
    return owner === 'player' ? this.playerAvatar : this.npcAvatar;
  }

  /** The floor layer, under the fighters. Rebuilt lazily after a reset. */
  private ground(): Phaser.GameObjects.Graphics {
    if (!this.groundGfx || !this.groundGfx.active) {
      this.groundGfx = this.arena.scene.add.graphics().setDepth(4);
    }
    return this.groundGfx;
  }

  /** The held-out-in-front layer, over the fighters. Rebuilt lazily after a reset. */
  private air(): Phaser.GameObjects.Graphics {
    if (!this.airGfx || !this.airGfx.active) {
      this.airGfx = this.arena.scene.add.graphics().setDepth(10);
    }
    return this.airGfx;
  }

  /** Memory's Rebirth: the struck side loses part of what it has built up. Returns a label, or null. */
  rebirthDrain(owner: 'player' | 'npc'): string | null {
    const speed = owner === 'player' ? this.carSpeed : this.npcCarSpeed;
    if (speed <= 1) return null;
    if (owner === 'player') this.carSpeed *= 0.5; else this.npcCarSpeed *= 0.5;
    return '−50% SPEED';
  }

  reset(): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const a of [this.boostAura, this.redlineAura, this.chargeAura, this.kebabAura, this.npcKebabAura]) a?.destroy();
    this.boostAura = null;
    this.redlineAura = null;
    this.chargeAura = null;
    this.kebabAura = null;
    this.npcKebabAura = null;
    if (this.groundGfx) { this.groundGfx.destroy(); this.groundGfx = null; }
    if (this.airGfx) { this.airGfx.destroy(); this.airGfx = null; }
    this.vizT = 0;
    this.lanceView = null;
    this.npcLanceView = null;

    for (const o of BOTH) { this.endAir(o); this.stunts[o] = newStunt(); }
    this.loose.reset();
    this.blasts = [];
    this.seenShots = new WeakSet();
    this.clickAt = -1;

    this.lanceHeld = false;
    this.carAngle = 0;
    this.carSpeed = 0;
    this.carBoostUntil = 0;

    this.blinkCharges = this.blinkMaxCharges();
    this.prismLances = [];
    this.blinkRechargeQueue = [];
    this.flickerGhosts = [];

    this.ramps = [];
    this.lanceHitCooldowns.clear();

    this.playerNova = null;
    this.npcNova = null;
    if (this.novaGfx) { this.novaGfx.destroy(); this.novaGfx = null; }

    this.destroyAccelBar();

    this.destroyDangerVignette();

    this.nextSteamAt = 0;

    this.auroraLastHp = -1;
    this.auroraSurge = 0;

    this.npcCarAngle = 0;
    this.npcCarSpeed = 0;
    this.npcCarBoostUntil = 0;
    this.npcRamps = [];
    this.npcLanceHitCooldowns.clear();

    // Mastery — Unstoppable + Killer Kebab
    this.arena.player.unstoppable = false;
    this.arena.npc.unstoppable = false;
    this.kebabLastCastAt = -KEBAB_COOLDOWN_MS;
    this.kebabWindowUntil = 0;
    this.npcKebabWindowUntil = 0;
    this.clearKebab('player');
    this.clearKebab('npc');
  }

  /** Drop every rider off the lance without dealing release damage. */
  private clearKebab(owner: 'player' | 'npc'): void {
    const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
    for (const r of riders) r.fighter.skeweredUntil = 0;
    if (owner === 'player') this.kebabRiders = [];
    else this.npcKebabRiders = [];
  }

  // ── Per-frame update ─────────────────────────────────────────────────────

  update(time: number, delta: number, isPlayerLight: boolean, isNpcLight: boolean): void {
    const { player, npc, scene } = this.arena;
    const playerBody = player.body as Phaser.Physics.Arcade.Body;
    const npcBody = npc.body as Phaser.Physics.Arcade.Body;
    this.vizT += delta / 1000;
    // Refilled below by whichever sides are actually holding a lance this frame.
    this.lanceView = null;
    this.npcLanceView = null;

    // Mastery — Unstoppable. The flag lives on Fighter so ArenaScene's speed/stun
    // chokepoint (and any kit holding its own stun timer) can honour it generically.
    player.unstoppable = isPlayerLight && this.arena.masteryActive;
    npc.unstoppable = isNpcLight && this.arena.npcMasteryActive;

    if (isPlayerLight) {
      this.updateAurora(delta);

      while (this.blinkRechargeQueue.length > 0 && time >= this.blinkRechargeQueue[0]) {
        this.blinkRechargeQueue.shift();
        this.blinkCharges = Math.min(this.blinkMaxCharges(), this.blinkCharges + 1);
      }

      const st = this.stunts.player;
      if (this.playerNova || st.ride) {
        // Supernova or a rail has the body; both are run below, for either side.
        this.destroyAccelBar();
        this.destroyDangerVignette();
      } else if (st.hold) {
        // Blink: held in place, turning to the cursor, speed frozen (not lost). E+ holds on for steam.
        playerBody.setVelocity(0, 0);
        const ptr = scene.input.activePointer;
        this.carAngle = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
        this.lanceView = this.buildLanceView(player, this.carAngle, this.carSpeed / this.maxSpeed('player'), time < this.kebabWindowUntil);
        this.updateAccelBar(this.lanceView.ratio);
        const heat = this.steamHeat(time);
        if (st.hold.key && heat > 0 && time >= this.nextSteamAt) {
          this.nextSteamAt = time + E_PLUS_STEAM_INTERVAL_MS;
          this.pfx.steam(player.x + Phaser.Math.Between(-6, 6), player.y - 16, heat);
        }
        this.destroyDangerVignette();
        if (time >= st.hold.until && !(st.hold.key && this.arena.eKey.isDown)) this.releaseHold('player', time);
      } else if (this.lanceHeld) {
        const ptr = scene.input.activePointer;
        const desired = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
        const ratio = this.stepCar(playerBody, time, delta, desired, true);
        this.lanceView = this.buildLanceView(player, this.carAngle, ratio, time < this.kebabWindowUntil);
        this.checkLanceContact(time, this.lanceView.x, this.lanceView.y, ratio, this.arena.enemies, this.lanceHitCooldowns, 'player');
        this.updateAccelBar(ratio);

        // Click+ Redline: doubled meter (already folded into `ratio` by stepCar), danger zone above 3/4.
        // Killer Kebab riders take the impact for you — no wall damage while anything is on the lance.
        if (this.arena.hasUpgrade('click') && this.kebabRiders.length === 0) {
          const dangerAlpha = ratio > CLICK_PLUS_DANGER_RATIO
            ? Phaser.Math.Clamp((ratio - CLICK_PLUS_DANGER_RATIO) / (1 - CLICK_PLUS_DANGER_RATIO), 0, 1) * 0.4
            : 0;
          this.updateDangerVignette(dangerAlpha);
          if (dangerAlpha > 0 && (playerBody.blocked.up || playerBody.blocked.down || playerBody.blocked.left || playerBody.blocked.right)) this.wallCrash();
        } else {
          this.destroyDangerVignette();
        }
      } else {
        this.destroyAccelBar();
        this.destroyDangerVignette();
      }
    }

    if (isNpcLight) {
      const st = this.stunts.npc;
      if (this.arena.isOnline) {
        // A replica is placed by its own machine: read its heading and speed off how it moves.
        this.readReplicaMotion(delta);
      } else if (st.hold) {
        npcBody.setVelocity(0, 0);
        this.npcCarAngle = Math.atan2(player.y - npc.y, player.x - npc.x);
        if (time >= st.hold.until) this.releaseHold('npc', time);
      } else if (!this.npcNova && !st.ride) {
        this.stepCar(npcBody, time, delta, this.npcSteer(), false);
      }
      if (!this.npcNova && !st.ride) {
        const ratio = this.npcCarSpeed / CAR_MAX_SPEED;
        this.npcLanceView = this.buildLanceView(npc, this.npcCarAngle, ratio, time < this.npcKebabWindowUntil);
        if (!st.hold) this.checkLanceContact(time, this.npcLanceView.x, this.npcLanceView.y, ratio, [player], this.npcLanceHitCooldowns, 'npc');
      }

      const npcCastId = this.arena.npcCastId;
      // Mirror the player's gestures on the NPC rig, so a light opponent visibly casts.
      const gesture = npcCastId ? CAST_GESTURES[npcCastId] : undefined;
      if (gesture) this.npcAvatar?.play(gesture, this.npcCarAngle);
      // Afterimage: the bot blinks on top of its target too, to leave the burst there.
      const flare = this.focus('npc', 'afterimage') && !this.arena.isOnline && !this.npcNova && Date.now() >= npc.disarmedUntil
        && npc.getCooldownRatio('blink') >= 1 && Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) < FLICKER_FLARE_RADIUS * 0.7;
      if (flare) npc.triggerCooldown('blink');
      if ((npcCastId === 'blink' || flare) && !this.npcNova) this.startHold('npc', time, false);
      if (npcCastId === 'light-lance') {
        // A replica's shot goes where its owner aimed; a bot's is a little wild.
        const a = this.arena.isOnline
          ? Math.atan2(lightAim.y - npc.y, lightAim.x - npc.x)
          : Math.atan2(player.y - npc.y, player.x - npc.x) + (Math.random() - 0.5) * 0.16;
        this.fireBlast('npc', a);
      }
      if (npcCastId === 'prism-ramp') this.placeRamp('npc', npc.x, npc.y, this.npcCarAngle);
      if (npcCastId === 'light-trick' && !this.arena.isOnline) this.trick('npc', time);
      if (npcCastId === 'light-supernova' && !this.npcNova) {
        // A replica's banked speed lives on the other machine: run it long and let the
        // owner's relayed stop end it.
        this.startNova('npc', time, this.arena.isOnline ? NOVA_MAX_MS : this.novaMsFor('npc', this.npcCarSpeed));
      }
    }

    // Supernova runs for either side whether or not Light is the element — Subterfuge's Dark
    // Treachery can hand the beam to anyone.
    this.updateNova(this.playerNova, time, delta);
    this.updateNova(this.npcNova, time, delta);
    this.paintNovas(time);

    // Everything a ramp, a trick or a rail started runs whether or not Light is the live element,
    // so nobody is left hanging in the air when Splice or Mirror hands the keys on.
    if (!isPlayerLight) { this.stunts.player.hold = null; this.stunts.player.ride = null; }
    this.updateRampArray(time, this.ramps, 'player');
    this.updateRampArray(time, this.npcRamps, 'npc');
    this.updatePrismChains();
    for (const o of BOTH) {
      this.updateAir(o, time);
      this.updateRide(o, time, delta, o === 'player' ? isPlayerLight && this.lanceHeld : isNpcLight);
    }
    this.loose.update(time, delta);
    this.updateBlasts();
    this.phaseShots(isPlayerLight, isNpcLight);

    // Mastery — Killer Kebab. Runs after the car step so riders land on this frame's lance.
    this.updateKebab(time, 'player');
    this.updateKebab(time, 'npc');

    this.updateFlickerGhosts(time);
    this.paintWorld(time);
    this.updateAvatars(time, delta, isPlayerLight, isNpcLight);
  }

  /** Where the lance sits and how hot it is running this frame. */
  private buildLanceView(caster: Fighter, angle: number, ratio: number, enhanced: boolean): LanceView {
    const dist = enhanced ? 44 : 34;
    return {
      x: caster.x + Math.cos(angle) * dist,
      y: caster.y + Math.sin(angle) * dist,
      angle, ratio, enhanced,
    };
  }

  /**
   * Every per-frame painter in one pass. The two layers are cleared and redrawn from live state,
   * so a ramp refracts, a rail runs and a photon spins rather than sitting there as a sprite.
   */
  // ── Flicker (perk) ───────────────────────────────────────────────────────

  private blinkMaxCharges(): number {
    if (this.focus('player', 'afterimage')) return AFTERIMAGE_CHARGES;
    return this.arena.hasPerk('player', 'flicker') ? FLICKER_MAX_CHARGES : BLINK_MAX_CHARGES;
  }

  getCharges(abilityId: string, time: number): AbilityCharges | null {
    if (abilityId !== 'blink') return null;
    const max = this.blinkMaxCharges();
    const at = this.blinkRechargeQueue[0];
    return { have: this.blinkCharges, max, next: at === undefined ? 0 : Phaser.Math.Clamp(1 - (at - time) / this.blinkRechargeMs(), 0, 1) };
  }

  private blinkRechargeMs(): number {
    if (this.focus('player', 'afterimage')) return AFTERIMAGE_RECHARGE_MS;
    return this.arena.hasPerk('player', 'flicker') ? FLICKER_RECHARGE_MS : BLINK_RECHARGE_MS;
  }

  /** The light you left behind — it hangs for a beat, then goes off where you were. */
  private leaveFlickerGhost(owner: 'player' | 'npc', x: number, y: number, angle: number, time: number): void {
    if (!this.focus(owner, 'afterimage') && !this.arena.hasPerk(owner, 'flicker')) return;
    this.flickerGhosts.push({ x, y, angle, owner, bornAt: time, flareAt: time + FLICKER_FLARE_DELAY_MS });
  }

  private updateFlickerGhosts(time: number): void {
    for (let i = this.flickerGhosts.length - 1; i >= 0; i--) {
      const gh = this.flickerGhosts[i];
      if (time < gh.flareAt) continue;
      this.flickerGhosts.splice(i, 1);

      const fx = gh.owner === 'player' ? this.pfx : this.nfx;
      const flareR = splashOf(gh.owner === 'player' ? this.arena.player : this.arena.npc, FLICKER_FLARE_RADIUS);
      fx.flash(gh.x, gh.y, flareR * 0.5, 9, LIGHT.pale);
      fx.ring(gh.x, gh.y, 8, flareR, LIGHT.glow, 300, 4, 8);
      fx.sparkle(gh.x, gh.y, 6, flareR * 0.8, 11, LIGHT.glow);

      const targets = gh.owner === 'player'
        ? (this.arena.enemies.length > 0 ? this.arena.enemies : [this.arena.npc])
        : [this.arena.player];
      for (const t of targets) {
        if (!t || !t.active || t.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(gh.x, gh.y, t.x, t.y) > flareR) continue;
        const hx = t.x, hy = t.y;
        t.takeDamage(this.focus(gh.owner, 'afterimage') ? AFTERIMAGE_DAMAGE : FLICKER_FLARE_DAMAGE);
        fx.shards(hx, hy, 4, { speed: 190, size: 10, color: LIGHT.glow, depth: 10 });
      }
    }
  }

  /**
   * The afterimage itself: a hollow outline of the car you were, drawn thinner and
   * brighter as it winds up, so the flare never lands without warning.
   */
  private paintFlickerGhosts(g: Phaser.GameObjects.Graphics, time: number): void {
    for (const gh of this.flickerGhosts) {
      const k = Phaser.Math.Clamp((time - gh.bornAt) / FLICKER_FLARE_DELAY_MS, 0, 1);
      const col = gh.owner === 'player' ? this.pcol : this.ncol;
      const cos = Math.cos(gh.angle), sin = Math.sin(gh.angle);
      // A wedge pointing the way you were travelling, shrinking as it tightens up.
      const len = 18 * (1 - k * 0.35), wid = 10 * (1 - k * 0.35);
      const nose = { x: gh.x + cos * len, y: gh.y + sin * len };
      const tailL = { x: gh.x - cos * len * 0.7 - sin * wid, y: gh.y - sin * len * 0.7 + cos * wid };
      const tailR = { x: gh.x - cos * len * 0.7 + sin * wid, y: gh.y - sin * len * 0.7 - cos * wid };
      g.lineStyle(1.5 + k * 2, col(LIGHT.pale), 0.35 + 0.5 * k);
      g.beginPath();
      g.moveTo(nose.x, nose.y);
      g.lineTo(tailL.x, tailL.y);
      g.lineTo(tailR.x, tailR.y);
      g.closePath();
      g.strokePath();
      // The charge gathering in the middle of it before it lets go.
      g.fillStyle(col(LIGHT.glow), 0.15 + 0.45 * k * k);
      g.fillCircle(gh.x, gh.y, 3 + 7 * k * k);
      // A tightening ring reading the fuse.
      g.lineStyle(1, col(LIGHT.glow), 0.5 * (1 - k));
      g.strokeCircle(gh.x, gh.y, splashOf(gh.owner === 'player' ? this.arena.player : this.arena.npc, FLICKER_FLARE_RADIUS) * (1 - k * 0.75));
    }
  }

  private paintWorld(time: number): void {
    const { player, npc } = this.arena;

    const auroraUp = this.arena.hasPerk('player', 'aurora') && player.active && player.hp > 0;
    const hasGround = this.ramps.length > 0 || this.npcRamps.length > 0
      || this.loose.busy || this.flickerGhosts.length > 0 || !!this.stunts.player.air || !!this.stunts.npc.air
      || auroraUp;
    if (hasGround || this.groundGfx) {
      const g = this.ground();
      g.clear();
      // The curtain is worn, so it goes down first and everything else lies over it.
      if (auroraUp) LightFx.drawAurora(g, this.pcol, player.x, player.y, this.vizT, this.auroraSurge);
      // Rails and bomb marks lie on the floor itself, so they sit under the ramps.
      this.loose.paintGround(g, time, this.vizT);
      for (const r of this.ramps) LightFx.drawRamp(g, this.pcol, r.x, r.y, r.angle, this.vizT);
      for (const r of this.npcRamps) LightFx.drawRamp(g, this.ncol, r.x, r.y, r.angle, this.vizT);
      this.paintFlickerGhosts(g, time);
      for (const o of BOTH) {
        const f = this.body(o), air = this.stunts[o].air;
        if (air) LightFx.drawAirtime(g, this.col(o), f.x, f.y, this.liftOf(o, time), this.airK(air, time), this.blastRadius(o, 1));
      }
    }

    const hasAir = this.lanceView !== null || this.npcLanceView !== null
      || this.blasts.length > 0 || this.loose.busy || !!this.stunts.player.air || !!this.stunts.npc.air || this.kebabRiders.length > 0 || this.npcKebabRiders.length > 0;
    if (hasAir || this.airGfx) {
      const g = this.air();
      g.clear();
      const pUp = this.liftOf('player', time), nUp = this.liftOf('npc', time);
      for (const b of this.blasts) LightFx.drawSunTrail(g, this.col(b.owner), b.trail, this.vizT);
      this.loose.paintAir(g, time, this.vizT);
      for (const o of BOTH) {
        const air = this.stunts[o].air, f = this.body(o);
        if (air) LightFx.drawCharge(g, this.col(o), f.x, f.y - this.liftOf(o, time), this.airK(air, time), this.vizT);
      }
      if (this.lanceView) {
        const v = this.lanceView;
        LightFx.drawLance(g, this.pcol, player.x, player.y - pUp, v.angle, v.ratio, this.vizT, v.enhanced);
      }
      if (this.npcLanceView) {
        const v = this.npcLanceView;
        LightFx.drawLance(g, this.ncol, npc.x, npc.y - nUp, v.angle, v.ratio, this.vizT, v.enhanced);
      }
      // The spit runs from the caster out past the last rider, with a spike through each one.
      for (const owner of ['player', 'npc'] as const) {
        const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
        if (riders.length === 0) continue;
        const caster = owner === 'player' ? player : npc;
        const angle = owner === 'player' ? this.carAngle : this.npcCarAngle;
        const ratio = (owner === 'player' ? this.carSpeed : this.npcCarSpeed) / CAR_MAX_SPEED;
        const len = KEBAB_FIRST_OFFSET + (riders.length - 1) * KEBAB_RIDER_SPACING + 26;
        LightFx.drawKebabShaft(g, this.col(owner), caster.x, caster.y, angle, len, ratio, this.vizT);
        for (const r of riders) {
          LightFx.drawSpike(g, this.col(owner), r.fighter.x, r.fighter.y, angle, this.vizT);
        }
      }
    }
  }

  /**
   * The character rigs and every stance aura, for whichever sides are playing Light. Built
   * lazily so a scene restart (which destroys them all) simply rebuilds on the next frame, and
   * torn down the moment a side stops being Light.
   */
  private updateAvatars(time: number, delta: number, isPlayerLight: boolean, isNpcLight: boolean): void {
    const { scene, player, npc } = this.arena;

    if (isPlayerLight && player.active) {
      if (!this.playerAvatar) this.playerAvatar = new LightAvatar(scene, this.pcol, 'player');
      const ratio = Phaser.Math.Clamp(this.carSpeed / CAR_MAX_SPEED, 0, 1);
      const nova = this.playerNova;
      const st = this.stunts.player;
      const riding = !!nova || !!st.ride;
      const driving = this.lanceHeld && !riding;
      const charging = !!st.hold;
      const aim = nova ? Math.atan2(nova.star.dy, nova.star.dx) : driving || charging || riding
        ? this.carAngle
        : Math.atan2(this.lastAimY - player.y, this.lastAimX - player.x);
      this.playerAvatar.setFacing(aim);
      this.playerAvatar.setSpeed(riding ? 1 : driving ? ratio : 0);
      this.playerAvatar.setIntensity(nova ? 1.5 : time < this.carBoostUntil ? 1.2 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      // Single owner of setHold: driving, a Supernova and a rail all pin the hands to the wheel, a
      // Blink hauls them back into the chest, and otherwise the idle sway runs.
      this.playerAvatar.setHold(charging ? 'charge' : driving || riding ? 'ride' : null, aim);
      // The car itself shrinks to half size while driving, so the rig follows it down.
      const up = this.liftOf('player', time);
      this.playerAvatar.update(delta, player.x, player.y - up, player.forceInvisible ? 0 : player.alpha);

      this.syncAura('boost', driving && time < this.carBoostUntil, player, delta, ratio, aim);
      this.syncAura('redline', driving && this.arena.hasUpgrade('click') && ratio > CLICK_PLUS_DANGER_RATIO,
        player, delta, (ratio - CLICK_PLUS_DANGER_RATIO) / (1 - CLICK_PLUS_DANGER_RATIO), aim);
      this.syncAura('charge', charging, player, delta, Math.max(0.15, this.steamHeat(time)), aim);
      this.syncAura('kebab', time < this.kebabWindowUntil, player, delta, 1, aim);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
      for (const a of [this.boostAura, this.redlineAura, this.chargeAura, this.kebabAura]) a?.destroy();
      this.boostAura = null;
      this.redlineAura = null;
      this.chargeAura = null;
      this.kebabAura = null;
    }

    if (isNpcLight && npc.active) {
      if (!this.npcAvatar) this.npcAvatar = new LightAvatar(scene, this.ncol, 'npc');
      const riding = !!this.npcNova || !!this.stunts.npc.ride;
      const npcAim = this.npcNova ? Math.atan2(this.npcNova.star.dy, this.npcNova.star.dx) : this.npcCarAngle;
      this.npcAvatar.setFacing(npcAim);
      this.npcAvatar.setSpeed(riding ? 1 : Phaser.Math.Clamp(this.npcCarSpeed / CAR_MAX_SPEED, 0, 1));
      this.npcAvatar.setMastered(this.arena.npcMasteryActive);
      this.npcAvatar.setHold(this.stunts.npc.hold ? 'charge' : 'ride', npcAim);
      this.npcAvatar.update(delta, npc.x, npc.y - this.liftOf('npc', time), npc.forceInvisible ? 0 : npc.alpha);

      if (time < this.npcKebabWindowUntil) {
        if (!this.npcKebabAura) this.npcKebabAura = new LightAura(scene, this.ncol, 'kebab', 28, 4);
        this.npcKebabAura.setAngle(this.npcCarAngle);
        this.npcKebabAura.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
      } else if (this.npcKebabAura) {
        this.npcKebabAura.destroy();
        this.npcKebabAura = null;
      }
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
      this.npcKebabAura?.destroy();
      this.npcKebabAura = null;
    }
  }

  /** Build/tear down one of the player's stance auras from a single "is it up?" flag. */
  private syncAura(
    style: 'boost' | 'redline' | 'charge' | 'kebab',
    on: boolean, f: Fighter, delta: number, intensity: number, angle: number,
  ): void {
    const get = (): LightAura | null =>
      style === 'boost' ? this.boostAura : style === 'redline' ? this.redlineAura
        : style === 'charge' ? this.chargeAura : this.kebabAura;
    const set = (a: LightAura | null): void => {
      if (style === 'boost') this.boostAura = a;
      else if (style === 'redline') this.redlineAura = a;
      else if (style === 'charge') this.chargeAura = a;
      else this.kebabAura = a;
    };
    let aura = get();
    if (!on) {
      if (aura) { aura.destroy(); set(null); }
      return;
    }
    if (!aura) {
      aura = new LightAura(this.arena.scene, this.pcol, style, style === 'kebab' ? 28 : 24, style === 'boost' ? 3 : 4);
      set(aura);
    }
    aura.setIntensity(intensity);
    aura.setAngle(angle);
    aura.update(delta, f.x, f.y - this.liftOf('player', this.arena.scene.time.now), f.forceInvisible ? 0 : f.alpha);
  }

  private stepCar(body: Phaser.Physics.Arcade.Body, time: number, delta: number, desiredAngle: number, isPlayer: boolean): number {
    const dtS = delta / 1000;
    let angle = isPlayer ? this.carAngle : this.npcCarAngle;
    let speed = isPlayer ? this.carSpeed : this.npcCarSpeed;
    const boostUntil = isPlayer ? this.carBoostUntil : this.npcCarBoostUntil;

    const owner: Owner = isPlayer ? 'player' : 'npc';
    const maxSpeed = this.maxSpeed(owner);
    // Off the ground there is nothing to lose grip on: free turns, and speed comes quicker.
    const flying = this.stunts[owner].air !== null;

    const diff = Phaser.Math.Angle.Wrap(desiredAngle - angle);
    const absDiff = Math.abs(diff);
    const speedRatio = speed / maxSpeed;
    const turnRate = flying ? CAR_BASE_TURN_RATE : CAR_BASE_TURN_RATE - (CAR_BASE_TURN_RATE - CAR_FAST_TURN_RATE) * speedRatio;
    const maxTurnStep = turnRate * dtS;
    angle += Phaser.Math.Clamp(diff, -maxTurnStep, maxTurnStep);

    const accelRate = CAR_ACCEL_RATE * (flying ? AIR_ACCEL_MULT : 1);

    // Mastery — Unstoppable: the lance bites into the corner, so a hard turn costs far less speed.
    const unstoppable = isPlayer ? this.arena.masteryActive : this.arena.npcMasteryActive;
    const brakeRate = unstoppable ? CAR_TURN_BRAKE_RATE * UNSTOPPABLE_BRAKE_MULT : CAR_TURN_BRAKE_RATE;

    if (flying || absDiff < STRAIGHT_THRESHOLD) {
      speed = Math.min(maxSpeed, speed + accelRate * dtS);
    } else {
      speed = Math.max(CAR_MIN_COAST, speed - brakeRate * dtS * (absDiff / Math.PI));
    }

    // Q+ Light Rail: your own rail feeds you speed — on a straightaway or mid-drift.
    if (!flying && this.loose.railAt(owner, body.center.x, body.center.y)) speed += RAIL_ACCEL * dtS;

    if (time < boostUntil) speed = Math.max(speed, BOOST_TARGET_SPEED);
    // Killer Kebab: whoever is on the lance is dead weight, straight or not.
    // Phase makes them lighter: at three stacks a rider keeps a tenth of its drag.
    const drag = (isPlayer ? this.kebabRiders : this.npcKebabRiders).reduce((sum, r, i) => (
      sum + (i === 0 ? KEBAB_DRAIN : KEBAB_DRAIN_EXTRA) * Math.max(0, 1 - KEBAB_LIGHTER_PER_PHASE * r.fighter.lightPhase)), 0);
    if (drag > 0) speed = Math.max(CAR_MIN_COAST, speed - drag * dtS);
    speed = Phaser.Math.Clamp(speed, 0, maxSpeed);

    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

    if (isPlayer) { this.carAngle = angle; this.carSpeed = speed; } else { this.npcCarAngle = angle; this.npcCarSpeed = speed; }
    return speed / maxSpeed;
  }

  // ── Aurora (perk) ────────────────────────────────────────────────────────

  /**
   * Aurora: the curtain feeds on damage. HP is sampled rather than hooked, because every
   * route into the player's health — projectiles, AOE, DOT ticks, a wall crash — has to
   * count, and there is no single place all of those pass through.
   *
   * The shove is added straight onto the car's speed; `stepCar` clamps it to whatever this
   * build's ceiling is, so a Redline racer can bank more of it than a stock one.
   */
  private updateAurora(delta: number): void {
    const { player } = this.arena;
    if (!this.arena.hasPerk('player', 'aurora')) {
      this.auroraLastHp = -1;
      this.auroraSurge = 0;
      return;
    }

    // The curtain settles back down over about a second.
    this.auroraSurge = Math.max(0, this.auroraSurge - delta / 900);

    const hp = player.hp;
    if (this.auroraLastHp >= 0 && hp < this.auroraLastHp) {
      const taken = this.auroraLastHp - hp;
      const gain = AURORA_BASE_ACCEL + taken * AURORA_ACCEL_PER_DAMAGE;
      this.carSpeed += gain;
      this.auroraSurge = Math.min(1, this.auroraSurge + 0.4 + taken / 80);

      // The hit throws the curtain up: a wash off the ground and sparks riding it.
      this.pfx.ring(player.x, player.y, 16, 74, LIGHT.auroraGreen, 420, 4, 4);
      this.pfx.sparkle(player.x, player.y - 10, 6, 40, 11, LIGHT.auroraViolet);
    }
    this.auroraLastHp = hp;
  }

  /** The snap of light thrown off a heading change — Blink, and the E+ steam release. */
  private blinkFlash(owner: 'player' | 'npc', x: number, y: number, angle: number, scale = 1): void {
    const fx = this.fx(owner);
    fx.flare(x, y, 0.8 * scale, 11, LIGHT.sky, angle);
    fx.speedLines(x, y, angle, scale, 8, LIGHT.sky);
    fx.shards(x, y, 5, { speed: 260 * scale, angle: angle + Math.PI, spread: 0.7, size: 13, color: LIGHT.sky, depth: 9 });
    this.avatar(owner)?.play('dash', angle);
  }

  /** Contact damage for the held/driven lance tip — scales with the current acceleration ratio. */
  private checkLanceContact(time: number, lanceX: number, lanceY: number, ratio: number, targets: Fighter[], hitCooldowns: Map<Fighter, number>, owner: 'player' | 'npc'): void {
    if (this.stunts[owner].air) return; // you sail over them
    const kebabOpen = time < (owner === 'player' ? this.kebabWindowUntil : this.npcKebabWindowUntil);
    for (const t of targets) {
      if (!t.active || t.hp <= 0) continue;
      // A rider sits on the lance tip — it must not re-hit them every contact tick.
      if (this.isSkewered(t)) continue;
      if (time < (hitCooldowns.get(t) ?? 0)) continue;
      if (Phaser.Math.Distance.Between(lanceX, lanceY, t.x, t.y) <= LANCE_HIT_RADIUS) {
        // Mastery — Killer Kebab: while the lance is enhanced a stab impales instead of damaging.
        if (kebabOpen && this.trySkewer(time, owner, t)) {
          hitCooldowns.set(t, time + LANCE_HIT_COOLDOWN_MS);
          continue;
        }
        const bonus = this.focus(owner, 'prismatic') ? PRISMATIC_LANCE_BONUS : LANCE_MAX_BONUS_DAMAGE;
        const dmg = LANCE_BASE_DAMAGE + Math.round(bonus * ratio * ratio);
        const hx = t.x, hy = t.y;
        t.takeDamage(dmg);
        // Running into somebody costs you speed; less so if the sun blasts have phased them.
        if (!this.isReplica(owner)) {
          const loss = Math.max(0, RAM_SPEED_LOSS - RAM_LOSS_PER_PHASE * t.lightPhase);
          this.setSpeed(owner, Math.max(CAR_MIN_COAST, this.speedOf(owner) * (1 - loss)));
        }
        // A lance run through at speed spits far more of itself out the other side.
        const fx = this.fx(owner);
        fx.flare(hx, hy, 0.5 + ratio * 0.9, 11, mixColor(LANCE_COLOR_SLOW, LANCE_COLOR_FAST, ratio));
        fx.shards(hx, hy, 3 + Math.round(ratio * 7), {
          speed: 140 + ratio * 300, angle: Math.atan2(hy - lanceY, hx - lanceX), spread: 1.1,
          size: 10 + ratio * 12, color: mixColor(LANCE_COLOR_SLOW, LANCE_COLOR_FAST, ratio), depth: 10,
        });
        hitCooldowns.set(t, time + LANCE_HIT_COOLDOWN_MS);
      }
    }
  }

  private ensureAccelBar(): Phaser.GameObjects.Graphics {
    if (!this.accelGfx || !this.accelGfx.active) this.accelGfx = this.arena.scene.add.graphics().setDepth(20);
    return this.accelGfx;
  }

  /**
   * The lance tachometer: a chrome-bezelled dash strip of LED cells that warm from pale gold to
   * red as the car accelerates, with a redline band (Click+), tick marks, a glowing needle at
   * the fill edge and speed chevrons that strobe near the top end.
   */
  private updateAccelBar(ratio: number): void {
    const g = this.ensureAccelBar();
    g.clear();
    const { width: W, hpBarY, hpBarH } = this.arena;
    const col = this.pcol;
    const r = Phaser.Math.Clamp(ratio, 0, 1);
    const barW = 220, barH = 8;
    const cy = hpBarY + hpBarH / 2 + 3 + barH / 2;
    const L = W / 2 - barW / 2, T = cy - barH / 2;
    const t = this.arena.scene.time.now / 1000;
    const redline = this.arena.hasUpgrade('click') ? CLICK_PLUS_DANGER_RATIO : 1;

    // Bezel: dark well inside a chrome rim with a lit top edge, slanted ends like a dash gauge.
    const bez = (dx: number, dy: number) => [
      new Phaser.Geom.Point(L - 6 - dx, T - 3 - dy), new Phaser.Geom.Point(L + barW + 10 + dx, T - 3 - dy),
      new Phaser.Geom.Point(L + barW + 4 + dx, T + barH + 3 + dy), new Phaser.Geom.Point(L - 12 - dx, T + barH + 3 + dy),
    ];
    g.fillStyle(0x000000, 0.35); g.fillPoints(bez(1, 1).map((p) => new Phaser.Geom.Point(p.x + 1, p.y + 2)), true);
    g.fillStyle(col(LIGHT.steel), 1); g.fillPoints(bez(1.5, 1.5), true);
    g.fillStyle(col(LIGHT.shade), 0.96); g.fillPoints(bez(0, 0), true);
    g.lineStyle(1, col(LIGHT.glass), 0.55);
    g.lineBetween(L - 7, T - 4.5, L + barW + 11, T - 4.5);

    // LED cells.
    const cells = 22, gap = 1.6, cw = (barW - gap * (cells - 1)) / cells;
    const lit = r * cells;
    for (let i = 0; i < cells; i++) {
      const u = (i + 0.5) / cells;
      const cx0 = L + i * (cw + gap);
      const c = u >= redline ? LIGHT.red : mixColor(LANCE_COLOR_SLOW, LANCE_COLOR_FAST, u);
      const on = Phaser.Math.Clamp(lit - i, 0, 1);
      g.fillStyle(col(u >= redline ? 0x3a0800 : 0x1c1a10), 1);
      g.fillRect(cx0, T, cw, barH);
      if (on > 0) {
        g.fillStyle(col(c), 0.45 + on * 0.55);
        g.fillRect(cx0, T, cw, barH);
        g.fillStyle(col(LIGHT.white), 0.35 * on);
        g.fillRect(cx0, T, cw, 2);
      }
    }
    // Redline band marker and ticks under the strip.
    if (redline < 1) {
      const rx = L + barW * redline;
      g.lineStyle(1.5, col(LIGHT.red), 0.6 + 0.4 * Math.sin(t * 8) * (r > redline ? 1 : 0));
      g.lineBetween(rx, T - 3, rx, T + barH + 3);
    }
    g.lineStyle(1, col(LIGHT.glass), 0.35);
    for (let k = 0; k <= 10; k++) {
      const tx = L + (barW * k) / 10;
      g.lineBetween(tx, T + barH + 1, tx, T + barH + (k % 5 === 0 ? 4 : 2.5));
    }
    // The needle: a hot bead riding the fill edge.
    if (r > 0.01) {
      const nx = L + barW * r;
      const nc = mixColor(LANCE_COLOR_SLOW, LANCE_COLOR_FAST, r);
      g.fillStyle(col(nc), 0.3 + 0.15 * Math.sin(t * 12));
      g.fillCircle(nx, cy, 7);
      g.fillStyle(col(LIGHT.white), 0.95);
      g.fillRect(nx - 1, T - 2, 2, barH + 4);
    }
    // Speed chevrons at the right end strobe as the lance nears the top.
    if (r > 0.6) {
      const k = (r - 0.6) / 0.4;
      for (let i = 0; i < 3; i++) {
        const blink = (Math.floor(t * 10) + i) % 3 === 0 ? 1 : 0.4;
        const hx = L + barW + 16 + i * 6;
        g.lineStyle(2, col(r > redline ? LIGHT.red : LIGHT.gold), k * blink);
        g.lineBetween(hx, T - 1, hx + 4, cy);
        g.lineBetween(hx + 4, cy, hx, T + barH + 1);
      }
    }
  }

  private destroyAccelBar(): void {
    this.accelGfx?.destroy();
    this.accelGfx = null;
  }

  // ── Click+ Redline danger vignette ─────────────────────────────────────────

  /**
   * Redline warning: a red vignette that feathers in from every screen edge in layered bands,
   * pulsing like a warning light, with hazard corner brackets.
   */
  private updateDangerVignette(alpha: number): void {
    if (alpha <= 0) { this.destroyDangerVignette(); return; }
    if (!this.dangerVignette || !this.dangerVignette.active) {
      this.dangerVignette = this.arena.scene.add.graphics().setScrollFactor(0).setDepth(999);
    }
    const g = this.dangerVignette;
    g.clear();
    const { width: W, height: H } = this.arena;
    const pulse = 0.8 + 0.2 * Math.sin(this.arena.scene.time.now / 90);
    const bands = 6, depth = 48;
    for (let i = 0; i < bands; i++) {
      const d = (depth / bands) * (i + 1);
      const a = alpha * pulse * 1.1 * (1 - i / bands);
      g.fillStyle(this.pcol(LIGHT.red), a);
      const inset = (depth / bands) * i;
      g.fillRect(inset, inset, W - inset * 2, d - inset);
      g.fillRect(inset, H - d, W - inset * 2, d - inset);
      g.fillRect(inset, d, d - inset, H - d * 2);
      g.fillRect(W - d, d, d - inset, H - d * 2);
    }
    g.lineStyle(3, this.pcol(LIGHT.amber), alpha * 1.6 * pulse);
    for (const [x, y, sx, sy] of [[8, 8, 1, 1], [W - 8, 8, -1, 1], [8, H - 8, 1, -1], [W - 8, H - 8, -1, -1]]) {
      g.lineBetween(x, y, x + sx * 34, y);
      g.lineBetween(x, y, x, y + sy * 34);
    }
  }

  private destroyDangerVignette(): void {
    this.dangerVignette?.destroy();
    this.dangerVignette = null;
  }

  // ── Prism Ramp ───────────────────────────────────────────────────────────

  private placeRamp(owner: 'player' | 'npc', originX: number, originY: number, angle: number): void {
    const arr = owner === 'player' ? this.ramps : this.npcRamps;
    // Oldest ramp falls away when the fifth is planted — it is pure data, so dropping it is all
    // the teardown there is.
    if (arr.length >= this.maxRamps(owner)) arr.shift();
    const x = originX + Math.cos(angle) * RAMP_OFFSET;
    const y = originY + Math.sin(angle) * RAMP_OFFSET;
    // Set down, not thrown: a short flare and a spectrum spray as the glass lands.
    const fx = this.fx(owner);
    fx.flare(x, y, 0.7, 11, LIGHT.cyan, angle);
    fx.sparkle(x, y, 6, 26, 11, LIGHT.cyan);
    this.avatar(owner)?.play('slam', angle);
    arr.push({ x, y, angle, owner, overlapping: false });
  }

  private updateRampArray(time: number, arr: LightRamp[], owner: Owner): void {
    const f = this.body(owner);
    const st = this.stunts[owner];
    const driving = owner === 'npc' ? !this.isReplica('npc') : this.lanceHeld;
    const can = driving && f.active && f.hp > 0 && !st.air && !st.hold && !st.ride && !this.novaOf(owner);
    for (const ramp of arr) {
      const within = Phaser.Math.Distance.Between(ramp.x, ramp.y, f.x, f.y) <= RAMP_TRIGGER_RADIUS;
      if (!within) ramp.overlapping = false;
      // Landing on top of one is not driving over it: you have to leave it and come back.
      else if (!ramp.overlapping) { ramp.overlapping = true; if (can && !st.air) this.rideRamp(ramp, owner, time); }
    }
  }

  /** Driving over your own ramp: off the lip and into the air. */
  private rideRamp(ramp: LightRamp, owner: Owner, time: number): void {
    const ms = Math.round(AIR_MS + AIR_BONUS_MS * Math.min(1, this.speedOf(owner) / CAR_MAX_SPEED));
    this.boost(owner, time + RAMP_BOOST_MS);
    this.startAir(owner, time, ms);
    this.relay(owner, `light-air:${ms}`);
    if (owner === 'player') this.arena.recordMasteryStat('rampRides', 1);
    const fx = this.fx(owner);
    fx.boom(ramp.x, ramp.y, 60, { color: LIGHT.cyan, shards: 8, mark: false });
    fx.flare(ramp.x, ramp.y, 0.9, 11, LIGHT.white, ramp.angle);
  }

  // ── Air time ─────────────────────────────────────────────────────────────

  private startAir(owner: Owner, time: number, ms: number): void {
    this.stunts[owner].air = {
      from: time, until: time + ms, height: AIR_HEIGHT * (ms / AIR_MS), nextBombAt: time + BOMB_FIRST_MS,
      tricks: 0, fluffed: false, perfect: false, botPerfect: Math.random() < PERFECT_BOT_CHANCE,
    };
    this.fx(owner).speedLines(this.body(owner).x, this.body(owner).y, this.angleOf(owner), 1.3, 8, LIGHT.sky);
  }

  private airK(air: NonNullable<Stunt['air']>, time: number): number {
    return Phaser.Math.Clamp((time - air.from) / Math.max(1, air.until - air.from), 0, 1);
  }

  /** How far off the ground a side is drawn, in px. */
  private liftOf(owner: Owner, time: number): number {
    const air = this.stunts[owner].air;
    if (!air) return 0;
    const k = this.airK(air, time);
    return 4 * air.height * k * (1 - k);
  }

  /**
   * Hover flags and the body's drawn height. The sprite is lifted by its display origin with the
   * physics body shifted back by as much, so the hitbox never leaves the ground under it.
   */
  private setHover(owner: Owner, on: boolean, lift: number): void {
    const f = this.body(owner);
    const st = this.stunts[owner];
    if (!on && !st.hovering) return;
    st.hovering = on;
    if (!f) return;
    f.levitating = on;
    f.airborne = on;
    const b = f.body as Phaser.Physics.Arcade.Body | null;
    if (!b) return;
    const px = lift / Math.max(0.05, f.scaleY);
    f.setDisplayOrigin(f.width / 2, f.height / 2 + px);
    b.setOffset(b.offset.x, f.height / 2 - b.sourceHeight / 2 + px);
  }

  private endAir(owner: Owner): void {
    this.stunts[owner].air = null;
    this.setHover(owner, false, 0);
  }

  private updateAir(owner: Owner, time: number): void {
    const st = this.stunts[owner];
    const air = st.air;
    if (!air) return;
    const f = this.body(owner);
    if (!f.active || f.hp <= 0) { this.endAir(owner); return; }
    this.setHover(owner, true, this.liftOf(owner, time));
    if (!this.isReplica(owner)) {
      // R+ Solar Bombs: one off the back every half second you are up.
      if (this.upgraded(owner, 'r') && time >= air.nextBombAt && time < air.until) {
        air.nextBombAt += BOMB_EVERY_MS;
        this.loose.dropBomb(owner, f.x, f.y, this.liftOf(owner, time), time);
        this.relay(owner, `light-bomb:${Math.round(f.x)}:${Math.round(f.y)}`);
      }
      if (owner === 'npc') {
        const p = this.arena.player;
        // Bot synergy (F+): it sticks the landing or it doesn't, decided at take-off.
        if (this.upgraded('npc', 'f') && air.botPerfect && air.tricks === 1 && !air.perfect && air.until - time < PERFECT_BEFORE_MS / 2) {
          air.perfect = true;
          this.avatar('npc')?.play('clap');
        }
        // Bot synergy (R+): slam down the moment the target is under it.
        if (this.upgraded('npc', 'r') && time - air.from > 250
          && Phaser.Math.Distance.Between(f.x, f.y, p.x, p.y) < LAND_RADIUS * 0.7) { this.land('npc', time); return; }
      }
      if (time >= air.until) this.land(owner, time);
    } else if (time >= air.until + 250) {
      // Their landing never arrived: put them down anyway.
      this.endAir(owner);
    }
  }

  private blastRadius(owner: Owner, mult: number): number {
    const r = Math.min(LAND_RATIO_CAP, this.speedOf(owner) / CAR_MAX_SPEED);
    return splashOf(this.body(owner), (LAND_RADIUS + LAND_BONUS_RADIUS * r) * mult);
  }

  /** Touchdown: the light you carried down goes off, harder the faster you were going. */
  private land(owner: Owner, time: number): void {
    const st = this.stunts[owner];
    const air = st.air;
    if (!air) return;
    this.endAir(owner);
    st.graceUntil = air.tricks > 0 && !air.fluffed && !air.perfect ? time + PERFECT_AFTER_MS : 0;
    this.blast(owner, air.perfect ? PERFECT_DAMAGE_MULT : 1, air.perfect ? PERFECT_RADIUS_MULT : 1);
    if (air.perfect) this.perfectReward(owner, time);
    if (this.focus(owner, 'prismatic')) this.launchLances(owner, this.body(owner).x, this.body(owner).y, this.angleOf(owner), new Set());
  }

  private blast(owner: Owner, dmgMult: number, radiusMult: number): void {
    const f = this.body(owner);
    const ratio = Math.min(LAND_RATIO_CAP, this.speedOf(owner) / CAR_MAX_SPEED);
    const r = this.blastRadius(owner, radiusMult);
    this.relay(owner, `light-land:${Math.round(r)}:${radiusMult > 1 ? 1 : 0}`);
    this.blastFx(owner, r, radiusMult > 1);
    const dmg = Math.round((LAND_DAMAGE + LAND_BONUS_DAMAGE * ratio) * dmgMult);
    for (const t of [...this.targets(owner)]) {
      if (!t.active || t.hp <= 0 || Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) > r) continue;
      t.takeDamage(dmg);
      if (owner === 'player') this.arena.recordMasteryStat('drillHits', 1);
    }
  }

  private blastFx(owner: Owner, r: number, perfect: boolean): void {
    const f = this.body(owner);
    this.fx(owner).boom(f.x, f.y, r, { color: perfect ? LIGHT.ember : LIGHT.gold, shards: perfect ? 18 : 11 });
    this.arena.scene.cameras.main.shake(perfect ? 220 : 130, perfect ? 0.007 : 0.004);
  }

  // ── Click: sun blast ─────────────────────────────────────────────────────

  private fireBlast(owner: Owner, angle: number): void {
    const { scene, projectiles } = this.arena;
    const f = this.body(owner);
    const up = this.liftOf(owner, scene.time.now);
    const x = f.x + Math.cos(angle) * 24, y = f.y - up + Math.sin(angle) * 24;
    const proj = new Projectile(scene, x, y, 'proj-light-sun', BLAST_DAMAGE, owner === 'player');
    proj.setTint(this.col(owner)(0xffffff));
    projectiles.add(proj);
    proj.launch(Math.cos(angle) * BLAST_SPEED, Math.sin(angle) * BLAST_SPEED);
    (proj.body as Phaser.Physics.Arcade.Body).setAngularVelocity(420);
    // The phase goes on first; the hit itself is an ordinary one.
    proj.hitOverride = (t) => {
      if (t instanceof Fighter && !this.isReplica(owner)) {
        t.lightPhaseStacks = Math.min(PHASE_MAX, t.lightPhase + 1);
        t.lightPhaseUntil = Date.now() + PHASE_MS;
        this.fx(owner).ring(t.x, t.y, 40, 14, LIGHT.pale, 300, 3, 8);
      }
      return false;
    };
    this.blasts.push({ proj, owner, trail: [{ x, y }] });
    const fx = this.fx(owner);
    fx.flare(x, y, 0.55, 11, LIGHT.gold, angle);
    fx.shards(x, y, 4, { speed: 150, angle, spread: 0.6, size: 10, color: LIGHT.amber, depth: 9 });
    this.avatar(owner)?.play('punch', angle);
  }

  private updateBlasts(): void {
    this.blasts = this.blasts.filter((b) => {
      if (!b.proj.active) return false;
      b.trail.push({ x: b.proj.x, y: b.proj.y });
      if (b.trail.length > 13) b.trail.shift();
      return true;
    });
  }

  /**
   * Phase, the other half: shots a phased foe has just fired may come out phased themselves, and a
   * phased shot has nothing to hit when Light is moving fast. Each shot is rolled once.
   */
  private phaseShots(isPlayerLight: boolean, isNpcLight: boolean): void {
    for (const o of this.arena.projectiles.getChildren()) {
      const p = o as Projectile;
      if (!p.active || this.seenShots.has(p)) continue;
      this.seenShots.add(p);
      const light: Owner = p.isFromPlayer ? 'npc' : 'player';
      if (p.isHeal || !(light === 'player' ? isPlayerLight : isNpcLight)) continue;
      let shooter = p.isFromPlayer ? this.arena.player : this.arena.npc;
      if (!p.isFromPlayer) {
        // Several foes can share that side: it is whoever the shot has just left.
        let best = Infinity;
        for (const e of this.arena.enemies) {
          const d = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y);
          if (e.active && d < best) { best = d; shooter = e; }
        }
      }
      if (Math.random() >= PHASE_SHOT_CHANCE * shooter.lightPhase) continue;
      const prev = p.hitOverride;
      p.hitOverride = (t) => (t === this.body(light) && this.movingAt(light) >= PHASE_SHOT_SPEED) || (prev?.(t) ?? false);
      p.setAlpha(0.45);
      p.setTint(this.col(light)(LIGHT.pale));
      this.fx(light).sparkle(p.x, p.y, 3, 16, 11, LIGHT.pale);
    }
  }

  /** Prismatic: five lances fanned out along a heading, whether from a landing or a ramp they set off. */
  private launchLances(owner: Owner, x: number, y: number, angle: number, spent: Set<LightRamp>): void {
    const { scene, projectiles } = this.arena;
    const colors = [LIGHT.prismR, LIGHT.gold, LIGHT.prismG, LIGHT.cyan, LIGHT.prismB];
    for (let i = 0; i < PRISMATIC_LANCES; i++) {
      const a = angle + (i - (PRISMATIC_LANCES - 1) / 2) * Phaser.Math.DegToRad(RAMP_LANCE_SPREAD_DEG);
      const proj = new Projectile(scene, x, y, 'proj-light-triangle', PRISMATIC_CHAIN_DAMAGE, owner === 'player');
      proj.setTint(colors[i]).setRotation(a);
      projectiles.add(proj);
      proj.launch(Math.cos(a) * RAMP_LANCE_SPEED, Math.sin(a) * RAMP_LANCE_SPEED);
      this.prismLances.push({ proj, owner, spent });
    }
    // The prism doing its one job: white in, every colour out.
    this.fx(owner).flare(x, y, 0.8, 11, LIGHT.white, angle);
  }

  /** Prismatic: a lance flying into another of its owner's ramps sets that one off, once each per chain. */
  private updatePrismChains(): void {
    if (this.prismLances.length === 0) return;
    this.prismLances = this.prismLances.filter((l) => l.proj.active);
    for (const l of [...this.prismLances]) {
      for (const r of l.owner === 'player' ? this.ramps : this.npcRamps) {
        if (l.spent.has(r) || Phaser.Math.Distance.Between(l.proj.x, l.proj.y, r.x, r.y) > RAMP_TRIGGER_RADIUS) continue;
        l.spent.add(r);
        this.launchLances(l.owner, r.x, r.y, r.angle, l.spent);
        this.fx(l.owner).boom(r.x, r.y, 54, { color: LIGHT.cyan, shards: 8, mark: false });
      }
    }
  }

  // ── F: Light Trick ───────────────────────────────────────────────────────

  private nearFoe(owner: Owner): boolean {
    const f = this.body(owner);
    const r = splashOf(f, TRICK_RADIUS);
    return this.targets(owner).some((t) => t.active && t.hp > 0 && Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) <= r);
  }

  /** A trick needs a stage: the first one of a jump, or somebody close enough to show off to. */
  private trickCounts(owner: Owner): boolean {
    const air = this.stunts[owner].air;
    return air ? air.tricks === 0 : this.nearFoe(owner);
  }

  private trick(owner: Owner, time: number): void {
    const f = this.body(owner);
    const fx = this.fx(owner);
    const counts = this.trickCounts(owner);
    const y = f.y - this.liftOf(owner, time);
    this.avatar(owner)?.play('clap');
    if (!counts) { fx.sparkle(f.x, y, 4, 22, 11, LIGHT.steel); return; }
    const air = this.stunts[owner].air;
    if (air) air.tricks++;
    this.addSpeed(owner, TRICK_SPEED);
    this.boost(owner, time + TRICK_BOOST_MS);
    this.summonPhotons(owner, false, time);
    fx.flash(f.x, y, 26, 9, LIGHT.pale);
    fx.ring(f.x, y, 10, 60, LIGHT.pale, 320, 4, 8);
    fx.speedLines(f.x, y, this.angleOf(owner), 1.2);
    if (owner === 'player') this.arena.recordMasteryStat('trickHits', 1);
  }

  private summonPhotons(owner: Owner, orange: boolean, time: number): void {
    this.loose.summon(owner, orange, time);
    this.relay(owner, `light-photon:${orange ? 1 : 0}`);
  }

  private perfectReward(owner: Owner, time: number): void {
    this.addSpeed(owner, PERFECT_SPEED);
    this.boost(owner, time + TRICK_BOOST_MS);
    this.summonPhotons(owner, true, time);
    this.fx(owner).speedLines(this.body(owner).x, this.body(owner).y, this.angleOf(owner), 1.8, 8, LIGHT.ember);
    if (owner === 'player') this.arena.recordMasteryStat('trickHits', 1);
  }

  /**
   * F+ Perfect Landing: the second press of a jump. True when the press was spent on it, whether or
   * not it was on time — one go per jump, so it can't be mashed.
   */
  private tryPerfect(time: number): boolean {
    if (!this.arena.hasUpgrade('f')) return false;
    const st = this.stunts.player;
    if (st.air) {
      if (st.air.tricks === 0) return false;
      if (st.air.perfect || st.air.fluffed) return true;
      this.playerAvatar?.play('clap');
      if (st.air.until - time <= PERFECT_BEFORE_MS) {
        st.air.perfect = true;
        this.pfx.flash(this.arena.player.x, this.arena.player.y, 22, 9, LIGHT.ember);
      } else {
        st.air.fluffed = true;
        this.pfx.steam(this.arena.player.x, this.arena.player.y - 20, 0);
      }
      return true;
    }
    if (time > st.graceUntil) return false;
    // A hair late: the first blast has gone, so what the timing was worth goes off on top of it.
    st.graceUntil = 0;
    this.playerAvatar?.play('clap');
    this.blast('player', PERFECT_DAMAGE_MULT - 1, PERFECT_RADIUS_MULT);
    this.perfectReward('player', time);
    return true;
  }

  // ── E: Blink's hold ──────────────────────────────────────────────────────

  /** Root where you are, facing the aim, for a second (and on for as long as E+ holds the key). */
  private startHold(owner: Owner, time: number, key: boolean): void {
    const f = this.body(owner);
    this.stunts[owner].hold = { from: time, until: time + BLINK_HOLD_MS, key };
    this.leaveFlickerGhost(owner, f.x, f.y, this.angleOf(owner), time);
    this.fx(owner).ring(f.x, f.y, 50, 12, LIGHT.glass, 340, 3, 8);
  }

  /** E+: 0 through the first second, then up to 1 as the steam builds. */
  private steamHeat(time: number): number {
    const hold = this.stunts.player.hold;
    return hold?.key ? Phaser.Math.Clamp((time - hold.until) / E_PLUS_MAX_HOLD_MS, 0, 1) : 0;
  }

  private releaseHold(owner: Owner, time: number): void {
    const st = this.stunts[owner];
    const hold = st.hold;
    if (!hold) return;
    const f = this.body(owner);
    const heat = hold.key ? this.steamHeat(time) : 0;
    st.hold = null;
    const angle = this.angleOf(owner);
    this.boost(owner, time + (hold.key ? Phaser.Math.Linear(E_PLUS_BOOST_MIN_MS, E_PLUS_BOOST_MAX_MS, heat) : BLINK_BOOST_MS));
    this.blinkFlash(owner, f.x, f.y, angle, 1 + heat * 0.8);
    if (heat > 0) {
      // Everything wound in comes out at once, scaled by how long it was held.
      this.addSpeed(owner, TRICK_SPEED * heat);
      this.fx(owner).boom(f.x, f.y, 40 + heat * 70, {
        color: mixColor(LIGHT.ember, LIGHT.red, heat), shards: 5 + Math.round(heat * 10), mark: false,
      });
      this.arena.scene.cameras.main.shake(120 + heat * 160, 0.003 + heat * 0.004);
    }
  }

  // ── Q: Supernova ─────────────────────────────────────────────────────────

  private novaOf(owner: Owner): LightNova | null {
    return owner === 'player' ? this.playerNova : this.npcNova;
  }

  /** How long this much speed buys. Redline's doubled top end is capped at NOVA_MAX_MS. */
  private novaMsFor(owner: Owner, speed: number): number {
    return Math.min(NOVA_MAX_MS, (speed / CAR_MAX_SPEED) * (this.focus(owner, 'afterimage') ? AFTERIMAGE_NOVA_MS : NOVA_MS_AT_TOP_SPEED));
  }

  /**
   * The speed the player has to convert right now: the car's, while driving, and otherwise
   * whatever the body is actually moving at on foot.
   */
  private playerSpeedNow(): number {
    return Math.max(this.lanceHeld ? this.carSpeed : 0, this.movingAt('player'));
  }

  /** Something of ours is still running, Light in the match or not — keeps the kit ticking for it. */
  busy(): boolean {
    return !!(this.playerNova || this.npcNova || this.stunts.player.air || this.stunts.npc.air)
      || this.loose.busy || this.blasts.length > 0;
  }

  // ── Bot reads. All side-effect-free; the kit owns the geometry and the upgrade checks. ──

  /** R → F: a trick would count this instant. */
  npcTrickReady(): boolean { return !this.npcNova && this.trickCounts('npc'); }

  /** Click: a sun blast would add a stack, or keep the ones there from running out. */
  npcBlastReady(): boolean {
    const { player, npc } = this.arena;
    return !this.npcNova && !this.stunts.npc.ride
      && (player.lightPhase < PHASE_MAX || player.lightPhaseUntil - Date.now() < 4000)
      && Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) < 520;
  }

  /** Everything → Q: enough speed banked that spending it buys a run worth the charge. */
  npcNovaReady(): boolean {
    return !this.npcNova && !this.stunts.npc.air && this.npcCarSpeed / CAR_MAX_SPEED >= NOVA_BOT_MIN_RATIO;
  }

  /**
   * Where the bot points its car: at you, unless one of its own ramps (R) or rails (Q+) lies on the
   * way — then over the ramp, or down the rail until it takes hold.
   */
  private npcSteer(): number {
    const { player, npc } = this.arena;
    const to = Math.atan2(player.y - npc.y, player.x - npc.x);
    if (this.stunts.npc.air) return to;
    const dist = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    for (const r of this.npcRamps) {
      const a = Math.atan2(r.y - npc.y, r.x - npc.x);
      const d = Phaser.Math.Distance.Between(npc.x, npc.y, r.x, r.y);
      if (!r.overlapping && d < dist && d < 320 && Math.abs(Phaser.Math.Angle.Wrap(a - to)) < 0.5) return a;
    }
    const rail = this.loose.railAt('npc', npc.x, npc.y);
    if (rail) {
      const end = this.railEnd(rail, npc.x, npc.y, this.npcCarAngle);
      return Math.atan2(end.y - npc.y, end.x - npc.x);
    }
    return to;
  }

  /** An online replica's heading and speed, smoothed off its streamed position. */
  private readReplicaMotion(delta: number): void {
    const st = this.stunts.npc;
    const { npc } = this.arena;
    if (Number.isFinite(st.lastX) && delta > 0) {
      const dx = npc.x - st.lastX, dy = npc.y - st.lastY;
      const v = Math.min(NOVA_SPEED, Math.hypot(dx, dy) / (delta / 1000));
      this.npcCarSpeed += (v - this.npcCarSpeed) * 0.25;
      if (v > 40) this.npcCarAngle = Phaser.Math.Angle.RotateTo(this.npcCarAngle, Math.atan2(dy, dx), 0.35);
    }
    st.lastX = npc.x;
    st.lastY = npc.y;
  }

  /**
   * Go nova: all the speed there is, let out at once. `durationMs` is the speed already converted;
   * the default is Subterfuge's Dark Treachery, which borrows it onto a body that was never
   * driving. Public for that reason.
   */
  startNova(owner: Owner, time: number, durationMs = NOVA_FOREIGN_MS): void {
    if (this.novaOf(owner)) return;
    const { player, scene } = this.arena;
    const f = this.body(owner);
    if (!f?.active || f.hp <= 0) return;
    this.endAir(owner);
    const st = this.stunts[owner];
    st.hold = null; st.ride = null; st.railMs = 0;
    const ptr = scene.input.activePointer;
    const aim = owner === 'player' ? Math.atan2(ptr.worldY - f.y, ptr.worldX - f.x) : Math.atan2(player.y - f.y, player.x - f.x);
    // Corner to corner like a screensaver: never flat enough to shuttle down one line.
    let dx = Math.cos(aim), dy = Math.sin(aim);
    dx = (dx < 0 ? -1 : 1) * Math.max(NOVA_MIN_AXIS, Math.abs(dx));
    dy = (dy < 0 ? -1 : 1) * Math.max(NOVA_MIN_AXIS, Math.abs(dy));
    const n = Math.hypot(dx, dy);
    const star = (sx: number): NovaStar => ({ x: f.x, y: f.y, dx: sx * dx / n, dy: sx * dy / n, trail: [], hits: new Map() });
    const nova: LightNova = {
      owner, startedAt: time, endsAt: time + Math.max(250, durationMs),
      star: star(1), twin: this.focus(owner, 'pulsar') ? star(-1) : null,
      dashes: 0, fromX: f.x, fromY: f.y,
    };
    if (owner === 'player') this.playerNova = nova; else this.npcNova = nova;
    this.setSpeed(owner, 0);

    const fx = this.fx(owner);
    fx.flare(f.x, f.y, 1.5, 12, LIGHT.white, aim);
    fx.ring(f.x, f.y, 10, 96, LIGHT.gold, 360, 5, 9);
    fx.speedLines(f.x, f.y, aim, 1.6, 10, LIGHT.pale);
    scene.cameras.main.shake(220, 0.006);
  }

  /** End it: Q again, the banked speed running out, its caster going down, or a relayed stop. */
  stopNova(owner: Owner): void {
    const nova = this.novaOf(owner);
    if (!nova) return;
    const f = this.body(owner);
    if (owner === 'player') {
      this.playerNova = null;
      this.arena.setStatusIndicator('light-supernova', null);
      // The replica on the other machine never knew how long this one was going to run.
      this.relay('player', 'light-nova-stop');
    } else {
      this.npcNova = null;
    }
    if (!this.isReplica(owner)) {
      this.setAngle(owner, Math.atan2(nova.star.dy, nova.star.dx));
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    if (f?.active) {
      const fx = this.fx(owner);
      fx.flare(f.x, f.y, 0.9, 11, LIGHT.pale);
      fx.shards(f.x, f.y, 9, { speed: 190, size: 12, color: LIGHT.gold, depth: 9 });
    }
  }

  private updateNova(nova: LightNova | null, time: number, delta: number): void {
    if (!nova) return;
    const owner = nova.owner;
    const f = this.body(owner);
    const replica = this.isReplica(owner);
    if (!f?.active || f.hp <= 0 || time >= nova.endsAt) { this.stopNova(owner); return; }
    // A stunned or frozen caster drops out of it — unless Unstoppable says nothing sticks. A
    // replica waits for the owner's own stop instead, since the hold lands on the owner's sim.
    const held = !f.unstoppable
      && (f.stunnedUntil > Date.now() || f.earthStunnedUntil > time || f.frozenUntil > time);
    if (held && !replica) { this.stopNova(owner); return; }

    const speed = NOVA_SPEED * (this.focus(owner, 'pulsar') ? PULSAR_SPEED_MULT : 1);
    const star = nova.star;
    const px = star.x, py = star.y;
    star.x = f.x; star.y = f.y;
    if (!replica) {
      const b = f.body as Phaser.Physics.Arcade.Body;
      // Off whatever stopped it: the arena's edge, or any wall a mode has put up. A bot is held in
      // from the edge by a clamp that never sets `blocked`, so stopping dead near one counts too.
      const { width: W, height: H } = this.arena;
      const least = star.trail.length > 1 ? speed * (delta / 1000) * 0.1 : -1;
      const stopX = Math.abs(star.x - px) < least, stopY = Math.abs(star.y - py) < least;
      let bounced = false;
      if (star.dx < 0 ? b.blocked.left || (stopX && star.x < 45) : b.blocked.right || (stopX && star.x > W - 45)) { star.dx = -star.dx; bounced = true; }
      if (star.dy < 0 ? b.blocked.up || (stopY && star.y < 45) : b.blocked.down || (stopY && star.y > H - 45)) { star.dy = -star.dy; bounced = true; }
      if (bounced) this.novaBounce(nova, time);
      b.setVelocity(star.dx * speed, star.dy * speed);
    } else if (Math.hypot(star.x - px, star.y - py) > 4) {
      const a = Math.atan2(star.y - py, star.x - px);
      star.dx = Math.cos(a); star.dy = Math.sin(a);
    }
    this.novaStrike(nova, star, px, py, time);

    if (nova.twin) {
      const tw = nova.twin, ox = tw.x, oy = tw.y, R = 24;
      const { width: W, height: H } = this.arena;
      tw.x += tw.dx * speed * delta / 1000;
      tw.y += tw.dy * speed * delta / 1000;
      if (tw.x < R || tw.x > W - R) { tw.dx = tw.x < R ? Math.abs(tw.dx) : -Math.abs(tw.dx); tw.x = Phaser.Math.Clamp(tw.x, R, W - R); }
      if (tw.y < R || tw.y > H - R) { tw.dy = tw.y < R ? Math.abs(tw.dy) : -Math.abs(tw.dy); tw.y = Phaser.Math.Clamp(tw.y, R, H - R); }
      this.novaStrike(nova, tw, ox, oy, time);
    }

    if (owner === 'player') {
      this.arena.setStatusIndicator('light-supernova', {
        name: 'Supernova', emoji: '🌟', color: LIGHT.gold, priority: 119, until: nova.endsAt,
        description: 'All your speed at once: bouncing off every wall and striking whatever is in the way. Press Q to stop early.',
      });
    }
  }

  /** Everything a star passed over this frame, struck once per pass. */
  private novaStrike(nova: LightNova, star: NovaStar, px: number, py: number, time: number): void {
    star.trail.push({ x: star.x, y: star.y });
    if (star.trail.length > 26) star.trail.shift();
    for (const t of [...this.targets(nova.owner)]) {
      if (!t?.active || t.hp <= 0) continue;
      if (distToSegment(t.x, t.y, px, py, star.x, star.y) > NOVA_HIT_RADIUS) continue;
      const again = time < (star.hits.get(t) ?? 0);
      star.hits.set(t, time + NOVA_REHIT_MS);
      if (again) continue;
      const hx = t.x, hy = t.y;
      t.takeDamage(NOVA_DAMAGE);
      this.fx(nova.owner).flare(hx, hy, 0.6, 11, LIGHT.pale, Math.atan2(star.dy, star.dx));
      this.fx(nova.owner).shards(hx, hy, 5, { speed: 260, angle: Math.atan2(star.dy, star.dx), spread: 0.8, size: 12, color: LIGHT.gold, depth: 10 });
      if (nova.owner === 'player' && t.hp <= 0) this.arena.recordMasteryStat('speedOLightKills', 1);
    }
  }

  /** Off a wall: one dash done. Q+ leaves every third one behind as a rail. */
  private novaBounce(nova: LightNova, time: number): void {
    const { owner, star } = nova;
    nova.dashes++;
    this.fx(owner).ring(star.x, star.y, 8, 46, LIGHT.gold, 240, 4, 8);
    this.fx(owner).shards(star.x, star.y, 5, { speed: 200, angle: Math.atan2(star.dy, star.dx), spread: 1, size: 11, depth: 9 });
    this.arena.scene.cameras.main.shake(60, 0.002);
    if (this.upgraded(owner, 'q') && nova.dashes % RAIL_EVERY_DASHES === 0) {
      this.loose.layRail(owner, nova.fromX, nova.fromY, star.x, star.y, time);
      this.relay(owner, `light-ray:${[nova.fromX, nova.fromY, star.x, star.y].map(Math.round).join(':')}`);
    }
    nova.fromX = star.x;
    nova.fromY = star.y;
  }

  private paintNovas(time: number): void {
    if (!this.playerNova && !this.npcNova) {
      if (this.novaGfx) this.novaGfx.clear();
      return;
    }
    // Under the fighters: the star burns behind the body, which stays readable in the middle of it.
    if (!this.novaGfx || !this.novaGfx.active) this.novaGfx = this.arena.scene.add.graphics().setDepth(4.5);
    const g = this.novaGfx;
    g.clear();
    for (const nova of [this.playerNova, this.npcNova]) {
      if (!nova) continue;
      const fuel = this.isReplica(nova.owner) ? 1
        : Phaser.Math.Clamp((nova.endsAt - time) / Math.max(1, nova.endsAt - nova.startedAt), 0, 1);
      const f = this.body(nova.owner);
      LightFx.drawNovaStar(g, this.col(nova.owner), f.x, f.y, nova.star.trail, fuel, this.vizT);
      if (nova.twin) LightFx.drawNovaStar(g, this.col(nova.owner), nova.twin.x, nova.twin.y, nova.twin.trail, fuel, -this.vizT, 0.85);
    }
  }

  // ── Q+ Light Rail ────────────────────────────────────────────────────────

  /** The end of a rail you are headed for — or the far one, if you are all but there already. */
  private railEnd(r: LightRail, x: number, y: number, heading: number): { x: number; y: number } {
    const a = { x: r.x1, y: r.y1 }, b = { x: r.x2, y: r.y2 };
    const forward = (r.x2 - r.x1) * Math.cos(heading) + (r.y2 - r.y1) * Math.sin(heading) >= 0;
    const [near, far] = forward ? [b, a] : [a, b];
    return Math.hypot(near.x - x, near.y - y) < 130 ? far : near;
  }

  private updateRide(owner: Owner, time: number, delta: number, driving: boolean): void {
    if (this.isReplica(owner)) return;
    const st = this.stunts[owner];
    const f = this.body(owner);
    const b = f.body as Phaser.Physics.Arcade.Body | null;
    if (!b || !f.active || f.hp <= 0) { st.ride = null; return; }
    if (st.ride) {
      const dx = st.ride.toX - f.x, dy = st.ride.toY - f.y;
      const d = Math.hypot(dx, dy);
      if (d <= RAIL_RIDE_SPEED * delta / 1000 + 6 || time >= st.ride.until) { this.railSlam(owner, time); return; }
      this.setAngle(owner, Math.atan2(dy, dx));
      b.setVelocity(dx / d * RAIL_RIDE_SPEED, dy / d * RAIL_RIDE_SPEED);
      this.fx(owner).speedLines(f.x, f.y, this.angleOf(owner), 1.1, 8, LIGHT.gold);
      return;
    }
    const rail = driving && !st.air && !st.hold && !this.novaOf(owner) ? this.loose.railAt(owner, f.x, f.y) : null;
    st.railMs = Phaser.Math.Clamp(st.railMs + (rail ? delta : -delta), 0, RAIL_ENGAGE_MS);
    if (!rail || st.railMs < RAIL_ENGAGE_MS) return;
    st.railMs = 0;
    const end = this.railEnd(rail, f.x, f.y, this.angleOf(owner));
    st.ride = { toX: end.x, toY: end.y, until: time + 1300 };
    this.fx(owner).flare(f.x, f.y, 1.2, 12, LIGHT.white, this.angleOf(owner));
  }

  /** The end of the line. Your speed comes through it untouched — unless you were redlining. */
  private railSlam(owner: Owner, time: number): void {
    const st = this.stunts[owner];
    const f = this.body(owner);
    st.ride = null;
    (f.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    const r = splashOf(f, RAIL_SLAM_RADIUS);
    this.railSlamFx(owner, f.x, f.y, r);
    this.relay(owner, `light-rail:${Math.round(f.x)}:${Math.round(f.y)}`);
    for (const t of [...this.targets(owner)]) {
      if (t.active && t.hp > 0 && !this.isSkewered(t) && Phaser.Math.Distance.Between(f.x, f.y, t.x, t.y) <= r) t.takeDamage(RAIL_SLAM_DAMAGE);
    }
    const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
    if (riders.length > 0) this.slamKebab(owner, Phaser.Math.Clamp(this.speedOf(owner) / CAR_MAX_SPEED, 0, 1));
    else if (owner === 'player' && this.arena.hasUpgrade('click') && this.carSpeed / this.maxSpeed('player') > CLICK_PLUS_DANGER_RATIO) this.wallCrash();
    if (f.active && f.hp > 0) st.hold = { from: time, until: time + BLINK_HOLD_MS, key: false };
  }

  private railSlamFx(owner: Owner, x: number, y: number, r: number): void {
    this.fx(owner).boom(x, y, r, { color: LIGHT.amber, shards: 16 });
    this.arena.scene.cameras.main.shake(240, 0.008);
  }

  /** Click+ Redline: into a wall past three quarters of the meter. */
  private wallCrash(): void {
    const { player, scene } = this.arena;
    player.takeDamage(CLICK_PLUS_WALL_DAMAGE);
    this.pfx.boom(player.x, player.y, 78, { color: LIGHT.red, shards: 12 });
    scene.cameras.main.shake(200, 0.007);
    this.carSpeed = 0;
    this.updateDangerVignette(0);
  }

  /** Online replay of what the peer's sim decided. Coordinates ride in the id and mirror here. */
  replayNet(id: string, _tx: number, _ty: number): void {
    const [head, ...rest] = id.split(':');
    const n = rest.map((v) => Number(v) || 0);
    const time = this.arena.scene.time.now;
    const mx = (x: number): number => this.arena.width - x;
    const npc = this.arena.npc;
    switch (head) {
      case 'light-air': this.startAir('npc', time, Phaser.Math.Clamp(n[0], 200, 3000)); break;
      case 'light-land': this.endAir('npc'); this.blastFx('npc', Phaser.Math.Clamp(n[0], 20, 400), n[1] > 0); break;
      case 'light-bomb': this.loose.dropBomb('npc', mx(n[0]), n[1], this.liftOf('npc', time), time); break;
      case 'light-photon': this.loose.summon('npc', n[0] > 0, time); this.npcAvatar?.play('clap'); this.nfx.ring(npc.x, npc.y, 10, 60, LIGHT.pale, 320, 4, 8); break;
      case 'light-ray': this.loose.layRail('npc', mx(n[0]), n[1], mx(n[2]), n[3], time); break;
      case 'light-rail': this.railSlamFx('npc', mx(n[0]), n[1], RAIL_SLAM_RADIUS); break;
      case 'light-nova-stop': this.stopNova('npc'); break;
    }
  }

  /**
   * Ruin's FormRevert contract. A Supernova is a state, not a body — nothing here is a form,
   * and car-mode is held on the mouse rather than cast, so breaking it would last one frame.
   */
  revertForms(f: Fighter): string[] {
    void f;
    return [];
  }

  /** An upgrade read for either side: the player's own loadout, or the opponent's. */
  private upgraded(owner: 'player' | 'npc', slot: string): boolean {
    return owner === 'player' ? this.arena.hasUpgrade(slot) : this.arena.hasNpcUpgrade(slot);
  }

  // ── Mastery — Killer Kebab ───────────────────────────────────────────────

  private hasKebab(): boolean {
    return this.arena.masteryBindFor('shift') === 'killer-kebab';
  }

  /** Ability-bar fill: full while the lance is still enhanced, otherwise the recharge. */
  getKebabCooldownRatio(time: number): number {
    if (time < this.kebabWindowUntil) return 1;
    return Math.min(1, (time - this.kebabLastCastAt) / KEBAB_COOLDOWN_MS);
  }

  private tryCastKebab(time: number): void {
    if (time - this.kebabLastCastAt < KEBAB_COOLDOWN_MS) return;
    this.kebabLastCastAt = time;
    this.kebabWindowUntil = time + KEBAB_WINDOW_MS;
    this.arena.broadcastMasteryCast('killer-kebab');
    this.flashKebabEnhance('player');
  }

  /** Online replay: the remote light player enhanced their lance. */
  doNpcKillerKebab(): void {
    this.npcKebabWindowUntil = this.arena.scene.time.now + KEBAB_WINDOW_MS;
    this.flashKebabEnhance('npc');
  }

  /** Gold flare + orbiting sparks announcing the enhanced lance. */
  private flashKebabEnhance(owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const angle = owner === 'player' ? this.carAngle : this.npcCarAngle;
    const fx = this.fx(owner);
    this.avatar(owner)?.play('flex');
    fx.flare(caster.x, caster.y, 1.1, 12, KEBAB_COLOR, angle);
    fx.ring(caster.x, caster.y, 14, 62, KEBAB_COLOR, 420, 5, 9);
    fx.shards(caster.x, caster.y, 8, { speed: 220, size: 15, color: KEBAB_COLOR, depth: 11 });
  }

  private isSkewered(f: Fighter): boolean {
    return this.kebabRiders.some((r) => r.fighter === f) || this.npcKebabRiders.some((r) => r.fighter === f);
  }

  /** Impale `target` on `owner`'s lance. Returns false when the lance is already full. */
  private trySkewer(time: number, owner: 'player' | 'npc', target: Fighter): boolean {
    const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
    if (riders.length >= KEBAB_MAX_RIDERS) return false;
    if (this.isSkewered(target)) return false;

    riders.push({ fighter: target, until: time + KEBAB_CARRY_MS });
    target.skeweredUntil = time + KEBAB_CARRY_MS;
    // Re-applied in short bursts every frame by updateKebab, so releasing early frees them
    // without having to clear a disarm that might not be ours.
    target.applyDisarm(250);

    // Going on the spit: a gold flare at the point of entry and shards off the far side.
    const fxo = this.fx(owner);
    fxo.flare(target.x, target.y, 0.9, 12, KEBAB_COLOR);
    fxo.shards(target.x, target.y, 6, {
      speed: 200, angle: owner === 'player' ? this.carAngle : this.npcCarAngle, spread: 1.2,
      size: 13, color: KEBAB_COLOR, depth: 11,
    });
    return true;
  }

  private updateKebab(time: number, owner: 'player' | 'npc'): void {
    const isPlayer = owner === 'player';
    const riders = isPlayer ? this.kebabRiders : this.npcKebabRiders;
    if (riders.length === 0) return;

    const caster = isPlayer ? this.arena.player : this.arena.npc;
    if (!caster.active || caster.hp <= 0) { this.clearKebab(owner); return; }

    const angle = isPlayer ? this.carAngle : this.npcCarAngle;
    const ratio = Phaser.Math.Clamp((isPlayer ? this.carSpeed : this.npcCarSpeed) / CAR_MAX_SPEED, 0, 1);
    const body = caster.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.up || body.blocked.down || body.blocked.left || body.blocked.right) {
      this.slamKebab(owner, ratio);
      return;
    }

    // Riders hang off the shaft in the order they were speared, nose to tail.
    for (let i = riders.length - 1; i >= 0; i--) {
      const r = riders[i];
      if (!r.fighter.active || r.fighter.hp <= 0) { this.dropRider(owner, i, false); continue; }
      if (time >= r.until) { this.dropRider(owner, i, true); continue; }

      const dist = KEBAB_FIRST_OFFSET + i * KEBAB_RIDER_SPACING;
      const rx = caster.x + Math.cos(angle) * dist;
      const ry = caster.y + Math.sin(angle) * dist;
      const rb = r.fighter.body as Phaser.Physics.Arcade.Body;
      r.fighter.setPosition(rx, ry);
      rb.reset(rx, ry);
      r.fighter.skeweredUntil = r.until;
      r.fighter.applyDisarm(250);
    }
    // The spit and every spike on it are painted in paintWorld from exactly this state.
    void ratio;
  }

  /** Remove one rider without a wall slam. `timedOut` distinguishes the 12s slide-off. */
  private dropRider(owner: 'player' | 'npc', index: number, timedOut: boolean): void {
    const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
    const r = riders[index];
    if (!r) return;
    riders.splice(index, 1);
    r.fighter.skeweredUntil = 0;
    if (timedOut && r.fighter.active && r.fighter.hp > 0) {
      this.fx(owner).shards(r.fighter.x, r.fighter.y, 4, { speed: 130, size: 11, color: KEBAB_COLOR, depth: 11 });
    }
  }

  /** Ram a wall: every rider is torn off the lance, harder the more speed was banked. */
  private slamKebab(owner: 'player' | 'npc', ratio: number): void {
    const { scene } = this.arena;
    const riders = owner === 'player' ? this.kebabRiders : this.npcKebabRiders;
    if (riders.length === 0) return;
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const dmg = KEBAB_BASE_DAMAGE + Math.round(KEBAB_MAX_BONUS_DAMAGE * ratio * ratio);

    const fx = this.fx(owner);
    for (const r of riders) {
      const f = r.fighter;
      f.skeweredUntil = 0;
      if (!f.active || f.hp <= 0) continue;
      const hx = f.x, hy = f.y;
      f.takeDamage(dmg);
      // Torn off the spit against a wall — the whole rider comes apart into light.
      fx.boom(hx, hy, 60 + ratio * 40, {
        color: mixColor(KEBAB_COLOR, LANCE_COLOR_FAST, ratio), shards: 8 + Math.round(ratio * 8), mark: false,
      });
      const fb = f.body as Phaser.Physics.Arcade.Body | null;
      if (fb && !f.knockbackImmune) {
        const away = Math.atan2(f.y - caster.y, f.x - caster.x);
        fb.setVelocity(Math.cos(away) * 180, Math.sin(away) * 180);
      }
    }
    if (owner === 'player') this.kebabRiders = []; else this.npcKebabRiders = [];

    fx.flare(caster.x, caster.y, 1.3, 12, LANCE_COLOR_FAST, owner === 'player' ? this.carAngle : this.npcCarAngle);
    fx.ring(caster.x, caster.y, 16, 90, LANCE_COLOR_FAST, 400, 5, 9);
    scene.cameras.main.shake(220, 0.006 + ratio * 0.004);
    // The impact eats all your speed, and any boost that would hand it straight back.
    this.setSpeed(owner, 0);
    if (owner === 'player') this.carBoostUntil = 0; else this.npcCarBoostUntil = 0;
  }

  // ── Input ────────────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const { player, eKey, rKey, fKey, qKey } = this.arena;
    const playerCtx = this.arena.buildPlayerContext(mouseX, mouseY);
    this.lastAimX = mouseX;
    this.lastAimY = mouseY;

    // Click: a sun blast on the press. Keep holding and it becomes the lance (car-mode).
    const down = pointer.leftButtonDown();
    if (down && this.clickAt < 0) {
      this.clickAt = time;
      if (!this.playerNova && player.castAbility('light-lance', playerCtx)) {
        this.fireBlast('player', Math.atan2(mouseY - player.y, mouseX - player.x));
      }
    } else if (!down) {
      this.clickAt = -1;
    }
    if (down && !this.lanceHeld && time - this.clickAt >= LANCE_HOLD_MS) {
      this.lanceHeld = true;
      player.setScale(0.5);
      if (this.carSpeed < 40) {
        this.carAngle = Math.atan2(mouseY - player.y, mouseX - player.x);
      }
      // Folding down into car-mode: the lance comes out and the body compresses behind it.
      this.pfx.flare(player.x, player.y, 0.8, 11, LIGHT.pale, this.carAngle);
      this.pfx.speedLines(player.x, player.y, this.carAngle, 0.9);
      this.playerAvatar?.play('punch', this.carAngle);
    } else if (!down && this.lanceHeld) {
      this.lanceHeld = false;
      player.setScale(1);
      this.lanceView = null;
      // Standing back up: the stored light escapes as a puff of shards.
      this.pfx.shards(player.x, player.y, 5, {
        speed: 120, size: 10, color: LIGHT.pale, depth: 9,
      });
    }

    // Mastery — Killer Kebab.
    const kebab = this.arena.masteryActive ? this.hasKebab() : null;
    if (kebab) {
      const kk = this.arena.masteryKey;
      if (Phaser.Input.Keyboard.JustDown(kk)) this.tryCastKebab(time);
    }

    // E: Blink — held still for a second to turn round, speed kept. E+ Steam Charge: hold on for more.
    if (Phaser.Input.Keyboard.JustDown(eKey)) {
      const st = this.stunts.player;
      if (this.blinkCharges > 0 && !this.playerNova && !st.hold && !st.ride) {
        this.blinkCharges--;
        this.blinkRechargeQueue.push(time + this.blinkRechargeMs());
        this.startHold('player', time, this.arena.hasUpgrade('e'));
      }
    }

    // R: Prism Ramp. R+ Solar Bombs: in the air it slams you down instead.
    if (Phaser.Input.Keyboard.JustDown(rKey)) {
      if (this.stunts.player.air && this.arena.hasUpgrade('r')) {
        this.land('player', time);
      } else if (!this.playerNova && !this.stunts.player.ride && player.castAbility('prism-ramp', playerCtx)) {
        this.placeRamp('player', player.x, player.y, this.lanceHeld ? this.carAngle : Math.atan2(mouseY - player.y, mouseX - player.x));
      }
    }

    // F: Light Trick
    if (Phaser.Input.Keyboard.JustDown(fKey)) {
      if (!this.playerNova && !this.tryPerfect(time) && player.castAbility('light-trick', playerCtx)) this.trick('player', time);
    }

    // Q: Supernova — every bit of speed at once. Q again stops early.
    if (Phaser.Input.Keyboard.JustDown(qKey)) {
      if (this.playerNova) {
        this.stopNova('player');
      } else {
        const speed = this.playerSpeedNow();
        if (speed < NOVA_MIN_SPEED) {
          // Nothing to convert: refused here, so the charge isn't spent on a quarter-second flash.
          this.pfx.steam(player.x, player.y - 20, 0);
        } else if (player.castAbility('light-supernova', playerCtx)) {
          this.startNova('player', time, this.novaMsFor('player', speed));
        }
      }
    }
  }
}
