import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { CorrosionKit } from './kits/CorrosionKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): CorrosionKit => ctx.kit<CorrosionKit>('corrosion');

/**
 * Corrosion — a deep-sea diver in old riveted metal armour, crusted with barnacles and rust, a
 * giant anchor dragging behind him on a chain. Passives: Scuba Armor (immune to every debuff),
 * the Rusted Bar (picks one of the enemy's E/R/F/Q — the "selected ability" the kit works on) and
 * Anchored (the anchor swings with real momentum and hurts what it slams into). Everything lives
 * in `CorrosionKit`.
 */

const current: Ability = {
  id: 'crs-current',
  name: 'Wild Current',
  description: 'Hold and drag to draw a blue line, then let go: a wave of brackish water flows along it, damaging and pushing back enemies. Every hit makes their selected ability (from the rusted bar) deal 1% less damage, up to 50%. The wave pushes you a little, and your anchor a lot.',
  displayKey: 'Click',
  cooldown: 1200,
  cast(ctx: CastContext) { kit(ctx).doCurrent(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const rust: Ability = {
  id: 'crs-rust',
  name: 'Rust',
  description: 'Hold E and pick a rust for the enemy\'s selected ability; it fires every time they use it, for 24 seconds. Destroy: a water burst around them hits everything nearby but them and you (and sets off your mines). Purify: strips all their buffs. Lockdown: stunned for 1 second, dashes and all. Drain: their ultimate charge and shields drop 10%. Breaker: every other ability of theirs gets +0.5s cooldown. Tap E to reuse your last pick.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { kit(ctx).doRust(ownerOf(ctx)); },
};

const misfire: Ability = {
  id: 'crs-misfire',
  name: 'Misfire',
  description: 'The enemy\'s selected ability goes off on its own, aimed somewhere random, and goes on a 1.2× longer cooldown. If it wasn\'t ready, its cooldown starts over, 1.2× longer. Any rust on it fires too.',
  displayKey: 'R',
  cooldown: 12000,
  cast(ctx: CastContext) { kit(ctx).doMisfire(ownerOf(ctx)); },
};

const mines: Ability = {
  id: 'crs-mines',
  name: 'Minefield',
  description: 'Drop a barrage of 8 sea mines around the arena. A mine explodes in a big blast when the enemy touches it, when your anchor slams into it, or when the enemy hits it with their selected ability. Mines last 30 seconds.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { kit(ctx).doMines(ownerOf(ctx)); },
};

const mount: Ability = {
  id: 'crs-mount',
  name: 'Mount',
  description: 'Plant your anchor in the middle of the arena: a giant whirlpool whirls the enemy (and your sea mines) wildly round the arena. When it stops, every one of their abilities, Click included, is flung across the arena as a metal plate with its key on it, and stays locked until they go and pick its plate up. They move 25% slower for 8 seconds afterwards.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doMount(ownerOf(ctx)); },
};

export const corrosionElement: Element = {
  id: 'corrosion',
  name: 'Corrosion',
  color: 0x3e8a80,
  emoji: '⚓',
  abilities: [current, rust, misfire, mines, mount],
};
