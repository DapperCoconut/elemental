/**
 * The fourteen mines. Pure data: what is in the walls, what lives there, what is different about the place, and what it looks like. Floors are
 * laid by `DigFloor.ts`, painted by `DigArt.ts` and run by `DigKit.ts`. A mine shares its court's id.
 */

export type RockStyle = 'strata' | 'gloss' | 'bone' | 'moon' | 'crater' | 'block' | 'crystal' | 'brick' | 'board' | 'chained' | 'gold' | 'pipe' | 'wave' | 'marble';
export type FoeKind = 'crawler' | 'spitter' | 'burster' | 'digger' | 'floater';
/** What a mine does that the others do not, or not so much. */
export type Special = 'barrels' | 'oil' | 'bones' | 'drift' | 'stars' | 'props' | 'chime' | 'doors' | 'belts' | 'sleepers' | 'greed' | 'pipes' | 'echo' | 'trial';
export type Move = 'charge' | 'volley' | 'ring' | 'slam' | 'falls' | 'beam' | 'summon' | 'pools' | 'leap' | 'sweep' | 'orbit' | 'burrow';
export type GuardLook = 'mole' | 'squid' | 'ribs' | 'moth' | 'snail' | 'giant' | 'hedgehog' | 'landlord' | 'foreman' | 'chains' | 'toad' | 'organ' | 'bat' | 'bailiff';
export interface GuardDef { name: string; look: GuardLook; color: number; trim: number; moves: Move[] }
export interface MineDef {
  id: string; isle: string; tier: number; at: number; name: string;
  look: { style: RockStyle; ground: number; dark: number; light: number; rock: number; glow: number };
  /** Metal first, then its gem, then the rest, with how common each is. */
  ores: [mat: string, weight: number][];
  foes: [FoeKind, FoeKind, FoeKind];
  foeColor: number;
  guard: GuardDef;
  special: Special;
  /** Dark from this floor down. */
  dark: number;
  floors: number;
  /** Ladder track this mine is the home of. */
  home?: 'veins' | 'kegs' | 'eaters' | 'lamps';
  high: string;
  how: string;
}
const guard = (name: string, look: GuardLook, color: number, trim: number, ...moves: Move[]): GuardDef => ({ name, look, color, trim, moves });

const list: MineDef[] = [
  { id: 'powder', isle: 'fire', tier: 1, at: 1, name: 'the Powder Lode', look: { style: 'strata', ground: 0x6a4a34, dark: 0x4a3022, light: 0x8a6444, rock: 0xa87a50, glow: 0xffb04a },
    ores: [['brasslode', 5], ['cinderglass', 2], ['saltpetre', 4], ['clinker', 3]], foes: ['crawler', 'burster', 'spitter'], foeColor: 0xc86a3a, guard: guard('Old Touchhole', 'mole', 0x8a5a3a, 0xd8a83a, 'charge', 'pools', 'volley', 'slam'),
    special: 'barrels', dark: 10, floors: 12, home: 'kegs', high: 'high-1', how: 'Barrels stand about where the miners left them. One good knock sets one off, and everything round it with it.' },
  { id: 'slickharbor', isle: 'water', tier: 1, at: 18, name: 'the Slick', look: { style: 'gloss', ground: 0x1c2430, dark: 0x10161e, light: 0x2c3a4a, rock: 0x35424f, glow: 0x6ad0c0 },
    ores: [['oilstone', 5], ['pearlstone', 2], ['brasslode', 3], ['clinker', 1], ['saltpetre', 1]], foes: ['crawler', 'spitter', 'floater'], foeColor: 0x3a6a7a, guard: guard('The Bung', 'squid', 0x2e4a5a, 0x8affe0, 'pools', 'sweep', 'ring', 'leap'),
    special: 'oil', dark: 3, floors: 12, home: 'lamps', high: 'high-1', how: 'Oil lies on the floor in long slicks. Fire runs along it, and works on any rock that it touches.' },
  { id: 'ossuary', isle: 'life', tier: 2, at: 25, name: 'the Underbones', look: { style: 'bone', ground: 0x6e5a50, dark: 0x4c3a36, light: 0x8e7868, rock: 0xd8c8a8, glow: 0xff5a6a },
    ores: [['boneiron', 5], ['amber', 2], ['saltpetre', 2], ['clinker', 1]], foes: ['crawler', 'digger', 'spitter'], foeColor: 0xe0d0b0, guard: guard('Ribsworth', 'ribs', 0xe8dcc0, 0xc83a4a, 'charge', 'volley', 'burrow', 'ring'),
    special: 'bones', dark: 6, floors: 12, high: 'high-2', how: 'Something enormous lay down here. Fossils are everywhere, and a keg is no way to treat one.' },
  { id: 'orbit', isle: 'air', tier: 2, at: 32, name: 'the Loose Moon', look: { style: 'moon', ground: 0x22264a, dark: 0x141632, light: 0x343a66, rock: 0x9aa4c8, glow: 0xa8c0ff },
    ores: [['moonrock', 5], ['boneiron', 3], ['amber', 2], ['clinker', 1], ['saltpetre', 1]], foes: ['floater', 'spitter', 'crawler'], foeColor: 0x8a94d8, guard: guard('Perigee', 'moth', 0xb0b8f0, 0xffe0a0, 'orbit', 'volley', 'falls', 'sweep'),
    special: 'drift', dark: 99, floors: 12, high: 'high-2', how: 'Nothing is nailed down. Hit a loose piece into another and the two become one worth more than both.' },
  { id: 'starfall', isle: 'air', tier: 2, at: 36, name: 'the Crater Works', look: { style: 'crater', ground: 0x2a2840, dark: 0x181628, light: 0x3c3a5c, rock: 0x6a6488, glow: 0x5ae0ff },
    ores: [['boneiron', 4], ['moonrock', 4], ['amber', 2], ['clinker', 1], ['saltpetre', 1]], foes: ['burster', 'crawler', 'floater'], foeColor: 0x4aa0c8, guard: guard('The Misplaced Comet', 'snail', 0x4a6ad0, 0x8af0ff, 'falls', 'beam', 'charge', 'ring'),
    special: 'stars', dark: 99, floors: 12, high: 'high-2', how: 'There is no roof. Stars come down all night, and are worth most while they are still hot.' },
  { id: 'stonehold', isle: 'earth', tier: 3, at: 40, name: 'the Great Halls', look: { style: 'block', ground: 0x54504a, dark: 0x3a3734, light: 0x6c675e, rock: 0x8c867a, glow: 0xffd28a },
    ores: [['brandsteel', 5], ['geode', 1], ['boneiron', 3], ['clinker', 2], ['saltpetre', 1]], foes: ['digger', 'crawler', 'spitter'], foeColor: 0x8a8070, guard: guard('Lintel', 'giant', 0x9a9484, 0xffc060, 'slam', 'falls', 'sweep', 'leap'),
    special: 'props', dark: 8, floors: 12, high: 'high-3', how: 'The roof comes down when it likes. Stand by a pit prop when it groans.' },
  { id: 'rubble', isle: 'earth', tier: 3, at: 45, name: 'the City Below', look: { style: 'brick', ground: 0x5a4e4a, dark: 0x3c3432, light: 0x74665e, rock: 0xa0705a, glow: 0xffc46a },
    ores: [['brandsteel', 4], ['relic', 2], ['redcopper', 2], ['clinker', 2], ['saltpetre', 2]], foes: ['crawler', 'burster', 'digger'], foeColor: 0xa06a5a, guard: guard('The Landlord', 'landlord', 0xc07a5a, 0x7ac0d0, 'charge', 'volley', 'slam', 'summon'),
    special: 'doors', dark: 4, floors: 12, high: 'high-3', how: 'A street is down here with the doors still shut. Knock a lamp post to light it.' },
  { id: 'geode', isle: 'earth', tier: 3, at: 50, name: 'the Chiming Caves', look: { style: 'crystal', ground: 0x4a3060, dark: 0x301e42, light: 0x664682, rock: 0xb07ad8, glow: 0xff9af0 },
    ores: [['geode', 4], ['brandsteel', 4], ['amber', 2], ['clinker', 1], ['saltpetre', 1]], foes: ['spitter', 'crawler', 'floater'], foeColor: 0xc070e0, guard: guard('Facet', 'hedgehog', 0x9a5ad0, 0x8affff, 'ring', 'charge', 'beam', 'volley'),
    special: 'chime', dark: 99, floors: 12, high: 'high-3', how: 'Every crystal rings. Break one and each of its own colour nearby cracks halfway through.' },
  { id: 'circuit', isle: 'electricity', tier: 3, at: 54, name: 'the Understreet Line', look: { style: 'board', ground: 0x1e4038, dark: 0x122a26, light: 0x2c5a4c, rock: 0x3a7a62, glow: 0x8aff9a },
    ores: [['redcopper', 5], ['brandsteel', 3], ['geode', 1], ['clinker', 2], ['saltpetre', 1]], foes: ['spitter', 'burster', 'floater'], foeColor: 0xe0a03a, guard: guard('Foreman 404', 'foreman', 0xd8a040, 0x4affc0, 'beam', 'summon', 'charge', 'ring'),
    special: 'belts', dark: 7, floors: 12, high: 'high-3', how: 'The belts still run, and carry loose ore to the crusher. What gets there comes out as twice as much.' },
  { id: 'shackle', isle: 'slime', tier: 4, at: 62, name: 'the Chained Deep', look: { style: 'chained', ground: 0x3a2c38, dark: 0x241a24, light: 0x523e4e, rock: 0x6a5468, glow: 0xff7a5a },
    ores: [['duskgold', 5], ['onyx', 2], ['brandsteel', 2], ['clinker', 2], ['saltpetre', 1]], foes: ['crawler', 'digger', 'burster'], foeColor: 0xb0605a, guard: guard('Iron Mother', 'chains', 0x8a4a5a, 0xc0c0cc, 'sweep', 'summon', 'slam', 'charge'),
    special: 'sleepers', dark: 4, floors: 12, home: 'eaters', high: 'high-4', how: 'Half of what looks like ore down here is only asleep. Light wakes it.' },
  { id: 'treasury', isle: 'fate', tier: 4, at: 68, name: 'the Undervault', look: { style: 'gold', ground: 0x5a3a2a, dark: 0x3c241c, light: 0x7a523a, rock: 0xd0a040, glow: 0xffe07a },
    ores: [['duskgold', 6], ['onyx', 2], ['relic', 1], ['clinker', 1], ['saltpetre', 1]], foes: ['burster', 'crawler', 'spitter'], foeColor: 0xd8a83a, guard: guard('The Vault Toad', 'toad', 0xb08a3a, 0xff5a7a, 'leap', 'volley', 'pools', 'ring'),
    special: 'greed', dark: 99, floors: 12, high: 'high-4', how: 'The house pays you to stay. Here the haul grows from the very first floor, and twice as fast.' },
  { id: 'brass', isle: 'sound', tier: 5, at: 76, name: 'the Buried Organ', look: { style: 'pipe', ground: 0x4e3a24, dark: 0x332514, light: 0x6c5234, rock: 0xc8963a, glow: 0xffd86a },
    ores: [['sunsteel', 5], ['prism', 1], ['brasslode', 4], ['clinker', 1], ['saltpetre', 1]], foes: ['spitter', 'digger', 'floater'], foeColor: 0xd8a848, guard: guard('Diapason', 'organ', 0xd8a040, 0xfff0b0, 'ring', 'beam', 'falls', 'slam'),
    special: 'pipes', dark: 8, floors: 12, home: 'veins', high: 'high-5', how: 'The veins here are the pipes of an organ. Play every one of them to its Heart and a chamber opens.' },
  { id: 'cavern', isle: 'sound', tier: 5, at: 82, name: 'the Long Echo', look: { style: 'wave', ground: 0x1a2c3a, dark: 0x0e1a24, light: 0x26404e, rock: 0x3e6272, glow: 0x7affea },
    ores: [['sunsteel', 5], ['prism', 2], ['onyx', 2], ['clinker', 1], ['saltpetre', 1]], foes: ['floater', 'digger', 'spitter'], foeColor: 0x4a9aa8, guard: guard('Hollow', 'bat', 0x3a5a7a, 0x8affff, 'leap', 'ring', 'summon', 'volley'),
    special: 'echo', dark: 1, floors: 12, high: 'high-5', how: 'You see it by sound. Every rock that breaks rings out, and shows what the walls are hiding.' },
  { id: 'tribunal', isle: 'light', tier: 5, at: 90, name: 'the Long Dig', look: { style: 'marble', ground: 0xa8a090, dark: 0x847c70, light: 0xc8c0b0, rock: 0xe8e2d4, glow: 0xffe89a },
    ores: [['sunsteel', 5], ['prism', 2], ['duskgold', 2], ['clinker', 1], ['saltpetre', 1]], foes: ['crawler', 'spitter', 'burster'], foeColor: 0xc8b078, guard: guard('The Bailiff', 'bailiff', 0xf0e8d8, 0xd8a030, 'slam', 'charge', 'beam', 'orbit'),
    special: 'trial', dark: 21, floors: 30, high: 'high-5', how: 'Thirty floors, each ten harder than the last. Every guardian you have ever beaten is waiting in order.' },
];
export const MINES: Record<string, MineDef> = Object.fromEntries(list.map((m) => [m.id, m]));
export const MINE_LIST: readonly MineDef[] = list;

/** The Long Dig gets better as it goes down; the others get one better below the props. */
export function floorTier(m: MineDef, floor: number): number { return m.special === 'trial' ? Math.min(5, 1 + Math.floor((floor - 1) / 6)) : Math.min(5, m.tier + (floor > 9 ? 1 : 0)); }
export function floorOres(m: MineDef, floor: number): [string, number][] {
  if (m.special === 'trial') return ([[['brasslode', 5], ['cinderglass', 2], ['saltpetre', 2]], [['boneiron', 5], ['amber', 2], ['moonrock', 2]], [['brandsteel', 5], ['geode', 2], ['redcopper', 2]], [['duskgold', 5], ['onyx', 2], ['relic', 1]], [['sunsteel', 5], ['prism', 3], ['onyx', 1]]] as [string, number][][])[floorTier(m, floor) - 1];
  // Below the props there is a little of the next isles' metal.
  return floor > 9 && m.tier < 5 ? [...m.ores, [['', 'brasslode', 'boneiron', 'brandsteel', 'duskgold', 'sunsteel'][m.tier + 1], 2]] : m.ores;
}
/** Who waits on a guardian's floor: in the Long Dig, everybody in turn. */
export const guardOn = (m: MineDef, floor: number): GuardDef => (m.special === 'trial' && floor < m.floors ? list[Math.floor(floor / 3 - 1) % 9 + (floor > 26 ? 9 : 0)] ?? list[9] : m).guard;
export const isGuardFloor = (floor: number): boolean => floor % 3 === 0;
/** Floors with a way in of their own: the one after each guardian. */
export const DEEP_FROM = 7;
