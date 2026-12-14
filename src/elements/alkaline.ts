import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { AlkalineKit } from './kits/AlkalineKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): AlkalineKit => ctx.kit<AlkalineKit>('alkaline');

/**
 * Alkaline — the hundredth element. Two forms on Space, each with its own full health bar:
 * Basic (bleach white, a white square over one eye; dictatorship, white buildings with blue
 * accents) and Acid (acid green, a black dripping circle over one eye; anarchism, black
 * buildings with green accents). It builds on a grid with a blue authority bar, and every slot
 * does something different in each form and in each of the two Q modes — the tray swaps to the
 * live text (`ALKALINE_TEXT`). Everything lives in `AlkalineKit`; the casts are thin hand-offs
 * and the real cooldowns are the kit's.
 */

export type AlkalineState = 'basic' | 'acid' | 'dictator' | 'anarchy';
export interface AlkalineSlotText { name: string; description: string }

export const ALKALINE_ID = {
  click: 'alk-click',
  e: 'alk-factory',
  r: 'alk-defense',
  f: 'alk-barricade',
  q: 'alk-q',
} as const;

/** What each slot is called and does in each state; the tray shows the live one. */
export const ALKALINE_TEXT: Record<AlkalineState, Record<string, AlkalineSlotText>> = {
  basic: {
    'alk-click': { name: 'Bleach Cube', description: 'Throw a sharp white cube with a hole through it. It smashes enemies and bounces off buildings, hitting harder with every bounce. Hold the click on one of your buildings to hammer it: it upgrades, or heals if this form has no upgrade for it. Right-click sends your troops.' },
    'alk-factory': { name: 'Factory', description: 'Place a factory (50 authority). It produces authority every second. Hammer it in Basic form for a Hospital.' },
    'alk-defense': { name: 'Forcefield', description: 'Place a forcefield (100 authority). Its shield takes the damage for every building in the 3×3 around it and slowly recharges. Hammer it in Basic form for a Pylon, in Acid form for a Hangar.' },
    'alk-barricade': { name: 'Barricade', description: 'Place a wall with very high health that blocks shots (30 authority). Hammer it in Basic form for a Perimeter, in Acid form for a Fortification.' },
    'alk-q': { name: 'Dictatorship', description: 'Costs 1000 authority. Become the Dictator: your troops hold fire, you are locked in Basic form, and every slot becomes an order — a bombing run, a convoy, an attack helicopter, an interceptor. Your orders can destroy your own troops and buildings; each one feeds Rule of Fear.' },
  },
  acid: {
    'alk-click': { name: 'Acid Spear', description: 'Launch a dark, acid-tipped spear. It pierces buildings and gains power from each one. Enemies it hits are skull-marked for 5 seconds: your troops attack marked enemies. Hold the click on one of your buildings to hammer it. Right-click sends your troops.' },
    'alk-factory': { name: 'Barracks', description: 'Place a barracks (50 authority). It spends authority to produce troops of five riflemen who shoot marked enemies. Hammer it in Acid form for a Battle Base.' },
    'alk-defense': { name: 'Rocket', description: 'Place a rocket launcher (100 authority). It fires explosive rockets at nearby enemies. Hammer it in Acid form for a Rocket Battery.' },
    'alk-barricade': { name: 'Barricade', description: 'Place a wall with very high health that blocks shots (30 authority). Hammer it in Basic form for a Perimeter, in Acid form for a Fortification.' },
    'alk-q': { name: 'Anarchy', description: 'Your authority drops to 0 and cannot be gained during Anarchy or for 30 seconds after. You are locked in Acid form and every slot changes: a radar that demon-marks, an anarchy flag for your troops, a sniper on the marked, and a torch for your own buildings.' },
  },
  dictator: {
    'alk-click': { name: 'Bombing Run', description: 'Four crosshairs are painted on the ground in front of you, then a plane bombs them.' },
    'alk-factory': { name: 'Convoy', description: 'A convoy of jeeps, cars and one tank drives toward the cursor, shooting and running enemies over. It leaves healing supply crates, land mines and a lot of smoke.' },
    'alk-defense': { name: 'Air Lift', description: 'An attack helicopter picks you up. You hang from its rope for 4 seconds, invincible, while it chases and shoots the enemy, then it sets you down at your cursor.' },
    'alk-barricade': { name: 'Interceptor', description: 'An interceptor flies across in front of you and rockets every projectile heading your way.' },
    'alk-q': { name: 'Stand Down', description: 'End the Dictatorship.' },
  },
  anarchy: {
    'alk-click': { name: 'Radar', description: 'Scan at your cursor. Enemies caught are marked with a red demon skull: your troops attack them and deal more damage to them.' },
    'alk-factory': { name: 'Anarchy Flag', description: 'Bash the anarchy flag into the floor. Every troop near you gains two anarchy soldiers, one with a rocket launcher and one with a machine gun.' },
    'alk-defense': { name: 'Sniper', description: 'A red sight line settles on every marked enemy, then a true-damage shot lands that leaves them vulnerable and slowed. Needs a marked enemy.' },
    'alk-barricade': { name: 'Torch', description: 'Throw a torch at your feet: nearby buildings catch fire. Burning buildings throw embers, hurt enemies who attack or step on them, and spread. Each building or troop you burn down is a permanent damage boost.' },
    'alk-q': { name: 'Calm Down', description: 'End Anarchy early.' },
  },
};

const T = ALKALINE_TEXT.basic;

const click: Ability = {
  id: ALKALINE_ID.click,
  name: T['alk-click'].name,
  description: T['alk-click'].description,
  displayKey: 'Click',
  cooldown: 250,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const factory: Ability = {
  id: ALKALINE_ID.e,
  name: T['alk-factory'].name,
  description: T['alk-factory'].description,
  displayKey: 'E',
  cooldown: 250,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const defense: Ability = {
  id: ALKALINE_ID.r,
  name: T['alk-defense'].name,
  description: T['alk-defense'].description,
  displayKey: 'R',
  cooldown: 250,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const barricade: Ability = {
  id: ALKALINE_ID.f,
  name: T['alk-barricade'].name,
  description: T['alk-barricade'].description,
  displayKey: 'F',
  cooldown: 250,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const rule: Ability = {
  id: ALKALINE_ID.q,
  name: T['alk-q'].name,
  description: T['alk-q'].description,
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 600,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const alkalineElement: Element = {
  id: 'alkaline',
  name: 'Alkaline',
  color: 0xe9f1ff,
  emoji: '🧪',
  abilities: [click, factory, defense, barricade, rule],
};
