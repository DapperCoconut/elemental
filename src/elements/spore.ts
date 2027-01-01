import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SporeKit } from './kits/SporeKit';
import { ownerOf } from './kits/KitModule';

const spore = (ctx: CastContext): SporeKit => ctx.kit<SporeKit>('spore');

/**
 * Spore — a living mushroom warrior. Passives: Sporefield (patches of mushrooms stand about
 * the arena) and the spore drone (a little spider-legged mushroom that plants itself and hides in the
 * field; right-click and drag to move it). Everything lives in `SporeKit`.
 */

const burst: Ability = {
  id: 'spore-burst',
  name: 'Spore Burst',
  description: 'Blast a line of spores forward. It hits instantly, leaves a trail of purple spores behind it and a bigger cloud where it strikes. A hit enemy is Shroomed: purple fog covers the field for them, and they get crazy hypno eyes.',
  displayKey: 'Click',
  cooldown: 620,
  cast(ctx: CastContext) { spore(ctx).doBurst(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const shell: Ability = {
  id: 'spore-shell',
  name: 'Shell Game',
  description: 'Your drone splits off 3 decoys and all four scuttle away in different directions, then plant themselves in the field. You can still steer the real drone while they run. Decoys have 1 HP, last 15 seconds, and pop into spores that Shroom whoever hit them. Only the real drone breathes. Needs a living drone.',
  displayKey: 'E',
  cooldown: 10000,
  cast(ctx: CastContext) { spore(ctx).doShellGame(ownerOf(ctx)); },
};

const mine: Ability = {
  id: 'spore-mine',
  name: 'Loaded Spore',
  description: 'Without a sound, plant a spore mine with a glowing orange cap under your feet. Under a mushroom, only a faint glow gives it away. An enemy who steps on it sets off a damaging cloud of spores that Shrooms them.',
  displayKey: 'R',
  cooldown: 6500,
  cast(ctx: CastContext) { spore(ctx).doMine(ownerOf(ctx)); },
};

const decompose: Ability = {
  id: 'spore-decompose',
  name: 'Decompose',
  description: 'A green aura rises from you and threads of mycelium reach out to your drone: you heal over time for as long as the drone lives. When it dies, the healing ends. A new drone comes out 12 seconds after one dies. Needs a living drone.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { spore(ctx).doDecompose(ownerOf(ctx)); },
};

const sporefield: Ability = {
  id: 'spore-field',
  name: 'Shroom in a Sporefield',
  description: 'Become fully infected: you turn into part of the sporefield and cannot move, attack or be hurt. A thick purple cloud chokes the enemy for damage over time, harder the longer it lasts. It only ends when your drone is killed. Needs a living drone.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 32000,
  cast(ctx: CastContext) { spore(ctx).doSporefield(ownerOf(ctx)); },
};

export const sporeElement: Element = {
  id: 'spore',
  name: 'Spore',
  color: 0x9a5cc8,
  emoji: '🍄',
  abilities: [burst, shell, mine, decompose, sporefield],
};
