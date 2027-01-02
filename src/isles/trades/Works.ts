import { isCheatMode } from '../../data/Cheats';
import { GROW_HOURS, X_GROW_HOURS } from '../../potions/PotionDefs';
import { deed } from '../../skills/Deeds';
import { elite, xpOn, yieldOn } from '../../skills/Lists';
import { can, needText } from '../../skills/Ladders';
import { xpAt } from '../../skills/Materials';
import { gather, have, pay, split, spend } from '../../skills/Pay';
import { addMat, type Bed, bonus, gain, keep, SK, socketCount, tool, wears } from '../../skills/Skills';
import { courtOf, gardenOf, isleOfCourt, isPot, learned, neighbours, schoolOf, tierOfCourt } from '../../skills/gardening/Layout';
import { harvestXp } from '../../skills/gardening/HarvestXp';
import { getFish } from '../IslesRegistry';
import * as Save from '../IslesSave';
import { getPlant, isTall, type PlantDef, type PlantKind } from './Goods';

/**
 * The rules of a bed: planting, waiting, helping it along and picking it, whether or not the game was running. What happens to beds by themselves
 * (giants, crosses, grubs, strange plants, sprinklers) is in `skills/gardening/Nature.ts`. A bed only remembers when it was planted; the rest is worked out.
 */

const HOUR = 3_600_000, MIN = 60_000;
/** Cheat saves do not wait hours: a minute there is an hour here. */
export const quick = (ms: number): number => (isCheatMode() ? ms / 60 : ms);
const add = (m: Record<string, number>, k: string, n: number): void => { m[k] = Math.max(0, (m[k] ?? 0) + n); };
/** Stones set in the garden tools. */
const stones = (kind: 'fast' | 'luck' | 'yield'): number => socketCount(kind, 'trowel') + socketCount(kind, 'can');
/** How much likelier the good things are, from Lucky Stones. */
export const luck = (): number => 1 + stones('luck') * 0.06;

// ── What may be planted ────────────────────────────────────────────────

const OPEN: Record<PlantKind, () => boolean> = {
  quick: () => can('kind-quick'), day: () => can('kind-day'), blood: () => can('kind-blood'), tree: () => learned(can('kind-tree'), 'kind-tree'), stalk: () => learned(can('kind-stalk'), 'kind-stalk'),
  shade: () => learned(can('kind-shade'), 'kind-shade'), dusk: () => learned(can('kind-dusk'), 'kind-dusk'), sun: () => learned(can('kind-sun'), 'kind-sun'),
};
export const KIND_NAME: Record<PlantKind, string> = { quick: 'Quick crop', day: 'Day plant', blood: 'Blood plant', tree: 'Tree', stalk: 'Beanstalk', shade: 'Shade plant', dusk: 'Dusk plant', sun: 'Sun crop' };
/** Why this cannot go in the ground yet, or null. A cross may always be planted by somebody who has its seed. */
export function kindBlocker(p: PlantDef): string | null {
  if (p.cross || OPEN[p.kind]()) return null;
  const id = `kind-${p.kind}`, school = schoolOf(id);
  return school && !deedSeen(school) ? `Needs ${needText(id)}, and a visit to the garden of ${cap(school)}.` : `Needs ${needText(id)}.`;
}
const deedSeen = (court: string): boolean => isCheatMode() || (SK().n[`garden:${court}`] ?? 0) > 0;
export const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** Is there anything taller beside this bed? A workbench is taller than a pot. */
export const shaded = (key: string): boolean => !!gardenOf(courtOf(key))?.dark || isPot(key) || neighbours(key).some((n) => { const b = SK().beds[n], p = b && getPlant(b.seed); return !!p && isTall(p); });
export function whyNot(key: string, p: PlantDef): string | null {
  return kindBlocker(p) ?? (p.kind === 'shade' && !shaded(key) ? 'It only grows beside something taller. Plant a tree, a beanstalk or a sunwheel next to it.' : null);
}

// ── Growing ────────────────────────────────────────────────────────────

/** A grub eats up to this much of a plant's whole growing time, at half the speed the plant grows. */
export const GRUB_MAX = 0.4, GRUB_FAT = 0.2;
export interface GrubState { ate: number; fat: boolean; full: boolean }
export interface Growing {
  key: string; plant: PlantDef; bed: Bed; /** 0 to 1; 1 is ripe. */ k: number; left: number; bees: boolean; fed: number; kills: number; again: boolean;
  grub: GrubState | null; /** Waiting for shade. */ dark: boolean; giant: string | null;
}
export function growMs(p: PlantDef, key: string, again = false): number {
  const g = gardenOf(courtOf(key));
  return quick(p.ms * (p.court === courtOf(key) ? 0.8 : 1) * (g?.grow?.(p) ?? 1) * (again ? (p.cut ? g?.regrow : undefined) ?? 0.5 : 1)
    * (1 - 0.05 * tool('can')) * 0.92 ** stones('fast') * (learned(can('noon'), 'noon') ? 0.8 : 1));
}
export const isStalk = (p: PlantDef): boolean => p.kind === 'stalk';
/** How many leaves a beanstalk has where it stands. */
export const leavesAt = (key: string): number => Math.max(3, 1 + tierOfCourt(courtOf(key)));
export const maxFed = (b: Bed): number => (b.giant ? 6 : 3);

export function bedAt(key: string, now = Date.now()): Growing | null {
  const b = SK().beds[key], plant = b && getPlant(b.seed);
  if (!b || !plant) return null;
  const more = { key, plant, bed: b, bees: !!b.bees, fed: b.fed ?? 0, kills: b.kills ?? 0, again: !!b.again, dark: !!b.dark, giant: b.giant ?? null };
  if (plant.kills) { const k = Math.min(1, more.kills / plant.kills); return { ...more, k, left: k >= 1 ? 0 : 1, grub: null }; }
  // The computer's clock was put back: count from now, or the plant would stand still until it caught up.
  if (b.at > now) { b.at = now; if (b.dark) b.dark = now; if (b.grub && b.grub.ate >= 0) b.grub.at = now; keep(); }
  const t = b.dark ? Math.min(now, b.dark) : now, ms = growMs(plant, key, more.again), grub = grubOf(b, ms, t);
  const k = Math.max(0, Math.min(1, (t - b.at) / ms - (grub && !gardenOf(courtOf(key))?.snapjaws ? grub.ate : 0)));
  return { ...more, grub, k, left: k >= 1 ? 0 : Math.max(1, (1 - k) * ms) };
}
/** The grub on a plant, if it has come. `ate` below 0 in the save is one still on its way, and it never comes to a plant that was ripe first. */
function grubOf(b: Bed, ms: number, now: number): GrubState | null {
  const g = b.grub;
  if (!g || b.queen || g.at > now || (g.ate < 0 && g.at >= b.at + ms)) return null;
  const ate = Math.min(GRUB_MAX, Math.max(0, 0.5 * (now - g.at) / ms));
  return { ate, fat: ate >= GRUB_FAT, full: ate >= GRUB_MAX };
}
/** Every grub in the garden of Fang is a fat one. */
export const isFat = (g: Growing): boolean => !!g.grub && (g.grub.fat || !!gardenOf(courtOf(g.key))?.snapjaws);

export const SOIL_COST = [0, 2, 4, 7];
export const SOIL_NAME = ['Bare earth', 'Compost', 'Rich compost', 'Black soil'];
/** How good the compost may be. */
export const soilOpen = (): number => (!learned(can('compost'), 'compost') ? 0 : can('compost-black') ? 3 : can('compost-rich') ? 2 : 1);
export const soilGain = (soil: number, court: string): number => soil * 0.2 * (gardenOf(court)?.soilTwice ?? 1);

export function plantSeed(key: string, id: string, soil = 0): boolean {
  const p = getPlant(id), s = SK();
  if (!p || s.beds[key] || (s.seeds[id] ?? 0) < 1 || whyNot(key, p)) return false;
  const dirt = Math.min(soil, soilOpen());
  const good = dirt > 0 && spend([`good:compost:${SOIL_COST[dirt]}`]);
  add(s.seeds, id, -1);
  s.beds[key] = freshBed(key, p, Date.now(), good ? dirt : 0);
  s.lastBed[key] = { seed: id, soil: dirt };
  keep();
  return true;
}
export function freshBed(key: string, p: PlantDef, at: number, soil = 0, again = false): Bed {
  const b: Bed = { seed: p.id, at, got: rollBears(p) };
  if (soil) b.soil = soil;
  if (again) b.again = 1;
  // Whether a grub will find it, and when, is settled as it goes in.
  if (can('grub') && !p.kills && !isStalk(p) && !isPot(key)) {
    const fang = gardenOf(courtOf(key))?.snapjaws;
    if (Math.random() < (fang ? 0.6 : 0.34) * (elite('slime') ? 1.25 : 1)) b.grub = { at: at + growMs(p, key, again) * (0.1 + Math.random() * 0.45), ate: -1 };
  }
  return b;
}
export function rollBears(p: PlantDef): string[] {
  let r = Math.random() * p.bears.reduce((n, [w]) => n + w, 0);
  for (const [w, got] of p.bears) { r -= w; if (r <= 0) return got; }
  return p.bears[0][1];
}

// ── Helping it along ───────────────────────────────────────────────────

/** Skips `share` of a plant's whole growing time. False when time is not what it needs. */
export function hurry(key: string, share: number): boolean {
  const g = bedAt(key);
  if (!g || !g.left || g.plant.kills || g.dark) return false;
  for (const k of g.giant ? [key, g.giant] : [key]) { const b = SK().beds[k], p = b && getPlant(b.seed); if (b && p) b.at -= growMs(p, k, !!b.again) * share; }
  keep();
  return true;
}
/** A Splash Growth: hours, not a share. */
export function splashGrow(keys: string[], x: boolean): number {
  let n = 0;
  for (const key of keys) {
    const g = bedAt(key);
    if (!g || !g.left) continue;
    if (g.plant.kills) { g.bed.kills = g.kills + (x ? 4 : 1); n++; continue; }
    g.bed.at -= quick((x ? X_GROW_HOURS : GROW_HOURS) * HOUR);
    n++;
  }
  if (n) keep();
  return n;
}
export function pollinate(key: string): boolean {
  const g = bedAt(key);
  if (!g || !g.left || g.bees || isStalk(g.plant)) return false;
  g.bed.bees = true;
  keep();
  return true;
}
/** What can be dug in, and how much of the wait each takes off: plant feed, saltpetre, or a fish. */
export const foodPower = (token: string, court: string): number => {
  const [k, a] = split(token);
  return (k === 'keep' ? 0.1 : k === 'good' ? 0.07 : 0.05 + (getFish(a)?.fight ?? 1) * 0.02) * (gardenOf(court)?.feed ?? 1);
};
export function feedBed(key: string, token: string): boolean {
  const g = bedAt(key);
  if (!g || !g.left || isStalk(g.plant) || g.fed >= maxFed(g.bed) || !spend([token])) return false;
  const pair = g.giant ? [key, g.giant] : [key];
  for (const k of pair) { const b = SK().beds[k]; if (b) b.fed = g.fed + 1; }
  if (g.plant.kills) for (const k of pair) { const b = SK().beds[k]; if (b) b.kills = (b.kills ?? 0) + 1; } else hurry(key, foodPower(token, courtOf(key)));
  keep();
  return true;
}
/** The feed one key would use: the made kind first, then saltpetre. Fish are only dug in by choice. */
export const handyFeed = (): string | null => (have('keep:feed:1') ? 'keep:feed:1' : have('good:saltpetre:1') > 12 ? 'good:saltpetre:1' : null);

/** A fight was won: every plant that lives on it takes its share. */
export function feedBlood(): void {
  let any = false;
  for (const key of Object.keys(SK().beds)) {
    const g = bedAt(key);
    if (g?.plant.kills && g.left) { g.bed.kills = g.kills + (gardenOf(courtOf(key))?.blood ?? 1); any = true; }
  }
  if (any) keep();
}

// ── Picking it ─────────────────────────────────────────────────────────

const TROWEL = [0, 0.1, 0.2, 0.32, 0.46, 0.62, 0.8];
/** More of everything from a bed, all told. */
export function yieldOf(key: string): number {
  const b = SK().beds[key], court = courtOf(key), g = gardenOf(court);
  if (!b) return 1;
  let m = (1 + TROWEL[Math.min(6, tool('trowel'))]) * bonus('gardening') * yieldOn(isleOfCourt(court)) * (1 + 0.05 * stones('yield')) * (1 + soilGain(b.soil ?? 0, court)) * (1 + (b.plus ?? 0));
  if (b.bees) m *= 2;
  if (b.odd === 1) m *= 2;
  if (b.grade === 4) m *= 10; else if (b.grade === 3) m *= 3;
  if (b.giant) m *= 3 * (1 + 0.1 * (b.fed ?? 0)) * (b.walk === 2 ? 2 : 1);
  if (g?.choir) m *= 1 + g.choir * new Set(neighbours(key).map((n) => SK().beds[n]?.seed).filter((s) => s && s !== b.seed)).size;
  return m;
}
const round = (n: number): number => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
/** Multiplies a set of tokens. Crates, orbs and the like never come more than four times over. */
export function timesTokens(tokens: readonly string[], m: number): string[] {
  const few = Math.min(4, m);
  return gather(tokens).flatMap((t) => {
    const [k, a, n] = split(t);
    if (k === 'coins' || k === 'shards') return [`${k}:${round(Number(a) * Math.min(6, m))}`];
    if (k === 'orbs' || k === 'nuclei' || k === 'marks') return [`${k}:${Math.max(1, round(Number(a) * Math.min(2, 1 + (few - 1) * 0.34)))}`];
    if (k === 'good' || k === 'keep') return [`${k}:${a}:${Math.max(1, round(n * m))}`];
    if (k === 'seed') return [t];
    return Array.from({ length: Math.max(1, round(1 + (few - 1) * 0.5)) }, () => t);
  });
}

export interface Picked { lines: string[]; got: string[]; names: string[]; color: number; giant: boolean; grade: number; xp: number; beds: string[] }
/** Takes what is ripe out of a bed, and out of the other half of a giant with it. */
export function harvest(key: string): Picked | null {
  const g = bedAt(key);
  if (!g || g.left > 0 || g.grub || g.bed.queen || isStalk(g.plant)) return null;
  const court = courtOf(key), isle = isleOfCourt(court), s = SK(), beds = g.giant && s.beds[g.giant] ? [key, g.giant] : [key], garden = gardenOf(court), giant = beds.length > 1, lines: string[] = [], got: string[] = [];
  const news = new Set<string>();
  let xp = 0;
  for (const k of beds) {
    const b = s.beds[k], p = getPlant(b.seed)!, m = yieldOf(k);
    if (b.odd === -1) got.push('good:compost:4', ...(p.cut ? [] : [`seed:${p.id}:1`])); else got.push(...timesTokens(b.got, m));
    if (b.odd !== -1) { const also = garden?.also?.(p); if (also) got.push(...timesTokens([also], Math.min(3, m))); }
    // A giant keeps its seeds, a cross gives one once you know how to save it, and the rest is luck.
    const seed = giant && can('giant-seed') ? 1 : p.cross ? (learned(can('cross-seed'), 'cross-seed') ? 1 : 0) : p.cut ? 0.12 : garden?.seeds ? 1 : 0.35 + (wears('gardening') ? 0.25 : 0) + (tool('trowel') >= 6 ? 1 / 6 : 0);
    if (b.odd !== -1 && !p.cut && Math.random() < seed) got.push(`seed:${p.id}:1`);
    xp += xpAt(p.tier, harvestXp(p.ms * (b.again ? 0.6 : 1), p.kills)) * (giant ? 1.5 : 1) * (b.grade === 4 ? 3 : 1);
    news.add(`harvest:${p.id}`);
    if ((b.grade ?? 0) >= 3) s.grades[p.id] = Math.max(s.grades[p.id] ?? 0, b.grade!);
    if (b.grade === 4) got.push(`good:prismpetal:${p.tier >= 4 ? 2 : 1}`);
    if (p.cut) s.beds[k] = freshBed(k, p, Date.now(), 0, true);
    else if (p.twice && !b.again) s.beds[k] = freshBed(k, p, Date.now(), 0, true);
    else delete s.beds[k];
  }
  if (giant) { const n = g.plant.ms >= HOUR || g.plant.kills ? 1 + (g.plant.tier >= 3 ? 1 : 0) + (g.plant.tier >= 5 ? 1 : 0) : Math.random() < 0.25 ? 1 : 0; if (n) got.push(`good:giantsap:${n}`); }
  if (learned(can('compost'), 'compost') && Math.random() < 0.35) got.push('good:compost:1');
  const names = pay(got), prism = g.bed.grade === 4;
  lines.push(...deed('harvest', beds.length, isle), ...[...news].flatMap((w) => deed(w, 1)));
  if (giant) lines.push(...deed('giant', 1, isle));
  if (prism) lines.push(...deed('prismatic', 1, isle));
  xp = Math.round(xp * xpOn(isle));
  gain('gardening', xp);
  return { lines, got, names, color: g.plant.color, giant, grade: g.bed.grade ?? 0, xp, beds };
}
/** Half a harvest out of a tree that is not done, where trees can be tapped. */
export const canTap = (g: Growing): boolean => !!gardenOf(courtOf(g.key))?.tap && !!g.plant.cut && g.k >= 0.5 && g.left > 0 && !g.bed.tapped;
export function tap(key: string): string[] | null {
  const g = bedAt(key);
  if (!g || !canTap(g)) return null;
  g.bed.tapped = true;
  const got = timesTokens(g.bed.got, yieldOf(key) * 0.5);
  pay(got);
  gain('gardening', xpAt(g.plant.tier, 25) * xpOn(isleOfCourt(courtOf(key))));
  return got;
}
/** Digs a plant up. Its seed comes back if it was not a cross. */
export function uproot(key: string): boolean {
  const g = bedAt(key);
  if (!g) return false;
  unjoin(key);
  delete SK().beds[key];
  if (!g.plant.cross) add(SK().seeds, g.plant.id, 1);
  keep();
  return true;
}
export function unjoin(key: string): void { const b = SK().beds[key], o = b?.giant && SK().beds[b.giant]; if (o) delete o.giant; if (b) delete b.giant; }

// ── Carrying a pot ─────────────────────────────────────────────────────

/** A plant in a pot, or in any bed of Potter's, can be lifted out and set down somewhere else. */
export const canLift = (g: Growing): boolean => !SK().carry && !g.giant && !isStalk(g.plant) && !g.bed.queen && !g.grub && (isPot(g.key) || !!gardenOf(courtOf(g.key))?.lift);
export function lift(key: string): boolean {
  const g = bedAt(key);
  if (!g || !canLift(g)) return false;
  // It keeps the share it has grown, and waits while it is carried.
  const b = { ...g.bed, at: Math.round(g.k * 1000) };
  delete b.grub; delete b.tried; delete b.dark;
  SK().carry = { bed: b, at: Date.now() };
  delete SK().beds[key];
  keep();
  return true;
}
export function setDown(key: string): boolean {
  const c = SK().carry, p = c && getPlant(c.bed.seed);
  if (!c || !p || SK().beds[key]) return false;
  SK().beds[key] = { ...c.bed, at: Date.now() - growMs(p, key, !!c.bed.again) * c.bed.at / 1000 };
  SK().carry = null;
  keep();
  return true;
}

// ── Bellows and hives ──────────────────────────────────────────────────

export const BELLOWS_REST = 20 * MIN;
export const BELLOWS_FUEL = 3;
export const bellowsWait = (court: string): number => Math.max(0, Math.min(quick(BELLOWS_REST), (SK().bellows[court] ?? 0) - Date.now()));
export function restBellows(court: string): void { SK().bellows[court] = Date.now() + quick(BELLOWS_REST); keep(); }
export function fuelBellows(court: string): boolean {
  if ((SK().mats.clinker ?? 0) < BELLOWS_FUEL) return false;
  addMat('clinker', -BELLOWS_FUEL);
  SK().bellows[court] = 0;
  keep();
  return true;
}

export const HIVE_MAX = 4;
const combMs = (court: string): number => {
  const lilies = Object.keys(SK().beds).filter((k) => courtOf(k) === court && SK().beds[k].seed === 'candlelily').length;
  return quick(40 * MIN) * 0.8 ** Math.min(4, lilies);
};
/** Combs ready in a hive, with the part of the next one. A hive nobody has touched is full. */
export function hiveFill(key: string, now = Date.now()): number {
  return Math.min(HIVE_MAX, Math.max(0, now - Math.min(now, SK().hives[key] ?? 0)) / combMs(courtOf(key)));
}
export function takeCombs(key: string, n: number): void {
  SK().hives[key] = Date.now() - Math.max(0, hiveFill(key) - n) * combMs(courtOf(key));
  keep();
}

export function timeText(ms: number): string {
  const min = Math.ceil(ms / MIN), h = Math.floor(min / 60);
  return ms < MIN ? 'under a minute' : h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}
/** Is the save's story open? Coins need a slot to go to. */
export const hasStory = (): boolean => Save.hasActive();
