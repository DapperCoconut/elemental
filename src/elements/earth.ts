import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { EarthKit } from './kits/EarthKit';

/**
 * Earth (reworked 2026-12-20). Every cast hands off to `EarthKit` (a registered kit), which also
 * owns the shield: a standing plate facing your aim, with its own health, that grows back
 * after it breaks.
 */
const kit = (ctx: CastContext): EarthKit => ctx.kit<EarthKit>('earth');

const bash: Ability = {
  id: 'bash',
  name: 'Bash',
  description: 'Hold to charge, release to dash: shield hit = 30-45 dmg (stab 15-30 if shieldless), rock launch if aimed at a rock. Full charge stuns on hit',
  displayKey: 'Click',
  cooldown: 1400,
  cast(ctx) { kit(ctx).doBash(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shieldStrike: Ability = {
  id: 'shield-strike',
  name: 'Shield Strike',
  description: 'Throw your shield forward. It hits harder the more health it has and smashes shots out of the air. It grows back like a broken one.',
  displayKey: 'E',
  cooldown: 4000,
  cast(ctx) { kit(ctx).doStrike(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const rockDance: Ability = {
  id: 'rock-dance',
  name: 'Rock Dance',
  description: '4 orbiting rocks (8 dmg each, 0.5s cd). Bash a rock to launch it (40 dmg + 3s stun)',
  displayKey: 'R',
  cooldown: 12000,
  cast(ctx) { kit(ctx).doRocks(ownerOf(ctx)); },
};

const bullRush: Ability = {
  id: 'bull-rush',
  name: 'Bull Rush',
  description: 'Charge forward like a sliding boulder. Steers wide; only an enemy (38 dmg) or a wall stops you.',
  displayKey: 'F',
  cooldown: 9000,
  cast(ctx) { kit(ctx).doRush(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const titan: Ability = {
  id: 'earth-titan',
  name: 'Titan',
  description: 'Become a stone titan bigger than the arena for 18s: untouchable, with five huge attacks of its own.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 110000,
  cast(ctx) { kit(ctx).doTitan(ownerOf(ctx)); },
};

export const earthElement: Element = {
  id: 'earth',
  name: 'Earth',
  color: 0x887755,
  emoji: '🪨',
  abilities: [bash, shieldStrike, rockDance, bullRush, titan],
};
