import type { PlantDef } from '../../isles/trades/Goods';

/**
 * The eighteen gardens. Each has one rule of its own that no other garden has, and beds that look like nowhere else. `Nature.ts` and `Works.ts` read the numbers;
 * a field that is missing means the ordinary thing.
 */

export type BedStyle = 'stone' | 'wax' | 'ink' | 'petal' | 'ring' | 'cloud' | 'story' | 'kiln' | 'lead' | 'rubber' | 'bone' | 'grave' | 'brass' | 'checker' | 'choir' | 'page' | 'sun' | 'paint';
export interface GardenDef {
  court: string;
  /** Its rule, as the bed's page says it. */
  rule: string;
  /** The rungs first learned here. */
  teaches?: string[];
  style: BedStyle; soil: number; rim: number; trim: number;
  /** Growing time of a plant here, as a multiple. */
  grow?: (p: PlantDef) => number;
  /** Chance of a giant, a cross, a mutation and a prismatic, as multiples. */
  giant?: number; cross?: number; odd?: number; prism?: number;
  /** Compost counts this many times over. */
  soilTwice?: number;
  /** Every bed is in the dark: shade plants need nothing beside them. */
  dark?: true;
  /** What every harvest here brings besides. */
  also?: (p: PlantDef) => string | null;
  /** A cut plant grows back in this share of its time. Elsewhere it is half. */
  regrow?: number;
  /** Each fight won counts this many times for blood plants. */
  blood?: number;
  /** Fish and feed do this much more. */
  feed?: number;
  /** Beds a swarm will visit. Elsewhere three. */
  swarm?: number;
  /** Trees can be tapped halfway. */
  tap?: true;
  /** Grubs eat nothing here, and are always fat. */
  snapjaws?: true;
  /** A harvest always gives its seed back. */
  seeds?: true;
  /** More of everything for each different plant beside it. */
  choir?: number;
  /** A sprinkler of its own, and how fast it is. */
  sprinkler?: number;
  /** Visitors at once, and what they pay. */
  visitors?: number; visitorPay?: number;
  /** A plant may be lifted out of its bed and carried. */
  lift?: true;
  /** A plant may come up golden. */
  golden?: number;
  /** A beanstalk's leaves pay this much more. */
  leafPay?: number;
}

const G = (court: string, style: BedStyle, soil: number, rim: number, trim: number, rule: string, x: Partial<GardenDef> = {}): GardenDef => ({ court, style, soil, rim, trim, rule, ...x });
export const GARDENS: Record<string, GardenDef> = Object.fromEntries([
  G('hearth', 'stone', 0x2c2422, 0x6a5a52, 0xff7a3a, 'Beds by the fire: work the bellows to hurry all of them, and feed does half as much again.', { teaches: ['bellows'], feed: 1.5 }),
  G('candlewick', 'wax', 0x4a3420, 0xb89a62, 0xffe08a, 'Hives: a swarm led out of here visits five plants, not three.', { teaches: ['bees'], swarm: 5 }),
  G('inkwell', 'ink', 0x22283a, 0x4a6a7a, 0x6a6af0, 'The ground is half ink: every harvest brings Ink Dye with it.', { also: (p) => `good:dye:${Math.min(3, p.tier)}` }),
  G('bloom', 'petal', 0x4a3626, 0xe08aa8, 0xfff0a8, 'Crosses come twice as often.', { cross: 2 }),
  G('spore', 'ring', 0x2e2a30, 0xa89a88, 0xd05a5a, 'Compost is twice as good, and shade plants grow anywhere.', { teaches: ['compost', 'kind-shade'], soilTwice: 2, dark: true }),
  G('slumber', 'cloud', 0x5a5068, 0xdcd8f4, 0xb0a0f0, 'Trees grow a third faster.', { teaches: ['kind-tree'], grow: (p) => (p.cut ? 0.67 : 1) }),
  G('fable', 'story', 0x4a3a2a, 0x8ab85a, 0xffd24a, 'Every leaf of a beanstalk pays half as much again.', { teaches: ['kind-stalk'], leafPay: 1.5 }),
  G('potter', 'kiln', 0x4a2e22, 0xc8714a, 0x6ac8e8, 'Every bed is a pot: lift a growing plant out, and set it down in any empty bed on the isles.', { teaches: ['pots'], lift: true }),
  G('halflife', 'lead', 0x2a3a30, 0x6a7078, 0xa0ff5a, 'Mutations come three times as often, and seldom come to nothing.', { teaches: ['cross-odd'], odd: 3 }),
  G('bounce', 'rubber', 0x2e3a36, 0xe86a5a, 0xffffff, 'Trees can be tapped halfway for half a harvest, and grow back in a third of the time.', { tap: true, regrow: 0.33 }),
  G('fang', 'bone', 0x2a3222, 0xe0d8b8, 0x9ad83a, 'Snapjaws guard the beds: a grub eats nothing here, and every one is fat.', { snapjaws: true }),
  G('grave', 'grave', 0x26242c, 0x8a8a98, 0x8affe0, 'Each fight won counts twice for the blood plants in it.', { teaches: ['kind-dusk'], blood: 2 }),
  G('clockwork', 'brass', 0x3a3028, 0xc89a4a, 0xfff0d0, 'It has a sprinkler of its own, and that one works twice as fast.', { teaches: ['sprinkler'], sprinkler: 2 }),
  G('mind', 'checker', 0x3a2c4a, 0xffa0c0, 0x8a6ab0, 'Two visitors at a time, and they pay half as much again.', { teaches: ['visitors'], visitors: 2, visitorPay: 1.5 }),
  G('cathedral', 'choir', 0x2c2e40, 0x9aa0b8, 0xffd83a, 'A choir: a tenth more for each different plant beside it, and giants half as likely again.', { giant: 1.5, choir: 0.1 }),
  G('libretto', 'page', 0x4a4030, 0xf0e6c8, 0xb03a3a, 'Every harvest gives its seed back.', { teaches: ['cross-seed'], seeds: true }),
  G('noon', 'sun', 0x5a4226, 0xf0d8a0, 0xff8a2a, 'The sun never goes down: sun crops take half the time.', { teaches: ['noon', 'kind-sun'], grow: (p) => (p.kind === 'sun' ? 0.5 : 1) }),
  G('mural', 'paint', 0x3a3430, 0xf4f0e8, 0xff5ac0, 'Plants can come up golden, for three times as much, and prismatic twice as often.', { teaches: ['cross-prism'], prism: 2, golden: 0.12 }),
].map((g) => [g.court, g]));
