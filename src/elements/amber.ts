import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AmberKit } from './kits/AmberKit';
import { ownerOf } from './kits/KitModule';

const amb = (ctx: CastContext): AmberKit => ctx.kit<AmberKit>('amber');

/**
 * Amber — a paleontologist. A giant rune stone is strapped to their back with string and their
 * trusty brush hangs off their belt. Passive, Digsite: four digsites sit at the corners of the
 * arena; click at one to brush it out and keep the rune inside. Everything lives in `AmberKit`.
 */

const sling: Ability = {
  id: 'amber-sling',
  name: 'Amber Sling',
  description: 'Launch a solid cube of amber. Hold the click and swing the mouse round yourself to whirl the sling first: the more you swing it, the harder it hits. Click at a digsite to dig instead.',
  displayKey: 'Click',
  cooldown: 2250,
  cast(ctx: CastContext) { amb(ctx).doSling(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const moskeeters: Ability = {
  id: 'amber-moskeeters',
  name: 'Moskeeters',
  description: 'Throw three mechanical mosquito drones forward. Any that hits or even gets close to an enemy locks on and drains their health, then flies back and heals you for what it drank.',
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { amb(ctx).doMoskeeters(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const summon: Ability = {
  id: 'amber-summon',
  name: 'Summon',
  description: 'Spend every rune in your sack to raise dinosaurs made of bone. Flying: a pterodactyl sweeps the top of the arena, diving at foes. Terror: a pack of raptors closes in round a foe. Rushing: a triceratops charges through the top or bottom half. Spiked: a stegosaurus tail stabs across the arena three times.',
  displayKey: 'R',
  cooldown: 9000,
  cast(ctx: CastContext) { amb(ctx).doSummon(ownerOf(ctx)); },
};

const ponder: Ability = {
  id: 'amber-ponder',
  name: 'Ponder',
  description: 'Study your runes for buffs, without spending them. Flying: speed. Terror: damage. Rushing: attack speed and faster cooldowns. Spiked: damage reduction and thorns. More of a rune, more of its buff.',
  displayKey: 'F',
  cooldown: 13000,
  cast(ctx: CastContext) { amb(ctx).doPonder(ownerOf(ctx)); },
};

const king: Ability = {
  id: 'amber-king',
  name: 'King Rune',
  description: 'Raise the king of the dinosaurs: a T-Rex skull and tiny arms loom over the top of the arena. A roar slows every foe, two arm swipes rake them, and a bite from the top of the arena to the bottom finishes them off.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 26000,
  cast(ctx: CastContext) { amb(ctx).doKing(ownerOf(ctx)); },
};

export const amberElement: Element = {
  id: 'amber',
  name: 'Amber',
  color: 0xe89a2c,
  emoji: '🦖',
  abilities: [sling, moskeeters, summon, ponder, king],
};
