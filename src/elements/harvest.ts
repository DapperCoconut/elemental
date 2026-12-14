import { Element } from './Element';
import { Ability, CastContext } from './Ability';
import type { HarvestKit } from './kits/HarvestKit';
import { ownerOf } from './kits/KitModule';

const kit = (ctx: CastContext): HarvestKit => ctx.kit<HarvestKit>('harvest');

/**
 * Harvest — a cultist in a wendigo skull hung with charms, who farms the arena. Seeds that miss
 * plant themselves and grow through three stages; Ritual mutates nearby plants into amalgams; the
 * knife harvests plants into pollen and pollinated enemies into sanguine seeds, which feed the
 * Egg of Fate. Everything lives in `HarvestKit`.
 */

const sow: Ability = {
  id: 'hrv-sow',
  name: 'Sow Corruption',
  description: 'Throw a purple seed toward your cursor. It hurts the first enemy it hits on the way; otherwise it plants itself where it lands and grows. Stage 1 does nothing, stage 2 hurts enemies who walk over it, stage 3 also lashes out at enemies nearby.',
  displayKey: 'Click',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doClick(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const mortar: Ability = {
  id: 'hrv-mortar',
  name: 'Seed Mortar',
  description: 'The skull leans back and a gaping mouth launches 5 red seeds toward your cursor, loosely aimed. Each explodes where it lands; one that hits nobody plants itself. Stage 2 is a landmine that reloads over 5s, stage 3 also bursts when enemies come near.',
  displayKey: 'E',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doE(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const ritual: Ability = {
  id: 'hrv-ritual',
  name: 'Ritual',
  description: 'Stab the ground. Your plants nearby mutate into amalgams that keep their stage and stop growing: purple ones grow mouths that spit thorns, red ones become mortars, sanguine ones get up and walk. A pollinated enemy nearby is held still and cracked open into a Mimic that hunts them in the dark for 20s; their flashlight stops it only while it is on it. The Egg of Fate nearby hatches.',
  displayKey: 'R',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doR(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const reap: Ability = {
  id: 'hrv-reap',
  name: 'Harvest',
  description: 'Dash forward with your knife. Enemies you hit are cut, jumpscared and walk away from you in fear for 3s. A plant you hit is harvested: pollen spores fly ahead and linger 5s, and an enemy they touch is pollinated. Hitting a pollinated enemy drops a sanguine seed.',
  displayKey: 'F',
  cooldown: 100,
  cast(ctx: CastContext) { kit(ctx).doF(ownerOf(ctx), ctx.targetX, ctx.targetY); },
};

const egg: Ability = {
  id: 'hrv-egg',
  name: 'Egg of Fate',
  description: 'A large black egg arrives in the middle of the arena. Only sanguine plants charge it, up to level 3. It does nothing until a Ritual hatches it into the Being of Shadows, which grabs enemies (they must mash Space or be bitten, dropping a sanguine seed) and slashes those near it. A higher level makes the Being last longer.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { kit(ctx).doQ(ownerOf(ctx)); },
};

export const harvestElement: Element = {
  id: 'harvest',
  name: 'Harvest',
  color: 0x8a4fc4,
  emoji: '🎃',
  abilities: [sow, mortar, ritual, reap, egg],
};
