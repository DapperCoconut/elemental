import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { ArcanaKit } from './kits/ArcanaKit';
import { ownerOf } from './kits/KitModule';

const arc = (ctx: CastContext): ArcanaKit => ctx.kit<ArcanaKit>('arcana');

/**
 * Magic (element id `arcana` — `magic` is Math) — a wizard in a tall starry hat who casts all five
 * base elements. Passive, Familiar: a small copy of the selected element fights beside you with that
 * element's own abilities at half damage (100 HP; a dead familiar is a wisp for 20s). Everything
 * lives in `ArcanaKit` and its helpers (`ArcanaFamiliar`, `ArcanaSpells`, `ArcanaRealms`).
 */

const crux: Ability = {
  id: 'arcana-crux',
  name: 'Elemental Crux',
  description: 'Use a slightly weaker primary attack of the selected element: Fire, Water, Life, Air or Earth. Right click opens a circle menu to swap elements (your familiar swaps too). Fire is the default. In Earth a small stone shield rides in front of you.',
  displayKey: 'Click',
  cooldown: 250,
  cast(ctx: CastContext) { arc(ctx).doCrux(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const spellbook: Ability = {
  id: 'arcana-spellbook',
  name: 'Spellbook',
  description: 'Cast the selected element\'s spell. Fire: Phoenix Flight, a winged dash that burns everything in its path (your familiar too). Water: charge, then 16 water shots burst out in every direction. Life: Rescue Beam, a slow-turning green beam that heals your familiar; press again on it to swap places. Air: a tornado that carries enemies to a wall and explodes, then hunts them. Earth: 3 orbiting shields, and your familiar gets them too if it is close.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { arc(ctx).doSpellbook(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const side: Ability = {
  id: 'arcana-side',
  name: 'Side-Spell',
  description: 'Cast a smaller, weaker copy of one of the five Spellbook spells — chosen separately from your Crux element. The first press opens a circle menu to choose one; hold to choose again. Life: press again on your familiar to swap places.',
  displayKey: 'R',
  cooldown: 3500,
  cast(ctx: CastContext) { arc(ctx).doSideSpell(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const meditate: Ability = {
  id: 'arcana-meditate',
  name: 'Meditate',
  description: 'Toggle. Your familiar becomes a small wisp that does not fight, and purple mana orbs drift in from the sides of the arena. Each one you catch cuts your cooldowns a little, and shortens the time a dead familiar stays a wisp.',
  displayKey: 'F',
  cooldown: 500,
  cast(ctx: CastContext) { arc(ctx).doMeditate(ownerOf(ctx)); },
};

const teleport: Ability = {
  id: 'arcana-teleport',
  name: 'Teleportation',
  description: 'Teleport the fight into the selected element\'s realm for 12 seconds: a volcano, an ocean, a jungle, a desert or a cave. Your familiar comes back whole, stays in that form, and the realm powers it up.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { arc(ctx).doTeleport(ownerOf(ctx)); },
};

export const arcanaElement: Element = {
  id: 'arcana',
  name: 'Magic',
  color: 0x7a4ad0,
  emoji: '🪄',
  abilities: [crux, spellbook, side, meditate, teleport],
};
