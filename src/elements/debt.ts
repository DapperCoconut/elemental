import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { DebtKit } from './kits/DebtKit';
import { ownerOf } from './kits/KitModule';

const dbt = (ctx: CastContext): DebtKit => ctx.kit<DebtKit>('debt');

/**
 * Debt — a ruthless bounty hunter who will get his money back, no matter the consequences. His
 * eyes are lost in the shadow of his brim. Passive, Terminal Taxes: whoever hurts him runs up a
 * debt equal to the damage, shown as a tab over their head. Everything lives in `DebtKit`.
 */

const bolt: Ability = {
  id: 'debt-bolt',
  name: 'Bolt Action',
  description: 'Fire one rifle round. Then work the bolt to reload: hold the mouse and drag the handle back, then forward again. That is the only cooldown.',
  displayKey: 'Click',
  cooldown: 150,
  cast(ctx: CastContext) { dbt(ctx).doBolt(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const cycle: Ability = {
  id: 'debt-cycle',
  name: 'Cycle of Debt',
  description: 'Brace your rifle in front of you for 1.5 seconds, blocking attacks from the front. Each blocked hit is answered with a shotgun blast from the tube under the barrel, and the first one adds 15% to the attacker\'s debt.',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { dbt(ctx).doCycle(ownerOf(ctx)); },
};

const shark: Ability = {
  id: 'debt-shark',
  name: 'Loan Shark',
  description: 'Launch a claw grabber. If it catches an enemy, you reel yourself in and kickflip off them, launching them away and yourself back. The kick hits harder the more they owe, and what it deals pays their debt down.',
  displayKey: 'R',
  cooldown: 8000,
  cast(ctx: CastContext) { dbt(ctx).doShark(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const hessians: Ability = {
  id: 'debt-hessians',
  name: 'Hessians',
  description: 'Call in help, paid for out of the enemy\'s debt. Any debt: three hitmen at the right side of the arena spray bullets at them (25 health each). 60 debt: a helicopter gunship flies over (75 damage downs it). 150 debt: a tank rolls across the whole arena with a machine gun and a cannon, running over anyone in its way (500 health).',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { dbt(ctx).doHessians(ownerOf(ctx)); },
};

const taxes: Ability = {
  id: 'debt-taxes',
  name: 'Death and Taxes',
  description: 'Needs debt. Sink into darkness with the rifle in one hand: each click fires the rifle and the shotgun together, and a quick spin reloads it. You move at a third of your speed. Damage you deal pays their debt down point for point; damage they deal you does nothing but pay it down too. You cannot hurt anyone who owes nothing, and it ends when nobody owes anything.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 24000,
  cast(ctx: CastContext) { dbt(ctx).doTaxes(ownerOf(ctx)); },
};

export const debtElement: Element = {
  id: 'debt',
  name: 'Debt',
  color: 0x3f7a45,
  emoji: '💸',
  abilities: [bolt, cycle, shark, hessians, taxes],
};
