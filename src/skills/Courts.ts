import type { SkillId } from './Skills';

/** Which skill each of the sixty courts teaches, and its isle. Mines share their court's id; fishing courts name their water. */
export interface CourtSkill { court: string; isle: string; skill: Exclude<SkillId, 'crafting'>; water?: string }
const isle = (id: string, f: Record<string, string>, g: string[], m: string[], s: string): CourtSkill[] => [
  ...Object.entries(f).map(([court, water]): CourtSkill => ({ court, isle: id, skill: 'fishing', water })),
  ...g.map((court): CourtSkill => ({ court, isle: id, skill: 'gardening' })), ...m.map((court): CourtSkill => ({ court, isle: id, skill: 'mining' })), { court: s, isle: id, skill: 'seafaring' },
];
export const COURT_SKILLS: readonly CourtSkill[] = [
  ...isle('fire', { corona: 'corona-glasspool', caldera: 'caldera-lava' }, ['hearth', 'candlewick'], ['powder'], 'boilerworks'),
  ...isle('water', { tidewater: 'tidewater-pools', rimefast: 'rimefast-holes', abyssal: 'abyssal-trench' }, ['inkwell'], ['slickharbor'], 'sailmaker'),
  ...isle('life', { wildhunt: 'wildhunt-ford', confection: 'confection-syrup' }, ['bloom', 'spore'], ['ossuary'], 'heartwood'),
  ...isle('air', { galeward: 'galeward-cloudbank' }, ['slumber', 'fable'], ['orbit', 'starfall'], 'stormeye'),
  ...isle('earth', { dunesea: 'dunesea-sands' }, ['potter'], ['stonehold', 'geode', 'rubble'], 'forge'),
  ...isle('electricity', { dynamo: 'dynamo-race', superposition: 'superposition-well' }, ['halflife', 'bounce'], ['circuit'], 'lodestar'),
  ...isle('slime', { umbral: 'umbral-mere', web: 'web-pool' }, ['fang', 'grave'], ['shackle'], 'cloak'),
  ...isle('fate', { card: 'card-pond', remembrance: 'remembrance-lethe' }, ['clockwork', 'mind'], ['treasury'], 'war'),
  ...isle('sound', { hush: 'hush-mere' }, ['cathedral', 'libretto'], ['brass', 'cavern'], 'masque'),
  ...isle('light', { lantern: 'lantern-lake', arcane: 'arcane-font' }, ['noon', 'mural'], ['tribunal'], 'workshop'),
];
export const courtSkill = (court: string): CourtSkill | undefined => COURT_SKILLS.find((c) => c.court === court);
export const courtsOf = (isleId: string, skill?: SkillId): CourtSkill[] => COURT_SKILLS.filter((c) => c.isle === isleId && (!skill || c.skill === skill));
/** Water to fish in: fishing courts, and every port. */
export const FISHED = new Set(COURT_SKILLS.flatMap((c) => (c.water ? [c.water] : [])));
export const PORT_WATER: Record<string, string> = {
  fire: 'emberport-sea', water: 'brinehollow-sea', life: 'mossgate-sea', air: 'windlass-sea', earth: 'quarrymouth-sea', electricity: 'terminus-sea', slime: 'stilthaven-sea', fate: 'tosswater-sea', sound: 'carillon-sea', light: 'meridian-sea',
};
export const ISLE_IDS = ['fire', 'water', 'life', 'air', 'earth', 'electricity', 'slime', 'fate', 'sound', 'light'];
