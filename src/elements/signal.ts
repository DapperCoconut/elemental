import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SignalKit } from './kits/SignalKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): SignalKit => ctx.kit<SignalKit>('signal');

/**
 * Signal — a gameshow host who lives in a television: a TV for a head with a pixel face on the
 * screen, a microphone in hand. Its passive, Endless Film, is a big TV strip over the top of the
 * arena (the view zooms out to fit it), and every channel on it is a minigame both fighters play.
 * Everything lives in `SignalKit` (with `SignalGames`, `SignalOver`, `SignalVisuals`).
 */

const broadcast: Ability = {
  id: 'sig-broadcast',
  name: 'Broadcast',
  description: 'Your face leaves your screen and appears on a new TV at the cursor, then flies back to you, hitting everything on its way. The TV switches off after 2s.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const appraisal: Ability = {
  id: 'sig-appraise',
  name: 'Appraisal',
  description: 'Hold out a valuable that keeps changing: a rubber duck, a watch, a ring, a trophy, a crown, a diamond. Press E again to throw whatever you are holding. Its price shows when it flies, and pricier things hit harder.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const channels: Ability = {
  id: 'sig-channel',
  name: 'Change Channels',
  description: 'Point the remote at the big TV and go to the next channel: 1 Game Show, 2 Cooking, 3 Game, 4 History, 5 Nature. Both fighters play the minigame on screen, and it stays on until you change it.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx)); },
};

const rig: Ability = {
  id: 'sig-rig',
  name: 'Rig',
  description: 'Rig the show on the current channel. Game Show: two wrong answers vanish for you. Cooking: your next dish is served on a golden platter and heals you. Game: your 8-bit fighter\'s special. History: your next shot hits all three lanes. Nature: one of your penguins goes into a rage.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx)); },
};

const overstimulate: Ability = {
  id: 'sig-over',
  name: 'Overstimulate',
  description: 'The arena freezes and every channel floods the whole screen for 30s: five fast head-to-head minigames, one after another. The loser of each round takes a big hit.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const signalElement: Element = {
  id: 'signal',
  name: 'Signal',
  color: 0xff4fa3,
  emoji: '📺',
  abilities: [broadcast, appraisal, channels, rig, overstimulate],
};
