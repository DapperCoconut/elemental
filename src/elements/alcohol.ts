import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AlcoholKit } from './kits/AlcoholKit';
import { ownerOf } from './kits/KitModule';

const alc = (ctx: CastContext): AlcoholKit => ctx.kit<AlcoholKit>('alcohol');

/**
 * Alcohol — a purple Greek god of wine in a toga, a grape branch growing out of his head.
 * Passive, High on Life: drunkenness (anyone's) scatters aim, makes the body stumble and the screen
 * swim — and the drunker the Alcohol user is, the less damage he takes. Everything lives in `AlcoholKit`.
 */

const flask: Ability = {
  id: 'alcohol-flask',
  name: 'Flask',
  description: 'Lob a flask of alcohol that lands at the cursor after a moment and bursts: damage and drunkenness to foes, and a puddle of alcohol left behind (standing in one makes anyone drunker). Your own splash makes you drunk but never hurts you. In Drunken Rage, whip the flask forward instead: a quick mid-range lash.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { alc(ctx).doFlask(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const molotov: Ability = {
  id: 'alcohol-molotov',
  name: 'Molotov',
  description: 'Stores two charges. Throw a bottle of flaming alcohol: a large splash of drunkenness and flaming puddles that burn foes. The fire spreads to every alcohol puddle it touches.',
  displayKey: 'E',
  cooldown: 500,
  cast(ctx: CastContext) { alc(ctx).doMolotov(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const brewery: Ability = {
  id: 'alcohol-brewery',
  name: 'Auto-brewery',
  description: 'Toggle brewed mode: you get steadily drunker, and your drunk damage reduction is much stronger while it brews.',
  displayKey: 'R',
  cooldown: 800,
  cast(ctx: CastContext) { alc(ctx).doBrewery(ownerOf(ctx)); },
};

const rage: Ability = {
  id: 'alcohol-rage',
  name: 'Drunken Rage',
  description: 'Needs some drunkenness. Fly into a rage: a big speed boost and damage resistance, and your click whips the flask forward as a quick mid-range attack. Drunkenness drains away fast; the rage ends when it runs dry.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { alc(ctx).doRage(ownerOf(ctx)); },
};

const toast: Ability = {
  id: 'alcohol-toast',
  name: 'Till Death Do We Drink',
  description: 'You and your enemy both drink from a poisoned wine glass. Both drop to 100 health (and cannot heal past it), and a 12-second clock starts. When it runs out you both die — and the enemy wins. Win before it does.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { alc(ctx).doToast(ownerOf(ctx)); },
};

export const alcoholElement: Element = {
  id: 'alcohol',
  name: 'Alcohol',
  color: 0x8a3fbf,
  emoji: '🍷',
  abilities: [flask, molotov, brewery, rage, toast],
};
