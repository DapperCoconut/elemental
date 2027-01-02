import type { FisheryDef } from '../../isles/IslesTypes';
import { isCheatMode } from '../../data/Cheats';
import { FISHED, PORT_WATER } from '../Courts';
import { deedCount } from '../Deeds';
import { can, needText } from '../Ladders';
import { tierOfIsle } from '../Materials';
import { level, SK, today, tool } from '../Skills';

/**
 * What each strange water asks for. A water is a list of rules, and a rule is the same wherever it turns up: in its court, in a later
 * one, or out at sea. `Fishing.ts` runs the ones that matter to a cast, and `Reel.ts` the ones that matter to a line.
 */

export type WaterRule =
  /** Lava: a line held too long burns. */
  | 'heat'
  /** Charged: let go when the discharge climbs the line. */
  | 'surge'
  /** Ice closes in from both ends. Swing into it to break it back. */
  | 'ice'
  /** Cloud: they bite on the gust, and the gust lifts the line. */
  | 'gust'
  /** Sand: there are no shadows, only ripples. */
  | 'ripple'
  /** Two of everything. The real one leaves bubbles. */
  | 'twin'
  /** Night: keep the line out of the light. */
  | 'light'
  /** A cast too close to one scares them all. */
  | 'quiet'
  /** Hold the cast, and the line sinks to where the big ones are. */
  | 'deep';

/** What the player is told on the way in, and the sound of it. */
export const RULES: Record<WaterRule, { name: string; text: string; sfx: string }> = {
  heat: { name: 'Lava', text: 'The line heats while you hold it. Let it cool.', sfx: 'sizzle' },
  surge: { name: 'Charged water', text: 'Sparks climb the line. Let go before they reach you.', sfx: 'electric-charge' },
  ice: { name: 'Ice', text: 'The hole closes from both ends. Swing into the ice to break it.', sfx: 'ice-shard' },
  gust: { name: 'Cloud', text: 'They only bite on the gust. Be ready when it blows.', sfx: 'gust' },
  ripple: { name: 'Sand', text: 'No shadows here. Watch for ripples.', sfx: 'sand' },
  twin: { name: 'Twin water', text: 'Two of each, and one is real. The real one leaves bubbles.', sfx: 'prism' },
  light: { name: 'Night water', text: 'They can see a line in the light. Fish in the dark.', sfx: 'dream-chime' },
  quiet: { name: 'Quiet water', text: 'Cast too close to one and they all bolt.', sfx: 'hush' },
  deep: { name: 'Deep water', text: 'Hold the cast to sink the line. Pale shadows are deep ones.', sfx: 'bubble' },
};

const OF: Record<string, readonly WaterRule[]> = {
  'corona-glasspool': ['surge'], 'caldera-lava': ['heat'], 'rimefast-holes': ['ice'], 'abyssal-trench': ['deep'], 'galeward-cloudbank': ['gust'], 'dunesea-sands': ['ripple'],
  'dynamo-race': ['surge'], 'superposition-well': ['twin'], 'umbral-mere': ['light'], 'remembrance-lethe': ['light'], 'hush-mere': ['quiet'], 'lantern-lake': ['quiet'], 'arcane-font': ['twin', 'quiet'],
  'sea-squall': ['gust', 'surge'], 'sea-ice': ['ice'], 'sea-dark': ['light', 'deep'], 'isle-fire': ['heat'], 'isle-desert': ['ripple'],
};
/** The rules of a water, the one it is known for first. Plain water has none. */
export const rulesOf = (water: string): readonly WaterRule[] => OF[water] ?? [];

/** Open water, and the pools of its islands. `kin`: the court whose own fish are met here again. Give one to `Fishing.start` with the isle it is nearest. */
export const SEA_WATERS: readonly (FisheryDef & { kin?: string })[] = [
  { id: 'sea-open', name: 'Open water', isle: '', ocean: true, kind: 'sea', tier: 1 },
  { id: 'sea-kelp', name: 'The Kelp Maze', isle: '', ocean: true, kind: 'bog', tier: 2, kin: 'wildhunt-ford' },
  { id: 'sea-squall', name: 'The Squalls', isle: '', ocean: true, kind: 'cloud', tier: 2, kin: 'galeward-cloudbank' },
  { id: 'sea-ice', name: 'The Icefield', isle: '', ocean: true, kind: 'ice', tier: 3, kin: 'rimefast-holes' },
  { id: 'sea-calm', name: 'The Dead Calm', isle: '', ocean: true, kind: 'still', tier: 4, kin: 'remembrance-lethe' },
  { id: 'sea-dark', name: 'The Dark', isle: '', ocean: true, kind: 'blackwater', tier: 5, kin: 'umbral-mere' },
  { id: 'isle-fire', name: 'A lava pool', isle: 'fire', ocean: false, kind: 'lava', tier: 2, kin: 'caldera-lava' },
  { id: 'isle-desert', name: 'A sand sea', isle: 'earth', ocean: false, kind: 'sand', tier: 3, kin: 'dunesea-sands' },
  { id: 'isle-tidepool', name: 'Tide pools', isle: 'water', ocean: false, kind: 'pond', tier: 2, kin: 'tidewater-pools' },
];
export const seaWater = (id: string, isle?: string): FisheryDef | undefined => { const w = SEA_WATERS.find((x) => x.id === id); return w && { ...w, isle: isle ?? w.isle }; };

/** Which oil, and how much xp. The Hub's own pool keeps a tier behind you. */
export const tierOfWater = (w: Pick<FisheryDef, 'isle' | 'tier'>): number => w.tier ?? (w.isle ? tierOfIsle(w.isle) : Math.max(1, Math.min(5, Math.floor(level('fishing') / 20))));

/** Some lessons are learned in one court and then hold everywhere: a catch there is enough. */
export const learnt = (rungId: string, at: string, here?: string): boolean => can(rungId) && (here === at || isCheatMode() || deedCount(`caught:${at}`) > 0);

/** Why this water will not have you yet, or null. */
export function waterGate(w: FisheryDef): string | null {
  const ask = (ok: boolean, id: string): string | null => (ok ? null : `${w.name}: needs ${needText(id)}.`);
  switch (rulesOf(w.id)[0]) {
    case 'heat': return ask(can('water-lava'), 'water-lava');
    case 'surge': return ask(can('water-charged'), 'water-charged');
    case 'ice': return ask(can('water-ice'), 'water-ice');
    case 'gust': return ask(can('water-cloud'), 'water-cloud');
    case 'ripple': return ask(can('water-sand'), 'water-sand');
    case 'twin': return ask(can('water-twin'), 'water-twin');
    case 'light': return ask(can('water-night'), 'water-night');
    case 'quiet': return ask(can('water-quiet'), 'water-quiet');
    // The top of the trench is for anybody, and so is plain water.
    default: return ask(can('water-fresh'), 'water-fresh');
  }
}
/** How far down a held cast will go here: nowhere, partway, or to the bottom with a Weighted Line. */
export function sinks(water: string): number {
  if (!can('depth') || !learnt('depth', 'abyssal-trench', water)) return 0;
  const weighted = tool('line') >= 2;
  return rulesOf(water).includes('deep') ? (weighted ? 1 : 0.62) : weighted ? 0.8 : 0;
}

/** Campaign water with a rod's business in it: fishing courts and ports. The other courts' ponds are only to look at. */
export const fished = (water: string): boolean => FISHED.has(water) || Object.values(PORT_WATER).includes(water);

let run = { day: 0, water: null as string | null };
/** Today's Great Run: one of the waters you have fished, or null before that is a thing. */
export function greatRun(): string | null {
  if (!can('shoal-great')) return null;
  if (run.water && run.day === today()) return run.water;
  const mine = [...FISHED, ...Object.values(PORT_WATER)].filter((w) => deedCount(`caught:${w}`) > 0);
  run = { day: today(), water: mine.length ? mine[(today() * 7919) % mine.length] : null };
  return run.water;
}
export const runLeft = (water: string): boolean => greatRun() === water && SK().days['great-run'] !== today();
