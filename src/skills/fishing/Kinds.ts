import type { FishDef } from '../../isles/IslesTypes';

/**
 * The fish that came with the skill: one more to each fishing court, the spirit fish, the eighteen Legends, and the things that
 * steal. Pure data; `content/stores.ts` puts all but the thieves in the book with the rest.
 */

const court = (id: string, isle: string, water: string, name: string, fight: number, size: [number, number], sell: number, color: number, fin: number, shape: FishDef['shape'], flavor: string): FishDef =>
  ({ id: `fish-${id}`, name, home: 'court', water, isle, weight: 7, fight, size, sell, color, fin, shape, flavor });

export const COURT_FISH: readonly FishDef[] = [
  court('pool-hermit', 'water', 'tidewater-pools', 'Pool Hermit', 2, [8, 20], 20, 0xe0a060, 0xf4e0c0, 'crab', 'It moves house every tide, and takes its time choosing.'),
  court('frost-char', 'water', 'rimefast-holes', 'Frost Char', 2, [25, 55], 24, 0xa8dcf0, 0xff8a7a, 'plain', 'Cold enough to burn. Its belly is the only warm colour for miles.'),
  court('fangtooth', 'water', 'abyssal-trench', 'Fangtooth', 3, [20, 50], 34, 0x2a3048, 0x6ae0d0, 'lure', 'It cannot close its mouth. It has made peace with that.'),
  court('antler-trout', 'life', 'wildhunt-ford', 'Antler Trout', 3, [30, 70], 30, 0x9a6a3a, 0xd8c08a, 'long', 'It sheds its antlers every spring, all over the ford.'),
  court('toffee-tench', 'life', 'confection-syrup', 'Toffee Tench', 2, [22, 48], 28, 0xc8782a, 0xffe0a8, 'round', 'Sticky. You will be wearing it until Tuesday.'),
  court('kite-ray', 'air', 'galeward-cloudbank', 'Kite Ray', 3, [60, 130], 36, 0xd0e4ff, 0xff9a6a, 'ray', 'Somebody let go of its string a long time ago.'),
  court('sandswimmer', 'earth', 'dunesea-sands', 'Sandswimmer', 3, [50, 120], 42, 0xd8a860, 0x8a5a30, 'eel', 'It has never seen water and does not see the point.'),
  court('turbine-trout', 'electricity', 'dynamo-race', 'Turbine Trout', 3, [30, 66], 44, 0x7ab0e0, 0xffe04a, 'long', 'Spins as it swims. Hold on with both hands.'),
  court('maybe-carp', 'electricity', 'superposition-well', 'Maybe Carp', 3, [30, 72], 48, 0xb890f0, 0x70f0e0, 'round', 'You have either caught it or you have not.'),
  court('umbra-tench', 'slime', 'umbral-mere', 'Umbra Tench', 3, [24, 54], 52, 0x2a2438, 0x9a7ae0, 'round', 'Its shadow is brighter than it is.'),
  court('silk-loach', 'slime', 'web-pool', 'Silk Loach', 2, [30, 80], 46, 0xe8e0f4, 0xa890d0, 'eel', 'Spins its own net, and has views about yours.'),
  court('baize-bream', 'fate', 'card-pond', 'Baize Bream', 3, [20, 46], 54, 0x2a8a50, 0xf4f0e0, 'plain', 'Green as a card table. It has never lost a hand, having none.'),
  court('forget-me-trout', 'fate', 'remembrance-lethe', 'Forget-me Trout', 3, [26, 60], 56, 0xa8b8e8, 0x6a7ad0, 'slim', 'You have caught it before. You always say that.'),
  court('velvet-tench', 'sound', 'hush-mere', 'Velvet Tench', 4, [28, 60], 66, 0x6a4a7a, 0xc8a8d8, 'round', 'It makes no sound at all, and would like the same from you.'),
  court('wickfish', 'light', 'lantern-lake', 'Wickfish', 4, [16, 40], 70, 0xffe8b0, 0xffa030, 'lure', 'Lit at dusk by nobody in particular.'),
  court('rune-guppy', 'light', 'arcane-font', 'Rune Guppy', 4, [5, 14], 72, 0x80a8ff, 0xff90f0, 'slim', 'Every one of them has a different word on its side. Put in order, they are a complaint.'),
];

const spirit = (id: string, name: string, weight: number, fight: number, size: [number, number], sell: number, color: number, fin: number, shape: FishDef['shape'], flavor: string): FishDef =>
  ({ id: `fish-${id}`, name, home: 'spirit', weight, fight, size, sell, color, fin, shape, flavor });
/** They live in any old water, and are only there when called. */
export const SPIRITS: readonly FishDef[] = [
  spirit('paper-koi', 'Paper Koi', 8, 3, [20, 50], 60, 0xf4fbff, 0xff9ab0, 'round', 'Somebody folded it, and wished hard.'),
  spirit('wisp-whiting', 'Wisp Whiting', 7, 3, [18, 40], 65, 0xb0fff0, 0x60d0ff, 'slim', 'Follow it and you will never be seen again. So catch it.'),
  spirit('moonshadow', 'Moonshadow', 5, 4, [70, 140], 85, 0xc8c8ff, 0x8a8af0, 'ray', 'What the moon drops when it looks in the water.'),
  spirit('ferryman', 'The Ferryman\'s Eel', 3, 4, [90, 190], 110, 0xa8f0c8, 0xf0ffe0, 'eel', 'It asks for a coin. Everybody has always paid it.'),
  spirit('last-breath', 'Last Breath', 1.5, 5, [30, 70], 160, 0xffffff, 0xc0a0ff, 'axolotl', 'It is smiling because it knows something nice.'),
];

const legend = (id: string, isle: string, water: string, name: string, size: [number, number], color: number, fin: number, shape: FishDef['shape'], flavor: string): FishDef =>
  ({ id: `legend-${id}`, name, home: 'court', legend: true, wild: 1, water, isle, weight: 0, fight: 5, size, sell: 900, color, fin, shape, flavor });
/** One to a water, and only one. What each wears is in `LegendArt.ts`. */
export const LEGENDS: readonly FishDef[] = [
  legend('heliora', 'fire', 'corona-glasspool', 'Heliora', [150, 240], 0xffc83a, 0xff6a2a, 'comet', 'The captive sun had a daughter. Nobody told the jailers.'),
  legend('grandfather-slag', 'fire', 'caldera-lava', 'Grandfather Slag', [220, 340], 0x4a2a24, 0xff7a1a, 'round', 'The mountain on his back is older than the one you are standing on.'),
  legend('queen-limpet', 'water', 'tidewater-pools', 'Queen Limpet', [90, 150], 0xff8a7a, 0xffe0c8, 'crab', 'She wears her castle. The garrison is mostly shrimp.'),
  legend('boreas', 'water', 'rimefast-holes', 'Boreas', [200, 320], 0x8ad0f0, 0xe8fbff, 'long', 'Winter goes where he goes. He has not looked behind him to check.'),
  legend('mother-fathom', 'water', 'abyssal-trench', 'Mother Fathom', [300, 480], 0x1a2440, 0x6af0ff, 'lure', 'The lights down there are not a town.'),
  legend('hartwater', 'life', 'wildhunt-ford', 'Hartwater', [180, 280], 0x7a5a34, 0xe8d8a0, 'long', 'The Hunt has chased him four hundred years. He waits for them at the ford.'),
  legend('duke-butterscotch', 'life', 'confection-syrup', 'Duke Butterscotch', [140, 220], 0xe09a3a, 0xfff0f4, 'round', 'Three pastry cooks have been knighted for describing him.'),
  legend('nimbus', 'air', 'galeward-cloudbank', 'Nimbus', [260, 420], 0xe8f0ff, 0x8ab0e8, 'ray', 'It rains under him wherever he goes, and he has never noticed.'),
  legend('ozymandias', 'earth', 'dunesea-sands', 'Ozymandias', [280, 450], 0xe0b040, 0x3060c0, 'eel', 'King of kings. Look on his fins, ye mighty.'),
  legend('kilowatt', 'electricity', 'dynamo-race', 'Kilowatt', [150, 250], 0x4a7ae8, 0xfff04a, 'long', 'The whole of Dynamo dims when he turns over.'),
  legend('both-at-once', 'electricity', 'superposition-well', 'Both At Once', [120, 200], 0xa070f0, 0x50f0d8, 'plain', 'Two heads, and each thinks it is the one that got away.'),
  legend('nobody', 'slime', 'umbral-mere', 'Nobody', [190, 300], 0x0e0a16, 0xffffff, 'sword', 'Who broke the line? Nobody did.'),
  legend('arachne', 'slime', 'web-pool', 'Arachne', [110, 190], 0x6a4a8a, 0xf0e8ff, 'crab', 'She was a weaver, and better at it than somebody important.'),
  legend('lady-luck', 'fate', 'card-pond', 'Lady Luck', [130, 210], 0xd83a50, 0xfff8e8, 'plain', 'She has been caught four times, and each time it was her idea.'),
  legend('whats-his-name', 'fate', 'remembrance-lethe', 'What\'s His Name', [160, 260], 0xb8c0d8, 0x7a88c0, 'round', 'Everybody in Remembrance has met him. Ask anyone.'),
  legend('the-librarian', 'sound', 'hush-mere', 'The Librarian', [150, 240], 0x5a4a6a, 0xe0c890, 'round', 'Your line is overdue.'),
  legend('thousandth-lantern', 'light', 'lantern-lake', 'The Thousandth Lantern', [140, 230], 0xff9a4a, 0xfff0a0, 'lure', 'Nine hundred and ninety-nine were set afloat that night.'),
  legend('merrow', 'light', 'arcane-font', 'Merrow the Unlicensed', [120, 200], 0x6a5af0, 0xffe070, 'plain', 'He learned magic by being dropped in it.'),
];
export const legendOf = (water: string): FishDef | undefined => LEGENDS.find((f) => f.water === water);

const thief = (id: string, name: string, fight: number, size: [number, number], color: number, fin: number, flavor: string): FishDef =>
  ({ id: `fish-${id}`, name, home: 'any', wild: 1, weight: 0, fight, size, sell: 0, color, fin, shape: 'lure', flavor });
/** Not in the book, and never in a net: they are met on the end of a line. */
export const SNATCHER = thief('snatcher', 'Snatcher', 4, [120, 200], 0x2e5a72, 0x9ae0c0, 'It has never caught a thing itself.');
export const GORGER = thief('gorger', 'Gorger', 6, [220, 320], 0x3a4a6a, 0xffb060, 'A Snatcher that never stopped.');
export const OLD_GORGER = thief('old-gorger', 'The Old Gorger', 8, [400, 620], 0x4a2a3a, 0xf0e0a0, 'It has been eating since before the kings.');
export const THIEVES: readonly FishDef[] = [SNATCHER, GORGER, OLD_GORGER];
export const isThief = (id: string): boolean => THIEVES.some((f) => f.id === id);
