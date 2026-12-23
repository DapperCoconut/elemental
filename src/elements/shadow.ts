import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { ShadowKit } from './kits/ShadowKit';

/**
 * Shadow — remade 2026-12-18 onto the kit registry (`kits/ShadowKit.ts`). Every hit fills the
 * victim's purple shadow bar: a bigger hitbox, less damage dealt, longer stuns, and at a full bar
 * their own shadow wakes and hunts them.
 */
const kit = (ctx: CastContext): ShadowKit => ctx.kit<ShadowKit>('shadow');

const abyssClaw: Ability = {
  id: 'shd-claw',
  name: 'Abyss Claw',
  description: 'Throw a shadowy hand: 12 dmg and 12% shadow. Whoever it catches is hauled slowly toward your cursor for a moment — they can still fight back.',
  displayKey: 'Click',
  cooldown: 750,
  cast(ctx: CastContext) {
    kit(ctx).doClaw(ownerOf(ctx), ctx.targetX, ctx.targetY);
  },
};

const constructTrap: Ability = {
  id: 'shd-trap',
  name: 'Construct Trap',
  description: 'Plant your feet for 1s (you cannot move; E again cancels) to build the trap picked on your dial (bottom right — scroll or click to turn it). Enemies cannot see traps. Snap: 22 dmg + a long stun. Plume: 16 dmg blast and a mist that pours in shadow. Venom: wider; a poison that ticks small damage and lots of shadow. Up to 4 at once.',
  displayKey: 'E',
  cooldown: 3500,
  cast(ctx: CastContext) {
    kit(ctx).doTrap(ownerOf(ctx), ctx.casterX, ctx.casterY);
  },
};

const blightBomb: Ability = {
  id: 'shd-blight',
  name: 'Blight Bomb',
  description: 'Launch a bomb that sticks to whoever it hits. Press R again to detonate: 16 dmg and Shadow Sickness for 3s — their shadow stops fading, shadow they gain is doubled, and your traps hit them twice as hard.',
  displayKey: 'R',
  cooldown: 8000,
  cast(ctx: CastContext) {
    kit(ctx).doBlight(ownerOf(ctx), ctx.targetX, ctx.targetY);
  },
};

const darkLantern: Ability = {
  id: 'shd-lantern',
  name: 'Dark Lantern',
  description: 'Plant a crooked post with a black-light lantern for 8s (2 at most). Its light feeds shadow to enemies inside; anyone at half a bar or more burns in purple flames, hotter the more shadow they carry.',
  displayKey: 'F',
  cooldown: 6000,
  cast(ctx: CastContext) {
    kit(ctx).doLantern(ownerOf(ctx), ctx.targetX, ctx.targetY);
  },
};

const weDieInTheDark: Ability = {
  id: 'shd-dark',
  name: 'We Die in the Dark',
  description: 'For 10s the floor drowns in purple cloud: a minesweeper board for the enemy. Their steps uncover tiles, and purple numbers tell how many mines are near. You can see the mines. Each one blasts for 30 dmg and 25% shadow.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) {
    kit(ctx).doDark(ownerOf(ctx));
  },
};

export const shadowElement: Element = {
  id: 'shadow',
  name: 'Shadow',
  color: 0x330044,
  emoji: '🌑',
  abilities: [abyssClaw, constructTrap, blightBomb, darkLantern, weDieInTheDark],
};
