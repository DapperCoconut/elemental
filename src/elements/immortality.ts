import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { ImmortalityKit } from './kits/ImmortalityKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): ImmortalityKit => ctx.kit<ImmortalityKit>('immortality');

/**
 * Immortality — a golden god of infinite power who never fights in person. It floats at the top of
 * the arena, cannot be hurt, and spends POWER (400) on champions in the starry Creation screen: a
 * host (Swordsman, Archer, Gunsman, Juggernaut) and any of its mods. The champion is the body that
 * fights; when it dies the god makes another, and when a champion dies with too little power left
 * for the cheapest host, the god loses. The five slots are the current champion's abilities: the
 * tray is relabelled for each one (`ImmortalityDefs.abilityText`). Everything lives in `ImmortalityKit`.
 */

const click: Ability = {
  id: 'imm-click',
  name: 'Creation',
  description: 'Your champion\'s basic attack. Pick a champion in the Creation screen first.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const e: Ability = {
  id: 'imm-e',
  name: 'Champion E',
  description: 'Your champion\'s E ability.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const r: Ability = {
  id: 'imm-r',
  name: 'Champion R',
  description: 'Your champion\'s R ability.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const f: Ability = {
  id: 'imm-f',
  name: 'Champion F',
  description: 'Your champion\'s F ability.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const q: Ability = {
  id: 'imm-q',
  name: 'Martyrdom',
  description: 'Shine brighter and brighter, then explode. Kills this champion, but the blast hits harder the more health it had left.',
  displayKey: 'Q',
  isUltimate: true,
  // The shortest charged ultimate there is (90 points), so a champion earns it quickly.
  cooldown: 5000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const immortalityElement: Element = {
  id: 'immortality',
  name: 'Immortality',
  color: 0xffd34a,
  emoji: '👑',
  abilities: [click, e, r, f, q],
};
