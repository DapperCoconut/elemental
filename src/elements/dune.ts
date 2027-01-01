import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SandKit } from './kits/SandKit';
import { ownerOf } from './kits/KitModule';

const sand = (ctx: CastContext): SandKit => ctx.kit<SandKit>('dune');

/**
 * Sand (id `dune`; `sand` is Time's). A treasure hunter in a dashing scarf: climb the course, sell the gold, smuggle the
 * wares. Space jumps, and dashes in the air. Everything lives in `SandKit`.
 */

const striker: Ability = {
  id: 'dune-striker',
  name: 'Sand Striker',
  description: 'Hold out your flintlock and fire a hitscan shot for 30. On your course it deals 10 more, and in the air another 5. 2 second reload.',
  displayKey: 'Click',
  cooldown: 2000,
  cast(ctx: CastContext) { sand(ctx).doStriker(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const adventure: Ability = {
  id: 'dune-adventure',
  name: 'Adventure',
  description: 'Raise a short parkour course that snakes around the enemy, with walls to jump between and golden loot that fills your bag. Use it while standing on the course to build it higher: better loot, and a worse fall.',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { sand(ctx).doAdventure(ownerOf(ctx)); },
};

const sellout: Ability = {
  id: 'dune-sellout',
  name: 'Sellout',
  description: 'The dark eye of the djinn opens around you and buys your gold. Each piece becomes 3 soul sand.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { sand(ctx).doSellout(ownerOf(ctx)); },
};

const smuggle: Ability = {
  id: 'dune-smuggle',
  name: 'Smuggle',
  description: 'Open a wheel and spend soul sand on a Sand Bomb (a big blast that throws you into the air), a Sand Whip, a Sand Tomb (a slowing pit hit by blasts of sand) or a Sand Shield (50 shield health).',
  displayKey: 'F',
  cooldown: 400,
  cast(ctx: CastContext) { sand(ctx).doSmuggle(ownerOf(ctx)); },
};

const scry: Ability = {
  id: 'dune-scry',
  name: 'Scarab Scry',
  description: 'Twelve golden scarabs burst out of you on tentacles of sand and fly to the cursor, exploding in gold and emerald for 5 each. The higher up you are, the harder they hit, up to two and a half times as hard.',
  displayKey: 'Q',
  cooldown: 40000,
  isUltimate: true,
  cast(ctx: CastContext) { sand(ctx).doScry(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const duneElement: Element = { id: 'dune', name: 'Sand', color: 0xe8c87a, emoji: '🏜️', abilities: [striker, adventure, sellout, smuggle, scry] };
