import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { Fighter, splashOf, type DamageOpts } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { applyShotExtras, cloneProjectile, shotExtras } from '../../combat/CloneProjectile';
import { findShotRecords, joinShotRecords, type ShotRecord } from '../../combat/ShotRecords';
import { Sfx } from '../../audio';
import type { Ability, CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { mirrorElement } from '../mirror';
import { ELEMENT_MAP } from '../ElementRegistry';
import { withAltUlt } from '../AltUltimates';
import { abilityTags } from '../../data/AbilityTags';
import { getElementCodex } from '../../data/AbilityCodex';
import { getEnhancement } from '../../data/Mastery';
import {
  MR, MirrorAvatar, drawCardRail, drawGlassShard, drawOrnateCard, drawShatter, drawStandingMirror,
} from './MirrorVisuals';
import {
  darkGlass, drawAwake, drawBacking, drawBolt, drawCharge, drawDarkCard, drawDarkSeat, drawInversion, drawPrism, drawStain, drawSymmetry,
} from './MirrorUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const MIRROR_ELEMENT_ID = 'mirror';
export const MIRROR_ID = {
  click: 'mir-flare',
  e: 'mir-slam',
  r: 'mir-leech',
  f: 'mir-swap',
  q: 'mir-fortunes',
};

/**
 * What the Mirror needs beyond the shared adapter: the player side borrows a kit through
 * `ArenaScene.borrowElement` (Quantum's re-keying) and rides a borrowed key on E with
 * `setBorrowKeySwap`; the npc side simply changes element.
 */
export interface MirrorExtras {
  borrowElement(id: string, carry: string[], upgrades: Record<string, string[]>, masteryBind?: string | null): void;
  setBorrowKeySwap(slot: 'r' | 'f' | 'c' | null): void;
  applyNpcElement(id: string): void;
  /** What the player picked at the menu (the borrowing element stays 'mirror' whatever is live). */
  playerSelected(): string;
  /** The element the player's input really goes to right now (`api.elementId` reports a carried kit as itself). */
  playerLive(): string;
  npcSelected(): string;
  npcUpgrades(): string[];
  /** The enemy's mastery ability, when they have the mastery on. */
  npcMasteryBind(): string | null;
  /** Every kit in the arena, to find the notes they keep on their shots. */
  kitsHolding(): object[];
  stripTop(): number;
}

// ── Distorted Fractal (click) ────────────────────────────────────────────────
/** The fractal's cooldown is the copied click's, stretched, inside these bounds. */
const FRACTAL_CD_MULT = 1.8;
const FRACTAL_MIN_CD = 900;
const FRACTAL_MAX_CD = 2600;
/** No click to copy (a Mirror, a husk with no kit): the glass fractal alone, at this pace. */
const FRACTAL_BARE_CD = 1000;
/**
 * The fractal tree. A branch at level L flies on, shedding two side branches (±`fan`) at each of
 * `sheds` (px along it), and ends at `end`. Level 0 is the copied cast itself. 1 → 6 → 24 → 48.
 * `dmg` is a piece's share of the copied shot's damage; `glass` is a glass shard's. Both grow with
 * the distance from where the click was cast (`ramp`). A piece that hits bursts into whatever it still
 * owed, and the first two generations always into one pair at least, so the far end of the tree is
 * worth as much as its budget (`allow`) says.
 */
const BRANCH: Array<{ sheds: number[]; end: number; fan: number; dmg: number; glass: number; speed: number }> = [
  { sheds: [90, 180, 290], end: 440, fan: 0.5, dmg: 0.4, glass: 5, speed: 640 },
  { sheds: [70, 140], end: 175, fan: 0.45, dmg: 0.14, glass: 4, speed: 610 },
  { sheds: [60], end: 120, fan: 0.4, dmg: 0.09, glass: 3, speed: 580 },
  { sheds: [], end: 95, fan: 0, dmg: 0.06, glass: 2, speed: 560 },
];
/** Full strength at this distance; nothing extra inside the first number. */
const RAMP_FROM = 110, RAMP_TO = 440, RAMP_GAIN = 1.6;
/** One click can deal a foe this many times the copied click's damage in all: point blank, and at full distance. */
const CAP_NEAR = 0.7, CAP_FAR = 1.8;
/** A click whose damage cannot be read off a projectile counts as this much. */
const LOOSE_BASE = 14;
const CLICK_LIFE_MS = 2500;
/** Live split-offs per side, at most. */
const MAX_SPLITS = 120;
/** Delayed projectiles (a wind-up before the shot) are still adopted as trunks for this long. */
const ADOPT_MS = 120;
/** Re-casts of a melee / area click happen at the trunk's sheds and each first-level branch's first shed. */
const RECAST_LEVELS = 2;
/** What a re-cast (or the copied click itself, when it is no projectile) deals, near and far. */
const RECAST_NEAR = 0.2, RECAST_FAR = 0.45;
const RECAST_WINDOW_MS = 450;
/** Stained Glass (click+): how often the E and the R panes can go off, and what they deal. */
const STAIN_CD = { e: 4000, r: 6000 };
const STAIN_DMG = 0.35, STAIN_MS = 900, STAIN_BURST = 6, STAIN_R = 46;

// ── Copycat (E) ──────────────────────────────────────────────────────────────
const HOLD_PICK_MS = 450;
/** Copy mode comes home on its own once the stolen ability has been quiet this long with E up. */
const COPY_IDLE_MS = 2500;
/** A borrowed kit stays carried (its forms, summons and on-hit effects keep running) this long after its last use. */
const CARRY_MS = 5000;
const PICKER_MS = 9000;
/** Bot: after a stolen cast its body stays the enemy's element this long (with everything else locked): one that is held or recast needs the time. */
const NPC_BORROW_MS = 2500, NPC_BORROW_PLAIN_MS = 700;
/** Dual Mirage (e+): the second ability's key goes down this long after the first's, so one kit can take both. */
const DUAL_GAP_MS = 40;

// ── Positional Reflect (R) ───────────────────────────────────────────────────
const REFLECT_CD = 7000;
const REFLECT_R = 70;
const REFLECT_DMG = 8;
/** Too close to the vertical centre line: reflect across the horizontal one instead. */
const REFLECT_MIN_MOVE = 90;
/** Awakened Reflection (r+). */
const AWAKE_MS = 3000;
const AWAKE_DELAY = 120;
const AWAKE_SHARE = 0.6;

// ── Mirror Alterations (F) ───────────────────────────────────────────────────
const ALTER_CD = 10000;
const MAX_ALTS = 3;
/** A hit this long after a stolen cast is the stolen ability's. */
const STOLEN_MS = 2500, STOLEN_Q_MS = 6000;
const TRIPLE_COST = 5;
const Q_BANK_MS = 60000;
const CHARGE_MS = 8000, CHARGE_MAX = 3, ZAP_GAP = 120, ZAP_PIECES = 6;
const ZAP_NEAR = 70, ZAP_REACH = 150, ZAP_SELF = 4, ZAP_STUN = 400;
const PRISM_MS = 8000, PRISM_R = 26, PRISM_MAX = 2, PRISM_GAIN = 1.25, PRISM_GAIN_DARK = 1.6, PRISM_REACH = 460;
const INVERT_REACH = 420, INVERT_PULL = 90, INVERT_GRAB = 90, INVERT_DRAG = 110, DRAG_MS = 180;
const SYM_R = 130, SYM_MULT = 1.6, SYM_DARK = 2.3, SYM_AWAY = 0.65;
const BACK_MS = 6000, BACK_ARC = 1.3, BACK_CAP = 30, BACK_CAP_DARK = 45, BACK_FRONT = 1.2;

export type AltId = 'twin' | 'static' | 'prism' | 'invert' | 'symmetry' | 'silver';
interface AltDef { id: AltId; name: string; desc: string; accent: number; dark: string; darkDesc: string }
export const ALTERATIONS: AltDef[] = [
  { id: 'twin', name: 'Twin Pane', desc: 'Stores two charges', accent: 0xffe08a, dark: 'Triple Pane', darkDesc: 'Three charges, but each\ncast costs 5 health' },
  { id: 'static', name: 'Static', desc: 'Hits charge the foe, and\nyour click arcs to them', accent: 0x9ad8ff, dark: 'Live Wire', darkDesc: 'Arcs reach further and stun,\nbut shock you for 4' },
  { id: 'prism', name: 'Prism', desc: 'Leaves a prism that\nsplits your clicks again', accent: 0xc6a8ff, dark: 'Black Prism', darkDesc: 'Splits them 60% stronger,\nand splits their shots too' },
  { id: 'invert', name: 'Inversion', desc: 'Starts at your cursor and\ncomes back to you', accent: 0xff9ad0, dark: 'Implosion', darkDesc: 'From both ends, but drags\nyou to your cursor' },
  { id: 'symmetry', name: 'Symmetry', desc: '+60% on a foe near\nyour dark self', accent: 0xa8ffd8, dark: 'Asymmetry', darkDesc: '+130% near your dark self,\n-35% anywhere else' },
  { id: 'silver', name: 'Silver Backing', desc: 'A pane on your back\nreturns one hit', accent: 0xe8eef4, dark: 'Cracked Backing', darkDesc: 'Returns three, doubled, but\nhits in front do +20%' },
];

// ── Biggest Flattery (Q) ─────────────────────────────────────────────────────
/** What it costs against what the enemy pays for the same ultimate. */
const FLATTERY_COST = 0.85;
/** An ultimate with no price in points (it has its own gauge) is priced as one of this cooldown. */
const FLATTERY_PLAIN_CD = 24000;
/** No cast by then: their ultimate refused, and the Grand Fractal goes off instead. */
const FLATTERY_ARM_MS = 700;
const FLATTERY_CARRY_MS = 20000;
/** Bodies and buttons: ultimates that change what your keys do. You wear the whole kit for this long. */
export const FORM_ULTS: Record<string, number> = {
  earth: 19000, oil: 14000, air: 9000, fate: 14000, sound: 17000, light: 7500, gravity: 9000, magnet: 24000, gunpowder: 8000,
  technology: 15000, justice: 12000, chalk: 10000, magma: 16000, wax: 15000, clay: 20000, conquest: 11000, myth: 16000, psychic: 16000,
  radiation: 15000, leather: 14000, romance: 40000, mute: 8000, laser: 12000, authority: 13000, lead: 9000, debt: 12000, eclipse: 11000,
  glass: 9000, atom: 14000, code: 31000, signal: 33000, mercury: 9000, adrenaline: 10000, miracle: 13000, space: 24000,
  spore: 8000, pressure: 18000, cloth: 7000, tempest: 6000, plasma: 20000, quantum: 6000, friction: 10000,
};
/**
 * Theirs is chosen in a menu, or needs something set up first (speed, a drone, evidence, hanging from the ceiling): you
 * wear their whole kit for up to this long to do it, and press Q again. Never managed: nothing is spent.
 */
const WAIT_ULTS: Record<string, number> = {
  fate: 14000, technology: 15000, code: 31000, signal: 33000, light: 9000, stone: 12000, spore: 9000, justice: 14000, debt: 12000, dream: 12000,
};
/** Runs without a cast, and is paid for when it ends. */
const SILENT_ULTS = new Set(['oil']);
/** Fed by something a copy can never have: straight to the Grand Fractal. */
const NO_ULT = new Set(['growth', 'fortune', 'astra', 'hunt', 'alkaline', 'immortality', 'gluttony']);
const GRAND_RAYS = 10, GRAND_BASE = 45;

// Focuses
/** Fractal: every branch splits three ways. */
const FRACTAL_WAYS = [-1.3, 0.45, 1.3];
/** Fractal: what it copies takes this much longer to come back. */
const FRACTAL_COPY_CD = 1.3;
const FRACTAL_REFLECT_CD = 11000;
/** Looking Glass: Positional Reflect as the weapon; both ends throw glass out in a ring. */
const GLASS_REFLECT_CD = 3500;
const GLASS_REFLECT_R = 95;
const GLASS_REFLECT_DMG = 18;
const GLASS_RING = 6;
/** Gilded: a fourth alteration, and Twin Pane from the first second. */
const GILDED_ALTS = 4;
const GILDED_ALTER_CD = 6000;
/** Looking Glass and Gilded both let the click go. */
const SLOW_CLICK = 1.4;

// ── HUD cards ────────────────────────────────────────────────────────────────
const CARD_GAP = 8;
const CARD_H = 74;

type Pt = { x: number; y: number };
type Slot = 'e' | 'r' | 'f' | 'c';

interface Steal { el: string; id: string; slot: Slot }

/** One press of the click (or one Grand Fractal): what its pieces share. */
interface Click {
  owner: Owner;
  ox: number;
  oy: number;
  /** The copied click's own damage. */
  base: number;
  spent: Map<Fighter, number>;
  /** Thrown by the awakened self. */
  share: number;
  until: number;
  /** Some of its hits land through the copied kit and cannot be told apart from others of ours. */
  loose: boolean;
}

/** The copied shot as it was when it left: what every split-off is made from. */
interface Root { p: Projectile; extras: Record<string, unknown>; data: Record<string, unknown> | null; hit: Projectile['hitOverride']; found: ShotRecord[]; base: number }

interface Split {
  owner: Owner;
  p: Projectile;
  root: Root;
  click: Click;
  lvl: number;
  ox: number;
  oy: number;
  ang: number;
  speed: number;
  shed: number;
  lx: number;
  ly: number;
  /** The copied cast itself (never destroyed by the kit) or a split-off (the kit's). */
  trunk: boolean;
  gain: number;
  roll: number;
}

interface Shard {
  owner: Owner;
  click: Click;
  lvl: number;
  x: number;
  y: number;
  ox: number;
  oy: number;
  ang: number;
  shed: number;
  dead: boolean;
  tint: number;
  /** The copied click to re-cast at this branch's sheds (null: glass only). */
  recast: Ability | null;
  reach: number;
  gain: number;
}

interface Extra { at: number; owner: Owner; ability: Ability; fx: number; fy: number; tx: number; ty: number; kind: 'awake' | 'stain' }

interface Fx { kind: 'shatter' | 'reform' | 'mirror' | 'glint' | 'ring' | 'bolt' | 'invert' | 'stain'; x: number; y: number; r: number; born: number; ms: number; seed: number; owner: Owner; tx?: number; ty?: number; color?: number; dark?: boolean }

interface Prism { owner: Owner; x: number; y: number; born: number; until: number; dark: boolean; used: WeakSet<object> }
interface Drag { f: Fighter; vx: number; vy: number; until: number }

interface Picker {
  kind: 'copy' | 'alter';
  openAt: number;
  options: Array<{ key: string; title: string; sub: string; accent?: number; dim?: boolean; dark?: boolean }>;
  hover: number;
  /** Dual Mirage: what has been picked so far. */
  got: Steal[];
}

/** Biggest Flattery under way: the body is theirs until `until`. */
interface Flattery { el: string; form: boolean; cast: boolean; born: number; armUntil: number; until: number; ms: number; /** The charge there was at the press: some kits start their ultimate without a `'cast'`. */ charge: number }

interface Side {
  readyAt: Record<string, number>;
  steals: Steal[];
  alts: AltId[];
  dark: Set<AltId>;
  twin: Map<string, { bank: number; refillAt: number }>;
  weakUntil: number;
  weakMult: number;
  stainUntil: number;
  stainReady: { e: number; r: number };
  /** Hits up to here are the stolen ability's. */
  hitUntil: number;
  /** Scene time of the last stolen cast: copy mode runs from it. */
  lastStolenAt: number;
  carryUntil: number;
  click: Click | null;
  flat: Flattery | null;
  awakeUntil: number;
  charged: Map<Fighter, { n: number; until: number; zapAt: number }>;
  back: { left: number; until: number; dark: boolean } | null;
  /** Bot: the body is the enemy's element until then (a stolen cast's tail). */
  npcBorrowUntil: number;
  /** Bot: how often it has seen each of the target's abilities cast (Copycat picks the favourite). */
  seen: Map<string, number>;
  /** Cooldown-mult ids this side has written onto its fighter, to take back off. */
  cdTouched: Set<string>;
  adoptUntil: number;
  /** Gilded: the alteration it starts with has been laid on. */
  gilded: boolean;
}

function makeSide(): Side {
  return {
    readyAt: {}, steals: [], alts: [], dark: new Set(), twin: new Map(), weakUntil: 0, weakMult: 1, stainUntil: 0, stainReady: { e: 0, r: 0 },
    hitUntil: 0, lastStolenAt: -1e9, carryUntil: 0, click: null, flat: null, awakeUntil: 0, charged: new Map(), back: null,
    npcBorrowUntil: 0, seen: new Map(), cdTouched: new Set(), adoptUntil: 0, gilded: false,
  };
}

/** Every ability in the game by id (extras replay online by id alone). Built on first use. */
let ABILITY_INDEX: Map<string, { ability: Ability; el: string }> | null = null;
function abilityById(id: string): { ability: Ability; el: string } | null {
  if (!ABILITY_INDEX) {
    ABILITY_INDEX = new Map();
    for (const [el, def] of Object.entries(ELEMENT_MAP)) {
      for (const a of def.abilities) if (!ABILITY_INDEX.has(a.id)) ABILITY_INDEX.set(a.id, { ability: a, el });
    }
  }
  return ABILITY_INDEX.get(id) ?? null;
}

/** Abilities whose codex says they move the caster — never cast from somewhere else, never fanned. */
const MOVE_CACHE = new Map<string, boolean>();
function movesCaster(el: string, id: string): boolean {
  const key = `${el}:${id}`;
  let v = MOVE_CACHE.get(key);
  if (v === undefined) {
    const entry = getElementCodex(el)?.abilities?.[id];
    v = !!entry && [...entry.effects, ...(entry.upgrade?.effects ?? [])].some((e) => e.tag === 'movement');
    MOVE_CACHE.set(key, v);
  }
  return v;
}

/** Whether a splinter can carry this ability to where it lands: no hold, no body, nothing to pay for or look after. */
function carriable(el: string, ab: Ability): boolean {
  const tags = abilityTags(ab.id);
  if (tags.length || movesCaster(el, ab.id)) return false;
  const entry = getElementCodex(el)?.abilities?.[ab.id];
  return !entry || !entry.effects.some((e) => e.tag === 'summon' || e.tag === 'resource' || e.tag === 'cost');
}

/**
 * MirrorKit — the Mirror fights with the enemy's kit.
 *
 * - **Distorted Fractal** (click): the enemy's click is cast for real (`ability.cast` through the
 *   Mirror's own context) with their kit carried, so its on-hit effects run. Every shared-group
 *   projectile it makes is adopted as a *trunk*: it sheds split-offs (1 → 6 → 24 → 48), each a clone
 *   that is also filed in whatever notes the kit keeps on the original (`ShotRecords`). A click that
 *   makes no projectile gets a glass fractal, re-casting the click *from* its branch points (the body
 *   is moved for the synchronous call and put back before physics runs). Pieces hit harder the further
 *   they are from where the click was cast, and one click has a budget per foe (`allow`).
 * - **Copycat** (E): the gilded picker offers the enemy's E/R/F (and, with Dual Mirage, their mastery
 *   ability; two of them at once). The pick rides on E: a press re-keys the player onto the enemy's
 *   element (`borrowElement`) with that key swapped onto E, so the stolen ability runs through its own
 *   kit's input. The second ability's key is pressed for the player (`phantom`).
 * - **Positional Reflect** (R): to where the dark self stands, across the centre line. It is always on
 *   screen; Awakened Reflection makes it real for 3s (`awakeUntil`): it stops shots and repeats attacks.
 * - **Mirror Alterations** (F): six twists on what is stolen, each with a dark side (Black Mirror).
 *   `onCast` (Fighter's `'cast'` event) sets them up, `shapeHit` sees what the stolen ability lands.
 * - **Biggest Flattery** (Q): becomes their kit for the length of their ultimate and presses it. Priced
 *   through `Fighter.ultCostOf`. An ultimate that cannot work for a copy is a Grand Fractal instead.
 *
 * Whose hit is it? `Fighter.mirrorHit` sees every hit: one announced by a piece (`pieceNow`), one that
 * lands inside `castAs` (`casting`), the tail of a re-cast (`weakUntil`), of a Stained Glass pane, or
 * of a stolen cast (`hitUntil`), in that order.
 *
 * The npc side: a bot changes element outright (`applyNpcElement`) for a stolen cast's tail or the
 * ultimate. Online, the Mirror's sim decides everything; the borrow travels as a Quantum swap, casts
 * as ordinary casts, and the rest as `mrx-*` (see `replayNet`).
 */
export class MirrorKit implements KitModule {
  readonly id = MIRROR_ELEMENT_ID;
  private api: KitArenaApi & MirrorExtras;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  /** The dark selves: where each Mirror's reflect would put it. */
  private darks: Record<Owner, BaseAvatar | null> = { player: null, npc: null };

  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private splits: Split[] = [];
  private shards: Shard[] = [];
  private extras: Extra[] = [];
  private prisms: Prism[] = [];
  private drags: Drag[] = [];
  private fx: Fx[] = [];
  /** Projectiles already on the field when a fractal was cast, so only new ones are adopted. */
  private known = new WeakSet<Projectile>();
  /** Fighters wired to `'cast'`, so a restart never double-subscribes. */
  private wired = new Set<Fighter>();
  /** >0 while the kit itself is casting (a re-cast or an extra) — those are not stolen casts. */
  private selfCasting = 0;
  private casting: 'click' | 'stain' | 'stolen' | null = null;
  /** >0 while the kit deals its own damage: already final. */
  private ownHurt = 0;
  private pieceNow: { at: number; victim: Fighter; click: Click; dist: number } | null = null;
  private readonly hitHook = (v: Fighter, n: number, o?: DamageOpts): number => this.onHit(v, n, o);

  // Player-side input state.
  private copyLive = false;
  private carrying: string | null = null;
  private eDownAt = -1;
  private phantom: { key: Phaser.Input.Keyboard.Key; at: number; down: boolean; fresh: boolean } | null = null;
  private picker: Picker | null = null;
  private pickerTexts: Phaser.GameObjects.Text[] = [];
  private headerText: Phaser.GameObjects.Text | null = null;
  private clickLatch = false;
  private prevLeft = false;
  private numKeys: Phaser.Input.Keyboard.Key[] = [];
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & MirrorExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private focus(owner: Owner, name: 'fractal' | 'looking-glass' | 'gilded'): boolean {
    return this.api.hasFocus(owner, `mirror-${name}`);
  }
  private reflectCd(owner: Owner): number {
    return this.focus(owner, 'looking-glass') ? GLASS_REFLECT_CD : this.focus(owner, 'fractal') ? FRACTAL_REFLECT_CD : REFLECT_CD;
  }
  private alterCd(owner: Owner): number { return this.focus(owner, 'gilded') ? GILDED_ALTER_CD : ALTER_CD; }
  private maxAlts(owner: Owner): number { return this.focus(owner, 'gilded') ? GILDED_ALTS : MAX_ALTS; }
  /** Which ways a branch splits, as shares of its fan. The near one swaps sides at each shed. */
  private ways(owner: Owner, shed: number): number[] {
    if (!this.focus(owner, 'fractal')) return [-1, 1];
    return shed % 2 ? FRACTAL_WAYS : FRACTAL_WAYS.map((w) => -w);
  }

  /** A Mirror at heart, whatever kit it has borrowed. */
  private isHost(owner: Owner): boolean {
    if (owner === 'npc') return !this.api.isInvasion && this.api.npcSelected() === MIRROR_ELEMENT_ID;
    return this.api.playerSelected() === MIRROR_ELEMENT_ID;
  }

  /** The element whose input is live: the Mirror's own, or a borrowed one. */
  private liveOf(owner: Owner): string { return owner === 'player' ? this.api.playerLive() : this.api.npcElementId; }

  /** True while this side's body is wearing (or carrying) another element's kit. */
  private borrowing(owner: Owner): boolean {
    if (!this.isHost(owner)) return false;
    if (owner === 'player') return this.liveOf('player') !== MIRROR_ELEMENT_ID || this.carrying !== null;
    return this.api.npcElementId !== MIRROR_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearest(list: Fighter[], x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatars[owner];
    if (av instanceof MirrorAvatar) av.flare = 1;
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, r = 40, ms = 360, more: Partial<Fx> = {}): void {
    // A burst on one body is one spark, not twenty.
    if (kind === 'glint' && this.fx.some((e) => e.kind === 'glint' && this.now - e.born < 80 && Math.hypot(e.x - x, e.y - y) < 14)) return;
    this.fx.push({ ...more, kind, owner, x, y, r, ms, born: this.now, seed: Math.random() * 100 });
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private clampIn(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** The point the arena's mirror puts you: across the vertical centre line (the horizontal one when you stand on it). */
  mirrorPoint(owner: Owner, at?: Pt): Pt {
    const f = this.fighter(owner);
    const p = at ?? { x: f.x, y: f.y };
    let cx = this.api.bounds.centerX, cy = this.api.bounds.centerY;
    if (this.api.isInvasion) {
      // A room or a city street is no arena: the mirror is the screen's middle.
      const view = this.api.scene.cameras.main.worldView;
      cx = view.centerX; cy = view.centerY;
    }
    const x = 2 * cx - p.x;
    if (Math.abs(x - p.x) >= REFLECT_MIN_MOVE) return this.clampIn(x, p.y);
    return this.clampIn(p.x, 2 * cy - p.y);
  }

  // ── Who is being reflected ─────────────────────────────────────────────────

  /** The element a side copies: the duel's other fighter, or in Invasion the nearest husk's. */
  foeElement(owner: Owner): string | null {
    let el: string | null = null;
    if (owner === 'npc') el = this.api.playerLive();
    else if (this.api.isInvasion) {
      const p = this.api.player;
      const h = this.nearest(this.targetsOf('player'), p.x, p.y) as (Fighter & { variant?: { elementId?: string } }) | null;
      el = h?.variant?.elementId ?? null;
    } else el = this.api.npcElementId;
    if (!el || el === MIRROR_ELEMENT_ID || el === 'quantum' || !ELEMENT_MAP[el]) return null;
    return el;
  }

  private abilityOn(el: string, key: string): Ability | null {
    return ELEMENT_MAP[el]?.abilities.find((a) => a.displayKey === key) ?? null;
  }

  private upgradesFor(el: string): Record<string, string[]> {
    return { [el]: this.api.npcSelected() === el ? [...this.api.npcUpgrades()] : [] };
  }

  /** Neither held nor recast: it can be cast from somewhere else, or by someone else. */
  private plain(id: string): boolean {
    const tags = abilityTags(id);
    return !tags.includes('hold') && !tags.includes('recast');
  }

  // ── Whose hit, and what it is worth ────────────────────────────────────────

  private has(owner: Owner, id: AltId): boolean { return this.side(owner).alts.includes(id); }
  private isDark(owner: Owner, id: AltId): boolean { return this.has(owner, id) && this.side(owner).dark.has(id); }

  /** 0 up close, 1 at the fractal's full distance. */
  private far(d: number): number { return Phaser.Math.Clamp((d - RAMP_FROM) / (RAMP_TO - RAMP_FROM), 0, 1); }
  private ramp(d: number): number { return 1 + RAMP_GAIN * this.far(d); }

  /** What is left of a click's budget on this foe, spent as it is asked for. */
  private allow(click: Click, victim: Fighter, amount: number, d: number): number {
    const cap = Math.max(8, click.base * (CAP_NEAR + (CAP_FAR - CAP_NEAR) * this.far(d))) * click.share;
    const spent = click.spent.get(victim) ?? 0;
    const n = Math.min(amount, Math.max(0, Math.round(cap - spent)));
    click.spent.set(victim, spent + n);
    return n;
  }

  private onHit(victim: Fighter, amount: number, opts?: DamageOpts): number {
    if (opts?.selfInflicted || Fighter.effectHit) return amount;
    for (const owner of BOTH) {
      if (amount <= 0) break;
      if (!this.isHost(owner)) continue;
      const f = this.fighter(owner);
      if (victim === f) { amount = this.takeHit(owner, amount, opts); continue; }
      if (opts?.netApplied || this.ownHurt > 0 || !this.simulates(owner)) continue;
      if (opts?.source && opts.source !== f) continue;
      if (!this.targetsOf(owner).includes(victim)) continue;
      amount = this.shapeHit(owner, victim, amount, !!(opts?.dot || opts?.fireDot));
    }
    return amount;
  }

  private shapeHit(owner: Owner, victim: Fighter, amount: number, dot: boolean): number {
    const s = this.side(owner);
    const now = this.now;
    const piece = this.pieceNow;
    if (piece && piece.at === now && piece.victim === victim && !dot) {
      this.pieceNow = null;
      return this.allow(piece.click, victim, amount, piece.dist);
    }
    const kind = this.casting ?? (now < s.weakUntil ? 'click' : now < s.stainUntil ? 'stain' : now < s.hitUntil ? 'stolen' : null);
    const click = s.click && now < s.click.until ? s.click : null;
    if (kind === 'click') {
      if (dot) return amount;
      const n = Math.max(1, Math.round(amount * s.weakMult));
      return click ? this.allow(click, victim, n, Math.hypot(victim.x - click.ox, victim.y - click.oy)) : n;
    }
    if (kind === 'stain') return Math.max(1, Math.round(amount * STAIN_DMG));
    if (kind === 'stolen') return this.stolenHit(owner, victim, amount, dot);
    // A copied shot that lands through its own kit's hit test: still the click's.
    if (click?.loose && !dot && now < click.until - CLICK_LIFE_MS + 1200) return this.allow(click, victim, amount, Math.hypot(victim.x - click.ox, victim.y - click.oy));
    return amount;
  }

  /** The stolen ability landed: Symmetry weighs it, Static leaves a charge. */
  private stolenHit(owner: Owner, victim: Fighter, amount: number, dot: boolean): number {
    if (this.has(owner, 'symmetry')) {
      const m = this.mirrorPoint(owner);
      const dark = this.isDark(owner, 'symmetry');
      const near = Math.hypot(victim.x - m.x, victim.y - m.y) <= SYM_R + this.bodyR(victim);
      amount = Math.max(1, Math.round(amount * (near ? (dark ? SYM_DARK : SYM_MULT) : dark ? SYM_AWAY : 1)));
      if (near && !dot) this.addFx('glint', owner, victim.x, victim.y, 20, 260);
    }
    if (this.has(owner, 'static') && !dot) {
      const c = this.side(owner).charged.get(victim);
      if (!c || this.now >= c.until || this.now - (c.until - CHARGE_MS) >= 200) {
        const n = c && this.now < c.until ? c.n : 0;
        this.side(owner).charged.set(victim, { n: Math.min(CHARGE_MAX, n + 1), until: this.now + CHARGE_MS, zapAt: c?.zapAt ?? 0 });
      }
    }
    return amount;
  }

  /** A hit on the Mirror: the pane on its back turns what comes from behind. */
  private takeHit(owner: Owner, amount: number, opts?: DamageOpts): number {
    const b = this.side(owner).back;
    if (!b || this.now >= b.until || b.left <= 0 || opts?.dot || opts?.fireDot || opts?.trueDamage || amount < 2) return amount;
    if (!this.simulates(owner)) return amount;
    const f = this.fighter(owner);
    const foe = this.nearest(this.targetsOf(owner), f.x, f.y);
    const src = opts?.source instanceof Fighter && opts.source !== f ? opts.source : null;
    const sx = opts?.sourceX ?? src?.x ?? foe?.x, sy = opts?.sourceY ?? src?.y ?? foe?.y;
    if (sx === undefined || sy === undefined) return amount;
    const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sy - f.y, sx - f.x) - this.backAngle(owner)));
    if (off > BACK_ARC) return b.dark ? Math.round(amount * BACK_FRONT) : amount;
    b.left--;
    const by = src ?? foe;
    if (by) {
      this.addFx('bolt', owner, f.x, f.y, 6, 220, { tx: by.x, ty: by.y, color: MR.silver });
      this.hurt(owner, by, Math.min(b.dark ? BACK_CAP_DARK : BACK_CAP, amount * (b.dark ? 2 : 1)), f.x, f.y, true);
    }
    this.sfx(owner, 'crystal-chime', f.x, 1.7, 0.7);
    this.send(`mrx-bk:${b.left}:${Math.round(b.until - this.now)}:${b.dark ? 1 : 0}`);
    return 0;
  }

  private backAngle(owner: Owner): number {
    const f = this.fighter(owner), a = this.aimPoint(owner);
    return Math.atan2(f.y - a.y, f.x - a.x);
  }

  /** Damage the kit deals itself (glass, arcs, the reflect), decided on the Mirror's own sim. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, effect = false): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    t.lastDamageOwner = owner;
    this.ownHurt++;
    try {
      const n = Math.max(1, Math.round(base)), opts = { source: this.fighter(owner), sourceX: x, sourceY: y };
      if (effect) Fighter.dealEffect(t, n, opts); else t.takeDamage(n, opts);
    } finally {
      this.ownHurt--;
    }
  }

  // ── Casting someone else's ability ─────────────────────────────────────────

  /**
   * Run `ability.cast` for `owner` aimed at (tx, ty), optionally *from* (fx, fy): the body is
   * moved there for the synchronous call and put straight back, so the physics body never sees it
   * and every position the cast reads (`casterX`, the fighter's x/y) is the branch point. `as` says
   * what its hits count as; only a click's shots may be adopted by the fractal.
   */
  private castAs(owner: Owner, ability: Ability, as: 'click' | 'stain' | 'stolen', tx: number, ty: number, fx: number | null = null, fy: number | null = null): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ox = f.x, oy = f.y;
    const moved = fx !== null && fy !== null && Math.hypot(fx - ox, fy - oy) > 1;
    // A bot has no carried kit: it is the element for the length of the call.
    const el = abilityById(ability.id)?.el;
    const swap = owner === 'npc' && !!el && this.api.npcElementId === MIRROR_ELEMENT_ID && this.simulates('npc');
    if (swap) this.api.applyNpcElement(el);
    if (moved) f.setPosition(fx, fy);
    const was = this.casting;
    this.casting = as;
    this.selfCasting++;
    try {
      const ctx: CastContext = owner === 'player' ? this.api.buildPlayerContext(tx, ty) : this.api.buildNpcContext(tx, ty);
      ability.cast(ctx);
    } catch (err) {
      console.warn('[Mirror] borrowed cast failed', ability.id, err);
    } finally {
      this.selfCasting--;
      this.casting = was;
      if (moved && f.active) f.setPosition(ox, oy);
      if (swap) this.api.applyNpcElement(MIRROR_ELEMENT_ID);
    }
    if (as !== 'click') for (const go of this.api.projectiles.getChildren() as Projectile[]) this.known.add(go);
  }

  // ── Distorted Fractal (click) ──────────────────────────────────────────────

  private clickAbility(owner: Owner): Ability | null {
    const el = this.foeElement(owner);
    return el ? this.abilityOn(el, 'Click') : null;
  }

  private fractalCd(owner: Owner): number {
    const ab = this.clickAbility(owner);
    const slow = this.focus(owner, 'looking-glass') || this.focus(owner, 'gilded') ? SLOW_CLICK : 1;
    if (!ab) return FRACTAL_BARE_CD * slow;
    return Phaser.Math.Clamp(ab.cooldown * FRACTAL_CD_MULT, FRACTAL_MIN_CD, FRACTAL_MAX_CD) * slow;
  }

  clickReady(owner: Owner): boolean { return this.ready(owner, 'click'); }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner)) {
      if (!this.clickReady(owner)) return;
      this.spend(owner, 'click', this.fractalCd(owner));
    }
    this.flare(owner);
    this.avatars[owner]?.play('punch', Math.atan2(ty - f.y, tx - f.x), 220);
    // Their kit comes along, or everything its shots do on a hit is lost.
    const el = this.foeElement(owner);
    if (owner === 'player' && el) this.carry(el, CARRY_MS);
    this.launchFractal(owner, tx, ty, null);
    if (this.now < this.side(owner).awakeUntil && this.simulates(owner)) this.awakeClick(owner, tx, ty);
  }

  /** The awakened self throws the same fractal, from where it stands, at the same spot. */
  private awakeClick(owner: Owner, tx: number, ty: number): void {
    const m = this.mirrorPoint(owner);
    this.api.scene.time.delayedCall(AWAKE_DELAY, () => {
      if (!this.isHost(owner) || !this.alive(this.fighter(owner))) return;
      this.launchFractal(owner, tx, ty, m);
      this.darks[owner]?.play('punch', Math.atan2(ty - m.y, tx - m.x), 220);
      this.send(`mrx-c:${Math.round(m.x)}:${Math.round(m.y)}:${Math.round(tx)}:${Math.round(ty)}`);
    });
  }

  private launchFractal(owner: Owner, tx: number, ty: number, from: Pt | null): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const el = this.foeElement(owner);
    const ab = this.clickAbility(owner);
    const tint = el ? ELEMENT_MAP[el].color : MR.glassLit;
    const x0 = from?.x ?? f.x, y0 = from?.y ?? f.y;
    const ang = Math.atan2(ty - y0, tx - x0);
    this.sfx(owner, 'crystal-shatter', x0, 1.5, 0.3);

    // Everything already flying is not ours to split.
    if (this.now < s.adoptUntil) this.adoptNew(owner);
    for (const go of this.api.projectiles.getChildren() as Projectile[]) this.known.add(go);
    const click: Click = {
      owner, ox: x0, oy: y0, base: 0, spent: new Map(), share: (from ? AWAKE_SHARE : 1) * (this.api.hasUpgrade(owner, 'click') ? 1.3 : 1),
      until: this.now + CLICK_LIFE_MS, loose: false,
    };
    s.click = click;
    let adopted = 0;
    if (ab) {
      s.weakMult = RECAST_NEAR;
      this.castAs(owner, ab, 'click', tx, ty, from?.x ?? null, from?.y ?? null);
      adopted = this.adoptNew(owner);
    }
    if (adopted === 0) {
      // A melee, area or kit-drawn click: a glass fractal carries it, re-casting it at the branches.
      click.base = LOOSE_BASE;
      click.loose = true;
      s.weakUntil = this.now + RECAST_WINDOW_MS;
      const reach = Phaser.Math.Clamp(Math.hypot(tx - x0, ty - y0), 70, 220);
      const recast = ab && el && !movesCaster(el, ab.id) ? ab : null;
      this.spawnShard(owner, click, 0, x0 + Math.cos(ang) * 16, y0 + Math.sin(ang) * 16, ang, tint, recast, reach);
    }
    // A shot that comes out after a wind-up is still the trunk.
    s.adoptUntil = this.now + ADOPT_MS;
  }

  /** Adopt every projectile of `owner`'s side that appeared since the snapshot. Returns how many. */
  private adoptNew(owner: Owner): number {
    const click = this.side(owner).click;
    if (!click) return 0;
    let n = 0;
    const mine = owner === 'player';
    let kits: object[] | null = null;
    for (const go of this.api.projectiles.getChildren() as Projectile[]) {
      if (this.known.has(go)) continue;
      this.known.add(go);
      if (!go.active || go.isFromPlayer !== mine) continue;
      const body = go.body as Phaser.Physics.Arcade.Body | null;
      const vx = body?.velocity.x ?? 0, vy = body?.velocity.y ?? 0;
      const speed = Math.hypot(vx, vy);
      if (speed < 30) continue;
      kits ??= this.api.kitsHolding();
      const all = go.data?.getAll?.() as Record<string, unknown> | undefined;
      const root: Root = {
        p: go, extras: shotExtras(this.api.scene, go), data: all ? { ...all } : null, hit: go.hitOverride,
        found: findShotRecords(kits, go), base: go.damage,
      };
      if (click.base === LOOSE_BASE && click.loose && n === 0) click.base = 0;
      click.base += Math.max(go.damage, go.isHeal ? 0 : 1);
      if (root.found.length) click.loose = true;
      const sp: Split = {
        owner, p: go, root, click, lvl: 0, ox: go.x, oy: go.y, ang: Math.atan2(vy, vx), speed, shed: 0, lx: go.x, ly: go.y, trunk: true, gain: 1, roll: Math.random(),
      };
      this.arm(sp);
      this.splits.push(sp);
      n++;
    }
    // A click that puts out several shots at once shares one budget, and one that shows no damage gets the usual one.
    if (n && click.base <= n) click.base = LOOSE_BASE;
    return n;
  }

  /** Make a piece announce its hits, whatever the copied kit does with them, and keep its damage growing. */
  private arm(sp: Split): void {
    const raw = sp.root.hit;
    sp.p.hitOverride = (t) => {
      if (t instanceof Fighter) this.onPiece(sp.owner, sp.click, sp.lvl, sp.p.x, sp.p.y, t);
      return raw ? raw(t) : false;
    };
    this.weigh(sp);
  }

  private weigh(sp: Split): void {
    if (sp.root.base <= 0 || sp.p.isHeal) return;
    const d = Math.hypot(sp.p.x - sp.click.ox, sp.p.y - sp.click.oy);
    const n = sp.root.base * BRANCH[sp.lvl].dmg * this.ramp(d) * sp.gain;
    sp.p.damage = Math.max(1, Math.floor(n + sp.roll));
  }

  /** A piece of the fractal touches a foe: claim the hit, set off its pane of Stained Glass and any Static. */
  private onPiece(owner: Owner, click: Click, lvl: number, x: number, y: number, t: Fighter): void {
    if (!this.alive(t)) return;
    this.pieceNow = { at: this.now, victim: t, click, dist: Math.hypot(x - click.ox, y - click.oy) };
    if (!this.simulates(owner)) return;
    this.discharge(owner, t);
    if (lvl >= 2 && this.api.hasUpgrade(owner, 'click')) this.stain(owner, lvl === 2 ? 'e' : 'r', x, y, t);
  }

  /** Stained Glass: the third generation carries their E, the fourth their R. Cast for real, from beside the foe. */
  private stain(owner: Owner, slot: 'e' | 'r', x: number, y: number, t: Fighter): void {
    const s = this.side(owner);
    if (this.now < s.stainReady[slot]) return;
    const el = this.foeElement(owner);
    const ab = el ? this.abilityOn(el, slot.toUpperCase()) : null;
    if (!el || !ab) return;
    s.stainReady[slot] = this.now + STAIN_CD[slot];
    const color = this.stainColor(owner, slot);
    this.addFx('stain', owner, t.x, t.y, STAIN_R, 420, { color });
    this.sfx(owner, 'crystal-shatter', x, slot === 'e' ? 1.2 : 0.9, 0.5);
    if (carriable(el, ab)) {
      const a = Math.atan2(t.y - y, t.x - x);
      this.extras.push({ at: this.now, owner, ability: ab, fx: t.x - Math.cos(a) * 34, fy: t.y - Math.sin(a) * 34, tx: t.x, ty: t.y, kind: 'stain' });
      return;
    }
    // One that needs a hold, a body or a resource cannot ride a splinter: its pane just bursts.
    for (const v of this.targetsOf(owner)) if (Math.hypot(v.x - t.x, v.y - t.y) <= STAIN_R + this.bodyR(v)) this.hurt(owner, v, STAIN_BURST, x, y);
  }

  private stainColor(owner: Owner, slot: 'e' | 'r'): number {
    const c = ELEMENT_MAP[this.foeElement(owner) ?? '']?.color ?? MR.gold;
    const hsv = Phaser.Display.Color.ValueToColor(c);
    return Phaser.Display.Color.HSVToRGB((hsv.h + (slot === 'e' ? 0.12 : 0.55)) % 1, 0.75, 1).color as number;
  }

  private liveSplits(owner: Owner): number {
    let n = 0;
    for (const sp of this.splits) if (sp.owner === owner && !sp.trunk) n++;
    for (const s of this.shards) if (s.owner === owner && !s.dead) n++;
    return n;
  }

  /** A split's sheds: side branches at its position, each the copied shot over again. */
  private shedSplit(sp: Split, x: number, y: number): void {
    const next = sp.lvl + 1;
    const spec = BRANCH[next];
    if (!spec || this.liveSplits(sp.owner) >= MAX_SPLITS) return;
    const fan = BRANCH[sp.lvl].fan;
    const speed = Math.max(260, sp.speed);
    const { scene, projectiles } = this.api;
    for (const way of this.ways(sp.owner, sp.shed)) {
      const a = sp.ang + way * fan;
      const cx = x + Math.cos(a) * 8, cy = y + Math.sin(a) * 8;
      const c = cloneProjectile(scene, projectiles, sp.p, cx, cy, a, speed, 1, 0.85);
      if (!c) continue;
      this.known.add(c);
      c.setActive(true).setVisible(true);
      applyShotExtras(c, sp.root.extras);
      if (sp.root.data) for (const [k, v] of Object.entries(sp.root.data)) c.setData(k, v);
      joinShotRecords(scene, sp.root.found, sp.root.p, c, spec.dmg);
      const child: Split = { ...sp, p: c, lvl: next, ox: cx, oy: cy, ang: a, speed, shed: 0, lx: cx, ly: cy, trunk: false, roll: Math.random() };
      this.arm(child);
      this.splits.push(child);
    }
    this.addFx('glint', sp.owner, x, y, 10, 220);
  }

  private tickSplits(): void {
    const b = this.api.bounds;
    for (const s of BOTH) if (this.now < this.side(s).adoptUntil) this.adoptNew(s);
    const keep: Split[] = [];
    // Sheds push onto `this.splits` while it is walked: those are kept as they are, after the walk.
    const list = this.splits;
    const n0 = list.length;
    for (const sp of list.slice(0, n0)) {
      const p = sp.p;
      const gone = !p.scene || !p.active;
      const x = gone ? sp.lx : p.x, y = gone ? sp.ly : p.y;
      const inside = x > b.left && x < b.right && y > b.top && y < b.bottom;
      if (gone) {
        // It hit something (or ran out): every shed still owed bursts right here.
        const owed = BRANCH[sp.lvl].sheds.length;
        if (sp.lvl < 2) sp.shed = Math.min(sp.shed, owed - 1);
        if (inside) while (sp.shed < owed) { sp.shed++; this.shedSplit(sp, x, y); }
        continue;
      }
      sp.lx = x; sp.ly = y;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      // The copied kit may steer it (homing, curves): its branches follow.
      if (v && Math.hypot(v.x, v.y) > 30) sp.ang = Math.atan2(v.y, v.x);
      const pr = this.throughPrism(sp, sp.owner, x, y);
      if (pr) { sp.gain *= pr.dark ? PRISM_GAIN_DARK : PRISM_GAIN; sp.lvl = Math.max(0, sp.lvl - 1); sp.shed = 0; sp.ox = x; sp.oy = y; }
      this.weigh(sp);
      const spec = BRANCH[sp.lvl];
      const d = Math.hypot(x - sp.ox, y - sp.oy);
      while (sp.shed < spec.sheds.length && d >= spec.sheds[sp.shed]) { sp.shed++; this.shedSplit(sp, x, y); }
      if (!sp.trunk && (d >= spec.end || !inside)) {
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
        p.destroy();
        continue;
      }
      keep.push(sp);
    }
    this.splits = [...keep, ...list.slice(n0)];
  }

  private spawnShard(owner: Owner, click: Click, lvl: number, x: number, y: number, ang: number, tint: number, recast: Ability | null, reach: number, gain = 1): void {
    if (lvl > 0 && this.liveSplits(owner) >= MAX_SPLITS) return;
    this.shards.push({ owner, click, lvl, x, y, ox: x, oy: y, ang, shed: 0, dead: false, tint, recast: lvl < RECAST_LEVELS ? recast : null, reach, gain });
  }

  private shedShard(sh: Shard): void {
    const spec = BRANCH[sh.lvl];
    const next = sh.lvl + 1;
    // The copied click, cast again from this branch point along the branch (the first shed of a
    // first-level branch, and both of the trunk's).
    if (sh.recast && (sh.lvl === 0 || sh.shed === 1)) {
      const s = this.side(sh.owner);
      const d = Math.hypot(sh.x - sh.click.ox, sh.y - sh.click.oy);
      s.weakMult = (RECAST_NEAR + (RECAST_FAR - RECAST_NEAR) * this.far(d)) * sh.gain;
      s.weakUntil = this.now + RECAST_WINDOW_MS;
      s.adoptUntil = 0;
      this.castAs(sh.owner, sh.recast, 'click', sh.x + Math.cos(sh.ang) * sh.reach, sh.y + Math.sin(sh.ang) * sh.reach, sh.x, sh.y);
    }
    if (!BRANCH[next]) return;
    for (const way of this.ways(sh.owner, sh.shed)) this.spawnShard(sh.owner, sh.click, next, sh.x, sh.y, sh.ang + way * spec.fan, sh.tint, sh.recast, sh.reach * 0.85, sh.gain);
    this.addFx('glint', sh.owner, sh.x, sh.y, 9, 200);
  }

  private tickShards(dt: number): void {
    const b = this.api.bounds;
    // Sheds push onto the list as it is walked, so walk what is there now.
    for (const sh of [...this.shards]) {
      if (sh.dead) continue;
      const step = BRANCH[sh.lvl].speed * dt;
      sh.x += Math.cos(sh.ang) * step;
      sh.y += Math.sin(sh.ang) * step;
      const pr = this.throughPrism(sh, sh.owner, sh.x, sh.y);
      if (pr) { sh.gain *= pr.dark ? PRISM_GAIN_DARK : PRISM_GAIN; sh.lvl = Math.max(0, sh.lvl - 1); sh.shed = 0; sh.ox = sh.x; sh.oy = sh.y; }
      const spec = BRANCH[sh.lvl];
      const d = Math.hypot(sh.x - sh.ox, sh.y - sh.oy);
      while (sh.shed < spec.sheds.length && d >= spec.sheds[sh.shed]) { sh.shed++; this.shedShard(sh); }
      if (d >= spec.end || sh.x < b.left || sh.x > b.right || sh.y < b.top || sh.y > b.bottom) { sh.dead = true; continue; }
      for (const t of this.targetsOf(sh.owner)) {
        if (Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + 4) continue;
        const from = Math.hypot(sh.x - sh.click.ox, sh.y - sh.click.oy);
        this.onPiece(sh.owner, sh.click, sh.lvl, sh.x, sh.y, t);
        this.pieceNow = null;
        this.hurt(sh.owner, t, this.allow(sh.click, t, spec.glass * this.ramp(from) * sh.gain, from), sh.x, sh.y);
        // A shard that cuts bursts: whatever it still owed sheds here.
        if (sh.lvl < 2) sh.shed = Math.min(sh.shed, spec.sheds.length - 1);
        while (sh.shed < spec.sheds.length) { sh.shed++; this.shedShard(sh); }
        sh.dead = true;
        this.addFx('glint', sh.owner, sh.x, sh.y, 14, 240);
        break;
      }
    }
    this.shards = this.shards.filter((s) => !s.dead);
  }

  // ── Copycat (E) ────────────────────────────────────────────────────────────

  private maxSteals(owner: Owner): number { return this.api.hasUpgrade(owner, 'e') ? 2 : 1; }

  /** The enemy's E / R / F a side may copy, and with Dual Mirage the player may take their mastery ability. */
  copyOptions(owner: Owner): Steal[] {
    const el = this.foeElement(owner);
    if (!el) return [];
    const out: Steal[] = [];
    for (const [slot, key] of [['e', 'E'], ['r', 'R'], ['f', 'F']] as const) {
      const ab = this.abilityOn(el, key);
      if (ab) out.push({ el, id: ab.id, slot });
    }
    const bind = owner === 'player' && !this.api.isInvasion && this.api.hasUpgrade('player', 'e') ? this.api.npcMasteryBind() : null;
    if (bind && getEnhancement(el, bind)) out.push({ el, id: bind, slot: 'c' });
    return out;
  }

  private stealName(st: Steal): string { return abilityById(st.id)?.ability.name ?? getEnhancement(st.el, st.id)?.name ?? st.id; }

  /** The copies that are ordinary abilities (a mastery ability runs on its own kit's clock). */
  private stolenAbilities(owner: Owner): Ability[] {
    return this.side(owner).steals.flatMap((st) => { const a = st.slot === 'c' ? null : abilityById(st.id)?.ability; return a ? [a] : []; });
  }

  private choose(owner: Owner, got: Steal[]): void {
    const s = this.side(owner);
    if (owner === 'player' && this.copyLive) this.goHome();
    s.steals = got;
    this.flare(owner);
    const f = this.fighter(owner);
    if (f) {
      this.addFx('mirror', owner, f.x, f.y - 46, 26, 700);
      this.sfx(owner, 'crystal-chime', f.x, 1.1, 0.6);
    }
  }

  /** Bot (and the replay of a bot's E): copy or use the copy. */
  doE(owner: Owner, tx: number, ty: number): void {
    if (owner !== 'npc' || !this.simulates('npc')) return;
    const s = this.side('npc');
    if (!s.steals.length) {
      const opts = this.copyOptions('npc');
      if (!opts.length) return;
      opts.sort((a, b) => (s.seen.get(b.id) ?? 0) - (s.seen.get(a.id) ?? 0));
      this.choose('npc', opts.slice(0, this.maxSteals('npc')));
      return;
    }
    const el = s.steals[0].el;
    if (!ELEMENT_MAP[el]) return;
    const npc = this.api.npc;
    // Its own upgrades stay on the bot whatever it is wearing, but the kit reads them by slot.
    if (this.api.npcElementId !== el) this.api.applyNpcElement(el);
    const mine = new Set(s.steals.map((st) => st.id));
    const tail = [...mine].every((id) => this.plain(id)) ? NPC_BORROW_PLAIN_MS : NPC_BORROW_MS;
    // The tail: the body is theirs, but only the stolen abilities may go off.
    for (const a of ELEMENT_MAP[el].abilities) if (!mine.has(a.id)) npc.lockAbility(a.id, tail + 200);
    s.npcBorrowUntil = this.now + tail;
    for (const id of mine) npc.castAbility(id, this.api.buildNpcContext(tx, ty));
  }

  // ── Player routing ─────────────────────────────────────────────────────────

  private rawKey(code: number): Phaser.Input.Keyboard.Key | null {
    return this.api.scene.input.keyboard?.addKey(code, false) ?? null;
  }

  private peek(k: Phaser.Input.Keyboard.Key | null): boolean { return !!k && (k as unknown as { _justDown: boolean })._justDown; }

  /** The enemy's mastery ability, while it is one of the copies. */
  private copiedBind(el: string | null): string | null {
    return this.side('player').steals.find((st) => st.slot === 'c' && st.el === el)?.id ?? null;
  }

  private wear(el: string): void {
    this.api.borrowElement(el, [MIRROR_ELEMENT_ID, el], this.upgradesFor(el), this.copiedBind(el));
    this.carrying = el;
  }

  /** Keep their kit running behind the Mirror's own, for `ms` more. */
  private carry(el: string, ms: number): void {
    const s = this.side('player');
    s.carryUntil = Math.max(s.carryUntil, this.now + ms);
    if (this.carrying === el || this.copyLive || s.flat) return;
    this.carrying = el;
    this.api.borrowElement(MIRROR_ELEMENT_ID, [MIRROR_ELEMENT_ID, el], this.upgradesFor(el), this.copiedBind(el));
  }

  /** Become the stolen element, with its key riding on E and the second one's pressed for the player. */
  private goCopy(): void {
    const steals = this.side('player').steals;
    if (!steals.length) return;
    this.wear(steals[0].el);
    const slots = steals.map((st) => st.slot);
    const first = (['e', 'r', 'f', 'c'] as Slot[]).find((k) => slots.includes(k)) ?? 'e';
    this.api.setBorrowKeySwap(first === 'e' ? null : first);
    this.copyLive = true;
    // Picking the copy up counts as using it: copy mode runs from here.
    this.side('player').lastStolenAt = this.now;
  }

  /** E went down on a live copy: line up the second ability's key, and count a mastery ability as used. */
  private pressCopy(): void {
    const steals = this.side('player').steals;
    const slots = steals.map((st) => st.slot);
    if (slots.includes('c')) this.noteStolen('player', STOLEN_MS);
    if (slots.length < 2) return;
    const KC = Phaser.Input.Keyboard.KeyCodes;
    const first = (['e', 'r', 'f', 'c'] as Slot[]).find((k) => slots.includes(k));
    const second = slots.find((k) => k !== first);
    const key = second ? this.rawKey(second === 'r' ? KC.R : second === 'f' ? KC.F : KC.C) : null;
    this.dropPhantom();
    if (key) this.phantom = { key, at: this.now + DUAL_GAP_MS, down: false, fresh: false };
  }

  private setKey(k: Phaser.Input.Keyboard.Key, down: boolean): void {
    const r = k as unknown as { isDown: boolean; isUp: boolean; _justDown: boolean; _justUp: boolean; timeDown: number; timeUp: number };
    r.isDown = down; r.isUp = !down;
    r._justDown = down; r._justUp = !down;
    if (down) r.timeDown = this.now; else r.timeUp = this.now;
  }

  private dropPhantom(): void {
    if (this.phantom?.down) this.setKey(this.phantom.key, false);
    this.phantom = null;
  }

  /** The second copy's key follows E, a moment behind it. */
  private tickPhantom(eDown: boolean): void {
    const ph = this.phantom;
    if (!ph) return;
    if (!ph.down) {
      if (this.now >= ph.at) { this.setKey(ph.key, true); ph.down = ph.fresh = true; }
      return;
    }
    if (!eDown) this.dropPhantom();
  }

  /** Back to the Mirror's own input; the borrowed kit stays carried a while. */
  private goHome(): void {
    this.dropPhantom();
    this.api.setBorrowKeySwap(null);
    this.copyLive = false;
    const carry = this.carrying;
    const s = this.side('player');
    s.carryUntil = Math.max(s.carryUntil, this.now + CARRY_MS);
    this.api.borrowElement(MIRROR_ELEMENT_ID, carry ? [MIRROR_ELEMENT_ID, carry] : [], carry ? this.upgradesFor(carry) : {}, this.copiedBind(carry));
  }

  /** Drop the carried kit entirely. */
  private dropCarry(): void {
    this.dropPhantom();
    this.api.setBorrowKeySwap(null);
    this.copyLive = false;
    this.carrying = null;
    this.api.borrowElement(MIRROR_ELEMENT_ID, [], {});
  }

  routeInput(pointer: Phaser.Input.Pointer): void {
    if (!this.isHost('player')) return;
    const s = this.side('player');
    const p = this.api.player;
    const KC = Phaser.Input.Keyboard.KeyCodes;
    const E = this.rawKey(KC.E), R = this.rawKey(KC.R), F = this.rawKey(KC.F), Q = this.rawKey(KC.Q);
    // A press made for the player last frame that nothing took must not read as theirs.
    if (this.phantom?.fresh) { this.phantom.fresh = false; (this.phantom.key as unknown as { _justDown: boolean })._justDown = false; }
    if (!this.alive(p)) {
      s.flat = null;
      if (this.copyLive || this.carrying) this.dropCarry();
      this.closePicker();
      return;
    }
    const left = pointer.leftButtonDown();
    const clicked = left && !this.prevLeft;
    this.prevLeft = left;

    if (s.flat && !this.tickFlattery(s.flat, clicked || this.peek(E) || this.peek(R) || this.peek(F), !!Q?.isDown)) return;

    if (this.picker) {
      // E (for Copycat) or F (for Alterations) again closes it; a number picks.
      const closer = this.picker.kind === 'copy' ? E : F;
      if (this.peek(closer)) {
        Phaser.Input.Keyboard.JustDown(closer!);
        if (this.picker.got.length) this.choose('player', this.picker.got);
        this.closePicker();
        return;
      }
      this.pickerKeys();
      return;
    }

    // Any other key or a click comes home first, so the Mirror's own kit sees it.
    if (this.copyLive && (clicked || this.peek(R) || this.peek(F) || this.peek(Q))) this.goHome();
    if (this.peek(Q)) { this.flatter(Q!); return; }

    if (this.peek(E)) {
      if (!s.steals.length) {
        Phaser.Input.Keyboard.JustDown(E!);
        this.openPicker('copy');
        this.eDownAt = -1;
        return;
      }
      this.eDownAt = this.now;
      if (!this.copyLive || this.liveOf('player') !== s.steals[0].el) this.goCopy();
      this.pressCopy();
    }
    // Hold E: copy something else. A held stolen ability keeps E while it is ready, so the menu
    // only comes up from a hold when the copy has nothing to charge.
    if (E?.isDown && this.eDownAt >= 0 && this.now - this.eDownAt >= HOLD_PICK_MS) {
      const charging = this.stolenAbilities('player').some((a) => abilityTags(a.id).includes('hold') && p.getCooldownRatio(a.id, a) >= 1)
        || s.steals.some((st) => st.slot === 'c' && abilityTags(st.id).includes('hold'));
      if (!charging) {
        this.eDownAt = -1;
        if (this.copyLive) this.goHome();
        this.openPicker('copy');
        return;
      }
    }
    if (!E?.isDown) this.eDownAt = -1;
    this.tickPhantom(!!E?.isDown);

    // A quiet copy comes home; a long-quiet carried kit is dropped.
    if (this.copyLive && !E?.isDown && !this.phantom && this.now - s.lastStolenAt > COPY_IDLE_MS) this.goHome();
    if (!this.copyLive && this.carrying && this.now > s.carryUntil) this.dropCarry();
  }

  // ── The gilded picker (Copycat / Alterations) ──────────────────────────────

  private openPicker(kind: Picker['kind']): void {
    this.closePicker();
    const owner: Owner = 'player';
    const s = this.side(owner);
    let options: Picker['options'];
    if (kind === 'copy') {
      options = this.copyOptions(owner).map((o, i) => {
        const ab = abilityById(o.id)?.ability;
        const tags = abilityTags(o.id).map((t) => t.toUpperCase());
        return {
          key: `${i + 1}`,
          title: this.stealName(o),
          sub: `their ${o.slot.toUpperCase()}${tags.length ? ` · ${tags.join(' ')}` : ''}${ab && ab.cooldown >= 500 ? ` · ${(ab.cooldown / 1000).toFixed(ab.cooldown < 10000 ? 1 : 0)}s` : ''}`,
          accent: ELEMENT_MAP[o.el]?.color,
        };
      });
      if (!options.length) options = [{ key: '-', title: 'Nothing to reflect', sub: 'no kit in the glass', dim: true }];
    } else {
      const black = this.api.hasUpgrade(owner, 'f');
      options = ALTERATIONS.map((a, i) => {
        const owned = s.alts.includes(a.id), dark = s.dark.has(a.id);
        // Black Mirror: a card you hold shows the side it would turn to.
        if (owned && black) return { key: `${i + 1}`, title: dark ? a.name : a.dark, sub: dark ? `${a.dark} is up:\npick to turn it back` : a.darkDesc, accent: a.accent, dark: !dark };
        return { key: `${i + 1}`, title: a.name, sub: owned ? 'ACTIVE' : a.desc, accent: a.accent, dim: owned };
      });
    }
    this.picker = { kind, openAt: this.now, options, hover: -1, got: [] };
    this.sfx(owner, 'crystal-chime', this.api.player.x, kind === 'copy' ? 0.9 : 1.2, 0.5);
  }

  private closePicker(): void {
    this.picker = null;
    for (const t of this.pickerTexts) t.destroy();
    this.pickerTexts = [];
    this.headerText?.destroy();
    this.headerText = null;
  }

  private cardRects(): Array<{ x: number; y: number; w: number; h: number }> {
    const pk = this.picker;
    if (!pk) return [];
    const n = pk.options.length;
    const w = n <= 3 ? 168 : 138;
    const cx = this.api.width / 2;
    const y = this.api.stripTop() + 40 + CARD_H / 2;
    const total = n * w + (n - 1) * CARD_GAP;
    return pk.options.map((_, i) => ({ x: cx - total / 2 + w / 2 + i * (w + CARD_GAP), y, w, h: CARD_H }));
  }

  private pickerKeys(): void {
    const pk = this.picker;
    if (!pk) return;
    if (this.now - pk.openAt > PICKER_MS) { this.closePicker(); return; }
    if (!this.numKeys.length) {
      const KC = Phaser.Input.Keyboard.KeyCodes;
      for (const c of [KC.ONE, KC.TWO, KC.THREE, KC.FOUR, KC.FIVE, KC.SIX]) {
        const k = this.rawKey(c);
        if (k) this.numKeys.push(k);
      }
    }
    this.numKeys.forEach((k, i) => {
      if (this.picker && i < this.picker.options.length && Phaser.Input.Keyboard.JustDown(k)) this.pick(i);
    });
  }

  private pick(i: number): void {
    const pk = this.picker;
    if (!pk) return;
    const opt = pk.options[i];
    if (!opt || opt.dim && pk.kind === 'alter') { Sfx.play('ui-denied', { volume: 0.3 }); return; }
    const owner: Owner = 'player';
    if (pk.kind === 'copy') {
      const st = this.copyOptions(owner)[i];
      if (!st) { this.closePicker(); return; }
      if (pk.got.some((g) => g.id === st.id)) { Sfx.play('ui-denied', { volume: 0.3 }); return; }
      pk.got.push(st);
      if (pk.got.length < Math.min(this.maxSteals(owner), pk.options.length)) {
        // Dual Mirage: one more.
        opt.dim = true;
        opt.sub = 'COPIED';
        pk.openAt = this.now - 400;
        this.sfx(owner, 'crystal-chime', this.api.player.x, 1.1, 0.5);
        return;
      }
      this.choose(owner, pk.got);
    } else if (this.addAlteration(owner, ALTERATIONS[i].id)) {
      const p = this.api.player;
      p.castAbility(MIRROR_ID.f, this.api.buildPlayerContext(p.x, p.y));
    }
    this.closePicker();
  }

  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isHost('player')) return false;
    const left = pointer.leftButtonDown();
    if (!this.picker) {
      if (this.clickLatch) { if (!left) this.clickLatch = false; return left; }
      return false;
    }
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - cam.scrollX, sy = pointer.worldY - cam.scrollY;
    const rects = this.cardRects();
    const hover = rects.findIndex((r) => Math.abs(sx - r.x) <= r.w / 2 && Math.abs(sy - r.y) <= r.h / 2);
    this.picker.hover = hover;
    if (pointer.rightButtonDown()) { this.closePicker(); this.clickLatch = true; return true; }
    if (left && !this.clickLatch) {
      this.clickLatch = true;
      if (hover >= 0) this.pick(hover);
      else this.closePicker();
    }
    if (!left) this.clickLatch = false;
    return true;
  }

  // ── Positional Reflect (R) ─────────────────────────────────────────────────

  reflectReady(owner: Owner): boolean { return this.ready(owner, 'reflect'); }

  doR(owner: Owner, _tx: number, _ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const from = { x: f.x, y: f.y };
    const to = this.mirrorPoint(owner);
    this.addFx('shatter', owner, from.x, from.y, splashOf(f, 46), 420);
    this.addFx('reform', owner, to.x, to.y, splashOf(f, 46), 420);
    this.sfx(owner, 'crystal-shatter', from.x, 1, 0.7);
    this.flare(owner);
    if (this.api.hasUpgrade(owner, 'r')) s.awakeUntil = this.now + AWAKE_MS;
    const glass = this.focus(owner, 'looking-glass');
    if (glass) {
      const click: Click = { owner, ox: from.x, oy: from.y, base: 40, spent: new Map(), share: 1, until: 0, loose: false };
      for (const end of [from, to]) {
        for (let i = 0; i < GLASS_RING; i++) {
          const a = (i / GLASS_RING) * TAU;
          this.spawnShard(owner, click, 1, end.x + Math.cos(a) * 14, end.y + Math.sin(a) * 14, a, this.api.color(owner, MR.glassDeep), null, 0);
        }
      }
    }
    if (!this.simulates(owner)) return;
    this.spend(owner, 'reflect', this.reflectCd(owner));
    const reflectR = splashOf(f, glass ? GLASS_REFLECT_R : REFLECT_R);
    // Gilded: the glass is for framing, not cutting.
    const cut = glass ? GLASS_REFLECT_DMG : this.focus(owner, 'gilded') ? 0 : REFLECT_DMG;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - from.x, t.y - from.y) <= reflectR + this.bodyR(t)) this.hurt(owner, t, cut, from.x, from.y);
      else if (Math.hypot(t.x - to.x, t.y - to.y) <= reflectR + this.bodyR(t)) this.hurt(owner, t, cut, to.x, to.y);
    }
    f.setPosition(to.x, to.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.reset(to.x, to.y);
  }

  /** The awakened self is solid: a shot at the Mirror that touches it breaks on it. */
  private tickAwake(owner: Owner): void {
    if (this.now >= this.side(owner).awakeUntil || !this.alive(this.fighter(owner))) return;
    const m = this.mirrorPoint(owner);
    for (const p of [...this.api.projectiles.getChildren()] as Projectile[]) {
      if (!p.active || p.isHeal || p.isFromPlayer === (owner === 'player')) continue;
      if (Math.hypot(p.x - m.x, p.y - m.y) > 24) continue;
      this.addFx('glint', owner, p.x, p.y, 14, 240);
      p.setActive(false).setVisible(false);
      (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    }
  }

  // ── Mirror Alterations (F) ─────────────────────────────────────────────────

  alterReady(owner: Owner): boolean { return this.ready(owner, 'alter'); }

  /** Lay an alteration; one already up turns to its other side (Black Mirror). */
  private addAlteration(owner: Owner, id: AltId): boolean {
    const s = this.side(owner);
    if (s.alts.includes(id)) {
      if (!this.api.hasUpgrade(owner, 'f')) return false;
      if (s.dark.has(id)) s.dark.delete(id); else s.dark.add(id);
    } else {
      s.alts.push(id);
      while (s.alts.length > this.maxAlts(owner)) s.dark.delete(s.alts.shift()!);
    }
    if (id === 'twin') s.twin.clear();
    this.spend(owner, 'alter', this.alterCd(owner));
    this.flare(owner);
    const f = this.fighter(owner);
    if (f) { this.addFx('ring', owner, f.x, f.y, 60, 500, { dark: s.dark.has(id) }); this.sfx(owner, 'crystal-chime', f.x, s.dark.has(id) ? 0.7 : 1.4, 0.6); }
    this.sendAlts(owner);
    return true;
  }

  private sendAlts(owner: Owner): void {
    if (owner === 'player') this.send(`mrx-al:${this.side(owner).alts.map((a) => (this.side(owner).dark.has(a) ? `${a}!` : a)).join('.')}`);
  }

  /** Bot: an alteration, picked for the kit it copied. The player's F opens the picker instead. */
  doF(owner: Owner, _tx: number, _ty: number): void {
    if (owner !== 'npc' || !this.simulates('npc')) return;
    const next = this.npcAlteration();
    if (next) this.addAlteration('npc', next);
  }

  private npcAlteration(): AltId | null {
    const s = this.side('npc');
    const plain = this.stolenAbilities('npc').some((a) => this.plain(a.id));
    const order: AltId[] = plain ? ['static', 'twin', 'prism', 'silver', 'invert', 'symmetry'] : ['twin', 'static', 'prism', 'silver', 'symmetry', 'invert'];
    if (s.alts.length < this.maxAlts('npc')) return order.find((a) => !s.alts.includes(a)) ?? null;
    if (!this.api.hasUpgrade('npc', 'f')) return null;
    // The prices it can carry: not health when it is short of it, not a drag towards its target.
    const hurt = this.api.npc.hp < this.api.npc.maxHp * 0.4;
    return s.alts.find((a) => !s.dark.has(a) && (a === 'prism' || a === 'silver' || (!hurt && (a === 'static' || a === 'twin')))) ?? null;
  }

  private theirQ(el: string): Ability | null {
    const def = ELEMENT_MAP[el];
    return def ? withAltUlt(def, this.upgradesFor(el)[el]).abilities.find((a) => a.displayKey === 'Q') ?? null : null;
  }

  /** Which ability ids the alterations apply to right now: the copies, and their ultimate with Copy No Longer. */
  private alteredIds(owner: Owner): string[] {
    const ids = this.stolenAbilities(owner).map((a) => a.id);
    const s = this.side(owner);
    if (s.flat && this.api.hasUpgrade(owner, 'q')) { const q = this.theirQ(s.flat.el); if (q) ids.push(q.id); }
    return ids;
  }

  /** The Fractal focus slows the copies, on the fighter's per-ability cooldowns; and what their ultimate costs us. */
  private syncCooldowns(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!f) return;
    const want = this.isHost(owner) && this.focus(owner, 'fractal') ? this.stolenAbilities(owner).map((a) => a.id) : [];
    for (const id of s.cdTouched) if (!want.includes(id)) f.abilityCooldownMults.delete(id);
    for (const id of want) f.abilityCooldownMults.set(id, FRACTAL_COPY_CD);
    s.cdTouched = new Set(want);
    f.ultCostOf.clear();
    if (!this.isHost(owner)) return;
    const el = s.flat?.el ?? this.foeElement(owner);
    const q = el && !NO_ULT.has(el) ? this.theirQ(el) : null;
    const price = { cooldown: q && f.isChargedUltimate(q) ? q.cooldown : FLATTERY_PLAIN_CD, mult: this.focus(owner, 'looking-glass') ? 1 : FLATTERY_COST };
    f.ultCostOf.set(MIRROR_ID.q, price);
    if (q) f.ultCostOf.set(q.id, price);
  }

  private noteStolen(owner: Owner, ms: number): void {
    const s = this.side(owner);
    s.lastStolenAt = this.now;
    s.carryUntil = Math.max(s.carryUntil, this.now + CARRY_MS);
    s.hitUntil = Math.max(s.hitUntil, this.now + ms);
    // Whatever the last click left in the air stops claiming hits: this one is the stolen ability's.
    s.weakUntil = s.stainUntil = 0;
  }

  /** Every cast either duellist makes passes here (Fighter's `'cast'` event). */
  private onCast(owner: Owner, abilityId: string): void {
    const f = this.fighter(owner);
    // The bot watches what its target uses, to know what is worth copying.
    const other: Owner = owner === 'player' ? 'npc' : 'player';
    if (this.isHost(other)) this.side(other).seen.set(abilityId, (this.side(other).seen.get(abilityId) ?? 0) + 1);
    if (!this.isHost(owner) || this.selfCasting > 0 || !this.simulates(owner)) return;
    const s = this.side(owner);
    const isQ = !!s.flat && abilityId === this.theirQ(s.flat.el)?.id;
    if (isQ) this.flatteryCast(owner, abilityId);
    if (!this.alteredIds(owner).includes(abilityId)) return;
    const found = abilityById(abilityId);
    if (!found) return;
    const ab = found.ability;
    this.noteStolen(owner, isQ ? STOLEN_Q_MS : STOLEN_MS);
    const aim = this.aimPoint(owner);
    const plain = this.plain(abilityId) && !movesCaster(found.el, abilityId);

    if (this.has(owner, 'twin')) this.spendPane(owner, ab, isQ);
    if (this.has(owner, 'prism')) this.layPrism(owner, aim.x, aim.y);
    if (this.has(owner, 'silver')) {
      const dark = this.isDark(owner, 'silver');
      s.back = { left: dark ? 3 : 1, until: this.now + BACK_MS, dark };
      this.send(`mrx-bk:${s.back.left}:${BACK_MS}:${dark ? 1 : 0}`);
    }
    if (this.has(owner, 'invert')) {
      // One that is held, moves you or is a whole form cannot start somewhere else: it pulls instead.
      if (!this.invertible(owner, abilityId)) this.pullAt(owner, aim);
      if (this.isDark(owner, 'invert')) this.drag(f, Math.atan2(aim.y - f.y, aim.x - f.x), Math.min(INVERT_DRAG, Math.hypot(aim.x - f.x, aim.y - f.y)));
    }
    if (this.now < s.awakeUntil && !isQ) {
      const m = this.mirrorPoint(owner);
      if (plain) this.extras.push({ at: this.now + AWAKE_DELAY, owner, ability: ab, fx: m.x, fy: m.y, tx: aim.x, ty: aim.y, kind: 'awake' });
      else this.awakeClick(owner, aim.x, aim.y);
    }
  }

  /** A dark side's price: straight off the bar, so a dash's invincibility or a shield does not pay it. Never lethal. */
  private payHealth(f: Fighter, n: number): void { f.hp = Math.max(Math.min(1, f.hp), f.hp - n); }

  /** Twin Pane: another charge is waiting. Dark: two are, and every cast is paid for in health. */
  private spendPane(owner: Owner, ab: Ability, isQ: boolean): void {
    const f = this.fighter(owner);
    const tw = this.side(owner).twin;
    const max = this.isDark(owner, 'twin') ? 2 : 1;
    const p = tw.get(ab.id) ?? { bank: max, refillAt: 0 };
    if (this.isDark(owner, 'twin')) this.payHealth(f, TRIPLE_COST);
    const wait = isQ ? Q_BANK_MS : ab.cooldown * (f.abilityCooldownMults.get(ab.id) ?? 1);
    if (p.bank > 0) {
      p.bank--;
      if (p.refillAt <= this.now) p.refillAt = this.now + wait;
      f.resetCooldown(ab.id);
      if (isQ) f.ultCharge = Math.max(f.ultCharge, f.ultCost(mirrorElement.abilities[4]));
    }
    tw.set(ab.id, p);
  }

  private tickTwin(owner: Owner): void {
    const max = this.isDark(owner, 'twin') ? 2 : 1;
    for (const [id, tw] of this.side(owner).twin) {
      if (tw.bank >= max || this.now < tw.refillAt) continue;
      tw.bank++;
      tw.refillAt = this.now + (abilityById(id)?.ability.cooldown ?? 5000);
    }
  }

  private layPrism(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const d = Math.min(PRISM_REACH, Math.hypot(tx - f.x, ty - f.y)), a = Math.atan2(ty - f.y, tx - f.x);
    const at = this.clampIn(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d);
    const dark = this.isDark(owner, 'prism');
    this.putPrism(owner, at.x, at.y, dark);
    this.send(`mrx-pr:${Math.round(at.x)}:${Math.round(at.y)}:${dark ? 1 : 0}`);
  }

  private putPrism(owner: Owner, x: number, y: number, dark: boolean): void {
    this.prisms.push({ owner, x, y, born: this.now, until: this.now + PRISM_MS, dark, used: new WeakSet() });
    const mine = this.prisms.filter((p) => p.owner === owner);
    if (mine.length > PRISM_MAX) this.prisms.splice(this.prisms.indexOf(mine[0]), 1);
    this.addFx('glint', owner, x, y, 24, 320);
  }

  private throughPrism(piece: object, owner: Owner, x: number, y: number): Prism | null {
    for (const p of this.prisms) {
      if (p.owner !== owner || p.used.has(piece) || Math.hypot(p.x - x, p.y - y) > PRISM_R) continue;
      p.used.add(piece);
      return p;
    }
    return null;
  }

  /** The Black Prism's price: it splits the other side's shots as well. Run by whoever fired them. */
  private tickPrisms(): void {
    this.prisms = this.prisms.filter((p) => this.now < p.until);
    for (const pr of this.prisms) {
      const foe: Owner = pr.owner === 'player' ? 'npc' : 'player';
      if (!pr.dark || !this.simulates(foe)) continue;
      for (const p of [...this.api.projectiles.getChildren()] as Projectile[]) {
        if (!p.active || p.isHeal || p.isFromPlayer !== (foe === 'player') || pr.used.has(p) || Math.hypot(p.x - pr.x, p.y - pr.y) > PRISM_R) continue;
        pr.used.add(p);
        const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
        if (!v || Math.hypot(v.x, v.y) < 30) continue;
        for (const off of [-0.3, 0.3]) {
          const c = cloneProjectile(this.api.scene, this.api.projectiles, p, p.x, p.y, Math.atan2(v.y, v.x) + off, Math.hypot(v.x, v.y), Math.max(1, Math.round(p.damage * 0.4)), 0.85);
          if (c) { this.known.add(c); pr.used.add(c); }
        }
      }
    }
  }

  // Inversion -------------------------------------------------------------------

  private invertible(owner: Owner, id: string): boolean {
    const found = abilityById(id);
    return !!found && this.plain(id) && !movesCaster(found.el, id) && !(this.side(owner).flat?.form && found.ability.displayKey === 'Q');
  }

  /** `Fighter.mirrorCast`: the stolen cast comes out at the cursor, aimed back at the caster. Dark: from here as well. */
  private invertCast(owner: Owner, ability: Ability, ctx: CastContext): boolean {
    if (this.selfCasting > 0 || !this.isHost(owner) || !this.has(owner, 'invert')) return false;
    if (this.simulates(owner) && !this.alteredIds(owner).includes(ability.id)) return false;
    if (abilityById(ability.id)?.el === MIRROR_ELEMENT_ID || ability.displayKey === 'Click' || !this.invertible(owner, ability.id)) return false;
    const f = this.fighter(owner);
    const d = Math.min(INVERT_REACH, Math.hypot(ctx.targetX - f.x, ctx.targetY - f.y)), a = Math.atan2(ctx.targetY - f.y, ctx.targetX - f.x);
    const at = this.clampIn(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d);
    const dark = this.isDark(owner, 'invert');
    this.addFx('invert', owner, at.x, at.y, 30, 480, { tx: f.x, ty: f.y, dark });
    this.castAs(owner, ability, 'stolen', f.x, f.y, at.x, at.y);
    return !dark;
  }

  private drag(f: Fighter, ang: number, px: number): void {
    const v = px / (DRAG_MS / 1000);
    this.drags.push({ f, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, until: this.now + DRAG_MS });
  }

  private pullAt(owner: Owner, aim: Pt): void {
    const f = this.fighter(owner);
    this.addFx('invert', owner, aim.x, aim.y, 30, 480, { tx: f.x, ty: f.y, dark: this.isDark(owner, 'invert') });
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - aim.x, t.y - aim.y) > INVERT_GRAB + this.bodyR(t)) continue;
      const a = Math.atan2(f.y - t.y, f.x - t.x);
      // Online only the other machine may move its own body.
      if (this.online) this.send(`mrx-pl:${a.toFixed(3)}`);
      else this.drag(t, a, INVERT_PULL);
    }
  }

  private tickDrags(dt: number): void {
    const b = this.api.bounds;
    this.drags = this.drags.filter((d) => this.now < d.until && this.alive(d.f));
    for (const d of this.drags) {
      const r = this.bodyR(d.f);
      d.f.setPosition(Phaser.Math.Clamp(d.f.x + d.vx * dt, b.left + r, b.right - r), Phaser.Math.Clamp(d.f.y + d.vy * dt, b.top + r, b.bottom - r));
    }
  }

  // Static ----------------------------------------------------------------------

  /** Every piece of the click near a charged foe throws its spark into them at once. Spends one charge. */
  private discharge(owner: Owner, t: Fighter): void {
    const s = this.side(owner);
    const c = s.charged.get(t);
    if (!c || c.n <= 0 || this.now >= c.until || this.now < c.zapAt) return;
    const dark = this.isDark(owner, 'static');
    const reach = dark ? ZAP_REACH * 2 : ZAP_REACH;
    const near = this.pieces(owner).filter((p) => Math.hypot(p.x - t.x, p.y - t.y) <= reach).slice(0, ZAP_PIECES);
    if (!near.length) near.push({ x: t.x, y: t.y - 30 });
    c.n--;
    c.zapAt = this.now + ZAP_GAP;
    // From piece to piece and into the foe.
    let at: Pt = near[0];
    for (const p of [...near.slice(1), t]) {
      this.bolt(owner, at, p, dark);
      at = p;
    }
    this.sfx(owner, 'crystal-shatter', t.x, 2, 0.5);
    this.hurt(owner, t, (4 + 3 * near.length) * (dark ? 1.5 : 1), t.x, t.y);
    if (!dark) return;
    if (this.online) this.send(`mrx-st:${ZAP_STUN}`);
    else t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + ZAP_STUN);
    const f = this.fighter(owner);
    this.bolt(owner, t, f, true);
    this.payHealth(f, ZAP_SELF);
  }

  private bolt(owner: Owner, a: Pt, b: Pt, dark: boolean): void {
    this.addFx('bolt', owner, a.x, a.y, 9, 240, { tx: b.x, ty: b.y, color: dark ? 0xb795ff : 0x9ad8ff });
    this.send(`mrx-bo:${[a.x, a.y, b.x, b.y].map(Math.round).join(':')}:${dark ? 1 : 0}`);
  }

  private pieces(owner: Owner): Pt[] {
    const out: Pt[] = [];
    for (const sp of this.splits) if (sp.owner === owner && sp.p.active) out.push({ x: sp.p.x, y: sp.p.y });
    for (const sh of this.shards) if (sh.owner === owner && !sh.dead) out.push({ x: sh.x, y: sh.y });
    return out;
  }

  private tickStatic(owner: Owner): void {
    const s = this.side(owner);
    for (const [t, c] of s.charged) {
      if (!this.alive(t) || this.now >= c.until || c.n <= 0) { s.charged.delete(t); continue; }
      const r = this.isDark(owner, 'static') ? ZAP_NEAR * 2 : ZAP_NEAR;
      if (this.now >= c.zapAt && this.pieces(owner).some((p) => Math.hypot(p.x - t.x, p.y - t.y) <= r)) this.discharge(owner, t);
    }
  }

  /** Casts the kit makes on its own: the awakened self's, and what a Stained Glass pane was carrying. */
  private tickExtras(): void {
    if (!this.extras.length) return;
    const due = this.extras.filter((e) => this.now >= e.at);
    this.extras = this.extras.filter((e) => this.now < e.at);
    for (const e of due) {
      const f = this.fighter(e.owner);
      if (!this.alive(f) || !this.isHost(e.owner)) continue;
      if (e.kind === 'awake') {
        this.darks[e.owner]?.play('punch', Math.atan2(e.ty - e.fy, e.tx - e.fx), 260);
        this.addFx('glint', e.owner, e.fx, e.fy, 26, 260);
      } else this.side(e.owner).stainUntil = this.now + STAIN_MS;
      this.castAs(e.owner, e.ability, e.kind === 'awake' ? 'stolen' : 'stain', e.tx, e.ty, e.fx, e.fy);
      Sfx.ability(e.ability.id, abilityById(e.ability.id)?.el, e.ability.displayKey, { isPlayer: e.owner === 'player', x: e.fx });
      this.send(`mrx-x:${e.ability.id}:${[e.fx, e.fy, e.tx, e.ty].map(Math.round).join(':')}`);
    }
  }

  // ── Biggest Flattery (Q) ───────────────────────────────────────────────────

  private flatteryReady(owner: Owner): boolean {
    const own = mirrorElement.abilities[4];
    return this.fighter(owner).getCooldownRatio(own.id, own) >= 1;
  }

  private payFlattery(owner: Owner): void {
    const f = this.fighter(owner);
    if (f.ultChargeEnabled) f.ultCharge = Math.max(0, f.ultCharge - f.ultCost(mirrorElement.abilities[4]));
  }

  /** The player's Q: put their kit on with the press still down, so their own kit takes it. */
  private flatter(q: Phaser.Input.Keyboard.Key): void {
    const s = this.side('player');
    if (this.api.player.lockRemaining(MIRROR_ID.q) > 0 || !this.flatteryReady('player')) {
      Phaser.Input.Keyboard.JustDown(q);
      Sfx.play('ui-denied', { volume: 0.3 });
      return;
    }
    const el = this.foeElement('player');
    const theirs = el && !NO_ULT.has(el) ? this.theirQ(el) : null;
    if (!el || !theirs) {
      Phaser.Input.Keyboard.JustDown(q);
      this.grandFractal('player');
      return;
    }
    if (this.copyLive) this.goHome();
    this.closePicker();
    const ms = FORM_ULTS[el] ?? 0;
    s.flat = { el, form: ms > 0, cast: false, born: this.now, armUntil: this.now + (WAIT_ULTS[el] ?? FLATTERY_ARM_MS), until: this.now + Math.max(ms, FLATTERY_ARM_MS), ms, charge: this.api.player.ultCharge };
    // An alternate or odd ultimate may sit on a cooldown of its own: the points are the only price here.
    if (!this.api.player.isChargedUltimate(theirs)) this.api.player.resetCooldown(theirs.id);
    this.api.setBorrowKeySwap(null);
    this.wear(el);
    s.carryUntil = this.now + FLATTERY_CARRY_MS;
    this.flare('player');
    this.addFx('mirror', 'player', this.api.player.x, this.api.player.y - 46, 26, 700);
    this.sfx('player', 'crystal-shatter', this.api.player.x, 0.6, 0.9);
  }

  /** Their ultimate really went off. */
  private flatteryCast(owner: Owner, id: string): void {
    const s = this.side(owner);
    const fl = s.flat;
    if (!fl || fl.cast) return;
    fl.cast = true;
    fl.born = this.now;
    fl.until = this.now + (fl.form ? fl.ms : 500);
    s.carryUntil = Math.max(s.carryUntil, fl.until + FLATTERY_CARRY_MS);
    const q = this.theirQ(fl.el);
    // Priced in points by its own kit already, or not at all.
    if (q && q.id === id && !this.fighter(owner).isChargedUltimate(q)) this.payFlattery(owner);
  }

  /** While their ultimate has the keys. Returns true once the Mirror's own input is back. */
  private tickFlattery(fl: Flattery, otherKey: boolean, held: boolean): boolean {
    const s = this.side('player');
    if (this.liveOf('player') !== fl.el) this.wear(fl.el);
    if (!fl.cast && (this.api.player.ultCharge < fl.charge - 1 || (SILENT_ULTS.has(fl.el) && this.now > fl.born))) { const q = this.theirQ(fl.el); if (q) this.onCast('player', q.id); }
    if (!fl.cast) {
      if (this.now <= fl.armUntil || (held && abilityTags(this.theirQ(fl.el)?.id ?? '').includes('hold'))) return false;
      s.flat = null;
      this.goHome();
      if (!WAIT_ULTS[fl.el]) this.grandFractal('player');
      return true;
    }
    if (this.now < fl.until && (fl.form || !otherKey)) return false;
    s.flat = null;
    this.goHome();
    return true;
  }

  /** Nothing to flatter, or it will not work for a copy: ten of the biggest fractal from you, ten from your dark self. */
  private grandFractal(owner: Owner): void {
    const f = this.fighter(owner);
    if (this.simulates(owner)) { this.payFlattery(owner); this.send('mrx-gf'); }
    const el = this.foeElement(owner);
    const m = this.mirrorPoint(owner);
    const click: Click = { owner, ox: f.x, oy: f.y, base: GRAND_BASE, spent: new Map(), share: 1.2, until: this.now + CLICK_LIFE_MS, loose: false };
    for (const p of [{ x: f.x, y: f.y }, m]) {
      this.addFx('shatter', owner, p.x, p.y, 80, 500);
      for (let i = 0; i < GRAND_RAYS; i++) {
        const a = (i / GRAND_RAYS) * TAU;
        this.spawnShard(owner, click, 0, p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, a, ELEMENT_MAP[el ?? '']?.color ?? MR.glassLit, null, 0, 2);
      }
    }
    this.flare(owner);
    this.sfx(owner, 'crystal-shatter', f.x, 0.6, 0.9);
  }

  /** The bot's Q (the player's is routed above; online theirs arrives as a borrowed kit and its own cast). */
  doQ(owner: Owner): void {
    if (owner !== 'npc' || !this.simulates('npc')) return;
    // `castAbility` has paid already: hand it back, and let whichever ultimate goes off charge for itself.
    const npc = this.api.npc;
    npc.ultCharge = Math.max(npc.ultCharge, npc.ultCost(mirrorElement.abilities[4]));
    const el = this.foeElement('npc');
    const theirs = el && !NO_ULT.has(el) ? this.theirQ(el) : null;
    const s = this.side('npc');
    if (el && theirs) {
      const ms = FORM_ULTS[el] ?? 0;
      this.api.applyNpcElement(el);
      s.flat = { el, form: ms > 0, cast: false, born: this.now, armUntil: 0, until: this.now + Math.max(ms, NPC_BORROW_MS), ms, charge: npc.ultCharge };
      if (!npc.isChargedUltimate(theirs)) npc.resetCooldown(theirs.id);
      const aim = this.aimPoint('npc');
      if (npc.castAbility(theirs.id, this.api.buildNpcContext(aim.x, aim.y))) {
        const tail = Math.max(ms, NPC_BORROW_MS);
        s.flat.until = s.npcBorrowUntil = this.now + tail;
        if (!ms) for (const a of ELEMENT_MAP[el].abilities) if (a.id !== theirs.id) npc.lockAbility(a.id, tail + 200);
        return;
      }
      s.flat = null;
      this.api.applyNpcElement(MIRROR_ELEMENT_ID);
    }
    this.grandFractal('npc');
  }

  /** Bot: a stolen cast's tail ends. */
  private tickNpcBorrow(): void {
    const n = this.side('npc');
    if (!this.simulates('npc') || !this.isHost('npc') || !n.npcBorrowUntil || this.now < n.npcBorrowUntil) return;
    n.npcBorrowUntil = 0;
    n.flat = null;
    if (this.api.npcElementId !== MIRROR_ELEMENT_ID) this.api.applyNpcElement(MIRROR_ELEMENT_ID);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.wired) f.mirrorCast = null;
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (!f) continue;
      f.ultCostOf.clear();
      for (const id of this.side(owner).cdTouched) f.abilityCooldownMults.delete(id);
    }
    if (Fighter.mirrorHit === this.hitHook) Fighter.mirrorHit = null;
    for (const sp of this.splits) if (!sp.trunk && sp.p.scene) sp.p.destroy();
    this.dropPhantom();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.splits = [];
    this.shards = [];
    this.extras = [];
    this.prisms = [];
    this.drags = [];
    this.fx = [];
    this.known = new WeakSet();
    this.wired = new Set();
    this.selfCasting = this.ownHurt = 0;
    this.casting = null;
    this.pieceNow = null;
    this.copyLive = false;
    this.carrying = null;
    this.eDownAt = -1;
    this.closePicker();
    this.clickLatch = false;
    this.prevLeft = false;
    this.numKeys = [];
    this.barsMode = '';
    this.t = 0;
    for (const o of BOTH) { this.avatars[o]?.destroy(); this.darks[o]?.destroy(); this.avatars[o] = this.darks[o] = null; }
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.floorGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.floorGfx = this.airGfx = this.hudGfx = null;
    this.closePicker();
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.floorGfx) this.floorGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(23).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner, dark: boolean): BaseAvatar {
    const skin = makeSkinAvatar(this.api.skinId(owner), this.api.scene);
    return skin ?? new MirrorAvatar(this.api.scene, (c) => (dark ? darkGlass(this.api.color(owner, c)) : this.api.color(owner, c)), dark ? 5.4 : 6);
  }

  private ensureAvatars(): void {
    for (const o of BOTH) {
      const want = this.isHost(o);
      if (want && !this.avatars[o]) { this.avatars[o] = this.makeAvatar(o, false); this.darks[o] = this.makeAvatar(o, true); }
      if (!want && this.avatars[o]) { this.avatars[o]?.destroy(); this.darks[o]?.destroy(); this.avatars[o] = this.darks[o] = null; }
    }
  }

  private reflectColor(owner: Owner): number | null {
    const el = (this.borrowing(owner) ? this.liveOf(owner) : null) ?? null;
    const worn = el && el !== MIRROR_ELEMENT_ID ? el : owner === 'player' ? this.carrying : null;
    return worn && worn !== MIRROR_ELEMENT_ID ? ELEMENT_MAP[worn]?.color ?? null : null;
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatars[owner], dk = this.darks[owner];
      if (!av || !dk) continue;
      const f = this.fighter(owner);
      const aim = this.aimPoint(owner);
      const face = Math.atan2(aim.y - (f?.y ?? 0), aim.x - (f?.x ?? 0));
      if (av instanceof MirrorAvatar) av.reflect = this.reflectColor(owner);
      av.setFacing(face);
      av.setMastered(false);
      const a = this.alive(f) ? (f.forceInvisible ? 0 : f.alpha) : 0;
      av.update(delta, f?.x ?? 0, f?.y ?? 0, a);
      // The dark self: always where a reflect would land, moving as you do. Awake, it looks where you aim.
      const m = this.mirrorPoint(owner);
      const awake = this.now < this.side(owner).awakeUntil;
      const flipped = Math.abs(m.x - f.x) > Math.abs(m.y - f.y) ? Math.PI - face : -face;
      dk.setFacing(awake ? Math.atan2(aim.y - m.y, aim.x - m.x) : flipped);
      dk.setMastered(false);
      const onSelf = Math.hypot(m.x - f.x, m.y - f.y) < 40;
      dk.update(delta, m.x, m.y, onSelf ? 0 : a * (awake ? 1 : 0.85));
    }
  }

  /** `BaseAvatar.rigFilter`: the Mirror's glass body always shows; a borrowed kit's rig on it never does. */
  rigVeto(av: BaseAvatar, x: number, y: number): boolean | null {
    if (BOTH.some((o) => av === this.avatars[o] || av === this.darks[o])) return true;
    for (const owner of BOTH) {
      if (!this.borrowing(owner)) continue;
      const f = this.fighter(owner);
      if (f?.active && Math.abs(x - f.x) <= 3 && Math.abs(y - f.y) <= 48) return false;
    }
    return null;
  }

  private wire(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (!f || this.wired.has(f)) continue;
      this.wired.add(f);
      f.on('cast', (id: string) => {
        if (this.fighter(owner) === f) this.onCast(owner, id);
      });
      f.mirrorCast = (ab, ctx) => this.fighter(owner) === f && this.invertCast(owner, ab, ctx);
    }
  }

  private anyHost(): boolean { return BOTH.some((o) => this.isHost(o)); }

  private idle(): boolean {
    if (this.anyHost()) return false;
    return !(this.avatars.player || this.avatars.npc || this.splits.length || this.shards.length || this.fx.length || this.extras.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.airGfx) this.destroyLayers();
      if (Fighter.mirrorHit === this.hitHook) Fighter.mirrorHit = null;
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    Fighter.mirrorHit = this.hitHook;
    this.ensureLayers();
    this.ensureAvatars();
    this.wire();
    this.tickNpcBorrow();
    this.tickPrisms();
    this.tickSplits();
    this.tickShards(dt);
    this.tickExtras();
    this.tickDrags(dt);
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.gilded && this.isHost(owner) && this.focus(owner, 'gilded')) {
        s.gilded = true;
        if (!s.alts.includes('twin')) s.alts.push('twin');
        this.sendAlts(owner);
      }
      if (s.back && (this.now >= s.back.until || s.back.left <= 0)) s.back = null;
      this.tickTwin(owner);
      this.tickStatic(owner);
      this.tickAwake(owner);
      this.syncCooldowns(owner);
    }
    if (this.picker && !this.isHost('player')) this.closePicker();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** Whose whole kit the player's keys are right now: in a form, or setting their ultimate up. */
  private wholeKit(): string | null {
    const fl = this.side('player').flat;
    return fl && (fl.cast ? fl.form : WAIT_ULTS[fl.el]) ? fl.el : null;
  }

  /** The tray: the stolen abilities' names on E, their ultimate's on Q; in a form, the enemy's whole kit. */
  private relabelBars(): void {
    if (!this.isHost('player')) return;
    const s = this.side('player');
    const foe = this.foeElement('player');
    const whole = this.wholeKit();
    const q = foe && !NO_ULT.has(foe) ? this.theirQ(foe) : null;
    const mode = `${whole ?? ''}|${s.steals.map((st) => st.id).join('+')}|${q?.id ?? ''}`;
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    this.api.abilityBars.forEach((bar) => {
      const ab = mirrorElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name, desc = ab.description;
      const theirs = whole ? this.abilityOn(whole, ab.displayKey) : null;
      if (ab.id === MIRROR_ID.q) {
        if (q) { name = q.name; desc = `Biggest Flattery: ${q.description}`; }
      } else if (theirs) { name = theirs.name; desc = theirs.description; } else if (ab.id === MIRROR_ID.e && s.steals.length) {
        name = s.steals.map((st) => this.stealName(st)).join(' + ');
        desc = `Copycat: ${s.steals.map((st) => abilityById(st.id)?.ability.description ?? getEnhancement(st.el, st.id)?.description ?? '').join(' / ')}`;
      }
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
      bar.desc?.setText(desc);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const fg = this.floorGfx!, ag = this.airGfx!, hg = this.hudGfx!;
    fg.clear(); ag.clear(); hg.clear();
    const now = this.now;
    const t = this.t;
    const col = (owner: Owner) => (c: number): number => this.api.color(owner, c);

    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!this.isHost(owner) || !this.alive(f) || f.forceInvisible) continue;
      const s = this.side(owner);
      const m = this.mirrorPoint(owner);
      const awake = Phaser.Math.Clamp((s.awakeUntil - now) / AWAKE_MS, 0, 1);
      drawDarkSeat(fg, m.x, m.y, t, awake > 0 ? 1 : 0, this.reflectReady(owner));
      if (awake > 0) drawAwake(ag, m.x, m.y, t, awake);
      if (this.has(owner, 'symmetry')) {
        const hot = now < s.hitUntil || this.targetsOf(owner).some((v) => Math.hypot(v.x - m.x, v.y - m.y) <= SYM_R + this.bodyR(v));
        drawSymmetry(fg, m.x, m.y, SYM_R, t, this.isDark(owner, 'symmetry'), hot);
      }
      if (s.back) drawBacking(ag, f.x, f.y, this.backAngle(owner), t, s.back.left, s.back.dark, col(owner));
      for (const [v, c] of s.charged) if (this.alive(v)) drawCharge(ag, v.x, v.y, this.bodyR(v), c.n, t, this.isDark(owner, 'static'));
    }
    for (const p of this.prisms) drawPrism(fg, p.x, p.y, t, p.dark, Math.min(1, (now - p.born) / 200, (p.until - now) / 400), col(p.owner));

    // Distorted Fractal: glass shards, and a glint riding every split-off. Stained panes that are ready show their colour.
    const pane = (owner: Owner, lvl: number): number | null => {
      if (lvl < 2 || !this.api.hasUpgrade(owner, 'click')) return null;
      const slot = lvl === 2 ? 'e' : 'r';
      return now >= this.side(owner).stainReady[slot] ? this.stainColor(owner, slot) : null;
    };
    for (const sh of this.shards) {
      const len = (16 - sh.lvl * 2.5) * (1 + 0.35 * this.far(Math.hypot(sh.x - sh.click.ox, sh.y - sh.click.oy)));
      const c = pane(sh.owner, sh.lvl);
      drawGlassShard(ag, sh.x, sh.y, sh.ang, len, 1, col(sh.owner), c ?? sh.tint);
      ag.lineStyle(1.2, c ?? MR.white, c === null ? 0.35 : 0.8);
      ag.lineBetween(sh.x, sh.y, sh.x - Math.cos(sh.ang) * len * 1.6, sh.y - Math.sin(sh.ang) * len * 1.6);
    }
    for (const sp of this.splits) {
      if (!sp.p.active) continue;
      const far = this.far(Math.hypot(sp.p.x - sp.click.ox, sp.p.y - sp.click.oy));
      if (sp.trunk && far <= 0) continue;
      const c = pane(sp.owner, sp.lvl);
      ag.lineStyle(1.5 + far * 1.2, c ?? MR.silver, 0.5 + far * 0.35);
      // Physics moves the shot after this is drawn: keep the ring on it.
      const v = (sp.p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      ag.strokeCircle(sp.p.x + (v?.x ?? 0) / 60, sp.p.y + (v?.y ?? 0) / 60, 6 + far * 4 + Math.sin(t * 20 + sp.ox) * 1.5);
    }

    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const c = col(e.owner);
      switch (e.kind) {
        case 'shatter': drawShatter(ag, e.x, e.y, e.r, k, e.seed, c); break;
        case 'reform': drawShatter(ag, e.x, e.y, e.r, k, e.seed, c, true); break;
        case 'mirror': drawStandingMirror(ag, e.x, e.y, 56, Math.sin(Math.min(1, k) * Math.PI), t, c); break;
        case 'bolt': drawBolt(ag, e.x, e.y, e.tx ?? e.x, e.ty ?? e.y, e.seed + Math.floor(k * 4), e.color ?? MR.silver, 1 - k, e.r); break;
        case 'invert': drawInversion(ag, e.x, e.y, e.tx ?? e.x, e.ty ?? e.y, k, !!e.dark); break;
        case 'stain': drawStain(ag, e.x, e.y, e.r, k, e.seed, e.color ?? MR.gold); break;
        case 'glint':
          ag.fillStyle(MR.white, 0.8 * (1 - k));
          ag.fillCircle(e.x, e.y, e.r * (0.4 + k * 0.6));
          ag.lineStyle(1, MR.silver, 0.8 * (1 - k));
          ag.lineBetween(e.x - e.r * 1.4, e.y, e.x + e.r * 1.4, e.y);
          ag.lineBetween(e.x, e.y - e.r * 1.4, e.x, e.y + e.r * 1.4);
          break;
        case 'ring':
          ag.lineStyle(3, e.dark ? 0x7a4fd0 : c(MR.gold), 0.8 * (1 - k));
          ag.strokeCircle(e.x, e.y, e.r * (0.3 + k));
          ag.lineStyle(1.5, e.dark ? 0x0c0814 : MR.white, 0.7 * (1 - k));
          ag.strokeCircle(e.x, e.y, e.r * (0.25 + k * 0.9));
          break;
      }
    }
    this.drawPicker(hg);
  }

  private drawPicker(hg: Phaser.GameObjects.Graphics): void {
    const pk = this.picker;
    if (!pk) return;
    const rects = this.cardRects();
    if (!rects.length) return;
    const k = Math.min(1, (this.now - pk.openAt) / 180);
    const x0 = rects[0].x - rects[0].w / 2 - 10, x1 = rects[rects.length - 1].x + rects[rects.length - 1].w / 2 + 10;
    const railY = rects[0].y - CARD_H / 2 - 20;
    drawCardRail(hg, x0, x1, railY, k);
    const scene = this.api.scene;
    if (!this.headerText) {
      this.headerText = scene.add.text(0, 0, '', {
        fontFamily: 'Georgia, serif', fontSize: '12px', color: '#fbe7a4', stroke: '#2a1530', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(23.5).setScrollFactor(0);
    }
    const st = this.side('player').steals;
    const header = pk.kind === 'copy'
      ? this.maxSteals('player') > 1 ? `DUAL MIRAGE — choose ${pk.got.length ? 'one more' : 'two'} (1-${pk.options.length} / click)` : 'COPYCAT — choose what to reflect (1-3 / click)'
      : `MIRROR ALTERATIONS${st.length ? ` — ${st.map((x) => this.stealName(x)).join(' + ')}` : ''} (1-6 / click)`;
    if (this.headerText.text !== header) this.headerText.setText(header);
    this.headerText.setPosition((x0 + x1) / 2, railY).setAlpha(k);
    while (this.pickerTexts.length < pk.options.length * 2) {
      const title = this.pickerTexts.length % 2 === 0;
      this.pickerTexts.push(scene.add.text(0, 0, '', {
        fontFamily: title ? 'Georgia, serif' : 'Arial', fontSize: title ? '13px' : '10px',
        color: title ? '#1d2129' : '#3a4250', align: 'center', fontStyle: title ? 'bold' : 'normal',
      }).setOrigin(0.5).setDepth(23.5).setScrollFactor(0));
    }
    pk.options.forEach((o, i) => {
      const r = rects[i];
      const drop = Phaser.Math.Clamp((this.now - pk.openAt - i * 40) / 200, 0, 1);
      drawOrnateCard(hg, r.x, r.y, r.w, r.h, this.t, { hover: pk.hover === i, dim: o.dim, accent: o.accent, drop });
      const lift = (1 - drop) * 12 + (pk.hover === i ? 3 : 0);
      if (o.dark) drawDarkCard(hg, r.x, r.y - lift, r.w, r.h, this.t, drop);
      const title = this.pickerTexts[i * 2], sub = this.pickerTexts[i * 2 + 1];
      const tt = `${o.key}  ${o.title}`;
      if (title.text !== tt) title.setText(tt);
      if (sub.text !== o.sub) sub.setText(o.sub);
      title.setScale(Math.min(1, (r.w - 24) / Math.max(1, title.width)));
      title.setColor(o.dark ? '#d9c6ff' : '#1d2129');
      sub.setColor(o.dark ? '#b9a3e6' : '#3a4250');
      title.setPosition(r.x, r.y - 14 - lift).setAlpha(drop * (o.dim ? 0.6 : 1));
      sub.setPosition(r.x, r.y + 12 - lift).setAlpha(drop * (o.dim ? 0.6 : 1));
    });
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isHost('player') || this.liveOf('player') !== MIRROR_ELEMENT_ID) return;
    const p = this.api.player;
    if (!this.alive(p) || this.picker) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { rKey, fKey } = this.api;
    if (pointer.leftButtonDown() && !this.clickLatch && this.clickReady('player')) p.castAbility(MIRROR_ID.click, ctx());
    if (just(rKey)) {
      if (this.reflectReady('player')) p.castAbility(MIRROR_ID.r, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(fKey)) {
      if (this.alterReady('player')) this.openPicker('alter');
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
  }

  /** The enemy ability standing on one of the Mirror's cards right now: Copycat's, their ultimate, or their whole kit in a form. */
  borrowedOn(abilityId: string): Ability | null {
    if (!this.isHost('player')) return null;
    const own = mirrorElement.abilities.find((a) => a.id === abilityId);
    if (!own) return null;
    const s = this.side('player');
    if (own.id === MIRROR_ID.q) { const el = s.flat?.el ?? this.foeElement('player'); return el && !NO_ULT.has(el) ? this.theirQ(el) : null; }
    const whole = this.wholeKit();
    if (whole) return this.abilityOn(whole, own.displayKey);
    return own.id === MIRROR_ID.e ? this.stolenAbilities('player')[0] ?? null : null;
  }

  /** Twin Pane: the copy holds more charges on top of its cooldown. */
  getCharges(abilityId: string, time: number): AbilityCharges | null {
    if (abilityId !== MIRROR_ID.e || !this.isHost('player') || !this.has('player', 'twin')) return null;
    const ab = this.borrowedOn(abilityId);
    if (!ab) return null;
    const extra = this.isDark('player', 'twin') ? 2 : 1;
    const tw = this.side('player').twin.get(ab.id) ?? { bank: extra, refillAt: 0 };
    const p = this.api.player;
    const cd = p.getCooldownRatio(ab.id, ab);
    const ready = cd >= 1;
    const bank = 1 - Phaser.Math.Clamp((tw.refillAt - time) / Math.max(1, ab.cooldown), 0, 1);
    return { have: (ready ? 1 : 0) + tw.bank, max: 1 + extra, next: !ready ? cd : tw.bank < extra ? bank : 0 };
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isHost('player')) return null;
    const s = this.side('player');
    const p = this.api.player;
    const own = mirrorElement.abilities.find((a) => a.id === abilityId);
    if (!own) return null;
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    // Charge is read off the Mirror's own Q definition: while a borrowed kit is live, the fighter's
    // element is theirs, and a lookup by id would find nothing and call the card ready.
    if (abilityId === MIRROR_ID.q) return s.flat?.form && s.flat.cast ? Phaser.Math.Clamp((s.flat.until - time) / s.flat.ms, 0, 1) : p.getCooldownRatio(own.id, own);
    const whole = this.wholeKit();
    if (whole) {
      const theirs = this.abilityOn(whole, own.displayKey);
      return theirs ? p.getCooldownRatio(theirs.id, theirs) : 1;
    }
    switch (abilityId) {
      case MIRROR_ID.click: return r('click', this.fractalCd('player'));
      case MIRROR_ID.e: return Math.min(1, ...this.stolenAbilities('player').map((a) => p.getCooldownRatio(a.id, a)));
      case MIRROR_ID.r: return r('reflect', this.reflectCd('player'));
      case MIRROR_ID.f: return r('alter', this.alterCd('player'));
    }
    return null;
  }

  /** Online pseudo-casts, all `mrx-`. They describe the sender's Mirror — our npc. Every x is mirrored on arrival. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mrx-')) return false;
    const [head, ...rest] = id.split(':');
    const num = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    switch (head) {
      // Its alterations, and which are dark: Inversion turns the casts we replay for it.
      case 'mrx-al': {
        const list = (rest[0] ?? '').split('.').filter(Boolean);
        s.alts = list.map((a) => a.replace('!', '') as AltId);
        s.dark = new Set(list.filter((a) => a.endsWith('!')).map((a) => a.slice(0, -1) as AltId));
        break;
      }
      case 'mrx-gf': this.grandFractal('npc'); break;
      case 'mrx-c': this.launchFractal('npc', this.mx(num(2)), num(3), { x: this.mx(num(0)), y: num(1) }); break;
      case 'mrx-pr': this.putPrism('npc', this.mx(num(0)), num(1), num(2) === 1); break;
      case 'mrx-bk': s.back = { left: num(0), until: this.now + num(1), dark: num(2) === 1 }; break;
      case 'mrx-bo': this.addFx('bolt', 'npc', this.mx(num(0)), num(1), 9, 240, { tx: this.mx(num(2)), ty: num(3), color: num(4) ? 0xb795ff : 0x9ad8ff }); break;
      // Done to our own body, which only we may move or stop.
      case 'mrx-pl': this.drag(this.api.player, Math.PI - num(0), INVERT_PULL); break;
      case 'mrx-st': this.api.player.stunnedUntil = Math.max(this.api.player.stunnedUntil, Date.now() + Phaser.Math.Clamp(num(0), 0, 1000)); break;
      case 'mrx-x': {
        const found = abilityById(rest[0]);
        if (found) this.castAs('npc', found.ability, 'stolen', this.mx(num(3)), num(4), this.mx(num(1)), num(2));
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every read kit-side and side-effect free:
  //   Copycat → Alterations: once it has copied, it spends F on alterations suited to the copy
  //     (`npcAlteration`), then turns the ones whose price it can carry to their dark side.
  //   Static → click: with a charge on the target the click comes before anything else.
  //   Prism → click: a click is aimed through its own prism when that lies on the way (`npcPrismAim`).
  //   Symmetry → Copycat: it holds the copy for when its target is by its dark self, and stands
  //     where the dark self covers them (`npcSymmetrySpot`).
  //   Silver Backing: with a pane up it lets a hit come from behind by reflecting past its target.
  //   Awakened Reflection → everything: it reflects with the copy ready, then uses it and the click.
  //   Distorted Fractal: the pieces grow with distance, so it fights from `npcFractalBand`.
  //   Copycat's choice: the abilities it has seen the target use most.

  /** The range band the fractal does best from. */
  npcFractalBand(): { min: number; max: number } { return { min: 240, max: 400 }; }

  /** A prism of its own standing between it and its target. */
  npcPrismAim(t: Fighter): Pt | null {
    const n = this.api.npc;
    const d = Math.hypot(t.x - n.x, t.y - n.y) || 1;
    for (const p of this.prisms) {
      if (p.owner !== 'npc') continue;
      const along = ((p.x - n.x) * (t.x - n.x) + (p.y - n.y) * (t.y - n.y)) / d;
      if (along < 40 || along > d + 40) continue;
      if (Math.abs((p.x - n.x) * (t.y - n.y) - (p.y - n.y) * (t.x - n.x)) / d < 60) return { x: p.x, y: p.y };
    }
    return null;
  }

  /** Symmetry is on: where to stand for the dark self to cover the target, or null when it does already. */
  npcSymmetrySpot(t: Fighter): Pt | null {
    if (!this.has('npc', 'symmetry')) return null;
    const m = this.mirrorPoint('npc');
    if (Math.hypot(t.x - m.x, t.y - m.y) < SYM_R) return null;
    return this.mirrorPoint('npc', { x: t.x, y: t.y });
  }

  private npcCharged(t: Fighter): boolean {
    const c = this.side('npc').charged.get(t);
    return !!c && c.n > 0 && this.now < c.until;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const stolen = this.stolenAbilities('npc');
    const stolenReady = stolen.some((a) => b.self.getCooldownRatio(a.id, a) >= 1);
    const awake = this.now < s.awakeUntil;
    const click = (): string | null => { const p = this.npcPrismAim(tgt); return cast(MIRROR_ID.click, p?.x ?? b.aimX, p?.y ?? b.aimY); };

    // The target changed element (a swap, a new round's husk): copy what is there now.
    if (s.steals.length && this.foeElement('npc') && s.steals[0].el !== this.foeElement('npc')) s.steals = [];
    if (this.npcCharged(tgt) && this.clickReady('npc') && b.dist < 420) { const c = click(); if (c) return c; }

    const spot = this.npcSymmetrySpot(tgt);
    if (!b.skipSpecials) {
      if (!s.steals.length && this.copyOptions('npc').length) { const c = cast(MIRROR_ID.e); if (c) return c; }
      if (s.steals.length && this.alterReady('npc') && this.npcAlteration()) { const c = cast(MIRROR_ID.f); if (c) return c; }
      if (this.flatteryReady('npc') && b.dist < 420) { const c = cast(MIRROR_ID.q, tgt.x, tgt.y); if (c) return c; }
      if (this.reflectReady('npc')) {
        const m = this.mirrorPoint('npc');
        const far = Math.hypot(m.x - tgt.x, m.y - tgt.y);
        // Looking Glass: the reflect is the attack, whenever either end of it is on them.
        if (this.focus('npc', 'looking-glass') && Math.min(b.dist, far) < GLASS_REFLECT_R) { const c = cast(MIRROR_ID.r); if (c) return c; }
        // Awakened: worth it whenever there is something for two of them to use.
        if (this.api.hasUpgrade('npc', 'r') && stolenReady && far < 460) { const c = cast(MIRROR_ID.r); if (c) return c; }
        if (b.hpRatio < 0.45 && b.dist < 180 && far > b.dist + 150) { const c = cast(MIRROR_ID.r); if (c) return c; }
        // Flank: the mirror image is right beside them. A pane on the back wants them behind it.
        if (b.dist > 380 && far < 140) { const c = cast(MIRROR_ID.r); if (c) return c; }
      }
      if (stolenReady && b.dist < 420 && (!spot || awake || b.self.hp < b.self.maxHp * 0.3 || Math.random() < 0.25)) {
        const c = cast(MIRROR_ID.e, b.aimX, b.aimY);
        if (c) return c;
      }
    }

    const band = this.npcFractalBand();
    if (spot && stolenReady && Math.hypot(spot.x - tgt.x, spot.y - tgt.y) > 150) b.moveToward(spot.x, spot.y, 40);
    else if (b.dist > band.max) b.moveToward(tgt.x, tgt.y, band.max - 20);
    else if (b.dist < band.min) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    }

    if (this.clickReady('npc') && b.dist < band.max + 140) return click();
    return null;
  }
}
