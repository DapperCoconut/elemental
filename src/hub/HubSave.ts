import { saveKey } from '../data/Cheats';
import { goodsState, ownsGoods } from './HubGoods';
import { cleanListings, Listing, MAX_LISTINGS, STALL_COLORS } from './HubTypes';

/** What the Hub remembers about you between visits. */
interface HubRecord {
  v: 1;
  name: string;
  element: string;
  color: number;
  /** What is on your stall. The charm itself stays in your collection until it is bought. */
  items: { id: string; price: number }[];
  /** What you have already bought off each bot's current stock. */
  bought: { slot: number; ids: string[] };
  /** What trading with you has done to each bot's shards this hour. */
  purses: { hour: number; by: Record<string, number> };
  /** Your last few sales, newest first. */
  sales: { id: string; price: number; to: string; at: number }[];
}

let cache: HubRecord | null = null;
let cacheKey = '';

function load(): HubRecord {
  const k = saveKey('elemental_hub');
  if (cache && cacheKey === k) return cache;
  const fresh: HubRecord = { v: 1, name: '', element: 'fire', color: STALL_COLORS[0], items: [], bought: { slot: 0, ids: [] }, purses: { hour: 0, by: {} }, sales: [] };
  try { cache = { ...fresh, ...(JSON.parse(localStorage.getItem(k) ?? 'null') as HubRecord | null) }; } catch { cache = fresh; }
  cacheKey = k;
  return cache;
}

function persist(): void {
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

export const hubName = (): string => load().name;
export function setHubName(s: string): void { load().name = s; persist(); }
export const hubElement = (): string => load().element;
export function setHubElement(id: string): void { load().element = id; persist(); }
export const stallColor = (): number => load().color;
export function setStallColor(c: number): void { load().color = c; persist(); }

/** Your listings as others see them: only what you still own, at the level it is now. */
export function myListings(): Listing[] {
  return cleanListings(load().items.filter((i) => ownsGoods(i.id)).map((i) => ({ id: i.id, price: i.price, ...goodsState(i.id) })));
}

/** Put a charm or an elemental shard on the stall, or change what is asked for it. False when the stall is full. */
export function listCharm(id: string, price: number): boolean {
  const r = load();
  r.items = r.items.filter((i) => ownsGoods(i.id));
  const had = r.items.find((i) => i.id === id);
  if (had) had.price = price;
  else if (r.items.length >= MAX_LISTINGS || !ownsGoods(id)) return false;
  else r.items.push({ id, price });
  persist();
  return true;
}

export function unlist(id: string): void {
  const r = load();
  r.items = r.items.filter((i) => i.id !== id);
  persist();
}

export function noteSale(id: string, price: number, to: string): void {
  const r = load();
  r.sales = [{ id, price, to, at: Date.now() }, ...r.sales].slice(0, 6);
  persist();
}
export const mySales = (): HubRecord['sales'] => load().sales;

export const boughtFrom = (slot: number, key: string): boolean => load().bought.slot === slot && load().bought.ids.includes(key);
export function markBought(slot: number, key: string): void {
  const r = load();
  if (r.bought.slot !== slot) r.bought = { slot, ids: [] };
  r.bought.ids.push(key);
  persist();
}

const HOUR = 3_600_000;
export function purseShift(bot: string, now: number): number { const p = load().purses; return p.hour === Math.floor(now / HOUR) ? p.by[bot] ?? 0 : 0; }
export function shiftPurse(bot: string, now: number, by: number): void {
  const r = load(), hour = Math.floor(now / HOUR);
  if (r.purses.hour !== hour) r.purses = { hour, by: {} };
  r.purses.by[bot] = (r.purses.by[bot] ?? 0) + by;
  persist();
}
