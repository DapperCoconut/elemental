import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { WaxKit } from './kits/WaxKit';

/**
 * Wax — the swarm (revamped 2026-12-18). There is no body: you are twenty-five bees, each with
 * its own health and its own hitbox, flying in a formation that Space changes. Everything that
 * touches the swarm is stung; everything that hits it hits one bee — or, if it is a blast, every
 * bee it catches. The whole kit lives in `kits/WaxKit.ts`; the casts here only route.
 */

export const WAX_ID = {
  swarm: 'wax-bee-swarm',
  pincher: 'wax-pincher',
  comb: 'wax-cluster-comb',
  flee: 'wax-flee',
  queen: 'wax-queen-bee',
} as const;

const kit = (ctx: CastContext): WaxKit => ctx.kit<WaxKit>('wax');

const swarm: Ability = {
  id: 'wax-bee-swarm',
  name: 'Swarm',
  description: 'Send 5 bees to the cursor. They hover there for 3s stinging anything nearby, then fly home. Not while every bee is busy',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { kit(ctx).doSwarm(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const pincher: Ability = {
  id: 'wax-pincher',
  name: 'Pincher',
  description: 'The swarm opens into a claw and snaps shut toward the cursor. Every bee that reaches an enemy smashes them',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doPincher(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const clusterComb: Ability = {
  id: 'wax-cluster-comb',
  name: 'Cluster Comb',
  description: 'A honeycomb at the cursor. Up to 6 bees heal inside it (+5 bonus health, then a damage and speed rush) and brew honey. R again or break it: a hex blast that splits into more comb the more honey it holds',
  displayKey: 'R',
  cooldown: 15000,
  cast(ctx: CastContext) { kit(ctx).doComb(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const flee: Ability = {
  id: 'wax-flee',
  name: 'Flee',
  description: 'The swarm disbands: every bee flies to its own spot on the arena wall, then they come back one at a time, stinging whatever they fly through',
  displayKey: 'F',
  cooldown: 13000,
  cast(ctx: CastContext) { kit(ctx).doFlee(ownerOf(ctx)); },
};

const queenBee: Ability = {
  id: 'wax-queen-bee',
  name: 'Queen Bee',
  description: 'Every bee forms one giant queen: a single hitbox taking 25% less damage. Your attacks send red guard bees instead — no health, no hitboxes, more damage',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { kit(ctx).doQueen(ownerOf(ctx)); },
};

export const waxElement: Element = {
  id: 'wax',
  name: 'Wax',
  color: 0xf2c85b,
  emoji: '🐝',
  abilities: [swarm, pincher, clusterComb, flee, queenBee],
};
