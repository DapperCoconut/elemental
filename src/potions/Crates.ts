import * as PlayerData from '../data/PlayerData';
import { addVoidCrystals, takeCorruption } from '../data/VoidSigils';
import { bottleKey, COMMON, ISLE_POTION, PotionSize, TIMED } from './PotionDefs';
import { CrateId, earned, givePotion, JourneyIsle, takeCrate } from './PotionSave';

/** Treasure crates (currencies), Item crates (potions) and Vile crates (from Invasion): what is in them. */

export type CrateTier = 'common' | 'rare' | 'epic' | 'legend';
export interface CrateDef { id: CrateId; name: string; tier: CrateTier; kind: 'treasure' | 'item' | 'vile'; color: number; text: string; shards?: number; coins?: number; /** Always inside, until you have it. */ element?: string }

export const TIER_COLOR: Record<CrateTier, number> = { common: 0x9a6a3c, rare: 0xd8384a, epic: 0x9a4ae0, legend: 0xf5c030 };

/** What each isle's crate is called and the element it holds. The elements themselves are `INVASION_ELEMENTS` in the roster. */
const ISLE_CRATES: Record<JourneyIsle, { name: string; color: number; element: string; elementName: string }> = {
  fire: { name: 'Brandmark', color: 0xff6a1a, element: 'flint', elementName: 'Flint' },
  water: { name: 'Drowned Reach', color: 0x2a8aff, element: 'snow', elementName: 'Snow' },
  life: { name: 'Thornwild', color: 0x4ac84a, element: 'nature', elementName: 'Nature' },
  air: { name: 'Highspire', color: 0xb8e4ff, element: 'pressure', elementName: 'Pressure' },
  earth: { name: 'Bedrock Hold', color: 0xb89a6a, element: 'clay', elementName: 'Clay' },
  electricity: { name: 'Voltreach', color: 0x5a8ad8, element: 'atom', elementName: 'Atom' },
  slime: { name: 'Fangmire', color: 0x8ad040, element: 'string', elementName: 'String' },
  fate: { name: 'Lotterhaven', color: 0x88eecc, element: 'debt', elementName: 'Debt' },
  sound: { name: 'Choirholm', color: 0xe0c070, element: 'signal', elementName: 'Signal' },
  light: { name: 'Solmara', color: 0xfff0a8, element: 'eclipse', elementName: 'Eclipse' },
};
/** The crate for escaping an isle. */
export const isleCrate = (isle: string): CrateId => (isle in ISLE_CRATES ? `vile-${isle as JourneyIsle}` : 'vile');

export const CRATES: Record<CrateId, CrateDef> = {
  'treasure-common': { id: 'treasure-common', name: 'Common Treasure Crate', tier: 'common', kind: 'treasure', color: TIER_COLOR.common, text: 'Shards. Now and then a nucleus.' },
  'treasure-rare': { id: 'treasure-rare', name: 'Rare Treasure Crate', tier: 'rare', kind: 'treasure', color: TIER_COLOR.rare, text: 'More shards, and some corrupt shards.' },
  'treasure-epic': { id: 'treasure-epic', name: 'Epic Treasure Crate', tier: 'epic', kind: 'treasure', color: TIER_COLOR.epic, text: 'A lot of shards, and always a nucleus.' },
  'treasure-legend': { id: 'treasure-legend', name: 'Legend Treasure Crate', tier: 'legend', kind: 'treasure', color: TIER_COLOR.legend, text: 'Tons of shards, corrupt shards, a nucleus and a Divine Nucleus. One in five holds Miracle.' },
  'item-common': { id: 'item-common', name: 'Common Item Crate', tier: 'common', kind: 'item', color: TIER_COLOR.common, text: 'Two small common potions.', shards: 40, coins: 90 },
  'item-rare': { id: 'item-rare', name: 'Rare Item Crate', tier: 'rare', kind: 'item', color: TIER_COLOR.rare, text: 'Three potions, usually better ones.', shards: 110, coins: 240 },
  'item-epic': { id: 'item-epic', name: 'Epic Item Crate', tier: 'epic', kind: 'item', color: TIER_COLOR.epic, text: 'Four potions, one of them Greater for certain.', shards: 240, coins: 520 },
  'item-legend': { id: 'item-legend', name: 'Legend Item Crate', tier: 'legend', kind: 'item', color: TIER_COLOR.legend, text: 'Five potions, one of them an X-Potion for certain.', shards: 480, coins: 1000 },
  vile: { id: 'vile', name: 'Vile Crate', tier: 'epic', kind: 'vile', color: 0x8fd61e, text: 'Lots of corrupt shards, one or two nightmare fuel, and a Slayer Potion.' },
  ...(Object.fromEntries(Object.entries(ISLE_CRATES).map(([isle, c]) => [`vile-${isle}`, {
    id: `vile-${isle}`, name: `${c.name} Vile Crate`, tier: 'epic', kind: 'vile', color: c.color, element: c.element,
    text: `Lots of corrupt shards, one or two nightmare fuel, a Slayer Potion, and the element ${c.elementName} if you do not have it yet.`,
  }])) as Record<`vile-${JourneyIsle}`, CrateDef>),
};
export const CRATE_ORDER = Object.keys(CRATES) as CrateId[];

export type Prize =
  | { kind: 'shards' | 'corrupt' | 'nuclei' | 'divine' | 'fuel' | 'coins' | 'orbs'; n: number }
  /** Out of a crate corrupted by a win as Void (`VoidCrate.ts`). */
  | { kind: 'voidcrystal'; n: number }
  | { kind: 'potion'; key: string; n: number }
  | { kind: 'element'; id: string };

type Rng = () => number;
const int = (rng: Rng, a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
const pick = <V>(a: readonly V[], rng: Rng): V => a[Math.floor(rng() * a.length)];
const weigh = (rng: Rng, w: Partial<Record<PotionSize, number>>): PotionSize => {
  let r = rng() * Object.values(w).reduce((s, n) => s + n!, 0);
  for (const [k, n] of Object.entries(w)) { r -= n!; if (r <= 0) return k as PotionSize; }
  return 'b';
};

/** Average shards in each treasure crate; `crateForWin` is balanced against these. */
export const TREASURE_SHARDS: Record<CrateTier, [number, number]> = { common: [8, 16], rare: [28, 48], epic: [75, 115], legend: [220, 320] };

export function rollCrate(id: CrateId, rng: Rng = Math.random, campaign = false): Prize[] {
  const d = CRATES[id], out: Prize[] = [];
  if (d.kind === 'vile') {
    out.push({ kind: 'corrupt', n: int(rng, 90, 150) }, { kind: 'fuel', n: int(rng, 1, 2) }, { kind: 'potion', key: bottleKey(['slayer'], weigh(rng, { l: 45, b: 35, g: 15, x: 5 })), n: 1 });
    if (d.element && !PlayerData.isElementUnlocked(d.element)) out.push({ kind: 'element', id: d.element });
    return out;
  }
  if (d.kind === 'treasure') {
    out.push({ kind: 'shards', n: int(rng, ...TREASURE_SHARDS[d.tier]) });
    if (d.tier === 'common' && rng() < 0.05) out.push({ kind: 'nuclei', n: 1 });
    if (d.tier === 'rare') { out.push({ kind: 'corrupt', n: int(rng, 8, 16) }); if (rng() < 0.15) out.push({ kind: 'nuclei', n: 1 }); }
    if (d.tier === 'epic') { out.push({ kind: 'corrupt', n: int(rng, 18, 32) }, { kind: 'nuclei', n: 1 }); }
    if (d.tier === 'legend') {
      out.push({ kind: 'corrupt', n: int(rng, 60, 100) }, { kind: 'nuclei', n: int(rng, 1, 2) }, { kind: 'divine', n: 1 });
      if (rng() < 0.2) out.push(PlayerData.isElementUnlocked('miracle') ? { kind: 'divine', n: 1 } : { kind: 'element', id: 'miracle' });
    }
    if (campaign) {
      out.push({ kind: 'coins', n: { common: int(rng, 20, 40), rare: int(rng, 50, 90), epic: int(rng, 120, 200), legend: int(rng, 350, 500) }[d.tier] });
      if (d.tier !== 'common') out.push({ kind: 'orbs', n: { rare: 1, epic: 2, legend: 5 }[d.tier] });
    }
    return out;
  }
  // Potions. The better the crate, the further past the four common ones it reaches.
  const n = { common: 2, rare: 3, epic: 4, legend: 5 }[d.tier];
  const sizes: Partial<Record<PotionSize, number>> = { common: { l: 80, b: 20 }, rare: { l: 35, b: 50, g: 15 }, epic: { l: 15, b: 45, g: 37, x: 3 }, legend: { b: 35, g: 53, x: 12 } }[d.tier];
  const odd = { common: 0, rare: 0.12, epic: 0.2, legend: 0.3 }[d.tier];
  /** The chance that one of the bottles is a Splash Weakening Potion. */
  const splash = rng() < { common: 0, rare: 0.05, epic: 0.1, legend: 0.18 }[d.tier];
  for (let i = 0; i < n; i++) {
    if (splash && i === n - 1) { out.push({ kind: 'potion', key: 'weaken:b', n: 1 }); break; }
    const p = rng() < odd ? pick([...TIMED.filter((t) => t !== 'slayer' && t !== 'mining'), 'charge', 'gamble'], rng) : pick(COMMON, rng);
    const size: PotionSize = i === 0 && d.tier === 'epic' ? 'g' : i === 0 && d.tier === 'legend' ? 'x' : weigh(rng, sizes);
    out.push({ kind: 'potion', key: bottleKey([p], size), n: 1 });
  }
  return out;
}

/** Campaign coins and orbs go to the slot being played: bound by `IslesSave`, which this must not import. */
let campaignPay: { coins(n: number): void; orbs(n: number): void } | null = null;
export function bindCampaignPay(p: typeof campaignPay): void { campaignPay = p; }

export function payPrize(p: Prize): void {
  switch (p.kind) {
    case 'shards': PlayerData.addShards(p.n, true); break;
    case 'corrupt': PlayerData.addCorruptShards(p.n, true); break;
    case 'nuclei': PlayerData.addNuclei(p.n); break;
    case 'divine': PlayerData.addDivineNuclei(p.n); break;
    case 'fuel': PlayerData.addNightmareFuel(p.n); break;
    case 'coins': campaignPay?.coins(p.n); break;
    case 'orbs': campaignPay?.orbs(p.n); break;
    case 'potion': givePotion(p.key, p.n); break;
    case 'voidcrystal': addVoidCrystals(p.n); break;
    case 'element': PlayerData.unlockElement(p.id); break;
  }
}

/** Opens one from the bag. The prizes are paid here, before any of the show, so closing the game loses nothing. */
export function openCrate(id: CrateId, campaign: boolean): Prize[] | null {
  if (!takeCrate(id)) return null;
  const prizes = rollCrate(id, Math.random, campaign), dark = takeCorruption();
  if (dark) prizes.push({ kind: 'voidcrystal', n: dark });
  for (const p of prizes) {
    if ('n' in p && p.kind !== 'potion' && p.kind !== 'voidcrystal' && p.kind !== 'divine' && p.kind !== 'nuclei') p.n = earned(p.n, campaign);
    payPrize(p);
  }
  return prizes;
}

const mean = (t: CrateTier): number => (TREASURE_SHARDS[t][0] + TREASURE_SHARDS[t][1]) / 2;
/**
 * The crate a win pays in place of `value` shards: the two tiers either side of it, weighted so that the average comes out
 * at `value`, give or take a sixth. Never below Common, never above Legend.
 */
export function crateForWin(value: number, rng: Rng = Math.random): CrateId {
  const tiers: CrateTier[] = ['common', 'rare', 'epic', 'legend'];
  for (let i = 0; i < 3; i++) {
    const a = mean(tiers[i]), b = mean(tiers[i + 1]);
    if (value >= b) continue;
    return `treasure-${rng() < Math.max(0.03, (value - a) / (b - a)) ? tiers[i + 1] : tiers[i]}` as CrateId;
  }
  return 'treasure-legend';
}

/** A boss's Item crate in the campaign. */
export const isleItemPotion = (isle: string): string | undefined => ISLE_POTION[isle];
