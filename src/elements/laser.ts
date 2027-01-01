import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { LaserKit } from './kits/LaserKit';
import { ownerOf } from './kits/KitModule';

const lzr = (ctx: CastContext): LaserKit => ctx.kit<LaserKit>('laser');

/**
 * Laser — a high-skill sniper pulsing with laser energy. Hitscan beams that bounce off the arena
 * walls and hit harder with every reflection (yours included — a bounced laser can hit you), a
 * laser field that traps beams and chops bullets, a tripwire across the arena, a photon blink and a
 * sweeping railgun beam.
 * Everything lives in `LaserKit`.
 */

const refraction: Ability = {
  id: 'laser-refraction',
  name: 'Refraction',
  description: 'Fire a high-power hitscan laser that pierces enemies and bounces off walls up to 3 times. You see its path before you shoot. Every reflection makes it hit much harder, and it hits a foe again each time it bounces back through them — but a reflected laser can hit you.',
  displayKey: 'Click',
  cooldown: 1000,
  cast(ctx: CastContext) { lzr(ctx).doRefraction(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const field: Ability = {
  id: 'laser-field',
  name: 'Laser Field',
  description: 'Create a circle made of lasers at your cursor. Foes inside it take slight damage over time, and any bullet that passes through is chopped into 6 pieces that share its damage. A laser that goes into the field bounces around inside it up to 5 times, hitting foes on every pass (extra passes do a quarter of the damage).',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { lzr(ctx).doField(ownerOf(ctx), ctx.targetX, ctx.targetY); },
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
  description: 'Become light for an instant and blink a long way toward the cursor. The blink bounces off any wall it meets, so you can step around a corner.',
  displayKey: 'F',
  cooldown: 5000,
  cast(ctx: CastContext) { lzr(ctx).doPhoton(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const splice: Ability = {
  id: 'laser-splice',
  name: 'Molecular Splicer',
  description: 'A huge railgun appears on your shoulder and fires a giant red laser that slowly sweeps around the arena, shredding every foe it crosses. Right-click to reverse the sweep. You can keep moving and using abilities while it fires.',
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
  abilities: [refraction, field, tripwire, photon, splice],
};
