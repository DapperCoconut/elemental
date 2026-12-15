import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { TimeKit } from './kits/TimeKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): TimeKit => ctx.kit<TimeKit>('sand');

/**
 * Time (element id `sand`) — revamped 2026-12-14 into an element that evolves. Damage dealt as
 * Time unlocks the next era (Tribal → Future, banked between battles); Space steps between the
 * eras already reached. Click and E change with the era; the time bubbles, the Anomaly and Full
 * Stop are the same in every era. Everything lives in `TimeKit` (a registered kit) and its
 * per-era arsenal, `TimeArsenal`. The era table is `data/TimeEras.ts`.
 */

export const TIME_EVOLUTION_TEXT =
  'Evolution (passive): every point of damage you deal as Time counts toward the next era, and '
  + 'what you reach stays reached between battles — Tribal, Farmer, Medieval, Viking, Roman, '
  + 'Dynasty, Renaissance, Cowboy, World War, Modern, Future. Press Space to step to another era '
  + 'you have unlocked. Each era has its own look, colour, Click and E — and a stopwatch on its back.';

const timeStrike: Ability = {
  id: 'time-strike',
  name: 'Time Strike',
  description: 'Your era\'s weapon. Tribal: spear throw. Farmer: a spinning scythe you call back. Medieval: helix wand bolts that hex. Viking: a charged hammer sweep that stuns. Roman: a spear thrust, plus a scutum and galea. Dynasty: three escalating shuriken. Renaissance: chain lightning. Cowboy: click a foe to lock on, then the rifle fires. World War: a spun-up machine gun. Modern: a combat drone. Future: a 3-charge laser rifle.',
  displayKey: 'Click',
  cooldown: 0,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const badTime: Ability = {
  id: 'time-bad-time',
  name: 'Bad Time',
  description: 'Your era\'s heavy attack. Tribal: slingshot rocks. Farmer: a healing red sweep. Medieval: call your nearest bubble to the cursor. Viking: a crack that follows the cursor. Roman: a Trojan horse you burst out of. Dynasty: smoke bomb and orbiting shuriken. Renaissance: a Da Vinci tank. Cowboy: an exploding keg. World War: a rocket that pins them to the wall. Modern: 8 drone rockets. Future: an arc grenade (2 charges).',
  displayKey: 'E',
  cooldown: 10000,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const timeBubble: Ability = {
  id: 'time-bubble',
  name: 'Time Bubble',
  description: 'A blue time bubble at the cursor (up to 3, 18s). Enemies inside move 50% slower, their cooldowns run at half speed and their shots crawl at a third of their speed. Anomaly flips a bubble yellow: then YOU move 50% faster in it, your cooldowns run 50% faster and your shots fly 3x as fast.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const anomaly: Ability = {
  id: 'time-anomaly',
  name: 'Anomaly',
  description: 'Hold F to gather an arc of time in your hand; release to throw it (12 dmg) and send whoever it hits 2 seconds back in time. Bubbles it hits flip blue ⇄ yellow and are knocked forward. Held 2s it sharpens into a cusp: 18 dmg and Time Toxin (5s, each tick hits harder; faster in yellow bubbles, shorter in blue). A cusp bursts a bubble into a small one around you.',
  displayKey: 'F',
  cooldown: 5000,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const fullStop: Ability = {
  id: 'time-full-stop',
  name: 'Full Stop',
  description: 'Stop all time for 8 seconds. The enemy is frozen and cannot act; you keep acting, but nothing you do moves or lands until time resumes. When it does, every bubble explodes (15): yellow ones leave a fast Time Toxin (2 ticks/s, 5s), blue ones a long one (1 tick/s, 10s).',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 45000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

export const sandElement: Element = {
  id: 'sand',
  name: 'Time',
  color: 0xffdd44,
  emoji: '⏳',
  abilities: [timeStrike, badTime, timeBubble, anomaly, fullStop],
};
