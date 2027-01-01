/** What a campaign's save remembers of the courts' trades. Kept free of imports: `IslesSave` reads it. */

export interface Bed {
  seed: string;
  /** When it went in. Speeding a plant up moves this back. A blood plant ignores it and counts `kills`. */
  at: number;
  got: string[];
  bees?: true;
  kills?: number;
  /** Fish dug in, and good pumps of the bellows, since it was planted. */
  fed?: number;
  /** It has borne once already (Everwick). */
  again?: true;
}

/** A mine being dug: put down when a guardian is fought and picked up after it. */
export interface DigRun {
  site: string;
  floor: number;
  hearts: number;
  kegs: number;
  /** Everything found so far, as reward tokens. */
  haul: string[];
  best: number;
}

export interface TradeState {
  seeds: Record<string, number>;
  beds: Record<string, Bed>;
  /** When each hive was last emptied. */
  hives: Record<string, number>;
  /** Ore, comb and the like. */
  goods: Record<string, number>;
  tools: Record<string, number>;
  /** How often everything has been done (`Deeds.ts`). */
  n: Record<string, number>;
  done: string[];
  dig: DigRun | null;
  /** When a court's bellows can be worked again. */
  bellows: Record<string, number>;
  /** When cinder mites were last cleared off a bed. */
  mites: Record<string, number>;
}

export const freshTrades = (): TradeState => ({
  seeds: { ashbloom: 2 }, beds: {}, hives: {}, goods: {}, tools: {}, n: {}, done: [], dig: null, bellows: {}, mites: {},
});
