/** What harvesting a plant teaches, at tier 1: ten for the quickest and a hundred for a day's wait. Alone here because the Hub's garden asks too. */
export const harvestXp = (ms: number, kills = 0): number => Math.round(Math.min(100, kills ? 20 + kills * 6 : 10 + 20 * Math.log2(1 + ms / 3_600_000)));
