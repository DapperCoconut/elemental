import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { LaserKit } from './kits/LaserKit';
import { ownerOf } from './kits/KitModule';

const lzr = (ctx: CastContext): LaserKit => ctx.kit<LaserKit>('laser');

/**
 * Laser — a high-skill sniper pulsing with laser energy. Hitscan beams that bounce off the arena
 * walls and hit harder with every reflection (yours included — a bounced laser can hit you), a
 * prism that redirects them, a tripwire across the arena, a photon blink and a charged splice.
 * Everything lives in `LaserKit`.
 */

const refraction: Ability = {
  id: 'laser-refraction',
  name: 'Refraction',
  description: 'Fire a high-power hitscan laser that pierces enemies and bounces off walls up to 3 times. You see its path before you shoot. Every reflection makes it hit much harder — and a reflected laser can hit you.',
  displayKey: 'Click',
  cooldown: 1000,
  cast(ctx: CastContext) { lzr(ctx).doRefraction(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const prism: Ability = {
  id: 'laser-prism',
  name: 'Prism',
  description: 'Set down a mechanical prism where you stand, facing your cursor. A laser that hits it is redirected the way it faces, and counts as a reflection. Up to 2 at once.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { lzr(ctx).doPrism(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const tripwire: Ability = {
  id: 'laser-tripwire',
  name: 'Tripwire',
  description: 'Fire an emitter onto the wall you aim at. It projects a beam straight across to the opposite wall: enemies that cross it are hurt and marked, and marked enemies take extra damage from reflected lasers. Your lasers that pass through it gain a reflection.',
  displayKey: 'R',
  cooldown: 9000,
  cast(ctx: CastContext) { lzr(ctx).doTripwire(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const photon: Ability = {
  id: 'laser-photon',
  name: 'Photon Step',
  description: 'Become light for an instant and blink toward the cursor. The blink bounces off a wall it meets, so you can step around a corner.',
  displayKey: 'F',
  cooldown: 5000,
  cast(ctx: CastContext) { lzr(ctx).doPhoton(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const splice: Ability = {
  id: 'laser-splice',
  name: 'Molecular Splice',
  description: 'Charge for 1 second, then fire the most devastating laser there is, the way you aimed when you pressed it. It deals nothing until it has bounced off a wall once — then a massive amount, more with every reflection. It can hit you. No aiming line.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { lzr(ctx).doSplice(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const laserElement: Element = {
  id: 'laser',
  name: 'Laser',
  color: 0xff2a4a,
  emoji: '🔴',
  abilities: [refraction, prism, tripwire, photon, splice],
};
