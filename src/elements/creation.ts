import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { CreationKit } from './kits/CreationKit';

/**
 * Creation (revamped 2026-12-19): a tinkerer with an 8-slot hotbar. Scavenge for parts, craft them
 * into bombs, weapons and toy robots, and gear up in cog armour. Every cast hands off to
 * `CreationKit` (a registered kit); the hotbar, the Craft menu and the Journal live there, and the
 * items, recipes and knowledge tree in `data/CreationTree.ts`.
 */
const kit = (ctx: CastContext): CreationKit => ctx.kit<CreationKit>('creation');

const rockets: Ability = {
  id: 'crt-rocket',
  name: 'Rocket Spray',
  description: 'Click & hold to fan up to 5 rockets 30° apart; release and they converge on the cursor, then fly past. Rockets pierce. With an item picked on the hotbar, the next click uses that item instead. 0.5s CD.',
  displayKey: 'Click',
  cooldown: 500,
  cast(ctx: CastContext) { kit(ctx).doRockets(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const scavenge: Ability = {
  id: 'crt-scavenge',
  name: 'Scavenge',
  description: 'Rummage around for 2s: you move slower and kick up dust that hurts nearby enemies. Finds 2 random items (Gear, Saw, Wire), plus a Cog-Heart if the dust hurt an enemy. 7s CD.',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doScavenge(ownerOf(ctx)); },
};

const enhancements: Ability = {
  id: 'crt-enhance',
  name: 'Enhancements',
  description: 'Gear up over 5s into 50 cog health. While it lasts you fire rocket barrages into the air that come down on enemies. When the cog health is gone, so are the bonuses. 16s CD.',
  displayKey: 'R',
  cooldown: 16000,
  cast(ctx: CastContext) { kit(ctx).doEnhance(ownerOf(ctx)); },
};

const craft: Ability = {
  id: 'crt-craft',
  name: 'Craft',
  description: 'Open the crafting menu and turn the items on your hotbar into something better. The Journal (in the menu) keeps every craft you have found and your knowledge tree. 0.6s CD.',
  displayKey: 'F',
  cooldown: 600,
  cast(ctx: CastContext) { kit(ctx).doCraft(ownerOf(ctx)); },
};

const eureka: Ability = {
  id: 'crt-eureka',
  name: 'Eureka!',
  description: 'Gain a Nexus: put it in a craft and the craft yields twice as many items. Also gain 1 knowledge point for the Journal\'s tree.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 25000,
  cast(ctx: CastContext) { kit(ctx).doEureka(ownerOf(ctx)); },
};

export const creationElement: Element = {
  id: 'creation',
  name: 'Creation',
  color: 0xcc6622,
  emoji: '⚒️',
  abilities: [rockets, scavenge, enhancements, craft, eureka],
};
