import { bottleName, getPotion, parseBottle } from '../potions/PotionDefs';
import { CLOTH, GEM, METAL, TIMBER } from './Materials';
import { can, rung } from './Ladders';
import { level, tool, type SkillId, type Socket } from './Skills';

/**
 * The workbench: tools, kegs and bait, potions, ship's gear, and stones to set. Pure data and rules; `Bench.ts` draws it and `Pay.ts` pays.
 * A need is a token: `good:brasslode:4`, `any:2:4` (four of any one tier 2 staple, whichever skill dug it up), `coins:60`, or a potion's key.
 */

export interface ToolDef { id: string; name: string; skill: SkillId; max: number; /** What each level of it does. */ does: string[]; /** Crafting level, and the level of its own skill, for each. */ at: number[]; needs: string[][]; names?: string[] }
const t5 = [1, 20, 40, 60, 80, 95];
export const TOOLS: readonly ToolDef[] = [
  { id: 'pickaxe', name: 'Pickaxe', skill: 'mining', max: 6, at: t5, names: ['Brasslode Pickaxe', 'Bone-iron Pickaxe', 'Brandsteel Pickaxe', 'Duskgold Pickaxe', 'Sunsteel Pickaxe', 'Mother Pick'],
    does: ['+40% to rock. Breaks tier 1 ore quickly.', '+90% to rock. Breaks tier 2 ore.', '+150% to rock. Breaks tier 3 ore.', '+230% to rock. Breaks tier 4 ore.', '+330% to rock. Breaks tier 5 ore.', '+450% to rock, and one ore in six comes out double.'],
    needs: [['good:brasslode:8', 'good:clinker:6'], ['good:boneiron:12', 'good:brasslode:10', 'good:smallheart:1'], ['good:brandsteel:14', 'good:boneiron:12', 'good:eatertooth:1'], ['good:duskgold:16', 'good:brandsteel:14', 'good:veinheart:2'], ['good:sunsteel:18', 'good:duskgold:16', 'good:crossore:3'], ['good:motherheart:1', 'good:sunsteel:30', 'good:crossore:6', 'good:shadowore:12']] },
  { id: 'lamp', name: 'Lamp', skill: 'mining', max: 4, at: [18, 40, 56, 76], names: ['Oil Lamp', 'Brass Lantern', 'Hooded Lantern', 'Star Lantern'],
    does: ['Lights a dark floor round you.', 'A wider light. Buried rooms show through the rock.', 'Wider again. T dims it, and sleepers stay asleep.', 'Lights most of a floor. Shadow Ore comes out double.'],
    needs: [['good:oilstone:6', 'good:brasslode:4'], ['good:brasslode:14', 'good:oilstone:10', 'good:amber:2'], ['good:redcopper:10', 'good:shadowore:4', 'good:geode:2'], ['good:starmetal:6', 'good:shadowore:10', 'good:onyx:3']] },
  { id: 'pouch', name: 'Keg Pouch', skill: 'mining', max: 5, at: [12, 24, 44, 64, 84], does: ['2 more kegs, and ore packs tighter: +6% haul.', '4 more kegs, +12% haul.', '6 more kegs, +18% haul.', '8 more kegs, +24% haul.', '10 more kegs, +30% haul.'],
    needs: [['good:eaterhide:1', 'good:saltpetre:6'], ['good:eaterhide:2', 'good:saltpetre:12'], ['good:eaterhide:4', 'good:moonrock:8'], ['good:eaterhide:6', 'good:onyx:3'], ['good:eaterhide:8', 'good:prism:3']] },
  { id: 'collar', name: 'Collar', skill: 'mining', max: 1, at: [58], does: ['Chains a baited Eater to you for the whole run.'], needs: [['good:brandsteel:10', 'good:eatertooth:3', 'good:eaterhide:3']] },

  { id: 'reel', name: 'Reel', skill: 'fishing', max: 6, at: t5, names: ['Driftwood Reel', 'Amber Reel', 'Storm Reel', 'Night Reel', 'Sun Reel', 'Legend Reel'],
    does: ['The catch band is 8% longer.', '16% longer, and fish bite sooner.', '24% longer, and sooner again.', '32% longer, and the line fills faster.', '40% longer, and faster again.', '50% longer, and one catch in six is doubled.'],
    needs: [['good:oil1:6', 'good:driftwood:3'], ['good:oil2:12', 'good:oil1:8', 'good:pearl:1'], ['good:oil3:14', 'good:oil2:10', 'good:bigfin:1'], ['good:oil4:16', 'good:oil3:12', 'good:bigfin:3'], ['good:oil5:18', 'good:oil4:14', 'good:spiritscale:4'], ['good:legendscale:2', 'good:oil5:30', 'good:bigfin:6']] },
  { id: 'line', name: 'Line', skill: 'fishing', max: 4, at: [12, 26, 46, 66], names: ['Cinder Line', 'Weighted Line', 'Night Line', 'Spirit Line'],
    does: ['Any rod can fish lava.', 'Sinks to where the big ones are.', 'Fish in the dark cannot see it.', 'Spirit fish can be held by it.'],
    needs: [['good:oil1:8', 'good:pearl:1'], ['good:oil2:8', 'good:pearl:3'], ['good:oil3:12', 'good:bigfin:2'], ['good:oil4:14', 'good:spiritscale:2']] },
  { id: 'trap', name: 'Crab Traps', skill: 'fishing', max: 3, at: [16, 42, 66], does: ['One trap in each water.', 'Each holds twice as much.', 'Each holds three times as much.'], needs: [['good:driftwood:6', 'good:oil1:4'], ['good:oil2:10', 'good:pearl:2'], ['good:oil4:10', 'good:pearl:5']] },
  { id: 'net', name: 'Working Net', skill: 'fishing', max: 2, at: [60, 82], does: ['One water of your choice is fished while you are away.', 'Two waters.'], needs: [['good:bigfin:3', 'good:oil4:12'], ['good:bigfin:5', 'good:oil5:16']] },

  { id: 'trowel', name: 'Trowel', skill: 'gardening', max: 6, at: t5, names: ['Cinder Trowel', 'Thorn Trowel', 'Ironbark Trowel', 'Gravewood Trowel', 'Cedar Trowel', 'World Trowel'],
    does: ['+10% to every harvest.', '+20% to every harvest.', '+32% to every harvest.', '+46% to every harvest.', '+62% to every harvest.', '+80%, and one harvest in six gives its seed back.'],
    needs: [['good:leaf1:5', 'good:flax:6'], ['good:leaf2:8', 'good:heartwood:5', 'good:leaf1:6'], ['good:ironbark:8', 'good:leaf3:8', 'good:grubsilk:1'], ['good:gravewood:10', 'good:leaf4:10', 'good:giantsap:2'], ['good:singcedar:12', 'good:leaf5:10', 'good:giantsap:4'], ['good:prismpetal:2', 'good:singcedar:20', 'good:giantsap:8']] },
  { id: 'can', name: 'Watering Can', skill: 'gardening', max: 5, at: [8, 24, 44, 64, 84], does: ['Everything grows 5% faster.', '10% faster.', '15% faster.', '20% faster.', '25% faster.'],
    needs: [['good:comb:4', 'good:leaf1:6'], ['good:heartwood:6', 'good:compost:10'], ['good:rubbercloth:10', 'good:leaf3:8'], ['good:websilk:10', 'good:giantsap:2'], ['good:dawnweave:12', 'good:giantsap:5']] },
  { id: 'jar', name: 'Grub Jar', skill: 'gardening', max: 1, at: [48], does: ['Keeps one fat grub, to feed to a plant.'], needs: [['good:rubbercloth:6', 'good:grubsilk:2', 'good:jelly:1']] },
  { id: 'sprinkler', name: 'Sprinkler', skill: 'gardening', max: 2, at: [66, 86], does: ['One garden harvests and replants itself while you are away.', 'Two gardens.'], needs: [['good:rubbercloth:12', 'good:leaf4:10', 'good:giantsap:2'], ['good:dawnweave:10', 'good:giantsap:5']] },

  { id: 'winch', name: 'Winch', skill: 'seafaring', max: 6, at: t5, names: ['Rope Winch', 'Kelp Winch', 'Chain Winch', 'Ghost Winch', 'Deep Winch', 'King\'s Winch'],
    does: ['Pulls 15% harder.', '30% harder. Opens holds.', '45% harder. Strips warships.', '60% harder. Strips treasure ships.', '80% harder.', 'Twice as hard, and one wreck in six pays double.'],
    needs: [['good:driftwood:8', 'good:scrapiron:4'], ['good:sea2:8', 'good:scrapiron:12', 'good:sea1:6'], ['good:sea3:10', 'good:ambergris:1', 'good:sea2:8'], ['good:sea4:12', 'good:ambergris:3', 'good:sea3:10'], ['good:sea5:14', 'good:levitooth:1', 'good:sea4:10'], ['good:kingsgold:3', 'good:levitooth:3', 'good:sea5:24']] },
  { id: 'cutter', name: 'Keel Cutter', skill: 'seafaring', max: 1, at: [12], does: ['The ship can enter the Kelp Maze.'], needs: [['good:driftwood:14', 'good:scrapiron:10']] },
  { id: 'rigging', name: 'Storm Rigging', skill: 'seafaring', max: 1, at: [24], does: ['The ship can enter the Squalls.'], needs: [['good:sea2:12', 'good:driftwood:20', 'good:ambergris:1']] },
  { id: 'bow', name: 'Icebreaker Bow', skill: 'seafaring', max: 1, at: [38], does: ['The ship can enter the Icefield.'], needs: [['good:sea3:12', 'good:scrapiron:30']] },
  { id: 'boiler', name: 'Dead Calm Boiler', skill: 'seafaring', max: 1, at: [54], does: ['The ship can enter the Dead Calm.'], needs: [['good:sea3:20', 'good:ambergris:3', 'good:scrapiron:30']] },
  { id: 'shiplamp', name: 'Ship\'s Lantern', skill: 'seafaring', max: 2, at: [32, 70], does: ['Shows dark currents.', 'The ship can enter the Dark.'], needs: [['good:sea2:10', 'good:ambergris:1'], ['good:sea4:18', 'good:ambergris:5']] },
  { id: 'compass', name: 'Compass', skill: 'seafaring', max: 2, at: [42, 68], does: ['Points at treasure.', 'Points at ghost ships too.'], needs: [['good:sea3:8', 'good:scrapiron:12'], ['good:sea4:12', 'good:ambergris:3']] },
];
export const getTool = (id: string): ToolDef | undefined => TOOLS.find((x) => x.id === id);
export const toolName = (d: ToolDef, lvl: number): string => d.names?.[lvl - 1] ?? (d.max > 1 ? `${d.name} ${lvl}` : d.name);

export type BenchTab = 'tools' | 'potions' | 'supplies' | 'ship' | 'sockets';
export interface Recipe {
  id: string; tab: BenchTab; makes: string; needs: string[];
  /** Crafting level. */
  at: number;
  /** A rung of some other skill that has to be open. */
  rung?: string;
  tier: number;
}
const TIER_AT = [1, 1, 20, 40, 60, 80];
const list: Recipe[] = [];
const add = (r: Omit<Recipe, 'id'>): void => { list.push({ id: `${r.tab}:${r.makes}${list.some((x) => x.id === `${r.tab}:${r.makes}`) ? `:${list.length}` : ''}`, ...r }); };

// Supplies: what is used up at the work itself.
const supply = (makes: string, needs: string[], at: number, rungId: string, tier: number): void => add({ tab: 'supplies', makes, needs, at, rung: rungId, tier });
supply('keep:keg:4', ['good:saltpetre:2', 'good:clinker:2'], 1, 'keg', 1);
supply('keep:groundbait:4', ['good:oil1:2'], 1, 'bait-ground', 1);
supply('keep:sweetbait:4', ['good:oil2:2', 'good:oil1:2'], 16, 'bait-sweet', 2);
supply('keep:nightbait:3', ['good:oil3:2', 'good:oil2:2'], 30, 'bait-night', 2);
supply('keep:bloodbait:2', ['good:oil3:4', 'good:bigfin:1'], 45, 'bait-blood', 3);
supply('keep:goldbait:2', ['good:oil5:3', 'good:pearl:1'], 68, 'bait-gold', 4);
supply('good:compost:4', ['good:flax:3', 'good:leaf1:1'], 6, 'compost', 1);
supply('good:compost:10', ['good:briarsilk:3', 'good:leaf2:2'], 24, 'compost-rich', 2);
supply('keep:lureleaf:3', ['good:leaf2:2', 'good:comb:1'], 20, 'grub-lure', 2);
supply('keep:chum:4', ['good:sea1:3'], 1, 'gulp-bait', 1);
supply('keep:patch:3', ['good:driftwood:4'], 1, 'sea-open', 1);

// The four basics, out of whatever you have dug, caught, grown or hauled up.
const BASIC = ['damage', 'heal', 'speed', 'clock'];
const SIZES: ['l' | 'b' | 'g' | 'x', number, number][] = [['l', 1, 4], ['b', 2, 6], ['g', 3, 8], ['x', 5, 10]];
for (const [s, tier, n] of SIZES) for (const p of BASIC) add({ tab: 'potions', makes: `${p}:${s}`, needs: [`any:${tier}:${n}`, ...(s === 'l' ? [] : s === 'x' ? [`${p}:g`, 'any:4:6'] : [`${p}:${s === 'b' ? 'l' : 'b'}`])], at: TIER_AT[tier], tier });

/** A potion of one court or one skill, in the sizes it comes in: what goes in a Lesser one, and the rare thing an X one wants. */
function brew(p: string, at: number, tier: number, base: string[], rare: string, sizes = 'lbx'): void {
  const times = (k: number): string[] => base.map((n) => { const [a, b, c] = n.split(':'); return `${a}:${b}:${Math.ceil(Number(c) * k)}`; });
  if (sizes.includes('l')) add({ tab: 'potions', makes: `${p}:l`, needs: base, at, tier });
  if (sizes.includes('b')) add({ tab: 'potions', makes: `${p}:b`, needs: times(sizes.includes('l') ? 1.75 : 1), at: sizes.includes('l') ? Math.max(20, at + 8) : at, tier });
  if (sizes.includes('x')) add({ tab: 'potions', makes: `${p}:x`, needs: [...times(2), rare], at: Math.max(80, at), tier: 5 });
}
// The timed ones, each from its own skill.
brew('mining', 10, 1, ['good:cinderglass:2', 'good:clinker:4'], 'good:veinheart:1');
brew('angler', 10, 1, ['good:oil1:6', 'good:pearl:1'], 'good:spiritscale:2');
brew('progression', 45, 3, ['good:leaf3:5', 'good:giantsap:1'], 'good:prismpetal:1');
brew('economy', 48, 3, ['good:sea3:5', 'good:ambergris:1'], 'good:kingsgold:1');
brew('slayer', 50, 3, ['good:eatertooth:1', 'good:brandsteel:4'], 'good:levitooth:1');
// The isles' own.
brew('burning', 18, 1, ['good:leaf1:5', 'good:heartcoal:1'], 'good:starmetal:2');
brew('sea', 14, 1, ['good:oil1:4', 'good:sea1:3'], 'good:bigfin:3', 'bx');
brew('swift', 30, 2, ['good:moonrock:4', 'good:leaf2:3'], 'good:starmetal:3', 'bx');
brew('brawler', 42, 3, ['good:brandsteel:3', 'good:ironbark:2'], 'good:veinheart:1');
brew('charge', 46, 3, ['good:redcopper:4', 'good:smallheart:1'], 'good:crossore:2');
brew('vile', 62, 4, ['good:leaf4:4', 'good:grubsilk:1'], 'good:crossore:2', 'bx');
brew('gamble', 64, 4, ['good:duskgold:3', 'good:pearl:2'], 'good:kingsgold:1');
brew('harmony', 82, 5, ['good:singcedar:3', 'good:sunsteel:3'], 'good:veinheart:2');
brew('respite', 90, 5, ['good:leaf5:8', 'good:spiritscale:3', 'good:jelly:1'], 'good:prismpetal:2', 'bx');
// Thrown ones.
brew('blast', 16, 1, ['good:saltpetre:3', 'good:clinker:2'], 'good:heartcoal:4', 'bx');
brew('grow', 26, 2, ['good:compost:4', 'good:saltpetre:2'], 'good:giantsap:3', 'bx');
brew('pollen', 32, 2, ['good:comb:5', 'good:leaf2:2'], '', 'b');
brew('weaken', 56, 4, ['good:leaf4:4', 'good:websilk:2'], '', 'b');
// Brandmark's courts.
brew('magmaskin', 20, 1, ['fish:fish-slag-carp:2', 'fish:fish-ember-eel:1'], 'good:cinderglass:6');
brew('cinderjaw', 24, 1, ['fish:fish-ember-eel:2', 'fish:fish-glassback-ray:1'], 'fish:fish-cinderjaw:1');
brew('sunspill', 22, 1, ['fish:fish-photon-tetra:3', 'fish:fish-arc-lamprey:1'], 'fish:fish-sunspot:1');
brew('mead', 15, 1, ['good:comb:4'], 'good:jelly:1');
// Two from each of the other isles.
brew('pearlskin', 22, 1, ['good:pearlstone:3', 'good:oilstone:3'], 'good:pearl:6');
brew('inkblot', 24, 1, ['good:dye:5', 'good:leaf1:3'], 'good:shadowore:3');
brew('marrowmilk', 28, 2, ['good:boneiron:4', 'good:fossil:1'], 'good:fossil:4');
brew('briarheart', 30, 2, ['good:briarsilk:4', 'good:leaf2:3'], 'good:giantsap:3');
brew('stardust', 36, 2, ['good:starmetal:1', 'good:moonrock:4'], 'good:starmetal:5');
brew('featherfall', 34, 2, ['good:oil2:5', 'good:sea2:3'], 'good:bigfin:3');
brew('stonebelly', 44, 3, ['good:geode:1', 'good:brandsteel:3'], 'good:relic:4');
brew('mirage', 46, 3, ['good:oil3:4', 'good:relic:1'], 'good:spiritscale:3');
brew('overclock', 50, 3, ['good:redcopper:4', 'good:geode:1'], 'good:crossore:2');
brew('rubberblood', 48, 3, ['good:rubbercloth:4', 'good:leaf3:3'], 'good:grubsilk:4');
brew('nightshade', 62, 4, ['good:leaf4:4', 'good:shadowore:1'], 'good:shadowore:8');
brew('chainbreaker', 64, 4, ['good:eatertooth:1', 'good:duskgold:3'], 'good:veinheart:2');
brew('jackpot', 66, 4, ['good:oil4:4', 'good:duskgold:2'], 'good:legendscale:1');
brew('keepsake', 68, 4, ['good:gravewood:3', 'good:relic:1'], 'good:sea4:10');
brew('encore', 82, 5, ['good:sunsteel:3', 'good:singcedar:2'], 'good:veinheart:2');
brew('hush', 84, 5, ['good:oil5:4', 'good:spiritscale:1'], 'good:legendscale:1');
brew('noonday', 86, 5, ['good:leaf5:4', 'good:dawnweave:2'], 'good:prismpetal:1');
brew('masterwork', 88, 5, ['good:prism:1', 'good:sea5:4'], 'good:motherheart:1');

// Ship's blocks and fittings. Wrecks give all of it; the other skills have a quicker way for those who have them.
const ship = (makes: string, needs: string[], at: number, tier: number): void => add({ tab: 'ship', makes, needs, at, tier });
ship('part:wood:4', ['good:driftwood:3'], 1, 1);
ship('part:scrap:4', ['good:scrapiron:6', 'good:driftwood:2'], 1, 1);
ship('part:refined:4', ['good:scrapiron:12', 'good:sea3:3'], 40, 3);
ship('part:mast:1', ['good:driftwood:5', 'good:sea1:2'], 1, 1);
ship('part:net:1', ['good:sea1:8', 'good:driftwood:4'], 6, 1);
ship('part:cannon:1', ['good:scrapiron:14', 'good:sea1:6'], 10, 1);
ship('part:engine:1', ['good:scrapiron:24', 'good:sea2:6'], 20, 2);
ship('part:wood:10', [`good:${TIMBER[2]}:4`], 20, 2);
ship('part:scrap:10', [`good:${METAL[2]}:5`], 20, 2);
ship('part:refined:10', [`good:${METAL[4]}:5`, `good:${TIMBER[3]}:3`], 60, 4);
ship('part:mast:2', [`good:${CLOTH[2]}:6`, `good:${TIMBER[2]}:2`], 24, 2);
ship('part:mast:3', [`good:${CLOTH[5]}:4`, `good:${TIMBER[5]}:2`], 80, 5);
ship('yard:1:1', ['good:driftwood:24', 'good:scrapiron:10'], 8, 1);
ship('yard:2:1', ['good:sea2:16', 'good:scrapiron:40', 'good:driftwood:40'], 28, 2);
ship('yard:3:1', ['good:sea4:20', 'good:scrapiron:80', 'good:ambergris:4'], 60, 4);

// Stones, cut from gems. A better gem cuts more of them.
export const SOCKETS: { id: Socket; name: string; text: string; color: number }[] = [
  { id: 'fast', name: 'Quick Stone', text: 'This tool works 8% faster.', color: 0x7ad0ff },
  { id: 'luck', name: 'Lucky Stone', text: '6% more rare finds with this tool.', color: 0xffd24a },
  { id: 'yield', name: 'Plenty Stone', text: '5% more of everything from this tool.', color: 0x8ae06a },
  { id: 'xp', name: 'Wise Stone', text: '5% more xp in every skill.', color: 0xd08aff },
];
const STONE_EXTRA: Record<Socket, string> = { fast: 'good:moonrock:3', luck: 'good:pearl:1', yield: 'good:leaf2:3', xp: 'good:sea2:3' };
for (const s of SOCKETS) {
  add({ tab: 'sockets', makes: `stone:${s.id}:1`, needs: [`good:${GEM[2]}:3`, STONE_EXTRA[s.id]], at: 15, rung: 'socket', tier: 2 });
  add({ tab: 'sockets', makes: `stone:${s.id}:2`, needs: [`good:${GEM[3]}:3`], at: 50, rung: 'socket-two', tier: 3 });
  add({ tab: 'sockets', makes: `stone:${s.id}:4`, needs: [`good:${GEM[5]}:2`, 'good:shadowore:2'], at: 75, rung: 'socket-three', tier: 5 });
}
export const RECIPES: readonly Recipe[] = list;

/** Level, rung and finds are all there. The materials are `Pay.ts`'s business. */
export function recipeBlocker(r: Recipe): string | null {
  if (level('crafting') < r.at) return `Needs Crafting ${r.at}.`;
  if (r.rung && !can(r.rung)) { const x = rung(r.rung)!; return `Needs ${x.skill[0].toUpperCase()}${x.skill.slice(1)} ${x.at}.`; }
  return null;
}
/** How many sockets a tool has now. */
export const socketsOpen = (): number => (can('socket') ? 1 : 0) + (can('socket-two') ? 1 : 0) + (can('socket-three') ? 1 : 0);
/** Why a tool cannot be raised, or null. Levels ask for the skill and for Crafting both, but never for the whole of it: the bench is ten levels kinder. */
export function toolBlocker(d: ToolDef): string | null {
  const next = tool(d.id) + 1;
  if (next > d.max) return 'As good as it gets.';
  const at = d.at[next - 1], craft = Math.max(1, at - 10);
  if (level(d.skill) < at) return `Needs ${d.skill[0].toUpperCase()}${d.skill.slice(1)} ${at}.`;
  return level('crafting') < craft ? `Needs Crafting ${craft}.` : null;
}
export const potionOf = (r: Recipe): ReturnType<typeof getPotion> => getPotion(parseBottle(r.makes)?.parts[0] ?? '');
export const makesName = (r: Recipe): string => (parseBottle(r.makes) ? bottleName(r.makes) : r.makes);
