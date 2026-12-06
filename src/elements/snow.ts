import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SnowKit } from './kits/SnowKit';
import { ownerOf } from './kits/KitModule';

const snow = (ctx: CastContext): SnowKit => ctx.kit<SnowKit>('snow');

/**
 * Snow — a snowman bundled up for winter in a beanie and a long scarf.
 *
 * The passive (Blizzard) lives entirely in `SnowKit`: light snow over the whole arena that chills
 * anyone standing still, and snow piles that drift up around the floor. Every slow in the kit
 * stacks, with each extra one weaker than the last (see `SnowKit.combinedSlow`).
 */

const snowball: Ability = {
  id: 'snow-ball',
  name: 'Snowball',
  description: 'Throw a snowball at your cursor. It grows as it flies: the farther it travels, the harder it hits and the more it slows.',
  displayKey: 'Click',
  cooldown: 520,
  cast(ctx: CastContext) { snow(ctx).doSnowball(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shovel: Ability = {
  id: 'snow-shovel',
  name: 'Shovel',
  description: 'Swing a shovel in front of you; swing it into a snow pile and you pick the pile up. Recast to throw it as a cone of wet snow: bigger piles throw wider cones that slow and chill harder. Wet snow refills snow machines.',
  displayKey: 'E',
  cooldown: 2600,
  cast(ctx: CastContext) { snow(ctx).doShovel(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const snowblow: Ability = {
  id: 'snow-blow',
  name: 'Snowblow',
  description: 'Ride a snowblower for 5s, skating toward your cursor. Its auger chews through anyone in front of it, slowing them, and it throws snow out the side that piles up where it lands.',
  displayKey: 'R',
  cooldown: 13000,
  cast(ctx: CastContext) { snow(ctx).doSnowblow(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const machine: Ability = {
  id: 'snow-machine',
  name: 'Snow Machine',
  description: 'Set down a snow machine at your cursor (max 3). It slows everyone near it for 5s, then its lights go out and it fades after 3s — unless wet snow from your Shovel refills it.',
  displayKey: 'F',
  cooldown: 7000,
  cast(ctx: CastContext) { snow(ctx).doMachine(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const frostsBite: Ability = {
  id: 'snow-bite',
  name: "Frost's Bite",
  description: 'Fangs of ice open above and below the enemy nearest your cursor. Every step they take closes the jaws; when they shut, a heavy bite, and their slows are 1.5× as strong for 8s.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { snow(ctx).doBite(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const snowElement: Element = {
  id: 'snow',
  name: 'Snow',
  color: 0xdcecff,
  emoji: '☃️',
  abilities: [snowball, shovel, snowblow, machine, frostsBite],
};
