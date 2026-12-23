import { rollMutations } from './MutationTree';
export const GAUNTLET_GROUPS: Record<string, string[]> = {
  // Base elements
  fire:    ['fire', 'oil', 'shadow', 'hunt', 'creation'],
  water:   ['water', 'oil', 'ice', 'growth', 'crystal'],
  life:    ['life', 'growth', 'soul', 'hunt', 'gravity'],
  air:     ['air', 'shadow', 'ice', 'soul', 'sand'],
  earth:   ['earth', 'crystal', 'sand', 'gravity', 'creation'],
  // Combined elements
  oil:     ['fire', 'water', 'shadow', 'ice', 'creation'],
  shadow:  ['fire', 'air', 'soul', 'hunt', 'sand'],
  ice:     ['water', 'air', 'growth', 'crystal', 'gravity'],
  growth:  ['water', 'life', 'ice', 'soul', 'gravity'],
  crystal: ['water', 'earth', 'ice', 'sand', 'creation'],
  soul:    ['life', 'air', 'shadow', 'hunt', 'gravity'],
  hunt:    ['fire', 'life', 'shadow', 'soul', 'sand'],
  sand:    ['air', 'earth', 'shadow', 'crystal', 'hunt'],
  gravity: ['life', 'earth', 'ice', 'soul', 'creation'],
  creation:['fire', 'earth', 'oil', 'crystal', 'gravity'],
};

export const GAUNTLET_ELEMENTS: Array<{ id: string; name: string; emoji: string; color: number }> = [
  { id: 'fire',  name: 'Fire',  emoji: '🔥',  color: 0xff4400 },
  { id: 'water', name: 'Water', emoji: '💧',  color: 0x0088ff },
  { id: 'life',  name: 'Life',  emoji: '🌿',  color: 0x44cc44 },
  { id: 'air',   name: 'Air',   emoji: '🌬️', color: 0xaaddff },
  { id: 'earth', name: 'Earth', emoji: '🪨',  color: 0x887755 },
];

/** Entry in the cards/charms/curses record. effectiveMult accounts for Supremacy stacking. */
export interface BoostEntry {
  stacks: number;      // how many times picked
  effectiveMult: number; // multiplier baked in at time of each pick (1 normally, 2+ with Supremacy)
}

/** Cards, charms, and curses accumulated during a gauntlet run. */
export interface RunBoosts {
  cards: Record<string, number>;   // id → effective stack total (stacks × effectiveMult per pick)
  charms: Record<string, number>;  // id → effective stack total
  curses: Record<string, number>;  // id → effective stack total
  supremacyMult: number;           // doubles with each Charm of Supremacy pickup; applies to future picks
  sacrificeActive: boolean;        // true when Charm of Sacrifice has been picked at least once
}

export function emptyRunBoosts(): RunBoosts {
  return { cards: {}, charms: {}, curses: {}, supremacyMult: 1, sacrificeActive: false };
}

export function addBoostPick(boosts: RunBoosts, kind: 'cards' | 'charms' | 'curses', id: string): RunBoosts {
  const pile = { ...boosts[kind] };
  pile[id] = (pile[id] ?? 0) + boosts.supremacyMult;
  let newSupremacy = boosts.supremacyMult;
  let newSacrifice = boosts.sacrificeActive;
  // Handle charm special effects
  if (kind === 'charms') {
    // Supremacy doubled along with everything else it is named after: a pick now
    // quadruples what every later pick is worth.
    if (id === 'charm-of-supremacy') newSupremacy = boosts.supremacyMult * 4;
    if (id === 'charm-of-sacrifice') newSacrifice = true;
  }
  return { ...boosts, [kind]: pile, supremacyMult: newSupremacy, sacrificeActive: newSacrifice };
}

export function getEffectiveStacks(boosts: RunBoosts, id: string): number {
  return boosts.cards[id] ?? boosts.charms[id] ?? boosts.curses[id] ?? 0;
}

export interface CampaignGauntletContext {
  slot: 0 | 1 | 2;
  worldId: string;
}

export interface GauntletState {
  /** Base element that defines the enemy pool and boss (fire/water/life/air/earth) */
  gauntletElement: string;
  /** Element the player chose to fight with (any unlocked element) */
  playerElement: string;
  /** 1–(fightCount-1) = normal fights, last = boss */
  currentFight: number;
  /** Cards / charms / curses accumulated during this run */
  boosts: RunBoosts;
  /** Pre-generated enemy element IDs for regular fights */
  fightOrder: string[];
  /** Pre-generated mutation IDs per fight (array of arrays) */
  fightMutations: string[][];
  /** True when running the harder variant */
  hardMode: boolean;
  /** If set, this run was launched from a campaign world (not standalone gauntlet) */
  campaignContext?: CampaignGauntletContext;
}

export const GAUNTLET_COST = 250;
export const GAUNTLET_REWARD = 1000;

export const GAUNTLET_HARD_COST = 1500;
export const GAUNTLET_HARD_REWARD = 3000;

/**
 * A run's own ceiling, matching the campaign's (`CAMPAIGN_MAX_DIFFICULTY`).
 * Nightmare is free-play only — the ladder here tops out at Expert, boss and
 * Hard Mode included, and a run gets harder through mutations, curses and the
 * one-life rule rather than through a rung nothing else in the game uses.
 */
export const GAUNTLET_MAX_DIFFICULTY = 4;

/**
 * Every gauntlet launch goes through this, so the ceiling can't be dodged by a
 * table entry or a boss slot that hard-codes its level.
 */
export function gauntletDifficulty(level: number): number {
  return Math.min(GAUNTLET_MAX_DIFFICULTY, level);
}

/** Difficulty level for each fight: 1=Easy … 4=Expert. Boss is also level 4. */
export const GAUNTLET_DIFFICULTY: number[] = [1, 2, 3, 4, 4, 4];

/** Hard-mode difficulty for 7 regular fights + 1 boss (all capped at 4=Expert). */
export const GAUNTLET_HARD_DIFFICULTY: number[] = [2, 3, 4, 4, 4, 4, 4, 4];

export const DIFFICULTY_LABELS = ['Easy', 'Normal', 'Hard', 'Expert', 'Nightmare'];

/** The body each opponent of a cellar run has grown, boss last. */
export function gauntletMutations(fights: number, hard: boolean): string[][] {
  return Array.from({ length: fights + 1 }, (_, i) => rollMutations(i === fights ? (hard ? 14 : 9) : i + 1 + (hard ? 3 : 0)));
}
