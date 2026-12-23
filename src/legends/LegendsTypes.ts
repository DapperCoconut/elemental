import type { CharmForm } from '../data/charms/CharmSave';

/** Everything a fighter can be carrying in a legend. The player's grows card by card; a foe's is written with the map. */
export interface Build {
  /** Upgrade slots owned: `click/e/r/f/q`. */
  upgrades: string[];
  masteryOn: boolean;
  /** Slot → mastery ability bound over it. */
  binds: Record<string, string>;
  focus: string | null;
  charms: { id: string; form: CharmForm }[];
  /** Relic ids: campaign shop items and Ten Isles items. */
  items: string[];
  /** Artifact ids: the Vault's and the Ten Isles'. */
  artifacts: string[];
  /** Boon ids; the same one can be held many times. */
  boons: string[];
  /** Mutation tree nodes. */
  mutations: string[];
}

export const emptyBuild = (): Build => ({ upgrades: [], masteryOn: false, binds: {}, focus: null, charms: [], items: [], artifacts: [], boons: [], mutations: [] });

export interface Foe extends Build {
  elementId: string;
  /** 1–4. Nightmare stays in free play. */
  difficulty: number;
  hpMult: number;
  dmgMult: number;
  rank: 'fight' | 'elite' | 'trial' | 'boss' | 'final';
}

export type NodeKind = 'start' | 'fight' | 'elite' | 'trial' | 'boss' | 'final' | 'shop' | 'forge' | 'focus' | 'altar' | 'treasure' | 'mutagen' | 'campfire' | 'event';

export interface MapNode {
  id: string;
  row: number;
  /** Across the map, 0–1. */
  x: number;
  kind: NodeKind;
  /** Ids of the squares a path leads on to. */
  next: string[];
  foe?: Foe;
}

export interface LegendMap { index: number; rows: number; nodes: MapNode[] }

/** One thing to take. Every reward, shop shelf and shrine deals in these. */
export type Card =
  | { kind: 'upgrade'; slot: string }
  | { kind: 'mastery' }
  | { kind: 'focus'; id: string }
  | { kind: 'charm'; id: string; form: CharmForm }
  | { kind: 'temper'; id: string }
  | { kind: 'socket' }
  | { kind: 'item'; id: string }
  | { kind: 'artifact'; id: string }
  | { kind: 'boon'; id: string }
  | { kind: 'mutation'; id: string }
  | { kind: 'life' }
  | { kind: 'dust'; n: number };

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** A choice waiting to be made. Kept in the save, so leaving the game never loses (or re-rolls) it. */
export interface Offer {
  title: string;
  cards: Card[];
  /** Cards may be turned down for this much stardust. */
  skip?: number;
  /** What dealing the hand again costs; absent when it cannot be. */
  reroll?: number;
  /** How a re-deal is made. */
  from?: 'fight' | 'elite' | 'boss';
}

export interface Shop { stock: { card: Card; price: number; sold: boolean }[]; reroll: number }

export interface Run {
  v: 1;
  seed: string;
  element: string;
  tier: number;
  startedAt: number;
  lives: number;
  /** Stardust: what shops take. */
  dust: number;
  /** The final boss is down and the climb goes on. */
  endless: boolean;
  map: LegendMap;
  at: string;
  /** Squares already used on this map. */
  done: string[];
  build: Build;
  /** Crest socket index → the charm in it, or '' for an open, empty one. A socket not listed is still sealed. */
  sockets: Record<string, string>;
  offers: Offer[];
  /** What the square you stand on is selling. */
  shop: Shop | null;
  /** The square being used, if it is not finished with. */
  open: string | null;
  /** How many draws the run's dice have made: part of every roll's seed, so nothing can be re-rolled by reloading. */
  rolls: number;
  /** Extra mutation levels the next foes will have, from drinking deep. */
  omen: number;
  /** A campfire part-way through: the boon in it, and how many times it has been stoked. */
  camp?: { boon: string; n: number };
  /** The happening on the square being used. */
  event?: string;
  /** The three signs held out by the beaten sky, until one is taken. */
  crowning?: string[];
  stats: { wins: number; losses: number; elites: number; bosses: number; earned: number };
}

/** What the arena is handed. */
export interface LegendsFight {
  slot: number;
  nodeId: string;
  you: Build;
  foe: Foe;
  tier: number;
  mapIndex: number;
}
