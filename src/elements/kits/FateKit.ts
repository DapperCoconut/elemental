import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import type { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import type { CustomStatus } from './StatusHudKit';
import { BaseAvatar, TAU } from './ElementVisuals';
import {
  ArmGesture, CardTones, FATE, FateAura, FateAvatar, FateColorFn, FateFx,
  HOUSE_TONES, NPC_TONES, Suit, fateCardLayered, fatePlayingCard, suitGlyph, suitInk, tonesFor,
} from './FateVisuals';
import {
  BLESSED_HEAL, CARD_MODS, CardModId, DECK_BY_ID, FATE_DECKS, FateDeckDef, LASTING_USES, MOD_BY_ID, SHARP_MULT, TWIN_DELAY_MS, rollMods,
} from './FateCards';
import { FatePicker } from './FatePicker';
import { FateWeaver } from './FateWeaver';
import {
  CLOVER_COLORS, CloverKind, WeaverAvatar, drawClover, drawCloverLeaf, drawCutter, drawFateBar, drawLuckButton, drawModBadges,
} from './WeaverVisuals';

// Stub context passed to castAbility() so that cast() calls become no-ops.
// FateKit handles the real logic itself; cast() just needs to not throw.
const FATE_STUB_CTX: CastContext = new Proxy({} as CastContext, {
  get: (_t, _k) => () => {},
});

// ── Card catalogue ────────────────────────────────────────────────────────────

export type FateCardType =
  | 'laser' | 'burst' | 'barrier' | 'explosion' | 'infect'
  | 'coin' | 'heal' | 'buff' | 'lightning'
  | 'boomerang' | 'slash' | 'phase' | 'striker'
  | 'pulse' | 'chill' | 'chain' | 'emperor';

export interface FateCardDef {
  type: FateCardType;
  name: string;
  emoji: string;
  color: number;
  blurb: string;
}

export const FATE_CARD_DEFS: FateCardDef[] = [
  { type: 'laser',     name: 'Laser',     emoji: '🔴', color: 0xff3333, blurb: '15 dmg hitscan laser' },
  { type: 'burst',     name: 'Burst',     emoji: '💥', color: 0xff8800, blurb: '5× 7 dmg cone blast' },
  { type: 'barrier',   name: 'Barrier',   emoji: '🛡️', color: 0x4488ff, blurb: '18× 5 dmg ring + 1 shield' },
  { type: 'explosion', name: 'Explosion', emoji: '💣', color: 0xcc2222, blurb: '20 dmg AoE bomb' },
  { type: 'infect',    name: 'Infect',    emoji: '☠️', color: 0x55cc55, blurb: '3× 6 dmg + poison' },
  { type: 'coin',      name: 'Coin',      emoji: '🪙', color: 0xffcc00, blurb: 'Reflects bullets ×2 dmg' },
  { type: 'heal',      name: 'Heal',      emoji: '💚', color: 0x44dd88, blurb: '12 orbs, 10 HP each' },
  { type: 'buff',      name: 'Buff',      emoji: '💪', color: 0xdd88ff, blurb: '+20% spd/dmg/DR (8s)' },
  { type: 'lightning', name: 'Lightning', emoji: '⚡', color: 0xffee44, blurb: '20 dmg + 2s stun' },
  { type: 'boomerang', name: 'Boomerang', emoji: '🪃', color: 0xb87333, blurb: 'Orbits you 3s, 15 dmg on hit' },
  { type: 'slash',     name: 'Slash',     emoji: '⚔️', color: 0x8b0000, blurb: 'Close red slash, 15 dmg' },
  { type: 'phase',     name: 'Phase',     emoji: '💨', color: 0x00c2c7, blurb: 'Dash at cursor, 10 dmg through' },
  { type: 'striker',   name: 'Striker',   emoji: '⚫', color: 0x333344, blurb: 'Very slow black shot, 35 dmg' },
  { type: 'pulse',     name: 'Pulse',     emoji: '🌀', color: 0x00a3ff, blurb: '10 dmg AoE + knockback' },
  { type: 'chill',     name: 'Chill',     emoji: '❄️', color: 0xa8e6ff, blurb: 'Snowball: 5 dmg + big 50% slow' },
  { type: 'chain',     name: 'Chain',     emoji: '🔗', color: 0x7b2ff7, blurb: '10 dmg chaining lightning' },
  { type: 'emperor',   name: 'Emperor',   emoji: '👑', color: 0xffffff, blurb: '12× 3 dmg bullet volley (rare)' },
];
const DEF_BY_TYPE = new Map<FateCardType, FateCardDef>(FATE_CARD_DEFS.map((d) => [d.type, d]));

const ALL_CARD_TYPES: FateCardType[] = FATE_CARD_DEFS.map((d) => d.type);

const ATTACK_TYPES: FateCardType[] = [
  'laser', 'burst', 'barrier', 'explosion', 'infect', 'lightning',
  'boomerang', 'slash', 'phase', 'striker', 'pulse', 'chill', 'chain', 'emperor',
];
const BASE_DMG: Record<FateCardType, number> = {
  laser: 15, burst: 7, barrier: 5, explosion: 20, infect: 6,
  coin: 0, heal: 10, buff: 0, lightning: 20,
  boomerang: 15, slash: 15, phase: 10, striker: 35,
  pulse: 10, chill: 5, chain: 10, emperor: 3,
};

// Emperor is 10× rarer than any other card, except in a deck (Click+), which sets its own odds.
const EMPEROR_RARITY = 10;

/** Damage one card has to rack up to tick the "Big Hand" mastery requirement. */
const BIG_HAND_THRESHOLD = 50;
/** How long a card's damage keeps counting toward Big Hand after it is played. */
const LEDGER_WINDOW_MS = 10000;

/** Throws a fresh card survives before it is shredded to nothing. */
export const CARD_USES = 3;

export const BASE_HAND_SIZE = 3;
export const DRAW_INTERVAL_MS = 5000;

// ── E: Side Shuffle ──
export const SHUFFLE_DIST = 160;
const SHUFFLE_MS = 190;
const SHUFFLE_TRAIL_CARDS = 5;
const TRAIL_LIFE_MS = 2600;
const TRAIL_HIT_R = 22;

// ── R: Dice of Doom ──
/** How long the die tumbles above the head before its face can be read (and used). */
const DIE_ROLL_MS = 520;
/** Pixels above the caster's centre the held die floats at. */
const DIE_LIFT = 62;
const DIE_SIZE = 20;
/** Within this many px of the held die, a press grabs it rather than throwing a card. */
const DIE_GRAB_R = 22;
/** A grab that travels less than this before release is a click, not a drag. */
const DIE_DRAG_MIN = 16;
/** Stars a card type can carry; each is +STAR_POWER to everything it does. */
export const MAX_STARS = 3;
export const STAR_POWER = 0.15;
export const DIE_CLICK_MS = 5000;

/** What each face does when clicked, held and launched — also the HUD hint under the hand. */
export const DIE_FACES: { click: string; held: string; launch: string }[] = [
  { click: 'Glyph the card: double effect', held: '+15% damage', launch: '32 dmg die' },
  { click: 'Repair the card to full uses', held: '+3 HP/s regen', launch: '18 dmg, heals you 18' },
  { click: '+50% speed for 5s', held: '+15% speed', launch: '18 dmg + 40% slow' },
  { click: '25% shorter cooldowns for 5s', held: '10% shorter cooldowns', launch: '18 dmg, −3s cooldowns on hit' },
  { click: '25% dodge for 5s', held: '10% dodge', launch: '3 dice × 6, each hit banks a dodge' },
  { click: 'Star the card type (+15% forever)', held: 'Star boosts doubled', launch: 'Very slow 55 dmg die' },
];

/** R+ Loaded Dice: hold R this long and it stops being a throw; then the face climbs one per step. */
const LOAD_AFTER_MS = 220;
export const LOAD_STEP_MS = 500;

// ── E+: Card Cutter ──
const CUTTER_DMG = 6;
const CUTTER_TURN_MS = 320;

// ── F: Clover Cleave ──
export const CLOVER_MS = 5000;
const LEAF_DMG = 5;
export const LEAF_ORBIT_R = 58;
const LEAF_SIZE = 20;
/** Damage you have to deal to one enemy inside the timer for it to become theirs. */
export const CLOVER_PASS_DMG = 25;
const CLOVER_BAD = 0.5;
const CLOVER_JACKPOT = 0.1;
const CLOVER_STATS: Record<CloverKind, { deal: number; take: number; speed: number; cd: number; ms: number; regen: number }> = {
  good: { deal: 1.3, take: 0.75, speed: 1.3, cd: 0.75, ms: 8000, regen: 0 },
  bad: { deal: 0.75, take: 1.3, speed: 0.75, cd: 1.3, ms: 8000, regen: 0 },
  jackpot: { deal: 1.75, take: 0.5, speed: 1.6, cd: 0.5, ms: 10000, regen: 5 },
};

// ── Mastery passive: Force the Hand of Fate ──
const LUCK_MAX = 100;
/** Luck poured out per second while the button (or right-click) is held. */
const POUR_PER_S = 34;
const LUCK = { draw: 3, die: [14, 9, 5], miss: 30, missHeld: 25, badOnFoe: 12, badOnMe: 22 };
const LUCK_CRIT_PER = 0.002;
const LUCK_CRIT_COST = 12;
/** How much has to be poured out before the good things are promised. */
const STAKE_HIGH = 0.6;
const STAKE_FULL = 0.99;
const MOD_CHANCE = 0.06;

// ── Q: All In! ──
/** Each wagered card is worth this much, plus ALL_IN_PER_USE for every throw left on it. */
export const ALL_IN_PER_CARD = 20;
export const ALL_IN_PER_USE = 6;

// Focuses
/** Snake Eyes: a die that lands is rolled again, this many times a cast. */
const SNAKE_REROLLS = 3;
const SNAKE_CARD_USES = 2;
/** Hexer: clover that lands on somebody stays on them, and gets there sooner. */
const HEX_FOE_MULT = 1.5;
const HEX_LEAF_MULT = 1.6;
const HEX_PASS_DMG = 15;
const HEX_TRAIL_CARDS = 3;
/** High Stakes: win and the wager comes back; lose and it costs blood too. */
const STAKES_RADIUS = 70;
const STAKES_LOSS_HP = 30;
const STAKES_DRAW_MS = 7000;

/** Q+ Never Quit!: what each second of holding is worth, and what it costs in size. */
export const HOLD_MULT_PER_S = 0.4;
export const HOLD_SHRINK_PER_S = 0.25;
const HOLD_MIN_SIZE = 0.25;

interface FateCard {
  type: FateCardType;
  /** Throws left before the card is destroyed. Starts at CARD_USES; a die rolled 2 repairs it back to full. */
  uses: number;
  /** Throws made with it so far — drives how shredded the card art is. */
  wear: number;
  /** Fixed per card so its tears stay put frame to frame instead of shimmering. */
  seed: number;
  /** Glyph-enhanced (Dice of Doom face 1): double effect for every throw it has left. */
  enchanted: boolean;
  /** Mastery: what luck has written on it, for every throw it has left. */
  mods: CardModId[];
}

/** `dodge` is additive chance rather than a multiplier — see `dodgeChanceFor`. */
type FateModStat = 'dmgTaken' | 'dmgDealt' | 'speed' | 'cd' | 'dodge';
interface FateMod { stat: FateModStat; mult: number; until: number; key?: string }

/** Clover or plague on a body that is not one of the two duellists (husks, foes of the mine). */
interface FateBodyMod { inc: number; out: number; until: number; key: string }

/** F: four leaves and a five-second clock. Which way it goes is settled when it is cast. */
interface FateClover {
  owner: 'player' | 'npc';
  kind: CloverKind;
  endsAt: number;
  dealt: Map<Fighter, number>;
  /** Whoever has taken enough damage for it to be their problem (or their luck). */
  passedTo: Fighter | null;
  spin: number;
  hitAt: Map<Fighter, number>;
}

/** A clover that has landed, riding over the head of whoever got it. */
interface FateCloverMark { kind: CloverKind; until: number; regen: number }

/** A red card on its way to somebody: Card Cutter, Crimson cards, and the Fateweaver's passed-over three. */
interface FateCutter {
  owner: 'player' | 'npc'; x: number; y: number; ang: number; spin: number; speed: number; dmg: number; goAt: number; expiresAt: number;
}

interface FateLuck { luck: number; stake: number; pouring: boolean }

/**
 * Everything below is pure data — no sprites. Fate's world objects are repainted from scratch
 * every frame in `drawWorld` so a coin can turn, a wheel can spin and a slot machine's reels can
 * roll. A tweened Arc can do none of those things.
 */
interface FateHealOrb {
  x: number; y: number;
  owner: 'player' | 'npc';
  expiresAt: number;
  amount: number;
  /** Own beat, so a scattered field of orbs doesn't pulse in lockstep. */
  phase: number;
}

interface FateCoinToken {
  x: number; y: number;
  vy: number;
  risingUntil: number;
  expiresAt: number;
  owner: 'player' | 'npc';
  pairId: number;
  /** Big Hand ledger the coin's reflected damage is credited to (0 = untracked). */
  ledgerId: number;
}

/** E: one face-down card dropped along a Side Shuffle — a decoy that pays out if it is shot. */
interface FateTrailCard {
  x: number; y: number;
  owner: 'player' | 'npc';
  angle: number;
  expiresAt: number;
  bornAt: number;
}

/** R: the die above a caster's head, from the roll until it is clicked or launched. */
interface FateHeldDie {
  face: number;
  rolledAt: number;
  /** When the tumble stops and the face counts. */
  settleAt: number;
  /** NPC only: when the bot commits to a use of it. */
  decideAt: number;
  /** Snake Eyes: fresh rolls this cast still has in it. */
  rerolls: number;
  /** A whole bar of luck: two of them came up, and this one has a twin still to spend. */
  pair?: boolean;
  /** R+ Loaded Dice: being turned up by hand since this moment. */
  loadingSince?: number;
}

/** R: a launched die. Kit-managed so it can tumble and carry its face's on-hit rider. */
interface FateDieShot {
  x: number; y: number;
  vx: number; vy: number;
  owner: 'player' | 'npc';
  face: number;
  dmg: number;
  size: number;
  spin: number;
  expiresAt: number;
  rerolls: number;
}

interface FateAllIn {
  owner: 'player' | 'npc';
  activatesAt: number;
  /** Total orbit window, so the wheel can show how close the bet is to coming due. */
  orbitMs: number;
  orbitAngle: number;
  x: number; y: number;
  radius: number;
  baseRadius: number;
  /** Damage it deals on a hit: the wagered cards' worth. */
  wager: number;
  /** Q+ Never Quit!: seconds Q has been held since the bet. */
  held: number;
  /** Being held right now. Online, their game tells this one. */
  holding?: boolean;
  /** Cards thrown on the table — they are gone either way. */
  cards: number;
  /** High Stakes: the cards themselves, to be handed back on a win. */
  staked: FateCard[];
}

interface FateLightningStrike {
  x: number; y: number;
  owner: 'player' | 'npc';
  dmg: number;
  stunMs: number;
  resolveAt: number;
  /** When the telegraph opened, so the ring can wind up over the whole window. */
  openedAt: number;
  ledgerId: number;
}

interface FatePoison {
  until: number;
  dps: number;
  tickAccum: number;
  ledgerId: number;
}

interface FateBoomerang {
  owner: 'player' | 'npc';
  angle: number;
  radius: number;
  dmg: number;
  expiresAt: number;
  hitAt: Map<Fighter, number>;
  ledgerId: number;
  /** Live world position, written each frame so drawWorld doesn't recompute the orbit. */
  x: number; y: number;
}

interface FateSnowball {
  x: number; y: number;
  vx: number; vy: number;
  owner: 'player' | 'npc';
  dmg: number;
  slowMs: number;
  expiresAt: number;
  ledgerId: number;
}

/** Running damage total for one played card — drives the Big Hand mastery requirement. */
interface FateCardLedger {
  total: number;
  expiresAt: number;
  credited: boolean;
}

/** A one-shot forced velocity (Pulse knockback) that overrides a fighter's own movement for a short window. */
interface FateKnock { vx: number; vy: number; until: number; }
/** A temporary movement slow (Slash / Chill) enforced by scaling a fighter's velocity each frame. */
interface FateSlow { factor: number; until: number; }

// ── Arena API ────────────────────────────────────────────────────────────────

export interface FateArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  get player(): Fighter;
  get npc(): Fighter;
  readonly enemies: Fighter[];
  get scene(): Phaser.Scene;
  get projectiles(): Phaser.Physics.Arcade.Group;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  get masteryKey(): Phaser.Input.Keyboard.Key;
  get nukeChanneling(): boolean;
  get rightPointerWasDown(): boolean;
  get isPlayerFate(): boolean;
  /** Skins: maps a fate visual color through the owner's skin. */
  fateColor(owner: 'player' | 'npc', base: number): number;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  /** True if the local player (Fate) has the given shop upgrade slot equipped. */
  hasUpgrade(slot: string): boolean;
  /** True if the online opponent (Fate) has the given shop upgrade slot equipped. */
  hasNpcUpgrade(slot: string): boolean;
  /** True when the local player is Fate and has Element Mastery switched on. */
  get masteryActive(): boolean;
  /** The mastery ability on `slot` (only `'shift'` has one), or null. */
  masteryBindFor(slot: string): string | null;
  /** Adds to a Fate mastery progress counter (no-op when the player isn't Fate). */
  recordMasteryStat(key: string, amount: number): void;
  /** The opponent has Element Mastery on and is Fate. */
  get npcMasteryActive(): boolean;
  npcMasteryBindFor(slot: string): string | null;
  /** The `npc` slot is another person's fighter: their game decides what it does. */
  get isOnline(): boolean;
  broadcast(id: string): void;
  /** Rename an ability card for as long as a form has changed what it does. */
  setAbilityCardLabel(abilityId: string, name: string, description: string): void;
  setStatusIndicator(id: string, status: CustomStatus | null): void;
  /** Set a body alight / is it alight? The player's burn is kept apart from everybody else's. */
  ignite(f: Fighter, ms: number): void;
  isBurning(f: Fighter): boolean;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  spawnDamageNumber(x: number, y: number, amount: number): void;
}

// ── FateKit ──────────────────────────────────────────────────────────────────

/** Every card drives a distinct arm gesture, so a hand never plays the same way twice running. */
const CARD_GESTURES: Record<FateCardType, ArmGesture> = {
  laser: 'punch', burst: 'sweep', barrier: 'flex', explosion: 'slam', infect: 'punch',
  coin: 'punch', heal: 'clap', buff: 'flex', lightning: 'slam',
  boomerang: 'sweep', slash: 'sweep', phase: 'dash', striker: 'punch',
  pulse: 'clap', chill: 'punch', chain: 'punch', emperor: 'sweep',
};

/** Suit printed on each card's art, so a type always shows the same pip. */
export const CARD_SUITS: Record<FateCardType, Suit> = {
  laser: 'diamond', burst: 'diamond', barrier: 'club', explosion: 'diamond', infect: 'club',
  coin: 'heart', heal: 'heart', buff: 'heart', lightning: 'spade',
  boomerang: 'club', slash: 'spade', phase: 'diamond', striker: 'spade',
  pulse: 'club', chill: 'diamond', chain: 'spade', emperor: 'heart',
};

/** The index printed in each card's corners — one rank per type, so a card reads like a real one. */
export const CARD_RANKS: Record<FateCardType, string> = {
  laser: 'A', burst: '2', barrier: '3', explosion: '4', infect: '5',
  coin: '6', heal: '7', buff: '8', lightning: '9',
  boomerang: 'J', slash: 'J', phase: 'Q', striker: 'Q',
  pulse: 'K', chill: 'K', chain: 'A', emperor: 'K',
};

// Hand bar geometry: poker-card proportions.
const CARD_W = 46;
const CARD_H = 64;
const CARD_GAP = 8;
// Clears ArenaScene's player health bar (centred at y=18, 24 tall, plus its housing and glow),
// which shares the top-centre of the screen with the hand. With mastery the luck bar and its
// button sit between the two.
const BAR_Y = 80;
const BAR_Y_MASTERED = 112;
const LUCK_Y = 45;
const LUCK_W = 250;
const POUR_Y = 63;
const POUR_W = 132;
const POUR_H = 14;

/** What the five keys are called while the hood is up. */
const FORM_CARDS: [slot: string, id: string, name: string, desc: string][] = [
  ['click', 'fate-card-throw', 'Tarot', 'Play the card you are holding. One use each'],
  ['e', 'fate-side-shuffle', 'Draw', 'Dash back and add one of three cards to your deck'],
  ['r', 'fate-dice-of-doom', 'Modify', 'Roll a modifier onto your held card for good'],
  ['f', 'fate-clover-cleave', 'Reroll', 'Dark orbs, and a fresh hand'],
  ['q', 'fate-all-in', 'Purge', 'Burn cards out of your deck, and karma with them'],
];

type Owner = 'player' | 'npc';

export class FateKit {
  // ── Visuals ───────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a skin recolours one side. */
  private readonly pcol: FateColorFn;
  private readonly ncol: FateColorFn;
  private readonly pfx: FateFx;
  private readonly nfx: FateFx;
  /** The card-sharp rig (chip arms, eyes, card crown) for each fate fighter. */
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  /** Buff-card aura per side. */
  private playerBuffAura: FateAura | null = null;
  private npcBuffAura: FateAura | null = null;
  /** Poison tell riding on each infected fighter — one aura per victim. */
  private poisonAuras = new Map<Fighter, FateAura>();
  /**
   * Two layers, because these objects are not all in the same place. Things lying *on the table*
   * (slot machines, heal orbs, lightning telegraphs) must pass under the fighters; things in the
   * air (coins, boomerangs, snowballs, curse bullets, the All In wheel) must pass over them.
   */
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  // ── Hands ─────────────────────────────────────────────────────────
  private playerHand: FateCard[] = [];
  private npcHand: FateCard[] = [];
  private playerSelected = 0;
  private playerDrawAccum = 0;
  private npcDrawAccum = 0;
  private readonly playerHandSize = BASE_HAND_SIZE;
  private readonly npcHandSize = BASE_HAND_SIZE;

  // ── Click+: decks ─────────────────────────────────────────────────
  private decks: Record<Owner, FateDeckDef | null> = { player: null, npc: null };
  private picker: FatePicker | null = null;

  // ── New Cards! world objects ──────────────────────────────────────
  private boomerangs: FateBoomerang[] = [];
  private snowballs: FateSnowball[] = [];
  // Pulse knockback + Slash/Chill slows, enforced per-frame in update().
  private knocks = new Map<Fighter, FateKnock>();
  private slows = new Map<Fighter, FateSlow>();

  // ── Timed stat modifiers (Buff card, Dice of Doom clicks) ──────────
  private playerMods: FateMod[] = [];
  private npcMods: FateMod[] = [];

  // ── World objects ─────────────────────────────────────────────────
  private healOrbs: FateHealOrb[] = [];
  private coins: FateCoinToken[] = [];
  private coinPairCounter = 0;
  private lightningStrikes: FateLightningStrike[] = [];
  private playerAllIn: FateAllIn | null = null;
  private npcAllIn: FateAllIn | null = null;

  // ── Stun (earthStunnedUntil isn't actually consumed by NPC movement or
  // player input anywhere in this codebase, so Lightning enforces its stun
  // itself by zeroing velocity every frame from update()). ─────────────
  private playerStunUntil = 0;
  private npcStunUntil = 0;

  // ── Poison (Infect) ────────────────────────────────────────────────
  private poison = new Map<Fighter, FatePoison>();

  // ── UI: card selection bar ─────────────────────────────────────────
  private barSlots: {
    /** Click/hover target — the card itself moves and scales, the hit box doesn't. */
    hit: Phaser.GameObjects.Zone;
    card: Phaser.GameObjects.Container;
    paper: Phaser.GameObjects.Graphics;
    rankTop: Phaser.GameObjects.Text;
    rankBottom: Phaser.GameObjects.Text;
    icon: Phaser.GameObjects.Text;
    /** Stars the card's type carries (Dice of Doom face 6). */
    stars: Phaser.GameObjects.Text;
    /** Everything the paint depends on — the paper is only redrawn when this changes. */
    key: string;
  }[] = [];
  /** Name + uses of the highlighted card, under the fan. */
  private barLabel: Phaser.GameObjects.Text | null = null;
  private barBounds = { x1: 0, y1: 0, x2: 0, y2: 0 };
  private numberKeys: Phaser.Input.Keyboard.Key[] = [];
  /** Slot the mouse is currently over. */
  private hoveredSlot = -1;

  // ── Mastery: luck, and the Fateweaver ──────────────────────────────
  private luck: Record<Owner, FateLuck> = { player: { luck: 0, stake: 0, pouring: false }, npc: { luck: 0, stake: 0, pouring: false } };
  private luckGfx: Phaser.GameObjects.Graphics | null = null;
  private pourText: Phaser.GameObjects.Text | null = null;
  readonly weaver: FateWeaver;

  // ── Big Hand ledger (damage attributed to a single played card) ────
  private ledgers = new Map<number, FateCardLedger>();
  private ledgerCounter = 0;
  /** Ledger the card currently mid-`executeCard` writes to. 0 = nothing being tracked. */
  private activeLedgerId = 0;

  // ── E: Side Shuffle ────────────────────────────────────────────────
  private trail: FateTrailCard[] = [];

  // ── R: Dice of Doom ────────────────────────────────────────────────
  private playerDie: FateHeldDie | null = null;
  private npcDie: FateHeldDie | null = null;
  /** The player's grab on the held die: a release decides click / drop-on-card / launch. */
  private dieDrag: { sx: number; sy: number; moved: boolean } | null = null;
  private dieShots: FateDieShot[] = [];
  /** Stars per card type, per side — they ride the type, so every future draw of it has them. */
  private playerStars = new Map<FateCardType, number>();
  private npcStars = new Map<FateCardType, number>();
  /** Fractional HP banked by a held 2's regen, paid out in whole points. */
  private playerRegenAccum = 0;
  private npcRegenAccum = 0;
  private dieLabel: Phaser.GameObjects.Text | null = null;

  // ── E+ / F ─────────────────────────────────────────────────────────
  private cutters: FateCutter[] = [];
  private clovers: Record<Owner, FateClover | null> = { player: null, npc: null };
  private cloverMarks = new Map<Fighter, FateCloverMark>();
  private bodyMods = new Map<Fighter, FateBodyMod[]>();

  // ── Q: All In! card selection ──────────────────────────────────────
  private allInSelecting = false;
  private allInPicks = new Set<FateCard>();

  private lastMouseX = 0;
  private lastMouseY = 0;
  private clickWasDown = false;

  constructor(private arena: FateArenaApi) {
    // Built here, not as field initialisers, so they see the injected arena.
    this.pcol = (base) => arena.fateColor('player', base);
    this.ncol = (base) => arena.fateColor('npc', base);
    this.pfx = new FateFx(arena.scene, this.pcol);
    this.nfx = new FateFx(arena.scene, this.ncol);
    this.weaver = new FateWeaver({
      get scene() { return arena.scene; },
      get projectiles() { return arena.projectiles; },
      casterOf: (o) => this.casterOf(o),
      opponentsOf: (o) => this.opponentsOf(o),
      aim: (o) => this.aimOf(o),
      col: (o) => this.col(o),
      fx: (o) => this.fx(o),
      avatar: (o) => this.avatar(o),
      hasUpgrade: (o, slot) => this.ownerHasUpgrade(o, slot),
      mirror: (o) => this.mirror(o),
      relay: (id) => arena.broadcast(id),
      power: (o) => this.dmgMultFor(o, arena.scene.time.now),
      addMod: (o, stat, mult, ms) => this.addMod(o, stat, mult, ms, `weave-${stat}`),
      slow: (t, factor, ms) => this.applySlow(t, factor, ms),
      shove: (t, vx, vy, ms) => this.applyKnockback(t, vx, vy, ms),
      weaken: (t, _by, mult, ms) => this.weaken(t, mult, ms),
      poison: (t, dps, ms) => this.applyPoison(t, dps, arena.scene.time.now, ms),
      ignite: (t, ms) => arena.ignite(t, ms),
      burning: (t) => arena.isBurning(t),
      cutters: (o, x, y, n, dmg) => this.spawnCutters(o, x, y, n, dmg),
      flash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      setFormLabels: (on) => this.setFormLabels(on),
      handY: () => this.barY,
      countDraw: () => arena.recordMasteryStat('cardsDrawn', 1),
    });
    this.weaver.payForPurge = () => arena.player.castAbility('fate-all-in', FATE_STUB_CTX);
    this.reset();
  }

  // ── Visual helpers ────────────────────────────────────────────────

  /** Effect painter for a side. */
  private fx(owner: 'player' | 'npc'): FateFx { return owner === 'player' ? this.pfx : this.nfx; }
  /** Colour mapper for a side. */
  private col(owner: 'player' | 'npc'): FateColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  /** Card stock for a side. */
  private tones(owner: 'player' | 'npc'): CardTones { return tonesFor(owner); }
  /** The rig for a side, if that side is playing Fate. */
  private avatar(owner: 'player' | 'npc'): BaseAvatar | null {
    return owner === 'player' ? this.playerAvatar : this.npcAvatar;
  }
  private casterOf(owner: 'player' | 'npc'): Fighter {
    return owner === 'player' ? this.arena.player : this.arena.npc;
  }
  /** Online the npc slot is somebody else's fighter: it acts on their relays, never on its own. */
  private mirror(owner: Owner): boolean { return owner === 'npc' && this.arena.isOnline; }
  private mastered(owner: Owner): boolean { return owner === 'player' ? this.arena.masteryActive : this.arena.npcMasteryActive; }
  private aimOf(owner: Owner): { x: number; y: number } {
    return owner === 'player' ? { x: this.lastMouseX, y: this.lastMouseY } : { x: this.arena.player.x, y: this.arena.player.y };
  }
  private get barY(): number { return this.arena.masteryActive ? BAR_Y_MASTERED : BAR_Y; }

  /** The table layer, under the fighters. Rebuilt lazily after a reset. */
  private ground(): Phaser.GameObjects.Graphics {
    if (!this.groundGfx || !this.groundGfx.active) {
      this.groundGfx = this.arena.scene.add.graphics().setDepth(2);
    }
    return this.groundGfx;
  }

  /** The airborne layer, over the fighters. Rebuilt lazily after a reset. */
  private air(): Phaser.GameObjects.Graphics {
    if (!this.airGfx || !this.airGfx.active) {
      this.airGfx = this.arena.scene.add.graphics().setDepth(8);
    }
    return this.airGfx;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────

  reset(): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    if (this.playerBuffAura) { this.playerBuffAura.destroy(); this.playerBuffAura = null; }
    if (this.npcBuffAura) { this.npcBuffAura.destroy(); this.npcBuffAura = null; }
    for (const a of this.poisonAuras.values()) a.destroy();
    this.poisonAuras.clear();
    if (this.groundGfx) { this.groundGfx.destroy(); this.groundGfx = null; }
    if (this.airGfx) { this.airGfx.destroy(); this.airGfx = null; }

    this.playerSelected = 0;
    this.playerDrawAccum = 0;
    this.npcDrawAccum = 0;

    this.playerMods = [];
    this.npcMods = [];
    this.playerStunUntil = 0;
    this.npcStunUntil = 0;

    // Every world object below is plain data drawn into `worldGfx`, so clearing the arrays is
    // the whole teardown — there are no per-object GameObjects left to destroy.
    this.healOrbs = [];
    this.coins = [];
    this.lightningStrikes = [];
    this.playerAllIn = null;
    this.npcAllIn = null;

    this.boomerangs = [];
    this.snowballs = [];
    this.knocks.clear();
    this.slows.clear();

    this.poison.clear();
    this.ledgers.clear();
    this.activeLedgerId = 0;

    this.weaver.reset();
    this.luck = { player: { luck: 0, stake: 0, pouring: false }, npc: { luck: 0, stake: 0, pouring: false } };
    this.cutters = [];
    this.clovers = { player: null, npc: null };
    this.cloverMarks.clear();
    this.bodyMods.clear();

    this.trail = [];
    this.playerDie = null;
    this.npcDie = null;
    this.dieDrag = null;
    this.dieShots = [];
    this.playerStars.clear();
    this.npcStars.clear();
    this.playerRegenAccum = 0;
    this.npcRegenAccum = 0;
    this.allInSelecting = false;
    this.allInPicks.clear();
    this.hoveredSlot = -1;
    this.picker?.destroy();
    this.picker = null;

    // A bot (or a mirrored opponent, whose hand is never read) takes a deck at random.
    this.decks = {
      player: null,
      npc: this.ownerHasUpgrade('npc', 'click') ? FATE_DECKS[Math.floor(Math.random() * FATE_DECKS.length)] : null,
    };
    this.npcHand = Array.from({ length: this.npcHandSize }, () => this.drawCardFor('npc', true));

    // Click+: the opening hand waits for a deck to be dealt from.
    if (this.arena.isPlayerFate && this.arena.hasUpgrade('click')) {
      this.playerHand = [];
      this.openDeckPicker();
    } else {
      this.playerHand = Array.from({ length: this.playerHandSize }, () => this.drawCardFor('player', true));
    }

    this.teardownBar();
    // The card bar is the player's hand HUD — only show it when the player
    // is actually playing Fate (not when only the NPC is).
    if (this.arena.isPlayerFate) {
      this.buildBar();
      this.setupNumberKeys();
    }

    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.clickWasDown = false;
  }

  /** True if the given side (player/npc, Fate) has the shop upgrade `slot` equipped. */
  private ownerHasUpgrade(owner: 'player' | 'npc', slot: string): boolean {
    return owner === 'player'
      ? this.arena.isPlayerFate && this.arena.hasUpgrade(slot)
      : this.arena.hasNpcUpgrade(slot);
  }

  private focus(owner: 'player' | 'npc', name: 'snakeeyes' | 'hexer' | 'highstakes'): boolean {
    return this.arena.hasFocus(owner, `fate-${name}`);
  }
  private cardUses(owner: 'player' | 'npc'): number { return this.focus(owner, 'snakeeyes') ? SNAKE_CARD_USES : CARD_USES; }
  private drawMs(owner: 'player' | 'npc'): number { return this.focus(owner, 'highstakes') ? STAKES_DRAW_MS : DRAW_INTERVAL_MS; }

  // ── Draw pool (Click+ decks) ──────────────────────────────────────

  private openDeckPicker(): void {
    this.picker = new FatePicker(this.arena.scene, 'Choose your deck', 'Every card you draw this fight comes out of it.',
      FATE_DECKS.map((d) => {
        const types = d.cards ? (Object.keys(d.cards) as FateCardType[]) : null;
        const fan: FateCardType[] = types ? types.slice(0, 5) : ['emperor', 'lightning', 'coin', 'striker', 'heal'];
        const total = types ? types.reduce((n, t) => n + d.cards![t]!, 0) : 0;
        return {
          name: d.name, tagline: d.tagline, color: d.color,
          fan: fan.map((t) => ({
            emoji: DEF_BY_TYPE.get(t)!.emoji,
            paint: (g: Phaser.GameObjects.Graphics, w: number, h: number) => {
              fatePlayingCard(g, { w, h, suit: CARD_SUITS[t], face: DEF_BY_TYPE.get(t)!.color, border: FATE.ash, borderWidth: 1.4, wear: 0, seed: 1, selected: false, uses: 0 });
            },
          })),
          lines: types
            ? types.map((t) => ({ text: DEF_BY_TYPE.get(t)!.name, note: `${Math.round((d.cards![t]! / total) * 100)}%`, color: DEF_BY_TYPE.get(t)!.color }))
            : [
              { text: 'All 17 cards', note: '', color: 0xc79bff },
              { text: 'Emperor, not rare', note: '6%', color: 0xffffff },
              { text: 'Everything else', note: '6%', color: 0xffcc44 },
            ],
        };
      }),
      (i) => {
        this.picker?.destroy();
        this.picker = null;
        this.decks.player = FATE_DECKS[i];
        this.playerHand = Array.from({ length: this.playerHandSize }, () => this.drawCardFor('player', true));
        this.playerSelected = 0;
        this.playerDrawAccum = 0;
        this.refreshBar();
        this.pfx.riffle(this.arena.player.x, this.arena.player.y - 6, 40, 10, HOUSE_TONES);
        Sfx.play('card-shuffle');
      }, 14000, FATE_DECKS.indexOf(DECK_BY_ID.get('wild')!));
  }

  /** How likely each card is, for a side: its deck's odds, or every card with the Emperor rare. */
  private oddsFor(owner: Owner): [FateCardType, number][] {
    const deck = this.decks[owner];
    if (deck?.cards) return Object.entries(deck.cards) as [FateCardType, number][];
    return ALL_CARD_TYPES.map((t) => [t, t === 'emperor' && !deck ? 1 : EMPEROR_RARITY]);
  }

  /** A weighted random draw. `opening` hands come without luck, either way. */
  private drawCardFor(owner: Owner, opening = false): FateCard {
    const odds = this.oddsFor(owner);
    let roll = Math.random() * odds.reduce((n, [, w]) => n + w, 0);
    let pick = odds[0][0];
    for (const [t, w] of odds) { roll -= w; if (roll < 0) { pick = t; break; } }
    // Mastery "Fortune Teller": every card that lands in the player's hand counts,
    // including every card a Side Shuffle decoy pays out.
    if (owner === 'player') this.arena.recordMasteryStat('cardsDrawn', 1);
    const card: FateCard = {
      type: pick, uses: this.cardUses(owner), wear: 0, seed: Math.floor(Math.random() * 0x7fffffff), enchanted: false, mods: [],
    };
    // Force the Hand of Fate: now and then luck has written on it. A plain card is a little luck instead.
    if (!opening && this.mastered(owner)) {
      const l = this.luck[owner];
      if (Math.random() < MOD_CHANCE + (l.luck / LUCK_MAX) * 0.05 + l.stake * 0.5) this.modify(card, 1);
      else this.gainLuck(owner, LUCK.draw);
    }
    return card;
  }

  private modify(card: FateCard, n: number): void {
    const add = rollMods(card.mods, n);
    card.mods.push(...add);
    if (add.includes('lasting')) card.uses += LASTING_USES;
  }

  // ── Card selection bar (mirrors Life's seed bar) ──────────────────

  private teardownBar(): void {
    for (const s of this.barSlots) { s.hit.destroy(); s.card.destroy(); }
    this.barSlots = [];
    this.barLabel?.destroy();
    this.barLabel = null;
    this.dieLabel?.destroy();
    this.dieLabel = null;
    this.luckGfx?.destroy();
    this.luckGfx = null;
    this.pourText?.destroy();
    this.pourText = null;
    this.barBounds = { x1: 0, y1: 0, x2: 0, y2: 0 };
  }

  private buildBar(): void {
    const scene = this.arena.scene;
    const n = this.playerHandSize;
    const total = n * CARD_W + (n - 1) * CARD_GAP;
    const startX = scene.scale.width / 2 - total / 2 + CARD_W / 2;
    const y = this.barY;
    this.barBounds = {
      x1: startX - CARD_W / 2, y1: y - CARD_H / 2 - 4,
      x2: startX - CARD_W / 2 + total, y2: y + CARD_H / 2 + 10,
    };

    const rankStyle = { fontSize: '11px', fontFamily: 'Georgia, serif', fontStyle: 'bold' };
    for (let i = 0; i < n; i++) {
      const x = startX + i * (CARD_W + CARD_GAP);
      const hit = scene.add.zone(x, y, CARD_W, CARD_H)
        .setDepth(202)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });
      const paper = scene.add.graphics();
      const rankTop = scene.add.text(-CARD_W / 2 + 7, -CARD_H / 2 + 9, '', rankStyle).setOrigin(0.5);
      const rankBottom = scene.add.text(CARD_W / 2 - 7, CARD_H / 2 - 9, '', rankStyle).setOrigin(0.5).setAngle(180);
      const icon = scene.add.text(0, 0, '', { fontSize: '18px' }).setOrigin(0.5);
      const stars = scene.add.text(0, -CARD_H / 2 + 9, '', {
        fontSize: '9px', fontFamily: 'Georgia, serif', color: '#ffcc44', stroke: '#3a2a00', strokeThickness: 2,
      }).setOrigin(0.5);
      const card = scene.add.container(x, y, [paper, rankTop, rankBottom, icon, stars])
        .setDepth(200)
        .setScrollFactor(0, 0, true);
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (p.rightButtonDown() || this.weaver.isActive('player')) return;
        // A grabbed die dropped here is resolved on release, not as a selection.
        if (this.dieDrag) return;
        // All In: while picking the wager, a click puts the card on the table (or takes it back).
        if (this.allInSelecting) { this.toggleWager(i); return; }
        if (i < this.playerHand.length) this.playerSelected = i;
      });
      hit.on('pointerover', () => { this.hoveredSlot = i; });
      hit.on('pointerout', () => { if (this.hoveredSlot === i) this.hoveredSlot = -1; });
      this.barSlots.push({ hit, card, paper, rankTop, rankBottom, icon, stars, key: '' });
    }
    this.barLabel = scene.add.text(scene.scale.width / 2, y + CARD_H / 2 + 22, '', {
      fontSize: '10px', fontFamily: 'Georgia, serif', color: '#f2eddd',
      stroke: '#0d0d14', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(201).setScrollFactor(0);
    this.dieLabel = scene.add.text(scene.scale.width / 2, y + CARD_H / 2 + 36, '', {
      fontSize: '10px', fontFamily: 'Georgia, serif', color: '#ffe9a8',
      stroke: '#0d0d14', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(201).setScrollFactor(0).setVisible(false);
    if (this.arena.masteryActive) {
      this.luckGfx = scene.add.graphics().setDepth(200).setScrollFactor(0);
      this.pourText = scene.add.text(scene.scale.width / 2, POUR_Y, 'Pour out luck (hold)', {
        fontSize: '10px', fontFamily: 'Georgia, serif', fontStyle: 'bold', color: '#2a1a04',
      }).setOrigin(0.5).setDepth(201).setScrollFactor(0);
    }
  }

  /** The luck bar and its button, or the karma bar while the hood is up. */
  private drawLuck(time: number): void {
    const g = this.luckGfx;
    if (!g || !this.pourText) return;
    const x = this.arena.scene.scale.width / 2, t = time / 1000;
    const l = this.luck.player;
    g.clear();
    const form = this.weaver.isActive('player');
    this.pourText.setVisible(!form);
    drawFateBar(g, this.pcol, { x, y: form ? LUCK_Y + 6 : LUCK_Y, w: LUCK_W, h: form ? 11 : 9, value: form ? this.weaver.karma('player') : l.luck / LUCK_MAX, staked: form ? 0 : l.stake, karma: form, t });
    if (form) return;
    const over = this.overPour(this.lastMouseX, this.lastMouseY);
    drawLuckButton(g, this.pcol, x, POUR_Y, POUR_W, POUR_H, over, l.pouring, l.stake, l.luck > 0 || l.stake > 0);
    this.pourText.setY(POUR_Y + (l.pouring ? 1.5 : 0)).setText(
      l.stake >= STAKE_FULL ? 'Jackpot next!' : l.stake >= STAKE_HIGH ? 'Very lucky next' : l.stake > 0.05 ? 'Luckier next' : 'Pour out luck (hold)')
      .setColor(l.luck > 0 || l.stake > 0 ? '#2a1a04' : '#a89a80');
  }

  private overPour(mx: number, my: number): boolean {
    return this.arena.masteryActive && !this.weaver.isActive('player')
      && Math.abs(mx - this.arena.scene.scale.width / 2) <= POUR_W / 2 + 4 && Math.abs(my - POUR_Y) <= POUR_H / 2 + 3;
  }

  /** The hand slot under a screen point, or -1. */
  private slotAt(mx: number, my: number): number {
    const b = this.barBounds;
    if (mx < b.x1 || mx > b.x2 || my < b.y1 || my > b.y2) return -1;
    const i = Math.floor((mx - b.x1) / (CARD_W + CARD_GAP));
    const within = (mx - b.x1) - i * (CARD_W + CARD_GAP) <= CARD_W;
    return within && i >= 0 && i < this.playerHand.length ? i : -1;
  }

  private refreshBar(): void {
    if (this.weaver.isActive('player')) {
      // The tarot hand is the Fateweaver's own; the playing cards wait underneath.
      for (const s of this.barSlots) s.card.setVisible(false);
      this.barLabel?.setVisible(false);
      this.dieLabel?.setVisible(false);
      return;
    }
    for (let i = 0; i < this.barSlots.length; i++) {
      const slot = this.barSlots[i];
      const card = this.playerHand[i];
      if (!card) { slot.card.setVisible(false); slot.key = ''; continue; }
      slot.card.setVisible(true);
      const def = DEF_BY_TYPE.get(card.type)!;
      const isSel = i === this.playerSelected;
      const hover = i === this.hoveredSlot;
      const wagered = this.allInPicks.has(card);
      // The highlighted card is pulled out of the fan toward the arena; a wagered one is pushed
      // forward further still, onto the table.
      slot.card.setScale(wagered ? 1.14 : isSel ? 1.12 : hover ? 1.05 : 1);
      slot.card.y = this.barY + (wagered ? 14 : isSel ? 7 : hover ? 3 : 0);
      slot.card.setAngle(wagered ? (i - 1) * 4 : 0);
      const starCount = this.starsFor('player', card.type);
      slot.stars.setVisible(starCount > 0).setText('★'.repeat(starCount));

      const key = `${card.type}|${card.uses}|${card.wear}|${card.seed}|${card.enchanted}|${card.mods.join()}|${isSel}|${wagered}`;
      if (key === slot.key) continue;
      slot.key = key;

      const suit = CARD_SUITS[card.type];
      const border = wagered ? FATE.gold
        : card.enchanted ? FATE.enchant
        : FATE.ash;
      slot.paper.clear();
      const dmg = fatePlayingCard(slot.paper, {
        w: CARD_W, h: CARD_H, suit, face: def.color, border,
        borderWidth: wagered ? 3 : card.enchanted ? 2.5 : 1.4,
        wear: card.wear, seed: card.seed, selected: isSel, uses: card.uses,
      });
      // Glyphs: violet runes inked round the border of a glyph-enhanced card.
      if (card.enchanted) {
        const gp = slot.paper;
        gp.lineStyle(1.3, FATE.enchant, 0.95);
        for (let k = 0; k < 6; k++) {
          const gx = (k % 2 === 0 ? -1 : 1) * (CARD_W / 2 - 5);
          const gy = -CARD_H / 2 + 18 + Math.floor(k / 2) * 14;
          gp.lineBetween(gx - 2, gy - 3, gx + 2, gy + 3);
          gp.lineBetween(gx + 2, gy - 3, gx - 2, gy);
          gp.strokeCircle(gx, gy + 4, 1.4);
        }
      }
      const ink = suitInk(suit) === FATE.blood ? '#cc2233' : '#14141c';
      const rank = CARD_RANKS[card.type];
      slot.rankTop.setText(rank).setColor(ink).setVisible(!dmg.topLeftGone);
      slot.rankBottom.setText(rank).setColor(ink).setVisible(!dmg.bottomRightGone);
      // Worn cards fade: the art is the last thing to go.
      slot.icon.setText(def.emoji).setAlpha(Math.max(0.45, 1 - card.wear * 0.08));
      drawModBadges(slot.paper, card.mods, CARD_W, CARD_H);
    }

    if (this.dieLabel) {
      const die = this.playerDie;
      const now = this.arena.scene.time.now;
      if (!die || now < die.settleAt || die.loadingSince) this.dieLabel.setVisible(false);
      else {
        const f = DIE_FACES[die.face - 1];
        this.dieLabel.setVisible(true)
          .setText(`🎲 ${die.face} — held: ${f.held} · click: ${f.click} · drag: ${f.launch}`);
      }
    }

    if (this.barLabel) {
      if (this.allInSelecting) {
        const n = this.allInPicks.size;
        this.barLabel.setVisible(true).setColor('#ffcc44').setText(n === 0
          ? '🎰 All In — click cards to wager them · Q with none picked cancels'
          : `🎰 All In — ${n} card${n === 1 ? '' : 's'} for ${this.wagerValue('player', [...this.allInPicks])} · Q to bet`);
        return;
      }
      const card = this.playerHand[this.playerSelected];
      if (!card) { this.barLabel.setVisible(false); return; }
      const def = DEF_BY_TYPE.get(card.type)!;
      const tag = card.enchanted ? ' ×2' : '';
      const mods = card.mods.map((m) => MOD_BY_ID.get(m)!);
      const stars = this.starsFor('player', card.type);
      const uses = card.uses === 1 ? 'last use' : `${card.uses} uses`;
      this.barLabel.setVisible(true)
        .setText(`${mods.map((m) => m.name + ' ').join('')}${def.name}${tag}${stars ? ' ' + '★'.repeat(stars) : ''} · ${uses}${mods.length ? ` · ${mods.map((m) => m.blurb).join(', ')}` : ''}`)
        .setColor(card.uses === 1 ? '#ff9a7a' : '#f2eddd');
    }
  }

  private setupNumberKeys(): void {
    const kb = this.arena.scene.input.keyboard;
    if (!kb) return;
    const codes = [
      Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.TWO,
      Phaser.Input.Keyboard.KeyCodes.THREE, Phaser.Input.Keyboard.KeyCodes.FOUR,
      Phaser.Input.Keyboard.KeyCodes.FIVE, Phaser.Input.Keyboard.KeyCodes.SIX,
      Phaser.Input.Keyboard.KeyCodes.SEVEN, Phaser.Input.Keyboard.KeyCodes.EIGHT,
    ];
    this.numberKeys = codes.map((c) => kb.addKey(c));
  }

  /** True when the pointer is over the card bar or the held die — clicks there never fire an attack. */
  consumedPointer(): boolean {
    if (this.weaver.isActive('player')) return this.weaver.overHud(this.lastMouseX, this.lastMouseY);
    if (this.overPour(this.lastMouseX, this.lastMouseY)) return true;
    if (this.dieDrag || this.overHeldDie(this.lastMouseX, this.lastMouseY)) return true;
    const b = this.barBounds;
    return this.lastMouseX >= b.x1 && this.lastMouseX <= b.x2
      && this.lastMouseY >= b.y1 && this.lastMouseY <= b.y2;
  }

  /** Where a side's held die floats. */
  private diePos(owner: 'player' | 'npc'): { x: number; y: number } {
    const c = this.casterOf(owner);
    const bob = Math.sin(this.arena.scene.time.now / 260) * 3;
    return { x: c.x, y: c.y - DIE_LIFT + bob };
  }

  private overHeldDie(mx: number, my: number): boolean {
    if (!this.playerDie) return false;
    const p = this.diePos('player');
    return Phaser.Math.Distance.Between(mx, my, p.x, p.y) <= DIE_GRAB_R;
  }

  // ── Input (player only) ───────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    this.lastMouseX = mouseX;
    this.lastMouseY = mouseY;
    if (this.arena.nukeChanneling) { this.clickWasDown = pointer.isDown; return; }

    // While a deck is being chosen, ignore all combat input.
    if (this.picker) { this.clickWasDown = pointer.isDown; return; }

    const player = this.arena.player;
    const justDown = pointer.isDown && !this.clickWasDown && !pointer.rightButtonDown();

    if (this.hasWeaver('player') && this.handleFormKey()) { this.clickWasDown = pointer.isDown; return; }
    if (this.weaver.isActive('player')) {
      this.luck.player.pouring = false;
      const right = pointer.rightButtonDown() && !this.arena.rightPointerWasDown;
      if (!this.weaver.handleInput(mouseX, mouseY, justDown, right, this.numberKeys)) {
        // The Purge table: Q burns what is marked.
        if (Phaser.Input.Keyboard.JustDown(this.arena.qKey)) this.weaver.confirmPurge();
        this.clickWasDown = pointer.isDown;
        return;
      }
      if (pointer.isDown && !this.consumedPointer() && player.castAbility('fate-card-throw', FATE_STUB_CTX)) this.weaver.useCard('player', mouseX, mouseY);
      if (Phaser.Input.Keyboard.JustDown(this.arena.fKey)) this.formAbility('f');
      if (Phaser.Input.Keyboard.JustDown(this.arena.qKey)) this.formAbility('q');
      this.clickWasDown = pointer.isDown;
      return;
    }

    // ── Mastery: pour luck out into whatever comes next ──
    this.luck.player.pouring = this.arena.masteryActive && this.luck.player.luck > 0
      && ((pointer.isDown && this.overPour(mouseX, mouseY)) || (pointer.rightButtonDown() && !this.arena.hasPerk('player', 'paper')));

    // ── Number keys: select card by slot (or put it on the table while picking All In) ──
    for (let i = 0; i < this.numberKeys.length; i++) {
      if (Phaser.Input.Keyboard.JustDown(this.numberKeys[i]) && i < this.playerHand.length) {
        if (this.allInSelecting) this.toggleWager(i);
        else this.playerSelected = i;
      }
    }

    // ── R: the held die — press on it to grab; release decides what it does ──
    const now = this.arena.scene.time.now;
    this.loadDie(now);
    if (this.playerDie && !this.playerDie.loadingSince && now >= this.playerDie.settleAt && justDown && this.overHeldDie(mouseX, mouseY)) {
      this.dieDrag = { sx: mouseX, sy: mouseY, moved: false };
    }
    if (this.dieDrag) {
      if (!this.playerDie) {
        this.dieDrag = null;
      } else if (pointer.isDown) {
        if (Phaser.Math.Distance.Between(this.dieDrag.sx, this.dieDrag.sy, mouseX, mouseY) > DIE_DRAG_MIN) this.dieDrag.moved = true;
      } else {
        const drag = this.dieDrag;
        this.dieDrag = null;
        const slot = this.slotAt(mouseX, mouseY);
        if (!drag.moved) this.useDie('player', this.hoveredSlot >= 0 ? this.hoveredSlot : this.playerSelected);
        else if (slot >= 0) this.useDie('player', slot);
        else this.launchDie('player', mouseX, mouseY);
      }
    }

    // ── Right-click: Paper perk card throw (never over the hand — that bins a card) ──
    const rightJustDown = pointer.rightButtonDown() && !this.arena.rightPointerWasDown;
    if (rightJustDown && !this.consumedPointer() && this.arena.hasPerk('player', 'paper') && time >= this.paperCooldownUntil) {
      this.doPaperCardThrow(mouseX, mouseY, time);
    }

    // ── Click (hold): throw the highlighted card ────────────────────
    if (pointer.isDown && !this.consumedPointer()) {
      if (player.castAbility('fate-card-throw', FATE_STUB_CTX)) {
        this.doThrowCard(mouseX, mouseY, 'player');
      }
    }
    this.clickWasDown = pointer.isDown;

    // ── F: Clover Cleave ─────────────────────────────────────────────
    if (Phaser.Input.Keyboard.JustDown(this.arena.fKey)
      && player.castAbility('fate-clover-cleave', FATE_STUB_CTX)) this.doClover('player');

    // ── Q: All In — first press opens the wager, second press bets it ──
    if (Phaser.Input.Keyboard.JustDown(this.arena.qKey)) this.onAllInKey();

    this.refreshBar();
  }

  /** Q: open the wager (if the ultimate is charged), or bet the picked cards / cancel with none. */
  private onAllInKey(): void {
    const player = this.arena.player;
    if (this.playerAllIn) return;
    if (!this.allInSelecting) {
      if (player.getCooldownRatio('fate-all-in') < 1 || this.playerHand.length === 0) return;
      this.allInSelecting = true;
      this.allInPicks.clear();
      // The table opens: a gilt ring and the wheel's felt laid out at the caster's feet.
      this.pfx.ring(player.x, player.y, 70, 30, FATE.gold, 360, 3, 5);
      return;
    }
    const picks = [...this.allInPicks].filter((c) => this.playerHand.includes(c));
    this.allInSelecting = false;
    this.allInPicks.clear();
    if (picks.length === 0) return;
    if (player.castAbility('fate-all-in', FATE_STUB_CTX)) this.doAllIn('player', picks);
  }

  private toggleWager(i: number): void {
    const card = this.playerHand[i];
    if (!card) return;
    if (this.allInPicks.has(card)) this.allInPicks.delete(card);
    else this.allInPicks.add(card);
    this.refreshBar();
  }

  onEKey(): void {
    if (this.weaver.isActive('player')) { this.formAbility('e'); return; }
    if (this.picker) return;
    if (this.arena.player.castAbility('fate-side-shuffle', FATE_STUB_CTX)) {
      this.doSideShuffle('player', this.lastMouseX, this.lastMouseY);
    }
  }

  onRKey(): void {
    if (this.weaver.isActive('player')) { this.formAbility('r'); return; }
    if (this.picker) return;
    if (this.arena.player.castAbility('fate-dice-of-doom', FATE_STUB_CTX)) this.doDice('player');
  }

  // ── Public accessors ───────────────────────────────────────────────

  getNpcHandTypes(): FateCardType[] { return this.npcHand.map((c) => c.type); }

  /**
   * The bot's read of its own kit (side-effect free). The kit owns the geometry, the AI only acts:
   * - `shuffleThreat`: a player bullet is about to land on the bot, so Side Shuffle drops a decoy
   *   trail across its path, which both dodges it and draws a card.
   * - `clover`: close enough to deal the damage that hands a bad clover over.
   * - `holdFire`: a good clover is one more hit away from being the player's, or luck is being poured.
   * - `allIn`: the player is held or slowed, so the wheel can actually land.
   * - `form`: what the Fateweaver wants to do next, while the hood is up.
   */
  getNpcAiHints(): {
    shuffleThreat: boolean; clover: boolean; holdFire: boolean; allIn: boolean; wagerCards: number;
    form: { play: boolean; draft: boolean; modify: boolean; reroll: boolean; purge: boolean } | null; 
  } {
    const npc = this.arena.npc;
    const player = this.arena.player;
    let shuffleThreat = false;
    if (npc?.active) {
      for (const proj of this.arena.projectiles.getChildren() as Projectile[]) {
        if (!proj.active || !proj.isFromPlayer || proj.isHeal) continue;
        const dx = npc.x - proj.x, dy = npc.y - proj.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 200 || d < 1) continue;
        const v = (proj.body as Phaser.Physics.Arcade.Body).velocity;
        const sp = Math.sqrt(v.x * v.x + v.y * v.y);
        if (sp < 1) continue;
        if ((v.x * dx + v.y * dy) / (sp * d) > 0.93) { shuffleThreat = true; break; }
      }
    }
    const now = this.arena.scene.time.now;
    const c = this.clovers.npc;
    const dealt = c?.dealt.get(player) ?? 0;
    const slow = this.slows.get(player);
    return {
      shuffleThreat,
      clover: !c && !this.cloverMarks.has(npc) && this.npcHand.length > 0
        && Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y) < 430,
      holdFire: this.luck.npc.pouring || (!!c && c.kind !== 'bad' && !c.passedTo && dealt >= this.passDamage('npc') - 16),
      allIn: now < this.playerStunUntil || (!!slow && slow.factor <= 0.6 && slow.until > now + 1200),
      wagerCards: this.npcHand.length,
      form: this.weaver.isActive('npc') ? this.weaver.npcReads() : null,
    };
  }

  /** Stars a side's card type carries (Dice of Doom face 6). */
  private starsFor(owner: 'player' | 'npc', type: FateCardType): number {
    return (owner === 'player' ? this.playerStars : this.npcStars).get(type) ?? 0;
  }

  /** Power multiplier a card type's stars give — doubled while a 6 is held above the head. */
  private starMult(owner: 'player' | 'npc', type: FateCardType): number {
    const stars = this.starsFor(owner, type);
    if (!stars) return 1;
    return 1 + stars * STAR_POWER * (this.heldFace(owner) === 6 ? 2 : 1);
  }

  /** The face of a side's settled, held die, or 0. */
  private heldFace(owner: 'player' | 'npc'): number {
    const die = owner === 'player' ? this.playerDie : this.npcDie;
    return die && !die.loadingSince && this.arena.scene.time.now >= die.settleAt && !this.weaver.isActive(owner) ? die.face : 0;
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Mastery — Force the Hand of Fate (luck)
  // ═══════════════════════════════════════════════════════════════════

  private gainLuck(owner: Owner, n: number): void {
    if (!this.mastered(owner) || this.mirror(owner)) return;
    const l = this.luck[owner];
    l.luck = Phaser.Math.Clamp(l.luck + n, 0, LUCK_MAX);
  }

  /** What has been poured out so far, 0–1, spent by whatever asked for it. */
  private takeStake(owner: Owner): number {
    const l = this.luck[owner];
    const s = l.stake;
    if (s <= 0) return 0;
    l.stake = 0;
    l.pouring = false;
    const c = this.casterOf(owner);
    this.fx(owner).ring(c.x, c.y, 14, 40 + s * 70, FATE.gold, 420, 3 + s * 4, 6);
    this.fx(owner).sparkle(c.x, c.y, 6 + Math.round(s * 16), 40, 10, FATE.gold);
    Sfx.playAt(s >= STAKE_HIGH ? 'jackpot' : 'sparkle', c.x, { volume: 0.4 + s * 0.4 });
    return s;
  }

  /** The luck you are sitting on, making one attack count double — and costing some of itself. */
  private luckCrit(owner: Owner): number {
    const l = this.luck[owner];
    if (!this.mastered(owner) || Math.random() >= l.luck * LUCK_CRIT_PER) return 1;
    l.luck = Math.max(0, l.luck - LUCK_CRIT_COST);
    const c = this.casterOf(owner);
    this.fx(owner).flash(c.x, c.y, 34, 9, FATE.glint);
    this.fx(owner).chips(c.x, c.y, 8, 48, 9, FATE.gold);
    Sfx.crit(c.x);
    return 2;
  }

  private updateLuck(delta: number, isPlayer: boolean, isNpc: boolean): void {
    if (isNpc && this.arena.npcMasteryActive && !this.mirror('npc') && !this.weaver.isActive('npc')) {
      // The bot saves up, then pours the lot: a half-spent bar promises nothing.
      const l = this.luck.npc;
      if (l.luck >= 75 && l.stake === 0) l.pouring = true;
      if (l.stake >= STAKE_FULL || l.luck <= 0) l.pouring = false;
    } else this.luck.npc.pouring = false;
    for (const o of ['player', 'npc'] as const) {
      const l = this.luck[o];
      if (!l.pouring || !(o === 'player' ? isPlayer : isNpc)) continue;
      const n = Math.min(l.luck, POUR_PER_S * (delta / 1000), (1 - l.stake) * LUCK_MAX);
      l.luck -= n;
      l.stake = Math.min(1, l.stake + n / LUCK_MAX);
      if (l.stake > 0.995) l.stake = 1;
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  //  Mastery — Fateweaver (bindable): the kit's side of the form
  // ═══════════════════════════════════════════════════════════════════

  /** Whether this side has the mastery ability this match. */
  private hasWeaver(owner: Owner): boolean {
    return (owner === 'player' ? this.arena.masteryBindFor('shift') : this.arena.npcMasteryBindFor('shift')) === 'fateweaver';
  }

  /** C puts the hood up, and takes it back down. */
  private handleFormKey(): boolean {
    if (!Phaser.Input.Keyboard.JustDown(this.arena.masteryKey)) return false;
    if (this.weaver.isActive('player')) { this.weaver.leave('player'); return true; }
    if (!this.weaver.canEnter('player') || this.playerAllIn) return false;
    this.allInSelecting = false;
    this.allInPicks.clear();
    this.dieDrag = null;
    this.weaver.enter('player');
    return true;
  }

  private formAbility(slot: 'e' | 'r' | 'f' | 'q'): void {
    const p = this.arena.player;
    const w = this.weaver;
    if (w.purging) { if (slot === 'q') w.confirmPurge(); return; }
    if (w.blocking) return;
    switch (slot) {
      case 'e':
        if (w.passKey()) return;
        if (p.castAbility('fate-side-shuffle', FATE_STUB_CTX)) w.doDraw('player', this.lastMouseX, this.lastMouseY);
        break;
      case 'r': if (w.canModify('player') && p.castAbility('fate-dice-of-doom', FATE_STUB_CTX)) w.doModify('player'); break;
      case 'f': if (p.castAbility('fate-clover-cleave', FATE_STUB_CTX)) w.doReroll('player'); break;
      case 'q': if (w.canPurge('player') && p.getCooldownRatio('fate-all-in') >= 1) w.openPurge(); break;
    }
  }

  private setFormLabels(on: boolean): void {
    for (const [, id, name, desc] of FORM_CARDS) {
      const ab = this.arena.player.element.abilities.find((a) => a.id === id);
      this.arena.setAbilityCardLabel(id, on ? name : ab?.name ?? name, on ? desc : ab?.description ?? '');
    }
  }

  /** The tray bar for Fateweaver's card: full while the hood is up, else its own clock. */
  weaverBarRatio(): number {
    return this.weaver.isActive('player') ? 1 : this.weaver.readyRatio('player');
  }

  /** Anything that breaks a transformation takes the hood off. */
  revertForms(f: Fighter): string[] {
    const o = this.sideOf(f);
    if (!o || !this.weaver.isActive(o)) return [];
    this.weaver.leave(o, true);
    return ['Fateweaver'];
  }

  /** Every hit that lands on anybody: what a clover is counting, and what karma is paid off with. */
  noteDamage(victim: Fighter, amount: number): void {
    for (const o of ['player', 'npc'] as const) {
      if (victim === this.casterOf(o)) this.weaver.onHurt(o, amount);
      const c = this.clovers[o];
      if (!c || c.passedTo || !this.opponentsOf(o).includes(victim)) continue;
      const n = (c.dealt.get(victim) ?? 0) + amount;
      c.dealt.set(victim, n);
      if (n < this.passDamage(o)) continue;
      c.passedTo = victim;
      this.fx(o).ring(victim.x, victim.y, 50, 16, CLOVER_COLORS[c.kind].leaf, 360, 4, 8);
      Sfx.playAt('status-mark', victim.x, { volume: 0.6 });
    }
  }

  // ── Online: what the other player's own game says their Fate did ────

  replayNet(id: string, tx: number, ty: number): void {
    const parts = id.slice('fte-'.length).split('.');
    const num = (i: number) => Number(parts[i]) || 0;
    switch (parts[0]) {
      case 'c': {
        if (!DEF_BY_TYPE.has(parts[1] as FateCardType)) return;
        const mods = [...(parts[3] ?? '')].map((d) => CARD_MODS[Number(d)]?.id).filter((m): m is CardModId => !!m);
        this.throwCard({ type: parts[1] as FateCardType, uses: 1, wear: 0, seed: 1, enchanted: parts[2] === '1', mods }, tx, ty, 'npc');
        break;
      }
      case 'd': {
        const now = this.arena.scene.time.now;
        // Turned up by hand: the second word on the same die is only where it stopped.
        if (this.npcDie && now - this.npcDie.rolledAt < 4500 && this.npcDie.rolledAt > 0 && !num(2) && now > this.npcDie.rolledAt + 200) {
          this.npcDie = { ...this.npcDie, face: num(1), settleAt: now, rolledAt: 0 };
        } else this.rollDie('npc', Phaser.Math.Clamp(num(1), 1, 6), 0, num(2) === 1);
        break;
      }
      case 'du': {
        const p = this.diePos('npc');
        this.spendDie('npc');
        this.nfx.chips(p.x, p.y, 6, 26, 9, FATE.gold);
        break;
      }
      case 'dl':
        this.npcDie ??= { face: num(1), rolledAt: 0, settleAt: 0, decideAt: 0, rerolls: 0 };
        this.npcDie.face = Phaser.Math.Clamp(num(1), 1, 6);
        this.launchDie('npc', tx, ty);
        break;
      case 'qh': if (this.npcAllIn) this.npcAllIn.holding = num(1) === 1; break;
      case 'f': this.castClover('npc', (['good', 'bad', 'jackpot'] as const)[num(1)] ?? 'good'); break;
      case 'ft': {
        const c = this.clovers.npc;
        this.clovers.npc = null;
        const kind = (['good', 'bad', 'jackpot'] as const)[num(2)] ?? c?.kind ?? 'good';
        const onUs = parts[1] === '1';
        if (onUs && this.arena.player.allyDamageBlocked) return;
        this.landClover('npc', onUs ? this.arena.player : this.arena.npc, kind, num(3) || CLOVER_STATS[kind].ms);
        break;
      }
      default: this.weaver.replay(parts, tx, ty);
    }
  }

  // ── Big Hand ledger ────────────────────────────────────────────────

  /** Opens a fresh damage tally for a card the player just played. */
  private openLedger(time: number): number {
    const id = ++this.ledgerCounter;
    this.ledgers.set(id, { total: 0, expiresAt: time + LEDGER_WINDOW_MS, credited: false });
    return id;
  }

  /**
   * Credits damage to the card that caused it. Once one card's tally crosses 50 the
   * "Big Hand" mastery requirement ticks — once per card, however far past 50 it goes.
   */
  creditCardDamage(ledgerId: number, amount: number): void {
    if (!ledgerId || amount <= 0) return;
    const ledger = this.ledgers.get(ledgerId);
    if (!ledger || ledger.credited) return;
    ledger.total += amount;
    if (ledger.total >= BIG_HAND_THRESHOLD) {
      ledger.credited = true;
      this.arena.recordMasteryStat('bigCardHits', 1);
      this.arena.showFloatingText(this.arena.player.x, this.arena.player.y - 60, '🃏 BIG HAND!', '#ffee66');
    }
  }

  private pruneLedgers(time: number): void {
    for (const [id, l] of this.ledgers) if (time > l.expiresAt) this.ledgers.delete(id);
  }

  // ── Per-frame update ───────────────────────────────────────────────

  update(time: number, delta: number, isPlayer: boolean, isNpc: boolean): void {
    this.picker?.update(delta);
    if (isPlayer) this.arena.player.setMenuGuard('fate-cards', !!this.picker || this.weaver.menuOpen);
    // Draw timers (the deal waits for a deck to be picked, and for the hood to come down)
    if (isPlayer && !this.picker && !this.weaver.isActive('player')) {
      this.playerDrawAccum += delta;
      if (this.playerDrawAccum >= this.drawMs('player')) {
        this.playerDrawAccum -= this.drawMs('player');
        if (this.playerHand.length < this.playerHandSize) this.playerHand.push(this.drawCardFor('player'));
      }
    }
    if (isPlayer) { this.refreshBar(); this.drawLuck(time); }
    if (isNpc && !this.weaver.isActive('npc')) {
      this.npcDrawAccum += delta;
      if (this.npcDrawAccum >= this.drawMs('npc')) {
        this.npcDrawAccum -= this.drawMs('npc');
        if (this.npcHand.length < this.npcHandSize) this.npcHand.push(this.drawCardFor('npc'));
      }
    }

    // A Dice of Doom dodge has to be visible on the body, or a miss just looks like lag.
    for (const [on, owner] of [[isPlayer, 'player'], [isNpc, 'npc']] as const) {
      const f = this.casterOf(owner);
      if (on && f && !f.onFateDodge) {
        f.onFateDodge = () => {
          this.fx(owner).cards(f.x, f.y, 3, { speed: 140, size: 9, life: 360, depth: 9, face: FATE.gold, tones: this.tones(owner) });
          this.fx(owner).ring(f.x, f.y, 12, 36, FATE.gold, 260, 2.5, 8);
        };
      }
    }

    // Timed stat modifiers
    this.recomputeMods(time);
    this.updateLuck(delta, isPlayer, isNpc);

    // Stun enforcement
    if (time < this.playerStunUntil) (this.arena.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    if (time < this.npcStunUntil) (this.arena.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);

    // Slash/Chill slows + Pulse knockback (override movement written earlier this frame)
    this.updateSlowsAndKnocks(time);

    // Poison ticks
    this.updatePoison(time, delta);

    // Heal orbs
    this.updateHealOrbs(time);

    // Coins and Side Shuffle trails share a single pass over active projectiles
    this.updateProjectileInteractions(time);
    this.updateCoins(time, delta);
    this.updateTrail(time);
    this.updateCutters(time, delta);
    for (const o of ['player', 'npc'] as const) this.updateClover(o, time, delta);
    this.updateCloverMarks(time, delta);
    this.weaver.update(time, delta, isNpc && this.arena.npcMasteryActive && this.hasWeaver('npc'));

    // Dice of Doom: held dice (regen, the bot's decision), launched dice
    if (isPlayer) this.updateHeldDie('player', time, delta);
    if (isNpc) this.updateHeldDie('npc', time, delta);
    this.updateDieShots(time, delta);

    // Lightning strikes
    this.updateLightningStrikes(time);

    this.updateBoomerangs(time);
    this.updateSnowballs(time, delta);

    // Expiring Big Hand tallies
    this.pruneLedgers(time);

    // All In orbits
    if (this.playerAllIn) this.updateAllIn(this.playerAllIn, time, delta, 'player');
    if (this.npcAllIn) this.updateAllIn(this.npcAllIn, time, delta, 'npc');

    // ── Visuals: rigs, auras, and one repaint of every world object ──
    this.updateAvatars(delta, isPlayer, isNpc);
    this.updateAuras(delta, time, isPlayer, isNpc);
    this.drawWorld(time);
  }

  /**
   * Builds (on first frame) and drives the card-sharp rig for whichever fighters are Fate. The
   * player faces the cursor; the NPC faces whoever it is fighting. Intensity climbs while a
   * wager is on the table, which widens the arms and lifts the card crown.
   */
  private updateAvatars(delta: number, isPlayer: boolean, isNpc: boolean): void {
    const { player, npc } = this.arena;

    if (isPlayer && player?.active) {
      this.playerAvatar = this.rigFor('player', this.playerAvatar);
      const aimX = this.lastMouseX || player.x + 1;
      const aimY = this.lastMouseY || player.y;
      this.playerAvatar.setFacing(Math.atan2(aimY - player.y, aimX - player.x));
      this.playerAvatar.setIntensity(this.playerAllIn ? 1.4 : this.playerMods.length > 0 ? 1.15 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (isNpc && npc?.active) {
      this.npcAvatar = this.rigFor('npc', this.npcAvatar);
      this.npcAvatar.setMastered(this.arena.npcMasteryActive);
      this.npcAvatar.setFacing(Math.atan2(player.y - npc.y, player.x - npc.x));
      this.npcAvatar.setIntensity(this.npcAllIn ? 1.4 : 1);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
  }

  /** The dealer's rig, or the hooded scribe's while that side is a Fateweaver. */
  private rigFor(owner: Owner, cur: BaseAvatar | null): BaseAvatar {
    const form = this.weaver.isActive(owner);
    let rig = cur;
    if (rig && (rig instanceof WeaverAvatar) !== form) { rig.destroy(); rig = null; }
    rig ??= form ? new WeaverAvatar(this.arena.scene, this.col(owner))
      : new FateAvatar(this.arena.scene, this.col(owner), owner === 'player' ? HOUSE_TONES : NPC_TONES);
    if (rig instanceof WeaverAvatar) rig.setKarma(this.weaver.karma(owner));
    return rig;
  }

  /**
   * Persistent tells: the Buff card's rising suits, and a drip on every poisoned fighter. Poison in particular has to be readable
   * between ticks, not only on the frame it fires.
   */
  private updateAuras(delta: number, time: number, isPlayer: boolean, isNpc: boolean): void {
    const { player, npc, scene } = this.arena;

    const driveBuff = (owner: 'player' | 'npc', on: boolean) => {
      const fighter = owner === 'player' ? player : npc;
      const cur = owner === 'player' ? this.playerBuffAura : this.npcBuffAura;
      if (!on || !fighter?.active) {
        if (cur) { cur.destroy(); if (owner === 'player') this.playerBuffAura = null; else this.npcBuffAura = null; }
        return;
      }
      let aura = cur;
      if (!aura) {
        aura = new FateAura(scene, this.col(owner), 'buff', 32, 3);
        if (owner === 'player') this.playerBuffAura = aura; else this.npcBuffAura = aura;
      }
      aura.update(delta, fighter.x, fighter.y, fighter.forceInvisible ? 0 : fighter.alpha);
    };
    // Only "helpful" mods raise the buff aura — a penalty shouldn't look like a reward.
    const buffed = (mods: FateMod[]) => mods.some((m) => m.until > time
      && (m.stat === 'dodge' ? m.mult > 0 : m.stat === 'dmgTaken' || m.stat === 'cd' ? m.mult < 1 : m.mult > 1));
    driveBuff('player', isPlayer && buffed(this.playerMods));
    driveBuff('npc', isNpc && buffed(this.npcMods));

    for (const [victim, aura] of this.poisonAuras) {
      if (!this.poison.has(victim) || !victim.active || victim.hp <= 0) {
        aura.destroy();
        this.poisonAuras.delete(victim);
        continue;
      }
      aura.update(delta, victim.x, victim.y, victim.forceInvisible ? 0 : victim.alpha);
    }
  }

  /**
   * One repaint of every world object the kit owns. All of them turn, spin or roll, so none of
   * them can be a sprite with a tween on it.
   */
  private drawWorld(time: number): void {
    const g = this.ground();
    const air = this.air();
    const t = time / 1000;
    g.clear();
    air.clear();

    // Side Shuffle decoys: face-down cards lying where the caster just was, fading at the end.
    for (const c of this.trail) {
      const left = (c.expiresAt - time) / TRAIL_LIFE_MS;
      const drop = Phaser.Math.Clamp((time - c.bornAt) / 140, 0, 1);
      const a = Math.min(1, left * 3) * drop;
      fateCardLayered(g, this.col(c.owner), this.tones(c.owner), c.x, c.y - (1 - drop) * 14, c.angle,
        13, 18, 1, 0.9 * a, { faceDown: true });
      g.lineStyle(1.2, this.col(c.owner)(FATE.mint), 0.35 * a * (0.6 + 0.4 * Math.sin(t * 6 + c.angle * 3)));
      g.strokeCircle(c.x, c.y, TRAIL_HIT_R);
    }

    for (const s of this.lightningStrikes) {
      // The telegraph tightens over its window, so you can read how long you have to move.
      const span = Math.max(1, s.resolveAt - s.openedAt);
      const ready = Phaser.Math.Clamp((time - s.openedAt) / span, 0, 1);
      const col = this.col(s.owner);
      const boltR = splashOf(this.casterOf(s.owner), 70);
      g.fillStyle(col(0xffee44), 0.14 + ready * 0.16);
      g.fillCircle(s.x, s.y, boltR);
      g.lineStyle(2 + ready * 2, col(0xffee44), 0.55 + ready * 0.4);
      g.strokeCircle(s.x, s.y, boltR * (1 - ready * 0.28));
      for (let i = 0; i < 8; i++) {
        const a = t * (1 + ready * 5) + (i / 8) * TAU;
        g.fillStyle(col(i % 2 === 0 ? FATE.gold : FATE.ivory), 0.8);
        g.fillCircle(s.x + Math.cos(a) * boltR * (1 - ready * 0.28), s.y + Math.sin(a) * boltR * (1 - ready * 0.28), 2.6);
      }
    }

    for (const o of this.healOrbs) {
      const col = this.col(o.owner);
      const beat = 0.85 + 0.15 * Math.sin(t * 4 + o.phase);
      g.fillStyle(col(0x44dd88), 0.22);
      g.fillCircle(o.x, o.y, 14 * beat);
      g.fillStyle(col(0x44dd88), 0.9);
      g.fillCircle(o.x, o.y, 7 * beat);
      g.fillStyle(col(FATE.blood), 0.95);
      suitGlyph(g, 'heart', o.x, o.y, 4.4 * beat);
      g.fillStyle(col(FATE.ivory), 0.8);
      g.fillCircle(o.x - 2.4, o.y - 3, 1.6);
    }

    // ── Airborne, over the fighters ──────────────────────────────────
    for (const c of this.coins) {
      const paired = this.coins.some((o) => o !== c && o.pairId === c.pairId);
      FateFx.drawCoin(air, this.col(c.owner), c.x, c.y, 9, t, 1, paired);
    }

    for (const b of this.boomerangs) {
      // Boomerangs are literally thrown cards, so they are drawn as one, mid-tumble.
      FateFx.drawFlyingCard(air, this.col(b.owner), this.tones(b.owner),
        b.x, b.y, b.angle + Math.PI / 2, 15, t * 2, 0xffe000, 'club');
    }

    for (const s of this.snowballs) {
      const col = this.col(s.owner);
      const heading = Math.atan2(s.vy, s.vx);
      air.fillStyle(col(0xa8e6ff), 0.2);
      air.fillCircle(s.x, s.y, 18);
      FateFx.drawFlyingCard(air, col, this.tones(s.owner), s.x, s.y, heading, 14, t * 2.4, 0xd6f2ff, 'diamond');
      // Frost shedding off the leading edge.
      for (let i = 0; i < 3; i++) {
        const a = heading + Math.PI + (i - 1) * 0.5;
        air.fillStyle(col(FATE.ivory), 0.55);
        air.fillCircle(s.x + Math.cos(a) * 13, s.y + Math.sin(a) * 13, 2.4);
      }
    }

    // Held dice: tumbling while they roll, then floating face-up above the head with a gilt rim.
    for (const owner of ['player', 'npc'] as const) {
      const die = owner === 'player' ? this.playerDie : this.npcDie;
      if (!die) continue;
      const caster = this.casterOf(owner);
      if (!caster?.active) continue;
      const rolling = time < die.settleAt && !die.loadingSince;
      let pos = this.diePos(owner);
      if (owner === 'player' && this.dieDrag?.moved) {
        // Grabbed and dragged: the die follows the cursor, with a dotted aim line back to you.
        pos = { x: this.lastMouseX, y: this.lastMouseY };
        const overHand = this.slotAt(this.lastMouseX, this.lastMouseY) >= 0;
        if (!overHand) {
          const ang = Math.atan2(pos.y - caster.y, pos.x - caster.x);
          for (let k = 1; k <= 5; k++) {
            air.fillStyle(this.col(owner)(FATE.gold), 0.5 - k * 0.07);
            air.fillCircle(pos.x + Math.cos(ang) * k * 14, pos.y + Math.sin(ang) * k * 14, 2.2);
          }
        }
      }
      const rollT = Phaser.Math.Clamp((time - die.rolledAt) / DIE_ROLL_MS, 0, 1);
      const face = rolling ? 1 + Math.floor((t * 22) % 6) : die.face;
      const lift = rolling ? Math.sin(rollT * Math.PI) * 16 : 0;
      if (!rolling) {
        // A held die glows the colour of what it is doing for you right now.
        air.fillStyle(this.col(owner)(FATE.gold), 0.16 + 0.06 * Math.sin(t * 5));
        air.fillCircle(pos.x, pos.y, DIE_SIZE * 1.05);
      }
      FateFx.drawDie(air, this.col(owner), pos.x, pos.y - lift, DIE_SIZE, face,
        rolling ? rollT * 9 : Math.sin(t * 1.6) * 0.12,
        { tumble: rolling ? (rollT * 4) % 1 : 0, rim: rolling ? undefined : FATE.gold, shadow: false });
      if (die.pair) {
        FateFx.drawDie(air, this.col(owner), caster.x + 30, caster.y - DIE_LIFT - lift + Math.sin(t * 3) * 3, DIE_SIZE, face,
          rolling ? -rollT * 8 : 0.14, { tumble: rolling ? (rollT * 4 + 0.4) % 1 : 0, rim: FATE.gold, shadow: false });
      }
      if (die.loadingSince) {
        // Loaded Dice: a ring filling toward the next face.
        const p = ((time - die.loadingSince) % LOAD_STEP_MS) / LOAD_STEP_MS;
        air.lineStyle(3.5, this.col(owner)(FATE.shade), 0.8); air.strokeCircle(pos.x, pos.y, 21);
        air.lineStyle(3.5, this.col(owner)(FATE.gold), 1);
        air.beginPath(); air.arc(pos.x, pos.y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * (die.face >= 6 ? 1 : p)); air.strokePath();
      }
    }

    for (const d of this.dieShots) {
      const col = this.col(d.owner);
      const heading = Math.atan2(d.vy, d.vx);
      // A short smear behind it in the face's colour, then the rolling die.
      for (let k = 1; k <= 3; k++) {
        air.fillStyle(col(d.face === 6 ? FATE.blood : FATE.gold), 0.18 - k * 0.04);
        air.fillCircle(d.x - Math.cos(heading) * k * d.size * 0.6, d.y - Math.sin(heading) * k * d.size * 0.6, d.size * (0.6 - k * 0.1));
      }
      FateFx.drawDie(air, col, d.x, d.y, d.size, d.face, d.spin, { tumble: (d.spin / 2) % 1, shadow: false });
    }

    this.drawClovers(g, air, time);
    for (const c of this.cutters) {
      const heat = Phaser.Math.Clamp(1 - (c.goAt - time) / CUTTER_TURN_MS, 0, 1);
      drawCutter(air, this.col(c.owner), c.x, c.y, c.ang, c.spin, heat, 1 + (1 - heat) * 0.15);
    }
    this.weaver.drawWorld(g, air, time);

    for (const allIn of [this.playerAllIn, this.npcAllIn]) {
      if (!allIn) continue;
      const span = Math.max(1, allIn.orbitMs);
      const ready = Phaser.Math.Clamp(1 - (allIn.activatesAt - time) / span, 0, 1);
      FateFx.drawWheel(air, this.col(allIn.owner), allIn.x, allIn.y, allIn.radius, t, ready, allIn.held > 0);
      if (allIn.held > 0) {
        // Never Quit!: where its edge was, and how hot it has got.
        const c = this.col(allIn.owner);
        air.lineStyle(1.4, c(FATE.gold), 0.4); air.strokeCircle(allIn.x, allIn.y, allIn.baseRadius);
        const n = Math.min(12, 3 + Math.floor(allIn.held * 3));
        for (let i = 0; i < n; i++) {
          const a = t * 5 + (i / n) * TAU, r = allIn.radius + 5 + ((t * 40 + i * 7) % 14);
          air.fillStyle(c(i % 2 ? FATE.blood : FATE.glint), 0.9); air.fillCircle(allIn.x + Math.cos(a) * r, allIn.y + Math.sin(a) * r, 2.4);
        }
      }
    }
  }

  // ── Slows (Slash/Chill) + knockback (Pulse) enforcement ────────────

  private applySlow(target: Fighter, factor: number, ms: number): void {
    const now = this.arena.scene.time.now;
    const cur = this.slows.get(target);
    if (!cur || cur.until < now || factor < cur.factor) this.slows.set(target, { factor, until: now + ms });
    else cur.until = Math.max(cur.until, now + ms);
  }

  private applyKnockback(target: Fighter, vx: number, vy: number, ms: number): void {
    this.knocks.set(target, { vx, vy, until: this.arena.scene.time.now + ms });
  }

  private updateSlowsAndKnocks(time: number): void {
    for (const [target, s] of this.slows) {
      if (time >= s.until) { this.slows.delete(target); continue; }
      const body = target.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(body.velocity.x * s.factor, body.velocity.y * s.factor);
    }
    for (const [target, k] of this.knocks) {
      if (time >= k.until) { this.knocks.delete(target); continue; }
      (target.body as Phaser.Physics.Arcade.Body).setVelocity(k.vx, k.vy);
    }
  }

  // ── Mods (Buff card, Dice of Doom) ────────────────────────────────

  private addMod(owner: 'player' | 'npc', stat: FateModStat, mult: number, durationMs: number, key?: string): void {
    const now = this.arena.scene.time.now;
    const list = owner === 'player' ? this.playerMods : this.npcMods;
    // A keyed one replaces itself, so a second helping lasts longer rather than counting twice.
    const old = key ? list.findIndex((m) => m.key === key && m.stat === stat) : -1;
    if (old >= 0) list.splice(old, 1);
    list.push({ stat, mult, until: now + durationMs, key });
  }

  private combinedMult(owner: 'player' | 'npc', stat: FateModStat, time: number): number {
    const list = owner === 'player' ? this.playerMods : this.npcMods;
    let m = 1;
    for (const mod of list) if (mod.stat === stat && mod.until > time) m *= mod.mult;
    return m;
  }

  /**
   * Everything the kit has done to anybody's numbers, written fresh each frame to Fighter fields of
   * its own. Either duellist can be carrying some whether or not they are Fate, since a clover can
   * be handed over. A replica's own share arrives from its owner's game, so it is left alone here.
   */
  private recomputeMods(time: number): void {
    const fates = { player: this.arena.isPlayerFate, npc: this.npcIsFate() };
    for (const owner of ['player', 'npc'] as const) {
      const list = owner === 'player' ? this.playerMods : this.npcMods;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].until <= time) list.splice(i, 1);
    }
    for (const owner of ['player', 'npc'] as const) {
      const f = this.casterOf(owner), foe: Owner = owner === 'player' ? 'npc' : 'player';
      if (!f) continue;
      // A weakened Fate counts it in `dmgMultFor`; anyone else's blows are cut where they land.
      const foeDeals = fates[foe] ? 1 : this.combinedMult(foe, 'dmgDealt', time);
      f.fateIncomingMult = f.netGhost ? 1 : this.combinedMult(owner, 'dmgTaken', time) * foeDeals;
      f.fateCooldownMult = this.combinedMult(owner, 'cd', time) * (this.heldFace(owner) === 4 ? 0.9 : 1);
      if (fates[owner]) {
        f.fateDodge = this.dodgeChanceFor(owner, time);
        f.fateCurseCrit = this.weaver.critOn(owner);
      }
    }
    for (const [f, list] of this.bodyMods) {
      const live = list.filter((m) => m.until > time && f.active);
      f.fateIncomingMult = live.reduce((n, m) => n * m.inc, 1);
      f.fateOutgoingMult = live.reduce((n, m) => n * m.out, 1);
      if (live.length) this.bodyMods.set(f, live); else this.bodyMods.delete(f);
    }
  }

  private npcIsFate(): boolean { return this.arena.npc?.element?.id === 'fate'; }

  /** Read by the scene's speed chain, for whichever side a clover or a Buff card is on. */
  speedMult(owner: Owner): number {
    return this.combinedMult(owner, 'speed', this.arena.scene.time.now) * (this.heldFace(owner) === 3 ? 1.15 : 1);
  }

  private sideOf(f: Fighter): Owner | null { return f === this.arena.player ? 'player' : f === this.arena.npc ? 'npc' : null; }

  private bodyMod(f: Fighter, key: string, inc: number, out: number, ms: number): void {
    const list = (this.bodyMods.get(f) ?? []).filter((m) => m.key !== key);
    list.push({ key, inc, out, until: this.arena.scene.time.now + ms });
    this.bodyMods.set(f, list);
  }

  private weaken(f: Fighter, mult: number, ms: number): void {
    const side = this.sideOf(f);
    if (side) this.addMod(side, 'dmgDealt', mult, ms, 'plague');
    else this.bodyMod(f, 'plague', 1, mult, ms);
  }

  private dmgMultFor(owner: 'player' | 'npc', time: number): number {
    const held = this.heldFace(owner) === 1 ? 1.15 : 1;
    return this.combinedMult(owner, 'dmgDealt', time) * held;
  }

  /** Dodge chance from a clicked 5 (timed) and a held 5, combined as independent rolls. */
  private dodgeChanceFor(owner: 'player' | 'npc', time: number): number {
    const list = owner === 'player' ? this.playerMods : this.npcMods;
    let miss = 1;
    for (const m of list) if (m.stat === 'dodge' && m.until > time) miss *= 1 - m.mult;
    if (this.heldFace(owner) === 5) miss *= 1 - 0.10;
    return 1 - miss;
  }


  // ── Card actions ───────────────────────────────────────────────────

  private pickNpcIndex(hand: FateCard[]): number {
    if (hand.length === 0) return -1;
    const hpRatio = this.arena.npc.hp / this.arena.npc.maxHp;
    let bestIdx = 0;
    let bestScore = -Infinity;
    hand.forEach((c, i) => {
      let s = Math.random();
      if (ATTACK_TYPES.includes(c.type)) s += 2;
      if (c.type === 'heal' && hpRatio < 0.5) s += 3;
      if (c.enchanted) s += 1;
      s += c.mods.length;
      // Bank shot: a Coin goes up first when there is something in the hand to bounce off it.
      if (c.type === 'coin') s += this.coins.some((k) => k.owner === 'npc') ? -3 : hand.some((h) => h.type === 'striker' || h.type === 'burst' || h.type === 'laser') ? 2.4 : 0;
      if (this.coins.some((k) => k.owner === 'npc') && c.type === 'laser') s += 2;
      if (s > bestScore) { bestScore = s; bestIdx = i; }
    });
    return bestIdx;
  }

  doThrowCard(tx: number, ty: number, owner: 'player' | 'npc'): void {
    if (this.mirror(owner)) return; // their relay says which card it was
    if (this.weaver.isActive(owner)) { this.weaver.useCard(owner, tx, ty); return; }
    const hand = owner === 'player' ? this.playerHand : this.npcHand;
    const idx = owner === 'player' ? this.playerSelected : this.pickNpcIndex(hand);
    if (idx < 0 || idx >= hand.length) return;
    const card = hand[idx];

    // Force the Hand of Fate: luck poured out before this throw writes on the card in your hand.
    const stake = this.takeStake(owner);
    if (stake > 0) {
      const n = stake >= STAKE_FULL ? 3 : stake >= STAKE_HIGH ? 2 : Math.random() < stake * 2.2 ? 1 : 0;
      this.modify(card, n);
    }
    const crit = this.luckCrit(owner) * (1 + stake * 0.25);
    if (owner === 'player') this.arena.broadcast(`fte-c.${card.type}.${card.enchanted ? 1 : 0}.${card.mods.map((m) => CARD_MODS.findIndex((d) => d.id === m)).join('')}`);
    this.throwCard(card, tx, ty, owner, crit);

    card.uses -= 1;
    card.wear += 1;
    if (card.uses <= 0) {
      hand.splice(hand.indexOf(card), 1);
      if (owner === 'player' && this.playerSelected >= hand.length) {
        this.playerSelected = Math.max(0, hand.length - 1);
      }
      this.paintCardShredded(card, owner);
    }
    if (card.mods.includes('drawing')) this.dodgeDraw(owner);
  }

  /** What a throw does, from the card alone — which is also all an online opponent's relay carries. */
  private throwCard(card: FateCard, tx: number, ty: number, owner: Owner, crit = 1): void {
    const time = this.arena.scene.time.now;
    const caster = this.casterOf(owner);
    // Open a damage tally so everything this one card ends up dealing — including
    // delayed projectiles, poison ticks and coin bounces — feeds the Big Hand stat.
    const ledgerId = owner === 'player' ? this.openLedger(time) : 0;
    const go = (): void => {
      this.activeLedgerId = ledgerId;
      this.executeCard(card, tx, ty, owner, this.arena.scene.time.now, crit);
      this.activeLedgerId = 0;
    };
    this.paintCardPlayed(card, tx, ty, owner);
    go();
    if (card.mods.includes('twin')) this.arena.scene.time.delayedCall(TWIN_DELAY_MS, () => {
      if (!caster.active || caster.hp <= 0) return;
      if (owner === 'player') { tx = this.lastMouseX; ty = this.lastMouseY; }
      this.paintCardPlayed(card, tx, ty, owner);
      go();
    });
    if (card.mods.includes('slicing')) this.spawnCutters(owner, caster.x, caster.y, 2, 8);
    if (card.mods.includes('blessed')) {
      if (!this.mirror(owner)) caster.heal(BLESSED_HEAL);
      this.fx(owner).sparkle(caster.x, caster.y, 7, 26, 9, 0xfff0a8);
    }
  }

  /** A card's last throw tears it apart: scraps of it flutter off the caster's hand. */
  private paintCardShredded(card: FateCard, owner: 'player' | 'npc'): void {
    const def = DEF_BY_TYPE.get(card.type)!;
    const caster = this.casterOf(owner);
    const hand = this.avatar(owner)?.castHand() ?? { x: caster.x, y: caster.y };
    this.fx(owner).cards(hand.x, hand.y, 7, {
      size: 5, speed: 90, life: 700, fall: 30, face: def.color, tones: this.tones(owner),
    });
    if (owner === 'player') {
      this.arena.showFloatingText(caster.x, caster.y - 52, `💔 ${def.name} shredded`, '#ff9a7a');
    }
  }

  private executeCard(card: FateCard, tx: number, ty: number, owner: 'player' | 'npc', time: number, crit = 1): void {
    const strong = card.enchanted;
    const mult = (strong ? 2 : 1) * (card.mods.includes('sharp') ? SHARP_MULT : 1) * crit;
    const dmg = Math.round(BASE_DMG[card.type] * mult * this.starMult(owner, card.type) * this.dmgMultFor(owner, time));
    switch (card.type) {
      case 'laser': this.castLaser(tx, ty, owner, dmg); break;
      case 'burst': this.castBurst(tx, ty, owner, dmg); break;
      case 'barrier': this.castBarrier(owner, dmg, strong); break;
      case 'explosion': this.castExplosion(tx, ty, owner, dmg); break;
      case 'infect': this.castInfect(tx, ty, owner, dmg, strong); break;
      case 'coin': this.castCoin(owner, strong); break;
      case 'heal': this.castHeal(owner, dmg); break;
      case 'buff': this.castBuff(owner, mult * this.starMult(owner, card.type)); break;
      case 'lightning': this.castLightning(tx, ty, owner, dmg, strong ? 4000 : 2000); break;
      case 'boomerang': this.castBoomerang(owner, dmg); break;
      case 'slash': this.castSlash(tx, ty, owner, dmg); break;
      case 'phase': this.castPhase(tx, ty, owner, dmg); break;
      case 'striker': this.castStriker(tx, ty, owner, dmg); break;
      case 'pulse': this.castPulse(owner, dmg); break;
      case 'chill': this.castChill(tx, ty, owner, dmg); break;
      case 'chain': this.castChain(tx, ty, owner, dmg); break;
      case 'emperor': this.castEmperor(tx, ty, owner, dmg); break;
    }
  }

  private opponentsOf(owner: 'player' | 'npc'): Fighter[] {
    // A co-op ally sits in the npc slot too; nothing of theirs may touch us, slows and stuns included.
    return owner === 'player' ? this.arena.enemies : this.arena.player.allyDamageBlocked ? [] : [this.arena.player];
  }

  /**
   * The flourish every card shares: the caster's gesture, the card leaving their hand, and an
   * escalation that scales with how loaded the card was.
   */
  private paintCardPlayed(card: FateCard, tx: number, ty: number, owner: 'player' | 'npc'): void {
    const caster = this.casterOf(owner);
    const fx = this.fx(owner);
    const def = DEF_BY_TYPE.get(card.type)!;
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    // Cards thrown at your own feet (Buff, Barrier, Coin, Boomerang, Pulse, Heal) point up instead,
    // so the flourish doesn't stab sideways at nothing.
    const selfCast = card.type === 'buff' || card.type === 'barrier' || card.type === 'coin'
      || card.type === 'boomerang' || card.type === 'pulse' || card.type === 'heal';
    const gestureAng = selfCast ? -Math.PI / 2 : ang;

    this.avatar(owner)?.play(CARD_GESTURES[card.type], gestureAng);

    const tier = Math.min(2, (card.enchanted ? 1 : 0) + card.mods.length);
    const tones = this.tones(owner);
    const hand = this.avatar(owner)?.castHand() ?? { x: caster.x, y: caster.y };
    fx.flick(hand.x, hand.y, gestureAng, def.color, 1 + tier * 0.35, 9, tones, CARD_SUITS[card.type]);

    if (tier > 0) {
      const glow = card.mods.length ? MOD_BY_ID.get(card.mods[0])!.color : FATE.gold;
      fx.ring(caster.x, caster.y, 12, 44 + tier * 22, glow, 320 + tier * 140, 3 + tier, 5);
      fx.sparkle(caster.x, caster.y, 5 + tier * 6, 34 + tier * 14, 10, glow);
      if (tier > 1) fx.chips(caster.x, caster.y, 7, 52, 6, FATE.gold);
    }
  }

  // ── Laser ──────────────────────────────────────────────────────────

  private castLaser(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const lid = this.activeLedgerId;
    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    const range = 1400;
    const W = scene.scale.width; const H = scene.scale.height;

    const pts: { x: number; y: number }[] = [{ x: caster.x, y: caster.y }];
    const px = caster.x, py = caster.y, dx = Math.cos(angle), dy = Math.sin(angle);
    let far = range;
    if (dx > 1e-6) far = Math.min(far, (W - px) / dx);
    if (dx < -1e-6) far = Math.min(far, -px / dx);
    if (dy > 1e-6) far = Math.min(far, (H - py) / dy);
    if (dy < -1e-6) far = Math.min(far, -py / dy);
    pts.push({ x: px + dx * far, y: py + dy * far });

    // Damage each opponent at most once across all beam segments.
    for (const target of this.opponentsOf(owner)) {
      if (!target.active || target.hp <= 0) continue;
      let onBeam = false;
      for (let s = 0; s + 1 < pts.length && !onBeam; s++) {
        if (this.pointToSegmentDist(target.x, target.y, pts[s].x, pts[s].y, pts[s + 1].x, pts[s + 1].y) <= 28) onBeam = true;
      }
      if (onBeam) {
        target.takeDamage(dmg);
        this.creditCardDamage(lid, dmg);
        this.arena.spawnHitFlash(target.x, target.y, this.col(owner)(0xff3333));
        this.fx(owner).payout(target.x, target.y, 40, {
          cards: 5, chips: 2, litter: false, depth: 9, face: 0xff3333, tones: this.tones(owner),
        });
      }
    }

    // If the first beam segment passes over one of the caster's own coins, it
    // reflects off the nearest one into a 2× (4× if paired) coin bounce.
    const a = pts[0]; const b = pts[1];
    let bestCoinIdx = -1, bestCoinDist = Infinity;
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if ((c.owner === 'player') !== (owner === 'player')) continue;
      const perp = this.pointToSegmentDist(c.x, c.y, a.x, a.y, b.x, b.y);
      const forwardDot = (c.x - a.x) * Math.cos(angle) + (c.y - a.y) * Math.sin(angle);
      if (perp <= 22 && forwardDot > 0 && forwardDot < bestCoinDist) { bestCoinDist = forwardDot; bestCoinIdx = i; }
    }
    if (bestCoinIdx >= 0) this.reflectCoin(bestCoinIdx, dmg);

    // The beam is a stream of cards dealt down it.
    const fx = this.fx(owner);
    for (let s = 0; s + 1 < pts.length; s++) {
      const p0 = pts[s], p1 = pts[s + 1];
      scene.time.delayedCall(s * 40, () =>
        fx.dealtBeam(p0.x, p0.y, p1.x, p1.y, 0xff3333, 9, this.tones(owner), 4));
    }
  }

  private pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax; const dy = by - ay;
    const lenSq = dx * dx + dy * dy || 1;
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx; const cy = ay + t * dy;
    return Math.sqrt((px - cx) ** 2 + (py - cy) ** 2);
  }

  // ── Burst ──────────────────────────────────────────────────────────

  private castBurst(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const isPlayer = owner === 'player';
    const caster = isPlayer ? this.arena.player : this.arena.npc;
    const baseAngle = Math.atan2(ty - caster.y, tx - caster.x);
    const speed = 480;
    const degs = [-24, -12, 0, 12, 24];
    for (const deg of degs) {
      const angle = baseAngle + deg * (Math.PI / 180);
      const proj = new Projectile(this.arena.scene, caster.x, caster.y, 'proj-fate-burst', dmg, isPlayer);
      (proj as any).fateLedgerId = this.activeLedgerId;
      this.arena.projectiles.add(proj);
      proj.launch(Math.cos(angle) * speed, Math.sin(angle) * speed);
      proj.setRotation(angle);
    }
    // The cone the pellets left through, so a spray reads as one shot rather than five beads.
    this.fx(owner).cards(caster.x, caster.y, degs.length, {
      speed: 240, spread: 0.44, angle: baseAngle,
      size: 10, life: 340, fall: 6, depth: 7, face: 0xff8800, tones: this.tones(owner),
    });
  }

  // ── Barrier ────────────────────────────────────────────────────────

  private castBarrier(owner: 'player' | 'npc', dmg: number, strong: boolean): void {
    const isPlayer = owner === 'player';
    const caster = isPlayer ? this.arena.player : this.arena.npc;
    const speed = 380;
    const count = 18;
    // The defence: a shield charge that eats the next whole hit (two if glyphed), capped so a
    // hand of Barriers can't stockpile immunity.
    caster.shieldCharges = Math.min(3, caster.shieldCharges + (strong ? 2 : 1));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const proj = new Projectile(this.arena.scene, caster.x, caster.y, 'proj-fate-barrier', dmg, isPlayer);
      (proj as any).fateLedgerId = this.activeLedgerId;
      this.arena.projectiles.add(proj);
      proj.launch(Math.cos(angle) * speed, Math.sin(angle) * speed);
      proj.setRotation(angle);
    }
    // The wall going up: a full ring of cards laid out around the caster.
    this.fx(owner).ring(caster.x, caster.y, 8, 50, 0x4488ff, 420, 4, 6);
  }

  // ── Explosion ──────────────────────────────────────────────────────

  private castExplosion(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const dist = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
    const travelMs = Math.max(150, (dist / 500) * 1000);
    const lid = this.activeLedgerId;

    const fx = this.fx(owner);
    const tones = this.tones(owner);
    const startX = caster.x, startY = caster.y;
    const heading = Math.atan2(ty - startY, tx - startX);
    // Shared with the detonation below: a bomb that bounced off a coin must not also go off.
    const flight = { reflected: false };

    // The bomb is a card in flight — it tumbles the whole way and its fuse burns visibly down,
    // so a thrown Explosion is legible as a thrown thing rather than as a sliding dot.
    fx.anim(8, travelMs, (g, t) => {
      if (flight.reflected) return;
      const bx = startX + (tx - startX) * t;
      const by = startY + (ty - startY) * t;

      // If the bomb crosses one of the caster's own coins mid-flight, it bounces off into the
      // same 2× (4× if paired) coin beam instead of exploding.
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if ((c.owner === 'player') !== (owner === 'player')) continue;
        if (Phaser.Math.Distance.Between(bx, by, c.x, c.y) <= 22) {
          flight.reflected = true;
          this.reflectCoin(i, dmg);
          return;
        }
      }

      FateFx.drawFlyingCard(g, this.col(owner), tones, bx, by, heading, 17, t * 10, 0xcc2222, 'diamond');
      // Fuse: a spark riding the card's leading corner, hotter the closer it is to landing.
      const fuse = 0.5 + 0.5 * Math.sin(t * (14 + t * 40));
      g.fillStyle(this.col(owner)(t > 0.7 ? FATE.ivory : FATE.gold), 0.9 * fuse);
      g.fillCircle(bx + Math.cos(heading) * 11, by + Math.sin(heading) * 11, 2.4 + t * 2.4);
    });

    scene.time.delayedCall(travelMs, () => {
      if (flight.reflected) return;
      const radius = splashOf(this.casterOf(owner), 90);
      for (const target of this.opponentsOf(owner)) {
        if (!target.active || target.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(tx, ty, target.x, target.y) <= radius) {
          target.takeDamage(dmg);
          this.creditCardDamage(lid, dmg);
        }
      }
      fx.payout(tx, ty, radius, {
        cards: 9, chips: 4,
        duration: 400, depth: 9, face: 0xff8800, tones,
      });
      this.arena.spawnHitFlash(tx, ty, this.col(owner)(0xff4400));
      scene.cameras.main.shake(150, 0.004);
    });
  }

  // ── Infect ─────────────────────────────────────────────────────────

  private castInfect(tx: number, ty: number, owner: 'player' | 'npc', dmg: number, enchanted: boolean): void {
    const isPlayer = owner === 'player';
    const caster = isPlayer ? this.arena.player : this.arena.npc;
    const dotDps = enchanted ? 6 : 3;
    const durMs = 3000;
    const lid = this.activeLedgerId;
    for (let i = 0; i < 3; i++) {
      this.arena.scene.time.delayedCall(i * 100, () => {
        if (!caster.active) return;
        const dx = tx - caster.x;
        const dy = ty - caster.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const proj = new Projectile(this.arena.scene, caster.x, caster.y, 'proj-fate-infect', dmg, isPlayer);
        (proj as any).fateInfectDps = dotDps;
        (proj as any).fateInfectDurMs = durMs;
        (proj as any).fateLedgerId = lid;
        this.arena.projectiles.add(proj);
        proj.launch((dx / len) * 460, (dy / len) * 460);
      });
    }
  }

  /** Called from ArenaScene's hit pipeline when a proj-fate-infect projectile connects. */
  applyPoison(target: Fighter, dps: number, time: number, durMs = 3000, ledgerId = 0): void {
    let p = this.poison.get(target);
    if (!p) {
      p = { until: 0, dps: 0, tickAccum: 0, ledgerId };
      this.poison.set(target, p);
      // The infection lands with a splash and then leaves a drip that reads between ticks.
      this.pfx.payout(target.x, target.y, 34, {
        cards: 4, chips: 0, litter: false, depth: 9, face: 0x55cc55, tones: HOUSE_TONES,
      });
      this.poisonAuras.set(target, new FateAura(this.arena.scene, this.pcol, 'poison', 26, 4));
    }
    p.until = Math.max(p.until, time + durMs * target.statusDurMult);
    p.dps = Math.max(p.dps, dps);
    // Refreshing with a newer card re-points the tally so its ticks count toward that card.
    if (ledgerId) p.ledgerId = ledgerId;
  }

  private updatePoison(time: number, delta: number): void {
    for (const [target, p] of this.poison) {
      if (time > p.until) {
        this.poison.delete(target);
        continue;
      }
      p.tickAccum += delta;
      if (p.tickAccum >= 1000) {
        p.tickAccum -= 1000;
        if (target.active && target.hp > 0) {
          target.takeDamage(p.dps, { dot: true });
          this.creditCardDamage(p.ledgerId, p.dps);
          // A tick that isn't visible on the victim is just a number appearing out of nowhere.
          this.pfx.cards(target.x, target.y, 2, {
            speed: 60, size: 6, life: 420, fall: 30, depth: 7, face: 0x55cc55, tones: HOUSE_TONES,
          });
        }
      }
    }
  }

  // ── Coin ───────────────────────────────────────────────────────────

  private castCoin(owner: 'player' | 'npc', enchanted: boolean): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const time = scene.time.now;
    const count = enchanted ? 2 : 1;
    const pairId = this.coinPairCounter++;
    for (let i = 0; i < count; i++) {
      const x = caster.x + (i - (count - 1) / 2) * 26;
      this.coins.push({
        x, y: caster.y, vy: -260,
        risingUntil: time + 500, expiresAt: time + 6000,
        owner, pairId, ledgerId: this.activeLedgerId,
      });
      // The toss: sparks off the hand as the coin leaves it.
      this.fx(owner).sparkle(x, caster.y, 5, 16, 9, FATE.gold);
    }
    void scene;
  }

  private updateCoins(time: number, delta: number): void {
    const bottom = this.arena.scene.scale.height - 40;
    const dt = delta / 1000;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (time > c.expiresAt) { this.coins.splice(i, 1); continue; }
      if (time < c.risingUntil) {
        c.y += c.vy * dt;
      } else {
        c.vy = 50;
        c.y = Math.min(bottom, c.y + c.vy * dt);
      }
    }
  }

  /** Reflects an owner-matching projectile off a coin into a 2× (4× if paired/enchanted) hitscan laser. */
  private tryReflectOffCoin(proj: Projectile, time: number): boolean {
    void time;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      const sameOwner = (c.owner === 'player') === proj.isFromPlayer;
      if (!sameOwner) continue;
      if (Phaser.Math.Distance.Between(proj.x, proj.y, c.x, c.y) > 18) continue;
      this.reflectCoin(i, proj.damage);
      return true;
    }
    return false;
  }

  /**
   * Bounces `incomingDamage` off the coin at index `i` (and its pair) into a 2×
   * (4× if paired) hitscan beam at the coin's owner's target, then consumes the
   * coin(s). Shared by projectile hits and the Laser card passing over a coin.
   */
  private reflectCoin(i: number, incomingDamage: number): void {
    const c = this.coins[i];
    const partner = this.coins.find((o, j) => j !== i && o.pairId === c.pairId);
    const damage = incomingDamage * (partner ? 4 : 2);
    const caster = c.owner === 'player' ? this.arena.player : this.arena.npc;
    const target = this.opponentsOf(c.owner)[0] ?? (c.owner === 'player' ? this.arena.npc : this.arena.player);

    const fx = this.fx(c.owner);
    const tones = this.tones(c.owner);
    // The bank shot is dealt down each leg, so a paired 4× bounce visibly travels through both
    // coins rather than appearing as one long line.
    if (partner) fx.dealtBeam(caster.x, caster.y, partner.x, partner.y, FATE.gold, 9, tones, 4);
    fx.dealtBeam(c.x, c.y, target.x, target.y, FATE.gold, 9, tones, partner ? 6 : 4);
    fx.flash(c.x, c.y, partner ? 26 : 18, 10, FATE.gold);
    fx.chips(c.x, c.y, partner ? 8 : 4, 40, 8, FATE.gold);

    if (target.active && target.hp > 0) {
      target.takeDamage(damage);
      this.creditCardDamage(c.ledgerId, damage);
      this.arena.spawnHitFlash(target.x, target.y, this.col(c.owner)(0xffee00));
      fx.payout(target.x, target.y, partner ? 60 : 40, {
        cards: partner ? 10 : 5, chips: partner ? 6 : 3,
        litter: false, depth: 9, face: FATE.gold, tones,
      });
    }
    // Mastery "Ricochet": one tick per bounce, whether or not it connected.
    if (c.owner === 'player') this.arena.recordMasteryStat('coinBounces', 1);

    const toRemove = partner ? [i, this.coins.indexOf(partner)] : [i];
    toRemove.sort((a, b) => b - a);
    for (const idx of toRemove) this.coins.splice(idx, 1);
  }

  // ── Heal ───────────────────────────────────────────────────────────

  private castHeal(owner: 'player' | 'npc', amountPerOrb: number): void {
    const scene = this.arena.scene;
    const time = scene.time.now;
    const W = scene.scale.width; const H = scene.scale.height;
    const fx = this.fx(owner);
    for (let i = 0; i < 12; i++) {
      const x = Phaser.Math.Between(60, W - 60);
      const y = Phaser.Math.Between(90, H - 60);
      this.healOrbs.push({
        x, y, owner, expiresAt: time + 8000, amount: amountPerOrb,
        phase: Math.random() * Math.PI * 2,
      });
      // Each orb is dealt onto the table rather than simply appearing there.
      fx.ring(x, y, 22, 6, 0x44dd88, 300, 2.5, 4);
    }
    void scene;
  }

  private updateHealOrbs(time: number): void {
    for (let i = this.healOrbs.length - 1; i >= 0; i--) {
      const o = this.healOrbs[i];
      if (time > o.expiresAt) { this.healOrbs.splice(i, 1); continue; }
      const fighter = o.owner === 'player' ? this.arena.player : this.arena.npc;
      if (Phaser.Math.Distance.Between(fighter.x, fighter.y, o.x, o.y) <= 24) {
        fighter.heal(o.amount);
        this.arena.showFloatingText(o.x, o.y - 16, `+${o.amount} HP`, '#44dd88');
        this.fx(o.owner).sparkle(o.x, o.y, 7, 20, 9, 0x44dd88);
        this.fx(o.owner).ring(o.x, o.y, 6, 30, 0x44dd88, 300, 2.5, 5);
        this.healOrbs.splice(i, 1);
      }
    }
  }

  // ── Buff ───────────────────────────────────────────────────────────

  private castBuff(owner: 'player' | 'npc', power: number): void {
    const pct = Math.min(0.6, 0.20 * power);
    const enchanted = power > 1;
    const duration = 8000;
    this.addMod(owner, 'speed', 1 + pct, duration);
    this.addMod(owner, 'dmgDealt', 1 + pct, duration);
    this.addMod(owner, 'dmgTaken', 1 - Math.min(0.5, pct), duration);
    if (owner === 'player') this.arena.showFloatingText(this.arena.player.x, this.arena.player.y - 36, `💪 +${Math.round(pct * 100)}%`, '#dd88ff');
    // Ignition burst on the frame the stance turns on; the aura carries it from there.
    const caster = this.casterOf(owner);
    const fx = this.fx(owner);
    fx.ring(caster.x, caster.y, 46, 14, FATE.enchant, 380, 4, 5);
    fx.sparkle(caster.x, caster.y, enchanted ? 12 : 7, 36, 9, FATE.enchant);
  }

  // ── Lightning ──────────────────────────────────────────────────────

  private castLightning(tx: number, ty: number, owner: 'player' | 'npc', dmg: number, stunMs: number): void {
    const now = this.arena.scene.time.now;
    // The ring is repainted every frame in drawWorld so it can wind up as the timer runs out.
    this.lightningStrikes.push({
      x: tx, y: ty, owner, dmg, stunMs,
      openedAt: now, resolveAt: now + 2000,
      ledgerId: this.activeLedgerId,
    });
  }

  private updateLightningStrikes(time: number): void {
    for (let i = this.lightningStrikes.length - 1; i >= 0; i--) {
      const s = this.lightningStrikes[i];
      if (time < s.resolveAt) continue;
      this.lightningStrikes.splice(i, 1);

      const fx = this.fx(s.owner);
      const scene = this.arena.scene;
      // The bolt is dealt out of the sky as a column of cards, then the pot pays out on impact.
      fx.dealtBeam(s.x, s.y - 320, s.x, s.y, 0xffee44, 11, this.tones(s.owner), 7);
      const boltR = splashOf(this.casterOf(s.owner), 70);
      fx.payout(s.x, s.y, boltR, {
        cards: 10, chips: 5, depth: 9, face: 0xffee44, tones: this.tones(s.owner),
      });
      this.arena.spawnHitFlash(s.x, s.y, this.col(s.owner)(0xffee44));
      scene.cameras.main.shake(180, 0.005);

      for (const target of this.opponentsOf(s.owner)) {
        if (!target.active || target.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(s.x, s.y, target.x, target.y) <= boltR) {
          target.takeDamage(s.dmg);
          this.creditCardDamage(s.ledgerId, s.dmg);
          if (target === this.arena.player) this.playerStunUntil = Math.max(this.playerStunUntil, time + s.stunMs);
          else this.npcStunUntil = Math.max(this.npcStunUntil, time + s.stunMs);
          this.arena.showFloatingText(target.x, target.y - 40, '⚡ STUNNED', '#ffee44');
        }
      }
    }
  }

  // ── Shared projectile-interaction pass (coins, shuffle trails) ──

  private updateProjectileInteractions(time: number): void {
    if (this.coins.length === 0 && this.trail.length === 0) return;
    const children = this.arena.projectiles.getChildren() as Projectile[];
    const kill = (proj: Projectile) => {
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body).stop();
    };
    for (const proj of children) {
      if (!proj.active || proj.isHeal) continue;
      if (this.coins.length > 0 && this.tryReflectOffCoin(proj, time)) { kill(proj); continue; }

      // Side Shuffle: an enemy bullet finding a decoy card is a dodge that pays out a draw.
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const c = this.trail[i];
        if ((c.owner === 'player') === proj.isFromPlayer) continue;
        if (Phaser.Math.Distance.Between(proj.x, proj.y, c.x, c.y) > TRAIL_HIT_R) continue;
        this.trail.splice(i, 1);
        this.onTrailDodged(c);
        kill(proj);
        break;
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  //  E — Side Shuffle
  // ═══════════════════════════════════════════════════════════════════

  /**
   * A quick sidestep to the right of where you are aiming, dealing a line of face-down cards onto
   * the floor behind you. They are decoys: an enemy shot that finds one was a shot you dodged, and
   * the deck pays you a card for it.
   */
  doSideShuffle(owner: 'player' | 'npc', aimX?: number, aimY?: number): void {
    const caster = this.casterOf(owner);
    if (!caster?.active) return;
    const foe = owner === 'player' ? this.arena.npc : this.arena.player;
    const ax = aimX ?? foe?.x ?? caster.x + 1;
    const ay = aimY ?? foe?.y ?? caster.y;
    if (this.weaver.isActive(owner)) { this.weaver.doDraw(owner, ax, ay); return; }
    const aim = Math.atan2(ay - caster.y, ax - caster.x);
    // Right of the aim, on a y-down screen, is a quarter turn clockwise.
    const dir = aim + Math.PI / 2;
    const speed = SHUFFLE_DIST / (SHUFFLE_MS / 1000);
    this.applyKnockback(caster, Math.cos(dir) * speed, Math.sin(dir) * speed, SHUFFLE_MS);

    const scene = this.arena.scene;
    const fx = this.fx(owner);
    this.avatar(owner)?.play('dash', dir);
    // Cards are dealt from wherever the body actually is, so a shuffle stopped by a wall leaves
    // its trail where it really went rather than through the wall.
    const dealt = this.focus(owner, 'hexer') ? HEX_TRAIL_CARDS : SHUFFLE_TRAIL_CARDS;
    for (let i = 0; i < dealt; i++) {
      scene.time.delayedCall(i * (SHUFFLE_MS / dealt), () => {
        if (!caster.active) return;
        const now = scene.time.now;
        this.trail.push({
          x: caster.x, y: caster.y, owner, angle: dir + (Math.random() - 0.5) * 0.9,
          bornAt: now, expiresAt: now + TRAIL_LIFE_MS,
        });
        fx.cards(caster.x, caster.y, 1, {
          speed: 40, angle: dir + Math.PI, spread: 0.6, size: 9, life: 260, fall: 10, depth: 6,
          face: FATE.back, tones: this.tones(owner),
        });
      });
    }
    fx.ring(caster.x, caster.y, 10, 34, FATE.mint, 260, 3, 5);
  }

  private updateTrail(time: number): void {
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const c = this.trail[i];
      if (time <= c.expiresAt) continue;
      this.trail.splice(i, 1);
      // E+ Card Cutter: a decoy nobody shot turns red and goes looking for them.
      if (this.ownerHasUpgrade(c.owner, 'e')) this.pushCutter(c.owner, c.x, c.y, c.angle, CUTTER_DMG);
    }
  }

  private pushCutter(owner: Owner, x: number, y: number, ang: number, dmg: number, wait = CUTTER_TURN_MS): void {
    const now = this.arena.scene.time.now;
    this.cutters.push({ owner, x, y, ang, spin: ang, speed: 0, dmg: Math.round(dmg * this.dmgMultFor(owner, now)), goAt: now + wait, expiresAt: now + wait + 2600 });
  }

  /** Red cards thrown up around a point, each off after the nearest enemy a beat after the last. */
  private spawnCutters(owner: Owner, x: number, y: number, n: number, dmg: number): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.9;
      this.pushCutter(owner, x + Math.cos(a) * 34, y + Math.sin(a) * 34, a, dmg, 160 + i * 110);
    }
  }

  private updateCutters(time: number, delta: number): void {
    const dt = delta / 1000;
    for (let i = this.cutters.length - 1; i >= 0; i--) {
      const c = this.cutters[i];
      let foe: Fighter | null = null, near = Infinity;
      for (const t of this.opponentsOf(c.owner)) {
        if (!t?.active || t.hp <= 0) continue;
        const d = Phaser.Math.Distance.Between(c.x, c.y, t.x, t.y);
        if (d < near) { near = d; foe = t; }
      }
      const want = foe ? Math.atan2(foe.y - c.y, foe.x - c.x) : c.ang;
      if (time < c.goAt) { c.spin += dt * 9; c.ang = want; continue; }
      if (c.speed === 0) { c.speed = 260; Sfx.playAt('card-throw', c.x, { volume: 0.35, rate: 1.5 }); }
      c.speed = Math.min(640, c.speed + 900 * dt);
      // It curves, but a hard sidestep still beats it.
      c.ang = Phaser.Math.Angle.RotateTo(c.ang, want, 2.6 * dt);
      c.spin += dt * 24;
      c.x += Math.cos(c.ang) * c.speed * dt;
      c.y += Math.sin(c.ang) * c.speed * dt;
      if (foe && near <= 26) {
        foe.takeDamage(c.dmg);
        this.arena.spawnHitFlash(foe.x, foe.y, this.col(c.owner)(0xff3b4e));
        this.fx(c.owner).cards(c.x, c.y, 3, { speed: 130, angle: c.ang, spread: 0.6, size: 7, life: 320, depth: 9, face: 0xd01528, tones: this.tones(c.owner) });
        this.cutters.splice(i, 1);
      } else if (time > c.expiresAt) this.cutters.splice(i, 1);
    }
  }

  /** A decoy took the shot: the card flips up and flies back into the hand. */
  private onTrailDodged(c: FateTrailCard): void {
    const owner = c.owner;
    const caster = this.casterOf(owner);
    const fx = this.fx(owner);
    const tones = this.tones(owner);
    const from = { x: c.x, y: c.y };
    fx.flash(c.x, c.y, 18, 8, FATE.mint);
    fx.anim(9, 300, (g, t) => {
      const x = from.x + (caster.x - from.x) * t;
      const y = from.y + (caster.y - 20 - from.y) * t - Math.sin(t * Math.PI) * 30;
      fateCardLayered(g, this.col(owner), tones, x, y, t * 8, 12, 17, Math.cos(t * 12), 1 - t * 0.4,
        { face: FATE.mint, suit: 'spade' });
    });
    this.dodgeDraw(owner);
  }

  /** Side Shuffle's payout: a fresh card, or — with a full hand — one throw back on the most worn. */
  private dodgeDraw(owner: 'player' | 'npc'): void {
    const hand = owner === 'player' ? this.playerHand : this.npcHand;
    const size = owner === 'player' ? this.playerHandSize : this.npcHandSize;
    if (owner === 'player' && this.picker) return;
    if (hand.length < size) {
      hand.push(this.drawCardFor(owner));
    } else {
      let worst: FateCard | null = null;
      for (const c of hand) if (c.uses < this.cardUses(owner) && (!worst || c.uses < worst.uses)) worst = c;
      if (worst) { worst.uses += 1; worst.wear = Math.max(0, worst.wear - 1); }
    }
    const caster = this.casterOf(owner);
    this.fx(owner).sparkle(caster.x, caster.y - 10, 6, 22, 9, FATE.mint);
    if (owner === 'player') this.refreshBar();
  }

  // ═══════════════════════════════════════════════════════════════════
  //  R — Dice of Doom
  // ═══════════════════════════════════════════════════════════════════

  /** Throws a die up over the head. A die already held is replaced by the new roll. */
  doDice(owner: 'player' | 'npc', rerolls = this.focus(owner, 'snakeeyes') ? SNAKE_REROLLS : 0): void {
    if (this.weaver.isActive(owner)) { this.weaver.doModify(owner); return; }
    if (this.mirror(owner)) return; // their relay carries the face
    const stake = this.takeStake(owner);
    const loaded = owner === 'npc' && stake < STAKE_HIGH && this.ownerHasUpgrade('npc', 'r') ? this.npcLoadedFace() : 0;
    // Luck poured in throws the die again and keeps the best; enough of it promises a high one.
    let face = 1 + Math.floor(Math.random() * 6);
    for (let i = 0; i < Math.floor(stake * 6); i++) face = Math.max(face, 1 + Math.floor(Math.random() * 6));
    if (stake >= STAKE_FULL) face = 6; else if (stake >= STAKE_HIGH) face = Math.max(5, face);
    this.rollDie(owner, loaded || face, rerolls, stake >= STAKE_FULL, loaded ? (loaded - 1) * LOAD_STEP_MS : 0);
    if (!loaded && face <= 3) this.gainLuck(owner, LUCK.die[face - 1]);
  }

  private rollDie(owner: Owner, face: number, rerolls: number, pair: boolean, extraMs = 0): void {
    const now = this.arena.scene.time.now;
    if (owner === 'player') this.arena.broadcast(`fte-d.${face}.${pair ? 1 : 0}`);
    const settle = DIE_ROLL_MS + extraMs;
    const die: FateHeldDie = {
      face, rolledAt: now, settleAt: now + settle,
      decideAt: now + settle + 450 + Math.random() * 500, rerolls, pair: pair || undefined,
    };
    if (owner === 'player') { this.playerDie = die; this.dieDrag = null; } else this.npcDie = die;
    const caster = this.casterOf(owner);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 500);
    this.fx(owner).sparkle(caster.x, caster.y - DIE_LIFT, 6, 20, 9, FATE.gold);
    this.arena.scene.time.delayedCall(settle, () => {
      const cur = owner === 'player' ? this.playerDie : this.npcDie;
      if (cur !== die || die.loadingSince || !caster.active) return;
      // The die lands face-up: a gilt snap ring so you see the moment the face counts.
      const p = this.diePos(owner);
      this.fx(owner).ring(p.x, p.y, 6, 28, FATE.gold, 260, 2.5, 9);
      this.fx(owner).chips(p.x, p.y, 3, 18, 9, FATE.gold);
    });
  }

  /** R+: still holding R after the throw? Then the die is being turned up by hand, one face at a time. */
  private loadDie(now: number): void {
    const die = this.playerDie;
    if (!die) return;
    const down = this.arena.rKey.isDown;
    if (!die.loadingSince) {
      if (!down || die.pair || !this.ownerHasUpgrade('player', 'r') || now < die.rolledAt + LOAD_AFTER_MS || now >= die.settleAt) return;
      // A roll that was never let go of is not a roll: any luck it paid out goes back.
      if (die.face <= 3 && this.mastered('player')) this.luck.player.luck = Math.max(0, this.luck.player.luck - LUCK.die[die.face - 1]);
      die.loadingSince = now;
      die.face = 1;
      return;
    }
    const face = Math.min(6, 1 + Math.floor((now - die.loadingSince) / LOAD_STEP_MS));
    if (face !== die.face) {
      die.face = face;
      Sfx.play('dice', { volume: 0.35, rate: 0.9 + face * 0.1 });
    }
    if (down) return;
    die.loadingSince = undefined;
    die.settleAt = now;
    this.arena.broadcast(`fte-d.${die.face}.0`);
    const p = this.diePos('player');
    this.pfx.ring(p.x, p.y, 6, 28, FATE.gold, 260, 2.5, 9);
  }

  /** What the bot turns its loaded die to: mend itself, glyph a good card, or wait out a star. */
  private npcLoadedFace(): number {
    const npc = this.arena.npc, card = this.npcHand[this.pickNpcIndex(this.npcHand)];
    if (npc.hp / Math.max(1, npc.maxHp) < 0.45) return 2;
    if (card && !card.enchanted && card.uses >= 2 && ATTACK_TYPES.includes(card.type)) return 1;
    return card && this.starsFor('npc', card.type) < MAX_STARS ? 6 : 4;
  }

  /** One die off the head: the twin a full bar of luck bought steps up into its place. */
  private spendDie(owner: Owner): void {
    const die = owner === 'player' ? this.playerDie : this.npcDie;
    const next = die?.pair ? { ...die, pair: undefined, decideAt: this.arena.scene.time.now + 700 } : null;
    if (owner === 'player') this.playerDie = next; else this.npcDie = next;
  }

  /** Per-frame for a held die: the 2's regen, and — for the bot — when and how to spend it. */
  private updateHeldDie(owner: 'player' | 'npc', time: number, delta: number): void {
    const die = owner === 'player' ? this.playerDie : this.npcDie;
    const caster = this.casterOf(owner);
    if (!die || !caster?.active || caster.hp <= 0) return;
    if (time < die.settleAt || die.loadingSince || this.mirror(owner)) return;
    if (die.face === 2) {
      const acc = (owner === 'player' ? this.playerRegenAccum : this.npcRegenAccum) + 3 * (delta / 1000);
      const whole = Math.floor(acc);
      if (whole > 0 && caster.hp < caster.maxHp) caster.heal(whole);
      if (owner === 'player') this.playerRegenAccum = acc - whole; else this.npcRegenAccum = acc - whole;
    }
    if (owner === 'npc' && time >= die.decideAt && !this.weaver.isActive('npc')) this.npcSpendDie(die);
  }

  /**
   * The bot's die. Kit-side because only the kit knows what each face is worth against this hand:
   * card faces go on the best card, the speed 3 is kept for its passive, and the damage faces are
   * launched once the player is close enough to be hit by them.
   */
  private npcSpendDie(die: FateHeldDie): void {
    const npc = this.arena.npc;
    const player = this.arena.player;
    const dist = Phaser.Math.Distance.Between(npc.x, npc.y, player.x, player.y);
    const idx = this.pickNpcIndex(this.npcHand);
    const card = idx >= 0 ? this.npcHand[idx] : undefined;
    const inRange = dist < 460;
    let act: 'use' | 'launch' | 'hold' = 'hold';
    switch (die.face) {
      case 1: act = card && !card.enchanted ? 'use' : inRange ? 'launch' : 'hold'; break;
      case 2: act = card && card.uses < this.cardUses('npc') ? 'use' : inRange ? 'launch' : 'hold'; break;
      case 3: act = 'hold'; break;
      case 4: act = inRange ? 'launch' : 'hold'; break;
      case 5: act = inRange ? 'launch' : 'hold'; break;
      case 6: act = dist < 280 ? 'launch' : card && this.starsFor('npc', card.type) < MAX_STARS ? 'use' : 'hold'; break;
    }
    // Snake Eyes: a die that lands is another roll.
    if (die.rerolls > 0) act = inRange && (die.face !== 6 || dist < 280) ? 'launch' : 'hold';
    if (act === 'use') this.useDie('npc', idx);
    else if (act === 'launch') this.launchDie('npc', player.x, player.y);
    else die.decideAt = this.arena.scene.time.now + 700;
  }

  /** Click (or drop onto a card): spend the die on its face's boost. Card faces need a card. */
  private useDie(owner: 'player' | 'npc', idx: number): void {
    const die = owner === 'player' ? this.playerDie : this.npcDie;
    if (!die) return;
    const hand = owner === 'player' ? this.playerHand : this.npcHand;
    const card = idx >= 0 ? hand[idx] : undefined;
    const caster = this.casterOf(owner);
    const fx = this.fx(owner);
    const face = die.face;
    const needsCard = face === 1 || face === 2 || face === 6;
    if (needsCard && !card) {
      // Nothing to spend it on: the die stays up, and says so with a shake.
      fx.ring(this.diePos(owner).x, this.diePos(owner).y, 26, 18, FATE.blood, 220, 2, 9);
      return;
    }
    if (face === 6 && card && this.starsFor(owner, card.type) >= MAX_STARS) {
      fx.ring(this.diePos(owner).x, this.diePos(owner).y, 26, 18, FATE.blood, 220, 2, 9);
      return;
    }
    this.spendDie(owner);
    if (owner === 'player') this.arena.broadcast('fte-du');
    const p = this.diePos(owner);
    switch (face) {
      case 1: card!.enchanted = true; break;
      case 2: card!.uses = Math.max(card!.uses, this.cardUses(owner)); card!.wear = 0; break;
      case 3: this.addMod(owner, 'speed', 1.5, DIE_CLICK_MS); break;
      case 4: this.addMod(owner, 'cd', 0.75, DIE_CLICK_MS); break;
      case 5: this.addMod(owner, 'dodge', 0.25, DIE_CLICK_MS); break;
      case 6: {
        const stars = owner === 'player' ? this.playerStars : this.npcStars;
        stars.set(card!.type, Math.min(MAX_STARS, (stars.get(card!.type) ?? 0) + 1));
        break;
      }
    }
    // The die is cashed in: it bursts into chips, and — for a card face — they stream down onto
    // the hand (the player's fan is on screen; the bot's hand is its own body).
    fx.chips(p.x, p.y, 6, 26, 9, FATE.gold);
    fx.flash(p.x, p.y, 20, 9, face === 1 ? FATE.enchant : FATE.gold);
    if (!needsCard) fx.ring(caster.x, caster.y, 40, 12, face === 5 ? FATE.mint : FATE.gold, 360, 3, 5);
    else fx.sparkle(caster.x, caster.y, 8, 30, 9, face === 1 ? FATE.enchant : FATE.gold);
    if (owner === 'player') this.refreshBar();
  }

  /** Drag: the die leaves the hand as a projectile, its face deciding what it does. */
  private launchDie(owner: 'player' | 'npc', tx: number, ty: number): void {
    const die = owner === 'player' ? this.playerDie : this.npcDie;
    if (!die) return;
    this.spendDie(owner);
    if (owner === 'player') this.arena.broadcast(`fte-dl.${die.face}`);
    const now = this.arena.scene.time.now;
    const from = this.diePos(owner);
    const ang = Math.atan2(ty - from.y, tx - from.x);
    const mult = this.dmgMultFor(owner, now) * this.luckCrit(owner);
    const shot = (a: number, speed: number, dmg: number, size: number, life: number) => {
      this.dieShots.push({
        x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        owner, face: die.face, dmg: Math.round(dmg * mult), size, spin: 0, expiresAt: now + life, rerolls: die.rerolls,
      });
    };
    switch (die.face) {
      case 1: shot(ang, 560, 32, 18, 1800); break;
      case 2: case 3: case 4: shot(ang, 520, 18, 16, 1800); break;
      case 5: for (const off of [-0.16, 0, 0.16]) shot(ang + off, 540, 6, 10, 1600); break;
      case 6: shot(ang, 140, 55, 26, 7000); break;
    }
    this.avatar(owner)?.play('punch', ang);
    this.fx(owner).flick(from.x, from.y, ang, FATE.gold, 1, 9, this.tones(owner));
  }

  private updateDieShots(time: number, delta: number): void {
    const dt = delta / 1000;
    const W = this.arena.scene.scale.width, H = this.arena.scene.scale.height;
    for (let i = this.dieShots.length - 1; i >= 0; i--) {
      const d = this.dieShots[i];
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.spin += dt * (d.face === 6 ? 3 : 14);
      let hit: Fighter | null = null;
      for (const t of this.opponentsOf(d.owner)) {
        if (!t?.active || t.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(d.x, d.y, t.x, t.y) <= d.size * 0.6 + 18) { hit = t; break; }
      }
      const gone = time > d.expiresAt || d.x < -30 || d.x > W + 30 || d.y < -30 || d.y > H + 30;
      if (hit) this.onDieHit(d, hit, time);
      if (hit || gone) this.dieShots.splice(i, 1);
    }
  }

  private onDieHit(d: FateDieShot, target: Fighter, time: number): void {
    const caster = this.casterOf(d.owner);
    const fx = this.fx(d.owner);
    target.takeDamage(d.dmg);
    this.arena.spawnHitFlash(target.x, target.y, this.col(d.owner)(FATE.gold));
    switch (d.face) {
      case 2: if (caster.active && !this.mirror(d.owner)) caster.heal(d.dmg); fx.sparkle(caster.x, caster.y, 7, 24, 9, 0x44dd88); break;
      case 3: this.applySlow(target, 0.6, 3000); break;
      case 4: caster.reduceCooldowns(3000); fx.ring(caster.x, caster.y, 34, 10, FATE.mint, 300, 3, 5); break;
      case 5: caster.fateSureDodges = Math.min(3, caster.fateSureDodges + 1); break;
    }
    if (d.rerolls > 0 && caster.active && !this.mirror(d.owner) && !this.weaver.isActive(d.owner) && !(d.owner === 'player' ? this.playerDie : this.npcDie)) this.doDice(d.owner, d.rerolls - 1);
    const big = d.face === 1 || d.face === 6;
    fx.payout(target.x, target.y, big ? 56 : 30, {
      cards: big ? 8 : 3, chips: big ? 6 : 2, litter: false, depth: 9, face: FATE.gold, tones: this.tones(d.owner),
    });
    if (big) this.arena.scene.cameras.main.shake(140, 0.004);
    void time;
  }

  // ═══════════════════════════════════════════════════════════════════
  //  F — Clover Cleave
  // ═══════════════════════════════════════════════════════════════════

  private passDamage(owner: Owner): number { return this.focus(owner, 'hexer') ? HEX_PASS_DMG : CLOVER_PASS_DMG; }

  /**
   * Four leaves round the body and a five-second clock. Which way it will go is rolled now and worn
   * on the leaves, so there is something to decide: keep a green one by holding back, or deal enough
   * damage to make a red one theirs.
   */
  doClover(owner: Owner): void {
    if (this.weaver.isActive(owner)) { this.weaver.doReroll(owner); return; }
    if (this.mirror(owner)) return; // their relay says which kind
    const stake = this.takeStake(owner);
    const jackpot = stake >= STAKE_FULL ? 1
      : (this.ownerHasUpgrade(owner, 'f') ? CLOVER_JACKPOT : 0) + (stake >= STAKE_HIGH ? stake * 0.45 : 0);
    const bad = stake >= STAKE_HIGH ? 0
      : Math.max(0, CLOVER_BAD - (this.ownerHasUpgrade(owner, 'f') ? CLOVER_JACKPOT : 0) - stake * 0.6);
    const roll = Math.random();
    const kind: CloverKind = roll < jackpot ? 'jackpot' : roll < jackpot + bad ? 'bad' : 'good';
    if (owner === 'player') this.arena.broadcast(`fte-f.${kind === 'good' ? 0 : kind === 'bad' ? 1 : 2}`);
    this.castClover(owner, kind);
  }

  private castClover(owner: Owner, kind: CloverKind): void {
    const caster = this.casterOf(owner);
    if (!caster?.active) return;
    this.clovers[owner] = {
      owner, kind, endsAt: this.arena.scene.time.now + CLOVER_MS, dealt: new Map(), passedTo: null, spin: 0, hitAt: new Map(),
    };
    this.avatar(owner)?.play('sweep', -Math.PI / 2, 420);
    this.fx(owner).ring(caster.x, caster.y, 10, LEAF_ORBIT_R + LEAF_SIZE, CLOVER_COLORS[kind].leaf, 380, 4, 6);
    if (kind === 'jackpot') Sfx.playAt('jackpot', caster.x, { volume: 0.7 });
  }

  /** Where leaf `i` is: they spring out of the body, then hold their ring. */
  private leafAt(c: FateClover, i: number, time: number): { x: number; y: number; ang: number; out: number } {
    const me = this.casterOf(c.owner);
    const out = Phaser.Math.Clamp((CLOVER_MS - (c.endsAt - time)) / 260, 0, 1);
    const ang = c.spin + (i / 4) * TAU;
    const r = LEAF_ORBIT_R * (1 - (1 - out) ** 3);
    return { x: me.x + Math.cos(ang) * r, y: me.y + Math.sin(ang) * r, ang, out };
  }

  private updateClover(owner: Owner, time: number, delta: number): void {
    const c = this.clovers[owner];
    if (!c) return;
    const me = this.casterOf(owner);
    if (!me?.active || me.hp <= 0) { this.clovers[owner] = null; return; }
    c.spin += (delta / 1000) * 4.2;
    const dmg = Math.round(LEAF_DMG * (this.focus(owner, 'hexer') ? HEX_LEAF_MULT : 1) * this.dmgMultFor(owner, time));
    for (let i = 0; i < 4; i++) {
      const l = this.leafAt(c, i, time);
      for (const t of this.opponentsOf(owner)) {
        if (!t?.active || t.hp <= 0 || time - (c.hitAt.get(t) ?? -9999) < 340) continue;
        if (Phaser.Math.Distance.Between(l.x, l.y, t.x, t.y) > LEAF_SIZE * 0.6 + 22) continue;
        c.hitAt.set(t, time);
        t.takeDamage(dmg);
        this.arena.spawnHitFlash(t.x, t.y, this.col(owner)(CLOVER_COLORS[c.kind].leaf));
        this.fx(owner).sparkle(l.x, l.y, 5, 18, 9, CLOVER_COLORS[c.kind].lit);
        Sfx.playAt('petal-burst', l.x, { volume: 0.4 });
      }
    }
    if (time < c.endsAt || this.mirror(owner)) return;
    this.clovers[owner] = null;
    const to = c.passedTo?.active && c.passedTo.hp > 0 ? c.passedTo : me;
    const ms = Math.round(CLOVER_STATS[c.kind].ms * (to !== me && this.focus(owner, 'hexer') ? HEX_FOE_MULT : 1));
    if (owner === 'player') this.arena.broadcast(`fte-ft.${to === me ? 0 : 1}.${c.kind === 'good' ? 0 : c.kind === 'bad' ? 1 : 2}.${ms}`);
    if (c.kind === 'bad') this.gainLuck(owner, to === me ? LUCK.badOnMe : LUCK.badOnFoe);
    this.landClover(owner, to, c.kind, ms);
  }

  /** The clock runs out: all four leaves fold into one clover over whoever it belongs to now. */
  private landClover(owner: Owner, to: Fighter, kind: CloverKind, ms: number): void {
    const st = CLOVER_STATS[kind];
    const side = this.sideOf(to);
    const dur = kind === 'bad' ? Math.round(ms * to.statusDurMult) : ms;
    if (side) {
      this.addMod(side, 'dmgDealt', st.deal, dur, 'clover');
      this.addMod(side, 'dmgTaken', st.take, dur, 'clover');
      this.addMod(side, 'speed', st.speed, dur, 'clover');
      this.addMod(side, 'cd', st.cd, dur, 'clover');
    } else {
      this.bodyMod(to, 'clover', st.take, st.deal, dur);
      if (st.speed < 1 || !this.slows.has(to)) this.applySlow(to, st.speed, dur);
    }
    this.cloverMarks.set(to, { kind, until: this.arena.scene.time.now + dur, regen: 0 });
    const c = CLOVER_COLORS[kind];
    const fx = this.fx(owner);
    fx.flash(to.x, to.y, 36, 9, c.lit);
    fx.ring(to.x, to.y, 70, 12, c.leaf, 440, 6, 8);
    fx.sparkle(to.x, to.y, kind === 'jackpot' ? 22 : 12, 44, 10, c.lit);
    if (kind === 'jackpot') fx.chips(to.x, to.y, 14, 70, 9, FATE.gold);
    Sfx.playAt(kind === 'jackpot' ? 'jackpot' : kind === 'good' ? 'status-buff' : 'status-curse', to.x);
  }

  private updateCloverMarks(time: number, delta: number): void {
    for (const [f, m] of this.cloverMarks) {
      if (time >= m.until || !f.active || f.hp <= 0) { this.cloverMarks.delete(f); continue; }
      const regen = CLOVER_STATS[m.kind].regen;
      if (!regen || f.netGhost) continue;
      m.regen += regen * (delta / 1000);
      const n = Math.floor(m.regen);
      if (n > 0) { m.regen -= n; if (f.hp < f.maxHp) f.heal(n); }
    }
    const mine = this.cloverMarks.get(this.arena.player);
    if (!mine) { if (this.cloverShown) { this.arena.setStatusIndicator('fate-clover', null); this.cloverShown = false; } return; }
    this.cloverShown = true;
    const st = CLOVER_STATS[mine.kind];
    const pct = (n: number) => `${n >= 1 ? '+' : '−'}${Math.round(Math.abs(n - 1) * 100)}%`;
    this.arena.setStatusIndicator('fate-clover', {
      name: mine.kind === 'jackpot' ? 'Jackpot' : mine.kind === 'good' ? 'Good Clover' : 'Bad Clover', emoji: '🍀', color: CLOVER_COLORS[mine.kind].leaf,
      description: `${pct(st.deal)} damage dealt, ${pct(st.take)} damage taken, ${pct(st.speed)} speed, ${pct(st.cd)} cooldowns${st.regen ? `, and ${st.regen} health a second` : ''}.`,
      until: mine.until,
    });
  }
  private cloverShown = false;

  private drawClovers(ground: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, time: number): void {
    const t = time / 1000;
    for (const o of ['player', 'npc'] as const) {
      const c = this.clovers[o];
      if (c) {
        const me = this.casterOf(o), col = this.col(o), tone = CLOVER_COLORS[c.kind];
        const left = Phaser.Math.Clamp((c.endsAt - time) / CLOVER_MS, 0, 1);
        // The clock, laid on the floor round the caster, and how close it is to changing hands.
        ground.lineStyle(5, col(tone.dark), 0.5);
        ground.strokeCircle(me.x, me.y, LEAF_ORBIT_R + 24);
        ground.lineStyle(5, col(tone.leaf), 0.95);
        ground.beginPath(); ground.arc(me.x, me.y, LEAF_ORBIT_R + 24, -Math.PI / 2, -Math.PI / 2 + TAU * left); ground.strokePath();
        for (let i = 0; i < 4; i++) {
          const l = this.leafAt(c, i, time);
          for (let k = 3; k >= 1; k--) {
            const a = l.ang - k * 0.13;
            air.fillStyle(col(tone.leaf), 0.2 - k * 0.04);
            air.fillCircle(me.x + Math.cos(a) * LEAF_ORBIT_R * l.out, me.y + Math.sin(a) * LEAF_ORBIT_R * l.out, LEAF_SIZE * 0.55);
          }
          drawCloverLeaf(air, col, l.x - Math.cos(l.ang) * LEAF_SIZE * 0.5, l.y - Math.sin(l.ang) * LEAF_SIZE * 0.5,
            l.ang + 0.35 + Math.sin(t * 7 + i) * 0.12, LEAF_SIZE * (0.4 + 0.6 * l.out), c.kind);
        }
        for (const [f, n] of c.dealt) {
          if (!f.active) continue;
          const k = Math.min(1, n / this.passDamage(o)), y = f.y + 34;
          for (let i = 0; i < 4; i++) {
            const on = k >= (i + 1) / 4;
            air.fillStyle(col(on ? tone.leaf : tone.dark), on ? 1 : 0.6);
            air.fillCircle(f.x + (i - 1.5) * 9, y, on ? 3.8 : 2.8);
          }
          if (c.passedTo === f) drawClover(air, col, f.x, f.y - 50 + Math.sin(t * 5) * 2, 9, Math.sin(t * 2) * 0.3, c.kind, 0.95);
        }
      }
      // Luck poured out and waiting: little gold clovers circling whoever is about to spend it.
      const stake = this.luck[o].stake;
      if (stake > 0.04) {
        const me = this.casterOf(o), n = 1 + Math.floor(stake * 5);
        for (let i = 0; i < n; i++) {
          const a = -t * 2.4 + (i / n) * TAU;
          drawClover(air, this.col(o), me.x + Math.cos(a) * 36, me.y + Math.sin(a) * 30, 5 + stake * 2.4, a, 'jackpot', 0.95);
        }
      }
    }
    for (const [f, m] of this.cloverMarks) {
      if (f.forceInvisible) continue;
      const left = (m.until - time) / 1000, tone = CLOVER_COLORS[m.kind];
      const a = left < 1.5 ? 0.5 + 0.5 * Math.sin(t * 14) : 1;
      drawClover(air, (c) => c, f.x, f.y - 52 + Math.sin(t * 3) * 2, m.kind === 'jackpot' ? 11 : 9, Math.sin(t * 1.6) * 0.25, m.kind, a);
      ground.lineStyle(2, tone.leaf, 0.55 * a); ground.strokeEllipse(f.x, f.y + 18, 58, 20);
      // Leaves rising for a good one, falling for a bad one.
      for (let i = 0; i < (m.kind === 'jackpot' ? 7 : 4); i++) {
        const p = (t * 0.7 + i * 0.27) % 1;
        const y = m.kind === 'bad' ? f.y - 26 + p * 46 : f.y + 20 - p * 46;
        drawCloverLeaf(air, (c) => c, f.x + Math.sin(i * 5 + t * 1.5) * 24, y, t * 2 + i, 7, m.kind, (1 - p) * 0.85);
      }
    }
  }

  // ── All In (Q) ─────────────────────────────────────────────────────

  /** What a wager of these cards is worth: per card, plus per throw left, times glyph, Honed and stars. */
  private wagerValue(owner: 'player' | 'npc', cards: FateCard[]): number {
    let total = 0;
    for (const c of cards) {
      const mult = (c.enchanted ? 2 : 1) * (c.mods.includes('sharp') ? SHARP_MULT : 1);
      total += (ALL_IN_PER_CARD + ALL_IN_PER_USE * c.uses) * mult * this.starMult(owner, c.type);
    }
    return Math.round(total);
  }

  /**
   * Puts the given cards on the table (the bot bets its whole hand) and spins the wheel. The cards
   * are gone either way — a hit is their worth in damage, a miss is a hand thrown away for nothing.
   */
  doAllIn(owner: 'player' | 'npc', picks?: FateCard[]): void {
    if (this.weaver.isActive(owner)) { if (owner === 'npc' && !this.mirror('npc')) this.weaver.npcPurge(); return; }
    if (this.mirror(owner) && !this.npcHand.length) this.npcHand.push(this.drawCardFor('npc', true));
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const hand = owner === 'player' ? this.playerHand : this.npcHand;
    const cards = (picks ?? [...hand]).filter((c) => hand.includes(c));
    const time = scene.time.now;
    const cardValue = this.wagerValue(owner, cards);
    for (const c of cards) hand.splice(hand.indexOf(c), 1);
    if (owner === 'player') {
      this.playerSelected = Math.min(this.playerSelected, Math.max(0, hand.length - 1));
    }
    const stake = this.takeStake(owner);
    const wager = Math.round(cardValue * this.dmgMultFor(owner, time) * (1 + stake * 0.5) * this.luckCrit(owner));
    const orbitMs = 3000;
    const radius = splashOf(caster, this.focus(owner, 'highstakes') ? STAKES_RADIUS : 50) * (1 + stake * 0.3);
    const foe = owner === 'player' ? this.arena.npc : this.arena.player;
    const startAng = owner === 'player'
      ? Math.atan2(this.lastMouseY - caster.y, this.lastMouseX - caster.x)
      : Math.atan2(foe.y - caster.y, foe.x - caster.x);
    const allIn: FateAllIn = {
      owner, activatesAt: time + orbitMs, orbitMs, orbitAngle: startAng,
      x: caster.x + Math.cos(startAng) * 100, y: caster.y + Math.sin(startAng) * 100,
      radius, baseRadius: radius, wager, held: 0, cards: cards.length,
      staked: this.focus(owner, 'highstakes') ? cards : [],
    };
    if (owner === 'player') this.playerAllIn = allIn; else this.npcAllIn = allIn;
    // Putting the bet on the table: every wagered card is pitched onto the wheel, then the ante
    // gathers on the caster while it spins up.
    const fx = this.fx(owner);
    const tones = this.tones(owner);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 900);
    cards.forEach((c, i) => {
      const def = DEF_BY_TYPE.get(c.type)!;
      scene.time.delayedCall(i * 90, () => fx.flick(caster.x, caster.y, startAng, def.color, 1.2, 9, tones, CARD_SUITS[c.type]));
    });
    fx.ante(caster.x, caster.y, 52, Math.min(1200, orbitMs),
      () => (caster.active ? { x: caster.x, y: caster.y } : null), 5, tones);
    fx.ring(caster.x, caster.y, 10, 96, FATE.gold, 480, 5, 5);
    if (owner === 'player') this.refreshBar();
  }

  private updateAllIn(allIn: FateAllIn, time: number, delta: number, owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const target = owner === 'player' ? this.arena.npc : this.arena.player;
    const orbitR = 100;
    if (owner === 'player') {
      allIn.orbitAngle = Math.atan2(this.lastMouseY - caster.y, this.lastMouseX - caster.x);
    } else if (target?.active) {
      // The bot has no cursor: its wheel turns toward you at a walkable pace.
      const want = Math.atan2(target.y - caster.y, target.x - caster.x);
      const diff = Phaser.Math.Angle.Wrap(want - allIn.orbitAngle);
      allIn.orbitAngle += Phaser.Math.Clamp(diff, -0.024, 0.024);
    }
    const ax = caster.x + Math.cos(allIn.orbitAngle) * orbitR;
    const ay = caster.y + Math.sin(allIn.orbitAngle) * orbitR;
    // Written for drawWorld, which repaints the wheel (and its ball) every frame.
    allIn.x = ax;
    allIn.y = ay;

    // Q+ Never Quit!: every second Q stays down makes it worth more and gives it less to hit with.
    const hold = this.ownerHasUpgrade(owner, 'q') && (owner === 'player' ? this.arena.qKey.isDown && !this.weaver.isActive('player')
      : this.mirror('npc') ? !!allIn.holding : !!target && allIn.held < 1.3 && Phaser.Math.Distance.Between(ax, ay, target.x, target.y) < 46);
    if (owner === 'player' && hold !== !!allIn.holding) this.arena.broadcast(`fte-qh.${hold ? 1 : 0}`);
    allIn.holding = hold;
    if (hold) {
      if (allIn.held === 0) Sfx.playAt('beam-charge', ax, { volume: 0.5 });
      allIn.held += delta / 1000;
      allIn.radius = allIn.baseRadius * Math.max(HOLD_MIN_SIZE, 1 - HOLD_SHRINK_PER_S * allIn.held);
    }

    if (time < allIn.activatesAt) return;
    const dmg = Math.round(allIn.wager * (1 + HOLD_MULT_PER_S * allIn.held));

    const victims = this.opponentsOf(owner).filter((t) => t?.active && t.hp > 0
      && Phaser.Math.Distance.Between(ax, ay, t.x, t.y) <= allIn.radius);
    const hit = victims.length > 0;
    const fx = this.fx(owner);
    if (hit) {
      for (const v of victims) {
        v.takeDamage(dmg);
        this.arena.spawnHitFlash(v.x, v.y, this.col(owner)(0xffcc44));
        fx.dealtBeam(ax, ay, v.x, v.y, FATE.gold, 10, this.tones(owner), 6);
      }
      // Mastery "High Roller": only the player's landed wagers count.
      if (owner === 'player') this.arena.recordMasteryStat('allInHits', 1);
      const hand = owner === 'player' ? this.playerHand : this.npcHand;
      const room = (owner === 'player' ? this.playerHandSize : this.npcHandSize) - hand.length;
      for (const c of allIn.staked.slice(0, Math.max(0, room))) {
        hand.push(c);
      }
      // A won bet pays out in proportion to what was staked.
      const stake = Phaser.Math.Clamp(dmg / 120, 0.3, 1.6);
      fx.payout(ax, ay, allIn.baseRadius * 2, {
        cards: Math.round(10 * stake) + 6, chips: Math.round(10 * stake) + 4,
        duration: 480 + Math.round(stake * 240), depth: 9,
        face: FATE.gold, tones: this.tones(owner),
      });
      this.arena.scene.cameras.main.shake(180 + stake * 140, 0.005 + stake * 0.004);
    } else {
      this.gainLuck(owner, LUCK.miss + LUCK.missHeld * Math.min(1, allIn.held / 3));
      const lost = this.focus(owner, 'highstakes') ? STAKES_LOSS_HP : 0;
      if (lost > 0) caster.applySelfDamage(lost);
      // A lost bet is swept off the table: dead cards, no chips, no sparkle.
      fx.cards(ax, ay, 6 + allIn.cards * 3, {
        speed: 130, size: 11, life: 700, fall: 90, depth: 8,
        face: FATE.ash, tones: this.tones(owner),
      });
      fx.litter(ax, ay, allIn.radius, 1, this.tones(owner));
      fx.ring(ax, ay, allIn.radius, 8, FATE.shade, 420, 4, 6);
    }

    if (owner === 'player') this.playerAllIn = null; else this.npcAllIn = null;
  }

  // ═══════════════════════════════════════════════════════════════════
  //  The other eight cards
  // ═══════════════════════════════════════════════════════════════════

  // ── Boomerang: a yellow orb orbits the caster for 3s, 15 dmg on contact ──
  private castBoomerang(owner: 'player' | 'npc', dmg: number): void {
    const scene = this.arena.scene;
    const time = scene.time.now;
    const count = 1;
    const caster = this.casterOf(owner);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      this.boomerangs.push({
        owner, angle, radius: 92, dmg, expiresAt: time + 3000,
        hitAt: new Map(), ledgerId: this.activeLedgerId,
        x: caster.x + Math.cos(angle) * 92, y: caster.y + Math.sin(angle) * 92,
      });
    }
    this.fx(owner).ring(caster.x, caster.y, 20, 92, 0xffe000, 380, 3, 5);
    void scene;
  }

  private updateBoomerangs(time: number): void {
    for (let i = this.boomerangs.length - 1; i >= 0; i--) {
      const b = this.boomerangs[i];
      if (time > b.expiresAt) {
        // It leaves the orbit as a thrown card rather than blinking out.
        this.fx(b.owner).cards(b.x, b.y, 3, {
          speed: 180, angle: b.angle + Math.PI / 2, spread: 0.4,
          size: 12, life: 420, depth: 8, face: 0xffe000, tones: this.tones(b.owner),
        });
        this.boomerangs.splice(i, 1);
        continue;
      }
      const caster = b.owner === 'player' ? this.arena.player : this.arena.npc;
      b.angle += 0.13;
      b.x = caster.x + Math.cos(b.angle) * b.radius;
      b.y = caster.y + Math.sin(b.angle) * b.radius;
      for (const target of this.opponentsOf(b.owner)) {
        if (!target.active || target.hp <= 0) continue;
        if (Phaser.Math.Distance.Between(b.x, b.y, target.x, target.y) > 26) continue;
        const last = b.hitAt.get(target) ?? -1000;
        if (time - last < 500) continue;
        b.hitAt.set(target, time);
        target.takeDamage(b.dmg);
        this.creditCardDamage(b.ledgerId, b.dmg);
        this.arena.spawnHitFlash(target.x, target.y, this.col(b.owner)(0xffe000));
        this.fx(b.owner).payout(target.x, target.y, 34, {
          cards: 4, chips: 2, litter: false, depth: 9, face: 0xffe000, tones: this.tones(b.owner),
        });
      }
    }
  }

  // ── Slash: a close red arc in front of the caster, 15 dmg ──
  private castSlash(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const lid = this.activeLedgerId;
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    const range = 100;
    const halfCone = Math.PI * 0.42;
    for (const target of this.opponentsOf(owner)) {
      if (!target.active || target.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(caster.x, caster.y, target.x, target.y) > range + 24) continue;
      const to = Math.atan2(target.y - caster.y, target.x - caster.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(to - ang)) > halfCone) continue;
      target.takeDamage(dmg);
      this.creditCardDamage(lid, dmg);
      this.arena.spawnHitFlash(target.x, target.y, this.col(owner)(0xff2222));
      this.fx(owner).payout(target.x, target.y, 34, {
        cards: 4, chips: 1, litter: false, depth: 9, face: 0x8b0000, tones: this.tones(owner),
      });
    }
    // The cut itself: a card edge sweeping the arc, thin at both ends and fat in the middle,
    // with the blade-line running just ahead of it.
    const col = this.col(owner);
    this.fx(owner).anim(9, 260, (g, t) => {
      const fade = 1 - t * t;
      const lead = ang - halfCone + t * halfCone * 2;
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const a = ang - halfCone + (i / steps) * halfCone * 2;
        if (a > lead) break;
        const along = Math.sin((i / steps) * Math.PI);
        const w = 2 + along * 9;
        g.fillStyle(col(i % 3 === 0 ? FATE.blood : 0x8b0000), 0.75 * fade * (0.4 + along * 0.6));
        g.fillCircle(caster.x + Math.cos(a) * range, caster.y + Math.sin(a) * range, w);
      }
      // Bright leading edge — where the card actually is right now.
      g.lineStyle(3, col(FATE.ivory), 0.9 * fade);
      g.beginPath();
      g.arc(caster.x, caster.y, range, Math.max(ang - halfCone, lead - 0.4), lead);
      g.strokePath();
    });
    void scene;
  }

  // ── Phase: a short blink toward the cursor, 10 dmg to anyone dashed through ──
  private castPhase(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    const full = Phaser.Math.Distance.Between(caster.x, caster.y, tx, ty);
    const dist = Math.min(full * 0.7, 220);
    const startX = caster.x, startY = caster.y;
    let nx = caster.x + Math.cos(ang) * dist;
    let ny = caster.y + Math.sin(ang) * dist;
    nx = Phaser.Math.Clamp(nx, 24, scene.scale.width - 24);
    ny = Phaser.Math.Clamp(ny, 24, scene.scale.height - 24);

    for (const target of this.opponentsOf(owner)) {
      if (!target.active || target.hp <= 0) continue;
      if (this.pointToSegmentDist(target.x, target.y, startX, startY, nx, ny) <= 28) {
        target.takeDamage(dmg);
        this.creditCardDamage(this.activeLedgerId, dmg);
        this.arena.spawnHitFlash(target.x, target.y, this.col(owner)(0x00c2c7));
        this.fx(owner).payout(target.x, target.y, 32, {
          cards: 3, chips: 1, litter: false, depth: 9, face: 0x00c2c7, tones: this.tones(owner),
        });
      }
    }

    (caster.body as Phaser.Physics.Arcade.Body).reset(nx, ny);
    caster.setPosition(nx, ny);
    // A comet of tumbling cards along the path plus a burst at each end, so the blink reads as
    // a body travelling rather than a body teleporting.
    const fx = this.fx(owner);
    const tones = this.tones(owner);
    const col = this.col(owner);
    fx.anim(4, 300, (g, t) => {
      const fade = 1 - t * t;
      const steps = 7;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const gx = startX + (nx - startX) * f;
        const gy = startY + (ny - startY) * f;
        // The tail thins toward the start — a comet, not a row of stamps.
        const taper = 0.35 + f * 0.65;
        g.fillStyle(col(0x00c2c7), 0.22 * fade * taper);
        g.fillCircle(gx, gy, 17 * taper);
        fateCardLayered(g, col, tones, gx, gy, ang, 12 * taper, 16 * taper,
          Math.cos(t * 8 + k), 0.7 * fade * taper, { face: 0x00c2c7, suit: 'diamond', shadow: false });
      }
    });
    fx.ring(startX, startY, 30, 6, 0x00c2c7, 280, 3, 5);
    fx.ring(nx, ny, 6, 40, 0x00c2c7, 320, 3.5, 5);
    fx.sparkle(nx, ny, 6, 24, 9, 0x00c2c7);
    void scene;
  }

  // ── Striker: a very slow black projectile, 35 dmg on hit ──
  private castStriker(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const isPlayer = owner === 'player';
    const caster = isPlayer ? this.arena.player : this.arena.npc;
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    const speed = 130;
    const proj = new Projectile(this.arena.scene, caster.x, caster.y, 'proj-fate-striker', dmg, isPlayer);
    (proj as any).fateLedgerId = this.activeLedgerId;
    this.arena.projectiles.add(proj);
    proj.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    proj.setRotation(ang);
  }

  // ── Pulse: an AoE at the caster, 10 dmg + knockback ──
  private castPulse(owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const radius = splashOf(caster, 130);
    for (const target of this.opponentsOf(owner)) {
      if (!target.active || target.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(caster.x, caster.y, target.x, target.y) > radius) continue;
      target.takeDamage(dmg);
      this.creditCardDamage(this.activeLedgerId, dmg);
      const ang = Math.atan2(target.y - caster.y, target.x - caster.x);
      const speed = 520;
      this.applyKnockback(target, Math.cos(ang) * speed, Math.sin(ang) * speed, 260);
      this.arena.spawnHitFlash(target.x, target.y, this.col(owner)(0x00a3ff));
      // Cards blown off the target in the direction they were shoved.
      this.fx(owner).cards(target.x, target.y, 5, {
        speed: 220, angle: ang, spread: 0.7, size: 10, life: 460, depth: 9,
        face: 0x00a3ff, tones: this.tones(owner),
      });
    }
    const fx = this.fx(owner);
    fx.ring(caster.x, caster.y, 10, radius, 0x00a3ff, 320, 5, 7);
    fx.flash(caster.x, caster.y, 24, 8, 0x66ccff);
  }

  // ── Chill: an explosive snowball, 5 dmg + a very large 50% slow AoE ──
  private castChill(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const ang = Math.atan2(ty - caster.y, tx - caster.x);
    const speed = 360;
    this.snowballs.push({
      x: caster.x, y: caster.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      owner, dmg, slowMs: 5000, expiresAt: scene.time.now + 2000,
      ledgerId: this.activeLedgerId,
    });
  }

  private updateSnowballs(time: number, delta: number): void {
    const dt = delta / 1000;
    const W = this.arena.scene.scale.width, H = this.arena.scene.scale.height;
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const s = this.snowballs[i];
      s.x += s.vx * dt; s.y += s.vy * dt;
      let primary: Fighter | null = null;
      for (const target of this.opponentsOf(s.owner)) {
        if (target.active && target.hp > 0 && Phaser.Math.Distance.Between(s.x, s.y, target.x, target.y) <= 24) { primary = target; break; }
      }
      const offscreen = s.x < 0 || s.x > W || s.y < 0 || s.y > H;
      if (primary || offscreen || time > s.expiresAt) {
        this.explodeSnowball(s, primary);
        this.snowballs.splice(i, 1);
      }
    }
  }

  private explodeSnowball(s: FateSnowball, primary: Fighter | null): void {
    const scene = this.arena.scene;
    const radius = splashOf(this.casterOf(s.owner), 200);
    if (primary && primary.active && primary.hp > 0) {
      primary.takeDamage(s.dmg);
      this.creditCardDamage(s.ledgerId, s.dmg);
    }
    for (const target of this.opponentsOf(s.owner)) {
      if (!target.active || target.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(s.x, s.y, target.x, target.y) > radius) continue;
      target.takeDamage(s.dmg);
      this.creditCardDamage(s.ledgerId, s.dmg);
      this.applySlow(target, 0.5, s.slowMs);
      this.arena.showFloatingText(target.x, target.y - 40, '❄️ SLOW', '#aaddff');
      this.fx(s.owner).sparkle(target.x, target.y, 6, 22, 9, 0xd6f2ff);
    }
    // A very wide, very cold burst: two fronts, a shower of frozen cards, and frost on the floor.
    const fx = this.fx(s.owner);
    const tones = this.tones(s.owner);
    fx.flash(s.x, s.y, 30, 8, 0xd6f2ff);
    fx.ring(s.x, s.y, 12, radius, 0xbfeaff, 420, 5, 6);
    scene.time.delayedCall(110, () => fx.ring(s.x, s.y, 20, radius * 1.25, 0x88bbdd, 540, 3, 6));
    fx.cards(s.x, s.y, 12, {
      speed: radius * 1.6, size: 10, life: 620, fall: 40, depth: 8, face: 0xd6f2ff, tones,
    });
    fx.litter(s.x, s.y, radius * 0.5, 1, tones);
  }

  // ── Chain: an electric hitscan that arcs between nearby enemies, 10 dmg each ──
  private castChain(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const chainRange = 210;
    const pool = this.opponentsOf(owner).filter((t) => t.active && t.hp > 0);
    const aimAng = Math.atan2(ty - caster.y, tx - caster.x);

    let fromX = caster.x, fromY = caster.y;
    // First hop: whichever live opponent is nearest the aim direction / caster.
    let cur: Fighter | null = null;
    let best = Infinity;
    for (const t of pool) {
      const d = Phaser.Math.Distance.Between(fromX, fromY, t.x, t.y);
      const aligned = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - fromY, t.x - fromX) - aimAng));
      const score = d + aligned * 60;
      if (score < best) { best = score; cur = t; }
    }
    const fx = this.fx(owner);
    const tones = this.tones(owner);
    let hop = 0;
    while (cur) {
      const x1 = fromX, y1 = fromY, tX = cur.x, tY = cur.y;
      // Each hop is dealt a beat after the last, so a long chain visibly walks the room instead
      // of all its links appearing at once.
      scene.time.delayedCall(hop * 70, () => fx.dealtBeam(x1, y1, tX, tY, 0x7b2ff7, 9, tones, 4));
      scene.time.delayedCall(hop * 70, () => fx.payout(tX, tY, 30, {
        cards: 3, chips: 1, litter: false, depth: 9, face: 0x7b2ff7, tones,
      }));
      hop++;
      cur.takeDamage(dmg);
      this.creditCardDamage(this.activeLedgerId, dmg);
      this.arena.spawnHitFlash(cur.x, cur.y, this.col(owner)(0x9b5cff));
      pool.splice(pool.indexOf(cur), 1);
      fromX = cur.x; fromY = cur.y;
      let next: Fighter | null = null; best = chainRange;
      for (const t of pool) {
        const d = Phaser.Math.Distance.Between(fromX, fromY, t.x, t.y);
        if (d < best) { best = d; next = t; }
      }
      cur = next;
    }
  }

  // ── Emperor: 12 bullets fired in quick succession, 3 dmg each ──
  private castEmperor(tx: number, ty: number, owner: 'player' | 'npc', dmg: number): void {
    const isPlayer = owner === 'player';
    const caster = isPlayer ? this.arena.player : this.arena.npc;
    const scene = this.arena.scene;
    const count = 12;
    const speed = 540;
    const lid = this.activeLedgerId;
    for (let i = 0; i < count; i++) {
      scene.time.delayedCall(i * 55, () => {
        if (!caster.active) return;
        const ang = Math.atan2(ty - caster.y, tx - caster.x) + (Math.random() - 0.5) * 0.12;
        const proj = new Projectile(scene, caster.x, caster.y, 'proj-fate-burst', dmg, isPlayer);
        (proj as any).fateLedgerId = lid;
        proj.setTint(0xffe680);
        this.arena.projectiles.add(proj);
        proj.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
        proj.setRotation(ang);
        // Every shot in the volley recoils off the hand — a rare card should feel expensive.
        this.fx(owner).flick(caster.x, caster.y, ang, FATE.gold, 0.8, 9, this.tones(owner));
      });
    }
    // The crown announcing itself: a gilt ring and a shower of chips at the caster.
    this.fx(owner).ring(caster.x, caster.y, 12, 76, FATE.gold, 520, 5, 6);
    this.fx(owner).chips(caster.x, caster.y, 8, 56, 7, FATE.gold);
  }

  // ── Paper perk (right-click poker hand throw) ─────────────────────

  private paperCooldownUntil = 0;

  private evaluatePokerHand(cards: { rank: number; suit: number }[]): { name: string; dmg: number } {
    const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
    const suits = cards.map((c) => c.suit);
    const rankCounts: Record<number, number> = {};
    for (const r of ranks) rankCounts[r] = (rankCounts[r] ?? 0) + 1;
    const counts = Object.values(rankCounts).sort((a, b) => b - a);
    const isFlush = suits.every((s) => s === suits[0]);
    const isStrRanks = ranks[4] - ranks[0] === 4 && counts[0] === 1;
    const isWheelStraight = JSON.stringify(ranks) === JSON.stringify([2, 3, 4, 5, 14]);
    const isStraight = isStrRanks || isWheelStraight;
    const isRoyal = isFlush && JSON.stringify(ranks) === JSON.stringify([10, 11, 12, 13, 14]);

    if (isRoyal) return { name: 'ROYAL FLUSH!', dmg: 40 };
    if (isFlush && isStraight) return { name: 'STRAIGHT FLUSH!', dmg: 30 };
    if (counts[0] === 4) return { name: 'FOUR OF A KIND!', dmg: 20 };
    if (counts[0] === 3 && counts[1] === 2) return { name: 'FULL HOUSE!', dmg: 14 };
    if (isFlush) return { name: 'FLUSH!', dmg: 10 };
    if (isStraight) return { name: 'STRAIGHT!', dmg: 8 };
    if (counts[0] === 3) return { name: 'THREE OF A KIND!', dmg: 6 };
    if (counts[0] === 2 && counts[1] === 2) return { name: 'TWO PAIR!', dmg: 4 };
    if (counts[0] === 2) return { name: 'PAIR!', dmg: 2 };
    return { name: 'HIGH CARD', dmg: 1 };
  }

  private doPaperCardThrow(tx: number, ty: number, time: number): void {
    const scene = this.arena.scene;
    const player = this.arena.player;
    const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
    const cards: { rank: number; suit: number }[] = [];
    for (let i = 0; i < 5; i++) {
      cards.push({ rank: RANKS[Math.floor(Math.random() * RANKS.length)], suit: Math.floor(Math.random() * 4) });
    }
    const { name, dmg } = this.evaluatePokerHand(cards);
    const baseAngle = Math.atan2(ty - player.y, tx - player.x);
    for (const deg of [-24, -12, 0, 12, 24]) {
      const angle = baseAngle + deg * (Math.PI / 180);
      const proj = new Projectile(scene, player.x, player.y, 'proj-fate-card', dmg, true);
      this.arena.projectiles.add(proj);
      proj.launch(Math.cos(angle) * 500, Math.sin(angle) * 500);
      proj.setRotation(angle);
    }
    this.arena.showFloatingText(player.x, player.y - 48, `🃏 ${name} ×${dmg}`, '#eeddbb');
    this.paperCooldownUntil = time + 2000;
  }
}
