import type { MegaId } from '../data/MutationTree';

/**
 * Quests, given out over five counters on the Quest Board (`QuestScene`). A giver has one line of quests, taken in
 * order: accept it, do its tasks anywhere in the game, come back and be paid. The table is `QuestData.ts`, the
 * book-keeping `Quests.ts`.
 */

export type GiverId = 'hunt' | 'venom' | 'silence' | 'harvest' | 'myth';
export type JournalId = 'hunter' | 'lab' | 'husk';

/** A named foe with fixed everything, fought from the duel menu's BOUNTY button. */
export interface QuestBounty {
  id: string;
  /** The name on the poster. */
  name: string;
  element: string;
  /** Mutation level it is rolled at, before any MEGA mutation; also sets how well it plays. */
  level: number;
  mega?: MegaId[];
  /** Not a rolled foe at all: the player's own element, upgrades, mastery, crest and focus. */
  mirror?: true;
}

/** `base` five, `lab` (fused in the Lab), `unstable` (stabilised in the Disgraced Lab), or a list of ids. */
export type ElementFilter = 'base' | 'lab' | 'unstable' | string[];

export interface WinFilter {
  as?: ElementFilter;
  vs?: ElementFilter;
  /** Bot difficulty 1–5, at least. */
  minDifficulty?: number;
  /** Foe's mutation level, at least. */
  minMutation?: number;
  /** The foe carries a capstone (or MEGA) mutation. */
  capstone?: true;
  /** Share of health left at the end, at least. */
  minHp?: number;
  /** Won within this many seconds. */
  within?: number;
}

export interface HuskFilter {
  elements?: string[];
  /** Any elemental husk at all. */
  branded?: true;
  minTier?: 2 | 3;
  category?: 'abstract' | 'corrupt';
  boss?: true;
  difficulty?: InvasionLevel;
}
export type InvasionLevel = 'normal' | 'brutal' | 'masochistic';

export type QuestTask =
  | ({ on: 'win'; n: number; /** Each element counts once. */ each?: 'as' | 'vs' } & WinFilter)
  /** Adds up the mutation level of everything beaten. */
  | { on: 'points'; n: number; minMutation?: number }
  | { on: 'bounty'; bounty: QuestBounty }
  | ({ on: 'husk'; n: number } & HuskFilter)
  | { on: 'wave'; n: number }
  /** Clear this wave in one run. */
  | { on: 'reach'; wave: number; difficulty?: InvasionLevel }
  /** Elements the save has fused, ever. Already-made ones count. */
  | { on: 'fused'; n: number; abstract?: true }
  | { on: 'stabilised'; n: number }
  /** Brew something already discovered again; different ones. */
  | { on: 'sample'; n: number }
  | { on: 'explode'; n: number; grave?: true }
  | { on: 'contract'; n: number }
  | { on: 'legend'; n: number; rank?: 'boss' | 'final' }
  | { on: 'series'; n: number }
  | { on: 'adventure'; n: number; big?: true }
  | { on: 'king'; n: number };

export interface QuestReward {
  shards?: number;
  nuclei?: number;
  corrupt?: number;
  divine?: number;
  fuel?: number;
  journal?: JournalId;
  element?: string;
}

export interface Quest {
  name: string;
  /** What the giver says when handing it over: the job, in a line. */
  brief: string;
  tasks: QuestTask[];
  reward: QuestReward;
}

export interface Giver {
  id: GiverId;
  /** The element behind the counter. */
  element: string;
  name: string;
  title: string;
  accent: number;
  /** How to get a locked one to open up. */
  unlock: string;
  quests: Quest[];
  /** Quests from this index on wait until the Disgraced King is down. */
  kingFrom?: number;
}

/** Something that happened. Reported by whoever saw it happen, once. */
export type QuestEvent =
  | { on: 'win'; as: string; vs: string; difficulty: number; mutation: number; capstone: boolean; hp: number; seconds: number; bounty?: string }
  | { on: 'husk'; element?: string; tier: number; category?: string; boss: boolean; difficulty: string }
  | { on: 'wave'; wave: number; difficulty: string }
  | { on: 'lab' }
  | { on: 'sample'; result: string }
  | { on: 'explode'; grave: boolean }
  | { on: 'contract' }
  | { on: 'legend'; rank: string }
  | { on: 'series' }
  | { on: 'adventure'; big: boolean }
  | { on: 'king' };
