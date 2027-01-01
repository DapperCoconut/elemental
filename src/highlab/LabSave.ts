import { saveKey } from '../data/Cheats';
import { type Champion, cleanChampion, cleanGear, copyChampion, type Gear } from './Champion';
import { ORE_MAP, WEAPON_MAP, WOOD_MAP } from './Parts';

/**
 * The High Lab's own save: whether its door was ever paid for, every thing left lying about in it, the champions on its
 * save slots, which of those go to fights, and the lab tasks. Everything read back goes through the same checks as a
 * champion from a stranger, so an edited save cannot hold anything the lab could not make.
 */
export const LAB_COST = 5, SAVE_SLOTS = 24, MAX_PICKED = 4, MAX_LOOSE = 48;

/** Something loose in the room. A `head` is forged metal still waiting for its handle. */
export type Loose =
  | { k: 'base'; c: Champion } | { k: 'ore'; id: string } | { k: 'wood'; id: string } | { k: 'gear'; g: Gear } | { k: 'head'; g: Gear };
export type Placed = Loose & { at: [number, number, number]; turn: number };

export type TaskCount = 'altar' | 'mine' | 'chop' | 'forge' | 'armor' | 'train' | 'pour' | 'dye' | 'dup' | 'gun' | 'save' | 'rare' | 'full' | 'plated' | 'cheap' | 'dear' | 'sent' | 'post' | 'load' | 'trait';
export interface LabTask { id: string; text: string; count: TaskCount; n: number }
/** Each pays one immortal key. The keys open the cabinets, once there is something in them. */
export const LAB_TASKS: readonly LabTask[] = [
  { id: 'base', text: 'Summon a base from the altar', count: 'altar', n: 1 }, { id: 'mine10', text: 'Harvest 10 ores from the mine', count: 'mine', n: 10 }, { id: 'chop5', text: 'Harvest 5 woods from the forest', count: 'chop', n: 5 },
  { id: 'forge1', text: 'Forge a weapon', count: 'forge', n: 1 }, { id: 'train4', text: 'Train 4 abilities', count: 'train', n: 4 }, { id: 'save1', text: 'Save a champion', count: 'save', n: 1 },
  { id: 'pour5', text: 'Pour 5 enhancing potions', count: 'pour', n: 5 }, { id: 'dye6', text: 'Pour 6 dyes', count: 'dye', n: 6 }, { id: 'gun1', text: 'Transmogrify a weapon into a gun', count: 'gun', n: 1 },
  { id: 'dup1', text: 'Duplicate a base', count: 'dup', n: 1 }, { id: 'armor4', text: 'Forge 4 pieces of armor', count: 'armor', n: 4 }, { id: 'rare1', text: 'Harvest an Epic or Divine material', count: 'rare', n: 1 },
  { id: 'trait3', text: 'Summon 3 bases with a trait', count: 'trait', n: 3 }, { id: 'full1', text: 'Save a champion with all four abilities trained', count: 'full', n: 1 }, { id: 'plate1', text: 'Save a champion in a full set of armor', count: 'plated', n: 1 },
  { id: 'cheap1', text: 'Save an armed champion that costs 60 power or less', count: 'cheap', n: 1 }, { id: 'dear1', text: 'Save a champion that costs 300 to 400 power', count: 'dear', n: 1 }, { id: 'sent5', text: 'Send 5 lab champions into fights', count: 'sent', n: 5 },
  { id: 'post1', text: 'Post a champion at the nexus', count: 'post', n: 1 }, { id: 'load1', text: 'Bring a champion home from the nexus', count: 'load', n: 1 },
];

interface Saved { open: boolean; loose: Placed[]; slots: (Champion | null)[]; picked: number[]; counts: Partial<Record<TaskCount, number>>; done: string[]; keys: number; waiting: Champion[] }
const KEY = 'elemental_highlab_v1';
let cache: Saved | null = null, cacheKey = '';
const num = (v: unknown, lo: number, hi: number, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function cleanHead(v: unknown): Gear | null { const g = cleanGear({ ...(v as object), h: 'oak' }, 'weapon'); if (!g || !g.h) return null; delete g.h; return g; }
function cleanPlaced(v: unknown): Placed | null {
  const o = (v ?? {}) as Record<string, unknown>, at = arr(o.at).map((n) => num(n, -4, 4)) as [number, number, number], where = { at: at.length === 3 ? at : ([0, 1, -1] as [number, number, number]), turn: num(o.turn, -10, 10) };
  if (o.k === 'base') { const c = cleanChampion(o.c); return c && { k: 'base', c, ...where }; }
  if (o.k === 'ore') return ORE_MAP.has(o.id as string) ? { k: 'ore', id: o.id as string, ...where } : null;
  if (o.k === 'wood') return WOOD_MAP.has(o.id as string) ? { k: 'wood', id: o.id as string, ...where } : null;
  if (o.k === 'gear') { const g = cleanGear(o.g, WEAPON_MAP.has((o.g as Gear)?.t) ? 'weapon' : 'armor'); return g && { k: 'gear', g, ...where }; }
  if (o.k === 'head') { const g = cleanHead(o.g); return g && { k: 'head', g, ...where }; }
  return null;
}
function read(): Saved {
  const key = saveKey(KEY); if (cache && cacheKey === key) return cache;
  let o: Record<string, unknown> = {}; try { o = (JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}) as Record<string, unknown>; } catch { /* a broken save is an empty one */ }
  const slots = arr(o.slots).slice(0, SAVE_SLOTS).map((c) => cleanChampion(c)); while (slots.length < SAVE_SLOTS) slots.push(null);
  const counts: Saved['counts'] = {}; for (const t of LAB_TASKS) { const n = num((o.counts as Record<string, unknown> | undefined)?.[t.count], 0, 1e6); if (n) counts[t.count] = n; }
  cache = {
    open: o.open === true, loose: arr(o.loose).slice(0, MAX_LOOSE).map(cleanPlaced).filter((x): x is Placed => !!x), slots, picked: [...new Set(arr(o.picked).filter((n): n is number => typeof n === 'number' && !!slots[n]))].slice(0, MAX_PICKED), counts,
    done: arr(o.done).filter((x): x is string => LAB_TASKS.some((t) => t.id === x)), keys: Math.floor(num(o.keys, 0, 999)), waiting: arr(o.waiting).slice(0, 6).map((c) => cleanChampion(c)).filter((c): c is Champion => !!c),
  };
  cacheKey = key; return cache;
}
function write(): void { try { localStorage.setItem(saveKey(KEY), JSON.stringify(read())); } catch { /* full: what is in memory still holds */ } }

export const LabSave = {
  isOpen: (): boolean => read().open,
  open(): void { read().open = true; write(); },
  loose: (): Placed[] => read().loose,
  setLoose(l: Placed[]): void { read().loose = l.slice(0, MAX_LOOSE); write(); },
  slots: (): readonly (Champion | null)[] => read().slots,
  put(i: number, c: Champion | null): void {
    const s = read(); if (i < 0 || i >= SAVE_SLOTS) return; s.slots[i] = c && copyChampion(c); if (!c) s.picked = s.picked.filter((n) => n !== i);
    // A first champion goes straight to the fights: nobody makes one to leave it on a shelf.
    else if (!s.picked.includes(i) && s.picked.length < MAX_PICKED) s.picked.push(i);
    write();
  },
  picked: (): readonly number[] => read().picked,
  /** The ones the Creation screen offers, in the order they were picked. */
  team: (): Champion[] => read().picked.map((i) => read().slots[i]).filter((c): c is Champion => !!c),
  /** False when four are picked already. */
  toggle(i: number): boolean { const s = read(); if (!s.slots[i]) return false; if (s.picked.includes(i)) s.picked = s.picked.filter((n) => n !== i); else if (s.picked.length < MAX_PICKED) s.picked.push(i); else return false; write(); return true; },
  keys: (): number => read().keys,
  count: (c: TaskCount): number => read().counts[c] ?? 0,
  isDone: (id: string): boolean => read().done.includes(id),
  /** Something a task counts. Gives back the tasks it finished. */
  note(c: TaskCount, n = 1): LabTask[] {
    const s = read(); if (!s.open) return []; s.counts[c] = (s.counts[c] ?? 0) + n;
    const won = LAB_TASKS.filter((t) => t.count === c && !s.done.includes(t.id) && s.counts[c]! >= t.n); for (const t of won) { s.done.push(t.id); s.keys++; }
    write(); return won;
  },
  /** Champions picked at the nexus, standing about until the next visit. */
  waiting: (): readonly Champion[] => read().waiting,
  bring(c: Champion): void { const s = read(); s.waiting.push(copyChampion(c)); s.waiting = s.waiting.slice(-6); write(); },
  arrived(): Champion | null { const s = read(), c = s.waiting.shift() ?? null; if (c) write(); return c; },
};
