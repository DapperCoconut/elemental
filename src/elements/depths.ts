import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { DepthsKit } from './kits/DepthsKit';

/**
 * Depths (reworked 2026-12-18). The arena is under water: the enemy has a tank of air to keep
 * topped up from bubbles, and everything this kit does makes that harder — algae that drains it,
 * teeth and whirlpools that pin them away from air, tentacles that wall them off, and a kraken
 * that punishes them for moving at all. Every cast hands off to `DepthsKit` (a registered kit);
 * the two passives (Lure and Drown) and every recast live there.
 */
const kit = (ctx: CastContext): DepthsKit => ctx.kit<DepthsKit>('depths');

const eutrophication: Ability = {
  id: 'dpt-eutrophication',
  name: 'Eutrophication',
  description: 'Spray a burst of 7 inaccurate algae shots. Each that lands sticks (up to 8): every clump makes their air drain faster. They shake off as the target moves around.',
  displayKey: 'Click',
  cooldown: 2400,
  cast(ctx: CastContext) { kit(ctx).doEutrophication(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const sawtooth: Ability = {
  id: 'dpt-sawtooth',
  name: 'Sawtooth Shredder',
  description: 'Launch a shark\'s tooth. It lodges in whoever it hits and grinds for 2.6s — damage every quarter second, and they are slowed 80% the whole time.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { kit(ctx).doSawtooth(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const angler: Ability = {
  id: 'dpt-angler',
  name: 'Angler',
  description: 'A whirlpool opens in front of you for 8s (slows and pulls in) and you fish in it — stand still 3s to land a catfish, jellyfish, lionfish, icefish or chum. Recast to use the catch (or to stop fishing).',
  displayKey: 'R',
  cooldown: 12000,
  cast(ctx: CastContext) { kit(ctx).doAngler(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const thrash: Ability = {
  id: 'dpt-thrash',
  name: 'Tentacle Thrash',
  description: 'A long wall of tentacles grows toward the cursor for 6.5s: contact damage, and nobody walks through it. Recast: every tentacle slams down toward the cursor.',
  displayKey: 'F',
  cooldown: 15000,
  cast(ctx: CastContext) { kit(ctx).doThrash(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const kraken: Ability = {
  id: 'dpt-kraken',
  name: 'Release the Kraken',
  description: 'For 8s a kraken looms over the arena, arms round the walls. Its eye turns green and red: anyone who moves while it is red is struck by an arm from the wall.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doKraken(ownerOf(ctx)); },
};

export const depthsElement: Element = {
  id: 'depths',
  name: 'Depths',
  color: 0x0e8f9c,
  emoji: '🐟',
  abilities: [eutrophication, sawtooth, angler, thrash, kraken],
};
