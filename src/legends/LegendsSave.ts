import { masteryBinds } from '../data/Mastery';
import { saveKey } from '../data/Cheats';
import * as PlayerData from '../data/PlayerData';
import type { Build, Run } from './LegendsTypes';
import { RUN_POTIONS } from './RunPotions';

/** Three climbs at once, the night sky every finished one is written into, and how hard a tier has been earned. */
const BASE = 'elemental_legends';
export const SLOTS = 3;
export const MAX_TIER = 10;

/** One finished legend, as the sky remembers it. */
export interface Inscription { element: string; sign: string; tier: number; at: number; wins: number }

interface Record_ { v: 1; slots: (Run | null)[]; sky: Inscription[]; tier: number; bestDepth: number }

/** A run begun when there were items and artifacts: each becomes a potion of the rank it had, here and on every foe and card. */
/** Runs saved when the mastery ability took an R, F or Q slot: it is on SHIFT now. */
function rebind(run: Run | null): Run | null {
  if (run?.build.masteryOn) run.build.binds = masteryBinds(run.element);
  return run;
}

function modernise(run: Run | null): Run | null {
  if (!run || run.build.potions) return run;
  const swap = (id: string, rank: 'rare' | 'legendary'): string => {
    const pool = RUN_POTIONS.filter((p) => p.rarity === rank);
    return pool[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % pool.length].id;
  };
  const fix = (b: Build): void => {
    const old = b as Build & { items?: string[]; artifacts?: string[] };
    b.potions = [...(old.items ?? []).map((id) => swap(id, 'rare')), ...(old.artifacts ?? []).map((id) => swap(id, 'legendary'))];
    delete old.items; delete old.artifacts;
  };
  const card = <V extends { kind: string }>(c: V): V => {
    const o = c as unknown as { kind: string; id: string };
    if (o.kind === 'item' || o.kind === 'artifact') { o.id = swap(o.id, o.kind === 'item' ? 'rare' : 'legendary'); o.kind = 'potion'; }
    return c;
  };
  fix(run.build);
  for (const n of run.map.nodes) if (n.foe) fix(n.foe);
  for (const o of run.offers) o.cards.forEach(card);
  run.shop?.stock.forEach((s) => card(s.card));
  return run;
}

let cache: Record_ | null = null;
let cacheKey = '';

function load(): Record_ {
  const k = saveKey(BASE);
  if (cache && cacheKey === k) return cache;
  cache = { v: 1, slots: [null, null, null], sky: [], tier: 0, bestDepth: 0 };
  try {
    const p = JSON.parse(localStorage.getItem(k) ?? 'null') as Partial<Record_> | null;
    if (p?.slots) cache = { ...cache, ...p, slots: [0, 1, 2].map((i) => rebind(modernise(p.slots![i] ?? null))) };
  } catch { /* a broken record starts over */ }
  cacheKey = k;
  return cache;
}

export function persist(): void {
  if (!cache) return;
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

export const getRun = (slot: number): Run | null => load().slots[slot] ?? null;
export function setRun(slot: number, run: Run | null): void { load().slots[slot] = run; persist(); }

export const inscriptions = (): readonly Inscription[] => load().sky;
export function inscribe(i: Inscription): void {
  const r = load();
  r.sky.push(i);
  r.tier = Math.max(r.tier, Math.min(MAX_TIER, i.tier + 1));
  persist();
}
/** The hardest tier a new legend may start on. Whoever bought the old Hard Mode key starts one up. */
export const topTier = (): number => Math.max(load().tier, PlayerData.isGauntletHardUnlocked() ? 1 : 0);
export function unlockTier(t: number): void { const r = load(); if (t > r.tier) { r.tier = Math.min(MAX_TIER, t); persist(); } }
/** How many squares past the last boss anyone has climbed. */
export const bestDepth = (): number => load().bestDepth;
export function noteDepth(d: number): void { const r = load(); if (d > r.bestDepth) { r.bestDepth = d; persist(); } }
