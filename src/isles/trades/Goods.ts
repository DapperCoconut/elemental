/** What the gardens grow: every plant, base and crossed. Pure data. What a plant bears is written as tokens (`skills/Pay.ts`); how it looks is in `skills/gardening/PlantArt.ts`. */

const MIN = 60_000, HOUR = 60 * MIN;

/** What a plant wants: minutes, hours, won fights, a day and then the axe, a climb, something taller beside it, the dark of Fangmire, or the sun of Solmara. */
export type PlantKind = 'quick' | 'day' | 'blood' | 'tree' | 'stalk' | 'shade' | 'dusk' | 'sun';
/** How its body grows, and what stands on top of it. */
export type Form = 'stems' | 'bush' | 'rosette' | 'vine' | 'trellis' | 'tree' | 'poplar' | 'willow' | 'cedar' | 'spring' | 'caps' | 'stalk' | 'cabbage' | 'arch' | 'maw' | 'own';
export type Head =
  | 'daisy' | 'lily' | 'bell' | 'pod' | 'tuft' | 'comb' | 'flame' | 'gear' | 'book' | 'brain' | 'window' | 'drop' | 'thistle' | 'bulb' | 'star' | 'wheel' | 'pitcher' | 'quill'
  | 'brush' | 'note' | 'kettle' | 'web' | 'fangs' | 'berry' | 'cap' | 'puff' | 'atom' | 'pillow' | 'acorn' | 'clock' | 'rose' | 'crown' | 'squid' | 'blade' | 'moon' | 'none';
export interface PlantLook { form: Form; head: Head; /** How many heads. */ n: number; /** Its height in a bed, in pixels. */ h: number; /** The second colour of its heads. */ c2: number }

export interface PlantDef {
  id: string; name: string; tier: number; kind: PlantKind;
  /** The gardening court that sells its seed, and where it grows a fifth faster. */
  court: string;
  color: number; leaf: number;
  /** Coins at a seed stall. */
  price: number;
  /** Growing time. A blood plant has none: it wants `kills`. */
  ms: number; kills?: number;
  look: PlantLook;
  text: string;
  /** Bears a second time, half as long after the first. */
  twice?: true;
  /** Stays in the bed when it is harvested, and grows back. */
  cut?: true;
  /** Shade plants can grow beside it. */
  tall?: true;
  /** One set is picked, by weight, when it is planted. */
  bears: [number, string[]][];
  /** The two kinds it comes up between. Its seed is never sold. */
  cross?: [string, string];
  /** A cross of crosses. */
  deep?: true;
}
type Extra = Partial<Pick<PlantDef, 'kills' | 'twice' | 'cut' | 'tall'>>;
const look = (form: Form, head: Head, n: number, h: number, c2: number): PlantLook => ({ form, head, n, h, c2 });
const p = (id: string, name: string, tier: number, kind: PlantKind, court: string, color: number, leaf: number, price: number, ms: number, l: PlantLook, text: string, bears: [number, string[]][], x: Extra = {}): PlantDef =>
  ({ id, name, tier, kind, court, color, leaf, price, ms, look: l, text, bears, ...x });
const all = (...t: string[]): [number, string[]][] => [[1, t]];
const TREE: Extra = { cut: true, tall: true };

const BASE: readonly PlantDef[] = [
  // ── Tier 1: Brandmark and the Drowned Reach ──
  p('flax', 'Flax', 1, 'quick', 'hearth', 0x8ab0ff, 0x9ab86a, 3, 6 * MIN, look('stems', 'daisy', 6, 46, 0xe8dca0), 'Blue for a morning, then cloth.', [[3, ['good:flax:3']], [2, ['good:flax:4']]]),
  p('cinderbean', 'Cinder Bean', 1, 'quick', 'hearth', 0xd8643a, 0x7a8a3a, 5, 10 * MIN, look('trellis', 'pod', 6, 50, 0x3a1a10), 'Feed for everything else you grow.', [[3, ['keep:feed:2', 'good:leaf1:1']], [1, ['keep:feed:3', 'good:saltpetre:1']]]),
  p('ashbloom', 'Ashbloom', 1, 'day', 'hearth', 0xff8a3a, 0x7a6a62, 12, HOUR, look('own', 'none', 3, 46, 0xa09088), 'Cinderleaf and coins, and often another seed.', [[5, ['coins:20', 'good:leaf1:3']], [4, ['coins:14', 'good:leaf1:3', 'seed:ashbloom:1']], [1, ['coins:20', 'good:leaf1:3', 'seed:emberthirst:1']]]),
  p('emberpepper', 'Ember Pepper', 1, 'day', 'hearth', 0xe02a1a, 0x4a6a2a, 34, 3 * HOUR, look('own', 'none', 5, 44, 0xffb04a), 'Bears a potion.', [[3, ['burning:l', 'good:leaf1:2']], [3, ['damage:l', 'good:leaf1:2']], [3, ['speed:l', 'good:leaf1:2']], [2, ['brawler:l']], [1, ['burning:g']]]),
  p('brandroot', 'Brandroot', 1, 'day', 'hearth', 0xc05a2a, 0x5a4a3a, 70, 6 * HOUR, look('own', 'none', 1, 26, 0xffd27a), 'Bears an orb and a crate.', [[6, ['orbs:1', 'crate:treasure-common']], [3, ['orbs:2', 'crate:treasure-common']], [1, ['orbs:2', 'crate:treasure-rare']]]),
  p('emberthirst', 'Emberthirst', 1, 'blood', 'hearth', 0xb0102a, 0x3a1018, 55, 0, look('own', 'none', 1, 40, 0x1a0408), 'Time does nothing for it. It grows when you win a fight, any fight.', [[5, ['crate:item-common', 'orbs:1']], [3, ['crate:item-rare']], [1, ['crate:item-rare', 'nuclei:1']]], { kills: 6 }),
  p('candlelily', 'Candle Lily', 1, 'day', 'candlewick', 0xfff0c8, 0x8aa04a, 22, 2 * HOUR, look('own', 'none', 3, 44, 0xff9a3a), 'Bears shards. While it grows, the hives here fill faster.', [[5, ['shards:14', 'good:leaf1:2']], [3, ['shards:20', 'good:leaf1:2']], [1, ['shards:20', 'seed:honeywick:1']]]),
  p('honeywick', 'Honeywick', 1, 'day', 'candlewick', 0xf0b030, 0x7a8a3a, 48, 5 * HOUR, look('own', 'none', 3, 40, 0x6a3a10), 'Bears Brand Comb and a Heal Potion.', [[3, ['good:comb:2', 'heal:l']], [2, ['good:comb:3', 'heal:l']], [1, ['good:comb:3', 'heal:g']]]),
  p('everwick', 'Everwick', 1, 'day', 'candlewick', 0xffe89a, 0xd8c8a8, 110, 12 * HOUR, look('own', 'none', 3, 46, 0xffa03a), 'Bears a nucleus, then bears again in half the time.', [[4, ['nuclei:1', 'good:leaf1:4']], [1, ['nuclei:1', 'crate:treasure-rare']]], { twice: true }),
  p('reedquill', 'Reedquill', 1, 'quick', 'inkwell', 0xf0e8d8, 0x4a8a6a, 6, 14 * MIN, look('stems', 'quill', 5, 56, 0x2a2a7a), 'Cut one and it writes by itself for a minute.', [[3, ['good:dye:1', 'good:flax:2']], [1, ['good:dye:2', 'good:flax:2']]]),
  p('inkbell', 'Inkbell', 1, 'day', 'inkwell', 0x4a4ad0, 0x3a7a6a, 16, 90 * MIN, look('arch', 'squid', 3, 50, 0x9aa0ff), 'Each bell fills with dye and then spills it.', [[3, ['good:dye:4']], [2, ['good:dye:3', 'good:leaf1:2']]]),

  // ── Tier 2: Thornwild and Highspire ──
  p('silkbriar', 'Silk Briar', 2, 'quick', 'bloom', 0xe08ab0, 0x6a8a4a, 9, 14 * MIN, look('bush', 'rose', 5, 34, 0xffd8e8), 'A thorn bush that spins.', [[3, ['good:briarsilk:3']], [1, ['good:briarsilk:4', 'good:leaf2:1']]]),
  p('thornmint', 'Thornmint', 2, 'day', 'bloom', 0x7ae0a0, 0x3a9a5a, 26, 2 * HOUR, look('rosette', 'thistle', 1, 40, 0xd8ffe0), 'Smells clean. Bites.', all('good:leaf2:5')),
  p('bellrose', 'Bellrose', 2, 'day', 'bloom', 0xff6a8a, 0x5a8a3a, 40, 4 * HOUR, look('arch', 'rose', 3, 48, 0xffc0d0), 'It rings when it is ready.', [[4, ['good:leaf2:4', 'shards:22']], [1, ['good:leaf2:4', 'shards:22', 'crate:item-rare']]]),
  p('wolfsmaw', 'Wolfsmaw', 2, 'blood', 'bloom', 0x8a5a7a, 0x4a3a4a, 90, 0, look('maw', 'thistle', 1, 46, 0xe8c8ff), 'Win fights, and it grows. It howls if you forget it.', [[5, ['crate:item-rare', 'good:leaf2:6']], [2, ['crate:item-epic', 'orbs:1']]], { kills: 8 }),
  p('mooncap', 'Mooncap', 2, 'shade', 'spore', 0xa8c0ff, 0x5a6a8a, 30, 3 * HOUR, look('caps', 'cap', 3, 40, 0xffffff), 'Glows enough to read by, once it has been left alone in the dark.', all('good:leaf2:5', 'good:compost:3')),
  p('puffling', 'Puffling', 2, 'shade', 'spore', 0xe8d8b0, 0x8a6a4a, 18, HOUR, look('caps', 'puff', 5, 22, 0xb08a5a), 'Do not step on it. All right, once.', all('good:compost:6', 'good:leaf2:1')),
  p('heartoak', 'Heart Oak', 2, 'tree', 'slumber', 0xe04a4a, 0x5a8a3a, 60, 14 * HOUR, look('tree', 'acorn', 5, 86, 0x8a4a2a), 'Red all the way through. Cut it, and it starts again.', all('good:heartwood:8'), TREE),
  p('pillowpoplar', 'Pillow Poplar', 2, 'tree', 'slumber', 0xfff4f8, 0x9ab88a, 50, 10 * HOUR, look('poplar', 'pillow', 6, 92, 0xe08ab0), 'The prince here naps under it, and wakes up in briar-silk.', all('good:briarsilk:7', 'good:heartwood:1'), TREE),
  p('drowsebell', 'Drowsebell', 2, 'day', 'slumber', 0xb0a0f0, 0x6a7a9a, 46, 5 * HOUR, look('arch', 'bell', 4, 42, 0xfff0a8), 'Nods, and so do you.', [[3, ['good:leaf2:3', 'heal:b']], [3, ['good:leaf2:3', 'clock:b']], [1, ['good:leaf2:3', 'swift:b']]]),
  p('beanstalk', 'Beanstalk', 2, 'stalk', 'fable', 0x8ae04a, 0x4a9a3a, 80, 2 * HOUR, look('stalk', 'pod', 4, 150, 0xffe07a), 'Climb it. Somebody lives on every leaf, and the further from Highspire it is planted the more leaves it has.', all('good:leaf2:8', 'crate:treasure-rare'), { tall: true }),

  // ── Tier 3: Bedrock Hold and Voltreach ──
  p('kettlegourd', 'Kettle Gourd', 3, 'quick', 'potter', 0xd8a05a, 0x7a9a4a, 16, 12 * MIN, look('vine', 'kettle', 3, 26, 0x8a4a2a), 'It whistles when the feed inside is done.', [[3, ['keep:feed:4', 'good:leaf3:1']], [1, ['keep:feed:5', 'good:leaf3:1']]]),
  p('stormsage', 'Stormsage', 3, 'day', 'potter', 0x7ad8e8, 0x5a8a9a, 44, 150 * MIN, look('bush', 'star', 6, 42, 0xfff08a), 'Every leaf has a charge in it. Pick with one hand.', all('good:leaf3:5')),
  p('claypitcher', 'Clay Pitcher', 3, 'day', 'potter', 0xc8714a, 0x8a8a4a, 62, 5 * HOUR, look('stems', 'pitcher', 3, 40, 0x6ac8e8), 'A plant that fills itself. Nobody has found out what with.', [[3, ['good:leaf3:3', 'damage:b']], [3, ['good:leaf3:3', 'heal:b']], [1, ['good:leaf3:3', 'brawler:b']]]),
  p('ironoak', 'Iron Oak', 3, 'tree', 'potter', 0x9aa0a8, 0x5a6a5a, 110, 16 * HOUR, look('tree', 'berry', 6, 92, 0xd8643a), 'Bring a friend, and a second axe.', all('good:ironbark:8'), TREE),
  p('glowthistle', 'Glowthistle', 3, 'day', 'halflife', 0xa0ff5a, 0x4a6a4a, 50, 3 * HOUR, look('stems', 'thistle', 4, 48, 0xe8ffb0), 'The gardeners of Halflife say the glow is normal.', [[3, ['good:leaf3:4', 'coins:50']], [1, ['good:leaf3:4', 'coins:50', 'good:cinderglass:2']]]),
  p('atomroot', 'Atomroot', 3, 'day', 'halflife', 0x6affd0, 0x3a5a5a, 90, 7 * HOUR, look('rosette', 'atom', 1, 46, 0xff6ad8), 'It is in two places until you pick it.', [[4, ['orbs:2', 'good:leaf3:3']], [2, ['orbs:2', 'crate:treasure-rare']], [1, ['nuclei:1', 'good:leaf3:3']]]),
  p('bloodbulb', 'Bloodbulb', 3, 'blood', 'halflife', 0xff3a4a, 0x4a2a3a, 140, 0, look('maw', 'bulb', 1, 46, 0xfff0a0), 'Win fights, and it lights up, one tooth at a time.', [[4, ['crate:item-rare', 'crate:treasure-rare']], [2, ['crate:item-epic', 'orbs:2']]], { kills: 10 }),
  p('rubbertree', 'Rubber Tree', 3, 'tree', 'bounce', 0xf0e8f0, 0x3a8a6a, 90, 12 * HOUR, look('spring', 'drop', 5, 88, 0x6a7a80), 'Bleeds rubbercloth. You can tap it halfway.', all('good:rubbercloth:7'), TREE),
  p('springvine', 'Springvine', 3, 'quick', 'bounce', 0xff9a3a, 0x3aa07a, 18, 15 * MIN, look('trellis', 'berry', 7, 54, 0xffe08a), 'Pull, and it pulls back.', [[2, ['good:rubbercloth:2']], [1, ['good:rubbercloth:2', 'good:leaf3:2']]]),

  // ── Tier 4: Fangmire and Lotterhaven ──
  p('nightshade', 'Nightshade', 4, 'dusk', 'fang', 0x7a3ac0, 0x3a4a3a, 70, 3 * HOUR, look('bush', 'berry', 8, 42, 0xd8a0ff), 'Every part of it is a bad idea.', all('good:leaf4:5')),
  p('fanglily', 'Fang Lily', 4, 'dusk', 'fang', 0x9ad83a, 0x3a5a3a, 90, 5 * HOUR, look('stems', 'fangs', 3, 50, 0xfff8e0), 'It smiles. It should not be able to.', [[3, ['good:leaf4:4', 'vile:l']], [1, ['good:leaf4:4', 'vile:b']]]),
  p('silkspinner', 'Silkspinner', 4, 'dusk', 'fang', 0xd8d0f0, 0x5a4a6a, 120, 8 * HOUR, look('willow', 'web', 5, 90, 0x8a7ac0), 'The webs are its own. It is very proud of them.', all('good:websilk:7'), TREE),
  p('gravewillow', 'Grave Willow', 4, 'dusk', 'grave', 0x8a9ab0, 0x5a6a6a, 130, 18 * HOUR, look('willow', 'flame', 5, 92, 0x8affe0), 'It leans over whoever needs it.', all('good:gravewood:8'), TREE),
  p('mourncap', 'Mourncap', 4, 'shade', 'grave', 0x4a4a5a, 0x8a8a9a, 76, 5 * HOUR, look('caps', 'cap', 4, 44, 0x8affe0), 'They come up in a ring, and lean in.', [[3, ['good:leaf4:4', 'good:compost:4']], [1, ['good:leaf4:4', 'crate:item-rare']]]),
  p('bloodrose', 'Bloodrose', 4, 'blood', 'grave', 0xd0102a, 0x2a2a2a, 220, 0, look('maw', 'rose', 1, 50, 0xff7a8a), 'Win fights. It counts them, and so does whoever is under it.', [[4, ['crate:item-epic', 'good:leaf4:6']], [2, ['crate:item-epic', 'orbs:3']], [1, ['crate:item-legend']]], { kills: 12 }),
  p('cogweed', 'Cogweed', 4, 'quick', 'clockwork', 0xd8a84a, 0x6a8a7a, 26, 15 * MIN, look('stems', 'gear', 5, 46, 0x8a5a2a), 'Nobody plants it on purpose, except you. It is very good feed.', [[3, ['keep:feed:4', 'good:leaf4:2']], [1, ['keep:feed:4', 'good:leaf4:2', 'coins:40']]]),
  p('hourflower', 'Hourflower', 4, 'day', 'clockwork', 0xfff0d0, 0x8a7a4a, 120, 6 * HOUR, look('rosette', 'clock', 1, 54, 0xd8a84a), 'Opens on the hour. You have to guess which.', [[3, ['clock:g', 'good:leaf4:3']], [2, ['orbs:2', 'good:leaf4:4']]]),
  p('wisecabbage', 'Wise Cabbage', 4, 'day', 'mind', 0xffa0c0, 0x8a6ab0, 90, 4 * HOUR, look('cabbage', 'brain', 1, 34, 0xffd8e8), 'It knows what you are about to do. It is a cabbage, so it does not mind.', [[3, ['good:leaf4:4', 'shards:45']], [1, ['good:leaf4:5', 'shards:60', 'marks:1']]]),

  // ── Tier 5: Choirholm and Solmara ──
  p('choirbell', 'Choirbell', 5, 'day', 'cathedral', 0xffe8a0, 0x7a8ab0, 110, 5 * HOUR, look('arch', 'note', 4, 52, 0x6a8ad0), 'Four to a stem, and each has its own part.', all('good:leaf5:5')),
  p('rosewindow', 'Rose Window', 5, 'day', 'cathedral', 0xe04a8a, 0x4a5a7a, 160, 8 * HOUR, look('rosette', 'window', 1, 58, 0x4ac0ff), 'Hold it up to the light.', [[4, ['crate:treasure-epic', 'good:leaf5:3']], [1, ['crate:treasure-legend', 'good:leaf5:3']]]),
  p('songcedar', 'Singing Cedar', 5, 'tree', 'cathedral', 0xffd08a, 0x4a7a5a, 220, 20 * HOUR, look('cedar', 'note', 6, 104, 0xe09a5a), 'It hums at night, a little flat.', all('good:singcedar:8'), TREE),
  p('papyra', 'Papyra', 5, 'quick', 'libretto', 0xf8f0d8, 0x9a8a5a, 32, 15 * MIN, look('stems', 'book', 4, 46, 0xb03a3a), 'A new page every morning. The plot is not good.', [[3, ['good:leaf5:2']], [1, ['good:leaf5:2', 'keep:feed:3']]]),
  p('inkrose', 'Critic\'s Rose', 5, 'blood', 'libretto', 0x3a3a8a, 0x3a3a3a, 320, 0, look('maw', 'quill', 1, 52, 0xf8f0d8), 'It wants fights won, and it writes them up.', [[4, ['crate:item-epic', 'good:leaf5:8']], [2, ['crate:item-legend', 'orbs:3']]], { kills: 16 }),
  p('dawnweaver', 'Dawnweaver', 5, 'sun', 'noon', 0xffd8b0, 0xd8a86a, 180, 12 * HOUR, look('poplar', 'star', 7, 90, 0xff9a8a), 'Spins all night, and is done just before you wake.', all('good:dawnweave:7'), TREE),
  p('sunwheel', 'Sunwheel', 5, 'sun', 'noon', 0xffc42a, 0x7a9a3a, 170, 14 * HOUR, look('rosette', 'wheel', 1, 74, 0x8a4a1a), 'It follows you round the garden. You are the sun now.', all('good:leaf5:10'), { tall: true }),
  p('noonfire', 'Noonfire', 5, 'sun', 'noon', 0xff6a1a, 0xe0a03a, 300, 24 * HOUR, look('stems', 'flame', 5, 62, 0xfff8c0), 'A whole day, for the best there is.', [[4, ['nuclei:2', 'good:leaf5:5']], [2, ['orbs:4', 'good:leaf5:6']], [1, ['crate:item-legend', 'good:leaf5:6']]]),
  p('paintbrush', 'Paintbrush', 5, 'day', 'mural', 0xff5ac0, 0x6a9ab0, 130, 6 * HOUR, look('stems', 'brush', 6, 52, 0x4ad0ff), 'No two the same colour. It checks.', [[3, ['good:leaf5:4', 'good:dye:5']], [1, ['good:leaf5:4', 'good:dye:5', 'crate:treasure-epic']]]),
];

const x = (id: string, name: string, tier: number, parents: [string, string], color: number, leaf: number, hours: number, l: PlantLook, text: string, bears: [number, string[]][], more: Extra & { kind?: PlantKind } = {}): PlantDef =>
  ({ ...p(id, name, tier, more.kind ?? 'day', '', color, leaf, 60 * tier * tier, hours * HOUR, l, text, bears, more), cross: parents });
const CROSSES: readonly PlantDef[] = [
  x('emberlily', 'Ember Lily', 1, ['ashbloom', 'candlelily'], 0xff7a4a, 0x8a7a4a, 2, look('stems', 'lily', 4, 50, 0xfff0a0), 'The petals are ash and the middle is still lit.', all('good:leaf1:8', 'shards:25')),
  x('pepperwick', 'Pepperwick', 1, ['emberpepper', 'honeywick'], 0xffa02a, 0x6a7a2a, 4, look('bush', 'comb', 5, 42, 0xe02a1a), 'Sweet first. Then not.', all('good:comb:5', 'burning:b')),
  x('tideflax', 'Tideflax', 1, ['flax', 'inkbell'], 0x3a6ae0, 0x7aa08a, 1, look('stems', 'drop', 7, 54, 0xe8dca0), 'Cloth that is already blue.', all('good:flax:9', 'good:dye:4')),
  x('mintbell', 'Mintbell', 2, ['thornmint', 'bellrose'], 0x8affd8, 0x3a9a7a, 4, look('arch', 'bell', 5, 54, 0xff8aa0), 'It rings cold.', all('good:leaf2:10', 'shards:30')),
  x('moonmoss', 'Moonmoss', 2, ['mooncap', 'puffling'], 0xc0d8ff, 0x6a8a9a, 3, look('caps', 'moon', 5, 36, 0xfff8d0), 'Waxes for a week, all in one afternoon.', all('good:compost:12', 'good:leaf2:5'), { kind: 'shade' }),
  x('dreamrose', 'Dreamrose', 2, ['drowsebell', 'silkbriar'], 0xd08aff, 0x7a7aaa, 5, look('bush', 'pillow', 5, 46, 0xffc0f0), 'You will not remember picking it.', all('good:briarsilk:10', 'swift:b')),
  x('stormpitcher', 'Storm Pitcher', 3, ['stormsage', 'claypitcher'], 0x5a9aff, 0x6a8a6a, 5, look('stems', 'pitcher', 4, 50, 0xfff06a), 'There is weather in it.', all('good:leaf3:9', 'charge:b')),
  x('glowgourd', 'Glowgourd', 3, ['glowthistle', 'kettlegourd'], 0xc8ff3a, 0x5a8a3a, 3, look('vine', 'bulb', 4, 30, 0x3a6a1a), 'Halflife lights its streets with them.', all('good:leaf3:6', 'keep:feed:8', 'coins:90')),
  x('nightcog', 'Nightcog', 4, ['nightshade', 'cogweed'], 0x9a5ae0, 0x5a6a5a, 4, look('trellis', 'gear', 6, 58, 0xd8a84a), 'It ticks, but only when your back is turned.', all('good:leaf4:10', 'clock:g'), { kind: 'dusk' }),
  x('hymnal', 'Hymnal', 5, ['papyra', 'choirbell'], 0xfff0b0, 0x8a7ab0, 6, look('rosette', 'book', 1, 60, 0xe0b03a), 'Open it at any page and it starts.', all('good:leaf5:11', 'harmony:b')),
  // Crosses of crosses.
  x('kingspepper', 'King\'s Pepper', 2, ['pepperwick', 'brandroot'], 0xd0202a, 0x7a5a2a, 8, look('bush', 'crown', 4, 50, 0xffc83a), 'It expects to be picked last.', all('orbs:3', 'good:comb:6', 'damage:g')),
  x('lanternlily', 'Lantern Lily', 2, ['emberlily', 'mooncap'], 0xffb86a, 0x6a6a9a, 5, look('arch', 'flame', 4, 58, 0xa8c0ff), 'For finding your way home from the other flowers.', all('good:leaf2:12', 'good:leaf1:8', 'shards:45')),
  x('bluebriar', 'Blue Briar', 2, ['tideflax', 'silkbriar'], 0x6a7aff, 0x4a7a5a, 3, look('bush', 'star', 7, 44, 0xffb0e0), 'The thorns are the soft part.', all('good:briarsilk:12', 'good:dye:8')),
  x('tempestmint', 'Tempest Mint', 3, ['mintbell', 'stormpitcher'], 0x4affff, 0x3a8aaa, 6, look('rosette', 'atom', 1, 62, 0xfff06a), 'Stand back. Further.', all('good:leaf3:14', 'overclock:b')),
  x('thunderrose', 'Thunderrose', 3, ['dreamrose', 'glowthistle'], 0xff5ad0, 0x5a5a8a, 7, look('stems', 'rose', 5, 58, 0xc8ff3a), 'It goes off at night.', all('good:leaf3:10', 'orbs:3')),
  x('mossjar', 'Moss Jar', 3, ['moonmoss', 'stormsage'], 0x7affb0, 0x4a7a5a, 4, look('caps', 'pitcher', 4, 42, 0xc0d8ff), 'Something lives in each of them. Something small.', all('good:compost:20', 'good:leaf3:8', 'good:saltpetre:6'), { kind: 'shade' }),
  x('moongourd', 'Moongourd', 4, ['glowgourd', 'wisecabbage'], 0xe8e0ff, 0x7a6ab0, 7, look('vine', 'moon', 4, 36, 0xffa0c0), 'It thinks about the sea.', all('good:leaf4:12', 'shards:110')),
  x('widowbell', 'Widowbell', 4, ['nightcog', 'fanglily'], 0x3a2a4a, 0x6a5a7a, 8, look('arch', 'web', 5, 62, 0xff4a6a), 'She is waiting for somebody, and it might be you.', all('good:websilk:12', 'good:leaf4:6'), { kind: 'dusk' }),
  x('goldenscore', 'Golden Score', 5, ['hymnal', 'rosewindow'], 0xffd83a, 0x6a6a9a, 10, look('trellis', 'note', 8, 66, 0xe04a8a), 'Every note is the right one.', all('crate:treasure-legend', 'good:leaf5:10')),
  x('everking', 'Everking', 5, ['kingspepper', 'sunwheel'], 0xffb01a, 0x8a3a2a, 16, look('rosette', 'crown', 1, 78, 0xff3a5a), 'The last plant in the book. It has been expecting you.', all('nuclei:2', 'orbs:4', 'good:leaf5:12'), { kind: 'sun', tall: true }),
].map((c, i) => (i < 10 ? c : { ...c, deep: true as const }));

export const PLANTS: readonly PlantDef[] = [...BASE, ...CROSSES];
const byId = new Map(PLANTS.map((d) => [d.id, d]));
export const getPlant = (id: string): PlantDef | undefined => byId.get(id);
/** What could come up between these two, or what two crossing kinds make. */
export const crossOf = (a: string, b: string): PlantDef | undefined => CROSSES.find((c) => (c.cross![0] === a && c.cross![1] === b) || (c.cross![0] === b && c.cross![1] === a));
export const isTall = (d: PlantDef): boolean => !!d.tall || d.look.h >= 74;
