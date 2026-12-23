import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Element } from '../Element';
import { CastContext } from '../Ability';
import {
  ArmGesture, LifeAura, LifeAvatar, LifeColorFn, LifeFx, PlantArtOpts, PlantArtType, LIFE, SEED_COLOR,
} from './LifeVisuals';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { FONT_UI } from '../../ui/Theme';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';

// ── Seed catalogue ────────────────────────────────────────────────────────────

export type SeedType = PlantArtType;

interface SeedDef {
  id: SeedType;
  name: string;
  baseHp: number;
  color: number;
  blurb: string;
}

const SEEDS: SeedDef[] = [
  { id: 'sunflower',      name: 'Sunflower',  baseHp: 30, color: SEED_COLOR['sunflower'],      blurb: 'Solar link' },
  { id: 'nightcap',       name: 'Nightcap',   baseHp: 25, color: SEED_COLOR['nightcap'],       blurb: 'Poison bombs' },
  { id: 'helicopter',     name: 'Helicopter', baseHp: 70, color: SEED_COLOR['helicopter'],     blurb: 'Blades' },
  { id: 'mushroom',       name: 'Colony',     baseHp: 35, color: SEED_COLOR['mushroom'],       blurb: '8-way volley' },
  { id: 'frost-lily',     name: 'Frost Lily', baseHp: 30, color: SEED_COLOR['frost-lily'],     blurb: 'Piercing ice' },
  { id: 'flaming-sprout', name: 'Fire Sprout', baseHp: 20, color: SEED_COLOR['flaming-sprout'], blurb: 'Rapid fire, burns down' },
  { id: 'lotus',          name: 'Lotus',      baseHp: 35, color: SEED_COLOR['lotus'],          blurb: 'Healing orb' },
  { id: 'pitcher',        name: 'Pitcher',    baseHp: 50, color: SEED_COLOR['pitcher'],        blurb: 'Sprinkler' },
];

const SEED_BY_ID = new Map<SeedType, SeedDef>(SEEDS.map((s) => [s.id, s]));

/** Max simultaneous plants per owner. */
const MAX_PLANTS = 5;
/** Radius within which mushrooms count as "near each other" for the Mycology HP bonus. */
const MUSHROOM_CLUSTER_RADIUS = 170;

// ── Plant tuning ──────────────────────────────────────────────────────────────

/** Sunflower: recharge between links, how long a link runs, and how far it reaches. */
const SUN_RECHARGE_MS = 6000;
const SUN_LINK_MS = 3000;
const SUN_RANGE = 400;
/** A link snaps if its victim gets this far away. */
const SUN_BREAK_RANGE = 480;
/** Link damage per second climbs linearly from the first number to the second over the 3s. */
const SUN_DPS_START = 4;
const SUN_DPS_END = 20;

/** Nightcap: one spore bomb per interval, lobbed at whoever is in range. */
const NIGHTCAP_INTERVAL_MS = 2200;
const NIGHTCAP_RANGE = 480;
const NIGHTCAP_FLIGHT_MS = 600;
const NIGHTCAP_IMPACT_DMG = 8;
const NIGHTCAP_IMPACT_RADIUS = 38;
const NIGHTCAP_POOL_RADIUS = 42;
const NIGHTCAP_POOL_MS = 3000;

/** Helicopter: rotor reach, spin speed and the per-tick bite of the blades. */
export const HELI_RADIUS = 62;
const HELI_SPIN = 7;
const HELI_TICK_MS = 200;
const HELI_TICK_DMG = 3;

/** Mushroom Colony: one ring of eight spores per interval while something hostile is near. */
const SHROOM_INTERVAL_MS = 2600;
const SHROOM_COUNT = 8;
const SHROOM_DMG = 6;
const SHROOM_SPEED = 340;
const SHROOM_WAKE_RANGE = 520;

/** Frost Lily: piercing shard cadence, flight and the chill/brittle it leaves. */
const FROST_INTERVAL_MS = 1700;
const FROST_RANGE = 560;
const FROST_DMG = 7;
const FROST_SPEED = 560;
const FROST_MAX_DIST = 640;
const FROST_SLOW_MS = 2500;
const FROST_FRAIL_MS = 3000;
/** Slow and vulnerability the shard applies. */
const FROST_SLOW_MULT = 0.7;
const FROST_FRAIL_MULT = 1.2;

/** Flaming Sprout: a short-lived machine gun. It burns its own HP down over this long. */
const SPROUT_LIFESPAN_MS = 5000;
const SPROUT_INTERVAL_MS = 220;
const SPROUT_RANGE = 460;
const SPROUT_DMG = 3;
const SPROUT_SPEED = 620;
const SPROUT_BURN_MS = 2000;
/** Burn ticks every half second for this much. */
const BURN_TICK_DMG = 2;

/** Lotus: orb ripening time, pickup reach, and what an orb is worth. */
const LOTUS_RIPEN_MS = 5000;
const LOTUS_PICKUP_RADIUS = 30;
const LOTUS_HEAL = 10;
/** Each orb adds one petal per click for this long; stacks run on their own timers. */
const LOTUS_STACK_MS = 15000;
const LOTUS_MAX_STACKS = 8;

/** Pitcher: sprinkler cadence and reach, the heal per watering and how long the soak lasts. */
const PITCHER_INTERVAL_MS = 1500;
const PITCHER_RADIUS = 140;
const PITCHER_HEAL = 4;
const WATERED_MS = 2500;
/** A watered plant acts this much faster and hits this much harder. */
const WATERED_RATE = 0.35;
const WATERED_POWER = 0.25;
/** Pitcher: every this long it also fertilizes the plants inside its spray. */
const PITCHER_FERT_MS = 12000;

/** Fertilize's surge: how long it lasts and how much of a plant's HP it restores. */
const FERT_SURGE_MS = 5000;
const FERT_HEAL_FRAC = 0.5;

// ── Vine Swing (F) ────────────────────────────────────────────────────────────

/** How long the plant is invincible and the vine wall stands. */
const VINE_SHIELD_MS = 3000;
/** Radius of the rotating vine wall around the plant — wide enough to cover its neighbours. */
const VINE_RADIUS = 82;
/** Hostile bodies are held out past the wall by this much. */
const VINE_PUSH_PAD = 16;
/** The swing itself: duration, how far out from the plant you land, and the arc's dip. */
const SWING_MS = 320;

// ── Focuses (data/Focuses.ts) ─────────────────────────────────────────────
const GROVE_PLANTS = 7;
const BLOOM_PLANTS = 2;
const BLOOM_EXTRA_PETALS = 2;
const BLOOM_PETAL_HEAL = 1;
/** Landed petals that load the next shot with a full ring, and how many petals the ring has. */
const BLOOM_RING_EVERY = 12;
const BLOOM_RING_PETALS = 14;
const BRAMBLE_SWING_MS = 210;
/** Bramble's wall grinds whoever is pressed against it, and a landing lashes everyone near the plant. */
const BRAMBLE_GRIND_DMG = 5;
const BRAMBLE_GRIND_MS = 350;
const BRAMBLE_GRIND_PAD = 12;
const BRAMBLE_SLAM_DMG = 16;
const SWING_LAND_DIST = 26;
const SWING_SAG = 0.28;
/** Thorn Guard (F+): thorns into whoever shot the wall, and the burst when the wall ends. */
const THORN_GUARD_DMG = 6;
const THORN_GUARD_BURST = 12;
const THORN_GUARD_BURST_DMG = 6;

// ── Thrive! (Q) ───────────────────────────────────────────────────────────────

const THRIVE_MS = 7500;
/** Cycle of Life (Q+): the heal and the pinecone a dying plant pays out. */
const CYCLE_HEAL = 20;
const PINECONE_DMG = 14;
const PINECONE_SPEED = 380;
const PINECONE_RANGE = 700;
const PINECONE_TURN = 3.2;
const PINECONE_PETALS = 8;
const PINECONE_PETAL_DMG = 8;

// ── Cross-Pollination (E+) ────────────────────────────────────────────────────

/** Planting within this of one of your own unmerged plants merges the two. */
const MERGE_RADIUS = 34;
/** A twin (same seed merged onto itself) is this much tougher and harder-hitting. */
const TWIN_HP_MULT = 1.5;
const TWIN_POWER_MULT = 1.5;

/** Garden poison (combos): damage per stack per second, and how long a stack ladder lingers. */
const POISON_DPS_PER_STACK = 0.6;
const POISON_LINGER_MS = 4000;

// ── Life Mastery constants ────────────────────────────────────────────────────

/** Thorn Thrash: per-plant cooldown between thorn barrages. */
const THORN_THRASH_CD_MS = 3000;
const THORN_THRASH_COUNT = 5;
const THORN_DAMAGE = 5;
const THORN_SPEED = 420;
const REAP_COOLDOWN_MS = 15000;
/** How long a reaped plant stays strapped to you: 20s for a bare plant, +10s per permanent
 *  fertilizer stack and +10s if it was freshly fertilized when reaped — a minute at most. */
const REAP_STRAP_BASE_MS = 20000;
const REAP_STRAP_PER_STACK_MS = 10000;
const REAP_STRAP_MAX_MS = 60000;
/** Where the strapped plant rides: behind you, and at what size. */
const STRAP_BACK_DIST = 15;
const STRAP_SCALE = 0.62;

// ── Revitalize (divine perk) ──────────────────────────────────────────────────

/** Living plants walk at roughly a third of a fighter's pace — they stalk, they don't chase. */
const LIVING_WALK_SPEED = 62;
/** HP a living plant knits back every second. */
const LIVING_REGEN_PER_SEC = 5;
/** How close an attacking plant closes to its prey. */
const LIVING_ENGAGE_DIST = 28;
/** How close a supporting plant trails its owner. */
const LIVING_FOLLOW_DIST = 40;
/** The seeds that work for their owner rather than on the enemy, so they walk the other way. */
const LIVING_FOLLOWERS: SeedType[] = ['lotus', 'pitcher'];

/** Petal Burst (click upgrade): 5 petals at 8 dmg, wider cone than the base 3×8. */
const SAKURA_ANGLES = [-24, -12, 0, 12, 24];

/** Which arm gesture the rig plays for each ability, on both sides. */
const GESTURES: Record<string, ArmGesture> = {
  'petal-shotgun': 'punch',
  'plant': 'slam',
  'grow': 'flex',
  'thorns': 'clap',
  'thorn-drag': 'raise',
};

// Invisible-hitbox element — plants are inert Fighters used purely as chase/bite targets.
const PLANT_ELEMENT: Element = {
  id: 'plant',
  name: 'Plant',
  color: 0x44cc44,
  emoji: '🌿',
  abilities: [],
};

// ── Cross-Pollination combos (E+) ─────────────────────────────────────────────

/**
 * Every pair of seeds merged into one plant. Both halves keep doing their own job; the combo is
 * the extra thing the pair does together. Keys are the two seed ids in `SEEDS` order, joined by
 * '+', so `comboKey` finds a pair whichever was planted first.
 */
const COMBOS: Record<string, { name: string; blurb: string }> = {
  'sunflower+nightcap':        { name: 'Toxic Ray',       blurb: 'The solar link poisons as it burns' },
  'sunflower+helicopter':      { name: 'Sun Rotor',       blurb: 'Blades reach 40% further; anything they cut is linked at once' },
  'sunflower+mushroom':        { name: 'Spore Sun',       blurb: 'Volleys come twice as fast while the link runs' },
  'sunflower+frost-lily':      { name: 'Frostbeam',       blurb: 'The solar link slows and makes brittle' },
  'sunflower+flaming-sprout':  { name: 'Solar Flare',     blurb: 'The link heats twice as fast and sets the target burning' },
  'sunflower+lotus':           { name: 'Dawn Lotus',      blurb: 'The link heals you 30% of the damage it deals' },
  'sunflower+pitcher':         { name: 'Sunshower',       blurb: 'Waters every 0.5s while the link runs' },
  'nightcap+helicopter':       { name: 'Toxic Rotor',     blurb: 'Every blade cut adds a poison stack' },
  'nightcap+mushroom':         { name: 'Plague Colony',   blurb: 'Each bomb bursts into a ring of 8 spores where it lands' },
  'nightcap+frost-lily':       { name: 'Frozen Bog',      blurb: 'Pools are 50% wider and chill whoever stands in them' },
  'nightcap+flaming-sprout':   { name: 'Napalm',          blurb: 'Bombs hit 50% harder and their pools burn' },
  'nightcap+lotus':            { name: 'Night Bloom',     blurb: 'Its pools heal you 5 HP/s while you stand in them' },
  'nightcap+pitcher':          { name: 'Toxic Sprinkler', blurb: 'Every watering poisons enemies in the spray (+3 stacks)' },
  'helicopter+mushroom':       { name: 'Spore Blender',   blurb: 'Volleys spiral out 16 spores from the blade tips' },
  'helicopter+frost-lily':     { name: 'Blizzard Blades', blurb: 'Blade cuts slow and make brittle' },
  'helicopter+flaming-sprout': { name: 'Buzzsaw',         blurb: 'Blades cut twice as often and set enemies burning' },
  'helicopter+lotus':          { name: 'Lotus Whirl',     blurb: 'Every blade cut heals you 1 HP' },
  'helicopter+pitcher':        { name: 'Spin Sprinkler',  blurb: 'Waters every second, 60% further out' },
  'mushroom+frost-lily':       { name: 'Hailstorm',       blurb: 'Volley spores are ice: they pierce and slow' },
  'mushroom+flaming-sprout':   { name: 'Firecrackers',    blurb: 'Volley spores burn and pop in a small blast' },
  'mushroom+lotus':            { name: 'Spore Bloom',     blurb: 'Every volley spore that lands heals you 2' },
  'mushroom+pitcher':          { name: 'Damp Colony',     blurb: 'Every watering also fires a free volley' },
  'frost-lily+flaming-sprout': { name: 'Thermal Shock',   blurb: 'Shards burn; fire bolts hit brittle targets for double' },
  'frost-lily+lotus':          { name: 'Frozen Bloom',    blurb: 'Picking up its orb fires a ring of 6 ice shards' },
  'frost-lily+pitcher':        { name: 'Ice Sprinkler',   blurb: 'Every watering slows and makes brittle enemies in the spray' },
  'flaming-sprout+lotus':      { name: 'Phoenix',         blurb: 'The first time it dies it is reborn at full HP' },
  'flaming-sprout+pitcher':    { name: 'Kettle',          blurb: 'Burns down half as fast; its fire is steam that pierces' },
  'lotus+pitcher':             { name: 'Oasis',           blurb: 'Orbs heal 3×, and waterings heal you 4 if you stand in the spray' },
};

/** The `COMBOS` key for two different seeds, in seed-table order. */
function comboKey(a: SeedType, b: SeedType): string {
  const ia = SEEDS.findIndex((s) => s.id === a);
  const ib = SEEDS.findIndex((s) => s.id === b);
  return ia <= ib ? `${a}+${b}` : `${b}+${a}`;
}

/** Statuses a kit-flown shot (or blade, beam, spray) lays on whatever it touches. */
interface Afflict {
  chill?: boolean;
  frail?: boolean;
  burn?: boolean;
  poison?: number;
}

interface PoisonPuddle {
  x: number;
  y: number;
  radius: number;
  expiresAt: number;
  /** Full lifetime, for the fade. */
  lifeMs: number;
  tickAccum: number;
  owner: 'player' | 'npc';
  /** Per-pool phase offset so a cluster of them doesn't ripple in lockstep. */
  seed: number;
  /** Combo riders: Frozen Bog chills, Napalm burns, Night Bloom heals its owner. */
  chill?: boolean;
  burn?: boolean;
  healsOwner?: boolean;
}

/** A garden shot the kit flies itself: Frost Lily shards, Flaming Sprout fire, combo spores, pinecones. */
interface PlantBolt {
  kind: 'frost' | 'flame' | 'spore' | 'pinecone';
  owner: 'player' | 'npc';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  /** Distance left before it fizzles. */
  range: number;
  /** Piercing shots keep flying: every fighter they have already gone through. */
  hit: Set<Fighter>;
  pierce: boolean;
  /** The plant that fired it, for kill credit and the hit-flash source. */
  from: Plant | null;
  afflict: Afflict;
  /** Thermal Shock: double damage into a brittle target. */
  doubleVsFrail?: boolean;
  /** Firecrackers: splash radius on impact. */
  blast?: number;
  /** Spore Bloom: heal the owner this much on a hit. */
  heal?: number;
  /** Pinecone: the fighter it is homing on. */
  homing?: Fighter | null;
  /** Spore tint (the seed colour the combo borrows). */
  color?: number;
}

/** A Nightcap spore bomb on its arc. */
interface SporeBomb {
  owner: 'player' | 'npc';
  x0: number; y0: number;
  x1: number; y1: number;
  elapsed: number;
  damage: number;
  from: Plant;
}

/** A Sunflower link. */
interface SolarLink {
  target: Fighter;
  elapsed: number;
  /** Damage-per-second multiplier (fertilizer, watering, …). */
  power: number;
  /** ms banked toward the next damage tick. */
  tick: number;
  /** Solar Flare: how fast the beam climbs from gold to red. */
  heatRate: number;
}

/** One seed's worth of behaviour inside a plant. A merged plant carries two. */
interface PlantHalf {
  type: SeedType;
  /** Effect timer (shots, recharge, ripening). */
  accum: number;
}

interface Plant {
  /** The first seed planted here — the half drawn largest and the one Revitalize reads. */
  type: SeedType;
  /** Every seed growing in this plant: one, or two after Cross-Pollination. */
  halves: PlantHalf[];
  /** Cross-Pollination: the combo key, or null. */
  combo: string | null;
  /** The same seed planted onto itself. */
  twin: boolean;
  owner: 'player' | 'npc';
  x: number;
  y: number;
  /** Invisible Fighter that owns this plant's HP and acts as an enemy chase/bite target. */
  hitbox: Fighter;
  /** The plant itself, repainted from scratch every frame. */
  art: Phaser.GameObjects.Graphics;
  /** Over-head HP twig + fertilizer blossoms, repainted every frame. */
  hud: Phaser.GameObjects.Graphics;
  /** Base HP before mushroom-cluster/permanent-fertilizer scaling (both seeds' for a merge). */
  baseHp: number;
  /** Helicopter blade-tick timer. */
  accum2: number;
  /** Pitcher: time banked toward its 12s fertilize. */
  fertAccum: number;
  /** Phoenix: the rebirth has been spent. */
  reborn: boolean;
  /** Seconds this plant has been alive — drives its sway. */
  age: number;
  /** Direction of the nearest hostile, so heads and mouths turn toward prey. */
  aim: number;

  // Fertilize (R)
  fertUntil: number;
  permStacks: number;

  // Vine Swing (F): invincible + the vine wall until this time; Thorn Guard thorns on it.
  shieldUntil: number;
  shieldThorny: boolean;
  /** Per-thrower Thorn Guard gate, so one shotgun blast isn't five thorn strikes. */
  thornHitAt: Map<Fighter, number>;

  // Revitalize (divine perk): the plant has been brought to life and walks.
  living: boolean;
  /** Gait clock for the root legs — advances with distance travelled, not with time. */
  legPhase: number;
  /** ms banked toward the next 5 HP of living regeneration. */
  regenAccum: number;

  /** Pitcher: watered until this time — faster and harder-hitting. */
  wateredUntil: number;
  /** Sunflower: the link it is running right now. */
  link: SolarLink | null;
  /** Helicopter: rotor angle. */
  spin: number;
  /** Lotus: an orb is ripe and waiting to be picked up. */
  orbReady: boolean;
  /** Pitcher: 1 right after a watering, decaying — fattens the spray arcs. */
  sprayFlash: number;

  // Thorn Thrash (mastery passive): earliest time this plant may thrash again.
  thrashAt: number;
}

/** Reap (mastery): a harvested plant riding on its owner's back, still fighting. */
interface StrappedPlant {
  plant: Plant;
  until: number;
  total: number;
}

/** Vine Swing in flight: the caster swinging along an arc toward a plant. */
interface Swing {
  owner: 'player' | 'npc';
  x0: number; y0: number;
  x1: number; y1: number;
  /** Plant swung to — the vine is drawn to it. */
  plant: Plant;
  elapsed: number;
  /** Which side the arc bows out to. */
  bow: number;
}

/** Bot plan for its next planting, computed owner-side and side-effect-free. */
export interface LifeNpcPlan {
  seed: SeedType;
  x: number;
  y: number;
}

// ── Arena API ─────────────────────────────────────────────────────────────────

export interface LifeArenaApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly enemies: Fighter[];
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly eKey: Phaser.Input.Keyboard.Key;
  readonly rKey: Phaser.Input.Keyboard.Key;
  readonly fKey: Phaser.Input.Keyboard.Key;
  readonly qKey: Phaser.Input.Keyboard.Key;
  isPlayerLife(): boolean;
  isNpcLife(): boolean;
  /** True only when the player is life AND Life Mastery is switched on. */
  readonly masteryActive: boolean;
  /** Mastery enhancement id bound over the given ability slot, or null if that slot is unchanged. */
  masteryBindFor(slot: string): string | null;
  recordMasteryStat(key: string, amount: number): void;
  hasUpgrade(slot: string): boolean;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  /** Focuses (data/Focuses.ts): this side fights with this one. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  /** Skins: maps a life visual color through the owner's skin. */
  lifeColor(owner: 'player' | 'npc', base: number): number;
  /** Equipped skin id for that side, or null — decides which character rig gets built. */
  skinId(owner: 'player' | 'npc'): string | null;
  buildPlayerContext(x: number, y: number): CastContext;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  spawnDamageNumber(x: number, y: number, amount: number): void;
  /** Online: relay a pseudo-cast id (the seed the player just picked) to the peer. */
  broadcast(id: string): void;
  /** Online PvP — the opponent is a person, so their seed comes over the wire, not from a plan. */
  readonly isOnline: boolean;
}

// ── LifeKit ───────────────────────────────────────────────────────────────────

export class LifeKit {
  private readonly api: LifeArenaApi;

  // ── Visuals ─────────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a future skin recolours one side. */
  private readonly pcol: LifeColorFn;
  private readonly ncol: LifeColorFn;
  private readonly pfx: LifeFx;
  private readonly nfx: LifeFx;
  /**
   * The character rig for each life-element fighter — life's own by default, or whatever that
   * side's equipped skin installs instead. Typed as the base rig because the kit only ever
   * drives it through poses and gestures, which every rig has.
   */
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  /** Overgrowth ring worn while Thrive! is up. */
  private thriveAura: LifeAura | null = null;
  /** Every poison pool repainted in one pass rather than one Graphics per pool. */
  private puddleGfx: Phaser.GameObjects.Graphics | null = null;
  /** Seconds since reset — drives every surface that sways rather than tweens. */
  private worldT = 0;
  private projTrailAccum = 0;
  /** Last known aim, captured in handleInput so update() can steer the rig. */
  private lastMouseX = 0;
  private lastMouseY = 0;

  private playerPlants: Plant[] = [];
  private npcPlants: Plant[] = [];
  private puddles: PoisonPuddle[] = [];
  /** Bloom focus: petals landed since the last ring. Bramble focus: when each body is next ground. */
  private petalsLanded = { player: 0, npc: 0 };
  private grindAt = new WeakMap<Fighter, number>();

  /** Currently selected seed for the player. */
  private selected: SeedType = 'sunflower';

  // Seed selection bar
  private barSlots: {
    def: SeedDef;
    /** Invisible hit target — all of the slot's look is painted into `art`. */
    bg: Phaser.GameObjects.Rectangle;
    /** The slot's seed, drawn as the real seed of that plant, sprouting when selected. */
    art: Phaser.GameObjects.Graphics;
    name: Phaser.GameObjects.Text;
    x: number;
    y: number;
    hover: boolean;
  }[] = [];
  /** The planter trough the seed slots sit in. */
  private barBack: Phaser.GameObjects.Graphics | null = null;
  /** Per-slot sprout growth 0..1, eased toward selected/unselected. */
  private sprout = new Map<SeedType, number>();

  /** Screen-space bounds of the seed bar; clicks inside never become attacks. */
  private barBounds = { x1: 0, y1: 0, x2: 0, y2: 0 };

  /** Last pointer position seen in handleInput, for the seed-bar hit test. */
  private lastPointerX = -1;
  private lastPointerY = -1;

  // Thrive! (Q) — per side, so the bot's Thrive is the real thing too.
  private thriveUntil = 0;
  private prevAbsorber: ((amount: number) => boolean) | null = null;
  private npcThriveUntil = 0;
  private npcPrevAbsorber: ((amount: number) => boolean) | null = null;
  private npcThriveAura: LifeAura | null = null;

  // Vine Swing (F): the swings in flight.
  private swings: Swing[] = [];

  // ── Garden world objects ──
  private bolts: PlantBolt[] = [];
  private bombs: SporeBomb[] = [];
  /** Shared paint layer for bolts, bombs, every solar link, vine walls and the strap. */
  private shotGfx: Phaser.GameObjects.Graphics | null = null;
  /** Per-fighter tick clocks for the garden's burn and poison. */
  private burnClock = new Map<Fighter, number>();
  private poisonClock = new Map<Fighter, { acc: number; bank: number }>();
  /** Husks walk on `walkSpeedMult`, so a chilled husk carries a divided-out slow we must undo. */
  private chilledHusks = new Set<Fighter>();
  /** Lotus orbs picked up: one expiry per stack, per side. */
  private lotusStacks: Record<'player' | 'npc', number[]> = { player: [], npc: [] };
  /** Online: the seed the remote player last picked, relayed ahead of their plantings. */
  private npcSeedOverride: SeedType | null = null;

  // ── Life Mastery state ──
  private reapLastCastAt = -Infinity;
  /** Reap: the plant riding on the player's back, or null. */
  private strapped: StrappedPlant | null = null;

  constructor(api: LifeArenaApi) {
    this.api = api;
    this.pcol = (base) => api.lifeColor('player', base);
    this.ncol = (base) => api.lifeColor('npc', base);
    this.pfx = new LifeFx(api.scene, this.pcol);
    this.nfx = new LifeFx(api.scene, this.ncol);
    this.reset();
  }

  /** The effects painter for whichever side owns a thing. */
  private fxFor(owner: 'player' | 'npc'): LifeFx {
    return owner === 'player' ? this.pfx : this.nfx;
  }

  private colFor(owner: 'player' | 'npc'): LifeColorFn {
    return owner === 'player' ? this.pcol : this.ncol;
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  reset(): void {
    for (const p of [...this.playerPlants, ...this.npcPlants]) this.destroyPlant(p);
    this.playerPlants = [];
    this.npcPlants = [];
    this.puddles = [];
    this.petalsLanded = { player: 0, npc: 0 };
    this.grindAt = new WeakMap();

    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    if (this.thriveAura) { this.thriveAura.destroy(); this.thriveAura = null; }
    if (this.puddleGfx) { this.puddleGfx.destroy(); this.puddleGfx = null; }
    this.worldT = 0;
    this.projTrailAccum = 0;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.selected = 'sunflower';
    this.lastPointerX = -1;
    this.lastPointerY = -1;
    this.thriveUntil = 0;
    this.npcThriveUntil = 0;
    if (this.npcThriveAura) { this.npcThriveAura.destroy(); this.npcThriveAura = null; }
    this.swings = [];
    this.reapLastCastAt = -Infinity;
    if (this.strapped) { this.destroyPlant(this.strapped.plant); this.strapped = null; }
    this.bolts = [];
    this.bombs = [];
    if (this.shotGfx) { this.shotGfx.destroy(); this.shotGfx = null; }
    this.burnClock.clear();
    this.poisonClock.clear();
    this.chilledHusks.clear();
    this.lotusStacks = { player: [], npc: [] };
    this.npcSeedOverride = null;
    // reset() runs from the constructor and from create(), both of which happen
    // before ArenaScene assigns this match's player — so guard the access.
    this.prevAbsorber = null;
    this.npcPrevAbsorber = null;
    if (this.api.player) this.api.player.damageAbsorber = null;

    this.teardownBar();
    if (this.api.isPlayerLife()) this.buildBar();
  }

  // ── Seed selection bar ──────────────────────────────────────────────────────

  private teardownBar(): void {
    for (const s of this.barSlots) { s.bg.destroy(); s.art.destroy(); s.name.destroy(); }
    this.barSlots = [];
    this.barBack?.destroy();
    this.barBack = null;
    this.sprout.clear();
    this.barBounds = { x1: 0, y1: 0, x2: 0, y2: 0 };
  }

  private static readonly BAR_Y = 66;
  private static readonly SLOT_W = 74;
  private static readonly SLOT_H = 50;

  private buildBar(): void {
    const scene = this.api.scene;
    const slotW = LifeKit.SLOT_W;
    const slotH = LifeKit.SLOT_H;
    const gap = 8;
    const total = SEEDS.length * slotW + (SEEDS.length - 1) * gap;
    const startX = scene.scale.width / 2 - total / 2 + slotW / 2;
    // Sits just under the top-centre HP bar rather than on it.
    const y = LifeKit.BAR_Y;
    this.barBounds = {
      x1: startX - slotW / 2, y1: y - slotH / 2,
      x2: startX - slotW / 2 + total, y2: y + slotH / 2,
    };
    this.barBack = scene.add.graphics().setDepth(199.5).setScrollFactor(0);

    for (let i = 0; i < SEEDS.length; i++) {
      const def = SEEDS[i];
      const x = startX + i * (slotW + gap);
      // Fully transparent but still a hit target — every pixel of the slot is painted in `art`.
      const bg = scene.add.rectangle(x, y, slotW, slotH, 0x000000, 0.001)
        .setDepth(200)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });
      const art = scene.add.graphics().setDepth(201).setScrollFactor(0);
      const name = scene.add.text(x, y + slotH / 2 - 8, def.name, {
        fontSize: '10px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#cfe8c0',
        stroke: '#10200a', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(202).setScrollFactor(0);

      const slot = { def, bg, art, name, x, y, hover: false };
      bg.on('pointerdown', () => {
        this.selectSeed(def.id);
      });
      // Hovering the bar must never leak a click through to the attack handler.
      bg.on('pointerover', () => { slot.hover = true; });
      bg.on('pointerout', () => { slot.hover = false; this.refreshBar(); });

      this.barSlots.push(slot);
    }
    this.refreshBar();
  }

  /** Pick a seed — from the bar or a number key — and tell an online peer which one it is. */
  private selectSeed(id: SeedType): void {
    if (this.selected === id) return;
    this.selected = id;
    this.refreshBar();
    this.api.broadcast(`life-seed:${id}`);
  }

  /** Online: the peer picked a seed. Their next planting grows it. */
  setNpcSeed(id: string): void {
    const seed = id.slice('life-seed:'.length) as SeedType;
    if (SEED_BY_ID.has(seed)) this.npcSeedOverride = seed;
  }

  private refreshBar(): void {
    for (const s of this.barSlots) {
      const isSel = s.def.id === this.selected;
      s.name.setColor(isSel ? '#ffffff' : '#9fbf90');
    }
  }

  /**
   * Repaint the seed tray: a wooden planter trough, and in it one soil bed per plant with
   * that plant's actual seed lying in it. The chosen seed has split its husk and is sending
   * up a shoot; hovering one makes it stir. Everything is redrawn from `worldT` each frame.
   */
  private paintBar(): void {
    if (this.barSlots.length === 0) return;
    const t = this.worldT;
    const c = this.pcol;
    const W = LifeKit.SLOT_W, H = LifeKit.SLOT_H;
    const b = this.barBounds;

    // ── Planter trough behind every bed ──
    const back = this.barBack;
    if (back && back.active) {
      back.clear();
      const x0 = b.x1 - 10, x1 = b.x2 + 10, y0 = b.y1 - 4, y1 = b.y2 + 4;
      back.fillStyle(0x000000, 0.35);
      back.fillRoundedRect(x0 + 2, y0 + 4, x1 - x0, y1 - y0, 10);
      back.fillStyle(c(LIFE.soil), 0.94);
      back.fillRoundedRect(x0, y0, x1 - x0, y1 - y0, 10);
      // Plank seams and grain on the frame.
      back.lineStyle(2, c(LIFE.bark), 0.95);
      back.strokeRoundedRect(x0, y0, x1 - x0, y1 - y0, 10);
      back.lineStyle(1, c(LIFE.rot), 0.5);
      back.strokeRoundedRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6, 8);
      // Vine trailing along the top edge, with leaves.
      back.lineStyle(1.6, c(LIFE.deep), 0.9);
      back.beginPath();
      for (let i = 0; i <= 40; i++) {
        const px = x0 + 8 + (i / 40) * (x1 - x0 - 16);
        const py = y0 + 1 + Math.sin(i * 0.9 + t * 0.6) * 1.6;
        if (i === 0) back.moveTo(px, py); else back.lineTo(px, py);
      }
      back.strokePath();
      for (let i = 0; i < 14; i++) {
        const px = x0 + 14 + (i / 13) * (x1 - x0 - 28);
        const py = y0 + 1 + Math.sin(i * 2.07 + t * 0.6) * 1.6;
        const side = i % 2 === 0 ? -1 : 1;
        back.fillStyle(c(i % 3 === 0 ? LIFE.lime : LIFE.leaf), 0.9);
        back.fillEllipse(px + 2, py + side * 3, 6, 3);
      }
      // Corner rivets.
      back.fillStyle(c(LIFE.pale), 0.5);
      for (const [rx, ry] of [[x0 + 5, y0 + 5], [x1 - 5, y0 + 5], [x0 + 5, y1 - 5], [x1 - 5, y1 - 5]]) {
        back.fillCircle(rx, ry, 1.6);
      }
    }

    for (const s of this.barSlots) {
      const isSel = s.def.id === this.selected;
      const g = s.art;
      g.clear();
      // Ease the sprout up/down so switching seeds animates instead of popping.
      const want = isSel ? 1 : s.hover ? 0.3 : 0;
      const cur = this.sprout.get(s.def.id) ?? want;
      const grow = cur + (want - cur) * 0.18;
      this.sprout.set(s.def.id, grow);

      const x0 = s.x - W / 2, y0 = s.y - H / 2;
      const accent = c(s.def.color);
      // Soil bed: dark tilled earth with a lighter top crumb.
      g.fillStyle(0x000000, 0.25);
      g.fillRoundedRect(x0 + 1, y0 + 2, W, H, 8);
      g.fillStyle(isSel ? 0x3a2716 : 0x261a10, 0.98);
      g.fillRoundedRect(x0, y0, W, H, 8);
      g.fillStyle(c(LIFE.soil), 1);
      g.fillRoundedRect(x0 + 3, y0 + H * 0.52, W - 6, H * 0.44, 6);
      // Soil crumbs.
      for (let i = 0; i < 9; i++) {
        const cx = x0 + 6 + ((i * 53 + s.x) % (W - 12));
        const cy = y0 + H * 0.58 + ((i * 29) % 9);
        g.fillStyle(c(i % 2 ? LIFE.rot : LIFE.bark), 0.55);
        g.fillCircle(cx, cy, 1 + (i % 3) * 0.4);
      }
      // Bed rim: the plant's own colour, bright and doubled when this is the chosen seed.
      if (isSel) {
        const pulse = 0.6 + 0.4 * Math.sin(t * 4);
        g.lineStyle(5, accent, 0.18 + 0.12 * pulse);
        g.strokeRoundedRect(x0 - 2, y0 - 2, W + 4, H + 4, 10);
        g.lineStyle(2.2, accent, 1);
        g.strokeRoundedRect(x0, y0, W, H, 8);
        g.lineStyle(1, c(LIFE.glow), 0.6);
        g.strokeRoundedRect(x0 + 2.5, y0 + 2.5, W - 5, H - 5, 6);
      } else {
        g.lineStyle(1.5, accent, s.hover ? 0.85 : 0.45);
        g.strokeRoundedRect(x0, y0, W, H, 8);
      }

      // The seed, lying in the soil, half-buried — stirring when hovered, split when chosen.
      const sx = s.x, sy = s.y - 4;
      const wob = s.hover && !isSel ? Math.sin(t * 14) * 0.08 : Math.sin(t * 1.4 + s.x) * 0.03;
      this.paintSeed(g, s.def.id, sx, sy, wob, grow, isSel ? 1 : s.hover ? 0.9 : 0.72);
    }
  }

  /**
   * One seed, drawn as the real seed of its plant: a striped sunflower kernel, a capped
   * nightcap spore-nut, a maple key, a clutch of button mushrooms, a frosted bulb, an ember
   * kernel, a lotus pod and a spindle pitcher seed.
   * `grow` 0..1 splits the husk and sends up a two-leaf shoot from the top.
   */
  private paintSeed(
    g: Phaser.GameObjects.Graphics, type: SeedType,
    x: number, y: number, rot: number, grow: number, alpha: number,
  ): void {
    const c = this.pcol;
    const t = this.worldT;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const P = (dx: number, dy: number) => ({ x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos });
    const ell = (dx: number, dy: number, w: number, h: number) => { const p = P(dx, dy); g.fillEllipse(p.x, p.y, w, h); };
    const circ = (dx: number, dy: number, r: number) => { const p = P(dx, dy); g.fillCircle(p.x, p.y, r); };
    const line = (ax: number, ay: number, bx: number, by: number) => {
      const a = P(ax, ay), b = P(bx, by); g.lineBetween(a.x, a.y, b.x, b.y);
    };
    const poly = (pts: [number, number][]) => {
      g.beginPath();
      pts.forEach(([px, py], i) => { const p = P(px, py); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
      g.closePath();
      g.fillPath();
    };

    // Contact shadow in the soil.
    g.fillStyle(0x000000, 0.35 * alpha);
    g.fillEllipse(x + 1, y + 10, 26, 6);

    // The shoot grows *behind* the husk's top edge, so draw it first.
    if (grow > 0.02) {
      const h = 6 + grow * 16;
      const sway = Math.sin(t * 2.2 + x) * 2 * grow;
      const top = P(sway, -6 - h);
      const base = P(0, -6);
      g.lineStyle(2.2, c(LIFE.stem), alpha);
      g.beginPath();
      g.moveTo(base.x, base.y);
      const mid = P(sway * 0.3 + 1.5, -6 - h * 0.5);
      g.lineTo(mid.x, mid.y);
      g.lineTo(top.x, top.y);
      g.strokePath();
      // Two cotyledon leaves opening out of the tip.
      const open = Math.min(1, grow * 1.3);
      for (const side of [-1, 1]) {
        const la = -Math.PI / 2 + side * (0.4 + open * 0.75);
        const lx = top.x + Math.cos(la) * 5 * open;
        const ly = top.y + Math.sin(la) * 5 * open;
        g.fillStyle(c(LIFE.leaf), alpha);
        g.fillEllipse(lx, ly, 9 * open + 1, 4.5 * open + 1);
        g.fillStyle(c(LIFE.pale), alpha * 0.7);
        g.fillEllipse(lx - 0.6, ly - 0.6, 4 * open + 0.5, 1.6 * open + 0.4);
      }
      if (grow > 0.9) {
        // A dew drop on the chosen seed's shoot.
        g.fillStyle(c(LIFE.glow), alpha * (0.6 + 0.4 * Math.sin(t * 3)));
        g.fillCircle(top.x + 3, top.y + 2, 1.3);
      }
    }

    const split = grow > 0.5 ? (grow - 0.5) * 2 : 0;
    switch (type) {
      case 'sunflower': {
        // Teardrop kernel, black with cream stripes.
        g.fillStyle(0x1a1410, alpha);
        poly([[0, -9], [6, -3], [7, 4], [4, 9], [0, 10.5], [-4, 9], [-7, 4], [-6, -3]]);
        g.lineStyle(1.3, 0xe8e0c8, alpha * 0.85);
        line(-3.5, -5, -4.5, 8); line(0, -8, 0, 10); line(3.5, -5, 4.5, 8);
        g.fillStyle(0xffffff, alpha * 0.35);
        ell(-2.5, -1, 2, 7);
        break;
      }
      case 'nightcap': {
        // A spore-nut: speckled purple cap over a pale stalk-bulb.
        g.fillStyle(0xd8ccb8, alpha);
        ell(0, 5, 11, 11);
        g.fillStyle(c(LIFE.night), alpha);
        g.beginPath();
        { const a = P(-8, 1), b = P(8, 1); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * Math.PI;
          const p = P(Math.cos(a) * 8, 1 - Math.sin(a) * 9);
          g.lineTo(p.x, p.y);
        }
        g.closePath();
        g.fillPath();
        g.fillStyle(c(LIFE.glow), alpha * 0.85);
        circ(-3, -3, 1.4); circ(2.5, -5, 1.1); circ(4, -1, 1);
        g.fillStyle(0x000000, alpha * 0.25);
        ell(0, 1.5, 16, 2.4);
        break;
      }
      case 'pitcher': {
        // Spindle seed with a wing-fringe and hooked tip.
        g.fillStyle(c(LIFE.pitcher), alpha * 0.4);
        poly([[0, -12], [5, -2], [4, 9], [0, 12], [-4, 9], [-5, -2]]);
        g.fillStyle(c(LIFE.bark), alpha);
        poly([[0, -9], [2.8, -2], [2.6, 7], [0, 10], [-2.6, 7], [-2.8, -2]]);
        g.lineStyle(1, c(LIFE.pitcher), alpha * 0.9);
        line(0, -8, 0, 9);
        g.lineStyle(1.2, c(LIFE.lime), alpha * 0.7);
        line(-4, -1, -6, -3); line(4, -1, 6, -3); line(-3.5, 5, -5.5, 4); line(3.5, 5, 5.5, 4);
        break;
      }
      case 'helicopter': {
        // A maple key: a fat seed with a single veined wing — the seed that helicopters down.
        g.fillStyle(c(LIFE.heli), alpha * 0.85);
        poly([[-2, 3], [-6, -6], [-3, -12], [4, -13], [9, -8], [6, -2], [2, 3]]);
        g.lineStyle(0.9, c(LIFE.deep), alpha * 0.8);
        line(0, 2, 2, -12); line(1, -3, 6, -8); line(0.6, -6, -4, -9);
        g.fillStyle(c(LIFE.bark), alpha);
        ell(-1, 5, 9, 8);
        g.fillStyle(0xffffff, alpha * 0.35);
        ell(-2.5, 4, 3, 3);
        break;
      }
      case 'mushroom': {
        // A clutch of button mushrooms just breaking the soil.
        for (const [bx, by, r] of [[-5, 4, 4.5], [4, 2, 5.5], [0, 7, 3.5]] as [number, number, number][]) {
          g.fillStyle(0xe8dcc0, alpha);
          ell(bx, by + 2, r * 1.1, r * 1.2);
          g.fillStyle(c(LIFE.shroom), alpha);
          g.beginPath();
          { const a0 = P(bx - r, by), b0 = P(bx + r, by); g.moveTo(a0.x, a0.y); g.lineTo(b0.x, b0.y); }
          for (let i = 0; i <= 8; i++) {
            const a = (i / 8) * Math.PI;
            const q = P(bx + Math.cos(a) * r, by - Math.sin(a) * r * 0.9);
            g.lineTo(q.x, q.y);
          }
          g.closePath();
          g.fillPath();
          g.fillStyle(c(LIFE.cotton), alpha * 0.85);
          circ(bx - r * 0.3, by - r * 0.45, r * 0.18);
        }
        break;
      }
      case 'frost-lily': {
        // An icy bulb crusted with frost crystals.
        g.fillStyle(c(LIFE.frost), alpha);
        ell(0, 2, 15, 16);
        g.fillStyle(c(LIFE.ice), alpha);
        ell(-2, 0, 8, 12);
        g.fillStyle(0xffffff, alpha * 0.9);
        for (const [cx2, cy2] of [[-5, -4], [4, -2], [1, 7]] as [number, number][]) {
          poly([[cx2, cy2 - 3], [cx2 + 1.2, cy2], [cx2, cy2 + 3], [cx2 - 1.2, cy2]]);
        }
        g.lineStyle(1, c(LIFE.frost), alpha * 0.8);
        line(0, -7, 0, 9);
        break;
      }
      case 'flaming-sprout': {
        // An ember kernel, glowing through cracks in its char.
        const glow = 0.6 + 0.4 * Math.sin(t * 6 + x);
        g.fillStyle(c(LIFE.flame), alpha * 0.25 * glow);
        circ(0, 1, 10);
        g.fillStyle(0x1a1410, alpha);
        ell(0, 2, 13, 15);
        g.lineStyle(1.4, c(LIFE.ember), alpha * glow);
        line(-3, -4, 0, 1); line(0, 1, -2, 6); line(0, 1, 4, 4); line(2, -5, 0, 1);
        g.fillStyle(c(LIFE.flame), alpha * glow);
        circ(0, 1, 1.6);
        break;
      }
      case 'lotus': {
        // A lotus seed pod: a flat-topped cone pocked with seed holes.
        g.fillStyle(c(LIFE.lime), alpha);
        poly([[-8, -5], [8, -5], [4, 9], [-4, 9]]);
        g.fillStyle(c(LIFE.stem), alpha);
        ell(0, -5, 16, 5);
        g.fillStyle(c(LIFE.deep), alpha);
        for (const [hx, hy] of [[-4, -5.5], [0, -6], [4, -5.5], [-2, -4], [2, -4]] as [number, number][]) circ(hx, hy, 1.1);
        g.fillStyle(c(LIFE.lotus), alpha * 0.8);
        ell(-6, 3, 5, 8);
        break;
      }
    }

    // A split down the husk once the shoot is up, showing pale flesh inside.
    if (split > 0) {
      g.lineStyle(1.4, c(LIFE.pale), alpha * split);
      line(0, -7, 0.8, -2);
      line(0.8, -2, -0.4, 2);
    }
  }

  /**
   * True when the pointer is doing UI work rather than attacking — hovering the
   * seed bar. Checked geometrically rather than via a flag set in the pointerdown
   * handler, because Phaser dispatches input events before scene update and a
   * per-frame flag would already have been cleared.
   */
  consumedPointer(): boolean {
    const b = this.barBounds;
    return this.lastPointerX >= b.x1 && this.lastPointerX <= b.x2
      && this.lastPointerY >= b.y1 && this.lastPointerY <= b.y2;
  }

  // ── Plant creation ──────────────────────────────────────────────────────────

  /** Base max HP for a plant type, before cluster/permanent scaling. */
  private computeMaxHp(p: Plant, list: Plant[]): number {
    let hp = p.baseHp;
    const myco = this.api.hasPerk(p.owner, 'mycology');
    if (myco) {
      // Mushrooms start at 50% strength but scale to 150% when clustered five deep.
      let near = 0;
      for (const o of list) {
        if (Phaser.Math.Distance.Between(p.x, p.y, o.x, o.y) <= MUSHROOM_CLUSTER_RADIUS) near++;
      }
      hp *= 0.5 + 0.25 * (Math.min(5, Math.max(1, near)) - 1);
    }
    if (this.api.hasFocus(p.owner, 'life-grove')) hp *= 1.3;
    else if (this.api.hasFocus(p.owner, 'life-bloom')) hp *= 0.7;
    else if (this.api.hasFocus(p.owner, 'life-bramble')) hp *= 0.85;
    if (p.twin) hp *= TWIN_HP_MULT;
    // Revitalize: a plant that has been brought to life is a hardier thing than a plant.
    if (p.living) hp *= 1.25;
    hp *= 1 + 0.1 * p.permStacks;
    // Splice's Graft: each stack keeps its toughness through every rescale.
    hp *= Math.pow(GRAFT_HP_MULT, graftStacks(p));
    return Math.max(1, Math.round(hp));
  }

  /**
   * How much faster a plant acts right now: Fertilize's surge, permanent stacks, and a
   * Pitcher's watering. Multiplies every plant's timers.
   */
  private boost(p: Plant): number {
    const now = this.api.scene.time.now;
    const fert = now < p.fertUntil ? 0.6 : 0;
    const wet = now < p.wateredUntil ? WATERED_RATE : 0;
    return 1 + fert + 0.08 * p.permStacks + wet;
  }

  /**
   * How hard a plant hits right now. Gentler than `boost` — a fertilised plant is already
   * attacking 60% more often — plus Mushroom essence's bonus on its owner's colonies.
   */
  private power(p: Plant): number {
    const now = this.api.scene.time.now;
    let mult = 1 + (now < p.fertUntil ? 0.25 : 0) + 0.05 * p.permStacks
      + (now < p.wateredUntil ? WATERED_POWER : 0);
    if (this.api.hasFocus(p.owner, 'life-grove')) mult *= 1.15;
    else if (this.api.hasFocus(p.owner, 'life-bramble')) mult *= 0.65;
    if (p.twin) mult *= TWIN_POWER_MULT;
    return mult * graftDamageMult(p);
  }

  private isFertilized(p: Plant): boolean {
    return this.api.scene.time.now < p.fertUntil;
  }

  private isWatered(p: Plant): boolean {
    return this.api.scene.time.now < p.wateredUntil;
  }

  private maxPlants(owner: 'player' | 'npc'): number {
    if (this.api.hasFocus(owner, 'life-grove')) return GROVE_PLANTS;
    return this.api.hasFocus(owner, 'life-bloom') ? BLOOM_PLANTS : MAX_PLANTS;
  }

  createPlant(x: number, y: number, owner: 'player' | 'npc'): void {
    const scene = this.api.scene;
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    // The remote player's relayed pick wins online; a bot grows whatever its plan called for.
    const type: SeedType = owner === 'player'
      ? this.selected
      : this.npcSeedOverride ?? (this.api.isOnline ? 'sunflower' : this.npcPlantPlan()?.seed ?? 'sunflower');
    if (owner === 'player') this.api.broadcast(`life-seed:${type}`);
    const def = SEED_BY_ID.get(type)!;

    // Cross-Pollination (E+): sown onto one of your own plants, the seed grows into it instead.
    if (owner === 'player' && this.api.hasUpgrade('e')) {
      const host = this.mergeHost(list, x, y);
      if (host) { this.mergeInto(host, type); return; }
    }

    // Oldest plant makes way once the cap is reached.
    if (list.length >= this.maxPlants(owner)) {
      const oldest = list.shift();
      if (oldest) { this.fxFor(owner).wilt(oldest.x, oldest.y, 22); this.destroyPlant(oldest); }
    }

    const plant = this.makePlant(type, owner, x, y);
    list.push(plant);

    // Cluster bonuses shift for every mushroom whenever one is added.
    this.rescaleAll(list);

    // It takes root: the ground breaks open, a bloom throws itself outward, pollen lifts.
    const f = this.fxFor(owner);
    f.bloomBurst(x, y, 40, 9, 3);
    f.ring(x, y, 6, 52, def.color, 420, 4, 3);
    f.pollen(x, y, 8, { speed: 90, size: 2.8, life: 620, rise: 26, depth: 4, color: def.color });
    // Kept tight: a wide patch under a small plant reads as a smear rather than as turf.
    f.overgrowth(x, y + 10, 18);
    this.avatarFor(owner)?.play('slam', Math.atan2(y - this.casterFor(owner).y, x - this.casterFor(owner).x));

    if (owner === 'player') {
      this.api.showFloatingText(x, y - 46, `🌱 ${def.name}`, '#88ff88');
      this.chargeMycology();
    }
  }

  /** Mycology trades the E cooldown for a blood price on every planting. */
  private chargeMycology(): void {
    if (!this.api.hasPerk('player', 'mycology')) return;
    this.api.player.applySelfDamage(15);
    this.api.spawnHitFlash(this.api.player.x, this.api.player.y, this.pcol(LIFE.night));
    this.api.showFloatingText(this.api.player.x, this.api.player.y - 30, '🍄 -15', '#cc88ff');
    this.pfx.spores(this.api.player.x, this.api.player.y, 3, 26, 5, LIFE.night);
  }

  /** A fresh plant of one seed: its hitbox, its paint layers and every timer at rest. */
  private makePlant(type: SeedType, owner: 'player' | 'npc', x: number, y: number): Plant {
    const scene = this.api.scene;
    const def = SEED_BY_ID.get(type)!;
    const hitbox = new Fighter(scene, x, y, 'husk', PLANT_ELEMENT, def.baseHp, 0);
    hitbox.setAlpha(0);
    hitbox.forceInvisible = true;
    hitbox.hideHealthBar();
    const hb = hitbox.body as Phaser.Physics.Arcade.Body;
    hb.setImmovable(true);
    hb.moves = false;

    const plant: Plant = {
      type, owner, x, y, hitbox,
      halves: [this.makeHalf(type)],
      combo: null, twin: false,
      art: scene.add.graphics().setDepth(2),
      hud: scene.add.graphics().setDepth(5),
      baseHp: def.baseHp,
      accum2: 0, fertAccum: 0, reborn: false, age: 0, aim: -Math.PI / 2,
      fertUntil: 0, permStacks: 0,
      shieldUntil: 0, shieldThorny: false, thornHitAt: new Map(),
      living: false, legPhase: 0, regenAccum: 0,
      wateredUntil: 0, link: null, spin: Math.random() * Math.PI * 2,
      orbReady: false, sprayFlash: 0,
      thrashAt: 0,
    };

    // Every damage path — husk bites, projectiles, Thrive! shares — lands on the
    // hitbox, so Vine Swing's invincibility lives in one place.
    hitbox.damageAbsorber = () => {
      if (scene.time.now < plant.shieldUntil) {
        this.fxFor(plant.owner).ring(plant.x, plant.y, 24, 38, LIFE.pale, 260, 3, 5);
        return true; // fully blocked
      }
      return false; // let the normal HP subtraction happen
    };
    return plant;
  }

  private makeHalf(type: SeedType): PlantHalf {
    // A fresh Sunflower is nearly charged, so planting one is not six seconds of nothing.
    return { type, accum: type === 'sunflower' ? SUN_RECHARGE_MS - 900 : 0 };
  }

  private hasHalf(p: Plant, type: SeedType): boolean {
    return p.halves.some((h) => h.type === type);
  }

  /** Cross-Pollination: the unmerged plant of yours the seed would land on, if any. */
  private mergeHost(list: Plant[], x: number, y: number): Plant | null {
    let best: Plant | null = null;
    let bestD = MERGE_RADIUS;
    for (const p of list) {
      if (p.combo || p.twin) continue;
      const d = Phaser.Math.Distance.Between(x, y, p.x, p.y);
      if (d <= bestD) { bestD = d; best = p; }
    }
    return best;
  }

  /**
   * Grow a second seed into an existing plant. Two different seeds keep both jobs and gain the
   * pair's combo; the same seed twice makes a twin, tougher and harder-hitting. The new seed's
   * HP is added on top of whatever the host has left.
   */
  private mergeInto(host: Plant, type: SeedType): void {
    const owner = host.owner;
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const def = SEED_BY_ID.get(type)!;
    const oldMax = host.hitbox.maxHp;
    if (type === host.type) {
      host.twin = true;
    } else {
      host.halves.push(this.makeHalf(type));
      const key = comboKey(host.type, type);
      host.combo = key in COMBOS ? key : null;
      host.baseHp += def.baseHp;
    }
    const newMax = this.computeMaxHp(host, list);
    host.hitbox.maxHp = newMax;
    host.hitbox.hp = Math.min(newMax, host.hitbox.hp + Math.max(0, newMax - oldMax));
    this.rescaleAll(list);

    // The two plants knot together: vines braid up out of the mound in both seeds' colours.
    const f = this.fxFor(owner);
    const hostColor = SEED_BY_ID.get(host.type)!.color;
    f.bloomBurst(host.x, host.y, 46, 12, 3);
    f.ring(host.x, host.y, 6, 58, def.color, 460, 5, 4);
    this.api.scene.time.delayedCall(110, () => f.ring(host.x, host.y, 6, 66, hostColor, 480, 4, 4));
    f.pollen(host.x, host.y, 10, { speed: 80, size: 3, life: 700, rise: 30, depth: 5, color: def.color });
    f.pollen(host.x, host.y, 10, { speed: 80, size: 3, life: 700, rise: 30, depth: 5, color: hostColor });
    f.vineLash(host.x - 14, host.y + 10, host.x + 14, host.y - 16, def.color, 5);
    this.avatarFor(owner)?.play('slam', Math.atan2(host.y - this.casterFor(owner).y, host.x - this.casterFor(owner).x));
    if (owner === 'player') this.chargeMycology();
  }

  /** Recompute max HP for every plant in a list, preserving each plant's HP ratio. */
  private rescaleAll(list: Plant[]): void {
    for (const p of list) {
      const newMax = this.computeMaxHp(p, list);
      if (newMax === p.hitbox.maxHp) continue;
      const ratio = p.hitbox.maxHp > 0 ? p.hitbox.hp / p.hitbox.maxHp : 1;
      p.hitbox.maxHp = newMax;
      p.hitbox.hp = Math.max(1, Math.min(newMax, Math.round(newMax * ratio)));
    }
  }

  private destroyPlant(p: Plant): void {
    p.art.destroy();
    p.hud.destroy();
    p.hitbox.destroy();
  }

  // ── Ability entry points (called from CastContext) ──────────────────────────

  /** R — Fertilize: heal + temporarily supercharge every plant in a yellow AOE. */
  doFertilize(owner: 'player' | 'npc'): void {
    const scene = this.api.scene;
    const caster = this.casterFor(owner);
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const radius = 200;
    const f = this.fxFor(owner);

    // A wave of growth rolls out from the caster and pollen falls over everything in it.
    f.ring(caster.x, caster.y, 20, radius, LIFE.pollen, 520, 6, 3);
    scene.time.delayedCall(90, () => f.ring(caster.x, caster.y, 16, radius * 1.08, LIFE.sun, 560, 4, 3));
    f.pollen(caster.x, caster.y, 26, {
      speed: radius * 1.5, size: 3.4, life: 780, rise: 30, depth: 4, color: LIFE.pollen,
    });
    this.avatarFor(owner)?.play('flex');

    let hit = 0;
    for (const p of list) {
      if (Phaser.Math.Distance.Between(caster.x, caster.y, p.x, p.y) > radius) continue;
      hit++;
      this.fertilizePlant(p, true);
    }
    this.rescaleAll(list);
    if (owner === 'player' && hit > 0) this.api.recordMasteryStat('fertilized', hit);
  }

  /**
   * One plant fertilized — by R, by Thrive! or by a Pitcher: healed half its HP and surging for
   * 5s. `perma` lets Perma-Fertilize (R+) add its permanent star; callers rescale afterwards.
   */
  private fertilizePlant(p: Plant, perma: boolean): void {
    const f = this.fxFor(p.owner);
    const healed = Math.min(Math.round(p.hitbox.maxHp * FERT_HEAL_FRAC), p.hitbox.maxHp - p.hitbox.hp);
    if (healed > 0) p.hitbox.hp += healed;
    p.fertUntil = this.api.scene.time.now + FERT_SURGE_MS;
    if (perma && p.owner === 'player' && this.api.hasUpgrade('r') && p.permStacks < 3) {
      p.permStacks++;
      f.bloomBurst(p.x, p.y, 34, 8, 3);
    }
    // Each plant visibly surges. Gold, not the mint used for heals and shields — a buff
    // and a heal reading as the same event is the fastest way to make a HUD unreadable.
    f.healBloom(p.x, p.y, 22, 5, LIFE.pollen);
    f.pollen(p.x, p.y + 10, 6, { speed: 40, size: 2.6, life: 700, rise: 34, depth: 5, color: LIFE.pollen });
  }

  /**
   * F — Vine Swing: swing on a vine to the plant nearest the cursor and wrap it in a rotating
   * vine wall. For 3s the plant is invincible and the wall — wide enough to cover the plants
   * around it — stops every hostile projectile and body that tries to cross it. You land just
   * inside, so the swing doubles as a way into cover.
   */
  doVineSwing(owner: 'player' | 'npc', targetX: number, targetY: number): void {
    const scene = this.api.scene;
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const caster = this.casterFor(owner);
    if (list.length === 0) return;

    const target = this.pickPlant(list, targetX, targetY);
    if (!target) return;

    // Revitalize (divine perk) replaces the cast outright: the roots tear free and the
    // plant gets up. Nothing else about the cast happens — no swing, no wall.
    if (this.api.hasPerk(owner, 'revitalize')) {
      this.revivePlant(target, owner);
      return;
    }

    const thorny = (owner === 'player' && this.api.hasUpgrade('f')) || this.api.hasFocus(owner, 'life-bramble');
    target.shieldUntil = scene.time.now + VINE_SHIELD_MS;
    target.shieldThorny = thorny;
    target.thornHitAt.clear();

    const f = this.fxFor(owner);
    f.bloomBurst(target.x, target.y + 8, 44, 11, 3);
    f.ring(target.x, target.y, 10, VINE_RADIUS, thorny ? LIFE.thorn : LIFE.leaf, 440, 5, 5);
    f.vineLash(caster.x, caster.y, target.x, target.y, thorny ? LIFE.thorn : LIFE.leaf, 5);
    this.avatarFor(owner)?.play('clap', Math.atan2(target.y - caster.y, target.x - caster.x));

    // The swing. Grounded casters (High Gravity, a pool that pins you) still get the wall.
    const now = scene.time.now;
    const pinned = now < caster.highGravityUntil || now < caster.mobilityBlockedUntil;
    // An online opponent moves themselves — their own client swings them and the sync follows.
    const remote = owner === 'npc' && this.api.isOnline;
    if (pinned || remote || !caster.active) return;
    const dx = caster.x - target.x, dy = caster.y - target.y;
    const d = Math.hypot(dx, dy);
    if (d <= SWING_LAND_DIST + 4) { this.brambleSlam(target, owner); return; }
    this.swings = this.swings.filter((s) => s.owner !== owner);
    this.swings.push({
      owner, plant: target, elapsed: 0,
      x0: caster.x, y0: caster.y,
      x1: target.x + (dx / d) * SWING_LAND_DIST,
      y1: target.y + (dy / d) * SWING_LAND_DIST,
      bow: dx >= 0 ? 1 : -1,
    });
  }

  /** Swings in flight: carry the caster along a sagging arc and draw the vine they hang from. */
  private updateSwings(delta: number): void {
    const g = this.shotGfx;
    for (let i = this.swings.length - 1; i >= 0; i--) {
      const s = this.swings[i];
      const caster = this.casterFor(s.owner);
      s.elapsed += delta;
      const k = Math.min(1, s.elapsed / (this.api.hasFocus(s.owner, 'life-bramble') ? BRAMBLE_SWING_MS : SWING_MS));
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const dx = s.x1 - s.x0, dy = s.y1 - s.y0;
      const len = Math.hypot(dx, dy) || 1;
      // A pendulum: the path bows out to one side of the straight line and swings back in.
      const sag = Math.sin(k * Math.PI) * len * SWING_SAG;
      const nx = -dy / len * s.bow, ny = dx / len * s.bow;
      const x = s.x0 + dx * e + nx * sag;
      const y = s.y0 + dy * e + ny * sag;
      if (caster.active) {
        const body = caster.body as Phaser.Physics.Arcade.Body | null;
        if (body) body.reset(x, y); else caster.setPosition(x, y);
      }
      if (g) {
        // The vine runs from the plant's crown to the swinging hands.
        const ax = s.plant.x, ay = s.plant.y - 22;
        const col = this.colFor(s.owner);
        g.lineStyle(3, col(LIFE.deep), 0.95);
        g.lineBetween(ax, ay, x, y - 8);
        g.lineStyle(1.4, col(LIFE.lime), 0.9);
        g.lineBetween(ax, ay, x, y - 8);
        for (let j = 1; j < 4; j++) {
          const t = j / 4;
          g.fillStyle(col(LIFE.leaf), 0.95);
          g.fillEllipse(ax + (x - ax) * t + 3, ay + (y - 8 - ay) * t, 6, 3);
        }
      }
      if (k >= 1) {
        this.fxFor(s.owner).bloomBurst(x, y + 8, 26, 6, 3);
        this.swings.splice(i, 1);
        this.brambleSlam(s.plant, s.owner);
      }
    }
  }

  /** Bramble focus: landing drives thorns up out of the ground all round the plant. */
  private brambleSlam(p: Plant, owner: 'player' | 'npc'): void {
    if (!this.api.hasFocus(owner, 'life-bramble')) return;
    const r = splashOf(this.casterFor(owner), VINE_RADIUS + 34);
    const f = this.fxFor(owner);
    f.ring(p.x, p.y, 14, r, LIFE.thorn, 380, 6, 5);
    f.thornSpray(p.x, p.y, 16, 7);
    for (const h of this.hostilesFor(owner)) {
      if (!h.active || h.hp <= 0 || Phaser.Math.Distance.Between(h.x, h.y, p.x, p.y) > r) continue;
      h.takeDamage(BRAMBLE_SLAM_DMG, { source: this.casterFor(owner), sourceX: p.x, sourceY: p.y, aoe: true });
      f.vineLash(p.x, p.y, h.x, h.y, LIFE.thorn, 5);
      this.api.spawnHitFlash(h.x, h.y, this.colFor(owner)(LIFE.thorn));
    }
  }

  /**
   * The vine wall round a Vine Swung plant: hostile projectiles that reach it are stopped (Thorn
   * Guard spits a thorn back at whoever threw them) and hostile bodies are held outside it.
   */
  private holdVineWall(p: Plant, owner: 'player' | 'npc', hostiles: Fighter[], activeProj: Projectile[], time: number): void {
    const f = this.fxFor(owner);
    const reach = VINE_RADIUS + 6;
    for (const proj of activeProj) {
      if (!proj.active || proj.isHeal) continue;
      const hostileProj = owner === 'player' ? !proj.isFromPlayer : proj.isFromPlayer;
      if (!hostileProj) continue;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, p.x, p.y) > reach) continue;
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      if (p.shieldThorny) this.thornBack(p, owner, proj, body, hostiles, time);
      f.petalShards(proj.x, proj.y, 4, 140, 340, 6, p.shieldThorny ? LIFE.thorn : LIFE.leaf);
      body?.stop();
      proj.setActive(false).setVisible(false);
    }
    // Kit-flown garden shots from the other side's plants stop at the wall too.
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      if (b.owner === owner) continue;
      if (Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y) > reach) continue;
      f.petalShards(b.x, b.y, 3, 120, 300, 6, LIFE.leaf);
      this.bolts.splice(i, 1);
    }
    for (const h of hostiles) {
      const dx = h.x - p.x, dy = h.y - p.y;
      const d = Math.hypot(dx, dy);
      const hold = VINE_RADIUS + VINE_PUSH_PAD;
      // Held against the wall counts as touching it, so the grind reaches a little past the hold line.
      if (d < hold + BRAMBLE_GRIND_PAD && this.api.hasFocus(owner, 'life-bramble') && time >= (this.grindAt.get(h) ?? 0)) {
        this.grindAt.set(h, time + BRAMBLE_GRIND_MS);
        h.takeDamage(BRAMBLE_GRIND_DMG, { source: this.casterFor(owner), sourceX: p.x, sourceY: p.y });
        f.thornSpray(h.x, h.y, 5, 6);
        this.api.spawnHitFlash(h.x, h.y, this.colFor(owner)(LIFE.thorn));
      }
      if (d >= hold) continue;
      const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
      const body = h.body as Phaser.Physics.Arcade.Body | null;
      const nx = p.x + ux * hold, ny = p.y + uy * hold;
      if (body) body.reset(nx, ny); else h.setPosition(nx, ny);
    }
  }

  /**
   * Thorn Guard: a thorn back down the line a blocked shot came in on, into whoever threw it —
   * the hostile closest to the shot's backward ray.
   */
  private thornBack(
    p: Plant, owner: 'player' | 'npc', proj: Projectile, body: Phaser.Physics.Arcade.Body | null,
    hostiles: Fighter[], time: number,
  ): void {
    const vx = body?.velocity.x ?? 0, vy = body?.velocity.y ?? 0;
    const sp = Math.hypot(vx, vy);
    let thrower: Fighter | null = null;
    let best = Infinity;
    for (const h of hostiles) {
      const hx = h.x - proj.x, hy = h.y - proj.y;
      if (sp < 1) {
        const d = Math.hypot(hx, hy);
        if (d < best) { best = d; thrower = h; }
        continue;
      }
      // Behind the shot, measured along its reversed heading; off-line distance is the score.
      const along = -(hx * vx + hy * vy) / sp;
      if (along < 0) continue;
      const off = Math.abs(hx * vy - hy * vx) / sp;
      const score = off + along * 0.05;
      if (score < best) { best = score; thrower = h; }
    }
    if (!thrower) return;
    if (time < (p.thornHitAt.get(thrower) ?? 0)) return;
    p.thornHitAt.set(thrower, time + 200);
    const dmg = Math.round(THORN_GUARD_DMG * graftDamageMult(p));
    thrower.takeDamage(dmg, { source: p, sourceX: proj.x, sourceY: proj.y });
    if (owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
    const f = this.fxFor(owner);
    f.vineLash(proj.x, proj.y, thrower.x, thrower.y, LIFE.thorn, 5);
    f.thornSpray(thrower.x, thrower.y, 4, 6);
    this.api.spawnHitFlash(thrower.x, thrower.y, this.colFor(owner)(LIFE.thorn));
  }

  /** Thorn Guard: the wall comes apart as a ring of thorns flung outward. */
  private burstThornWall(p: Plant, owner: 'player' | 'npc'): void {
    const fromPlayer = owner === 'player';
    for (let i = 0; i < THORN_GUARD_BURST; i++) {
      const a = (i / THORN_GUARD_BURST) * Math.PI * 2 + p.age;
      const sx = p.x + Math.cos(a) * VINE_RADIUS, sy = p.y + Math.sin(a) * VINE_RADIUS;
      const proj = new Projectile(this.api.scene, sx, sy, 'proj-life',
        Math.round(THORN_GUARD_BURST_DMG * graftDamageMult(p)), fromPlayer);
      proj.setTint(this.colFor(owner)(LIFE.thorn));
      (proj as any).isPlantShot = true;
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(a) * THORN_SPEED, Math.sin(a) * THORN_SPEED);
    }
    const f = this.fxFor(owner);
    f.thornSpray(p.x, p.y, 12, 6);
    f.ring(p.x, p.y, VINE_RADIUS * 0.8, VINE_RADIUS * 1.3, LIFE.thorn, 360, 4, 5);
  }

  /**
   * Revitalize: bring one plant to life. It grows root legs and starts walking — the
   * attackers stalk the nearest enemy, the supports follow their owner — carries 25% more
   * HP, and knits 5 HP back a second from then on.
   */
  private revivePlant(p: Plant, owner: 'player' | 'npc'): void {
    const caster = this.casterFor(owner);
    const f = this.fxFor(owner);

    if (p.living) {
      // Already up: the second cast just tops it back up rather than being wasted.
      const healed = p.hitbox.maxHp - p.hitbox.hp;
      if (healed > 0) {
        p.hitbox.hp = p.hitbox.maxHp;
        this.api.showFloatingText(p.x, p.y - 40, `+${Math.round(healed)} ⚡`, '#aaff66');
      }
      f.healBloom(p.x, p.y, 30, 5);
      return;
    }

    p.living = true;
    p.regenAccum = 0;
    this.rescaleAll(owner === 'player' ? this.playerPlants : this.npcPlants);

    // The ground gives up the root ball: a jolt down the vine, roots thrown clear of the
    // hole, and the plant standing where it used to be planted.
    f.vineLash(caster.x, caster.y, p.x, p.y, LIFE.vital, 6);
    f.ring(p.x, p.y, 8, 54, LIFE.vital, 480, 5, 5);
    f.petalShards(p.x, p.y + 12, 8, 170, 460, 4, LIFE.rot);
    f.bloomBurst(p.x, p.y, 40, 10, 3);
    this.avatarFor(owner)?.play('clap', Math.atan2(p.y - caster.y, p.x - caster.x));
    this.api.showFloatingText(p.x, p.y - 44, '⚡ REVITALIZED!', '#aaff66');
  }

  /**
   * Q — Thrive!: fertilizes every plant you own, and for 7.5s the caster's incoming damage is
   * split evenly across their plants instead. Online the opponent's redirect runs on their own
   * client, so only the fertilize and the look happen here.
   */
  doThrive(owner: 'player' | 'npc'): void {
    const scene = this.api.scene;
    const caster = this.casterFor(owner);
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const until = scene.time.now + THRIVE_MS;

    for (const p of list) this.fertilizePlant(p, true);
    this.rescaleAll(list);

    if (owner === 'player') {
      if (this.thriveUntil === 0) this.prevAbsorber = caster.damageAbsorber;
      this.thriveUntil = until;
      caster.damageAbsorber = (amount: number) => this.absorbIntoPlants('player', amount);
      this.thriveAura?.destroy();
      this.thriveAura = new LifeAura(scene, this.pcol, 40, 1.25, 3, 14);
    } else {
      if (!this.api.isOnline) {
        if (this.npcThriveUntil === 0) this.npcPrevAbsorber = caster.damageAbsorber;
        caster.damageAbsorber = (amount: number) => this.absorbIntoPlants('npc', amount);
      }
      this.npcThriveUntil = until;
      this.npcThriveAura?.destroy();
      this.npcThriveAura = new LifeAura(scene, this.ncol, 40, 1.25, 3, 14);
    }
    // Every plant is visibly wired into the caster the moment the link opens.
    const f = this.fxFor(owner);
    for (const p of list) f.vineLash(caster.x, caster.y, p.x, p.y, LIFE.lime, 5);
    this.avatarFor(owner)?.play('raise', undefined, 1000);
  }

  /** Splits a Thriving caster's incoming damage evenly across their plants. True when absorbed. */
  private absorbIntoPlants(owner: 'player' | 'npc', amount: number): boolean {
    const live = owner === 'player' ? this.playerPlants : this.npcPlants;
    if (live.length === 0) return false;
    if (owner === 'player') this.api.recordMasteryStat('thriveRedirect', Math.round(amount));
    const share = amount / live.length;
    const caster = this.casterFor(owner);
    const f = this.fxFor(owner);
    for (const p of live) {
      p.hitbox.takeDamage(share);
      // The damage is visibly carried down the vine into each plant.
      f.vineLash(caster.x, caster.y, p.x, p.y, LIFE.rose, 6);
      this.api.spawnHitFlash(p.x, p.y, this.colFor(owner)(LIFE.vital));
      f.petalShards(p.x, p.y, 4, 130, 380, 6, LIFE.leaf);
    }
    return true;
  }

  private endThrive(owner: 'player' | 'npc'): void {
    if (owner === 'player') {
      this.api.player.damageAbsorber = this.prevAbsorber;
      this.prevAbsorber = null;
      if (this.thriveAura) { this.thriveAura.destroy(); this.thriveAura = null; }
    } else {
      if (!this.api.isOnline && this.api.npc) this.api.npc.damageAbsorber = this.npcPrevAbsorber;
      this.npcPrevAbsorber = null;
      if (this.npcThriveAura) { this.npcThriveAura.destroy(); this.npcThriveAura = null; }
    }
  }

  private isThriving(owner: 'player' | 'npc'): boolean {
    return this.api.scene.time.now < (owner === 'player' ? this.thriveUntil : this.npcThriveUntil);
  }

  /**
   * A plant of `owner` just died or was reaped. During Thrive! with Cycle of Life (Q+) it pays
   * back 20 HP and throws a big pinecone at the nearest enemy, which bursts into 8 petals.
   */
  private onPlantLost(p: Plant, owner: 'player' | 'npc'): void {
    if (owner !== 'player' || !this.isThriving('player') || !this.api.hasUpgrade('q')) return;
    const player = this.api.player;
    player.heal(CYCLE_HEAL);
    this.pfx.vineLash(p.x, p.y, player.x, player.y, LIFE.lime, 6);
    const hostiles = this.hostilesFor('player').filter((h) => h.active && h.hp > 0);
    const target = this.nearestHostile(p.x, p.y, hostiles, Infinity);
    const a = target ? Math.atan2(target.y - p.y, target.x - p.x) : -Math.PI / 2;
    this.bolts.push({
      kind: 'pinecone', owner, x: p.x, y: p.y - 12,
      vx: Math.cos(a) * PINECONE_SPEED, vy: Math.sin(a) * PINECONE_SPEED,
      damage: PINECONE_DMG, range: PINECONE_RANGE, hit: new Set(), pierce: false,
      from: null, afflict: {}, homing: target,
    });
    this.pfx.bloomBurst(p.x, p.y, 30, 8, 4);
    this.pfx.petalShards(p.x, p.y, 6, 140, 360, 5, LIFE.bark);
  }

  // ── Public accessors used by ArenaScene ─────────────────────────────────────

  /** Invisible plant hitboxes — enemies chase these in preference to the Life player. */
  getPlantTargets(owner: 'player' | 'npc' = 'player'): Fighter[] {
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    return list.map((p) => p.hitbox);
  }

  /** True when `f` is one of this kit's plant hitboxes. */
  isPlantHitbox(f: Fighter): boolean {
    return this.playerPlants.some((p) => p.hitbox === f) || this.npcPlants.some((p) => p.hitbox === f);
  }

  /**
   * A Frost Lily's chill on one of the two duelists, pulled by ArenaScene into that side's
   * speed multiplier. Husks are slowed through `walkSpeedMult` in `tickAfflictions` instead.
   */
  getChillSpeedMult(f: Fighter | null | undefined): number {
    if (!f) return 1;
    return this.api.scene.time.now < f.lifeSlowUntil ? FROST_SLOW_MULT : 1;
  }

  getPlantCount(owner: 'player' | 'npc'): number {
    return (owner === 'player' ? this.playerPlants : this.npcPlants).length;
  }

  /** Mycology removes the E cooldown entirely (paid for with 15 self-damage per plant). */
  isPlantCooldownFree(owner: 'player' | 'npc'): boolean {
    return this.api.hasPerk(owner, 'mycology');
  }

  /** Mirror the opponent's cast on their rig, so their character acts out what it just did. */
  handleNpcCastId(id: string | null): void {
    if (!id) return;
    const { npc, player } = this.api;
    // Lotus orbs the opponent has eaten fan out of their click too. Their base three petals are
    // already in the air from the cast itself; this adds the extras around them.
    if (id === 'petal-shotgun' && this.api.isNpcLife() && npc?.active) {
      const bonus = this.extraPetals('npc');
      const aim = Math.atan2(player.y - npc.y, player.x - npc.x);
      if (bonus > 0) this.fireExtraPetals('npc', npc.x, npc.y, aim, bonus, 15, 15, this.petalDamage('npc'), 'proj-life');
      this.fireBloomRing('npc', aim, 'proj-life');
    }
    if (!this.npcAvatar) return;
    const gesture = GESTURES[id];
    if (!gesture) return;
    this.npcAvatar.play(
      gesture,
      Math.atan2(player.y - npc.y, player.x - npc.x),
      id === 'thorn-drag' ? 1000 : undefined,
    );
  }

  // ── Input ───────────────────────────────────────────────────────────────────

  handleInput(pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.api.isPlayerLife()) return;
    this.lastPointerX = pointer.worldX;
    this.lastPointerY = pointer.worldY;
    this.lastMouseX = mouseX;
    this.lastMouseY = mouseY;

    // Reap (mastery) — bound over one of E/R/F/Q; the displaced base ability is
    // suppressed in ArenaScene, so this kit owns the keypress for that slot.
    if (this.api.masteryActive) {
      const slot = this.reapSlot();
      if (slot) {
        const key = slot === 'e' ? this.api.eKey
          : slot === 'r' ? this.api.rKey
          : slot === 'q' ? this.api.qKey
          : this.api.fKey;
        if (Phaser.Input.Keyboard.JustDown(key)) {
          this.tryCastReap(this.api.scene.time.now, mouseX, mouseY);
        }
      }
    }
  }

  /**
   * Click — Petal Shotgun, or the wider five-petal Sakura burst once the click slot is
   * upgraded. Both branches live here so ArenaScene never has to know which one is live, and
   * so do Lotus orbs' extra petals.
   */
  doPetalShotgun(mouseX: number, mouseY: number): void {
    const player = this.api.player;
    const aim = Math.atan2(mouseY - player.y, mouseX - player.x);
    const upgraded = this.api.hasUpgrade('click');

    if (!upgraded) {
      if (!player.castAbility('petal-shotgun', this.api.buildPlayerContext(mouseX, mouseY))) return;
      this.playerAvatar?.play('punch', aim);
    } else {
      if (player.getCooldownRatio('petal-shotgun') < 1) return;
      player.triggerCooldown('petal-shotgun');
      const speed = 480;
      const spawnDist = 32;
      for (const deg of SAKURA_ANGLES) {
        const angle = aim + deg * (Math.PI / 180);
        const sx = player.x + Math.cos(angle) * spawnDist;
        const sy = player.y + Math.sin(angle) * spawnDist;
        const proj = new Projectile(this.api.scene, sx, sy, 'proj-sakura', this.petalDamage('player'), true);
        proj.setTint(this.pcol(LIFE.blossom));
        (proj as any).isSakura = true;
        this.api.projectiles.add(proj);
        proj.launch(Math.cos(angle) * speed, Math.sin(angle) * speed);
        this.pfx.petalMuzzle(sx, sy, angle, 0.75, 6, LIFE.rose);
      }
      // A fuller cone deserves a fuller throw: blossom litter thrown wide behind the petals.
      this.pfx.petalShards(player.x, player.y, 5, 120, 400, 5, LIFE.rose);
      this.playerAvatar?.play('sweep', aim, 300);
    }

    // Lotus orbs' extra petals fan out past the edges of whichever cone just fired.
    const bonus = this.extraPetals('player');
    if (bonus > 0) {
      this.fireExtraPetals(
        'player', player.x, player.y, aim, bonus,
        upgraded ? 24 : 15, upgraded ? 12 : 15,
        upgraded ? (this.api.hasFocus('player', 'life-grove') ? 3 : 5) : this.petalDamage('player'),
        upgraded ? 'proj-sakura' : 'proj-life',
      );
    }
    this.fireBloomRing('player', aim, upgraded ? 'proj-sakura' : 'proj-life');
    this.onPetalShotgunFired();
  }

  private extraPetals(owner: 'player' | 'npc'): number {
    return this.lotusStackCount(owner) + (this.api.hasFocus(owner, 'life-bloom') ? BLOOM_EXTRA_PETALS : 0);
  }

  private petalDamage(owner: 'player' | 'npc'): number {
    return this.api.hasFocus(owner, 'life-grove') ? 4 : 8;
  }

  /** Bloom focus: with enough petals landed, the shot goes off in every direction at once. */
  private fireBloomRing(owner: 'player' | 'npc', aim: number, texture: string): void {
    if (this.petalsLanded[owner] < BLOOM_RING_EVERY) return;
    this.petalsLanded[owner] = 0;
    const from = this.casterFor(owner);
    const f = this.fxFor(owner);
    for (let i = 0; i < BLOOM_RING_PETALS; i++) {
      const a = aim + ((i + 0.5) / BLOOM_RING_PETALS) * Math.PI * 2;
      const proj = new Projectile(this.api.scene, from.x + Math.cos(a) * 32, from.y + Math.sin(a) * 32,
        texture, 8, owner === 'player');
      proj.setTint(this.colFor(owner)(LIFE.blossom));
      (proj as any).isRingPetal = true;
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(a) * 480, Math.sin(a) * 480);
    }
    f.bloomBurst(from.x, from.y, 74, 16, 6);
    f.ring(from.x, from.y, 12, 90, LIFE.rose, 420, 5, 6);
  }

  /** Bloom focus: a petal of that side's landed. Ring petals heal but do not load the next ring. */
  onPetalLanded(owner: 'player' | 'npc', proj: Projectile): void {
    if ((proj as any).isPlantShot || !this.api.hasFocus(owner, 'life-bloom')) return;
    const f = this.casterFor(owner);
    if (!(owner === 'npc' && this.api.isOnline)) f.heal(BLOOM_PETAL_HEAL);
    if ((proj as any).isRingPetal) return;
    this.petalsLanded[owner]++;
    if (this.petalsLanded[owner] === BLOOM_RING_EVERY) this.fxFor(owner).ring(f.x, f.y, 34, 12, LIFE.rose, 340, 4, 7);
  }

  /**
   * Extra petals past the edges of a cone: alternating right and left, one step further out
   * each pair. `edgeDeg` is the cone's outermost angle, `stepDeg` its spacing.
   */
  private fireExtraPetals(
    owner: 'player' | 'npc', x: number, y: number, aim: number, count: number,
    edgeDeg: number, stepDeg: number, damage: number, texture: string,
  ): void {
    const fromPlayer = owner === 'player';
    const f = this.fxFor(owner);
    for (let k = 0; k < count; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const ring = Math.floor(k / 2) + 1;
      const angle = aim + side * (edgeDeg + ring * stepDeg) * (Math.PI / 180);
      const sx = x + Math.cos(angle) * 32;
      const sy = y + Math.sin(angle) * 32;
      const proj = new Projectile(this.api.scene, sx, sy, texture, damage, fromPlayer);
      // Lotus-gold edging, so the extra petals read as the orbs' gift.
      proj.setTint(this.colFor(owner)(LIFE.lotus));
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(angle) * 480, Math.sin(angle) * 480);
      f.petalMuzzle(sx, sy, angle, 0.6, 6, LIFE.lotus);
    }
  }

  // ── Per-frame update ────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    this.worldT += delta / 1000;

    if (this.thriveUntil > 0 && time >= this.thriveUntil) {
      this.thriveUntil = 0;
      this.endThrive('player');
    }
    if (this.npcThriveUntil > 0 && time >= this.npcThriveUntil) {
      this.npcThriveUntil = 0;
      this.endThrive('npc');
    }
    if (this.thriveAura) {
      const player = this.api.player;
      this.thriveAura.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);
    }
    if (this.npcThriveAura) {
      const npc = this.api.npc;
      if (npc?.active) this.npcThriveAura.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    }

    this.updateAvatars(delta);
    this.updateProjectileTrails(delta);
    this.paintBar();
    if (!this.shotGfx || !this.shotGfx.active) this.shotGfx = this.api.scene.add.graphics().setDepth(6);
    this.shotGfx.clear();
    this.pruneLotusStacks(time);
    this.updateSwings(delta);
    this.updatePlantList(this.playerPlants, 'player', time, delta);
    this.updatePlantList(this.npcPlants, 'npc', time, delta);
    this.updateStrapped(time, delta);
    this.updateBolts(delta);
    this.updateBombs(time, delta);
    this.updatePuddles(time, delta);
    this.tickAfflictions(time, delta);
  }

  private casterFor(owner: 'player' | 'npc'): Fighter {
    return owner === 'player' ? this.api.player : this.api.npc;
  }

  private avatarFor(owner: 'player' | 'npc'): BaseAvatar | null {
    return owner === 'player' ? this.playerAvatar : this.npcAvatar;
  }

  /**
   * That side's rig: the skin's if one is equipped, life's sprouting figure otherwise. Built
   * lazily in `updateAvatars` and torn down in `reset`, so changing skin between matches swaps
   * the character.
   */
  private makeAvatar(owner: 'player' | 'npc'): BaseAvatar {
    const { scene } = this.api;
    const col = owner === 'player' ? this.pcol : this.ncol;
    return makeSkinAvatar(this.api.skinId(owner), scene) ?? new LifeAvatar(scene, col);
  }

  private updateAvatars(delta: number): void {
    const { player, npc, scene } = this.api;

    if (this.api.isPlayerLife() && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
      const aimX = this.lastMouseX || player.x + 1;
      const aimY = this.lastMouseY || player.y;
      const aim = Math.atan2(aimY - player.y, aimX - player.x);
      this.playerAvatar.setFacing(aim);
      // Thrive! visibly swells the rig, so the ultimate is readable from the character alone.
      this.playerAvatar.setIntensity(scene.time.now < this.thriveUntil ? 1.35 : 1);
      this.playerAvatar.setMastered(this.api.masteryActive);
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (this.api.isNpcLife() && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
      this.npcAvatar.setFacing(Math.atan2(player.y - npc.y, player.x - npc.x));
      this.npcAvatar.setIntensity(scene.time.now < this.npcThriveUntil ? 1.35 : 1);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
  }

  /** Petals in flight shed leaf litter out of their own wake. */
  private updateProjectileTrails(delta: number): void {
    this.projTrailAccum += delta;
    if (this.projTrailAccum < 45) return;
    this.projTrailAccum = 0;
    for (const child of this.api.projectiles.getChildren()) {
      const proj = child as Projectile;
      if (!proj.active) continue;
      const key = proj.texture?.key;
      if (key !== 'proj-life' && key !== 'proj-sakura') continue;
      const fx = proj.isFromPlayer ? this.pfx : this.nfx;
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      // Trail streams out of the back of the shot rather than puffing symmetrically.
      const back = body ? Math.atan2(-body.velocity.y, -body.velocity.x) : 0;
      fx.pollen(proj.x, proj.y, 2, {
        angle: back, spread: 0.45, speed: 34, size: 2.2, life: 300, rise: 6, depth: 4,
        color: key === 'proj-sakura' ? LIFE.rose : LIFE.leaf,
      });
    }
  }

  private hostilesFor(owner: 'player' | 'npc'): Fighter[] {
    return owner === 'player' ? this.api.enemies : this.api.player.bodies();
  }

  private updatePlantList(list: Plant[], owner: 'player' | 'npc', time: number, delta: number): void {
    const friendly = this.casterFor(owner);
    const hostiles = this.hostilesFor(owner).filter((e) => e.active && e.hp > 0);
    const activeProj = this.api.projectiles.getChildren() as Projectile[];
    const f = this.fxFor(owner);

    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      const shielded = time < p.shieldUntil;
      p.age += delta / 1000;

      // Vine Swing's wall stops shots and bodies before they reach anything inside it.
      if (shielded) this.holdVineWall(p, owner, hostiles, activeProj, time);

      // Hostile projectiles chip away at plants (healing shots pass through).
      for (const go of activeProj) {
        const proj = go as Projectile;
        if (!proj.active || proj.isHeal) continue;
        const hostileProj = owner === 'player' ? !proj.isFromPlayer : proj.isFromPlayer;
        if (!hostileProj) continue;
        if (Phaser.Math.Distance.Between(proj.x, proj.y, p.x, p.y) <= 30) {
          p.hitbox.takeDamage(proj.damage);
          f.petalShards(proj.x, proj.y, 4, 140, 340, 6);
          (proj.body as Phaser.Physics.Arcade.Body).stop();
          proj.setActive(false).setVisible(false);
        }
      }

      // The vine wall comes down with a full heal (and, with Thorn Guard, a burst of thorns).
      if (p.shieldUntil > 0 && time >= p.shieldUntil) {
        p.shieldUntil = 0;
        if (p.shieldThorny) this.burstThornWall(p, owner);
        p.shieldThorny = false;
        const healed = p.hitbox.maxHp - p.hitbox.hp;
        p.hitbox.hp = p.hitbox.maxHp;
        if (healed > 0) f.healBloom(p.x, p.y, 30, 5);
      }

      // A Flaming Sprout burns its own HP down — fertilizer and water buy it time.
      if (!shielded) this.burnDown(p, delta);

      // Death.
      if (p.hitbox.hp <= 0) {
        if (p.combo === 'flaming-sprout+lotus' && !p.reborn) {
          // Phoenix: the first death is a rebirth.
          p.reborn = true;
          p.hitbox.hp = p.hitbox.maxHp;
          f.flash(p.x, p.y - 10, 34, 5);
          f.ring(p.x, p.y, 8, 60, LIFE.flame, 460, 5, 5);
          f.petalShards(p.x, p.y, 10, 160, 460, 5, LIFE.ember);
          f.healBloom(p.x, p.y, 34, 5, LIFE.lotus);
        } else {
          this.onPlantLost(p, owner);
          if (this.hasHalf(p, 'flaming-sprout')) {
            f.flash(p.x, p.y - 10, 26, 5);
            f.petalShards(p.x, p.y, 8, 120, 420, 5, LIFE.flame);
            f.spores(p.x, p.y - 8, 3, 18, 5, LIFE.soil);
          }
          f.wilt(p.x, p.y, 22);
          this.destroyPlant(p);
          list.splice(i, 1);
          this.rescaleAll(list);
          continue;
        }
      }

      // Revitalize: a living plant knits itself back together and walks.
      if (p.living) {
        p.regenAccum += delta;
        while (p.regenAccum >= 1000) {
          p.regenAccum -= 1000;
          if (p.hitbox.hp < p.hitbox.maxHp) {
            p.hitbox.hp = Math.min(p.hitbox.maxHp, p.hitbox.hp + LIVING_REGEN_PER_SEC);
            f.healBloom(p.x, p.y, 18, 4);
          }
        }
        this.walkPlant(p, owner, friendly, hostiles, list, delta);
      }

      // Whichever hostile is closest is what the plant looks at.
      const watched = this.nearestHostile(p.x, p.y, hostiles, 700);
      if (watched) p.aim = Math.atan2(watched.y - p.y, watched.x - p.x);

      this.paintPlant(p, owner, time);

      // Thorn Thrash (mastery passive): your own click petals striking a plant
      // make it spray thorns; each plant can thrash once every 3 seconds.
      if (owner === 'player' && this.api.masteryActive && time >= p.thrashAt) {
        for (const go of activeProj) {
          if (!go.active || !go.isFromPlayer || !(go as any).isPetal) continue;
          if (Phaser.Math.Distance.Between(go.x, go.y, p.x, p.y) <= 34) {
            p.thrashAt = time + THORN_THRASH_CD_MS;
            this.doThornThrash(p);
            break;
          }
        }
      }

      for (const half of p.halves) this.tickPlantBehaviour(p, half, owner, friendly, hostiles, time, delta);
    }
  }

  /**
   * The sprout's burn: its share of the plant's HP drains over 5s — a bare sprout lasts five
   * seconds, a merged one loses only the sprout's part of its pool per second. Kettle halves it.
   */
  private burnDown(p: Plant, delta: number): void {
    if (!this.hasHalf(p, 'flaming-sprout')) return;
    const share = SEED_BY_ID.get('flaming-sprout')!.baseHp / p.baseHp;
    let rate = (p.hitbox.maxHp * share) / SPROUT_LIFESPAN_MS;
    if (p.combo === 'flaming-sprout+pitcher') rate *= 0.5;
    p.hitbox.hp = Math.max(0, p.hitbox.hp - rate * delta);
  }

  /**
   * One step of a living plant's walk. The attacking seeds stalk whatever is nearest; Lotus and
   * Pitcher, which work on their owner, follow the owner around instead, stopping just outside
   * contact range so they trail rather than shove.
   */
  private walkPlant(
    p: Plant,
    owner: 'player' | 'npc',
    friendly: Fighter,
    hostiles: Fighter[],
    list: Plant[],
    delta: number,
  ): void {
    const followsOwner = LIVING_FOLLOWERS.includes(p.type);
    const target = followsOwner ? friendly : this.nearestHostile(p.x, p.y, hostiles, 900);
    if (!target || !target.active) return;

    const stopAt = followsOwner ? LIVING_FOLLOW_DIST : LIVING_ENGAGE_DIST;
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= stopAt) return;

    const step = Math.min(LIVING_WALK_SPEED * (delta / 1000), d - stopAt);
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
    // The gait runs off distance covered, so a plant that stops walking stops stepping.
    p.legPhase += step / 5;
    if (owner === 'player') this.rescaleAll(list);
  }

  private nearestHostile(x: number, y: number, hostiles: Fighter[], maxDist: number): Fighter | null {
    let best: Fighter | null = null;
    let bestD = maxDist;
    for (const h of hostiles) {
      const d = Phaser.Math.Distance.Between(x, y, h.x, h.y);
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  /** Cursor-over first, else nearest to the cursor — shared by Vine Swing and Reap. */
  private pickPlant(list: Plant[], x: number, y: number): Plant | null {
    for (const p of list) {
      if (Phaser.Math.Distance.Between(x, y, p.x, p.y) <= 34) return p;
    }
    let best = Infinity;
    let target: Plant | null = null;
    for (const p of list) {
      const d = Phaser.Math.Distance.Between(x, y, p.x, p.y);
      if (d < best) { best = d; target = p; }
    }
    return target;
  }

  private scheduleSlowClear(f: Fighter, ms: number): void {
    this.api.scene.time.delayedCall(ms, () => {
      if (f.active) f.walkSpeedMult = 1;
    });
  }

  /**
   * Repaint one plant from scratch: the plant itself, its vine wall and its HP bar. Drawing
   * rather than tweening means a fertilised plant can visibly stand taller and a dying one can
   * visibly droop, on the same frame the number changes. `strap` paints a reaped plant riding
   * on its owner's back: smaller, and its twig counting down the strap instead of HP.
   */
  private paintPlant(p: Plant, owner: 'player' | 'npc', time: number, strap?: { ratio: number }): void {
    p.hitbox.setPosition(p.x, p.y);
    const ratio = strap ? 1 : Phaser.Math.Clamp(p.hitbox.hp / p.hitbox.maxHp, 0, 1);
    const tint = this.colFor(owner);
    const scale = strap ? STRAP_SCALE : 1;

    p.art.clear();
    // Revitalize: the legs go down first, so the plant's own art sits on top of the hips.
    if (p.living && !strap) {
      LifeFx.drawRootLegs(p.art, tint, p.x, p.y, p.legPhase, {
        alpha: 0.95,
        facing: p.aim,
      });
    }
    const opts = (half: PlantHalf, sc: number): PlantArtOpts => ({
      hp: ratio,
      fert: this.isFertilized(p),
      aim: p.aim,
      mushroom: this.api.hasPerk(owner, 'mycology'),
      charge: this.plantCharge(p, half, time),
      spin: p.spin,
      wet: this.isWatered(p),
      scale: sc,
    });
    const first = p.halves[0];
    const second = p.halves[1];
    if (second) {
      this.paintHybrid(p, tint, first, second, scale, (h, sc) => opts(h, sc));
    } else if (p.twin) {
      // Twin: the seed doubled — a second, younger copy grown out of the same mound.
      LifeFx.drawPlant(p.art, tint, first.type, p.x + 10 * scale, p.y + 2 * scale, p.age + 1.3, opts(first, 0.78 * scale));
      LifeFx.drawPlant(p.art, tint, first.type, p.x - 7 * scale, p.y, p.age, opts(first, 1.02 * scale));
      this.paintTwinTell(p, tint, scale);
    } else {
      LifeFx.drawPlant(p.art, tint, first.type, p.x, p.y, p.age, opts(first, scale));
    }

    if (time < p.shieldUntil && this.shotGfx) this.paintVineWall(this.shotGfx, p, tint, time);
    this.paintPlantHud(p, strap ? strap.ratio : ratio, tint, scale);
  }

  /**
   * A Cross-Pollinated plant: both seeds from one mound with a braided stem, a two-colour halo
   * and a hybrid bloom on top (see `LifeFx.drawHybrid`).
   */
  private paintHybrid(
    p: Plant, tint: LifeColorFn, a: PlantHalf, b: PlantHalf, scale: number,
    opts: (h: PlantHalf, sc: number) => PlantArtOpts,
  ): void {
    LifeFx.drawHybrid(p.art, tint, a.type, b.type, p.x, p.y, p.age, opts(a, 0.9 * scale), opts(b, 0.76 * scale), scale);
  }

  /** Twin tell: a ring of the seed's colour pulsing between the two copies' crowns. */
  private paintTwinTell(p: Plant, tint: LifeColorFn, scale: number): void {
    const g = p.art;
    const col = tint(SEED_BY_ID.get(p.type)!.color);
    const r = (6 + Math.sin(p.age * 3) * 1.5) * scale;
    g.lineStyle(1.6 * scale, col, 0.8);
    g.strokeCircle(p.x + 1 * scale, p.y - 24 * scale, r);
    g.fillStyle(tint(LIFE.glow), 0.9);
    g.fillCircle(p.x + 1 * scale, p.y - 24 * scale, 1.6 * scale);
  }

  /** Vine Swing's wall, fading and flickering in its last half-second (see `LifeFx.drawVineWall`). */
  private paintVineWall(g: Phaser.GameObjects.Graphics, p: Plant, tint: LifeColorFn, time: number): void {
    const left = p.shieldUntil - time;
    const fade = left < 500 ? 0.45 + 0.55 * Math.abs(Math.sin(left / 50)) : 1;
    LifeFx.drawVineWall(g, tint, p.x, p.y, VINE_RADIUS, p.age * 0.9, p.shieldThorny, fade);
  }

  /** The 0–1 `charge` each seed's art animates on — see `PlantArtOpts.charge`. */
  private plantCharge(p: Plant, half: PlantHalf, _time: number): number {
    switch (half.type) {
      case 'sunflower':
        return p.link ? Math.min(1, p.link.elapsed / SUN_LINK_MS) : 0;
      case 'nightcap': return Math.min(1, half.accum / NIGHTCAP_INTERVAL_MS);
      case 'mushroom': return Math.min(1, half.accum / SHROOM_INTERVAL_MS);
      case 'frost-lily': return Math.min(1, half.accum / FROST_INTERVAL_MS);
      case 'flaming-sprout': return Phaser.Math.Clamp(p.hitbox.hp / p.hitbox.maxHp, 0, 1);
      case 'lotus': return p.orbReady ? 1 : Math.min(0.99, half.accum / LOTUS_RIPEN_MS);
      case 'pitcher': return p.sprayFlash;
      default: return 0;
    }
  }

  /**
   * A plant's over-head readout: a living twig whose sap-filled length is its HP — green and
   * leafy when healthy, yellowing then browning as it wilts — and one little five-petal
   * blossom per permanent fertilizer stack above it.
   */
  private paintPlantHud(p: Plant, ratio: number, tint: LifeColorFn, scale = 1): void {
    const g = p.hud;
    g.clear();
    const w = 40 * scale, h = 5;
    const x = p.x - w / 2, y = p.y - (p.combo ? 42 : 34) * scale - h / 2;
    // Bark casing.
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(x - 1, y, w + 2, h + 2, 3);
    g.fillStyle(tint(LIFE.soil), 0.92);
    g.fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, 3.5);
    // Sap fill, its colour following the plant's health.
    const fill = ratio > 0.5 ? LIFE.leaf : ratio > 0.25 ? LIFE.pollen : LIFE.rot;
    if (ratio > 0.01) {
      g.fillStyle(tint(fill), 1);
      g.fillRoundedRect(x, y, Math.max(2, w * ratio), h, 2);
      g.fillStyle(tint(LIFE.glow), 0.45);
      g.fillRect(x + 1, y + 0.8, Math.max(0, w * ratio - 2), 1.2);
    }
    // Leaf nodes along the twig — the ones past the HP mark have dropped off.
    for (let i = 1; i < 4; i++) {
      const nx = x + (w * i) / 4;
      const alive = ratio * 4 > i;
      const side = i % 2 === 0 ? -1 : 1;
      if (alive) {
        g.fillStyle(tint(LIFE.leaf), 0.95);
        g.fillEllipse(nx + 1.5, y + (side < 0 ? -2 : h + 2), 5, 2.6);
      }
      g.fillStyle(tint(LIFE.bark), 0.9);
      g.fillRect(nx - 0.5, y, 1, h);
    }
    g.lineStyle(1, tint(LIFE.bark), 0.95);
    g.strokeRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, 3.5);

    // Fertilizer blossoms.
    const n = p.permStacks;
    if (n > 0) {
      const step = Math.min(9, 44 / n);
      const bx0 = p.x - ((n - 1) * step) / 2;
      const by = y - 10;
      for (let i = 0; i < n; i++) {
        const bx = bx0 + i * step;
        const spin = p.age * 0.6 + i;
        g.fillStyle(tint(LIFE.blossom), 0.95);
        for (let k = 0; k < 5; k++) {
          const a = spin + (k / 5) * Math.PI * 2;
          g.fillCircle(bx + Math.cos(a) * 2.3, by + Math.sin(a) * 2.3, 1.7);
        }
        g.fillStyle(tint(LIFE.pollen), 1);
        g.fillCircle(bx, by, 1.3);
      }
    }
  }

  // ── Per-type behaviour ──────────────────────────────────────────────────────

  private tickPlantBehaviour(
    p: Plant,
    half: PlantHalf,
    owner: 'player' | 'npc',
    friendly: Fighter,
    hostiles: Fighter[],
    time: number,
    delta: number,
  ): void {
    const rate = this.boost(p);
    const f = this.fxFor(owner);
    const combo = p.combo;

    switch (half.type) {
      // ── Sunflower: a 3s solar link that heats from gold to red, then a long recharge ──
      case 'sunflower': {
        const headX = p.x, headY = p.y - 18;
        if (p.link) {
          const link = p.link;
          const v = link.target;
          if (!v.active || v.hp <= 0
            || Phaser.Math.Distance.Between(p.x, p.y, v.x, v.y) > SUN_BREAK_RANGE) {
            this.endSunLink(p, half);
            break;
          }
          p.aim = Math.atan2(v.y - headY, v.x - headX);
          if (this.tickSolar(link, headX, headY, delta, owner, p)) this.endSunLink(p, half);
        } else {
          half.accum += delta * rate;
          if (half.accum >= SUN_RECHARGE_MS) {
            const victim = this.nearestHostile(p.x, p.y, hostiles, SUN_RANGE);
            if (!victim) { half.accum = SUN_RECHARGE_MS; break; }
            this.startSunLink(p, half, victim);
          }
        }
        break;
      }

      // ── Nightcap: lobs a spore bomb at whoever is in range ──────────────────
      case 'nightcap': {
        half.accum += delta * rate;
        if (half.accum < NIGHTCAP_INTERVAL_MS) break;
        const victim = this.nearestHostile(p.x, p.y, hostiles, NIGHTCAP_RANGE);
        if (!victim) { half.accum = NIGHTCAP_INTERVAL_MS; break; }
        half.accum = 0;
        // Lead the target by half the flight, so a walking target has to actually dodge.
        const vb = victim.body as Phaser.Physics.Arcade.Body | null;
        const lead = NIGHTCAP_FLIGHT_MS / 1000 * 0.5;
        const napalm = combo === 'nightcap+flaming-sprout' ? 1.5 : 1;
        this.bombs.push({
          owner, x0: p.x, y0: p.y,
          x1: victim.x + (vb ? vb.velocity.x * lead : 0),
          y1: victim.y + (vb ? vb.velocity.y * lead : 0),
          elapsed: 0, damage: NIGHTCAP_IMPACT_DMG * this.power(p) * napalm, from: p,
        });
        f.spores(p.x, p.y - 22, 2, 18, 5, LIFE.night);
        f.ring(p.x, p.y - 18, 4, 22, LIFE.night, 260, 2, 5);
        break;
      }

      // ── Helicopter: a rotor of blades cutting everything inside its reach ───
      case 'helicopter': {
        const buzz = combo === 'helicopter+flaming-sprout';
        p.spin += (delta / 1000) * HELI_SPIN * rate * (buzz ? 1.6 : 1);
        p.accum2 += delta;
        const reach = (HELI_RADIUS * (this.isFertilized(p) ? 1.12 : 1) + 12)
          * (combo === 'sunflower+helicopter' ? 1.4 : 1);
        const tickMs = buzz ? HELI_TICK_MS / 2 : HELI_TICK_MS;
        const afflict: Afflict = combo === 'nightcap+helicopter' ? { poison: 1 }
          : combo === 'helicopter+frost-lily' ? { chill: true, frail: true }
          : buzz ? { burn: true } : {};
        while (p.accum2 >= tickMs) {
          p.accum2 -= tickMs;
          const dmg = Math.max(1, Math.round(HELI_TICK_DMG * this.power(p)));
          for (const h of hostiles) {
            if (Phaser.Math.Distance.Between(p.x, p.y - 6, h.x, h.y) > reach) continue;
            h.takeDamage(dmg, { source: p, sourceX: p.x, sourceY: p.y });
            if (owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
            this.afflict(h, afflict);
            if (combo === 'helicopter+lotus' && friendly.active && friendly.hp > 0) friendly.heal(1);
            // Sun Rotor: anything the blades cut is linked straight away if the head is free.
            if (combo === 'sunflower+helicopter' && !p.link) {
              const sun = p.halves.find((x) => x.type === 'sunflower');
              if (sun) this.startSunLink(p, sun, h);
            }
            f.petalShards(h.x, h.y, 2, 150, 260, 6, buzz ? LIFE.ember : LIFE.heli);
            if (Math.random() < 0.3) this.api.spawnHitFlash(h.x, h.y, this.colFor(owner)(LIFE.heli));
          }
        }
        break;
      }

      // ── Mushroom Colony: eight spores in a ring, while anything is near ─────
      case 'mushroom': {
        const near = this.nearestHostile(p.x, p.y, hostiles, SHROOM_WAKE_RANGE);
        // Spore Sun: twice the cadence while the sunflower half has someone linked.
        const sunFast = combo === 'sunflower+mushroom' && p.link ? 2 : 1;
        // Asleep with nobody about: it loads most of the way and waits there.
        half.accum = near
          ? half.accum + delta * rate * sunFast
          : Math.min(half.accum + delta * rate, SHROOM_INTERVAL_MS * 0.8);
        if (half.accum < SHROOM_INTERVAL_MS) break;
        half.accum = 0;
        this.fireVolley(p, owner, p.x, p.y - 4);
        break;
      }

      // ── Frost Lily: a piercing ice shard that chills and makes brittle ──────
      case 'frost-lily': {
        half.accum += delta * rate;
        if (half.accum < FROST_INTERVAL_MS) break;
        const victim = this.nearestHostile(p.x, p.y, hostiles, FROST_RANGE);
        if (!victim) { half.accum = FROST_INTERVAL_MS; break; }
        half.accum = 0;
        const hx = p.x, hy = p.y - 14;
        this.fireFrostShard(p, owner, hx, hy, Math.atan2(victim.y - hy, victim.x - hx));
        break;
      }

      // ── Flaming Sprout: rapid fire while it burns down ─────────────────────
      case 'flaming-sprout': {
        half.accum += delta * rate;
        if (half.accum < SPROUT_INTERVAL_MS) break;
        const victim = this.nearestHostile(p.x, p.y, hostiles, SPROUT_RANGE);
        if (!victim) { half.accum = SPROUT_INTERVAL_MS; break; }
        half.accum -= SPROUT_INTERVAL_MS;
        const hx = p.x, hy = p.y - 10;
        const a = Math.atan2(victim.y - hy, victim.x - hx) + (Math.random() - 0.5) * 0.12;
        // Kettle: the fire comes out as steam that goes straight through.
        const steam = combo === 'flaming-sprout+pitcher';
        this.bolts.push({
          kind: 'flame', owner, x: hx + Math.cos(a) * 10, y: hy + Math.sin(a) * 10,
          vx: Math.cos(a) * SPROUT_SPEED, vy: Math.sin(a) * SPROUT_SPEED,
          damage: Math.max(1, Math.round(SPROUT_DMG * this.power(p))),
          range: SPROUT_RANGE + 60, hit: new Set(), pierce: steam, from: p,
          afflict: { burn: true },
          doubleVsFrail: combo === 'frost-lily+flaming-sprout',
          color: steam ? LIFE.ice : undefined,
        });
        f.petalMuzzle(hx, hy, a, 0.45, 6, steam ? LIFE.ice : LIFE.flame);
        break;
      }

      // ── Lotus: ripens an orb its owner can walk over for a heal and a petal ─
      case 'lotus': {
        if (!p.orbReady) {
          half.accum += delta * rate;
          if (half.accum >= LOTUS_RIPEN_MS) {
            half.accum = 0;
            p.orbReady = true;
            f.ring(p.x, p.y - 14, 4, 30, LIFE.pollen, 380, 3, 5);
            f.pollen(p.x, p.y - 14, 8, { speed: 50, size: 2.4, life: 600, rise: 18, depth: 5, color: LIFE.pollen });
          }
          break;
        }
        if (!friendly.active || friendly.hp <= 0) break;
        if (Phaser.Math.Distance.Between(p.x, p.y - 8, friendly.x, friendly.y) > LOTUS_PICKUP_RADIUS + 14) break;
        p.orbReady = false;
        half.accum = 0;
        friendly.heal(LOTUS_HEAL * (combo === 'lotus+pitcher' ? 3 : 1));
        const stacks = this.lotusStacks[owner];
        stacks.push(time + LOTUS_STACK_MS);
        if (stacks.length > LOTUS_MAX_STACKS) stacks.shift();
        f.vineLash(p.x, p.y - 14, friendly.x, friendly.y, LIFE.pollen, 6);
        f.healBloom(friendly.x, friendly.y, 26, 6, LIFE.pollen);
        f.flash(p.x, p.y - 14, 20, 6);
        // Frozen Bloom: the orb going pops a ring of ice shards out of the lotus.
        if (combo === 'frost-lily+lotus') {
          for (let k = 0; k < 6; k++) this.fireFrostShard(p, owner, p.x, p.y - 14, (k / 6) * Math.PI * 2 + p.age);
        }
        break;
      }

      // ── Pitcher: a sprinkler watering every plant around it ────────────────
      case 'pitcher': {
        p.sprayFlash = Math.max(0, p.sprayFlash - delta / 600);
        const radius = PITCHER_RADIUS * (this.isFertilized(p) ? 1.15 : 1)
          * (combo === 'helicopter+pitcher' ? 1.6 : 1);
        // Every 12s it also fertilizes the plants in its spray.
        p.fertAccum += delta * rate;
        if (p.fertAccum >= PITCHER_FERT_MS) {
          p.fertAccum = 0;
          this.pitcherFertilize(p, owner, radius);
        }
        const interval = combo === 'sunflower+pitcher' && p.link ? 500
          : combo === 'helicopter+pitcher' ? 1000 : PITCHER_INTERVAL_MS;
        half.accum += delta * rate;
        if (half.accum < interval) break;
        half.accum = 0;
        p.sprayFlash = 1;
        this.waterAround(p.x, p.y, radius, owner, p, time);
        this.sprayCombo(p, owner, radius, friendly, hostiles);
        break;
      }
    }
  }

  /** Pitcher: fertilize every other plant of its owner inside the spray. */
  private pitcherFertilize(p: Plant, owner: 'player' | 'npc', radius: number): void {
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const f = this.fxFor(owner);
    f.ring(p.x, p.y, 10, radius, LIFE.pollen, 560, 4, 3);
    f.pollen(p.x, p.y - 10, 12, { speed: radius, size: 3, life: 700, rise: 20, depth: 4, color: LIFE.pollen });
    for (const q of list) {
      if (q === p) continue;
      if (Phaser.Math.Distance.Between(p.x, p.y, q.x, q.y) > radius) continue;
      this.fertilizePlant(q, false);
    }
    this.rescaleAll(list);
  }

  /** What a merged Pitcher's spray carries besides water. */
  private sprayCombo(p: Plant, owner: 'player' | 'npc', radius: number, friendly: Fighter, hostiles: Fighter[]): void {
    const combo = p.combo;
    if (!combo) return;
    const f = this.fxFor(owner);
    const afflict: Afflict | null = combo === 'nightcap+pitcher' ? { poison: 3 }
      : combo === 'frost-lily+pitcher' ? { chill: true, frail: true } : null;
    if (afflict) {
      for (const h of hostiles) {
        if (Phaser.Math.Distance.Between(p.x, p.y, h.x, h.y) > radius) continue;
        this.afflict(h, afflict);
        f.pollen(h.x, h.y - 10, 5, { speed: 40, size: 2.2, life: 420, rise: -14, depth: 6,
          color: afflict.poison ? LIFE.night : LIFE.frost });
      }
    }
    if (combo === 'mushroom+pitcher') this.fireVolley(p, owner, p.x, p.y - 4);
    if (combo === 'lotus+pitcher' && friendly.active && friendly.hp > 0
      && Phaser.Math.Distance.Between(p.x, p.y, friendly.x, friendly.y) <= radius) {
      friendly.heal(4);
      f.healBloom(friendly.x, friendly.y, 20, 6, LIFE.water);
    }
  }

  /**
   * A Mushroom Colony volley out of (x,y): eight spores in a ring as ordinary projectiles —
   * or, merged, as kit-flown spores carrying the combo (Hailstorm, Firecrackers, Spore Bloom),
   * or sixteen spiralling off a Helicopter's blade tips (Spore Blender).
   */
  private fireVolley(p: Plant, owner: 'player' | 'npc', x: number, y: number): void {
    const f = this.fxFor(owner);
    const combo = p.combo;
    const dmg = Math.max(1, Math.round(SHROOM_DMG * this.power(p)));
    const blender = combo === 'helicopter+mushroom';
    const count = blender ? SHROOM_COUNT * 2 : SHROOM_COUNT;
    const turn = blender ? p.spin : p.age * 0.9;
    const riders = combo === 'mushroom+frost-lily' ? { pierce: true, afflict: { chill: true } as Afflict, color: LIFE.ice }
      : combo === 'mushroom+flaming-sprout' ? { pierce: false, afflict: { burn: true } as Afflict, blast: 36, color: LIFE.flame }
      : combo === 'mushroom+lotus' ? { pierce: false, afflict: {} as Afflict, heal: 2, color: LIFE.lotus }
      : null;
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2;
      const out = blender ? HELI_RADIUS * 0.8 : 18;
      const sx = x + Math.cos(a) * out, sy = y + Math.sin(a) * out;
      if (riders) {
        this.bolts.push({
          kind: 'spore', owner, x: sx, y: sy,
          vx: Math.cos(a) * SHROOM_SPEED, vy: Math.sin(a) * SHROOM_SPEED,
          damage: dmg, range: 520, hit: new Set(), from: p, ...riders,
        });
        continue;
      }
      // Spore Blender throws them off the spin, so they curve away with the blades' swing.
      const sa = blender ? a + 0.5 : a;
      const proj = new Projectile(this.api.scene, sx, sy, 'proj-life', dmg, owner === 'player');
      proj.setTint(this.colFor(owner)(LIFE.shroom));
      (proj as any).isPlantShot = true;
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(sa) * SHROOM_SPEED, Math.sin(sa) * SHROOM_SPEED);
    }
    f.ring(x, y, 8, blender ? 70 : 46, riders ? riders.color : LIFE.shroom, 320, 4, 5);
    f.spores(x, y - 2, 4, 26, 5, LIFE.pollen);
    f.pollen(x, y - 2, 10, { speed: 110, size: 2.4, life: 420, rise: 8, depth: 5, color: LIFE.shroom });
  }

  /** One Frost Lily shard from (x,y) along `a`: pierces, slows, makes brittle (and burns, Thermal Shock). */
  private fireFrostShard(p: Plant, owner: 'player' | 'npc', x: number, y: number, a: number): void {
    const f = this.fxFor(owner);
    this.bolts.push({
      kind: 'frost', owner, x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12,
      vx: Math.cos(a) * FROST_SPEED, vy: Math.sin(a) * FROST_SPEED,
      damage: Math.max(1, Math.round(FROST_DMG * this.power(p))),
      range: FROST_MAX_DIST, hit: new Set(), pierce: true, from: p,
      afflict: { chill: true, frail: true, burn: p.combo === 'frost-lily+flaming-sprout' },
    });
    f.petalMuzzle(x, y, a, 0.7, 6, LIFE.frost);
    f.pollen(x, y, 4, { angle: a, spread: 0.5, speed: 60, size: 2, life: 300, depth: 6, color: LIFE.ice });
  }

  /**
   * Lay a garden status on a fighter: the Frost Lily's chill and brittleness, the sprout's burn,
   * and stacks of the garden poison. Ticked and drawn by `tickAfflictions`.
   */
  private afflict(h: Fighter, a: Afflict): void {
    const now = this.api.scene.time.now;
    if (a.chill) h.lifeSlowUntil = Math.max(h.lifeSlowUntil, now + FROST_SLOW_MS);
    if (a.frail) h.lifeFrailUntil = Math.max(h.lifeFrailUntil, now + FROST_FRAIL_MS);
    if (a.burn) h.lifeBurnUntil = Math.max(h.lifeBurnUntil, now + SPROUT_BURN_MS * h.statusDurMult);
    if (a.poison) {
      h.lifePoisonStacks += a.poison;
      h.lifePoisonUntil = now + POISON_LINGER_MS * h.statusDurMult;
    }
  }

  /**
   * Sprinkle every plant of `owner` within `radius`: a small heal and a soak that makes it act
   * faster and hit harder. `except` is the sprinkler itself — a pitcher never waters itself.
   */
  private waterAround(
    x: number, y: number, radius: number, owner: 'player' | 'npc', except: Plant | null, time: number,
  ): number {
    const list = owner === 'player' ? this.playerPlants : this.npcPlants;
    const f = this.fxFor(owner);
    f.ring(x, y, 12, radius, LIFE.water, 520, 3, 2);
    let n = 0;
    for (const q of list) {
      if (q === except) continue;
      if (Phaser.Math.Distance.Between(x, y, q.x, q.y) > radius) continue;
      n++;
      const healed = Math.min(PITCHER_HEAL, q.hitbox.maxHp - q.hitbox.hp);
      if (healed > 0) q.hitbox.hp += healed;
      q.wateredUntil = time + WATERED_MS;
      f.pollen(q.x, q.y - 16, 5, { speed: 40, size: 2.2, life: 420, rise: -14, depth: 5, color: LIFE.water });
    }
    return n;
  }

  private startSunLink(p: Plant, half: PlantHalf, victim: Fighter): void {
    const owner = p.owner;
    const f = this.fxFor(owner);
    const headX = p.x, headY = p.y - 18;
    half.accum = 0;
    p.link = {
      target: victim, elapsed: 0, power: this.power(p), tick: 0,
      heatRate: p.combo === 'sunflower+flaming-sprout' ? 2 : 1,
    };
    // The head flares as the link strikes out.
    f.flash(headX, headY, 22, 6);
    f.ring(headX, headY, 6, 34, LIFE.sun, 300, 3, 6);
    this.api.spawnHitFlash(victim.x, victim.y, this.colFor(owner)(LIFE.sun));
  }

  /**
   * One frame of a solar link from (sx,sy): advance it, deal its ramping damage on 250ms
   * ticks, and paint it. Returns true once the 3 seconds are up. A merged Sunflower's beam
   * carries its combo: Toxic Ray poisons, Frostbeam chills, Solar Flare burns, Dawn Lotus heals.
   */
  private tickSolar(
    link: SolarLink, sx: number, sy: number, delta: number, owner: 'player' | 'npc', source: Plant,
  ): boolean {
    link.elapsed += delta;
    link.tick += delta;
    const heat = Math.min(1, (link.elapsed * link.heatRate) / SUN_LINK_MS);
    const v = link.target;
    const combo = source.combo;
    const afflict: Afflict = combo === 'sunflower+nightcap' ? { poison: 1 }
      : combo === 'sunflower+frost-lily' ? { chill: true, frail: true }
      : combo === 'sunflower+flaming-sprout' ? { burn: true } : {};
    while (link.tick >= 250) {
      link.tick -= 250;
      const dps = SUN_DPS_START + (SUN_DPS_END - SUN_DPS_START) * heat;
      const dmg = Math.max(1, Math.round(dps * 0.25 * link.power));
      v.takeDamage(dmg, { source, sourceX: sx, sourceY: sy });
      if (owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
      this.afflict(v, afflict);
      if (combo === 'sunflower+lotus') {
        const caster = this.casterFor(owner);
        if (caster.active && caster.hp > 0) caster.heal(Math.max(1, Math.round(dmg * 0.3)));
      }
      this.fxFor(owner).pollen(v.x, v.y, 3, {
        speed: 70, size: 2.2, life: 280, rise: 10, depth: 7,
        color: combo === 'sunflower+frost-lily' ? LIFE.frost
          : combo === 'sunflower+nightcap' ? LIFE.night
          : heat > 0.6 ? LIFE.solar : LIFE.sun,
      });
    }
    if (this.shotGfx) {
      LifeFx.drawSolarBeam(this.shotGfx, this.colFor(owner), sx, sy, v.x, v.y, heat, this.worldT);
      // A merged beam is sleeved in its partner's colour, so Frostbeam reads blue, Toxic Ray violet.
      const sleeve = combo === 'sunflower+frost-lily' ? LIFE.frost
        : combo === 'sunflower+nightcap' ? LIFE.night
        : combo === 'sunflower+lotus' ? LIFE.lotus : null;
      if (sleeve !== null) {
        this.shotGfx.lineStyle(7, this.colFor(owner)(sleeve), 0.28);
        this.shotGfx.lineBetween(sx, sy, v.x, v.y);
      }
    }
    return link.elapsed >= SUN_LINK_MS;
  }

  private endSunLink(p: Plant, half: PlantHalf): void {
    p.link = null;
    half.accum = 0;
    // The spent head lets off a puff of scorched petals.
    this.fxFor(p.owner).petalShards(p.x, p.y - 18, 5, 90, 360, 5, LIFE.solar);
  }

  // ── Garden shots ────────────────────────────────────────────────────────────

  /**
   * Every kit-flown garden shot — frost shards, sprout fire, combo spores and Cycle of Life's
   * pinecones — flown, collided and painted here rather than in ArenaScene.
   */
  private updateBolts(delta: number): void {
    const g = this.shotGfx;
    const dt = delta / 1000;
    const now = this.api.scene.time.now;
    const wb = this.api.scene.physics.world.bounds;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      const f = this.fxFor(b.owner);
      // Pinecones lean in toward their mark.
      if (b.kind === 'pinecone' && b.homing && b.homing.active && b.homing.hp > 0) {
        const want = Math.atan2(b.homing.y - b.y, b.homing.x - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        const turn = Phaser.Math.Angle.Wrap(want - cur);
        const na = cur + Phaser.Math.Clamp(turn, -PINECONE_TURN * dt, PINECONE_TURN * dt);
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.range -= Math.hypot(b.vx, b.vy) * dt;
      if (b.range <= 0 || b.x < wb.left - 20 || b.x > wb.right + 20 || b.y < wb.top - 20 || b.y > wb.bottom + 20) {
        f.petalShards(b.x, b.y, 3, 80, 260, 6, this.boltColor(b));
        this.bolts.splice(i, 1);
        continue;
      }
      let spent = false;
      for (const h of this.hostilesFor(b.owner)) {
        if (!h.active || h.hp <= 0 || b.hit.has(h)) continue;
        if (Phaser.Math.Distance.Between(b.x, b.y, h.x, h.y) > (b.kind === 'pinecone' ? 28 : 24)) continue;
        b.hit.add(h);
        const dmg = b.doubleVsFrail && now < h.lifeFrailUntil ? b.damage * 2 : b.damage;
        h.takeDamage(dmg, { source: b.from ?? b, sourceX: b.x, sourceY: b.y });
        if (b.owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
        this.afflict(h, b.afflict);
        this.api.spawnHitFlash(h.x, h.y, this.colFor(b.owner)(this.boltColor(b)));
        if (b.heal) {
          const caster = this.casterFor(b.owner);
          if (caster.active && caster.hp > 0) caster.heal(b.heal);
        }
        if (b.blast) this.boltBlast(b, h);
        if (b.kind === 'pinecone') this.splitPinecone(b);
        if (b.kind === 'frost') {
          f.ring(h.x, h.y, 6, 30, LIFE.frost, 300, 3, 7);
          f.petalShards(h.x, h.y, 4, 140, 320, 7, LIFE.ice);
        } else {
          f.flash(b.x, b.y, 12, 7);
        }
        if (!b.pierce) { spent = true; break; }
      }
      if (spent) { this.bolts.splice(i, 1); continue; }
      if (!g) continue;
      const a = Math.atan2(b.vy, b.vx);
      const col = this.colFor(b.owner);
      if (b.kind === 'frost') LifeFx.drawIceShard(g, col, b.x, b.y, a, this.worldT);
      else if (b.kind === 'flame') {
        if (b.color === LIFE.ice) LifeFx.drawSteamBolt(g, col, b.x, b.y, a, this.worldT);
        else LifeFx.drawFlameBolt(g, col, b.x, b.y, a, this.worldT);
      } else if (b.kind === 'pinecone') LifeFx.drawPinecone(g, col, b.x, b.y, this.worldT * 9);
      else LifeFx.drawSporeBolt(g, col, b.x, b.y, b.color ?? LIFE.shroom, this.worldT);
    }
  }

  private boltColor(b: PlantBolt): number {
    if (b.color !== undefined) return b.color;
    return b.kind === 'frost' ? LIFE.ice : b.kind === 'flame' ? LIFE.ember
      : b.kind === 'pinecone' ? LIFE.bark : LIFE.shroom;
  }

  /** Firecrackers: a spore pops on impact, catching everyone close to the one it hit. */
  private boltBlast(b: PlantBolt, struck: Fighter): void {
    const r = splashOf(this.casterFor(b.owner), b.blast ?? 0);
    const f = this.fxFor(b.owner);
    f.flash(b.x, b.y, r * 0.6, 7);
    f.ring(b.x, b.y, 4, r, LIFE.flame, 240, 3, 7);
    for (const h of this.hostilesFor(b.owner)) {
      if (h === struck || !h.active || h.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(b.x, b.y, h.x, h.y) > r) continue;
      const dmg = Math.max(1, Math.round(b.damage * 0.5));
      h.takeDamage(dmg, { source: b.from ?? b, sourceX: b.x, sourceY: b.y });
      if (b.owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
      this.afflict(h, { burn: true });
    }
  }

  /** Cycle of Life's pinecone bursts on its mark into a ring of eight petals flying outward. */
  private splitPinecone(b: PlantBolt): void {
    const fromPlayer = b.owner === 'player';
    for (let k = 0; k < PINECONE_PETALS; k++) {
      const a = (k / PINECONE_PETALS) * Math.PI * 2;
      // Spawned clear of the struck body, so the petals fan out rather than all hitting it again.
      const sx = b.x + Math.cos(a) * 26, sy = b.y + Math.sin(a) * 26;
      const proj = new Projectile(this.api.scene, sx, sy, 'proj-life', PINECONE_PETAL_DMG, fromPlayer);
      (proj as any).isPlantShot = true;
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(a) * 420, Math.sin(a) * 420);
    }
    const f = this.fxFor(b.owner);
    f.flash(b.x, b.y, 26, 7);
    f.petalShards(b.x, b.y, 10, 200, 460, 7, LIFE.bark);
    f.ring(b.x, b.y, 6, 52, LIFE.leaf, 360, 4, 7);
    this.api.scene.cameras.main.shake(120, 0.003);
  }

  /** Nightcap bombs on their arc; they burst into a poison pool where they land. */
  private updateBombs(time: number, delta: number): void {
    const g = this.shotGfx;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.elapsed += delta;
      const k = Math.min(1, b.elapsed / NIGHTCAP_FLIGHT_MS);
      const gx = b.x0 + (b.x1 - b.x0) * k;
      const gy = b.y0 + (b.y1 - b.y0) * k;
      // Leaves the cap 20px up, peaks at ~80, comes down onto the ground.
      const h = Math.sin(k * Math.PI) * 70 + (1 - k) * 20;
      if (k < 1) {
        if (g) LifeFx.drawSporeBomb(g, this.colFor(b.owner), gx, gy, h, this.worldT);
        continue;
      }
      this.bombs.splice(i, 1);
      const f = this.fxFor(b.owner);
      const combo = b.from.combo;
      const dmg = Math.max(1, Math.round(b.damage));
      for (const v of this.hostilesFor(b.owner)) {
        if (!v.active || v.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(b.x1, b.y1, v.x, v.y) > splashOf(this.casterFor(b.owner), NIGHTCAP_IMPACT_RADIUS)) continue;
        v.takeDamage(dmg, { source: b.from, sourceX: b.x1, sourceY: b.y1 });
        if (b.owner === 'player') this.api.recordMasteryStat('plantDamage', dmg);
        this.api.spawnHitFlash(v.x, v.y, this.colFor(b.owner)(LIFE.night));
      }
      const radius = splashOf(this.casterFor(b.owner), NIGHTCAP_POOL_RADIUS * (combo === 'nightcap+frost-lily' ? 1.5 : 1));
      const pool = this.spawnSporePool(b.x1, b.y1, b.owner, time, radius, NIGHTCAP_POOL_MS);
      if (combo === 'nightcap+frost-lily') pool.chill = true;
      if (combo === 'nightcap+flaming-sprout') pool.burn = true;
      if (combo === 'nightcap+lotus') pool.healsOwner = true;
      // Plague Colony: the bomb's landing throws a full volley.
      if (combo === 'nightcap+mushroom' && b.from) this.fireVolley(b.from, b.owner, b.x1, b.y1);
      f.ring(b.x1, b.y1, 6, radius + 6, LIFE.night, 340, 4, 4);
      f.spores(b.x1, b.y1, 4, 30, 5, LIFE.night);
      f.petalShards(b.x1, b.y1, 6, 160, 360, 5, combo === 'nightcap+flaming-sprout' ? LIFE.flame : LIFE.night);
    }
  }

  // ── Garden afflictions (chill, brittle, burn, poison) ───────────────────────

  /**
   * Ticks the garden's statuses on everyone they can land on: the brittle vulnerability folded
   * into `lifeIncomingMult`, the chill on husks (the duelists' chill is pulled by ArenaScene),
   * the Flaming Sprout burn and the Nightcap-essence poison ladder — and paints all four.
   */
  private tickAfflictions(time: number, delta: number): void {
    const { player, npc, enemies } = this.api;
    const all = new Set<Fighter>();
    if (player) all.add(player);
    if (npc) all.add(npc);
    for (const e of enemies ?? []) all.add(e);
    const g = this.shotGfx;
    const t = this.worldT;

    for (const f of all) {
      if (!f.active) continue;
      f.lifeIncomingMult = time < f.lifeFrailUntil ? FROST_FRAIL_MULT : 1;

      const chilled = time < f.lifeSlowUntil;
      if (f !== player && f !== npc) {
        if (chilled && !this.chilledHusks.has(f)) { f.walkSpeedMult *= FROST_SLOW_MULT; this.chilledHusks.add(f); }
        else if (!chilled && this.chilledHusks.has(f)) { f.walkSpeedMult /= FROST_SLOW_MULT; this.chilledHusks.delete(f); }
      }
      if (g && (chilled || time < f.lifeFrailUntil) && f.alpha > 0.05) {
        // Rime: a ring of ice crystals slowly turning around the chilled.
        g.fillStyle(this.colFor(f === player ? 'npc' : 'player')(LIFE.frost), 0.16);
        g.fillCircle(f.x, f.y, 22);
        for (let i = 0; i < 6; i++) {
          const a = t * 0.8 + (i / 6) * Math.PI * 2;
          const cx = f.x + Math.cos(a) * 20, cy = f.y + Math.sin(a) * 20;
          g.fillStyle(this.colFor(f === player ? 'npc' : 'player')(LIFE.ice), 0.85);
          g.fillTriangle(cx, cy - 4, cx + 1.8, cy, cx, cy + 4);
          g.fillTriangle(cx, cy - 4, cx - 1.8, cy, cx, cy + 4);
        }
      }

      if (time < f.lifeBurnUntil && f.hp > 0) {
        let acc = (this.burnClock.get(f) ?? 0) + delta;
        while (acc >= 500) {
          acc -= 500;
          f.takeDamage(BURN_TICK_DMG, { dot: true });
        }
        this.burnClock.set(f, acc);
        if (g && f.alpha > 0.05) {
          for (let i = 0; i < 4; i++) {
            const p = (t * 1.6 + i / 4) % 1;
            g.fillStyle(i % 2 ? this.colFor(f === player ? 'npc' : 'player')(LIFE.ember) : this.colFor(f === player ? 'npc' : 'player')(LIFE.flame), 0.85 * (1 - p));
            g.fillCircle(f.x + Math.sin(t * 5 + i * 1.6) * 12, f.y + 10 - p * 34, 3.2 * (1 - p * 0.6));
          }
        }
      } else {
        this.burnClock.delete(f);
      }

      if (f.lifePoisonStacks > 0) {
        if (time >= f.lifePoisonUntil || f.hp <= 0) {
          f.lifePoisonStacks = 0;
          this.poisonClock.delete(f);
        } else {
          const clk = this.poisonClock.get(f) ?? { acc: 0, bank: 0 };
          clk.acc += delta;
          while (clk.acc >= 500) {
            clk.acc -= 500;
            clk.bank += POISON_DPS_PER_STACK * f.lifePoisonStacks * 0.5;
            const whole = Math.floor(clk.bank);
            if (whole > 0) { clk.bank -= whole; f.takeDamage(whole, { dot: true }); }
          }
          this.poisonClock.set(f, clk);
          if (g && f.alpha > 0.05) {
            const n = Math.min(8, 2 + Math.floor(f.lifePoisonStacks / 3));
            for (let i = 0; i < n; i++) {
              const p = (t * 0.9 + i / n) % 1;
              g.fillStyle(this.colFor(f === player ? 'npc' : 'player')(LIFE.night), 0.7 * (1 - p));
              g.fillCircle(f.x + Math.sin(t * 3 + i * 2.2) * 14, f.y + 6 - p * 26, 2.4);
            }
          }
        }
      }
    }
    for (const h of this.chilledHusks) if (!h.active) this.chilledHusks.delete(h);
  }

  private pruneLotusStacks(time: number): void {
    for (const side of ['player', 'npc'] as const) {
      const s = this.lotusStacks[side];
      while (s.length > 0 && s[0] <= time) s.shift();
    }
  }

  private lotusStackCount(owner: 'player' | 'npc'): number {
    return this.lotusStacks[owner].length;
  }

  // ── Bot planning (owner-side, side-effect-free) ─────────────────────────────

  /**
   * What the bot should plant next and where. The kit owns the reasoning so the AI never has to
   * re-derive it, and `createPlant` reads the same plan for the seed — so this has to stay a
   * pure function of the board (no randomness) or the two would disagree.
   *
   *  - Pressed hard: a Helicopter between itself and the target, so the rotor is in the way.
   *  - Target in range: a Flaming Sprout in front of it — five seconds of fire at short range.
   *  - Two or more attackers up: a Pitcher in the middle of them, to water the lot (synergy).
   *  - Hurt: a Lotus at its feet, to feed it orbs (it walks to them via `npcLotusOrb`).
   *  - Otherwise fill the garden from the rotation it is missing.
   */
  npcPlantPlan(): LifeNpcPlan | null {
    const { npc, player } = this.api;
    if (!npc?.active || !player?.active) return null;
    const list = this.npcPlants;
    const has = (t: SeedType) => list.some((p) => p.type === t);
    const dx = player.x - npc.x, dy = player.y - npc.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;
    // Bramble grows its garden at the enemy's feet: a plant is somewhere to land on them.
    const bramble = this.api.hasFocus('npc', 'life-bramble');
    const out = bramble ? Phaser.Math.Clamp(dist - 45, 0, 260) : Math.min(90, dist * 0.3);
    const along = (k: number, side = 0) => ({ x: npc.x + ux * k - uy * side, y: npc.y + uy * k + ux * side });

    if (dist < 200 && !has('helicopter')) return { seed: 'helicopter', ...along(dist * 0.5) };
    if (dist < 320 && !has('flaming-sprout')) return { seed: 'flaming-sprout', ...along(bramble ? out : Math.min(110, dist * 0.4)) };

    const attackers = list.filter((p) => p.type !== 'pitcher' && p.type !== 'lotus');
    if (attackers.length >= 2 && !has('pitcher')) {
      let cx = 0, cy = 0;
      for (const p of attackers) { cx += p.x; cy += p.y; }
      return { seed: 'pitcher', x: cx / attackers.length, y: cy / attackers.length };
    }
    if (npc.hp / npc.maxHp < 0.6 && !has('lotus')) return { seed: 'lotus', ...along(-40) };

    // The base garden is full: only the situational seeds above are worth replacing a plant for.
    if (list.length >= this.maxPlants('npc')) return null;
    const side = list.length % 2 === 0 ? 55 : -55;
    for (const seed of ['sunflower', 'frost-lily', 'nightcap', 'mushroom', 'lotus'] as SeedType[]) {
      if (!has(seed)) return { seed, ...along(out, bramble ? side * 0.5 : side) };
    }
    return { seed: 'sunflower', ...along(out, bramble ? side * 0.5 : side) };
  }

  /** The bot's nearest ripe Lotus orb, worth a short walk. */
  npcLotusOrb(): { x: number; y: number } | null {
    const npc = this.api.npc;
    if (!npc?.active) return null;
    let best: { x: number; y: number } | null = null;
    let bestD = 300;
    for (const p of this.npcPlants) {
      if (p.type !== 'lotus' || !p.orbReady) continue;
      const d = Phaser.Math.Distance.Between(npc.x, npc.y, p.x, p.y);
      if (d < bestD) { bestD = d; best = { x: p.x, y: p.y - 8 }; }
    }
    return best;
  }

  /** Fertilize is worth casting: two or more of the bot's plants inside the 200px wave. */
  npcFertilizeReady(): boolean {
    const npc = this.api.npc;
    if (!npc?.active) return false;
    let n = 0;
    for (const p of this.npcPlants) {
      if (Phaser.Math.Distance.Between(npc.x, npc.y, p.x, p.y) <= 190) n++;
    }
    return n >= 2;
  }

  /**
   * Where the bot should Vine Swing, owner-side. Two synergies, in order:
   *  - Cover: hurt with the enemy close, swing into a plant away from them — the wall it puts
   *    up then stands between the bot and its attacker.
   *  - Bramble focus: any plant with the enemy beside it — the landing, the grind and the burst all hit.
   *  - Rescue: a plant at half HP or less with the enemy on it — make it invincible and hold
   *    the enemy outside the wall.
   */
  npcSwingTarget(): { x: number; y: number } | null {
    const { player, npc } = this.api;
    if (!player?.active || !npc?.active) return null;
    const now = this.api.scene.time.now;
    const enemyDist = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    if (npc.hp / npc.maxHp < 0.45 && enemyDist < 260) {
      let best: Plant | null = null;
      let bestScore = -Infinity;
      for (const p of this.npcPlants) {
        if (now < p.shieldUntil) continue;
        const fromEnemy = Phaser.Math.Distance.Between(p.x, p.y, player.x, player.y);
        const fromMe = Phaser.Math.Distance.Between(p.x, p.y, npc.x, npc.y);
        if (fromEnemy < VINE_RADIUS + 40 || fromMe > 420) continue;
        const score = fromEnemy - fromMe * 0.3;
        if (score > bestScore) { bestScore = score; best = p; }
      }
      if (best) return { x: best.x, y: best.y };
    }
    if (this.api.hasFocus('npc', 'life-bramble')) {
      const near = this.npcPlants.find((p) => now >= p.shieldUntil
        && Phaser.Math.Distance.Between(p.x, p.y, player.x, player.y) <= VINE_RADIUS + 30);
      if (near) return { x: near.x, y: near.y };
    }
    for (const p of this.npcPlants) {
      if (p.hitbox.hp / p.hitbox.maxHp > 0.5 || now < p.shieldUntil) continue;
      if (Phaser.Math.Distance.Between(p.x, p.y, player.x, player.y) > 260) continue;
      return { x: p.x, y: p.y };
    }
    return null;
  }

  /**
   * Thrive! is worth casting: it fertilizes the whole garden, so three or more plants make it a
   * mass surge, and two or more with the enemy close make it a shield.
   */
  npcThriveReady(): boolean {
    const { player, npc } = this.api;
    if (!player?.active || !npc?.active) return false;
    const n = this.npcPlants.length;
    if (n >= 3) return true;
    return n >= 2 && Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) < 300;
  }

  // ── Life Mastery ────────────────────────────────────────────────────────────

  /** 0–1 cooldown fill for the Reap HUD card. */
  getReapCooldownRatio(time: number): number {
    return Math.min(1, (time - this.reapLastCastAt) / REAP_COOLDOWN_MS);
  }

  /** The ability slot Reap is bound over this match, or null. */
  private reapSlot(): string | null {
    for (const slot of ['e', 'r', 'f', 'q']) {
      if (this.api.masteryBindFor(slot) === 'reap') return slot;
    }
    return null;
  }

  /**
   * Reap: harvest the plant under the cursor (nearest otherwise). Its remaining HP is yours,
   * and the plant itself is strapped to your back, still fighting — for 20s, +10s per
   * fertilizer star and +10s if it was freshly fertilized, a minute at most. A second reap
   * replaces the plant you are carrying.
   */
  private tryCastReap(time: number, mouseX: number, mouseY: number): void {
    if (time - this.reapLastCastAt < REAP_COOLDOWN_MS) return;
    const list = this.playerPlants;
    const player = this.api.player;
    if (list.length === 0) return;

    const target = this.pickPlant(list, mouseX, mouseY);
    if (!target) return;

    const fed = target.permStacks + (this.isFertilized(target) ? 1 : 0);
    const dur = Math.min(REAP_STRAP_MAX_MS, REAP_STRAP_BASE_MS + REAP_STRAP_PER_STACK_MS * fed);
    this.reapLastCastAt = time;

    const gain = Math.max(0, Math.round(target.hitbox.hp));
    if (gain > 0) player.heal(gain);

    const def = SEED_BY_ID.get(target.type)!;
    // Pulled up by the roots and hauled in on a vine; it lands on your back.
    this.pfx.petalShards(target.x, target.y, 10, 210, 520, 6, def.color);
    this.pfx.vineLash(target.x, target.y, player.x, player.y, def.color, 7);
    this.pfx.ring(target.x, target.y, 8, 62, def.color, 460, 5, 5);
    this.pfx.healBloom(player.x, player.y, 34, 6);
    this.playerAvatar?.play('sweep', Math.atan2(target.y - player.y, target.x - player.x));

    // Cycle of Life (Q+): a reaped plant pays out during Thrive! exactly as if it had died.
    this.onPlantLost(target, 'player');

    const idx = list.indexOf(target);
    if (idx !== -1) list.splice(idx, 1);
    this.rescaleAll(list);

    if (this.strapped) {
      this.pfx.wilt(this.strapped.plant.x, this.strapped.plant.y, 18);
      this.destroyPlant(this.strapped.plant);
    }
    // Off the field: nothing can chase or shoot it, and its HP is spent — it is yours now.
    const body = target.hitbox.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    target.shieldUntil = 0;
    target.shieldThorny = false;
    target.living = false;
    this.strapped = { plant: target, until: time + dur, total: dur };
  }

  /**
   * The reaped plant riding on the player's back: it keeps its seed behaviour — shooting,
   * linking, spinning, watering, ripening orbs right where you stand — and is drawn strapped on
   * with a vine harness until its time runs out.
   */
  private updateStrapped(time: number, delta: number): void {
    const s = this.strapped;
    if (!s) return;
    const player = this.api.player;
    const p = s.plant;
    if (!player?.active || !this.api.isPlayerLife() || time >= s.until) {
      this.pfx.wilt(p.x, p.y, 20);
      this.pfx.petalShards(p.x, p.y, 6, 120, 360, 5, SEED_BY_ID.get(p.type)!.color);
      this.destroyPlant(p);
      this.strapped = null;
      return;
    }
    // Riding behind the shoulders, opposite to where you are aiming.
    const aim = Math.atan2((this.lastMouseY || player.y) - player.y, (this.lastMouseX || player.x + 1) - player.x);
    const back = aim + Math.PI;
    p.x = player.x + Math.cos(back) * STRAP_BACK_DIST;
    p.y = player.y - 8 + Math.sin(back) * STRAP_BACK_DIST * 0.5;
    p.age += delta / 1000;
    p.hitbox.hp = p.hitbox.maxHp;
    p.art.setVisible(player.alpha > 0.05 && !player.forceInvisible);
    p.hud.setVisible(p.art.visible);
    const hostiles = this.hostilesFor('player').filter((e) => e.active && e.hp > 0);
    const watched = this.nearestHostile(p.x, p.y, hostiles, 700);
    if (watched) p.aim = Math.atan2(watched.y - p.y, watched.x - p.x);

    this.paintPlant(p, 'player', time, { ratio: (s.until - time) / s.total });
    if (this.shotGfx && p.art.visible) this.paintStrap(this.shotGfx, player.x, player.y, back);
    for (const half of p.halves) this.tickPlantBehaviour(p, half, 'player', player, hostiles, time, delta);
  }

  /** The harness: two leafy vine straps crossing the chest from the plant on your back. */
  private paintStrap(g: Phaser.GameObjects.Graphics, x: number, y: number, back: number): void {
    const c = this.pcol;
    const fx = Math.cos(back + Math.PI), fy = Math.sin(back + Math.PI);
    const sx = -fy, sy = fx;
    for (const side of [-1, 1]) {
      const ax = x + sx * 11 * side - fx * 4, ay = y - 10 + sy * 6 * side;
      const bx = x - sx * 9 * side + fx * 6, by = y + 8 - sy * 4 * side;
      g.lineStyle(3.2, c(LIFE.deep), 0.95);
      g.lineBetween(ax, ay, bx, by);
      g.lineStyle(1.4, c(LIFE.lime), 0.9);
      g.lineBetween(ax, ay, bx, by);
      g.fillStyle(c(LIFE.leaf), 0.95);
      g.fillEllipse((ax + bx) / 2 + 2, (ay + by) / 2, 6, 3);
    }
    g.fillStyle(c(LIFE.blossom), 0.95);
    g.fillCircle(x + fx * 4, y, 2.4);
    g.fillStyle(c(LIFE.pollen), 1);
    g.fillCircle(x + fx * 4, y, 1);
  }

  /** Thorn Thrash: the struck plant sprays thorns in random directions. */
  private doThornThrash(p: Plant): void {
    const scene = this.api.scene;
    for (let i = 0; i < THORN_THRASH_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const proj = new Projectile(scene, p.x, p.y, 'proj-life', THORN_DAMAGE, true);
      proj.setTint(this.pcol(LIFE.thorn));
      (proj as any).isPlantShot = true;
      this.api.projectiles.add(proj);
      proj.launch(Math.cos(angle) * THORN_SPEED, Math.sin(angle) * THORN_SPEED);
    }
    this.pfx.thornSpray(p.x, p.y, 9, 6);
    this.pfx.ring(p.x, p.y, 8, 46, LIFE.leaf, 340, 4, 5);
    this.api.spawnHitFlash(p.x, p.y, this.pcol(LIFE.thorn));
  }

  /** Tag this frame's freshly fired click petals so Thorn Thrash can recognise them. */
  onPetalShotgunFired(): void {
    if (!this.api.masteryActive) return;
    const player = this.api.player;
    for (const go of this.api.projectiles.getChildren() as Projectile[]) {
      if (!go.active || !go.isFromPlayer) continue;
      const rec = go as any;
      if (rec.isPetal || rec.isPlantShot) continue;
      if (go.texture.key !== 'proj-life' && go.texture.key !== 'proj-sakura') continue;
      // Petals spawn 32px out and haven't moved yet this frame; plant shots are
      // excluded above, so anything this close is a just-fired petal.
      if (Phaser.Math.Distance.Between(go.x, go.y, player.x, player.y) > 50) continue;
      rec.isPetal = true;
    }
  }

  /** Called from ArenaScene's on-hit pipeline for every player projectile that lands. */
  onPlayerProjectileHit(proj: Projectile, _target: Fighter, damageDealt: number): void {
    if ((proj as any).isPlantShot) this.api.recordMasteryStat('plantDamage', damageDealt);
    this.onPetalLanded('player', proj);
    // Every petal that lands bursts apart, whatever else it does.
    this.pfx.petalShards(proj.x, proj.y, 5, 150, 380, 7,
      (proj as any).isSakura ? LIFE.rose : LIFE.leaf);
  }

  // ── Spore pools (Nightcap) ──────────────────────────────────────────────────

  private spawnSporePool(
    x: number, y: number, owner: 'player' | 'npc', time: number, radius = 34, lifeMs = 2000,
  ): PoisonPuddle {
    const pool: PoisonPuddle = {
      x, y, radius, expiresAt: time + lifeMs, lifeMs, tickAccum: 0, owner,
      seed: Math.random() * Math.PI * 2,
    };
    this.puddles.push(pool);
    this.fxFor(owner).spores(x, y, 2, 24, 2, LIFE.night);
    return pool;
  }

  private updatePuddles(time: number, delta: number): void {
    if (!this.puddleGfx) this.puddleGfx = this.api.scene.add.graphics().setDepth(1);
    this.puddleGfx.clear();

    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      if (time >= pd.expiresAt) {
        this.puddles.splice(i, 1);
        continue;
      }

      // Fade in over the first fifth of the pool's life, out over the last third.
      const life = (pd.expiresAt - time) / pd.lifeMs;
      const alpha = Math.min(1, Math.min((1 - life) * 5, life * 3));
      LifeFx.drawSporePool(this.puddleGfx, this.colFor(pd.owner), pd.x, pd.y, pd.radius, this.worldT, alpha, pd.seed);
      // Combo pools wear their rider: a rime edge (Frozen Bog), embers (Napalm), a lotus sheen (Night Bloom).
      const rider = pd.chill ? LIFE.frost : pd.burn ? LIFE.flame : pd.healsOwner ? LIFE.lotus : null;
      if (rider !== null) {
        this.puddleGfx.lineStyle(2.5, this.colFor(pd.owner)(rider), 0.6 * alpha);
        this.puddleGfx.strokeCircle(pd.x, pd.y, pd.radius * (0.92 + Math.sin(this.worldT * 3 + pd.seed) * 0.04));
      }

      pd.tickAccum += delta;
      if (pd.tickAccum < 250) continue;
      pd.tickAccum -= 250;

      for (const h of this.hostilesFor(pd.owner)) {
        if (!h.active || h.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(pd.x, pd.y, h.x, h.y) > pd.radius) continue;
        h.takeDamage(2, { source: pd, sourceX: pd.x, sourceY: pd.y, dot: true });
        if (pd.owner === 'player') this.api.recordMasteryStat('plantDamage', 2);
        // Standing in the cap also leaves a lingering toxic DOT.
        h.toxicUntil = Math.max(h.toxicUntil, time + 3000 * h.statusDurMult);
        h.toxicDps = Math.max(h.toxicDps, 4);
        this.afflict(h, { chill: pd.chill, burn: pd.burn });
        this.fxFor(pd.owner).spores(h.x, h.y, 1, 16, 5, LIFE.night);
      }
      // Night Bloom: the pool mends its owner (5 HP/s on the 250ms tick).
      if (pd.healsOwner) {
        const caster = this.casterFor(pd.owner);
        if (caster?.active && caster.hp > 0
          && Phaser.Math.Distance.Between(pd.x, pd.y, caster.x, caster.y) <= pd.radius) {
          caster.heal(1.25);
        }
      }
    }
  }

  /**
   * Ruin's Spikes of Ruin (see `combat/SummonPurge.ts`).
   * Planted seeds. Every plant is a structure with its own hitbox Fighter, which
   * `destroyPlant` tears down along with the art — including letting go of anyone a pitcher
   * plant happened to be holding.
   */
  purgeSummons(
    x: number, y: number, radius: number, exceptOwner: 'player' | 'npc',
    report?: (px: number, py: number) => void,
  ): number {
    const near = (px: number, py: number): boolean => {
      if (Phaser.Math.Distance.Between(x, y, px, py) > radius) return false;
      report?.(px, py);
      return true;
    };
    let razed = 0;
    const cull = (list: Plant[], owner: 'player' | 'npc'): void => {
      if (owner === exceptOwner) return;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        if (!near(p.x, p.y)) continue;
        this.destroyPlant(p);
        list.splice(i, 1);
        razed++;
      }
    };
    cull(this.playerPlants, 'player');
    cull(this.npcPlants, 'npc');
    return razed;
  }

  /**
   * Splice's Graft (see `combat/SummonGraft.ts`). Same scope as `purgeSummons`: plants. An
   * enemy plant moves into the caster's garden list, so it shoots the caster's foes, is
   * chased by them (`getPlantTargets`) and is chipped by their shots. Its sunflower link is cut.
   */
  graftSummons(
    x: number, y: number, radius: number, caster: 'player' | 'npc',
    report?: (px: number, py: number, converted: boolean) => void,
    dryRun?: boolean,
  ): number {
    let n = 0;
    const mine = caster === 'player' ? this.playerPlants : this.npcPlants;
    const theirs = caster === 'player' ? this.npcPlants : this.playerPlants;
    for (const p of mine) {
      if (Phaser.Math.Distance.Between(x, y, p.x, p.y) > radius) continue;
      if (dryRun ? graftStacks(p) >= GRAFT_MAX_STACKS : !graftBoost(p)) continue;
      if (!dryRun) {
        p.hitbox.maxHp *= GRAFT_HP_MULT;
        p.hitbox.hp *= GRAFT_HP_MULT;
      }
      report?.(p.x, p.y, false);
      n++;
    }
    let moved = false;
    for (let i = theirs.length - 1; i >= 0; i--) {
      const p = theirs[i];
      if (Phaser.Math.Distance.Between(x, y, p.x, p.y) > radius) continue;
      report?.(p.x, p.y, true);
      n++;
      if (dryRun) continue;
      theirs.splice(i, 1);
      p.owner = caster;
      p.link = null;
      mine.push(p);
      moved = true;
    }
    if (moved) { this.rescaleAll(mine); this.rescaleAll(theirs); }
    return n;
  }
}
