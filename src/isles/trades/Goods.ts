/**
 * The tables of the courts' trades: what is dug up, what is grown, what a notice board makes, and what it pays for.
 * Pure data. A reward or a cost is a token: `coins:40`, `shards:20`, `orbs:2`, `nuclei:1`, `keys:1`, `crate:item-rare`,
 * `seed:ashbloom:2`, `good:clinker:3`, `fish:fish-slag-carp:2`, `rod:rod-clinker`, `tool:lamp`, `focus:<id>`, or a
 * bottle's key as it is (`speed:l`).
 */

const HOUR = 3_600_000;

export interface GoodDef { id: string; name: string; color: number; sell: number; text: string; /** Drawn as a lump of ore, a honeycomb or a jar. */ look: 'ore' | 'gem' | 'comb' | 'jar' }
export const GOODS: readonly GoodDef[] = [
  { id: 'clinker', name: 'Clinker', color: 0x7a6a62, sell: 5, look: 'ore', text: 'Burnt-out slag. It feeds bellows, and boards use it for everything.' },
  { id: 'brasslode', name: 'Brasslode', color: 0xd8a83a, sell: 11, look: 'ore', text: 'It comes out of the wall already half pipe.' },
  { id: 'saltpetre', name: 'Saltpetre', color: 0xe8e4d8, sell: 11, look: 'ore', text: 'Half of gunpowder, and the best thing a flower bed ever had.' },
  { id: 'cinderglass', name: 'Cinderglass', color: 0x8a4ac0, sell: 20, look: 'gem', text: 'Glass that cooled slowly, under a hill.' },
  { id: 'heartcoal', name: 'Heartcoal', color: 0xff5a2a, sell: 36, look: 'gem', text: 'A coal that has never gone out.' },
  { id: 'brandsteel', name: 'Brandsteel', color: 0x9ab0d0, sell: 48, look: 'ore', text: 'Steel nobody made. It is only found deep.' },
  { id: 'comb', name: 'Brand Comb', color: 0xf0b83a, sell: 14, look: 'comb', text: 'Smoky honey in black wax.' },
  { id: 'jelly', name: 'Royal Jelly', color: 0xfff0b0, sell: 60, look: 'jar', text: 'A queen gives it up when she is beaten, and only then.' },
];
export const getGood = (id: string): GoodDef | undefined => GOODS.find((g) => g.id === id);

export interface PlantDef {
  id: string; name: string; color: number; leaf: number;
  /** Coins at a board. */
  price: number;
  /** Growing time. A blood plant has none: it wants `kills`. */
  ms: number; kills?: number;
  /** The garden it grows a fifth faster in. */
  home: string;
  look: 'bloom' | 'pepper' | 'root' | 'thirst' | 'lily' | 'honey' | 'candle';
  text: string;
  /** Bears a second time, half as long after the first. */
  twice?: true;
  /** One set is picked, by weight, when it is planted. */
  bears: [number, string[]][];
}
export const PLANTS: readonly PlantDef[] = [
  { id: 'ashbloom', name: 'Ashbloom', color: 0xff8a3a, leaf: 0x7a6a62, price: 12, ms: HOUR, home: 'hearth', look: 'bloom',
    text: 'Bears coins, and often another seed.', bears: [[5, ['coins:34']], [4, ['coins:26', 'seed:ashbloom:1']], [1, ['coins:30', 'seed:emberthirst:1']]] },
  { id: 'emberpepper', name: 'Ember Pepper', color: 0xe02a1a, leaf: 0x4a6a2a, price: 34, ms: 3 * HOUR, home: 'hearth', look: 'pepper',
    text: 'Bears a potion.', bears: [[3, ['burning:l']], [3, ['damage:l']], [3, ['speed:l']], [2, ['brawler:l']], [1, ['burning:g']]] },
  { id: 'brandroot', name: 'Brandroot', color: 0xc05a2a, leaf: 0x5a4a3a, price: 70, ms: 6 * HOUR, home: 'hearth', look: 'root',
    text: 'Bears an orb and a crate.', bears: [[6, ['orbs:1', 'crate:treasure-common']], [3, ['orbs:2', 'crate:treasure-common']], [1, ['orbs:2', 'crate:treasure-rare']]] },
  { id: 'emberthirst', name: 'Emberthirst', color: 0xb0102a, leaf: 0x3a1018, price: 55, ms: 0, kills: 6, home: 'hearth', look: 'thirst',
    text: 'Time does nothing for it. It grows when you win a fight, any fight.', bears: [[5, ['crate:item-common', 'orbs:1']], [3, ['crate:item-rare']], [1, ['crate:item-rare', 'nuclei:1']]] },
  { id: 'candlelily', name: 'Candle Lily', color: 0xfff0c8, leaf: 0x8aa04a, price: 22, ms: 2 * HOUR, home: 'candlewick', look: 'lily',
    text: 'Bears shards. While it grows, the hives here fill faster.', bears: [[5, ['shards:14']], [3, ['shards:20']], [1, ['shards:20', 'seed:honeywick:1']]] },
  { id: 'honeywick', name: 'Honeywick', color: 0xf0b030, leaf: 0x7a8a3a, price: 48, ms: 5 * HOUR, home: 'candlewick', look: 'honey',
    text: 'Bears Brand Comb and a Heal Potion.', bears: [[3, ['good:comb:2', 'heal:l']], [2, ['good:comb:3', 'heal:l']], [1, ['good:comb:3', 'heal:g']]] },
  { id: 'everwick', name: 'Everwick', color: 0xffe89a, leaf: 0xd8c8a8, price: 110, ms: 12 * HOUR, home: 'candlewick', look: 'candle', twice: true,
    text: 'Bears a nucleus, then bears again in half the time.', bears: [[4, ['nuclei:1']], [1, ['nuclei:1', 'crate:treasure-rare']]] },
];
export const getPlant = (id: string): PlantDef | undefined => PLANTS.find((p) => p.id === id);

/** What a notice board makes. */
export interface CraftDef { court: string; makes: string; needs: string[]; text?: string; /** Tools go up to here. */ max?: number }
export interface ToolDef { id: string; name: string; text: string; max: number }
export const TOOLS: readonly ToolDef[] = [
  { id: 'lamp', name: 'Miner\'s Lamp', text: 'You see further underground.', max: 3 },
  { id: 'vest', name: 'Padded Coat', text: 'One more heart underground.', max: 3 },
  { id: 'drill', name: 'Drill Bore', text: 'The steam drill cuts faster and takes longer to burst.', max: 3 },
  { id: 'pouch', name: 'Keg Pouch', text: 'Two more kegs go down into the powder mine with you.', max: 3 },
];
export const CRAFTS: readonly CraftDef[] = [
  { court: 'caldera', makes: 'rod:rod-clinker', needs: ['coins:220'] },
  { court: 'caldera', makes: 'rod:rod-brandsteel', needs: ['good:brandsteel:5', 'good:heartcoal:3', 'coins:300'] },
  { court: 'caldera', makes: 'magmaskin:l', needs: ['fish:fish-slag-carp:2', 'fish:fish-ember-eel:1'] },
  { court: 'caldera', makes: 'magmaskin:x', needs: ['fish:fish-slag-carp:2', 'fish:fish-glassback-ray:1', 'good:cinderglass:2'] },
  { court: 'caldera', makes: 'cinderjaw:l', needs: ['fish:fish-ember-eel:2', 'fish:fish-glassback-ray:1'] },
  { court: 'caldera', makes: 'cinderjaw:x', needs: ['fish:fish-cinderjaw:1'] },
  { court: 'corona', makes: 'sunspill:l', needs: ['fish:fish-photon-tetra:3', 'fish:fish-arc-lamprey:1'] },
  { court: 'corona', makes: 'sunspill:x', needs: ['fish:fish-sunspot:1'] },
  { court: 'corona', makes: 'charge:l', needs: ['fish:fish-arc-lamprey:2'] },
  { court: 'boilerworks', makes: 'tool:drill', needs: ['good:brasslode:5', 'coins:60'] },
  { court: 'boilerworks', makes: 'tool:lamp', needs: ['good:clinker:6', 'good:brasslode:3'] },
  { court: 'boilerworks', makes: 'mining:l', needs: ['good:cinderglass:1', 'good:clinker:4'] },
  { court: 'powder', makes: 'tool:pouch', needs: ['good:saltpetre:5', 'coins:60'] },
  { court: 'powder', makes: 'tool:vest', needs: ['good:clinker:6', 'good:cinderglass:2'] },
  { court: 'powder', makes: 'blast:l', needs: ['good:saltpetre:3', 'good:clinker:2'] },
  { court: 'hearth', makes: 'grow:l', needs: ['good:saltpetre:3', 'coins:30'] },
  { court: 'hearth', makes: 'seed:brandroot:1', needs: ['good:heartcoal:1'] },
  { court: 'candlewick', makes: 'mead:l', needs: ['good:comb:4'] },
  { court: 'candlewick', makes: 'mead:x', needs: ['good:comb:4', 'good:jelly:1'] },
  { court: 'candlewick', makes: 'pollen:l', needs: ['good:comb:3', 'coins:20'] },
];
/** Seeds a board sells. */
export const SEED_STOCK: Record<string, string[]> = {
  hearth: ['ashbloom', 'emberpepper', 'brandroot', 'emberthirst'], candlewick: ['candlelily', 'honeywick', 'everwick', 'ashbloom'],
};

/** Something a board pays for, once. Counted from the first day, whether or not the board has been read. */
export interface GoalDef { id: string; court: string; what: string; count: number; text: string; gives: string[] }
export const GOALS: readonly GoalDef[] = [
  { id: 'lava10', court: 'caldera', what: 'lava', count: 8, text: 'Catch 8 fish out of the lava', gives: ['focus:magma-grog'] },
  { id: 'cinderjaw', court: 'caldera', what: 'fish:fish-cinderjaw', count: 1, text: 'Land Old Cinderjaw', gives: ['focus:lead-homecoming', 'crate:item-epic'] },
  { id: 'fishfights', court: 'caldera', what: 'fishfight', count: 3, text: 'Win 3 fights against fish', gives: ['orbs:3', 'crate:treasure-rare'] },
  { id: 'lamprey', court: 'corona', what: 'fish:fish-arc-lamprey', count: 2, text: 'Catch 2 Arc Lampreys', gives: ['focus:plasma-faultline'] },
  { id: 'surge', court: 'corona', what: 'surge', count: 12, text: 'Let go for 12 discharges', gives: ['orbs:2', 'sunspill:l'] },
  { id: 'sunspot', court: 'corona', what: 'fish:fish-sunspot', count: 1, text: 'Land a Sunspot', gives: ['crate:item-epic', 'orbs:3'] },
  { id: 'boiler3', court: 'boilerworks', what: 'guard:boilerworks:3', count: 1, text: 'Beat the guardian on floor 3 of the Undercroft', gives: ['focus:pressure-jackhammer'] },
  { id: 'ore40', court: 'boilerworks', what: 'mined', count: 40, text: 'Dig up 40 lumps of ore, anywhere', gives: ['focus:steel-derby'] },
  { id: 'boiler6', court: 'boilerworks', what: 'guard:boilerworks:6', count: 1, text: 'Beat the guardian on floor 6 of the Undercroft', gives: ['crate:item-epic', 'good:brandsteel:3'] },
  { id: 'blast', court: 'powder', what: 'blast4', count: 1, text: 'Break 4 lumps of ore with one keg', gives: ['focus:gunpowder-bombardier'] },
  { id: 'chests', court: 'powder', what: 'chest', count: 5, text: 'Open 5 chests underground', gives: ['focus:flint-blur'] },
  { id: 'powder6', court: 'powder', what: 'guard:powder:6', count: 1, text: 'Beat the guardian on floor 6 of the Lode', gives: ['crate:item-epic', 'good:heartcoal:3'] },
  { id: 'harvest5', court: 'hearth', what: 'harvest', count: 4, text: 'Harvest 4 plants', gives: ['focus:fire-rush'] },
  { id: 'thirst', court: 'hearth', what: 'harvest:emberthirst', count: 1, text: 'Harvest an Emberthirst', gives: ['focus:alcohol-flambe'] },
  { id: 'stoke', court: 'hearth', what: 'stoke', count: 25, text: 'Land 25 good pumps on the bellows', gives: ['seed:brandroot:2', 'grow:l'] },
  { id: 'combs', court: 'candlewick', what: 'comb', count: 8, text: 'Take 8 combs from the hives', gives: ['focus:wax-honeypot'] },
  { id: 'queen', court: 'candlewick', what: 'queen', count: 1, text: 'Beat a hive\'s queen', gives: ['seed:everwick:1', 'orbs:2'] },
  { id: 'bees', court: 'candlewick', what: 'bees', count: 5, text: 'Lead bees to 5 growing plants', gives: ['mead:l', 'seed:honeywick:2'] },
];
