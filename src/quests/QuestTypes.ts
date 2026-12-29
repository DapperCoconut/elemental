import type { SeedId } from '../hub/HubGarden';
import type { MegaId } from '../data/MutationTree';
import type { CrateId } from '../potions/PotionSave';

/**
 * Quests, given out over eight counters on the Quest Board (`QuestScene`). A giver has one line of quests, taken in
 * order: accept it, do its tasks anywhere in the game, come back and be paid. The table is `QuestData.ts`, the
 * book-keeping `Quests.ts`.
 */

export type GiverId = 'hunt' | 'venom' | 'silence' | 'harvest' | 'depths' | 'stone' | 'life' | 'myth';
/** Venom's second and third lines are taken from the same counter, one quest between the three at a time. */
export type LineId = GiverId | 'venomHard' | 'venomEndless';
export type JournalId = 'hunter' | 'lab' | 'husk' | 'fish';
/** Runes on the edge of the arena: what pressing one does to the foe. See `AnomalyKit`. */
export type AnomalyKind = 'split' | 'shift' | 'snake' | 'arena';
export type RockKind = 'gem' | 'rock' | 'mimic' | 'elder';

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
  /** A 2V2: who fights beside you, and who fights beside the one on the poster. */
  pair?: { ally: string; second: string };
}

/** `base` five, `lab` (fused in the Lab), `abstract` (fused there from two abstracts), `unstable` (stabilised in the Disgraced Lab), or a list of ids. */
export type ElementFilter = 'base' | 'lab' | 'abstract' | 'unstable' | string[];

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
  /** With a focus on. */
  focus?: true;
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
export interface FishFilter {
  /** Any of these, by id. */
  fish?: string[];
  /** Where that sort of fish lives. */
  home?: ('any' | 'ocean' | 'isle' | 'rare')[];
  /** Caught in this isle's waters (or in the Hub's pool while it is that isle's). */
  isle?: string;
  /** At least this far up its own range of sizes, 0–1. */
  minSize?: number;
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
  /** Focuses mixed, ever, in either lab or in one of them. */
  | { on: 'mixed'; n: number; lab?: 'lab' | 'disgraced' }
  | { on: 'legend'; n: number; rank?: 'boss' | 'final' }
  | { on: 'series'; n: number }
  | { on: 'adventure'; n: number; big?: true }
  /** Venom, under the trapdoor. */
  | { on: 'venom'; n: number; hard?: true; /** Finished with a different element each time. */ each?: 'as' }
  | ({ on: 'fish'; n: number; /** Each kind, or each isle's waters, counts once. */ each?: 'fish' | 'isle' } & FishFilter)
  /** Kinds in the campaign's fish log. Already-caught ones count. */
  | { on: 'logged'; n: number }
  /** Crates and potions that came up on the line. */
  | { on: 'haul'; n: number }
  | { on: 'mine'; n: number; kind?: RockKind; /** This floor or a deeper one. */ minFloor?: number }
  | { on: 'dungeon'; n: number }
  | { on: 'anomaly'; n: number; kind?: AnomalyKind; each?: true }
  /** Seeds put in the ground of the Hub's garden, and ripe plants picked there. `each`: a different kind of seed each time. */
  | { on: 'plant'; n: number; seeds?: SeedId[]; each?: true }
  | { on: 'grow'; n: number; seeds?: SeedId[]; each?: true; /** Pollinated ones only. */ bees?: true }
  /** Plants a Splash Growth has moved along. */
  | { on: 'hasten'; n: number }
  /** Beds cleared, ever. */
  | { on: 'beds'; n: number };

export interface QuestReward {
  shards?: number;
  nuclei?: number;
  corrupt?: number;
  divine?: number;
  fuel?: number;
  journal?: JournalId;
  element?: string;
  /** Bottle keys (`heal:b`), one for each. `random:x` is an X-Potion nobody knows until it is paid. */
  potions?: string[];
  crate?: CrateId;
  /** For the Hub's garden: which seed and how many. */
  seeds?: [id: SeedId, n: number][];
  /** Fish ids and how many. They go to the campaign being played, or wait for one. */
  fish?: [id: string, n: number][];
  /** A rod no counter sells. Every campaign has it from then on. */
  rod?: string;
  /** What opens the trapdoor under Venom's bench, and what opens the way below that. */
  key?: 'trapdoor' | 'forbidden';
  /** A pick-brace: everything dug in the mine is hit this many times harder. Only the best one counts. */
  brace?: number;
}

export interface Quest {
  name: string;
  /** What the giver says when handing it over: the job, in a line. */
  brief: string;
  tasks: QuestTask[];
  reward: QuestReward;
}

export interface Giver {
  id: LineId;
  /** The element behind the counter. */
  element: string;
  name: string;
  /** A costume, when they are in one. */
  skinId?: string | null;
  title: string;
  accent: number;
  /** How to get a locked one to open up. */
  unlock: string;
  quests: Quest[];
  /** A line with no end: writes the quest for any number, always the same one. */
  endless?: (n: number) => Quest;
  /** What the line is called on its tab, where a counter has several. */
  tab?: string;
}

/** Something that happened. Reported by whoever saw it happen, once. */
export type QuestEvent =
  | { on: 'win'; as: string; vs: string; difficulty: number; mutation: number; capstone: boolean; hp: number; seconds: number; bounty?: string; focus?: boolean }
  | { on: 'husk'; element?: string; tier: number; category?: string; boss: boolean; difficulty: string }
  | { on: 'wave'; wave: number; difficulty: string }
  | { on: 'lab' }
  | { on: 'sample'; result: string }
  | { on: 'explode'; grave: boolean }
  | { on: 'legend'; rank: string }
  | { on: 'series' }
  | { on: 'adventure'; big: boolean }
  | { on: 'venom'; hard: boolean; as: string }
  | { on: 'fish'; fish: string; home: string; isle: string; /** 0–1 up its range. */ size: number }
  | { on: 'haul' }
  | { on: 'mine'; kind: RockKind; floor: number }
  | { on: 'dungeon' }
  | { on: 'anomaly'; kind: AnomalyKind }
  | { on: 'plant'; seed: SeedId }
  | { on: 'grow'; seed: SeedId; bees: boolean }
  | { on: 'hasten' }
  | { on: 'bed' };
