import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { GravityKit } from './kits/GravityKit';

/**
 * Gravity (revamped 2026-12-18). Every cast hands off to `GravityKit` (a registered kit); the
 * passive Natural Field, the tension bar and Cataclysm's placement all live there.
 */
const kit = (ctx: CastContext): GravityKit => ctx.kit<GravityKit>('gravity');

const meteor: Ability = {
  id: 'grav-meteor',
  name: 'Meteor',
  description: 'Click: call a meteor down on the cursor. It falls for 2.2s, then hits hard in a small circle. 0.8s CD.',
  displayKey: 'Click',
  cooldown: 800,
  cast(ctx: CastContext) { kit(ctx).doMeteor(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const crumple: Ability = {
  id: 'grav-crumple',
  name: 'Crumple',
  description: 'A blast of gravity at the cursor. Enemies hit are flattened and slowed; your meteors still in the air there shatter into 5 fast shards. 6s CD.',
  displayKey: 'E',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doCrumple(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const slam: Ability = {
  id: 'grav-slam',
  name: 'Gravity Slam',
  description: 'The enemy is slammed the way you next move, into the wall. Everything orbiting in your field is fired the same way. 7s CD.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doSlam(ownerOf(ctx)); },
};

const handicap: Ability = {
  id: 'grav-handicap',
  name: 'Handicap',
  description: 'Hang a gravity weight on yourself (up to 3): slower moves and cooldowns, but tension builds. Dodging drops them all. 1.2s CD.',
  displayKey: 'F',
  cooldown: 1200,
  cast(ctx: CastContext) { kit(ctx).doHandicap(ownerOf(ctx)); },
};

const cataclysm: Ability = {
  id: 'grav-cataclysm',
  name: 'Cataclysm',
  description: 'At full tension: spend it placing meteors (Click to place, scroll to size them), then they all fall at once.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 1500,
  cast(ctx: CastContext) { kit(ctx).doCataclysm(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const gravityElement: Element = {
  id: 'gravity',
  name: 'Gravity',
  color: 0x8844cc,
  emoji: '🌌',
  abilities: [meteor, crumple, slam, handicap, cataclysm],
};
