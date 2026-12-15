import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { FearKit } from './kits/FearKit';
import { ownerOf } from './kits/KitModule';

const fear = (ctx: CastContext): FearKit => ctx.kit<FearKit>('silence');

/**
 * Fear. The element id is still `silence` — saves, recipes, courts and campaign tables all know it
 * by that name — but the kit is `FearKit`. Remade 2026-12-14: a black shadow with a toothless
 * mouth, and five phobias. Passive *Extreme Fear*: every enemy's heart beats faster the more
 * afraid they are; your hits land harder on a frightened enemy and spend the fear.
 *
 * The click is context-sensitive: inside your own dark it is a jumpscare, with the pincer grown it
 * is a stab, otherwise a needle.
 */

const needle: Ability = {
  id: 'fear-needle',
  name: 'Trypanophobia',
  description: 'Throw a needle on a string. It sticks, then rips out 2s later with a tooth: pick teeth up for your smile and +4% damage each. In your dark: jumpscare. With the pincer: stab.',
  displayKey: 'Click',
  cooldown: 650,
  cast(ctx: CastContext) { fear(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const cage: Ability = {
  id: 'fear-cage',
  name: 'Claustrophobia',
  description: 'Drop a square rusty cage at the cursor for 5s. It shrinks as it goes; nobody walks in or out, you included, but shots pass. Caged enemies gain fear.',
  displayKey: 'E',
  cooldown: 11000,
  cast(ctx: CastContext) { fear(ctx).doCage(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const dark: Ability = {
  id: 'fear-dark',
  name: 'Nyctophobia',
  description: 'Throw a smoke grenade that grows into a dark cloud full of red eyes. Enemies inside see only a tiny circle and gain fear; you hide in it as a cloud, and your click jumpscares.',
  displayKey: 'R',
  cooldown: 16000,
  cast(ctx: CastContext) { fear(ctx).doDark(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const pincer: Ability = {
  id: 'fear-pincer',
  name: 'Spectrophobia',
  description: 'Grow a pincer out of your back for 7s; your click stabs with it. Stabbed enemies bleed and are followed by their own black ghost, which hurts and frightens them when it catches up.',
  displayKey: 'F',
  cooldown: 15000,
  cast(ctx: CastContext) { fear(ctx).doPincer(ownerOf(ctx)); },
};

const agora: Ability = {
  id: 'fear-agora',
  name: 'Agoraphobia',
  description: 'Watchers ring the screen for 8s. The enemy\'s heart is stuck to their cursor and shakes: out of its circle too long, it hurts. Your hits make it shake harder.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 50000,
  cast(ctx: CastContext) { fear(ctx).doAgora(ownerOf(ctx)); },
};

export const silenceElement: Element = {
  id: 'silence',
  name: 'Fear',
  color: 0x7a6f96,
  emoji: '🎭',
  abilities: [needle, cage, dark, pincer, agora],
};
