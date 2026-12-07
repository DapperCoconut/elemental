import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { GlassKit } from './kits/GlassKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): GlassKit => ctx.kit<GlassKit>('glass');

/**
 * Glass — a true glass cannon: a mosaic of many colours with shards drifting round it. It spends
 * the fight building power — weapons forged and hung at its back, health tempered hard — and then
 * spends all of it in one rush with Glorious Purpose. Everything lives in `GlassKit`.
 */

const blow: Ability = {
  id: 'glass-blow',
  name: 'Glass Blow',
  description: 'Blow a random glass shape (ball, cone, vase, star…) over half a second, then launch it forward. When it hits an enemy or a wall it splits into 3 shards flying out evenly in every direction. During Glorious Purpose your click swings your weapons instead.',
  displayKey: 'Click',
  cooldown: 120,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const forge: Ability = {
  id: 'glass-forge',
  name: 'Forge',
  description: 'Blow a random glass weapon over 2 seconds: a Dagger (a barrage of slashes), a Blade (a long ranged slash) or a Mace (an area slam). Each weapon holds 3 attacks before it shatters, and you can carry 3. Weapons are only swung during Glorious Purpose.',
  displayKey: 'E',
  cooldown: 4500,
  cast(ctx: CastContext) { kit(ctx).doForge(ownerOf(ctx)); },
};

const temper: Ability = {
  id: 'glass-temper',
  name: 'Temper',
  description: 'Set yourself ablaze with a refining fire for 5 seconds, turning 5 health a second into tempered health. Tempered health resists damage, and no single hit can take more than 20 of it.',
  displayKey: 'R',
  cooldown: 15000,
  cast(ctx: CastContext) { kit(ctx).doTemper(ownerOf(ctx)); },
};

const defenestrate: Ability = {
  id: 'glass-defenestrate',
  name: 'Defenestrate',
  description: 'Launch forward. An enemy you hit is grabbed and thrown through the arena wall, which shatters like glass. After a moment away they fall back into the arena with two glass shards embedded in them. Each shard makes them take 5% more damage, with no limit and no end.',
  displayKey: 'F',
  cooldown: 11000,
  cast(ctx: CastContext) { kit(ctx).doDefenestrate(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const purpose: Ability = {
  id: 'glass-purpose',
  name: 'Glorious Purpose',
  description: 'For 8 seconds, move much faster but take more damage. Your click swings your glass weapons in turn (punches when you have none). Every hit you take sprays sharp glass shards, and each weapon that shatters becomes shards orbiting you, stabbing enemies.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doPurpose(ownerOf(ctx)); },
};

export const glassElement: Element = {
  id: 'glass',
  name: 'Glass',
  color: 0x7fd8d0,
  emoji: '🪟',
  abilities: [blow, forge, temper, defenestrate, purpose],
};
