import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MirrorKit } from './kits/MirrorKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): MirrorKit => ctx.kit<MirrorKit>('mirror');

/**
 * Mirror — a being of silvered glass in a gilded frame, holding an ornate hand mirror. It has no
 * attacks of its own: it fights with the enemy's. Its click re-casts the enemy's click and shatters
 * it into a fractal; Copycat steals one of their E/R/F; Mirror Alterations twist what it steals;
 * Biggest Flattery casts their own ultimate. Its dark self always stands where a reflect would land. Everything lives in
 * `MirrorKit`, which borrows the enemy's real kit through `ArenaScene.borrowElement`, the same
 * re-keying a Quantum collapse uses, so a stolen ability runs its own element's code.
 *
 * The ids are the Mirror's original ones (kept so no save or table needs a rename).
 */

const fractal: Ability = {
  id: 'mir-flare',
  name: 'Distorted Fractal',
  description: 'Cast the enemy\'s own click toward the cursor, distorted: their projectiles split, and every split-off splits again and does everything the original does. The pieces hit harder the further they have flown. A melee or area click is re-cast from the branch points of a glass fractal instead.',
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
  description: 'Shatter and reform where your dark self stands, on the opposite side of the arena. It is always on screen, mirroring your moves. The glass cuts whoever is close at both ends.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const alterations: Ability = {
  id: 'mir-swap',
  name: 'Mirror Alterations',
  description: 'The mirror opens again, offering six alterations for what you copy: a second charge, static your click arcs to, a prism that splits your click again, casting it backwards, more damage by your dark self, or a pane that returns a hit. Up to three at once.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const flattery: Ability = {
  id: 'mir-fortunes',
  name: 'Biggest Flattery',
  description: 'Use the enemy\'s own ultimate, for a little less charge than they pay. If it changes what their keys do, or has to be set up first, you have their whole kit for it. One that cannot work for a copy becomes a Grand Fractal: ten huge fractals from you and ten from your dark self.',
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
  abilities: [fractal, copycat, reflect, alterations, flattery],
};
