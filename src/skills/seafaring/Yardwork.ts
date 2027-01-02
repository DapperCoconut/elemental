import type { Boat } from '../../isles/sea/ShipBlocks';
import { dismantle, FITS, missing, type Part } from '../../isles/sea/ShipBlocks';
import { made as tellMade, make } from '../Bench';
import { xpAt } from '../Materials';
import { costText, enough, gather, have, pay, spend, split } from '../Pay';
import { RECIPES, recipeBlocker, type Recipe } from '../Recipes';
import { gain, level, matCount } from '../Skills';
import { isHalf } from './Yards';

/**
 * The shipwright's prices: the very recipes of the workbench's SHIP tab, so the two can never disagree. What differs is who holds the
 * hammer. The bench asks for Crafting; the yard will do it for a sailor of the same level in Seafaring, so the sea needs no other skill.
 */

const SHIP = RECIPES.filter((r) => r.tab === 'ship');
const made = (r: Recipe): { part: string; n: number } => { const [k, a, n] = split(r.makes); return k === 'yard' ? { part: `yard:${a}`, n: 1 } : { part: a, n }; };
export const recipesOf = (part: string): Recipe[] => SHIP.filter((r) => made(r).part === part);
/** What it takes at this yard. */
export const needsAt = (r: Recipe, court?: string): string[] => {
  const p = made(r).part;
  return isHalf(court, p.startsWith('yard') ? 'yard' : p) ? r.needs.map((t) => { const [k, a, n] = split(t); return `${k}:${a}:${Math.ceil(n / 2)}`; }) : r.needs;
};
export const yardBlocker = (r: Recipe): string | null => (level('seafaring') >= r.at || !recipeBlocker(r) ? null : `Needs Seafaring or Crafting ${r.at}.`);

/** One batch, paid for and put in the stock. */
export function work(r: Recipe, court?: string): boolean {
  const needs = needsAt(r, court);
  if (yardBlocker(r) || !needs.every(enough)) return false;
  // The bench's own make has the good hands (nothing used up, and the rest); a yard with its own price does without.
  if (needs === r.needs && !recipeBlocker(r)) return !!make(r);
  spend(needs); pay([r.makes], true); gain('crafting', xpAt(r.tier, 9)); tellMade(r, 1);
  return true;
}
/** The recipe a yard would use for a part: one that can be paid for now, or else the plainest. */
export function bestFor(part: string, court?: string): { r: Recipe; why: string | null; ok: boolean } {
  const all = recipesOf(part), free = all.filter((r) => !yardBlocker(r)), r = free.find((x) => needsAt(x, court).every(enough)) ?? free[0] ?? all[0];
  const why = yardBlocker(r);
  return { r, why, ok: !why && needsAt(r, court).every(enough) };
}
export const priceText = (r: Recipe, court?: string): string[] => needsAt(r, court).map(costText);

export interface Bill { jobs: Recipe[]; needs: string[]; why: string | null; ok: boolean }
/** Everything it takes to have these parts, over what is in stock: which recipes, in all, and whether it can be paid. */
export function billFor(parts: Partial<Record<Part, number>>, stock: Record<string, number>, court?: string): Bill {
  const left = new Map<string, number>(), jobs: Recipe[] = [], needs: string[] = [];
  let why: string | null = null, ok = true;
  const has = (t: string): number => left.get(t.split(':')[1]) ?? have(t);
  for (const [part, n] of Object.entries(parts)) {
    let want = (n ?? 0) - (stock[part] ?? 0);
    const all = recipesOf(part), free = all.filter((r) => !yardBlocker(r));
    if (want > 0 && !free.length) { why ??= yardBlocker(all[0]); ok = false; }
    while (want > 0) {
      const use = free.find((r) => needsAt(r, court).every((t) => has(t) >= split(t)[2])) ?? free[0] ?? all[0], cost = needsAt(use, court);
      for (const t of cost) { const after = has(t) - split(t)[2]; if (after < 0) ok = false; left.set(t.split(':')[1], after); }
      jobs.push(use); needs.push(...cost); want -= made(use).n;
    }
  }
  return { jobs, needs: gather(needs), why, ok };
}
export const payBill = (b: Bill, court?: string): boolean => b.ok && !b.why && b.jobs.every((r) => work(r, court));

// ── Nobody is stranded ─────────────────────────────────────────────────

const RAFT_WOOD = 12;
/** Too little left to float on. The shipwright hands over the makings of a raft, and only as much of it as is missing. */
export function raftOwed(b: Boat): { wood: number; mast: number } | null {
  const cells = Object.values(b.cells), stock = (p: string): number => b.stock[p] ?? 0;
  const wood = RAFT_WOOD - cells.length - stock('wood') - stock('scrap') - stock('refined'), mast = cells.some((c) => c.f === 'mast') || stock('mast') ? 0 : 1;
  return wood > 0 || mast ? { wood: Math.max(0, wood), mast } : null;
}
export function takeRaft(b: Boat): boolean {
  const o = raftOwed(b);
  if (!o) return false;
  b.stock.wood = (b.stock.wood ?? 0) + o.wood; b.stock.mast = (b.stock.mast ?? 0) + o.mast;
  return true;
}
/** Whatever floats best of twelve blocks and a mast, laid down for somebody who only wants to go. */
export function layRaft(b: Boat): void {
  dismantle(b);
  const take = (...p: string[]): string => { const k = p.find((x) => (b.stock[x] ?? 0) > 0) ?? 'wood'; b.stock[k] = Math.max(0, (b.stock[k] ?? 0) - 1); return k; };
  for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) b.cells[`${c},${r}`] = { b: take('wood', 'scrap', 'refined') as 'wood', ...(c === 0 && r === 1 ? { f: take('mast') as 'mast' } : {}) };
  b.plan = null;
}

/** What puts a wreck back as she was: what is in stock, and plain tier 1 stuff for the rest, whatever she was made of. */
export function patchBill(b: Boat): { parts: number; needs: string[]; ok: boolean } {
  const left = { ...b.stock }, needs: string[] = [], gone = missing(b);
  for (const p of gone) {
    if ((left[p] ?? 0) > 0) { left[p]--; continue; }
    needs.push('good:driftwood:1');
    if (p === 'scrap') needs.push('good:scrapiron:1');
    if (p === 'refined') needs.push('good:scrapiron:2');
    if (p in FITS) needs.push(p === 'mast' ? 'good:driftwood:3' : 'good:scrapiron:5');
  }
  const all = gather(needs);
  return { parts: gone.length, needs: all, ok: all.every(enough) };
}
export const patchStuff = (): string => `${matCount('driftwood')} Driftwood, ${matCount('scrapiron')} Ship's Iron`;
