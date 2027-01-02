import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { FlintKit } from './kits/FlintKit';
import { ownerOf } from './kits/KitModule';

const flt = (ctx: CastContext): FlintKit => ctx.kit<FlintKit>('flint');

/**
 * Flint — a flaming-hot fire-starter in an imposing flint mask. Burns that stack and stretch, a
 * spark-raking dash, flint struck on steel, and a blade that detonates every burn at once. Everything
 * lives in `FlintKit`.
 */

const starter: Ability = {
  id: 'flint-starter',
  name: 'Flame Starter',
  description: 'Launch a sharp, flaming flint shard. It sets the enemy burning for 3 damage a second for 5 seconds; hitting someone already burning adds 1 second to the burn.',
  displayKey: 'Click',
  cooldown: 450,
  cast(ctx: CastContext) { flt(ctx).doStarter(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const hands: Ability = {
  id: 'flint-hands',
  name: 'Flaming Hands',
  description: 'For 6 seconds your hands become a blazing blur: holding Click throws a very rapid barrage of much weaker flint shards that still light or extend burns.',
  displayKey: 'E',
  cooldown: 14000,
  cast(ctx: CastContext) { flt(ctx).doHands(ownerOf(ctx)); },
};

const striker: Ability = {
  id: 'flint-striker',
  name: 'Firestriker',
  description: 'Dash with your blade raking sparks off the floor, hurting and lighting everyone you run through. Run through someone already burning and you strike off them: gain a Refining Fire stack with no risk of catching fire, and the dash is ready again, once. Refined, it hits harder and leaves a flame trail.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { flt(ctx).doStriker(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const refine: Ability = {
  id: 'flint-refine',
  name: 'Refining Fire',
  description: 'Strike flint on steel. Your next shard or Firestriker lights a hotter burn — stacks up to 3 times. A refined Firestriker also deals more damage and leaves a flame trail. 15% of strikes set you on fire (5 a second for 3s); while you burn, enemies that hurt you get +2s on their own burn.',
  displayKey: 'F',
  cooldown: 1800,
  cast(ctx: CastContext) { flt(ctx).doRefine(ownerOf(ctx)); },
};

const shock: Ability = {
  id: 'flint-shock',
  name: 'Thermal Shock',
  description: 'Slash all around you with a flaming blade. Enemies hit are stunned for 1.5 seconds as molten lines break out over them — then they erupt, taking all of their remaining burn damage at once.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { flt(ctx).doShock(ownerOf(ctx)); },
};

export const flintElement: Element = {
  id: 'flint',
  name: 'Flint',
  color: 0xff6a14,
  emoji: '🔥',
  abilities: [starter, hands, striker, refine, shock],
};
