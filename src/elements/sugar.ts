import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SugarKit } from './kits/SugarKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): SugarKit => ctx.kit<SugarKit>('sugar');

/**
 * Sugar — a combo street brawler with wrapped fists, a red headband and four stalks of sugar cane
 * on his back. Undying: the first death is refused, and he is reborn on a rainbow RUSH bar that
 * is health and ability fuel at once (no cooldowns). Grit: abilities that sit ready charge with
 * electricity and come back faster next time. Everything lives in `SugarKit`.
 */

const brawl: Ability = {
  id: 'sugar-brawl',
  name: 'Brawl',
  description: 'A quick three-punch combo up close. Every punch that lands in a row hits harder than the last. The third is an uppercut that knocks the enemy into the air, where they can barely move until they land.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const whirlwind: Ability = {
  id: 'sugar-whirlwind',
  name: 'Whirlwind Kick',
  description: 'Spin, kicking everything near you over and over and knocking back any projectile that hits you. Hits flying enemies, and hurts them more. The first hit takes 2 seconds off all your other cooldowns.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx)); },
};

const siphon: Ability = {
  id: 'sugar-siphon',
  name: 'Sugar Siphon',
  description: 'Hold to charge a sugar vortex, release to throw it: the longer the hold, the farther it goes and the bigger the blast where it lands. An enemy it hits is slowed and leaves a sugar lump behind. Pick up the lump to take Whirlwind Kick off cooldown.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const dunk: Ability = {
  id: 'sugar-dunk',
  name: 'Dunking Slam',
  description: 'Hold your hands out for 2 seconds, then dash forward, grabbing the first enemy in your path and dunking them into the floor. Landing it makes your next click an uppercut.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const unceasing: Ability = {
  id: 'sugar-unceasing',
  name: 'Unceasing',
  description: 'A red X flashes across you and every other ability comes off cooldown. Land a hit with all four and they all reset again, as many times as you can keep it up. Your sugar stalks fire blasts of sugar all over the arena; standing in one makes you faster and your cooldowns quicker.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const sugarElement: Element = {
  id: 'sugar',
  name: 'Sugar',
  color: 0xff4f7a,
  emoji: '🍬',
  abilities: [brawl, whirlwind, siphon, dunk, unceasing],
};
