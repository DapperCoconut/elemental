import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { ALKALINE_ID, ALKALINE_TEXT, AlkalineState, alkalineElement } from '../alkaline';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  ALK, AlkBuildingKind, AlkColorFn, AlkForm, AlkMode, AlkVehicle, AlkalineAvatar,
  drawAnarchyFlag, drawAuthorityBar, drawBomb, drawBoom, drawBuilding, drawCrate, drawCrosshair, drawCube,
  drawEmber, drawForcefieldDome, drawGuard, drawHeli, drawLandTile, drawMine, drawPlacementGhost, drawPlane,
  drawPylonLink, drawRadar, drawReservePool, drawRocket, drawRope, drawScorch, drawSkullMark, drawSmoke,
  drawSniperLine, drawSpear, drawTorch, drawTracer, drawTroop, drawVehicle,
} from './AlkalineVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const ALKALINE_ELEMENT_ID = 'alkaline';

type Slot = 'click' | 'e' | 'r' | 'f' | 'q';
const SLOT_ID: Record<Slot, string> = { click: ALKALINE_ID.click, e: ALKALINE_ID.e, r: ALKALINE_ID.r, f: ALKALINE_ID.f, q: ALKALINE_ID.q };
const ID_SLOT: Record<string, Slot> = { [ALKALINE_ID.click]: 'click', [ALKALINE_ID.e]: 'e', [ALKALINE_ID.r]: 'r', [ALKALINE_ID.f]: 'f', [ALKALINE_ID.q]: 'q' };

/** The kit's own cooldowns (the Fighter ones are a 250ms debounce), per state. */
const CD: Record<AlkalineState, Record<Slot, number>> = {
  basic: { click: 480, e: 1200, r: 1500, f: 900, q: 1000 },
  acid: { click: 700, e: 1200, r: 1500, f: 900, q: 1000 },
  dictator: { click: 1100, e: 10000, r: 15000, f: 6000, q: 800 },
  anarchy: { click: 900, e: 6000, r: 8000, f: 5000, q: 800 },
};

// ── Passives ─────────────────────────────────────────────────────────────────
const CELL = 40;
const AUTH_START = 100;
const AUTH_MAX = 1000;
/** Authority that arrives on its own, so nobody is ever locked out. */
const BASE_INCOME = 1.5;
const FACTORY_INCOME = 5;
const LAND_INCOME = 0.06;
const LAND_INCOME_CAP = 8;
/** Below this, damage penalties scale in: up to +30% taken and −30% dealt at 0. */
const LOW_AUTH = 50;
const LOW_AUTH_PENALTY = 0.3;
const SWAP_MS = 1200;
const DEFY_INVULN_MS = 700;

// ── Buildings ────────────────────────────────────────────────────────────────
const COST = { e: 50, r: 100, f: 30 };
const UPGRADE_COST = [0, 75, 150];
const HAMMER_S = 1.1;
const HEAL_FRAC_PER_S = 0.25;
const HEAL_AUTH_PER_S = 12;
const PLACE_REACH = 320;
const HALF = 18;
interface BDef { hp: number; tier: number; look?: AlkForm; up?: Partial<Record<AlkForm, AlkBuildingKind>> }
const BDEF: Record<AlkBuildingKind, BDef> = {
  factory: { hp: 90, tier: 0, look: 'basic', up: { basic: 'hospital' } },
  hospital: { hp: 120, tier: 1, look: 'basic', up: { acid: 'training' } },
  training: { hp: 140, tier: 2, look: 'acid' },
  barracks: { hp: 100, tier: 0, look: 'acid', up: { acid: 'battlebase' } },
  battlebase: { hp: 150, tier: 1, look: 'acid', up: { basic: 'security' } },
  security: { hp: 170, tier: 2, look: 'basic' },
  forcefield: { hp: 80, tier: 0, look: 'basic', up: { basic: 'pylon', acid: 'hangar' } },
  pylon: { hp: 110, tier: 1, look: 'basic' },
  hangar: { hp: 130, tier: 1, look: 'acid' },
  rocket: { hp: 80, tier: 0, look: 'acid', up: { acid: 'battery' } },
  battery: { hp: 130, tier: 1, look: 'acid' },
  barricade: { hp: 260, tier: 0, up: { basic: 'perimeter', acid: 'fort' } },
  perimeter: { hp: 380, tier: 1, look: 'basic', up: { acid: 'standpoint' } },
  standpoint: { hp: 480, tier: 2, look: 'acid' },
  fort: { hp: 320, tier: 1, look: 'acid', up: { basic: 'tank' } },
  tank: { hp: 300, tier: 2, look: 'basic' },
};
const KINDS = Object.keys(BDEF) as AlkBuildingKind[];
/** "Nearby" for hospitals, training grounds and pylons: the 5×5 around them. */
const AURA = CELL * 2.5;
/** The literal 3×3: forcefields, hangars, perimeters, standpoints. */
const BLOCK = CELL * 1.5;
const FIELD_SHIELD = 150;
const FIELD_REGEN = 6;
const FIELD_REGEN_DELAY = 3000;
const PYLON_HEAL = 4;
const PYLON_BOOST = 1.5;
const HOSPITAL_HEAL = 6;
const ROCKET = { range: 300, every: 2600, dmg: 14, r: 42 };
const BATTERY = { range: 420, every: 3200, dmg: 9, r: 38, burst: 4, gap: 150 };
const HANGAR = { range: 420, ms: 1500, every: 140, dmg: 2, nerfMs: 4000 };
const NERF_MULT = 0.8;
const STANDPOINT = { range: 240, every: 350, dmg: 2, boost: 1.2 };
const PERIMETER_DR = 0.75;
const FORT_THORNS = 0.3;
const FORT_THORNS_MAX = 5;
const TANK = { speed: 70, aggroMs: 6000, mgEvery: 200, mgDmg: 2.5, mgRange: 300, rocketEvery: 2200, rocketDmg: 12, standoff: 190 };

// ── Troops ───────────────────────────────────────────────────────────────────
const TROOP_CAP = 8;
const TROOP = { hp: 60, speed: 70, range: 230, every: 1100, dmg: 5, cost: 35, prodMs: 7000, perBase: 2 };
const ELITE = { hp: 120, speed: 62, range: 250, every: 1000, dmg: 9, cost: 60, prodMs: 10000, perBase: 2, armour: 0.6 };
const TRAINED = { dmg: 1.5, speed: 1.35, range: 1.3, ms: 20000 };
const ANARCHY_SOLDIERS = { hp: 30, mg: 3, rocketEvery: 3, rocketDmg: 8, rocketR: 36 };
const TROOP_R = 15;
const GUARD = { hp: 55, speed: 200, range: 230, every: 650, dmg: 3, cost: 40, prodMs: 8000, max: 3 };
const GUARD_R = 11;
const MARK_MS = 5000;
const DEMON_MARK_MS = 8000;
const DEMON_MULT = 1.3;

// ── Click ────────────────────────────────────────────────────────────────────
const CUBE = { speed: 520, dmg: 9, life: 2400, perBounce: 0.35, maxPower: 5, wallBounces: 2 };
const SPEAR = { speed: 720, dmg: 11, life: 1500, perPierce: 0.4, maxPower: 5 };

// ── Dictatorship ─────────────────────────────────────────────────────────────
const DICTATOR_MS = 25000;
const BOMB = { first: 90, gap: 58, delay: 750, stagger: 110, r: 46, dmg: 13 };
const CONVOY = { speed: 260, crush: 10, crushEvery: 600, buildingCrush: 35, jeepRange: 280, jeepEvery: 350, jeepDmg: 2, shellEvery: 1300, shellDmg: 10, dropEvery: 170, heal: 14, mineDmg: 14, mineR: 52 };
const CONVOY_LINE: Array<{ kind: AlkVehicle; lag: number; lat: number }> = [
  { kind: 'jeep', lag: 0, lat: -8 }, { kind: 'car', lag: 62, lat: 10 }, { kind: 'jeep', lag: 122, lat: -12 },
  { kind: 'tank', lag: 196, lat: 0 }, { kind: 'truck', lag: 272, lat: 9 }, { kind: 'jeep', lag: 338, lat: -6 },
];
const LIFT = { ms: 4000, speed: 230, standoff: 150, every: 180, dmg: 2.5, range: 330, hang: 46 };
const INTERCEPT = { ms: 1300, range: 460 };
const FEAR = { regen: 0.5, regenCap: 5, dr: 0.04, drCap: 0.4 };

// ── Anarchy ──────────────────────────────────────────────────────────────────
const ANARCHY_MS = 18000;
const ANARCHY_LOCKOUT_MS = 30000;
const ANARCHY_CD_MS = 40000;
const RADAR_R = 120;
const FLAG_R = 110;
const SNIPE = { ms: 1400, dmg: 28, vuln: 1.25, vulnMs: 5000, slow: 0.65, slowMs: 3000 };
const TORCH_R = 70;
const BURN = { frac: 0.07, emberEvery: 900, emberRange: 380, emberDmg: 5, step: 6, stepEvery: 500, attack: 4, spreadMs: 2500, troop: 10 };
const ANARCHY_BUFF = { per: 0.07, cap: 0.7 };

// Focuses
/** Handball: the arena's walls bank cubes too, and a cube bounces off the first bodies it hits. */
const HANDBALL_WALLS = 5;
const HANDBALL_BODIES = 2;
const HANDBALL_GUNS = 0.65;
const HANDBALL_SPEAR = 0.7;
/** Standing Army: more troops, cheaper, on longer marks. */
const ARMY_CAP = 12;
const ARMY_PER_BASE = 4;
const ARMY_COST = 0.6;
const ARMY_MARK_MS = 8000;
const ARMY_SHOTS = 0.65;
const ARMY_LAUNCHER = 1.5;
/** Junta: half the price, a shorter reign, longer bombing runs. */
const LAW_COST = 500;
const LAW_MS = 15000;
const LAW_BOMBS = 6;
const LAW_GUNS = 0.7;

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 150;

interface Building {
  id: number; owner: Owner; kind: AlkBuildingKind; look: AlkForm;
  cx: number; cy: number; x: number; y: number;
  hp: number; maxHp: number;
  born: number; hitAt: number; upAt: number; diedAt: number;
  nextAt: number; burst: number; burstAt: number;
  shield: number; shieldHitAt: number;
  aim: number; fireAt: number;
  heliAng: number; heliFireUntil: number; heliShotAt: number;
  aggroUntil: number; mgAt: number;
  burning: boolean; burnBy: Owner; emberAt: number; stepAt: number; spreadAt: number;
  boosted: boolean;
  hammer: number; hammerAt: number;
  seed: number;
}

interface Troop {
  id: number; owner: Owner; elite: boolean; home: number;
  x: number; y: number; hp: number; maxHp: number; facing: number;
  postX: number; postY: number;
  nextShot: number; volley: number; trainedUntil: number; anarchy: boolean;
  born: number; hitAt: number; diedAt: number; shotAt: number;
  walkT: number; moving: boolean; seed: number;
  /** Taken by Splice's Graft: it fires on any foe in range, not only the skull-marked. */
  grafted?: boolean;
}

interface Guard {
  id: number; owner: Owner; slot: number;
  x: number; y: number; hp: number; maxHp: number; facing: number;
  nextShot: number; born: number; hitAt: number; diedAt: number; shotAt: number;
  walkT: number; moving: boolean;
}

interface Shot {
  owner: Owner; kind: 'cube' | 'spear' | 'rocket' | 'ember';
  x: number; y: number; vx: number; vy: number;
  dmg: number; until: number; born: number;
  power: number; walls: number; bodies: number;
  hit: Set<object>; passed: Set<number>;
  sx: number; sy: number; tx: number; ty: number; r: number;
  look: AlkForm; friendly: boolean; seed: number; spin: number;
}

interface Tracer { x0: number; y0: number; x1: number; y1: number; born: number; c: number; w: number }
interface Fx { kind: 'boom' | 'scorch' | 'smoke' | 'order' | 'radar' | 'flag' | 'torch' | 'zap'; x: number; y: number; x1: number; y1: number; r: number; born: number; life: number; seed: number; acid: boolean; owner: Owner }
interface BombRun { owner: Owner; pts: Array<{ x: number; y: number; done: boolean }>; born: number; ang: number; seed: number }
interface ConvoyCar { kind: AlkVehicle; lag: number; lat: number; nextShot: number; fireAt: number; gun: number; nextCrush: number }
interface Convoy { owner: Owner; born: number; sx: number; sy: number; ang: number; len: number; seed: number; cars: ConvoyCar[]; dropped: number; hitAt: Map<Fighter, number>; smokeAt: number }
interface Pickup { owner: Owner; kind: 'crate' | 'mine'; x: number; y: number; born: number; until: number }
interface Lift { start: number; until: number; x: number; y: number; ang: number; dropX: number; dropY: number; nextShot: number; fireAt: number; leaveAt: number }
interface Intercept { owner: Owner; start: number; until: number; ax: number; ay: number; ang: number }
interface Snipe { owner: Owner; target: Fighter; born: number; fireAt: number }
interface Debuff { slowUntil: number; vulnUntil: number; nerfUntil: number }

interface Side {
  form: AlkForm; mode: AlkMode; modeStart: number; modeUntil: number;
  authority: number; authFlash: number; noGainUntil: number; anarchyReadyAt: number;
  pool: Record<AlkForm, number>; dead: Record<AlkForm, boolean>; poolInit: boolean; swapReadyAt: number;
  /** Each form's own burned health (`Fighter.scorchedHp`). */ scorch: Record<AlkForm, number>;
  cd: Map<string, { at: number; ms: number }>;
  marks: Map<Fighter, { until: number; ms: number; demon: boolean }>;
  fear: number; anarchy: number; regenAcc: number;
  hammerId: number; hammerT: number; hammerDone: boolean;
  pressOn: number; wasDown: boolean; wasRight: boolean;
  order: { x: number; y: number } | null;
  invUntil: number; invSet: boolean;
  lift: Lift | null;
  nextId: number;
  // Bot
  botHammerId: number; botThinkAt: number; botOrderAt: number;
  // Replica: what the owner's sim last told us
  remoteIncoming: number; remoteMark: number; remoteMarkLeft: number;
  fxOut: string[];
}

const makeSide = (): Side => ({
  form: 'basic', mode: null, modeStart: 0, modeUntil: 0,
  authority: AUTH_START, authFlash: 0, noGainUntil: 0, anarchyReadyAt: 0,
  pool: { basic: 0, acid: 0 }, dead: { basic: false, acid: false }, poolInit: false, swapReadyAt: 0, scorch: { basic: 0, acid: 0 },
  cd: new Map(), marks: new Map(),
  fear: 0, anarchy: 0, regenAcc: 0,
  hammerId: 0, hammerT: 0, hammerDone: false, pressOn: 0, wasDown: false, wasRight: false,
  order: null, invUntil: 0, invSet: false, lift: null, nextId: 1,
  botHammerId: 0, botThinkAt: 0, botOrderAt: 0,
  remoteIncoming: 1, remoteMark: 0, remoteMarkLeft: 0, fxOut: [],
});

export interface AlkalineExtras {
  stripTop: () => number;
}

/**
 * Alkaline — the hundredth element. See `src/elements/alkaline.ts` for the keys and the text of
 * every slot in every state.
 *
 * - **Two forms** (Space): Basic and Acid, each with its own full health bar (`pool`). A form
 *   that runs out of health is gone and the body falls into the other one (`Fighter.deathDefier`).
 * - **Authority**: 100 to start, 1000 max, the blue bar under the health bar. Factories, claimed
 *   land and a small trickle fill it; buildings, troops and upgrades spend it. Under 50 the body
 *   takes more and deals less (`Fighter.alkalineIncomingMult` / `alkalineOutgoingMult`).
 * - **The grid**: 40px cells. Buildings take one cell, stop enemy shots and have health. Troops
 *   and buildings claim the land they stand on (white under Basic, black under Acid).
 * - **Hammer**: hold the click on your own building: it upgrades along the current form's branch
 *   (see `BDEF`), or heals when that form has no upgrade for it. A fortification is dragged.
 * - **Troops** only shoot skull-marked enemies (the Acid spear, the Anarchist's radar) and go
 *   where right-click sends them.
 * - **Dictatorship** (Basic Q, 1000 authority) and **Anarchy** (Acid Q) swap every slot.
 *
 * Online the owner's sim decides everything of its own: buildings, troops and guards travel as an
 * `alk-s` snapshot (x mirrored in a duel, as-is for a co-op ally), gunfire as `alk-x`, form and mode as `alk-fm`. Debuffs on the
 * receiver's own body are `alk-db`, a fire set on the receiver's building `alk-ig`, a burn-down
 * credit `alk-ak`. Both sims stop shots on buildings and run the interceptor.
 */
export class AlkalineKit implements KitModule {
  readonly id = ALKALINE_ELEMENT_ID;
  private api: KitArenaApi & AlkalineExtras;
  private readonly pcol: AlkColorFn;
  private readonly ncol: AlkColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private landGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private authText: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private buildings: Building[] = [];
  private troops: Troop[] = [];
  private guards: Guard[] = [];
  private shots: Shot[] = [];
  private tracers: Tracer[] = [];
  private fx: Fx[] = [];
  private bombRuns: BombRun[] = [];
  private convoys: Convoy[] = [];
  private pickups: Pickup[] = [];
  private intercepts: Intercept[] = [];
  private snipes: Snipe[] = [];
  private debuffs = new Map<Fighter, Debuff>();
  private touched = new Set<Fighter>();
  private defiers = new Map<Fighter, () => boolean>();

  /** Land: 0 nobody, 1 player, 2 npc; `landAt` is when the cell was claimed. */
  private land = new Uint8Array(0);
  private landAt = new Float64Array(0);
  private landCount: Record<Owner, number> = { player: 0, npc: 0 };
  private cols = 0;
  private rows = 0;
  private ox = 0;
  private oy = 0;
  private landTickAt = 0;

  private syncAt = 0;
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & AlkalineExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): AlkColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  /** Another machine is listening: a one-on-one opponent, or a co-op ally in an Invasion. */
  private get net(): boolean { return this.api.isOnline; }
  /** A duel opponent sees the field mirrored; a co-op ally stands in the same arena. */
  private mx(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }
  private ma(a: number): number { return this.api.isInvasion ? a : Math.PI - a; }
  private mcx(cx: number): number { return this.api.isInvasion ? cx : this.cols - 1 - cx; }
  /** Whether one side's shots and blasts hurt the other side's buildings and troops (never between co-op allies). */
  private hostile(a: Owner, b: Owner): boolean { return a !== b && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'handball' | 'army' | 'junta'): boolean {
    return this.api.hasFocus(owner, `alkaline-${name}`);
  }
  private dictatorCost(owner: Owner): number { return this.focus(owner, 'junta') ? LAW_COST : AUTH_MAX; }
  private modeMs(owner: Owner, mode: AlkMode): number {
    return mode === 'anarchy' ? ANARCHY_MS : this.focus(owner, 'junta') ? LAW_MS : DICTATOR_MS;
  }
  private bombs(owner: Owner): number { return this.focus(owner, 'junta') ? LAW_BOMBS : 4; }
  private markMs(owner: Owner): number { return this.focus(owner, 'army') ? ARMY_MARK_MS : MARK_MS; }
  /** What troops, launchers and other guns are worth. */
  private gunMult(owner: Owner): number {
    if (this.focus(owner, 'handball')) return HANDBALL_GUNS;
    return this.focus(owner, 'junta') && this.side(owner).mode !== 'dictator' ? LAW_GUNS : 1;
  }

  isAlk(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === ALKALINE_ELEMENT_ID : this.api.npcElementId === ALKALINE_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : [this.api.player];
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestOf(list: Fighter[], x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.net) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clamp(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private state(owner: Owner): AlkalineState { const s = this.side(owner); return s.mode ?? s.form; }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const tg = this.nearestOf(this.targetsOf(owner), f.x, f.y);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  /** Damage from the owner's sim only. */
  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, trueDamage = false, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, trueDamage: trueDamage || undefined, dot });
  }

  // ── The grid ───────────────────────────────────────────────────────────────

  private syncGrid(): void {
    const b = this.api.bounds;
    const cols = Math.max(1, Math.floor(b.width / CELL));
    const rows = Math.max(1, Math.floor(b.height / CELL));
    this.ox = b.left + (b.width - cols * CELL) / 2;
    this.oy = b.top + (b.height - rows * CELL) / 2;
    if (cols !== this.cols || rows !== this.rows) {
      this.cols = cols;
      this.rows = rows;
      this.land = new Uint8Array(cols * rows);
      this.landAt = new Float64Array(cols * rows);
      this.landCount = { player: 0, npc: 0 };
    }
  }

  private cellOf(x: number, y: number): { cx: number; cy: number } {
    return {
      cx: Phaser.Math.Clamp(Math.floor((x - this.ox) / CELL), 0, this.cols - 1),
      cy: Phaser.Math.Clamp(Math.floor((y - this.oy) / CELL), 0, this.rows - 1),
    };
  }

  private centre(cx: number, cy: number): { x: number; y: number } {
    return { x: this.ox + (cx + 0.5) * CELL, y: this.oy + (cy + 0.5) * CELL };
  }

  private live(): Building[] { return this.buildings.filter((b) => !b.diedAt); }
  private liveTroops(): Troop[] { return this.troops.filter((t) => !t.diedAt); }
  private liveGuards(): Guard[] { return this.guards.filter((g) => !g.diedAt); }

  private buildingAtCell(cx: number, cy: number): Building | null {
    for (const b of this.buildings) if (!b.diedAt && b.kind !== 'tank' && b.cx === cx && b.cy === cy) return b;
    return null;
  }

  /** The building a point is on: a cell's building, or a tank under it. */
  private buildingAt(x: number, y: number, owner?: Owner): Building | null {
    for (const b of this.buildings) {
      if (b.diedAt || (owner && b.owner !== owner)) continue;
      if (Math.abs(x - b.x) <= CELL / 2 && Math.abs(y - b.y) <= CELL / 2) return b;
    }
    return null;
  }

  private claim(owner: Owner, cx: number, cy: number): void {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
    const i = cy * this.cols + cx;
    const v = owner === 'player' ? 1 : 2;
    if (this.land[i] === v) return;
    if (this.land[i]) this.landCount[this.land[i] === 1 ? 'player' : 'npc']--;
    this.land[i] = v;
    this.landAt[i] = this.now;
    this.landCount[owner]++;
  }

  /**
   * Buildings hold the 3×3 around them; troops claim the cell they stand in. Where both sides'
   * buildings cover a cell it stays with whoever had it, and troops cannot take held ground.
   */
  private tickLand(): void {
    if (this.now < this.landTickAt) return;
    this.landTickAt = this.now + 200;
    const hold = new Uint8Array(this.cols * this.rows);
    for (const b of this.live()) {
      const c = b.kind === 'tank' ? this.cellOf(b.x, b.y) : b;
      const bit = b.owner === 'player' ? 1 : 2;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = c.cx + dx;
          const cy = c.cy + dy;
          if (cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows) hold[cy * this.cols + cx] |= bit;
        }
      }
    }
    for (let i = 0; i < hold.length; i++) {
      const h = hold[i];
      if (h === 1 || h === 2 || (h === 3 && !this.land[i])) this.claim(h === 2 ? 'npc' : 'player', i % this.cols, Math.floor(i / this.cols));
    }
    for (const t of this.liveTroops()) {
      const c = this.cellOf(t.x, t.y);
      const h = hold[c.cy * this.cols + c.cx];
      if (!(h & (t.owner === 'player' ? 2 : 1))) this.claim(t.owner, c.cx, c.cy);
    }
  }

  /** The cell an E/R/F would build in: the cursor's, pulled back inside the builder's reach. */
  private placeCell(owner: Owner, tx: number, ty: number): { cx: number; cy: number; x: number; y: number; ok: boolean } {
    const f = this.fighter(owner);
    let dx = tx - f.x;
    let dy = ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > PLACE_REACH) { dx *= PLACE_REACH / d; dy *= PLACE_REACH / d; }
    const c = this.cellOf(f.x + dx, f.y + dy);
    const p = this.centre(c.cx, c.cy);
    return { ...c, ...p, ok: !this.buildingAtCell(c.cx, c.cy) };
  }

  /** A free cell near a point, searched outward in rings. Side-effect free. */
  private freeCellNear(x: number, y: number, minRing = 0, maxRing = 4): { cx: number; cy: number; x: number; y: number } | null {
    const c0 = this.cellOf(x, y);
    for (let ring = minRing; ring <= maxRing; ring++) {
      let best: { cx: number; cy: number } | null = null;
      let bd = Infinity;
      for (let dy = -ring; dy <= ring; dy++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const cx = c0.cx + dx;
          const cy = c0.cy + dy;
          if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows || this.buildingAtCell(cx, cy)) continue;
          const p = this.centre(cx, cy);
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = { cx, cy }; }
        }
      }
      if (best) return { ...best, ...this.centre(best.cx, best.cy) };
    }
    return null;
  }

  // ── Cooldowns and gates ────────────────────────────────────────────────────

  private cdKey(owner: Owner, slot: Slot): string {
    const s = this.side(owner);
    return s.mode ? `${s.mode}:${slot}` : slot === 'click' ? `${s.form}:click` : `n:${slot}`;
  }

  private ready(owner: Owner, slot: Slot): boolean {
    const c = this.side(owner).cd.get(this.cdKey(owner, slot));
    return !c || this.now >= c.at + c.ms;
  }

  private stamp(owner: Owner, slot: Slot): void {
    this.side(owner).cd.set(this.cdKey(owner, slot), { at: this.now, ms: CD[this.state(owner)][slot] });
  }

  /** Everything a cast needs checked before it is pressed (so a refused cast is never relayed). Side-effect free. */
  canCast(owner: Owner, slot: Slot, tx: number, ty: number): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.lift || !this.ready(owner, slot)) return false;
    if (s.mode) {
      if (slot === 'q') return this.now - s.modeStart > 600;
      if (s.mode === 'anarchy' && slot === 'r') return this.liveMarks(owner).length > 0;
      return true;
    }
    switch (slot) {
      case 'click': return true;
      case 'e': return s.authority >= COST.e && this.placeCell(owner, tx, ty).ok;
      case 'r': return s.authority >= COST.r && this.placeCell(owner, tx, ty).ok;
      case 'f': return s.authority >= COST.f && this.placeCell(owner, tx, ty).ok;
      case 'q': return s.form === 'basic' ? s.authority >= this.dictatorCost(owner) : this.now >= s.anarchyReadyAt;
    }
  }

  private spend(owner: Owner, amount: number): boolean {
    const s = this.side(owner);
    if (s.authority + 0.001 < amount) { s.authFlash = 1; return false; }
    s.authority -= amount;
    return true;
  }

  // ── Forms ──────────────────────────────────────────────────────────────────

  /** Space: swap forms. Each keeps its own health; a dead form cannot be gone back to. */
  swapForm(owner: Owner, forced = false): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.simulates(owner) || !this.alive(f) && !forced) return false;
    const next: AlkForm = s.form === 'basic' ? 'acid' : 'basic';
    if (!forced && (s.mode || s.lift || this.now < s.swapReadyAt || s.dead[next])) return false;
    if (this.owns(f) && s.poolInit) {
      s.pool[s.form] = Math.max(0, f.hp);
      s.scorch[s.form] = f.scorchedHp;
      f.scorchedHp = s.scorch[next];
      f.hp = Math.max(1, Math.min(f.maxHp, s.pool[next]));
    }
    s.form = next;
    s.swapReadyAt = this.now + SWAP_MS;
    s.hammerId = 0;
    this.swapFx(owner);
    this.relay(owner, `alk-fm:${next === 'basic' ? 'b' : 'a'}:-`);
    return true;
  }

  private swapFx(owner: Owner): void {
    const f = this.fighter(owner);
    const av = this.avatar(owner);
    if (av instanceof AlkalineAvatar) av.swap = 1;
    av?.play('flex');
    this.sfx(owner, this.side(owner).form === 'acid' ? 'acid-spray' : 'crystal-chime', f.x, 1, 0.5);
  }

  private installDefiers(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      let mine = this.defiers.get(f);
      if (!mine) {
        mine = () => this.defy(owner, f);
        this.defiers.set(f, mine);
      }
      if (this.isAlk(owner) && this.owns(f) && this.simulates(owner)) {
        if (f.deathDefier !== mine) f.deathDefier = mine;
      } else if (f.deathDefier === mine) {
        f.deathDefier = null;
      }
    }
  }

  /** The live form has run out of health: if the other still has some, the body falls into it. */
  private defy(owner: Owner, f: Fighter): boolean {
    const s = this.side(owner);
    if (f !== this.fighter(owner) || !s.poolInit) return false;
    const next: AlkForm = s.form === 'basic' ? 'acid' : 'basic';
    s.dead[s.form] = true;
    if (s.dead[next] || s.pool[next] <= 0) return false;
    if (s.mode) this.endMode(owner);
    if (s.lift) this.endLift(owner, false);
    s.pool[s.form] = 0;
    s.form = next;
    f.scorchedHp = s.scorch[next];
    f.hp = Math.min(f.maxHp, s.pool[next]);
    s.swapReadyAt = this.now + SWAP_MS;
    s.invUntil = this.now + DEFY_INVULN_MS;
    this.swapFx(owner);
    this.pushFx('boom', owner, f.x, f.y, 60, 420, next === 'acid');
    this.sfx(owner, 'shield-break', f.x, 0.8, 0.7);
    this.relay(owner, `alk-fm:${next === 'basic' ? 'b' : 'a'}:-`);
    return true;
  }

  private tickPools(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.owns(f) || !this.simulates(owner)) return;
    if (!s.poolInit) {
      s.poolInit = true;
      s.pool = { basic: f.maxHp, acid: f.maxHp };
    }
    s.pool[s.form] = f.hp;
    // Invincibility the kit is holding (a form just broke, the helicopter's rope).
    const want = this.now < s.invUntil || !!s.lift;
    if (want && !s.invSet) { f.isInvincible = true; s.invSet = true; }
    if (!want && s.invSet) { f.isInvincible = false; s.invSet = false; }
  }

  // ── Marks and debuffs ──────────────────────────────────────────────────────

  private liveMarks(owner: Owner): Fighter[] {
    const out: Fighter[] = [];
    for (const [f, m] of this.side(owner).marks) if (this.now < m.until && this.alive(f)) out.push(f);
    return out;
  }

  private mark(owner: Owner, f: Fighter, ms: number, demon: boolean): void {
    if (!this.simulates(owner)) return;
    const cur = this.side(owner).marks.get(f);
    const keepDemon = demon || (!!cur && cur.demon && this.now < cur.until);
    this.side(owner).marks.set(f, { until: Math.max(cur?.until ?? 0, this.now + ms), ms, demon: keepDemon });
    this.sfx(owner, 'status-mark', f.x, demon ? 0.7 : 1, 0.45);
  }

  private debuff(f: Fighter): Debuff {
    let d = this.debuffs.get(f);
    if (!d) { d = { slowUntil: 0, vulnUntil: 0, nerfUntil: 0 }; this.debuffs.set(f, d); }
    return d;
  }

  /** Slow / vulnerability / damage nerf on an enemy; a replica's own machine is told by `alk-db`. */
  private applyDebuff(owner: Owner, f: Fighter, slowMs: number, vulnMs: number, nerfMs: number): void {
    if (!this.simulates(owner) || !this.alive(f)) return;
    const d = this.debuff(f);
    const now = this.now;
    if (slowMs) d.slowUntil = Math.max(d.slowUntil, now + slowMs);
    if (vulnMs) d.vulnUntil = Math.max(d.vulnUntil, now + vulnMs);
    if (nerfMs) d.nerfUntil = Math.max(d.nerfUntil, now + nerfMs);
    if (f.netGhost && f === this.api.npc) this.relay(owner, `alk-db:${slowMs}:${vulnMs}:${nerfMs}`);
  }

  /** The one writer of `alkalineIncomingMult` / `OutgoingMult` / `SlowMult`. */
  private tickMults(): void {
    const now = this.now;
    const next = new Map<Fighter, { inc: number; out: number; slow: number }>();
    const get = (f: Fighter): { inc: number; out: number; slow: number } => {
      let m = next.get(f);
      if (!m) { m = { inc: 1, out: 1, slow: 1 }; next.set(f, m); }
      return m;
    };
    for (const owner of BOTH) {
      if (!this.isAlk(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const s = this.side(owner);
      const m = get(f);
      if (!this.simulates(owner)) { m.inc *= s.remoteIncoming; continue; }
      if (s.authority < LOW_AUTH) {
        const k = 1 - s.authority / LOW_AUTH;
        m.inc *= 1 + LOW_AUTH_PENALTY * k;
        m.out *= 1 - LOW_AUTH_PENALTY * k;
      }
      m.inc *= 1 - Math.min(FEAR.drCap, FEAR.dr * s.fear);
      m.out *= 1 + Math.min(ANARCHY_BUFF.cap, ANARCHY_BUFF.per * s.anarchy);
      let walled = false;
      let manned = false;
      for (const b of this.buildings) {
        if (b.diedAt || b.owner !== owner || (b.kind !== 'perimeter' && b.kind !== 'standpoint')) continue;
        if (Math.abs(f.x - b.x) > BLOCK || Math.abs(f.y - b.y) > BLOCK) continue;
        walled = true;
        if (b.kind === 'standpoint') manned = true;
      }
      if (walled) m.inc *= PERIMETER_DR;
      if (manned) m.out *= STANDPOINT.boost;
    }
    for (const [f, d] of this.debuffs) {
      if (!f.active || (now >= d.slowUntil && now >= d.vulnUntil && now >= d.nerfUntil)) { this.debuffs.delete(f); continue; }
      const m = get(f);
      if (now < d.slowUntil) m.slow *= SNIPE.slow;
      // An Alkaline replica's own machine already folded this into the multiplier it sends.
      const told = f === this.api.npc && this.isAlk('npc') && !this.simulates('npc');
      if (now < d.vulnUntil && !told) m.inc *= SNIPE.vuln;
      if (now < d.nerfUntil) m.out *= NERF_MULT;
    }
    for (const f of this.touched) {
      if (next.has(f) || !f.active) continue;
      f.alkalineIncomingMult = 1;
      f.alkalineOutgoingMult = 1;
      f.alkalineSlowMult = 1;
    }
    this.touched.clear();
    for (const [f, m] of next) {
      f.alkalineIncomingMult = m.inc;
      f.alkalineOutgoingMult = m.out;
      f.alkalineSlowMult = m.slow;
      this.touched.add(f);
    }
  }

  // ── Buildings ──────────────────────────────────────────────────────────────

  private makeBuilding(owner: Owner, kind: AlkBuildingKind, cx: number, cy: number, look: AlkForm, id?: number): Building {
    const p = this.centre(cx, cy);
    const def = BDEF[kind];
    const s = this.side(owner);
    const b: Building = {
      id: id ?? s.nextId++, owner, kind, look: def.look ?? look,
      cx, cy, x: p.x, y: p.y, hp: def.hp, maxHp: def.hp,
      born: this.now, hitAt: 0, upAt: 0, diedAt: 0,
      nextAt: this.now + 2500, burst: 0, burstAt: 0,
      shield: kind === 'forcefield' ? FIELD_SHIELD : 0, shieldHitAt: 0,
      aim: owner === 'player' ? 0 : Math.PI, fireAt: 0,
      heliAng: Math.random() * 6, heliFireUntil: 0, heliShotAt: 0,
      aggroUntil: 0, mgAt: 0,
      burning: false, burnBy: owner, emberAt: 0, stepAt: 0, spreadAt: 0,
      boosted: false, hammer: 0, hammerAt: 0, seed: Math.random() * 1000,
    };
    if (id !== undefined) s.nextId = Math.max(s.nextId, id + 1);
    this.buildings.push(b);
    return b;
  }

  /** E / R / F outside a mode: the form picks what goes down. */
  private place(owner: Owner, slot: 'e' | 'r' | 'f', tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    this.avatar(owner)?.play('slam', Math.atan2(ty - f.y, tx - f.x));
    if (!this.simulates(owner)) return;
    const c = this.placeCell(owner, tx, ty);
    if (!c.ok || !this.spend(owner, COST[slot])) return;
    const kind: AlkBuildingKind = slot === 'e' ? (s.form === 'basic' ? 'factory' : 'barracks')
      : slot === 'r' ? (s.form === 'basic' ? 'forcefield' : 'rocket') : 'barricade';
    this.makeBuilding(owner, kind, c.cx, c.cy, s.form);
    this.stamp(owner, slot);
    this.sfx(owner, 'stone-rise', c.x, 1.1, 0.5);
  }

  private upgrade(b: Building, next: AlkBuildingKind): void {
    const def = BDEF[next];
    b.kind = next;
    b.look = def.look ?? b.look;
    b.maxHp = def.hp;
    b.hp = def.hp;
    b.upAt = this.now;
    b.nextAt = this.now + 2500;
    b.shield = 0;
    b.burning = false;
    this.sfx(b.owner, 'craft-complete', b.x, 1, 0.6);
  }

  /** What hammering `b` in the owner's current form would do. Side-effect free. */
  hammerPlan(owner: Owner, b: Building): { next: AlkBuildingKind | null; cost: number; heals: boolean } {
    const next = BDEF[b.kind].up?.[this.side(owner).form] ?? null;
    return { next, cost: next ? UPGRADE_COST[BDEF[next].tier] : 0, heals: !next && b.hp < b.maxHp };
  }

  /** One frame of hammering. Returns false when there is nothing to do or it cannot be paid for. */
  private hammerTick(owner: Owner, b: Building, dt: number): boolean {
    const s = this.side(owner);
    const plan = this.hammerPlan(owner, b);
    if (s.hammerId !== b.id) { s.hammerId = b.id; s.hammerT = 0; s.hammerDone = false; }
    if (s.hammerDone) return false;
    if (plan.next) {
      if (s.authority < plan.cost) { s.authFlash = Math.max(s.authFlash, 0.6); s.hammerT = 0; return false; }
      s.hammerT += dt / HAMMER_S;
      b.hammer = Math.min(1, s.hammerT);
      b.hammerAt = this.now;
      if (s.hammerT >= 1 && this.spend(owner, plan.cost)) {
        this.upgrade(b, plan.next);
        s.hammerDone = true;
        s.hammerT = 0;
      }
      return true;
    }
    if (plan.heals && s.authority > 0.5) {
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * HEAL_FRAC_PER_S * dt);
      s.authority = Math.max(0, s.authority - HEAL_AUTH_PER_S * dt);
      b.hammer = b.hp / b.maxHp;
      b.hammerAt = this.now;
      return true;
    }
    return false;
  }

  /** The forcefield (shield up) covering a building, if any. */
  private shieldFor(b: Building): Building | null {
    for (const ff of this.buildings) {
      if (ff.diedAt || ff.owner !== b.owner || ff.kind !== 'forcefield' || ff.shield <= 0) continue;
      if (Math.abs(ff.x - b.x) <= BLOCK && Math.abs(ff.y - b.y) <= BLOCK) return ff;
    }
    return null;
  }

  private attackerOf(from: Owner | null, victim: Owner): Fighter | null {
    if (!from || from === victim || this.api.isInvasion) return null;
    const f = this.fighter(from);
    return this.alive(f) ? f : null;
  }

  /** Something of `owner`'s at (x, y) was hit by the other side: hangars covering it scramble. */
  private alertHangars(owner: Owner, x: number, y: number): void {
    for (const h of this.buildings) {
      if (h.diedAt || h.owner !== owner || h.kind !== 'hangar') continue;
      if (Math.abs(h.x - x) <= BLOCK && Math.abs(h.y - y) <= BLOCK) h.heliFireUntil = this.now + HANGAR.ms;
    }
  }

  private damageBuilding(b: Building, dmg: number, from: Owner | null, cause: 'normal' | 'dictator' | 'fire' = 'normal'): void {
    if (b.diedAt || dmg <= 0) return;
    if (cause !== 'fire') b.hitAt = this.now;
    if (!this.simulates(b.owner)) return;
    if (cause !== 'fire') {
      const ff = this.shieldFor(b);
      if (ff) {
        const take = Math.min(ff.shield, dmg);
        ff.shield -= take;
        ff.shieldHitAt = this.now;
        dmg -= take;
        if (ff.shield <= 0) this.sfx(b.owner, 'shield-break', ff.x, 1, 0.5);
        if (dmg <= 0) return;
      }
    }
    if (from && from !== b.owner) {
      this.alertHangars(b.owner, b.x, b.y);
      if (b.kind === 'tank') b.aggroUntil = this.now + TANK.aggroMs;
      const atk = this.attackerOf(from, b.owner);
      if (atk) {
        if (b.kind === 'fort') this.hurt(b.owner, atk, Math.min(FORT_THORNS_MAX, dmg * FORT_THORNS) * graftDamageMult(b), b.x, b.y);
        if (b.burning && b.burnBy === b.owner) this.hurt(b.owner, atk, BURN.attack, b.x, b.y);
      }
    }
    b.hp -= dmg;
    if (b.hp <= 0) this.destroyBuilding(b, cause, from);
  }

  private destroyBuilding(b: Building, cause: 'normal' | 'dictator' | 'fire', by: Owner | null): void {
    if (b.diedAt) return;
    b.diedAt = this.now;
    b.hp = 0;
    this.pushFx('boom', b.owner, b.x, b.y, 44, 480, b.look === 'acid');
    this.pushFx('scorch', b.owner, b.x, b.y + 8, 26, 9000, false);
    this.sfx(b.owner, 'explosion-medium', b.x, 1, 0.5);
    if (!this.simulates(b.owner)) return;
    if (cause === 'dictator' && by === b.owner) this.side(b.owner).fear++;
    if (b.burning || cause === 'fire') this.creditAnarchy(b.burnBy, b.owner);
  }

  /** A building or troop burned down: the arsonist's permanent buff (told by `alk-ak` when it is the other machine's). */
  private creditAnarchy(arsonist: Owner, victim: Owner): void {
    if (this.simulates(arsonist)) this.side(arsonist).anarchy++;
    else this.relay(victim, 'alk-ak');
  }

  private ignite(b: Building, by: Owner): void {
    if (b.diedAt || b.burning) return;
    b.burning = true;
    b.burnBy = by;
    b.emberAt = this.now + 500;
    b.spreadAt = this.now + BURN.spreadMs;
    this.sfx(by, 'flame-burst', b.x, 1, 0.5);
    if (!this.simulates(b.owner)) this.relay(by, `alk-ig:${b.id}`);
  }

  private tickBuildings(dt: number): void {
    const now = this.now;
    const live = this.live();
    // Pylons first: what they feed this frame.
    for (const b of live) b.boosted = false;
    for (const p of live) {
      if (p.kind !== 'pylon') continue;
      for (const b of live) {
        if (b === p || b.owner !== p.owner) continue;
        if (Math.abs(b.x - p.x) > AURA || Math.abs(b.y - p.y) > AURA) continue;
        b.boosted = true;
        if (this.simulates(b.owner) && !b.burning) b.hp = Math.min(b.maxHp, b.hp + PYLON_HEAL * dt);
      }
    }
    for (const b of live) {
      b.hammer = now - b.hammerAt > 120 ? 0 : b.hammer;
      const owner = b.owner;
      const s = this.side(owner);
      const sim = this.simulates(owner);
      const speed = b.boosted ? 1 / PYLON_BOOST : 1;
      const dictator = s.mode === 'dictator';
      const foes = this.targetsOf(owner);
      switch (b.kind) {
        case 'hospital': {
          if (!sim) break;
          for (const t of this.troops) {
            if (t.diedAt || t.owner !== owner || Math.abs(t.x - b.x) > AURA || Math.abs(t.y - b.y) > AURA) continue;
            t.hp = Math.min(t.maxHp, t.hp + HOSPITAL_HEAL * dt);
          }
          for (const g of this.guards) {
            if (g.diedAt || g.owner !== owner || Math.abs(g.x - b.x) > AURA || Math.abs(g.y - b.y) > AURA) continue;
            g.hp = Math.min(g.maxHp, g.hp + HOSPITAL_HEAL * dt);
          }
          break;
        }
        case 'training': {
          if (!sim) break;
          for (const t of this.troops) {
            if (t.diedAt || t.owner !== owner || Math.abs(t.x - b.x) > AURA || Math.abs(t.y - b.y) > AURA) continue;
            t.trainedUntil = now + TRAINED.ms;
          }
          break;
        }
        case 'barracks':
        case 'battlebase': {
          if (!sim || now < b.nextAt || s.mode === 'anarchy' && s.authority < 1) break;
          const elite = b.kind === 'battlebase';
          const st = elite ? ELITE : TROOP;
          b.nextAt = now + 800;
          const army = this.focus(owner, 'army');
          const cost = st.cost * (army ? ARMY_COST : 1);
          const mine = this.troops.filter((t) => !t.diedAt && t.owner === owner);
          if (mine.length >= (army ? ARMY_CAP : TROOP_CAP) || mine.filter((t) => t.home === b.id).length >= (army ? ARMY_PER_BASE : st.perBase)) break;
          if (s.authority < cost) break;
          s.authority -= cost;
          b.nextAt = now + st.prodMs * speed;
          this.spawnTroop(owner, b, elite);
          break;
        }
        case 'security': {
          if (!sim || now < b.nextAt) break;
          b.nextAt = now + 800;
          const mine = this.guards.filter((g) => !g.diedAt && g.owner === owner);
          if (mine.length >= GUARD.max || s.authority < GUARD.cost) break;
          s.authority -= GUARD.cost;
          b.nextAt = now + GUARD.prodMs * speed;
          const used = new Set(mine.map((g) => g.slot));
          const slot = [1, 0, 2].find((i) => !used.has(i)) ?? 0;
          this.guards.push({
            id: s.nextId++, owner, slot, x: b.x, y: b.y + 14, hp: GUARD.hp, maxHp: GUARD.hp, facing: 0,
            nextShot: now + 600, born: now, hitAt: 0, diedAt: 0, shotAt: 0, walkT: 0, moving: false,
          });
          this.sfx(owner, 'cast-e', b.x, 1.2, 0.35);
          break;
        }
        case 'forcefield': {
          if (sim && now - b.shieldHitAt > FIELD_REGEN_DELAY) b.shield = Math.min(FIELD_SHIELD, b.shield + FIELD_REGEN * (b.boosted ? PYLON_BOOST : 1) * dt);
          break;
        }
        case 'hangar': {
          b.heliAng += dt * 1.7;
          if (!sim || now >= b.heliFireUntil || now < b.heliShotAt) break;
          const hx = b.x + Math.cos(b.heliAng) * BLOCK * 0.8;
          const hy = b.y - 30 + Math.sin(b.heliAng) * BLOCK * 0.5;
          const tg = this.nearestOf(foes, hx, hy, HANGAR.range);
          if (!tg) break;
          b.heliShotAt = now + HANGAR.every;
          b.fireAt = now;
          this.gunfire(owner, hx, hy, tg, HANGAR.dmg * graftDamageMult(b), ALK.green);
          this.applyDebuff(owner, tg, 0, 0, HANGAR.nerfMs);
          break;
        }
        case 'rocket':
        case 'battery': {
          const batt = b.kind === 'battery';
          const st = batt ? BATTERY : ROCKET;
          const tg = this.nearestOf(foes, b.x, b.y, st.range);
          if (tg) b.aim = Phaser.Math.Angle.RotateTo(b.aim, Math.atan2(tg.y - (b.y - 6), tg.x - b.x), dt * 6);
          if (!sim || !tg) break;
          if (b.burst > 0 && now >= b.burstAt) {
            b.burst--;
            b.burstAt = now + BATTERY.gap;
            this.fireRocket(owner, b.x, b.y - 8, tg.x + (Math.random() - 0.5) * 30, tg.y + (Math.random() - 0.5) * 30, st.dmg * graftDamageMult(b), st.r, 'acid', false);
            b.fireAt = now;
          }
          if (now >= b.nextAt && b.burst <= 0) {
            b.nextAt = now + st.every * speed * (this.focus(owner, 'army') ? ARMY_LAUNCHER : 1);
            if (batt) { b.burst = BATTERY.burst; b.burstAt = now; } else {
              this.fireRocket(owner, b.x, b.y - 8, tg.x, tg.y, st.dmg * graftDamageMult(b), st.r, 'acid', false);
              b.fireAt = now;
            }
          }
          break;
        }
        case 'standpoint': {
          const tg = this.nearestOf(foes, b.x, b.y, STANDPOINT.range);
          if (tg) b.aim = Math.atan2(tg.y - (b.y - 14), tg.x - b.x);
          if (!sim || !tg || dictator || now < b.nextAt) break;
          b.nextAt = now + STANDPOINT.every;
          b.fireAt = now;
          this.gunfire(owner, b.x + (Math.random() < 0.5 ? -8 : 8), b.y - 14, tg, STANDPOINT.dmg * graftDamageMult(b), ALK.green);
          break;
        }
        case 'tank': {
          const tg = now < b.aggroUntil ? this.nearestOf(foes, b.x, b.y) : null;
          if (!tg) break;
          const ang = Math.atan2(tg.y - b.y, tg.x - b.x);
          b.aim = Phaser.Math.Angle.RotateTo(b.aim, ang, dt * 4);
          if (!sim) break;
          const d = Math.hypot(tg.x - b.x, tg.y - b.y);
          if (d > TANK.standoff) {
            const p = this.clamp(b.x + Math.cos(ang) * TANK.speed * dt, b.y + Math.sin(ang) * TANK.speed * dt, 22);
            b.x = p.x;
            b.y = p.y;
          }
          if (d <= TANK.mgRange && now >= b.mgAt) {
            b.mgAt = now + TANK.mgEvery;
            this.gunfire(owner, b.x, b.y, tg, TANK.mgDmg * graftDamageMult(b), ALK.blueLit);
          }
          if (now >= b.nextAt) {
            b.nextAt = now + TANK.rocketEvery;
            b.fireAt = now;
            this.fireRocket(owner, b.x + Math.cos(b.aim) * 24, b.y + Math.sin(b.aim) * 24, tg.x, tg.y, TANK.rocketDmg * graftDamageMult(b), 40, 'basic', false);
          }
          break;
        }
        default:
          break;
      }
      if (b.burning) this.tickFire(b, live, dt);
    }
  }

  /** A burning building: it loses health on its owner's sim; embers, the floor and the spread are the arsonist's. */
  private tickFire(b: Building, live: Building[], dt: number): void {
    const now = this.now;
    if (this.simulates(b.owner)) this.damageBuilding(b, b.maxHp * BURN.frac * dt, b.burnBy, 'fire');
    if (b.diedAt || !this.simulates(b.burnBy)) return;
    const foes = this.targetsOf(b.burnBy);
    if (now >= b.emberAt) {
      b.emberAt = now + BURN.emberEvery;
      const tg = this.nearestOf(foes, b.x, b.y, BURN.emberRange);
      if (tg) this.fireEmber(b.burnBy, b.x, b.y - 12, tg.x, tg.y);
    }
    if (now >= b.stepAt) {
      for (const e of foes) {
        if (Math.abs(e.x - b.x) > CELL / 2 + 6 || Math.abs(e.y - b.y) > CELL / 2 + 6) continue;
        b.stepAt = now + BURN.stepEvery;
        this.hurt(b.burnBy, e, BURN.step, b.x, b.y, false, true);
      }
    }
    if (now >= b.spreadAt) {
      b.spreadAt = now + BURN.spreadMs;
      for (const o of live) {
        if (o === b || o.burning || o.diedAt) continue;
        if ((o.owner === b.burnBy || this.hostile(b.burnBy, o.owner)) && Math.abs(o.x - b.x) <= CELL * 1.1 && Math.abs(o.y - b.y) <= CELL * 1.1) { this.ignite(o, b.burnBy); break; }
      }
    }
  }

  // ── Troops and guards ──────────────────────────────────────────────────────

  private spawnTroop(owner: Owner, home: Building, elite: boolean): void {
    const s = this.side(owner);
    const st = elite ? ELITE : TROOP;
    const count = this.troops.filter((t) => !t.diedAt && t.owner === owner).length;
    const post = s.order ? this.orderSpot(s.order.x, s.order.y, count) : this.freeCellNear(home.x, home.y, 1, 3) ?? { x: home.x, y: home.y + CELL };
    this.troops.push({
      id: s.nextId++, owner, elite, home: home.id,
      x: home.x, y: home.y + 12, hp: st.hp, maxHp: st.hp, facing: Math.PI / 2,
      postX: post.x, postY: post.y,
      nextShot: this.now + 500, volley: 0, trainedUntil: 0, anarchy: false,
      born: this.now, hitAt: 0, diedAt: 0, shotAt: 0, walkT: Math.random() * 3, moving: false, seed: Math.random() * 100,
    });
    this.sfx(owner, 'cast-e', home.x, 0.9, 0.4);
  }

  /** The i-th place in the block of cells troops form up on around an order. */
  private orderSpot(x: number, y: number, i: number): { x: number; y: number } {
    const ring = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const c = this.cellOf(x, y);
    const o = ring[i % ring.length];
    const p = this.centre(Phaser.Math.Clamp(c.cx + o[0], 0, this.cols - 1), Phaser.Math.Clamp(c.cy + o[1], 0, this.rows - 1));
    return p;
  }

  /** Right-click (or the bot): every troop marches to the point, claiming the land it crosses. */
  orderTroops(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    if (!this.simulates(owner)) return;
    const p = this.clamp(x, y, 20);
    s.order = p;
    let i = 0;
    for (const t of this.troops) {
      if (t.diedAt || t.owner !== owner) continue;
      const spot = this.orderSpot(p.x, p.y, i++);
      t.postX = spot.x;
      t.postY = spot.y;
    }
    if (i) this.pushFx('order', owner, p.x, p.y, 26, 700, s.form === 'acid');
  }

  private damageTroop(t: Troop, dmg: number, from: Owner | null, cause: 'normal' | 'dictator' | 'fire' = 'normal', arsonist: Owner = t.owner): void {
    if (t.diedAt || dmg <= 0) return;
    t.hitAt = this.now;
    if (!this.simulates(t.owner)) return;
    if (from && from !== t.owner) this.alertHangars(t.owner, t.x, t.y);
    t.hp -= dmg * (t.elite ? ELITE.armour : 1);
    if (t.hp > 0) return;
    t.diedAt = this.now;
    this.sfx(t.owner, 'hit-medium', t.x, 0.8, 0.4);
    if (cause === 'dictator' && from === t.owner) this.side(t.owner).fear++;
    if (cause === 'fire') this.creditAnarchy(arsonist, t.owner);
  }

  private damageGuard(g: Guard, dmg: number): void {
    if (g.diedAt || dmg <= 0) return;
    g.hitAt = this.now;
    if (!this.simulates(g.owner)) return;
    g.hp -= dmg;
    if (g.hp <= 0) { g.diedAt = this.now; this.sfx(g.owner, 'hit-medium', g.x, 0.9, 0.4); }
  }

  /** A burst of bullets at a body: the damage, a tracer here, and one for the other machine. */
  private gunfire(owner: Owner, x: number, y: number, tg: Fighter, dmg: number, c: number): void {
    const ex = tg.x + (Math.random() - 0.5) * 10;
    const ey = tg.y + (Math.random() - 0.5) * 10;
    this.tracers.push({ x0: x, y0: y, x1: ex, y1: ey, born: this.now, c, w: 1.4 });
    const m = this.side(owner).marks.get(tg);
    this.hurt(owner, tg, dmg * this.gunMult(owner) * (m && m.demon && this.now < m.until ? DEMON_MULT : 1), x, y);
    if (owner === 'player' && this.net) this.side(owner).fxOut.push(`t,${Math.round(this.mx(x))},${Math.round(y)},${Math.round(this.mx(ex))},${Math.round(ey)}`);
    if (Math.random() < 0.3) this.sfx(owner, 'musket', x, 1.5 + Math.random() * 0.3, 0.16);
  }

  private tickTroops(dt: number): void {
    const now = this.now;
    const live = this.liveTroops();
    for (const t of live) {
      if (!this.simulates(t.owner)) { t.walkT += dt; continue; }
      const s = this.side(t.owner);
      const trained = now < t.trainedUntil;
      const st = t.elite ? ELITE : TROOP;
      const range = st.range * (trained ? TRAINED.range : 1);
      const speed = st.speed * (trained ? TRAINED.speed : 1);
      const marked = this.liveMarks(t.owner);
      // A grafted troop has no skulls to follow (its new owner may not even be Alkaline): any foe in reach.
      const tg = s.mode === 'dictator' ? null
        : this.nearestOf(marked, t.x, t.y) ?? (t.grafted ? this.nearestOf(this.targetsOf(t.owner), t.x, t.y, range * 1.5) : null);
      let gx = t.postX;
      let gy = t.postY;
      let stopAt = 3;
      if (tg) {
        t.facing = Math.atan2(tg.y - t.y, tg.x - t.x);
        const d = Math.hypot(tg.x - t.x, tg.y - t.y);
        if (d <= range) {
          gx = t.x; gy = t.y;
          if (now >= t.nextShot) {
            t.nextShot = now + st.every;
            t.shotAt = now;
            t.volley++;
            let dmg = st.dmg * (trained ? TRAINED.dmg : 1);
            if (t.anarchy) dmg += ANARCHY_SOLDIERS.mg;
            this.gunfire(t.owner, t.x, t.y, tg, dmg * graftDamageMult(t), ALK.green);
            if (t.anarchy && t.volley % ANARCHY_SOLDIERS.rocketEvery === 0) {
              this.fireRocket(t.owner, t.x, t.y - 8, tg.x, tg.y, ANARCHY_SOLDIERS.rocketDmg * graftDamageMult(t), ANARCHY_SOLDIERS.rocketR, 'acid', false);
            }
          }
        } else {
          gx = tg.x; gy = tg.y;
          stopAt = range * 0.85;
        }
      }
      const dx = gx - t.x;
      const dy = gy - t.y;
      const d = Math.hypot(dx, dy);
      t.moving = d > stopAt;
      if (t.moving) {
        const step = Math.min(d - stopAt + 1, speed * dt);
        t.x += (dx / d) * step;
        t.y += (dy / d) * step;
        if (!tg) t.facing = Math.atan2(dy, dx);
        t.walkT += dt;
      }
      // Keep a little room from the rest of the army.
      for (const q of live) {
        if (q === t || q.owner !== t.owner) continue;
        const ax = t.x - q.x;
        const ay = t.y - q.y;
        const ad = Math.hypot(ax, ay);
        if (ad > 0.01 && ad < 30) { t.x += (ax / ad) * (30 - ad) * 0.08; t.y += (ay / ad) * (30 - ad) * 0.08; }
      }
      const p = this.clamp(t.x, t.y, 16);
      t.x = p.x;
      t.y = p.y;
      // Standing in a fire.
      for (const b of this.buildings) {
        if (b.diedAt || !b.burning || Math.abs(b.x - t.x) > CELL * 0.6 || Math.abs(b.y - t.y) > CELL * 0.6) continue;
        this.damageTroop(t, BURN.troop * dt, b.burnBy, 'fire', b.burnBy);
        break;
      }
    }
  }

  private tickGuards(dt: number): void {
    const now = this.now;
    for (const g of this.liveGuards()) {
      if (!this.simulates(g.owner)) { g.walkT += dt; continue; }
      const f = this.fighter(g.owner);
      if (!this.alive(f)) continue;
      const s = this.side(g.owner);
      // In front of the user, shoulder to shoulder, between them and whatever they face.
      const aim = this.aimOf(g.owner);
      const gx = f.x + Math.cos(aim) * 46 - Math.sin(aim) * (g.slot - 1) * 26;
      const gy = f.y + Math.sin(aim) * 46 + Math.cos(aim) * (g.slot - 1) * 26;
      const dx = gx - g.x;
      const dy = gy - g.y;
      const d = Math.hypot(dx, dy);
      g.moving = d > 4;
      if (g.moving) {
        const step = Math.min(d, GUARD.speed * dt * (d > 120 ? 1.6 : 1));
        g.x += (dx / d) * step;
        g.y += (dy / d) * step;
        g.walkT += dt;
      }
      const tg = this.nearestOf(this.targetsOf(g.owner), g.x, g.y, GUARD.range);
      g.facing = tg ? Math.atan2(tg.y - g.y, tg.x - g.x) : aim;
      if (tg && s.mode !== 'dictator' && now >= g.nextShot) {
        g.nextShot = now + GUARD.every;
        g.shotAt = now;
        this.gunfire(g.owner, g.x, g.y, tg, GUARD.dmg * graftDamageMult(g), ALK.blueLit);
      }
    }
  }

  // ── Shots ──────────────────────────────────────────────────────────────────

  private pushFx(kind: Fx['kind'], owner: Owner, x: number, y: number, r: number, life: number, acid: boolean, x1 = 0, y1 = 0): void {
    this.fx.push({ kind, owner, x, y, x1, y1, r, born: this.now, life, seed: Math.random() * 1000, acid });
  }

  private baseShot(owner: Owner, kind: Shot['kind'], x: number, y: number, vx: number, vy: number, dmg: number, life: number): Shot {
    const sh: Shot = {
      owner, kind, x, y, vx, vy, dmg, until: this.now + life, born: this.now, power: 0, walls: 0, bodies: 0,
      hit: new Set(), passed: new Set(), sx: x, sy: y, tx: x, ty: y, r: 0,
      look: 'basic', friendly: false, seed: Math.random() * 100, spin: Math.random() * 6,
    };
    this.shots.push(sh);
    return sh;
  }

  private fireRocket(owner: Owner, x: number, y: number, tx: number, ty: number, dmg: number, r: number, look: AlkForm, friendly: boolean): void {
    const ang = Math.atan2(ty - y, tx - x);
    const d = Math.hypot(tx - x, ty - y);
    const speed = 430;
    const sh = this.baseShot(owner, 'rocket', x, y, Math.cos(ang) * speed, Math.sin(ang) * speed, dmg * this.gunMult(owner), (d / speed) * 1000);
    sh.tx = tx; sh.ty = ty; sh.r = r; sh.look = look; sh.friendly = friendly;
    this.sfx(owner, 'mortar-launch', x, 1.3, 0.3);
    if (owner === 'player' && this.net) {
      this.side(owner).fxOut.push(`r,${Math.round(this.mx(x))},${Math.round(y)},${Math.round(this.mx(tx))},${Math.round(ty)},${r},${look === 'acid' ? 'a' : 'b'}`);
    }
  }

  private fireEmber(owner: Owner, x: number, y: number, tx: number, ty: number): void {
    const sh = this.baseShot(owner, 'ember', x, y, 0, 0, BURN.emberDmg, 800);
    sh.tx = tx; sh.ty = ty; sh.r = 30;
    if (owner === 'player' && this.net) {
      this.side(owner).fxOut.push(`e,${Math.round(this.mx(x))},${Math.round(y)},${Math.round(this.mx(tx))},${Math.round(ty)}`);
    }
  }

  /**
   * An explosion: enemies in it are hurt by the owner's sim, the other side's buildings and troops
   * hear of it through `notifyAoe`. A `friendly` blast (the Dictator's orders) also hits the
   * owner's own buildings and troops.
   */
  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, opts: { friendly?: boolean; acid?: boolean } = {}): void {
    r = splashOf(this.fighter(owner), r);
    this.pushFx('boom', owner, x, y, r, 460, !!opts.acid);
    this.pushFx('scorch', owner, x, y + 4, r * 0.55, 7000, false);
    this.sfx(owner, r > 44 ? 'explosion-medium' : 'explosion-small', x, 1, 0.45);
    if (!this.simulates(owner)) return;
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - x, e.y - y) <= r + this.bodyR(e) * 0.6) this.hurt(owner, e, dmg, x, y);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
    if (!opts.friendly) return;
    for (const b of this.live()) {
      if (b.owner === owner && Math.hypot(b.x - x, b.y - y) <= r + HALF) this.damageBuilding(b, dmg * 3, owner, 'dictator');
    }
    for (const t of this.liveTroops()) {
      if (t.owner === owner && Math.hypot(t.x - x, t.y - y) <= r + TROOP_R) this.damageTroop(t, dmg * 3, owner, 'dictator');
    }
  }

  /**
   * Whether a shot or blast from `from`'s side lands on `owner`'s buildings and troops. In a duel:
   * the other side's. In an Invasion everything not the player's is a husk's (or an ally's replayed
   * cast, which this sim cannot tell apart), and it only ever lands on the local player's things.
   */
  private struckBy(from: Owner, owner: Owner): boolean {
    return this.api.isInvasion ? from === 'npc' && owner === 'player' : from !== owner;
  }

  /** KitModule: any AoE anywhere reaches the buildings and troops of the side that did not throw it. */
  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const b of this.live()) {
      if (this.struckBy(attacker, b.owner) && Math.hypot(b.x - x, b.y - y) <= radius + HALF) this.damageBuilding(b, damage, attacker);
    }
    for (const t of this.liveTroops()) {
      if (this.struckBy(attacker, t.owner) && Math.hypot(t.x - x, t.y - y) <= radius + TROOP_R) this.damageTroop(t, damage, attacker);
    }
    for (const g of this.liveGuards()) {
      if (this.struckBy(attacker, g.owner) && Math.hypot(g.x - x, g.y - y) <= radius + GUARD_R) this.damageGuard(g, damage);
    }
  }

  /** Where a cube thrown from (x, y) at `ang` first meets a building, and the way it leaves. Side-effect free. */
  private cubeBounce(x: number, y: number, ang: number, maxDist: number): { x: number; y: number; ang: number } | null {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let best: { x: number; y: number; ang: number } | null = null;
    let bt = maxDist;
    for (const b of this.buildings) {
      if (b.diedAt) continue;
      // Slab test against the building's square.
      const tx1 = (b.x - HALF - x) / (dx || 1e-6);
      const tx2 = (b.x + HALF - x) / (dx || 1e-6);
      const ty1 = (b.y - HALF - y) / (dy || 1e-6);
      const ty2 = (b.y + HALF - y) / (dy || 1e-6);
      const tmin = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
      const tmax = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
      if (tmax < 0 || tmin > tmax || tmin <= 4 || tmin >= bt) continue;
      bt = tmin;
      const sideHit = Math.min(tx1, tx2) > Math.min(ty1, ty2);
      best = { x: x + dx * tmin, y: y + dy * tmin, ang: sideHit ? Math.atan2(dy, -dx) : Math.atan2(-dy, dx) };
    }
    return best;
  }

  private tickShots(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const sh of this.shots) {
      if (now >= sh.until && sh.kind !== 'ember' && sh.kind !== 'rocket') continue;
      const foes = this.targetsOf(sh.owner);
      const px = sh.x;
      const py = sh.y;
      if (sh.kind === 'ember') {
        const k = Math.min(1, (now - sh.born) / 800);
        sh.x = sh.sx + (sh.tx - sh.sx) * k;
        sh.y = sh.sy + (sh.ty - sh.sy) * k - Math.sin(k * Math.PI) * 60;
        if (k >= 1) { sh.until = 0; this.blast(sh.owner, sh.tx, sh.ty, sh.r, sh.dmg); }
        continue;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (sh.kind === 'rocket') {
        if (now >= sh.until) { sh.until = 0; this.blast(sh.owner, sh.tx, sh.ty, sh.r, sh.dmg, { friendly: sh.friendly, acid: sh.look === 'acid' }); }
        continue;
      }
      sh.spin += dt * (10 + sh.power * 3);
      // Buildings: the cube bounces off them, the spear goes through; both gain power.
      const hitB = this.buildingAt(sh.x, sh.y);
      // A shot thrown from inside a building's cell leaves it first.
      const wasIn = !!hitB && Math.abs(px - hitB.x) <= CELL / 2 && Math.abs(py - hitB.y) <= CELL / 2;
      if (sh.kind === 'cube') {
        if (hitB && !wasIn) {
          if (Math.abs(px - hitB.x) > CELL / 2) sh.vx = -sh.vx; else sh.vy = -sh.vy;
          sh.x = px;
          sh.y = py;
          sh.power = Math.min(CUBE.maxPower, sh.power + 1);
          sh.until = Math.max(sh.until, now + 900);
          sh.hit.clear();
          hitB.hitAt = now;
          if (this.hostile(sh.owner, hitB.owner)) this.damageBuilding(hitB, sh.dmg, sh.owner);
          this.sfx(sh.owner, 'clang', sh.x, 1.1 + sh.power * 0.12, 0.35);
        }
        const bank = this.focus(sh.owner, 'handball');
        const walls = sh.walls;
        if (sh.walls < (bank ? HANDBALL_WALLS : CUBE.wallBounces)) {
          if (sh.x < b.left + 8 || sh.x > b.right - 8) { sh.vx = -sh.vx; sh.x = px; sh.walls++; }
          if (sh.y < b.top + 8 || sh.y > b.bottom - 8) { sh.vy = -sh.vy; sh.y = py; sh.walls++; }
        }
        if (bank && sh.walls > walls) {
          sh.power = Math.min(CUBE.maxPower, sh.power + 1);
          sh.until = Math.max(sh.until, now + 900);
          sh.hit.clear();
        }
      } else if (hitB && wasIn && now - sh.born < 80) {
        sh.passed.add(hitB.id * 2 + (hitB.owner === 'player' ? 0 : 1));
      } else if (hitB && !sh.passed.has(hitB.id * 2 + (hitB.owner === 'player' ? 0 : 1))) {
        sh.passed.add(hitB.id * 2 + (hitB.owner === 'player' ? 0 : 1));
        sh.power = Math.min(SPEAR.maxPower, sh.power + 1);
        hitB.hitAt = now;
        if (this.hostile(sh.owner, hitB.owner)) this.damageBuilding(hitB, sh.dmg, sh.owner);
        this.sfx(sh.owner, 'sizzle', sh.x, 1 + sh.power * 0.1, 0.3);
      }
      if (sh.x < b.left - 20 || sh.x > b.right + 20 || sh.y < b.top - 20 || sh.y > b.bottom + 20) { sh.until = 0; continue; }
      const per = sh.kind === 'cube' ? CUBE.perBounce : SPEAR.perPierce;
      const dmg = sh.dmg * (1 + per * sh.power);
      for (const e of foes) {
        if (sh.hit.has(e) || Math.hypot(e.x - sh.x, e.y - sh.y) > this.bodyR(e) + 10) continue;
        sh.hit.add(e);
        this.hurt(sh.owner, e, dmg, sh.x, sh.y);
        this.sfx(sh.owner, sh.power >= 2 ? 'hit-heavy' : 'hit-medium', e.x, 1, 0.45);
        if (sh.kind === 'spear') this.mark(sh.owner, e, this.markMs(sh.owner), false);
        else {
          if (this.focus(sh.owner, 'handball') && sh.bodies < HANDBALL_BODIES) {
            // Off the body, keeping the power it came with.
            sh.bodies++;
            const a = Math.atan2(sh.y - e.y, sh.x - e.x);
            const into = sh.vx * Math.cos(a) + sh.vy * Math.sin(a);
            if (into < 0) { sh.vx -= 2 * into * Math.cos(a); sh.vy -= 2 * into * Math.sin(a); }
          } else sh.until = 0;
          this.pushFx('zap', sh.owner, sh.x, sh.y, 16 + sh.power * 4, 220, false);
        }
        break;
      }
      if (!sh.until) continue;
      for (const t of this.troops) {
        if (t.diedAt || !this.hostile(sh.owner, t.owner) || sh.hit.has(t) || Math.hypot(t.x - sh.x, t.y - sh.y) > TROOP_R + 6) continue;
        sh.hit.add(t);
        this.damageTroop(t, dmg, sh.owner);
        if (sh.kind === 'cube') sh.until = 0;
        break;
      }
    }
    this.shots = this.shots.filter((sh) => sh.until > 0 && (sh.kind === 'ember' || sh.kind === 'rocket' || now < sh.until));
  }

  /** Enemy shots stop on buildings, troops and bodyguards (both sims; health is the owner's call). */
  private tickSoak(): void {
    const group = this.api.projectiles;
    if (!group || !(this.buildings.length || this.troops.length || this.guards.length || this.intercepts.length)) return;
    const now = this.now;
    for (const obj of group.getChildren()) {
      const pr = obj as Projectile;
      if (!pr.active || pr.isHeal) continue;
      const from: Owner = pr.isFromPlayer ? 'player' : 'npc';
      let spent = false;
      // The interceptor rockets anything heading for its dictator.
      for (const ic of this.intercepts) {
        if (ic.owner === from || now >= ic.until || (this.api.isInvasion && ic.owner === 'npc')) continue;
        const f = this.fighter(ic.owner);
        const body = pr.body as Phaser.Physics.Arcade.Body | null;
        const dx = f.x - pr.x;
        const dy = f.y - pr.y;
        if (Math.hypot(dx, dy) > INTERCEPT.range || !body || body.velocity.x * dx + body.velocity.y * dy <= 0) continue;
        const k = Phaser.Math.Clamp((now - ic.start) / 900, 0, 1);
        const px = ic.ax + Math.cos(ic.ang) * (k - 0.5) * 1300;
        const py = ic.ay + Math.sin(ic.ang) * (k - 0.5) * 1300;
        this.tracers.push({ x0: px, y0: py, x1: pr.x, y1: pr.y, born: now, c: ALK.blueLit, w: 2.2 });
        this.pushFx('boom', ic.owner, pr.x, pr.y, 18, 260, false);
        spent = true;
        break;
      }
      if (!spent) {
        for (const b of this.buildings) {
          if (b.diedAt || !this.struckBy(from, b.owner) || Math.abs(pr.x - b.x) > HALF || Math.abs(pr.y - b.y) > HALF + 1) continue;
          this.damageBuilding(b, pr.damage, from);
          spent = true;
          break;
        }
      }
      if (!spent) {
        for (const t of this.troops) {
          if (t.diedAt || !this.struckBy(from, t.owner) || Math.hypot(pr.x - t.x, pr.y - t.y) > TROOP_R + 3) continue;
          this.damageTroop(t, pr.damage, from);
          spent = true;
          break;
        }
      }
      if (!spent) {
        for (const g of this.guards) {
          if (g.diedAt || !this.struckBy(from, g.owner) || Math.hypot(pr.x - g.x, pr.y - g.y) > GUARD_R + 3) continue;
          this.damageGuard(g, pr.damage);
          spent = true;
          break;
        }
      }
      if (spent) pr.destroy();
    }
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatar(owner);
    if (this.simulates(owner)) this.stamp(owner, 'click');
    if (s.mode === 'dictator') {
      // Four crosshairs in a line ahead, then the bomber.
      av?.play('raise');
      const pts = Array.from({ length: this.bombs(owner) }, (_, i) => {
        const p = this.clamp(f.x + Math.cos(ang) * (BOMB.first + i * BOMB.gap), f.y + Math.sin(ang) * (BOMB.first + i * BOMB.gap), 10);
        return { x: p.x, y: p.y, done: false };
      });
      this.bombRuns.push({ owner, pts, born: this.now, ang, seed: Math.random() * 100 });
      this.sfx(owner, 'digital-beep', f.x, 0.8, 0.4);
      return;
    }
    if (s.mode === 'anarchy') {
      av?.play('punch', ang);
      this.pushFx('radar', owner, tx, ty, RADAR_R, 900, true);
      this.sfx(owner, 'echo-ping', tx, 0.8, 0.5);
      for (const e of this.targetsOf(owner)) {
        if (Math.hypot(e.x - tx, e.y - ty) <= RADAR_R + this.bodyR(e)) this.mark(owner, e, DEMON_MARK_MS, true);
      }
      return;
    }
    av?.play('punch', ang);
    if (av instanceof AlkalineAvatar) av.throwT = 1;
    const hx = f.x + Math.cos(ang) * 20;
    const hy = f.y + Math.sin(ang) * 20;
    const shots = this.focus(owner, 'army') ? ARMY_SHOTS : s.form === 'acid' && this.focus(owner, 'handball') ? HANDBALL_SPEAR : 1;
    if (s.form === 'basic') {
      this.baseShot(owner, 'cube', hx, hy, Math.cos(ang) * CUBE.speed, Math.sin(ang) * CUBE.speed, CUBE.dmg * shots, CUBE.life);
      this.sfx(owner, 'whoosh', f.x, 1.3, 0.4);
    } else {
      this.baseShot(owner, 'spear', hx, hy, Math.cos(ang) * SPEAR.speed, Math.sin(ang) * SPEAR.speed, SPEAR.dmg * shots, SPEAR.life);
      this.sfx(owner, 'spear-throw', f.x, 1, 0.5);
    }
  }

  doE(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.mode) { this.place(owner, 'e', tx, ty); return; }
    if (this.simulates(owner)) this.stamp(owner, 'e');
    if (s.mode === 'dictator') {
      this.avatar(owner)?.play('raise');
      this.startConvoy(owner, Math.atan2(ty - f.y, tx - f.x), Math.round(tx * 7 + ty * 13));
      return;
    }
    // Anarchy: the flag, and two anarchy soldiers for every troop near it.
    this.avatar(owner)?.play('slam');
    this.pushFx('flag', owner, f.x + 18, f.y + 6, FLAG_R, 2600, true);
    this.sfx(owner, 'stone-slam', f.x, 0.9, 0.6);
    this.sfx(owner, 'roar', f.x, 1.2, 0.35);
    if (!this.simulates(owner)) return;
    for (const t of this.troops) {
      if (t.diedAt || t.owner !== owner || t.anarchy || Math.hypot(t.x - f.x, t.y - f.y) > FLAG_R) continue;
      t.anarchy = true;
      t.maxHp += ANARCHY_SOLDIERS.hp;
      t.hp += ANARCHY_SOLDIERS.hp;
    }
  }

  doR(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.mode) { this.place(owner, 'r', tx, ty); return; }
    if (this.simulates(owner)) this.stamp(owner, 'r');
    if (s.mode === 'dictator') {
      // Air lift: four seconds on the rope.
      const drop = this.clamp(tx, ty, 30);
      s.lift = {
        start: this.now, until: this.now + LIFT.ms, x: f.x, y: f.y - LIFT.hang, ang: 0,
        dropX: drop.x, dropY: drop.y, nextShot: this.now + 500, fireAt: 0, leaveAt: 0,
      };
      this.avatar(owner)?.play('raise');
      this.sfx(owner, 'engine', f.x, 0.6, 0.6);
      return;
    }
    // Anarchy: a sniper on everyone marked.
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    const marked = this.simulates(owner) ? this.liveMarks(owner) : s.remoteMark ? [this.api.player].filter((p) => this.alive(p)) : [];
    for (const e of marked) this.snipes.push({ owner, target: e, born: this.now, fireAt: this.now + SNIPE.ms });
    this.sfx(owner, 'reload', f.x, 0.8, 0.5);
  }

  doF(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.mode) { this.place(owner, 'f', tx, ty); return; }
    if (this.simulates(owner)) this.stamp(owner, 'f');
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (s.mode === 'dictator') {
      // The interceptor crosses in front, perpendicular to the aim.
      this.avatar(owner)?.play('sweep', ang);
      this.intercepts.push({
        owner, start: this.now, until: this.now + INTERCEPT.ms,
        ax: f.x + Math.cos(ang) * 80, ay: f.y + Math.sin(ang) * 80, ang: ang + Math.PI / 2,
      });
      this.sfx(owner, 'air-snipe', f.x, 0.7, 0.6);
      return;
    }
    // Anarchy: the torch at your feet.
    this.avatar(owner)?.play('slam', ang);
    const hand = this.avatar(owner)?.castHand() ?? { x: f.x, y: f.y };
    const lx = f.x + Math.cos(ang) * 14;
    const ly = f.y + 10;
    this.pushFx('torch', owner, hand.x, hand.y, TORCH_R, 360, true, lx, ly);
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.4);
    if (!this.simulates(owner)) return;
    this.api.scene.time.delayedCall(360, () => {
      for (const b of this.live()) if ((b.owner === owner || this.hostile(owner, b.owner)) && Math.hypot(b.x - lx, b.y - ly) <= TORCH_R) this.ignite(b, owner);
    });
  }

  doQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.mode) { if (this.simulates(owner)) { this.stamp(owner, 'q'); this.endMode(owner); } return; }
    if (!this.simulates(owner)) return;
    if (s.form === 'basic') {
      if (!this.spend(owner, this.dictatorCost(owner))) return;
      this.startMode(owner, 'dictator');
    } else {
      s.authority = 0;
      this.startMode(owner, 'anarchy');
    }
    this.sfx(owner, 'status-buff', f.x, 0.8, 0.5);
  }

  private startMode(owner: Owner, mode: Exclude<AlkMode, null>, remote = false): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.mode = mode;
    s.modeStart = this.now;
    s.modeUntil = this.now + this.modeMs(owner, mode);
    s.hammerId = 0;
    this.avatar(owner)?.play('raise');
    if (this.alive(f)) {
      this.pushFx('boom', owner, f.x, f.y, 70, 520, mode === 'anarchy');
      this.sfx(owner, mode === 'dictator' ? 'train-horn' : 'roar', f.x, mode === 'dictator' ? 1.2 : 0.8, 0.5);
    }
    if (!remote) this.relay(owner, `alk-fm:${s.form === 'basic' ? 'b' : 'a'}:${mode === 'dictator' ? 'd' : 'n'}`);
  }

  private endMode(owner: Owner, remote = false): void {
    const s = this.side(owner);
    if (!s.mode) return;
    if (s.mode === 'anarchy') {
      s.noGainUntil = this.now + ANARCHY_LOCKOUT_MS;
      s.anarchyReadyAt = this.now + ANARCHY_CD_MS;
    }
    if (s.lift && !remote) this.endLift(owner, true);
    s.mode = null;
    if (!remote) this.relay(owner, `alk-fm:${s.form === 'basic' ? 'b' : 'a'}:-`);
  }

  // ── The Dictator's orders ──────────────────────────────────────────────────

  /** How far a ray from (x, y) along (dx, dy) travels before it leaves the arena. */
  private rayOut(x: number, y: number, dx: number, dy: number): number {
    const b = this.api.bounds;
    const tx = dx > 0 ? (b.right - x) / dx : dx < 0 ? (b.left - x) / dx : Infinity;
    const ty = dy > 0 ? (b.bottom - y) / dy : dy < 0 ? (b.top - y) / dy : Infinity;
    return Math.max(0, Math.min(tx, ty));
  }

  private startConvoy(owner: Owner, ang: number, seed: number): void {
    const f = this.fighter(owner);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const back = this.rayOut(f.x, f.y, -dx, -dy) + 60;
    const fwd = this.rayOut(f.x, f.y, dx, dy) + 60;
    this.convoys.push({
      owner, born: this.now, sx: f.x - dx * back, sy: f.y - dy * back, ang, len: back + fwd, seed,
      cars: CONVOY_LINE.map((c) => ({ ...c, nextShot: 0, fireAt: 0, gun: ang, nextCrush: 0 })),
      dropped: 0, hitAt: new Map(), smokeAt: 0,
    });
    this.sfx(owner, 'engine', f.x, 0.8, 0.7);
    this.sfx(owner, 'train-horn', f.x, 1.5, 0.3);
  }

  private tickConvoys(): void {
    const now = this.now;
    const rnd = (seed: number, i: number): number => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (const cv of this.convoys) {
      const lead = ((now - cv.born) / 1000) * CONVOY.speed;
      const dx = Math.cos(cv.ang);
      const dy = Math.sin(cv.ang);
      const sim = this.simulates(cv.owner);
      const foes = this.targetsOf(cv.owner);
      const smoke = now >= cv.smokeAt;
      if (smoke) cv.smokeAt = now + 70;
      for (const car of cv.cars) {
        const d = lead - car.lag;
        if (d < 0 || d > cv.len) continue;
        const x = cv.sx + dx * d - dy * car.lat;
        const y = cv.sy + dy * d + dx * car.lat;
        if (smoke) this.pushFx('smoke', cv.owner, x - dx * 20 + (Math.random() - 0.5) * 14, y - dy * 20 + (Math.random() - 0.5) * 14, 12 + Math.random() * 8, 900, false);
        const tg = this.nearestOf(foes, x, y, CONVOY.jeepRange);
        car.gun = tg ? Math.atan2(tg.y - y, tg.x - x) : cv.ang;
        if (!sim) continue;
        // Run over whatever is in the road.
        for (const e of foes) {
          if (Math.hypot(e.x - x, e.y - y) > 22 + this.bodyR(e) || now < (cv.hitAt.get(e) ?? 0)) continue;
          cv.hitAt.set(e, now + CONVOY.crushEvery);
          this.hurt(cv.owner, e, CONVOY.crush * (car.kind === 'tank' ? 1.6 : 1), x, y);
          this.sfx(cv.owner, 'hit-heavy', x, 0.8, 0.5);
        }
        if (now >= car.nextCrush) {
          car.nextCrush = now + 250;
          for (const b of this.live()) if ((b.owner === cv.owner || this.hostile(cv.owner, b.owner)) && Math.abs(b.x - x) < 26 && Math.abs(b.y - y) < 26) this.damageBuilding(b, CONVOY.buildingCrush, cv.owner, b.owner === cv.owner ? 'dictator' : 'normal');
          for (const t of this.liveTroops()) if ((t.owner === cv.owner || this.hostile(cv.owner, t.owner)) && Math.hypot(t.x - x, t.y - y) < 24) this.damageTroop(t, CONVOY.buildingCrush, cv.owner, t.owner === cv.owner ? 'dictator' : 'normal');
        }
        if (tg && now >= car.nextShot) {
          if (car.kind === 'jeep') {
            car.nextShot = now + CONVOY.jeepEvery;
            car.fireAt = now;
            this.gunfire(cv.owner, x, y, tg, CONVOY.jeepDmg, ALK.blueLit);
          } else if (car.kind === 'tank') {
            car.nextShot = now + CONVOY.shellEvery;
            car.fireAt = now;
            this.fireRocket(cv.owner, x + Math.cos(car.gun) * 30, y + Math.sin(car.gun) * 30, tg.x, tg.y, CONVOY.shellDmg, 42, 'basic', true);
          }
        }
      }
      // The supply truck drops crates and mines behind it (seeded, so both machines agree).
      const truck = cv.cars[4];
      const td = lead - truck.lag;
      while (td > (cv.dropped + 1) * CONVOY.dropEvery && td < cv.len - 60) {
        cv.dropped++;
        const d = cv.dropped * CONVOY.dropEvery;
        const lat = (rnd(cv.seed, cv.dropped) - 0.5) * 70;
        const p = { x: cv.sx + dx * d - dy * lat, y: cv.sy + dy * d + dx * lat };
        const bnd = this.api.bounds;
        if (p.x < bnd.left + 14 || p.x > bnd.right - 14 || p.y < bnd.top + 14 || p.y > bnd.bottom - 14) continue;
        const kind = cv.dropped % 2 ? 'crate' : 'mine';
        this.pickups.push({ owner: cv.owner, kind, x: p.x, y: p.y, born: now, until: now + (kind === 'crate' ? 12000 : 15000) });
      }
    }
    this.convoys = this.convoys.filter((cv) => ((now - cv.born) / 1000) * CONVOY.speed - 338 < cv.len);

    for (const p of this.pickups) {
      if (now >= p.until) continue;
      if (p.kind === 'crate') {
        const f = this.fighter(p.owner);
        if (!this.alive(f) || Math.hypot(f.x - p.x, f.y - p.y) > 26) continue;
        p.until = 0;
        if (this.simulates(p.owner) && this.owns(f)) f.heal(CONVOY.heal);
      } else if (now - p.born > 500) {
        const tg = this.nearestOf(this.targetsOf(p.owner), p.x, p.y, 26);
        if (!tg) continue;
        p.until = 0;
        this.blast(p.owner, p.x, p.y, CONVOY.mineR, CONVOY.mineDmg, { friendly: true });
      }
    }
    this.pickups = this.pickups.filter((p) => now < p.until);
  }

  private tickBombs(): void {
    const now = this.now;
    for (const run of this.bombRuns) {
      run.pts.forEach((p, i) => {
        if (p.done || now < run.born + BOMB.delay + i * BOMB.stagger) return;
        p.done = true;
        this.blast(run.owner, p.x, p.y, BOMB.r, BOMB.dmg, { friendly: true });
        if (run.owner === 'player' || !this.online) this.api.scene.cameras.main.shake(90, 0.004);
      });
    }
    this.bombRuns = this.bombRuns.filter((r) => now - r.born < BOMB.delay + r.pts.length * BOMB.stagger + 900);
  }

  private tickLift(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const L = s.lift;
    if (!L) return;
    const now = this.now;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.lift = null; return; }
    if (L.leaveAt) {
      // Set down: the helicopter climbs away.
      L.x += Math.cos(L.ang) * 420 * dt;
      L.y -= 260 * dt;
      if (now - L.leaveAt > 1100) s.lift = null;
      return;
    }
    if (!this.simulates(owner)) {
      L.x = f.x;
      L.y = f.y - LIFT.hang;
      if (now >= L.until) L.leaveAt = now;
      return;
    }
    const tg = this.nearestOf(this.targetsOf(owner), L.x, L.y);
    const left = L.until - now;
    let gx = L.x;
    let gy = L.y;
    if (left < 700) {
      if (owner === 'player') {
        const p = this.clamp(this.api.pointer.worldX, this.api.pointer.worldY, 30);
        L.dropX = p.x;
        L.dropY = p.y;
      }
      gx = L.dropX;
      gy = L.dropY - LIFT.hang;
    } else if (tg) {
      const a = Math.atan2(L.y - tg.y, L.x - tg.x);
      gx = tg.x + Math.cos(a) * LIFT.standoff;
      gy = tg.y + Math.sin(a) * LIFT.standoff;
    }
    const d = Math.hypot(gx - L.x, gy - L.y);
    const speed = left < 700 ? Math.max(LIFT.speed, d / Math.max(0.05, left / 1000)) : LIFT.speed;
    if (d > 2) {
      const step = Math.min(d, speed * dt);
      L.x += ((gx - L.x) / d) * step;
      L.y += ((gy - L.y) / d) * step;
    }
    if (tg) L.ang = Phaser.Math.Angle.RotateTo(L.ang, Math.atan2(tg.y - L.y, tg.x - L.x), dt * 5);
    const p = this.clamp(L.x, L.y + LIFT.hang, 24);
    (f.body as Phaser.Physics.Arcade.Body | null)?.reset(p.x, p.y);
    if (tg && now >= L.nextShot && Math.hypot(tg.x - L.x, tg.y - L.y) <= LIFT.range) {
      L.nextShot = now + LIFT.every;
      L.fireAt = now;
      this.gunfire(owner, L.x + Math.cos(L.ang) * 16, L.y + Math.sin(L.ang) * 16, tg, LIFT.dmg, ALK.blueLit);
    }
    if (now >= L.until) this.endLift(owner, true);
  }

  private endLift(owner: Owner, setDown: boolean): void {
    const s = this.side(owner);
    const L = s.lift;
    if (!L) return;
    const f = this.fighter(owner);
    if (setDown && this.alive(f) && this.simulates(owner)) {
      (f.body as Phaser.Physics.Arcade.Body | null)?.reset(L.dropX, L.dropY);
      this.pushFx('smoke', owner, L.dropX, L.dropY + 12, 22, 700, false);
    }
    L.leaveAt = this.now;
  }

  private tickSnipes(): void {
    const now = this.now;
    for (const sn of this.snipes) {
      if (now < sn.fireAt || !sn.fireAt) continue;
      sn.fireAt = 0;
      const f = this.fighter(sn.owner);
      const e = sn.target;
      if (!this.alive(e)) continue;
      const o = this.snipeOrigin(f, e);
      this.tracers.push({ x0: o.x, y0: o.y, x1: e.x, y1: e.y, born: now, c: ALK.red, w: 3 });
      this.pushFx('zap', sn.owner, e.x, e.y, 26, 260, true);
      this.sfx(sn.owner, 'musket', e.x, 0.6, 0.7);
      this.hurt(sn.owner, e, SNIPE.dmg, o.x, o.y, true);
      this.applyDebuff(sn.owner, e, SNIPE.slowMs, SNIPE.vulnMs, 0);
    }
    this.snipes = this.snipes.filter((sn) => sn.fireAt > 0);
  }

  /** The sniper is somewhere behind the anarchist, off the edge of the arena. */
  private snipeOrigin(f: Fighter, e: Fighter): { x: number; y: number } {
    const a = Math.atan2(f.y - e.y, f.x - e.x);
    return { x: f.x + Math.cos(a) * 900, y: f.y + Math.sin(a) * 900 };
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.touched) {
      f.alkalineIncomingMult = 1;
      f.alkalineOutgoingMult = 1;
      f.alkalineSlowMult = 1;
    }
    this.touched.clear();
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    this.defiers.clear();
    this.debuffs.clear();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.buildings = [];
    this.troops = [];
    this.guards = [];
    this.shots = [];
    this.tracers = [];
    this.fx = [];
    this.bombRuns = [];
    this.convoys = [];
    this.pickups = [];
    this.intercepts = [];
    this.snipes = [];
    this.cols = 0;
    this.rows = 0;
    this.land = new Uint8Array(0);
    this.landAt = new Float64Array(0);
    this.landCount = { player: 0, npc: 0 };
    this.landTickAt = 0;
    this.syncAt = 0;
    this.barsMode = '';
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.landGfx, this.groundGfx, this.airGfx, this.skyGfx, this.hudGfx]) g?.destroy();
    this.landGfx = this.groundGfx = this.airGfx = this.skyGfx = this.hudGfx = null;
    this.authText?.destroy();
    this.authText = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.landGfx) this.landGfx = scene.add.graphics().setDepth(2.6);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(8.8);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.4);
    if (!this.authText && this.isAlk('player')) {
      this.authText = scene.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5, 0.5).setDepth(9.5);
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AlkalineAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAlk('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAlk('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAlk('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAlk('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAlk('player') || this.isAlk('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.buildings.length || this.troops.length || this.guards.length || this.shots.length || this.fx.length
      || this.tracers.length || this.bombRuns.length || this.convoys.length || this.pickups.length || this.snipes.length
      || this.debuffs.size || this.touched.size || this.landCount.player || this.landCount.npc);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.syncGrid();
    this.ensureLayers();
    this.ensureAvatars();
    this.installDefiers();

    for (const owner of BOTH) {
      const s = this.side(owner);
      s.authFlash = Math.max(0, s.authFlash - dt * 2.5);
      if (!this.isAlk(owner)) continue;
      this.tickPools(owner);
      this.tickLift(owner, dt);
      if (!this.simulates(owner)) continue;
      const f = this.fighter(owner);
      if (s.mode && now >= s.modeUntil) this.endMode(owner);
      // Authority: a trickle, factories and hospitals, and the land held.
      if (s.mode !== 'anarchy' && now >= s.noGainUntil) {
        let rate = BASE_INCOME + Math.min(LAND_INCOME_CAP, this.landCount[owner] * LAND_INCOME);
        for (const b of this.buildings) {
          if (b.diedAt || b.owner !== owner || (b.kind !== 'factory' && b.kind !== 'hospital')) continue;
          rate += FACTORY_INCOME * (b.boosted ? PYLON_BOOST : 1);
        }
        s.authority = Math.min(AUTH_MAX, s.authority + rate * dt);
      }
      // Rule of Fear: regeneration.
      if (s.fear > 0 && this.alive(f) && this.owns(f) && f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + Math.min(FEAR.regenCap, FEAR.regen * s.fear) * dt);
      }
      // The bot's hammer.
      if (owner === 'npc' && s.botHammerId) {
        const b = this.buildings.find((q) => q.owner === 'npc' && q.id === s.botHammerId && !q.diedAt);
        if (!b || s.mode || !this.hammerTick('npc', b, dt)) s.botHammerId = 0;
      }
    }

    this.tickLand();
    this.tickBuildings(dt);
    this.tickTroops(dt);
    this.tickGuards(dt);
    this.tickShots(dt);
    this.tickSoak();
    this.tickBombs();
    this.tickConvoys();
    this.tickSnipes();
    this.tickMults();
    this.tickSync();

    this.intercepts = this.intercepts.filter((ic) => now < ic.until);
    this.tracers = this.tracers.filter((tr) => now - tr.born < 170);
    this.fx = this.fx.filter((e) => now - e.born < e.life);
    this.buildings = this.buildings.filter((b) => !b.diedAt || now - b.diedAt < 400);
    this.troops = this.troops.filter((t) => !t.diedAt || now - t.diedAt < 400);
    this.guards = this.guards.filter((g) => !g.diedAt || now - g.diedAt < 400);

    this.relabelBars();
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const on = this.isAlk('player');
    const s = this.side('player');
    this.api.setStatusIndicator('alk-fear', on && s.fear > 0 ? {
      name: 'Rule of Fear', emoji: '🎖️', color: ALK.blue, count: s.fear,
      description: `Regenerating ${Math.min(FEAR.regenCap, FEAR.regen * s.fear).toFixed(1)} health a second and taking ${Math.round(Math.min(FEAR.drCap, FEAR.dr * s.fear) * 100)}% less damage. Never wears off.`,
    } : null);
    this.api.setStatusIndicator('alk-anarchy', on && s.anarchy > 0 ? {
      name: 'Anarchy', emoji: '🔥', color: ALK.red, count: s.anarchy,
      description: `Dealing ${Math.round(Math.min(ANARCHY_BUFF.cap, ANARCHY_BUFF.per * s.anarchy) * 100)}% more damage. Never wears off.`,
    } : null);
    this.api.setStatusIndicator('alk-low', on && s.authority < LOW_AUTH ? {
      name: 'Low Authority', emoji: '📉', color: 0xb0242c,
      description: 'Under 50 authority: you take more damage and deal less, worse the lower it goes.',
    } : null);
    const theirs = this.side('npc');
    const m = theirs.marks.get(this.api.player);
    const until = m && this.now < m.until ? m.until : theirs.remoteMark && this.now < theirs.remoteMarkLeft ? theirs.remoteMarkLeft : 0;
    const demon = m ? m.demon : theirs.remoteMark === 2;
    this.api.setStatusIndicator('alk-marked', until ? {
      name: demon ? 'Demon Mark' : 'Skull Mark', emoji: '💀', color: demon ? ALK.red : ALK.green, until,
      description: demon ? 'Alkaline troops attack you and deal 30% more damage to you.' : 'Alkaline troops attack you.',
    } : null);
  }

  /** The tray: every slot's name in the live state. */
  private relabelBars(): void {
    const mode = this.isAlk('player') ? this.state('player') : '';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    if (!mode) return;
    const text = ALKALINE_TEXT[mode as AlkalineState];
    this.api.abilityBars.forEach((bar) => {
      const ab = alkalineElement.abilities.find((a) => a.id === bar.abilityId);
      const tx = text[bar.abilityId];
      if (!ab || !tx) return;
      bar.lbl?.setText(`${ab.displayKey}  ${tx.name}`);
      bar.desc?.setText(tx.description.replace(`${AUTH_MAX} authority`, `${this.dictatorCost('player')} authority`));
    });
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  private tickSync(): void {
    if (!this.net || this.now < this.syncAt) return;
    // A non-Alkaline side still reports what Splice's Graft handed it.
    if (!this.isAlk('player') && !this.live().some((b) => b.owner === 'player') && !this.liveTroops().some((t) => t.owner === 'player')) return;
    this.syncAt = this.now + SYNC_MS;
    const s = this.side('player');
    const f = this.api.player;
    const r = Math.round;
    const m = s.marks.get(this.api.npc);
    const markLeft = m && this.now < m.until ? r(m.until - this.now) : 0;
    const head = [
      s.form === 'basic' ? 'b' : 'a', s.mode === 'dictator' ? 'd' : s.mode === 'anarchy' ? 'n' : '-',
      r((f?.alkalineIncomingMult ?? 1) * 100), markLeft ? (m!.demon ? 2 : 1) : 0, markLeft,
    ].join(',');
    const bs = this.live().filter((b) => b.owner === 'player').map((b) => [
      b.id, KINDS.indexOf(b.kind), this.mcx(b.cx), b.cy, r(this.mx(b.x)), r(b.y), r(b.hp), r(b.maxHp),
      (b.burning ? 1 : 0) | (b.boosted ? 2 : 0), r(b.shield), b.look === 'basic' ? 'b' : 'a', r(this.ma(b.aim) * 100),
    ].join(',')).join(';');
    const ts = this.liveTroops().filter((t) => t.owner === 'player').map((t) => [
      t.id, r(this.mx(t.x)), r(t.y), r(t.hp), r(t.maxHp),
      (t.elite ? 1 : 0) | (this.now < t.trainedUntil ? 2 : 0) | (t.anarchy ? 4 : 0) | (t.moving ? 8 : 0), r(this.ma(t.facing) * 100),
    ].join(',')).join(';');
    const gs = this.liveGuards().filter((g) => g.owner === 'player').map((g) => [
      g.id, g.slot, r(this.mx(g.x)), r(g.y), r(g.hp), r(this.ma(g.facing) * 100), g.moving ? 1 : 0,
    ].join(',')).join(';');
    this.api.broadcast(`alk-s:${head}|${bs}|${ts}|${gs}`);
    if (s.fxOut.length) {
      this.api.broadcast(`alk-x:${s.fxOut.join(';')}`);
      s.fxOut = [];
    }
  }

  private applySnapshot(payload: string): void {
    const [head, bs, ts, gs] = payload.split('|');
    const s = this.side('npc');
    const now = this.now;
    const h = (head ?? '').split(',');
    const form: AlkForm = h[0] === 'a' ? 'acid' : 'basic';
    const mode: AlkMode = h[1] === 'd' ? 'dictator' : h[1] === 'n' ? 'anarchy' : null;
    if (form !== s.form) { s.form = form; this.swapFx('npc'); }
    if (mode !== s.mode) { if (mode) this.startMode('npc', mode, true); else this.endMode('npc', true); }
    s.remoteIncoming = (Number(h[2]) || 100) / 100;
    s.remoteMark = Number(h[3]) || 0;
    s.remoteMarkLeft = now + (Number(h[4]) || 0);

    const seenB = new Set<number>();
    for (const rec of (bs ?? '').split(';')) {
      const v = rec.split(',');
      if (v.length < 12) continue;
      const id = Number(v[0]);
      const kind = KINDS[Number(v[1])] ?? 'barricade';
      seenB.add(id);
      let b = this.buildings.find((q) => q.owner === 'npc' && q.id === id && !q.diedAt);
      if (!b) b = this.makeBuilding('npc', kind, Number(v[2]), Number(v[3]), v[10] === 'a' ? 'acid' : 'basic', id);
      if (b.kind !== kind) { b.kind = kind; b.upAt = now; }
      b.look = v[10] === 'a' ? 'acid' : 'basic';
      b.cx = Number(v[2]); b.cy = Number(v[3]);
      b.x = Number(v[4]); b.y = Number(v[5]);
      const hp = Number(v[6]);
      if (hp < b.hp - 0.5 && !b.burning) b.hitAt = now;
      b.hp = hp; b.maxHp = Number(v[7]);
      const flags = Number(v[8]);
      b.burning = b.burning || !!(flags & 1);
      b.boosted = !!(flags & 2);
      b.shield = Number(v[9]);
      b.aim = Number(v[11]) / 100;
    }
    for (const b of this.buildings) if (b.owner === 'npc' && !b.diedAt && !seenB.has(b.id)) this.destroyBuilding(b, 'normal', null);

    const seenT = new Set<number>();
    for (const rec of (ts ?? '').split(';')) {
      const v = rec.split(',');
      if (v.length < 7) continue;
      const id = Number(v[0]);
      seenT.add(id);
      const flags = Number(v[5]);
      let t = this.troops.find((q) => q.owner === 'npc' && q.id === id && !q.diedAt);
      if (!t) {
        t = {
          id, owner: 'npc', elite: !!(flags & 1), home: 0, x: Number(v[1]), y: Number(v[2]), hp: Number(v[3]), maxHp: Number(v[4]),
          facing: 0, postX: 0, postY: 0, nextShot: 0, volley: 0, trainedUntil: 0, anarchy: false,
          born: now, hitAt: 0, diedAt: 0, shotAt: 0, walkT: 0, moving: false, seed: id * 7.3,
        };
        this.troops.push(t);
      }
      t.x = Number(v[1]); t.y = Number(v[2]);
      if (Number(v[3]) < t.hp - 0.5) t.hitAt = now;
      t.hp = Number(v[3]); t.maxHp = Number(v[4]);
      t.trainedUntil = flags & 2 ? now + 1000 : 0;
      t.anarchy = !!(flags & 4);
      t.moving = !!(flags & 8);
      t.facing = Number(v[6]) / 100;
    }
    for (const t of this.troops) if (t.owner === 'npc' && !t.diedAt && !seenT.has(t.id)) t.diedAt = now;

    const seenG = new Set<number>();
    for (const rec of (gs ?? '').split(';')) {
      const v = rec.split(',');
      if (v.length < 7) continue;
      const id = Number(v[0]);
      seenG.add(id);
      let g = this.guards.find((q) => q.owner === 'npc' && q.id === id && !q.diedAt);
      if (!g) {
        g = { id, owner: 'npc', slot: Number(v[1]), x: Number(v[2]), y: Number(v[3]), hp: Number(v[4]), maxHp: GUARD.hp, facing: 0, nextShot: 0, born: now, hitAt: 0, diedAt: 0, shotAt: 0, walkT: 0, moving: false };
        this.guards.push(g);
      }
      g.x = Number(v[2]); g.y = Number(v[3]);
      if (Number(v[4]) < g.hp - 0.5) g.hitAt = now;
      g.hp = Number(v[4]);
      g.facing = Number(v[5]) / 100;
      g.moving = v[6] === '1';
    }
    for (const g of this.guards) if (g.owner === 'npc' && !g.diedAt && !seenG.has(g.id)) g.diedAt = now;
  }

  /** Ruin's spikes and Gravity's Harvest: enemy buildings, troops and guards in the circle are gone, shields or not. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const out = (o: { owner: Owner; x: number; y: number }): boolean => o.owner === exceptOwner || Math.hypot(o.x - x, o.y - y) > radius;
    for (const b of this.live()) {
      if (out(b)) continue;
      n++; report?.(b.x, b.y);
      this.destroyBuilding(b, 'normal', null);
    }
    for (const u of [...this.liveTroops(), ...this.liveGuards()]) {
      if (out(u)) continue;
      n++; report?.(u.x, u.y);
      u.diedAt = this.now;
    }
    return n;
  }

  /**
   * Splice's Graft. Enemy buildings and troops in the circle change sides (ids shifted the same way
   * on both machines, so the `alk-s` snapshots keep matching); bodyguards walk at their owner's
   * shoulder and stay. The caster's own buildings, troops and guards are grafted.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const inRange = (px: number, py: number): boolean => Math.hypot(px - x, py - y) <= radius;
    const own = (o: { hp: number; maxHp: number }): boolean => {
      if (dryRun) return graftStacks(o) < GRAFT_MAX_STACKS;
      if (!graftBoost(o)) return false;
      o.hp *= GRAFT_HP_MULT;
      o.maxHp *= GRAFT_HP_MULT;
      return true;
    };
    for (const b of this.live()) {
      if (!inRange(b.x, b.y)) continue;
      if (b.owner !== caster) {
        if (!dryRun) {
          b.owner = caster;
          b.id += 100000;
          b.aggroUntil = 0; b.heliFireUntil = 0; b.burst = 0; b.hammer = 0;
        }
        n++; report?.(b.x, b.y, true);
      } else if (own(b)) {
        n++; report?.(b.x, b.y, false);
      }
    }
    for (const t of this.liveTroops()) {
      if (!inRange(t.x, t.y)) continue;
      if (t.owner !== caster) {
        if (!dryRun) {
          t.owner = caster;
          t.id += 100000;
          t.home = -1;
          t.grafted = true;
          t.postX = t.x; t.postY = t.y;
        }
        n++; report?.(t.x, t.y, true);
      } else if (own(t)) {
        n++; report?.(t.x, t.y, false);
      }
    }
    for (const g of this.liveGuards()) {
      if (g.owner === caster && inRange(g.x, g.y) && own(g)) { n++; report?.(g.x, g.y, false); }
    }
    return n;
  }

  /** Online pseudo-casts: anything `alk-`. They describe the sender — our `npc` side. */
  replayNet(id: string): boolean {
    if (!id.startsWith('alk-') || ID_SLOT[id]) return false;
    const cut = id.indexOf(':');
    const head = cut < 0 ? id : id.slice(0, cut);
    const rest = cut < 0 ? '' : id.slice(cut + 1);
    const now = this.now;
    switch (head) {
      case 'alk-s':
        this.syncGrid();
        this.applySnapshot(rest);
        break;
      case 'alk-fm': {
        const [fm, md] = rest.split(':');
        const s = this.side('npc');
        const form: AlkForm = fm === 'a' ? 'acid' : 'basic';
        if (form !== s.form) { s.form = form; this.swapFx('npc'); }
        const mode: AlkMode = md === 'd' ? 'dictator' : md === 'n' ? 'anarchy' : null;
        if (mode !== s.mode) { if (mode) this.startMode('npc', mode, true); else this.endMode('npc', true); }
        break;
      }
      case 'alk-x': {
        for (const rec of rest.split(';')) {
          const v = rec.split(',');
          const n = v.slice(1).map(Number);
          if (v[0] === 't' && n.length >= 4) this.tracers.push({ x0: n[0], y0: n[1], x1: n[2], y1: n[3], born: now, c: ALK.green, w: 1.4 });
          else if (v[0] === 'r' && n.length >= 5) this.fireRocket('npc', n[0], n[1], n[2], n[3], 0, n[4], v[6] === 'b' ? 'basic' : 'acid', false);
          else if (v[0] === 'e' && n.length >= 4) this.fireEmber('npc', n[0], n[1], n[2], n[3]);
        }
        break;
      }
      case 'alk-db': {
        const me = this.api.player;
        const [slow, vuln, nerf] = rest.split(':').map(Number);
        if (!this.alive(me)) break;
        const d = this.debuff(me);
        if (slow) d.slowUntil = Math.max(d.slowUntil, now + slow);
        if (vuln) d.vulnUntil = Math.max(d.vulnUntil, now + vuln);
        if (nerf) d.nerfUntil = Math.max(d.nerfUntil, now + nerf);
        break;
      }
      case 'alk-ig': {
        const b = this.buildings.find((q) => q.owner === 'player' && q.id === Number(rest) && !q.diedAt);
        if (b && !b.burning) { b.burning = true; b.burnBy = 'npc'; b.spreadAt = now + BURN.spreadMs; }
        break;
      }
      case 'alk-ak':
        this.side('player').anarchy++;
        break;
    }
    return true;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const lg = this.landGfx!;
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    const hg = this.hudGfx!;
    lg.clear(); gg.clear(); ag.clear(); sg.clear(); hg.clear();
    const now = this.now;
    const t = this.t;
    const neutral: AlkColorFn = (c) => c;

    // Land.
    const at = (cx: number, cy: number): number => (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows ? 0 : this.land[cy * this.cols + cx]);
    for (let cy = 0; cy < this.rows; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        const v = this.land[cy * this.cols + cx];
        if (!v) continue;
        const owner: Owner = v === 1 ? 'player' : 'npc';
        const edges = (at(cx, cy - 1) !== v ? 1 : 0) | (at(cx + 1, cy) !== v ? 2 : 0) | (at(cx, cy + 1) !== v ? 4 : 0) | (at(cx - 1, cy) !== v ? 8 : 0);
        const p = this.centre(cx, cy);
        drawLandTile(lg, this.col(owner), p.x, p.y, CELL, this.side(owner).form, Math.min(1, (now - this.landAt[cy * this.cols + cx]) / 450), t, edges);
      }
    }

    for (const e of this.fx) {
      const k = (now - e.born) / e.life;
      const col = this.col(e.owner);
      if (e.kind === 'scorch') drawScorch(lg, e.x, e.y, e.r, 1 - k * k, e.seed);
      else if (e.kind === 'smoke') drawSmoke(ag, e.x, e.y, e.r, k, e.seed);
      else if (e.kind === 'boom') drawBoom(ag, col, e.x, e.y, e.r, k, e.seed, e.acid);
      else if (e.kind === 'radar') drawRadar(gg, col, e.x, e.y, e.r, k, t);
      else if (e.kind === 'flag') drawAnarchyFlag(ag, col, e.x, e.y, e.r, k, t);
      else if (e.kind === 'torch') drawTorch(ag, col, e.x, e.y, e.x1, e.y1, k, t);
      else if (e.kind === 'zap') {
        ag.lineStyle(3 * (1 - k), col(e.acid ? ALK.red : ALK.blueLit), 1 - k);
        ag.strokeCircle(e.x, e.y, e.r * (0.4 + k));
        ag.fillStyle(0xffffff, (1 - k) * 0.8);
        ag.fillCircle(e.x, e.y, e.r * 0.35 * (1 - k));
      } else if (e.kind === 'order') {
        gg.lineStyle(2, col(e.acid ? ALK.green : ALK.blue), 1 - k);
        gg.strokeEllipse(e.x, e.y, e.r * 2 * (1.4 - k * 0.6), e.r * (1.4 - k * 0.6));
        gg.fillStyle(col(e.acid ? ALK.green : ALK.blue), 1 - k);
        gg.fillTriangle(e.x - 6, e.y - 18 + k * 8, e.x + 6, e.y - 18 + k * 8, e.x, e.y - 6 + k * 8);
      }
    }

    for (const p of this.pickups) {
      if (p.kind === 'crate') drawCrate(gg, this.col(p.owner), p.x, p.y, (now - p.born) / 1000, t);
      else drawMine(gg, this.col(p.owner), p.x, p.y, now - p.born > 500, t);
    }

    // Buildings, back to front.
    const sorted = [...this.buildings].sort((a, b) => a.y - b.y);
    for (const b of sorted) {
      const col = this.col(b.owner);
      const alpha = b.diedAt ? Math.max(0, 1 - (now - b.diedAt) / 400) : 1;
      drawBuilding(gg, ag, col, {
        kind: b.kind, x: b.x, y: b.y, look: b.look, hpFrac: b.hp / b.maxHp,
        hit: Math.max(0, 1 - (now - b.hitAt) / 180), grow: Phaser.Math.Easing.Back.Out(Math.min(1, (now - b.born) / 420)),
        up: Math.max(0, 1 - (now - b.upAt) / 700), hammer: b.hammer, burning: b.burning, aim: b.aim,
        fire: Math.max(0, 1 - (now - b.fireAt) / 160), shield: b.shield / FIELD_SHIELD, boosted: b.boosted,
        seed: b.seed, t, alpha,
      });
      if (b.diedAt) continue;
      if (b.kind === 'forcefield' && b.shield > 0) drawForcefieldDome(ag, col, b.x, b.y, BLOCK, b.shield / FIELD_SHIELD, Math.max(0, 1 - (now - b.shieldHitAt) / 300), t);
      if (b.kind === 'pylon') {
        for (const o of this.buildings) {
          if (o !== b && !o.diedAt && o.owner === b.owner && o.boosted && Math.abs(o.x - b.x) <= AURA && Math.abs(o.y - b.y) <= AURA) drawPylonLink(ag, col, b.x, b.y - 26, o.x, o.y - 10, t + o.seed);
        }
      }
      if (b.kind === 'hangar') {
        const hx = b.x + Math.cos(b.heliAng) * BLOCK * 0.8;
        const hy = b.y - 30 + Math.sin(b.heliAng) * BLOCK * 0.5;
        const tg = now < b.heliFireUntil ? this.nearestOf(this.targetsOf(b.owner), hx, hy, HANGAR.range) : null;
        const ang = tg ? Math.atan2(tg.y - hy, tg.x - hx) : b.heliAng + Math.PI / 2;
        drawHeli(sg, gg, col, hx, hy, ang, 0.62, 'acid', Math.max(0, 1 - (now - b.fireAt) / 120), t, 1);
      }
    }

    for (const tr of this.troops) {
      const alpha = tr.diedAt ? Math.max(0, 1 - (now - tr.diedAt) / 400) : Math.min(1, (now - tr.born) / 300);
      drawTroop(gg, this.col(tr.owner), {
        x: tr.x, y: tr.y, facing: tr.facing, elite: tr.elite, trained: now < tr.trainedUntil, anarchy: tr.anarchy,
        hpFrac: tr.hp / tr.maxHp, hit: Math.max(0, 1 - (now - tr.hitAt) / 160), walkT: tr.walkT, moving: tr.moving,
        shot: Math.max(0, 1 - (now - tr.shotAt) / 220), alpha, t, seed: tr.seed,
      });
    }
    for (const g of this.guards) {
      const alpha = g.diedAt ? Math.max(0, 1 - (now - g.diedAt) / 400) : Math.min(1, (now - g.born) / 300);
      drawGuard(ag, this.col(g.owner), g.x, g.y, g.facing, g.walkT, g.moving, Math.max(0, 1 - (now - g.shotAt) / 160), Math.max(0, 1 - (now - g.hitAt) / 160), g.hp / g.maxHp, alpha);
    }

    for (const sh of this.shots) {
      const col = this.col(sh.owner);
      if (sh.kind === 'cube') drawCube(ag, col, sh.x, sh.y, sh.spin, sh.power, t);
      else if (sh.kind === 'spear') drawSpear(ag, col, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.power, t, sh.seed);
      else if (sh.kind === 'rocket') drawRocket(ag, col, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.look, t, sh.seed);
      else drawEmber(ag, col, sh.x, sh.y, t, sh.seed);
    }
    for (const tr of this.tracers) drawTracer(ag, tr.c, tr.x0, tr.y0, tr.x1, tr.y1, 1 - (now - tr.born) / 170, tr.w);

    // Bombing runs: crosshairs, falling bombs, the bomber overhead.
    for (const run of this.bombRuns) {
      const col = this.col(run.owner);
      run.pts.forEach((p, i) => {
        if (p.done) return;
        const k = Phaser.Math.Clamp((now - run.born) / (BOMB.delay + i * BOMB.stagger), 0, 1);
        drawCrosshair(gg, col, p.x, p.y, splashOf(this.fighter(run.owner), BOMB.r) * 0.8, k, t + i);
        if (k > 0.45) drawBomb(sg, col, p.x, p.y, (k - 0.45) / 0.55);
      });
      const k = (now - run.born - 250) / 1100;
      if (k > 0 && k < 1) {
        const mid = run.pts[1];
        const d = (k - 0.42) * 1500;
        drawPlane(sg, gg, col, 'bomber', mid.x + Math.cos(run.ang) * d, mid.y + Math.sin(run.ang) * d - 40, run.ang, t, 1);
      }
    }

    for (const cv of this.convoys) {
      const lead = ((now - cv.born) / 1000) * CONVOY.speed;
      const dx = Math.cos(cv.ang);
      const dy = Math.sin(cv.ang);
      for (const car of cv.cars) {
        const d = lead - car.lag;
        if (d < 0 || d > cv.len) continue;
        drawVehicle(gg, this.col(cv.owner), car.kind, cv.sx + dx * d - dy * car.lat, cv.sy + dy * d + dx * car.lat, cv.ang, car.gun, Math.max(0, 1 - (now - car.fireAt) / 140), t);
      }
    }

    for (const ic of this.intercepts) {
      const k = Phaser.Math.Clamp((now - ic.start) / 900, 0, 1);
      drawPlane(sg, gg, this.col(ic.owner), 'interceptor', ic.ax + Math.cos(ic.ang) * (k - 0.5) * 1300, ic.ay + Math.sin(ic.ang) * (k - 0.5) * 1300, ic.ang, t, 1);
    }

    for (const sn of this.snipes) {
      if (!this.alive(sn.target)) continue;
      const o = this.snipeOrigin(this.fighter(sn.owner), sn.target);
      drawSniperLine(ag, this.col(sn.owner), o.x, o.y, sn.target.x, sn.target.y, Phaser.Math.Clamp((now - sn.born) / SNIPE.ms, 0, 1), t);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      // Marks over the marked.
      for (const [f, m] of s.marks) {
        if (now >= m.until || !this.alive(f)) continue;
        drawSkullMark(ag, col, f.x, f.y - 44, m.demon, (m.until - now) / m.ms, t);
      }
      if (owner === 'npc' && !this.simulates('npc') && s.remoteMark && now < s.remoteMarkLeft && this.alive(this.api.player)) {
        const ms = s.remoteMark === 2 ? DEMON_MARK_MS : this.markMs('npc');
        drawSkullMark(ag, col, this.api.player.x, this.api.player.y - 44, s.remoteMark === 2, (s.remoteMarkLeft - now) / ms, t);
      }
      // The attack helicopter and its rope.
      const L = s.lift;
      const f = this.fighter(owner);
      if (L) {
        if (!L.leaveAt && this.alive(f)) drawRope(sg, col, L.x, L.y, f.x, f.y - 14, t);
        drawHeli(sg, gg, col, L.x, L.y, L.ang, 1, 'basic', Math.max(0, 1 - (now - L.fireAt) / 120), t, L.leaveAt ? Math.max(0, 1 - (now - L.leaveAt) / 1100) : 1);
      }
    }

    // The local player's builder cursor and HUD.
    if (this.isAlk('player') && this.alive(this.api.player)) {
      const s = this.side('player');
      const ptr = this.api.pointer;
      if (!s.mode) {
        const hover = this.buildingAt(ptr.worldX, ptr.worldY, 'player');
        if (hover) {
          const plan = this.hammerPlan('player', hover);
          const c = plan.next ? (s.authority >= plan.cost ? ALK.gold : ALK.red) : plan.heals ? ALK.green : 0xffffff;
          ag.lineStyle(1.6, c, plan.next || plan.heals ? 0.9 : 0.35);
          ag.strokeRect(hover.x - CELL / 2, hover.y - CELL / 2, CELL, CELL);
          if (plan.next) {
            // The upgrade waiting under the hammer: a small gold chevron and its price in pips.
            ag.fillStyle(c, 0.95);
            ag.fillTriangle(hover.x - 5, hover.y - 24, hover.x + 5, hover.y - 24, hover.x, hover.y - 31);
          }
        } else {
          const c = this.placeCell('player', ptr.worldX, ptr.worldY);
          drawPlacementGhost(gg, neutral, c.x, c.y, CELL, s.form, c.ok, t);
        }
      }
      const w = 300;
      const top = this.api.stripTop();
      const cx = this.api.width / 2;
      const blocked = s.mode === 'anarchy' ? 1 : now < s.noGainUntil ? (s.noGainUntil - now) / ANARCHY_LOCKOUT_MS : 0;
      drawAuthorityBar(hg, cx, top, w, s.authority / AUTH_MAX, s.authority < LOW_AUTH, blocked, s.authFlash, s.form, t);
      const otherForm: AlkForm = s.form === 'basic' ? 'acid' : 'basic';
      const f = this.api.player;
      drawReservePool(hg, cx + w / 2 + 14, top, 70, s.poolInit ? s.pool[otherForm] / Math.max(1, f.maxHp) : 1, otherForm, s.dead[otherForm],
        s.mode ? 0 : Phaser.Math.Clamp(1 - (s.swapReadyAt - now) / SWAP_MS, 0, 1), t);
      if (this.authText) {
        this.authText.setPosition(cx, top + 5).setVisible(true);
        this.authText.setText(`${Math.floor(s.authority)} / ${AUTH_MAX}`);
      }
    } else if (this.authText) {
      this.authText.setVisible(false);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!f || !f.active || f.hp <= 0) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(s.lift && !s.lift.leaveAt ? 'ride' : null, ang);
      if (av instanceof AlkalineAvatar) {
        av.form = s.form;
        av.mode = s.mode;
        av.hammering = !s.mode && this.buildings.some((b) => b.owner === owner && !b.diedAt && b.hammer > 0);
        av.buff = Math.min(1, Math.max(s.fear, s.anarchy) / 6);
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAlk('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    if (!this.alive(p)) return;
    const dt = Math.min(0.05, this.api.scene.game.loop.delta / 1000);
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const press = (slot: Slot): void => {
      if (this.canCast('player', slot, mouseX, mouseY)) p.castAbility(SLOT_ID[slot], ctx());
      else if (!s.mode && (slot === 'e' || slot === 'r' || slot === 'f') && s.authority < COST[slot]) s.authFlash = 1;
    };

    if (just(this.api.spaceKey)) this.swapForm('player');

    const right = pointer.rightButtonDown();
    if (right && !s.wasRight && !s.mode) this.orderTroops('player', mouseX, mouseY);
    s.wasRight = right;

    const down = pointer.leftButtonDown();
    if (down && !s.wasDown) s.pressOn = s.mode ? 0 : this.buildingAt(mouseX, mouseY, 'player')?.id ?? 0;
    if (!down) { s.pressOn = 0; s.hammerId = 0; s.hammerDone = false; }
    s.wasDown = down;
    if (down) {
      const held = s.pressOn ? this.buildings.find((b) => b.owner === 'player' && b.id === s.pressOn && !b.diedAt) : undefined;
      if (held) {
        const on = Math.abs(mouseX - held.x) <= CELL / 2 && Math.abs(mouseY - held.y) <= CELL / 2;
        if (on) this.hammerTick('player', held, dt);
        else if (held.kind === 'fort') {
          // A fortification is dragged from cell to cell.
          const c = this.cellOf(mouseX, mouseY);
          if (!this.buildingAtCell(c.cx, c.cy)) {
            const q = this.centre(c.cx, c.cy);
            held.cx = c.cx; held.cy = c.cy; held.x = q.x; held.y = q.y;
            s.hammerId = 0;
          }
        }
      } else if (!s.pressOn) press('click');
    }
    if (just(eKey)) press('e');
    if (just(rKey)) press('r');
    if (just(fKey)) press('f');
    if (just(qKey)) press('q');
  }

  /** Space swaps forms: the dodge never sees it while Alkaline is the live element. */
  claimsSpace(): boolean { return this.isAlk('player'); }

  getPlayerSpeedMult(): number { return this.api.player.alkalineSlowMult; }
  getNpcSpeedMult(): number { return this.api.npc.alkalineSlowMult; }

  /** On the helicopter's rope: the player is carried. */
  isPlayerControlLost(): boolean { const L = this.sides.player.lift; return !!L && !L.leaveAt; }
  playerVelocity(): { vx: number; vy: number } | null { return this.isPlayerControlLost() ? { vx: 0, vy: 0 } : null; }
  locksNpc(): boolean { const L = this.sides.npc.lift; return !!L && !L.leaveAt && this.simulates('npc'); }

  getBarRatio(abilityId: string, time: number): number | null {
    const slot = ID_SLOT[abilityId];
    if (!slot || !this.isAlk('player')) return null;
    const s = this.sides.player;
    if (slot === 'q') {
      if (s.mode) return Math.max(0, s.modeUntil - time) / this.modeMs('player', s.mode);
      if (s.form === 'basic') return Math.min(1, s.authority / this.dictatorCost('player'));
      return Phaser.Math.Clamp(1 - (s.anarchyReadyAt - time) / ANARCHY_CD_MS, 0, 1);
    }
    const c = s.cd.get(this.cdKey('player', slot));
    const cool = c ? Phaser.Math.Clamp((time - c.at) / c.ms, 0, 1) : 1;
    if (!s.mode && slot !== 'click') return Math.min(cool, s.authority / COST[slot as 'e' | 'r' | 'f']);
    return cool;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Factory → everything: nothing can be built without authority, so the bot opens in Basic and
  //     puts factories down first (`npcWants`).
  //   Spear → troops: troops only shoot the marked. With an army standing, the bot swaps to Acid
  //     and keeps the target skull-marked (`npcMarkWorth`).
  //   Troops → mark: an army out of rifle range is useless; the bot sends it to stand off the
  //     target before it marks (`orderTroops`).
  //   Cube → buildings: a cube that banks off a building hits 35% harder a bounce; the bot takes
  //     the bank shot when one lines up (`npcBankShot`).
  //   Handball focus: the arena's walls count as buildings for that (`npcWallShot`).
  //   Hammer → form: each upgrade needs the right form and the authority; the bot swaps to the
  //     form its best affordable upgrade wants (`npcUpgradePick`).
  //   Two health bars: a form low on health is swapped out while the other is healthier.
  //   Radar → Sniper: the sniper needs a mark; in Anarchy the bot radars first, then snipes.
  //   Flag → troops: the flag is only bashed with un-flagged troops standing in its reach.
  //   Torch → buildings: only when the target is standing among the bot's buildings or one is
  //     about to fall anyway (`npcTorchWorth`).
  //   Interceptor → incoming: only with shots actually on their way (`npcIncoming`).

  private count(owner: Owner, ...kinds: AlkBuildingKind[]): number {
    return this.buildings.filter((b) => !b.diedAt && b.owner === owner && kinds.includes(b.kind)).length;
  }

  /** A cube aim that banks off a building into the target, or null. Side-effect free. */
  npcBankShot(owner: Owner, target: Fighter): { x: number; y: number } | null {
    const f = this.fighter(owner);
    for (const b of this.buildings) {
      if (b.diedAt) continue;
      const ang = Math.atan2(b.y - f.y, b.x - f.x);
      for (const off of [-0.12, 0, 0.12]) {
        const hit = this.cubeBounce(f.x, f.y, ang + off, 500);
        if (!hit) continue;
        const dx = Math.cos(hit.ang);
        const dy = Math.sin(hit.ang);
        const along = (target.x - hit.x) * dx + (target.y - hit.y) * dy;
        if (along < 20 || along > 420) continue;
        const across = Math.abs((target.x - hit.x) * dy - (target.y - hit.y) * dx);
        if (across <= this.bodyR(target)) return { x: f.x + Math.cos(ang + off) * 100, y: f.y + Math.sin(ang + off) * 100 };
      }
    }
    return null;
  }

  /** Handball: the aim that comes off the nearer long wall into the target. */
  private npcWallShot(target: Fighter): { x: number; y: number } | null {
    if (!this.focus('npc', 'handball')) return null;
    const f = this.fighter('npc');
    const b = this.api.bounds;
    const top = b.top + 8, bot = b.bottom - 8;
    return { x: target.x, y: f.y + target.y - 2 * top < 2 * bot - f.y - target.y ? 2 * top - target.y : 2 * bot - target.y };
  }

  /** Troops that would open fire if the target were marked now. Side-effect free. */
  npcMarkWorth(owner: Owner, target: Fighter): number {
    if (this.side(owner).mode === 'dictator') return 0;
    return this.troops.filter((t) => !t.diedAt && t.owner === owner && Math.hypot(t.x - target.x, t.y - target.y) <= (t.elite ? ELITE : TROOP).range * 1.2).length;
  }

  /** The best upgrade the bot can pay for, and the form it needs. Side-effect free. */
  npcUpgradePick(owner: Owner): { b: Building; form: AlkForm } | null {
    const s = this.side(owner);
    let best: { b: Building; form: AlkForm } | null = null;
    let bestCost = Infinity;
    for (const b of this.buildings) {
      if (b.diedAt || b.owner !== owner || b.burning) continue;
      const up = BDEF[b.kind].up;
      if (!up) continue;
      for (const form of ['basic', 'acid'] as AlkForm[]) {
        const next = up[form];
        if (!next || s.dead[form]) continue;
        const cost = UPGRADE_COST[BDEF[next].tier];
        if (s.authority >= cost + 40 && cost < bestCost) { bestCost = cost; best = { b, form }; }
      }
    }
    return best;
  }

  /** Enemy shots heading for the owner right now. Side-effect free. */
  npcIncoming(owner: Owner): number {
    const f = this.fighter(owner);
    let n = 0;
    for (const obj of this.api.projectiles?.getChildren() ?? []) {
      const pr = obj as Projectile;
      if (!pr.active || pr.isHeal || pr.isFromPlayer === (owner === 'player')) continue;
      const body = pr.body as Phaser.Physics.Arcade.Body | null;
      const dx = f.x - pr.x;
      const dy = f.y - pr.y;
      if (body && Math.hypot(dx, dy) < INTERCEPT.range && body.velocity.x * dx + body.velocity.y * dy > 0) n++;
    }
    return n;
  }

  /** Whether a torch at the owner's feet is worth it. Side-effect free. */
  npcTorchWorth(owner: Owner, target: Fighter): boolean {
    const f = this.fighter(owner);
    for (const b of this.buildings) {
      if (b.diedAt || b.burning || Math.hypot(b.x - f.x, b.y - f.y) > TORCH_R) continue;
      if (b.owner !== owner) return true;
      if (b.hp < b.maxHp * 0.3) return true;
      if (Math.abs(target.x - b.x) <= CELL && Math.abs(target.y - b.y) <= CELL) return true;
    }
    return false;
  }

  /** What the bot's economy wants next: a slot, the form it needs, and where. Side-effect free. */
  private npcWants(owner: Owner, target: Fighter): { slot: 'e' | 'r' | 'f'; form: AlkForm; x: number; y: number } | null {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const a = s.authority;
    const near = (minRing: number): { x: number; y: number } | null => this.freeCellNear(f.x, f.y, minRing, 4);
    const factories = this.count(owner, 'factory', 'hospital');
    const bases = this.count(owner, 'barracks', 'battlebase', 'security');
    const turrets = this.count(owner, 'rocket', 'battery');
    const walls = this.count(owner, 'barricade', 'perimeter', 'standpoint', 'fort', 'tank');
    const fields = this.count(owner, 'forcefield', 'pylon', 'hangar');
    const mid = { x: f.x + (target.x - f.x) * 0.35, y: f.y + (target.y - f.y) * 0.35 };
    const at = (p: { x: number; y: number } | null, slot: 'e' | 'r' | 'f', form: AlkForm): { slot: 'e' | 'r' | 'f'; form: AlkForm; x: number; y: number } | null =>
      (p && !s.dead[form] ? { slot, form, x: p.x, y: p.y } : null);
    if (factories < 2 && a >= COST.e) return at(near(1), 'e', 'basic');
    if (bases < 1 && a >= COST.e + 35) return at(near(1), 'e', 'acid');
    if (walls < 1 && a >= COST.f + 20) return at(this.freeCellNear(mid.x, mid.y, 0, 2), 'f', s.form);
    if (factories < 3 && a >= COST.e + 20) return at(near(1), 'e', 'basic');
    if (turrets < 2 && a >= COST.r + 30) return at(this.freeCellNear(mid.x, mid.y, 0, 3), 'r', 'acid');
    if (bases < (this.focus(owner, 'army') ? 3 : 2) && a >= COST.e + 60) return at(near(2), 'e', 'acid');
    if (fields < 1 && a >= COST.r + 60) return at(near(1), 'r', 'basic');
    if (walls < 3 && a >= COST.f + 120) return at(this.freeCellNear(mid.x, mid.y, 0, 3), 'f', s.form);
    return null;
  }

  bot(b: KitBot): string | null {
    const owner: Owner = 'npc';
    const s = this.side(owner);
    const self = b.self;
    const tgt = b.target;
    const now = this.now;
    const cast = (slot: Slot, x = tgt.x, y = tgt.y): string | null =>
      (this.canCast(owner, slot, x, y) && b.cast(SLOT_ID[slot], x, y) ? SLOT_ID[slot] : null);
    if (s.lift) return null;

    if (s.mode === 'dictator') {
      if (!b.skipSpecials) {
        // Interceptor → incoming.
        if (this.npcIncoming(owner) >= 2) { const c = cast('f'); if (c) return c; }
        if (b.dist < 520) { const c = cast('e'); if (c) return c; }
        if (b.hpRatio < 0.6 || b.dist < 160) { const c = cast('r', self.x, self.y); if (c) return c; }
      }
      if (b.dist > BOMB.first - 30 && b.dist < BOMB.first + (this.bombs(owner) - 1) * BOMB.gap + 30) return cast('click');
      b.moveToward(tgt.x, tgt.y, BOMB.first + BOMB.gap);
      return null;
    }
    if (s.mode === 'anarchy') {
      const m = s.marks.get(tgt);
      const marked = !!m && now < m.until;
      const demon = marked && !!m && m.demon;
      if (!b.skipSpecials) {
        // Radar → Sniper.
        if (marked) { const c = cast('r'); if (c) return c; }
        // Flag → troops.
        if (this.troops.some((t) => !t.diedAt && t.owner === owner && !t.anarchy && Math.hypot(t.x - self.x, t.y - self.y) <= FLAG_R)) { const c = cast('e'); if (c) return c; }
        // Torch → buildings.
        if (this.npcTorchWorth(owner, tgt)) { const c = cast('f', self.x, self.y); if (c) return c; }
      }
      if (!demon) return cast('click');
      return null;
    }

    // The army stands off the target, in rifle range.
    if (now >= s.botOrderAt && this.troops.some((t) => !t.diedAt && t.owner === owner)) {
      s.botOrderAt = now + 2800;
      const a = Math.atan2(self.y - tgt.y, self.x - tgt.x);
      this.orderTroops(owner, tgt.x + Math.cos(a) * 150, tgt.y + Math.sin(a) * 150);
    }
    if (s.botHammerId) return this.botAttack(b, cast);

    if (!b.skipSpecials) {
      if (this.canCast(owner, 'q', tgt.x, tgt.y) && (s.form === 'basic' || (this.npcMarkWorth(owner, tgt) >= 2 && s.authority < 150))) {
        const c = cast('q');
        if (c) return c;
      }
      // Two health bars: get the weak form out of the fight.
      const next: AlkForm = s.form === 'basic' ? 'acid' : 'basic';
      if (b.hpRatio < 0.3 && !s.dead[next] && s.pool[next] > self.hp * 1.5 && this.swapForm(owner)) return null;

      if (now >= s.botThinkAt) {
        s.botThinkAt = now + 500 + this.api.npcSlack * 1200;
        const want = this.npcWants(owner, tgt);
        if (want) {
          if (want.form !== s.form) { this.swapForm(owner); return null; }
          const c = cast(want.slot, want.x, want.y);
          if (c) return c;
        } else {
          // Hammer → form.
          const up = this.npcUpgradePick(owner);
          if (up) {
            if (up.form !== s.form) { this.swapForm(owner); return null; }
            s.botHammerId = up.b.id;
            return null;
          }
          // Spear → troops: fight in Acid once there is an army to point.
          const wantForm: AlkForm = this.npcMarkWorth(owner, tgt) >= (this.focus(owner, 'handball') ? 3 : 1) ? 'acid' : 'basic';
          if (wantForm !== s.form && !s.dead[wantForm]) { this.swapForm(owner); return null; }
        }
      }
    }
    return this.botAttack(b, cast);
  }

  private botAttack(b: KitBot, cast: (slot: Slot, x?: number, y?: number) => string | null): string | null {
    const s = this.side('npc');
    const tgt = b.target;
    if (b.dist > 560) { b.moveToward(tgt.x, tgt.y, 420); return null; }
    if (s.form === 'basic') {
      // Cube → buildings.
      const bank = this.npcBankShot('npc', tgt) ?? (b.dist > 180 ? this.npcWallShot(tgt) : null);
      if (bank) return cast('click', bank.x, bank.y);
    }
    return cast('click', b.aimX, b.aimY);
  }
}
