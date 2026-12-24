import type { Build } from '../legends/LegendsTypes';
import { emptyBuild } from '../legends/LegendsTypes';
import { pick, sample } from '../legends/LegendsFoes';
import { isCheatMode } from './Cheats';
import { CHARMS } from './charms/CharmDefs';
import type { CharmForm } from './charms/CharmSave';
import { crestSockets } from './charms/Crests';
import { CRATE_ELEMENTS, GARDEN_ELEMENTS, VOID_ELEMENTS, INVASION_ELEMENTS, KING_ELEMENTS, MARKET_ELEMENTS, MINE_ELEMENTS, QUEST_ELEMENTS, SEA_ELEMENTS, TEST_ELEMENTS } from './ElementRoster';
import { rollNpcFocus } from './Focuses';
import { getMasteryDef } from './Mastery';
import { rollMutations } from './MutationTree';
import { npcMasteryBinds } from './NpcLoadout';
import * as PlayerData from './PlayerData';
import { rankedBotRoster } from './RankedData';
import { getElementUpgrades } from './Upgrades';

/**
 * Encounters: the duel menu's FIGHT. The player picks an element, a difficulty (how well the opponent plays and
 * how much it carries) and, apart from that, a mutation level. All the rest is rolled here, shown on `EncounterScene`, and carried whole through the fight so it can be rematched.
 */

type Range = readonly [number, number];

export interface EncounterTier {
  /** The highest mutation level a quest bounty of this difficulty has; a poster states only its level. */
  bountyLevel: number;
  /** Upgrade slots owned. */
  upgrades: Range;
  /** Charms set in its crest; never more than the crest has sockets. */
  charms: Range;
  /** Chance that each charm is its greater form. */
  greater: number;
  /** Chance that the element is mastered, for those that have a mastery. */
  mastery: number;
}

/** One row per bot difficulty, Easy to Nightmare, as the difficulty picker prints them. */
export const ENCOUNTER_TIERS: readonly EncounterTier[] = [
  { bountyLevel: 3, upgrades: [0, 1], charms: [0, 1], greater: 0, mastery: 0 },
  { bountyLevel: 7, upgrades: [1, 2], charms: [1, 2], greater: 0, mastery: 0 },
  { bountyLevel: 12, upgrades: [3, 3], charms: [2, 3], greater: 0, mastery: 0.15 },
  { bountyLevel: 18, upgrades: [4, 4], charms: [3, 4], greater: 0.35, mastery: 0.45 },
  { bountyLevel: 30, upgrades: [5, 5], charms: [9, 9], greater: 0.75, mastery: 1 },
];

export const MAX_ENCOUNTER_LEVEL = 30;

/** The bot difficulty, 1–5, a quest bounty's mutation level is fought at. */
export const bountyDifficulty = (level: number): number => ENCOUNTER_TIERS.findIndex((t) => level <= t.bountyLevel) + 1 || ENCOUNTER_TIERS.length;

/** An opponent, with everything it brings. Its charms know which socket of its crest they sit in. */
export interface EncounterFoe extends Build {
  elementId: string;
  /** 1–5. */
  difficulty: number;
  /** The level its mutations were rolled at; the next fight is rolled at the same one. */
  mutationLevel: number;
  charms: { id: string; form: CharmForm; socket: number }[];
}

export interface EncounterFight {
  playerElement: string;
  foe: EncounterFoe;
  /** Set when the foe is a quest's bounty: which one, and the name on its poster. */
  bounty?: { id: string; name: string };
}

type Rng = () => number;
const between = ([lo, hi]: Range, rng: Rng): number => lo + Math.floor(rng() * (hi - lo + 1));

/** Elements met lately, so a run of fights keeps changing. Not saved. */
const recent: string[] = [];
const REMEMBER = 8;

/** Anyone with a bot behind them. Quest, mine, crate, market, sea, invasion, king and garden elements are met once earned; those still being tuned only in cheat mode. */
function rollElement(not: string): string {
  const pool = [...rankedBotRoster(), ...[...QUEST_ELEMENTS, ...MINE_ELEMENTS, ...CRATE_ELEMENTS, ...MARKET_ELEMENTS, ...SEA_ELEMENTS, ...INVASION_ELEMENTS, ...KING_ELEMENTS, ...GARDEN_ELEMENTS, ...VOID_ELEMENTS].filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id)), ...(isCheatMode() ? TEST_ELEMENTS : [])].map((e) => e.id);
  const id = pick(pool.filter((x) => x !== not && !recent.includes(x)), Math.random);
  recent.push(id);
  if (recent.length > REMEMBER) recent.shift();
  return id;
}

/** Roll an opponent at a difficulty and a mutation level: anyone at all, or a given element off a given dice, which always comes out the same. */
export function rollEncounter(playerElement: string, difficulty: number, level: number, fixed?: { element: string; rng: Rng }): EncounterFoe {
  const rng = fixed?.rng ?? Math.random;
  const tier = ENCOUNTER_TIERS[difficulty - 1];
  const elementId = fixed?.element ?? rollElement(playerElement);
  const masteryOn = !!getMasteryDef(elementId) && rng() < tier.mastery;

  const slots = getElementUpgrades(elementId).map((u) => u.slot);
  const owned = new Set(sample(slots, between(tier.upgrades, rng), rng));

  const sockets = crestSockets(elementId, masteryOn);
  const worn = new Set<string>();
  const charms = sample(sockets.map((_, i) => i), between(tier.charms, rng), rng).map((socket) => {
    // Star signs are nobody's until their unlock is designed.
    const c = pick(CHARMS.filter((x) => x.category === sockets[socket] && x.source.kind !== 'star' && !worn.has(x.id)), rng);
    worn.add(c.id);
    return { id: c.id, form: rng() < tier.greater ? 'greater' as const : 'base' as const, socket };
  });

  return {
    ...emptyBuild(), elementId, difficulty, mutationLevel: level, charms, masteryOn,
    upgrades: slots.filter((s) => owned.has(s)),
    binds: masteryOn ? npcMasteryBinds(elementId) : {},
    focus: rollNpcFocus(elementId, difficulty, rng),
    mutations: rollMutations(level, rng),
  };
}
