import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { EclipseKit } from './kits/EclipseKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): EclipseKit => ctx.kit<EclipseKit>('eclipse');

/**
 * Eclipse — a brawler whose face is half sun, half moon. Right-click swaps between the sun kit
 * (daggers) and the moon kit (a giant claymore) at any time, mid-attack included. Each ability
 * below is the slot; the kit picks the sun or moon version from the current form, and relabels
 * the tray when the form changes (`ECLIPSE_FORM_TEXT`). Everything lives in `EclipseKit`.
 */

export interface EclipseFormText { name: string; description: string }

/** What each slot is called and does in each form; the tray shows the live form's. */
export const ECLIPSE_FORM_TEXT: Record<string, { sun: EclipseFormText; moon: EclipseFormText }> = {
  'ecl-strike': {
    sun: {
      name: 'Sun Strikes',
      description: 'Hold for a very fast barrage of light dagger hits. Every 5 hits puts a sun mark over the enemy (8% more damage taken each).',
    },
    moon: {
      name: 'Lunar Cleave',
      description: 'A slow, long-reaching sweep of the lunar claymore. Big damage and a lunar mark every hit (your damage to them gives you shield, more per mark).',
    },
  },
  'ecl-barrage': {
    sun: {
      name: 'Barrage',
      description: 'Three bursts of knife strikes with a short dash between, then a heavy stab that makes them take 20% more damage. Swap at least once and end on sun: the stab also chills them.',
    },
    moon: {
      name: 'Barrage',
      description: 'Three giant slashes with a dash between, then a huge claymore slam with a wide blast. Swap at least once and end on moon: the slam explodes and leaves burning cracks.',
    },
  },
  'ecl-mask': {
    sun: {
      name: 'Mask of Light',
      description: 'A sun mask with 25 health: +25% damage, your strikes set them alight, and burns (and 50% of your hits on a burning foe) take health they cannot heal back. Each mask has its own cooldown; wear both for 125 health.',
    },
    moon: {
      name: 'Mask of Dusk',
      description: 'A lunar mask with 75 health that soaks hits, even true damage. You resist more damage the more broken it is. Each mask has its own cooldown; wear both for 125 health.',
    },
  },
  'ecl-path': {
    sun: {
      name: 'Path of Flame',
      description: 'Dash to the cursor along a wild, looping route, burning everything you run through. Swap to moon mid-dash to stop and slam your swords down in a blast.',
    },
    moon: {
      name: 'Moonleap',
      description: 'Charge for a second, then leap to the cursor and slam down in a blast. Swap to sun mid-attack to stop and unleash a flurry of slashes over the area instead.',
    },
  },
  'ecl-penumbra': {
    sun: {
      name: 'Penumbra',
      description: 'Become your true self for 10 seconds. Sun: a four-armed kin of the sun, relentless attack speed and damage. Right-click for Frostsun: tougher, wider strikes that chill, less damage.',
    },
    moon: {
      name: 'Penumbra',
      description: 'Become your true self for 10 seconds. Moon: a huge armoured knight, far tougher, with a giant broadsword that shields you on hit. Right-click for Bloodmoon: far more damage, less armour.',
    },
  },
};

const strike: Ability = {
  id: 'ecl-strike',
  name: 'Sun Strikes / Lunar Cleave',
  description: `Right-click swaps sun ⇄ moon at any time. ${ECLIPSE_FORM_TEXT['ecl-strike'].sun.description} Moon: ${ECLIPSE_FORM_TEXT['ecl-strike'].moon.description} A fourth mark sets off a combo: 3 sun = a solar blast (your hits deal true damage, they burn); 3 moon = chilled + icy shrapnel; 2 moon + 1 sun = a blood moon (chilled + homing blood shards); 2 sun + 1 moon = blue flame (true burn that shields you).`,
  displayKey: 'Click',
  cooldown: 50,
  cast(ctx: CastContext) { kit(ctx).doStrike(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const barrage: Ability = {
  id: 'ecl-barrage',
  name: 'Barrage',
  description: `Sun: ${ECLIPSE_FORM_TEXT['ecl-barrage'].sun.description} Moon: ${ECLIPSE_FORM_TEXT['ecl-barrage'].moon.description} Each burst uses whichever form you are in at the time.`,
  displayKey: 'E',
  cooldown: 7000,
  cast(ctx: CastContext) { kit(ctx).doBarrage(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const mask: Ability = {
  id: 'ecl-mask',
  name: 'Mask of Light / Mask of Dusk',
  description: `Sun: ${ECLIPSE_FORM_TEXT['ecl-mask'].sun.description} Moon: ${ECLIPSE_FORM_TEXT['ecl-mask'].moon.description} Both on: +15% more damage in sun form, +15% more resistance in moon form.`,
  displayKey: 'R',
  cooldown: 500,
  cast(ctx: CastContext) { kit(ctx).doMask(ownerOf(ctx)); },
};

const path: Ability = {
  id: 'ecl-path',
  name: 'Path of Flame / Moonleap',
  description: `Sun: ${ECLIPSE_FORM_TEXT['ecl-path'].sun.description} Moon: ${ECLIPSE_FORM_TEXT['ecl-path'].moon.description}`,
  displayKey: 'F',
  cooldown: 8000,
  cast(ctx: CastContext) { kit(ctx).doPath(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const penumbra: Ability = {
  id: 'ecl-penumbra',
  name: 'Penumbra',
  description: `Both eyes light up. ${ECLIPSE_FORM_TEXT['ecl-penumbra'].sun.description} ${ECLIPSE_FORM_TEXT['ecl-penumbra'].moon.description}`,
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doPenumbra(ownerOf(ctx)); },
};

export const eclipseElement: Element = {
  id: 'eclipse',
  name: 'Eclipse',
  color: 0xe8a33a,
  emoji: '🌗',
  abilities: [strike, barrage, mask, path, penumbra],
};
