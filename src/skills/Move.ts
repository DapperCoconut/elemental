import type { TradeState } from '../isles/trades/TradeState';
import { gain, keep, SK } from './Skills';

/**
 * Brings a campaign's old trades into the skills: ore, seeds, beds, combs and what was done all come across, and the tools the steam drill
 * went with are paid back in what they cost. The slot keeps its old record; it is only marked as moved.
 */
const PAID: Record<string, [string, number][]> = { drill: [['brasslode', 5]], lamp: [['clinker', 6], ['brasslode', 3]], pouch: [['saltpetre', 5]], vest: [['clinker', 6], ['cinderglass', 2]] };
const COINS: Record<string, number> = { drill: 60, pouch: 60 };

/** Returns coins owed to the slot. */
export function moveTrades(t: TradeState): number {
  const s = SK(), add = (id: string, n: number): void => { s.mats[id] = (s.mats[id] ?? 0) + n; s.ever[id] = (s.ever[id] ?? 0) + n; };
  let coins = 0;
  for (const [id, n] of Object.entries(t.goods ?? {})) if (n > 0) add(id, n);
  for (const [id, n] of Object.entries(t.seeds ?? {})) if (n > 0) s.seeds[id] = (s.seeds[id] ?? 0) + n;
  for (const [id, lvl] of Object.entries(t.tools ?? {})) for (let l = 1; l <= lvl; l++) { for (const [m, n] of PAID[id] ?? []) add(m, n * l); coins += (COINS[id] ?? 0) * l; }
  for (const [key, b] of Object.entries(t.beds ?? {})) { if (s.beds[key]) s.seeds[b.seed] = (s.seeds[b.seed] ?? 0) + 1; else s.beds[key] = { ...b, again: b.again ? 1 : undefined }; }
  for (const [key, at] of Object.entries(t.hives ?? {})) s.hives[key] = Math.min(s.hives[key] ?? at, at);
  for (const [w, n] of Object.entries(t.n ?? {})) s.n[w] = (s.n[w] ?? 0) + n;
  for (const h of t.dig?.haul ?? []) { const [k, a, n] = h.split(':'); if (k === 'good') add(a, Number(n) || 1); }
  keep();
  gain('mining', (t.n?.mined ?? 0) * 3); gain('gardening', (t.n?.harvest ?? 0) * 20 + (t.n?.comb ?? 0) * 4);
  gain('fishing', Object.entries(t.n ?? {}).reduce((n, [w, c]) => n + (w.startsWith('fish:') ? c * 14 : 0), 0));
  return coins;
}
