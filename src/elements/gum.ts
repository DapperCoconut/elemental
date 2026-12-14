import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SavorKit } from './kits/SavorKit';
import { ownerOf } from './kits/KitModule';

const savor = (ctx: CastContext): SavorKit => ctx.kit<SavorKit>('gum');

/**
 * Savor — a line cook with three butcher's cleavers and a plate balanced on its toque.
 *
 * The id is still `gum` (this slot used to be Slime; `slime` is Venom's), so saves, campaign
 * worlds and husk tables keep working. Everything lives in `SavorKit` (a registered kit).
 *
 * Passive — **Order Up**: a line of customers waits along the top wall, the one at the front
 * asking for a food or a mix. Serve them for buffs and health by what they ate, bigger the fuller
 * their patience bar; serve them in time and the restaurant's stars go up.
 */

const cleave: Ability = {
  id: 'savor-cleave',
  name: 'Cleave',
  description: 'Throw one of your three butcher\'s knives: 22 damage, piercing through every enemy in its way. It sticks in the wall it hits and has to be walked over to pick back up. A knife that went through an enemy carries a lump of grey paste.',
  displayKey: 'Click',
  cooldown: 380,
  cast(ctx: CastContext) { savor(ctx).doCleave(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const serve: Ability = {
  id: 'savor-serve',
  name: 'Serve',
  description: 'Throw the whole plate off your head. The customer at the front of the line catches it — a meal that matches their order gives buffs and health (wheat/bread: resistance, meat: damage but raw meat hurts you, veg: speed). Hit an enemy instead and the food debuffs them: wheat/bread make them take more damage, meat makes them deal less (raw meat also poisons), veg slows them.',
  displayKey: 'E',
  cooldown: 600,
  cast(ctx: CastContext) { savor(ctx).doServe(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const season: Ability = {
  id: 'savor-season',
  name: 'Season',
  description: 'Throw a dash of seasoning in a cone. Enemies lose a little of every stat for 4 seconds and take 25% of the damage they took in the last 3 seconds. Paste in the cone turns into wheat, raw meat or raw veg on your plate — most likely what the front customer wants.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { savor(ctx).doSeason(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const cook: Ability = {
  id: 'savor-cook',
  name: 'Cook',
  description: 'Slam down an oven in front of you: 20 damage and a knockback around it. Walk into it (or Serve into it) to cook raw food — wheat into bread, raw meat and veg into cooked — which flies back onto your plate. Enemies who walk into it are pulled in and burned for 2 seconds, then spat out. Lasts 12 seconds.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { savor(ctx).doCook(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const lunchRush: Ability = {
  id: 'savor-lunch-rush',
  name: 'Lunch Rush',
  description: 'The whole line rushes across the arena, trampling enemies — more customers and more damage the more stars your restaurant has. Everything on your plate is eaten on the spot as a perfect order, for its buffs and stars.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { savor(ctx).doRush(ownerOf(ctx)); },
};

export const gumElement: Element = {
  id: 'gum',
  name: 'Savor',
  color: 0xf7b2d0,
  emoji: '🍳',
  abilities: [cleave, serve, season, cook, lunchRush],
};
