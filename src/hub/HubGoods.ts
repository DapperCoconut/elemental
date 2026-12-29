import type Phaser from 'phaser';
import { CHARMS, getCharm } from '../data/charms/CharmDefs';
import { charmState, CharmState, ownsCharm, receiveCharm, takeCharm } from '../data/charms/CharmSave';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { drawFish } from '../isles/art/FishArt';
import { FISH } from '../isles/content/stores';
import * as IslesSave from '../isles/IslesSave';
import type { FishDef } from '../isles/IslesTypes';
import { CRATE_ORDER, CRATES } from '../potions/Crates';
import { drawBottle, drawCrate } from '../potions/PotionArt';
import { bottleColors, bottleKey, bottleName, bottleText, ISLE_NAMES, lastsText, parseBottle, POTIONS } from '../potions/PotionDefs';
import * as Potions from '../potions/PotionSave';
import { drawIcon, type IconName } from '../ui/Icons';
import { mix } from '../ui/Theme';
import { getSeed, giveSeed, growMs, SeedDef, seedCount, SeedId, SEEDS, seedText, takeSeed, timeText } from './HubGarden';
import { drawRune } from '../ui/charms/RuneArt';

/**
 * What can lie on a stall: a charm (its own id), an elemental shard (`shard:<element>`), a seed (`seed:<id>`), a potion
 * (`potion:<bottle key>`), a crate (`crate:<id>`), a fish (`fish:<id>`, from the campaign slot last played) or a currency other than
 * shards (`stuff:<id>`). Stalls, trades, the auction and the regulars all go through here, so none of them cares which it is holding.
 */

/** What a dungeon's chest can hold, each worth its element at the shrine. */
export const MINE_SHARDS: readonly string[] = ['lead', 'copper', 'steel', 'mercury', 'stone'];
/** Won rather than found: football's best player, and the campaign's two secret bosses. */
export const TROPHY_SHARDS: readonly string[] = ['adrenaline', 'glass', 'code'];
/** Every shard there is: the mine's five, in the order of the shrine's stones, then Wax from pollinated plants, then the trophies. */
export const SHARD_ELEMENTS: readonly string[] = [...MINE_SHARDS, 'wax', ...TROPHY_SHARDS];

export const shardId = (element: string): string => `shard:${element}`;
/** The element a shard holds, or null if this is not a shard. */
export function shardOf(id: string): string | null {
  const el = id.startsWith('shard:') ? id.slice(6) : '';
  return SHARD_ELEMENTS.includes(el) ? el : null;
}
export const seedId = (id: SeedId): string => `seed:${id}`;
/** The seed this is, or null. */
export const seedOf = (id: string): SeedDef | null => (id.startsWith('seed:') ? getSeed(id.slice(5)) ?? null : null);
export const ALL_SEEDS: readonly string[] = SEEDS.map((s) => seedId(s.id));

/** Currencies that change hands, `lot` of them at a time. */
export interface Stuff { id: string; name: string; icon: IconName; color: number; lot: number; text: string; have(): number; give(n: number): void; take(n: number): boolean }
export const STUFF: readonly Stuff[] = [
  { id: 'nucleus', name: 'Nucleus', icon: 'nucleus', color: 0x7df9ff, lot: 1, text: 'Spent in the Lab to fuse elements.', have: PlayerData.getNuclei, give: PlayerData.addNuclei, take: PlayerData.spendNuclei },
  { id: 'divine', name: 'Divine Nucleus', icon: 'star', color: 0xc98aff, lot: 1, text: 'Spent in the Disgraced Lab.', have: PlayerData.getDivineNuclei, give: PlayerData.addDivineNuclei, take: PlayerData.spendDivineNuclei },
  {
    id: 'fuel', name: 'Nightmare Fuel', icon: 'moon', color: 0xa66ae0, lot: 1, text: 'What a mutation leaves behind.', have: PlayerData.getNightmareFuel, give: PlayerData.addNightmareFuel,
    take: (n) => { if (PlayerData.getNightmareFuel() < n) return false; PlayerData.addNightmareFuel(-n); return true; },
  },
  { id: 'corrupt', name: '50 Corrupt Shards', icon: 'corrupt', color: 0xd85a7a, lot: 50, text: 'Sold fifty at a time. The Shop takes them.', have: PlayerData.getCorruptShards, give: (n) => PlayerData.addCorruptShards(n, true), take: PlayerData.spendCorruptShards },
];

export type GoodsKind = 'charm' | 'shard' | 'seed' | 'potion' | 'crate' | 'fish' | 'stuff';

/** One sort of thing that piles up: everything a counter needs to know about the one with this id. */
interface Pile { kind: GoodsKind; label: string; name: string; color: number; text: string; count(): number; take(): boolean; give(): void; draw(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void }

const after = (id: string, head: string): string | null => (id.startsWith(head) ? id.slice(head.length) : null);
export const potionId = (key: string): string => `potion:${key}`;
/** The bottle this is, or null. A chalice belongs to a campaign, so it is not for sale; a key written any other way than ours is not a bottle. */
export function potionOf(id: string): string | null {
  const key = after(id, 'potion:'), b = key ? parseBottle(key) : null;
  return b && b.parts[0] !== 'chalice' && (!b.isle || (b.parts[0] === 'sea' && b.isle in ISLE_NAMES)) && new Set(b.parts).size === b.parts.length && bottleKey(b.parts, b.size, b.isle) === key ? key : null;
}
export const crateOf = (id: string): Potions.CrateId | null => CRATE_ORDER.find((c) => c === after(id, 'crate:')) ?? null;
export const fishOf = (id: string): FishDef | null => FISH.find((f) => f.id === after(id, 'fish:')) ?? null;
export const stuffOf = (id: string): Stuff | null => STUFF.find((s) => s.id === after(id, 'stuff:')) ?? null;

function pileOf(id: string): Pile | null {
  const el = shardOf(id);
  if (el) {
    const def = findElementDef(el), color = def?.color ?? 0xffffff;
    return {
      kind: 'shard', label: 'ELEMENTAL SHARD', name: `${def?.name ?? el} Shard`, color, text: `Give it to the shrine to unlock the ${def?.name ?? el} element.${PlayerData.isElementUnlocked(el) ? ' You already have it.' : ''}`,
      count: () => PlayerData.getElementShards(el), take: () => PlayerData.takeElementShard(el), give: () => PlayerData.addElementShard(el), draw: (g, x, y, r) => drawElementShard(g, x, y, r, color),
    };
  }
  const seed = seedOf(id);
  if (seed) return { kind: 'seed', label: 'SEED', name: seed.name, color: seed.color, text: `${seedText(seed)}\nRipe in ${timeText(growMs(seed))}.`, count: () => seedCount(seed.id), take: () => takeSeed(seed.id), give: () => giveSeed(seed.id), draw: (g, x, y, r) => drawSeed(g, seed, x, y, r) };
  const key = potionOf(id);
  if (key) {
    const lasts = lastsText(key);
    return { kind: 'potion', label: 'POTION', name: bottleName(key), color: bottleColors(key)[0] ?? 0xffffff, text: `${bottleText(key).join('\n')}${lasts ? `\n${lasts}.` : ''}`, count: () => Potions.countOf(key), take: () => Potions.takePotion(key), give: () => Potions.givePotion(key), draw: (g, x, y, r) => drawBottle(g, key, x, y, r) };
  }
  const crate = crateOf(id);
  if (crate) return { kind: 'crate', label: 'CRATE', name: CRATES[crate].name, color: CRATES[crate].color, text: CRATES[crate].text, count: () => Potions.crates()[crate] ?? 0, take: () => Potions.takeCrate(crate), give: () => Potions.giveCrate(crate), draw: (g, x, y, r) => drawCrate(g, crate, x, y + r * 0.62, r * 1.7) };
  const fish = fishOf(id);
  if (fish) {
    // In the bag of a campaign slot: with none, there is nowhere to put one.
    return {
      kind: 'fish', label: fish.home === 'rare' ? 'RARE FISH' : 'FISH', name: fish.name, color: fish.color, text: `${fish.flavor}\nAnglers brew with it. It goes in your campaign bag.`,
      count: () => (IslesSave.hasActive() ? IslesSave.count(fish.id) : 0), take: () => IslesSave.hasActive() && IslesSave.take(fish.id), give: () => { if (IslesSave.hasActive()) IslesSave.give(fish.id); }, draw: (g, x, y, r) => drawFish(g, fish, x, y, r * 0.85),
    };
  }
  const s = stuffOf(id);
  if (s) return { kind: 'stuff', label: 'CURRENCY', name: s.name, color: s.color, text: s.text, count: () => Math.floor(s.have() / s.lot), take: () => s.take(s.lot), give: () => s.give(s.lot), draw: (g, x, y, r) => { g.fillStyle(s.color, 0.16); g.fillCircle(x, y, r); drawIcon(g, s.icon, x, y, r * 0.72, s.color); } };
  return null;
}

export const goodsKind = (id: string): GoodsKind => pileOf(id)?.kind ?? 'charm';
export const isGoods = (id: string): boolean => !!pileOf(id) || !!getCharm(id);
/** Charms are one to a player; everything else piles up. */
export const hasOnlyOne = (id: string): boolean => goodsKind(id) === 'charm';

/** Everything you hold that somebody else could have, in the order it is shown. */
export function allOwned(): string[] {
  const order = new Map(POTIONS.map((p, i) => [p.id, i])), rank = (k: string): number => { const b = parseBottle(k)!; return order.get(b.parts[0])! * 100 + (b.parts.length - 1) * 50 + (b.isle ? 20 : 0) + 'lbgx'.indexOf(b.size); };
  return [
    ...ALL_SEEDS, ...SHARD_ELEMENTS.map(shardId), ...STUFF.map((s) => `stuff:${s.id}`), ...CRATE_ORDER.map((c) => `crate:${c}`),
    ...Object.keys(Potions.bag()).sort((a, b) => rank(a) - rank(b)).map(potionId).filter(isGoods), ...FISH.map((f) => `fish:${f.id}`), ...CHARMS.map((c) => c.id),
  ].filter(ownsGoods);
}

export const goodsName = (id: string): string => pileOf(id)?.name ?? getCharm(id)?.name ?? '?';
export const goodsColor = (id: string): number => pileOf(id)?.color ?? 0xffffff;
/** What sort of thing it is, in capitals, and what it is for. Both empty for a charm. */
export const goodsLabel = (id: string): string => pileOf(id)?.label ?? '';
export const goodsText = (id: string): string => pileOf(id)?.text ?? '';
/** How many you hold. */
export const goodsCount = (id: string): number => pileOf(id)?.count() ?? (ownsCharm(id) ? 1 : 0);
export const ownsGoods = (id: string): boolean => goodsCount(id) > 0;
/** Why you could not be given one of these, or null. */
export const noRoomFor = (id: string): 'OWNED' | 'NEEDS A CAMPAIGN' | null => (hasOnlyOne(id) ? (ownsGoods(id) ? 'OWNED' : null) : fishOf(id) && !IslesSave.hasActive() ? 'NEEDS A CAMPAIGN' : null);
export function goodsState(id: string): CharmState { return (hasOnlyOne(id) ? charmState(id) : null) ?? { xp: 0, asc: 0 }; }
export function takeGoods(id: string): boolean { const p = pileOf(id); return p ? p.take() : !!takeCharm(id); }
export function receiveGoods(id: string, s: CharmState): void { const p = pileOf(id); if (p) p.give(); else receiveCharm(id, s); }

export function drawGoods(g: Phaser.GameObjects.Graphics, id: string, x: number, y: number, r: number, greater = false): void {
  const p = pileOf(id), c = p ? null : getCharm(id);
  if (p) p.draw(g, x, y, r);
  else if (c) drawRune(g, c, x, y, r, { greater });
}

/** A splinter of raw element: a long cut shard with a bright heart and two chips beside it. */
export function drawElementShard(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, c: number, a = 1): void {
  const dark = mix(c, 0x0a0616, 0.55), lit = mix(c, 0xffffff, 0.45), w = r * 0.46;
  g.fillStyle(c, 0.16 * a); g.fillCircle(x, y, r * 1.15);
  for (const s of [-1, 1]) { const cx = x + s * r * 0.68, cy = y + r * 0.34; g.fillStyle(dark, a); g.fillTriangle(cx - r * 0.16, cy, cx + r * 0.16, cy, cx + s * r * 0.08, cy + r * 0.42); g.fillStyle(s < 0 ? lit : c, a); g.fillTriangle(cx - r * 0.16, cy, cx + r * 0.16, cy, cx + s * r * 0.06, cy - r * 0.34); }
  g.fillStyle(lit, a); g.fillTriangle(x - w, y - r * 0.2, x, y - r, x, y + r * 0.04);
  g.fillStyle(c, a); g.fillTriangle(x + w, y - r * 0.2, x, y - r, x, y + r * 0.04);
  g.fillStyle(mix(c, 0x0a0616, 0.2), a); g.fillTriangle(x - w, y - r * 0.2, x, y + r * 0.04, x, y + r);
  g.fillStyle(dark, a); g.fillTriangle(x + w, y - r * 0.2, x, y + r * 0.04, x, y + r);
  g.lineStyle(Math.max(1, r * 0.07), 0xffffff, 0.7 * a); g.lineBetween(x - w, y - r * 0.2, x, y + r * 0.04); g.lineBetween(x, y + r * 0.04, x + w, y - r * 0.2); g.lineBetween(x, y - r, x, y + r * 0.04);
  g.fillStyle(0xffffff, 0.9 * a); g.fillCircle(x - w * 0.32, y - r * 0.42, Math.max(1, r * 0.09));
}

/** One plump seed with a sprout at its tip, and whatever makes this kind its own. */
export function drawSeed(g: Phaser.GameObjects.Graphics, s: SeedDef, x: number, y: number, r: number): void {
  const c = s.color, dark = mix(c, 0x140a10, 0.55), lit = mix(c, 0xffffff, 0.5), leaf = s.id === 'dark' ? 0x4a3a5c : 0x5fbf62;
  if (s.id === 'golden' || s.season) { g.fillStyle(c, 0.18); g.fillCircle(x, y, r * 1.2); }
  g.lineStyle(Math.max(1, r * 0.12), mix(leaf, 0, 0.3), 1); g.lineBetween(x, y - r * 0.5, x + r * 0.08, y - r * 0.86);
  g.fillStyle(leaf, 1); g.fillEllipse(x + r * 0.34, y - r * 0.86, r * 0.52, r * 0.26); g.fillStyle(mix(leaf, 0xffffff, 0.2), 1); g.fillEllipse(x - r * 0.18, y - r * 0.92, r * 0.46, r * 0.24);
  g.fillStyle(dark, 1); g.fillEllipse(x, y + r * 0.2, r * 1.2, r * 1.5); g.fillTriangle(x - r * 0.42, y - r * 0.24, x + r * 0.42, y - r * 0.24, x, y - r * 0.72);
  g.fillStyle(c, 1); g.fillEllipse(x, y + r * 0.2, r * 1.02, r * 1.32); g.fillTriangle(x - r * 0.33, y - r * 0.24, x + r * 0.33, y - r * 0.24, x, y - r * 0.6);
  g.lineStyle(Math.max(1, r * 0.06), dark, 0.6); g.lineBetween(x + r * 0.1, y - r * 0.4, x + r * 0.2, y + r * 0.72);
  g.fillStyle(lit, 0.85); g.fillEllipse(x - r * 0.24, y - r * 0.02, r * 0.2, r * 0.5);
  if (s.id === 'dark') { g.fillStyle(0xff9a2a, 1); for (const k of [-1, 1]) g.fillTriangle(x + k * r * 0.34, y + r * 0.02, x + k * r * 0.08, y + r * 0.16, x + k * r * 0.32, y + r * 0.26); g.fillTriangle(x - r * 0.3, y + r * 0.42, x + r * 0.3, y + r * 0.42, x, y + r * 0.62); }
  if (s.id === 'jolly') { g.fillStyle(0xe23a44, 1); g.fillRect(x - r * 0.5, y + r * 0.14, r, r * 0.2); g.fillStyle(0xffffff, 1); g.fillCircle(x, y + r * 0.24, r * 0.17); }
  if (s.id === 'golden') for (const [dx, dy, k] of [[0.62, -0.3, 0.3], [-0.68, 0.5, 0.22]] as const) { const sx = x + dx * r, sy = y + dy * r, q = k * r; g.fillStyle(0xffffff, 1); g.fillTriangle(sx - q * 0.3, sy, sx + q * 0.3, sy, sx, sy - q); g.fillTriangle(sx - q * 0.3, sy, sx + q * 0.3, sy, sx, sy + q); g.fillTriangle(sx, sy - q * 0.3, sx, sy + q * 0.3, sx - q, sy); g.fillTriangle(sx, sy - q * 0.3, sx, sy + q * 0.3, sx + q, sy); }
}
