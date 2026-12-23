import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { WoodKit } from './kits/WoodKit';
import { ownerOf } from './kits/KitModule';

const wood = (ctx: CastContext): WoodKit => ctx.kit<WoodKit>('gluttony');

/**
 * Wood — a birch ent, and since 2026-12-18 a pure support. The id is still `gluttony` (it has
 * been the chef and then Harvest's scarecrow before this), so saves, unlocks and campaign data
 * keep it.
 *
 * Passives: **Sap HP** (health that takes 25% less damage and can climb past max health; every
 * healing move has its own cap on how much it can give, and those caps stack; it only forms once
 * the target is at full health; the ent starts with 150) and **Cycle of Life** (where the ent
 * dies, a circle of healing roots grows that lasts the rest of the match — it carries over in tag
 * team).
 *
 * Nothing here hurts anybody except the Woodland Sprite's thorns. Every `cast` below is a one-line
 * delegate; the simulation lives in WoodKit.
 */

const mend: Ability = {
  id: 'wood-mend',
  name: 'Mend',
  description: 'Throw a green thorn that heals the first ally it hits and leaves them regenerating. Heals more on hurt allies and allies already regenerating. Up to 50 Sap HP.',
  displayKey: 'Click',
  cooldown: 550,
  cast(ctx: CastContext) { wood(ctx).doMend(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const oakbrew: Ability = {
  id: 'wood-oakbrew',
  name: 'Oakbrew',
  description: 'Hold E to cook the brew picked in the menu at the top (up to 3s), let go to serve it to everyone near you. Longer cooks are stronger. Getting hit spills it.',
  displayKey: 'E',
  cooldown: 12000,
  cast(ctx: CastContext) { wood(ctx).doOakbrew(ownerOf(ctx)); },
};

const escapeRoot: Ability = {
  id: 'wood-escape-root',
  name: 'Escape Root',
  description: 'Grow a long root that follows your cursor. The first ally it reaches swaps places with you, heals a little, and gets a big speed boost. Up to 25 Sap HP.',
  displayKey: 'R',
  cooldown: 10000,
  cast(ctx: CastContext) { wood(ctx).doEscapeRoot(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const regrowth: Ability = {
  id: 'wood-eternal-regrowth',
  name: 'Eternal Regrowth',
  description: 'Throw golden ambrosia dust. Allies it lands on get 50 Sap HP and lose every debuff; fallen allies in it come back to life. Only you can see the fallen.',
  displayKey: 'F',
  cooldown: 18000,
  cast(ctx: CastContext) { wood(ctx).doRegrowth(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const sprite: Ability = {
  id: 'wood-woodland-sprite',
  name: 'Woodland Sprite',
  description: 'Needs an ally. Turn into an invincible tree and send out a fairy that rides on the ally nearest your cursor for 10s, with new moves. If they die, they come back with 100 Sap HP. Q again to end it.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 35000,
  cast(ctx: CastContext) { wood(ctx).doSprite(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const gluttonyElement: Element = {
  id: 'gluttony',
  name: 'Wood',
  color: 0xd9d3c3,
  emoji: '🌳',
  abilities: [mend, oakbrew, escapeRoot, regrowth, sprite],
};
