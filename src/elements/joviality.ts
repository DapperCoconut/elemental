import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { JovialityKit } from './kits/JovialityKit';
import { ownerOf } from './kits/KitModule';

const jov = (ctx: CastContext): JovialityKit => ctx.kit<JovialityKit>('joviality');

/**
 * Festivity (id `joviality`): a Christmas elf. It gives the enemy presents that leave them a boost, then gets every one of
 * them back under its tree. Everything lives in `JovialityKit`.
 */

const ornament: Ability = {
  id: 'jov-ornament',
  name: 'Ornament',
  description: 'Throw an ornament with every click, no cooldown. Red ones damage, green ones heal — whoever they hit, so you can heal the enemy. Your hat and the bauble over your head show the next colour. Right-click swaps between throwing at your cursor and smashing it on yourself (which can hurt you).',
  displayKey: 'Click',
  cooldown: 0,
  cast(ctx: CastContext) { jov(ctx).doOrnament(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const gift: Ability = {
  id: 'jov-gift',
  name: 'Gift!',
  description: 'Leave a wrapped gift at your cursor. Only enemies can open it. Whoever does keeps a random, powerful boost (its colour) for the rest of the match.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { jov(ctx).doGift(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const wishlist: Ability = {
  id: 'jov-wishlist',
  name: 'Wishlist',
  description: 'Unroll a scroll of every element and pick one for your wishlist (top right). Its timer runs down on its own, but damage you take pushes it back. When it runs out you get the boosts that element really has in its own kit, at full strength, for the rest of the match.',
  displayKey: 'R',
  cooldown: 14000,
  cast(ctx: CastContext) { jov(ctx).doWishlist(ownerOf(ctx)); },
};

const wrap: Ability = {
  id: 'jov-wrap',
  name: 'Wrap',
  description: 'Throw out a rolling bundle of wrapping paper. Enemy shots it touches are turned into gifts for them. An enemy it hits is shut in a giant present with 35 health, and cannot move until they break it with their own abilities.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) { jov(ctx).doWrap(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const tree: Ability = {
  id: 'jov-tree',
  name: 'Merry Christmas to All!',
  description: 'Summon a Christmas tree that drops one present for every gift the enemy has opened this match. Only you can open them, and each one is the same boost they got.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 35000,
  cast(ctx: CastContext) { jov(ctx).doTree(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const jovialityElement: Element = {
  id: 'joviality',
  name: 'Festivity',
  color: 0x2fa84f,
  emoji: '🧝',
  abilities: [ornament, gift, wishlist, wrap, tree],
};
