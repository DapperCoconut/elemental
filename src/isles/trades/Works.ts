import { isCheatMode } from '../../data/Cheats';
import { getFocusById } from '../../data/Focuses';
import * as PlayerData from '../../data/PlayerData';
import { ELEMENT_DATA_MAP } from '../../data/ElementRoster';
import { CRATES, payPrize } from '../../potions/Crates';
import { bottleName, GROW_HOURS, parseBottle, X_GROW_HOURS } from '../../potions/PotionDefs';
import { type CrateId, earned, giveCrate, givePotion } from '../../potions/PotionSave';
import { getFish, getRod } from '../IslesRegistry';
import * as Save from '../IslesSave';
import * as Quests from '../systems/Quests';
import { type CraftDef, getGood, getPlant, GOALS, type GoalDef, type PlantDef, TOOLS } from './Goods';
import type { TradeState } from './TradeState';

/** The rules of the courts' trades: paying for things, counting deeds, and what grows while nobody is looking. */

const HOUR = 3_600_000, MIN = 60_000;
export const T = (): TradeState => Save.S().trades;
/** Cheat saves do not wait hours: a minute there is an hour here. */
const quick = (ms: number): number => (isCheatMode() ? ms / 60 : ms);
const add = (m: Record<string, number>, k: string, n: number): void => { m[k] = Math.max(0, (m[k] ?? 0) + n); };

// ── Tokens ─────────────────────────────────────────────────────────────

const split = (t: string): [string, string, number] => { const [k, a, b] = t.split(':'); return [k, a, Number(b ?? 1) || 1]; };
/** What a token is called: "3 Clinker". */
export function tokenName(t: string): string {
  const [k, a, n] = split(t), many = (name: string): string => (n > 1 ? `${n} × ${name}` : name);
  switch (k) {
    case 'coins': return `${a} coins`;
    case 'shards': return `${a} shards`;
    case 'orbs': return `${a} ${a === '1' ? 'orb' : 'orbs'}`;
    case 'nuclei': return a === '1' ? 'a nucleus' : `${a} nuclei`;
    case 'keys': return `${a} ${a === '1' ? 'key' : 'keys'}`;
    case 'crate': return CRATES[a as CrateId]?.name ?? a;
    case 'seed': return many(`${getPlant(a)?.name ?? a} Seed`);
    case 'good': return `${n} ${getGood(a)?.name ?? a}`;
    case 'fish': return `${n} ${getFish(a)?.name ?? a}`;
    case 'rod': return getRod(a)?.name ?? a;
    case 'tool': return TOOLS.find((x) => x.id === a)?.name ?? a;
    case 'focus': { const f = getFocusById(a); return f ? `the ${f.name} focus for ${ELEMENT_DATA_MAP[f.elementId]?.name ?? f.elementId}` : a; }
    default: return bottleName(t);
  }
}
export const listOf = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '');

/** Adds like to like, so a haul of forty lumps reads as four lines. */
export function gather(tokens: readonly string[]): string[] {
  const sum = new Map<string, number>(), order: string[] = [];
  for (const t of tokens) {
    const [k, a, n] = split(t);
    const plain = ['coins', 'shards', 'orbs', 'nuclei', 'keys'].includes(k), many = ['good', 'seed', 'fish'].includes(k);
    const key = plain ? k : many ? `${k}:${a}` : `${t}#${order.length}`;
    if (!sum.has(key)) { sum.set(key, 0); order.push(key); }
    sum.set(key, sum.get(key)! + (plain ? Number(a) : many ? n : 1));
  }
  return order.map((key) => (key.includes('#') ? key.split('#')[0] : `${key}:${sum.get(key)}`));
}

/** Hands over everything named, and says what it was. */
export function pay(tokens: readonly string[]): string[] {
  const names: string[] = [];
  for (const t of gather(tokens)) {
    const [k, a, n] = split(t);
    let name = tokenName(t);
    switch (k) {
      case 'coins': { const c = earned(Number(a), true); Save.addCoins(c); name = `${c} coins`; break; }
      case 'shards': { const c = earned(Number(a), true); payPrize({ kind: 'shards', n: c }); name = `${c} shards`; break; }
      case 'orbs': Save.addOrbs(Number(a)); break;
      case 'nuclei': payPrize({ kind: 'nuclei', n: Number(a) }); break;
      case 'keys': Save.addKeys(Number(a)); break;
      case 'crate': giveCrate(a as CrateId); break;
      case 'seed': add(T().seeds, a, n); break;
      case 'good': add(T().goods, a, n); break;
      case 'fish': Save.give(a, n); break;
      case 'rod': Save.gainRod(a); break;
      case 'tool': add(T().tools, a, 1); break;
      case 'focus': PlayerData.unlockFocus(a); break;
      default: if (parseBottle(t)) givePotion(t);
    }
    names.push(name);
  }
  Save.persist();
  return names;
}

const have = (t: string): number => {
  const [k, a] = split(t);
  return k === 'coins' ? Save.S().coins : k === 'good' ? T().goods[a] ?? 0 : k === 'fish' ? Save.count(a) : k === 'seed' ? T().seeds[a] ?? 0 : 0;
};
const wants = (t: string): number => { const [k, a, n] = split(t); return k === 'coins' ? Number(a) : n; };
export const enough = (t: string): boolean => have(t) >= wants(t);
export const costText = (t: string): string => `${enough(t) ? '✓' : '✗'} ${tokenName(t)}${t.startsWith('coins') ? '' : `  (you have ${have(t)})`}`;

/** What a craft costs now: a tool's second and third levels cost twice and three times the first. */
export function craftNeeds(c: CraftDef): string[] {
  const [k, a] = split(c.makes);
  if (k !== 'tool') return c.needs;
  const level = (T().tools[a] ?? 0) + 1;
  return c.needs.map((t) => { const [tk, ta, n] = split(t); return tk === 'coins' ? `coins:${Number(ta) * level}` : `${tk}:${ta}:${n * level}`; });
}
/** Bought out: a rod already owned, a tool as good as it gets. */
export function craftDone(c: CraftDef): boolean {
  const [k, a] = split(c.makes);
  return k === 'rod' ? Save.count(a) > 0 : k === 'tool' ? (T().tools[a] ?? 0) >= (TOOLS.find((x) => x.id === a)?.max ?? 1) : false;
}
export function craft(c: CraftDef): string | null {
  const needs = craftNeeds(c);
  if (craftDone(c) || !needs.every(enough)) return null;
  for (const t of needs) {
    const [k, a, n] = split(t);
    if (k === 'coins') Save.addCoins(-Number(a)); else if (k === 'good') add(T().goods, a, -n); else if (k === 'fish') Save.take(a, n);
  }
  return listOf(pay([c.makes]));
}

// ── Deeds ──────────────────────────────────────────────────────────────

export const deedCount = (what: string): number => T().n[what] ?? 0;
export const goalDone = (g: GoalDef): boolean => T().done.includes(g.id);
/** Something was done, `n` times. Counts it, tells the quests, and pays any board that was waiting for it. Returns what to say. */
export function deed(what: string, n = 1): string[] {
  if (!Save.hasActive() || n <= 0) return [];
  add(T().n, what, n);
  const out = Quests.notify({ kind: 'trade', what, n });
  for (const g of GOALS) {
    if (g.what !== what || goalDone(g) || deedCount(what) < g.count) continue;
    T().done.push(g.id);
    out.push(`📌 ${g.text}: ${listOf(pay(g.gives))}`);
  }
  Save.persist();
  return out;
}

// ── Beds ───────────────────────────────────────────────────────────────

export interface Growing { key: string; plant: PlantDef; /** 0 to 1; 1 is ripe. */ k: number; left: number; bees: boolean; fed: number; kills: number; again: boolean }
const courtOf = (key: string): string => key.split(':')[0];
export const growMs = (p: PlantDef, key: string, again = false): number => quick(p.ms * (p.home === courtOf(key) ? 0.8 : 1) * (again ? 0.5 : 1));
export function bedAt(key: string, now = Date.now()): Growing | null {
  const b = T().beds[key], plant = b && getPlant(b.seed);
  if (!b || !plant) return null;
  const more = { key, plant, bees: !!b.bees, fed: b.fed ?? 0, kills: b.kills ?? 0, again: !!b.again };
  if (plant.kills) { const k = Math.min(1, more.kills / plant.kills); return { ...more, k, left: k >= 1 ? 0 : 1 }; }
  // The computer's clock was put back: count from now, or the plant would stand still until it caught up.
  if (b.at > now) { b.at = now; Save.persist(); }
  const ms = growMs(plant, key, b.again), left = Math.max(0, b.at + ms - now);
  return { ...more, k: 1 - left / ms, left };
}
export function plantSeed(key: string, id: string): boolean {
  const p = getPlant(id);
  if (!p || T().beds[key] || (T().seeds[id] ?? 0) < 1) return false;
  add(T().seeds, id, -1);
  T().beds[key] = { seed: id, at: Date.now(), got: rollBears(p) };
  Save.persist();
  return true;
}
function rollBears(p: PlantDef): string[] {
  let r = Math.random() * p.bears.reduce((n, [w]) => n + w, 0);
  for (const [w, got] of p.bears) { r -= w; if (r <= 0) return got; }
  return p.bears[0][1];
}
/** Skips `share` of a plant's whole growing time. False when time is not what it needs. */
export function hurry(key: string, share: number): boolean {
  const g = bedAt(key);
  if (!g || !g.left || g.plant.kills) return false;
  T().beds[key].at -= growMs(g.plant, key, g.again) * share;
  Save.persist();
  return true;
}
/** A Splash Growth: hours, not a share. */
export function splashGrow(keys: string[], x: boolean): number {
  let n = 0;
  for (const key of keys) {
    const g = bedAt(key);
    if (!g || !g.left) continue;
    if (g.plant.kills) { T().beds[key].kills = g.kills + (x ? 4 : 1); n++; continue; }
    T().beds[key].at -= quick((x ? X_GROW_HOURS : GROW_HOURS) * HOUR);
    n++;
  }
  if (n) Save.persist();
  return n;
}
export function pollinate(key: string): boolean {
  const g = bedAt(key);
  if (!g || !g.left || g.bees) return false;
  T().beds[key].bees = true;
  Save.persist();
  return true;
}
export const MAX_FED = 3;
/** How much of its growing one fish saves. */
export const fishFood = (id: string): number => 0.05 + (getFish(id)?.fight ?? 1) * 0.02;
export function feedFish(key: string, id: string): boolean {
  const g = bedAt(key);
  if (!g || !g.left || g.fed >= MAX_FED || !Save.take(id, 1)) return false;
  T().beds[key].fed = g.fed + 1;
  if (g.plant.kills) T().beds[key].kills = g.kills + 1; else hurry(key, fishFood(id));
  Save.persist();
  return true;
}
export function harvest(key: string): string[] | null {
  const g = bedAt(key);
  if (!g || g.left > 0) return null;
  const b = T().beds[key], got = g.bees ? [...b.got, ...b.got] : b.got;
  if (g.plant.twice && !b.again) T().beds[key] = { seed: b.seed, at: Date.now(), got: rollBears(g.plant), again: true };
  else delete T().beds[key];
  return [`🌿 ${g.plant.name}: ${listOf(pay(got))}`, ...deed('harvest'), ...deed(`harvest:${g.plant.id}`)];
}
/** A fight was won: every plant that lives on it takes its share. */
export function feedBlood(): void {
  if (!Save.hasActive()) return;
  let any = false;
  for (const key of Object.keys(T().beds)) {
    const g = bedAt(key);
    if (g?.plant.kills && g.left) { T().beds[key].kills = g.kills + 1; any = true; }
  }
  if (any) Save.persist();
}

// ── Mites, bellows, hives ──────────────────────────────────────────────

/** Cinder mites settle on a plant that has been growing for a while. */
export function hasMites(key: string, now = Date.now()): boolean {
  const g = bedAt(key, now);
  return !!g && !g.plant.kills && g.left > 0 && now - Math.max(T().beds[key].at, Math.min(now, T().mites[key] ?? 0)) > quick(25 * MIN);
}
export function clearMites(key: string): void { T().mites[key] = Date.now(); Save.persist(); }

export const BELLOWS_REST = 20 * MIN;
export const BELLOWS_FUEL = 3;
export const bellowsWait = (court: string): number => Math.max(0, Math.min(quick(BELLOWS_REST), (T().bellows[court] ?? 0) - Date.now()));
export function restBellows(court: string): void { T().bellows[court] = Date.now() + quick(BELLOWS_REST); Save.persist(); }
export function fuelBellows(court: string): boolean {
  if ((T().goods.clinker ?? 0) < BELLOWS_FUEL) return false;
  add(T().goods, 'clinker', -BELLOWS_FUEL);
  T().bellows[court] = 0;
  Save.persist();
  return true;
}

export const HIVE_MAX = 4;
const combMs = (court: string): number => {
  const lilies = Object.keys(T().beds).filter((k) => courtOf(k) === court && T().beds[k].seed === 'candlelily').length;
  return quick(40 * MIN) * 0.8 ** Math.min(4, lilies);
};
/** Combs ready in a hive, with the part of the next one. A hive nobody has touched is full. */
export function hiveFill(key: string, now = Date.now()): number {
  return Math.min(HIVE_MAX, Math.max(0, now - Math.min(now, T().hives[key] ?? 0)) / combMs(courtOf(key)));
}
export function takeCombs(key: string, n: number): void {
  T().hives[key] = Date.now() - Math.max(0, hiveFill(key) - n) * combMs(courtOf(key));
  Save.persist();
}

export function timeText(ms: number): string {
  const min = Math.ceil(ms / MIN), h = Math.floor(min / 60);
  return ms < MIN ? 'under a minute' : h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}

/** Pays a mine's haul out, all of it or half. */
export function settleHaul(haul: readonly string[], whole: boolean): { tokens: string[] } {
  const kept = whole ? [...haul] : haul.map((t) => ({ t, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, Math.ceil(haul.length / 2)).map((o) => o.t), tokens = gather(kept);
  pay(tokens);
  return { tokens };
}
/** What the last guardian was sitting on. */
export const HOARD = ['good:brandsteel:2', 'good:heartcoal:2', 'crate:item-rare', 'orbs:2'];
