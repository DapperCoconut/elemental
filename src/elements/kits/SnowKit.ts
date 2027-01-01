import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import type { Infusable } from '../../combat/Infusables';
import type { Projectile } from '../../combat/Projectile';
import { SnowForts, WALL_THICK, type Wall } from './SnowForts';
import { SnowStorm, leeLen, type Cover } from './SnowStorm';
import {
  drawBlackBlizzard, drawCocoa, drawDrop, drawDune, drawIceball, drawJet, drawLee, drawRime, drawSnowmanTrap, drawWall, icicle,
} from './SnowUpgradeVisuals';
import {
  SnowAvatar, SnowColorFn, BlizzardFlake,
  drawBiteSnap, drawBlizzard, drawBlower, drawChillBar, drawFangs, drawFrostbite, drawFrozen, drawMachine, drawPile,
  drawCarry, drawPuff, drawShovelSwing, drawSlush, drawSnowball, drawWetCone, makeBlizzard,
} from './SnowVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const SNOW_ELEMENT_ID = 'snow';
export const SNOW_ID = {
  ball: 'snow-ball',
  shovel: 'snow-shovel',
  blow: 'snow-blow',
  machine: 'snow-machine',
  bite: 'snow-bite',
};
export const SNOW_COCOA_ID = 'snow-cocoa';

// ── Slows ─────────────────────────────────────────────────────────────────────
// Every slow stacks, strongest first, and each further one counts for less: the i-th strongest
// is worth SLOW_DECAY^i of itself. The total never passes SLOW_CAP (BITE_CAP while frostbitten).
const SLOW_DECAY = 0.75;
const SLOW_CAP = 0.7;
const BITE_AMP = 1.5;
const BITE_CAP = 0.85;
/** Timed slows kept per victim; past this the weakest is dropped. */
const SLOW_ENTRIES = 8;

// ── Blizzard (passive) ────────────────────────────────────────────────────────
/** Under this fraction of their own base speed counts as "standing still or moving slowly". */
const CHILL_SLOW_FRAC = 0.7;
/** At or over this fraction of base speed, chill thaws. */
const CHILL_THAW_FRAC = 0.92;
const CHILL_RISE = 18;  // per second, standing dead still (scales to half at CHILL_SLOW_FRAC)
const CHILL_FALL = 8;   // per second, moving at normal speed
/** Chill packed on by a Snow hit, on top of the blizzard's. */
const CHILL_BALL0 = 3;
const CHILL_BALL1 = 8;
const CHILL_CONE = (s: number): number => 10 + 15 * s;
const CHILL_BLOW_PER_S = 14;
const CHILL_MAX = 100;
const CHILL_DOT_AT = 20;
const CHILL_TICK_MS = 500;
/** Damage per second at CHILL_DOT_AT, rising linearly to CHILL_DPS_MAX at full chill. */
const CHILL_DPS_MIN = 1.5;
const CHILL_DPS_MAX = 12;

const PILE_EVERY_MS = 6500;
const PILE_CAP = 7;
const PILE_START = 0.2;
const PILE_GROW_PER_S = 0.022;
const pileR = (size: number): number => 14 + 30 * size;

// ── Snowball (Click) ──────────────────────────────────────────────────────────
const BALL_SPEED = 430;
const BALL_RANGE = 560;
const BALL_R0 = 5;
const BALL_R1 = 13;
const BALL_DMG0 = 7;
const BALL_DMG1 = 15;
const BALL_SLOW0 = 0.18;
const BALL_SLOW1 = 0.4;
const BALL_SLOW_MS = 2600;

// ── Shovel (E) ────────────────────────────────────────────────────────────────
const SHOVEL_REACH = 64;
const SHOVEL_HALF = 0.95;
const SHOVEL_DMG = 14;
/** How far from the caster a pile's edge may be and still be scooped. */
const SCOOP_REACH = 70;
const SWING_MS = 260;
const CONE_MS = 520;
const coneLen = (s: number): number => 130 + 190 * s;
const coneHalf = (s: number): number => 0.3 + 0.32 * s;
const coneDmg = (s: number): number => 8 + 18 * s;
const coneSlow = (s: number): number => 0.3 + 0.3 * s;
const coneSlowMs = (s: number): number => 2500 + 2000 * s;
/** A scooped pile spills back onto the floor if it is not thrown in time. */
const CARRY_MS = 8000;

// ── Snowblow (R) ──────────────────────────────────────────────────────────────
const BLOW_MS = 5000;
const BLOW_SPEED = 1.3;
const BLOW_TURN = 3.4;
const BLOW_NOSE = 46;
const BLOW_BITE_R = 28;
const BLOW_DPS = 36;
const BLOW_SLOW = 0.45;
const BLOW_TICK_MS = 100;
const BLOW_THROW_MS = 140;
const BLOW_THROW_DIST = 80;
const DRIFT_CELL = 44;
const DRIFT_NEED = 6;
const DRIFT_FORGET_MS = 2500;
const DRIFT_GROW = 0.035;
const DRIFT_NEW = 0.22;

// ── Snow Machine (F) ──────────────────────────────────────────────────────────
const MACHINE_CAP = 3;
const MACHINE_LIT_MS = 5000;
const MACHINE_DARK_MS = 3000;
const MACHINE_AURA_R = 105;
const MACHINE_SLOW = 0.3;
const MACHINE_PLACE = 240;

// ── Frost's Bite (Q) ──────────────────────────────────────────────────────────
const BITE_CLOSE_PX = 300;
const BITE_DMG = 70;
const BITE_AMP_MS = 8000;
const BITE_LIFE_MS = 10000;
const BITE_GAP_OPEN = 64;
const BITE_GAP_SHUT = 12;
const BITE_SNAP_MS = 420;

// ── Iceball (Click upgrade) ───────────────────────────────────────────────────
/** How close a pile's edge must be for a throw to use it up. */
const ICE_REACH = 48;
const ICE_COUNT = 3;
const ICE_SPREAD = 0.13;
const ICE_SPEED = 600;
const ICE_R = 7;
const ICE_DMG0 = 17;
const ICE_DMG1 = 5;
const ICE_SLOW0 = 0.3;
const ICE_SLOW1 = 0.12;
const ICE_CHILL0 = 8;
const ICE_CHILL1 = 2;

// ── Snow Dunes (R upgrade) ────────────────────────────────────────────────────
const DUNE_MS = 3000;
const duneLen = (size: number): number => 95 + 75 * size;
const DUNE_HALF = 0.45;
const DUNE_TICK_MS = 250;
const DUNE_DMG = 4;
const DUNE_SLOW = 0.35;
const DUNE_CHILL = 3;
const RAM_GAP_MS = 1100;
const RAM_PILES = 3;
const RAM_SPREAD = 165;
const DROP_MS = 650;
const DROP_SIZE = 0.4;
const DROP_DMG = 10;
const DROP_SLOW = 0.3;

// ── Snow Sprayer (F upgrade) ──────────────────────────────────────────────────
const JETS = 3;
const JET_TURN = 1.5;
const JET_HALF = 0.2;
const JET_TICK_MS = 250;
const JET_DMG = 5;
const JET_SLOW = 0.25;
const JET_CHILL = 3;
const JET_PILE_MS = 2600;
const JET_PILE = 0.25;

// ── Final Winter (Q upgrade) ──────────────────────────────────────────────────
/** From bare to fully grown. */
const RIME_MS = 10000;
const rimeCount = (k: number): number => 4 + Math.round(6 * k);
const rimeDmg = (k: number): number => 5 + 9 * k;
const SPIKE_SPEED = 470;
const SPIKE_RANGE = 640;
/** Radians a second an icicle bends toward the nearest enemy it has not been through. */
const SPIKE_TURN = 2.4;
const SPIKE_R = 6;

// ── Mastery: Black Blizzard and Cocoa Shock ───────────────────────────────────
/** Chill a second in the open wind, climbing over WIND_RAMP_MS out of shelter. */
const WIND_CHILL0 = 4;
const WIND_CHILL1 = 9;
const WIND_RAMP_MS = 10000;
/** Smallest pile that is any shelter. */
const COVER_PILE = 0.35;
const MAN_AT = 75;
const MAN_ROLL_MS = 500;
/** Chance a roll at MAN_AT, rising to MAN_P1 at full chill. */
const MAN_P0 = 0.08;
const MAN_P1 = 0.25;
const MAN_PRESSES = 10;
const MAN_MAX_MS = 8000;
const MAN_HUSK_MS = 2500;
/** A bot hammers its way out sooner the better it is. */
const manBotMs = (level: number): number => 3400 - 450 * level;
const MAN_SAFE_MS = 7000;
const MAN_CHILL_AFTER = 30;
const COCOA_CD_MS = 9000;
const COCOA_LEN = 190;
const COCOA_HALF = 0.45;
const COCOA_DMG = 4;
/** Damage for each point of chill taken off. */
const COCOA_PER_CHILL = 0.55;
const COCOA_MS = 620;

/** Snow's relays that co-op allies are shown too. The rest are about a duel's victim. */
const SHARED_RELAY = /^snow-(pile|ps|pg|carry|cone|ice|wall|wx|dune|drop|ici|wind|coc)(:|$)/;

// Focuses
/** Avalanche: a rolling snowball swallows a pile and carries it into whoever it hits. */
const AVALANCHE_BONUS = (s: number): number => 8 + 12 * s;
const AVALANCHE_GROW = 2;
const AVALANCHE_PILE_MS = 4000;
const AVALANCHE_CONE_MULT = 0.6;
/** Snowplough: a long ride that throws every pile it meets at whatever is ahead. */
const PLOUGH_MS = 7500;
const PLOUGH_TURN = 1.5;
const PLOUGH_GAP_MS = 400;
const PLOUGH_BALL_MULT = 0.7;
const PLOUGH_MACHINES = 1;
/** Deep Freeze: a full chill bar is a block of ice. */
const FREEZE_MS = 1500;
const FREEZE_LIT_MS = 8000;
const FREEZE_CHILL_RATE = 1.5;
const FREEZE_BITE_DMG = 45;
const FREEZE_BALL_MULT = 0.75;

interface Pt { x: number; y: number }
interface Ball { x: number; y: number; vx: number; vy: number; traveled: number; seed: number; rot: number; trail: Pt[]; /** Avalanche: size of the pile it swallowed. */ pile?: number; /** Iceball: hits hardest fresh from the hand. */ ice?: boolean }
interface Pile { x: number; y: number; size: number; born: number; seed: number; bump: number }
interface Machine {
  x: number; y: number; litUntil: number; fadeUntil: number; born: number; seed: number;
  /** Taken by Splice's Graft: its aura slows its new owner's foes even if they never touched snow. */
  grafted?: boolean;
  /** Sprayer: clocks for its jets' ticks and its next pile. */
  jetTick: number;
  pileTick: number;
}
/** Snow Dunes: ahead of the blower while it is ridden, then left where the ride ended. */
interface Dune { x: number; y: number; ang: number; size: number; until: number; tick: number }
interface Drop { x: number; y: number; size: number; at: number; seed: number }
interface Spike { x: number; y: number; ang: number; traveled: number; k: number; hit: Set<Fighter> }
interface Pour { x: number; y: number; ang: number; born: number; seed: number }
/** A victim packed into a snowman. `hold` is the stun we stamped, so breaking out lifts only our own. */
interface Snowman { born: number; until: number; presses: number; lastPress: number; hold: number; bound: number }
/** The adapter, plus what the mastery needs. */
export interface SnowArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  /** Everything lying about the field, for shelter from the wind. */
  things(): Infusable[];
}
interface Swing { x: number; y: number; ang: number; born: number }
interface Cone { x: number; y: number; ang: number; size: number; born: number; seed: number }
interface Snap { x: number; y: number; born: number; seed: number }
interface Bite { target: Fighter; close: number; lastX: number; lastY: number; born: number }
interface Cell { n: number; at: number; x: number; y: number }

interface Side {
  balls: Ball[];
  piles: Pile[];
  machines: Machine[];
  /** Snowplough: scene time the plough can throw another pile. */
  ploughAt?: number;
  swings: Swing[];
  cones: Cone[];
  snaps: Snap[];
  bite: Bite | null;
  pileClock: number;
  blowUntil: number;
  blowHeading: number;
  blowTick: number;
  blowThrow: number;
  cells: Map<string, Cell>;
  /** Remote (unsimulated) blower: where the rider was last frame, to read a heading off. */
  lastX: number;
  lastY: number;
  /** Size (0–1) of the pile on the shovel, 0 when empty. E again throws it. */
  carry: number;
  carryUntil: number;
  walls: Wall[];
  dune: Dune | null;
  drops: Drop[];
  ramAt: number;
  /** Final Winter: how grown the ice on us is (null: none). */
  rime: number | null;
  spikes: Spike[];
  pours: Pour[];
  cocoaAt: number;
  /** A replica: the ice balls' relay came before the throw's own replay. */
  iceSaid: number;
}

const makeSide = (): Side => ({
  balls: [], piles: [], machines: [], swings: [], cones: [], snaps: [], bite: null,
  pileClock: 0, blowUntil: 0, blowHeading: 0, blowTick: 0, blowThrow: 0, cells: new Map(),
  lastX: NaN, lastY: NaN, carry: 0, carryUntil: 0, walls: [], dune: null, drops: [], ramAt: 0,
  rime: null, spikes: [], pours: [], cocoaAt: 0, iceSaid: 0,
});

interface TimedSlow { s: number; until: number }
interface Victim {
  /** Whose snow this is: the Snow side that is chilling and slowing this fighter. */
  by: Owner;
  chill: number;
  chillTick: number;
  sentChill: number;
  sentAt: number;
  slows: TimedSlow[];
  blowUntil: number;
  slushUntil: number;
  bittenUntil: number;
  /** Deep Freeze: solid ice until then. */
  frozenUntil?: number;
  man?: Snowman | null;
  manSafeUntil: number;
  manRollAt: number;
  /** When they were last out of the wind (it bites harder the longer they stay in it). */
  shelteredAt: number;
  lastX: number;
  lastY: number;
  speed: number;
}

/**
 * Snow — a snowman in a beanie and scarf. See `src/elements/snow.ts` for the five keys.
 *
 * - **Blizzard** (passive) — light snow over the whole arena while a Snow fights. Anyone the Snow
 *   is fighting builds *chill* while they stand still or crawl, and thaws it by moving at their
 *   normal speed; over 20% chill they take damage that climbs with it. Snow piles drift up around
 *   the floor every few seconds and keep growing.
 * - **Snowball** — swells as it flies: farther = bigger, harder, slower.
 * - **Shovel** — a melee swing. Scoop a pile on the way and it throws a cone of wet snow sized by
 *   the pile; wet snow also refills snow machines.
 * - **Snowblow** — 5s riding a snowblower that skates after the cursor, chewing and slowing whoever
 *   it runs into and throwing snow out of its chute; snow thrown in one place piles up.
 * - **Snow Machine** — up to 3 slowing auras, 5s each, then 3s dark before they fade.
 * - **Frost's Bite** — fangs above and below the enemy that close as they move; when they shut, a
 *   heavy bite and 8s of every slow on them counting 1.5×.
 *
 * Upgrades: **Iceball** (a throw by a pile uses it up for three hard, fading balls), **Snow Fort** (`SnowForts`),
 * **Snow Dunes** (a pile ridden over is pushed ahead as a cone; ramming a wall brings piles down), **Snow Sprayer**
 * (turning jets) and **Final Winter** (icicles that grow during Frost's Bite, then fly).
 * Mastery: **Black Blizzard** (`SnowStorm`: wind, shelter, and victims packed into snowmen) and **Cocoa Shock** (C).
 *
 * Online the owner's sim decides every hit, every pile and every slow (slows reach the other
 * machine through the mirrored speed multiplier). What it cannot derive travels as `snow-*`
 * pseudo-casts (see `replayNet`). Invasion: the player's Snow works on husks through
 * `Fighter.snowSlowMult`.
 */
export class SnowKit implements KitModule {
  readonly id = SNOW_ELEMENT_ID;
  private api: SnowArenaApi;
  private readonly forts: SnowForts;
  private readonly storm: Record<Owner, SnowStorm> = { player: new SnowStorm(), npc: new SnowStorm() };
  private windSentAt = -9999;
  private spaceWas = false;
  private darkA = 0;
  private readonly pcol: SnowColorFn;
  private readonly ncol: SnowColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private screenGfx: Phaser.GameObjects.Graphics | null = null;
  /** Over every rig: the snowman a victim is packed into covers their hat too. */
  private trapGfx: Phaser.GameObjects.Graphics | null = null;
  private flakes: BlizzardFlake[] = [];
  private blizzardA = 0;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private slowed = new Set<Fighter>();
  private t = 0;

  constructor(api: SnowArenaApi) {
    this.api = api;
    const kit = this;
    this.forts = new SnowForts({
      get now() { return kit.now; },
      get bounds() { return api.bounds; },
      get projectiles() { return api.projectiles; },
      get online() { return api.isOnline; },
      get allied() { return api.isInvasion; },
      walls: (o) => kit.side(o).walls,
      fighter: (o) => kit.fighter(o),
      foesOf: (o) => (api.isInvasion ? api.enemies.filter((f) => kit.alive(f)) : kit.targetsOf(o)),
      send: (id) => { if (api.isOnline) api.broadcast(id); },
      crumbled: (o, w) => {
        for (const k of [-0.35, 0, 0.35]) kit.side(o).snaps.push({ x: w.x + Math.cos(w.ang) * w.len * k, y: w.y + Math.sin(w.ang) * w.len * k, born: kit.now, seed: w.seed + k });
        kit.sfx(o, 'ice-shatter', w.x, 0.8, 0.6);
      },
      sfx: (name, x, rate, volume) => { Sfx.playAt(name, x, { rate, volume }); },
    });
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): SnowColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  /** Coordinates off the wire: a duel's other machine sees the arena flipped, a co-op ally does not. */
  private mirrorX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }
  private mirrorAng(a: number): number { return this.api.isInvasion ? a : Math.PI - a; }

  private isSnow(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === SNOW_ELEMENT_ID : this.api.npcElementId === SNOW_ELEMENT_ID;
  }

  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isSnow(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasCocoa(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === SNOW_COCOA_ID;
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player') this.api.addMasteryStat(key, n); }

  private focus(owner: Owner, name: 'avalanche' | 'snowplough' | 'deep-freeze'): boolean {
    return this.api.hasFocus(owner, `snow-${name}`);
  }
  /** How grown a snowball is, 0 to 1. */
  private ballK(owner: Owner, ball: Ball): number {
    return Math.min(1, ball.traveled / BALL_RANGE * (this.focus(owner, 'avalanche') ? AVALANCHE_GROW : 1));
  }
  private ballR(owner: Owner, ball: Ball): number {
    if (ball.ice) return ICE_R;
    return BALL_R0 + (BALL_R1 - BALL_R0) * this.ballK(owner, ball) + (ball.pile ? 5 + 7 * ball.pile : 0);
  }
  private ballDmg(owner: Owner, ball: Ball): number {
    const mult = this.focus(owner, 'snowplough') ? PLOUGH_BALL_MULT : this.focus(owner, 'deep-freeze') ? FREEZE_BALL_MULT : 1;
    if (ball.ice) return (ICE_DMG0 + (ICE_DMG1 - ICE_DMG0) * Math.min(1, ball.traveled / BALL_RANGE)) * mult;
    return (BALL_DMG0 + (BALL_DMG1 - BALL_DMG0) * this.ballK(owner, ball)) * mult + (ball.pile ? AVALANCHE_BONUS(ball.pile) : 0);
  }
  private blowMs(owner: Owner): number { return this.focus(owner, 'snowplough') ? PLOUGH_MS : BLOW_MS; }
  private machineCap(owner: Owner): number { return this.focus(owner, 'snowplough') ? PLOUGH_MACHINES : MACHINE_CAP; }
  private litMs(owner: Owner): number { return this.focus(owner, 'deep-freeze') ? FREEZE_LIT_MS : MACHINE_LIT_MS; }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  /** Something the other machine has to be told (we are the owner, and there is another machine). */
  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && (!this.api.isInvasion || SHARED_RELAY.test(id))) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Snow hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private victim(f: Fighter, by: Owner): Victim {
    let v = this.victims.get(f);
    if (!v) {
      v = {
        by, chill: 0, chillTick: 0, sentChill: 0, sentAt: 0, slows: [], blowUntil: 0, slushUntil: 0,
        bittenUntil: 0, lastX: f.x, lastY: f.y, speed: 0, manSafeUntil: 0, manRollAt: 0, shelteredAt: this.now,
      };
      this.victims.set(f, v);
    }
    v.by = by;
    return v;
  }

  private addSlow(owner: Owner, t: Fighter, s: number, ms: number): void {
    if (!this.simulates(owner)) return;
    const v = this.victim(t, owner);
    v.slows.push({ s, until: this.now + ms });
    if (v.slows.length > SLOW_ENTRIES) {
      v.slows.sort((a, b) => b.s - a.s);
      v.slows.length = SLOW_ENTRIES;
    }
  }

  private addChill(owner: Owner, t: Fighter, amount: number): void {
    if (!this.simulates(owner)) return;
    const v = this.victim(t, owner);
    v.chill = Math.min(CHILL_MAX, v.chill + amount);
  }

  /** In the cone from (x, y) along `ang`, `len` long and `half` radians either side. */
  private inCone(px: number, py: number, x: number, y: number, ang: number, len: number, half: number, pad = 0): boolean {
    const d = Math.hypot(px - x, py - y);
    if (d > len + pad) return false;
    if (d < pad) return true;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(py - y, px - x) - ang)) <= half + Math.asin(Math.min(1, pad / Math.max(d, 1)));
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  // ── Slow maths ─────────────────────────────────────────────────────────────

  /** The slow fraction (0 … cap) everything Snow has on `f` adds up to, with diminishing stacks. */
  private combinedSlow(f: Fighter, v: Victim): number {
    const now = this.now;
    if (v.man || now < (v.frozenUntil ?? 0)) return 1;
    const parts: number[] = [];
    for (const s of v.slows) if (now < s.until) parts.push(s.s);
    for (const m of this.side(v.by).machines) {
      if (now < m.litUntil && Math.hypot(f.x - m.x, f.y - m.y) <= splashOf(this.fighter(v.by), MACHINE_AURA_R) + this.bodyR(f) * 0.5) parts.push(MACHINE_SLOW);
    }
    if (now < v.blowUntil) parts.push(BLOW_SLOW);
    if (!parts.length) return 0;
    parts.sort((a, b) => b - a);
    let keep = 1;
    for (let i = 0; i < parts.length; i++) keep *= 1 - parts[i] * Math.pow(SLOW_DECAY, i);
    let total = Math.min(SLOW_CAP, 1 - keep);
    if (now < v.bittenUntil) total = Math.min(BITE_CAP, total * BITE_AMP);
    return total;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  doSnowball(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatar(owner);
    av?.play('punch', ang);
    const from = av ? av.castHand() : { x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22 };
    const s = this.side(owner);
    if (this.simulates(owner)) {
      const pile = this.up(owner, 'click') ? this.icePile(owner) : null;
      if (pile) {
        this.takePile(owner, pile);
        this.throwIce(owner, from.x, from.y, ang);
        this.relay(owner, `snow-ice:${ang.toFixed(3)}`);
        return;
      }
    } else if (this.now - s.iceSaid < 250) { s.iceSaid = 0; return; }
    s.balls.push({
      x: from.x, y: from.y, vx: Math.cos(ang) * BALL_SPEED, vy: Math.sin(ang) * BALL_SPEED,
      traveled: 0, seed: Math.random() * 10, rot: 0, trail: [],
    });
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.35);
  }

  /** The nearest pile close enough to pack ice balls from. */
  private icePile(owner: Owner): Pile | null {
    const f = this.fighter(owner);
    const gap = (p: Pile): number => Math.hypot(p.x - f.x, p.y - f.y) - pileR(p.size);
    return this.side(owner).piles.filter((p) => gap(p) <= ICE_REACH).sort((a, b) => gap(a) - gap(b))[0] ?? null;
  }

  private throwIce(owner: Owner, x: number, y: number, ang: number): void {
    for (let i = 0; i < ICE_COUNT; i++) {
      const a = ang + (i - (ICE_COUNT - 1) / 2) * ICE_SPREAD;
      this.side(owner).balls.push({ x, y, vx: Math.cos(a) * ICE_SPEED, vy: Math.sin(a) * ICE_SPEED, traveled: 0, seed: Math.random() * 10, rot: i, trail: [], ice: true });
    }
    this.sfx(owner, 'ice-shard', x, 1.2, 0.5);
  }

  /**
   * E. Empty-handed: a swing that hurts and scoops up the biggest pile in reach onto the shovel.
   * Carrying a pile: E again throws it as a cone of wet snow at the cursor.
   */
  doShovel(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (s.carry > 0) {
      this.avatar(owner)?.play('punch', ang);
      if (!this.simulates(owner)) return; // the cone arrives as `snow-cone`
      const size = s.carry;
      s.carry = 0;
      this.throwCone(owner, f.x, f.y, ang, size);
      this.relay(owner, `snow-cone:${Math.round(f.x)}:${Math.round(f.y)}:${ang.toFixed(3)}:${Math.round(size * 100)}`);
      return;
    }
    this.avatar(owner)?.play('sweep', ang);
    s.swings.push({ x: f.x, y: f.y, ang, born: this.now });
    this.sfx(owner, 'slash', f.x, 0.8, 0.5);
    if (!this.simulates(owner)) return; // the owner tells us whether a pile came up (`snow-carry`)

    for (const t of this.targetsOf(owner)) {
      if (this.inCone(t.x, t.y, f.x, f.y, ang, SHOVEL_REACH, SHOVEL_HALF, this.bodyR(t))) this.hit(owner, t, SHOVEL_DMG);
    }
    const pile = this.pileInReach(owner, ang);
    if (!pile) return;
    this.takePile(owner, pile);
    this.startCarry(owner, pile.size);
    this.relay(owner, `snow-carry:${Math.round(pile.size * 100)}`);
    // The throw is the recast: it must not wait out the swing's cooldown.
    f.resetCooldown(SNOW_ID.shovel);
  }

  private startCarry(owner: Owner, size: number): void {
    const s = this.side(owner);
    s.carry = Math.max(0.05, size);
    s.carryUntil = this.now + CARRY_MS;
    this.sfx(owner, 'land', this.fighter(owner).x, 1.2, 0.5);
  }

  /** The biggest pile whose edge is in reach, roughly in front of `ang` (or underfoot). */
  private pileInReach(owner: Owner, ang: number | null): Pile | null {
    const f = this.fighter(owner);
    let pile: Pile | null = null;
    for (const p of this.side(owner).piles) {
      const d = Math.hypot(p.x - f.x, p.y - f.y) - pileR(p.size);
      if (d > SCOOP_REACH) continue;
      if (ang !== null) {
        const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - f.y, p.x - f.x) - ang));
        if (d > 8 && off > SHOVEL_HALF + 0.5) continue;
      }
      if (!pile || p.size > pile.size) pile = p;
    }
    return pile;
  }

  /** Carried too long: the snow slides off the shovel back onto the floor at our feet. */
  private tickCarry(owner: Owner, live: boolean): void {
    const s = this.side(owner);
    if (s.carry <= 0) return;
    if (live && this.now < s.carryUntil) return;
    const size = s.carry;
    s.carry = 0;
    if (!live || !this.simulates(owner)) return;
    const f = this.fighter(owner);
    this.addPile(owner, f.x, f.y + 18, size * 0.8);
  }

  /** Wet snow from a scooped pile of `size` (0–1): damage, a slow, and fuel for any machine it covers. */
  private throwCone(owner: Owner, x: number, y: number, ang: number, size: number): void {
    const s = this.side(owner);
    s.cones.push({ x, y, ang, size, born: this.now, seed: Math.random() * 10 });
    this.sfx(owner, 'splash', x, 0.75, 0.6);
    const len = coneLen(size);
    const half = coneHalf(size);
    for (const m of s.machines) {
      if (!this.inCone(m.x, m.y, x, y, ang, len, half, 18)) continue;
      this.refill(owner, m);
    }
    if (this.up(owner, 'e')) for (const w of s.walls) if (this.inCone(w.x, w.y, x, y, ang, len, half, w.len * 0.4)) this.forts.mend(w);
    if (!this.simulates(owner)) return;
    if (this.up(owner, 'e')) this.packWall(owner, x, y, ang, len, half, size);
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(t.x, t.y, x, y, ang, len, half, this.bodyR(t))) continue;
      this.stat(owner, 'coneHits');
      this.hit(owner, t, coneDmg(size) * (this.focus(owner, 'avalanche') ? AVALANCHE_CONE_MULT : 1));
      this.addSlow(owner, t, coneSlow(size), coneSlowMs(size));
      this.victim(t, owner).slushUntil = this.now + coneSlowMs(size);
      this.addChill(owner, t, CHILL_CONE(size));
    }
  }

  /** Snow Fort: the nearest pile the wet snow lands on becomes a wall across the throw. */
  private packWall(owner: Owner, x: number, y: number, ang: number, len: number, half: number, size: number): void {
    const far = (p: Pile): number => Math.hypot(p.x - x, p.y - y);
    const pile = this.side(owner).piles.filter((p) => far(p) > 20 && this.inCone(p.x, p.y, x, y, ang, len, half, pileR(p.size) * 0.6)).sort((a, b) => far(a) - far(b))[0];
    if (!pile) return;
    this.takePile(owner, pile);
    const total = Math.min(1, size + pile.size);
    const w = this.forts.build(owner, pile.x, pile.y, Math.atan2(pile.y - y, pile.x - x) + Math.PI / 2, total);
    this.relay(owner, `snow-wall:${w.id}:${Math.round(w.x)}:${Math.round(w.y)}:${w.ang.toFixed(3)}:${Math.round(total * 100)}`);
  }

  private refill(owner: Owner, m: Machine): void {
    const now = this.now;
    m.litUntil = now + this.litMs(owner);
    m.fadeUntil = m.litUntil + MACHINE_DARK_MS;
    this.sfx(owner, 'status-freeze', m.x, 1.2, 0.4);
  }

  doSnowblow(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    s.blowUntil = this.now + this.blowMs(owner);
    s.blowHeading = Math.atan2(ty - f.y, tx - f.x);
    s.blowTick = 0;
    s.blowThrow = 0;
    s.lastX = f.x;
    s.lastY = f.y;
    this.avatar(owner)?.play('dash', s.blowHeading);
    this.sfx(owner, 'skate', f.x, 0.7, 0.6);
  }

  doMachine(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const d = Math.hypot(tx - f.x, ty - f.y);
    const k = d > MACHINE_PLACE ? MACHINE_PLACE / d : 1;
    const p = this.clampToArena(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k);
    const now = this.now;
    // At the cap (three, as a rule) a new one retires the oldest.
    while (s.machines.length >= this.machineCap(owner)) s.machines.shift();
    const lit = now + this.litMs(owner);
    s.machines.push({ x: p.x, y: p.y, litUntil: lit, fadeUntil: lit + MACHINE_DARK_MS, born: now, seed: Math.random() * 10, jetTick: 0, pileTick: 0 });
    this.avatar(owner)?.play('slam', Math.atan2(p.y - f.y, p.x - f.x));
    this.sfx(owner, 'stone-rise', p.x, 1.5, 0.45);
  }

  doBite(owner: Owner, tx: number, ty: number): void {
    const t = this.nearestTarget(owner, tx, ty);
    if (!t) {
      if (this.simulates(owner)) this.fighter(owner).resetCooldown(SNOW_ID.bite);
      return;
    }
    this.side(owner).bite = { target: t, close: 0, lastX: t.x, lastY: t.y, born: this.now };
    if (this.up(owner, 'q')) {
      // Ice still on us from the last one goes first.
      if (this.simulates(owner)) this.releaseRime(owner);
      this.side(owner).rime = 0;
    }
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'ice-wall', t.x, 0.7, 0.6);
  }

  private snapBite(owner: Owner): void {
    const s = this.side(owner);
    const b = s.bite;
    if (!b) return;
    s.bite = null;
    s.snaps.push({ x: b.target.x, y: b.target.y, born: this.now, seed: Math.random() * 10 });
    this.sfx(owner, 'trap-snap', b.target.x, 0.8, 0.8);
    if (!this.simulates(owner) || !this.alive(b.target)) return;
    this.hit(owner, b.target, this.focus(owner, 'deep-freeze') ? FREEZE_BITE_DMG : BITE_DMG);
    this.victim(b.target, owner).bittenUntil = this.now + BITE_AMP_MS;
    this.stat(owner, 'bites');
    this.relay(owner, 'snow-bit');
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.snowSlowMult = 1;
    this.slowed.clear();
    this.forts.reset();
    this.storm.player.reset();
    this.storm.npc.reset();
    this.darkA = 0;
    this.windSentAt = -9999;
    this.spaceWas = false;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.victims.clear();
    this.t = 0;
    this.blizzardA = 0;
    this.flakes = [];
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.airGfx, this.screenGfx, this.trapGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.screenGfx = this.trapGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.trapGfx) this.trapGfx = scene.add.graphics().setDepth(8.4);
    if (!this.screenGfx) this.screenGfx = scene.add.graphics().setDepth(30).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SnowAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSnow('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSnow('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSnow('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSnow('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isSnow('player') || this.isSnow('npc')) return false;
    if (this.victims.size || this.slowed.size || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.balls.length || s.piles.length || s.machines.length || s.cones.length || s.bite || s.carry > 0
        || s.walls.length || s.drops.length || s.spikes.length || s.dune || s.rime !== null;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx || this.airGfx || this.screenGfx) {
        for (const g of [this.groundGfx, this.airGfx, this.screenGfx, this.trapGfx]) g?.destroy();
        this.groundGfx = this.airGfx = this.screenGfx = this.trapGfx = null;
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const live = this.isSnow(owner) && this.alive(this.fighter(owner));
      this.tickPiles(owner, dt, live);
      this.tickCarry(owner, live);
      this.tickBalls(owner, dt);
      this.tickBlower(owner, dt, live);
      this.tickMachines(owner, dt);
      this.tickBite(owner);
      this.tickDune(owner, dt);
      this.tickDrops(owner);
      this.tickRime(owner, dt, live);
      this.tickSpikes(owner, dt);
      this.tickWind(owner, live);
      this.tickEffects(owner);
    }
    this.forts.update(dt);
    this.tickVictims(dt);
    this.tickMash();
    this.draw(dt);
    this.updateAvatars(delta);
  }

  private tickPiles(owner: Owner, dt: number, live: boolean): void {
    const s = this.side(owner);
    for (const p of s.piles) {
      p.size = Math.min(1, p.size + PILE_GROW_PER_S * dt);
      p.bump = Math.max(0, p.bump - dt * 3);
    }
    if (!live || !this.simulates(owner)) return;
    s.pileClock += dt * 1000;
    if (s.pileClock < (this.focus(owner, 'avalanche') ? AVALANCHE_PILE_MS : PILE_EVERY_MS)) return;
    s.pileClock = 0;
    if (s.piles.length >= PILE_CAP) return;
    // Somewhere on the floor, away from the other piles and from both fighters' feet.
    const b = this.api.bounds;
    for (let tries = 0; tries < 12; tries++) {
      const x = Phaser.Math.Between(b.left + 60, b.right - 60);
      const y = Phaser.Math.Between(b.top + 60, b.bottom - 60);
      if (s.piles.some((p) => Math.hypot(p.x - x, p.y - y) < 90)) continue;
      if ([this.api.player, this.api.npc].some((f) => this.alive(f) && Math.hypot(f.x - x, f.y - y) < 70)) continue;
      this.addPile(owner, x, y, PILE_START);
      return;
    }
  }

  private addPile(owner: Owner, x: number, y: number, size: number): Pile {
    const p: Pile = { x, y, size, born: this.now, seed: Math.random() * 10, bump: 0 };
    this.side(owner).piles.push(p);
    this.relay(owner, `snow-pile:${Math.round(x)}:${Math.round(y)}:${Math.round(size * 100)}`);
    return p;
  }

  private tickBalls(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const sim = this.simulates(owner);
    const b = this.api.bounds;
    for (let i = s.balls.length - 1; i >= 0; i--) {
      const ball = s.balls[i];
      const step = Math.hypot(ball.vx, ball.vy) * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.traveled += step;
      ball.rot += dt * 9;
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 6) ball.trail.pop();
      if (!ball.pile && !ball.ice && this.focus(owner, 'avalanche')) this.swallowPile(owner, ball);
      const k = this.ballK(owner, ball);
      const r = this.ballR(owner, ball);
      let done = ball.traveled >= BALL_RANGE || ball.x < b.left || ball.x > b.right || ball.y < b.top || ball.y > b.bottom;
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - ball.x, t.y - ball.y) > r + this.bodyR(t)) continue;
          if (sim) {
            this.hit(owner, t, this.ballDmg(owner, ball));
            const far = Math.min(1, ball.traveled / BALL_RANGE);
            this.addSlow(owner, t, ball.ice ? ICE_SLOW0 + (ICE_SLOW1 - ICE_SLOW0) * far : BALL_SLOW0 + (BALL_SLOW1 - BALL_SLOW0) * k, BALL_SLOW_MS);
            this.addChill(owner, t, ball.ice ? ICE_CHILL0 + (ICE_CHILL1 - ICE_CHILL0) * far : CHILL_BALL0 + (CHILL_BALL1 - CHILL_BALL0) * k);
            this.stat(owner, 'ballHits');
          }
          s.snaps.push({ x: ball.x, y: ball.y, born: this.now - BITE_SNAP_MS * 0.55, seed: ball.seed });
          this.sfx(owner, 'projectile-impact', ball.x, 1.4, 0.4);
          done = true;
          break;
        }
      }
      if (done) s.balls.splice(i, 1);
    }
  }

  /** Avalanche: a ball that rolls over one of its owner's piles takes it along, once. A replica's pile goes by `snow-pg`. */
  private swallowPile(owner: Owner, ball: Ball): void {
    const s = this.side(owner);
    const pile = s.piles.find((p) => Math.hypot(p.x - ball.x, p.y - ball.y) <= pileR(p.size));
    if (!pile) return;
    ball.pile = Math.max(0.05, pile.size);
    this.sfx(owner, 'land', ball.x, 1.3, 0.4);
    if (this.simulates(owner)) this.takePile(owner, pile);
  }

  private takePile(owner: Owner, pile: Pile): void {
    const s = this.side(owner);
    s.piles.splice(s.piles.indexOf(pile), 1);
    this.relay(owner, `snow-pg:${Math.round(pile.x)}:${Math.round(pile.y)}`);
  }

  /** A pile under the auger: Snowplough throws it ahead as a cone of wet snow, Snow Dunes pushes it along as one. */
  private ploughPile(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    if (this.now < (s.ploughAt ?? 0)) return;
    const pile = s.piles.find((p) => Math.hypot(p.x - x, p.y - y) <= pileR(p.size) + BLOW_BITE_R);
    if (!pile) return;
    s.ploughAt = this.now + PLOUGH_GAP_MS;
    this.takePile(owner, pile);
    if (this.up(owner, 'r')) {
      this.startDune(owner, pile.size);
      this.relay(owner, `snow-dune:${Math.round(pile.size * 100)}`);
    }
    if (!this.focus(owner, 'snowplough')) return;
    this.throwCone(owner, x, y, s.blowHeading, pile.size);
    this.relay(owner, `snow-cone:${Math.round(x)}:${Math.round(y)}:${s.blowHeading.toFixed(3)}:${Math.round(pile.size * 100)}`);
  }

  private tickBlower(owner: Owner, dt: number, live: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    if (now >= s.blowUntil) return;
    if (!live) { s.blowUntil = 0; return; }
    // Steering.
    if (this.simulates(owner)) {
      let aimX: number;
      let aimY: number;
      if (owner === 'player') {
        const ptr = this.api.pointer;
        aimX = ptr.worldX;
        aimY = ptr.worldY;
      } else {
        const t = this.nearestTarget('npc', f.x, f.y) ?? this.api.player;
        // Snow Dunes: by way of a pile, if one is on the way.
        const via = s.dune ? null : this.npcDunePile(t);
        aimX = (via ?? t).x;
        aimY = (via ?? t).y;
      }
      const want = Math.atan2(aimY - f.y, aimX - f.x);
      const diff = Phaser.Math.Angle.Wrap(want - s.blowHeading);
      const turn = BLOW_TURN * (this.focus(owner, 'snowplough') ? PLOUGH_TURN : 1) * dt;
      s.blowHeading += Phaser.Math.Clamp(diff, -turn, turn);
      if (owner === 'npc') {
        // The bot is locked while it rides (`locksNpc`); the kit drives its body instead.
        const body = f.body as Phaser.Physics.Arcade.Body | null;
        const sp = f.speed * BLOW_SPEED * f.snowSlowMult;
        body?.setVelocity(Math.cos(s.blowHeading) * sp, Math.sin(s.blowHeading) * sp);
      }
    } else if (Number.isFinite(s.lastX)) {
      // Someone else's rider: read the heading off how the replica moved.
      const dx = f.x - s.lastX;
      const dy = f.y - s.lastY;
      if (Math.hypot(dx, dy) > 0.6) s.blowHeading = Math.atan2(dy, dx);
    }
    s.lastX = f.x;
    s.lastY = f.y;

    const noseX = f.x + Math.cos(s.blowHeading) * BLOW_NOSE;
    const noseY = f.y + Math.sin(s.blowHeading) * BLOW_NOSE;
    if (this.simulates(owner)) {
      if (this.focus(owner, 'snowplough') || this.up(owner, 'r')) this.ploughPile(owner, noseX, noseY);
      if (this.up(owner, 'r')) this.ram(owner, noseX, noseY);
    }
    // The auger.
    s.blowTick += dt * 1000;
    if (s.blowTick >= BLOW_TICK_MS) {
      s.blowTick -= BLOW_TICK_MS;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - noseX, t.y - noseY) > BLOW_BITE_R + this.bodyR(t)) continue;
        if (this.simulates(owner)) {
          this.hit(owner, t, BLOW_DPS * (BLOW_TICK_MS / 1000));
          this.stat(owner, 'blowHits');
          this.addChill(owner, t, CHILL_BLOW_PER_S * (BLOW_TICK_MS / 1000));
          this.victim(t, owner).blowUntil = now + 400;
        }
      }
    }
    // The chute throws snow out to the right; where it keeps landing, it piles up.
    s.blowThrow += dt * 1000;
    if (s.blowThrow >= BLOW_THROW_MS) {
      s.blowThrow -= BLOW_THROW_MS;
      if (this.simulates(owner)) {
        const side = s.blowHeading + Math.PI / 2;
        const d = BLOW_THROW_DIST + (Math.random() - 0.5) * 24;
        const p = this.clampToArena(f.x + Math.cos(side) * d, f.y + Math.sin(side) * d, 30);
        this.landSnow(owner, p.x, p.y);
      }
    }
  }

  private startDune(owner: Owner, size: number): void {
    const f = this.fighter(owner), s = this.side(owner);
    s.dune = { x: f.x, y: f.y, ang: s.blowHeading, size: Math.max(size, s.dune?.size ?? 0), until: this.now + DUNE_MS, tick: 0 };
    this.sfx(owner, 'quake', f.x, 1.5, 0.35);
  }

  /** Snow Dunes: the edge of the arena or our own fort, met at full speed. It throws us back and shakes the sky loose. */
  private ram(owner: Owner, x: number, y: number): void {
    const s = this.side(owner), b = this.api.bounds, now = this.now;
    if (now < s.ramAt) return;
    const hx = Math.cos(s.blowHeading), hy = Math.sin(s.blowHeading);
    let n: Pt | null = null;
    if (x < b.left + 4 && hx < -0.2) n = { x: 1, y: 0 };
    else if (x > b.right - 4 && hx > 0.2) n = { x: -1, y: 0 };
    else if (y < b.top + 4 && hy < -0.2) n = { x: 0, y: 1 };
    else if (y > b.bottom - 4 && hy > 0.2) n = { x: 0, y: -1 };
    if (!n) for (const o of BOTH) for (const w of this.side(o).walls) {
      if (this.forts.away(w, x, y) > 6) continue;
      const nx = -Math.sin(w.ang), ny = Math.cos(w.ang), d = nx * hx + ny * hy > 0 ? -1 : 1;
      n = { x: nx * d, y: ny * d };
    }
    if (!n) return;
    s.ramAt = now + RAM_GAP_MS;
    const into = hx * n.x + hy * n.y;
    s.blowHeading = Math.atan2(hy - 2 * into * n.y, hx - 2 * into * n.x);
    this.sfx(owner, 'stone-slam', x, 1.1, 0.7);
    this.api.scene.cameras.main.shake(140, 0.004);
    const foe = this.nearestTarget(owner, x, y);
    for (let i = 0; i < RAM_PILES; i++) {
      // One comes down on whoever is near the crash; the rest where they please.
      const on = i === 0 && foe && Math.hypot(foe.x - x, foe.y - y) < RAM_SPREAD * 1.4;
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * (RAM_SPREAD - 40);
      const p = on ? this.clampToArena(foe.x, foe.y, 30) : this.clampToArena(x + n.x * 50 + Math.cos(a) * d, y + n.y * 50 + Math.sin(a) * d, 40);
      this.addDrop(owner, p.x, p.y, DROP_MS + i * 130);
      this.relay(owner, `snow-drop:${Math.round(p.x)}:${Math.round(p.y)}:${DROP_MS + i * 130}`);
    }
  }

  private addDrop(owner: Owner, x: number, y: number, ms: number): void {
    this.side(owner).drops.push({ x, y, size: DROP_SIZE, at: this.now + ms, seed: Math.random() * 10 });
  }

  private tickDrops(owner: Owner): void {
    const s = this.side(owner), now = this.now;
    for (const d of s.drops.filter((q) => now >= q.at)) {
      this.sfx(owner, 'land', d.x, 0.7, 0.6);
      s.snaps.push({ x: d.x, y: d.y, born: now - BITE_SNAP_MS * 0.4, seed: d.seed });
      if (!this.simulates(owner)) continue;
      const r = splashOf(this.fighter(owner), pileR(d.size) + 6);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - d.x, t.y - d.y) > r + this.bodyR(t)) continue;
        this.hit(owner, t, DROP_DMG, { aoe: true });
        this.addSlow(owner, t, DROP_SLOW, 1500);
        this.addChill(owner, t, CHILL_BALL1);
      }
      if (s.piles.length >= PILE_CAP + 3) this.takePile(owner, s.piles[0]);
      this.addPile(owner, d.x, d.y, d.size);
    }
    s.drops = s.drops.filter((q) => now < q.at);
  }

  private tickDune(owner: Owner, dt: number): void {
    const s = this.side(owner), d = s.dune, f = this.fighter(owner);
    if (!d) return;
    if (this.now >= d.until) { s.dune = null; return; }
    if (this.now < s.blowUntil) {
      d.ang = s.blowHeading;
      d.x = f.x + Math.cos(d.ang) * BLOW_NOSE;
      d.y = f.y + Math.sin(d.ang) * BLOW_NOSE;
    }
    d.tick += dt * 1000;
    if (d.tick < DUNE_TICK_MS) return;
    d.tick -= DUNE_TICK_MS;
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(t.x, t.y, d.x, d.y, d.ang, duneLen(d.size), DUNE_HALF, this.bodyR(t))) continue;
      this.hit(owner, t, DUNE_DMG);
      this.addSlow(owner, t, DUNE_SLOW, DUNE_TICK_MS + 80);
      this.addChill(owner, t, DUNE_CHILL);
    }
  }

  /** Where jet `i` of a sprayer points now. */
  private jetAng(m: Machine, i: number): number { return m.seed + ((this.now - m.born) / 1000) * JET_TURN + (i / JETS) * Math.PI * 2; }

  /** Snow Sprayer: jets that hurt whoever they sweep over, and now and then leave a pile. */
  private spray(owner: Owner, m: Machine, dt: number): void {
    const s = this.side(owner), r = splashOf(this.fighter(owner), MACHINE_AURA_R);
    m.jetTick += dt * 1000;
    m.pileTick += dt * 1000;
    if (m.jetTick >= JET_TICK_MS) {
      m.jetTick -= JET_TICK_MS;
      for (const t of this.targetsOf(owner)) {
        if (!Array.from({ length: JETS }).some((_, i) => this.inCone(t.x, t.y, m.x, m.y, this.jetAng(m, i), r, JET_HALF, this.bodyR(t) * 0.7))) continue;
        this.hit(owner, t, JET_DMG, { sourceX: m.x, sourceY: m.y });
        this.addSlow(owner, t, JET_SLOW, 700);
        this.addChill(owner, t, JET_CHILL);
      }
    }
    if (m.pileTick < JET_PILE_MS) return;
    m.pileTick = 0;
    if (s.piles.length >= PILE_CAP) return;
    const a = Math.random() * Math.PI * 2, d = 45 + Math.random() * (r - 50), p = this.clampToArena(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 40);
    if (!s.piles.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 50)) this.addPile(owner, p.x, p.y, JET_PILE);
  }

  // ── Final Winter ───────────────────────────────────────────────────────────

  /** Ice grows on us from the cast until the last of Frost's Bite is over, then all of it flies. */
  private tickRime(owner: Owner, dt: number, live: boolean): void {
    const s = this.side(owner);
    if (s.rime === null) return;
    if (!live) { s.rime = null; return; }
    s.rime = Math.min(1, s.rime + (dt * 1000) / RIME_MS);
    let biting = !!s.bite;
    for (const v of this.victims.values()) if (v.by === owner && this.now < v.bittenUntil) biting = true;
    if (!biting && this.simulates(owner)) this.releaseRime(owner);
  }

  private releaseRime(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.rime === null) return;
    const t = this.nearestTarget(owner, f.x, f.y), ang = t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
    this.relay(owner, `snow-ici:${Math.round(s.rime * 100)}:${ang.toFixed(3)}`);
    this.flyRime(owner, s.rime, ang);
  }

  private flyRime(owner: Owner, k: number, ang: number): void {
    const f = this.fighter(owner), s = this.side(owner), n = rimeCount(k);
    s.rime = null;
    for (let i = 0; i < n; i++) {
      const a = ang + (i / n) * Math.PI * 2;
      s.spikes.push({ x: f.x + Math.cos(a) * 24, y: f.y + Math.sin(a) * 24, ang: a, traveled: 0, k, hit: new Set() });
    }
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'ice-shatter', f.x, 0.75, 0.9);
  }

  private tickSpikes(owner: Owner, dt: number): void {
    const s = this.side(owner), b = this.api.bounds, foes = s.spikes.length ? this.targetsOf(owner) : [];
    s.spikes = s.spikes.filter((p) => {
      let to: Fighter | null = null, bd = Infinity;
      for (const t of foes) { const d = Math.hypot(t.x - p.x, t.y - p.y); if (!p.hit.has(t) && d < bd) { bd = d; to = t; } }
      if (to) p.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(Math.atan2(to.y - p.y, to.x - p.x) - p.ang), -SPIKE_TURN * dt, SPIKE_TURN * dt);
      p.x += Math.cos(p.ang) * SPIKE_SPEED * dt;
      p.y += Math.sin(p.ang) * SPIKE_SPEED * dt;
      p.traveled += SPIKE_SPEED * dt;
      for (const t of foes) {
        if (p.hit.has(t) || Math.hypot(t.x - p.x, t.y - p.y) > SPIKE_R + this.bodyR(t)) continue;
        p.hit.add(t);
        this.hit(owner, t, rimeDmg(p.k));
        this.addChill(owner, t, CHILL_BALL0);
        s.snaps.push({ x: p.x, y: p.y, born: this.now - BITE_SNAP_MS * 0.55, seed: p.ang });
        this.sfx(owner, 'ice-shard', p.x, 1.1, 0.4);
      }
      return p.traveled < SPIKE_RANGE && p.x > b.left - 20 && p.x < b.right + 20 && p.y > b.top - 20 && p.y < b.bottom + 20;
    });
  }

  // ── Black Blizzard ─────────────────────────────────────────────────────────

  private tickWind(owner: Owner, live: boolean): void {
    const st = this.storm[owner];
    if (!live || !this.mastered(owner)) { st.wind = null; return; }
    if (st.wind === null && this.simulates(owner)) { st.wind = Math.floor(Math.random() * 8) * Math.PI / 4; if (owner === 'player') this.windSentAt = -9999; }
    if (st.wind === null) return;
    st.look(this.now, () => this.api.things());
    if (owner === 'player' && this.now - this.windSentAt > 4000) { this.windSentAt = this.now; this.relay(owner, `snow-wind:${st.wind.toFixed(3)}`); }
  }

  /** Whatever gives shelter from this side's wind, both sides' snow included. Walls are long, so they are asked apart. */
  private covers(owner: Owner): Cover[] {
    const own: Cover[] = [];
    for (const o of BOTH) {
      for (const p of this.side(o).piles) if (p.size >= COVER_PILE) own.push({ x: p.x, y: p.y, r: pileR(p.size) });
      for (const m of this.side(o).machines) own.push({ x: m.x, y: m.y, r: 18 });
    }
    return this.storm[owner].covers(own);
  }

  private sheltered(owner: Owner, f: Fighter, covers: Cover[]): boolean {
    const st = this.storm[owner];
    if (st.wind === null) return false;
    if (st.sheltered(f, covers)) return true;
    const x = f.x - Math.cos(st.wind) * leeLen(30), y = f.y - Math.sin(st.wind) * leeLen(30);
    return BOTH.some((o) => this.side(o).walls.some((w) => this.forts.crosses(w, f.x, f.y, x, y, 4)));
  }

  /** Very cold: every half second there is a chance the snow closes over them. */
  private rollSnowman(owner: Owner, f: Fighter, v: Victim): void {
    const now = this.now;
    if (v.chill < MAN_AT || now < v.manRollAt || now < v.manSafeUntil || now < (v.frozenUntil ?? 0) || f.unstoppable) return;
    v.manRollAt = now + MAN_ROLL_MS;
    if (Math.random() < MAN_P0 + (MAN_P1 - MAN_P0) * ((v.chill - MAN_AT) / (CHILL_MAX - MAN_AT))) this.packSnowman(owner, f, v);
  }

  private packSnowman(owner: Owner, f: Fighter, v: Victim): void {
    const me = f === this.api.player;
    // The other machine holds its own body, and says when it is out (`snow-so`); the extra second is for the wire.
    const ms = me ? MAN_MAX_MS : f.netGhost ? MAN_MAX_MS + 1000 : f === this.api.npc ? manBotMs(this.api.npcLevel) : MAN_HUSK_MS;
    v.man = { born: this.now, until: this.now + ms, presses: 0, lastPress: -9999, hold: 0, bound: 0 };
    this.sfx(owner, 'status-freeze', f.x, 0.6, 0.9);
    if (f.netGhost) { this.relay(owner, 'snow-sm'); return; }
    if (me) this.spaceWas = true; // a dodge already held does not count
    f.applyDisarm(ms);
    v.man.hold = Date.now() + ms;
    f.stunnedUntil = Math.max(f.stunnedUntil, v.man.hold);
    if (!me) { v.man.bound = this.now + ms; f.earthStunnedUntil = Math.max(f.earthStunnedUntil, v.man.bound); }
  }

  /** Out of the snow: hammered through, melted, or it gave way. */
  private freeSnowman(f: Fighter, v: Victim): void {
    const m = v.man;
    if (!m) return;
    v.man = null;
    v.manSafeUntil = this.now + MAN_SAFE_MS;
    v.chill = Math.min(v.chill, MAN_CHILL_AFTER);
    this.side(v.by).snaps.push({ x: f.x, y: f.y, born: this.now, seed: m.born });
    Sfx.playAt('ice-shatter', f.x, { rate: 1.2, volume: 0.7 });
    if (m.hold) {
      if (f.stunnedUntil <= m.hold) f.stunnedUntil = 0;
      if (f.disarmedUntil <= m.hold) f.disarmedUntil = 0;
      if (f.earthStunnedUntil <= m.bound) f.earthStunnedUntil = 0;
    }
    if (f === this.api.player && this.api.isOnline && !this.api.isInvasion && !this.simulates(v.by)) this.api.broadcast('snow-so');
  }

  /** The player, in a snowman: every fresh press of Space cracks it. */
  private tickMash(): void {
    const p = this.api.player, v = this.victims.get(p), down = this.api.spaceKey.isDown;
    if (v?.man && down && !this.spaceWas) {
      v.man.presses++;
      v.man.lastPress = this.now;
      Sfx.playAt('ice-shard', p.x, { rate: 0.8 + v.man.presses * 0.05, volume: 0.5 });
      if (v.man.presses >= MAN_PRESSES) this.freeSnowman(p, v);
    }
    this.spaceWas = down;
  }

  // ── Cocoa Shock (C) ────────────────────────────────────────────────────────

  /** Pour it: whoever it lands on loses their chill, and is hurt by how much that was. */
  doCocoa(owner: Owner, tx: number, ty: number): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.hasCocoa(owner) || !this.alive(f) || this.now < s.cocoaAt || this.now < s.blowUntil) return false;
    s.cocoaAt = this.now + COCOA_CD_MS;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.pour(owner, f.x, f.y, ang);
    this.relay(owner, `snow-coc:${Math.round(f.x)}:${Math.round(f.y)}:${ang.toFixed(3)}`);
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(t.x, t.y, f.x, f.y, ang, COCOA_LEN, COCOA_HALF, this.bodyR(t))) continue;
      const v = this.victim(t, owner), took = v.chill;
      if (v.man) this.freeSnowman(t, v);
      v.chill = 0;
      this.relay(owner, 'snow-mlt');
      this.hit(owner, t, COCOA_DMG + took * COCOA_PER_CHILL);
    }
    return true;
  }

  private pour(owner: Owner, x: number, y: number, ang: number): void {
    this.side(owner).pours.push({ x, y, ang, born: this.now, seed: Math.random() * 10 });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'splash', x, 0.9, 0.6);
    this.sfx(owner, 'sizzle', x, 1, 0.6);
  }

  /** A chute-load of snow lands at (x, y): it grows a pile it falls on, or drifts toward a new one. */
  private landSnow(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    const now = this.now;
    const pile = s.piles.find((p) => Math.hypot(p.x - x, p.y - y) <= pileR(p.size) + 12);
    if (pile) {
      if (pile.size < 1) {
        pile.size = Math.min(1, pile.size + DRIFT_GROW);
        pile.bump = 1;
        this.relay(owner, `snow-ps:${Math.round(pile.x)}:${Math.round(pile.y)}:${Math.round(pile.size * 100)}`);
      }
      return;
    }
    const key = `${Math.floor(x / DRIFT_CELL)},${Math.floor(y / DRIFT_CELL)}`;
    const c = s.cells.get(key);
    if (!c || now - c.at > DRIFT_FORGET_MS) {
      s.cells.set(key, { n: 1, at: now, x, y });
      return;
    }
    c.n++;
    c.at = now;
    c.x = (c.x * (c.n - 1) + x) / c.n;
    c.y = (c.y * (c.n - 1) + y) / c.n;
    if (c.n >= DRIFT_NEED) {
      s.cells.delete(key);
      if (s.piles.length >= PILE_CAP + 3) s.piles.shift();
      this.addPile(owner, c.x, c.y, DRIFT_NEW);
    }
  }

  private tickMachines(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    s.machines = s.machines.filter((m) => now < m.fadeUntil);
    if (this.simulates(owner) && this.up(owner, 'f')) for (const m of s.machines) if (now < m.litUntil) this.spray(owner, m, dt);
    for (const m of s.machines) {
      if (!m.grafted || now >= m.litUntil) continue;
      for (const t of this.targetsOf(owner)) {
        if (!this.victims.has(t) && Math.hypot(t.x - m.x, t.y - m.y) <= splashOf(this.fighter(owner), MACHINE_AURA_R) + this.bodyR(t) * 0.5) this.victim(t, owner);
      }
    }
  }

  private tickBite(owner: Owner): void {
    const s = this.side(owner);
    const b = s.bite;
    if (!b) return;
    const now = this.now;
    if (!this.alive(b.target) || now - b.born > BITE_LIFE_MS) { s.bite = null; return; }
    const moved = Math.hypot(b.target.x - b.lastX, b.target.y - b.lastY);
    b.lastX = b.target.x;
    b.lastY = b.target.y;
    // A teleport or a knockback is not walking; cap what one frame can count.
    b.close = Math.min(1, b.close + Math.min(moved, 18) / BITE_CLOSE_PX);
    if (b.close >= 1) {
      if (this.simulates(owner)) this.snapBite(owner);
      else b.close = 0.97; // the owner says when (`snow-bit`)
    }
  }

  private tickEffects(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    s.swings = s.swings.filter((w) => now - w.born < SWING_MS);
    s.cones = s.cones.filter((c) => now - c.born < CONE_MS);
    s.snaps = s.snaps.filter((c) => now - c.born < BITE_SNAP_MS);
    s.pours = s.pours.filter((c) => now - c.born < COCOA_MS);
    for (const [k, c] of s.cells) if (now - c.at > DRIFT_FORGET_MS) s.cells.delete(k);
  }

  /** Chill, its damage, and every slow, for whoever a Snow is fighting. */
  private tickVictims(dt: number): void {
    const now = this.now;
    const touched = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.isSnow(owner) || !this.alive(this.fighter(owner))) continue;
      for (const t of this.targetsOf(owner)) this.victim(t, owner);
    }
    const covers = new Map<Owner, Cover[]>();
    for (const owner of BOTH) if (this.storm[owner].wind !== null) covers.set(owner, this.covers(owner));
    for (const [f, v] of this.victims) {
      if (v.man && this.now >= v.man.until) this.freeSnowman(f, v);
      if (!this.alive(f)) { this.victims.delete(f); continue; }
      const snowUp = this.isSnow(v.by) && this.alive(this.fighter(v.by));
      // How fast they are really going, smoothed.
      const moved = Math.hypot(f.x - v.lastX, f.y - v.lastY);
      v.lastX = f.x;
      v.lastY = f.y;
      const sp = dt > 0 ? Math.min(moved, 30) / dt : 0;
      v.speed += (sp - v.speed) * Math.min(1, dt * 8);
      v.slows = v.slows.filter((s) => now < s.until);

      if (this.simulates(v.by)) {
        const base = Math.max(60, f.speed || 200);
        const frac = v.speed / base;
        const deep = this.focus(v.by, 'deep-freeze');
        const lee = covers.get(v.by);
        const hidden = !!lee && this.sheltered(v.by, f, lee);
        if (hidden || !lee) v.shelteredAt = now;
        if (now < (v.frozenUntil ?? 0)) v.chill = 0;
        else if (v.man) { /* packed solid: neither colder nor warmer until they are out */ }
        else if (hidden) v.chill -= CHILL_FALL * dt;
        else if (lee && snowUp) {
          // The black blizzard: it bites whatever they do, harder the longer they are in it, and harder still if they stop.
          const still = frac < CHILL_SLOW_FRAC ? CHILL_RISE * (deep ? FREEZE_CHILL_RATE : 1) * (1 - 0.5 * (frac / CHILL_SLOW_FRAC)) : 0;
          v.chill += (still + WIND_CHILL0 + (WIND_CHILL1 - WIND_CHILL0) * Math.min(1, (now - v.shelteredAt) / WIND_RAMP_MS)) * dt;
        } else if (snowUp && frac < CHILL_SLOW_FRAC) v.chill += CHILL_RISE * (deep ? FREEZE_CHILL_RATE : 1) * (1 - 0.5 * (frac / CHILL_SLOW_FRAC)) * dt;
        else if (!snowUp || frac >= CHILL_THAW_FRAC) v.chill -= CHILL_FALL * (snowUp ? 1 : 2) * dt;
        v.chill = Phaser.Math.Clamp(v.chill, 0, CHILL_MAX);
        if (deep && !v.man && v.chill >= CHILL_MAX) this.freeze(v.by, f, v);
        if (lee && snowUp && !v.man) this.rollSnowman(v.by, f, v);
        if (v.chill > CHILL_DOT_AT && !v.man) {
          v.chillTick += dt * 1000;
          while (v.chillTick >= CHILL_TICK_MS) {
            v.chillTick -= CHILL_TICK_MS;
            const k = (v.chill - CHILL_DOT_AT) / (CHILL_MAX - CHILL_DOT_AT);
            const dps = CHILL_DPS_MIN + (CHILL_DPS_MAX - CHILL_DPS_MIN) * k;
            this.hit(v.by, f, dps * (CHILL_TICK_MS / 1000), { dot: true });
          }
        } else {
          v.chillTick = 0;
        }
        // The other machine draws our chill bar over its own player.
        if (v.by === 'player' && f === this.api.npc
          && (Math.abs(v.chill - v.sentChill) >= 4 || (v.chill !== v.sentChill && now - v.sentAt > 600))) {
          v.sentChill = v.chill;
          v.sentAt = now;
          this.relay('player', `snow-ch:${Math.round(v.chill)}`);
        }
        const slow = this.combinedSlow(f, v);
        f.snowSlowMult = 1 - slow;
        this.slowed.add(f);
        touched.add(f);
      }
      if (!snowUp && !v.man && v.chill <= 0 && !v.slows.length && now >= v.bittenUntil && now >= v.slushUntil) this.victims.delete(f);
    }
    for (const f of this.slowed) {
      if (touched.has(f)) continue;
      f.snowSlowMult = 1;
      this.slowed.delete(f);
    }
  }

  /** Deep Freeze: chilled all the way through. Solid for a moment, then thawed to nothing. */
  private freeze(owner: Owner, f: Fighter, v: Victim): void {
    v.chill = 0;
    if (f.unstoppable) return;
    v.frozenUntil = this.now + FREEZE_MS;
    this.sfx(owner, 'status-freeze', f.x, 0.8, 0.8);
    // A replica's body is held on its own machine.
    if (f.netGhost) { this.relay(owner, 'snow-fz'); return; }
    f.applyDisarm(FREEZE_MS);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + FREEZE_MS);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + FREEZE_MS);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(dt: number): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.screenGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    this.trapGfx!.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const st = this.storm[owner];
      if (st.wind !== null) {
        for (const c of this.covers(owner)) drawLee(gg, col, c.x, c.y, st.wind, c.r + 6, leeLen(c.r), this.darkA);
        for (const o of BOTH) for (const w of this.side(o).walls) drawLee(gg, col, w.x, w.y, st.wind, Math.abs(Math.sin(w.ang - st.wind)) * w.len / 2 + WALL_THICK / 2, leeLen(30), this.darkA);
      }
      for (const p of s.piles) {
        const pop = Math.min(1, (now - p.born) / 450) - p.bump * 0.12;
        drawPile(gg, col, p.x, p.y, pileR(p.size), t, p.seed, pop);
      }
      for (const m of s.machines) {
        const lit = now < m.litUntil;
        const fade = lit ? 1 : Phaser.Math.Clamp((m.fadeUntil - now) / MACHINE_DARK_MS, 0, 1);
        drawMachine(gg, col, m.x, m.y, t, lit, 0.25 + 0.75 * fade, splashOf(this.fighter(owner), MACHINE_AURA_R), (now - m.born) / 300, m.seed);
      }
      for (const m of s.machines) {
        if (now >= m.litUntil || !this.up(owner, 'f')) continue;
        for (let i = 0; i < JETS; i++) drawJet(gg, col, m.x, m.y, this.jetAng(m, i), splashOf(this.fighter(owner), MACHINE_AURA_R), JET_HALF, t, m.seed + i);
      }
      for (const w of s.walls) drawWall(gg, col, w.x, w.y, w.ang, w.len, WALL_THICK, Math.min(1, (now - w.born) / 260), w.hp / w.maxHp, Math.max(0, 1 - (now - w.hurtAt) / 160), w.seed);
      for (const d of s.drops) drawDrop(gg, ag, col, d.x, d.y, pileR(d.size), Phaser.Math.Clamp(1 - (d.at - now) / DROP_MS, 0, 1), d.seed);
      if (s.dune) drawDune(gg, col, s.dune.x, s.dune.y, s.dune.ang, duneLen(s.dune.size), DUNE_HALF, t, Math.min(1, (s.dune.until - now) / 400));
      if (s.rime !== null) { const f = this.fighter(owner); if (this.alive(f) && f.alpha > 0.1) drawRime(ag, col, f.x, f.y, s.rime, rimeCount(s.rime), t); }
      for (const p of s.spikes) {
        drawPuff(ag, col, p.x - Math.cos(p.ang) * 14, p.y - Math.sin(p.ang) * 14, 5, 0.6);
        icicle(ag, col, p.x - Math.cos(p.ang) * 13, p.y - Math.sin(p.ang) * 13, p.ang, 20 + 12 * p.k, 4 + 2 * p.k);
      }
      for (const c of s.pours) drawCocoa(ag, col, c.x, c.y, c.ang, COCOA_LEN, COCOA_HALF, (now - c.born) / COCOA_MS, c.seed);
      for (const ball of s.balls) {
        const r = this.ballR(owner, ball);
        if (ball.ice) { drawIceball(ag, col, ball.x, ball.y, r, ball.rot, Math.min(1, ball.traveled / BALL_RANGE)); continue; }
        for (let i = 1; i < ball.trail.length; i++) {
          drawPuff(ag, col, ball.trail[i].x, ball.trail[i].y, r * (1 - i / ball.trail.length) * 0.8, 1 - i / ball.trail.length);
        }
        drawSnowball(ag, col, ball.x, ball.y, r, ball.rot, ball.seed);
      }
      for (const w of s.swings) {
        const f = this.fighter(owner);
        drawShovelSwing(ag, col, f.x, f.y, w.ang, (now - w.born) / SWING_MS, SHOVEL_REACH, SHOVEL_HALF);
      }
      for (const c of s.cones) {
        drawWetCone(ag, col, c.x, c.y, c.ang, coneLen(c.size), coneHalf(c.size), (now - c.born) / CONE_MS, c.seed, c.size);
      }
      for (const sn of s.snaps) drawBiteSnap(ag, col, sn.x, sn.y, (now - sn.born) / BITE_SNAP_MS, sn.seed);
      if (now < s.blowUntil) {
        const f = this.fighter(owner);
        if (this.alive(f)) drawBlower(ag, col, f.x, f.y, s.blowHeading, t);
      }
      if (s.carry > 0) {
        const f = this.fighter(owner);
        if (this.alive(f)) {
          const aim = owner === 'player' ? Math.atan2(this.api.pointer.worldY - f.y, this.api.pointer.worldX - f.x) : this.npcAim();
          drawCarry(ag, col, f.x, f.y, aim, s.carry, t);
        }
      }
      if (s.bite) {
        const b = s.bite;
        const gap = BITE_GAP_OPEN - (BITE_GAP_OPEN - BITE_GAP_SHUT) * Phaser.Math.Easing.Quadratic.In(b.close);
        const appear = Math.min(1, (now - b.born) / 250);
        const left = BITE_LIFE_MS - (now - b.born);
        const a = appear * (left < 600 ? Math.max(0, left / 600) : 1);
        drawFangs(ag, col, b.target.x, b.target.y, gap, b.close, t, a);
      }
    }

    for (const [f, v] of this.victims) {
      const col = this.col(v.by);
      if (now < v.slushUntil) drawSlush(ag, col, f.x, f.y, t, Math.min(1, (v.slushUntil - now) / 600));
      if (now < (v.frozenUntil ?? 0)) drawFrozen(ag, col, f.x, f.y, this.bodyR(f), (v.frozenUntil! - now) / FREEZE_MS);
      if (v.man) {
        const mine = f === this.api.player, left = mine ? 1 - v.man.presses / MAN_PRESSES : Phaser.Math.Clamp((v.man.until - now) / (v.man.until - v.man.born), 0, 1);
        const beat = mine ? Math.max(0, 1 - (now - v.man.lastPress) / 160) : (now % 330) < 90 ? 0.7 : 0;
        drawSnowmanTrap(this.trapGfx!, col, f.x, f.y, this.bodyR(f), t, left, beat, mine, this.spaceWas);
      }
      if (now < v.bittenUntil) drawFrostbite(ag, col, f.x, f.y, t, Math.min(1, (v.bittenUntil - now) / 800));
      if (v.chill > 0.5 && f.visible && f.alpha > 0.1) drawChillBar(ag, col, f.x, f.y + this.bodyR(f) + 12, v.chill, t);
    }

    // The blizzard: whenever a Snow is in the fight.
    const want = this.isSnow('player') || this.isSnow('npc') ? 1 : 0;
    this.blizzardA += (want - this.blizzardA) * Math.min(1, dt * 1.5);
    const dark = BOTH.find((o) => this.storm[o].wind !== null);
    this.darkA += ((dark ? 1 : 0) - this.darkA) * Math.min(1, dt * 1.5);
    if (dark) drawBlackBlizzard(sg, this.col(dark), this.api.width, this.api.height, this.storm[dark].wind!, t, this.darkA);
    else if (this.blizzardA > 0.01) {
      const W = this.api.width;
      const H = this.api.height;
      if (!this.flakes.length) this.flakes = makeBlizzard(90, W, H);
      drawBlizzard(sg, this.isSnow('player') ? this.pcol : this.ncol, this.flakes, W, H, dt, t, this.blizzardA);
    }
  }

  private npcAim(): number {
    const n = this.api.npc;
    const t = this.nearestTarget('npc', n.x, n.y) ?? this.api.player;
    return Math.atan2(t.y - n.y, t.x - n.x);
  }

  private updateAvatars(delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      let ang = f.facingAngle;
      if (owner === 'npc') {
        const t = this.nearestTarget('npc', f.x, f.y) ?? this.api.player;
        if (t) ang = Math.atan2(t.y - f.y, t.x - f.x);
      }
      const blowing = now < s.blowUntil;
      av.setFacing(blowing ? s.blowHeading : ang);
      av.setMastered(this.mastered(owner));
      av.setHold(blowing ? 'spray' : s.carry > 0 ? 'draw' : null, blowing ? s.blowHeading : ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  /** The player's keys. Registered kits read their own input: Click (hold to keep throwing), E, R, F, Q. */
  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSnow('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    if (pointer.leftButtonDown()) p.castAbility(SNOW_ID.ball, ctx());
    if (just(eKey)) p.castAbility(SNOW_ID.shovel, ctx());
    if (just(rKey) && this.now >= this.sides.player.blowUntil) p.castAbility(SNOW_ID.blow, ctx());
    if (just(fKey)) p.castAbility(SNOW_ID.machine, ctx());
    if (just(qKey)) p.castAbility(SNOW_ID.bite, ctx());
    if (this.hasCocoa('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil) || !this.doCocoa('player', mouseX, mouseY))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  getPlayerSpeedMult(): number {
    const v = this.victims.get(this.api.player);
    return v?.man || this.now < (v?.frozenUntil ?? 0) ? 0 : this.api.player.snowSlowMult;
  }
  getNpcSpeedMult(): number { return this.api.npc.snowSlowMult; }

  /** Riding the snowblower: the player skates along its heading instead of walking. */
  playerVelocity(speed: number): { vx: number; vy: number } | null {
    if (!this.isSnow('player')) return null;
    const s = this.sides.player;
    if (this.now >= s.blowUntil) return null;
    const sp = speed * BLOW_SPEED;
    return { vx: Math.cos(s.blowHeading) * sp, vy: Math.sin(s.blowHeading) * sp };
  }

  /** Space hammers at the snow, it does not dodge. */
  claimsSpace(): boolean { return !!this.victims.get(this.api.player)?.man; }
  isPlayerControlLost(): boolean { return !!this.victims.get(this.api.player)?.man; }
  blocksProjectile(p: Projectile): boolean { return this.forts.blocksProjectile(p); }
  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void { this.forts.blast(x, y, radius, attacker, damage); }

  locksNpc(time: number): boolean {
    return this.isSnow('npc') && this.simulates('npc') && time < this.sides.npc.blowUntil;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (abilityId === SNOW_ID.shovel) return this.sides.player.carry > 0 ? 1 : null;
    if (abilityId === SNOW_COCOA_ID && this.isSnow('player')) return Phaser.Math.Clamp(1 - (this.sides.player.cocoaAt - time) / COCOA_CD_MS, 0, 1);
    if (abilityId !== SNOW_ID.blow) return null;
    const s = this.sides.player;
    return time < s.blowUntil ? (s.blowUntil - time) / this.blowMs('player') : null;
  }

  /** Snow machines and fort walls are built things; piles are just snow on the floor and stay. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let killed = 0;
    for (const owner of BOTH) {
      if (owner === exceptOwner) continue;
      const s = this.side(owner);
      s.walls = s.walls.filter((w) => {
        if (this.forts.away(w, x, y) > radius) return true;
        killed++;
        report?.(w.x, w.y);
        return false;
      });
      s.machines = s.machines.filter((m) => {
        if (Math.hypot(m.x - x, m.y - y) > radius) return true;
        killed++;
        report?.(m.x, m.y);
        return false;
      });
    }
    return killed;
  }

  /**
   * Splice's Graft: enemy snow machines in the circle change sides (their slow aura now works for
   * the caster). A machine has no health and deals no damage, so the caster's own are left alone.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const from = this.side(caster === 'player' ? 'npc' : 'player');
    const to = this.side(caster);
    from.machines = from.machines.filter((m) => {
      if (Math.hypot(m.x - x, m.y - y) > radius) return true;
      n++;
      report?.(m.x, m.y, true);
      if (dryRun) return true;
      m.grafted = true;
      to.machines.push(m);
      return false;
    });
    if (!dryRun) while (to.machines.length > this.machineCap(caster) + 3) to.machines.shift();
    return n;
  }

  /** Online pseudo-casts: anything `snow-` that is not one of the five casts. */
  replayNet(id: string): boolean {
    if (!id.startsWith('snow-') || Object.values(SNOW_ID).includes(id) || id === SNOW_COCOA_ID) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    const nearest = (x: number, y: number): Pile | null => {
      let best: Pile | null = null;
      let bestD = 40;
      for (const p of s.piles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    };
    switch (parts[0]) {
      case 'snow-pile':
        s.piles.push({ x: this.mirrorX(n(1)), y: n(2), size: n(3) / 100, born: this.now, seed: Math.random() * 10, bump: 0 });
        break;
      case 'snow-ps': {
        const p = nearest(this.mirrorX(n(1)), n(2));
        if (p) { p.size = n(3) / 100; p.bump = 1; }
        break;
      }
      case 'snow-pg': {
        const p = nearest(this.mirrorX(n(1)), n(2));
        if (p) s.piles.splice(s.piles.indexOf(p), 1);
        break;
      }
      case 'snow-carry':
        this.startCarry('npc', n(1) / 100);
        break;
      case 'snow-cone':
        s.carry = 0;
        this.throwCone('npc', this.mirrorX(n(1)), n(2), this.mirrorAng(n(3)), n(4) / 100);
        break;
      case 'snow-ice': {
        // Whichever comes first, the throw's own replay or this: three ice balls, and no snowball.
        const f = this.api.npc, i = s.balls.findIndex((b) => !b.ice && b.traveled < BALL_SPEED * 0.15);
        if (i >= 0) s.balls.splice(i, 1); else s.iceSaid = this.now;
        const a = this.mirrorAng(n(1));
        this.throwIce('npc', f.x + Math.cos(a) * 22, f.y + Math.sin(a) * 22, a);
        break;
      }
      case 'snow-wall':
        this.forts.build('npc', this.mirrorX(n(2)), n(3), this.mirrorAng(n(4)), n(5) / 100, n(1));
        break;
      case 'snow-wh': this.forts.told(n(1), n(2)); break;
      case 'snow-wx': this.forts.fell(n(1)); break;
      case 'snow-dune': this.startDune('npc', n(1) / 100); break;
      case 'snow-drop': this.addDrop('npc', this.mirrorX(n(1)), n(2), n(3)); break;
      case 'snow-ici': this.flyRime('npc', n(1) / 100, this.mirrorAng(n(2))); break;
      case 'snow-wind': this.storm.npc.wind = this.mirrorAng(n(1)); break;
      case 'snow-coc': this.pour('npc', this.mirrorX(n(1)), n(2), this.mirrorAng(n(3))); break;
      // Ours to be in: packed, or melted out of it.
      case 'snow-sm':
        if (this.alive(this.api.player)) this.packSnowman('npc', this.api.player, this.victim(this.api.player, 'npc'));
        break;
      case 'snow-mlt': {
        const v = this.victims.get(this.api.player);
        if (v) { this.freeSnowman(this.api.player, v); v.chill = 0; }
        break;
      }
      // Theirs: they have broken out.
      case 'snow-so': {
        const v = this.victims.get(this.api.npc);
        if (v) this.freeSnowman(this.api.npc, v);
        break;
      }
      case 'snow-ch': {
        const me = this.api.player;
        if (this.alive(me)) this.victim(me, 'npc').chill = Phaser.Math.Clamp(n(1), 0, CHILL_MAX);
        break;
      }
      case 'snow-fz': {
        const me = this.api.player;
        if (this.alive(me)) this.freeze('npc', me, this.victim(me, 'npc'));
        break;
      }
      case 'snow-bit':
        if (s.bite) this.snapBite('npc');
        else s.snaps.push({ x: this.api.player.x, y: this.api.player.y, born: this.now, seed: Math.random() * 10 });
        if (this.alive(this.api.player)) this.victim(this.api.player, 'npc').bittenUntil = this.now + BITE_AMP_MS;
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Pile → Shovel: E scoops a pile in reach; E again throws it as a cone of wet snow at the target.
  //   Wet snow → Snow Machine: a dark machine in the cone's path is refilled — worth a scoop.
  //   Snowblow → piles: riding in place leaves piles to scoop (picked up by the two above).
  //   Slows → Frost's Bite: the bite multiplies slows, so bite a target already slowed or chilled.
  //   Pile → Iceball: a throw beside a pile, with the target close, is three ice balls. It walks to piles anyway.
  //   Pile → Snow Fort: wet snow over a second pile between the two of them is a wall it can shoot over.
  //   Pile → Snow Dunes: rides at them by way of a pile (`npcDunePile`).
  //   Chill, or a snowman → Cocoa Shock: poured only once there is a lot of cold to take off.
  //   Blizzard ← Snow Machine: an aura on the target makes them crawl, which is what builds chill.

  /**
   * The shovel, read for the bot: with a pile on the shovel, where to throw it (the target in the
   * cone's reach, or a dark machine to refill); empty-handed, where to swing to scoop a pile in reach.
   */
  npcSnowShovelAim(): Pt | null {
    const n = this.api.npc;
    const s = this.sides.npc;
    if (!this.alive(n)) return null;
    if (s.carry > 0) {
      const len = coneLen(s.carry);
      const t = this.nearestTarget('npc', n.x, n.y);
      if (t && Math.hypot(t.x - n.x, t.y - n.y) < len * 0.9) return { x: t.x, y: t.y };
      const now = this.now;
      const dark = s.machines.find((m) => now >= m.litUntil && Math.hypot(m.x - n.x, m.y - n.y) < len * 0.9);
      if (dark) return { x: dark.x, y: dark.y };
      // About to spill: throw it at them anyway.
      if (t && this.now > s.carryUntil - 1200) return { x: t.x, y: t.y };
      return null;
    }
    const pile = this.pileInReach('npc', null);
    return pile ? { x: pile.x, y: pile.y } : null;
  }

  /** Carrying snow toward the target: walk into cone range. */
  npcSnowCarryTarget(): Pt | null {
    const s = this.sides.npc;
    if (s.carry <= 0) return null;
    const n = this.api.npc;
    const t = this.nearestTarget('npc', n.x, n.y);
    return t ? { x: t.x, y: t.y } : null;
  }

  /** A pile worth walking to: close to us and not far from the target. */
  npcSnowPileToFetch(): Pt | null {
    const n = this.api.npc;
    const t = this.nearestTarget('npc', n.x, n.y);
    if (!this.alive(n) || !t) return null;
    let best: Pile | null = null;
    let bestD = 220;
    if (this.sides.npc.carry > 0) return null;
    for (const p of this.sides.npc.piles) {
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d < bestD && Math.hypot(p.x - t.x, p.y - t.y) < coneLen(p.size) + 120) { bestD = d; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  /** Frost's Bite is worth its charge: the target is already slowed or well chilled. */
  npcSnowBiteWorth(target: Fighter): boolean {
    const v = this.victims.get(target);
    // Not over jaws that are still open: casting again would only open them wider.
    if (!v || v.by !== 'npc' || this.sides.npc.bite) return false;
    return this.combinedSlow(target, v) >= 0.15 || v.chill >= 30;
  }

  /** Snow Dunes: a pile to ride through on the way to `t`. */
  npcDunePile(t: Pt): Pile | null {
    if (!this.up('npc', 'r')) return null;
    const n = this.api.npc, d = Math.hypot(t.x - n.x, t.y - n.y), to = Math.atan2(t.y - n.y, t.x - n.x);
    let best: Pile | null = null, bd = Math.min(220, d);
    for (const p of this.sides.npc.piles) {
      const pd = Math.hypot(p.x - n.x, p.y - n.y);
      if (pd < bd && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - n.y, p.x - n.x) - to)) < 0.9) { bd = pd; best = p; }
    }
    return best;
  }

  /** Snow Fort: carrying snow, a pile between us and `t` to pack into a wall while it is worth hiding. */
  npcWallAim(t: Fighter, hpRatio: number): Pt | null {
    const n = this.api.npc, s = this.sides.npc;
    if (!this.up('npc', 'e') || s.carry <= 0 || s.walls.length >= 2 || hpRatio > 0.85) return null;
    const d = Math.hypot(t.x - n.x, t.y - n.y), to = Math.atan2(t.y - n.y, t.x - n.x);
    return s.piles.find((p) => {
      const pd = Math.hypot(p.x - n.x, p.y - n.y);
      return pd > 40 && pd < Math.min(d - 40, coneLen(s.carry) * 0.95) && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - n.y, p.x - n.x) - to)) < 1;
    }) ?? null;
  }

  /** Snow Fort: hurt and just scooped, with a second pile near: go and line it up between us before throwing. */
  npcWallPile(hpRatio: number): Pt | null {
    const n = this.api.npc, s = this.sides.npc;
    if (!this.up('npc', 'e') || s.carry <= 0 || s.walls.length >= 2 || hpRatio > 0.85 || this.now > s.carryUntil - CARRY_MS + 2500) return null;
    const far = (p: Pile): number => Math.hypot(p.x - n.x, p.y - n.y);
    const p = s.piles.filter((q) => far(q) > 40 && far(q) < 280).sort((a, b) => far(a) - far(b))[0];
    // Round the far side of it from them, so the throw goes their way.
    const t = p && this.nearestTarget('npc', p.x, p.y);
    if (!p || !t) return null;
    const a = Math.atan2(p.y - t.y, p.x - t.x);
    return this.clampToArena(p.x + Math.cos(a) * 80, p.y + Math.sin(a) * 80);
  }

  /** Cocoa Shock is worth pouring: in reach, and packed solid or very cold. */
  npcCocoaWorth(t: Fighter): boolean {
    const n = this.api.npc, v = this.victims.get(t);
    if (!v || v.by !== 'npc' || !this.hasCocoa('npc') || this.now < this.sides.npc.cocoaAt) return false;
    return Math.hypot(t.x - n.x, t.y - n.y) < COCOA_LEN - 15 && (!!v.man || v.chill >= 60);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;

    if (!b.skipSpecials) {
      const able = Date.now() >= Math.max(b.self.silencedUntil, b.self.disarmedUntil);
      if (able && this.npcCocoaWorth(t) && this.doCocoa('npc', t.x, t.y)) return SNOW_COCOA_ID;
      // Packed solid out of reach: walk over with the mug.
      if (this.hasCocoa('npc') && this.now >= this.sides.npc.cocoaAt && this.victims.get(t)?.man) b.moveToward(t.x, t.y, COCOA_LEN * 0.6);
      const fort = this.npcWallAim(t, b.hpRatio);
      if (fort) { const c = cast(SNOW_ID.shovel, fort.x, fort.y); if (c) return c; }
      // Pile → Iceball: they are close, so the ice is worth more than the scoop.
      if (this.up('npc', 'click') && b.dist < 230 && this.icePile('npc')) { const c = cast(SNOW_ID.ball); if (c) return c; }
      // Pile → Shovel: scoop it, then throw it (at the target, or a dark machine to refill).
      const line = this.npcWallPile(b.hpRatio);
      if (line) b.moveToward(line.x, line.y, 12);
      const aim = line ? null : this.npcSnowShovelAim();
      if (aim) { const c = cast(SNOW_ID.shovel, aim.x, aim.y); if (c) return c; }
      const carry = this.npcSnowCarryTarget();
      if (carry && !line) b.moveToward(carry.x, carry.y, 90);
      // Slows → Frost's Bite.
      if (this.npcSnowBiteWorth(t)) { const c = cast(SNOW_ID.bite, t.x, t.y); if (c) return c; }
      // Snow Machine on the target: they crawl, and crawling is what the blizzard chills.
      if (b.dist < MACHINE_PLACE + 60) {
        const lead = this.sides.npc.machines.some((m) => Math.hypot(m.x - t.x, m.y - t.y) < MACHINE_AURA_R * 0.8);
        if (!lead) { const c = cast(SNOW_ID.machine, t.x, t.y); if (c) return c; }
      }
      // Snowblow when they are close enough to run down.
      if (b.dist < (this.focus('npc', 'snowplough') || this.npcDunePile(t) ? 320 : 190)) { const c = cast(SNOW_ID.blow, t.x, t.y); if (c) return c; }
    }
    // Walk over to a pile so the next shovel is a cone.
    const fetch = this.npcSnowPileToFetch();
    if (fetch && !b.skipSpecials) b.moveToward(fetch.x, fetch.y, 30);
    if (b.dist < SHOVEL_REACH + 26 && this.sides.npc.carry <= 0) { const c = cast(SNOW_ID.shovel); if (c) return c; }
    // Snowballs grow with distance: always worth a throw.
    return cast(SNOW_ID.ball);
  }
}
