/** The mines. What each is made of, what is in its walls floor by floor, and how it is dug. Pure data. */

export type Twist = 'dark' | 'nest' | 'gas' | 'jets' | 'lode' | 'loose';
export interface DigSite {
  id: string; name: string; color: number;
  /** `steam`: a drill that must be kept off the red. `powder`: a pick, and kegs. */
  tool: 'steam' | 'powder';
  /** Said at the way down. */
  how: string[];
  wall: number; hard: number; floor: number;
  /** Ore by floor, first to last: id and weight. */
  ore: [string, number][][];
  twists: Twist[][];
}

export const TWIST_TEXT: Record<Twist, string> = {
  dark: 'The lamps are out down here', nest: 'Something is nesting', gas: 'Smell that? Vent your steam into it', jets: 'The old pipes still blow',
  lode: 'A rich seam, and a roof that will not last', loose: 'The roof is loose',
};

export const DIG_SITES: Record<string, DigSite> = {
  boilerworks: {
    id: 'boilerworks', name: 'the Undercroft', color: 0xd8a83a, tool: 'steam',
    how: ['Hold left click to drill. The needle climbs: in the green it cuts fast, in the red faster, and at the top it bursts.', '', 'Right click vents the steam. It throws back whatever is close and clears gas.'],
    wall: 0x5a4f4c, hard: 0x3f454e, floor: 0x2c2624,
    ore: [[['clinker', 6], ['brasslode', 3]], [['clinker', 5], ['brasslode', 5]], [['clinker', 3], ['brasslode', 5], ['cinderglass', 2]], [['brasslode', 5], ['cinderglass', 3], ['brandsteel', 1]], [['brasslode', 3], ['cinderglass', 4], ['heartcoal', 1], ['brandsteel', 2]], [['cinderglass', 3], ['heartcoal', 3], ['brandsteel', 4]]],
    twists: [[], ['jets', 'gas'], ['nest'], ['dark', 'gas'], ['jets', 'lode'], ['nest', 'dark']],
  },
  powder: {
    id: 'powder', name: 'the Lode', color: 0xc8a26a, tool: 'powder',
    how: ['Left click swings the pick. Right click sets a keg: run.', '', 'A keg breaks everything round it, dark granite too, and sets off the black powder seams. Ore broken by a blast comes out double when three or more go together.', '', 'You only have a few. There are more in the walls.'],
    wall: 0x7a6448, hard: 0x3c3a42, floor: 0x33291f,
    ore: [[['clinker', 5], ['saltpetre', 4]], [['clinker', 3], ['saltpetre', 6]], [['saltpetre', 5], ['cinderglass', 3]], [['saltpetre', 4], ['cinderglass', 3], ['heartcoal', 1]], [['saltpetre', 3], ['cinderglass', 3], ['heartcoal', 2], ['brandsteel', 1]], [['cinderglass', 3], ['heartcoal', 4], ['brandsteel', 3]]],
    twists: [[], ['loose'], ['nest'], ['dark', 'loose'], ['lode'], ['nest', 'loose']],
  },
};
