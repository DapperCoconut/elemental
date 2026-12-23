import { getMasteryDef } from '../data/Mastery';
import { seededRng } from '../data/MutationTree';
import { championElement, sample, writeFoe } from './LegendsFoes';
import type { LegendMap, MapNode, NodeKind } from './LegendsTypes';

/** The map whose boss is the sky itself. */
export const FINAL_MAP = 2;
const ROWS = 11;

/** What the quiet rows (every second one) are drawn from. Each row deals distinct squares, so a path is always a choice. */
const QUIET: Record<number, NodeKind[]> = {
  2: ['altar', 'treasure', 'forge', 'event'],
  4: ['shop', 'focus', 'mutagen', 'treasure'],
  6: ['trial', 'campfire', 'altar', 'mutagen'],
  8: ['forge', 'event', 'focus', 'altar'],
  10: ['shop', 'campfire', 'treasure', 'mutagen'],
};

/**
 * Draws a map: fights on the odd rows, squares to stop at on the even ones, and one boss over it all. Rows are joined
 * by a walk that only ever moves right, so every square can be reached and no two paths cross.
 */
export function drawMap(seed: string, index: number, element: string, tier: number): LegendMap {
  const rng = seededRng(`${seed}:map:${index}`);
  const rows: MapNode[][] = [];
  for (let row = 0; row <= ROWS; row++) {
    const w = row === 0 || row === ROWS ? 1 : row === 1 ? 2 + Math.floor(rng() * 2) : rng() < 0.22 ? 4 : rng() < 0.3 ? 2 : 3;
    const quiet = QUIET[row] && sample(QUIET[row], w, rng);
    // The way up to a boss always passes a shop.
    if (row === 10 && quiet && !quiet.includes('shop')) quiet[Math.floor(rng() * w)] = 'shop';
    // A focus is always offered on the first map, and a mastery trial on the second.
    const sure: NodeKind | null = index === 0 && row === 4 ? 'focus' : index === 1 && row === 6 && getMasteryDef(element) ? 'trial' : null;
    if (sure && quiet && !quiet.includes(sure)) quiet[Math.floor(rng() * w)] = sure;
    const eliteAt = row >= 3 && row % 2 === 1 && row < ROWS && rng() < 0.7 ? Math.floor(rng() * w) : -1;
    rows.push(Array.from({ length: w }, (_, i) => {
      let kind: NodeKind = row === 0 ? 'start' : row === ROWS ? (index === FINAL_MAP ? 'final' : 'boss') : quiet ? quiet[i] : i === eliteAt ? 'elite' : 'fight';
      if (kind === 'trial' && !getMasteryDef(element)) kind = 'elite';
      const x = w === 1 ? 0.5 : 0.5 + (i - (w - 1) / 2) * (w === 4 ? 0.245 : 0.29) + (rng() - 0.5) * 0.07;
      return { id: `${row}-${i}`, row, x: +x.toFixed(3), kind, next: [] };
    }));
  }
  for (let r = 0; r < rows.length - 1; r++) {
    const a = rows[r], b = rows[r + 1];
    let i = 0, j = 0;
    a[0].next.push(b[0].id);
    while (i < a.length - 1 || j < b.length - 1) {
      const both = i < a.length - 1 && j < b.length - 1;
      const step = both ? rng() : i < a.length - 1 ? 0.9 : 0.5;
      if (both && step < 0.42) { i++; j++; } else if (step < 0.72 && j < b.length - 1) j++; else i++;
      a[i].next.push(b[j].id);
    }
  }
  for (const n of rows.flat()) {
    if (n.kind !== 'fight' && n.kind !== 'elite' && n.kind !== 'trial' && n.kind !== 'boss' && n.kind !== 'final') continue;
    n.foe = writeFoe({
      map: index, row: n.row, tier, rank: n.kind, not: element,
      // A trial is fought against your own element, mastered. The Zodiac has no element, but its body needs one whose kit
      // does nothing by itself (Light's lance would stab whoever stood near).
      elementId: n.kind === 'boss' ? championElement(index, element, rng) : n.kind === 'final' ? 'water' : n.kind === 'trial' ? element : undefined,
    }, rng);
  }
  return { index, rows: ROWS, nodes: rows.flat() };
}
