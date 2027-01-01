import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { CopperKit } from './kits/CopperKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): CopperKit => ctx.kit<CopperKit>('copper');

/**
 * Copper — a steampunk robot of riveted copper plate and turning cogs. Everything it does runs
 * through its pylons: it plants them, wires them together, knocks them about with a pulse, shorts
 * them out and finally overloads them all at once. Everything lives in `CopperKit`.
 */

const pylon: Ability = {
  id: 'copper-pylon',
  name: 'Place Pylon',
  description: 'Place a copper pylon at your mouse. It hurts enemies it lands on. Pylons have health and stop enemy shots, and when one is destroyed it bursts in an electric explosion. You can have 6 at once; placing another takes down your oldest.',
  displayKey: 'Click',
  cooldown: 700,
  cast(ctx: CastContext) { kit(ctx).doPylon(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const chain: Ability = {
  id: 'copper-chain',
  name: 'Chain',
  description: 'For 3 seconds electricity arcs between all of your pylons, chaining every one of them together. Enemies caught in a link take heavy constant damage and are slowed heavily.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { kit(ctx).doChain(ownerOf(ctx)); },
};

const emp: Ability = {
  id: 'copper-emp',
  name: 'Electromagnetic Pulse',
  description: 'Send a wave of lightning from your hand. Pylons it hits become charged and shoot forward a good distance, hurting enemies they run into and charging any pylon they hit, which flies off the way it was struck. An enemy it hits is hurt and stunned, and the lightning arcs to your nearest pylon and sends it flying at them.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doPulse(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shortCircuit: Ability = {
  id: 'copper-short',
  name: 'Short Circuit',
  description: 'Every one of your pylons lets out an electric blast around itself, but loses a third of its maximum health. A pylon that runs out of health explodes as well.',
  displayKey: 'F',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doShortCircuit(ownerOf(ctx)); },
};

const overload: Ability = {
  id: 'copper-overload',
  name: 'System Overload',
  description: 'Lightning strikes down on every one of your pylons, overloading them: each explodes in a far larger and stronger version of its death blast. The pylons are destroyed.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doOverload(ownerOf(ctx)); },
};

export const copperElement: Element = {
  id: 'copper',
  name: 'Copper',
  color: 0xb87333,
  emoji: '⚙️',
  abilities: [pylon, chain, emp, shortCircuit, overload],
};
