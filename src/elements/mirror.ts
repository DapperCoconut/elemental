import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MirrorKit } from './kits/MirrorKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): MirrorKit => ctx.kit<MirrorKit>('mirror');

/**
 * Mirror — a fragile, cracked being of glass with metal highlights and a dark bone flute. It has
 * only a quarter of the usual health, but death does not keep it down: it shatters, walks the
 * colour-inverted mirror realm as an invisible black ghoul, and the great mirror at the top of the
 * arena oozes black goo down to its shards until it reforms (three times a game). Every slot has
 * a ghoul version, shown on the tray while it is a ghoul (`MIRROR_GHOUL_TEXT`). Everything lives in
 * `MirrorKit`.
 */

export interface MirrorFormText { name: string; description: string }

/** What each slot does in ghoul form; the tray swaps to these while the Mirror is a ghoul. */
export const MIRROR_GHOUL_TEXT: Record<string, MirrorFormText> = {
  'mir-flare': {
    name: 'Black Claws',
    description: 'Slash forward with blackened claws. The enemy can see the claws, even when they cannot see you.',
  },
  'mir-slam': {
    name: 'Screech',
    description: 'Let out a horrific screech. Nearby enemies are jumpscared and flee in an unstoppable retreat for a few seconds.',
  },
  'mir-leech': {
    name: 'Corrupted Reflections',
    description: 'Three black, corrupted copies of the enemy encircle them. Each creeps closer while it is not looked at and backs off while it is. One that reaches them bites.',
  },
  'mir-swap': {
    name: 'Shard Storm',
    description: 'Pull the glass shards of your body to where your ghoul is, shredding every enemy on the way. You will reform wherever the shards rest.',
  },
  'mir-fortunes': {
    name: 'Bad Fortunes',
    description: 'As Bad Fortunes, and your ghoul crawls out through the mirror to hunt the enemy in the real world (seen, but still untouchable) until you reform.',
  },
};

const flare: Ability = {
  id: 'mir-flare',
  name: 'Beyond Flare',
  description: 'Blow into your bone flute: a pool of light-swallowing shadow opens at your cursor, and dark claws slash at any enemy standing in it. During Bad Fortunes, your click commands the monstrosities instead.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const slam: Ability = {
  id: 'mir-slam',
  name: 'Shatter Slam',
  description: 'Slam a fist into the ground, shattering the floor itself. A black hand reaches out of the crack to drag the nearest enemy in; they must spam Space to escape. If they fail, they are pulled into the pitch-dark mirror realm with only a flashlight, hunted by toothy creatures that light drives off, and you become a ghoul to hunt them until they find the exit mirror.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const leech: Ability = {
  id: 'mir-leech',
  name: 'Soul Leech',
  description: 'Launch a black leech that feasts on the enemy\'s soul, then crawls back to you. Pick it up for a dose of their soul (their reflection blurs as their soul drains). Hold R to inject a dose: for a few seconds you become a shadow of their element, with all of their abilities.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const swap: Ability = {
  id: 'mir-swap',
  name: 'Mirrored Positioning',
  description: 'Shatter, and reform at the exact mirror image of where you stood (across the middle of the arena). The glass cuts whoever is close at both ends.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const fortunes: Ability = {
  id: 'mir-fortunes',
  name: 'Bad Fortunes',
  description: 'The great mirror shatters. Toothy grinners and three other kinds of monstrosity pour out of it while black goo floods the arena, dragging at enemy legs. For the duration your click commands the monstrosities where to attack.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const mirrorElement: Element = {
  id: 'mirror',
  name: 'Mirror',
  color: 0x9aa7b8,
  emoji: '🪞',
  abilities: [flare, slam, leech, swap, fortunes],
};
