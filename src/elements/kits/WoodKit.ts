import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import type { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { extendBuffs } from '../../combat/StatusEffects';
import { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { GluttonyAvatar, ThornForm, WOOD, WoodColorFn, WoodFx } from './GluttonyVisuals';
import {
  BREW_KINDS, BREW_LOOK, BrewKind, WoodHealFx, ambrosiaCloud, brewCauldron, brewMenu, corpseWisp, escapeRoot,
  mendThorn, rootCircle, sprigAura, woodFairy,
} from './WoodVisuals';
import { ambrosiaBerries, dartThorn, elderTree, entrapped, loftBed, snipeThorn } from './WoodUpgradeVisuals';
import { MANDRAKE_AURA_R, MANDRAKE_POT, WoodGrove } from './WoodGrove';
import { WoodWall } from './WoodWall';
import { TroopBody } from '../../entities/TroopBody';
import type { Projectile } from '../../combat/Projectile';

type Body = Phaser.Physics.Arcade.Body;
type Pt = { x: number; y: number };

export const WOOD_ELEMENT_ID = 'gluttony';
const BOTH: Owner[] = ['player', 'npc'];

export const WOOD_ID = {
  mend: 'wood-mend',
  brew: 'wood-oakbrew',
  root: 'wood-escape-root',
  regrowth: 'wood-eternal-regrowth',
  sprite: 'wood-woodland-sprite',
} as const;
const WOOD_ABILITY_IDS = new Set<string>(Object.values(WOOD_ID));

// ── Sap HP ───────────────────────────────────────────────────────────────────
/** The ent walks in with this much. */
const START_SAP = 150;
/** Each source's own ceiling on the Sap HP it can be holding up on one body. */
const SAP_CAP = { mend: 50, brew: 100, root: 25, ambrosia: 50, roots: 50, sprite: 100, berry: 90, log: 50 } as const;
type SapSource = keyof typeof SAP_CAP | 'innate';

// ── Cycle of Life ────────────────────────────────────────────────────────────
const ROOTS_R = 115;
const ROOTS_HPS = 8;
const ROOTS_TICK_MS = 500;
const ROOTS_ARMOR = 0.8;
const ROOTS_HASTE = 1.2;
const ROOTS_ATTACK = 0.8;

// ── Click: Mend ──────────────────────────────────────────────────────────────
const MEND_SPEED = 640;
const MEND_RANGE = 540;
const MEND_HEAL = 12;
/** Up to this much more on an ally at no health (scales with what they are missing). */
const MEND_LOW_BONUS = 0.9;
/** On an ally already regenerating from Wood. */
const MEND_REGEN_BONUS = 1.35;
const MEND_REGEN_HPS = 4;
const MEND_REGEN_MS = 3000;
const THORN_HIT_PAD = 8;
// The sprite's bramble thorn.
const BRAMBLE_DAMAGE = 9;
const BRAMBLE_SPEED = 720;
const BRAMBLE_RANGE = 480;

// Click+ Adaptation: right-click changes which of these Mend throws. `cap` is the Sap HP that thorn can build to
// (all of it one Mend pool), `dmg` what each deals under the Briar focus.
const THORN_FORMS: Record<ThornForm, { name: string; cd: number; heal: number; cap: number; dmg: number; speed: number; range: number; n: number; desc: string }> = {
  snipe: { name: 'Snipe', cd: 1500, heal: 38, cap: 80, dmg: 20, speed: 1150, range: 900, n: 1,
    desc: 'One long thorn that crosses the arena and heals a lot. Builds up to 80 Sap HP. Right-click to adapt.' },
  barrage: { name: 'Barrage', cd: 850, heal: 7, cap: 50, dmg: 5, speed: 720, range: 540, n: 3,
    desc: 'A quick burst of 3 healing thorns. Builds up to 50 Sap HP. Right-click to adapt.' },
  shotgun: { name: 'Shotgun', cd: 900, heal: 6, cap: 25, dmg: 4, speed: 760, range: 190, n: 7,
    desc: 'A fan of 7 healing thorns, close range. Heals the most, but only builds up to 25 Sap HP. Right-click to adapt.' },
};
const FORM_ORDER: ThornForm[] = ['barrage', 'shotgun', 'snipe'];
/** The cooldown the ability is declared with; a form's own is scaled off it. */
const MEND_CD = 550;
const BARRAGE_GAP_MS = 90;
const SHOTGUN_SPREAD = 0.42;

// ── E: Oakbrew ───────────────────────────────────────────────────────────────
const COOK_MAX_MS = 3000;
const BREW_R = 170;
const BREW_MS = 8000;
/** Potency at no cook and at a full cook. */
const POT_MIN = 0.35;
const BREW_SAP = 100;
const BARK_ARMOR = 0.25;
const SWIFT_HASTE = 0.3;
const SWIFT_CDR = 0.3;
const FURY_DAMAGE = 0.3;
const FURY_ATTACK = 0.3;
/** Ult points a second on a full-strength Ambermead. */
const CHARGE_PPS = 14;
/** A spilt brew leaves this much of the cooldown to wait out. */
const SPILL_LEFT_MS = 4000;

// ── R: Escape Root ───────────────────────────────────────────────────────────
const ROOT_SPEED = 860;
/** How much root there is to spend: steering about costs length, waiting at the cursor does not. */
const ROOT_LEN = 760;
/** Radians a second. With the slowing below, a hard turn is made almost on the spot. */
const ROOT_TURN = 26;
/** Slowest it goes while it is still pointing the wrong way. */
const ROOT_TURN_SPEED = 0.3;
/** Closing on the cursor it eases in (speed = distance x this) and then stays with it. */
const ROOT_EASE = 16;
/** Inside this it goes straight at the cursor. */
const ROOT_CLOSE = 60;
/** Reaching nobody, it gives up after this long. */
const ROOT_GROW_MS = 1700;
/** The sprite's root is grown once it reaches the cursor, but never this short. */
const ROOT_RIDE_MIN = 60;
const ROOT_STEP = 14;
const ROOT_CATCH = 30;
const ROOT_HEAL = 15;
const ESCAPE_HASTE = 0.45;
const ESCAPE_MS = 3000;
/** The sprite's root stands this long once grown, waiting for R to ride it. */
const ROOT_STAND_MS = 3000;

// ── F: Eternal Regrowth ──────────────────────────────────────────────────────
const DUST_RANGE = 440;
const DUST_MS = 450;
const DUST_R = 120;
const DUST_SAP = 50;
const REVIVE_FRAC = 0.4;
/** The sprite's sprinkle: positive effects on its ally last this much longer. */
const BLESS_EXTEND_MS = 4000;

// ── Q: Woodland Sprite ───────────────────────────────────────────────────────
const SPRITE_MS = 10000;
const SPRITE_PICK_R = 560;
const SPRITE_REVIVE_SAP = 100;

// ── Upgrades and mastery ─────────────────────────────────────────────────────
/** E+ Mandrake: as good as full. */
const FULL_COOK = 0.98;
/** Briar: a thorn that hits a mandrake sets it swinging twice as fast for this long. */
const ROUSE_MS = 3000;
// R+ Root Loft.
const LOFT_R = 95;
const LOFT_MS = 6000;
const LOFT_ARMOR = 0.3;
// F+ Ambrosia Berry.
const BERRY_MAX = 3;
const BERRY_AT = 0.35;
const BERRY_HEAL = 60;
const BERRY_SAP = 45;
const BERRY_SAP_MS = 6000;
const BERRY_GAP_MS = 1500;
// Q+ Sanctuary: inside the log.
const REFUGE_HPS = 16;
const REFUGE_REACH = 40;
const REFUGE_STILL_MS = 350;
const REFUGE_TICK_MS = 250;
/** Moving faster than this is leaving. */
const REFUGE_LEAVE = 40;
const REFUGE_AGAIN_MS = 1000;
// A bot goes there by itself: when it is this hurt, from this close, for at most this long.
const REFUGE_BOT_HP = 0.55;
const REFUGE_BOT_SEEK = 420;
const REFUGE_BOT_STAY_MS = 6000;
const REFUGE_BOT_AGAIN_MS = 7000;
// Mastery.
export const ROOT_PROTECT_ID = 'wood-root-protect';
const RING_EVERY = 150;
const RING_MAX = 10;
const RING_HP = 10;

// ── Bot ──────────────────────────────────────────────────────────────────────
const NPC_SAFE_DIST = 240;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Brewmaster: quick cooks that a hit does not spill, and every pour is two cups. */
const BREWMASTER_COOK_MS = 1800;
const BREWMASTER_SECOND = 0.5;
const BREWMASTER_SAP = 100;
const BREWMASTER_MEND = 8;
/** Briar: the healing thorn goes through everyone, and only friends enjoy it. Mandrakes fight. */
const BRIAR_DAMAGE = 10;
const BRIAR_REGEN_MS = 1500;
/** Deep Roots: the root stops at the cursor and grows a circle there. */
const DEEP_CIRCLE_MS = 8000;
const DEEP_CIRCLES = 2;
const DEEP_BREW_MS = 5000;

// ── Gifts ────────────────────────────────────────────────────────────────────

export type WoodBuffKind = BrewKind | 'escape' | 'roots' | 'loft';

/**
 * Everything Wood can do to an ally, as one plain packet. Applied straight to a body this machine
 * owns; sent with `Net.sendTo` to a co-op teammate, whose machine applies it to its own player.
 */
export interface WoodGift {
  /** Health, then Sap HP once full — `m` of it, from source `src` (with that source's cap). */
  m?: number;
  src?: string;
  /** That source's cap, where it is not the usual one (an adapted thorn's). */
  cp?: number;
  /** Regeneration: `rg` a second for `rgMs`. */
  rg?: number;
  rgMs?: number;
  /** A buff: kind, potency 0..1, duration. */
  b?: WoodBuffKind;
  p?: number;
  ms?: number;
  /** The buff is a mandrake's aura: kept apart from the brew itself, so neither stretches the other. */
  au?: 1;
  /** Hang an ambrosia berry on them. */
  bn?: 1;
  /** Inside a Sanctuary log for this long (below 0: it has shattered, out they come). */
  hd?: number;
  /** Rings of Age: how much max health this match has given them, all told. */
  rb?: number;
  /** Strip every debuff. */
  pg?: 1;
  /** Make every positive effect last this many ms longer. */
  ext?: number;
  /** Move to here. */
  tx?: number;
  ty?: number;
  /** Wear the sprite's wings for this long (0 takes them off). */
  fy?: number;
}

interface Buff { kind: WoodBuffKind; pot: number; until: number; aura: boolean }
interface Regen { perSec: number; until: number; acc: number; cap?: number; by: Owner | null }

/** Someone Wood can help: a body here, and the co-op slot whose machine owns it (null = ours). */
interface Ally { f: Fighter; slot: number | null }

interface Thorn {
  owner: Owner;
  x: number;
  y: number;
  vx: number;
  vy: number;
  flown: number;
  range: number;
  harmful: boolean;
  /** Adaptation's form, or null for the plain thorn (and the sprite's). */
  form: ThornForm | null;
  dead: boolean;
  /** Briar focus: who it has already been through. */
  hits: Set<Fighter>;
}

interface Root {
  owner: Owner;
  pts: Pt[];
  ang: number;
  len: number;
  aimX: number;
  aimY: number;
  /** The sprite's root: grows the whole way, then waits to be ridden. */
  ride: boolean;
  born: number;
  grownAt: number;
  dieAt: number;
  diedAt: number;
  seed: number;
}

interface Dust { owner: Owner; sx: number; sy: number; tx: number; ty: number; start: number; seed: number }

/** `until` is Infinity for the roots a death leaves; Deep Roots' own wither. */
interface RootCircle { x: number; y: number; owner: Owner; seed: number; acc: number; until: number }

/** Root Loft's bed. */
interface Loft { owner: Owner; x: number; y: number; r: number; start: number; until: number; seed: number; acc: number }

/** Somebody inside a log: out of reach until they move. */
interface Refuge { since: number; until: number; x: number; y: number }

interface Sprite {
  ally: Ally;
  treeX: number;
  treeY: number;
  start: number;
  until: number;
}

interface Side {
  brewKind: BrewKind;
  cook: { start: number; kind: BrewKind; base: number } | null;
  sprite: Sprite | null;
  /** A remote sprite: where its tree stands (visual only). */
  netTree: Pt | null;
  aimX: number;
  aimY: number;
  wasAlive: boolean;
  /** Where it last stood: a 2V2's fallen lead is taken off the floor before its roots go down. */
  lastX: number;
  lastY: number;
  rooted: boolean;
  form: ThornForm;
  /** The rest of a barrage still to leave the hand. */
  volley: { left: number; nextAt: number; ang: number } | null;
  /** Health and Sap HP given this match, and the growth rings it has made. */
  healed: number;
  rings: number;
}

const makeSide = (): Side => ({
  brewKind: 'bark', cook: null, sprite: null, netTree: null, aimX: 0, aimY: 0, wasAlive: false, lastX: 0, lastY: 0, rooted: false,
  form: 'barrage', volley: null, healed: 0, rings: 0,
});

/** What WoodKit needs beyond the shared adapter. */
export interface WoodArenaApi extends KitArenaApi {
  /** Online co-op: teammates standing in our room, with the slot whose machine owns each body. */
  coopTeammates(): { slot: number; fighter: Fighter }[];
  /** Online co-op: teammates lying downed in our room. */
  coopDowned(): { slot: number; fighter: Fighter }[];
  sendGift(slot: number, g: WoodGift): void;
  reviveCoop(slot: number): void;
  /** Bots on our side (a 2V2 second, an Invasion party in our room, the Void's), standing and downed. */
  companions(): Fighter[];
  /** 2V2: the lead foe's second. */
  npcCompanions(): Fighter[];
  reviveCompanion(f: Fighter, frac: number): void;
  purgeDebuffs(f: Fighter): number;
  /** Tag team: where earlier Woods of this bout fell. */
  carriedRoots(): Pt[];
  stripTop(): number;
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
}

/**
 * Wood (element id `gluttony`) — the birch ent as a healer.
 *
 * - **Sap HP** — `Fighter.sapHp`, spent before health at 75% (it takes 25% less damage). Every
 *   source has its own cap on what it can be holding up on a body (`SAP_CAP`); the kit keeps a
 *   bucket per source per body and squares them with `sapHp` whenever it reads them. Sap only
 *   forms once a body is at full health: every heal fills health first.
 * - **Cycle of Life** — the ent's death leaves a circle of roots for the rest of the match (and
 *   the rest of a tag-team bout): it heals, then gives up to 50 Sap HP, and while you stand in it
 *   you take 20% less damage and move and attack 20% faster.
 * - **Mend** (Click), **Oakbrew** (E, four brews from the menu at the top), **Escape Root** (R),
 *   **Eternal Regrowth** (F) and **Woodland Sprite** (Q, the fairy that rides an ally).
 *
 * Upgrades: **Adaptation** (right-click: three thorns), **Mandrake** (a full brew raises root-children that carry its
 * buff, `WoodGrove`), **Root Loft** (armour where the ent stood), **Ambrosia Berry** (eaten when low) and
 * **Sanctuary** (the tree stays as a log that lashes, and hides an ally). Mastery: **Rings of Age** and, on C,
 * **Root Protect** (`WoodWall`).
 *
 * Buffs: this kit is the one writer of `woodIncomingMult` / `woodSpeedMult` / `woodCooldownMult` /
 * `woodClickCooldownMult` / `woodDamageMult` on every body it has touched. Thornwine's damage is
 * also folded into the *victims'* incoming factor (Festivity's arrangement), so it needs no
 * outgoing hook for the duellists; bots read `woodDamageMult` themselves.
 *
 * Online: only the owner's sim decides anything. A co-op teammate's share arrives as a
 * `WoodGift` (`receiveGift`); what the other machine draws travels as `wdx-*` relays.
 */
export class WoodKit implements KitModule {
  readonly id = WOOD_ELEMENT_ID;
  private api: WoodArenaApi;
  private readonly pcol: WoodColorFn;
  private readonly ncol: WoodColorFn;
  private readonly pfx: WoodFx;
  private readonly nfx: WoodFx;
  private readonly phx: WoodHealFx;
  private readonly nhx: WoodHealFx;
  private playerAvatar: GluttonyAvatar | null = null;
  private npcAvatar: GluttonyAvatar | null = null;

  private overGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private midGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private menuGfx: Phaser.GameObjects.Graphics | null = null;
  private menuLabel: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private thorns: Thorn[] = [];
  private roots: Root[] = [];
  private dusts: Dust[] = [];
  private circles: RootCircle[] = [];
  private circlesLoaded = false;
  private buckets = new Map<Fighter, Map<string, number>>();
  private buffs = new Map<Fighter, Buff[]>();
  private regens = new Map<Fighter, Regen>();
  /** Bodies wearing the sprite's wings (scene time they come off). */
  private wings = new Map<Fighter, number>();
  /** Bodies whose wood fields are not 1 — reset when they stop being touched. */
  private written = new Set<Fighter>();
  private menuSlots: { x: number; y: number; r: number }[] = [];
  private menuHover = -1;
  private menuLatched = false;
  private trayIds = new Set<string>();
  private barMode = '';
  private vizT = 0;

  private readonly grove: WoodGrove;
  private readonly wall: WoodWall;
  private loftFields: Loft[] = [];
  private berries = new Map<Fighter, { n: number; nextAt: number }>();
  private drips: { f: Fighter; perSec: number; until: number }[] = [];
  private refuges = new Map<Fighter, Refuge>();
  private refugeAgain = new Map<Fighter, number>();
  private still = new Map<Fighter, { x: number; y: number; since: number }>();
  private refugeTickAt = 0;
  /** Who is in each side's log. */
  private sheltered: Record<Owner, Ally | null> = { player: null, npc: null };
  private entraps = new Map<Fighter, number>();
  /** Max health Rings of Age has given each body, and what each co-op slot has been told. */
  private ringGiven = new Map<Fighter, number>();
  private ringSent = new Map<number, { f: Fighter; hp: number }>();
  /** Bodies the root wall is standing in front of. */
  private covered = new Set<Fighter>();
  private rmbLatched = false;
  private npcWallUntil = 0;
  private npcWallAng = 0;
  private npcRideAt = 0;

  constructor(api: WoodArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new WoodFx(api.scene, this.pcol);
    this.nfx = new WoodFx(api.scene, this.ncol);
    this.phx = new WoodHealFx(api.scene, this.pcol);
    this.nhx = new WoodHealFx(api.scene, this.ncol);
    const kit = this;
    const shared = {
      get scene() { return api.scene; },
      get now() { return kit.now; },
      get projectiles() { return api.projectiles; },
      get online() { return api.isOnline; },
      get duelOnline() { return api.isOnline && !api.isInvasion; },
      broadcast: (id: string) => api.broadcast(id),
      mirrorAng: (a: number) => (api.isInvasion ? a : Math.PI - a),
      fx: (o: Owner) => kit.fx(o),
      col: (o: Owner) => kit.col(o),
      sfx: (name: string, x: number, rate: number, volume: number) => { Sfx.playAt(name, x, { rate, volume }); },
    };
    const own = <E extends object>(extra: E): typeof shared & E => Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(shared), ...Object.getOwnPropertyDescriptors(extra) }) as typeof shared & E;
    this.grove = new WoodGrove(own({
      get player() { return api.player; },
      simulates: (o: Owner) => kit.simulates(o),
      hittable: (o: Owner) => o === 'player' || !api.isInvasion,
      enemiesOf: (o: Owner) => kit.enemiesOf(o),
      wardsOf: (o: Owner) => { const a = kit.alliesOf(o).map((x) => x.f).filter((f) => f.hp > 0 && !f.downed); return a.length ? a : [kit.fighter(o)].filter((f) => kit.alive(f)); },
      fights: (o: Owner) => kit.focus(o, 'briar'),
      furious: (o: Owner) => kit.potOf(kit.fighter(o), 'fury') > 0,
      spreadAura: (m) => kit.spreadAura(m),
      strike: (o: Owner, t: Fighter, amount: number, x: number, y: number) => t.takeDamage(Math.max(1, Math.round(amount)), { source: kit.fighter(o), sourceX: x, sourceY: y }),
      entrap: (o: Owner, t: Fighter, ms: number) => {
        kit.entrap(t, ms);
        kit.relay(o, `wdx-ls:${Math.round(kit.netX(t.x))}:${Math.round(t.y)}:${ms}`);
      },
      addEnemyBody: (f: Fighter) => api.addEnemyBody(f),
      removeEnemyBody: (f: Fighter) => api.removeEnemyBody(f),
      mirrorX: (x: number) => kit.netX(x),
      clampX: (x: number) => Phaser.Math.Clamp(x, api.bounds.x + 14, api.bounds.right - 14),
      clampY: (y: number) => Phaser.Math.Clamp(y, api.bounds.y + 14, api.bounds.bottom - 14),
      brewCol: (o: Owner) => kit.brewCol(o),
    } satisfies Partial<import('./WoodGrove').GroveHost> as Omit<import('./WoodGrove').GroveHost, keyof typeof shared>));
    this.wall = new WoodWall(own({
      get bounds() { return api.bounds; },
      get allied() { return api.isInvasion; },
      fighter: (o: Owner) => kit.fighter(o),
      foesOf: (o: Owner) => (api.isInvasion ? api.enemies.filter((f) => kit.alive(f)) : kit.enemiesOf(o)),
    }));
  }

  // ── Small helpers ──────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): WoodFx { return owner === 'player' ? this.pfx : this.nfx; }
  private hx(owner: Owner): WoodHealFx { return owner === 'player' ? this.phx : this.nhx; }
  private col(owner: Owner): WoodColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): GluttonyAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0 && !f.downed; }
  private dist(ax: number, ay: number, bx: number, by: number): number { return Math.hypot(ax - bx, ay - by); }

  private isWood(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === WOOD_ELEMENT_ID : this.api.npcElementId === WOOD_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'brewmaster' | 'briar' | 'deep-roots'): boolean {
    return this.api.hasFocus(owner, `gluttony-${name}`);
  }
  /** The four brews are told apart by colour, so a focus's one hue must not reach them. */
  private brewCol(owner: Owner): WoodColorFn {
    return this.focus(owner, 'brewmaster') || this.focus(owner, 'briar') || this.focus(owner, 'deep-roots') ? (c) => c : this.col(owner);
  }
  private up(owner: Owner, slot: 'click' | 'e' | 'r' | 'f' | 'q'): boolean { return this.isWood(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isWood(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasWall(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === ROOT_PROTECT_ID;
  }
  private stat(owner: Owner, key: string, n = 1): void { if (owner === 'player' && this.isWood('player')) this.api.addMasteryStat(key, n); }
  private formOf(owner: Owner): ThornForm | null { return this.up(owner, 'click') ? this.side(owner).form : null; }

  private cookMs(owner: Owner): number { return this.focus(owner, 'brewmaster') ? BREWMASTER_COOK_MS : COOK_MAX_MS; }
  private brewMs(owner: Owner): number { return this.focus(owner, 'deep-roots') ? DEEP_BREW_MS : BREW_MS; }
  private startSap(owner: Owner): number { return this.focus(owner, 'brewmaster') ? BREWMASTER_SAP : START_SAP; }

  /** Whether this sim decides what this side's kit does (an online body is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** PvP mirrors the arena; co-op shares one. */
  private netX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  spriteOn(owner: Owner): boolean { return this.side(owner).sprite !== null; }

  /** The sprite is out — here or, for a remote ent, on its own machine (what to draw). */
  private spriting(owner: Owner): boolean { return this.spriteOn(owner) || !!this.side(owner).netTree; }

  /**
   * Who `owner` can help: for the player, a co-op teammate (their body lives on their machine) and
   * any bots on our side; for the npc, its second in a 2V2. Where there is nobody, the api says so.
   */
  private alliesOf(owner: Owner): Ally[] {
    if (owner === 'npc') return this.api.npcCompanions().filter((f) => this.alive(f)).map((f) => ({ f, slot: null }));
    const out: Ally[] = [];
    for (const t of this.api.coopTeammates()) if (t.fighter.active) out.push({ f: t.fighter, slot: t.slot });
    for (const c of this.api.companions()) if (this.alive(c)) out.push({ f: c, slot: null });
    return out;
  }

  /** Fallen allies in reach of a revive. */
  private corpsesOf(owner: Owner): Ally[] {
    if (owner !== 'player') return [];
    const out: Ally[] = [];
    for (const t of this.api.coopDowned()) out.push({ f: t.fighter, slot: t.slot });
    for (const c of this.api.companions()) if (c.active && (c.downed || c.hp <= 0)) out.push({ f: c, slot: null });
    return out;
  }

  /** The ent plus its allies: who a brew and the roots reach. */
  private friendsOf(owner: Owner): Ally[] {
    const self = this.fighter(owner);
    const out = this.alliesOf(owner);
    if (this.alive(self)) out.unshift({ f: self, slot: null });
    return out;
  }

  /** That side's mandrakes, as things its healing reaches. */
  private rootlingsOf(owner: Owner): Ally[] { return this.grove.of(owner).map((m) => ({ f: m.body, slot: null })); }

  private enemiesOf(owner: Owner): Fighter[] {
    if (owner === 'npc') return this.api.isInvasion ? [] : [this.api.player, ...this.api.companions()].filter((f) => this.alive(f));
    return this.api.enemies.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  // ── Sap HP ─────────────────────────────────────────────────────────────

  /** This body's per-source sap, squared with whatever `sapHp` has lost since (spent evenly). */
  private bucketsOf(f: Fighter): Map<string, number> {
    let b = this.buckets.get(f);
    if (!b) { b = new Map(); this.buckets.set(f, b); }
    let sum = 0;
    for (const v of b.values()) sum += v;
    const have = Math.max(0, f.sapHp);
    if (sum > have + 0.01) {
      const k = sum > 0 ? have / sum : 0;
      for (const [key, v] of b) b.set(key, v * k);
    } else if (have > sum + 0.01) {
      // Sap from somewhere else (an old save of the layer, a gift's rounding): an uncapped share.
      b.set('other', (b.get('other') ?? 0) + (have - sum));
    }
    return b;
  }

  /**
   * Heal `f` by `amount`: health first, and once they are at full health what is left becomes Sap
   * HP, as far as `src`'s own cap allows on this body. Returns what was actually given.
   */
  private mendBody(f: Fighter, amount: number, src: string, capped?: number): number {
    if (!(amount > 0) || !f.active || f.hp <= 0 || f.netGhost) return 0;
    const before = f.hp;
    f.heal(amount);
    const healed = Math.max(0, f.hp - before);
    const left = amount - healed;
    // A mandrake has its 25 health and no more.
    if (left <= 0.01 || f.hp < f.maxHp - 0.5 || f instanceof TroopBody) return healed;
    return healed + this.addSap(f, left, src, capped);
  }

  /** Sap HP straight on, as far as `src`'s cap allows on this body. */
  private addSap(f: Fighter, amount: number, src: string, capped?: number): number {
    const cap = capped ?? (SAP_CAP as Record<string, number>)[src] ?? 0;
    const b = this.bucketsOf(f);
    const hold = b.get(src) ?? 0;
    const add = Math.max(0, Math.min(amount, cap - hold));
    if (add > 0) {
      b.set(src, hold + add);
      f.sapHp += add;
    }
    return add;
  }

  // ── Giving ─────────────────────────────────────────────────────────────

  /** Hand `g` to an ally: on a body we own it lands now; a teammate's machine is sent it. */
  private give(owner: Owner, a: Ally, g: WoodGift): void {
    if (!this.simulates(owner)) return;
    const caster = this.fighter(owner);
    if (a.slot !== null) {
      this.api.sendGift(a.slot, g);
      if (g.m) {
        caster.addUltCharge(g.m * 0.5);
        // Their machine knows what really landed; ours goes by the health it can see missing.
        this.credit(owner, Math.min(g.m, Math.max(g.m * 0.25, a.f.maxHp - a.f.hp)));
      }
      if (g.bn) this.hangBerry(a.f);
      return;
    }
    const given = this.applyGift(a.f, g, owner);
    if (given > 0 && a.f !== caster && !(a.f instanceof TroopBody)) caster.addUltCharge(given);
    this.credit(owner, given);
  }

  /** Rings of Age: everything given counts toward the next ring. */
  private credit(owner: Owner, given: number): void {
    if (!(given > 0) || !this.isWood(owner)) return;
    const s = this.side(owner);
    s.healed += given;
    this.stat(owner, 'woodHealed', given);
    if (!this.mastered(owner)) return;
    const rings = Math.min(RING_MAX, Math.floor(s.healed / RING_EVERY));
    if (rings <= s.rings) return;
    s.rings = rings;
    const f = this.fighter(owner);
    this.fx(owner).ring(f.x, f.y, 8, 54, 700, WOOD.sapGlow, 4, 8);
    this.fx(owner).leaves(f.x, f.y, 8, 40, 900, 9, true);
    this.sfx(owner, 'heal', f.x, 0.7, 0.6);
    this.relay(owner, `wdx-rn:${rings}`);
  }

  private hangBerry(f: Fighter): void {
    if (f instanceof TroopBody) return;
    const b = this.berries.get(f) ?? { n: 0, nextAt: 0 };
    b.n = Math.min(BERRY_MAX, b.n + 1);
    this.berries.set(f, b);
  }

  /** Apply a gift to a body this machine owns. Returns the health and sap it gave. */
  private applyGift(f: Fighter, g: WoodGift, by: Owner | null = null): number {
    if (!f.active || f.netGhost) return 0;
    if (g.tx !== undefined && g.ty !== undefined) this.teleport(f, g.tx, g.ty);
    if (g.pg) this.api.purgeDebuffs(f);
    let given = 0;
    if (g.m) given += this.mendBody(f, g.m, g.src ?? 'other', g.cp);
    if (g.rg && g.rgMs) this.regens.set(f, { perSec: g.rg, until: this.now + g.rgMs, acc: this.regens.get(f)?.acc ?? 0, cap: g.cp, by });
    if (g.b && g.ms) this.addBuff(f, g.b, g.p ?? 1, g.ms, !!g.au);
    if (g.bn) this.hangBerry(f);
    if (g.hd) this.shelter(f, g.hd);
    if (g.rb !== undefined) this.ageBody(f, g.rb);
    if (g.ext) this.extendGoodThings(f, g.ext);
    if (g.fy !== undefined) {
      if (g.fy > 0) this.wings.set(f, this.now + g.fy);
      else this.wings.delete(f);
    }
    return given;
  }

  /** A Wood teammate's gift reached our machine. */
  receiveGift(g: WoodGift): void {
    const p = this.api.player;
    if (!p || !p.active) return;
    this.applyGift(p, g);
    if (g.m && !g.hd) this.phx.mendHit(p.x, p.y);
  }

  /** Perfect Void: a Wood player elsewhere gave this to a bot that lives here. */
  giveTo(f: Fighter, g: WoodGift): void { this.applyGift(f, g); if (g.m && !g.hd) this.phx.mendHit(f.x, f.y); }

  private teleport(f: Fighter, x: number, y: number): void {
    const b = this.api.bounds;
    const nx = Phaser.Math.Clamp(x, b.x + 20, b.right - 20);
    const ny = Phaser.Math.Clamp(y, b.y + 20, b.bottom - 20);
    const body = f.body as Body | null;
    if (body) body.reset(nx, ny);
    else f.setPosition(nx, ny);
  }

  private addBuff(f: Fighter, kind: WoodBuffKind, pot: number, ms: number, aura = false): void {
    let list = this.buffs.get(f);
    if (!list) { list = []; this.buffs.set(f, list); }
    const until = this.now + ms;
    const have = list.find((b) => b.kind === kind && b.aura === aura);
    if (have) {
      // The stronger cup wins; a fresh one at least resets the clock.
      if (pot >= have.pot) { have.pot = pot; have.until = Math.max(have.until, until); }
      else have.until = Math.max(have.until, until);
    } else list.push({ kind, pot, until, aura });
  }

  private extendGoodThings(f: Fighter, ms: number): void {
    for (const b of this.buffs.get(f) ?? []) if (!b.aura && b.kind !== 'loft') b.until += ms;
    const r = this.regens.get(f);
    if (r) r.until += ms;
    extendBuffs(f, ms, Date.now(), this.now);
  }

  private potOf(f: Fighter, kind: WoodBuffKind): number {
    let best = 0;
    for (const b of this.buffs.get(f) ?? []) if (b.kind === kind && this.now < b.until) best = Math.max(best, b.pot);
    return best;
  }

  // ── Casts ──────────────────────────────────────────────────────────────

  /** Click: a healing thorn — or, with the sprite out, a bramble thorn at an enemy. */
  doMend(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) && !this.spriting(owner)) return;
    const harmful = this.spriting(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const form = harmful ? null : this.formOf(owner);
    if (form) {
      const F = THORN_FORMS[form];
      if (this.simulates(owner)) f.scaleStampedCooldown(WOOD_ID.mend, F.cd / MEND_CD);
      if (form === 'shotgun') for (let i = 0; i < F.n; i++) this.loose(owner, ang + (i / (F.n - 1) - 0.5) * 2 * SHOTGUN_SPREAD, form);
      else this.loose(owner, ang, form);
      if (form === 'barrage') this.side(owner).volley = { left: F.n - 1, nextAt: this.now + BARRAGE_GAP_MS, ang };
      this.avatar(owner)?.play(form === 'shotgun' ? 'sweep' : 'punch', ang);
      this.sfx(owner, form === 'snipe' ? 'whoosh' : 'vine-grow', f.x, form === 'snipe' ? 1.9 : form === 'shotgun' ? 1.3 : 1.8, 0.4);
      return;
    }
    this.loose(owner, ang, null, harmful);
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, harmful ? 'whoosh' : 'vine-grow', f.x, harmful ? 1.6 : 1.8, 0.35);
  }

  /** One thorn off the hand. */
  private loose(owner: Owner, ang: number, form: ThornForm | null, harmful = false): void {
    const f = this.fighter(owner), F = form ? THORN_FORMS[form] : null;
    const speed = harmful ? BRAMBLE_SPEED : F?.speed ?? MEND_SPEED;
    this.thorns.push({
      owner, x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, flown: 0,
      range: harmful ? BRAMBLE_RANGE : F?.range ?? MEND_RANGE, harmful, form, dead: false, hits: new Set(),
    });
  }

  /** The second and third thorns of a barrage, following the cursor. */
  private updateVolleys(): void {
    for (const owner of BOTH) {
      const s = this.side(owner), v = s.volley, f = this.fighter(owner);
      if (!v || this.now < v.nextAt) continue;
      if (!this.alive(f) || this.spriting(owner)) { s.volley = null; continue; }
      const ang = owner === 'player' ? Math.atan2(s.aimY - f.y, s.aimX - f.x) : v.ang;
      this.loose(owner, ang + (Math.random() - 0.5) * 0.1, 'barrage');
      this.avatar(owner)?.play('punch', ang);
      v.nextAt = this.now + BARRAGE_GAP_MS;
      if (--v.left <= 0) s.volley = null;
    }
  }

  /** Right-click (or the bot): the next thorn. */
  private adapt(owner: Owner, form: ThornForm): void {
    const s = this.side(owner);
    if (s.form === form) return;
    s.form = form;
    s.volley = null;
    const f = this.fighter(owner);
    this.fx(owner).leaves(f.x, f.y - 6, 5, 22, 420);
    this.sfx(owner, 'vine-grow', f.x, 2.1, 0.35);
    this.relay(owner, `wdx-fm:${FORM_ORDER.indexOf(form)}`);
  }

  /** E released (or the bot serving): the brew goes round everyone near. */
  doOakbrew(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const at = this.brewCentre(owner);
    const cook = s.cook ? Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1) : 0.2;
    const kind = s.cook?.kind ?? s.brewKind;
    s.cook = null;
    this.avatar(owner)?.setCooking(null);
    this.avatar(owner)?.drink();
    const pot = POT_MIN + (1 - POT_MIN) * cook;
    const cups: [BrewKind, number][] = [[kind, pot]];
    // Brewmaster focus: the next brew on the menu comes with it.
    if (this.focus(owner, 'brewmaster')) {
      cups.push([BREW_KINDS[(BREW_KINDS.indexOf(kind) + 1) % BREW_KINDS.length], pot * BREWMASTER_SECOND]);
    }
    cups.forEach(([k], i) => this.hx(owner).brewServe(k, at.x, at.y, BREW_R * (1 - i * 0.3)));
    this.sfx(owner, 'heal', f.x, 0.8 + cook * 0.4, 0.5);
    if (!this.simulates(owner)) return;
    if (cook >= FULL_COOK) {
      this.stat(owner, 'fullBrews');
      // Mandrake: one for every cup, up out of the ground beside the pot.
      if (this.up(owner, 'e')) cups.forEach(([k], i) => this.grove.sprout(owner, k, at.x + (i ? -34 : 34), at.y + 22));
    }
    for (const a of [...this.friendsOf(owner), ...this.rootlingsOf(owner)]) {
      if (this.dist(a.f.x, a.f.y, at.x, at.y) > BREW_R + this.bodyR(a.f)) continue;
      for (const [k, p] of cups) {
        const g: WoodGift = { b: k, p, ms: this.brewMs(owner) };
        if (k === 'bark') { g.m = BREW_SAP * p; g.src = 'brew'; }
        this.give(owner, a, g);
      }
    }
  }

  /** R: a root that grows toward the cursor. */
  doEscapeRoot(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    // One root per side at a time: a new one replaces a waiting sprite root.
    for (const r of this.roots) if (r.owner === owner && !r.diedAt) r.diedAt = this.now;
    this.roots.push({
      owner, pts: [{ x: f.x, y: f.y + 10 }], ang, len: 0, aimX: tx, aimY: ty, ride: this.spriting(owner),
      born: this.now, grownAt: 0, dieAt: 0, diedAt: 0, seed: Math.random() * 99,
    });
    this.avatar(owner)?.play('slam', ang);
    this.sfx(owner, 'vine-grow', f.x, 0.9, 0.6);
  }

  /** F: ambrosia — thrown at the cursor, or with the sprite out, sprinkled straight on its ally. */
  doRegrowth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (s.sprite) {
      const a = s.sprite.ally;
      this.hx(owner).ambrosiaBurst(a.f.x, a.f.y, 40);
      this.sfx(owner, 'heal', a.f.x, 1.3, 0.6);
      this.give(owner, a, { m: DUST_SAP, src: 'ambrosia', pg: 1, ext: BLESS_EXTEND_MS, ...(this.up(owner, 'f') ? { bn: 1 as const } : {}) });
      return;
    }
    if (!this.alive(f) || s.netTree) return;
    const d = this.dist(f.x, f.y, tx, ty);
    const k = d > DUST_RANGE ? DUST_RANGE / d : 1;
    this.dusts.push({
      owner, sx: f.x, sy: f.y - 10, tx: f.x + (tx - f.x) * k, ty: f.y + (ty - f.y) * k, start: this.now,
      seed: Math.random() * 99,
    });
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.4);
  }

  /** Q: the sprite rides the ally nearest the cursor — or, with it already out, comes home. */
  doSprite(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.sprite) { this.endSprite(owner); return; }
    const f = this.fighter(owner);
    if (!this.simulates(owner)) {
      // A remote ent: its machine decides who it rides; here the tree stands where it was.
      return;
    }
    const ally = this.pickSpriteAlly(owner, tx, ty);
    if (!ally) { f.resetCooldown(WOOD_ID.sprite); return; }
    s.sprite = { ally, treeX: f.x, treeY: f.y, start: this.now, until: this.now + SPRITE_MS };
    f.woodTreeForm = true;
    const body = f.body as Body | null;
    if (body) body.checkCollision.none = true;
    this.give(owner, ally, { fy: SPRITE_MS });
    this.hx(owner).spriteBurst(f.x, f.y - 20);
    this.sfx(owner, 'heal', f.x, 1.6, 0.7);
    this.relay(owner, `wdx-q1:${Math.round(this.netX(f.x))}:${Math.round(f.y)}`);
  }

  /** The ally nearest the cursor the sprite could reach, or null (and Q is refused). */
  pickSpriteAlly(owner: Owner, tx: number, ty: number): Ally | null {
    const f = this.fighter(owner);
    let best: Ally | null = null;
    let bestD = Infinity;
    for (const a of this.alliesOf(owner)) {
      if (this.dist(f.x, f.y, a.f.x, a.f.y) > SPRITE_PICK_R) continue;
      const d = this.dist(tx, ty, a.f.x, a.f.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  private endSprite(owner: Owner): void {
    const s = this.side(owner);
    const sp = s.sprite;
    if (!sp) return;
    s.sprite = null;
    const f = this.fighter(owner);
    f.woodTreeForm = false;
    f.setAlpha(1);
    const body = f.body as Body | null;
    if (body) body.checkCollision.none = false;
    this.hx(owner).spriteBurst(f.x, f.y);
    this.teleport(f, sp.treeX, sp.treeY);
    this.hx(owner).spriteBurst(sp.treeX, sp.treeY - 20);
    this.give(owner, sp.ally, { fy: 0 });
    for (const r of this.roots) if (r.owner === owner && r.ride && !r.diedAt) r.diedAt = this.now;
    this.relay(owner, 'wdx-q0');
    // Sanctuary: the ent steps out of the trunk and leaves it standing.
    if (this.up(owner, 'q')) this.grove.plantLog(owner, sp.treeX, sp.treeY - 6);
  }

  // ── Cooking (E is a hold) ──────────────────────────────────────────────

  startCook(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.cook || !this.alive(f) && !s.sprite) return false;
    if (f.getCooldownRatio(WOOD_ID.brew) < 1) return false;
    s.cook = { start: this.now, kind: s.brewKind, base: Math.max(0, f.hp) + f.sapHp };
    this.avatar(owner)?.setCooking(0);
    this.sfx(owner, 'vine-grow', f.x, 0.6, 0.35);
    this.relay(owner, `wdx-ck:${BREW_KINDS.indexOf(s.brewKind)}`);
    return true;
  }

  private spill(owner: Owner): void {
    const s = this.side(owner);
    if (!s.cook) return;
    const f = this.fighter(owner);
    const at = this.brewCentre(owner);
    this.hx(owner).brewSpill(at.x, at.y, s.cook.kind);
    s.cook = null;
    this.avatar(owner)?.setCooking(null);
    this.sfx(owner, 'hit', f.x, 0.7, 0.4);
    if (this.simulates(owner)) {
      f.startCooldown(WOOD_ID.brew);
      const def = f.element.abilities.find((a) => a.id === WOOD_ID.brew);
      if (def) f.reduceCooldown(WOOD_ID.brew, Math.max(0, def.cooldown - SPILL_LEFT_MS));
    }
    this.relay(owner, 'wdx-sp');
  }

  private updateCooking(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.cook) continue;
      const f = this.fighter(owner);
      const cook = Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1);
      s.cook.kind = s.brewKind;
      this.avatar(owner)?.setCooking(cook);
      if (!this.simulates(owner)) continue;
      if (!this.alive(f) && !s.sprite) { this.spill(owner); continue; }
      const total = Math.max(0, f.hp) + f.sapHp;
      // Getting hit ruins the brew — except the sprite's, which nothing can upset, and a Brewmaster's.
      if (!s.sprite && !this.focus(owner, 'brewmaster') && total < s.cook.base - 0.5) { this.spill(owner); continue; }
      s.cook.base = Math.max(s.cook.base, total);
      if (owner === 'player' && !this.api.eKey.isDown) this.serve(owner);
      else if (cook >= 1) this.serve(owner);
    }
  }

  private serve(owner: Owner): void {
    const f = this.fighter(owner);
    const ctx: CastContext = owner === 'player'
      ? this.api.buildPlayerContext(this.side(owner).aimX, this.side(owner).aimY)
      : this.api.buildNpcContext(f.x, f.y);
    if (!f.castAbility(WOOD_ID.brew, ctx)) {
      this.side(owner).cook = null;
      this.avatar(owner)?.setCooking(null);
    }
  }

  private brewCentre(owner: Owner): Pt {
    const f = this.fighter(owner);
    return { x: f.x, y: f.y };
  }

  // ── Per-frame simulation ───────────────────────────────────────────────

  private updateThorns(dt: number): void {
    for (const t of this.thorns) {
      if (t.dead) continue;
      const step = Math.hypot(t.vx, t.vy) * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.flown += step;
      if (t.flown >= t.range) { t.dead = true; continue; }
      if (t.harmful) {
        // The sprite's bramble: the first enemy it touches.
        const targets = this.simulates(t.owner) ? this.enemiesOf(t.owner)
          : (this.alive(this.api.player) && !this.api.isInvasion ? [this.api.player] : []);
        for (const e of targets) {
          if (this.dist(t.x, t.y, e.x, e.y) > this.bodyR(e) + THORN_HIT_PAD) continue;
          t.dead = true;
          this.hx(t.owner).thornHit(t.x, t.y, Math.atan2(t.vy, t.vx));
          if (this.simulates(t.owner)) e.takeDamage(BRAMBLE_DAMAGE, { source: this.fighter(t.owner) });
          break;
        }
        continue;
      }
      // The healing thorn passes through enemies and stops in the first ally (Briar: in nobody).
      const briar = this.focus(t.owner, 'briar');
      if (briar) {
        const foes = this.simulates(t.owner) ? this.enemiesOf(t.owner)
          : this.alive(this.api.player) && !this.api.isInvasion ? [this.api.player] : [];
        for (const e of foes) {
          if (t.hits.has(e) || this.dist(t.x, t.y, e.x, e.y) > this.bodyR(e) + THORN_HIT_PAD) continue;
          t.hits.add(e);
          this.hx(t.owner).thornHit(t.x, t.y, Math.atan2(t.vy, t.vx));
          if (this.simulates(t.owner)) e.takeDamage(t.form ? THORN_FORMS[t.form].dmg : BRIAR_DAMAGE, { source: this.fighter(t.owner) });
        }
      }
      if (this.simulates(t.owner)) {
        // A mandrake in the way takes one only if it needs it (or, for Briar, to be set going).
        const roots = this.rootlingsOf(t.owner).filter((a) => briar || a.f.hp < a.f.maxHp);
        for (const a of [...this.alliesOf(t.owner), ...roots]) {
          if (t.hits.has(a.f) || this.dist(t.x, t.y, a.f.x, a.f.y) > this.bodyR(a.f) + THORN_HIT_PAD) continue;
          t.hits.add(a.f);
          this.landMend(t.owner, a, t.form);
          if (briar) continue;
          t.dead = true;
          break;
        }
      } else if (this.api.isInvasion && !briar) {
        // A teammate's thorn: it stops in us (the heal itself arrives as their gift).
        const p = this.api.player;
        if (this.alive(p) && this.dist(t.x, t.y, p.x, p.y) <= this.bodyR(p) + THORN_HIT_PAD) t.dead = true;
      }
    }
    this.thorns = this.thorns.filter((t) => !t.dead);
  }

  private landMend(owner: Owner, a: Ally, form: ThornForm | null): void {
    const f = a.f;
    this.hx(owner).mendHit(f.x, f.y);
    this.sfx(owner, 'heal', f.x, 1.5, 0.35);
    const missing = 1 - Phaser.Math.Clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
    const regenerating = a.slot === null ? this.now < (this.regens.get(f)?.until ?? 0) : false;
    const F = form ? THORN_FORMS[form] : null, weak = this.focus(owner, 'brewmaster') ? BREWMASTER_MEND / MEND_HEAL : 1;
    if (this.focus(owner, 'briar')) for (const m of this.grove.of(owner)) if (m.body === f) m.rousedUntil = this.now + ROUSE_MS;
    const amount = (F?.heal ?? MEND_HEAL) * weak * (1 + MEND_LOW_BONUS * missing) * (regenerating ? MEND_REGEN_BONUS : 1);
    this.give(owner, a, { m: amount, src: 'mend', ...(F ? { cp: F.cap } : {}), rg: MEND_REGEN_HPS, rgMs: this.focus(owner, 'briar') ? BRIAR_REGEN_MS : MEND_REGEN_MS });
  }

  private updateRoots(dt: number): void {
    for (const r of this.roots) {
      if (r.diedAt) continue;
      const tip = r.pts[r.pts.length - 1];
      if (!r.grownAt) {
        // The tip chases the cursor (the player's live one; a bot's, or a replica's, fixed) and stays with it.
        if (r.owner === 'player') { r.aimX = this.side('player').aimX; r.aimY = this.side('player').aimY; }
        const b = this.api.bounds;
        const gx = Phaser.Math.Clamp(r.aimX, b.x + 8, b.right - 8), gy = Phaser.Math.Clamp(r.aimY, b.y + 8, b.bottom - 8);
        const off = this.dist(tip.x, tip.y, gx, gy);
        const want = Math.atan2(gy - tip.y, gx - tip.x);
        const turn = off < ROOT_CLOSE ? Math.PI : ROOT_TURN * dt;
        r.ang += Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(want - r.ang), -turn, turn);
        const lined = Math.max(ROOT_TURN_SPEED, Math.cos(Phaser.Math.Angle.Wrap(want - r.ang)));
        const step = Math.min(off, Math.min(ROOT_SPEED * lined, off * ROOT_EASE) * dt);
        const nx = Phaser.Math.Clamp(tip.x + Math.cos(r.ang) * step, b.x + 8, b.right - 8);
        const ny = Phaser.Math.Clamp(tip.y + Math.sin(r.ang) * step, b.y + 8, b.bottom - 8);
        const there = this.dist(nx, ny, gx, gy) <= 10;
        r.len += step;
        const last = r.pts[r.pts.length - 1];
        if (r.pts.length < 2 || this.dist(last.x, last.y, r.pts[r.pts.length - 2]?.x ?? last.x, r.pts[r.pts.length - 2]?.y ?? last.y) >= ROOT_STEP) {
          r.pts.push({ x: nx, y: ny });
        } else {
          last.x = nx;
          last.y = ny;
        }
        const deep = !r.ride && this.focus(r.owner, 'deep-roots');
        // Only the player's own root waits about for an ally; a replica's cursor is not coming.
        const stops = deep || r.owner !== 'player' || (r.ride && r.len >= ROOT_RIDE_MIN);
        if (r.len >= ROOT_LEN || this.now - r.born >= ROOT_GROW_MS || (there && stops)) {
          r.grownAt = this.now;
          r.dieAt = this.now + (r.ride ? ROOT_STAND_MS : 350);
          if (r.ride) this.sfx(r.owner, 'heal', nx, 1.8, 0.4);
        }
        // An ally at the tip trades places with the ent (not the sprite's root: that one is ridden).
        if (!r.ride && this.simulates(r.owner)) {
          const t = r.pts[r.pts.length - 1];
          for (const a of this.alliesOf(r.owner)) {
            if (this.dist(t.x, t.y, a.f.x, a.f.y) > this.bodyR(a.f) + ROOT_CATCH) continue;
            this.swapWith(r.owner, a);
            r.grownAt = this.now;
            r.dieAt = this.now + 400;
            break;
          }
          if (deep && r.grownAt) this.deepCircle(r.owner, t.x, t.y);
        }
      } else if (this.now >= r.dieAt) {
        r.diedAt = this.now;
      }
    }
    this.roots = this.roots.filter((r) => !r.diedAt || this.now - r.diedAt < 450);
  }

  private swapWith(owner: Owner, a: Ally): void {
    const f = this.fighter(owner);
    const fx = f.x, fy = f.y, ax = a.f.x, ay = a.f.y;
    this.hx(owner).swap(fx, fy, ax, ay);
    this.sfx(owner, 'whoosh', fx, 0.8, 0.6);
    this.teleport(f, ax, ay);
    this.give(owner, a, { tx: fx, ty: fy, m: ROOT_HEAL, src: 'root', b: 'escape', p: 1, ms: ESCAPE_MS });
    this.stat(owner, 'rootSwaps');
    if (this.up(owner, 'r')) {
      this.layLoft(owner, fx, fy);
      this.relay(owner, `wdx-bd:${Math.round(this.netX(fx))}:${Math.round(fy)}`);
    }
  }

  // ── R+: Root Loft ──────────────────────────────────────────────────────

  private layLoft(owner: Owner, x: number, y: number): void {
    this.loftFields.push({ owner, x, y, r: LOFT_R, start: this.now, until: this.now + LOFT_MS, seed: Math.random() * 99, acc: 400 });
    this.sfx(owner, 'vine-grow', x, 0.7, 0.5);
  }

  private updateLofts(delta: number): void {
    this.loftFields = this.loftFields.filter((l) => this.now < l.until);
    for (const l of this.loftFields) {
      l.acc += delta;
      if (l.acc < 400) continue;
      l.acc = 0;
      if (!this.simulates(l.owner)) continue;
      for (const a of [...this.friendsOf(l.owner), ...this.rootlingsOf(l.owner)]) {
        const dx = (a.f.x - l.x) / l.r, dy = (a.f.y + 8 - l.y) / (l.r * 0.75);
        if (dx * dx + dy * dy <= 1.15) this.give(l.owner, a, { b: 'loft', p: 1, ms: 650 });
      }
    }
  }

  // ── E+: what a mandrake gives off ──────────────────────────────────────

  private spreadAura(m: import('./WoodGrove').Mandrake): void {
    for (const a of [...this.friendsOf(m.owner), ...this.rootlingsOf(m.owner)]) {
      if (this.dist(a.f.x, a.f.y, m.x, m.y) > MANDRAKE_AURA_R) continue;
      this.give(m.owner, a, { b: m.kind, p: MANDRAKE_POT, ms: 700, au: 1 });
    }
  }

  // ── F+: berries ────────────────────────────────────────────────────────

  /** Whoever is low eats one, on the machine their body belongs to. */
  private updateBerries(dt: number): void {
    for (const [f, b] of this.berries) {
      if (!f.active || b.n <= 0) { this.berries.delete(f); continue; }
      if (f.netGhost || !this.alive(f) || f.hp > f.maxHp * BERRY_AT || this.now < b.nextAt) continue;
      b.n--;
      b.nextAt = this.now + BERRY_GAP_MS;
      this.mendBody(f, BERRY_HEAL, 'berry');
      this.drips.push({ f, perSec: BERRY_SAP / (BERRY_SAP_MS / 1000), until: this.now + BERRY_SAP_MS });
      this.phx.ambrosiaBurst(f.x, f.y, 30);
      Sfx.playAt('heal', f.x, { rate: 1.7, volume: 0.6 });
      if (f === this.api.player && this.api.isOnline) this.api.broadcast(`wdx-be:${b.n}`);
    }
    this.drips = this.drips.filter((d) => {
      if (!this.alive(d.f) || d.f.netGhost || this.now >= d.until) return false;
      this.addSap(d.f, d.perSec * dt, 'berry');
      return true;
    });
  }

  // ── Q+: the log ────────────────────────────────────────────────────────

  /** Held where they stand (their hands stay free). */
  private entrap(t: Fighter, ms: number): void {
    if (t.netGhost || t instanceof TroopBody || t.unstoppable) return;
    this.entraps.set(t, this.now + ms);
    t.mobilityBlockedUntil = Math.max(t.mobilityBlockedUntil, this.now + ms);
    // A husk's legs read nothing of ours.
    if (this.api.isInvasion && t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + ms);
  }

  /** Inside a log: nothing reaches them until they walk out. */
  private shelter(f: Fighter, ms: number): void {
    if (ms < 0) { if (this.refuges.has(f)) this.leaveRefuge(f, REFUGE_AGAIN_MS); return; }
    if (f.netGhost || !this.alive(f) || this.now < (this.refugeAgain.get(f) ?? 0)) return;
    const r = this.refuges.get(f);
    if (r) { r.until = this.now + ms; return; }
    this.refuges.set(f, { since: this.now, until: this.now + ms, x: f.x, y: f.y });
    f.woodTreeForm = true;
    this.phx.spriteBurst(f.x, f.y);
  }

  private leaveRefuge(f: Fighter, again: number): void {
    this.refuges.delete(f);
    this.refugeAgain.set(f, this.now + again);
    if (!f.active) return;
    f.woodTreeForm = false;
    f.setAlpha(1);
    this.phx.spriteBurst(f.x, f.y);
  }

  private updateRefuge(): void {
    const tick = this.now >= this.refugeTickAt;
    if (tick) this.refugeTickAt = this.now + REFUGE_TICK_MS;
    for (const owner of BOTH) {
      const log = this.simulates(owner) ? this.grove.logOf(owner) : null, was = this.sheltered[owner];
      if (!log) {
        // Shattered with somebody in it: out they come.
        if (was) this.give(owner, was, { hd: -1 });
        this.sheltered[owner] = null;
        continue;
      }
      let inside: Ally | null = null;
      for (const a of this.alliesOf(owner)) {
        const f = a.f, stood = this.still.get(f), d = this.dist(f.x, f.y, log.x, log.y), bot = a.slot === null;
        if (!stood || Math.hypot(f.x - stood.x, f.y - stood.y) > (this.refuges.has(f) ? 9 : 2)) this.still.set(f, { x: f.x, y: f.y, since: this.now });
        if (this.refuges.has(f)) { inside = a; continue; }
        if (inside || !this.alive(f) || this.now < (this.refugeAgain.get(f) ?? 0)) continue;
        if (bot) {
          // A hurt bot runs for it by itself, over whatever its own footwork chose.
          const v = (f.body as Body | null)?.velocity;
          if (f.hp > f.maxHp * REFUGE_BOT_HP || d > REFUGE_BOT_SEEK) continue;
          if (d <= REFUGE_REACH) inside = a;
          else if (v) { const k = f.speed * f.woodSpeedMult * 1.1 / d; v.set((log.x - f.x) * k, (log.y - f.y) * k); }
        } else if (d <= REFUGE_REACH && this.now - (this.still.get(f)?.since ?? this.now) >= REFUGE_STILL_MS) inside = a;
      }
      log.occupied = !!inside;
      this.sheltered[owner] = inside;
      if (inside && tick) {
        this.give(owner, inside, { hd: REFUGE_TICK_MS * 3, m: REFUGE_HPS * (REFUGE_TICK_MS / 1000), src: 'log' });
      }
    }
    for (const [f, r] of this.refuges) {
      const body = f.body as Body | null, bot = f !== this.api.player;
      if (!f.active) { this.refuges.delete(f); continue; }
      const full = bot && (f.hp >= f.maxHp * 0.98 || this.now - r.since > REFUGE_BOT_STAY_MS);
      const walked = !bot && this.now - r.since > 250 && (body?.speed ?? 0) > REFUGE_LEAVE;
      if (this.now >= r.until || full || walked) { this.leaveRefuge(f, bot ? REFUGE_BOT_AGAIN_MS : REFUGE_AGAIN_MS); continue; }
      f.woodTreeForm = true;
      f.setAlpha(0);
      if (bot) body?.setVelocity(0, 0);
    }
  }

  // ── Mastery ────────────────────────────────────────────────────────────

  /** Bring a body's max health up to what the rings say it should have gained. */
  private ageBody(f: Fighter, total: number): void {
    const had = this.ringGiven.get(f) ?? 0;
    if (f.netGhost || total <= had) return;
    this.ringGiven.set(f, total);
    f.raiseMaxHp(total - had);
  }

  private updateRings(): void {
    for (const owner of BOTH) {
      const hp = this.side(owner).rings * RING_HP;
      if (!hp || !this.simulates(owner)) continue;
      for (const a of this.friendsOf(owner)) {
        if (a.slot === null) { this.ageBody(a.f, hp); continue; }
        const sent = this.ringSent.get(a.slot);
        if (sent && sent.f === a.f && sent.hp >= hp) continue;
        this.ringSent.set(a.slot, { f: a.f, hp });
        this.give(owner, a, { rb: hp });
      }
    }
  }

  /** Root Protect: hold it, then stand its cover in front of everybody behind it. */
  private updateWall(dt: number): void {
    const free = (f: Fighter): boolean => { const w = Date.now(); return this.alive(f) && w >= f.silencedUntil && w >= f.disarmedUntil && w >= f.stunnedUntil; };
    for (const owner of BOTH) {
      if (!this.simulates(owner)) continue;
      const f = this.fighter(owner), s = this.side(owner);
      if (!this.hasWall(owner)) { if (this.wall.isUp(owner)) this.wall.hold(owner, false, 0, dt); continue; }
      const can = free(f) && !s.sprite;
      if (owner === 'player') this.wall.hold(owner, can && this.api.masteryKey.isDown, Math.atan2(s.aimY - f.y, s.aimX - f.x), dt);
      else { this.npcWatch(); this.wall.hold(owner, can && this.now < this.npcWallUntil, this.npcWallAng, dt); }
    }
    this.wall.update();
    const now = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.wall.isUp(owner)) continue;
      const friends = [this.fighter(owner), ...this.alliesOf(owner).map((a) => a.f), ...this.grove.bodiesOf(owner)];
      if (owner === 'npc' && this.api.isInvasion) friends.push(this.api.player);
      for (const f of friends) {
        now.add(f);
        f.woodCover = (amount, opts) => this.wall.takes(owner, f, amount, opts);
      }
    }
    for (const f of this.covered) if (!now.has(f)) f.woodCover = null;
    this.covered = now;
  }

  /** The bot's eye for its wall: a shot on its way in, an enemy throwing something, or one about to be on top of it. */
  private npcWatch(): void {
    const n = this.api.npc, p = this.api.player;
    if (!this.alive(n) || this.now < this.npcWallUntil - 250 || !this.wall.canRaise('npc')) return;
    const raise = (x: number, y: number, ms: number): void => { this.npcWallAng = Math.atan2(y - n.y, x - n.x); this.npcWallUntil = this.now + ms; };
    for (const o of this.api.projectiles.getChildren() as Projectile[]) {
      const v = (o.body as Body | null)?.velocity;
      if (!o.active || !o.isFromPlayer || !v) continue;
      const dx = n.x - o.x, dy = n.y - o.y, d = Math.hypot(dx, dy), sp = v.length();
      if (d > 230 || sp < 30 || (dx * v.x + dy * v.y) / (d * sp) < 0.93) continue;
      if (Math.random() > this.api.npcSlack) raise(o.x, o.y, 420);
      return;
    }
    const d = this.dist(n.x, n.y, p.x, p.y);
    if (!this.alive(p) || d > 380) return;
    if (d < 105) raise(p.x, p.y, 500);
    else if (Date.now() - p.lastStampAt < 60 && Math.random() > 0.35 + this.api.npcSlack) raise(p.x, p.y, 650);
  }

  /** The sprite's root is grown: ride it — the ally and the sprite go to its tip. */
  rideRoot(owner: Owner): boolean {
    const s = this.side(owner);
    if (!s.sprite) return false;
    const r = this.roots.find((q) => q.owner === owner && q.ride && q.grownAt && !q.diedAt);
    if (!r) return false;
    const tip = r.pts[r.pts.length - 1];
    const a = s.sprite.ally;
    this.hx(owner).swap(a.f.x, a.f.y, tip.x, tip.y);
    this.sfx(owner, 'whoosh', tip.x, 0.9, 0.6);
    if (a.slot === null) this.teleport(a.f, tip.x, tip.y);
    this.give(owner, a, {
      ...(a.slot !== null ? { tx: tip.x, ty: tip.y } : {}), m: ROOT_HEAL, src: 'root', b: 'escape', p: 1, ms: ESCAPE_MS,
    });
    r.diedAt = this.now;
    this.relay(owner, `wdx-rd:${Math.round(this.netX(tip.x))}:${Math.round(tip.y)}`);
    return true;
  }

  private updateDusts(): void {
    for (const d of this.dusts) {
      if (this.now - d.start < DUST_MS) continue;
      this.hx(d.owner).ambrosiaBurst(d.tx, d.ty, DUST_R);
      this.sfx(d.owner, 'heal', d.tx, 1.2, 0.6);
      d.start = -1;
      if (!this.simulates(d.owner)) continue;
      for (const a of [...this.alliesOf(d.owner), ...this.rootlingsOf(d.owner)]) {
        if (this.dist(d.tx, d.ty, a.f.x, a.f.y) > DUST_R + this.bodyR(a.f)) continue;
        this.give(d.owner, a, { m: DUST_SAP, src: 'ambrosia', pg: 1, ...(this.up(d.owner, 'f') ? { bn: 1 as const } : {}) });
      }
      for (const c of this.corpsesOf(d.owner)) {
        if (this.dist(d.tx, d.ty, c.f.x, c.f.y) > DUST_R + this.bodyR(c.f)) continue;
        this.revive(d.owner, c, DUST_SAP, 'ambrosia');
      }
    }
    this.dusts = this.dusts.filter((d) => d.start >= 0);
  }

  private revive(owner: Owner, c: Ally, sap: number, src: string): void {
    this.hx(owner).revive(c.f.x, c.f.y);
    this.stat(owner, 'woodRevives');
    if (c.slot !== null) this.api.reviveCoop(c.slot);
    else this.api.reviveCompanion(c.f, REVIVE_FRAC);
    // Health first, so a revived ally fills up before any of it turns to sap.
    this.give(owner, c, { m: sap + c.f.maxHp, src, pg: 1 });
  }

  /** Cycle of Life: the circles heal, sap and buff every friendly body standing in them. */
  private updateCircles(delta: number): void {
    this.circles = this.circles.filter((c) => this.now < c.until);
    for (const c of this.circles) {
      c.acc += delta;
      if (c.acc < ROOTS_TICK_MS) continue;
      c.acc -= ROOTS_TICK_MS;
      if (!this.simulates(c.owner)) continue;
      const heal = ROOTS_HPS * (ROOTS_TICK_MS / 1000);
      // The local player is always a friend of their own side's roots — whatever they are now.
      const friends: Ally[] = [];
      const self = this.fighter(c.owner);
      if (this.alive(self)) friends.push({ f: self, slot: null });
      for (const a of [...this.alliesOf(c.owner), ...this.rootlingsOf(c.owner)]) friends.push(a);
      for (const a of friends) {
        if (this.dist(c.x, c.y, a.f.x, a.f.y) > ROOTS_R) continue;
        this.give(c.owner, a, { m: heal, src: 'roots', b: 'roots', p: 1, ms: ROOTS_TICK_MS + 250 });
      }
    }
  }

  /** The ent fell: its roots go down where it lay. */
  private updateDeaths(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const live = this.alive(f);
      if (this.isWood(owner) && this.simulates(owner) && s.wasAlive && !live && !s.rooted && f) {
        s.rooted = true;
        this.plantCircle(owner, s.lastX, s.lastY);
        this.relay(owner, `wdx-rt:${Math.round(this.netX(s.lastX))}:${Math.round(s.lastY)}`);
      }
      if (live) { s.rooted = false; s.lastX = f.x; s.lastY = f.y; }
      s.wasAlive = live && this.isWood(owner);
    }
  }

  /** Deep Roots focus: a small life of its own where the root came up, the oldest making room. */
  private deepCircle(owner: Owner, x: number, y: number): void {
    const mine = this.circles.filter((c) => c.owner === owner && c.until !== Infinity);
    if (mine.length >= DEEP_CIRCLES) this.circles.splice(this.circles.indexOf(mine[0]), 1);
    this.plantCircle(owner, x, y, this.now + DEEP_CIRCLE_MS);
    this.relay(owner, `wdx-rg:${Math.round(this.netX(x))}:${Math.round(y)}`);
  }

  private plantCircle(owner: Owner, x: number, y: number, until = Infinity): void {
    this.circles.push({ x, y, owner, seed: Math.random() * 99, acc: 0, until });
    this.pfx.leaves(x, y, 14, 60, 1200, 9, true);
    Sfx.playAt('vine-grow', x, { rate: 0.7, volume: 0.6 });
  }

  /** Tag team: where this bout's Woods fell, this one included if it is lying there now. */
  rootsForCarry(): Pt[] {
    const out: Pt[] = this.circles.filter((c) => c.owner === 'player' && c.until === Infinity).map((c) => ({ x: c.x, y: c.y }));
    const p = this.api.player;
    if (this.isWood('player') && p && !this.alive(p) && !this.sides.player.rooted) out.push({ x: p.x, y: p.y });
    return out;
  }

  private updateSprites(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sp = s.sprite;
      if (!sp) continue;
      const f = this.fighter(owner);
      const a = sp.ally;
      const fallen = !a.f.active || a.f.hp <= 0 || a.f.downed;
      if (fallen) {
        this.revive(owner, a, SPRITE_REVIVE_SAP, 'sprite');
        this.endSprite(owner);
        continue;
      }
      if (this.now >= sp.until || !f.active) { this.endSprite(owner); continue; }
      // Ride on the ally's shoulder, leaning toward the cursor.
      const aim = Math.atan2(s.aimY - a.f.y, s.aimX - a.f.x);
      this.teleport(f, a.f.x + Math.cos(aim) * 24, a.f.y + Math.sin(aim) * 14 - 28);
      const body = f.body as Body | null;
      body?.setVelocity(0, 0);
    }
  }

  /** Single writer of every wood field on every body this kit has touched. */
  private writeFields(dt: number): void {
    const touched = new Set<Fighter>(this.written);
    for (const f of this.buffs.keys()) touched.add(f);
    const p = this.api.player;
    const n = this.api.npc;
    const pFury = p ? this.potOf(p, 'fury') : 0;
    const nFury = n && !this.api.isInvasion ? this.potOf(n, 'fury') : 0;
    const foes = new Set<Fighter>(this.api.enemies);
    if (pFury > 0) for (const e of foes) touched.add(e);
    if (nFury > 0 && p) touched.add(p);
    for (const [f, until] of this.entraps) if (!f.active || this.now >= until) this.entraps.delete(f); else touched.add(f);
    const next = new Set<Fighter>();
    for (const f of touched) {
      if (!f || !f.active) { this.buffs.delete(f); continue; }
      const list = (this.buffs.get(f) ?? []).filter((b) => this.now < b.until);
      if (list.length) this.buffs.set(f, list); else this.buffs.delete(f);
      const pot = (k: WoodBuffKind): number => list.reduce((m, b) => (b.kind === k ? Math.max(m, b.pot) : m), 0);
      const inRoots = pot('roots') > 0;
      let incoming = (1 - BARK_ARMOR * pot('bark')) * (inRoots ? ROOTS_ARMOR : 1) * (1 - LOFT_ARMOR * pot('loft'));
      if (f === p && nFury > 0) incoming *= 1 + FURY_DAMAGE * nFury;
      else if (f !== n && pFury > 0 && foes.has(f)) incoming *= 1 + FURY_DAMAGE * pFury;
      else if (f === n && !this.api.isInvasion && pFury > 0) incoming *= 1 + FURY_DAMAGE * pFury;
      const speed = (1 + SWIFT_HASTE * pot('swift')) * (1 + ESCAPE_HASTE * pot('escape')) * (inRoots ? ROOTS_HASTE : 1) * (this.entraps.has(f) ? 0 : 1);
      const cdr = 1 - SWIFT_CDR * pot('swift');
      const attack = (1 - FURY_ATTACK * pot('fury')) * (inRoots ? ROOTS_ATTACK : 1);
      const dmg = 1 + FURY_DAMAGE * pot('fury');
      f.woodIncomingMult = incoming;
      f.woodSpeedMult = speed;
      f.woodCooldownMult = cdr;
      f.woodClickCooldownMult = attack;
      f.woodDamageMult = dmg;
      const charge = pot('charge');
      if (charge > 0 && !f.netGhost) f.addUltCharge(CHARGE_PPS * charge * dt);
      if (incoming !== 1 || speed !== 1 || cdr !== 1 || attack !== 1 || dmg !== 1) next.add(f);
    }
    this.written = next;
  }

  private updateRegens(dt: number): void {
    for (const [f, r] of this.regens) {
      if (!f.active || this.now >= r.until || f.netGhost) { this.regens.delete(f); continue; }
      r.acc += r.perSec * dt;
      if (r.acc >= 1) {
        const whole = Math.floor(r.acc);
        r.acc -= whole;
        const given = this.mendBody(f, whole, 'mend', r.cap);
        if (r.by) this.credit(r.by, given);
      }
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────

  replayNet(id: string): boolean {
    if (!id.startsWith('wdx-')) return false;
    const parts = id.split(':');
    const num = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'wdx-ck':
        s.brewKind = BREW_KINDS[num(1)] ?? 'bark';
        s.cook = { start: this.now, kind: s.brewKind, base: 0 };
        this.avatar('npc')?.setCooking(0);
        break;
      case 'wdx-sp':
        if (s.cook) {
          const n = this.api.npc;
          this.nhx.brewSpill(n.x, n.y, s.cook.kind);
          s.cook = null;
          this.avatar('npc')?.setCooking(null);
        }
        break;
      case 'wdx-rt':
        this.plantCircle('npc', this.netX(num(1)), num(2));
        break;
      case 'wdx-rg':
        this.deepCircle('npc', this.netX(num(1)), num(2));
        break;
      case 'wdx-q1':
        s.netTree = { x: this.netX(num(1)), y: num(2) };
        this.nhx.spriteBurst(s.netTree.x, s.netTree.y - 20);
        break;
      case 'wdx-q0':
        if (s.netTree) this.nhx.spriteBurst(s.netTree.x, s.netTree.y - 20);
        s.netTree = null;
        this.api.npc.setAlpha(1);
        break;
      case 'wdx-rd':
        this.nhx.swap(this.api.npc.x, this.api.npc.y, this.netX(num(1)), num(2));
        for (const r of this.roots) if (r.owner === 'npc' && !r.diedAt) r.diedAt = this.now;
        break;
      case 'wdx-fm': s.form = FORM_ORDER[num(1)] ?? 'barrage'; break;
      case 'wdx-bd': this.layLoft('npc', this.netX(num(1)), num(2)); break;
      case 'wdx-rn': s.rings = Phaser.Math.Clamp(num(1), 0, RING_MAX); break;
      case 'wdx-be': {
        const b = this.berries.get(this.api.npc);
        if (b) b.n = num(1);
        break;
      }
      case 'wdx-md': this.grove.applySnapshot(parts[2] ?? ''); break;
      case 'wdx-mh': this.grove.applyHit(num(1), num(2)); break;
      case 'wdx-ls': {
        const x = this.netX(num(1)), y = num(2);
        const near = (this.api.isInvasion ? this.api.enemies : [this.api.player]).filter((f) => this.alive(f) && this.dist(f.x, f.y, x, y) < 70);
        if (near[0]) this.entrap(near[0], num(3));
        break;
      }
      case 'wdx-sh': this.wall.applyState(num(1) === 1, num(2) / 100, num(3)); break;
      case 'wdx-sd': this.wall.applyDamage(num(1)); break;
    }
    return true;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  /** A press on the brew menu picks a brew and never fires a thorn. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isWood('player') || !this.menuSlots.length) { this.menuHover = -1; return false; }
    const x = pointer.worldX, y = pointer.worldY;
    const hit = this.menuSlots.findIndex((m) => this.dist(x, y, m.x, m.y) <= m.r + 4);
    this.menuHover = hit;
    if (!pointer.leftButtonDown()) { this.menuLatched = false; return false; }
    if (this.menuLatched) return true;
    if (hit < 0) return false;
    this.menuLatched = true;
    this.sides.player.brewKind = BREW_KINDS[hit];
    Sfx.play('ui-click', { volume: 0.5 });
    return true;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.api.elementId !== WOOD_ELEMENT_ID) return;
    const p = this.api.player;
    const s = this.sides.player;
    s.aimX = mouseX;
    s.aimY = mouseY;
    const rmb = pointer.rightButtonDown(), pressed = rmb && !this.rmbLatched;
    this.rmbLatched = rmb;
    if (!this.alive(p) && !s.sprite) return;
    if (pressed && this.up('player', 'click') && !s.sprite) this.adapt('player', FORM_ORDER[(FORM_ORDER.indexOf(s.form) + 1) % FORM_ORDER.length]);
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && !this.menuLatched) p.castAbility(WOOD_ID.mend, ctx());
    if (just(eKey)) this.startCook('player');
    if (just(rKey)) {
      if (!this.rideRoot('player')) p.castAbility(WOOD_ID.root, ctx());
    }
    if (just(fKey)) p.castAbility(WOOD_ID.regrowth, ctx());
    if (just(qKey)) {
      if (s.sprite) this.endSprite('player');
      else if (this.pickSpriteAlly('player', mouseX, mouseY)) p.castAbility(WOOD_ID.sprite, ctx());
      else Sfx.play('ui-click', { volume: 0.4, rate: 0.6 });
    }
  }

  // ── What ArenaScene asks ───────────────────────────────────────────────

  /** The sprite rides its ally: no walking, no dodging. */
  isPlayerControlLost(): boolean { return this.isWood('player') && this.spriteOn('player'); }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.isWood('player') && this.spriteOn('player') ? { vx: 0, vy: 0 } : null;
  }

  locksNpc(): boolean { return this.spriteOn('npc'); }

  getBarRatio(abilityId: string): number | null {
    if (abilityId === ROOT_PROTECT_ID && this.isWood('player')) return Phaser.Math.Clamp(this.wall.ratio('player'), 0, 1);
    if (!WOOD_ABILITY_IDS.has(abilityId) || !this.isWood('player')) return null;
    const s = this.sides.player;
    if (abilityId === WOOD_ID.brew && s.cook) return Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs('player'), 0, 1);
    if (abilityId === WOOD_ID.sprite && s.sprite) return Phaser.Math.Clamp((s.sprite.until - this.now) / SPRITE_MS, 0, 1);
    if (abilityId === WOOD_ID.root && s.sprite && this.roots.some((r) => r.owner === 'player' && r.ride && r.grownAt && !r.diedAt)) return 1;
    return null;
  }

  blocksProjectile(p: Projectile): boolean { return this.wall.blocksProjectile(p); }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void { this.wall.blast(x, y, radius, attacker, damage); }
  noteBlast(x: number, y: number, radius: number, attacker: Owner, damage: number): void { this.wall.blast(x, y, radius, attacker, damage); }

  /** Root Protect, for Blast Infuse: where it stands while it is up, and what breaks it. */
  wallAt(owner: Owner): Pt | null { return this.wall.isUp(owner) ? this.wall.centre(owner) : null; }
  breakWall(owner: Owner): void { this.wall.destroy(owner); }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    return this.grove.purge(x, y, radius, exceptOwner, report);
  }

  graftSummons(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    return this.grove.graft(x, y, radius, caster, report, dryRun);
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).cook || this.side(owner).sprite) continue;
      this.spill(owner);
      return ['Oakbrew'];
    }
    return [];
  }

  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).sprite) continue;
      this.endSprite(owner);
      return ['Woodland Sprite'];
    }
    return [];
  }

  /** The cards say what each key does while the sprite is out. */
  private relabelBars(): void {
    const on = this.isWood('player') && this.spriteOn('player');
    const form = on ? null : this.formOf('player');
    const mode = on ? 'sprite' : form ?? '';
    if (mode === this.barMode) return;
    this.barMode = mode;
    const alt: Record<string, [string, string]> = {
      [WOOD_ID.mend]: ['Bramble Thorn', 'Throw a bramble thorn at an enemy for 9.'],
      [WOOD_ID.brew]: ['Oakbrew', 'Cook and serve as usual — nothing can spill it while you ride.'],
      [WOOD_ID.root]: ['Root Road', 'Grow a root; once it is grown, R again to carry your ally to its tip (heal and speed boost).'],
      [WOOD_ID.regrowth]: ['Blessing', 'Sprinkle ambrosia on your ally: Sap HP, debuffs gone, and their buffs last 4s longer.'],
      [WOOD_ID.sprite]: ['Back to the Tree', 'End the Woodland Sprite early.'],
    };
    const p = this.api.player;
    for (const bar of this.api.abilityBars) {
      const def = p.element.abilities.find((a) => a.id === bar.abilityId);
      if (!def || !WOOD_ABILITY_IDS.has(def.id)) continue;
      const a: [string, string] | null = on ? alt[def.id] : form && def.id === WOOD_ID.mend ? [THORN_FORMS[form].name, THORN_FORMS[form].desc] : null;
      bar.lbl?.setText(`${def.displayKey}  ${a ? a[0] : def.name}`);
      bar.desc?.setText(a ? a[1] : def.description);
    }
  }

  // ── Bot ────────────────────────────────────────────────────────────────
  //
  // A 1V1 gives the bot no allies, so its kit is the brew it serves itself; in a 2V2 it looks after its
  // second first (`npcTend`): thorns to keep it regenerating (a regenerating ally heals more from each), ambrosia when
  // it is badly hurt, the root to swap it out of trouble, and the brew served with it in reach. Synergies it plays on
  // purpose: Barkbrew stacks Sap HP on top of the 150 it starts with (sap takes 25% less), so it
  // re-brews when hurt; and since a hit spills the cup, it cooks only out of reach and serves
  // early the moment the enemy closes in.
  //
  // With the upgrades: it adapts its thorn to how far off the hurt one is (`pickForm`); holds out for the full cook that
  // raises a mandrake; and in a 2V2 rides its second as the sprite when it is nearly gone (`npcRide`), the sooner for
  // Sanctuary, since the log it leaves is where a hurt second runs to. Its wall is `npcWatch`.

  /** Cooking: whether to serve now (a full cook, or the enemy is about to spill it). */
  npcServeNow(t: Fighter): boolean {
    const s = this.sides.npc;
    if (!s.cook) return false;
    const n = this.api.npc;
    const cook = (this.now - s.cook.start) / this.cookMs('npc');
    // Nothing spills a Brewmaster's cup, and a full one raises a mandrake.
    if (this.focus('npc', 'brewmaster')) return cook >= 0.99;
    return cook >= (this.up('npc', 'e') ? 0.99 : 0.95) || (cook >= 0.25 && this.dist(n.x, n.y, t.x, t.y) < NPC_SAFE_DIST * 0.75);
  }

  /** The brew the bot wants: armour and sap when hurt, otherwise speed to keep its distance. */
  npcBrewChoice(hpRatio: number): BrewKind {
    return hpRatio < 0.9 || this.api.npc.sapHp < 60 ? 'bark' : 'swift';
  }

  /** The thorn for somebody `d` away: the fan point-blank, the long one when they are far or only need topping up. */
  private pickForm(d: number, full: boolean): ThornForm {
    if (d < THORN_FORMS.shotgun.range - 40) return 'shotgun';
    return d > THORN_FORMS.barrage.range - 80 || full ? 'snipe' : 'barrage';
  }

  /** How far the bot's thorn carries: with Adaptation, the long one's reach. */
  private npcReach(): number { return this.up('npc', 'click') ? THORN_FORMS.snipe.range : MEND_RANGE; }

  private npcThrow(b: KitBot, x: number, y: number, d: number, full: boolean): boolean {
    if (this.up('npc', 'click') && b.self.getCooldownRatio(WOOD_ID.mend) >= 1) this.adapt('npc', this.pickForm(d, full));
    return b.cast(WOOD_ID.mend, x, y);
  }

  /** Riding its second: bramble thorns at the enemy, a blessing when it is hurt, and a root out of trouble. */
  private npcRide(): void {
    const s = this.sides.npc, n = this.api.npc, p = this.api.player;
    if (!s.sprite || !this.simulates('npc') || this.now < this.npcRideAt) return;
    this.npcRideAt = this.now + 180 + this.api.npcSlack * 500;
    const a = s.sprite.ally.f, cast = (id: string, x: number, y: number): boolean => n.castAbility(id, this.api.buildNpcContext(x, y));
    s.aimX = p.x; s.aimY = p.y;
    if (a.hp < a.maxHp * 0.6 && cast(WOOD_ID.regrowth, a.x, a.y)) return;
    if (this.rideRoot('npc')) return;
    const d = this.dist(a.x, a.y, p.x, p.y);
    if (a.hp < a.maxHp * 0.5 && d < 200) {
      const k = 260 / Math.max(1, d);
      if (cast(WOOD_ID.root, a.x + (a.x - p.x) * k, a.y + (a.y - p.y) * k)) return;
    }
    if (d < BRAMBLE_RANGE) cast(WOOD_ID.mend, p.x, p.y);
  }

  /** Deep Roots focus: a hurt bot's own steps are turned toward its circle, after the AI has moved it. */
  private npcStayHome(): void {
    const n = this.api.npc;
    if (!this.focus('npc', 'deep-roots') || !this.simulates('npc') || !this.alive(n) || n.hp > n.maxHp * 0.85) return;
    const c = this.circles.find((q) => q.owner === 'npc');
    const v = (n.body as Body | null)?.velocity;
    if (!c || !v) return;
    const d = this.dist(n.x, n.y, c.x, c.y);
    const speed = d < ROOTS_R * 0.5 ? 0 : v.length();
    v.set(((c.x - n.x) / Math.max(1, d)) * speed, ((c.y - n.y) / Math.max(1, d)) * speed);
  }

  /** 2V2: what the bot does for its second, if it needs anything. */
  private npcTend(b: KitBot, a: Fighter): string | null {
    const hurt = a.hp / Math.max(1, a.maxHp);
    const n = b.self;
    const d = this.dist(n.x, n.y, a.x, a.y);
    if (!b.skipSpecials) {
      if (hurt < (this.up('npc', 'q') ? 0.45 : 0.3) && d < SPRITE_PICK_R && b.cast(WOOD_ID.sprite, a.x, a.y)) return WOOD_ID.sprite;
      if (hurt < 0.55 && d < DUST_RANGE && b.cast(WOOD_ID.regrowth, a.x, a.y)) return WOOD_ID.regrowth;
      // Trade places only when that puts it further from the enemy than it is.
      const p = this.api.player;
      const worth = this.dist(n.x, n.y, p.x, p.y) > this.dist(a.x, a.y, p.x, p.y) + 80;
      if (hurt < 0.4 && n.hp > n.maxHp * 0.5 && worth && d < ROOT_LEN - 100 && b.cast(WOOD_ID.root, a.x, a.y)) return WOOD_ID.root;
    }
    if (hurt < 0.98 || this.now >= (this.regens.get(a)?.until ?? 0)) {
      if (d > this.npcReach() - 60) b.moveToward(a.x, a.y, 200);
      else if (this.npcThrow(b, a.x, a.y, d, hurt > 0.95)) return WOOD_ID.mend;
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    const t = b.target;
    const second = this.alliesOf('npc')[0]?.f ?? null;
    if (s.cook) {
      if (this.npcServeNow(t)) { this.serve('npc'); return WOOD_ID.brew; }
      const n = b.self;
      // Its second drinks too, if it is close enough when the cup goes round.
      if (second && this.dist(n.x, n.y, second.x, second.y) > BREW_R * 0.7) { b.moveToward(second.x, second.y, 80); return null; }
      // Back away while it boils.
      const ang = Math.atan2(n.y - t.y, n.x - t.x);
      b.moveToward(n.x + Math.cos(ang) * 120, n.y + Math.sin(ang) * 120, 10);
      return null;
    }
    const tended = second ? this.npcTend(b, second) : null;
    if (tended) return tended;
    // Its mandrakes: a hurt one is mended, and Briar's are set going when there is somebody to claw.
    const briar = this.focus('npc', 'briar');
    for (const m of this.grove.of('npc')) {
      const d = this.dist(b.self.x, b.self.y, m.x, m.y);
      if (d > this.npcReach() - 60) continue;
      const worth = m.body.hp < m.body.maxHp * 0.75 || (briar && this.now > m.rousedUntil && this.dist(m.x, m.y, t.x, t.y) < 140);
      if (worth && this.npcThrow(b, m.x, m.y, d, false)) return WOOD_ID.mend;
    }
    // Briar focus: the thorn is a weapon now.
    if (briar && b.dist < this.npcReach() - 60 && this.npcThrow(b, b.aimX, b.aimY, b.dist, false)) return WOOD_ID.mend;
    if (b.skipSpecials) return null;
    // Deep Roots focus: grow a circle a step behind it when hurt (`npcStayHome` keeps it there).
    if (this.focus('npc', 'deep-roots') && b.hpRatio < 0.85 && !this.circles.some((c) => c.owner === 'npc')) {
      const ang = Math.atan2(b.self.y - t.y, b.self.x - t.x);
      if (b.cast(WOOD_ID.root, b.self.x + Math.cos(ang) * 70, b.self.y + 10 + Math.sin(ang) * 70)) return WOOD_ID.root;
    }
    if (b.self.getCooldownRatio(WOOD_ID.brew) >= 1 && (b.dist > NPC_SAFE_DIST || b.hpRatio < 0.5 || this.focus('npc', 'brewmaster'))) {
      s.brewKind = this.npcBrewChoice(b.hpRatio);
      if (this.startCook('npc')) return null;
    }
    return null;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only on whatever is still here.
    for (const f of this.written) this.clearFields(f);
    for (const owner of BOTH) {
      const f = this.side(owner).sprite ? this.fighter(owner) : null;
      if (f) f.woodTreeForm = false;
    }
    for (const f of this.refuges.keys()) f.woodTreeForm = false;
    for (const f of this.covered) f.woodCover = null;
    this.grove.reset();
    this.wall.reset();
    this.loftFields = [];
    this.drips = [];
    for (const m of [this.berries, this.refuges, this.refugeAgain, this.still, this.entraps, this.ringGiven, this.ringSent]) m.clear();
    this.covered.clear();
    this.refugeTickAt = 0;
    this.sheltered = { player: null, npc: null };
    this.rmbLatched = false;
    this.npcWallUntil = 0;
    this.npcRideAt = 0;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.thorns = [];
    this.roots = [];
    this.dusts = [];
    this.circles = [];
    this.circlesLoaded = false;
    this.buckets.clear();
    this.buffs.clear();
    this.regens.clear();
    this.wings.clear();
    this.written.clear();
    this.menuSlots = [];
    this.menuHover = -1;
    this.menuLatched = false;
    for (const id of this.trayIds) this.api.setStatusIndicator(id, null);
    this.trayIds.clear();
    this.barMode = '';
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.midGfx, this.overGfx, this.airGfx, this.menuGfx]) g?.destroy();
    this.groundGfx = this.midGfx = this.overGfx = this.airGfx = this.menuGfx = null;
    this.menuLabel?.destroy(); this.menuLabel = null;
    this.startSapGiven = { player: null, npc: null };
  }

  private startSapGiven: Record<Owner, Fighter | null> = { player: null, npc: null };

  private clearFields(f: Fighter): void {
    f.woodIncomingMult = 1;
    f.woodSpeedMult = 1;
    f.woodCooldownMult = 1;
    f.woodClickCooldownMult = 1;
    f.woodDamageMult = 1;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.midGfx) this.midGfx = scene.add.graphics().setDepth(5.5);
    // Berries hang in front of whoever wears them (rigs go up to depth 8).
    if (!this.overGfx) this.overGfx = scene.add.graphics().setDepth(8.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(8.6);
  }

  private ensureMenu(on: boolean): void {
    if (!on) {
      this.menuGfx?.setVisible(false);
      this.menuLabel?.setVisible(false);
      this.menuSlots = [];
      return;
    }
    const { scene } = this.api;
    if (!this.menuGfx) this.menuGfx = scene.add.graphics().setDepth(40).setScrollFactor(0);
    if (!this.menuLabel) {
      this.menuLabel = scene.add.text(0, 0, '', {
        fontSize: '11px', fontFamily: 'monospace', color: '#f4f0e4', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5, 0).setDepth(40).setScrollFactor(0);
    }
    this.menuGfx.setVisible(true);
    this.menuLabel.setVisible(true);
  }

  private ensureAvatars(): void {
    const { scene } = this.api;
    if (this.isWood('player') && !this.playerAvatar) this.playerAvatar = new GluttonyAvatar(scene, this.pcol);
    if (!this.isWood('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isWood('npc') && !this.npcAvatar) this.npcAvatar = new GluttonyAvatar(scene, this.ncol);
    if (!this.isWood('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  /** The ent walks in with 150 Sap HP — once per body per match. */
  private grantStartSap(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f || !this.isWood(owner) || this.startSapGiven[owner] === f || f.netGhost) continue;
      if (!f.active || f.hp <= 0) continue;
      this.startSapGiven[owner] = f;
      const sap = this.startSap(owner);
      f.sapHp += sap;
      this.bucketsOf(f).set('innate', (this.bucketsOf(f).get('innate') ?? 0) + sap);
    }
  }

  private loadCarriedRoots(): void {
    if (this.circlesLoaded) return;
    this.circlesLoaded = true;
    for (const r of this.api.carriedRoots()) this.circles.push({ x: r.x, y: r.y, owner: 'player', seed: Math.random() * 99, acc: 0, until: Infinity });
  }

  private idle(): boolean {
    if (this.isWood('player') || this.isWood('npc')) return false;
    return !this.circles.length && !this.buffs.size && !this.regens.size && !this.written.size && !this.wings.size
      && !this.thorns.length && !this.roots.length && !this.dusts.length && !this.playerAvatar && !this.npcAvatar
      && !this.trayIds.size && this.circlesLoaded && this.grove.empty && !this.loftFields.length && !this.berries.size
      && !this.drips.length && !this.refuges.size && !this.entraps.size && !this.covered.size;
  }

  update(_time: number, delta: number): void {
    if (!this.api.player) return;
    this.loadCarriedRoots();
    if (this.idle()) return;
    const dt = delta / 1000;
    this.vizT += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.grantStartSap();
    // Squaring the buckets also forgets bodies that have gone.
    for (const f of this.buckets.keys()) if (!f.active) this.buckets.delete(f);

    this.updateDeaths();
    this.updateCooking();
    this.updateVolleys();
    this.updateThorns(dt);
    this.updateRoots(dt);
    this.updateDusts();
    this.updateCircles(delta);
    this.updateLofts(delta);
    this.npcStayHome();
    this.npcRide();
    this.updateSprites();
    this.grove.update(dt);
    this.updateRefuge();
    this.updateBerries(dt);
    this.updateRegens(dt);
    this.updateRings();
    this.updateWall(dt);
    this.writeFields(dt);
    for (const [f, until] of this.wings) if (!f.active || this.now >= until) this.wings.delete(f);

    this.paint();
    this.updateAvatars(delta);
    this.relabelBars();
    this.updateTray();
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  private paint(): void {
    const gg = this.groundGfx!;
    const mg = this.midGfx!;
    const ag = this.airGfx!;
    const og = this.overGfx!;
    gg.clear(); mg.clear(); og.clear(); ag.clear();
    const t = this.vizT;

    for (const l of this.loftFields) {
      loftBed(gg, this.col(l.owner), l.x, l.y, l.r, Math.min(1, (this.now - l.start) / 420), Math.min(1, (l.until - this.now) / 600), t, l.seed);
    }
    this.grove.paint(gg, mg, t);
    this.wall.paint(mg, t);
    for (const [f, b] of this.berries) if (f.active && b.n > 0 && !this.refuges.has(f)) ambrosiaBerries(og, this.pcol, f.x, f.y, this.bodyR(f), b.n, t);
    for (const [f, until] of this.entraps) if (f.active) entrapped(og, this.pcol, f.x, f.y, this.bodyR(f), Phaser.Math.Clamp((until - this.now) / 1100, 0, 1), t);

    for (const c of this.circles) rootCircle(gg, this.col(c.owner), c.x, c.y, ROOTS_R, t, 0.95 * Phaser.Math.Clamp((c.until - this.now) / 700, 0, 1), c.seed);

    for (const r of this.roots) {
      const life = r.diedAt ? Math.max(0, 1 - (this.now - r.diedAt) / 450) : 1;
      escapeRoot(gg, this.col(r.owner), r.pts, t, 1, life, r.seed, r.ride && !!r.grownAt);
    }

    // Cooking pots.
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.cook) continue;
      const f = this.fighter(owner);
      const cook = Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1);
      brewCauldron(mg, this.brewCol(owner), s.cook.kind, f.x + 22, f.y + 14, cook, t, 1, !!s.sprite);
      mg.lineStyle(1.5, this.brewCol(owner)(BREW_LOOK[s.cook.kind].glow), 0.25 + 0.2 * cook);
      mg.strokeEllipse(f.x, f.y + 10, BREW_R * 2, BREW_R * 1.5);
    }

    // The sprite: the tree where the ent stood, the fairy on its ally, the wings it lends.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const tree = s.sprite ? { x: s.sprite.treeX, y: s.sprite.treeY } : s.netTree;
      if (!tree) continue;
      elderTree(mg, this.col(owner), tree.x, tree.y + 18, t, 1, this.mastered(owner));
      const f = this.fighter(owner);
      const ang = owner === 'player' ? Math.atan2(s.aimY - f.y, s.aimX - f.x) : f.facingAngle;
      woodFairy(ag, this.col(owner), f.x, f.y, ang, t, 1);
      if (s.sprite) sprigAura(mg, this.col(owner), s.sprite.ally.f.x, s.sprite.ally.f.y, t, 1);
    }
    for (const [f, until] of this.wings) {
      if (!f.active || this.now >= until) continue;
      if (this.sides.player.sprite?.ally.f === f) continue;
      sprigAura(mg, this.pcol, f.x, f.y, t, 1);
    }

    for (const th of this.thorns) {
      const ang = Math.atan2(th.vy, th.vx), briar = this.focus(th.owner, 'briar');
      if (th.form === 'snipe') snipeThorn(ag, this.col(th.owner), th.x, th.y, ang, t, briar);
      else if (th.form === 'shotgun') dartThorn(ag, this.col(th.owner), th.x, th.y, ang, Math.min(1, (th.range - th.flown) / 50), briar);
      else mendThorn(ag, this.col(th.owner), th.x, th.y, ang, 1, th.harmful || briar, t);
    }

    for (const d of this.dusts) {
      const u = Phaser.Math.Clamp((this.now - d.start) / DUST_MS, 0, 1);
      const x = d.sx + (d.tx - d.sx) * u;
      const y = d.sy + (d.ty - d.sy) * u - Math.sin(u * Math.PI) * 70;
      ambrosiaCloud(ag, this.col(d.owner), x, y, t, 1, d.seed);
      gg.lineStyle(1.5, this.col(d.owner)(WOOD.autumnLit), 0.35);
      gg.strokeEllipse(d.tx, d.ty, DUST_R * 2, DUST_R * 1.5);
    }

    // The fallen, as only the ent sees them.
    if (this.isWood('player')) {
      for (const c of this.corpsesOf('player')) if (c.f.visible || c.slot !== null) corpseWisp(ag, this.pcol, c.f.x, c.f.y, t, 0.9);
    }

    this.paintMenu();
  }

  private paintMenu(): void {
    const on = this.isWood('player') && (this.alive(this.api.player) || this.spriteOn('player'));
    this.ensureMenu(on);
    if (!on || !this.menuGfx) return;
    const g = this.menuGfx;
    g.clear();
    const s = this.sides.player;
    const cx = this.api.width / 2;
    const y = this.api.stripTop() + 24;
    const cook = s.cook ? Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs('player'), 0, 1) : null;
    const ready = this.api.player.getCooldownRatio(WOOD_ID.brew) >= 1;
    this.menuSlots = brewMenu(g, this.brewCol('player'), cx, y, s.brewKind, cook, ready, this.vizT, this.menuHover);
    const look = BREW_LOOK[s.brewKind];
    this.menuLabel?.setPosition(cx, y + 26).setText(`${look.name}${cook !== null ? `  ${Math.round(cook * 100)}%` : ''}`)
      .setColor(`#${look.glow.toString(16).padStart(6, '0')}`);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const hidden = !!s.sprite || !!s.netTree;
      // The tree is the ent while the sprite is out: no body left behind the fairy.
      if (hidden && f?.active) f.setAlpha(0);
      if (!this.alive(f) || hidden) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = owner === 'player' ? Math.atan2(s.aimY - f.y, s.aimX - f.x) : f.facingAngle;
      av.setFacing(ang);
      av.setSap(f.sapHp / Math.max(1, f.maxHp));
      av.setMastered(this.mastered(owner));
      av.setRings(s.rings);
      av.setForm(this.formOf(owner));
      av.update(delta, f.x, f.y, f.alpha);
    }
  }

  /** The local player's tray: whatever Wood has given them, whatever they are playing. */
  private updateTray(): void {
    const p = this.api.player;
    const live = new Set<string>();
    const set = (id: string, st: Parameters<KitArenaApi['setStatusIndicator']>[1]): void => {
      if (!st) return;
      live.add(id);
      this.api.setStatusIndicator(id, st);
    };
    if (p && p.active) {
      const pct = (v: number): string => `${Math.round(v * 100)}%`;
      for (const b of this.buffs.get(p) ?? []) {
        // A mandrake's aura says nothing while the brew itself is running stronger.
        if (this.now >= b.until || b.pot < this.potOf(p, b.kind)) continue;
        const k = b.kind;
        const until = b.until;
        if (k === 'roots') {
          set('wood-roots', { name: 'Cycle of Life', emoji: '🌱', color: WOOD.leafLit, priority: 150,
            description: 'In the roots: healing, 20% less damage taken, 20% faster moves and attacks.' });
        } else if (k === 'loft') {
          set('wood-loft', { name: 'Root Loft', emoji: '🪵', color: WOOD.woodLit, priority: 151, description: `On the roots: ${pct(LOFT_ARMOR)} less damage taken.` });
        } else if (k === 'escape') {
          set('wood-escape', { name: 'Escape Root', emoji: '🌿', color: WOOD.leafLit, priority: 151,
            description: `${pct(ESCAPE_HASTE * b.pot)} faster.`, until });
        } else {
          const look = BREW_LOOK[k];
          const desc = k === 'bark' ? `You take ${pct(BARK_ARMOR * b.pot)} less damage.`
            : k === 'swift' ? `${pct(SWIFT_HASTE * b.pot)} faster, cooldowns ${pct(SWIFT_CDR * b.pot)} shorter.`
              : k === 'fury' ? `${pct(FURY_DAMAGE * b.pot)} more damage, attacks ${pct(FURY_ATTACK * b.pot)} faster.`
                : `Your ultimate charges ${Math.round(CHARGE_PPS * b.pot)} a second.`;
          set(`wood-${k}`, { name: look.name, emoji: '🍵', color: look.glow, priority: 152, description: desc, ...(b.aura ? {} : { until }) });
        }
      }
      const rg = this.regens.get(p);
      if (rg && this.now < rg.until) {
        set('wood-regen', { name: 'Mending', emoji: '🌿', color: WOOD.leaf, priority: 153,
          description: `Regenerating ${rg.perSec} a second.`, until: rg.until });
      }
      if (this.wings.has(p)) {
        set('wood-wings', { name: 'Woodland Sprite', emoji: '🧚', color: WOOD.autumnLit, priority: 149,
          description: 'A Wood\'s fairy is riding with you. If you fall, you come back with 100 Sap HP.', until: this.wings.get(p) });
      }
      const berry = this.berries.get(p);
      if (berry?.n) {
        set('wood-berries', { name: `Ambrosia Berries: ${berry.n}`, emoji: '🫐', color: WOOD.autumn, priority: 154,
          description: `Below ${pct(BERRY_AT)} health you eat one: ${BERRY_HEAL} health, then ${BERRY_SAP} Sap HP over ${BERRY_SAP_MS / 1000}s.` });
      }
      if (this.refuges.has(p)) {
        set('wood-refuge', { name: 'Sanctuary', emoji: '🪵', color: WOOD.leafLit, priority: 147, description: 'Hidden in the log, healing. Nothing can touch you. Move to leave.' });
      }
      const held = this.entraps.get(p);
      if (held && held > this.now) set('wood-entrap', { name: 'Entrapped', emoji: '🌿', color: WOOD.wood, priority: 100, description: 'Roots have your legs: you cannot move.', until: held });
      const aged = this.ringGiven.get(p);
      if (aged) {
        const own = this.sides.player.rings;
        set('wood-rings', { name: own ? `Rings of Age: ${own}` : 'Rings of Age', emoji: '🪵', color: WOOD.sapGlow, priority: 160,
          description: `+${aged} maximum health.${own && own < RING_MAX ? ` Next ring in ${Math.ceil(RING_EVERY - (this.sides.player.healed % RING_EVERY))} healing.` : ''}` });
      }
      const s = this.sides.player;
      if (this.isWood('player') && s.sprite) {
        set('wood-sprite', { name: 'Woodland Sprite', emoji: '🧚', color: WOOD.autumnLit, priority: 148,
          description: 'You are a tree; your fairy rides your ally. Q to come home.', until: s.sprite.until });
      }
    }
    for (const id of this.trayIds) if (!live.has(id)) this.api.setStatusIndicator(id, null);
    this.trayIds = live;
  }
}
