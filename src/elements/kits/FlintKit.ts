import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  FlintAvatar, FlintColorFn,
  drawBurn, drawEruption, drawFlameTrail, drawHeatCounter, drawMoltenLines, drawRake, drawShard, drawSlashRing, drawStrike,
} from './FlintVisuals';
import { HUES, VIGIL_SEAT, drawAccelerant, drawFinisher, drawGeomancy, drawVigilSpear, hueOf } from './FlintUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const FLINT_ELEMENT_ID = 'flint';
export const FLINT_ID = {
  starter: 'flint-starter',
  hands: 'flint-hands',
  striker: 'flint-striker',
  refine: 'flint-refine',
  shock: 'flint-shock',
};
/** The mastery ability, on C. */
export const FLINT_GEOMANCY_ID = 'flint-geomancy';

// ── Arson (the burn) ──────────────────────────────────────────────────────────
/** Burn damage per second by Refining Fire level 0…3. */
const BURN_DPS = [3, 5, 7, 10];
const BURN_MS = 5000;
/** A burn never has more than this long left, however often it is stoked. */
const BURN_CAP_MS = 15000;
const BURN_TICK_MS = 500;

// ── Flame Starter (Click) ─────────────────────────────────────────────────────
const STARTER_DMG = 8;
const STARTER_SPEED = 640;
const STARTER_RANGE = 560;
/** Hitting a body that is already burning stokes it this much longer. */
const STARTER_EXT_MS = 1000;

// ── Flaming Hands (E) ─────────────────────────────────────────────────────────
const HANDS_MS = 6000;
const BARRAGE_EVERY_MS = 85;
const BARRAGE_DMG = 2;
const BARRAGE_SPEED = 760;
const BARRAGE_RANGE = 470;
/** A barrage shard on a fresh body lights a shorter burn; on a burning one it stokes a little. */
const BARRAGE_BURN_MS = 3000;
const BARRAGE_EXT_MS = 300;
/** The barrage's spread, walked in a fixed order so both machines throw the same fan. */
const BARRAGE_FAN = [0, 0.09, -0.07, 0.13, -0.11, 0.04, -0.02, 0.1, -0.13, 0.06];

// ── Firestriker (R) ───────────────────────────────────────────────────────────
const STRIKER_SPEED = 1050;
const STRIKER_DIST = 240;
const STRIKER_MS = (STRIKER_DIST / STRIKER_SPEED) * 1000;
export const STRIKER_COOLDOWN_MS = 7000;
/** Damage by Refining Fire level 0…3. */
const STRIKER_DMG = [14, 20, 26, 32];
const STRIKER_REACH = 6;
/** Running through a body that is already burning stokes it this much longer. */
const STRIKER_EXT_MS = 1000;
/** Sparks are thrown off the floor every this many px. */
const RAKE_EVERY = 24;
/** The refined dash's flame trail: a patch every TRAIL_EVERY px. */
const TRAIL_EVERY = 22;
const TRAIL_R = 18;
const TRAIL_MS = 4000;
const TRAIL_TICK_MS = 500;
const TRAIL_DMG = 3;
/** Standing in it lights a burn this long, or stokes a lit one by as much as it lost. */
const TRAIL_BURN_MS = 3000;
const TRAIL_EXT_MS = 500;

// ── Refining Fire (F) ─────────────────────────────────────────────────────────
const REFINE_MAX = 3;
const BACKFIRE_CHANCE = 0.15;
const SELF_BURN_DPS = 5;
const SELF_BURN_MS = 3000;
/** An enemy that hurts a burning Flint user has their own burn stoked this much. */
const RETALIATE_MS = 2000;
const RETALIATE_EVERY_MS = 250;

// ── Thermal Shock (Q) ─────────────────────────────────────────────────────────
const SHOCK_R = 125;
const SHOCK_DMG = 10;
const SHOCK_STUN_MS = 1500;
const ERUPT_BASE = 12;
const SLASH_MS = 420;
const ERUPT_FX_MS = 650;

// Focuses
/** Blur: longer hands, and their shards come back off the walls. */
const BLUR_HANDS_MS = 9000;
const BLUR_STARTER_DMG = 5;
/** Backdraft: be on fire. It suits you. */
const BACKDRAFT_DMG = 1.6;
const BACKDRAFT_RETALIATE_MS = 4000;
/** Flashpoint: a wide blade whose eruption leaves half the burn alight. */
const FLASHPOINT_R = 170;
const FLASHPOINT_KEEP = 0.5;
const FLASHPOINT_HANDS_MS = 4000;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** E+ Acceleration: held this long, the barrage is as fast as it gets. */
const ACCEL_MS = 2500;
const ACCEL_EVERY_MS = 45;
const BURST_COUNT = 11;
const BURST_HALF = 0.45;
const BURST_DMG = 5;
const BURST_SPEED = 820;
const BURST_RANGE = 300;
/** R+ Flint Finisher: two blades across the front of the dash's end. */
const FINISH_R = 95;
const FINISH_HALF = 1.1;
/** This close it cuts all round. */
const FINISH_NEAR = 30;
const FINISH_DMG = 16;
const FINISH_EXT_MS = 3000;
/** F+ Accelerant: each blast a flame is caught in makes it burn this much faster, until it goes out. */
const BLAST_R = 105;
const BLAST_DMG = 6;
const HASTE_STEP = 0.3;
const HASTE_MAX = 5;
/** Q+ Embers of Doom: what was detonated is lit again, this much hotter. */
const EMBER_DPS = 2;
const EMBER_DPS_MAX = 16;

// ── Mastery ───────────────────────────────────────────────────────────────────
/** Midnight Vigil: a flame with less than this left calls a spear. */
const VIGIL_LOW_MS = 1200;
const VIGIL_BACK_MS = 15000;
const VIGIL_SPEED = 950;
const VIGIL_DMG = 8;
const VIGIL_FLY_MS = 2500;
/** Geomancy (C). */
const GEOMANCY_CD_MS = 4000;

const FX_MS = 360;

/** The adapter, plus what the mastery needs. */
export interface FlintKitApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

type ShardKind = 'starter' | 'barrage' | 'burst';

interface Shard {
  kind: ShardKind;
  x: number;
  y: number;
  ang: number;
  speed: number;
  traveled: number;
  range: number;
  refine: number;
  seed: number;
  /** Blur: already off a wall once. */
  bounced: boolean;
  /** The colour it was thrown in. */
  hue: number;
}

/** One Firestriker dash in flight. */
interface Strike {
  ang: number;
  until: number;
  refine: number;
  hue: number;
  /** This is the dash a struck body gave back: it cannot give another. */
  again: boolean;
  /** Where the blade was last frame (a replica walks this itself, straight down the line). */
  lastX: number;
  lastY: number;
  /** Distance run, and how far the next sparks and the next flame are. */
  run: number;
  nextRake: number;
  nextFlame: number;
  hit: Set<Fighter>;
}

/** A patch of a refined dash's flame trail. */
interface Flame { owner: Owner; x: number; y: number; r: number; refine: number; hue: number; born: number; until: number; seed: number }

/** One flame on one body. Flames of different colours burn side by side. */
interface Heat {
  f: Fighter;
  by: Owner;
  /** The Flint user's own backfire. */
  self: boolean;
  dps: number;
  until: number;
  total: number;
  nextTick: number;
  acc: number;
  seed: number;
  hue: number;
  /** How long it lasts when freshly lit: what the finisher and a spear put it back to. */
  full: number;
  /** Accelerant stacks. */
  haste: number;
}

/** A Midnight Vigil spear in flight, and the flames it will light. */
interface Dart { t: Fighter; x: number; y: number; ang: number; born: number; hue: number; flames: { hue: number; dps: number; full: number }[] }

interface Shock { f: Fighter; by: Owner; start: number; seed: number }
interface Fx { kind: 'strike' | 'rake' | 'slash' | 'erupt' | 'finish' | 'blast' | 'hue'; x: number; y: number; ang: number; born: number; seed: number; power: number; hue: number }

interface Side {
  shards: Shard[];
  handsUntil: number;
  nextBarrage: number;
  fanIx: number;
  refine: number;
  strike: Strike | null;
  /** Until then, the Firestriker that is ready is one a struck body gave back. */
  againUntil: number;
  /** When the flame trail may next hurt each body. */
  scorch: Map<Fighter, number>;
  fx: Fx[];
  hooked: Fighter | null;
  onHurt: ((amount: number) => void) | null;
  lastRetaliate: number;
  /** Which colour every new flame is (`HUES`), and when Geomancy can change it again. */
  hue: number;
  geoAt: number;
  /** Acceleration: since when the barrage has been held, and whether its last burst is still to come. */
  heldFrom: number;
  burstDue: boolean;
  /** When each of the two spears is back. */
  vigil: [number, number];
  darts: Dart[];
}

const makeSide = (): Side => ({
  shards: [], handsUntil: 0, nextBarrage: 0, fanIx: 0, refine: 0, strike: null, againUntil: 0, scorch: new Map(), fx: [], hooked: null, onHurt: null, lastRetaliate: 0,
  hue: 0, geoAt: 0, heldFrom: 0, burstDue: false, vigil: [0, 0], darts: [],
});

/**
 * Flint — a fire-starter in a flint mask. See `src/elements/flint.ts` for the keys.
 *
 * - **Arson** (passive) — every Flint burn is a kit-owned damage-over-time with a heat counter over
 *   the victim's head: a pepper that drains with the time left, a spice meter showing how hot it is.
 * - **Flame Starter** — a flaming shard: lights a 3/s burn for 5s, or stokes a lit one +1s.
 * - **Flaming Hands** — for 6s the click becomes a blur of weak shards that light or stoke burns.
 *   Each barrage shard is a real cast (the cooldown is reset on the kit's own beat) so it replays online.
 * - **Firestriker** — a dash with the blade dragged along the floor. Everyone it runs through is hurt and
 *   lit. Somebody already burning is struck like steel: a Refining Fire stack, and the dash back, once.
 *   Refining Fire goes into it as it does into a shard: more damage, and a flame trail down the line.
 * - **Refining Fire** — flint on steel: the next shard or Firestriker burns hotter, up to three times. 15%
 *   of strikes set the user alight (5/s for 3s); an enemy that hurts them while they burn is stoked +2s.
 * - **Thermal Shock** — a flaming blade all the way round: hit enemies are stunned 1.5s while molten
 *   lines break out over them, then erupt, taking every second left on their burn at once.
 *
 * Upgrades: **Supreme Scorch** (everything it deals is `scorch` damage: `Fighter.scorchedHp`), **Acceleration** (the
 * barrage speeds up while held and ends in a burst), **Flint Finisher** (`finish`), **Accelerant** (`accelerate`:
 * faster ticks), **Embers of Doom** (lit again after the eruption).
 *
 * Mastery: **Midnight Vigil** (two spears that fly to a dying flame) and **Geomancy** (C: red, blue, green, purple).
 * A body holds one `Heat` per colour, each with its own heat; whatever stokes one stokes them all.
 *
 * Online the owner's sim decides every hit and every tick. The victim's machine is told what to draw:
 * `flt-ht:hue,dps,ms,haste/…` (every flame on them), `flt-hx` (burn gone), `flt-sb` (the Flint user backfired), `flt-ts`
 * (shocked), `flt-vi:i` (a spear), and, for a co-op ally too, `flt-rf:n` (stacks after a struck body gave one),
 * `flt-hu:n` (the colour) and `flt-bu:ang` (the burst). Invasion: everything hits husks through `api.enemies`.
 */
export class FlintKit implements KitModule {
  readonly id = FLINT_ELEMENT_ID;
  private api: FlintKitApi;
  /** A palette per side and colour, through the side's skin. */
  private readonly cols: Record<Owner, FlintColorFn[]>;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private heats: Heat[] = [];
  private shocks: Shock[] = [];
  private flames: Flame[] = [];
  /** Set while a burn ticks its own Flint user, so the retaliation hook ignores it. */
  private selfTicking = false;
  private t = 0;

  constructor(api: FlintKitApi) {
    this.api = api;
    const set = (o: Owner): FlintColorFn[] => HUES.map((_, i) => (base: number) => api.color(o, hueOf(i, base)));
    this.cols = { player: set('player'), npc: set('npc') };
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner, hue = this.side(owner).hue): FlintColorFn { return this.cols[owner][hue] ?? this.cols[owner][0]; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'blur' | 'backdraft' | 'flashpoint'): boolean { return this.api.hasFocus(owner, `flint-${name}`); }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isFlint(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasGeomancy(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === FLINT_GEOMANCY_ID;
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player') this.api.addMasteryStat(key, n); }
  private handsMs(owner: Owner): number {
    return this.focus(owner, 'blur') ? BLUR_HANDS_MS : this.focus(owner, 'flashpoint') ? FLASHPOINT_HANDS_MS : HANDS_MS;
  }
  private shockR(owner: Owner): number { return this.focus(owner, 'flashpoint') ? FLASHPOINT_R : SHOCK_R; }

  private isFlint(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === FLINT_ELEMENT_ID : this.api.npcElementId === FLINT_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  /** `relay`, but a co-op ally hears it as well. */
  private tell(owner: Owner, id: string): void { if (owner === 'player' && this.api.isOnline) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private hit(owner: Owner, t: Fighter, dmg: number, dot = false): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, dot, scorch: this.up(owner, 'click') });
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, ang = 0, power = 1, hue = this.side(owner).hue): void {
    this.side(owner).fx.push({ kind, x, y, ang, born: this.now, seed: Math.random() * 10, power, hue });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof FlintAvatar) av.flare = 1;
  }

  // ── Arson ──────────────────────────────────────────────────────────────────

  /** The hottest flame `by` has on `f` (or their own backfire). */
  private heatOn(f: Fighter, by: Owner, self = false): Heat | undefined {
    let best: Heat | undefined;
    for (const h of this.heats) if (h.f === f && h.by === by && h.self === self && this.now < h.until && (!best || h.dps > best.dps)) best = h;
    return best;
  }

  /** Every flame `by` has on `f`, one per colour. */
  private flamesOn(f: Fighter, by: Owner): Heat[] {
    return this.heats.filter((h) => h.f === f && h.by === by && !h.self && this.now < h.until);
  }

  private makeHeat(f: Fighter, by: Owner, self: boolean, hue: number, dps: number, ms: number, full = ms): Heat {
    const h: Heat = { f, by, self, hue, dps, until: this.now + ms, total: ms, full, haste: 0, nextTick: this.now + BURN_TICK_MS, acc: 0, seed: Math.random() * 10 };
    this.heats = this.heats.filter((x) => !(x.f === f && x.by === by && x.self === self && (self || x.hue === hue)));
    this.heats.push(h);
    return h;
  }

  /** Burn `ms` longer, as far as a burn goes. */
  private stretch(h: Heat, ms: number): void {
    h.until = Math.max(h.until, Math.min(h.until + ms, this.now + BURN_CAP_MS * h.f.statusDurMult));
    h.total = Math.max(h.total, h.until - this.now);
  }

  /** Tell the victim's machine what is burning on them. */
  private tellFlames(by: Owner, t: Fighter): void {
    if (t !== this.api.npc) return;
    const all = this.flamesOn(t, by);
    this.relay(by, all.length ? `flt-ht:${all.map((h) => `${h.hue},${h.dps},${Math.round(h.until - this.now)},${h.haste}`).join('/')}` : 'flt-hx');
  }

  /** Whether `f` carries a live burn from `by`'s Flint. */
  isBurning(f: Fighter, by?: Owner): boolean {
    return this.heats.some((h) => h.f === f && !h.self && (by === undefined || h.by === by) && this.now < h.until);
  }

  /** The damage still to come from `by`'s burn on `f` — what Thermal Shock would detonate. */
  burnLeft(f: Fighter, by: Owner): number {
    return this.flamesOn(f, by).reduce((n, h) => n + h.dps * (1 + HASTE_STEP * h.haste) * (h.until - this.now) / 1000, 0);
  }

  /**
   * Light or stoke a burn. A fresh burn (or a hotter one) burns at `dps` for at least `ms`; a body
   * already burning at least that hot is stoked `ext` longer instead. Never past BURN_CAP_MS. Flames of
   * the other colours on the body are stoked by `ext` as well.
   */
  private ignite(by: Owner, t: Fighter, dps: number, ms: number, ext: number, hue = this.side(by).hue): void {
    const now = this.now;
    ext *= t.statusDurMult;
    let mine: Heat | undefined;
    for (const h of this.flamesOn(t, by)) {
      if (h.hue === hue) mine = h;
      else this.stretch(h, ext);
    }
    if (!mine) {
      this.makeHeat(t, by, false, hue, dps, ms * t.statusDurMult, ms);
      this.sfx(by, 'status-burn', t.x, 1.1, 0.4);
    } else if (dps > mine.dps) {
      mine.dps = dps;
      mine.full = Math.max(mine.full, ms);
      mine.until = Math.max(mine.until, now + ms * t.statusDurMult);
      mine.total = Math.max(mine.total, mine.until - now);
    } else {
      mine.full = Math.max(mine.full, ms);
      this.stretch(mine, ext);
    }
    this.tellFlames(by, t);
  }

  private clearHeat(by: Owner, t: Fighter): void {
    this.heats = this.heats.filter((h) => !(h.f === t && h.by === by && !h.self));
    if (t === this.api.npc) this.relay(by, 'flt-hx');
  }

  private setSelfBurn(owner: Owner): void {
    const f = this.fighter(owner);
    this.makeHeat(f, owner, true, this.side(owner).hue, SELF_BURN_DPS, SELF_BURN_MS);
    this.sfx(owner, 'status-burn', f.x, 0.8, 0.6);
    this.relay(owner, 'flt-sb');
  }

  private tickHeats(): void {
    const now = this.now;
    for (const h of [...this.heats]) {
      if (!this.alive(h.f) || now >= h.until + BURN_TICK_MS) { this.heats.splice(this.heats.indexOf(h), 1); continue; }
      if (now < h.nextTick || now > h.until + BURN_TICK_MS) continue;
      h.nextTick += BURN_TICK_MS / (1 + HASTE_STEP * h.haste);
      h.acc += h.dps * (BURN_TICK_MS / 1000);
      const dmg = Math.floor(h.acc);
      if (dmg <= 0) continue;
      h.acc -= dmg;
      if (!this.simulates(h.by)) continue;
      if (h.self) {
        this.selfTicking = true;
        try { h.f.takeDamage(dmg, { selfInflicted: true }); } finally { this.selfTicking = false; }
      } else {
        this.hit(h.by, h.f, dmg, true);
      }
    }
    this.heats = this.heats.filter((h) => now < h.until);
  }

  /** The Flint user was hurt: if they are burning, their attacker's burn is stoked. */
  private onOwnerHurt(owner: Owner, amount: number): void {
    if (this.selfTicking || amount <= 0 || !this.simulates(owner)) return;
    const f = this.fighter(owner);
    if (!this.heatOn(f, owner, true)) return;
    const s = this.side(owner);
    if (this.now - s.lastRetaliate < RETALIATE_EVERY_MS) return;
    // In a duel the enemy is the one who hurt us; in Invasion, the nearest husk.
    let foe: Fighter | null = null;
    let best = 420;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (owner === 'npc' || d < best) { foe = t; best = d; }
    }
    if (!foe) return;
    s.lastRetaliate = this.now;
    const ms = this.focus(owner, 'backdraft') ? BACKDRAFT_RETALIATE_MS : RETALIATE_MS;
    this.ignite(owner, foe, BURN_DPS[0], ms, ms);
  }

  private hookOwner(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.hooked === f) return;
    this.unhook(owner);
    if (!f) return;
    s.hooked = f;
    s.onHurt = (amount: number) => this.onOwnerHurt(owner, amount);
    f.on('damaged', s.onHurt);
  }

  private unhook(owner: Owner): void {
    const s = this.side(owner);
    if (s.hooked && s.onHurt) s.hooked.off('damaged', s.onHurt);
    s.hooked = null;
    s.onHurt = null;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  private takeRefine(owner: Owner): number {
    const s = this.side(owner);
    const r = s.refine;
    s.refine = 0;
    return r;
  }

  private launch(owner: Owner, kind: ShardKind, x: number, y: number, ang: number, refine: number): void {
    const [speed, range] = kind === 'starter' ? [STARTER_SPEED, STARTER_RANGE] : kind === 'burst' ? [BURST_SPEED, BURST_RANGE] : [BARRAGE_SPEED, BARRAGE_RANGE];
    this.side(owner).shards.push({
      kind, x, y, ang, speed, traveled: 0, range, hue: this.side(owner).hue, refine, seed: Math.random() * 10, bounced: false,
    });
  }

  /** Click: a flaming shard — or, under Flaming Hands, one shard of the barrage. */
  doStarter(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatar(owner);
    if (this.now < s.handsUntil) {
      const spread = BARRAGE_FAN[s.fanIx++ % BARRAGE_FAN.length];
      const hand = av ? av.handPos((s.fanIx % 2) as 0 | 1) : { x: f.x, y: f.y };
      this.launch(owner, 'barrage', hand.x, hand.y, ang + spread, this.takeRefine(owner));
      if (s.fanIx % 3 === 0) this.sfx(owner, 'whoosh', f.x, 1.9 + Math.random() * 0.2, 0.18);
      return;
    }
    this.launch(owner, 'starter', f.x + Math.cos(ang) * 18, f.y + Math.sin(ang) * 18, ang, this.takeRefine(owner));
    av?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.4);
    this.sfx(owner, 'status-burn', f.x, 1.6, 0.2);
  }

  /** E: the hands become a blur of fire for six seconds. */
  doHands(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.handsUntil = this.now + this.handsMs(owner);
    s.nextBarrage = 0;
    s.heldFrom = 0;
    s.burstDue = this.up(owner, 'e');
    this.avatar(owner)?.play('flex');
    this.flare(owner);
    this.sfx(owner, 'flame-burst', f.x, 1.1, 0.6);
  }

  /** How long until the next barrage shard: shorter the longer it is held, with Acceleration. */
  private barrageEvery(owner: Owner): number {
    const s = this.side(owner);
    if (!this.up(owner, 'e')) return BARRAGE_EVERY_MS;
    if (!s.heldFrom) s.heldFrom = this.now;
    return Phaser.Math.Linear(BARRAGE_EVERY_MS, ACCEL_EVERY_MS, Math.min(1, (this.now - s.heldFrom) / ACCEL_MS));
  }

  /** Acceleration: the hands burn out with a shotgun blast of shards. */
  private tickBurst(owner: Owner): void {
    const s = this.side(owner);
    if (!s.burstDue || this.now < s.handsUntil) return;
    s.burstDue = false;
    const f = this.fighter(owner);
    if (!this.simulates(owner) || !this.alive(f) || Date.now() < Math.max(f.disarmedUntil, f.silencedUntil)) return;
    const ang = this.aimOf(owner);
    this.burst(owner, ang);
    this.tell(owner, `flt-bu:${ang.toFixed(3)}`);
  }

  private burst(owner: Owner, ang: number): void {
    const f = this.fighter(owner);
    for (let i = 0; i < BURST_COUNT; i++) {
      const a = ang + (i / (BURST_COUNT - 1) * 2 - 1) * BURST_HALF;
      this.launch(owner, 'burst', f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, a, 0);
    }
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'explosion-medium', f.x, 1.6, 0.45);
    this.sfx(owner, 'whoosh', f.x, 1.2, 0.5);
  }

  /** Nothing is holding this body where it is. */
  private canDash(f: Fighter): boolean {
    return this.now >= Math.max(f.frozenUntil, f.highGravityUntil, f.mobilityBlockedUntil) && Date.now() >= f.stunnedUntil;
  }

  /** R: dash along the aim with the blade raking the floor. Takes every Refining Fire stack with it. */
  doStriker(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!this.alive(f) || !this.canDash(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const refine = this.takeRefine(owner);
    s.strike = {
      ang, until: this.now + STRIKER_MS, refine, hue: s.hue, again: this.now < s.againUntil,
      lastX: f.x, lastY: f.y, run: 0, nextRake: 0, nextFlame: 0, hit: new Set(),
    };
    s.againUntil = 0;
    this.avatar(owner)?.play('dash', ang);
    this.flare(owner);
    this.sfx(owner, 'dash', f.x, 1.1, 0.6);
    this.sfx(owner, 'clang', f.x, 1.9, 0.25);
    if (refine) this.sfx(owner, 'flame-burst', f.x, 1.2, 0.35 + refine * 0.1);
  }

  private tickStrike(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const k = s.strike;
    if (!k) return;
    const f = this.fighter(owner);
    if (!this.alive(f) || (!f.netGhost && !this.canDash(f))) { s.strike = null; return; }
    const c = Math.cos(k.ang);
    const sn = Math.sin(k.ang);
    const b = this.api.bounds;
    const inside = (x: number, y: number, pad: number): { x: number; y: number } => ({
      x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad),
    });
    const r = this.bodyR(f);
    const x0 = k.lastX;
    const y0 = k.lastY;
    // The player is driven by `playerVelocity`, a bot from here; a replica's own body lags, so its line is worked out.
    let at: { x: number; y: number } = f;
    if (f.netGhost) at = inside(x0 + c * STRIKER_SPEED * dt, y0 + sn * STRIKER_SPEED * dt, r);
    else if (owner === 'npc') {
      at = inside(f.x + c * STRIKER_SPEED * dt, f.y + sn * STRIKER_SPEED * dt, r);
      f.setPosition(at.x, at.y);
    }
    const x1 = at.x;
    const y1 = at.y;
    k.lastX = x1;
    k.lastY = y1;
    // What the blade throws up along the stretch just covered.
    const step = Math.hypot(x1 - x0, y1 - y0);
    const from = k.run;
    k.run += step;
    const point = (d: number): { x: number; y: number } => {
      const u = step > 0 ? (d - from) / step : 0;
      return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u };
    };
    for (; step > 0 && k.nextRake <= k.run; k.nextRake += RAKE_EVERY) {
      const p = point(k.nextRake);
      this.addFx(owner, 'rake', p.x, p.y + r * 0.7, k.ang + Math.PI, 1 + k.refine * 0.25, k.hue);
    }
    for (; k.refine > 0 && step > 0 && k.nextFlame <= k.run; k.nextFlame += TRAIL_EVERY) {
      const p = point(k.nextFlame);
      this.flames.push({
        owner, x: p.x, y: p.y + r * 0.4, r: splashOf(f, TRAIL_R), refine: k.refine, hue: k.hue, born: this.now, until: this.now + TRAIL_MS, seed: Math.random() * 10,
      });
    }
    // Everyone it ran through since last frame.
    const line = new Phaser.Geom.Line(x0, y0, x1, y1);
    for (const t of this.targetsOf(owner)) {
      if (k.hit.has(t)) continue;
      const near = step > 0 ? Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Math.Vector2(t.x, t.y)) : { x: x1, y: y1 };
      const u = step > 0 ? Phaser.Math.Clamp(((near.x - x0) * c + (near.y - y0) * sn) / step, 0, 1) : 0;
      if (Math.hypot(t.x - (x0 + (x1 - x0) * u), t.y - (y0 + (y1 - y0) * u)) > r + this.bodyR(t) + STRIKER_REACH) continue;
      k.hit.add(t);
      this.strikeHits(owner, k, t);
    }
    if (this.now < k.until) return;
    s.strike = null;
    if (this.up(owner, 'r')) this.finish(owner, k, x1, y1);
  }

  /** Flint Finisher: two blades across whatever stands where the dash ends. Every flame is whole again, and 3s more. */
  private finish(owner: Owner, k: Strike, x: number, y: number): void {
    const f = this.fighter(owner);
    const r = splashOf(f, FINISH_R);
    this.addFx(owner, 'finish', x, y, k.ang, r / FINISH_R, k.hue);
    const av = this.avatar(owner);
    if (av instanceof FlintAvatar) av.cross(k.ang);
    av?.play('sweep', k.ang);
    this.sfx(owner, 'slash', x, 1.05, 0.6);
    this.sfx(owner, 'clang', x, 1.2, 0.4);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y) - this.bodyR(t);
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - y, t.x - x) - k.ang));
      if (d > r || (off > FINISH_HALF && d > FINISH_NEAR)) continue;
      this.hit(owner, t, FINISH_DMG * this.alightMult(owner));
      if (!this.alive(t)) continue;
      if (!this.isBurning(t, owner)) this.ignite(owner, t, BURN_DPS[k.refine], BURN_MS, 0, k.hue);
      for (const h of this.flamesOn(t, owner)) {
        h.until = Math.max(h.until, this.now + h.full * t.statusDurMult);
        this.stretch(h, FINISH_EXT_MS * t.statusDurMult);
      }
      this.tellFlames(owner, t);
    }
  }

  /** The dash runs through somebody: a cut and a burn, and if they were already alight, a strike off them. */
  private strikeHits(owner: Owner, k: Strike, t: Fighter): void {
    this.sfx(owner, 'slash', t.x, 1.3, 0.5);
    if (!this.simulates(owner)) return;
    const lit = this.isBurning(t, owner);
    this.hit(owner, t, STRIKER_DMG[k.refine] * this.alightMult(owner));
    this.ignite(owner, t, BURN_DPS[k.refine], BURN_MS, STRIKER_EXT_MS, k.hue);
    if (!lit) return;
    this.stat(owner, 'strikeOffs');
    const s = this.side(owner);
    this.addFx(owner, 'strike', t.x, t.y - 6, k.ang);
    this.sfx(owner, 'clang', t.x, 1.5, 0.5);
    s.refine = Math.min(REFINE_MAX, s.refine + 1);
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(`flt-rf:${s.refine}`);
    if (k.again || this.now < s.againUntil) return;
    // The dash comes back, once: until it would have been ready anyway, the next one is this one.
    const f = this.fighter(owner);
    s.againUntil = this.now + Math.max(0, 1 - f.getCooldownRatio(FLINT_ID.striker)) * STRIKER_COOLDOWN_MS;
    f.resetCooldown(FLINT_ID.striker);
  }

  /** The flame trail: a tick of damage, and a burn that cannot run down while they stand in it. */
  private tickFlames(): void {
    if (!this.flames.length) return;
    const now = this.now;
    this.flames = this.flames.filter((p) => now < p.until);
    for (const owner of BOTH) {
      if (!this.simulates(owner)) continue;
      const s = this.side(owner);
      const mine = this.flames.filter((p) => p.owner === owner);
      if (!mine.length) { s.scorch.clear(); continue; }
      for (const t of this.targetsOf(owner)) {
        if (now < (s.scorch.get(t) ?? 0)) continue;
        const on = mine.filter((p) => Math.hypot(p.x - t.x, p.y - t.y) < p.r + this.bodyR(t) * 0.5);
        if (!on.length) continue;
        s.scorch.set(t, now + TRAIL_TICK_MS);
        this.hit(owner, t, TRAIL_DMG, true);
        // The hottest patch of each colour they are standing in; the stoking counts once.
        const byHue = new Map<number, number>();
        for (const p of on) byHue.set(p.hue, Math.max(byHue.get(p.hue) ?? 0, p.refine));
        let ext = TRAIL_EXT_MS;
        for (const [hue, refine] of byHue) { this.ignite(owner, t, BURN_DPS[refine], TRAIL_BURN_MS, ext, hue); ext = 0; }
      }
    }
  }

  /** F: flint on steel. The next shard or Firestriker burns hotter; sometimes the striker catches. */
  doRefine(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.refine = Math.min(REFINE_MAX, s.refine + 1);
    const ang = f.facingAngle - Math.PI / 2;
    this.addFx(owner, 'strike', f.x + Math.cos(f.facingAngle) * 22, f.y + Math.sin(f.facingAngle) * 22 - 6, ang);
    this.avatar(owner)?.play('clap');
    this.flare(owner);
    this.sfx(owner, 'clang', f.x, 1.6, 0.4);
    this.sfx(owner, 'zap', f.x, 1.8, 0.2);
    // The backfire is rolled on the machine that owns the Flint user (`flt-sb` tells the other).
    if (this.simulates(owner) && (this.focus(owner, 'backdraft') || Math.random() < BACKFIRE_CHANCE)) this.setSelfBurn(owner);
    if (this.up(owner, 'f')) this.accelerate(owner);
  }

  /** Accelerant: a ring of fire off the steel. Every flame it washes over burns faster until it goes out. */
  private accelerate(owner: Owner): void {
    const f = this.fighter(owner);
    const r = splashOf(f, BLAST_R);
    this.addFx(owner, 'blast', f.x, f.y, 0, r);
    this.sfx(owner, 'flame-burst', f.x, 1.35, 0.55);
    if (!this.simulates(owner)) return;
    this.api.notifyAoe(f.x, f.y, r, owner, BLAST_DMG);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > r + this.bodyR(t)) continue;
      const lit = this.flamesOn(t, owner);
      for (const h of lit) {
        h.haste = Math.min(HASTE_MAX, h.haste + 1);
        h.nextTick = Math.min(h.nextTick, this.now + BURN_TICK_MS / (1 + HASTE_STEP * h.haste));
      }
      if (lit.length) this.tellFlames(owner, t);
      this.hit(owner, t, BLAST_DMG);
    }
  }

  // ── Mastery ────────────────────────────────────────────────────────────────

  /** C, Geomancy: every flame from now on is the next colour. */
  doGeomancy(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.hasGeomancy(owner) || !this.alive(f) || this.now < s.geoAt) return false;
    s.geoAt = this.now + GEOMANCY_CD_MS;
    this.setHue(owner, (s.hue + 1) % HUES.length);
    this.tell(owner, `flt-hu:${s.hue}`);
    return true;
  }

  private setHue(owner: Owner, hue: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.hue = hue;
    if (!this.alive(f)) return;
    this.addFx(owner, 'hue', f.x, f.y);
    this.avatar(owner)?.play('flex');
    this.flare(owner);
    this.sfx(owner, 'flame-burst', f.x, 0.9 + hue * 0.18, 0.5);
    this.sfx(owner, 'stone-rise', f.x, 1.5, 0.3);
  }

  /** Midnight Vigil: a spear goes to whoever's flames are about to go out. */
  private tickVigil(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (this.mastered(owner) && this.simulates(owner) && this.alive(this.fighter(owner))) {
      let want: Fighter | null = null;
      let least = VIGIL_LOW_MS;
      for (const t of this.targetsOf(owner)) {
        if (s.darts.some((d) => d.t === t)) continue;
        for (const h of this.flamesOn(t, owner)) if (h.until - this.now < least) { least = h.until - this.now; want = t; }
      }
      const i = s.vigil.findIndex((at) => this.now >= at);
      if (want && i >= 0) {
        this.throwSpear(owner, i, want);
        this.relay(owner, `flt-vi:${i}`);
      }
    }
    for (const d of [...s.darts]) {
      const live = this.alive(d.t) && this.now - d.born < VIGIL_FLY_MS;
      const gap = Math.hypot(d.t.x - d.x, d.t.y - d.y);
      const step = VIGIL_SPEED * dt;
      if (live && gap > step + this.bodyR(d.t) * 0.6) {
        d.ang = Math.atan2(d.t.y - d.y, d.t.x - d.x);
        d.x += Math.cos(d.ang) * step;
        d.y += Math.sin(d.ang) * step;
        continue;
      }
      s.darts.splice(s.darts.indexOf(d), 1);
      if (live) this.spearHits(owner, d);
    }
  }

  private throwSpear(owner: Owner, i: number, t: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.vigil[i] = this.now + VIGIL_BACK_MS;
    const [sx, sy] = VIGIL_SEAT[i];
    s.darts.push({
      t, x: f.x + sx, y: f.y + sy, ang: Math.atan2(t.y - f.y, t.x - f.x), born: this.now, hue: s.hue,
      flames: this.flamesOn(t, owner).map((h) => ({ hue: h.hue, dps: h.dps, full: h.full })),
    });
    this.flare(owner);
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.55);
  }

  /** Every flame it was sent for is whole again, even one that went out on the way. */
  private spearHits(owner: Owner, d: Dart): void {
    const { t } = d;
    this.addFx(owner, 'erupt', t.x, t.y, 0, 0.2, d.hue);
    this.sfx(owner, 'stab', t.x, 1, 0.5);
    this.sfx(owner, 'status-burn', t.x, 0.9, 0.5);
    if (!this.simulates(owner)) return;
    this.hit(owner, t, VIGIL_DMG);
    if (!this.alive(t)) return;
    for (const fl of d.flames) {
      const h = this.flamesOn(t, owner).find((x) => x.hue === fl.hue);
      const ms = fl.full * t.statusDurMult;
      if (!h) { this.makeHeat(t, owner, false, fl.hue, fl.dps, ms, fl.full); continue; }
      h.until = Math.max(h.until, this.now + ms);
      h.total = Math.max(h.total, h.until - this.now);
    }
    this.tellFlames(owner, t);
  }

  /** Q: a flaming blade swept all the way round. Every enemy it cuts is stunned, then erupts. */
  doShock(owner: Owner): void {
    const f = this.fighter(owner);
    const ang = f.facingAngle;
    this.addFx(owner, 'slash', f.x, f.y, ang);
    const av = this.avatar(owner);
    if (av instanceof FlintAvatar) av.swing(ang);
    av?.play('sweep', ang);
    this.sfx(owner, 'flame-burst', f.x, 0.8, 0.8);
    this.sfx(owner, 'slash', f.x, 0.8, 0.6);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > this.shockR(owner) + this.bodyR(t)) continue;
      this.hit(owner, t, SHOCK_DMG);
      this.shock(owner, t);
    }
  }

  private shock(owner: Owner, t: Fighter): void {
    this.shocks = this.shocks.filter((x) => x.f !== t);
    this.shocks.push({ f: t, by: owner, start: this.now, seed: Math.random() * 10 });
    this.stun(t, SHOCK_STUN_MS);
    if (t === this.api.npc) this.relay(owner, 'flt-ts');
  }

  /** A hard stun (mirrored online as `stunned`); the body is held still in `holdStunned`. */
  private stun(f: Fighter, ms: number): void {
    if (f.netGhost || f.unstoppable) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) this.unhook(o);
    this.sides = { player: makeSide(), npc: makeSide() };
    this.heats = [];
    this.shocks = [];
    this.flames = [];
    this.selfTicking = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new FlintAvatar(this.api.scene, (base) => this.col(owner)(base));
  }

  private ensureAvatars(): void {
    if (this.isFlint('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isFlint('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isFlint('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isFlint('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isFlint('player') || this.isFlint('npc')) return false;
    if (this.heats.length || this.shocks.length || this.flames.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => this.side(o).shards.length || this.side(o).fx.length || this.side(o).strike || this.side(o).darts.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    for (const owner of BOTH) {
      if (this.isFlint(owner)) this.hookOwner(owner); else this.unhook(owner);
      if (!(this.isFlint(owner) && this.alive(this.fighter(owner)))) {
        const s = this.side(owner);
        s.handsUntil = 0;
        s.refine = 0;
        s.burstDue = false;
      }
      this.tickStrike(owner, dt);
      this.tickBurst(owner);
      this.tickShards(owner, dt);
      this.tickVigil(owner, dt);
      const s = this.side(owner);
      s.fx = s.fx.filter((e) => this.now - e.born < this.fxMs(e.kind));
    }
    this.tickFlames();
    this.tickHeats();
    this.tickShocks();
    this.holdStunned();
    this.draw();
    this.updateAvatars(delta);
  }

  private fxMs(kind: Fx['kind']): number {
    return kind === 'slash' ? SLASH_MS : kind === 'erupt' ? ERUPT_FX_MS : kind === 'strike' || kind === 'blast' ? 520 : kind === 'hue' ? 620 : FX_MS;
  }

  /** Backdraft: everything thrown or struck while alight hits harder. */
  private alightMult(owner: Owner): number {
    return this.focus(owner, 'backdraft') && this.heatOn(this.fighter(owner), owner, true) ? BACKDRAFT_DMG : 1;
  }

  /** A shard lands on a body: its damage, and it lights or stokes the burn. */
  private shardHits(owner: Owner, sh: Shard, t: Fighter): void {
    if (!this.simulates(owner)) return;
    const starter = sh.kind === 'starter';
    if (starter) this.stat(owner, 'starterHits');
    const base = sh.kind === 'burst' ? BURST_DMG : !starter ? BARRAGE_DMG : this.focus(owner, 'blur') ? BLUR_STARTER_DMG : STARTER_DMG;
    this.hit(owner, t, base * this.alightMult(owner));
    const dps = BURN_DPS[sh.refine];
    if (starter) this.ignite(owner, t, dps, BURN_MS, STARTER_EXT_MS, sh.hue);
    else this.ignite(owner, t, dps, BARRAGE_BURN_MS, BARRAGE_EXT_MS, sh.hue);
    if (!starter) this.stat(owner, 'barrageHits');
    this.sfx(owner, 'stab', t.x, 1.5, starter ? 0.35 : 0.15);
  }

  private tickShards(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    const targets = this.targetsOf(owner);
    for (const sh of [...s.shards]) {
      const step = sh.speed * dt;
      sh.x += Math.cos(sh.ang) * step;
      sh.y += Math.sin(sh.ang) * step;
      sh.traveled += step;
      const out = sh.x < b.left || sh.x > b.right || sh.y < b.top || sh.y > b.bottom;
      let dead = out;
      if (out && sh.kind !== 'starter' && !sh.bounced && this.focus(owner, 'blur')) {
        // Blur: off the wall once, with its full reach again.
        sh.bounced = true;
        sh.traveled = 0;
        const across = sh.x < b.left || sh.x > b.right;
        sh.ang = across ? Math.PI - sh.ang : -sh.ang;
        sh.x = Phaser.Math.Clamp(sh.x, b.left, b.right);
        sh.y = Phaser.Math.Clamp(sh.y, b.top, b.bottom);
        dead = false;
      }
      // Bodies.
      if (!dead) {
        for (const t of targets) {
          const pad = sh.kind === 'starter' ? 5 : 3;
          if (Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + pad) continue;
          this.shardHits(owner, sh, t);
          dead = true;
          break;
        }
      }
      if (sh.traveled >= sh.range) dead = true;
      if (dead) {
        const i = s.shards.indexOf(sh);
        if (i >= 0) s.shards.splice(i, 1);
      }
    }
  }

  private tickShocks(): void {
    const now = this.now;
    for (const sh of [...this.shocks]) {
      if (now - sh.start < SHOCK_STUN_MS) continue;
      this.shocks.splice(this.shocks.indexOf(sh), 1);
      if (!this.alive(sh.f)) continue;
      // The eruption: every second left on the burn at once.
      const left = this.burnLeft(sh.f, sh.by);
      this.addFx(sh.by, 'erupt', sh.f.x, sh.f.y, 0, Math.min(1, 0.35 + left / 60));
      this.sfx(sh.by, 'explosion-medium', sh.f.x, 1.1, 0.65);
      this.sfx(sh.by, 'status-burn', sh.f.x, 0.7, 0.6);
      this.api.scene.cameras.main.shake(140, 0.004 + Math.min(0.006, left / 8000));
      // The owner's machine decides what is left burning; ours only draws the eruption.
      if (!this.simulates(sh.by)) continue;
      const was = this.flamesOn(sh.f, sh.by);
      if (was.length) this.stat(sh.by, 'eruptions');
      this.hit(sh.by, sh.f, ERUPT_BASE + left);
      if (this.focus(sh.by, 'flashpoint')) for (const h of was) h.until = now + (h.until - now) * FLASHPOINT_KEEP;
      else this.clearHeat(sh.by, sh.f);
      // Embers of Doom: whatever was detonated catches again, hotter.
      if (this.up(sh.by, 'q') && this.alive(sh.f)) {
        for (const h of was) {
          const fresh = BURN_MS * sh.f.statusDurMult;
          const ms = this.focus(sh.by, 'flashpoint') ? Math.max(h.until - now, fresh) : fresh;
          this.makeHeat(sh.f, sh.by, false, h.hue, Math.max(h.dps, Math.min(EMBER_DPS_MAX, h.dps + EMBER_DPS)), ms, BURN_MS);
        }
      }
      this.tellFlames(sh.by, sh.f);
    }
  }

  /** Stunned bodies this machine owns stand still (after movement). */
  private holdStunned(): void {
    const wall = Date.now();
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies]);
    for (const f of bodies) {
      if (!f?.active || f.netGhost || f.unstoppable || wall >= f.stunnedUntil) continue;
      if (!this.shocks.some((s) => s.f === f)) continue;
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.flames) {
      drawFlameTrail(gg, this.col(p.owner, p.hue), p.x, p.y, p.r, Math.min(1, (now - p.born) / 140, (p.until - now) / 600), p.refine / REFINE_MAX, t, p.seed);
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      const scorching = this.up(owner, 'click');
      for (const sh of s.shards) {
        drawShard(ag, this.col(owner, sh.hue), sh.x, sh.y, sh.ang, sh.kind === 'starter' ? 1 : sh.kind === 'burst' ? 0.75 : 0.6, sh.refine, t, sh.seed, 1, scorching);
      }
      for (const d of s.darts) drawVigilSpear(ag, this.col(owner, d.hue), d.x, d.y, d.ang, t, 1);
      for (const e of s.fx) {
        const col = this.col(owner, e.hue);
        const k = (now - e.born) / this.fxMs(e.kind);
        if (e.kind === 'strike') drawStrike(ag, col, e.x, e.y, e.ang, k, e.seed);
        else if (e.kind === 'rake') drawRake(gg, col, e.x, e.y, e.ang, k, e.seed, e.power);
        else if (e.kind === 'slash') drawSlashRing(gg, col, e.x, e.y, this.shockR(owner), k, e.ang);
        else if (e.kind === 'finish') drawFinisher(ag, col, e.x, e.y, e.ang, FINISH_R * e.power, k, e.seed);
        else if (e.kind === 'blast') drawAccelerant(gg, col, e.x, e.y, e.power, k, e.seed, t);
        else if (e.kind === 'hue') drawGeomancy(gg, col, e.x, e.y, k, e.seed);
        else drawEruption(ag, col, e.x, e.y, 70, k, e.seed, e.power);
      }
    }

    // Molten lines on the stunned.
    for (const sh of this.shocks) {
      if (!this.alive(sh.f) || !sh.f.visible) continue;
      drawMoltenLines(ag, this.col(sh.by), sh.f.x, sh.f.y, this.bodyR(sh.f), (now - sh.start) / SHOCK_STUN_MS, sh.seed, t);
    }

    // Burns, and a heat counter for each flame over each burning head.
    const shown = new Map<Fighter, Heat[]>();
    for (const h of this.heats) {
      if (now >= h.until || !this.alive(h.f) || !h.f.visible || h.f.alpha <= 0.1) continue;
      const fade = Math.min(1, (h.until - now) / 300);
      drawBurn(ag, this.col(h.by, h.hue), h.f.x, h.f.y, this.bodyR(h.f), h.dps / BURN_DPS[REFINE_MAX], t * (1 + h.haste * 0.15), h.seed, fade);
      const cur = shown.get(h.f);
      if (cur) cur.push(h); else shown.set(h.f, [h]);
    }
    for (const [f, all] of shown) for (const [i, h] of all.sort((a, b) => a.hue - b.hue).entries()) {
      const left = (h.until - now) / Math.max(1, h.total);
      const fade = Math.min(1, (h.until - now) / 300);
      const shaking = this.shocks.some((s) => s.f === f);
      drawHeatCounter(hg, this.col(h.by, h.hue), f.x + (i - (all.length - 1) / 2) * 25, f.y - this.bodyR(f) - 34, left, h.dps / BURN_DPS[REFINE_MAX], t, fade, shaking, h.haste);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      const blazing = this.now < s.handsUntil;
      av.setHold(blazing ? 'spray' : null, ang);
      if (av instanceof FlintAvatar) {
        av.setHue(s.hue);
        av.spears = this.mastered(owner) ? s.vigil.map((at) => Phaser.Math.Clamp(1 - (at - this.now) / 1200, 0, 1)) : [];
        av.refine = s.refine;
        av.blazing = blazing;
        av.drag = s.strike ? s.strike.ang : null;
        av.burning = !!this.heatOn(f, owner, true);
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
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isFlint('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown()) {
      if (this.now < s.handsUntil) {
        // The barrage: every shard is a real cast on the kit's own beat (so it replays online).
        if (time >= s.nextBarrage) {
          s.nextBarrage = time + this.barrageEvery('player');
          p.resetCooldown(FLINT_ID.starter);
          p.castAbility(FLINT_ID.starter, ctx());
        }
      } else {
        p.castAbility(FLINT_ID.starter, ctx());
      }
    } else {
      s.heldFrom = 0;
    }
    if (just(eKey)) p.castAbility(FLINT_ID.hands, ctx());
    if (just(rKey) && !s.strike && this.canDash(p)) p.castAbility(FLINT_ID.striker, ctx());
    // Accelerant's blast is worth a strike even with the stacks full.
    if (just(fKey) && (s.refine < REFINE_MAX || this.up('player', 'f'))) p.castAbility(FLINT_ID.refine, ctx());
    if (just(qKey)) p.castAbility(FLINT_ID.shock, ctx());
    if (this.hasGeomancy('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil) || !this.doGeomancy('player'))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    return !!me && (!!this.sides.player.strike || (Date.now() < me.stunnedUntil && this.shocks.some((s) => s.f === me)));
  }

  playerVelocity(): { vx: number; vy: number } | null {
    const k = this.sides.player.strike;
    return k ? { vx: Math.cos(k.ang) * STRIKER_SPEED, vy: Math.sin(k.ang) * STRIKER_SPEED } : null;
  }

  locksNpc(): boolean { return !!this.sides.npc.strike && !this.api.npc?.netGhost; }

  /** Firestriker runs through a horde, not into it. */
  passesBodies(): boolean { return !!this.sides.player.strike; }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === FLINT_ID.hands && time < s.handsUntil) return (s.handsUntil - time) / this.handsMs('player');
    if (abilityId === FLINT_GEOMANCY_ID && this.isFlint('player')) return Phaser.Math.Clamp(1 - (s.geoAt - time) / GEOMANCY_CD_MS, 0, 1);
    return null;
  }

  /** Online pseudo-casts: anything `flt-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('flt-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const now = this.now;
    switch (parts[0]) {
      case 'flt-ht': {
        // The npc's Flint burns us: drawn here, ticked on their machine.
        if (!this.alive(me)) break;
        const on = new Set<number>();
        for (const bit of (parts[1] ?? '').split('/')) {
          const [hue, dps, ms, haste] = bit.split(',').map(Number);
          if (!HUES[hue] || !(dps > 0) || !(ms > 0)) continue;
          on.add(hue);
          const h = this.flamesOn(me, 'npc').find((x) => x.hue === hue) ?? this.makeHeat(me, 'npc', false, hue, dps, ms);
          h.dps = dps;
          h.until = now + ms;
          h.total = Math.max(h.total, ms);
          h.haste = haste || 0;
        }
        this.heats = this.heats.filter((h) => h.f !== me || h.by !== 'npc' || h.self || on.has(h.hue));
        break;
      }
      case 'flt-hx':
        this.heats = this.heats.filter((h) => !(h.f === me && h.by === 'npc' && !h.self));
        break;
      case 'flt-sb': {
        this.makeHeat(this.api.npc, 'npc', true, this.sides.npc.hue, SELF_BURN_DPS, SELF_BURN_MS);
        break;
      }
      case 'flt-hu':
        if (HUES[n(1)]) this.setHue('npc', n(1));
        break;
      case 'flt-bu':
        // Each player sees the arena flipped left to right.
        if (this.alive(this.api.npc)) this.burst('npc', this.api.isInvasion ? n(1) : Math.PI - n(1));
        break;
      case 'flt-vi':
        if (this.alive(me) && this.alive(this.api.npc)) this.throwSpear('npc', n(1) ? 1 : 0, me);
        break;
      case 'flt-rf':
        this.sides.npc.refine = Phaser.Math.Clamp(Math.round(n(1)), 0, REFINE_MAX);
        break;
      case 'flt-ts':
        // Their blade caught us: our own machine holds us still and draws the molten lines.
        if (!this.alive(me)) break;
        this.shocks = this.shocks.filter((x) => x.f !== me);
        this.shocks.push({ f: me, by: 'npc', start: now, seed: Math.random() * 10 });
        this.stun(me, SHOCK_STUN_MS);
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Burn → Thermal Shock: only slash when the target near us carries a burn worth detonating.
  //   Burn → Firestriker: run through somebody who is alight, which gives a stack and the dash back…
  //   Firestriker → Firestriker: …and go straight back through them with it, now refined, leaving the trail.
  //   Refining Fire → Firestriker: two stacks first when it has to be thrown at somebody unlit.
  //   Flaming Hands → stoking: open the barrage on a target that is already burning, in range.
  //   Burn → Accelerant: strike steel next to somebody alight, full stacks or not, so their flames run faster.
  //   Burn → Flint Finisher: dash at somebody alight who stands where the dash ends, to make the flames whole.
  //   Burn → Geomancy: once one colour is well alight, change to one they are not burning with.
  //   Backfire → retaliation: while we are alight, press in — their hits on us stoke their burn.

  /** Thermal Shock would pay: the target is in the blade's reach with this much burn on it. */
  npcShockWorth(t: Fighter): boolean {
    const n = this.api.npc;
    if (Math.hypot(t.x - n.x, t.y - n.y) > this.shockR('npc') + this.bodyR(t) - 8) return false;
    return this.burnLeft(t, 'npc') >= 22;
  }

  /** A dash at the target would run clean through them from here. */
  npcStrikeLine(t: Fighter): boolean {
    const n = this.api.npc;
    const reach = this.up('npc', 'r') && this.isBurning(t, 'npc') ? STRIKER_DIST + FINISH_R - 20 : STRIKER_DIST - 20;
    return !this.sides.npc.strike && this.canDash(n) && Math.hypot(t.x - n.x, t.y - n.y) < reach;
  }

  /** Accelerant would catch flames that can still burn faster, and have time left to. */
  npcBlastWorth(t: Fighter): boolean {
    const n = this.api.npc;
    if (!this.up('npc', 'f') || Math.hypot(t.x - n.x, t.y - n.y) > BLAST_R + this.bodyR(t) - 8) return false;
    return this.flamesOn(t, 'npc').some((h) => h.haste < HASTE_MAX && h.until - this.now > 1500);
  }

  /** The colour we have is well alight on them, and the next one is not. */
  npcHueWorth(t: Fighter): boolean {
    const s = this.sides.npc;
    if (!this.hasGeomancy('npc') || this.now < s.geoAt) return false;
    const on = this.flamesOn(t, 'npc');
    const left = (hue: number): number => Math.max(0, ...on.filter((h) => h.hue === hue).map((h) => h.until - this.now));
    return left(s.hue) > 2500 && left((s.hue + 1) % HUES.length) < left(s.hue);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const self = b.self;
    const hands = this.now < s.handsUntil;
    const burning = this.isBurning(t, 'npc');
    const alight = !!this.heatOn(self, 'npc', true);

    if (!b.skipSpecials) {
      if (this.npcShockWorth(t)) { const c = cast(FLINT_ID.shock); if (c) return c; }
      if (Date.now() >= Math.max(self.disarmedUntil, self.silencedUntil) && this.npcHueWorth(t) && this.doGeomancy('npc')) return FLINT_GEOMANCY_ID;
      if (this.npcBlastWorth(t)) { const c = cast(FLINT_ID.refine); if (c) return c; }
      const ratio = self.getCooldownRatio(FLINT_ID.striker);
      if (ratio >= 1 && (burning || s.refine >= 2) && this.npcStrikeLine(t)) { const c = cast(FLINT_ID.striker); if (c) return c; }
      // Strike up to two stacks while the dash comes ready; if it has not by then, the next shard takes them.
      if (s.refine < 2 && !hands && ratio > 0.7 && b.dist > 140) { const c = cast(FLINT_ID.refine); if (c) return c; }
      // Backdraft: stay alight for as long as we can afford to.
      if (this.focus('npc', 'backdraft') && !alight && b.hpRatio > 0.4) { const c = cast(FLINT_ID.refine); if (c) return c; }
      if (burning && !hands && b.dist < BARRAGE_RANGE - 60) { const c = cast(FLINT_ID.hands); if (c) return c; }
    }
    // Close in for the slash while their burn builds (or while we are alight, to draw retaliation).
    const want = burning || alight ? this.shockR('npc') * 0.9 : STARTER_RANGE * 0.55;
    if (b.dist > want + 30) b.moveToward(t.x, t.y, want);
    if (hands) {
      if (this.now >= s.nextBarrage) {
        s.nextBarrage = this.now + this.barrageEvery('npc') * 1.3;
        self.resetCooldown(FLINT_ID.starter);
        return cast(FLINT_ID.starter);
      }
      return null;
    }
    if (b.dist < STARTER_RANGE) return cast(FLINT_ID.starter);
    return null;
  }
}
