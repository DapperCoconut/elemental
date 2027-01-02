import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { LeadKit } from './kits/LeadKit';
import { ownerOf } from './kits/KitModule';

const led = (ctx: CastContext): LeadKit => ctx.kit<LeadKit>('lead');

/**
 * Lead — a shady gunman who bends lead with magic so that magic and guns work together. A lead
 * slug always floats over his hand; the guns he collects float behind him. Everything lives in
 * `LeadKit`.
 */

const handgun: Ability = {
  id: 'lead-handgun',
  name: 'Hand Gun',
  description: 'Fire the lead bullet floating over your hand. It flies straight and pierces. Hold to form more, up to 5, and let go to fire them all at once. Each click after that calls one bullet back to you, piercing again. A bullet that goes off the screen takes 2 seconds to make again, and every other one you lose adds 1.2 seconds. A recast also pulls in every bit of Disposal shrapnel on the field: it arcs to you, flies past you, then curls back to your cursor.',
  displayKey: 'Click',
  cooldown: 80,
  cast(ctx: CastContext) { led(ctx).doHandgun(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const barrage: Ability = {
  id: 'lead-barrage',
  name: 'Barrage of Lead',
  description: 'Fire every gun you have collected at once, toward your cursor. Collected guns float behind you, trailing after you — up to 4, two on each side.',
  displayKey: 'E',
  cooldown: 6000,
  cast(ctx: CastContext) { led(ctx).doBarrage(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const accumulate: Ability = {
  id: 'lead-accumulate',
  name: 'Gun Accumulation',
  description: 'Pick one of 3 guns to add to your arsenal: Pistol (a basic bullet), AR (a burst of 3 weaker bullets), Hunting Rifle (a strong hitscan shot), Shotgun (a close-range spread) or Machine Gun (an inaccurate barrage of many bullets). Up to 4.',
  displayKey: 'R',
  cooldown: 3500,
  cast(ctx: CastContext) { led(ctx).doAccumulate(ownerOf(ctx)); },
};

const disposal: Ability = {
  id: 'lead-disposal',
  name: 'Disposal',
  description: 'Throw your selected gun (right-click to change it) at the cursor. It explodes into a large blast of shrapnel bullets — the bigger its magazine, the more shrapnel, but guns that hit harder leave pieces that hit harder. The shrapnel stays on the field until a Hand Gun recast pulls it in.',
  displayKey: 'F',
  cooldown: 4000,
  cast(ctx: CastContext) { led(ctx).doDisposal(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const builder: Ability = {
  id: 'lead-builder',
  name: 'Bullet Builder',
  description: 'Pull out a tactical shotgun and suck in every enemy projectile that drifts into its cone for 5 seconds (Q again to stop early). Your next click blasts the whole hoard back out of the shotgun — each shot as itself, with its own look, damage and effects — along with a spread of lead.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 22000,
  cast(ctx: CastContext) { led(ctx).doBuilder(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const leadElement: Element = {
  id: 'lead',
  name: 'Lead',
  color: 0x6c7480,
  emoji: '🔫',
  abilities: [handgun, barrage, accumulate, disposal, builder],
};
