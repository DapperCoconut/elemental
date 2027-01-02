/**
 * Where the hundred focuses that no lab mixes are won. `.check-skills.mjs` holds it to all hundred, once each.
 * Most are meant to be easy; the last of a set is not.
 */

/** Bought at any job board, for Marks. */
export const FOCUS_MARKS: readonly [string, number][] = [
  ['electricity-skyfall', 15], ['light-pulsar', 15], ['earth-rockslide', 15], ['shadow-haunting', 20], ['echo-resonance', 20], ['hunt-deadeye', 20], ['metal-bloodletter', 25], ['creation-ironclad', 25], ['justice-samson', 25],
  ['rubber-heavyweight', 25], ['subterfuge-cutthroat', 30], ['technology-adware', 30], ['conquest-elation', 30], ['authority-agitator', 35], ['debt-repeater', 35], ['laser-dragnet', 35], ['mute-silencer', 40], ['leather-gunslinger', 40],
  ['forsake-keg', 45], ['tempest-slipstream', 45], ['myth-highnoon', 50], ['radiation-quickscope', 50], ['psychic-promotion', 55], ['bind-choke', 60], ['code-mainframe', 70],
];
/** Museum page id → focus. */
export const FOCUS_PAGES: Record<string, string> = {
  'ore-1': 'magnet-pincushion', 'ore-2': 'crystal-threshold', 'ore-3': 'copper-grid', 'ore-4': 'eclipse-masquerade', 'ore-5': 'glass-glazier', 'ore-rare': 'obsidian-longbow',
  'fish-1': 'ink-acme', 'fish-2': 'cloth-ragdoll', 'fish-3': 'dune-airborne', 'fish-4': 'string-unravel', 'fish-5': 'dream-sleepwalker',
  'plant-1': 'life-bramble', 'plant-2': 'growth-epidemic', 'plant-3': 'nature-drive', 'plant-4': 'gluttony-briar', 'plant-5': 'harvest-bumpercrop',
  'sea-1': 'oil-express', 'sea-2': 'ice-fracture', 'sea-3': 'space-vise', monsters: 'goo-fallguy',
};
/** `<isle>:easy` and `<isle>:medium` checklists. */
export const FOCUS_LISTS: Record<string, string> = {
  'fire:easy': 'fire-rush', 'fire:medium': 'wax-honeypot', 'water:easy': 'water-riptide', 'water:medium': 'snow-snowplough', 'life:easy': 'gum-five-star', 'life:medium': 'spore-shellshock',
  'air:easy': 'air-flurry', 'air:medium': 'gravity-starfall', 'earth:easy': 'clay-shatter', 'earth:medium': 'stone-skipping', 'electricity:easy': 'plasma-faultline', 'electricity:medium': 'signal-appraiser',
  'slime:easy': 'slime-cluster', 'slime:medium': 'death-anatomist', 'fate:easy': 'sand-standstill', 'fate:medium': 'memory-paparazzi', 'sound:easy': 'sound-encore', 'sound:medium': 'illusion-quickchange',
  'light:easy': 'chalk-portraitist', 'light:medium': 'arcana-wayfarer',
};
/** For beating one thing once: what is done, and how it reads. */
export const FOCUS_BEATS: readonly { focus: string; what: string; text: string }[] = [
  { focus: 'gunpowder-bombardier', what: 'guard:powder:3', text: 'Beat the first guardian of the Powder mine' },
  { focus: 'marrow-burnout', what: 'guard:ossuary:3', text: 'Beat the first guardian of the Ossuary mine' },
  { focus: 'ruin-epicentre', what: 'guard:rubble:3', text: 'Beat the first guardian of the Rubble mine' },
  { focus: 'economy-trader', what: 'guard:treasury:3', text: 'Beat the first guardian of the Treasury mine' },
  { focus: 'silence-warden', what: 'guard:tribunal:3', text: 'Beat the first guardian of the Long Dig' },
  { focus: 'steel-derby', what: 'eater', text: 'Beat an Ore Eater' },
  { focus: 'sugar-onslaught', what: 'glutton', text: 'Beat a Glutton' },
  { focus: 'depths-bait', what: 'snatcher', text: 'Land a Snatcher' },
  { focus: 'magma-grog', what: 'caught:caldera-lava', text: 'Catch a fish out of the lava' },
  { focus: 'lead-homecoming', what: 'fish:fish-cinderjaw', text: 'Land Old Cinderjaw' },
  { focus: 'amber-trebuchet', what: 'legend', text: 'Land any water\'s Legend' },
  { focus: 'alcohol-flambe', what: 'harvest:emberthirst', text: 'Harvest an Emberthirst' },
  { focus: 'corrosion-daisychain', what: 'grubqueen', text: 'Beat a Grub Queen' },
  { focus: 'void-leash', what: 'gulper', text: 'Sink a Gulper' },
  { focus: 'astra-satellite', what: 'leviathan', text: 'Sink a Leviathan' },
];
/** The long quest of each isle. */
export const FOCUS_QUESTS: Record<string, string> = {
  fire: 'flint-blur', water: 'pressure-jackhammer', life: 'romance-chocolatier', air: 'quantum-dominion', earth: 'joviality-naughty', electricity: 'atom-quark', slime: 'gas-wildcat', fate: 'fate-highstakes', sound: 'passion-rapture', light: 'miracle-smithereens',
};
/** Level 50 and level 99 of each skill. */
export const FOCUS_LEVELS: Record<string, [string, string]> = {
  mining: ['friction-topspeed', 'immortality-paragon'], fishing: ['mercury-liquefaction', 'mirror-gilded'], gardening: ['paper-turner', 'alkaline-handball'], seafaring: ['adrenaline-backnine', 'fortune-cardiac'], crafting: ['magic-abacus', 'soul-champion'],
};
