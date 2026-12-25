import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import { ownerOf } from './kits/KitModule';
import type { ElectricityKit } from './kits/ElectricityKit';

/**
 * Electricity (reworked 2026-12-22): a Roman soldier running on a five-segment battery. Nothing
 * has a real cooldown; every cast hands off to `ElectricityKit` (a registered kit), which owns the
 * battery, the shocks and everything on the field. What it used to be is kept in
 * `docs/old-codex/electricity.txt`.
 */
const kit = (ctx: CastContext): ElectricityKit => ctx.kit<ElectricityKit>('electricity');

const zeusSpear: Ability = {
  id: 'zeus-spear',
  name: 'Zeus Spear',
  description: 'Throw a lightning-tipped spear (13 dmg, 1 battery). Right click calls a strike at the cursor (12 dmg, 2 battery) that leaves a spear standing as a conduit for 15s: spear it to charge it, and it shocks everything near.',
  displayKey: 'Click',
  cooldown: 200,
  cast(ctx) { kit(ctx).doSpear(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const lightningBall: Ability = {
  id: 'lightning-ball',
  name: 'Lightning Ball',
  description: 'A very slow ball that passes through enemies, hitting and shocking everything near it over and over. 2 battery.',
  displayKey: 'E',
  cooldown: 200,
  cast(ctx) { kit(ctx).doBall(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const discharge: Ability = {
  id: 'discharge',
  name: 'Discharge',
  description: 'Spray sparks ahead of you in a tight, jagged stream (3 dmg each). Drains battery the whole time; press again to stop.',
  displayKey: 'R',
  cooldown: 200,
  cast(ctx) { kit(ctx).doDischarge(ownerOf(ctx)); },
};

const flashStep: Ability = {
  id: 'flash-step',
  name: 'Flash Step',
  description: 'Vanish into the sky, untouchable, and strike down on your cursor as lightning 2s later: 16 dmg and a shock around you, and two shocks in yourself that harm nobody but them.',
  displayKey: 'F',
  cooldown: 200,
  cast(ctx) { kit(ctx).doFlash(ownerOf(ctx)); },
};

const lightningDragon: Ability = {
  id: 'lightning-dragon',
  name: 'Lightning Dragon',
  description: 'A long dragon hunts for 16s, ramming enemies and shocking them with the ball in its mouth. Shock it and it holds two, passing them to anyone near its body.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 40000,
  cast(ctx) { kit(ctx).doDragon(ownerOf(ctx)); },
};

export const electricityElement: Element = {
  id: 'electricity',
  name: 'Electricity',
  color: 0xffee00,
  emoji: '⚡',
  abilities: [zeusSpear, lightningBall, discharge, flashStep, lightningDragon],
};
