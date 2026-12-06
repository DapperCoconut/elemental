import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { StoneKit } from './kits/StoneKit';
import { ownerOf } from './kits/KitModule';

const stn = (ctx: CastContext): StoneKit => ctx.kit<StoneKit>('stone');

/**
 * Stone — an ancient shaman covered in stony runes. Curses, runestones, a voodoo pin and the
 * Ancients' lightning. Everything lives in `StoneKit`.
 */

const sail: Ability = {
  id: 'stone-sail',
  name: 'Sailing Stone',
  description: 'Cast out a cone of repulsing purple energy. Enemies hit are pushed back and cursed: a third of their projectiles turn into big purple cursed shots that heal you instead of hurting you. Runestones it hits lurch forward and ram whoever is in the way.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { stn(ctx).doSail(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const rune: Ability = {
  id: 'stone-rune',
  name: 'Summon Rune',
  description: 'Summon a runestone at the cursor, impaling anyone standing there. Projectiles that hit a runestone charge it (cursed shots pass through). Fully charged, it detonates in a cursing blast that damages foes and heals you for a good chunk.',
  displayKey: 'E',
  cooldown: 4500,
  cast(ctx: CastContext) { stn(ctx).doRune(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const pin: Ability = {
  id: 'stone-pin',
  name: 'Voodoo Pin',
  description: 'Launch a pin forward; it passes through runestones. If it hits an enemy it makes a voodoo doll of them. Whatever hurts the doll hurts them too, until the doll has taken 35 damage and shatters.',
  displayKey: 'R',
  cooldown: 10000,
  cast(ctx: CastContext) { stn(ctx).doPin(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const awaken: Ability = {
  id: 'stone-awaken',
  name: 'Awaken',
  description: 'Every one of your runestones grows purple spikes that pierce nearby enemies for good damage.',
  displayKey: 'F',
  cooldown: 9000,
  cast(ctx: CastContext) { stn(ctx).doAwaken(ownerOf(ctx)); },
};

const call: Ability = {
  id: 'stone-call',
  name: 'Call of the Ancients',
  description: 'Dark shadows gather as Norse glyphs cover the enemy\'s whole screen. After 2 seconds lightning strikes every runestone and they detonate in explosive blasts — far stronger the more they were charged.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { stn(ctx).doCall(ownerOf(ctx)); },
};

export const stoneElement: Element = {
  id: 'stone',
  name: 'Stone',
  color: 0x8a857d,
  emoji: '🗿',
  abilities: [sail, rune, pin, awaken, call],
};
