import type { SkillId } from './Skills';

/**
 * Everything that is gathered and kept: by skill and by tier. Tier t belongs to two isles and to the twenty levels from (t - 1) × 20.
 * Pure data. What each is made into is in `Recipes.ts`; every material here must be wanted by at least two recipes.
 */

export type MatLook = 'ore' | 'gem' | 'comb' | 'jar' | 'log' | 'cloth' | 'leaf' | 'oil' | 'scale' | 'hide' | 'tooth' | 'heart' | 'star' | 'relic' | 'dust' | 'petal' | 'glass' | 'fossil';
export interface MatDef { id: string; name: string; skill: SkillId; tier: number; color: number; sell: number; look: MatLook; text: string; /** Turns up at any depth rather than in a place. */ rare?: true }
const m = (skill: SkillId, tier: number, id: string, name: string, color: number, look: MatLook, sell: number, text: string, rare?: true): MatDef => ({ id, name, skill, tier, color, sell, look, text, ...(rare ? { rare } : {}) });

export const MATS: readonly MatDef[] = [
  // Mining. The first of each tier is its metal, and the other its gem.
  m('mining', 1, 'clinker', 'Clinker', 0x8a7a70, 'ore', 4, 'Burnt-out slag. Every forge and every keg wants it.'),
  m('mining', 1, 'brasslode', 'Brasslode', 0xd8a83a, 'ore', 9, 'It comes out of the wall already half pipe.'),
  m('mining', 1, 'saltpetre', 'Saltpetre', 0xe8e4d8, 'dust', 9, 'Half of a keg, and the best thing a flower bed ever had.'),
  m('mining', 1, 'cinderglass', 'Cinderglass', 0xa05ad8, 'gem', 16, 'Glass that cooled slowly, under a hill.'),
  m('mining', 1, 'oilstone', 'Oilstone', 0x3a4a6a, 'ore', 11, 'It sweats lamp oil if you squeeze it.'),
  m('mining', 1, 'pearlstone', 'Pearlstone', 0xe8f0f4, 'gem', 22, 'From the drowned floors of Slickharbor. The tide made it round.'),
  m('mining', 2, 'boneiron', 'Bone-iron', 0xe0d2b8, 'ore', 18, 'Iron that ran into a skeleton and took its shape.'),
  m('mining', 2, 'moonrock', 'Moonrock', 0xa8b4d0, 'ore', 20, 'It falls slower than it should.'),
  m('mining', 2, 'amber', 'Amber', 0xffa82a, 'gem', 30, 'Something is always caught in it.'),
  m('mining', 2, 'starmetal', 'Star Metal', 0x6ae0ff, 'star', 44, 'Still warm from the sky.', true),
  m('mining', 3, 'brandsteel', 'Brandsteel', 0x9ab0d0, 'ore', 32, 'Steel nobody made. It is only found deep.'),
  m('mining', 3, 'redcopper', 'Redcopper', 0xe0784a, 'ore', 34, 'It hums when two pieces touch.'),
  m('mining', 3, 'geode', 'Geode', 0xd070e0, 'gem', 48, 'Uncut. What is inside is the workbench\'s business.'),
  m('mining', 4, 'duskgold', 'Duskgold', 0xc89a3a, 'ore', 54, 'Gold from where the sun never went.'),
  m('mining', 4, 'onyx', 'Onyx', 0x4a3a6a, 'gem', 72, 'It is black the way a door is shut.'),
  m('mining', 5, 'sunsteel', 'Sunsteel', 0xffe07a, 'ore', 86, 'You can read by it.'),
  m('mining', 5, 'prism', 'Prism', 0xb0fff0, 'gem', 120, 'Every colour, one at a time.'),
  m('mining', 2, 'fossil', 'Fossil', 0xf0e4c8, 'fossil', 40, 'It has been waiting longer than the kings have.', true),
  m('mining', 2, 'shadowore', 'Shadow Ore', 0x5a3a8a, 'ore', 60, 'There is nothing there until a lamp is on it.', true),
  m('mining', 1, 'eaterhide', 'Eater Hide', 0xb07a5a, 'hide', 34, 'It stretches, and then it stretches more.', true),
  m('mining', 1, 'eatertooth', 'Eater Tooth', 0xf4ecd8, 'tooth', 50, 'Blunt as a hammer, and harder.', true),
  m('mining', 1, 'heartcoal', 'Heartcoal', 0xff5a2a, 'gem', 36, 'A coal that has never gone out.', true),
  m('mining', 1, 'smallheart', 'Small Heart', 0xff7a8a, 'heart', 40, 'The end of a vein. It ticks.', true),
  m('mining', 3, 'veinheart', 'Vein Heart', 0xff4a6a, 'heart', 120, 'The end of a long vein. It beats.', true),
  m('mining', 5, 'motherheart', 'Mother Heart', 0xff2a9a, 'heart', 600, 'What all the other veins were looking for.', true),
  m('mining', 4, 'crossore', 'Crossed Ore', 0xe0ff8a, 'ore', 110, 'Two metals that met in the dark and could not be told apart again.', true),
  m('mining', 3, 'relic', 'Relic', 0xc8a878, 'relic', 65, 'Somebody lived here, and was fond of this.', true),

  // Fishing. Oil comes off every fish; the rest is rarer.
  m('fishing', 1, 'oil1', 'Sweet Oil', 0xffd88a, 'oil', 6, 'From the fish of the first two isles.'),
  m('fishing', 2, 'oil2', 'Amber Oil', 0xffaa4a, 'oil', 13, 'From the fish of Thornwild and Highspire.'),
  m('fishing', 3, 'oil3', 'Storm Oil', 0x7ad0ff, 'oil', 22, 'From the fish of Bedrock Hold and Voltreach. Do not rub it.'),
  m('fishing', 4, 'oil4', 'Night Oil', 0x9a6ae0, 'oil', 36, 'From the fish of Fangmire and Lotterhaven. It burns dark.'),
  m('fishing', 5, 'oil5', 'Sun Oil', 0xfff07a, 'oil', 58, 'From the fish of Choirholm and Solmara.'),
  m('fishing', 1, 'pearl', 'Pearl', 0xfff0f8, 'gem', 30, 'Crab traps turn them up.'),
  m('fishing', 2, 'bigfin', 'Snatcher Fin', 0x4a7a9a, 'scale', 48, 'Off something that lived by stealing.', true),
  m('fishing', 3, 'spiritscale', 'Spirit Scale', 0xc0f0ff, 'scale', 70, 'It weighs nothing, and is cold.', true),
  m('fishing', 5, 'legendscale', 'Legend Scale', 0xffc83a, 'scale', 260, 'There is one legend to a water, and this is off it.', true),

  // Gardening.
  m('gardening', 1, 'flax', 'Flax', 0xe8dca0, 'cloth', 5, 'Ready in minutes. Sails and sacks start here.'),
  m('gardening', 2, 'briarsilk', 'Briar-silk', 0xe08ab0, 'cloth', 13, 'Spun by a thorn bush that has decided to be nice.'),
  m('gardening', 3, 'rubbercloth', 'Rubbercloth', 0x6a7a80, 'cloth', 24, 'The trees of Bounce bleed it.'),
  m('gardening', 4, 'websilk', 'Websilk', 0xd8d0f0, 'cloth', 40, 'Do not ask what it held.'),
  m('gardening', 5, 'dawnweave', 'Dawnweave', 0xffd8b0, 'cloth', 64, 'Picked before the sun sees it.'),
  m('gardening', 1, 'leaf1', 'Cinderleaf', 0xff8a4a, 'leaf', 7, 'The herb of the first two isles.'),
  m('gardening', 2, 'leaf2', 'Thornleaf', 0x6ac05a, 'leaf', 15, 'The herb of Thornwild and Highspire.'),
  m('gardening', 3, 'leaf3', 'Stormleaf', 0x6ad0e0, 'leaf', 26, 'The herb of Bedrock Hold and Voltreach.'),
  m('gardening', 4, 'leaf4', 'Duskleaf', 0x8a5ac0, 'leaf', 42, 'The herb of Fangmire and Lotterhaven.'),
  m('gardening', 5, 'leaf5', 'Sunleaf', 0xffe05a, 'leaf', 68, 'The herb of Choirholm and Solmara.'),
  m('gardening', 2, 'heartwood', 'Heartwood', 0xb06a3a, 'log', 14, 'The red middle of the tree.'),
  m('gardening', 3, 'ironbark', 'Ironbark', 0x6a6a70, 'log', 25, 'It takes the edge off an axe.'),
  m('gardening', 4, 'gravewood', 'Gravewood', 0x5a4a5a, 'log', 42, 'It grows best where nobody visits.'),
  m('gardening', 5, 'singcedar', 'Singing Cedar', 0xe09a5a, 'log', 66, 'Knock on it.'),
  m('gardening', 1, 'comb', 'Brand Comb', 0xf0b83a, 'comb', 12, 'Smoky honey in black wax.'),
  m('gardening', 1, 'jelly', 'Royal Jelly', 0xfff0b0, 'jar', 60, 'A queen gives it up when she is beaten, and only then.', true),
  m('gardening', 1, 'dye', 'Ink Dye', 0x4a4ad0, 'jar', 12, 'Pressed from the inkplants of the Drowned Reach.'),
  m('gardening', 2, 'compost', 'Compost', 0x6a4a2a, 'dust', 4, 'Yesterday\'s garden, and tomorrow\'s.'),
  m('gardening', 2, 'giantsap', 'Giant Sap', 0xa0e04a, 'jar', 70, 'Only something that grew too big has any.', true),
  m('gardening', 2, 'grubsilk', 'Grub Silk', 0xf0f4d0, 'cloth', 46, 'A fat grub is full of it.', true),
  m('gardening', 5, 'prismpetal', 'Prism Petal', 0xff9af0, 'petal', 220, 'From a plant that came up every colour.', true),

  // Seafaring. Wrecks also give up the timber, metal and cloth of their tier.
  m('seafaring', 1, 'driftwood', 'Driftwood', 0xa08058, 'log', 5, 'It was a ship, and would like to be one again.'),
  m('seafaring', 1, 'sea1', 'Barnacle Salt', 0xd0dcd8, 'dust', 7, 'Scraped off the wrecks of the near sea.'),
  m('seafaring', 2, 'sea2', 'Kelpglass', 0x4ad09a, 'glass', 15, 'From the Kelp Maze, where the light goes green.'),
  m('seafaring', 3, 'sea3', 'Storm Glass', 0x7aa8ff, 'glass', 26, 'Lightning hit the sea, and this is what was left.'),
  m('seafaring', 4, 'sea4', 'Ghost Salt', 0xb8f0e0, 'dust', 42, 'From ships that are not all there.'),
  m('seafaring', 5, 'sea5', 'Deepglass', 0x3a5ad0, 'glass', 68, 'From the Dark. Something looks back out of it.'),
  m('seafaring', 1, 'scrapiron', 'Ship\'s Iron', 0x7a7a80, 'ore', 8, 'Nails, hinges and a great deal of chain.'),
  m('seafaring', 2, 'ambergris', 'Ambergris', 0xe8d8b0, 'jar', 62, 'It comes out of Gulpers. Nobody asks how.', true),
  m('seafaring', 4, 'levitooth', 'Leviathan Tooth', 0xf0f4ff, 'tooth', 240, 'As long as an oar.', true),
  m('seafaring', 5, 'kingsgold', 'King\'s Gold', 0xffc42a, 'relic', 260, 'Struck with a face nobody has been able to scratch off.', true),
];
const byId = new Map(MATS.map((x) => [x.id, x]));
export const getMat = (id: string): MatDef | undefined => byId.get(id);
/** The plain thing each skill gathers at each tier: what `any:<tier>` in a recipe takes. */
export const STAPLE: Record<'mining' | 'fishing' | 'gardening' | 'seafaring', string[]> = {
  mining: ['', 'brasslode', 'boneiron', 'brandsteel', 'duskgold', 'sunsteel'], fishing: ['', 'oil1', 'oil2', 'oil3', 'oil4', 'oil5'],
  gardening: ['', 'leaf1', 'leaf2', 'leaf3', 'leaf4', 'leaf5'], seafaring: ['', 'sea1', 'sea2', 'sea3', 'sea4', 'sea5'],
};
export const TIMBER = ['', 'driftwood', 'heartwood', 'ironbark', 'gravewood', 'singcedar'];
export const METAL = ['', 'brasslode', 'boneiron', 'brandsteel', 'duskgold', 'sunsteel'];
export const CLOTH = ['', 'flax', 'briarsilk', 'rubbercloth', 'websilk', 'dawnweave'];
export const GEM = ['', 'cinderglass', 'amber', 'geode', 'onyx', 'prism'];

/** Which two isles a tier is. */
export const TIER_ISLES = [[], ['fire', 'water'], ['life', 'air'], ['earth', 'electricity'], ['slime', 'fate'], ['sound', 'light']] as const;
export const tierOfIsle = (isle: string): number => Math.max(1, TIER_ISLES.findIndex((t) => (t as readonly string[]).includes(isle)));
export const tierLevel = (t: number): number => Math.max(1, (t - 1) * 20);
/** What one piece of work at a tier is worth in xp, from its worth at tier 1. */
export const xpAt = (tier: number, base: number): number => Math.round(base * [1, 1, 2.2, 2.9, 3.7, 4.8][Math.max(0, Math.min(5, tier))]);
