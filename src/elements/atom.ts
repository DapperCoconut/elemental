import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AtomKit } from './kits/AtomKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): AtomKit => ctx.kit<AtomKit>('atom');

/**
 * Atom — a fighter who is an atom, and whose size is its whole kit. Its passive, Massive: hold space
 * to grow (slower, bigger, tougher); Cut Down (E) halves it. Every other slot is a different ability
 * when small, medium or large — the tray renames itself as the size changes. Everything lives in
 * `AtomKit` (`ATOM_TEXT` holds the per-size names).
 */

const click: Ability = {
  id: 'atom-click',
  name: 'Dash Cut / Electron Shells / Slam',
  description: 'Small: dash forward cutting everyone you pass, then slash in front of you. Medium: add an electron to your shells (2, 8, 18, like a real atom); one that touches an enemy hits them and is used up. Large: slam the ground around you. Passive — Massive: hold space to grow — slower and bigger, but you take less damage.',
  displayKey: 'Click',
  cooldown: 1000,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const cut: Ability = {
  id: 'atom-cut',
  name: 'Cut Down',
  description: 'Shrink to half your size, shedding chunks of yourself that fly off in every direction and hit enemies. The more you lose, the more chunks.',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx: CastContext) { kit(ctx).doCut(ownerOf(ctx)); },
};

const r: Ability = {
  id: 'atom-r',
  name: 'Muscle Tear / Bond / Clobber',
  description: 'Small — Muscle Tear: dash; whoever you hit is shredded from every side and part of their health turns frail (blood red, takes 50% more). Medium — Bond: bond a new atom (and any dropped one nearby) that orbits and rams; single, double or triple bond by size. Large — Clobber: smack forward to stun, slow and swell their hitbox.',
  displayKey: 'R',
  cooldown: 8000,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const f: Ability = {
  id: 'atom-f',
  name: 'Atom Slip / Fluorine Drain / Consume',
  description: 'Small — Atom Slip: 4s tiny, camera in, the game slowed. Medium — Fluorine Drain: dash; each enemy hit gives 3 electrons and turns Unstable (takes more damage, your electrons home in). Large — Consume: swallow whoever you bite; acid hurts them and their hits on you do 20%.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const q: Ability = {
  id: 'atom-q',
  name: 'Invade / Atomic Split / Super-Size Me',
  description: 'Small — Invade: jump inside an enemy and cut their heart and vessels; sever them all for a huge payout. Medium — Atomic Split: a laser splits you in two with a big explosion; your other half copies your attacks (recast to recombine). Large — Super-Size Me: fill the arena and smash everyone into the walls.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const atomElement: Element = {
  id: 'atom',
  name: 'Atom',
  color: 0x4fc3ff,
  emoji: '⚛️',
  abilities: [click, cut, r, f, q],
};
