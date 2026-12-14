import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { JovialityKit } from './kits/JovialityKit';
import { ownerOf } from './kits/KitModule';

const jov = (ctx: CastContext): JovialityKit => ctx.kit<JovialityKit>('joviality');

/**
 * Joviality — a Christmas elf. It hands the enemy presents (lures that leave them a buff), then
 * gets every one of them back under its tree. Everything lives in `JovialityKit`.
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
  description: 'Put a randomly wrapped gift at your cursor. The enemy is drawn straight to it, and whoever opens it keeps a random, powerful buff (its colour) for the rest of the match.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { jov(ctx).doGift(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const wishlist: Ability = {
  id: 'jov-wishlist',
  name: 'Wishlist',
  description: 'Unroll a scroll of every element and pick one for your wishlist (top right). Its timer runs down on its own, but damage you take pushes it back. When it runs out you get all of that element\'s boons at full strength.',
  displayKey: 'R',
  cooldown: 14000,
  cast(ctx: CastContext) { jov(ctx).doWishlist(ownerOf(ctx)); },
};

const pacify: Ability = {
  id: 'jov-pacify',
  name: 'Pacify',
  description: 'Spin for 1.5s. Every hit that lands on you is turned away, and the enemy has a gift thrown at them instead.',
  displayKey: 'F',
  cooldown: 10000,
  cast(ctx: CastContext) { jov(ctx).doPacify(ownerOf(ctx)); },
};

const tree: Ability = {
  id: 'jov-tree',
  name: 'Merry Christmas to All!',
  description: 'Summon a Christmas tree that drops one present for every gift the enemy has opened this match. Only you can open them, and each one is the same buff they got.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 35000,
  cast(ctx: CastContext) { jov(ctx).doTree(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const jovialityElement: Element = {
  id: 'joviality',
  name: 'Joviality',
  color: 0x2fa84f,
  emoji: '🧝',
  abilities: [ornament, gift, wishlist, pacify, tree],
};
