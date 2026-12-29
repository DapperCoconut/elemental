import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { PlasmaKit } from './kits/PlasmaKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): PlasmaKit => ctx.kit<PlasmaKit>('plasma');

/**
 * Plasma — a triangle of lightning you pull around and never quite control. Rebuilt 2026-12-29;
 * everything lives in `PlasmaKit`. Its passive, Innate Instability, is on Space.
 */

const phaser: Ability = {
  id: 'plasma-phaser',
  name: 'Plasma Phaser',
  description: 'A plasma triangle is always on the field. Click to pulse at your cursor and pull the triangle toward it; hold to keep pulling. It hurts whoever it touches, harder the faster it is moving, and that includes you.',
  displayKey: 'Click',
  cooldown: 160,
  cast(ctx) { kit(ctx).doPulse(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const current: Ability = {
  id: 'plasma-current',
  name: 'Plasma Current',
  description: 'Launch two pylons with lightning strung between them; hold E to widen the gap, press E again to stop it where it is. The lightning burns anyone in it very fast. A phaser that crosses it is pulled harder by your pulses and strikes whoever is nearby with lightning.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx) { kit(ctx).doCurrent(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const unstableCharge: Ability = {
  id: 'plasma-unstable-charge',
  name: 'Unstable Charge',
  description: 'Your phaser charges for 2 seconds, then dashes straight at you for 35 damage to anyone in the way. It picks its line just before it goes, so keep walking sideways and it will miss you.',
  displayKey: 'R',
  cooldown: 9000,
  cast(ctx) { kit(ctx).doCharge(ownerOf(ctx)); },
};

const chaosBlades: Ability = {
  id: 'plasma-chaos-blades',
  name: 'Chaos Blades',
  description: 'Throw 3 plasma daggers. At a wall they turn for 2 seconds, then fly off a new way, and they shatter after the third turn. Whoever they cut, you included, is put in Chaos: 2 seconds later a new blade flies out of the top of them.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx) { kit(ctx).doBlades(ownerOf(ctx)); },
};

const pureChaos: Ability = {
  id: 'plasma-pure-chaos',
  name: 'Pure CHAOS!',
  description: 'For 20 seconds your phaser spits 5 volleys of homing orbs. With an enemy close to the phaser they hunt that enemy for 8 each; otherwise they come for you for 5 each. A phaser fed by a Plasma Current fires stronger orbs.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx) { kit(ctx).doPureChaos(ownerOf(ctx)); },
};

export const plasmaElement: Element = {
  id: 'plasma',
  name: 'Plasma',
  color: 0xaa22ff,
  emoji: '🔮',
  abilities: [phaser, current, unstableCharge, chaosBlades, pureChaos],
};
