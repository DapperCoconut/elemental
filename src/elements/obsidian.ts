import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { ObsidianKit } from './kits/ObsidianKit';
import { ownerOf } from './kits/KitModule';

const obs = (ctx: CastContext): ObsidianKit => ctx.kit<ObsidianKit>('obsidian');

/**
 * Obsidian — an archer of black volcanic glass with a carved bow. Passive, Eagle Eyed: an eagle of
 * obsidian, its feathers glass shards, circles the edge of the arena. Everything lives in `ObsidianKit`.
 */

const arrow: Ability = {
  id: 'obsidian-arrow',
  name: 'Obsidian Arrow',
  description: 'Loose an arrow with an obsidian head. Hold the click to pull back the bow for more damage and speed. Shoot your eagle and it catches the arrowhead in its beak (up to 3 shards); when an enemy comes near, it throws 3 shards at them for every shard it holds.',
  displayKey: 'Click',
  cooldown: 450,
  cast(ctx: CastContext) { obs(ctx).doArrow(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const perch: Ability = {
  id: 'obsidian-perch',
  name: 'Perch',
  description: 'Your eagle stops where it is and shines a very thin cone of light toward the centre of the arena for 3 seconds. An enemy who walks into the light is marked with an eye: your eagle swoops in to attack them, and your shots near them bend onto them.',
  displayKey: 'E',
  cooldown: 10000,
  cast(ctx: CastContext) { obs(ctx).doPerch(ownerOf(ctx)); },
};

const molt: Ability = {
  id: 'obsidian-molt',
  name: 'Molt',
  description: 'Your eagle stops in place and molts its outer shards, sending out a spinning maelstrom of blades. Every shard it holds adds another maelstrom.',
  displayKey: 'R',
  cooldown: 12000,
  cast(ctx: CastContext) { obs(ctx).doMolt(ownerOf(ctx)); },
};

const become: Ability = {
  id: 'obsidian-become',
  name: 'Become',
  description: 'Teleport to your eagle and gain a short speed boost. The eagle takes your place, slicing nearby enemies with its shards before flying back. It slices harder for every shard it holds.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) { obs(ctx).doBecome(ownerOf(ctx)); },
};

const watch: Ability = {
  id: 'obsidian-watch',
  name: 'They Watch On',
  description: 'Your eagle splits into 4 eagles that patrol the arena for 12 seconds. Each perches, molts and attacks on its own, they catch each other\'s thrown shards, and they are easier to feed. Become takes you to the eagle farthest from the enemy and sends every eagle to slash where you stood.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 36000,
  cast(ctx: CastContext) { obs(ctx).doWatch(ownerOf(ctx)); },
};

export const obsidianElement: Element = {
  id: 'obsidian',
  name: 'Obsidian',
  color: 0x5a4a78,
  emoji: '🦅',
  abilities: [arrow, perch, molt, become, watch],
};
