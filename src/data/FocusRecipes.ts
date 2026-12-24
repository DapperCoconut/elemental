import { ABSTRACT_ELEMENT_IDS } from './AbstractElements';
import { FocusDef, FOCUSES, getFocusById } from './Focuses';
import { RECIPES } from './Recipes';

/**
 * Focus mixes: an element the Lab made goes back in the flask with one plain vial.
 *
 *   Lab            Lab-made + base      →  100 focuses, one for every element
 *   Disgraced Lab  Lab-made + abstract  →  another 100, one for every element
 *
 * Every such pair makes something. An element's third focus is in neither table: those come from
 * elsewhere in the game (`unmixedFocuses()` lists them). Whoever is in the mix gets their own focus where
 * there was room; the rest go by theme. `node .check-focuses.mjs` holds both tables to all of this.
 */

export type FocusLab = 'lab' | 'disgraced';

/** The twenty elements that can go back in the flask, in recipe order. */
export const LAB_MADE_IDS: string[] = RECIPES.map((r) => r.result);

const COLUMNS: Record<FocusLab, readonly string[]> = {
  lab: ['fire', 'water', 'life', 'air', 'earth'],
  disgraced: ['electricity', 'slime', 'fate', 'sound', 'light'],
};

/** Lab-made element → what it makes with fire, water, life, air, earth. */
const LAB: Record<string, readonly string[]> = {
  oil: ['fire-burn', 'ink-slapstick', 'alcohol-openbar', 'gas-exhaust', 'oil-wildfire'],
  shadow: ['eclipse-syzygy', 'depths-trawler', 'death-swordsman', 'mute-backalley', 'shadow-trapper'],
  ice: ['pressure-old-faithful', 'water-splash', 'mirror-looking-glass', 'snow-deep-freeze', 'ice-summit'],
  growth: ['gum-slow-roast', 'growth-thicket', 'life-grove', 'spore-minefield', 'nature-briar'],
  crystal: ['obsidian-falconer', 'crystal-mirage', 'amber-bloodsucker', 'light-afterimage', 'earth-bulwark'],
  soul: ['romance-cupid', 'passion-baptist', 'immortality-legion', 'soul-reaper', 'justice-gladiator'],
  hunt: ['adrenaline-playbook', 'slime-apothecary', 'hunt-feral', 'string-nursery', 'leather-wrangler'],
  sand: ['glass-kiln', 'memory-drill', 'harvest-overgrowth', 'sand-epoch', 'dune-caravan'],
  gravity: ['astra-red-giant', 'gravity-crush', 'void-undertow', 'space-rebound', 'stone-landslide'],
  creation: ['creation-rocketeer', 'chalk-doublecoat', 'gluttony-deep-roots', 'paper-kirigami', 'clay-wallcrawler'],
  magnet: ['electricity-grid', 'corrosion-ballast', 'magnet-mint', 'signal-reruns', 'copper-bankshot'],
  metal: ['steel-percussive', 'mercury-quicksilver', 'marrow-vaccine', 'metal-wrecker', 'lead-armsdealer'],
  plasma: ['radiation-meltdown', 'plasma-livewire', 'atom-covalent', 'tempest-squall', 'magma-grapeshot'],
  gunpowder: ['flint-backdraft', 'alkaline-army', 'authority-phalanx', 'gunpowder-fusilier', 'ruin-impaler'],
  echo: ['arcana-polymath', 'miracle-karma', 'echo-vampire', 'sound-percussion', 'myth-duelist'],
  rubber: ['friction-hotlap', 'goo-sledge', 'joviality-santa', 'rubber-slingshot', 'sugar-piledriver'],
  magic: ['psychic-blitz', 'magic-integral', 'wax-drone', 'economy-change', 'fortune-factory'],
  technology: ['laser-lattice', 'cloth-haberdasher', 'quantum-quarry', 'technology-streak', 'code-daemon'],
  silence: ['bind-maiden', 'dream-nightterror', 'conquest-despair', 'silence-stalker', 'forsake-mine'],
  subterfuge: ['subterfuge-triggerman', 'illusion-double', 'fate-snakeeyes', 'air-phantom', 'debt-repoman'],
};

/** Lab-made element → what it makes with electricity, slime (Venom), fate, sound, light. */
const DISGRACED: Record<string, readonly string[]> = {
  oil: ['oil-swarm', 'alkaline-junta', 'fortune-shark', 'friction-showstopper', 'chalk-muralist'],
  shadow: ['shadow-blacklight', 'void-procession', 'forsake-damnation', 'mute-vow', 'eclipse-twilight'],
  ice: ['miracle-third-strike', 'ice-permafrost', 'water-lance', 'snow-avalanche', 'mirror-fractal'],
  growth: ['growth-colony', 'spore-mycelium', 'harvest-skinwalker', 'nature-pack', 'life-bloom'],
  crystal: ['crystal-ricochet', 'amber-excavator', 'obsidian-switchblade', 'glass-splinter', 'light-prismatic'],
  soul: ['immortality-swansong', 'bind-hatred', 'death-broker', 'soul-horde', 'justice-martyr'],
  hunt: ['hunt-sapper', 'leather-bullwhip', 'romance-heartbreaker', 'earth-stampede', 'gum-butcher'],
  sand: ['tempest-skydiver', 'corrosion-tetanus', 'sand-decay', 'memory-final-cut', 'dune-pharaoh'],
  gravity: ['gravity-ace', 'pressure-aftershock', 'astra-annihilation', 'air-cyclone', 'space-tesseract'],
  creation: ['creation-workshop', 'clay-strata', 'quantum-blender', 'gluttony-brewmaster', 'paper-menagerie'],
  magnet: ['electricity-overload', 'mercury-contamination', 'magnet-colossus', 'stone-monolith', 'signal-primetime'],
  metal: ['copper-overcurrent', 'lead-scrapyard', 'myth-morningstar', 'metal-ironblood', 'steel-overwatch'],
  plasma: ['atom-fission', 'radiation-exposure', 'plasma-entropy', 'magma-broadside', 'fire-destruction'],
  gunpowder: ['ruin-buzzsaw', 'gas-poltergeist', 'gunpowder-grenadier', 'conquest-fervour', 'flint-flashpoint'],
  echo: ['wax-monarch', 'depths-redtide', 'echo-oracle', 'sound-discord', 'passion-sanctuary'],
  rubber: ['adrenaline-thrasher', 'goo-treatbag', 'joviality-prankster', 'rubber-ballpit', 'sugar-grudge'],
  magic: ['code-segfault', 'alcohol-bender', 'economy-leverage', 'string-puppeteer', 'magic-demolition'],
  technology: ['technology-superuser', 'marrow-anaphylaxis', 'arcana-friend', 'authority-riotact', 'laser-trickshot'],
  silence: ['psychic-matriarch', 'slime-lurker', 'fate-hexer', 'silence-nightshift', 'dream-insomniac'],
  subterfuge: ['cloth-voodoo', 'ink-pinball', 'debt-usurer', 'subterfuge-kingpin', 'illusion-kaleidoscope'],
};

export interface FocusMix { lab: FocusLab; made: string; vial: string; focusId: string }

const rows = (lab: FocusLab, table: Record<string, readonly string[]>): FocusMix[] =>
  Object.entries(table).flatMap(([made, ids]) => ids.map((focusId, i) => ({ lab, made, vial: COLUMNS[lab][i], focusId })));

export const FOCUS_MIXES: FocusMix[] = [...rows('lab', LAB), ...rows('disgraced', DISGRACED)];

const BY_FOCUS = new Map(FOCUS_MIXES.map((m) => [m.focusId, m]));

export const isLabMade = (id: string): boolean => LAB_MADE_IDS.includes(id);
export const isAbstractVial = (id: string): boolean => ABSTRACT_ELEMENT_IDS.includes(id);

/** The focus two vials make in this lab, in either order. */
export function findFocusMix(lab: FocusLab, a: string, b: string): FocusDef | undefined {
  const mix = FOCUS_MIXES.find((m) => m.lab === lab && ((m.made === a && m.vial === b) || (m.made === b && m.vial === a)));
  return getFocusById(mix?.focusId);
}

/** Where a focus is mixed, or undefined for one no lab makes. */
export const mixFor = (focusId: string): FocusMix | undefined => BY_FOCUS.get(focusId);

/** The focuses no lab makes: one per element, still waiting for a source. */
export const unmixedFocuses = (): FocusDef[] => FOCUSES.filter((f) => !BY_FOCUS.has(f.id));
