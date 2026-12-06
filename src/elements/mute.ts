import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SilenceKit } from './kits/SilenceKit';
import { ownerOf } from './kits/KitModule';

const sil = (ctx: CastContext): SilenceKit => ctx.kit<SilenceKit>('mute');

/**
 * Silence (element id `mute` — `silence` is Fear, which replaced the old Silence and kept its
 * id). A black-and-white assassin with a dagger and a pistol. Everything lives in `SilenceKit`.
 */

const technique: Ability = {
  id: 'mute-technique',
  name: 'Technique',
  description: 'Up close, stab with your knife (16). At range, fire your pistol (8). The knife hits twice as hard.',
  displayKey: 'Click',
  cooldown: 420,
  cast(ctx: CastContext) { sil(ctx).doTechnique(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const hollow: Ability = {
  id: 'mute-hollow',
  name: 'Hollow Point',
  description: 'Spend 1.5s loading 5 white hollow-point rounds. They deal true damage and leave a red plus: for 5s the target takes double damage from your knife.',
  displayKey: 'E',
  cooldown: 9000,
  cast(ctx: CastContext) { sil(ctx).doHollow(ownerOf(ctx)); },
};

const sanctuary: Ability = {
  id: 'mute-sanctuary',
  name: 'Sanctuary',
  description: 'Drive your knife into the ground: for 8s everything inside the circle turns black and white, and enemies in it are silenced — click only.',
  displayKey: 'R',
  cooldown: 16000,
  cast(ctx: CastContext) { sil(ctx).doSanctuary(ownerOf(ctx)); },
};

const focus: Ability = {
  id: 'mute-focus',
  name: 'Deadly Focus',
  description: 'Passive: damaging an enemy builds a black-and-white aura on them that makes you hit them harder over time; hitting anyone else resets it. Press to detonate every mark on them — hollow point, silence and aura — far harder the more are on.',
  displayKey: 'F',
  cooldown: 6000,
  cast(ctx: CastContext) { sil(ctx).doFocus(ownerOf(ctx)); },
};

const muffle: Ability = {
  id: 'mute-muffle',
  name: 'Muffle',
  description: 'From range: stand still and fire 15 bullets, each leaving a red slice; your next stab bursts them for 5 each. Up close: dash, and if you catch someone the world goes black and white while you time five stabs. They bleed heavily after: bullets deal bonus max-HP damage.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { sil(ctx).doMuffle(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const muteElement: Element = {
  id: 'mute',
  name: 'Silence',
  color: 0xdedede,
  emoji: '🔇',
  abilities: [technique, hollow, sanctuary, focus, muffle],
};
