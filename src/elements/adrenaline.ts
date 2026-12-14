import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AdrenalineKit } from './kits/AdrenalineKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): AdrenalineKit => ctx.kit<AdrenalineKit>('adrenaline');

/**
 * Adrenaline — an all-sports athlete in a football helmet: golf, football, baseball, skateboarding
 * and basketball. Protected (the helmet tanks three shots) and Sprint (Shift, on a stamina bar).
 * Everything lives in `AdrenalineKit`; the casts are thin hand-offs.
 */

const putt: Ability = {
  id: 'adr-putt',
  name: 'Putt',
  description: 'Stand still and hold to line up a golf ball, release to putt it: the longer the hold, the harder the swing. It bounces round the arena until it runs out of momentum. Every wall it bounces off costs a stroke (it starts on an eagle) and lowers its damage. Right-click places a spring (up to 3) that boosts a ball, or you.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const touchdown: Ability = {
  id: 'adr-touchdown',
  name: 'Touchdown',
  description: 'Cock a football behind your shoulder while three wide receivers show their routes, then run them. Click to throw: a receiver who catches it runs at the enemy and the ball explodes.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx)); },
};

const batterUp: Ability = {
  id: 'adr-batter',
  name: 'Batter Up',
  description: 'Hold to charge a baseball bat that grows as it charges, release to swing. Hits hard, sends your golf balls flying, and knocks projectiles back harder the more it was charged. Fully charged, balls and shots it hits catch fire.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const sk8r: Ability = {
  id: 'adr-sk8r',
  name: 'Sk8r',
  description: 'Hop on a skateboard. Drag the mouse up, down, left and right to push off and land tricks; grind the rails that rise by the walls. Your combo builds as you skate. Recast to ram the enemy: harder the bigger your combo, but you fall off and lose your helmet.',
  displayKey: 'F',
  cooldown: 11000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const dunk: Ability = {
  id: 'adr-dunk',
  name: 'DUNK',
  description: 'Start dribbling: the faster you dribble, the faster you run. Recast to leap and dunk the ball into the floor, cracking the earth. Dunking while moving fast hits harder over a bigger area.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const adrenalineElement: Element = {
  id: 'adrenaline',
  name: 'Adrenaline',
  color: 0xff5a1f,
  emoji: '🏈',
  abilities: [putt, touchdown, batterUp, sk8r, dunk],
};
