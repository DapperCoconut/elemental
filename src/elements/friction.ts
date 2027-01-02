import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { FrictionKit } from './kits/FrictionKit';
import { ownerOf } from './kits/KitModule';

const frc = (ctx: CastContext): FrictionKit => ctx.kit<FrictionKit>('friction');

/**
 * Friction — a street thug on flint ice skates. Scratch trails that blow when they close,
 * spark dashes, wall grinds, a figure 8 and a fault full of magma. Everything lives in `FrictionKit`.
 */

const slide: Ability = {
  id: 'fric-slide',
  name: 'Spark Slide',
  description: 'Dash forward, leaving behind fizzing sparks that deal very light damage. Dash through an enemy and you dash again, toward your aim, once the first dash ends.',
  displayKey: 'Click',
  cooldown: 1100,
  cast(ctx: CastContext) { frc(ctx).doSlide(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const grind: Ability = {
  id: 'fric-grind',
  name: 'Wall Grind',
  description: 'Only near a wall. Dash to the wall and grind along it to the corner on your aim\'s side, spraying sparks that hurt anyone close — and a big burst of sparks when you hit the corner. The Final Fault can be ground like a wall.',
  displayKey: 'E',
  cooldown: 6000,
  cast(ctx: CastContext) { frc(ctx).doGrind(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const eight: Ability = {
  id: 'fric-eight',
  name: 'Figure 8',
  description: 'Turn into an untouchable blur and carve a fat figure 8 toward your aim, cutting anyone in it. Both its loops explode as you end right where you started. Holds 2 charges.',
  displayKey: 'R',
  cooldown: 350,
  cast(ctx: CastContext) { frc(ctx).doEight(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const dance: Ability = {
  id: 'fric-dance',
  name: 'Spark Dance',
  description: 'Jump into the air spinning, throwing a barrage of sparks. Projectiles pass under you while you jump. If any spark hits an enemy, every other cooldown drops by 1.5s. Holds 2 charges — use both quickly and the second is a forward flip that sprays a cone of sparks when you land.',
  displayKey: 'F',
  cooldown: 300,
  cast(ctx: CastContext) { frc(ctx).doDance(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const fault: Ability = {
  id: 'fric-fault',
  name: 'Final Fault',
  description: 'A giant fault line tears down the middle of the arena for 10 seconds. Skate away from it and back to close a loop on it: those are packed with magma, hit far harder, erupt, and throw clusters of magma that explode again. You can grind it like a wall.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { frc(ctx).doFault(ownerOf(ctx)); },
};

export const frictionElement: Element = {
  id: 'friction',
  name: 'Friction',
  color: 0x4b4d55,
  emoji: '⛸️',
  abilities: [slide, grind, eight, dance, fault],
};
