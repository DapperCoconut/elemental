import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SpaceKit } from './kits/SpaceKit';
import { ownerOf } from './kits/KitModule';

const space = (ctx: CastContext): SpaceKit => ctx.kit<SpaceKit>('space');

/**
 * Space — not the place, the concept: what things take up. Red and white, made of hollow squares.
 * Everything lives in `SpaceKit`; see its header for how the five keys play together.
 */

const slice: Ability = {
  id: 'space-slice',
  name: 'Spatial Slice',
  description: 'Stab forward with a red dagger, and four more stabbed in front of it, each one whiter. The red daggers near you hit hardest; the white ones at the end hit least.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { space(ctx).doSlice(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const constrict: Ability = {
  id: 'space-constrict',
  name: 'Constrict',
  description: 'Hold E and drag to slice the arena (tap to cut through the cursor). For 5s the side away from you is cut off: nobody can go into it, and anyone in it is cut and thrown out.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { space(ctx).doConstrict(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const swap: Ability = {
  id: 'space-swap',
  name: 'Spatial Swap',
  description: 'Summon a cluster of squares at your cursor. It pulls enemies in, harder the longer they stay; one pulled into it is stunned for 0.5s and the pull rests for 5s. Recast to teleport onto it, scattering large squares that are solid for 5s.',
  displayKey: 'R',
  cooldown: 10000,
  cast(ctx: CastContext) { space(ctx).doSwap(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const blitz: Ability = {
  id: 'space-blitz',
  name: 'Blitz',
  description: 'Dash forward with red and white lightning crackling behind you. Hit a wall (the arena edge, a Constrict seam or a Swap square) and the lightning erupts all around — far harder the sooner the wall comes.',
  displayKey: 'F',
  cooldown: 7000,
  cast(ctx: CastContext) { space(ctx).doBlitz(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const reform: Ability = {
  id: 'space-reform',
  name: 'Reformation',
  description: 'Jump into a white portal that opens until it swallows the enemy too, and come out in a small white world of your own. It lasts until its stability runs out. At the top, switch on Cut (smaller), Shatter (loose cubes to blitz into) and Collapse (flying saws): each one drains stability faster.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { space(ctx).doReform(ownerOf(ctx)); },
};

export const spaceElement: Element = {
  id: 'space',
  name: 'Space',
  color: 0xe3202f,
  emoji: '🔲',
  abilities: [slice, constrict, swap, blitz, reform],
};
