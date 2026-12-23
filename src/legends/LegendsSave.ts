import { saveKey } from '../data/Cheats';
import * as PlayerData from '../data/PlayerData';
import type { Run } from './LegendsTypes';

/** Three climbs at once, the night sky every finished one is written into, and how hard a tier has been earned. */
const BASE = 'elemental_legends';
export const SLOTS = 3;
export const MAX_TIER = 10;

/** One finished legend, as the sky remembers it. */
export interface Inscription { element: string; sign: string; tier: number; at: number; wins: number }

interface Record_ { v: 1; slots: (Run | null)[]; sky: Inscription[]; tier: number; bestDepth: number }

let cache: Record_ | null = null;
let cacheKey = '';

function load(): Record_ {
  const k = saveKey(BASE);
  if (cache && cacheKey === k) return cache;
  cache = { v: 1, slots: [null, null, null], sky: [], tier: 0, bestDepth: 0 };
  try {
    const p = JSON.parse(localStorage.getItem(k) ?? 'null') as Partial<Record_> | null;
    if (p?.slots) cache = { ...cache, ...p, slots: [0, 1, 2].map((i) => p.slots![i] ?? null) };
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
