import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SpliceKit } from './kits/SpliceKit';
import { ownerOf } from './kits/KitModule';

/**
 * Splice (element id `quantum` — kept from when this element was Quantum, so no save migrates).
 *
 * Splice fights with two sets of five. Its own five, below, and the loadout's five: each key
 * carrying one entangled element's ability for that key, chosen on the customization page
 * (`QuantumLoadout.ts`, routed by `QuantumKit.routeInput`). Right click flips the keys between
 * the two sets; the tray shows both, every card cut in half.
 *
 * Passive (whichever set is live): the first bullet that would hit you every 8 seconds finds you
 * split in half around it, and passes through.
 *
 * Everything else is a cut — and the domination zone (E) makes every cut bigger. See
 * `kits/SpliceKit.ts`.
 */

const kit = (ctx: CastContext): SpliceKit => ctx.kit<SpliceKit>('quantum');

const slash: Ability = {
  id: 'splice-slash',
  name: 'Splice',
  description: 'Drag the mouse to draw a slash and let go to cut along it, dealing true damage to everyone it crosses. Inside your domination zone the cut runs right across the whole zone and hits harder.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { kit(ctx).doSlash(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const domination: Ability = {
  id: 'splice-domination',
  name: 'Domination Zone',
  description: 'Mark a large green circle of domination at your mouse. Inside it you hit harder, move faster, every Splice ability is stronger, and your dodge teleports you to your mouse (if your mouse is inside it too). Casting again moves the circle.',
  displayKey: 'E',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doZone(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const divide: Ability = {
  id: 'splice-divide',
  name: 'Area Divide',
  description: 'Make up to 4 cuts by dragging. If they close a shape, that piece of the floor is lifted into the sky: click it, then click where it should fall to slam down for area damage that grows with its size. Cuts that close nothing stay on the ground and hurt foes who cross them. In your domination zone the cuts are far longer, and the lifted piece tears up every enemy summon or building on it, each one making the slam stronger.',
  displayKey: 'R',
  cooldown: 14000,
  cast(ctx: CastContext) { kit(ctx).doDivide(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const graft: Ability = {
  id: 'splice-graft',
  name: 'Graft',
  description: 'Cut a slash at your mouse. Every enemy summon, turret or building it touches is grafted onto your side and fights for you from then on. Your own summons that it touches are grafted too, gaining health and damage (up to twice). Standing in your domination zone, it grafts everything inside the whole zone at once.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { kit(ctx).doGraft(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const millionCuts: Ability = {
  id: 'splice-cuts',
  name: 'Death by a Million Cuts',
  description: 'For 5 seconds a storm of slashes fills the area around you, cutting every enemy inside it over and over. You move slowly, but your dodge teleports you to your mouse. Cast inside your domination zone, the storm fills the entire zone instead.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 32000,
  cast(ctx: CastContext) { kit(ctx).doCuts(ownerOf(ctx)); },
};

export const quantumElement: Element = {
  id: 'quantum',
  name: 'Splice',
  color: 0x5dff8a,
  emoji: '✂️',
  abilities: [slash, domination, divide, graft, millionCuts],
};
