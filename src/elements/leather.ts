import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { LeatherKit } from './kits/LeatherKit';
import { ownerOf } from './kits/KitModule';

const lth = (ctx: CastContext): LeatherKit => ctx.kit<LeatherKit>('leather');

/**
 * Leather — a cowboy in a leather hat, boots and jacket, with a revolver always at his side.
 * Everything lives in `LeatherKit`.
 */

const whip: Ability = {
  id: 'leather-whip',
  name: 'Leather Whip',
  description: 'Lash the whip across your aim; hold the button and drag the cursor to keep lashing. Hits deal good damage and stun for 0.1s. Hits with the very edge crack: bonus damage and a 0.5s stun, at most every 2.5s.',
  displayKey: 'Click',
  cooldown: 450,
  cast(ctx: CastContext) { lth(ctx).doWhip(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const barrel: Ability = {
  id: 'leather-barrel',
  name: 'Barrel Whip',
  description: 'Launch your sidearm out on a strand of leather. It spins on the strap, spraying 6 bullets at the enemy, then comes back. While an enemy is branded, press E in the red-hot band of the reload dial to reset the cooldown — as many times in a row as you can.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { lth(ctx).doBarrel(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const lasso: Ability = {
  id: 'leather-lasso',
  name: 'Lasso',
  description: 'Throw a lasso that grabs an enemy. Lassoed enemies are slowed and take more damage, both weaker the more they move, until the rope snaps. Recast to pull them right in front of you.',
  displayKey: 'R',
  cooldown: 11000,
  cast(ctx: CastContext) { lth(ctx).doLasso(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const brand: Ability = {
  id: 'leather-brand',
  name: 'Brand',
  description: 'Poke a red-hot brand forward. Enemies hit are branded for 12s: they take more damage from everything, catch fire if they take lots of damage quickly, burn under your lasso, and let the Barrel Whip quick-reload.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { lth(ctx).doBrand(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const steed: Ability = {
  id: 'leather-steed',
  name: 'Trusty Steed',
  description: 'Hop onto a horse made of leather that skates after your cursor, trampling whoever it runs over and throwing strands that tie enemies behind it for 2s. You carry a hunting rifle: Click fires 3 hitscan rounds, far stronger against the branded.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { lth(ctx).doSteed(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const leatherElement: Element = {
  id: 'leather',
  name: 'Leather',
  color: 0x8b5a2b,
  emoji: '🤠',
  abilities: [whip, barrel, lasso, brand, steed],
};
