import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { PainKit } from './kits/PainKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): PainKit => ctx.kit<PainKit>('sugar');

/**
 * Pain (id `sugar`, which it replaced on 2026-12-22) — a red boxer with wild spiky hair, an
 * eyepatch and a black eye, who turns what is done to him into what he does. Everything lives in
 * `PainKit`.
 */

const bout: Ability = {
  id: 'pain-bout',
  name: 'Bout',
  description: 'Launch a crackling red fist forward. It flies a decent distance and is not perfectly accurate. The lower your health, the harder it hits.',
  displayKey: 'Click',
  cooldown: 460,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const barrage: Ability = {
  id: 'pain-barrage',
  name: 'Barrage',
  description: 'Burn half of your pain on a barrage of wild punches. The more pain it burns, the more punches you throw.',
  displayKey: 'E',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx)); },
};

const torture: Ability = {
  id: 'pain-torture',
  name: 'Torture',
  description: 'Tap to stab yourself once: 25 damage for 50 pain. Hold to keep stabbing until you let go, for more pain per point of health.',
  displayKey: 'R',
  cooldown: 3000,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx)); },
};

const shoulder: Ability = {
  id: 'pain-shoulder',
  name: 'Shoulder Check',
  description: 'Dash forward behind a crackling shoulder that blocks projectiles and knocks back the enemy you hit. Then press F again to spend 25 pain, leap to them and slam the ground.',
  displayKey: 'F',
  cooldown: 8000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const stand: Ability = {
  id: 'pain-stand',
  name: 'Final Stand',
  description: 'Be consumed by pain for 5 seconds. If you die in that time, you get back up with health equal to your pain bar, and the bar empties.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const sugarElement: Element = {
  id: 'sugar',
  name: 'Pain',
  color: 0xe0242c,
  emoji: '💢',
  abilities: [bout, barrage, torture, shoulder, stand],
};
