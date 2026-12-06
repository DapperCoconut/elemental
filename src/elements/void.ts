import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { VoidKit } from './kits/VoidKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): VoidKit => ctx.kit<VoidKit>('void');

/**
 * Void — a being of dark energy that cannot be hurt by normal means. Passive: Dark Domain (a shadow
 * crystal at the top of the arena takes every hit meant for the Void user, and its shadow slows
 * enemies by 75% and enemy shots by 90%). Everything lives in `VoidKit`.
 */

const shard: Ability = {
  id: 'void-shard',
  name: 'Hollow Shards',
  description: 'Fire fast black shards. A hit hollows out part of the enemy\'s health (the purple slice of their bar) instead of hurting them straight away. Hollow drains into real damage, 40% of it per second, but not while they stand in your crystal\'s shadow, where shards also hollow half again as much. Hollow can\'t be healed or shielded. Right-click to Collapse: all of it lands at once for +40% (4s cooldown). If the hollow is as big as their remaining health, their bar cracks, and Collapse kills. Shards that pass through your Voided Kin heal them a little.',
  displayKey: 'Click',
  cooldown: 220,
  cast(ctx: CastContext) { kit(ctx).doShard(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const horn: Ability = {
  id: 'void-horn',
  name: 'Void Horn',
  description: 'Hold E and pick an ancient void creature from the circle. They attack projectiles, not the enemy: every hit strips a shot\'s damage (watch its purple bar) until it has none left and vanishes. Squid: perfect-aim ink bullets, medium range. Cluster: a shotgun cone of flowing orange shots, short range, huge damage. Wanderer: a charged hitscan blast, very long range, slow. Legion: a minigun that has to spin up, medium range. Up to two at once; each stays 18 seconds. Tap E to summon your last pick again.',
  displayKey: 'E',
  cooldown: 14000,
  cast(ctx: CastContext) { kit(ctx).doHorn(ownerOf(ctx)); },
};

const saw: Ability = {
  id: 'void-saw',
  name: 'Shadow Saw',
  description: 'A black buzzsaw follows you for 6 seconds, cutting enemies it touches many times a second and hollowing them a little. You move a bit faster while it spins, and your Voided Kin creatures it passes near speed up.',
  displayKey: 'R',
  cooldown: 11000,
  cast(ctx: CastContext) { kit(ctx).doSaw(ownerOf(ctx)); },
};

const repulse: Ability = {
  id: 'void-repulse',
  name: 'Repulse',
  description: 'A blast of dark energy bursts from your crystal, throwing every enemy near it far away and blasting nearby projectiles back the way they came.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) { kit(ctx).doRepulse(ownerOf(ctx)); },
};

const kin: Ability = {
  id: 'void-kin',
  name: 'Voided Kin',
  description: 'The crystal awakens: it can\'t be hurt for 6 seconds and sends out a giant void blast that knocks the enemy\'s soul out, to a white crystal at the far end of the arena. The crystal opens into a portal and void creatures march from it to the soul: Walkers (medium health and speed), Flyers (fast, fragile) and one Titan (huge health, slow). The enemy has to kill them first: creatures that reach the soul attack it, and that hurts the enemy. While their soul is out, hollow drains half as fast.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doKin(ownerOf(ctx)); },
};

export const voidElement: Element = {
  id: 'void',
  name: 'Void',
  color: 0x3a1a5c,
  emoji: '🕳️',
  abilities: [shard, horn, saw, repulse, kin],
};
