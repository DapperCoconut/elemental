import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { GasKit } from './kits/GasKit';
import { ownerOf } from './kits/KitModule';

const gas = (ctx: CastContext): GasKit => ctx.kit<GasKit>('gas');

/**
 * Gas — a body of glass and steel holding huge amounts of gas in its glass dome. Clouds everywhere,
 * a match to light them, ghouls that fog your screen, a gas-jet sprint and a dome emptied all at
 * once. Everything lives in `GasKit`.
 */

const match: Ability = {
  id: 'gas-match',
  name: 'Chain Reaction',
  description: 'Flick a lit match up into the air. When it lands it sets every gas cloud it touches on fire — each explosion lights the clouds around it. Bigger clouds and longer chains do MUCH more damage.',
  displayKey: 'Click',
  cooldown: 1000,
  cast(ctx: CastContext) { gas(ctx).doMatch(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const ghouls: Ability = {
  id: 'gas-ghouls',
  name: 'Gas Ghouls',
  description: 'Spend 25 gas to send 3 gas ghouls swooping to your cursor. They deal no damage, but leave gas clouds behind them, and anyone they touch is knocked back with a fuzzy screen and slightly off aim.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { gas(ctx).doGhouls(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const push: Ability = {
  id: 'gas-push',
  name: 'Full of Gas',
  description: 'Toggle gas push mode: 33% faster and leaving small gas clouds behind you, while it drains your gas. Turns off when the gas runs out.',
  displayKey: 'R',
  cooldown: 400,
  cast(ctx: CastContext) { gas(ctx).doPush(ownerOf(ctx)); },
};

const release: Ability = {
  id: 'gas-release',
  name: 'Rapid Release',
  description: 'Your glass top swings open and all the gas you hold comes out at once — a huge barrage of small, spaced-out gas clouds all over the arena, more the fuller you were. They never touch, so join them with your other abilities.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 28000,
  cast(ctx: CastContext) { gas(ctx).doRelease(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const gasElement: Element = {
  id: 'gas',
  name: 'Gas',
  color: 0x9cc94a,
  emoji: '🫙',
  abilities: [match, ghouls, push, release],
};
