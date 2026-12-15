import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MirrorKit } from './kits/MirrorKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): MirrorKit => ctx.kit<MirrorKit>('mirror');

/**
 * Mirror — a being of silvered glass in a gilded frame, holding an ornate hand mirror. It has no
 * attacks of its own: it fights with the enemy's. Its click re-casts the enemy's click and shatters
 * it into a fractal; Copycat steals one of their E/R/F; Mirror Alterations twist what it steals;
 * House of Mirrors makes it their whole kit while the enemy can barely see. Everything lives in
 * `MirrorKit`, which borrows the enemy's real kit through `ArenaScene.borrowElement`, the same
 * re-keying a Quantum collapse uses, so a stolen ability runs its own element's code.
 *
 * The ids are the Mirror's original ones (kept so no save or table needs a rename).
 */

const fractal: Ability = {
  id: 'mir-flare',
  name: 'Distorted Fractal',
  description: 'Cast the enemy\'s own click toward the cursor, distorted: their projectiles split, and every split-off splits again. A melee or area click is re-cast from the branch points of a glass fractal instead.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const copycat: Ability = {
  id: 'mir-slam',
  name: 'Copycat',
  description: 'A gilded mirror shows the enemy\'s E, R and F: pick one to copy and E becomes that ability, with their kit behind it. Hold E to copy another.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const reflect: Ability = {
  id: 'mir-leech',
  name: 'Positional Reflect',
  description: 'Shatter and reform at your mirror image on the opposite side of the arena. The glass cuts whoever is close at both ends.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const alterations: Ability = {
  id: 'mir-swap',
  name: 'Mirror Alterations',
  description: 'The mirror opens again, offering six alterations for what you copy: a shorter cooldown, casting it twice, refracted copies, a reflection that casts it too, a second charge, or more damage. Up to three at once.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const house: Ability = {
  id: 'mir-fortunes',
  name: 'House of Mirrors',
  description: 'The arena becomes a house of mirrors. The enemy can only see a short way around them, among glass reflections of you. You become their whole kit, using all their abilities except Q, click included, with your alterations on every one.',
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
  abilities: [fractal, copycat, reflect, alterations, house],
};
