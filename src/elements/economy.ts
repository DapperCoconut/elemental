import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { EconomyKit } from './kits/EconomyKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): EconomyKit => ctx.kit<EconomyKit>('economy');

/**
 * Economy — a stockbroker in a pinstripe suit whose health is money. A $1,000,000 bank balance
 * stands in for health (it is worth exactly the usual health); every ability spends it, and hits
 * pay it back with profit. A stock market fills the back wall. Everything lives in `EconomyKit`.
 */

const coins: Ability = {
  id: 'eco-coins',
  name: 'Coin Toss',
  description: 'Throw a cone of 3 coins. Each coin costs $10k to throw, and a coin that hits pays you back 1.7× what it cost.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const invest: Ability = {
  id: 'eco-invest',
  name: 'Self-Invest',
  description: 'Spend money to upgrade your coins. Each level costs more than the last, and makes coins cost more to throw but pay back more and hit harder. 5 levels.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx)); },
};

const ruin: Ability = {
  id: 'eco-ruin',
  name: 'Financial Ruin',
  description: 'Tap: borrow $200k, paid back automatically after 30s with $50k interest. Hold: mortgage an ability (press its key): each use pays you $30k, but after 5 uses it is gone for the fight.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx)); },
};

const insure: Ability = {
  id: 'eco-insure',
  name: 'Insurance',
  description: 'Spend $50k to insure yourself for 12s: you cannot lose more than $150k to damage while it lasts.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const trickle: Ability = {
  id: 'eco-trickle',
  name: 'Trickle Down Economics',
  description: 'Hold to raise the stake ($100k, $250k, $500k), release to cast at your cursor. Sells all your stocks, then spends the stake on gold bars that rain over the area. The more you spend, the more bars fall. Each bar leaves coins you can pick up to get some of the money back.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const economyElement: Element = {
  id: 'economy',
  name: 'Economy',
  color: 0x2f9e5a,
  emoji: '📈',
  abilities: [coins, invest, ruin, insure, trickle],
};
