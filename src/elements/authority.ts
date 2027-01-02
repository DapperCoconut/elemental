import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AuthorityKit } from './kits/AuthorityKit';
import { ownerOf } from './kits/KitModule';

const ath = (ctx: CastContext): AuthorityKit => ctx.kit<AuthorityKit>('authority');

/**
 * Authority — a police officer in blue. A riot shield held out to the right that
 * stops every shot, a baton that hits harder the slower its victim is, protestors who fight
 * whoever is nearest, tear gas, a three-dart taser and Martial Law. Everything lives in
 * `AuthorityKit` (the mastery's police in `AuthorityPrecinct`).
 */

const cripple: Ability = {
  id: 'authority-cripple',
  name: 'Cripple',
  description: 'Smack your baton forward in an arc. Hit enemies are slowed 15% for a moment. Deals more damage the slower they already are, and even more to a stunned foe.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { ath(ctx).doCripple(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const riot: Ability = {
  id: 'authority-riot',
  name: 'Riot Break',
  description: 'Three angry protestors with makeshift weapons and armour storm in from the edges of the arena. Some throw junk, some swing it. They attack whoever is nearest — you included, and they hit you 50% harder than your enemy. Any attack can hit them. No cooldown.',
  displayKey: 'E',
  cooldown: 250,
  cast(ctx: CastContext) { ath(ctx).doRiot(ownerOf(ctx)); },
};

const gas: Ability = {
  id: 'authority-gas',
  name: 'Tear Gas',
  description: 'Throw a bottle of tear gas toward your cursor. The cloud slows enemies inside it by 10% and burns them over time, and anyone in it who attacks is slowed another 10% for 2 seconds. Protestors run from the gas.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { ath(ctx).doGas(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const tase: Ability = {
  id: 'authority-tase',
  name: 'Tase',
  description: 'Fire three taser darts in a tight cone, 2° apart. Each dart that hits stuns for 1 second — three enemies for a second each, or one enemy for up to three. Short range, like a real taser.',
  displayKey: 'F',
  cooldown: 9000,
  cast(ctx: CastContext) { ath(ctx).doTase(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const martial: Ability = {
  id: 'authority-martial',
  name: 'Martial Law',
  description: 'A helicopter picks you up and drops off a black-armoured SWAT officer for 12 seconds: a much longer shield, a heavier baton, stronger tear gas, and Tase also electrifies the baton so it stuns on hit. Protestors become armed revolutionaries, and more keep turning up on their own. Police lights flash in from offscreen; helicopters pass overhead.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { ath(ctx).doMartialLaw(ownerOf(ctx)); },
};

export const authorityElement: Element = {
  id: 'authority',
  name: 'Authority',
  color: 0x2a5bd7,
  emoji: '🚔',
  abilities: [cripple, riot, gas, tase, martial],
};
