/**
 * The ten seafaring courts. Each quay has all that any quay has (the yard, cargo, casting off) and one thing of its own, written here and
 * read by name: by the yard (`half`), by the sea (`OblivionScene` and its parts) and by the quay's own tab (`QuayRows.ts`).
 */
export interface Yard {
  court: string; isle: string; name: string;
  /** What its own tab on the quay is called, and the rule in a line. */
  tab: string; rule: string;
  /** Ship's parts that take half the materials here. */
  half?: readonly string[];
  sail: number; post: number;
  /** The water in its basin, where it is not plain sea. */
  water?: number;
}
export const YARDS: readonly Yard[] = [
  { court: 'boilerworks', isle: 'fire', name: 'The Boilerworks Quay', tab: 'SALVAGE', rule: 'A wreck lies just off the isle, and fills again every hour. Engines take half the materials.', half: ['engine'], sail: 0xb0623a, post: 0x5a3a2a },
  { court: 'sailmaker', isle: 'water', name: 'The Sailmaker\'s Quay', tab: 'CURRENTS', rule: 'A long current starts right off the bow when you sail from here. Masts and nets take half the materials.', half: ['mast', 'net'], sail: 0xe8e4d0, post: 0x4a6a7a },
  { court: 'heartwood', isle: 'life', name: 'The Heartwood Slips', tab: 'CHARTING', rule: 'Once a day the foresters mark an island you have not found. Wood takes half the materials.', half: ['wood'], water: 0x24443a, sail: 0x9ac06a, post: 0x6a3a20 },
  { court: 'stormeye', isle: 'air', name: 'The Stormeye Moorings', tab: 'RACES', rule: 'The first race is run here. The first gold of the day pays double.', sail: 0xa8d0f0, post: 0x6a7a90 },
  { court: 'forge', isle: 'earth', name: 'The Forge Wharf', tab: 'PLATING', rule: 'Scrap and refined metal take half the materials, and bigger yards too.', half: ['scrap', 'refined', 'yard'], water: 0x34404a, sail: 0xa87a5a, post: 0x4a4a52 },
  { court: 'lodestar', isle: 'electricity', name: 'The Lodestar Pier', tab: 'CHARTS', rule: 'One treasure chart a day, for nothing. Your compass reads further for an hour after sailing from here.', sail: 0x8a8af0, post: 0x3a4a70 },
  { court: 'cloak', isle: 'slime', name: 'The Cloak Landing', tab: 'SMUGGLING', rule: 'Smugglers pay half as much again for what you take from here.', water: 0x1a1626, sail: 0x5a5068, post: 0x2e2a3a },
  { court: 'war', isle: 'fate', name: 'The War Dock', tab: 'BOUNTIES', rule: 'The War Court pays a bounty on every Gulper and Leviathan. Cannons take half the materials.', half: ['cannon'], water: 0x1c4a3c, sail: 0xc04a3a, post: 0x4a4030 },
  { court: 'masque', isle: 'sound', name: 'The Masquerade Stairs', tab: 'CREW', rule: 'Crew sign on here first, and for half the coins.', sail: 0xe07ac0, post: 0x6a4a7a },
  { court: 'workshop', isle: 'light', name: 'The Workshop Basin', tab: 'MASTERWORKS', rule: 'A ship is given its one great power here, and can change it here for nothing.', sail: 0xffe08a, post: 0x8a7a50 },
];
export const yardOf = (court?: string): Yard | undefined => YARDS.find((y) => y.court === court);
export const isHalf = (court: string | undefined, part: string): boolean => !!yardOf(court)?.half?.includes(part);
