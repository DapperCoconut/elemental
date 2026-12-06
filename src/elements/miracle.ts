import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MiracleKit } from './kits/MiracleKit';
import { ownerOf } from './kits/KitModule';

const mrc = (ctx: CastContext): MiracleKit => ctx.kit<MiracleKit>('miracle');

/**
 * Miracle — a white being with golden eyes held shut, hung about with floating golden ornaments. It
 * wins on luck pushed to the extreme, and never needs to open its eyes. Everything lives in `MiracleKit`.
 */

const fortune: Ability = {
  id: 'miracle-fortune',
  name: 'Undeniable Fortune',
  description: 'Release a burst of angelic white energy around you. It deals no damage itself, but enemy projectiles it touches begin to glow white. A glowing shot still flies on as normal and can still hit you — but if it reaches a wall it rebounds onto the enemy, and never misses.',
  displayKey: 'Click',
  cooldown: 900,
  cast(ctx: CastContext) { mrc(ctx).doFortune(ownerOf(ctx)); },
};

const twice: Ability = {
  id: 'miracle-twice',
  name: 'Never Twice',
  description: 'A yellow circle appears at your cursor and wanders about. After 2 seconds lightning strikes it. If the strike hits an enemy, a second strike lands on the same spot 2 seconds later with twice the radius.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { mrc(ctx).doTwice(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const tunnel: Ability = {
  id: 'miracle-tunnel',
  name: 'Quantum Tunnel',
  description: 'Teleport a good distance toward your cursor, straight through anything in the arena (but not out of it). A white aura lingers along the path: enemy projectiles that cross it begin to glow, as with Undeniable Fortune.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { mrc(ctx).doTunnel(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const combust: Ability = {
  id: 'miracle-combust',
  name: 'Spontaneous Combustion',
  description: 'Only usable after 3 seconds without taking damage. The enemy begins to glow, then explodes — damaging them and bursting them into tiny pieces, each with its own hitbox. Hit the pieces before they recombine and the enemy can move again.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { mrc(ctx).doCombust(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const hail: Ability = {
  id: 'miracle-hailmary',
  name: 'Hail Mary',
  description: 'Only usable at 50 health or less. Fly to the top of the screen on angel wings, invincible but unable to attack, and bombard the enemy with a laser while you both race to click eyes — golden for you, red for them. Win and the beam consumes them for 80 damage; lose and you descend and the fight goes on.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { mrc(ctx).doHailMary(ownerOf(ctx)); },
};

export const miracleElement: Element = {
  id: 'miracle',
  name: 'Miracle',
  color: 0xf4eedc,
  emoji: '😇',
  abilities: [fortune, twice, tunnel, combust, hail],
};
