import { costText, enough, spend } from '../Pay';

/** Sails, rudder and pump, level by level. Like everything else of a ship's, they are made from materials. */
const GEAR: Record<string, string[][]> = {
  sails: [['good:flax:12', 'good:driftwood:6'], ['good:briarsilk:12', 'good:heartwood:8'], ['good:rubbercloth:16', 'good:sea3:8', 'good:ironbark:8']],
  rudder: [['good:driftwood:12', 'good:scrapiron:6'], ['good:heartwood:12', 'good:boneiron:8'], ['good:ironbark:14', 'good:brandsteel:8']],
  pump: [['good:scrapiron:16', 'good:sea1:12'], ['good:brandsteel:12', 'good:sea3:8', 'good:scrapiron:20']],
};
export const gearLevels = (id: string): number => GEAR[id]?.length ?? 0;
/** What the next level takes, or null when there is none. */
export const gearNeeds = (id: string, lvl: number): string[] | null => GEAR[id]?.[lvl] ?? null;
export const gearReady = (id: string, lvl: number): boolean => !!gearNeeds(id, lvl)?.every(enough);
export const gearText = (id: string, lvl: number): string[] => (gearNeeds(id, lvl) ?? []).map(costText);
export const fitGear = (id: string, lvl: number): boolean => { const n = gearNeeds(id, lvl); return !!n && spend(n); };
