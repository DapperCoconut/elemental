import type { FishDef, FisheryDef, RecipeDef, RodDef, ShopDef } from '../IslesTypes';
import type { CrateId } from '../../potions/PotionSave';
import { bottleKey, bottleWorth, COMMON, ISLE_POTION, getPotion } from '../../potions/PotionDefs';
import { CRATES } from '../../potions/Crates';

/**
 * Everything the campaign's counters, anglers and waters hold, for all ten isles in one place: the thirty fish, the
 * fifteen rods, every fishery, what an angler makes, and what a shop has in. An isle's own files hold none of this.
 */

// ── Fish ───────────────────────────────────────────────────────────────

/** `any` lives in every water, `ocean` only off a port, `isle` and `rare` only in their own isle's waters. */
export const FISH: FishDef[] = [
  { id: 'fish-minnow', name: 'Minnow', home: 'any', weight: 10, fight: 1, size: [4, 9], sell: 5, color: 0x9ab4c8, fin: 0x6a8498, shape: 'slim', flavor: 'Small, silver, everywhere.' },
  { id: 'fish-perch', name: 'Perch', home: 'any', weight: 9, fight: 1, size: [14, 30], sell: 8, color: 0x9aa84a, fin: 0xd8683a, shape: 'plain', flavor: 'Striped, spiny and easily fooled.' },
  { id: 'fish-carp', name: 'Carp', home: 'any', weight: 7, fight: 2, size: [30, 70], sell: 12, color: 0xb8863a, fin: 0x8a5a24, shape: 'round', flavor: 'Heavy, slow and older than it looks.' },
  { id: 'fish-eel', name: 'Eel', home: 'any', weight: 5, fight: 3, size: [40, 95], sell: 18, color: 0x4a5a48, fin: 0x2e3a30, shape: 'eel', flavor: 'It will tie your line in a knot if you let it.' },
  { id: 'fish-pike', name: 'Pike', home: 'any', weight: 4, fight: 3, size: [45, 110], sell: 26, color: 0x5a7a4a, fin: 0xa8902e, shape: 'long', flavor: 'All teeth. It bites back.' },

  { id: 'fish-herring', name: 'Herring', home: 'ocean', weight: 9, fight: 1, size: [15, 30], sell: 7, color: 0x8ab8d8, fin: 0x4a7898, shape: 'slim', flavor: 'They run in thousands, and so do the gulls.' },
  { id: 'fish-crab', name: 'Harbour Crab', home: 'ocean', weight: 6, fight: 2, size: [10, 24], sell: 14, color: 0xd8553a, fin: 0x9a3020, shape: 'crab', flavor: 'It holds on to the hook out of spite.' },
  { id: 'fish-cod', name: 'Cod', home: 'ocean', weight: 6, fight: 2, size: [40, 90], sell: 16, color: 0xa89a78, fin: 0x786a4a, shape: 'plain', flavor: 'Every port on the sea has a street that smells of it.' },
  { id: 'fish-ray', name: 'Ray', home: 'ocean', weight: 3, fight: 3, size: [50, 120], sell: 32, color: 0x6a6a8a, fin: 0x4a4a68, shape: 'ray', flavor: 'It flies, only lower down.' },
  { id: 'fish-swordfish', name: 'Swordfish', home: 'ocean', weight: 1.5, fight: 4, size: [140, 260], sell: 60, color: 0x3a6ab0, fin: 0x203a70, shape: 'sword', flavor: 'Bring a strong line. Then bring another.' },

  { id: 'fish-cinder-sprat', name: 'Cinder Sprat', home: 'isle', isle: 'fire', weight: 9, fight: 1, size: [8, 16], sell: 12, color: 0xff7a2a, fin: 0x8a2a10, shape: 'slim', flavor: 'Thumb-long and warm to the touch.' },
  { id: 'fish-kingscale', name: 'Kingscale', home: 'rare', isle: 'fire', weight: 1, fight: 4, size: [90, 180], sell: 160, color: 0xe03a24, fin: 0xffc24a, shape: 'round', flavor: 'By royal decree, every Kingscale belongs to the Crown.' },
  // Brandmark's courts: these live in one water each.
  { id: 'fish-slag-carp', name: 'Slag Carp', home: 'court', water: 'caldera-lava', isle: 'fire', weight: 9, fight: 2, size: [30, 65], sell: 24, color: 0xa8401c, fin: 0xffb040, shape: 'round', flavor: 'Crusted black on top, molten underneath. It sheds sparks when it turns.' },
  { id: 'fish-ember-eel', name: 'Ember Eel', home: 'court', water: 'caldera-lava', isle: 'fire', weight: 6, fight: 3, size: [50, 120], sell: 38, color: 0xff6a1e, fin: 0xffe06a, shape: 'eel', flavor: 'A yard of moving fire. Do not wear it.' },
  { id: 'fish-glassback-ray', name: 'Glassback Ray', home: 'court', water: 'caldera-lava', isle: 'fire', weight: 3, fight: 4, wild: 0.4, size: [60, 140], sell: 70, color: 0x3a2c4a, fin: 0x1e1628, shape: 'ray', flavor: 'Its back cooled to obsidian. You can see your face in it.' },
  { id: 'fish-cinderjaw', name: 'Old Cinderjaw', home: 'court', water: 'caldera-lava', isle: 'fire', weight: 0.7, fight: 5, wild: 1, size: [190, 260], sell: 260, color: 0x5a1a12, fin: 0xff8a2a, shape: 'long', flavor: 'It has eaten eleven rods and the hands that held two of them.' },
  { id: 'fish-photon-tetra', name: 'Photon Tetra', home: 'court', water: 'corona-glasspool', isle: 'fire', weight: 8, fight: 2, size: [5, 12], sell: 22, color: 0xb0f0ff, fin: 0xc86aff, shape: 'slim', flavor: 'It arrives a moment before you see it.' },
  { id: 'fish-arc-lamprey', name: 'Arc Lamprey', home: 'court', water: 'corona-glasspool', isle: 'fire', weight: 4, fight: 3, size: [40, 90], sell: 40, color: 0x7a4ae0, fin: 0xf0b0ff, shape: 'eel', flavor: 'It bites the cage\'s cables for the taste.' },
  { id: 'fish-sunspot', name: 'Sunspot', home: 'court', water: 'corona-glasspool', isle: 'fire', weight: 0.9, fight: 5, wild: 1, size: [70, 130], sell: 240, color: 0xffd24a, fin: 0xff7a3a, shape: 'round', flavor: 'A piece fell off the captive sun one summer. It learned to swim.' },

  { id: 'fish-rainbow-shiner', name: 'Rainbow Shiner', home: 'isle', isle: 'water', weight: 9, fight: 2, size: [7, 16], sell: 14, color: 0x4ac8e8, fin: 0xd86ad8, shape: 'slim', flavor: 'Wears the rainbow of the slick, but only in clean water.' },
  { id: 'fish-lanternfish', name: 'Lanternfish', home: 'rare', isle: 'water', weight: 1, fight: 4, size: [20, 48], sell: 160, color: 0x24406a, fin: 0x8af0ff, shape: 'lure', flavor: 'Up from the trench, with its own lamp lit.' },
  { id: 'fish-mossback-mullet', name: 'Mossback Mullet', home: 'isle', isle: 'life', weight: 9, fight: 2, size: [22, 44], sell: 14, color: 0x6a9a4a, fin: 0x3a6a2a, shape: 'plain', flavor: 'Grows a coat of green from grazing the drowned roots.' },
  { id: 'fish-amber-carp', name: 'Amber Carp', home: 'rare', isle: 'life', weight: 1, fight: 4, size: [40, 90], sell: 165, color: 0xf0a024, fin: 0xb86a10, shape: 'round', flavor: 'Scales gone hard and gold as amber.' },
  { id: 'fish-cirrus-sprat', name: 'Cirrus Sprat', home: 'isle', isle: 'air', weight: 9, fight: 2, size: [6, 15], sell: 15, color: 0xe4f0fa, fin: 0xa8c4e0, shape: 'slim', flavor: 'Swims in the tops of the clouds. Thin as a breath.' },
  { id: 'fish-comet-minnow', name: 'Comet Minnow', home: 'rare', isle: 'air', weight: 1, fight: 4, size: [10, 24], sell: 170, color: 0x9ad0ff, fin: 0xffe88a, shape: 'comet', flavor: 'It trails a little tail of light and never stops moving.' },
  { id: 'fish-boulder-carp', name: 'Boulder Carp', home: 'isle', isle: 'earth', weight: 9, fight: 3, size: [30, 64], sell: 16, color: 0x8a8278, fin: 0x5a5248, shape: 'round', flavor: 'Scales like slate. Weighed by the Pit-Reeve, not by you.' },
  { id: 'fish-tomb-axolotl', name: 'Tomb Axolotl', home: 'rare', isle: 'earth', weight: 1, fight: 4, size: [14, 30], sell: 175, color: 0xf0a0b0, fin: 0xd8486a, shape: 'axolotl', flavor: 'Pink, frilled and smiling. It remembers every song sung down the well.' },
  { id: 'fish-volt-herring', name: 'Volt Herring', home: 'isle', isle: 'electricity', weight: 9, fight: 2, size: [18, 32], sell: 16, color: 0x3a6ae0, fin: 0xffe14a, shape: 'slim', flavor: 'Glows blue down its side for a night after it is caught.' },
  { id: 'fish-probability-perch', name: 'Probability Perch', home: 'rare', isle: 'electricity', weight: 1, fight: 4, size: [14, 34], sell: 180, color: 0xa87af0, fin: 0x5ae0d0, shape: 'plain', flavor: 'Its stripes are where they probably are.' },
  { id: 'fish-viper-eel', name: 'Viper Eel', home: 'isle', isle: 'slime', weight: 9, fight: 3, size: [60, 140], sell: 18, color: 0x4a8a2a, fin: 0xb8e03a, shape: 'eel', flavor: 'Green-black and two yards long. Its oil burns clean and bright.' },
  { id: 'fish-wraith-roach', name: 'Wraith Roach', home: 'rare', isle: 'slime', weight: 1, fight: 4, size: [14, 32], sell: 185, color: 0xb0b4c0, fin: 0x6a6e80, shape: 'plain', flavor: 'It vanishes when you look straight at it.' },
  { id: 'fish-lotfish', name: 'Lotfish', home: 'isle', isle: 'fate', weight: 9, fight: 2, size: [14, 30], sell: 18, color: 0xe8e0d0, fin: 0xc83040, shape: 'round', flavor: 'Four dark marks on every flank, like the digits of a Lot.' },
  { id: 'fish-ace-angler', name: 'Ace Angler', home: 'rare', isle: 'fate', weight: 1, fight: 5, size: [18, 46], sell: 190, color: 0x4a2a5a, fin: 0xf4f4f4, shape: 'lure', flavor: 'Its lure is the corner of a card, one red pip on it. It fishes for gamblers.' },
  { id: 'fish-chimefish', name: 'Chimefish', home: 'isle', isle: 'sound', weight: 9, fight: 2, size: [14, 30], sell: 18, color: 0xd0d8f0, fin: 0x8a98e0, shape: 'slim', flavor: 'Rings like a teaspoon on a glass when it flips.' },
  { id: 'fish-whisper-whiting', name: 'Whisper Whiting', home: 'rare', isle: 'sound', weight: 1, fight: 5, size: [20, 38], sell: 195, color: 0xf0ecf8, fin: 0xb8a8d8, shape: 'long', flavor: 'Hold it to your ear and it hushes you.' },
  { id: 'fish-glint-herring', name: 'Glint Herring', home: 'isle', isle: 'light', weight: 9, fight: 2, size: [16, 30], sell: 20, color: 0xfff0b0, fin: 0xe0b840, shape: 'slim', flavor: 'A shoal of them looks like the sea has broken into change.' },
  { id: 'fish-zenith-koi', name: 'Zenith Koi', home: 'rare', isle: 'light', weight: 1, fight: 5, size: [32, 74], sell: 200, color: 0xffffff, fin: 0xf0b020, shape: 'round', flavor: 'One black spot on its crown, like the shadow of a stopped sundial.' },
];

export const isleFish = (isle: string): FishDef => FISH.find((f) => f.home === 'isle' && f.isle === isle)!;
export const rareFish = (isle: string): FishDef => FISH.find((f) => f.home === 'rare' && f.isle === isle)!;

// ── Waters ─────────────────────────────────────────────────────────────

type Water = [id: string, name: string, kind: FisheryDef['kind']];
const WATERS: Record<string, Water[]> = {
  fire: [
    ['emberport-sea', 'The Brandmark Shallows', 'sea'],
    ['hearth-cistern', 'The Hearth Cistern', 'pond'],
    ['powder-moat', 'The Powder Moat', 'pond'],
    ['boilerworks-pond', 'The Cooling Pond', 'steam'],
    ['candlewick-waxpond', 'The Wax Pond', 'wax'],
    ['corona-glasspool', 'The Glass Pool', 'pond'],
    ['caldera-lava', 'The Caldera Lake', 'lava'],
  ],
  water: [
    ['brinehollow-sea', 'The Brinehollow Roads', 'sea'],
    ['tidewater-pools', 'The Tide Pools', 'pond'],
    ['sailmaker-cove', 'Lowstitch Cove', 'sea'],
    ['slickharbor-slick', 'The Slick', 'oil'],
    ['inkwell-canal', 'The Grand Canal Reach', 'ink'],
    ['rimefast-holes', 'The Rimefast Holes', 'ice'],
    ['abyssal-trench', 'The Abyssal Trench', 'abyss'],
  ],
  life: [
    ['mossgate-sea', 'The Rootwater', 'sea'],
    ['bloom-pond', 'The Lily Pond', 'pond'],
    ['confection-syrup', 'The Treacle Pool', 'syrup'],
    ['wildhunt-ford', 'The Ford Pool', 'pond'],
    ['spore-bog', 'The Black Mere', 'bog'],
    ['ossuary-well', 'The Deep Marrow Well', 'abyss'],
    ['heartwood-pool', 'The Root Pool', 'pond'],
  ],
  air: [
    ['windlass-sea', 'The Upwelling', 'sea'],
    ['galeward-cloudbank', 'The Cloudbank', 'cloud'],
    ['slumber-lake', 'The Lake of Nod', 'pond'],
    ['fable-moat', 'The Castle Moat', 'pond'],
    ['orbit-moonpool', 'The Moonpool', 'pond'],
    ['stormeye-cistern', 'The Great Cistern', 'pond'],
    ['starfall-pool', 'The Starpool', 'aurora'],
  ],
  earth: [
    ['quarrymouth-sea', 'The Drowned Pit', 'sea'],
    ['stonehold-pool', 'The Quarry Pool', 'pond'],
    ['potter-slip', 'The Slip Pond', 'bog'],
    ['dunesea-sands', 'The Sand Sea', 'sand'],
    ['geode-pool', 'The Crystal Pool', 'pond'],
    ['forge-quench', 'The Quench Pond', 'steam'],
    ['rubble-well', 'The Well of the Capital', 'cavern'],
  ],
  electricity: [
    ['terminus-sea', 'The Landfall', 'sea'],
    ['dynamo-race', 'The Mill Race', 'charged'],
    ['circuit-sump', 'The Coolant Sump', 'oil'],
    ['bounce-latex', 'The Latex Pool', 'syrup'],
    ['lodestar-tarn', 'The Aurora Tarn', 'aurora'],
    ['halflife-pond', 'The Cooling Pond', 'coolant'],
    ['superposition-well', 'The Quantum Well', 'quantum'],
  ],
  slime: [
    ['stilthaven-sea', 'The Scum-Line', 'sea'],
    ['fang-fen', 'The Venom Fen', 'venom'],
    ['web-pool', 'The Silk Pool', 'bog'],
    ['shackle-moat', 'The Chain Moat', 'pond'],
    ['cloak-cistern', 'The Letter Cistern', 'ink'],
    ['umbral-mere', 'The Shadow Mere', 'blackwater'],
    ['grave-pool', 'The Lych Pool', 'blackwater'],
  ],
  fate: [
    ['tosswater-sea', 'The Stakewater', 'sea'],
    ['card-pond', 'The Baize Pond', 'pond'],
    ['clockwork-sump', 'The Oil Sump', 'oil'],
    ['treasury-pool', 'The Gilded Pool', 'gilded'],
    ['remembrance-lethe', 'The Lethe', 'lethe'],
    ['mind-well', 'The Séance Well', 'quantum'],
    ['war-trench', 'The Flooded Sap', 'bog'],
  ],
  sound: [
    ['carillon-sea', 'The Bell Roads', 'sea'],
    ['brass-bandlake', 'The Bandlake', 'pond'],
    ['cavern-pool', 'The Ringing Pool', 'resonant'],
    ['libretto-inkwell', 'The Inkwell', 'ink'],
    ['masque-canal', 'The Rio dei Mascherai', 'sea'],
    ['hush-mere', 'The Hush Mere', 'still'],
    ['cathedral-cloister', 'The Cloister Pond', 'ice'],
  ],
  light: [
    ['meridian-sea', 'The White Water', 'sea'],
    ['noon-pool', 'The Reflecting Pool', 'sunpool'],
    ['tribunal-fountain', 'The Fountain of Testimony', 'pond'],
    ['lantern-lake', 'The Lantern Lake', 'lethe'],
    ['arcane-font', 'The Mana Font', 'mana'],
    ['workshop-tank', 'The Quench Tank', 'steam'],
    ['mural-river', 'The Pigment River', 'ink'],
  ],
};
/** Waters with a reel of their own. */
const TWISTS: Record<string, FisheryDef['twist']> = { 'caldera-lava': 'heat', 'corona-glasspool': 'surge' };
export const FISHERIES: FisheryDef[] = Object.entries(WATERS).flatMap(([isle, w]) =>
  w.map(([id, name, kind], i) => ({ id, name, kind, isle, ocean: i === 0, ...(TWISTS[id] ? { twist: TWISTS[id] } : {}) })));

/** What bites in an isle's waters (`ocean`: off its port). No isle: the plain fish of the Hub's pool. `water` adds that fishery's own; nothing plain lives in lava. */
export function fishIn(isle: string | null, ocean: boolean, water?: string): FishDef[] {
  const lava = !!water && FISHERIES.find((w) => w.id === water)?.kind === 'lava';
  return FISH.filter((f) => (f.home === 'court' ? !!water && f.water === water : f.home === 'any' ? !lava : f.home === 'ocean' ? ocean : f.isle === isle));
}

// ── Rods ───────────────────────────────────────────────────────────────

/** The three sold everywhere, then one made by each isle's angler, as good as the third and better at home, then the two Depths pays with. */
export const RODS: RodDef[] = [
  { id: 'rod-driftwood', name: 'Driftwood Rod', control: 1, price: 60, color: 0xb09a78, flavor: 'A bleached branch, a horsehair line and a bent nail.' },
  { id: 'rod-iron', name: 'Iron-Ringed Rod', control: 1.5, price: 320, color: 0x8a94a0, flavor: 'Iron guides, and a line that holds a thrashing eel.' },
  { id: 'rod-master', name: 'Master Rod', control: 2.1, price: 1200, color: 0x3a6a8a, flavor: 'Split cane, silk line, a reel that sings. As good as money buys.' },
  { id: 'rod-obsidian', isle: 'fire', name: 'Obsidian Rod', control: 2.1, heatproof: 1.25, color: 0x3a2430, flavor: 'Volcanic glass, and wire drawn in the Caldera.' },
  { id: 'rod-whalebone', isle: 'water', name: 'Whalebone Rod', control: 2.1, color: 0xe8e0d0, flavor: 'A rib from the whale that fell on the Abyssal shelf. Bends, never breaks.' },
  { id: 'rod-briarwood', isle: 'life', name: 'Briarwood Rod', control: 2.1, color: 0x6a8a3a, flavor: 'Grown, not cut: nine years bent on a frame. Thorns on, sap in.' },
  { id: 'rod-skyline', isle: 'air', name: 'Skyline Rod', control: 2.1, color: 0xbcdcf4, flavor: 'Kite-cane and a mile of glass-dressed line. You let it fly down.' },
  { id: 'rod-delver', isle: 'earth', name: 'Delver Rod', control: 2.1, color: 0x9a7a4a, flavor: 'A sounding-staff with a pick for a hook.' },
  { id: 'rod-insulated', isle: 'electricity', name: 'Insulated Rod', control: 2.1, color: 0x4a6ae0, flavor: 'Silk-wound cane, glass rings on a dead line. Fishes current without you.' },
  { id: 'rod-antivenin', isle: 'slime', name: 'Antivenin Rod', control: 2.1, color: 0x7ab82a, flavor: 'Glass-sleeved mangrove. Venom slides off it.' },
  { id: 'rod-fortune', isle: 'fate', name: 'Fortune Rod', control: 2.1, color: 0xc89a3a, flavor: 'A croupier\'s rake of ebony, gilt-ringed, strung with a lucky ribbon.' },
  { id: 'rod-tuning', isle: 'sound', name: 'Tuning Rod', control: 2.1, color: 0x9aa8e8, flavor: 'Spring-steel tine, tuned by a brass peg. It hums to the water it is in.' },
  { id: 'rod-prism', isle: 'light', name: 'Prism Rod', control: 2.1, color: 0xffe49a, flavor: 'Drawn glass on a brass core, a prism in the tip.' },
  { id: 'rod-dredge', quest: true, name: 'Dredge Rod', control: 1.55, haul: { chance: 0.18 }, color: 0x8a5a3a, flavor: 'Rust, chain and a grapple for a hook. It is not fussy about what it brings up.' },
  { id: 'rod-depths', quest: true, name: 'Depths Rod', control: 3, haul: { chance: 0.32, rich: true }, color: 0x2a5a8a, flavor: 'Cut from a hull nobody has found, with a lamp at the tip for the things that follow lamps.' },
  { id: 'rod-clinker', court: true, name: 'Clinker Rod', control: 1.45, heatproof: 1, color: 0x6a5a52, flavor: 'Fired slag on a wire line. Ugly, and it does not burn.' },
  { id: 'rod-brandsteel', court: true, name: 'Brandsteel Rod', control: 2.6, heatproof: 1.7, color: 0xe0683a, flavor: 'Steel from under two courts, drawn out hot. Lava runs off it.' },
];
/** What the grapple found: a crate more often than not from the Depths Rod, a potion more often than not from the Dredge. */
export function rollHaul(rod: RodDef, rng: () => number = Math.random): { crate: CrateId } | { potion: string } | null {
  if (!rod.haul || rng() >= rod.haul.chance) return null;
  const pick = <V>(odds: [V, number][]): V => { let r = rng() * odds.reduce((n, o) => n + o[1], 0); for (const [v, w] of odds) { r -= w; if (r <= 0) return v; } return odds[0][0]; };
  const rich = !!rod.haul.rich;
  if (rng() < (rich ? 0.55 : 0.45)) {
    const tier = pick(rich ? [['common', 25], ['rare', 45], ['epic', 24], ['legend', 6]] : [['common', 78], ['rare', 19], ['epic', 3]]);
    return { crate: `${rng() < 0.5 ? 'treasure' : 'item'}-${tier}` as CrateId };
  }
  const kind = pick([...COMMON.map((c): [string, number] => [c, 14]), ['angler', 16], ['mining', 8], ['sea', 6]]);
  if (kind === 'sea') return { potion: bottleKey(['sea'], rich && rng() < 0.15 ? 'x' : 'b') };
  return { potion: bottleKey([kind], pick(rich ? [['l', 10], ['b', 45], ['g', 37], ['x', 8]] : [['l', 60], ['b', 35], ['g', 5]])) };
}
export const BASIC_RODS = RODS.filter((r) => !r.isle && !r.quest && !r.court);
/** How much wider the catch band is, and how much likelier an isle's own fish are, with this rod in these waters. */
export const rodControl = (rod: RodDef, isle: string | null): number => rod.control + (rod.isle && rod.isle === isle ? 0.6 : 0);
export const rodPull = (rod: RodDef, isle: string | null): number => (rod.isle && rod.isle === isle ? 2 : 1);

// ── The anglers ────────────────────────────────────────────────────────

/** Which plain fish makes which common potion. */
const COMMON_FISH: Record<string, string> = { speed: 'fish-minnow', heal: 'fish-perch', clock: 'fish-eel', damage: 'fish-pike' };

/** Everything an isle's angler will make: its own potion in every size, the common four, its Sea Potion for the Hub, Splash Blasts for the mine, and its rod. */
export function anglerRecipes(isle: string): RecipeDef[] {
  const own = ISLE_POTION[isle], mine = isleFish(isle).id, rare = rareFish(isle).id, one = !!getPotion(own)?.oneSize;
  const out: RecipeDef[] = one
    ? [{ id: `${isle}-own`, potion: bottleKey([own], 'b'), inputs: [{ fish: mine, count: own === 'respite' ? 8 : own === 'growth' ? 6 : 4 }], coins: own === 'respite' ? 250 : 80 }]
    : (['l', 'b', 'g'] as const).map((s, i) => ({ id: `${isle}-own-${s}`, potion: bottleKey([own], s), inputs: [{ fish: mine, count: 2 + i * 2 }], coins: 20 + i * 25 }));
  out.push({ id: `${isle}-own-x`, potion: bottleKey([own], 'x'), inputs: [{ fish: rare, count: own === 'respite' ? 2 : 1 }, { fish: mine, count: 2 }], coins: 150 });
  for (const c of COMMON) out.push({ id: `${isle}-${c}`, potion: bottleKey([c], 'b'), inputs: [{ fish: COMMON_FISH[c], count: c === 'damage' || c === 'clock' ? 2 : 3 }], coins: 15 });
  out.push({ id: `${isle}-sea`, potion: bottleKey(['sea'], 'b', isle), inputs: [{ fish: mine, count: 2 }, { fish: 'fish-herring', count: 2 }], coins: 60 });
  out.push({ id: `${isle}-blast`, potion: 'blast:b', inputs: [{ fish: 'fish-carp', count: 2 }, { fish: 'fish-pike', count: 1 }], coins: 30 });
  out.push({ id: `${isle}-blast-x`, potion: 'blast:x', inputs: [{ fish: rare, count: 1 }, { fish: 'fish-pike', count: 2 }], coins: 150 });
  const rod = RODS.find((r) => r.isle === isle);
  if (rod) out.push({ id: `${isle}-rod`, rod: rod.id, inputs: [{ fish: rare, count: 1 }, { fish: mine, count: 6 }], coins: 400 });
  return out;
}

// ── The counters ───────────────────────────────────────────────────────

const five = (n: number): number => Math.max(5, Math.round(n / 5) * 5);
/** Coins at a counter for a bottle, and what the counter pays for one. */
export const coinsFor = (key: string): number => five(bottleWorth(key) * 2);
export const coinsBack = (key: string): number => five(bottleWorth(key) * 0.8);
export const crateCoins = (id: CrateId): number => CRATES[id].coins ?? 0;

/** What a shop has in. `tier` 1–4 is how far along its court stands (a port's store: 2; the Pinnacle's: 4). */
export function shopStock(tier: number, port: boolean): ShopDef {
  const sizes = tier >= 4 ? (['b', 'g'] as const) : tier === 3 ? (['l', 'b', 'g'] as const) : tier === 2 ? (['l', 'b'] as const) : (['l'] as const);
  return {
    potions: COMMON.flatMap((c) => sizes.map((s) => bottleKey([c], s))),
    crates: (['item-common', 'item-rare', 'item-epic', 'item-legend'] as CrateId[]).slice(0, tier),
    rods: port ? BASIC_RODS.map((r) => r.id) : [],
  };
}
/** What a court in anarchy sells in the dark: X-potions and the better crates, at a price. */
export const DARK_MARKUP = 1.5;
export const DARK_STOCK: ShopDef = { potions: COMMON.map((c) => bottleKey([c], 'x')).concat('gamble:x'), crates: ['item-epic', 'item-legend'], rods: [], markup: DARK_MARKUP };
