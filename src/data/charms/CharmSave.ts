import { isCheatMode, saveKey } from '../Cheats';
import { isMasteryComplete } from '../Mastery';
import { CHARMS, getCharm, isleFishCharms } from './CharmDefs';
import type { CharmDef, CharmEffect } from './CharmTypes';
import { crestSockets } from './Crests';

/**
 * Whose charms are whose. One collection for the whole profile: every campaign slot and every other mode reads
 * the same record. Each element keeps two crests — the one it wears in the campaign, where any charm you own
 * works, and the one it wears everywhere else, where only an ascended charm does.
 *
 * A charm's track: level 1 → 3 by winning campaign fights with it on, then ascend. The first ascension makes it
 * its greater form in the campaign (back at level 1) and lets the base form out into the other modes; the second
 * lets the greater form out too, and that is the end of it.
 */

const BASE = 'elemental_charms';

export type CrestPlace = 'campaign' | 'other';
/** `plain`: wear the base form even where the greater one is earned. */
export interface CharmState { xp: number; asc: 0 | 1 | 2; plain?: boolean }
interface CharmRecord {
  v: 1;
  owned: Record<string, CharmState>;
  crests: Record<CrestPlace, Record<string, (string | null)[]>>;
  /** Fish landed since the water last gave up a charm. */
  dry: number;
}

/** Points to reach level 2, and level 3. */
export const LEVEL_AT = [0, 3, 8] as const;
export const MAX_LEVEL = 3;

let cache: CharmRecord | null = null;
let cacheKey = '';

function load(): CharmRecord {
  const k = saveKey(BASE);
  if (cache && cacheKey === k) return cache;
  const fresh: CharmRecord = { v: 1, owned: {}, crests: { campaign: {}, other: {} }, dry: 0 };
  try {
    const p = JSON.parse(localStorage.getItem(k) ?? 'null') as CharmRecord | null;
    if (p?.owned) cache = { ...fresh, ...p, crests: { ...fresh.crests, ...p.crests } };
    else cache = fresh;
  } catch { cache = fresh; }
  cacheKey = k;
  // A cheat profile owns the lot fully ascended, star signs included, whenever it was made.
  if (isCheatMode()) for (const c of CHARMS) cache.owned[c.id] = { ...cache.owned[c.id], xp: 0, asc: 2 };
  return cache;
}

function persist(): void {
  if (!cache) return;
  try { localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* storage full */ }
}

// ── Owning ─────────────────────────────────────────────────────────────

export const charmState = (id: string): CharmState | undefined => load().owned[id];
export const ownsCharm = (id: string): boolean => !!load().owned[id];
export const ownedCount = (): number => Object.keys(load().owned).filter((id) => getCharm(id)).length;

export function grantCharm(id: string): boolean {
  const r = load();
  if (!getCharm(id) || r.owned[id]) return false;
  r.owned[id] = { xp: 0, asc: 0 };
  persist();
  return true;
}

/** A charm changes hands in the Hub: it leaves this collection (and with it every crest it sat in), track and all. */
export function takeCharm(id: string): CharmState | null {
  const r = load();
  const s = r.owned[id];
  if (!s) return null;
  delete r.owned[id];
  persist();
  return s;
}

/** …and arrives in this one exactly as far along as it was. False if you already have one. */
export function receiveCharm(id: string, s: CharmState): boolean {
  if (!grantCharm(id)) return false;
  load().owned[id] = { xp: s.xp, asc: s.asc };
  persist();
  return true;
}

export function charmLevel(id: string): number {
  const s = charmState(id);
  if (!s) return 0;
  if (s.asc >= 2) return MAX_LEVEL;
  return s.xp >= LEVEL_AT[2] ? 3 : s.xp >= LEVEL_AT[1] ? 2 : 1;
}

export const canAscend = (id: string): boolean => { const s = charmState(id); return !!s && s.asc < 2 && charmLevel(id) >= MAX_LEVEL; };

export function ascend(id: string): boolean {
  if (!canAscend(id)) return false;
  const s = load().owned[id];
  s.asc = (s.asc + 1) as CharmState['asc'];
  s.xp = 0;
  delete s.plain;
  persist();
  return true;
}

/** Points toward the next level. Returns the new level when this pushed it over one. */
export function addCharmXp(id: string, n: number): number | null {
  const s = load().owned[id];
  if (!s || s.asc >= 2) return null;
  const was = charmLevel(id);
  s.xp = Math.min(LEVEL_AT[2], s.xp + n);
  persist();
  const now = charmLevel(id);
  return now > was ? now : null;
}

// ── Which form works where ─────────────────────────────────────────────

export type CharmForm = 'base' | 'greater';

/** Whether this charm's greater form is earned in this place, worn or not. */
export function greaterEarned(id: string, place: CrestPlace): boolean {
  return (charmState(id)?.asc ?? 0) >= (place === 'campaign' ? 1 : 2);
}

/** The form of a charm you own that works in this place, or null when it cannot be used there yet. */
export function formFor(id: string, place: CrestPlace): CharmForm | null {
  const s = charmState(id);
  if (!s) return null;
  if (greaterEarned(id, place)) return s.plain ? 'base' : 'greater';
  return place === 'campaign' || s.asc >= 1 ? 'base' : null;
}

/** Switch an ascended charm between its greater and base form, everywhere it is worn. */
export function toggleGreater(id: string): boolean {
  const s = charmState(id);
  if (!s || s.asc < 1) return false;
  if (s.plain) delete s.plain; else s.plain = true;
  persist();
  return true;
}

export const effectOf = (c: CharmDef, form: CharmForm): CharmEffect => c[form];

// ── Crests ─────────────────────────────────────────────────────────────

/** An element's crest is upgraded for good the moment its mastery is complete, switched on or not. */
export const crestMastered = (element: string): boolean => isMasteryComplete(element);

/** What sits in each socket, always exactly as long as the crest has sockets; anything unusable reads as empty. */
export function crestCharms(element: string, place: CrestPlace): (string | null)[] {
  const saved = load().crests[place][element] ?? [];
  return crestSockets(element, crestMastered(element)).map((cat, i) => {
    const id = saved[i];
    const c = id ? getCharm(id) : undefined;
    return c && c.category === cat && formFor(c.id, place) ? c.id : null;
  });
}

function write(element: string, place: CrestPlace, slots: (string | null)[]): void {
  load().crests[place][element] = slots;
  persist();
}

/** Put a charm in a socket (out of any other socket it was in). False if it does not fit there. */
export function setSocket(element: string, place: CrestPlace, index: number, id: string): boolean {
  const c = getCharm(id);
  if (!c || !formFor(id, place) || crestSockets(element, crestMastered(element))[index] !== c.category) return false;
  const slots = crestCharms(element, place).map((x) => (x === id ? null : x));
  slots[index] = id;
  write(element, place, slots);
  return true;
}

export function clearSocket(element: string, place: CrestPlace, index: number): void {
  const slots = crestCharms(element, place);
  slots[index] = null;
  write(element, place, slots);
}

/** The effects of everything set in this element's crest, in the form that works in this place. */
export function crestEffects(element: string, place: CrestPlace): CharmEffect[] {
  return crestCharms(element, place).filter((id): id is string => !!id).map((id) => effectOf(getCharm(id)!, formFor(id, place)!));
}

/** A campaign fight was won: every charm in the crest that fought it learns from it. */
export function rewardCrest(element: string, points: number): { charm: CharmDef; level: number | null; ready: boolean }[] {
  const out: { charm: CharmDef; level: number | null; ready: boolean }[] = [];
  for (const id of crestCharms(element, 'campaign')) {
    if (!id || charmState(id)!.asc >= 2 || canAscend(id)) continue;
    const level = addCharmXp(id, points);
    out.push({ charm: getCharm(id)!, level, ready: canAscend(id) });
  }
  return out;
}

// ── The water ──────────────────────────────────────────────────────────

const FISH_CHANCE = 0.04;
const FISH_CLIMB = 0.004;

/** A fish was landed off this isle: now and then there is a charm in it. Never one you already have. */
export function rollFishCharm(isle: string, roll = Math.random): CharmDef | null {
  const left = isleFishCharms(isle).filter((c) => !ownsCharm(c.id));
  if (!left.length) return null;
  const r = load();
  if (roll() >= FISH_CHANCE + FISH_CLIMB * r.dry) { r.dry++; persist(); return null; }
  r.dry = 0;
  const c = left[Math.floor(roll() * left.length)];
  grantCharm(c.id);
  return c;
}
