import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { MercuryKit } from './kits/MercuryKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): MercuryKit => ctx.kit<MercuryKit>('mercury');

/**
 * Mercury — a wobbling being of liquid metal. Only a quarter of the usual health, but death melts
 * it into a slime for 8 seconds instead of ending the fight (Melt, three times a game). Every slot
 * has a slime version, shown on the tray while it is melted (`MERCURY_SLIME_TEXT`). Puddles never
 * dry, and they poison. Everything lives in `MercuryKit`.
 */

export interface MercuryFormText { name: string; description: string }

/** What each slot does in slime form; the tray swaps to these while Mercury is melted. */
export const MERCURY_SLIME_TEXT: Record<string, MercuryFormText> = {
  'mercury-shot': {
    name: 'Slime Dash',
    description: 'Dash forward as a slime, leaving one or two mercury puddles behind. Hits harder the faster you are going, and poisons.',
  },
  'mercury-splatter': {
    name: 'Bead Split',
    description: 'Split into 3 mercury beads that follow your mouse, damaging enemies they run into and dropping puddles. They reform after 3s. Each bead can be hit, and hits on them hurt you.',
  },
  'mercury-slide': {
    name: 'Recall',
    description: 'Pull every puddle back to you. They hit and poison enemies on the way, and you get a speed boost that is stronger and lasts longer the more puddles came back.',
  },
  'mercury-bead': {
    name: 'Rune Splay',
    description: 'Your body splays out and shows 3 runes; click one to keep it for the rest of the game. Damage: harder attacks. Speed: faster moves and cooldowns. Tough: damage resistance and +25 health on each later reform. Once per slime form.',
  },
  'mercury-metallurgy': {
    name: 'Extreme Metallurgy',
    description: 'As Extreme Metallurgy. You reform when it ends.',
  },
};

const shot: Ability = {
  id: 'mercury-shot',
  name: 'Momentum Shot',
  description: 'Fling a heavy slug of mercury. It hits harder the faster you are moving, and poisons: poison deals no damage, but a poisoned enemy takes more damage from everything for a few seconds.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const splatter: Ability = {
  id: 'mercury-splatter',
  name: 'Splatter',
  description: 'A thermometer rises and falls: press E again to fire. Weak timing barfs a wide cone of mercury bullets, better timing makes the cone narrower, and perfect timing fires a straight beam of high-pressure mercury. Hits vulnerable enemies harder: twice their vulnerability as bonus damage.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const slide: Ability = {
  id: 'mercury-slide',
  name: 'Slick-Slide',
  description: 'Slide toward your cursor, much faster for a short distance. Every mercury puddle you slide over makes the slide longer and faster.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const bead: Ability = {
  id: 'mercury-bead',
  name: 'Bead',
  description: 'Lose 50 health and store it in a metal bead where you stand. Picking it up heals you; picking it up as a slime reforms you at once with 50 health, without spending a life.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const metallurgy: Ability = {
  id: 'mercury-metallurgy',
  name: 'Extreme Metallurgy',
  description: 'Melt at once and flood the whole arena floor with rippling mercury for 8s. You cannot be hurt, enemies slog through it slowly, and their poison does not wear off while it lasts. Click or hold for spikes, drag to send a mercury shark leaping along the drag, and click near a wall for a big spike out of it.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const mercuryElement: Element = {
  id: 'mercury',
  name: 'Mercury',
  color: 0xb8c4ce,
  emoji: '🌡️',
  abilities: [shot, splatter, slide, bead, metallurgy],
};
