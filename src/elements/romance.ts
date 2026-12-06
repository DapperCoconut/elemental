import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { RomanceKit } from './kits/RomanceKit';
import { ownerOf } from './kits/KitModule';

const rmc = (ctx: CastContext): RomanceKit => ctx.kit<RomanceKit>('romance');

/**
 * Passion (id `romance` — `passion` is Devotion's id) — a well-dressed pink gentleman with a rose
 * in his fedora and a pink pistol with a heart-shaped barrel. Everything lives in `RomanceKit`;
 * the Vulnerable passive (blush tiers on enemies as their health falls) is the kit's too.
 */

const bite: Ability = {
  id: 'romance-bite',
  name: 'Love Bite',
  description: 'Shoot a small heart forward. It deals more damage the closer to the heart it hits — a dead-centre hit is worth three grazes.',
  displayKey: 'Click',
  cooldown: 380,
  cast(ctx: CastContext) { rmc(ctx).doBite(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const smooch: Ability = {
  id: 'romance-smooch',
  name: 'Smooch',
  description: 'Dash forward. Catch an enemy in front of you and plant a kiss on them, throwing off hearts, then fling them away. Hits harder the more vulnerable they are.',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { rmc(ctx).doSmooch(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const chocolates: Ability = {
  id: 'romance-chocolates',
  name: 'Box of Chocolates',
  description: 'Lob a barrage of chocolates in an arc in front of you. Each bursts into a gooey mess: good damage, and a sticky damage over time that is stronger the more vulnerable they are.',
  displayKey: 'R',
  cooldown: 8000,
  cast(ctx: CastContext) { rmc(ctx).doChocolates(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const makeout: Ability = {
  id: 'romance-makeout',
  name: 'Make-out',
  description: 'Only against an enemy under 50% health. Dash in and grab them, then hide both your faces behind your fedora as the hearts pour out. Huge damage, far more the more vulnerable they are; under 15% health they swoon and drop on the spot.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) { rmc(ctx).doMakeout(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shot: Ability = {
  id: 'romance-shot',
  name: 'Shoot Your Shot!',
  description: 'Sweep the enemy away into a dating sim. Answer five of their questions — and they are not easy. Every right answer makes the final blow hit harder; get most of them wrong and it barely stings.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { rmc(ctx).doShot(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const romanceElement: Element = {
  id: 'romance',
  name: 'Passion',
  color: 0xff5fa2,
  emoji: '🌹',
  abilities: [bite, smooch, chocolates, makeout, shot],
};
