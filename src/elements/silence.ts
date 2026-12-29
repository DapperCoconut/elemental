import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { FearKit } from './kits/FearKit';
import { ownerOf } from './kits/KitModule';

const fear = (ctx: CastContext): FearKit => ctx.kit<FearKit>('silence');

/**
 * Fear. The element id is still `silence` — saves, recipes, courts and campaign tables all know it
 * by that name — but the kit is `FearKit`. Revamped 2026-12-19: the dark shadow now wears a cracked
 * white mask. Passive *Fear*: every hit leaves fear; frightened enemies take more from your hits
 * (which spend it), slow down near you, and bolt at full fear.
 */

const scare: Ability = {
  id: 'fear-scare',
  name: 'Jumpscare',
  description: 'Stand still, then a purple beam screams out along the line you cast it on — not where you aim by then. Big hit, applies fear.',
  displayKey: 'Click',
  cooldown: 2600,
  cast(ctx: CastContext) { fear(ctx).doScare(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const creep: Ability = {
  id: 'fear-creep',
  name: 'Creep',
  description: 'Invisible and faster for 3s; your next Jumpscare fires instantly. Any cast reveals you — uncloaking near an enemy frightens them, far more up close.',
  displayKey: 'E',
  cooldown: 12000,
  cast(ctx: CastContext) { fear(ctx).doCreep(ownerOf(ctx)); },
};

const cage: Ability = {
  id: 'fear-cage',
  name: 'Claustrophobia',
  description: 'Drop a square rusty cage at the cursor for 5s. It shrinks as it goes; nobody walks in or out, you included, but shots pass. Fear builds slowly inside.',
  displayKey: 'R',
  cooldown: 12000,
  cast(ctx: CastContext) { fear(ctx).doCage(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const panic: Ability = {
  id: 'fear-panic',
  name: 'Panic Attack',
  description: 'Lob a screaming canister to the cursor; a second after it lands it bursts in red lightning. Panicked for 6s: they can use nothing but their click, their heart shows and their hitbox swells 20%.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { fear(ctx).doPanic(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const haunt: Ability = {
  id: 'fear-haunt',
  name: 'Haunt',
  description: 'A 16s night shift: doors and a vent open in the walls. They must shoot the switches to slam them shut, or five things come in after them.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 50000,
  cast(ctx: CastContext) { fear(ctx).doHaunt(ownerOf(ctx)); },
};

export const silenceElement: Element = {
  id: 'silence',
  name: 'Fear',
  color: 0x7a6f96,
  emoji: '🎭',
  abilities: [scare, creep, cage, panic, haunt],
};
