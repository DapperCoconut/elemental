import type { FateCardType } from './FateKit';

/**
 * Card data both of Fate's forms share: the modifiers a card can carry, the draw decks (Click+)
 * and the Fateweaver's eleven tarot cards with their starter decks. No drawing, no logic.
 */

// ── Modifiers ─────────────────────────────────────────────────────────────────

/** What luck (base form) or the Modify die (Fateweaver) can put on a card. Order = the die's faces. */
export type CardModId = 'twin' | 'lasting' | 'sharp' | 'drawing' | 'slicing' | 'blessed';

export interface CardModDef { id: CardModId; name: string; blurb: string; color: number }

export const CARD_MODS: readonly CardModDef[] = [
  { id: 'twin',    name: 'Twinned',   blurb: 'goes off twice',                 color: 0x5fd0ff },
  { id: 'lasting', name: 'Enduring',  blurb: 'more uses',                      color: 0x7be08a },
  { id: 'sharp',   name: 'Honed',     blurb: '+50% power',                     color: 0xffb347 },
  { id: 'drawing', name: 'Beckoning', blurb: 'draws you a card',               color: 0xc79bff },
  { id: 'slicing', name: 'Crimson',   blurb: 'sends two red cards at the foe', color: 0xff3b4e },
  { id: 'blessed', name: 'Blessed',   blurb: 'heals you 6',                    color: 0xfff0a8 },
];
export const MOD_BY_ID = new Map<CardModId, CardModDef>(CARD_MODS.map((m) => [m.id, m]));

export const SHARP_MULT = 1.5;
export const BLESSED_HEAL = 6;
export const TWIN_DELAY_MS = 220;
/** Extra uses Enduring gives: a base card goes from three throws to five, a tarot card from one to two. */
export const LASTING_USES = 2;
export const LASTING_USES_TAROT = 1;

/** `n` modifiers the card does not have yet, at random. */
export function rollMods(have: readonly CardModId[], n: number): CardModId[] {
  const pool = CARD_MODS.map((m) => m.id).filter((id) => !have.includes(id));
  const out: CardModId[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

// ── Click+: draw decks ────────────────────────────────────────────────────────

export type FateDeckId = 'highnoon' | 'longreign' | 'storm' | 'duel' | 'wild';

export interface FateDeckDef {
  id: FateDeckId;
  name: string;
  tagline: string;
  color: number;
  /** Copies of each card: the odds of drawing it. Null draws from everything at even odds. */
  cards: Partial<Record<FateCardType, number>> | null;
}

/**
 * Each deck is eight cards with the same shape: most of it deals damage, one or two cards control or
 * protect, and something in it sets something else up. No deck is all utility and none can stun or
 * heal back to back, which is what made the old King and Queen hands lopsided.
 */
export const FATE_DECKS: readonly FateDeckDef[] = [
  { id: 'highnoon', name: 'High Noon', tagline: 'Bank your shots off a Coin', color: 0xffcc44,
    cards: { laser: 2, burst: 2, coin: 2, striker: 1, phase: 1 } },
  { id: 'longreign', name: 'Long Reign', tagline: 'Outlast them', color: 0xff6f8e,
    cards: { chain: 2, infect: 2, heal: 1, buff: 1, barrier: 1, emperor: 1 } },
  { id: 'storm', name: 'Storm Front', tagline: 'Slow them, then drop the sky', color: 0x7bb8ff,
    cards: { chill: 2, explosion: 2, chain: 2, lightning: 1, pulse: 1 } },
  { id: 'duel', name: 'Close Quarters', tagline: 'Get in and stay in', color: 0x88eecc,
    cards: { slash: 2, phase: 2, boomerang: 1, pulse: 1, burst: 1, buff: 1 } },
  { id: 'wild', name: 'Wild', tagline: 'All seventeen, Emperor as likely as any', color: 0xc79bff, cards: null },
];
export const DECK_BY_ID = new Map<FateDeckId, FateDeckDef>(FATE_DECKS.map((d) => [d.id, d]));

// ── The Fateweaver's tarot ────────────────────────────────────────────────────

export type TarotId =
  | 'fool' | 'king' | 'angel' | 'martyr' | 'stick' | 'flame'
  | 'demon' | 'queen' | 'executioner' | 'traitor' | 'reaper';

export interface TarotDef { id: TarotId; name: string; numeral: string; blurb: string; color: number; sky: number }

export const TAROT: readonly TarotDef[] = [
  { id: 'fool',        name: 'The Fool',        numeral: '0',    color: 0xffd24a, sky: 0x2a3f86, blurb: 'Juggle three balls round you, then launch them' },
  { id: 'king',        name: 'The King',        numeral: 'IV',   color: 0xffb627, sky: 0x5a1720, blurb: 'Three swords, one after another' },
  { id: 'angel',       name: 'The Angel',       numeral: 'XX',   color: 0xfff2b8, sky: 0x4a7fb8, blurb: 'Heal 22 and take 35% less damage for 4s' },
  { id: 'martyr',      name: 'The Martyr',      numeral: 'XII',  color: 0xff5a6a, sky: 0x3a1430, blurb: 'Lose 12 health: +35% damage, +30% speed for 5s' },
  { id: 'stick',       name: 'The Stick',       numeral: 'I',    color: 0x9fe07a, sky: 0x1f4a34, blurb: 'Swing all the way round. Speeds up juggled balls' },
  { id: 'flame',       name: 'The Flame',       numeral: 'XIX',  color: 0xff8a2a, sky: 0x4a1a10, blurb: 'Breathe fire for 2 seconds' },
  { id: 'demon',       name: 'The Demon',       numeral: 'XV',   color: 0xe0283c, sky: 0x1c0a1e, blurb: 'A pitchfork that keeps slashing. Worse if burning' },
  { id: 'queen',       name: 'The Queen',       numeral: 'III',  color: 0xff8ad0, sky: 0x4a1f5a, blurb: 'A magic ball, stronger for every King in your deck' },
  { id: 'executioner', name: 'The Executioner', numeral: 'VIII', color: 0xc9d3dd, sky: 0x26262e, blurb: 'Dash in with an axe. Hits harder the lower they are' },
  { id: 'traitor',     name: 'The Traitor',     numeral: 'XVI',  color: 0xff2a3a, sky: 0x10101a, blurb: 'Twenty red knives. Plays itself with a King or Queen' },
  { id: 'reaper',      name: 'The Reaper',      numeral: 'XIII', color: 0x8fe05a, sky: 0x14281c, blurb: 'A ball of plague. Your next attack carries it too' },
];
export const TAROT_BY_ID = new Map<TarotId, TarotDef>(TAROT.map((t) => [t.id, t]));

export interface WeaverStarter { id: string; name: string; tagline: string; color: number; cards: TarotId[] }

/** Click+ in the Fateweaver form: pick the three cards you start with. Each three already works together. */
export const WEAVER_STARTERS: readonly WeaverStarter[] = [
  { id: 'court', name: 'Royal Court', tagline: 'Crown them, and the knives follow', color: 0xffb627, cards: ['king', 'queen', 'traitor'] },
  { id: 'circus', name: 'The Circus', tagline: 'Juggle, then strike the balls', color: 0x9fe07a, cards: ['fool', 'stick', 'king'] },
  { id: 'pyre', name: 'The Pyre', tagline: 'Set them alight, then fork them', color: 0xff6a2a, cards: ['flame', 'demon', 'martyr'] },
  { id: 'rites', name: 'Last Rites', tagline: 'Sicken them, then finish it', color: 0x8fe05a, cards: ['reaper', 'executioner', 'angel'] },
];
