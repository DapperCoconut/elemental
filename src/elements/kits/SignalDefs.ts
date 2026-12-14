import { ELEMENT_MAP } from '../ElementRegistry';
import { ELEMENTS, COMBINED_ELEMENTS } from '../../data/ElementRoster';

/**
 * Signal's tables: the Appraisal valuables, the channels, the 8-bit fighters and the Game Show's
 * trivia. Trivia is built from the live element registry (an element's real abilities and keys),
 * so it never goes out of date, plus a short list of hand-written mechanics questions.
 */

export type Side = 'player' | 'npc';
export const SIDES: Side[] = ['player', 'npc'];
export const otherSide = (s: Side): Side => (s === 'player' ? 'npc' : 'player');

/** The TV's screen, in its own canonical frame. Every channel lays out and plays in this box. */
export const SCREEN_W = 700;
export const SCREEN_H = 150;

export type ChannelId = 'show' | 'cook' | 'game' | 'history' | 'nature';
export const CHANNELS: ChannelId[] = ['show', 'cook', 'game', 'history', 'nature'];
export const CHANNEL_NAMES: Record<ChannelId, string> = {
  show: 'GAME SHOW', cook: 'COOKING', game: 'GAME', history: 'HISTORY', nature: 'NATURE',
};
export const CHANNEL_COLORS: Record<ChannelId, number> = {
  show: 0xffc93c, cook: 0xff7a45, game: 0x55e07a, history: 0xd9a066, nature: 0x6ad4ff,
};

// ── Appraisal ───────────────────────────────────────────────────────────────

export type ItemId = 'duck' | 'watch' | 'ring' | 'trophy' | 'crown' | 'diamond';
export interface ItemDef { id: ItemId; name: string; price: string; dmg: number }
export const ITEMS: ItemDef[] = [
  { id: 'duck', name: 'Rubber Duck', price: '$5', dmg: 8 },
  { id: 'watch', name: 'Watch', price: '$500', dmg: 16 },
  { id: 'ring', name: 'Ring', price: '$5,000', dmg: 24 },
  { id: 'trophy', name: 'Trophy', price: '$50,000', dmg: 34 },
  { id: 'crown', name: 'Crown', price: '$250,000', dmg: 46 },
  { id: 'diamond', name: 'Diamond', price: '$1,000,000', dmg: 60 },
];

// ── The Game channel's 8-bit fighters ───────────────────────────────────────

export type PixelKind = 'fire' | 'water' | 'life';
export const PIXEL_KINDS: PixelKind[] = ['fire', 'water', 'life'];
export const PIXEL_COLORS: Record<PixelKind, number> = { fire: 0xff6a2a, water: 0x3aa8ff, life: 0x5fd35a };

// ── A small seeded RNG, so both machines draw the same questions ────────────

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(r: () => number, list: T[]): T { return list[Math.floor(r() * list.length) % list.length]; }

function shuffle<T>(r: () => number, list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Trivia ──────────────────────────────────────────────────────────────────

export interface Question { text: string; answers: string[]; correct: number }

const MECHANICS: Array<[string, string, string, string, string]> = [
  // [question, right, wrong, wrong, wrong]
  ['What fills an ultimate\'s charge?', 'Damage dealt and taken', 'Standing still', 'Healing', 'Walking'],
  ['What do you spend in the Shop?', 'Shards', 'Nuclei', 'Keys', 'Coins'],
  ['What does the Lab spend to fuse two elements?', 'A Nucleus', 'Shards', 'A key', 'Health'],
  ['Which elements have Shop upgrades?', 'The five base elements', 'Every element', 'Only Signal', 'None'],
  ['How many base elements are there?', '5', '3', '8', '10'],
  ['Signal\'s channel 4 is…', 'History', 'Nature', 'Cooking', 'Game Show'],
  ['How many channels are on Signal\'s remote?', '5', '3', '4', '9'],
  ['Which Appraisal valuable is worth the most?', 'Diamond', 'Crown', 'Trophy', 'Ring'],
  ['Which Appraisal valuable is worth the least?', 'Rubber Duck', 'Watch', 'Ring', 'Trophy'],
  ['In the History channel, how often do the cowboys fire?', 'Every 8s', 'Every 2s', 'Every 20s', 'Never'],
  ['What hurts in the Nature channel?', 'A penguin falling off', 'A penguin sliding', 'Snow', 'Fish'],
  ['A right answer in the Game Show…', 'Heals you', 'Hurts you', 'Ends the match', 'Does nothing'],
  ['Which key changes Signal\'s channel?', 'R', 'E', 'F', 'Q'],
  ['Which key Rigs the show?', 'F', 'R', 'E', 'Click'],
];

interface Pool { el: string; ab: string; key: string }

let cachedPool: Pool[] | null = null;

/** Every (element, ability, key) on the roster, read live from the registry. */
function abilityPool(): Pool[] {
  if (cachedPool) return cachedPool;
  const keys = new Set(['Click', 'E', 'R', 'F', 'Q']);
  const ids = [...ELEMENTS, ...COMBINED_ELEMENTS].map((d) => d.id);
  const out: Pool[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const el = ELEMENT_MAP[id];
    if (!el) continue;
    for (const ab of el.abilities) {
      if (!keys.has(ab.displayKey) || seen.has(ab.name)) continue;
      seen.add(ab.name);
      out.push({ el: el.name, ab: ab.name, key: ab.displayKey });
    }
  }
  cachedPool = out;
  return out;
}

/** The `i`-th question of a show seeded `seed` (both machines get the same one). */
export function question(seed: number, i: number): Question {
  const r = rng((seed * 7919 + i * 104729) >>> 0);
  const pool = abilityPool();
  const kind = pool.length < 8 ? 3 : Math.floor(r() * 4);
  let text: string;
  let right: string;
  let wrong: string[];
  if (kind === 0) {
    const q = pick(r, pool);
    text = `Which element casts “${q.ab}”?`;
    right = q.el;
    const others = [...new Set(pool.map((p) => p.el))].filter((e) => e !== q.el);
    wrong = shuffle(r, others).slice(0, 3);
  } else if (kind === 1) {
    const q = pick(r, pool);
    text = `Which key casts ${q.el}'s “${q.ab}”?`;
    right = q.key;
    wrong = shuffle(r, ['Click', 'E', 'R', 'F', 'Q'].filter((k) => k !== q.key)).slice(0, 3);
  } else if (kind === 2) {
    const q = pick(r, pool);
    text = `Which of these is a ${q.el} ability?`;
    right = q.ab;
    wrong = shuffle(r, pool.filter((p) => p.el !== q.el)).slice(0, 3).map((p) => p.ab);
  } else {
    const m = pick(r, MECHANICS);
    text = m[0];
    right = m[1];
    wrong = [m[2], m[3], m[4]];
  }
  const answers = shuffle(r, [right, ...wrong]);
  return { text, answers, correct: answers.indexOf(right) };
}
