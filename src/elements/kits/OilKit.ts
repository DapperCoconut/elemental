import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import {
  ArmGesture, OilAvatar, OilCoat, OilColorFn, OilFx, oilFlame, OIL, laserGun, laserGunMuzzle,
} from './OilVisuals';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { AmberFx } from './skins/AmberFx';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui/Theme';

// ── Oil Mastery constants ────────────────────────────────────────────────────

/** Drone Fleet: the four airframes the workshop can be set to build. */
type FleetKind = 'base' | 'medi' | 'bruiser' | 'rocket';
const FLEET_KINDS: FleetKind[] = ['base', 'medi', 'bruiser', 'rocket'];
const FLEET_NAMES: Record<FleetKind, string> = {
  base: 'Base Drones', medi: 'Medi Drones', bruiser: 'Bruiser Drones', rocket: 'Rocket Drones',
};
/** Fleet dial radius, in screen px. */
const FLEET_DIAL_R = 34;
/** Base fleet drones: rotor contact. */
const ROTOR_DAMAGE = 3;
const ROTOR_CD_MS = 400;
/** Medi drones: a small heal burst this often while on station; their laser hits for less. */
const MEDI_BURST_MS = 4000;
const MEDI_BURST_HEAL = 4;
const MEDI_LASER_DAMAGE = 2;
/** Green (medi-shot) puddles heal their owner this much every half second. */
const GREEN_PUDDLE_HEAL = 2;
/** Bruiser drones hit harder than a Gasoline Bash-Drone. */
const BRUISER_DAMAGE = 14;
/** Rocket drones: two rockets per airframe, a small blast each; a rocket landing on your puddle blows it. */
const ROCKET_SHOTS = 2;
const ROCKET_DAMAGE = 8;
const ROCKET_RADIUS = 56;
const PUDDLE_BLAST_DAMAGE = 12;
const PUDDLE_BLAST_RADIUS = 80;

// ── F: the Shredder ─────────────────────────────────────────────────────────
/** How far it is thrown at most, and how long it stands. */
const SHREDDER_THROW = 150;
const SHREDDER_MS = 5000;
/** Half-extents of the chipper's box (along its facing, across it). */
const SHREDDER_HALF_L = 30;
const SHREDDER_HALF_W = 18;
/** Odds a shredded shot drops a puddle / a scrap pile. */
const SHRED_PUDDLE_CHANCE = 0.5;
const SHRED_SCRAP_CHANCE = 0.25;
/** F+: driving time from a drone-laser hit, and the extensions. */
const SHREDDER_DRIVE_MS = 5000;
const SHREDDER_EXTEND_MS = 3000;
const SHREDDER_DRIVE_CAP_MS = 15000;
const SHREDDER_SPEED = 150;
const SHREDDER_BITE_DMG = 5;
const SHREDDER_BITE_MS = 300;
/** A scrap pile lies this long, and is pulled to its owner from this close. */
const SCRAP_MS = 10000;
const SCRAP_MAGNET = 90;

// ── Q: the train ────────────────────────────────────────────────────────────
const TRAIN_MS = 7000;
/** Each puddle slurped up by the locomotive. */
const TRAIN_SLURP_MS = 1000;
const TRAIN_SLURP_SPEED = 0.1;
const TRAIN_SLURP_DMG = 0.2;
type ConvoyKind = 'oil' | 'gunner' | 'shredder' | 'rocket';

/** Which arm gesture the opponent's rig plays when the NPC lands each ability. */
const NPC_GESTURES: Record<string, ArmGesture> = {
  'drone-command': 'punch',
  'barrel-roll': 'sweep',
  'drone-destroy': 'punch',
  'shield-gen': 'sweep',
  'train-morph': 'raise',
};

const TURRET_COOLDOWN_MS = 20000;
const TURRET_DURATION_MS = 10000;
const TURRET_MAX_HP = 50;
/** Body radius — still larger than the player's 22 so it screens them while mounted. */
const TURRET_RADIUS = 24;
/** Enemy projectiles touching the turret body hit it instead of flying on. */
const TURRET_BLOCK_RADIUS = TURRET_RADIUS + 4;
/** One loaded drone fires this often; n drones fire n times as fast. */
const TURRET_PER_DRONE_MS = 600;
/** The online mirror has no drone list, so it fires at the old full-rack rate. */
const TURRET_FIRE_INTERVAL_MS = 100;
const TURRET_LASER_DAMAGE = 2;
const TURRET_LASER_RADIUS = 20;
const TURRET_FIST_DAMAGE = 7;
const TURRET_COLOR = OIL.teal;

// ── Click: the arm laser ─────────────────────────────────────────────────────

/** Hold Click: one hitscan shot this often. */
const ARM_LASER_INTERVAL_MS = 110;
const ARM_LASER_DAMAGE = 2;
/** Focuses: how much longer the gun waits between shots. */
const SWARM_ARM_INTERVAL = 2;
const EXPRESS_ARM_INTERVAL = 1.65;
/** Swarm focus: extra airframes, and how long one takes to build with the button held. */
const SWARM_EXTRA_DRONES = 3;
const SWARM_BUILD_MS = 500;
/** Wildfire and Express: the most drones either can keep up. */
const FEW_DRONES = 3;
/** Wildfire focus: what a lit puddle's tick and the burn it leaves are worth. */
const WILDFIRE_PUDDLE_TICK = 3;
const WILDFIRE_BURN_TICK = 5;
/** Express focus: how long the train runs, and how fast and hard it starts. */
const EXPRESS_TRAIN_MS = 10000;
const EXPRESS_TRAIN_SPEED = 1.3;
const EXPRESS_TRAIN_DMG = 1.5;
const ARM_LASER_RANGE = 560;
/** An oil puddle's reach and how long it stands (the codex previews read these too). */
export const OIL_PUDDLE_RADIUS = 60;
export const OIL_PUDDLE_MS = 18000;
/** Each shot's heat, on a 0–1 gauge: 22 shots (≈2.4s held) to overheat from cold. */
const ARM_HEAT_PER_SHOT = 0.046;
/** Heat bled per second once the trigger has been off for `ARM_COOL_DELAY_MS`. */
const ARM_COOL_PER_S = 0.5;
const ARM_COOL_DELAY_MS = 220;
/** Overheated: locked out this long while the gauge drains to empty. */
const ARM_OVERHEAT_MS = 2200;
/** Click+: the cook-off blast round the wearer. */
const ARM_OVERHEAT_BLAST_R = 110;
const ARM_OVERHEAT_BLAST_DMG = 16;
/** Bot: lets go of the trigger at this heat, and picks it up again once cooled to the second. */
const NPC_ARM_REST_AT = 0.85;
const NPC_ARM_RESUME_AT = 0.25;

// ── Arena API ────────────────────────────────────────────────────────────────

export interface OilArenaApi {
  get player(): Fighter;
  get npc(): Fighter;
  get scene(): Phaser.Scene;
  get pointer(): Phaser.Input.Pointer;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  get wKey(): Phaser.Input.Keyboard.Key;
  get aKey(): Phaser.Input.Keyboard.Key;
  get sKey(): Phaser.Input.Keyboard.Key;
  get dKey(): Phaser.Input.Keyboard.Key;
  get projectiles(): Phaser.Physics.Arcade.Group;
  /** The player's enemies: `[npc]` in a duel, the husks in an Invasion. */
  get enemies(): Fighter[];
  get isInvasion(): boolean;
  isTargetable(f: Fighter): boolean;
  /** The opponent is driven by the local AI rather than replayed from a peer. */
  readonly npcAutonomous: boolean;
  get nukeChanneling(): boolean;
  set nukeChanneling(v: boolean);
  get nukeChannelEnd(): number;
  set nukeChannelEnd(v: number);
  get npcNukeChanneling(): boolean;
  set npcNukeChanneling(v: boolean);
  get npcNukeChannelEnd(): number;
  set npcNukeChannelEnd(v: number);
  hasUpgrade(slot: string): boolean;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  damagePlayerTargets(cx: number, cy: number, radius: number, damage: number, color: number): void;
  /** Same AoE as damagePlayerTargets, but reports what it hit and what it killed. */
  damagePlayerTargetsCounted(
    cx: number, cy: number, radius: number, damage: number, color: number,
  ): { hits: number; kills: number };
  damageNpcTarget(cx: number, cy: number, radius: number, damage: number): void;
  pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number;
  getSceneWidth(): number;
  getSceneHeight(): number;
  /** True only when the player is oil AND Oil Mastery is switched on. */
  get masteryActive(): boolean;
  /** Mastery enhancement id bound over the given ability slot, or null if that slot is unchanged. */
  masteryBindFor(slot: string): string | null;
  /** Online: broadcast a bindable mastery cast so the peer's sim replays it. */
  broadcastMasteryCast(enhId: string): void;
  recordMasteryStat(key: string, amount: number): void;
  /** Skins: maps an oil visual color through the owner's skin. */
  oilColor(owner: 'player' | 'npc', base: number): number;
  /** Skins: the equipped skin id for that owner, or null. */
  skinId(owner: 'player' | 'npc'): string | null;
}

// ── Internal types ───────────────────────────────────────────────────────────

/**
 * One quadcopter. The art lives in the drone's own Graphics and is drawn in local space, so
 * every tween, distance check and `.x`/`.y` read works exactly as it did on the old plain
 * circle while the body itself is a rotor-blurred chassis instead of a dot.
 */
/**
 * Gasoline perk (divine): the workshop sometimes turns out a special instead of a standard
 * airframe. Every kind still orbits, still spends shots and still dies at zero — what changes
 * is what it does with a shot, and what a Drone Destroy leaves of it.
 */
type DroneKind = 'standard' | 'med' | 'bash' | 'blast' | 'prime' | 'medi' | 'rocket';

/** Roll table for the specials. Whatever is left over is a standard drone. */
const GASOLINE_ODDS: Array<{ kind: DroneKind; chance: number }> = [
  { kind: 'med', chance: 0.14 },
  { kind: 'bash', chance: 0.14 },
  { kind: 'blast', chance: 0.14 },
  { kind: 'prime', chance: 0.08 },
];
const DRONE_KIND_TAG: Record<DroneKind, string> = {
  standard: '🛩️ Drone',
  med: '💊 Med-Drone',
  bash: '🥊 Bash-Drone',
  blast: '💣 Blast-Drone',
  prime: '⭐ Drone-Prime',
  medi: '💚 Medi-Drone',
  rocket: '🚀 Rocket-Drone',
};
/** Drone Fleet: the airframe each dial setting builds. */
const FLEET_DRONE: Record<FleetKind, DroneKind> = {
  base: 'standard', medi: 'medi', bruiser: 'bash', rocket: 'rocket',
};
const MED_DRONE_HPS = 2;
const BASH_DRONE_DAMAGE = 10;
const BASH_DRONE_KNOCKBACK = 620;
const BASH_DRONE_KNOCK_MS = 220;
const BASH_DRONE_MS = 420;
const BLAST_DRONE_DAMAGE = 10;

/** One side's arm laser. Times are scene-clock ms. */
interface ArmGun {
  heat: number;
  lastShotAt: number;
  /** Overheated until then (0 = not). */
  ventUntil: number;
  /** Last frame the trigger was held — drives the raised-gun pose and holds off cooling. */
  triggerAt: number;
  /** 0–1 recoil, kicked to 1 by a shot. */
  kick: number;
  /** Shots fired this match — rides in the relay id so the online dedupe never eats one. */
  shots: number;
  /** Bot: resting the trigger to cool (hysteresis between NPC_ARM_REST_AT and NPC_ARM_RESUME_AT). */
  resting: boolean;
  steamAccum: number;
  gfx: Phaser.GameObjects.Graphics | null;
}

function makeArmGun(): ArmGun {
  return { heat: 0, lastShotAt: -Infinity, ventUntil: 0, triggerAt: -Infinity, kick: 0, shots: 0, resting: false, steamAccum: 0, gfx: null };
}

interface Drone {
  gfx: Phaser.GameObjects.Graphics;
  shotsLeft: number;
  /** Magazine size, so the pip strip can show spent rounds as well as loaded ones. */
  maxShots: number;
  orbitAngle: number;
  /** Where the camera lens is pointing — the foe while orbiting, the cursor while firing. */
  aim: number;
  /** Rotor phase, advanced every frame. */
  spin: number;
  /** R+ Overclock has taken this drone over: teal shell, arcing containment. */
  overcharged: boolean;
  meleeCooldownUntil: number;
  healCdUntil: number;
  owner: 'player' | 'npc';
  /** Gasoline: which special this one rolled, or 'standard'. */
  kind: DroneKind;
  /** Med-Drone: fractional HP carried between frames so 2 HP/s is exactly 2 HP/s. */
  healAccum: number;
  /** While this is in the future the drone is flying itself — the orbit lets go of it. */
  busyUntil: number;
}

interface OilPuddle {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  expiresAt: number;
  ignited: boolean;
  igniteTickAccum: number;
  radius: number;
  /** Fixes this pool's rim wobble and film drift so a field of puddles doesn't pulse in sync. */
  seed: number;
  owner: 'player' | 'npc';
  /** Shot by a Medi-Drone: heals its owner while they stand in it (and can still be lit). */
  green: boolean;
  healAccum: number;
  /** Laid by the train itself — the locomotive never slurps up its own spill. */
  trainLaid: boolean;
}

/** F: the Shredder — a wood chipper thrown out in front of you. */
interface Shredder {
  gfx: Phaser.GameObjects.Graphics;
  owner: 'player' | 'npc';
  x: number;
  y: number;
  /** Facing (the long axis); the mouth faces along it. */
  angle: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** 0–1 through the throw; it shreds only once it has landed. */
  fly: number;
  /** Standing (or parked) until then. */
  expiresAt: number;
  /** F+: driving until then (0 = not driving). */
  driveUntil: number;
  biteAccum: number;
  /** Visual: the drums' phase, spun faster while chewing or driving. */
  chew: number;
  /** Visual: kicked to 1 by each shred. */
  jolt: number;
}

/** A pile of scrap from the Shredder: walk over it for an instant drone. */
interface ScrapPile {
  gfx: Phaser.GameObjects.Graphics;
  owner: 'player' | 'npc';
  x: number;
  y: number;
  expiresAt: number;
  seed: number;
}

/** A rocket in flight — a Rocket-Drone's, the turret's or the convoy's. */
interface OilRocket {
  gfx: Phaser.GameObjects.Graphics;
  owner: 'player' | 'npc';
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  radius: number;
  smokeAccum: number;
}

interface OilBarrel {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  distTraveled: number;
  lastPuddleDist: number;
  owner: 'player' | 'npc';
  active: boolean;
  /** E+ Barrel Roll: the caster is standing on it right now (E still held). */
  ridden: boolean;
  rideDustAccum: number;
  /** Radians of drum rotation, so the staves scroll and the barrel visibly rolls. */
  roll: number;
  /** Where the last skid mark was laid, so the track is continuous rather than dotted. */
  trailX: number;
  trailY: number;
  trailAccum: number;
}

interface TrainSegment {
  x: number;
  y: number;
  lastHitAt: number;
  /** Heading of this car, so wheels, hopper and coupling all point down the track. */
  angle: number;
}

// ── OilKit ───────────────────────────────────────────────────────────────────

export class OilKit {
  private arena: OilArenaApi;

  // ── Visuals ─────────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a future skin recolours one side. */
  private readonly pcol: OilColorFn;
  private readonly ncol: OilColorFn;
  private readonly pfx: OilFx;
  private readonly nfx: OilFx;
  /** The oil character rig (crude hands, lamp eyes, wellhead/stacks) for each oil fighter. */
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  /** The Oily coating, built for whichever fighter is currently wearing the debuff. */
  private playerCoat: OilCoat | null = null;
  private npcCoat: OilCoat | null = null;
  /** Drone Fleet mastery passive: the airframe dial (screen space) and its label. */
  private fleetGfx: Phaser.GameObjects.Graphics | null = null;
  private fleetText: Phaser.GameObjects.Text | null = null;
  /** Kept across matches on purpose — the workshop stays set to what you last built. */
  private fleetKind: FleetKind = 'base';
  private fleetDialRot = 0;
  private fleetDialDown = false;
  private wheelBound = false;
  /** Seconds since reset — drives every surface that ripples rather than tweens. */
  private worldT = 0;
  private projTrailAccum = 0;
  /** Last known aim, cached in handleInput so update() can steer the rig and the drones. */
  private lastMouseX = 0;
  private lastMouseY = 0;
  /** 0–1 barrel heat on the turret, decaying between bursts so sustained fire glows. */
  private turretHeat = 0;
  private turretRecoil = 0;

  // Drones
  private playerDrones: Drone[] = [];
  private npcDrones: Drone[] = [];
  /** Gasoline — Bash-Drone shoves, enforced per frame the way every knockback here is. */
  private droneKnocks = new Map<Fighter, { vx: number; vy: number; until: number }>();

  // F: the Shredder, one per side, and the scrap it throws out
  private shredders: Record<'player' | 'npc', Shredder | null> = { player: null, npc: null };
  private scraps: ScrapPile[] = [];
  private rockets: OilRocket[] = [];

  // Overdrive (legacy Q)
  private playerOverdriveActive = false;
  private playerOverdriveEnd = 0;
  private playerOverdriveAngle = 0;
  private playerOverdriveTickAccum = 0;
  private playerOverdriveGfx: Phaser.GameObjects.Graphics | null = null;
  private playerOverdriveDroneCount = 0;
  private npcOverdriveActive = false;
  private npcOverdriveEnd = 0;
  private npcOverdriveAngle = 0;
  private npcOverdriveTickAccum = 0;
  private npcOverdriveGfx: Phaser.GameObjects.Graphics | null = null;

  // Oil puddles
  private playerOilPuddles: OilPuddle[] = [];
  private npcOilPuddles: OilPuddle[] = [];

  // Click: the arm laser, one per side
  private guns: Record<'player' | 'npc', ArmGun> = { player: makeArmGun(), npc: makeArmGun() };

  // Right-click hold detection (drones)
  private pointerWasDown = false;
  private pointerDownAt = 0;
  private holdDroneAccum = 0;
  private holdModeActive = false;
  private playerCommandCooldownUntil = 0;

  // Drone orbit shared angles
  private playerDroneBaseAngle = 0;
  private npcDroneBaseAngle = 0;

  // Barrel (E revamp)
  private playerBarrel: OilBarrel | null = null;
  private npcBarrel: OilBarrel | null = null;

  /**
   * Drones that have left the orbit — a kamikaze run or an Overclock volley. They are no
   * longer in the owner's array, so nothing else would repaint them and their rotors would
   * freeze mid-flight; this list is what keeps them animating until they detonate.
   */
  private detachedDrones: Drone[] = [];

  // Turret (Oil Mastery)
  private turretLastCastAt = -Infinity;
  private turret: {
    gfx: Phaser.GameObjects.Graphics;
    x: number;
    y: number;
    hp: number;
    expiresAt: number;
    mounted: boolean;
    /** Milliseconds banked toward the next laser pulse while click is held. */
    fireAccum: number;
    /** The drones built into it — each fires its own kind of round, in turn. */
    rack: DroneKind[];
    rackIdx: number;
  } | null = null;
  /** Online mirror: the opponent's Turret replayed on this victim sim (auto-fires at the local player). */
  private npcTurret: {
    gfx: Phaser.GameObjects.Graphics;
    x: number; y: number; hp: number; expiresAt: number; mounted: boolean; fireAccum: number;
  } | null = null;

  // Train Morph (Q revamp)
  private playerTrainActive = false;
  private playerTrainEndsAt = 0;
  private playerTrainDirX = 1;
  private playerTrainDirY = 0;
  private playerTrainSegments: TrainSegment[] = [];
  private playerTrainPosHistory: { x: number; y: number }[] = [];
  private playerTrainPuddleAccum = 0;
  private playerTrainHitAccum = 0;
  private playerTrainDamageMult = 1;
  private playerTrainGfx: Phaser.GameObjects.Graphics | null = null;
  private trainSpeedBonus = 1;
  private trainDamageMult = 1;
  /** Q+ Convoy: the two special cars rolled for this run (the oil car is always last). */
  private convoy: ConvoyKind[] = [];
  private convoyAcc: Record<ConvoyKind, number> = { oil: 0, gunner: 0, shredder: 0, rocket: 0 };
  /** Gunner car's barrel heading, for the art. */
  private convoyGunAim = 0;

  // Oily burn tracking
  private npcOilyBurnAccum = 0;
  private playerOilyBurnAccum = 0;

  constructor(arena: OilArenaApi) {
    this.arena = arena;
    // Built in the constructor body, not as field initializers, so both see the injected arena.
    this.pcol = (base) => arena.oilColor('player', base);
    this.ncol = (base) => arena.oilColor('npc', base);
    this.pfx = new OilFx(arena.scene, this.pcol);
    this.nfx = new OilFx(arena.scene, this.ncol);
  }

  reset(): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    if (this.playerCoat) { this.playerCoat.destroy(); this.playerCoat = null; }
    if (this.npcCoat) { this.npcCoat.destroy(); this.npcCoat = null; }
    this.fleetGfx?.destroy(); this.fleetGfx = null;
    this.fleetText?.destroy(); this.fleetText = null;
    this.fleetDialDown = false;
    this.arena.scene.input?.off('wheel', this.onWheel);
    this.wheelBound = false;
    this.worldT = 0;
    this.projTrailAccum = 0;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.turretHeat = 0;
    this.turretRecoil = 0;

    // Destroy all sprites
    for (const d of this.playerDrones) d.gfx.destroy();
    for (const d of this.npcDrones) d.gfx.destroy();
    this.playerDrones = [];
    this.npcDrones = [];
    this.droneKnocks.clear();

    for (const p of this.playerOilPuddles) p.gfx.destroy();
    for (const p of this.npcOilPuddles) p.gfx.destroy();
    this.playerOilPuddles = [];
    this.npcOilPuddles = [];

    for (const o of ['player', 'npc'] as const) { this.shredders[o]?.gfx.destroy(); this.shredders[o] = null; }
    for (const sc of this.scraps) sc.gfx.destroy();
    this.scraps = [];
    for (const r of this.rockets) r.gfx.destroy();
    this.rockets = [];

    if (this.playerOverdriveGfx) { this.playerOverdriveGfx.destroy(); this.playerOverdriveGfx = null; }
    if (this.npcOverdriveGfx) { this.npcOverdriveGfx.destroy(); this.npcOverdriveGfx = null; }
    this.playerOverdriveActive = false;
    this.npcOverdriveActive = false;

    if (this.playerBarrel) { this.playerBarrel.gfx.destroy(); this.playerBarrel = null; }
    if (this.npcBarrel) { this.npcBarrel.gfx.destroy(); this.npcBarrel = null; }

    for (const d of this.detachedDrones) d.gfx.destroy();
    this.detachedDrones = [];

    this.clearTurret();
    this.clearNpcTurret();
    this.turretLastCastAt = -Infinity;
    // droneArmorMult is rewritten every frame by updateDroneArray, and a freshly
    // built Player already defaults to 1 — reset() runs before this match's Player exists.

    this.clearTrain();
    for (const g of Object.values(this.guns)) g.gfx?.destroy();
    this.guns = { player: makeArmGun(), npc: makeArmGun() };
    this.pointerWasDown = false;
    this.holdDroneAccum = 0;
    this.holdModeActive = false;
    this.playerCommandCooldownUntil = 0;
    this.playerDroneBaseAngle = 0;
    this.npcDroneBaseAngle = 0;
    this.npcOilyBurnAccum = 0;
    this.playerOilyBurnAccum = 0;
    this.trainSpeedBonus = 1;
    this.trainDamageMult = 1;
    this.convoy = [];
  }

  // ── Public accessors ──────────────────────────────────────────────────────

  getPlayerDroneCount(): number { return this.playerDrones.length; }
  getNpcDroneCount(): number { return this.npcDrones.length; }
  /** The most drones a side can keep up: six for a player, four for a bot, more or fewer by focus. */
  droneCap(owner: 'player' | 'npc'): number {
    if (this.arena.hasFocus(owner, 'oil-wildfire') || this.arena.hasFocus(owner, 'oil-express')) return FEW_DRONES;
    return (owner === 'player' ? 6 : 4) + (this.arena.hasFocus(owner, 'oil-swarm') ? SWARM_EXTRA_DRONES : 0);
  }
  private armInterval(owner: 'player' | 'npc'): number {
    return ARM_LASER_INTERVAL_MS * (this.arena.hasFocus(owner, 'oil-swarm') ? SWARM_ARM_INTERVAL
      : this.arena.hasFocus(owner, 'oil-express') ? EXPRESS_ARM_INTERVAL : 1);
  }
  isPlayerOverdriving(): boolean { return this.playerOverdriveActive; }
  isPlayerTrainActive(): boolean { return this.playerTrainActive; }

  getPlayerSpeedMult(): number {
    const time = this.arena.scene.time.now;
    let mult = 1;
    // Train bonus
    if (this.playerTrainActive) mult *= this.trainSpeedBonus;
    // Puddle slow on player
    if (this.npcOilPuddles.some(p => Phaser.Math.Distance.Between(p.x, p.y, this.arena.player.x, this.arena.player.y) <= p.radius)) {
      mult *= 0.8;
    }
    // Oily slow
    const player = this.arena.player;
    if (player.oilyUntil > time) mult *= 0.75;
    return mult;
  }

  getNpcSpeedMult(): number {
    const time = this.arena.scene.time.now;
    let mult = 1;
    if (this.playerOilPuddles.some(p => Phaser.Math.Distance.Between(p.x, p.y, this.arena.npc.x, this.arena.npc.y) <= p.radius)) {
      mult *= 0.8;
    }
    const npc = this.arena.npc;
    if (npc.oilyUntil > time) mult *= 0.75;
    return mult;
  }

  // ── Player input ──────────────────────────────────────────────────────────

  handleInput(time: number, delta: number, pointer: Phaser.Input.Pointer, mx: number, my: number): void {
    // update() has no pointer, so the rig's aim and the drones' lens direction come from here.
    this.lastMouseX = mx;
    this.lastMouseY = my;

    if (this.arena.masteryActive) {
      this.handleTurretInput(time, delta, pointer, mx, my);
      // Mounted: the turret owns both the movement keys and the mouse button.
      if (this.turret?.mounted) {
        this.pointerWasDown = pointer.rightButtonDown();
        return;
      }
    }

    if (this.arena.nukeChanneling && !this.playerOverdriveActive) return;
    if (this.playerTrainActive) {
      this.handleTrainInput();
      return;
    }

    const player = this.arena.player;

    // Right-click: hold-to-spawn or single tap to commandDrones
    const right = pointer.rightButtonDown();
    if (right && !this.pointerWasDown) {
      this.pointerDownAt = time;
      this.holdDroneAccum = 0;
      this.holdModeActive = false;
    }
    if (right) {
      const held = time - this.pointerDownAt;
      if (held >= 300) {
        if (!this.holdModeActive) {
          this.holdModeActive = true;
          this.holdDroneAccum = 500; // first spawn at 0.5s after hold threshold
        }
        const buildMs = this.arena.hasFocus('player', 'oil-swarm') ? SWARM_BUILD_MS : 1000;
        this.holdDroneAccum += delta;
        if (this.holdDroneAccum >= buildMs) {
          this.holdDroneAccum -= buildMs;
          if (this.playerDrones.length < this.droneCap('player')) this.arena.broadcastMasteryCast('oil-spawn');
          this.doSpawnDrone('player');
        }
      }
    }
    if (!right && this.pointerWasDown) {
      const held = time - this.pointerDownAt;
      if (held < 300) {
        // Short tap: command the drones (their lasers blow a barrel they cross). With no
        // drones up, the tap is the barrel's detonator instead.
        if (this.playerBarrel?.active && this.playerDrones.length === 0) {
          // Fist clenched on a detonator, not a throw.
          this.playPlayerGesture('clap', this.aimFrom(player, mx, my));
          this.explodeBarrel(this.playerBarrel, 'player', true);
          this.playerBarrel = null;
        } else if (time >= this.playerCommandCooldownUntil) {
          if (this.playerDrones.length > 0) {
            this.playPlayerGesture('punch', this.aimFrom(player, mx, my));
            this.arena.broadcastMasteryCast(`oil-cmd:${Math.round(mx)}:${Math.round(my)}`);
          }
          this.doCommandDrones(mx, my, 'player');
          if (this.playerDrones.length > 0) this.playerCommandCooldownUntil = time + 1000;
        }
      }
    }
    this.pointerWasDown = right;

    // Click: the arm laser, for as long as it is held and the gun is not cooking off — unless
    // the press is on the Drone Fleet dial, which turns it instead.
    const onDial = this.fleetDialCaptures(pointer);
    if (pointer.leftButtonDown() && !right && !onDial) this.triggerArmLaser('player', mx, my);

    // A slot the Turret is bound over no longer fires its base ability.
    const turretSlot = this.arena.masteryActive ? this.turretSlot() : null;

    // E: On a Roll (barrel)
    if (turretSlot !== 'e' && Phaser.Input.Keyboard.JustDown(this.arena.eKey)) {
      if (player.getCooldownRatio('barrel-roll') >= 1) {
        if (this.playerBarrel?.active) {
          this.explodeBarrel(this.playerBarrel, 'player', false);
          this.playerBarrel = null;
        }
        // Bowled out along the ground, so the arm swings across rather than jabbing.
        this.playPlayerGesture('sweep', this.aimFrom(player, mx, my));
        this.doLaunchBarrel(mx, my, 'player');
        player.startCooldown('barrel-roll');
      }
    }

    // R: Drone Destroy (unchanged)
    if (turretSlot !== 'r' && Phaser.Input.Keyboard.JustDown(this.arena.rKey)) {
      if (player.getCooldownRatio('drone-destroy') >= 1 && this.playerDrones.length > 0) {
        this.playPlayerGesture('punch', this.aimFrom(player, mx, my));
        this.doLaunchDrone(mx, my, 'player');
        player.startCooldown('drone-destroy');
      }
    }

    // F: Shredder
    if (turretSlot !== 'f' && Phaser.Input.Keyboard.JustDown(this.arena.fKey)) {
      if (player.getCooldownRatio('shield-gen') >= 1) {
        // Heaved out in front, so the arm swings across rather than jabbing.
        this.playPlayerGesture('sweep', this.aimFrom(player, mx, my));
        this.doThrowShredder(mx, my, 'player');
        player.startCooldown('shield-gen');
      }
    }

    // Q: Train Morph
    if (turretSlot !== 'q' && Phaser.Input.Keyboard.JustDown(this.arena.qKey)) {
      if (player.getCooldownRatio('train-morph') >= 1 && !this.playerTrainActive) {
        this.playPlayerGesture('raise', this.aimFrom(player, mx, my), 900);
        this.doStartTrainMorph('player');
      }
    }
  }

  /** Aim from a fighter toward a world point, with a safe fallback when they coincide. */
  private aimFrom(f: Fighter, tx: number, ty: number): number {
    const dx = tx - f.x, dy = ty - f.y;
    return dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx);
  }

  private playPlayerGesture(gesture: ArmGesture, angle?: number, duration?: number): void {
    this.playerAvatar?.play(gesture, angle, duration);
  }

  /** The opponent's rig mirrors every ability it lands, so an NPC oil user acts too. */
  handleNpcCastId(id: string | null): void {
    if (!id) return;
    const gesture = NPC_GESTURES[id];
    if (!gesture) return;
    const { npc, player } = this.arena;
    this.npcAvatar?.play(gesture, this.aimFrom(npc, player.x, player.y), id === 'train-morph' ? 900 : undefined);
  }

  private handleTrainInput(): void {
    const wKey = this.arena.wKey;
    const aKey = this.arena.aKey;
    const sKey = this.arena.sKey;
    const dKey = this.arena.dKey;
    if (Phaser.Input.Keyboard.JustDown(wKey)) { this.playerTrainDirX = 0; this.playerTrainDirY = -1; }
    if (Phaser.Input.Keyboard.JustDown(sKey)) { this.playerTrainDirX = 0; this.playerTrainDirY = 1; }
    if (Phaser.Input.Keyboard.JustDown(aKey)) { this.playerTrainDirX = -1; this.playerTrainDirY = 0; }
    if (Phaser.Input.Keyboard.JustDown(dKey)) { this.playerTrainDirX = 1; this.playerTrainDirY = 0; }
  }

  // ── Per-frame update ──────────────────────────────────────────────────────

  update(time: number, delta: number, isPlayer: boolean, isNpc: boolean, mouseX: number, mouseY: number): void {
    const dt = delta / 1000;
    this.worldT += dt;
    // Barrel heat bleeds off between bursts, so a turret that has been hosing the arena glows
    // and one that fired a single shot does not.
    this.turretHeat = Math.max(0, this.turretHeat - dt * 0.9);
    this.turretRecoil = Math.max(0, this.turretRecoil - dt * 7);

    this.updateAvatars(time, delta, isPlayer, isNpc);
    this.updateDetachedDrones(delta);
    this.updateProjectileTrails(delta);

    if (isPlayer) {
      this.updateDroneOrbits(this.playerDrones, this.arena.player, 'player', time, delta);
      this.updateOilPuddles(this.playerOilPuddles, time, delta, 'player');
      this.updatePlayerOverdrive(time, delta, mouseX, mouseY);
      this.updateBarrel(this.playerBarrel, time, dt, 'player');
      this.updateShredder('player', time, dt);
      this.updateTrain(time, delta);
      this.updateTurret(time, mouseX, mouseY);
    }
    this.updateArmGun('player', isPlayer, delta);
    this.updateArmGun('npc', isNpc, delta);
    if (isNpc) {
      this.updateDroneOrbits(this.npcDrones, this.arena.npc, 'npc', time, delta);
      this.updateOilPuddles(this.npcOilPuddles, time, delta, 'npc');
      this.updateNpcOverdrive(time, delta);
      this.updateBarrel(this.npcBarrel, time, dt, 'npc');
      this.updateShredder('npc', time, dt);
    }
    this.updateScraps(time, dt);
    this.updateRockets(dt);
    // Gasoline — a bashed fighter is shoved by having their velocity written every frame the
    // shove lasts; anything less loses to whatever wrote velocity after us.
    for (const [victim, k] of this.droneKnocks) {
      if (!victim.active || time >= k.until) { this.droneKnocks.delete(victim); continue; }
      (victim.body as Phaser.Physics.Arcade.Body).setVelocity(k.vx, k.vy);
    }

    // Always tick oily burns and visuals for both fighters regardless of which side uses oil
    this.updateOilyBurn(time, delta, 'player');
    this.updateOilyBurn(time, delta, 'npc');
    this.updateOilyVisual('player', time, delta);
    this.updateOilyVisual('npc', time, delta);
  }

  // ── Click: the arm laser ──────────────────────────────────────────────────

  private oilFighter(owner: 'player' | 'npc'): Fighter {
    return owner === 'player' ? this.arena.player : this.arena.npc;
  }

  /** The trigger was held within the last few frames — the gun is up. */
  private armTriggerHeld(owner: 'player' | 'npc'): boolean {
    return this.arena.scene.time.now - this.guns[owner].triggerAt < 160;
  }

  /** The hand the gun is strapped to, or a point off the body's right side when no rig stands. */
  private armGunHand(owner: 'player' | 'npc', ang: number): { x: number; y: number } {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    if (av) return av.handPos(1);
    const f = this.oilFighter(owner);
    return { x: f.x + Math.cos(ang + 0.5) * 24, y: f.y + Math.sin(ang + 0.5) * 24 };
  }

  /**
   * The trigger is held this frame: fire if the gun is off its interval and not cooking off.
   * Rate, heat and lockout all live here, so a caller may squeeze it every frame.
   */
  private triggerArmLaser(owner: 'player' | 'npc', tx: number, ty: number): void {
    const f = this.oilFighter(owner);
    if (!f?.active || f.hp <= 0) return;
    const now = this.arena.scene.time.now;
    const g = this.guns[owner];
    g.triggerAt = now;
    if (Date.now() < f.disarmedUntil || Date.now() < f.chickenUntil) return;
    if (now < g.ventUntil || now - g.lastShotAt < this.armInterval(owner)) return;
    const ang = this.aimFrom(f, tx, ty);
    // The beam stops at the cursor: its reach is the cursor's distance past the emitter.
    const hand = this.armGunHand(owner, ang);
    const m = laserGunMuzzle(hand.x, hand.y, ang);
    const reach = Math.max(0, (tx - m.x) * Math.cos(ang) + (ty - m.y) * Math.sin(ang));
    this.fireArmLaser(owner, ang, reach);
    if (owner === 'player') this.arena.broadcastMasteryCast(`oil-zap:${g.shots}:${Math.round(ang * 1000)}:${Math.round(reach)}`);
  }

  /**
   * One hitscan shot along `ang` from the gun's emitter: the first enemy across the line takes
   * it, or it runs out at `reach` (the cursor), its range, or the wall. Runs on every sim that sees the shot — damage on a
   * replica is feedback-only, so the victim's sim is the one that counts.
   */
  private fireArmLaser(owner: 'player' | 'npc', ang: number, reach: number): void {
    const f = this.oilFighter(owner);
    if (!f?.active || f.hp <= 0) return;
    const now = this.arena.scene.time.now;
    const g = this.guns[owner];
    g.lastShotAt = now;
    g.kick = 1;
    g.shots++;
    g.heat = Math.min(1, g.heat + ARM_HEAT_PER_SHOT);

    const hand = this.armGunHand(owner, ang);
    const o = laserGunMuzzle(hand.x, hand.y, ang);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    // Out to range, or the wall if that comes first.
    let len = Math.min(ARM_LASER_RANGE, reach);
    const W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
    if (dx > 0) len = Math.min(len, (W - o.x) / dx); else if (dx < 0) len = Math.min(len, -o.x / dx);
    if (dy > 0) len = Math.min(len, (H - o.y) / dy); else if (dy < 0) len = Math.min(len, -o.y / dy);
    len = Math.max(0, len);

    const targets = owner === 'player'
      ? this.arena.enemies.filter((t) => this.arena.isTargetable(t))
      : (this.arena.isInvasion ? [] : [this.arena.player]);
    let hit: Fighter | null = null;
    let hitU = len;
    for (const t of targets) {
      if (!t?.active || t.hp <= 0) continue;
      const u = (t.x - o.x) * dx + (t.y - o.y) * dy;
      if (u < -8 || u > hitU) continue;
      const perp = Math.abs((t.x - o.x) * dy - (t.y - o.y) * dx);
      const r = ((t.body as Phaser.Physics.Arcade.Body | null)?.radius || 20) + 3;
      if (perp > r) continue;
      hit = t;
      hitU = Math.max(0, u - Math.sqrt(Math.max(0, r * r - perp * perp)));
    }
    const ex = o.x + dx * hitU, ey = o.y + dy * hitU;
    (owner === 'player' ? this.pfx : this.nfx).armLaser(o.x, o.y, ex, ey, g.heat, !!hit);
    Sfx.playAt('zap', o.x, { rate: 1.5 + g.heat * 0.4, volume: 0.25 });
    if (hit) hit.takeDamage(ARM_LASER_DAMAGE, { source: f, sourceX: f.x, sourceY: f.y });

    // The beam lights every one of your own puddles it crosses on the way.
    for (const p of owner === 'player' ? this.playerOilPuddles : this.npcOilPuddles) {
      if (p.ignited) continue;
      const u = Phaser.Math.Clamp((p.x - o.x) * dx + (p.y - o.y) * dy, 0, hitU);
      if (Phaser.Math.Distance.Between(p.x, p.y, o.x + dx * u, o.y + dy * u) <= p.radius) this.shootPuddleAlight(p);
    }

    if (g.heat >= 1) this.overheatArmGun(owner, ang);
  }

  /** The gauge tops out: the gun locks for `ARM_OVERHEAT_MS` — and with Click+ it blows up round you. */
  private overheatArmGun(owner: 'player' | 'npc', ang: number): void {
    const f = this.oilFighter(owner);
    const g = this.guns[owner];
    g.ventUntil = this.arena.scene.time.now + ARM_OVERHEAT_MS;
    g.heat = 1;
    const blast = owner === 'player' && this.arena.hasUpgrade('click');
    const hand = this.armGunHand(owner, ang);
    (owner === 'player' ? this.pfx : this.nfx).overheat(hand.x, hand.y, ang, blast, splashOf(f, ARM_OVERHEAT_BLAST_R));
    this.arena.showFloatingText(f.x, f.y - 44, blast ? 'OVERHEAT — BOOM!' : 'OVERHEAT!', '#ff6600');
    if (blast) {
      this.arena.damagePlayerTargets(f.x, f.y, splashOf(f, ARM_OVERHEAT_BLAST_R), ARM_OVERHEAT_BLAST_DMG, OIL.flame);
      this.arena.scene.cameras.main.shake(140, 0.004);
    }
  }

  /** Heat bleed, the cook-off lockout, the bot's rest hysteresis, and the gun on the hand. */
  private updateArmGun(owner: 'player' | 'npc', active: boolean, delta: number): void {
    const g = this.guns[owner];
    const f = this.oilFighter(owner);
    if (!active || !f?.active) {
      if (g.gfx) { g.gfx.destroy(); g.gfx = null; }
      return;
    }
    const now = this.arena.scene.time.now;
    const dt = delta / 1000;
    g.kick = Math.max(0, g.kick - dt * 9);
    if (g.ventUntil > 0) {
      if (now >= g.ventUntil) { g.ventUntil = 0; g.heat = 0; }
      else g.heat = (g.ventUntil - now) / ARM_OVERHEAT_MS;
    } else if (now - g.lastShotAt > ARM_COOL_DELAY_MS) {
      g.heat = Math.max(0, g.heat - ARM_COOL_PER_S * dt);
    }
    if (g.heat >= NPC_ARM_REST_AT || g.ventUntil > 0) g.resting = true;
    else if (g.heat <= NPC_ARM_RESUME_AT) g.resting = false;

    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    const hidden = (owner === 'player' && this.playerTrainActive) || f.forceInvisible || f.hp <= 0;
    const ang = owner === 'player'
      ? this.aimFrom(f, this.lastMouseX || f.x + 1, this.lastMouseY || f.y)
      : this.aimFrom(f, this.arena.player.x, this.arena.player.y);
    const hand = this.armGunHand(owner, ang);
    const shown = !!av && !hidden && (BaseAvatar.rigFilter === null || BaseAvatar.rigFilter(av, f.x, f.y));
    if (!g.gfx) g.gfx = this.arena.scene.add.graphics().setDepth(7);
    g.gfx.clear();
    if (shown) {
      laserGun(g.gfx, owner === 'player' ? this.pcol : this.ncol, hand.x, hand.y, ang,
        g.heat, g.ventUntil > 0, g.kick, this.worldT, f.alpha);
    }
    // Venting: steam off the fins.
    if (g.ventUntil > 0 && shown) {
      g.steamAccum += delta;
      if (g.steamAccum >= 120) {
        g.steamAccum = 0;
        (owner === 'player' ? this.pfx : this.nfx).smoke(hand.x - Math.sin(ang) * 6, hand.y + Math.cos(ang) * -6, 1, 5, 8);
      }
    }
  }

  /** 0–1 heat on a side's arm laser — 1 while it is locked out cooling. */
  getArmHeat(owner: 'player' | 'npc'): number { return this.guns[owner].heat; }

  /** Bot: the trigger is worth squeezing — the gun is cool enough and not cooking off. */
  npcOilArmLaserReady(): boolean {
    return !this.guns.npc.resting;
  }

  /** Bot (via CastContext): squeeze the arm laser at a point. */
  doNpcArmLaser(tx: number, ty: number): void {
    if (this.npcOverdriveActive) return;
    if (Date.now() < this.arena.npc.stunnedUntil) return;
    this.triggerArmLaser('npc', tx, ty);
  }

  /**
   * Online: the remote Oil's inputs that never touch a cooldown — a laser shot (`oil-zap:<n>:<ang>:<reach>`),
   * a drone off the line (`oil-spawn`), a volley (`oil-cmd:<x>:<y>`). Their x is seen from across
   * the arena, and so is an angle.
   */
  replayNet(id: string): void {
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const W = this.arena.getSceneWidth();
    if (parts[0] === 'oil-zap') {
      const g = this.guns.npc;
      g.triggerAt = this.arena.scene.time.now;
      g.ventUntil = 0;
      this.fireArmLaser('npc', Math.PI - n(2) / 1000, parts.length > 3 ? n(3) : ARM_LASER_RANGE);
    } else if (parts[0] === 'oil-spawn') {
      this.doSpawnDrone('npc');
    } else if (parts[0] === 'oil-cmd') {
      this.doCommandDrones(W - n(1), n(2), 'npc');
    }
  }

  // ── Character rig ─────────────────────────────────────────────────────────

  /**
   * Builds (on first frame) and drives the crude-hand avatar for whichever fighters are oil,
   * plus the Drone Array lattice underneath the player. The player faces the cursor; the NPC
   * faces whoever it is fighting.
   */
  private updateAvatars(time: number, delta: number, isPlayer: boolean, isNpc: boolean): void {
    const { player, npc, scene } = this.arena;

    if (isPlayer && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
      const aim = this.aimFrom(player, this.lastMouseX || player.x + 1, this.lastMouseY || player.y);
      this.playerAvatar.setFacing(aim);
      // Overdrive visibly swells the rig, so the buff reads off
      // the character alone without hunting for what is underneath it.
      this.playerAvatar.setIntensity(this.playerOverdriveActive ? 1.35 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      // Hold priority: bolted to a turret beats surfing a barrel beats assembling a drone.
      if (this.turret?.mounted) this.playerAvatar.setHold('brace', aim);
      else if (this.playerBarrel?.ridden) this.playerAvatar.setHold('ride', aim);
      else if (this.holdModeActive) this.playerAvatar.setHold('charge', aim);
      else if (this.armTriggerHeld('player')) this.playerAvatar.setHold('gun', aim);
      else this.playerAvatar.setHold(null);
      // While morphed the player *is* the locomotive, so the rig steps aside for it entirely.
      const hidden = this.playerTrainActive || player.forceInvisible;
      this.playerAvatar.update(delta, player.x, player.y, hidden ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (isNpc && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
      const npcAim = this.aimFrom(npc, player.x, player.y);
      this.npcAvatar.setFacing(npcAim);
      this.npcAvatar.setIntensity(this.npcOverdriveActive ? 1.35 : 1);
      this.npcAvatar.setHold(this.npcBarrel?.ridden ? 'ride' : this.armTriggerHeld('npc') ? 'gun' : null, npcAim);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }

    // Drone Fleet passive: the airframe dial, bottom right.
    this.updateFleetDial(isPlayer && this.arena.masteryActive && !!player?.active, delta);
    void time; void scene;
  }

  /** The equipped skin's rig, or oil's own. */
  private makeAvatar(owner: 'player' | 'npc'): BaseAvatar {
    const scene = this.arena.scene;
    return makeSkinAvatar(this.arena.skinId(owner), scene)
      ?? new OilAvatar(scene, owner === 'player' ? this.pcol : this.ncol);
  }

  /** Amber skin: drones become pterosaurs, the train a rex stampede. Visual only. */
  private isAmber(owner: 'player' | 'npc'): boolean {
    return this.arena.skinId(owner) === 'amber';
  }

  /** Keeps rotors turning on drones that have left the orbit and are mid-tween. */
  private updateDetachedDrones(delta: number): void {
    for (let i = this.detachedDrones.length - 1; i >= 0; i--) {
      const d = this.detachedDrones[i];
      if (!d.gfx.active) { this.detachedDrones.splice(i, 1); continue; }
      d.spin += delta * 0.05;
      this.drawDrone(d);
    }
  }

  /** Every live oil shot drags a shrinking tail of crude out of its back end. */
  private updateProjectileTrails(delta: number): void {
    this.projTrailAccum += delta;
    if (this.projTrailAccum < 45) return;
    this.projTrailAccum = 0;
    for (const child of this.arena.projectiles.getChildren()) {
      const proj = child as Projectile;
      if (!proj.active || proj.texture?.key !== 'proj-oil') continue;
      const fx = proj.isFromPlayer ? this.pfx : this.nfx;
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      // Trail streams out of the back of the shot rather than puffing symmetrically.
      const back = body ? Math.atan2(-body.velocity.y, -body.velocity.x) : 0;
      fx.spatter(proj.x, proj.y, 2, {
        angle: back, spread: 0.45, speed: 45, size: 2.4, life: 260, fall: 12, depth: 4,
      });
    }
  }

  // ── Drones ────────────────────────────────────────────────────────────────

  private updateDroneOrbits(drones: Drone[], caster: Fighter, owner: 'player' | 'npc', time: number, delta: number): void {
    const count = drones.length;
    const orbitR = Math.max(60, 40 + count * 8);
    const maxDrones = this.droneCap(owner);

    // Advance shared base angle so all drones rotate together
    if (owner === 'player') {
      this.playerDroneBaseAngle += delta * 0.0025;
    } else {
      this.npcDroneBaseAngle += delta * 0.0025;
    }
    const baseAngle = owner === 'player' ? this.playerDroneBaseAngle : this.npcDroneBaseAngle;

    const foe = owner === 'player' ? this.arena.npc : this.arena.player;

    for (let di = 0; di < count; di++) {
      const drone = drones[di];
      const angle = baseAngle + (di * Math.PI * 2 / Math.max(1, count));
      // A drone in the middle of its own run (a bash lunge, a Prime coming home) flies itself.
      if (time >= drone.busyUntil) {
        drone.gfx.setPosition(
          caster.x + Math.cos(angle) * orbitR,
          caster.y + Math.sin(angle) * orbitR,
        );
      }

      // Gasoline — Med-Drone: patches its owner up for as long as it is on station.
      if (drone.kind === 'med' && caster.hp > 0 && caster.hp < caster.maxHp) {
        drone.healAccum += (delta / 1000) * MED_DRONE_HPS;
        if (drone.healAccum >= 1) {
          const heal = Math.floor(drone.healAccum);
          drone.healAccum -= heal;
          caster.hp = Math.min(caster.maxHp, caster.hp + heal);
          this.pfx.sparks(drone.gfx.x, drone.gfx.y, 2, { speed: 60, life: 260, depth: 9 });
          if (owner === 'player') this.arena.showFloatingText(caster.x, caster.y - 40, `+${heal}`, '#66dd66');
        }
      }
      // Rotors keep turning, and the camera lens keeps the enemy in frame while it orbits.
      drone.spin += delta * 0.05;
      drone.aim = foe.hp > 0
        ? Math.atan2(foe.y - drone.gfx.y, foe.x - drone.gfx.x)
        : angle;

      // Drone Fleet — Medi-Drone: a small burst of healing every few seconds on station.
      if (drone.kind === 'medi' && caster.hp > 0) {
        if (drone.healCdUntil === 0) drone.healCdUntil = time + MEDI_BURST_MS * (0.5 + Math.random() * 0.5);
        else if (time >= drone.healCdUntil) {
          drone.healCdUntil = time + MEDI_BURST_MS;
          if (caster.hp < caster.maxHp) {
            caster.hp = Math.min(caster.maxHp, caster.hp + MEDI_BURST_HEAL);
            const fx = owner === 'player' ? this.pfx : this.nfx;
            fx.beam(drone.gfx.x, drone.gfx.y, caster.x, caster.y, { width: 2, color: 0x66dd66, duration: 220, impact: 6, depth: 8 });
            fx.ring(caster.x, caster.y, 6, 34, 0x66dd66, 320, 3, 8);
            this.arena.showFloatingText(caster.x, caster.y - 40, `+${MEDI_BURST_HEAL}`, '#66dd66');
          }
        }
      }

      // Drone Fleet — Base Drones: the rotors chew up anyone they touch.
      if (drone.kind === 'standard' && this.fleetOn(owner) && time >= drone.meleeCooldownUntil) {
        const fx = owner === 'player' ? this.pfx : this.nfx;
        for (const t of this.foesOf(owner)) {
          if (Phaser.Math.Distance.Between(drone.gfx.x, drone.gfx.y, t.x, t.y) > 26) continue;
          t.takeDamage(Math.round(ROTOR_DAMAGE * graftDamageMult(drone)), { source: caster, sourceX: drone.gfx.x, sourceY: drone.gfx.y });
          fx.sparks(t.x, t.y, 4, { angle: Math.atan2(drone.gfx.y - t.y, drone.gfx.x - t.x), spread: 1, speed: 160, life: 240 });
          drone.meleeCooldownUntil = time + ROTOR_CD_MS;
          break;
        }
      }
      this.drawDrone(drone);
    }

    // E upgrade (now bundled in Click+): drone melee
    if (owner === 'player' && this.arena.hasUpgrade('click') && !this.playerTrainActive) {
      for (const drone of drones) {
        if (time >= drone.meleeCooldownUntil) {
          const npc = this.arena.npc;
          if (npc.hp > 0 && Phaser.Math.Distance.Between(drone.gfx.x, drone.gfx.y, npc.x, npc.y) <= 25) {
            // A rotor strike, so it throws sparks off the contact rather than a bare number.
            const ang = Math.atan2(npc.y - drone.gfx.y, npc.x - drone.gfx.x);
            this.pfx.sparks(npc.x, npc.y, 6, { angle: ang + Math.PI, spread: 1, speed: 170, life: 300 });
            this.pfx.ring(npc.x, npc.y, 4, 22, OIL.gold, 240, 3, 8);
            this.arena.damagePlayerTargets(drone.gfx.x, drone.gfx.y, 25, Math.round(5 * graftDamageMult(drone)), OIL.gold);
            drone.meleeCooldownUntil = time + 1000;
          }
        }
      }
    }

    // Remove 0-shot drones
    for (let di = drones.length - 1; di >= 0; di--) {
      if (drones[di].shotsLeft <= 0) {
        drones[di].gfx.destroy();
        drones.splice(di, 1);
      }
    }

    void maxDrones;
  }

  /** Repaints one drone into its own Graphics, in local space around (0,0). */
  private drawDrone(drone: Drone): void {
    const g = drone.gfx;
    if (!g.active) return;
    g.clear();
    if (this.isAmber(drone.owner)) {
      AmberFx.drawPterosaur(g, drone.aim, drone.spin, drone.shotsLeft, drone.maxShots, drone.overcharged);
    } else {
      OilFx.drawDrone(
        g, drone.owner === 'player' ? this.pcol : this.ncol,
        drone.aim, drone.spin, drone.shotsLeft, drone.maxShots, 1, drone.overcharged,
      );
    }
    if (drone.kind !== 'standard') {
      OilFx.drawDroneBadge(g, drone.owner === 'player' ? this.pcol : this.ncol, drone.kind, drone.spin);
    } else if (this.fleetOn(drone.owner)) {
      OilFx.drawRotorBlades(g, drone.owner === 'player' ? this.pcol : this.ncol, drone.spin);
    }
  }

  /** Gasoline: what came off the line this time. Without the perk it is always a standard. */
  private rollDroneKind(owner: 'player' | 'npc'): DroneKind {
    // Drone Fleet: the dial decides what comes off the line, outright.
    if (this.fleetOn(owner)) return FLEET_DRONE[this.fleetKind];
    if (!this.arena.hasPerk(owner, 'gasoline')) return 'standard';
    let roll = Math.random();
    for (const entry of GASOLINE_ODDS) {
      if (roll < entry.chance) return entry.kind;
      roll -= entry.chance;
    }
    return 'standard';
  }

  doSpawnDrone(owner: 'player' | 'npc'): void {
    const drones = owner === 'player' ? this.playerDrones : this.npcDrones;
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const maxDrones = this.droneCap(owner);
    if (drones.length >= maxDrones) return;
    const count = drones.length;
    const spawnAngle = (count / maxDrones) * Math.PI * 2;
    const sx = caster.x + Math.cos(spawnAngle) * 60;
    const sy = caster.y + Math.sin(spawnAngle) * 60;
    const gfx = this.arena.scene.add.graphics().setPosition(sx, sy).setDepth(8);
    const kind = this.rollDroneKind(owner);
    // A Prime carries a full five rounds whatever else the workshop has fitted.
    const shotsLeft = kind === 'rocket' ? ROCKET_SHOTS
      : kind === 'prime' ? 5 : (this.arena.hasPerk(owner, 'bio-fuel') ? 5 : 3);
    const drone: Drone = {
      gfx, shotsLeft, maxShots: shotsLeft, orbitAngle: spawnAngle,
      aim: spawnAngle, spin: Math.random() * 6, overcharged: false,
      meleeCooldownUntil: 0, healCdUntil: 0, owner,
      kind, healAccum: 0, busyUntil: 0,
    };
    drones.push(drone);
    this.drawDrone(drone);
    if (kind !== 'standard' && owner === 'player' && !this.fleetOn(owner)) {
      this.arena.showFloatingText(sx, sy - 28, `${DRONE_KIND_TAG[kind]}!`, '#ffaa33');
    }

    // Assembly tell: the airframe spins up out of a puff of exhaust with its rotors biting.
    const fx = owner === 'player' ? this.pfx : this.nfx;
    fx.sparks(sx, sy, 7, { speed: 110, life: 320, fall: 40, depth: 9 });
    fx.smoke(sx, sy, 2, 9, 6);
    fx.ring(sx, sy, 3, 24, OIL.gold, 300, 2.5, 8);
    this.arena.scene.tweens.add({
      targets: gfx, scaleX: { from: 0.2, to: 1 }, scaleY: { from: 0.2, to: 1 },
      duration: 220, ease: 'Back.easeOut',
    });
  }

  doCommandDrones(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const drones = owner === 'player' ? this.playerDrones : this.npcDrones;
    const scene = this.arena.scene;
    const hasClickPlus = owner === 'player' && this.arena.hasUpgrade('click');
    const fx = owner === 'player' ? this.pfx : this.nfx;
    const now = scene.time.now;

    for (const drone of drones) {
      // A drone still out on its own run (a Bruiser on its way home) sits this volley out.
      if (now < drone.busyUntil) continue;
      const shotAngle = Math.atan2(ty - drone.gfx.y, tx - drone.gfx.x);
      drone.aim = shotAngle;
      const mult = graftDamageMult(drone);

      // Specials spend their shot on something other than the laser.
      if (drone.kind === 'bash') {
        this.bashDrone(drone, tx, ty, owner, this.fleetOn(owner) ? BRUISER_DAMAGE : BASH_DRONE_DAMAGE);
      } else if (drone.kind === 'blast') {
        this.bombDrone(drone, tx, ty, owner);
      } else if (drone.kind === 'rocket') {
        this.fireRocket(owner, drone.gfx.x, drone.gfx.y, tx, ty, Math.round(ROCKET_DAMAGE * mult), ROCKET_RADIUS, 520);
      } else {
        const medi = drone.kind === 'medi';
        fx.muzzleFlash(
          drone.gfx.x + Math.cos(shotAngle) * 6, drone.gfx.y + Math.sin(shotAngle) * 6,
          shotAngle, 0.55, 9,
        );
        this.droneLaser(owner, drone.gfx.x, drone.gfx.y, tx, ty, Math.round((medi ? MEDI_LASER_DAMAGE : 3) * mult), {
          medi, color: medi ? 0x66dd66 : this.isAmber(owner) ? OIL.ember : undefined,
        });
      }
      drone.shotsLeft -= 1;
    }

    // Bomb 0-shot drones (Click+ upgrade)
    for (let di = drones.length - 1; di >= 0; di--) {
      if (drones[di].shotsLeft <= 0) {
        const dead = drones[di];
        const spawnX = dead.gfx.x, spawnY = dead.gfx.y;
        if (hasClickPlus && owner === 'player') {
          // Spent frame turned into a bomb: the chassis tumbles to the mark trailing smoke
          // with its fuse lamp strobing, then goes up as a real detonation.
          dead.overcharged = false;
          dead.shotsLeft = 0;
          this.detachedDrones.push(dead);
          drones.splice(di, 1);
          const gfx = dead.gfx;
          this.pfx.smoke(spawnX, spawnY, 2, 8, 6);
          scene.tweens.add({
            targets: gfx, x: tx, y: ty, rotation: Math.PI * 2, duration: 400, ease: 'Power2',
            onUpdate: () => { this.pfx.smoke(gfx.x, gfx.y, 1, 4, 5); },
            onComplete: () => {
              this.dropDetachedDrone(dead);
              gfx.destroy();
              this.pfx.explosion(tx, ty, splashOf(this.arena.player, 60), { debris: 5, smoke: 3 });
              this.arena.damagePlayerTargets(tx, ty, splashOf(this.arena.player, 60), 5, OIL.flame);
            },
          });
        } else {
          dead.gfx.destroy();
          drones.splice(di, 1);
          fx.sparks(spawnX, spawnY, 4, { speed: 90, life: 320, depth: 8 });
          fx.smoke(spawnX, spawnY, 1, 7, 5);
        }
      }
    }
  }

  // ── Gasoline specials ─────────────────────────────────────────────────────

  /**
   * Bash-Drone: no laser — it drops off the orbit, rams the mark, and shoves whatever it hits
   * before climbing back onto station. The orbit leaves it alone while `busyUntil` is running.
   */
  private bashDrone(drone: Drone, tx: number, ty: number, owner: 'player' | 'npc', baseDmg = BASH_DRONE_DAMAGE): void {
    // A Drone Fleet Bruiser shoves lighter than a Gasoline Bash-Drone; it is there for the damage.
    const knock = baseDmg === BRUISER_DAMAGE ? BASH_DRONE_KNOCKBACK * 0.5 : BASH_DRONE_KNOCKBACK;
    const scene = this.arena.scene;
    const fx = owner === 'player' ? this.pfx : this.nfx;
    const gfx = drone.gfx;
    const ang = Math.atan2(ty - gfx.y, tx - gfx.x);
    drone.busyUntil = scene.time.now + BASH_DRONE_MS;

    fx.muzzleFlash(gfx.x, gfx.y, ang + Math.PI, 0.6, 9);
    scene.tweens.add({
      targets: gfx, x: tx, y: ty, duration: BASH_DRONE_MS * 0.5, ease: 'Power2',
      onUpdate: () => { if (gfx.active) fx.smoke(gfx.x, gfx.y, 1, 4, 5); },
      onComplete: () => {
        if (!gfx.active) return;
        // The hit itself: a rotor-first shunt, not an explosion.
        fx.sparks(tx, ty, 8, { angle: ang + Math.PI, spread: 1.1, speed: 220, life: 320 });
        fx.ring(tx, ty, 6, 40, OIL.gold, 280, 3, 9);
        scene.cameras.main.shake(90, 0.003);
        const victim = owner === 'player' ? this.arena.npc : this.arena.player;
        const bashDmg = Math.round(baseDmg * graftDamageMult(drone));
        if (owner === 'player') this.arena.damagePlayerTargets(tx, ty, 46, bashDmg, OIL.gold);
        else if (victim.hp > 0 && Phaser.Math.Distance.Between(tx, ty, victim.x, victim.y) <= 46) {
          victim.takeDamage(bashDmg);
          this.arena.spawnHitFlash(victim.x, victim.y, OIL.gold);
        }
        // Knockback lands on the duellist — husks take the damage but keep their footing.
        if (victim.hp > 0 && Phaser.Math.Distance.Between(tx, ty, victim.x, victim.y) <= 60) {
          this.droneKnocks.set(victim, {
            vx: Math.cos(ang) * knock,
            vy: Math.sin(ang) * knock,
            until: scene.time.now + BASH_DRONE_KNOCK_MS,
          });
        }
      },
    });
  }

  /** Blast-Drone: lobs a bomb at the mark instead of firing, for a small blast. */
  private bombDrone(drone: Drone, tx: number, ty: number, owner: 'player' | 'npc'): void {
    const scene = this.arena.scene;
    const fx = owner === 'player' ? this.pfx : this.nfx;
    const from = { x: drone.gfx.x, y: drone.gfx.y };
    const blastDmg = Math.round(BLAST_DRONE_DAMAGE * graftDamageMult(drone));
    const bomb = scene.add.graphics().setDepth(9);
    OilFx.drawBomb(bomb, owner === 'player' ? this.pcol : this.ncol);
    bomb.setPosition(from.x, from.y);
    fx.muzzleFlash(from.x, from.y, Math.atan2(ty - from.y, tx - from.x), 0.5, 9);

    scene.tweens.add({
      targets: bomb, x: tx, y: ty, rotation: Math.PI * 3, duration: 420, ease: 'Quad.easeOut',
      onUpdate: () => { if (bomb.active) fx.smoke(bomb.x, bomb.y, 1, 3, 5); },
      onComplete: () => {
        bomb.destroy();
        fx.explosion(tx, ty, splashOf(this.oilFighter(owner), 52), { debris: 5, smoke: 2 });
        if (owner === 'player') {
          this.arena.damagePlayerTargets(tx, ty, splashOf(this.oilFighter(owner), 52), blastDmg, OIL.flame);
        } else {
          const player = this.arena.player;
          if (player.hp > 0 && Phaser.Math.Distance.Between(tx, ty, player.x, player.y) <= splashOf(this.oilFighter(owner), 52)) {
            player.takeDamage(blastDmg);
            this.arena.spawnHitFlash(player.x, player.y, OIL.flame);
          }
        }
      },
    });
  }

  /** A Prime that survived its run climbs back onto the orbit with everything it left with. */
  private returnDroneHome(drone: Drone): void {
    const drones = drone.owner === 'player' ? this.playerDrones : this.npcDrones;
    const caster = drone.owner === 'player' ? this.arena.player : this.arena.npc;
    this.dropDetachedDrone(drone);
    if (!drone.gfx.active) return;
    const maxDrones = this.droneCap(drone.owner);
    if (drones.length >= maxDrones) { drone.gfx.destroy(); return; }
    drone.busyUntil = this.arena.scene.time.now + 420;
    drone.overcharged = false;
    drones.push(drone);
    this.arena.scene.tweens.add({
      targets: drone.gfx, x: caster.x, y: caster.y, scaleX: 1, scaleY: 1, duration: 400, ease: 'Power2',
      onUpdate: () => { if (drone.gfx.active) this.pfx.smoke(drone.gfx.x, drone.gfx.y, 1, 3, 5); },
    });
    this.arena.showFloatingText(caster.x, caster.y - 44, '⭐ PRIME RETURNS!', '#ffdd66');
  }

  doLaunchDrone(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const drones = owner === 'player' ? this.playerDrones : this.npcDrones;
    if (drones.length === 0) return;
    const drone = drones.pop()!;
    // Gasoline — a Blast-Drone is packed with ordnance, so the kamikaze run hits twice as hard.
    const dmg = Math.round((drone.kind === 'blast' ? 40 : 20) * graftDamageMult(drone));
    const scene = this.arena.scene;

    // R+ Overclock takes over the whole launch.
    if (owner === 'player' && this.arena.hasUpgrade('r')) {
      this.overclockDrone(drone);
      return;
    }

    const fx = owner === 'player' ? this.pfx : this.nfx;
    const gfx = drone.gfx;
    this.detachedDrones.push(drone);

    // Thruster kick off the orbit, then a run in under a strobing arming lamp.
    const launchAngle = Math.atan2(ty - gfx.y, tx - gfx.x);
    fx.muzzleFlash(gfx.x, gfx.y, launchAngle + Math.PI, 0.7, 9);
    let lamp = 0;
    scene.tweens.add({
      targets: gfx, x: tx, y: ty, duration: 500, ease: 'Power2',
      onUpdate: (tw) => {
        if (!gfx.active) return;
        // Exhaust out the back, and the arming light beating faster the closer it gets.
        const p = Number(tw.getValue());
        fx.smoke(gfx.x, gfx.y, 1, 4, 5);
        if (++lamp % Math.max(1, Math.round(6 - p * 4)) === 0) {
          fx.sparks(gfx.x, gfx.y, 1, { speed: 40, life: 200, depth: 9 });
        }
      },
      onComplete: () => {
        // A Prime pulls up out of the run — the blast still lands, the airframe doesn't.
        if (drone.kind === 'prime') this.returnDroneHome(drone);
        else { this.dropDetachedDrone(drone); gfx.destroy(); }
        fx.explosion(tx, ty, splashOf(this.oilFighter(owner), 68), { debris: 6, smoke: 3 });
        this.arena.scene.cameras.main.shake(120, 0.004);
        // The wreck spills what was left in its tank.
        this.spawnOilPuddle(tx, ty, owner);
        if (owner === 'player') {
          this.arena.damagePlayerTargets(tx, ty, splashOf(this.oilFighter(owner), 60), dmg, OIL.flame);
        } else {
          const player = this.arena.player;
          if (player.hp > 0 && Phaser.Math.Distance.Between(tx, ty, player.x, player.y) <= splashOf(this.oilFighter(owner), 60)) {
            player.takeDamage(dmg);
            this.arena.spawnHitFlash(player.x, player.y, OIL.flame);
          }
        }
      },
    });
  }

  /**
   * R+ Overclock. Instead of a plain kamikaze run the drone supercharges, dumps every
   * bullet it has left at the cursor, then flies in and detonates. The blast is sized
   * from the shot count it had *before* the volley, so emptying the magazine is free.
   */
  private overclockDrone(drone: Drone): void {
    const scene = this.arena.scene;
    const shots = Math.max(0, drone.shotsLeft);
    // A Blast-Drone doubles whatever the magazine was worth.
    const blastDmg = Math.round((5 * shots + 5) * (drone.kind === 'blast' ? 2 : 1) * graftDamageMult(drone));
    const fx = this.pfx;
    this.detachedDrones.push(drone);

    const gfx = drone.gfx;
    const CHARGE_MS = 340;
    const SHOT_GAP_MS = 90;

    // Live cursor — the drone keeps tracking you through the whole sequence. Read from the
    // aim handleInput cached, which is the arena's own cursor; the raw pointer's world
    // position goes stale whenever the mouse sits still.
    const aim = () => ({ x: this.lastMouseX, y: this.lastMouseY });
    const alive = () => gfx.active;

    // ── Overcharge tell ───────────────────────────────────────────────────
    // The magazine count is kept until the volley actually spends it, so the pip strip
    // visibly empties round by round instead of blanking the instant R is pressed.
    drone.overcharged = true;
    fx.channelPressure(gfx.x, gfx.y, 30, CHARGE_MS, () => (gfx.active ? { x: gfx.x, y: gfx.y } : null), 9);
    scene.tweens.add({ targets: gfx, scaleX: 1.6, scaleY: 1.6, duration: CHARGE_MS, ease: 'Quad.easeIn' });
    this.arena.showFloatingText(gfx.x, gfx.y - 26, '⚡ Overclock', '#2fd6c0');

    // A Bruiser does not shoot: it flies to the cursor, throws a flurry of punches, then blows.
    if (drone.kind === 'bash') {
      this.overclockBruiser(drone, blastDmg, CHARGE_MS, aim);
      return;
    }

    // ── Volley: one shot per remaining bullet ────────────────────────────────
    for (let i = 0; i < shots; i++) {
      scene.time.delayedCall(CHARGE_MS + i * SHOT_GAP_MS, () => {
        if (!alive()) return;
        const c = aim();
        const shotAngle = Math.atan2(c.y - gfx.y, c.x - gfx.x);
        drone.aim = shotAngle;
        drone.shotsLeft = Math.max(0, shots - i - 1);
        fx.muzzleFlash(gfx.x + Math.cos(shotAngle) * 8, gfx.y + Math.sin(shotAngle) * 8, shotAngle, 0.7, 10);
        const fromX = gfx.x, fromY = gfx.y;

        // Recoil kick away from the target.
        const restX = gfx.x, restY = gfx.y;
        gfx.setPosition(restX - Math.cos(shotAngle) * 6, restY - Math.sin(shotAngle) * 6);
        scene.tweens.add({ targets: gfx, x: restX, y: restY, duration: 70 });

        const dmg = Math.round((drone.kind === 'medi' ? 3 : 4) * graftDamageMult(drone));
        if (drone.kind === 'rocket') this.fireRocket('player', fromX, fromY, c.x, c.y, Math.round(ROCKET_DAMAGE * graftDamageMult(drone)), ROCKET_RADIUS, 620);
        else this.droneLaser('player', fromX, fromY, c.x, c.y, dmg, { medi: drone.kind === 'medi', color: drone.kind === 'medi' ? 0x66dd66 : OIL.teal, width: 3.4 });
      });
    }

    // ── Then the kamikaze run ────────────────────────────────────────────────
    scene.time.delayedCall(CHARGE_MS + shots * SHOT_GAP_MS + 80, () => {
      if (!alive()) { this.dropDetachedDrone(drone); return; }
      const c = aim();
      scene.tweens.add({
        targets: gfx, x: c.x, y: c.y, scaleX: 1, scaleY: 1, duration: 400, ease: 'Power2',
        onUpdate: () => { if (gfx.active) fx.smoke(gfx.x, gfx.y, 1, 5, 5); },
        onComplete: () => {
          // The blast scales with the magazine it burned, not just its radius: more shots
          // means more spatter, more soot, more shrapnel and a longer, harder shake.
          const tier = Math.min(1, shots / 5);
          fx.explosion(c.x, c.y, splashOf(this.arena.player, 72), {
            spatter: 10 + Math.round(shots * 3),
            smoke: 3 + Math.round(tier * 3),
            debris: 6 + Math.round(shots * 2),
            duration: 420 + shots * 60,
          });
          fx.oilPillar(c.x, c.y, 28, 70 + shots * 26);
          fx.ring(c.x, c.y, 10, splashOf(this.arena.player, 90 + shots * 14), OIL.teal, 420, 4, 9);
          scene.cameras.main.shake(150 + shots * 40, 0.005 + tier * 0.004);
          this.arena.damagePlayerTargets(c.x, c.y, splashOf(this.arena.player, 60), blastDmg, OIL.flame);
          this.spawnOilPuddle(c.x, c.y, 'player');
          if (drone.kind === 'prime') { drone.shotsLeft = drone.maxShots; this.returnDroneHome(drone); }
          else { this.dropDetachedDrone(drone); gfx.destroy(); }
        },
      });
    });
  }

  /**
   * R+ on a Drone Fleet Bruiser: it charges, flies to the cursor, unloads five quick punches
   * into whatever is standing there, then goes up like any other overclocked drone.
   */
  private overclockBruiser(drone: Drone, blastDmg: number, chargeMs: number, aim: () => { x: number; y: number }): void {
    const scene = this.arena.scene;
    const fx = this.pfx;
    const gfx = drone.gfx;
    const PUNCHES = 5, GAP = 110;
    scene.time.delayedCall(chargeMs, () => {
      if (!gfx.active) { this.dropDetachedDrone(drone); return; }
      const c = aim();
      scene.tweens.add({
        targets: gfx, x: c.x, y: c.y, scaleX: 1.2, scaleY: 1.2, duration: 260, ease: 'Power2',
        onUpdate: () => { if (gfx.active) fx.smoke(gfx.x, gfx.y, 1, 4, 5); },
        onComplete: () => {
          for (let i = 0; i < PUNCHES; i++) {
            scene.time.delayedCall(i * GAP, () => {
              if (!gfx.active) return;
              const a = (i / PUNCHES) * Math.PI * 2 + Math.random();
              const px = gfx.x + Math.cos(a) * 18, py = gfx.y + Math.sin(a) * 18;
              drone.shotsLeft = Math.max(0, drone.shotsLeft - (i % 2));
              fx.sparks(px, py, 6, { angle: a, spread: 0.9, speed: 200, life: 260, depth: 9 });
              fx.ring(px, py, 4, 26, OIL.gold, 200, 3, 9);
              scene.cameras.main.shake(60, 0.0025);
              this.arena.damagePlayerTargets(gfx.x, gfx.y, 48, Math.round(6 * graftDamageMult(drone)), OIL.gold);
              const victim = this.arena.npc;
              if (victim.hp > 0 && Phaser.Math.Distance.Between(gfx.x, gfx.y, victim.x, victim.y) <= 56) {
                const ka = Math.atan2(victim.y - gfx.y, victim.x - gfx.x);
                this.droneKnocks.set(victim, { vx: Math.cos(ka) * 220, vy: Math.sin(ka) * 220, until: scene.time.now + 90 });
              }
            });
          }
          scene.time.delayedCall(PUNCHES * GAP + 60, () => {
            if (!gfx.active) { this.dropDetachedDrone(drone); return; }
            const x = gfx.x, y = gfx.y;
            fx.explosion(x, y, splashOf(this.arena.player, 72), { debris: 8, smoke: 4 });
            fx.ring(x, y, 10, splashOf(this.arena.player, 110), OIL.teal, 420, 4, 9);
            scene.cameras.main.shake(180, 0.006);
            this.arena.damagePlayerTargets(x, y, splashOf(this.arena.player, 60), blastDmg, OIL.flame);
            this.spawnOilPuddle(x, y, 'player');
            this.dropDetachedDrone(drone);
            gfx.destroy();
          });
        },
      });
    });
  }

  private dropDetachedDrone(drone: Drone): void {
    const i = this.detachedDrones.indexOf(drone);
    if (i >= 0) this.detachedDrones.splice(i, 1);
  }

  // ── Barrel (E revamp) ─────────────────────────────────────────────────────

  doLaunchBarrel(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    const speed = 300;
    // Depth 4 keeps the drum under the fighters, so a ridden barrel never hides its rider.
    const gfx = this.arena.scene.add.graphics()
      .setPosition(caster.x, caster.y)
      .setRotation(angle)
      .setDepth(owner === 'player' && this.arena.hasUpgrade('e') ? 4 : 8);
    // E+ Barrel Roll: you throw it out from under yourself, so the ride starts the
    // instant it launches and lasts exactly as long as E stays held.
    const riding = owner === 'player' && this.arena.hasUpgrade('e');
    const barrel: OilBarrel = {
      gfx, x: caster.x, y: caster.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      targetX: tx, targetY: ty,
      distTraveled: 0, lastPuddleDist: 0,
      owner, active: true,
      ridden: riding, rideDustAccum: 0,
      roll: 0, trailX: caster.x, trailY: caster.y, trailAccum: 0,
    };
    if (owner === 'player') this.playerBarrel = barrel;
    else this.npcBarrel = barrel;
    this.drawBarrel(barrel);

    // The heave: crude slopping out of the drum as it leaves the hands, and a kick of dust.
    const fx = owner === 'player' ? this.pfx : this.nfx;
    fx.spatter(caster.x, caster.y, 6, { angle: angle + Math.PI, spread: 0.8, speed: 130, size: 3.4, life: 460 });
    fx.ring(caster.x, caster.y, 6, 40, OIL.amber, 320, 3, 5);
    if (riding) this.arena.showFloatingText(caster.x, caster.y - 40, '🛢️ Barrel Roll!', '#c47a2a');
  }

  /** Repaints one barrel into its own Graphics, in local space with the drum axis across travel. */
  private drawBarrel(barrel: OilBarrel): void {
    const g = barrel.gfx;
    if (!g.active) return;
    g.clear();
    OilFx.drawBarrel(g, barrel.owner === 'player' ? this.pcol : this.ncol, barrel.roll, 1, barrel.ridden);
  }

  private updateBarrel(barrel: OilBarrel | null, time: number, dt: number, owner: 'player' | 'npc'): void {
    if (!barrel || !barrel.active) return;
    const MARGIN = 36;
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();

    // ── E+ Barrel Roll ────────────────────────────────────────────────────
    // While E is held the barrel curves toward the cursor and drags the caster
    // along with it, which is where the mobility comes from.
    if (barrel.ridden) {
      const rider = owner === 'player' ? this.arena.player : this.arena.npc;
      if (!this.arena.eKey.isDown || rider.hp <= 0 || this.playerTrainActive) {
        barrel.ridden = false;
      } else {
        const ptr = this.arena.pointer;
        const speed = Math.hypot(barrel.vx, barrel.vy) || 300;
        const cur = Math.atan2(barrel.vy, barrel.vx);
        const want = Math.atan2(ptr.worldY - barrel.y, ptr.worldX - barrel.x);
        const diff = Phaser.Math.Angle.Wrap(want - cur);
        const turn = (150 * Math.PI / 180) * dt;
        const ang = cur + Math.sign(diff) * Math.min(Math.abs(diff), turn);
        barrel.vx = Math.cos(ang) * speed;
        barrel.vy = Math.sin(ang) * speed;
      }
    }

    const prevX = barrel.x, prevY = barrel.y;
    barrel.x += barrel.vx * dt;
    barrel.y += barrel.vy * dt;
    const step = Math.sqrt((barrel.x - prevX) ** 2 + (barrel.y - prevY) ** 2);
    barrel.distTraveled += step;
    // A 21px half-drum turns once every 2πr of travel, so the staves scroll at the real rate.
    barrel.roll += step / 21;

    // Continuous skid track laid behind the drum rather than a dotted line of puffs.
    barrel.trailAccum += step;
    if (barrel.trailAccum >= 30) {
      barrel.trailAccum = 0;
      const fx = owner === 'player' ? this.pfx : this.nfx;
      fx.skid(barrel.trailX, barrel.trailY, barrel.x, barrel.y, 2);
      barrel.trailX = barrel.x;
      barrel.trailY = barrel.y;
    }

    if (barrel.ridden) {
      // Glue the rider on. body.reset also kills the WASD velocity ArenaScene set
      // this frame, so the barrel is the only thing moving them.
      const rider = owner === 'player' ? this.arena.player : this.arena.npc;
      (rider.body as Phaser.Physics.Arcade.Body).reset(barrel.x, barrel.y);

      // Crude thrown up off the drum by the rider's weight, out of the back of the roll.
      barrel.rideDustAccum += dt * 1000;
      if (barrel.rideDustAccum >= 110) {
        barrel.rideDustAccum -= 110;
        const back = Math.atan2(barrel.vy, barrel.vx) + Math.PI;
        const fx = owner === 'player' ? this.pfx : this.nfx;
        fx.spatter(
          barrel.x + Math.cos(back) * 20, barrel.y + Math.sin(back) * 20, 3,
          { angle: back, spread: 0.7, speed: 120, size: 3.6, life: 480, fall: 60, depth: 5 },
        );
        fx.sparks(barrel.x + Math.cos(back) * 18, barrel.y + Math.sin(back) * 18, 2,
          { angle: back, spread: 0.6, speed: 110, life: 240, depth: 5 });
      }
    }

    // Explode on wall contact
    if (barrel.x <= MARGIN || barrel.x >= W - MARGIN || barrel.y <= MARGIN || barrel.y >= H - MARGIN) {
      this.explodeBarrel(barrel, owner, false);
      if (owner === 'player') this.playerBarrel = null;
      else this.npcBarrel = null;
      return;
    }

    // Drop puddle every 80px
    if (barrel.distTraveled - barrel.lastPuddleDist >= 80) {
      barrel.lastPuddleDist = barrel.distTraveled;
      this.spawnOilPuddle(barrel.x, barrel.y, owner);
    }

    barrel.gfx.setPosition(barrel.x, barrel.y);
    barrel.gfx.setRotation(Math.atan2(barrel.vy, barrel.vx));
    this.drawBarrel(barrel);

    // Explode on enemy contact
    const enemy = owner === 'player' ? this.arena.npc : this.arena.player;
    if (enemy.hp > 0 && Phaser.Math.Distance.Between(barrel.x, barrel.y, enemy.x, enemy.y) < 30) {
      this.explodeBarrel(barrel, owner, false);
      if (owner === 'player') this.playerBarrel = null;
      else this.npcBarrel = null;
      return;
    }

    // Explode when hit by an enemy projectile
    for (const go of this.arena.projectiles.getChildren()) {
      const proj = go as Projectile;
      if (!proj.active) continue;
      const isEnemyProj = owner === 'player' ? !proj.isFromPlayer : proj.isFromPlayer;
      if (!isEnemyProj) continue;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, barrel.x, barrel.y) < 30) {
        proj.setActive(false).setVisible(false);
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        this.explodeBarrel(barrel, owner, false);
        if (owner === 'player') this.playerBarrel = null;
        else this.npcBarrel = null;
        return;
      }
    }

    void time;
  }

  /**
   * `shotDown`: a drone laser hit the drum — it goes up and flings burning crude out around
   * the blast as well as the two puddles it always leaves.
   */
  private explodeBarrel(barrel: OilBarrel, owner: 'player' | 'npc', clickExplode: boolean, shotDown = false): void {
    barrel.active = false;
    barrel.gfx.destroy();
    const x = barrel.x, y = barrel.y;
    const fx = owner === 'player' ? this.pfx : this.nfx;

    // A drum full of fuel going up: ignition flash, a crude fireball, staves flung out as
    // shrapnel, and a column of soot standing over it. A click-detonation is deliberately the
    // bigger one — you chose the moment, so it gets the pillar and the harder shake.
    fx.explosion(x, y, splashOf(this.oilFighter(owner), clickExplode ? 84 : 70), {
      spatter: clickExplode ? 16 : 11,
      smoke: clickExplode ? 5 : 3,
      debris: clickExplode ? 12 : 8,
      duration: clickExplode ? 560 : 440,
    });
    if (clickExplode) fx.oilPillar(x, y, 26, 96);
    this.arena.scene.cameras.main.shake(clickExplode ? 220 : 150, clickExplode ? 0.007 : 0.004);

    // Damage
    if (owner === 'player') this.arena.damagePlayerTargets(x, y, splashOf(this.arena.player, 50), 20, OIL.flame);
    else {
      const player = this.arena.player;
      if (player.hp > 0 && Phaser.Math.Distance.Between(x, y, player.x, player.y) <= splashOf(this.arena.npc, 50)) {
        player.takeDamage(20);
        this.arena.spawnHitFlash(player.x, player.y, OIL.flame);
      }
    }

    // 2 extra puddles at impact
    for (let i = 0; i < 2; i++) {
      const px = x + Phaser.Math.Between(-25, 25);
      const py = y + Phaser.Math.Between(-25, 25);
      const puddle = this.spawnOilPuddle(px, py, owner);
      // Click-explode: ignite these puddles
      if ((clickExplode || shotDown) && puddle) this.ignitePuddle(puddle);
    }
    if (shotDown) {
      fx.oilPillar(x, y, 24, 80);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + Math.random() * 0.8;
        this.flingFlamingPuddle(x, y, a, Phaser.Math.Between(80, 150), owner);
      }
    }
  }

  /** A gob of burning crude thrown out of a blast; it lands as a lit puddle. */
  private flingFlamingPuddle(x: number, y: number, ang: number, dist: number, owner: 'player' | 'npc'): void {
    const scene = this.arena.scene;
    const fx = owner === 'player' ? this.pfx : this.nfx;
    const W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
    const tx = Phaser.Math.Clamp(x + Math.cos(ang) * dist, 30, W - 30);
    const ty = Phaser.Math.Clamp(y + Math.sin(ang) * dist, 30, H - 30);
    const tint = owner === 'player' ? this.pcol : this.ncol;
    const gob = scene.add.graphics().setDepth(9).setPosition(x, y);
    gob.fillStyle(tint(OIL.tar), 1);
    gob.fillCircle(0, 0, 6);
    gob.fillStyle(tint(OIL.flame), 0.9);
    gob.fillCircle(-1, -2, 4);
    gob.fillStyle(tint(OIL.gold), 0.9);
    gob.fillCircle(-1, -3, 2);
    const dur = 360 + dist;
    scene.tweens.add({
      targets: gob, x: tx, duration: dur, ease: 'Linear',
    });
    // A hop: up then down, layered on the straight run.
    scene.tweens.add({
      targets: gob, y: { from: y, to: ty }, duration: dur, ease: 'Quad.easeIn',
      onUpdate: () => { if (gob.active) fx.smoke(gob.x, gob.y, 1, 3, 8); },
      onComplete: () => {
        gob.destroy();
        const p = this.spawnOilPuddle(tx, ty, owner);
        this.shootPuddleAlight(p);
      },
    });
  }

  // ── Oil puddles ───────────────────────────────────────────────────────────

  private spawnOilPuddle(x: number, y: number, owner: 'player' | 'npc', trainLaid = false): OilPuddle {
    const gfx = this.arena.scene.add.graphics().setDepth(2);
    const puddle: OilPuddle = {
      gfx, x, y,
      expiresAt: this.arena.scene.time.now + OIL_PUDDLE_MS,
      ignited: false, igniteTickAccum: 0, radius: splashOf(this.oilFighter(owner), OIL_PUDDLE_RADIUS),
      seed: Math.random() * 10, owner,
      green: false, healAccum: 0, trainLaid,
    };
    if (owner === 'player') this.playerOilPuddles.push(puddle);
    else this.npcOilPuddles.push(puddle);
    // The spill itself: crude thrown out from the drop point and welling into the pool.
    (owner === 'player' ? this.pfx : this.nfx).spatter(x, y, 5, {
      speed: 90, size: 3, life: 420, fall: 50, depth: 3,
    });
    return puddle;
  }

  /**
   * Single entry point for lighting a puddle, so Oil Mastery's ignite counter can't
   * drift away from the puddles that actually caught fire.
   */
  private ignitePuddle(puddle: OilPuddle): void {
    if (puddle.ignited) return;
    puddle.ignited = true;
    // Catch: a flash across the surface, a low front running out to the rim, and soot.
    const fx = puddle.owner === 'player' ? this.pfx : this.nfx;
    fx.flash(puddle.x, puddle.y, puddle.radius * 0.5, 4);
    fx.ring(puddle.x, puddle.y, 4, puddle.radius * 1.25, OIL.flame, 340, 4, 3);
    fx.gusher(puddle.x, puddle.y, puddle.radius * 0.8, 8, 3);
    fx.smoke(puddle.x, puddle.y, 2, puddle.radius * 0.7, 3);
    if (puddle.owner === 'player') this.arena.recordMasteryStat('puddleIgnites', 1);
  }

  /** A laser lighting a puddle: it burns twice as hot, so whatever life it had left is halved. */
  private shootPuddleAlight(puddle: OilPuddle): void {
    if (puddle.ignited) return;
    this.ignitePuddle(puddle);
    if (this.arena.hasFocus(puddle.owner, 'oil-wildfire')) return; // Wildfire: it burns its whole life.
    const now = this.arena.scene.time.now;
    puddle.expiresAt = now + (puddle.expiresAt - now) * 0.5;
  }

  private updateOilPuddles(puddles: OilPuddle[], time: number, delta: number, owner: 'player' | 'npc'): void {
    const enemy = owner === 'player' ? this.arena.npc : this.arena.player;
    const tint = owner === 'player' ? this.pcol : this.ncol;
    const wildfire = this.arena.hasFocus(owner, 'oil-wildfire');

    for (let pi = puddles.length - 1; pi >= 0; pi--) {
      const p = puddles[pi];
      if (time >= p.expiresAt) {
        p.gfx.destroy();
        puddles.splice(pi, 1);
        continue;
      }

      // Repaint as a living pool. Puddles fade out over their last 600ms rather than
      // blinking away, so a floor covered in them drains instead of popping.
      const left = p.expiresAt - time;
      p.gfx.clear();
      const puddleAlpha = left < 600 ? Math.max(0, left / 600) : 1;
      OilFx.drawPuddle(
        p.gfx, tint, p.x, p.y, p.radius, this.worldT,
        puddleAlpha, p.seed, p.ignited, p.green,
      );

      // Green (medi-shot): patches up its owner while they stand in it.
      if (p.green) {
        const self = this.oilFighter(owner);
        if (self.hp > 0 && self.hp < self.maxHp && Phaser.Math.Distance.Between(self.x, self.y, p.x, p.y) <= p.radius) {
          p.healAccum += delta;
          if (p.healAccum >= 500) {
            p.healAccum -= 500;
            self.hp = Math.min(self.maxHp, self.hp + GREEN_PUDDLE_HEAL);
            (owner === 'player' ? this.pfx : this.nfx).sparks(self.x, self.y + 10, 2, { speed: 50, life: 300, depth: 6 });
          }
        }
      }
      if (this.isAmber(owner)) AmberFx.drawInclusion(p.gfx, p.x, p.y, p.radius, p.seed, puddleAlpha);

      // Ignited: instant fire DOT when enemy steps in, plus slow tick damage
      if (p.ignited) {
        const inPuddle = enemy.hp > 0 && Phaser.Math.Distance.Between(enemy.x, enemy.y, p.x, p.y) <= p.radius;
        if (inPuddle && enemy.oilyBurnUntil <= time) {
          enemy.oilyBurnUntil = time + 5000 * enemy.statusDurMult;
          enemy.oilyBurnAccum = 0;
          this.arena.showFloatingText(enemy.x, enemy.y - 30, 'Burning!', '#ff4400');
        }
        p.igniteTickAccum += delta;
        if (p.igniteTickAccum >= 300) {
          p.igniteTickAccum -= 300;
          // Wildfire: fire runs into any puddle this one touches.
          if (wildfire) {
            for (const q of puddles) {
              if (!q.ignited && Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) <= p.radius + q.radius) this.ignitePuddle(q);
            }
          }
          if (inPuddle) {
            enemy.takeDamage(wildfire ? WILDFIRE_PUDDLE_TICK : 2, { source: p, sourceX: p.x, sourceY: p.y, dot: true });
            this.arena.spawnHitFlash(enemy.x, enemy.y, OIL.flame);
          }
        }
      }

      // Oily: apply to any enemy standing in the puddle
      if (enemy.hp > 0 && Phaser.Math.Distance.Between(enemy.x, enemy.y, p.x, p.y) <= p.radius) {
        enemy.oilyUntil = time + 8000;
      }
    }
  }

  // ── Oily burn ─────────────────────────────────────────────────────────────

  private updateOilyBurn(time: number, delta: number, owner: 'player' | 'npc'): void {
    const target = owner === 'player' ? this.arena.player : this.arena.npc;
    const tick = this.arena.hasFocus(owner === 'player' ? 'npc' : 'player', 'oil-wildfire') ? WILDFIRE_BURN_TICK : 3;
    if (target.oilyBurnUntil > time) {
      if (owner === 'player') {
        this.playerOilyBurnAccum += delta;
        if (this.playerOilyBurnAccum >= 500) {
          this.playerOilyBurnAccum -= 500;
          target.takeDamage(tick, { dot: true });
          this.arena.spawnHitFlash(target.x, target.y, OIL.flame);
        }
      } else {
        this.npcOilyBurnAccum += delta;
        if (this.npcOilyBurnAccum >= 500) {
          this.npcOilyBurnAccum -= 500;
          target.takeDamage(tick, { dot: true });
          this.arena.spawnHitFlash(target.x, target.y, OIL.flame);
        }
      }
    } else {
      if (owner === 'player') this.playerOilyBurnAccum = 0;
      else this.npcOilyBurnAccum = 0;
    }
  }

  // ── Oily visual aura ─────────────────────────────────────────────────────

  /**
   * The Oily debuff's continuous tell, and the burning one layered on top of it. Both states
   * are the same coating — coated crude and coated crude that has caught — so a victim reads
   * the same whichever fighter is wearing it, and the burn is visibly a consequence of the
   * coat rather than an unrelated effect.
   */
  private updateOilyVisual(owner: 'player' | 'npc', time: number, delta: number): void {
    const fighter = owner === 'player' ? this.arena.player : this.arena.npc;
    const isOily = fighter.oilyUntil > time;
    const isBurning = fighter.oilyBurnUntil > time;
    const existing = owner === 'player' ? this.playerCoat : this.npcCoat;

    if (!isOily && !isBurning) {
      if (existing) {
        existing.destroy();
        if (owner === 'player') this.playerCoat = null; else this.npcCoat = null;
      }
      return;
    }

    // The coating belongs to whoever *applied* it, so a future oil skin recolours the
    // slick their victim is wearing rather than the victim's own palette.
    let coat = existing;
    if (!coat) {
      coat = new OilCoat(this.arena.scene, owner === 'player' ? this.ncol : this.pcol, 27);
      if (owner === 'player') this.playerCoat = coat; else this.npcCoat = coat;
    }
    coat.setBurning(isBurning);
    coat.update(delta, fighter.x, fighter.y, fighter.forceInvisible ? 0 : fighter.alpha);
  }

  // ── Shared: who a side shoots at ─────────────────────────────────────────

  /** The live, targetable foes of one side. */
  private foesOf(owner: 'player' | 'npc'): Fighter[] {
    if (owner === 'player') return this.arena.enemies.filter((t) => t?.active && t.hp > 0 && this.arena.isTargetable(t));
    const p = this.arena.player;
    return !this.arena.isInvasion && p?.active && p.hp > 0 ? [p] : [];
  }

  private nearestFoe(owner: 'player' | 'npc', x: number, y: number, range = Infinity): Fighter | null {
    let best: Fighter | null = null, bestD = range;
    for (const t of this.foesOf(owner)) {
      const d = Phaser.Math.Distance.Between(x, y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  /** AoE damage from one side. */
  private hitArea(owner: 'player' | 'npc', x: number, y: number, r: number, dmg: number, color: number): void {
    if (owner === 'player') { this.arena.damagePlayerTargets(x, y, r, dmg, color); return; }
    const p = this.arena.player;
    if (p.hp > 0 && Phaser.Math.Distance.Between(x, y, p.x, p.y) <= r) {
      p.takeDamage(dmg);
      this.arena.spawnHitFlash(p.x, p.y, color);
    }
  }

  private isEnemyShot(owner: 'player' | 'npc', proj: Projectile): boolean {
    return owner === 'player' ? !proj.isFromPlayer : proj.isFromPlayer;
  }

  private killShot(proj: Projectile): void {
    proj.setActive(false).setVisible(false);
    (proj.body as Phaser.Physics.Arcade.Body).stop();
  }

  // ── Shared: a drone laser ────────────────────────────────────────────────

  /**
   * One drone laser from (x1,y1) to the mark. Every drone-laser source — a volley, an Overclock
   * tracer, the turret, the Convoy's gunner car — comes through here, so each one burns the oil
   * off an Oily foe, lights (or, Medi, greens) your puddles, clips enemy shots along its path,
   * blows up your barrel and kicks your Shredder into gear.
   */
  private droneLaser(
    owner: 'player' | 'npc', x1: number, y1: number, tx: number, ty: number, dmg: number,
    opts: { medi?: boolean; color?: number; width?: number; radius?: number } = {},
  ): void {
    const scene = this.arena.scene;
    const now = scene.time.now;
    const fx = owner === 'player' ? this.pfx : this.nfx;
    fx.beam(x1, y1, tx, ty, { width: opts.width ?? 2.6, duration: 200, impact: 9, depth: 8, color: opts.color });

    // A laser landing on an Oily enemy burns the oil straight off them.
    for (const foe of this.foesOf(owner)) {
      if (foe.oilyUntil > now && Phaser.Math.Distance.Between(tx, ty, foe.x, foe.y) <= 40) {
        foe.oilyUntil = 0;
        foe.oilyBurnUntil = now + 5000 * foe.statusDurMult;
        foe.oilyBurnAccum = 0;
      }
    }

    // Your own puddle at the mark: lit — or, from a Medi-Drone, turned green.
    for (const p of owner === 'player' ? this.playerOilPuddles : this.npcOilPuddles) {
      if (Phaser.Math.Distance.Between(tx, ty, p.x, p.y) > p.radius + 20) continue;
      if (opts.medi) {
        if (!p.green) { p.green = true; fx.ring(p.x, p.y, 6, p.radius, 0x66dd66, 320, 3, 3); }
      } else if (!p.ignited) this.shootPuddleAlight(p);
    }

    this.hitArea(owner, tx, ty, opts.radius ?? 40, dmg, opts.color ?? OIL.gold);

    // Enemy shots crossing the beam are cut down.
    for (const go of this.arena.projectiles.getChildren()) {
      const proj = go as Projectile;
      if (!proj.active || !this.isEnemyShot(owner, proj)) continue;
      if (this.arena.pointToSegmentDist(proj.x, proj.y, x1, y1, tx, ty) <= 14) {
        this.killShot(proj);
        fx.sparks(proj.x, proj.y, 5, { speed: 140, life: 260, depth: 9 });
      }
    }

    this.droneLaserStruck(owner, x1, y1, tx, ty);
  }

  /** What a drone laser does to your own hardware it crosses: barrels blow, F+ shredders drive. */
  private droneLaserStruck(owner: 'player' | 'npc', x1: number, y1: number, x2: number, y2: number): void {
    const barrel = owner === 'player' ? this.playerBarrel : this.npcBarrel;
    if (barrel?.active && this.arena.pointToSegmentDist(barrel.x, barrel.y, x1, y1, x2, y2) <= 24) {
      this.explodeBarrel(barrel, owner, false, true);
      if (owner === 'player') this.playerBarrel = null; else this.npcBarrel = null;
    }
    const sh = this.shredders[owner];
    if (sh && sh.fly >= 1 && owner === 'player' && this.arena.hasUpgrade('f')
        && this.arena.pointToSegmentDist(sh.x, sh.y, x1, y1, x2, y2) <= SHREDDER_HALF_W + 10) {
      this.driveShredder(sh, SHREDDER_DRIVE_MS);
    }
  }

  // ── Shared: rockets ──────────────────────────────────────────────────────

  /** A rocket flying at a point and bursting there. Rockets that land on your puddle blow it. */
  private fireRocket(
    owner: 'player' | 'npc', x: number, y: number, tx: number, ty: number,
    damage: number, radius: number, speed: number,
  ): void {
    const gfx = this.arena.scene.add.graphics().setDepth(9).setPosition(x, y);
    OilFx.drawRocket(gfx, owner === 'player' ? this.pcol : this.ncol);
    gfx.setRotation(Math.atan2(ty - y, tx - x));
    (owner === 'player' ? this.pfx : this.nfx).muzzleFlash(x, y, Math.atan2(ty - y, tx - x), 0.6, 9);
    this.rockets.push({ gfx, owner, x, y, tx, ty, speed, damage, radius: splashOf(this.oilFighter(owner), radius), smokeAccum: 0 });
  }

  private updateRockets(dt: number): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const fx = r.owner === 'player' ? this.pfx : this.nfx;
      const d = Phaser.Math.Distance.Between(r.x, r.y, r.tx, r.ty);
      const step = r.speed * dt;
      if (d <= step || !r.gfx.active) {
        r.gfx.destroy();
        this.rockets.splice(i, 1);
        this.burstRocket(r);
        continue;
      }
      r.x += ((r.tx - r.x) / d) * step;
      r.y += ((r.ty - r.y) / d) * step;
      r.gfx.setPosition(r.x, r.y);
      r.smokeAccum += dt;
      if (r.smokeAccum >= 0.04) { r.smokeAccum = 0; fx.smoke(r.x, r.y, 1, 4, 8); }
    }
  }

  private burstRocket(r: OilRocket): void {
    const fx = r.owner === 'player' ? this.pfx : this.nfx;
    fx.explosion(r.tx, r.ty, r.radius, { debris: 4, smoke: 2 });
    this.hitArea(r.owner, r.tx, r.ty, r.radius, r.damage, OIL.flame);
    this.droneLaserStruck(r.owner, r.tx, r.ty, r.tx, r.ty);
    // A rocket into your own puddle sets the whole pool off.
    const puddles = r.owner === 'player' ? this.playerOilPuddles : this.npcOilPuddles;
    for (let i = puddles.length - 1; i >= 0; i--) {
      const p = puddles[i];
      if (Phaser.Math.Distance.Between(r.tx, r.ty, p.x, p.y) > p.radius + 10) continue;
      puddles.splice(i, 1);
      p.gfx.destroy();
      fx.explosion(p.x, p.y, splashOf(this.oilFighter(r.owner), PUDDLE_BLAST_RADIUS), { spatter: 14, smoke: 4, debris: 4, duration: 480 });
      fx.oilPillar(p.x, p.y, 24, 70);
      this.arena.scene.cameras.main.shake(140, 0.005);
      this.hitArea(r.owner, p.x, p.y, splashOf(this.oilFighter(r.owner), PUDDLE_BLAST_RADIUS), PUDDLE_BLAST_DAMAGE, OIL.flame);
      if (r.owner === 'player') this.arena.recordMasteryStat('puddleIgnites', 1);
    }
  }

  // ── F: the Shredder ───────────────────────────────────────────────────────

  /** Throw the chipper out toward a point — a short way at most — where it stands 5s. */
  doThrowShredder(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const caster = this.oilFighter(owner);
    if (!caster?.active) return;
    this.shredders[owner]?.gfx.destroy();
    const ang = this.aimFrom(caster, tx, ty);
    const d = Math.min(SHREDDER_THROW, Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty));
    const W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
    const toX = Phaser.Math.Clamp(caster.x + Math.cos(ang) * Math.max(60, d), 40, W - 40);
    const toY = Phaser.Math.Clamp(caster.y + Math.sin(ang) * Math.max(60, d), 40, H - 40);
    const now = this.arena.scene.time.now;
    this.shredders[owner] = {
      gfx: this.arena.scene.add.graphics().setDepth(4),
      owner, x: caster.x, y: caster.y, angle: ang,
      fromX: caster.x, fromY: caster.y, toX, toY, fly: 0,
      expiresAt: now + SHREDDER_MS + 300, driveUntil: 0, biteAccum: 0, chew: 0, jolt: 0,
    };
  }

  /** Bot (via CastContext): the npc's Shredder. */
  doNpcShredder(tx: number, ty: number): void { this.doThrowShredder(tx, ty, 'npc'); }

  /** F+: start it driving, or (already driving) add to the run. */
  private driveShredder(sh: Shredder, ms: number): void {
    const now = this.arena.scene.time.now;
    const fx = sh.owner === 'player' ? this.pfx : this.nfx;
    if (sh.driveUntil > now) {
      sh.driveUntil = Math.min(now + SHREDDER_DRIVE_CAP_MS, sh.driveUntil + SHREDDER_EXTEND_MS);
      fx.ring(sh.x, sh.y, 6, 40, OIL.gold, 260, 3, 5);
    } else {
      sh.driveUntil = now + ms;
      fx.ring(sh.x, sh.y, 8, 60, OIL.flame, 360, 4, 5);
      fx.smoke(sh.x, sh.y, 3, 16, 5);
    }
    sh.jolt = 1;
  }

  private updateShredder(owner: 'player' | 'npc', time: number, dt: number): void {
    const sh = this.shredders[owner];
    if (!sh) return;
    const fx = owner === 'player' ? this.pfx : this.nfx;
    sh.jolt = Math.max(0, sh.jolt - dt * 5);

    // The throw: a short arc out, then a thump as it lands.
    if (sh.fly < 1) {
      sh.fly = Math.min(1, sh.fly + dt / 0.3);
      sh.x = sh.fromX + (sh.toX - sh.fromX) * sh.fly;
      sh.y = sh.fromY + (sh.toY - sh.fromY) * sh.fly;
      if (sh.fly >= 1) {
        fx.ring(sh.x, sh.y, 4, 46, OIL.chrome, 300, 4, 4);
        fx.smoke(sh.x, sh.y, 2, 14, 3);
        fx.sparks(sh.x, sh.y, 8, { speed: 150, life: 300, depth: 9 });
        this.arena.scene.cameras.main.shake(80, 0.003);
      }
    } else {
      const driving = sh.driveUntil > time;
      if (driving) {
        // F+: grinds its way at the nearest foe, chewing them and their shots up.
        const foe = this.nearestFoe(owner, sh.x, sh.y);
        if (foe) {
          const want = Math.atan2(foe.y - sh.y, foe.x - sh.x);
          const diff = Phaser.Math.Angle.Wrap(want - sh.angle);
          sh.angle += Math.sign(diff) * Math.min(Math.abs(diff), 3.2 * dt);
          const W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
          sh.x = Phaser.Math.Clamp(sh.x + Math.cos(sh.angle) * SHREDDER_SPEED * dt, 30, W - 30);
          sh.y = Phaser.Math.Clamp(sh.y + Math.sin(sh.angle) * SHREDDER_SPEED * dt, 30, H - 30);
        }
        sh.biteAccum += dt * 1000;
        if (sh.biteAccum >= SHREDDER_BITE_MS) {
          sh.biteAccum -= SHREDDER_BITE_MS;
          for (const t of this.foesOf(owner)) {
            if (Phaser.Math.Distance.Between(sh.x, sh.y, t.x, t.y) > SHREDDER_HALF_L + 12) continue;
            t.takeDamage(SHREDDER_BITE_DMG, { source: this.oilFighter(owner), sourceX: sh.x, sourceY: sh.y });
            fx.shrapnel(t.x, t.y, 3, 18, 9);
            sh.jolt = 1;
          }
        }
        // It drinks up your puddles on the way: +3s of run each.
        const puddles = owner === 'player' ? this.playerOilPuddles : this.npcOilPuddles;
        for (let i = puddles.length - 1; i >= 0; i--) {
          const p = puddles[i];
          if (Phaser.Math.Distance.Between(sh.x, sh.y, p.x, p.y) > p.radius * 0.6) continue;
          puddles.splice(i, 1);
          p.gfx.destroy();
          sh.driveUntil = Math.min(time + SHREDDER_DRIVE_CAP_MS, sh.driveUntil + SHREDDER_EXTEND_MS);
          fx.spatter(sh.x, sh.y, 6, { speed: 110, size: 3, life: 380, depth: 5 });
        }
        // Parked when the run ends, for another 5s.
        sh.expiresAt = Math.max(sh.expiresAt, sh.driveUntil + SHREDDER_MS);
        if (Math.random() < dt * 8) fx.smoke(sh.x - Math.cos(sh.angle) * 26, sh.y - Math.sin(sh.angle) * 26, 1, 6, 5);
      }
      sh.chew += dt * (driving ? 22 : 9);

      if (time >= sh.expiresAt) {
        fx.explosion(sh.x, sh.y, 40, { debris: 7, smoke: 2, slick: false });
        sh.gfx.destroy();
        this.shredders[owner] = null;
        return;
      }

      // Enemy shots that touch the box are shredded.
      const c = Math.cos(-sh.angle), s = Math.sin(-sh.angle);
      for (const go of this.arena.projectiles.getChildren()) {
        const proj = go as Projectile;
        if (!proj.active || !this.isEnemyShot(owner, proj)) continue;
        const rx = proj.x - sh.x, ry = proj.y - sh.y;
        const lx = c * rx - s * ry, ly = s * rx + c * ry;
        if (Math.abs(lx) > SHREDDER_HALF_L + 6 || Math.abs(ly) > SHREDDER_HALF_W + 6) continue;
        this.killShot(proj);
        this.shredShot(owner, sh.x, sh.y, sh.angle, proj.x, proj.y);
        sh.jolt = 1;
      }
    }

    sh.gfx.clear();
    const left = sh.expiresAt - time;
    OilFx.drawShredder(
      sh.gfx, owner === 'player' ? this.pcol : this.ncol, sh.x, sh.y, sh.angle, sh.chew,
      sh.driveUntil > time, sh.jolt, left < 600 ? Math.max(0, left / 600) : 1,
      sh.fly < 1 ? Math.sin(sh.fly * Math.PI) * 18 : 0,
    );
  }

  /**
   * One shot torn up — by a Shredder or the Convoy's shredder car. Chips fly out of the chute;
   * half the time a puddle comes out with them, a quarter of the time a pile of scrap.
   */
  private shredShot(owner: 'player' | 'npc', x: number, y: number, ang: number, px: number, py: number, trainLaid = false): void {
    const fx = owner === 'player' ? this.pfx : this.nfx;
    fx.shrapnel(px, py, 4, 22, 9);
    fx.sparks(px, py, 5, { speed: 160, life: 260, depth: 9 });
    if (owner === 'player') this.arena.recordMasteryStat('shieldBlocks', 1);
    // Out of the chute at the back.
    const bx = x - Math.cos(ang) * (SHREDDER_HALF_L + 22), by = y - Math.sin(ang) * (SHREDDER_HALF_L + 22);
    fx.spatter(bx, by, 4, { angle: ang + Math.PI, spread: 0.6, speed: 140, size: 2.6, life: 380, depth: 5 });
    const roll = Math.random();
    if (roll < SHRED_SCRAP_CHANCE) this.dropScrap(bx + Phaser.Math.Between(-14, 14), by + Phaser.Math.Between(-14, 14), owner);
    if (Math.random() < SHRED_PUDDLE_CHANCE) this.spawnOilPuddle(bx, by, owner, trainLaid);
  }

  private dropScrap(x: number, y: number, owner: 'player' | 'npc'): void {
    const W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
    x = Phaser.Math.Clamp(x, 24, W - 24);
    y = Phaser.Math.Clamp(y, 24, H - 24);
    this.scraps.push({
      gfx: this.arena.scene.add.graphics().setDepth(3), owner, x, y,
      expiresAt: this.arena.scene.time.now + SCRAP_MS, seed: Math.random() * 10,
    });
    (owner === 'player' ? this.pfx : this.nfx).sparks(x, y, 4, { speed: 90, life: 260, depth: 6 });
  }

  /** Scrap lies about; its owner walking over it builds a drone on the spot. */
  private updateScraps(time: number, dt: number): void {
    for (let i = this.scraps.length - 1; i >= 0; i--) {
      const sc = this.scraps[i];
      const f = this.oilFighter(sc.owner);
      const drones = sc.owner === 'player' ? this.playerDrones : this.npcDrones;
      const cap = sc.owner === 'player' ? 6 : 4;
      const dead = time >= sc.expiresAt || !f?.active;
      if (!dead && f.hp > 0 && drones.length < cap) {
        const d = Phaser.Math.Distance.Between(sc.x, sc.y, f.x, f.y);
        if (d <= 28) {
          sc.gfx.destroy();
          this.scraps.splice(i, 1);
          if (sc.owner === 'player' && drones.length < cap) this.arena.broadcastMasteryCast('oil-spawn');
          this.doSpawnDrone(sc.owner);
          continue;
        }
        // Pulled in to its owner from close by, so a near miss still counts.
        if (d <= SCRAP_MAGNET) {
          const k = Math.min(1, (220 * dt) / d);
          sc.x += (f.x - sc.x) * k;
          sc.y += (f.y - sc.y) * k;
        }
      }
      if (dead) {
        sc.gfx.destroy();
        this.scraps.splice(i, 1);
        continue;
      }
      const left = sc.expiresAt - time;
      sc.gfx.clear();
      OilFx.drawScrap(sc.gfx, sc.owner === 'player' ? this.pcol : this.ncol, sc.x, sc.y, sc.seed, this.worldT,
        left < 1200 ? (Math.floor(left / 120) % 2 ? 0.4 : 1) : 1);
    }
  }

  /** Bot: the npc has a Shredder out right now. */
  npcOilShredderUp(): boolean { return !!this.shredders.npc; }

  // ── Overdrive (player legacy Q, NPC still uses this) ─────────────────────

  doStartOverdrive(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const drones = owner === 'player' ? this.playerDrones : this.npcDrones;
    if (drones.length === 0) return;
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    const duration = 500 * drones.length;
    if (owner === 'player') {
      this.playerOverdriveDroneCount = drones.length;
      this.playerOverdriveActive = true;
      this.playerOverdriveEnd = this.arena.scene.time.now + duration;
      this.playerOverdriveAngle = angle;
      this.playerOverdriveTickAccum = 0;
      this.arena.nukeChanneling = true;
      this.arena.nukeChannelEnd = this.playerOverdriveEnd;
      if (!this.playerOverdriveGfx) this.playerOverdriveGfx = this.arena.scene.add.graphics().setDepth(7);
    } else {
      this.npcOverdriveActive = true;
      this.npcOverdriveEnd = this.arena.scene.time.now + duration;
      this.npcOverdriveAngle = angle;
      this.npcOverdriveTickAccum = 0;
      this.arena.npcNukeChanneling = true;
      this.arena.npcNukeChannelEnd = this.npcOverdriveEnd;
      if (!this.npcOverdriveGfx) this.npcOverdriveGfx = this.arena.scene.add.graphics().setDepth(7);
    }
  }

  private updatePlayerOverdrive(time: number, delta: number, mouseX: number, mouseY: number): void {
    if (!this.playerOverdriveActive) return;
    const player = this.arena.player;
    if (time >= this.playerOverdriveEnd) {
      this.playerOverdriveActive = false;
      this.arena.nukeChanneling = false;
      if (this.arena.hasUpgrade('q')) {
        for (let i = 0; i < this.playerOverdriveDroneCount; i++) {
          const mx = mouseX, my = mouseY;
          this.arena.scene.time.delayedCall(i * 500, () => this.fireSalvoBomb(mx, my));
        }
      }
      for (const d of this.playerDrones) {
        this.pfx.smoke(d.gfx.x, d.gfx.y, 1, 7, 5);
        d.gfx.destroy();
      }
      this.playerDrones = [];
      if (this.playerOverdriveGfx) { this.playerOverdriveGfx.destroy(); this.playerOverdriveGfx = null; }
    } else {
      const tgtAng = Math.atan2(mouseY - player.y, mouseX - player.x);
      const diff = Phaser.Math.Angle.Wrap(tgtAng - this.playerOverdriveAngle);
      const rotSpeed = (18 * Math.PI / 180) * delta / 1000;
      this.playerOverdriveAngle += Math.sign(diff) * Math.min(Math.abs(diff), rotSpeed);
      const endX = player.x + Math.cos(this.playerOverdriveAngle) * 1000;
      const endY = player.y + Math.sin(this.playerOverdriveAngle) * 1000;
      if (this.playerOverdriveGfx) {
        this.drawOverdriveBeam(this.playerOverdriveGfx, this.pcol, player.x, player.y, endX, endY);
      }
      this.playerOverdriveTickAccum += delta;
      if (this.playerOverdriveTickAccum >= 100) {
        this.playerOverdriveTickAccum -= 100;
        this.arena.damagePlayerTargets(
          player.x, player.y, 0, 0, 0xff6600, // sentinel call
        );
        // Direct beam damage
        const npc = this.arena.npc;
        if (npc.hp > 0) {
          const d = this.arena.pointToSegmentDist(npc.x, npc.y, player.x, player.y, endX, endY);
          if (d <= 30) {
            npc.takeDamage(15);
            this.arena.spawnHitFlash(npc.x, npc.y, OIL.flame);
          }
        }
      }
    }
  }

  private updateNpcOverdrive(time: number, delta: number): void {
    if (!this.npcOverdriveActive) return;
    const npc = this.arena.npc;
    if (time >= this.npcOverdriveEnd) {
      this.npcOverdriveActive = false;
      this.arena.npcNukeChanneling = false;
      for (const d of this.npcDrones) {
        this.nfx.smoke(d.gfx.x, d.gfx.y, 1, 7, 5);
        d.gfx.destroy();
      }
      this.npcDrones = [];
      if (this.npcOverdriveGfx) { this.npcOverdriveGfx.destroy(); this.npcOverdriveGfx = null; }
    } else {
      const aimX = this.arena.player.x, aimY = this.arena.player.y;
      const tgtAng = Math.atan2(aimY - npc.y, aimX - npc.x);
      const diff = Phaser.Math.Angle.Wrap(tgtAng - this.npcOverdriveAngle);
      const rotSpeed = (18 * Math.PI / 180) * delta / 1000;
      this.npcOverdriveAngle += Math.sign(diff) * Math.min(Math.abs(diff), rotSpeed);
      const endX = npc.x + Math.cos(this.npcOverdriveAngle) * 1000;
      const endY = npc.y + Math.sin(this.npcOverdriveAngle) * 1000;
      if (this.npcOverdriveGfx) {
        this.drawOverdriveBeam(this.npcOverdriveGfx, this.ncol, npc.x, npc.y, endX, endY);
      }
      this.npcOverdriveTickAccum += delta;
      if (this.npcOverdriveTickAccum >= 100) {
        this.npcOverdriveTickAccum -= 100;
        const player = this.arena.player;
        const d = this.arena.pointToSegmentDist(player.x, player.y, npc.x, npc.y, endX, endY);
        if (d <= 30) {
          player.takeDamage(15);
          this.arena.spawnHitFlash(player.x, player.y, OIL.flame);
        }
      }
    }
  }

  /**
   * The Overdrive lance: a churning column of burning crude rather than a flat orange bar.
   * Repainted every frame off `worldT`, so the beam boils along its length while it sweeps.
   */
  private drawOverdriveBeam(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x1: number, y1: number, x2: number, y2: number,
  ): void {
    g.clear();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const px = -Math.sin(ang), py = Math.cos(ang);
    const t = this.worldT;

    // Outer soot sleeve, so the lance reads as burning fuel rather than as a laser.
    g.lineStyle(30, tint(OIL.tar), 0.3);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath();

    // Flame licks flapping off both flanks along the whole run.
    const steps = Math.max(6, Math.round(dist / 60));
    for (let i = 0; i < steps; i++) {
      const f = (i + 0.5) / steps;
      const cx = x1 + (x2 - x1) * f, cy = y1 + (y2 - y1) * f;
      for (const s of [1, -1]) {
        const wob = Math.sin(t * 9 + i * 1.7 + (s > 0 ? 0 : 2.1));
        oilFlame(
          g, tint, cx + px * s * 5, cy + py * s * 5,
          ang + s * (Math.PI / 2) * (0.55 + wob * 0.12),
          14 + wob * 6, 6, wob * 8, 0.7,
        );
      }
    }

    // Core: crude, then flame, then a white heart running the length of the lance.
    g.lineStyle(20, tint(OIL.ember), 0.55);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath();
    g.lineStyle(12, tint(OIL.flame), 0.8);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath();
    g.lineStyle(5 + Math.sin(t * 22) * 1.5, tint(OIL.gold), 0.95);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath();

    // Muzzle bloom where the lance leaves the caster.
    g.fillStyle(tint(OIL.white), 0.75);
    g.fillCircle(x1 + Math.cos(ang) * 14, y1 + Math.sin(ang) * 14, 9 + Math.sin(t * 26) * 2);
  }

  private fireSalvoBomb(tx: number, ty: number): void {
    const player = this.arena.player;
    const scene = this.arena.scene;
    const gfx = scene.add.graphics().setPosition(player.x, player.y).setDepth(8);
    OilFx.drawBarrel(gfx, this.pcol, 0, 1, true);
    gfx.setScale(0.42);
    const launch = Math.atan2(ty - player.y, tx - player.x);
    this.pfx.muzzleFlash(player.x, player.y, launch, 0.8, 9);
    scene.tweens.add({
      targets: gfx, x: tx, y: ty, rotation: Math.PI * 3, duration: 450, ease: 'Power2',
      onUpdate: () => { if (gfx.active) this.pfx.smoke(gfx.x, gfx.y, 1, 5, 5); },
      onComplete: () => {
        gfx.destroy();
        this.pfx.explosion(tx, ty, splashOf(this.arena.player, 58), { debris: 6, smoke: 2 });
        this.arena.damagePlayerTargets(tx, ty, splashOf(this.arena.player, 50), 10, OIL.flame);
      },
    });
  }

  // ── Train Morph (Q revamp) ────────────────────────────────────────────────

  doStartTrainMorph(owner: 'player' | 'npc'): void {
    if (owner !== 'player') return; // NPC doesn't train morph
    const time = this.arena.scene.time.now;
    this.playerTrainActive = true;
    const express = this.arena.hasFocus('player', 'oil-express');
    this.playerTrainEndsAt = time + (express ? EXPRESS_TRAIN_MS : TRAIN_MS);
    this.playerTrainDirX = 1;
    this.playerTrainDirY = 0;
    this.playerTrainSegments = [];
    this.playerTrainPosHistory = [];
    this.playerTrainPuddleAccum = 0;
    this.playerTrainHitAccum = 0;
    this.trainSpeedBonus = express ? EXPRESS_TRAIN_SPEED : 1;
    this.trainDamageMult = express ? EXPRESS_TRAIN_DMG : 1;
    this.playerTrainGfx = this.arena.scene.add.graphics().setDepth(9);
    // Q+ Convoy: two of the three specials, in a random order; the oil car always rides last.
    this.convoy = this.arena.hasUpgrade('q')
      ? Phaser.Utils.Array.Shuffle(['gunner', 'shredder', 'rocket'] as ConvoyKind[]).slice(0, 2)
      : [];
    this.convoyAcc = { oil: 0, gunner: 0, shredder: 0, rocket: 0 };

    // The morph itself: steam blasted out of the frame as the locomotive assembles.
    const p = this.arena.player;
    this.pfx.ring(p.x, p.y, 8, 90, OIL.chrome, 420, 5, 8);
    this.pfx.smoke(p.x, p.y, 5, 26, 4);
    this.pfx.sparks(p.x, p.y, 14, { speed: 240, life: 420, depth: 9 });
    this.arena.scene.cameras.main.shake(200, 0.005);
  }

  /** Q+ Convoy: what car `i` of `n` is. The last is the oil car; the 1st and 3rd carry the specials. */
  private convoyKindAt(i: number, n: number): ConvoyKind | null {
    if (this.convoy.length === 0) return null;
    if (i === n - 1) return 'oil';
    if (i === 0) return this.convoy[0] ?? null;
    if (i === 2) return this.convoy[1] ?? null;
    return null;
  }

  private updateTrain(time: number, delta: number): void {
    if (!this.playerTrainActive) return;

    if (time > this.playerTrainEndsAt) {
      this.endTrainMorph();
      return;
    }

    const player = this.arena.player;
    const speed = 200 * this.trainSpeedBonus;

    // Apply direction-based movement (override WASD)
    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(this.playerTrainDirX * speed, this.playerTrainDirY * speed);

    // Record position history (every frame)
    this.playerTrainPosHistory.unshift({ x: player.x, y: player.y });
    const maxHistory = 300; // cap buffer
    if (this.playerTrainPosHistory.length > maxHistory) this.playerTrainPosHistory.length = maxHistory;

    // Update segment positions (each segment trails by ~30px of history)
    const SEGMENT_SPACING = 12; // history frames between segments
    while (this.playerTrainSegments.length < Math.floor(this.playerTrainPosHistory.length / SEGMENT_SPACING)) {
      this.playerTrainSegments.push({ x: player.x, y: player.y, lastHitAt: 0, angle: 0 });
    }
    for (let i = 0; i < this.playerTrainSegments.length; i++) {
      const seg = this.playerTrainSegments[i];
      const histIdx = Math.min((i + 1) * SEGMENT_SPACING, this.playerTrainPosHistory.length - 1);
      seg.x = this.playerTrainPosHistory[histIdx].x;
      seg.y = this.playerTrainPosHistory[histIdx].y;
      // Each car points at whatever is coupled in front of it, so the rake bends round corners
      // instead of every wagon facing the same way.
      const ahead = i === 0 ? { x: player.x, y: player.y } : this.playerTrainSegments[i - 1];
      const dx = ahead.x - seg.x, dy = ahead.y - seg.y;
      if (dx !== 0 || dy !== 0) seg.angle = Math.atan2(dy, dx);
    }
    const segs = this.playerTrainSegments;
    // The more it has drunk, the hotter it runs.
    const stoked = this.trainDamageMult > 1.5;

    // Draw the rake back to front so each car overlaps the one behind it, then the locomotive
    // last of all — the head is the player, so it has to sit on top of its own train.
    if (this.playerTrainGfx) {
      const g = this.playerTrainGfx;
      g.clear();
      const amber = this.isAmber('player');
      for (let i = segs.length - 1; i >= 0; i--) {
        const seg = segs[i];
        if (amber) AmberFx.drawStampeder(g, seg.x, seg.y, seg.angle, this.worldT, stoked, i);
        else OilFx.drawTrainCar(g, this.pcol, seg.x, seg.y, seg.angle, this.worldT, false, stoked, i);
        const kind = this.convoyKindAt(i, segs.length);
        if (kind) OilFx.drawConvoyCar(g, this.pcol, kind, seg.x, seg.y, seg.angle, this.worldT, this.convoyGunAim, this.convoyAcc[kind]);
      }
      const headAngle = Math.atan2(this.playerTrainDirY, this.playerTrainDirX);
      if (amber) AmberFx.drawRexMount(g, player.x, player.y, headAngle, this.worldT, stoked);
      else OilFx.drawTrainCar(g, this.pcol, player.x, player.y, headAngle, this.worldT, true, stoked, 0);
    }

    // Drop an oil puddle off the tail every 2s. The train never drinks its own spill.
    this.playerTrainPuddleAccum += delta;
    if (this.playerTrainPuddleAccum >= 2000) {
      this.playerTrainPuddleAccum -= 2000;
      const tail = segs[segs.length - 1] ?? player;
      this.spawnOilPuddle(tail.x, tail.y, 'player', true);
    }

    // Slurp: any other puddle of yours the locomotive runs over is drunk — longer, faster, harder.
    for (let i = this.playerOilPuddles.length - 1; i >= 0; i--) {
      const p = this.playerOilPuddles[i];
      if (p.trainLaid) continue;
      if (Phaser.Math.Distance.Between(player.x, player.y, p.x, p.y) > p.radius * 0.7) continue;
      this.playerOilPuddles.splice(i, 1);
      p.gfx.destroy();
      this.playerTrainEndsAt += TRAIN_SLURP_MS;
      this.trainSpeedBonus = Math.min(2, this.trainSpeedBonus + TRAIN_SLURP_SPEED);
      this.trainDamageMult = Math.min(3, this.trainDamageMult + TRAIN_SLURP_DMG);
      this.arena.recordMasteryStat('coalOverloads', 1);
      this.pfx.spatter(p.x, p.y, 8, { speed: 150, size: 3.4, life: 420, depth: 8 });
      this.pfx.ring(player.x, player.y, 6, 44, OIL.gold, 300, 3, 8);
      this.pfx.smoke(player.x, player.y - 6, 2, 12, 8);
    }

    // Contact damage on everything the train runs through
    // Head: shared 500ms cooldown
    this.playerTrainHitAccum += delta;
    if (this.playerTrainHitAccum >= 500) {
      this.playerTrainHitAccum = 0;
      const headDmg = Math.round(8 * this.trainDamageMult);
      const res = this.arena.damagePlayerTargetsCounted(player.x, player.y, 28, headDmg, OIL.gold);
      if (res.hits > 0) {
        // Something went under the cowcatcher: sparks off the rails and a shove of soot.
        const ang = Math.atan2(this.playerTrainDirY, this.playerTrainDirX);
        this.pfx.sparks(player.x, player.y, 8, { angle: ang + Math.PI, spread: 1.1, speed: 220, life: 320 });
        this.pfx.smoke(player.x, player.y, 1, 12, 4);
      }
      if (res.kills > 0) this.arena.recordMasteryStat('trainKills', res.kills);
    }
    // Each segment has its own 500ms cooldown
    const segDmg = Math.round(3 * this.trainDamageMult);
    for (const seg of segs) {
      if (time - seg.lastHitAt < 500) continue;
      const res = this.arena.damagePlayerTargetsCounted(seg.x, seg.y, 20, segDmg, OIL.gold);
      if (res.hits > 0) {
        seg.lastHitAt = time;
        this.pfx.sparks(seg.x, seg.y, 4, { angle: seg.angle + Math.PI, spread: 1, speed: 150, life: 260 });
        if (res.kills > 0) this.arena.recordMasteryStat('trainKills', res.kills);
      }
    }

    this.updateConvoy(delta);
  }

  /** Q+ Convoy: each special car does its job off its own timer. */
  private updateConvoy(delta: number): void {
    if (this.convoy.length === 0) return;
    const segs = this.playerTrainSegments;
    for (let i = 0; i < segs.length; i++) {
      const kind = this.convoyKindAt(i, segs.length);
      if (!kind) continue;
      const car = segs[i];
      this.convoyAcc[kind] += delta;
      if (kind === 'oil') {
        // A big tank leaking out the back every so often.
        if (this.convoyAcc.oil >= 1500) {
          this.convoyAcc.oil = 0;
          this.spawnOilPuddle(car.x - Math.cos(car.angle) * 18, car.y - Math.sin(car.angle) * 18, 'player', true);
        }
      } else if (kind === 'gunner') {
        const foe = this.nearestFoe('player', car.x, car.y, 420);
        if (foe) this.convoyGunAim = Math.atan2(foe.y - car.y, foe.x - car.x);
        if (this.convoyAcc.gunner >= 550 && foe) {
          this.convoyAcc.gunner = 0;
          const mx = car.x + Math.cos(this.convoyGunAim) * 12, my = car.y + Math.sin(this.convoyGunAim) * 12;
          this.pfx.muzzleFlash(mx, my, this.convoyGunAim, 0.55, 10);
          this.droneLaser('player', mx, my, foe.x, foe.y, Math.round(3 * this.trainDamageMult));
        }
      } else if (kind === 'shredder') {
        for (const go of this.arena.projectiles.getChildren()) {
          const proj = go as Projectile;
          if (!proj.active || proj.isFromPlayer) continue;
          if (Phaser.Math.Distance.Between(proj.x, proj.y, car.x, car.y) > 34) continue;
          this.killShot(proj);
          this.shredShot('player', car.x, car.y, car.angle, proj.x, proj.y, true);
        }
        // It chews up track ballast even with nothing to eat, and leaves the odd scrap.
        if (this.convoyAcc.shredder >= 3500) {
          this.convoyAcc.shredder = 0;
          this.dropScrap(car.x - Math.cos(car.angle) * 22, car.y - Math.sin(car.angle) * 22, 'player');
        }
      } else if (kind === 'rocket') {
        if (this.convoyAcc.rocket >= 2400) {
          const foe = this.nearestFoe('player', car.x, car.y, 900);
          if (foe) {
            this.convoyAcc.rocket = 0;
            this.fireRocket('player', car.x, car.y, foe.x, foe.y, Math.round(14 * this.trainDamageMult), 64, 480);
          }
        }
      }
    }
  }

  applyTrainMovement(body: Phaser.Physics.Arcade.Body): void {
    if (!this.playerTrainActive) return;
    const speed = 200 * this.trainSpeedBonus;
    body.setVelocity(this.playerTrainDirX * speed, this.playerTrainDirY * speed);
  }

  private endTrainMorph(): void {
    this.playerTrainActive = false;
    if (this.playerTrainGfx) { this.playerTrainGfx.destroy(); this.playerTrainGfx = null; }
    // Steam dumped off the frame as the rake breaks up back down the line.
    for (let i = 0; i < this.playerTrainSegments.length; i++) {
      const seg = this.playerTrainSegments[i];
      this.arena.scene.time.delayedCall(i * 55, () => {
        this.pfx.smoke(seg.x, seg.y, 2, 12, 4);
        this.pfx.sparks(seg.x, seg.y, 4, { speed: 110, life: 320, depth: 5 });
      });
    }
    this.playerTrainSegments = [];
    this.playerTrainPosHistory = [];
    this.convoy = [];
    const player = this.arena.player;
    this.pfx.smoke(player.x, player.y, 4, 20, 4);
    player.startCooldown('train-morph');
  }

  private clearTrain(): void {
    if (this.playerTrainGfx) { this.playerTrainGfx.destroy(); this.playerTrainGfx = null; }
    this.playerTrainActive = false;
    this.playerTrainSegments = [];
    this.playerTrainPosHistory = [];
    this.convoy = [];
  }

  // ── Oil Mastery: Drone Fleet ──────────────────────────────────────────

  /** Drone Fleet is in force for this side (the player with Oil Mastery on). */
  private fleetOn(owner: 'player' | 'npc'): boolean {
    return owner === 'player' && this.arena.masteryActive;
  }

  private fleetDialCenter(): { x: number; y: number } {
    return { x: this.arena.getSceneWidth() - 62, y: this.arena.getSceneHeight() - 168 };
  }

  private turnFleetDial(dir: number): void {
    const i = (FLEET_KINDS.indexOf(this.fleetKind) + dir + FLEET_KINDS.length) % FLEET_KINDS.length;
    this.fleetKind = FLEET_KINDS[i];
    Sfx.play('ui-click', { volume: 0.25, rate: 0.8 });
  }

  private onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number): void => {
    if (!this.arena.masteryActive || !this.arena.player?.active || this.arena.player.hp <= 0) return;
    this.turnFleetDial(dy > 0 ? 1 : -1);
  };

  /** A press on the dial turns it and fires nothing. True while that press is held. */
  private fleetDialCaptures(pointer: Phaser.Input.Pointer): boolean {
    if (!this.arena.masteryActive) { this.fleetDialDown = false; return false; }
    const down = pointer.leftButtonDown();
    const cam = this.arena.scene.cameras.main;
    const sx = pointer.worldX - (cam?.scrollX ?? 0), sy = pointer.worldY - (cam?.scrollY ?? 0);
    const c = this.fleetDialCenter();
    const over = Math.hypot(sx - c.x, sy - c.y) <= FLEET_DIAL_R + 6;
    if (down && !this.fleetDialDown && over) { this.turnFleetDial(1); this.fleetDialDown = true; }
    if (!down) this.fleetDialDown = false;
    return this.fleetDialDown;
  }

  /** The airframe dial, bottom right — what the next drone off the line will be. */
  private updateFleetDial(show: boolean, delta: number): void {
    if (!show) {
      this.fleetGfx?.setVisible(false);
      this.fleetText?.setVisible(false);
      return;
    }
    const scene = this.arena.scene;
    if (!this.wheelBound && scene.input) {
      scene.input.on('wheel', this.onWheel);
      this.wheelBound = true;
    }
    if (!this.fleetGfx) this.fleetGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.fleetText) {
      this.fleetText = scene.add.text(0, 0, '', {
        fontFamily: FONT_DISPLAY, fontSize: '12px', color: '#ffd27a', stroke: '#140d08', strokeThickness: 4,
      }).setOrigin(0.5, 0).setDepth(22.1).setScrollFactor(0);
    }
    const n = FLEET_KINDS.length;
    const target = -(FLEET_KINDS.indexOf(this.fleetKind) / n) * Math.PI * 2;
    let d = target - this.fleetDialRot;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.fleetDialRot += d * Math.min(1, delta / 66);
    const c = this.fleetDialCenter();
    this.fleetGfx.clear().setVisible(true);
    OilFx.drawFleetDial(this.fleetGfx, this.pcol, c.x, c.y, FLEET_DIAL_R, this.fleetDialRot, FLEET_KINDS, this.fleetKind, this.worldT);
    this.fleetText.setText(FLEET_NAMES[this.fleetKind]).setPosition(c.x, c.y + FLEET_DIAL_R + 6).setVisible(true);
  }

  // ── Oil Mastery: Turret ───────────────────────────────────────────────────

  /** The slot the Turret is bound over this match, or null when it is unbound. */
  private turretSlot(): 'e' | 'r' | 'f' | 'q' | null {
    for (const s of ['e', 'r', 'f', 'q'] as const) {
      if (this.arena.masteryBindFor(s) === 'turret') return s;
    }
    return null;
  }

  private turretKey(slot: 'e' | 'r' | 'f' | 'q'): Phaser.Input.Keyboard.Key {
    return slot === 'e' ? this.arena.eKey
      : slot === 'r' ? this.arena.rKey
      : slot === 'f' ? this.arena.fKey
      : this.arena.qKey;
  }

  /** 0 = just cast, 1 = ready. Drives the HUD bar for the bound slot. */
  getTurretCooldownRatio(time: number): number {
    return Math.min(1, (time - this.turretLastCastAt) / TURRET_COOLDOWN_MS);
  }

  isTurretMounted(): boolean {
    return this.turret?.mounted ?? false;
  }

  private handleTurretInput(
    time: number, delta: number, pointer: Phaser.Input.Pointer, mx: number, my: number,
  ): void {
    const slot = this.turretSlot();
    if (!slot) return;

    // Cast: straight into the seat. Recast: climb out, and the turret comes apart.
    if (Phaser.Input.Keyboard.JustDown(this.turretKey(slot)) && !this.playerTrainActive) {
      if (this.turret) this.destroyTurret('Dismount', '#2fd6c0');
      else this.trySummonTurret(time);
    }

    const t = this.turret;
    if (!t) return;
    // Every drone in the rack takes its turn, so the rate is the rack size over one drone's.
    const interval = TURRET_PER_DRONE_MS / Math.max(1, t.rack.length);
    if (pointer.leftButtonDown()) {
      t.fireAccum += delta;
      while (t.fireAccum >= interval) {
        t.fireAccum -= interval;
        this.fireTurretRound(mx, my);
        if (!this.turret) return;
      }
    } else {
      // Bank a full interval so the first shot of a hold lands instantly.
      t.fireAccum = interval;
    }
  }

  /** Build the turret where you stand out of every drone you have, and sit in it. */
  private trySummonTurret(time: number): void {
    const player = this.arena.player;
    if (time - this.turretLastCastAt < TURRET_COOLDOWN_MS) return;
    if (this.playerDrones.length === 0) {
      Sfx.play('ui-denied', { volume: 0.3 });
      return;
    }
    const tx = player.x, ty = player.y;
    // Every drone flies in and is bolted into the rack, so the cost is visible.
    const rack: DroneKind[] = [];
    for (const drone of this.playerDrones) {
      rack.push(drone.kind);
      this.pfx.beam(drone.gfx.x, drone.gfx.y, tx, ty, { width: 2, color: TURRET_COLOR, duration: 260, impact: 8, depth: 9 });
      this.pfx.shrapnel(drone.gfx.x, drone.gfx.y, 3, 22, 8);
      drone.gfx.destroy();
    }
    this.playerDrones = [];
    this.turretLastCastAt = time;

    this.turret = {
      // Depth 4 sits under the fighters (depth 5) so the gunner stays visible in the seat.
      gfx: this.arena.scene.add.graphics().setDepth(4),
      x: tx, y: ty,
      hp: TURRET_MAX_HP,
      expiresAt: time + TURRET_DURATION_MS,
      mounted: true,
      fireAccum: 0,
      rack, rackIdx: 0,
    };
    this.setMountAbsorber(true);
    this.turretHeat = 0;
    this.turretRecoil = 0;
    this.pfx.ring(tx, ty, 6, 56, OIL.chrome, 380, 5, 5);
    this.pfx.sparks(tx, ty, 12, { speed: 190, life: 380, depth: 9 });
    this.pfx.smoke(tx, ty, 2, 14, 3);
    // Online: the placement (not the caster-local fire) is the replayed event.
    this.arena.broadcastMasteryCast('turret');
  }

  /** Online replay: the remote oil player placed a Turret — it auto-fires at our local player. */
  doNpcTurret(tx: number, ty: number): void {
    this.clearNpcTurret();
    const now = this.arena.scene.time.now;
    this.npcTurret = {
      gfx: this.arena.scene.add.graphics().setDepth(4),
      x: tx, y: ty,
      hp: TURRET_MAX_HP,
      expiresAt: now + TURRET_DURATION_MS,
      mounted: true,
      fireAccum: TURRET_FIRE_INTERVAL_MS,
    };
    this.nfx.ring(tx, ty, 6, 56, OIL.chrome, 380, 5, 5);
    this.nfx.sparks(tx, ty, 12, { speed: 190, life: 380, depth: 9 });
    this.arena.showFloatingText(tx, ty - 52, '🔫 Turret!', '#2fd6c0');
  }

  /** Online: opponent is oil — run their replayed turret (auto-fire at us; our shots destroy it). */
  updateNpcTurret(time: number, delta: number): void {
    const t = this.npcTurret;
    if (!t) return;
    if (time > t.expiresAt) { this.clearNpcTurret(); return; }

    // Our own shots destroy the turret — the caster-side 75 HP counterplay, mirrored.
    for (const go of this.arena.projectiles.getChildren()) {
      const proj = go as Projectile;
      if (!proj.active || !proj.isFromPlayer) continue;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, t.x, t.y) > TURRET_BLOCK_RADIUS) continue;
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body).stop();
      t.hp -= proj.damage;
      this.pfx.sparks(proj.x, proj.y, 6, { speed: 150, life: 300, depth: 9 });
      this.arena.spawnHitFlash(t.x, t.y, TURRET_COLOR);
      this.arena.showFloatingText(t.x, t.y - 52, `-${proj.damage}`, '#ff6666');
      if (t.hp <= 0) { this.clearNpcTurret('Turret Destroyed!'); return; }
    }

    // Auto-fire at the local player (its victim). Caster mount/fire state isn't streamed.
    const player = this.arena.player;
    t.fireAccum += delta;
    let fired = false;
    while (t.fireAccum >= TURRET_FIRE_INTERVAL_MS) {
      t.fireAccum -= TURRET_FIRE_INTERVAL_MS;
      fired = true;
      this.nfx.beam(t.x, t.y, player.x, player.y, {
        width: 2.4, color: TURRET_COLOR, duration: 150, impact: 8, depth: 9,
      });
      if (player.active && player.hp > 0) {
        player.takeDamage(TURRET_LASER_DAMAGE);
        this.arena.spawnHitFlash(player.x, player.y, TURRET_COLOR);
      }
    }
    if (fired) {
      this.turretHeat = Math.min(1, this.turretHeat + 0.14);
      this.turretRecoil = 1;
    }
    t.gfx.clear();
    OilFx.drawTurret(
      t.gfx, this.ncol, t.x, t.y, TURRET_RADIUS,
      Math.atan2(player.y - t.y, player.x - t.x), t.hp / TURRET_MAX_HP,
      t.mounted, this.turretHeat, this.turretRecoil,
    );
  }

  private clearNpcTurret(label?: string): void {
    const t = this.npcTurret;
    if (!t) return;
    if (label) {
      this.arena.showFloatingText(t.x, t.y - 52, label, '#ff6666');
      this.nfx.explosion(t.x, t.y, 56, { debris: 9, smoke: 3, slick: false });
    }
    t.gfx.destroy();
    this.npcTurret = null;
  }

  /**
   * While mounted the turret eats every hit aimed at the player and pays for it out of
   * its own HP. This runs through Fighter.damageAbsorber rather than the per-frame
   * projectile scan below: the scan only catches shots on the frames it happens to run,
   * and the physics overlap that damages the player can resolve first. The absorber is
   * the only interception point that can't be raced, and it covers melee and AoE too.
   */
  private setMountAbsorber(on: boolean): void {
    const player = this.arena.player;
    if (!on) {
      player.damageAbsorber = null;
      return;
    }
    player.damageAbsorber = (amount: number) => {
      const t = this.turret;
      if (!t || !t.mounted) return false;
      t.hp -= amount;
      this.pfx.sparks(t.x, t.y, 6, { speed: 150, life: 300, depth: 9 });
      this.arena.spawnHitFlash(t.x, t.y, TURRET_COLOR);
      this.arena.showFloatingText(t.x, t.y - 52, `-${amount}`, '#ff6666');
      if (t.hp <= 0) this.destroyTurret('Turret Destroyed!', '#ff6666');
      return true;
    };
  }

  /** One round from the rack — the next drone in it decides what kind. */
  private fireTurretRound(mx: number, my: number): void {
    const t = this.turret;
    if (!t) return;
    const kind = t.rack[t.rackIdx % t.rack.length] ?? 'standard';
    t.rackIdx++;
    // Fired from the muzzles, not the centre of the plate, so the recoil kick lines up.
    const ang = Math.atan2(my - t.y, mx - t.x);
    const px = -Math.sin(ang), py = Math.cos(ang);
    const side = t.rackIdx % 2 ? 1 : -1;
    const mzx = t.x + Math.cos(ang) * (TURRET_RADIUS + 15) + px * side * 5;
    const mzy = t.y + Math.sin(ang) * (TURRET_RADIUS + 15) + py * side * 5;
    this.turretHeat = Math.min(1, this.turretHeat + 0.14);
    this.turretRecoil = 1;
    this.pfx.muzzleFlash(mzx, mzy, ang, 0.5, 10);
    if (kind === 'rocket' || kind === 'blast') {
      this.fireRocket('player', mzx, mzy, mx, my, ROCKET_DAMAGE, ROCKET_RADIUS, 620);
    } else if (kind === 'bash') {
      this.fireTurretFist(mzx, mzy, mx, my);
    } else {
      const medi = kind === 'medi' || kind === 'med';
      this.droneLaser('player', mzx, mzy, mx, my, medi ? 1 : TURRET_LASER_DAMAGE, {
        medi, color: medi ? 0x66dd66 : TURRET_COLOR, width: 2.4, radius: TURRET_LASER_RADIUS,
      });
      if (medi) {
        const p = this.arena.player;
        p.hp = Math.min(p.maxHp, p.hp + 1);
      }
    }
  }

  /** Bruiser rounds: a mechanical fist on a short flight that punches and shoves on arrival. */
  private fireTurretFist(x: number, y: number, tx: number, ty: number): void {
    const scene = this.arena.scene;
    const ang = Math.atan2(ty - y, tx - x);
    const d = Math.min(360, Phaser.Math.Distance.Between(x, y, tx, ty));
    const ex = x + Math.cos(ang) * d, ey = y + Math.sin(ang) * d;
    const g = scene.add.graphics().setDepth(9).setPosition(x, y).setRotation(ang);
    OilFx.drawFist(g, this.pcol);
    scene.tweens.add({
      targets: g, x: ex, y: ey, duration: 120 + d * 0.5, ease: 'Quad.easeOut',
      onComplete: () => {
        g.destroy();
        this.pfx.sparks(ex, ey, 7, { angle: ang + Math.PI, spread: 1, speed: 200, life: 260 });
        this.pfx.ring(ex, ey, 5, 30, OIL.gold, 220, 3, 9);
        this.arena.damagePlayerTargets(ex, ey, 34, TURRET_FIST_DAMAGE, OIL.gold);
        const v = this.arena.npc;
        if (v.hp > 0 && Phaser.Math.Distance.Between(ex, ey, v.x, v.y) <= 44) {
          this.droneKnocks.set(v, { vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, until: scene.time.now + 110 });
        }
        this.droneLaserStruck('player', ex, ey, ex, ey);
      },
    });
  }

  private updateTurret(time: number, mouseX: number, mouseY: number): void {
    const t = this.turret;
    if (!t) return;

    if (time > t.expiresAt) {
      this.destroyTurret('Turret Expired', '#888888');
      return;
    }

    // Enemy fire that reaches the turret stops there — that is what its health is for.
    for (const go of this.arena.projectiles.getChildren()) {
      const proj = go as Projectile;
      if (!proj.active || proj.isFromPlayer) continue;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, t.x, t.y) > TURRET_BLOCK_RADIUS) continue;
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body).stop();
      t.hp -= proj.damage;
      this.pfx.sparks(proj.x, proj.y, 6, { speed: 150, life: 300, depth: 9 });
      this.arena.spawnHitFlash(t.x, t.y, TURRET_COLOR);
      this.arena.showFloatingText(t.x, t.y - 52, `-${proj.damage}`, '#ff6666');
      if (t.hp <= 0) {
        this.destroyTurret('Turret Destroyed!', '#ff6666');
        return;
      }
    }

    // Mounted: pinned to the turret, aiming with the mouse.
    if (t.mounted) {
      const player = this.arena.player;
      (player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      player.setPosition(t.x, t.y);
    }

    t.gfx.clear();
    OilFx.drawTurret(
      t.gfx, this.pcol, t.x, t.y, TURRET_RADIUS,
      Math.atan2(mouseY - t.y, mouseX - t.x), t.hp / TURRET_MAX_HP,
      t.mounted, this.turretHeat, this.turretRecoil,
    );
  }

  private destroyTurret(label: string, color: string): void {
    const t = this.turret;
    if (!t) return;
    this.arena.showFloatingText(t.x, t.y - 52, label, color);
    this.pfx.explosion(t.x, t.y, 56, { debris: 9, smoke: 3, slick: false });
    this.arena.scene.cameras.main.shake(130, 0.004);
    this.clearTurret();
  }

  /** Single teardown path — every way the turret can end funnels through here. */
  private clearTurret(): void {
    if (!this.turret) return;
    if (this.turret.mounted) this.setMountAbsorber(false);
    this.turret.gfx.destroy();
    this.turret = null;
  }

  // ── NPC dispatchers (called from buildNpcContext) ─────────────────────────

  doNpcSpawnDrone(): void {
    this.doSpawnDrone('npc');
    // Swarm: a bot builds on a cooldown rather than by holding a button, so twice as fast is two at a time.
    if (this.arena.npcAutonomous && this.arena.hasFocus('npc', 'oil-swarm')) this.doSpawnDrone('npc');
  }

  doNpcCommandDrones(tx: number, ty: number): void { this.doCommandDrones(tx, ty, 'npc'); }

  doNpcLaunchDrone(tx: number, ty: number): void { this.doLaunchDrone(tx, ty, 'npc'); }

  /**
   * Ruin's Spikes of Ruin (see `combat/SummonPurge.ts`).
   * Drones, orbiting or detached. They are built machines, and the array they orbit in is
   * rebuilt from whatever is left, so pulling one out of the middle is safe.
   */
  purgeSummons(
    x: number, y: number, radius: number, exceptOwner: 'player' | 'npc',
    report?: (px: number, py: number) => void,
  ): number {
    const near = (g: Phaser.GameObjects.Graphics): boolean => {
      if (Phaser.Math.Distance.Between(x, y, g.x, g.y) > radius) return false;
      report?.(g.x, g.y);
      return true;
    };
    let razed = 0;
    const cull = (list: Drone[], owner: 'player' | 'npc'): void => {
      if (owner === exceptOwner) return;
      for (let i = list.length - 1; i >= 0; i--) {
        if (!near(list[i].gfx)) continue;
        list[i].gfx.destroy();
        list.splice(i, 1);
        razed++;
      }
    };
    cull(this.playerDrones, 'player');
    cull(this.npcDrones, 'npc');
    for (let i = this.detachedDrones.length - 1; i >= 0; i--) {
      const d = this.detachedDrones[i];
      if (d.owner === exceptOwner || !near(d.gfx)) continue;
      d.gfx.destroy();
      this.detachedDrones.splice(i, 1);
      razed++;
    }
    return razed;
  }

  /**
   * Splice's Graft (see `combat/SummonGraft.ts`): an orbiting drone in the circle peels off its
   * owner's ring and joins the caster's (when the caster's ring has room — 6 for the player,
   * 4 for the npc), keeping its rounds and its Gasoline kind. A drone mid-run (bash lunge,
   * kamikaze, overclock) is a shot in flight and is left alone. Drones have no health, so a
   * grafted drone of your own only hits harder.
   */
  graftSummons(
    x: number, y: number, radius: number, caster: 'player' | 'npc',
    report?: (px: number, py: number, converted: boolean) => void, dryRun = false,
  ): number {
    const now = this.arena.scene.time.now;
    const mine = caster === 'player' ? this.playerDrones : this.npcDrones;
    const theirs = caster === 'player' ? this.npcDrones : this.playerDrones;
    const cap = caster === 'player' ? 6 : 4;
    const inside = (d: Drone): boolean => d.gfx.active && now >= d.busyUntil
      && Phaser.Math.Distance.Between(x, y, d.gfx.x, d.gfx.y) <= radius;
    let n = 0;
    let room = cap - mine.length;
    for (const d of mine) {
      if (!inside(d)) continue;
      if (dryRun) {
        if (graftStacks(d) < GRAFT_MAX_STACKS) { report?.(d.gfx.x, d.gfx.y, false); n++; }
      } else if (graftBoost(d)) {
        report?.(d.gfx.x, d.gfx.y, false);
        n++;
      }
    }
    for (let i = theirs.length - 1; i >= 0 && room > 0; i--) {
      const d = theirs[i];
      if (!inside(d)) continue;
      report?.(d.gfx.x, d.gfx.y, true);
      n++;
      room--;
      if (dryRun) continue;
      theirs.splice(i, 1);
      d.owner = caster;
      d.meleeCooldownUntil = 0;
      d.healCdUntil = 0;
      mine.push(d);
      this.drawDrone(d);
      (caster === 'player' ? this.pfx : this.nfx).sparks(d.gfx.x, d.gfx.y, 6, { speed: 100, life: 300, depth: 9 });
    }
    return n;
  }
}
