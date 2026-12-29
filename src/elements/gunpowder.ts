import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { GunpowderKit } from './kits/GunpowderKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): GunpowderKit => ctx.kit<GunpowderKit>('gunpowder');

/**
 * Gunpowder — a Napoleonic line infantryman (revamped 2026-12-14). One musket and a five-second
 * reload, a powder-coating butt-stroke, a mortar battery, a field cannon and a whole firing line
 * made of powder. Passive Self-Destruct: death lights the fuse instead of ending the fight.
 * Everything lives in `GunpowderKit` (a registered kit).
 */

export const GUNPOWDER_SELF_DESTRUCT_TEXT =
  'Self-Destruct (passive): dying does not kill you — you glow white-hot and cannot move, then explode in a huge radius for 50 damage. If that kills the enemy, you win. If it does not, you still die.';

const fire: Ability = {
  id: 'gunpowder-fire',
  name: 'Fire!',
  description: 'Fire a high-power musket ball (30 dmg) that pierces through everything in its path, in a cloud of smoke. Then you must reload — 5 whole seconds. While reloading, click to thrust your bayonet (12 dmg, close range); each thrust sets the reload back 0.7s.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const powderSlam: Ability = {
  id: 'gunpowder-powder-slam',
  name: 'Powder Slam',
  description: 'Lunge forward and slam the butt of your musket: 8 dmg, stuns for 1.5s and coats the enemy in powder for 6s. A powdered enemy explodes whenever an attack hits them — 18 dmg in a huge radius (at most every 0.7s). Slam into a wall and it explodes (14 dmg), launching you backwards.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const mortarBattery: Ability = {
  id: 'gunpowder-mortar-battery',
  name: 'Mortar Battery',
  description: 'Set down a Napoleonic mortar that lobs a bomb at your cursor (22 dmg blast) after a short delay, then keeps firing at that same spot every 8s by itself. Up to 3 mortars; they never fade (a 4th replaces the oldest). Hold R to re-aim every mortar at your cursor for its next shot — this puts R on a 16s cooldown.',
  displayKey: 'R',
  cooldown: 3500,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const cannonBarrage: Ability = {
  id: 'gunpowder-cannon-barrage',
  name: 'Cannon Barrage',
  description: 'Roll out a Napoleonic field cannon that turns to follow your cursor. While it is out, click to fire it: a roundshot that flies in a straight line, dealing 34 dmg, knocking enemies back and piercing everything. The cannon disappears 3s after it fires.',
  displayKey: 'F',
  cooldown: 11000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const fireAtWill: Ability = {
  id: 'gunpowder-fire-at-will',
  name: 'Fire at Will!',
  description: 'Throw clouds of gunpowder around you that coalesce into 8 powder soldiers, 4 on each side, each with a musket. They all fire toward your cursor at once (10 dmg each, not perfectly accurate), then explode 3s later (16 dmg each). If your cannon is on the field, one soldier mans it and fires it too.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const gunpowderElement: Element = {
  id: 'gunpowder',
  name: 'Gunpowder',
  color: 0x440066,
  emoji: '💀',
  abilities: [fire, powderSlam, mortarBattery, cannonBarrage, fireAtWill],
};
