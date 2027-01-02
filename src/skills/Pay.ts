import { getFocusById } from '../data/Focuses';
import * as PlayerData from '../data/PlayerData';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { CRATES, payPrize } from '../potions/Crates';
import { bottleName, parseBottle } from '../potions/PotionDefs';
import { countOf, type CrateId, earned, giveCrate, givePotion, takePotion } from '../potions/PotionSave';
import { getFish, getRod } from '../isles/IslesRegistry';
import * as Save from '../isles/IslesSave';
import { FITS, MATS as BLOCKS, stockUp, TIERS, type FitKind, type Mat } from '../isles/sea/ShipBlocks';
import { getPlant } from '../isles/trades/Goods';
import { getMat, STAPLE } from './Materials';
import { getTool, SOCKETS, toolName } from './Recipes';
import { addMat, gain, keep, matCount, SK, skillDef, tool, type SkillId } from './Skills';

/**
 * Tokens: every reward and every price in the skills is one of these, as text. `coins:40`, `shards:20`, `orbs:2`, `nuclei:1`, `keys:1`,
 * `crate:item-rare`, `seed:ashbloom:2`, `good:clinker:3` (a material), `keep:keg:4` (a supply), `fish:fish-slag-carp:2`, `rod:rod-clinker`, `tool:lamp`,
 * `focus:<id>`, `part:wood:4`, `yard:1:1` (a slipway), `stone:luck:1`, `xp:mining:200`, `marks:10`, `any:2:4`, or a bottle's key as it is (`speed:l`).
 */

export const split = (t: string): [string, string, number] => { const [k, a, b] = t.split(':'); return [k, a, Number(b ?? 1) || 1]; };
const PLAIN = ['coins', 'shards', 'orbs', 'nuclei', 'keys', 'marks'], MANY = ['good', 'keep', 'seed', 'fish', 'part', 'stone', 'xp'];

export const SUPPLIES: Record<string, { name: string; text: string; color: number }> = {
  keg: { name: 'Keg', text: 'G throws one in a mine. Three or more ore in one blast pay double.', color: 0xb0783a },
  groundbait: { name: 'Groundbait', text: 'B throws it on the water. Every shadow in reach comes over.', color: 0xc8b088 },
  sweetbait: { name: 'Sweet Bait', text: 'Calls the isle\'s own fish and the rare ones.', color: 0xff9ac8 },
  nightbait: { name: 'Night Bait', text: 'Calls spirit fish, in any old water.', color: 0x8a7af0 },
  bloodbait: { name: 'Blood Bait', text: 'Calls the biggest thing down there.', color: 0xd03040 },
  goldbait: { name: 'Gilded Bait', text: 'The next fish landed is one grade better.', color: 0xffcc3a },
  lureleaf: { name: 'Lure Leaf', text: 'Put it on a bed, and a grub comes to that one.', color: 0x9ae05a },
  feed: { name: 'Plant Feed', text: 'Dug into a growing bed, it takes a tenth off the wait.', color: 0xb0c84a },
  chum: { name: 'Chum', text: 'B throws it over the side. A Gulper comes to your guns.', color: 0xc07a6a },
  patch: { name: 'Patch Kit', text: 'Mends three points of hull at sea.', color: 0xa08058 },
};

/** What a token is called: "3 Clinker". */
export function tokenName(t: string): string {
  const [k, a, n] = split(t), many = (name: string): string => (n > 1 ? `${n} × ${name}` : name);
  switch (k) {
    case 'coins': return `${a} coins`;
    case 'shards': return `${a} shards`;
    case 'orbs': return `${a} ${a === '1' ? 'orb' : 'orbs'}`;
    case 'nuclei': return a === '1' ? 'a nucleus' : `${a} nuclei`;
    case 'keys': return `${a} ${a === '1' ? 'key' : 'keys'}`;
    case 'marks': return `${a} ${a === '1' ? 'Mark' : 'Marks'}`;
    case 'xp': return `${n} ${skillDef(a as SkillId)?.name ?? a} xp`;
    case 'crate': return CRATES[a as CrateId]?.name ?? a;
    case 'seed': return many(`${getPlant(a)?.name ?? a} Seed`);
    case 'good': return `${n} ${getMat(a)?.name ?? a}`;
    case 'keep': return many(SUPPLIES[a]?.name ?? a);
    case 'any': return `${n} of any one of: ${anyOf(Number(a)).map((id) => getMat(id)!.name).join(', ')}`;
    case 'fish': return `${n} ${getFish(a)?.name ?? a}`;
    case 'rod': return getRod(a)?.name ?? a;
    case 'tool': { const d = getTool(a); return d ? toolName(d, Math.min(d.max, tool(a) + 1)) : a; }
    case 'part': return many(partName(a));
    case 'yard': return `the ${TIERS[Number(a)]?.name ?? 'yard'}`;
    case 'stone': return many(SOCKETS.find((s) => s.id === a)?.name ?? a);
    case 'focus': { const f = getFocusById(a); return f ? `the ${f.name} focus for ${ELEMENT_DATA_MAP[f.elementId]?.name ?? f.elementId}` : a; }
    default: return bottleName(t);
  }
}
const partName = (id: string): string => BLOCKS[id as Mat]?.name ?? FITS[id as FitKind]?.name ?? id;
export const listOf = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '');

/** Adds like to like, so a haul of forty lumps reads as four lines. */
export function gather(tokens: readonly string[]): string[] {
  const sum = new Map<string, number>(), order: string[] = [];
  for (const t of tokens) {
    const [k, a, n] = split(t), plain = PLAIN.includes(k), many = MANY.includes(k), key = plain ? k : many ? `${k}:${a}` : `${t}#${order.length}`;
    if (!sum.has(key)) { sum.set(key, 0); order.push(key); }
    sum.set(key, sum.get(key)! + (plain ? Number(a) : many ? n : 1));
  }
  return order.map((key) => (key.includes('#') ? key.split('#')[0] : `${key}:${sum.get(key)}`));
}

/** Hands over everything named, and says what it was. `bought`: it was paid for, so it does not count as gathered. */
export function pay(tokens: readonly string[], bought = false): string[] {
  const names: string[] = [], slot = Save.hasActive(), s = SK();
  for (const t of gather(tokens)) {
    const [k, a, n] = split(t);
    let name = tokenName(t);
    switch (k) {
      case 'coins': { if (!slot) continue; const c = earned(Number(a), true); Save.addCoins(c); name = `${c} coins`; break; }
      case 'shards': { const c = earned(Number(a), true); payPrize({ kind: 'shards', n: c }); name = `${c} shards`; break; }
      case 'orbs': if (!slot) continue; Save.addOrbs(Number(a)); break;
      case 'nuclei': payPrize({ kind: 'nuclei', n: Number(a) }); break;
      case 'keys': if (!slot) continue; Save.addKeys(Number(a)); break;
      case 'marks': s.marks += Number(a); break;
      case 'xp': gain(a as SkillId, n); break;
      case 'crate': giveCrate(a as CrateId); break;
      case 'seed': s.seeds[a] = (s.seeds[a] ?? 0) + n; break;
      case 'good': addMat(a, n, !bought); break;
      case 'keep': case 'stone': addMat(k === 'stone' ? `stone-${a}` : a, n, false); break;
      case 'fish': if (!slot) continue; Save.give(a, n); break;
      case 'rod': if (!slot) continue; Save.gainRod(a); break;
      case 'tool': s.tools[a] = Math.min(getTool(a)?.max ?? 1, tool(a) + 1); break;
      case 'part': if (!slot) continue; stockUp(Save.S().boat, a, n); break;
      case 'yard': if (!slot) continue; Save.S().boat.tier = Math.max(Save.S().boat.tier, Number(a)); break;
      case 'focus': PlayerData.unlockFocus(a); break;
      default: if (parseBottle(t)) givePotion(t);
    }
    names.push(name);
  }
  keep();
  if (slot) Save.persist();
  return names;
}

/** What `any:<tier>` would take: the staple you have most of. */
export const anyOf = (tier: number): string[] => Object.values(STAPLE).map((l) => l[tier]).filter(Boolean);
export const anyPick = (tier: number): string => anyOf(tier).reduce((a, b) => (matCount(b) > matCount(a) ? b : a));

export function have(t: string): number {
  const [k, a] = split(t);
  switch (k) {
    case 'coins': return Save.hasActive() ? Save.S().coins : 0;
    case 'marks': return SK().marks;
    case 'good': case 'keep': return matCount(a);
    case 'stone': return matCount(`stone-${a}`);
    case 'any': return matCount(anyPick(Number(a)));
    case 'fish': return Save.hasActive() ? Save.count(a) : 0;
    case 'seed': return SK().seeds[a] ?? 0;
    default: return parseBottle(t) ? countOf(t) : 0;
  }
}
export const wants = (t: string): number => { const [k, a, n] = split(t); return PLAIN.includes(k) ? Number(a) : parseBottle(t) ? 1 : n; };
export const enough = (t: string): boolean => have(t) >= wants(t);
export const costText = (t: string): string => {
  const [k, a, n] = split(t);
  return `${enough(t) ? '✓' : '✗'} ${k === 'any' ? `${n} ${getMat(anyPick(Number(a)))!.name}, or another tier ${a} staple` : tokenName(t)}${k === 'coins' ? '' : `  (you have ${have(t)})`}`;
};
/** Takes the lot, or nothing. */
export function spend(needs: readonly string[]): boolean {
  if (!needs.every(enough)) return false;
  const s = SK();
  for (const t of needs) {
    const [k, a, n] = split(t);
    switch (k) {
      case 'coins': Save.addCoins(-Number(a)); break;
      case 'marks': s.marks -= Number(a); break;
      case 'good': case 'keep': addMat(a, -n); break;
      case 'stone': addMat(`stone-${a}`, -n); break;
      case 'any': addMat(anyPick(Number(a)), -n); break;
      case 'fish': Save.take(a, n); break;
      case 'seed': s.seeds[a] = Math.max(0, (s.seeds[a] ?? 0) - n); break;
      default: takePotion(t);
    }
  }
  keep();
  return true;
}
