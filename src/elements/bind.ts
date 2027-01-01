import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { BindKit } from './kits/BindKit';
import { ownerOf } from './kits/KitModule';

/**
 * Bind — something in chains, born under a curse, that ties everything to everything else: souls to itself, enemies to
 * its own footsteps, and at the last its own wounds to whoever made them. The whole simulation lives in `BindKit`.
 */
const kit = (ctx: CastContext): BindKit => ctx.kit<BindKit>('bind');

const daggers: Ability = {
  id: 'bind-daggers',
  name: 'Chainbound Daggers',
  description: 'Throw a dagger with a short chain trailing behind it, for 11 damage. Daggers that reach a wall stick there for 5 seconds and spit chain fragments at the enemy. Right click detonates every dagger you have out, flying or stuck, into a shotgun spray of sharp chain fragments.',
  displayKey: 'Click',
  cooldown: 380,
  cast(ctx: CastContext) { kit(ctx).doDaggers(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const link: Ability = {
  id: 'bind-link',
  name: 'Soul Link',
  description: 'Link yourself to the soul nearest your cursor. Hits you take are cut by 30%, and what is left is split between you and the soul. You heal while the link lasts, and the soul fades away as you do. Aim at one of your Chain Claws instead to be pulled straight to it.',
  displayKey: 'E',
  cooldown: 3000,
  cast(ctx: CastContext) { kit(ctx).doLink(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const claw: Ability = {
  id: 'bind-claw',
  name: 'Chain Claw',
  description: 'Hang a claw from the top of the screen at your cursor for 8 seconds. Touch it to grab hold, then click to launch yourself toward your cursor. An enemy who touches it is trapped for 3 seconds, barely able to struggle.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doClaw(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const flog: Ability = {
  id: 'bind-flog',
  name: 'Positional Bind',
  description: 'Whip forward with a flog for 20 damage. Everyone it hits is bound to your movement for 4 seconds: when you move, they move the same way. While bound they carry your curse as well.',
  displayKey: 'F',
  cooldown: 10000,
  cast(ctx: CastContext) { kit(ctx).doFlog(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const final: Ability = {
  id: 'bind-final',
  name: 'Final Bind',
  description: 'Tie a great red cord of blood to the enemy nearest your cursor for 6 seconds. Any damage you would take is dealt to them instead.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doFinal(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const bindElement: Element = {
  id: 'bind',
  name: 'Bind',
  color: 0xe0b743,
  emoji: '⛓️',
  abilities: [daggers, link, claw, flog, final],
};
