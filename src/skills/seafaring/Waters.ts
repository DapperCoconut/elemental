import { ISLES } from '../../isles/IslesRegistry';
import { can, needText } from '../Ladders';
import { tierOfIsle } from '../Materials';
import { level, tool } from '../Skills';

/**
 * Where the water is, and what it is like. The old chart (`SEA_W` by `SEA_H`, where the ten isles lie) is open to any ship. Five side seas
 * are joined on round its rim, so that none of them can ever lie across a way between two isles.
 */

export const SEA_W = 9600, SEA_H = 7200;
export interface Box { x0: number; y0: number; x1: number; y1: number }
export type SeaId = 'kelp' | 'squall' | 'ice' | 'calm' | 'dark';
export interface SideSea {
  id: SeaId; name: string; box: Box; tier: number; rung: string;
  /** The ship's part that lets her in, and how good it has to be. */
  tool: string; toolLevel: number; part: string;
  /** What happens to a ship without it. */
  shut: string; welcome: string;
  water: number; deep: number; color: number;
  music: 'grove' | 'boss' | 'mountain' | 'splice' | 'encounter';
  /** The water a line goes into here (`skills/fishing/Waters.ts`), and the isle whose fish are nearest to it. */
  fish: string; fishIsle: string;
}
export const SIDE_SEAS: readonly SideSea[] = [
  { id: 'kelp', name: 'The Kelp Maze', box: { x0: -2900, y0: 2500, x1: 0, y1: 6300 }, tier: 2, rung: 'sea-kelp', tool: 'cutter', toolLevel: 1, part: 'a Keel Cutter', shut: 'The weed closes round the keel.', welcome: 'Push through the weed to cut it.', water: 0x1d6a58, deep: 0x0f3c38, color: 0x4ad09a, music: 'grove',
    fish: 'sea-kelp', fishIsle: 'life' },
  { id: 'squall', name: 'The Squalls', box: { x0: 2200, y0: 7200, x1: 6000, y1: 9900 }, tier: 3, rung: 'sea-squall', tool: 'rigging', toolLevel: 1, part: 'Storm Rigging', shut: 'The wind would take the mast off.', welcome: 'Lightning leaves glass where it lands. Be near, and not under it.', water: 0x2c4668, deep: 0x141f38, color: 0x7aa8ff, music: 'boss',
    fish: 'sea-squall', fishIsle: 'electricity' },
  { id: 'ice', name: 'The Icefield', box: { x0: 1200, y0: -2700, x1: 5600, y1: 0 }, tier: 3, rung: 'sea-ice', tool: 'bow', toolLevel: 1, part: 'an Icebreaker Bow', shut: 'The ice would open the hull.', welcome: 'Hit the floes at speed and they break.', water: 0x6aa4c0, deep: 0x38688a, color: 0xd8f4ff, music: 'mountain',
    fish: 'sea-ice', fishIsle: 'earth' },
  { id: 'calm', name: 'The Dead Calm', box: { x0: 9600, y0: 2300, x1: 12600, y1: 6100 }, tier: 4, rung: 'sea-calm', tool: 'boiler', toolLevel: 1, part: 'a Dead Calm Boiler', shut: 'There is no wind past here.', welcome: 'Some of what floats here is not there. Look for its shadow.', water: 0x6a7a72, deep: 0x46544e, color: 0xb8f0e0, music: 'splice',
    fish: 'sea-calm', fishIsle: 'fate' },
  { id: 'dark', name: 'The Dark', box: { x0: 6700, y0: 7200, x1: 10900, y1: 10200 }, tier: 5, rung: 'sea-dark', tool: 'shiplamp', toolLevel: 2, part: 'a second Ship\'s Lantern', shut: 'You cannot see your own bow.', welcome: 'Nothing here likes the lantern, and everything comes to it.', water: 0x0c1230, deep: 0x04060f, color: 0x5a7af0, music: 'encounter',
    fish: 'sea-dark', fishIsle: 'sound' },
];
/** The lot, as the chart shows it. */
export const ALL_SEA: Box = { x0: -2900, y0: -2700, x1: 12600, y1: 10200 };
const within = (b: Box, x: number, y: number): boolean => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
export const isOpen = (x: number, y: number): boolean => x >= 0 && x <= SEA_W && y >= 0 && y <= SEA_H;
export const seaAt = (x: number, y: number): SideSea | null => (isOpen(x, y) ? null : SIDE_SEAS.find((s) => within(s.box, x, y)) ?? null);
export const isWater = (x: number, y: number): boolean => isOpen(x, y) || SIDE_SEAS.some((s) => within(s.box, x, y));

const OPEN: Record<SeaId, () => boolean> = { kelp: () => can('sea-kelp'), squall: () => can('sea-squall'), ice: () => can('sea-ice'), calm: () => can('sea-calm'), dark: () => can('sea-dark') };
/** Why a ship cannot go in, or null. */
export function shutOut(s: SideSea): string | null {
  if (!OPEN[s.id]()) return `${s.shut} ${needText(s.rung)} opens ${s.name}.`;
  return tool(s.tool) < s.toolLevel ? `${s.shut} She needs ${s.part}, from any workbench.` : null;
}
export const maySail = (x: number, y: number): boolean => { if (isOpen(x, y)) return can('sea-open'); const s = seaAt(x, y); return !!s && !shutOut(s); };

export function nearestIsle(x: number, y: number): { id: string; d: number } {
  let best = { id: 'fire', d: Infinity };
  for (const i of ISLES) { const d = Math.hypot(i.chart.x * SEA_W - x, i.chart.y * SEA_H - y); if (d < best.d) best = { id: i.id, d }; }
  return best;
}
/** How good the pickings are: a side sea's own tier, or that of the nearest isle, and never far past what the sailor is ready for. */
export function tierAt(x: number, y: number): number {
  const s = seaAt(x, y);
  return s ? s.tier : Math.max(1, Math.min(tierOfIsle(nearestIsle(x, y).id), 1 + Math.floor(level('seafaring') / 16)));
}
