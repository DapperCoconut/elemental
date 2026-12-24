import type Phaser from 'phaser';
import { getCharm } from '../data/charms/CharmDefs';
import { charmState, CharmState, ownsCharm, receiveCharm, takeCharm } from '../data/charms/CharmSave';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { mix } from '../ui/Theme';
import { getSeed, giveSeed, SeedDef, seedCount, SeedId, SEEDS, takeSeed } from './HubGarden';
import { drawRune } from '../ui/charms/RuneArt';

/**
 * What can lie on a stall: a charm (its own id), an elemental shard (`shard:<element>`) or a seed (`seed:<id>`). Everything that trades
 * goes through here, so the counter does not care which it is holding.
 */

/** What a dungeon's chest can hold, each worth its element at the shrine. */
export const MINE_SHARDS: readonly string[] = ['lead', 'copper', 'steel', 'mercury', 'stone'];
/** Every shard there is: the mine's five, in the order of the shrine's stones, then Wax from pollinated plants. */
export const SHARD_ELEMENTS: readonly string[] = [...MINE_SHARDS, 'wax'];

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
export type GoodsKind = 'charm' | 'shard' | 'seed';
export const goodsKind = (id: string): GoodsKind => (shardOf(id) ? 'shard' : seedOf(id) ? 'seed' : 'charm');
export const isGoods = (id: string): boolean => goodsKind(id) !== 'charm' || !!getCharm(id);
/** Charms are one to a player; shards and seeds pile up. */
export const hasOnlyOne = (id: string): boolean => goodsKind(id) === 'charm';

export function goodsName(id: string): string {
  const el = shardOf(id);
  return el ? `${findElementDef(el)?.name ?? el} Shard` : seedOf(id)?.name ?? getCharm(id)?.name ?? '?';
}
export function goodsColor(id: string): number { return seedOf(id)?.color ?? findElementDef(shardOf(id) ?? '')?.color ?? 0xffffff; }
/** How many you hold. */
export function goodsCount(id: string): number { const el = shardOf(id), s = seedOf(id); return el ? PlayerData.getElementShards(el) : s ? seedCount(s.id) : ownsCharm(id) ? 1 : 0; }
export const ownsGoods = (id: string): boolean => goodsCount(id) > 0;
export function goodsState(id: string): CharmState { return (hasOnlyOne(id) ? charmState(id) : null) ?? { xp: 0, asc: 0 }; }
export function takeGoods(id: string): boolean { const el = shardOf(id), s = seedOf(id); return el ? PlayerData.takeElementShard(el) : s ? takeSeed(s.id) : !!takeCharm(id); }
export function receiveGoods(id: string, s: CharmState): void { const el = shardOf(id), seed = seedOf(id); if (el) PlayerData.addElementShard(el); else if (seed) giveSeed(seed.id); else receiveCharm(id, s); }

export function drawGoods(g: Phaser.GameObjects.Graphics, id: string, x: number, y: number, r: number, greater = false): void {
  const el = shardOf(id), s = seedOf(id), c = getCharm(id);
  if (s) drawSeed(g, s, x, y, r);
  else if (el) drawElementShard(g, x, y, r, goodsColor(id));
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
