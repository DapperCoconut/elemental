import type Phaser from 'phaser';
import { getCharm } from '../data/charms/CharmDefs';
import { charmState, CharmState, ownsCharm, receiveCharm, takeCharm } from '../data/charms/CharmSave';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { mix } from '../ui/Theme';
import { drawRune } from '../ui/charms/RuneArt';

/**
 * What can lie on a stall: a charm (its own id) or an elemental shard (`shard:<element>`). Everything that trades
 * goes through here, so the counter does not care which it is holding.
 */

/** What a dungeon's chest can hold, each worth its element at the shrine. */
export const SHARD_ELEMENTS: readonly string[] = ['lead', 'copper', 'steel', 'mercury', 'stone'];

export const shardId = (element: string): string => `shard:${element}`;
/** The element a shard holds, or null if this is not a shard. */
export function shardOf(id: string): string | null {
  const el = id.startsWith('shard:') ? id.slice(6) : '';
  return SHARD_ELEMENTS.includes(el) ? el : null;
}
export const isGoods = (id: string): boolean => !!shardOf(id) || !!getCharm(id);
/** Charms are one to a player; shards pile up. */
export const hasOnlyOne = (id: string): boolean => !shardOf(id);

export function goodsName(id: string): string {
  const el = shardOf(id);
  return el ? `${findElementDef(el)?.name ?? el} Shard` : getCharm(id)?.name ?? '?';
}
export function goodsColor(id: string): number { return findElementDef(shardOf(id) ?? '')?.color ?? 0xffffff; }
export function ownsGoods(id: string): boolean { const el = shardOf(id); return el ? PlayerData.getElementShards(el) > 0 : ownsCharm(id); }
export function goodsState(id: string): CharmState { return (shardOf(id) ? null : charmState(id)) ?? { xp: 0, asc: 0 }; }
export function takeGoods(id: string): boolean { const el = shardOf(id); return el ? PlayerData.takeElementShard(el) : !!takeCharm(id); }
export function receiveGoods(id: string, s: CharmState): void { const el = shardOf(id); if (el) PlayerData.addElementShard(el); else receiveCharm(id, s); }

export function drawGoods(g: Phaser.GameObjects.Graphics, id: string, x: number, y: number, r: number, greater = false): void {
  const el = shardOf(id), c = el ? undefined : getCharm(id);
  if (el) drawElementShard(g, x, y, r, goodsColor(id));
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
