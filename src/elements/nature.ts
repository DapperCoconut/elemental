import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { NatureKit } from './kits/NatureKit';
import { ownerOf } from './kits/KitModule';

const ntr = (ctx: CastContext): NatureKit => ctx.kit<NatureKit>('nature');

/**
 * Nature — a peaceful nature being with a large lotus flower on their head. Passive, Cycle of
 * Life: a life simulation runs the whole fight — grass grows at random round the arena, cows
 * graze it and breed, and a wolf hunts the cows. Everything lives in `NatureKit`.
 */

const thorn: Ability = {
  id: 'nature-thorn',
  name: 'Thorn Prod',
  description: 'Hold the click to grow a barrage of thorns where your mouse is. Enemies walking on them take light damage over time. Thorns grow bigger and stronger over grass, and a thorn that pokes one of your cows makes it stampede, bouncing round the walls and trampling enemies.',
  displayKey: 'Click',
  cooldown: 140,
  cast(ctx: CastContext) { ntr(ctx).doThorn(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const photo: Ability = {
  id: 'nature-photo',
  name: 'Photosynthesis',
  description: 'Soak up the sun and heal. The more of the arena is covered in grass, the more you heal. Your animals heal too.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { ntr(ctx).doPhoto(ownerOf(ctx)); },
};

const cows: Ability = {
  id: 'nature-cows',
  name: 'Consumerism',
  description: 'Summon 2 cows in front of you. Cows have 80 health and block shots. Once hungry they look for grass to eat; a cow that has eaten its fill finds a mate and they make a new cow. Cows starve without grass, and heal when they eat.',
  displayKey: 'R',
  cooldown: 14000,
  cast(ctx: CastContext) { ntr(ctx).doCows(ownerOf(ctx)); },
};

const wolf: Ability = {
  id: 'nature-wolf',
  name: 'Predation',
  description: 'Summon an angry red wolf. When hungry it eats a cow, killing it. When it is not hungry it terrorizes the enemy with hard bites, and runs away when its health is low. It starves without cows, and heals when it eats.',
  displayKey: 'F',
  cooldown: 16000,
  cast(ctx: CastContext) { ntr(ctx).doWolf(ownerOf(ctx)); },
};

const apocalypse: Ability = {
  id: 'nature-apocalypse',
  name: 'Natural Apocalypse',
  description: 'A ridiculous barrage of natural disasters: lightning strikes, earthquake lines that hurt anyone standing on them, and a volcano at the top of the arena that pours lava and throws magma chunks. It kills all of your plants and scalds the earth: no grass grows for 30 seconds.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { ntr(ctx).doApocalypse(ownerOf(ctx)); },
};

export const natureElement: Element = {
  id: 'nature',
  name: 'Nature',
  color: 0x5aa83c,
  emoji: '🪷',
  abilities: [thorn, photo, cows, wolf, apocalypse],
};
