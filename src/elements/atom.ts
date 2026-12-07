import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AtomKit } from './kits/AtomKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): AtomKit => ctx.kit<AtomKit>('atom');

/**
 * Atom — a fighter who is an atom. Its passive, Atomic Manipulation, sets its size with the scroll
 * wheel (or ↑/↓): bigger means harder-hitting electrons on a tighter orbit, smaller means weaker
 * ones on a wide orbit. Everything lives in `AtomKit`.
 */

const electron: Ability = {
  id: 'atom-electron',
  name: 'Electron Attraction',
  description: 'Summon an electron that orbits you the way electrons orbit an atom (8 at most). An electron that touches an enemy hits them and is used up. The bigger you are, the harder they hit and the tighter they orbit; the smaller, the weaker and wider. Passive — Atomic Manipulation: scroll (or ↑/↓) to change your size.',
  displayKey: 'Click',
  cooldown: 380,
  cast(ctx: CastContext) { kit(ctx).doElectron(ownerOf(ctx)); },
};

const chaos: Ability = {
  id: 'atom-chaos',
  name: 'Subatomic Chaos',
  description: 'Launch an atom with four orbiting electrons. It drifts and bounces about, and anyone can shove it. Its electrons hit enemies and are used up; when the last is gone the atom collapses in a blast. Launch one into another atom for a bigger explosion.',
  displayKey: 'E',
  cooldown: 3200,
  cast(ctx: CastContext) { kit(ctx).doChaos(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const fluorine: Ability = {
  id: 'atom-fluorine',
  name: 'Fluorine Drain',
  description: 'Pull out a fluorine atom and rip one electron off every atom in a cone in front of you — and out of every enemy in it. The electrons fly to you and orbit you until used. An atom drained bare blows up for you.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doFluorine(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const bond: Ability = {
  id: 'atom-bond',
  name: 'Bondsmith',
  description: 'Bond a nearby atom to you. It swings round you, smashing into enemies, until the bond takes enough damage to break or the atom runs out of electrons and explodes.',
  displayKey: 'F',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doBond(ownerOf(ctx)); },
};

const intrusion: Ability = {
  id: 'atom-intrusion',
  name: 'Intrusion',
  description: 'Shrink down and jump into an enemy for 8 seconds. Inside their body, move with WASD among their atoms: stealing electrons or bare atoms hurts them now, and throwing stolen electrons (click) blows their atoms up — those explosions hit them all at once when you leave.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doIntrusion(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const atomElement: Element = {
  id: 'atom',
  name: 'Atom',
  color: 0x4fc3ff,
  emoji: '⚛️',
  abilities: [electron, chaos, fluorine, bond, intrusion],
};
