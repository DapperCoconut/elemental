import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { VoidKit } from './kits/VoidKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): VoidKit => ctx.kit<VoidKit>('void');

/**
 * Void — a being of dark energy that cannot be hurt. Its crystal stands on its own side of the arena in a pool of
 * goop and takes every hit meant for it, and it defends that crystal like a tower defence: enemy shots pay remnant
 * when they are killed, and remnant calls dark fish to stand guard. Everything lives in `VoidKit`.
 */

const slash: Ability = {
  id: 'void-slash',
  name: 'Abyss Slash',
  description: 'Slash a dark sickle in front of you. It does small damage to enemies and cuts into any shot it touches.',
  displayKey: 'Click',
  cooldown: 380,
  cast(ctx: CastContext) { kit(ctx).doSlash(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const awaken: Ability = {
  id: 'void-awaken',
  name: 'Awaken',
  description: 'Call the fish of your chosen sigil where you stand. It guards your crystal by killing enemy shots. You must be standing in your crystal\'s goop, and it costs the sigil\'s remnant. Right-click changes sigil; hold E to pick one from a ring. Choose your four sigils on the customize screen.',
  displayKey: 'E',
  cooldown: 150,
  cast(ctx: CastContext) { kit(ctx).doAwaken(ownerOf(ctx)); },
};

const cloak: Ability = {
  id: 'void-cloak',
  name: 'Void Cloak',
  description: 'Move 40% faster for 4 seconds, leaving a trail of shadow behind you. The trail slows and lightly hurts enemies, and does the same to their shots.',
  displayKey: 'R',
  cooldown: 11000,
  cast(ctx: CastContext) { kit(ctx).doCloak(ownerOf(ctx)); },
};

const age: Ability = {
  id: 'void-age',
  name: 'Age of Destruction',
  description: 'Hold F: your mouth opens into a mess of black tentacles and sprays a stream of remnant at the cursor. It hits hard and eats shots, but burns 14 remnant a second.',
  displayKey: 'F',
  cooldown: 700,
  cast(ctx: CastContext) { kit(ctx).doAge(ownerOf(ctx)); },
};

const sea: Ability = {
  id: 'void-sea',
  name: 'Primordial Sea',
  description: 'A sea of starry void goo floods the arena. The first wave throws the enemy to the far side from your crystal, and in the sea they can barely move. Every fish you have placed leaves its post and swims for them; one that gets there destroys itself and hits hard. The enemy has to kill them first. Fish still alive when the sea drains go back to their posts.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doSea(ownerOf(ctx)); },
};

export const voidElement: Element = {
  id: 'void',
  name: 'Void',
  color: 0x3a1a5c,
  emoji: '🕳️',
  abilities: [slash, awaken, cloak, age, sea],
};
