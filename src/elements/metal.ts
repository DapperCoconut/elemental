import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MetalKit } from './kits/MetalKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): MetalKit => ctx.kit<MetalKit>('metal');

/**
 * Metal — a knight who fights with the blood he spills. Rebuilt 2026-12-27; everything lives in
 * `MetalKit`.
 */

const slash: Ability = {
  id: 'metal-slash',
  name: 'Slash',
  description: 'Swing your sword at everything around you for 25 damage. Every slash drips a small blood puddle, and puddles stay on the floor.',
  displayKey: 'Click',
  cooldown: 600,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const siphon: Ability = {
  id: 'metal-siphon',
  name: 'Blood Siphon',
  description: 'Hold out an orb of blood for 3 seconds. It pulls in your blood puddles from a cone in front of you, and each one heals you.',
  displayKey: 'E',
  cooldown: 10000,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const chakram: Ability = {
  id: 'metal-chakram',
  name: 'Chakram',
  description: 'Throw a chakram. It cuts whoever it hits, leaves a medium blood puddle under them, bounces to other enemies nearby and flies back to you.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const scrapShield: Ability = {
  id: 'metal-scrap-shield',
  name: 'Scrap Shield',
  description: 'Surround yourself with metal scraps that block all damage for 3 seconds.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const bloodsteel: Ability = {
  id: 'metal-bloodsteel',
  name: 'Bloodsteel',
  description: 'Suck in all the blood in the arena and wear it as scarlet armor: blood health on top of your own. As it is beaten off you it drops blood puddles and fires sharp shrapnel.',
  displayKey: 'Q',
  cooldown: 40000,
  isUltimate: true,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const metalElement: Element = {
  id: 'metal',
  name: 'Metal',
  color: 0x8899aa,
  emoji: '⚙️',
  abilities: [slash, siphon, chakram, scrapShield, bloodsteel],
};
