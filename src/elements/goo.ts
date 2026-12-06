import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { GooKit } from './kits/GooKit';
import { ownerOf } from './kits/KitModule';

const goo = (ctx: CastContext): GooKit => ctx.kit<GooKit>('goo');

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of three slimes: Slammy, Sticky and
 * Stocky. Everything lives in `GooKit`.
 */

const launch: Ability = {
  id: 'goo-launch',
  name: 'Slime Time',
  description: 'Launch the first slime in your queue that is home. It flies to your cursor and gets to work — Slammy slams, Sticky lays a slowing puddle (and a trail on the way), Stocky puffs into a cube that swallows enemy shots — sits there 3 seconds, then comes home. Stocky spits everything it caught back out when it gets home. Drag the slimes in the strip under your health bar to reorder them.',
  displayKey: 'Click',
  cooldown: 350,
  cast(ctx: CastContext) { goo(ctx).doLaunch(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const snack: Ability = {
  id: 'goo-snack',
  name: 'Slime Snack',
  description: 'Throw a slime treat. A slime of yours out in the field that catches it mutates — Frosty, Fiery, Friendly or Furious — for 30 seconds. An enemy it hits is marked for 8 seconds, and every slime you launch homes in on them.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { goo(ctx).doSnack(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shield: Ability = {
  id: 'goo-shield',
  name: 'Slime Shield',
  description: 'The next slime in your queue becomes a shield that soaks every hit until it breaks — then it is exhausted for 12 seconds. Slammy slams and stuns enemies who get close; Stocky catches a shot every 5 seconds and fires it back; Sticky leaves puddles where you are hit.',
  displayKey: 'R',
  cooldown: 3000,
  cast(ctx: CastContext) { goo(ctx).doShield(ownerOf(ctx)); },
};

const slide: Ability = {
  id: 'goo-slide',
  name: 'Slippery Slide',
  description: 'Hop on the next slime in your queue and slide forward on a trail of slowing slime. Slide over your own slimes out in the field and they come straight home. Slammy pounds the floor as you go, Sticky\'s trail is stickier, Stocky halves the damage you take.',
  displayKey: 'F',
  cooldown: 7000,
  cast(ctx: CastContext) { goo(ctx).doSlide(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const rain: Ability = {
  id: 'goo-rain',
  name: 'Slime Rain',
  description: 'Fifty slimes of every kind fall from the sky, mostly around your foe — slams, sticky puddles and shot-swallowing cubes everywhere. After 3 seconds they hop back to you and are gone.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { goo(ctx).doRain(ownerOf(ctx)); },
};

export const gooElement: Element = {
  id: 'goo',
  name: 'Slime',
  color: 0x5fd35a,
  emoji: '🫧',
  abilities: [launch, snack, shield, slide, rain],
};
