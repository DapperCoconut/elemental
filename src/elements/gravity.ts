import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { GravityKit } from './kits/GravityKit';

/**
 * Gravity (reworked 2026-12-23). Every cast hands off to `GravityKit` (a registered kit); the
 * passive (Bound: four tentacles instead of legs) and everything the upgrades add live there.
 */
const kit = (ctx: CastContext): GravityKit => ctx.kit<GravityKit>('gravity');

const pierce: Ability = {
  id: 'grav-pierce',
  name: 'Gravity Pierce',
  description: 'Thrust a tentacle at the cursor: damage and a slow to everyone on the way. It plants where it lands and pulls you after it. This is how you move. Hold to keep going.',
  displayKey: 'Click',
  cooldown: 420,
  cast(ctx: CastContext) { kit(ctx).doPierce(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const meteor: Ability = {
  id: 'grav-meteor',
  name: 'Meteor Fall',
  description: 'Call a meteor down on the cursor. It falls for 2.2s, then hits hard in a small circle. 0.8s CD.',
  displayKey: 'E',
  cooldown: 800,
  cast(ctx: CastContext) { kit(ctx).doMeteor(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const reap: Ability = {
  id: 'grav-reap',
  name: 'Gravity Reap',
  description: 'Swing a great purple scythe forward. Your meteors in the air shatter over a wide area, and enemies hit weigh nothing for 5s: any hit sends them flying into the wall. 6s CD.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doReap(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const slam: Ability = {
  id: 'grav-slam',
  name: 'Gravity Slam',
  description: 'The enemy is slammed the way you next press a movement key, into the wall. 7s CD.',
  displayKey: 'F',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doSlam(ownerOf(ctx)); },
};

const unbound: Ability = {
  id: 'grav-unbound',
  name: 'Unbounded',
  description: 'Your tentacles fold round you into a jet for 8s. Steer with the cursor, W to boost, S to brake. It shoots what is near, calls airstrikes, rams anyone in the air and brings them down with rockets.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 35000,
  cast(ctx: CastContext) { kit(ctx).doUnbound(ownerOf(ctx)); },
};

export const gravityElement: Element = {
  id: 'gravity',
  name: 'Gravity',
  color: 0x8844cc,
  emoji: '🌌',
  abilities: [pierce, meteor, reap, slam, unbound],
};
