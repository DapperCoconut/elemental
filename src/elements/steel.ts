import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { SteelKit } from './kits/SteelKit';
import { ownerOf } from './kits/KitModule';

const stl = (ctx: CastContext): SteelKit => ctx.kit<SteelKit>('steel');

/**
 * Steel — a military mechanic in camo and grease with a giant wrench. Spider-legged turrets that
 * merge when they touch (single → double → minigun → destroyer), a wrench that knocks enemies
 * back and launches turrets, rocket boosters strapped to turrets, a joystick that takes every
 * turret's aim, and a cargo plane that drops elite turrets. Everything lives in `SteelKit`.
 */

const monkey: Ability = {
  id: 'steel-wrench',
  name: 'Monkeying Around',
  description: 'Swing your wrench forward, damaging and knocking back enemies in front of you. A turret you hit is launched forward a good distance — straight into another turret, and they merge.',
  displayKey: 'Click',
  cooldown: 600,
  cast(ctx: CastContext) { stl(ctx).doWrench(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const construct: Ability = {
  id: 'steel-construct',
  name: 'Construct',
  description: 'Build a small turret near your cursor: a mounted gun on a platform with four spider legs. It takes 2 seconds to build, has very limited range and fires slow shots that hit hard. Turrets that touch merge — two singles make a double, two doubles a minigun, two miniguns a destroyer.',
  displayKey: 'E',
  cooldown: 3500,
  cast(ctx: CastContext) { stl(ctx).doConstruct(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const strapOn: Ability = {
  id: 'steel-strapon',
  name: 'Strap-on',
  description: 'Strap a booster to the turret nearest your cursor (within reach). It thrusts from the turret toward your cursor and pushes the turret with real force — bouncing off walls, spinning as it hits them, and ramming whoever it runs into.',
  displayKey: 'R',
  cooldown: 7000,
  cast(ctx: CastContext) { stl(ctx).doStrapOn(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const wrangle: Ability = {
  id: 'steel-wrangle',
  name: 'Wrangle',
  description: 'Pull out a joystick for 8 seconds. Your cursor becomes a red crosshair: hold click and every turret fires at that spot, at any range. Right-click launches every loaded missile at it.',
  displayKey: 'F',
  cooldown: 16000,
  cast(ctx: CastContext) { stl(ctx).doWrangle(ownerOf(ctx)); },
};

const behemoth: Ability = {
  id: 'steel-behemoth',
  name: 'The Behemoth',
  description: 'A gigantic cargo plane flies overhead, throwing the whole arena into its shadow, and drops 6 crates on parachutes. Each opens into a black elite turret with a red laser sight and longer range. Elites merge into black elites; merged with ordinary turrets they make hybrids that keep the long range.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx: CastContext) { stl(ctx).doBehemoth(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const steelElement: Element = {
  id: 'steel',
  name: 'Steel',
  color: 0x6f7d3c,
  emoji: '🔧',
  abilities: [monkey, construct, strapOn, wrangle, behemoth],
};
