import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { ForsakeKit } from './kits/ForsakeKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): ForsakeKit => ctx.kit<ForsakeKit>('forsake');

/**
 * Forsake — a knight in dark infernal armour with goat horns and a huge dark drill. Core of Hell:
 * with a Forsake in the match the whole arena floor can be dug, deeper and redder, and enemies
 * standing in the deep are crushed by the pressure. Everything lives in `ForsakeKit`.
 */

const drill: Ability = {
  id: 'forsake-drill',
  name: 'Infernal Drill',
  description: 'Hold to rev your drill, release to drill whatever is in front of you with constant damage. The longer you rev, the longer it drills. Drilling digs into the ground under you.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const dynamite: Ability = {
  id: 'forsake-dynamite',
  name: 'Dynamite',
  description: 'Throw a stick of dynamite straight up. It falls back down and explodes, blasting a big hole in the ground. Hit it with your revving drill to send it flying toward your cursor with a bigger blast.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const predestination: Ability = {
  id: 'forsake-predestination',
  name: 'Predestination',
  description: 'For 2 seconds a minecart rail follows your mouse. Then a minecart races along it, smashing enemies and carrying them along the track. Throw dynamite while the rail is being drawn and the cart is loaded with it: it explodes all the way along and blows up hugely at the end.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx)); },
};

const crawl: Ability = {
  id: 'forsake-crawl',
  name: 'Crawl of Sins',
  description: 'Hellfire hands reach up out of the deep parts of the arena and grab enemies, hurting them, holding them in the deep, and doubling the pressure on them. Every attack the enemy misses you with adds another hand; your eyes glow redder as they pile up.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const ownMaking: Ability = {
  id: 'forsake-own-making',
  name: 'Hell of Your Own Making',
  description: 'Leap into the air above the middle of the arena and slam down, tearing open a hole that goes all the way to hell. An enemy who touches it falls into the deepest circle of hell you have dug down to and has to fight off sinners until they climb out. When it closes, the middle of the arena stays dug out.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const forsakeElement: Element = {
  id: 'forsake',
  name: 'Forsake',
  color: 0xb01e1e,
  emoji: '⛏️',
  abilities: [drill, dynamite, predestination, crawl, ownMaking],
};
