/**
 * The element roster — every element the game can offer, and the rules for which of
 * them a save may actually pick.
 *
 * This used to live inside MenuScene, which meant the campaign and gauntlet pickers each
 * kept their own hand-copied lists and quietly fell years behind it. Every screen that
 * offers an element now reads this one table, so a new element appears everywhere the
 * moment it lands here.
 */
import * as PlayerData from './PlayerData';
import { isCheatMode } from './Cheats';
import { Element } from '../elements/Element';
import { fireElement } from '../elements/fire';
import { waterElement } from '../elements/water';
import { lifeElement } from '../elements/life';
import { airElement } from '../elements/air';
import { earthElement } from '../elements/earth';
import { oilElement } from '../elements/oil';
import { shadowElement } from '../elements/shadow';
import { iceElement } from '../elements/ice';
import { growthElement } from '../elements/growth';
import { crystalElement } from '../elements/crystal';
import { soulElement } from '../elements/soul';
import { huntElement } from '../elements/hunt';
import { sandElement } from '../elements/sand';
import { gravityElement } from '../elements/gravity';
import { creationElement } from '../elements/creation';
import { electricityElement } from '../elements/electricity';
import { slimeElement } from '../elements/slime';
import { fateElement } from '../elements/fate';
import { soundElement } from '../elements/sound';
import { lightElement } from '../elements/light';
import { magnetElement } from '../elements/magnet';
import { metalElement } from '../elements/metal';
import { plasmaElement } from '../elements/plasma';
import { gunpowderElement } from '../elements/gunpowder';
import { rubberElement } from '../elements/rubber';
import { magicElement } from '../elements/magic';
import { technologyElement } from '../elements/technology';
import { silenceElement } from '../elements/silence';
import { echoElement } from '../elements/echo';
import { subterfugeElement } from '../elements/subterfuge';
import { quantumElement } from '../elements/quantum';
import { justiceElement } from '../elements/justice';
import { dreamElement } from '../elements/dream';
import { chalkElement } from '../elements/chalk';
import { magmaElement } from '../elements/magma';
import { waxElement } from '../elements/wax';
import { clayElement } from '../elements/clay';
import { illusionElement } from '../elements/illusion';
import { depthsElement } from '../elements/depths';
import { ruinElement } from '../elements/ruin';
import { duneElement } from '../elements/dune';
import { paperElement } from '../elements/paper';
import { conquestElement } from '../elements/conquest';
import { passionElement } from '../elements/passion';
import { deathElement } from '../elements/death';
import { fortuneElement } from '../elements/fortune';
import { clothElement } from '../elements/cloth';
import { marrowElement } from '../elements/marrow';
import { tempestElement } from '../elements/tempest';
import { mythElement } from '../elements/myth';
import { psychicElement } from '../elements/psychic';
import { radiationElement } from '../elements/radiation';
import { bindElement } from '../elements/bind';
import { gumElement } from '../elements/gum';
import { gluttonyElement } from '../elements/gluttony';
import { pressureElement } from '../elements/pressure';
import { astraElement } from '../elements/astra';
import { memoryElement } from '../elements/memory';
import { stringElement } from '../elements/string';
import { snowElement } from '../elements/snow';
import { spaceElement } from '../elements/space';
import { jovialityElement } from '../elements/joviality';
import { leatherElement } from '../elements/leather';
import { romanceElement } from '../elements/romance';
import { stoneElement } from '../elements/stone';
import { frictionElement } from '../elements/friction';
import { gooElement } from '../elements/goo';
import { muteElement } from '../elements/mute';
import { flintElement } from '../elements/flint';
import { gasElement } from '../elements/gas';
import { leadElement } from '../elements/lead';
import { debtElement } from '../elements/debt';
import { amberElement } from '../elements/amber';
import { natureElement } from '../elements/nature';
import { arcanaElement } from '../elements/arcana';
import { obsidianElement } from '../elements/obsidian';
import { sporeElement } from '../elements/spore';
import { voidElement } from '../elements/void';
import { corrosionElement } from '../elements/corrosion';
import { eclipseElement } from '../elements/eclipse';
import { copperElement } from '../elements/copper';
import { glassElement } from '../elements/glass';
import { atomElement } from '../elements/atom';
import { mirrorElement } from '../elements/mirror';
import { codeElement } from '../elements/code';
import { signalElement } from '../elements/signal';
import { mercuryElement } from '../elements/mercury';
import { economyElement } from '../elements/economy';
import { sugarElement } from '../elements/sugar';
import { adrenalineElement } from '../elements/adrenaline';
import { forsakeElement } from '../elements/forsake';
import { alkalineElement } from '../elements/alkaline';
import { harvestElement } from '../elements/harvest';
import { immortalityElement } from '../elements/immortality';
import { alcoholElement } from '../elements/alcohol';
import { miracleElement } from '../elements/miracle';
import { laserElement } from '../elements/laser';
import { steelElement } from '../elements/steel';
import { authorityElement } from '../elements/authority';
import { inkElement } from '../elements/ink';

/**
 * Ability data for every element that has a definition file. Keyed by element id — the
 * info and customization panels read abilities out of here.
 */
export const ELEMENT_DATA_MAP: Record<string, Element> = {
  fire: fireElement, water: waterElement, life: lifeElement, air: airElement,
  earth: earthElement, oil: oilElement, shadow: shadowElement, ice: iceElement,
  growth: growthElement, crystal: crystalElement, soul: soulElement, hunt: huntElement,
  sand: sandElement, gravity: gravityElement, creation: creationElement,
  electricity: electricityElement,
  slime: slimeElement,
  fate: fateElement,
  sound: soundElement,
  light: lightElement,
  magnet: magnetElement,
  metal: metalElement,
  plasma: plasmaElement,
  gunpowder: gunpowderElement,
  rubber: rubberElement,
  magic: magicElement,
  technology: technologyElement,
  silence: silenceElement,
  echo: echoElement,
  subterfuge: subterfugeElement,
  quantum: quantumElement,
  // Kit-less for now, but their info panels are the whole point of unlocking
  // them — leaving these out would make the ℹ button on the card do nothing.
  justice: justiceElement,
  dream: dreamElement,
  chalk: chalkElement,
  magma: magmaElement,
  wax: waxElement,
  clay: clayElement,
  illusion: illusionElement,
  depths: depthsElement,
  ruin: ruinElement,
  dune: duneElement,
  conquest: conquestElement,
  passion: passionElement,
  paper: paperElement,
  death: deathElement,
  fortune: fortuneElement,
  cloth: clothElement,
  marrow: marrowElement,
  tempest: tempestElement,
  myth: mythElement,
  psychic: psychicElement,
  radiation: radiationElement,
  bind: bindElement,
  gum: gumElement,
  gluttony: gluttonyElement,
  pressure: pressureElement,
  astra: astraElement,
  memory: memoryElement,
  string: stringElement,
  snow: snowElement,
  space: spaceElement,
  joviality: jovialityElement,
  leather: leatherElement,
  romance: romanceElement,
  stone: stoneElement,
  friction: frictionElement,
  goo: gooElement,
  mute: muteElement,
  flint: flintElement,
  laser: laserElement,
  steel: steelElement,
  authority: authorityElement,
  gas: gasElement,
  lead: leadElement,
  debt: debtElement,
  amber: amberElement,
  nature: natureElement,
  arcana: arcanaElement,
  obsidian: obsidianElement,
  spore: sporeElement,
  void: voidElement,
  corrosion: corrosionElement,
  eclipse: eclipseElement,
  copper: copperElement,
  glass: glassElement,
  atom: atomElement,
  mirror: mirrorElement,
  code: codeElement,
  signal: signalElement,
  mercury: mercuryElement,
  economy: economyElement,
  sugar: sugarElement,
  adrenaline: adrenalineElement,
  forsake: forsakeElement,
  alkaline: alkalineElement,
  harvest: harvestElement,
  immortality: immortalityElement,
  alcohol: alcoholElement,
  miracle: miracleElement,
  ink: inkElement,
};

export interface ElementDef {
  id: string;
  name: string;
  emoji: string;
  color: number;
  available: boolean;
}

export const ELEMENTS: ElementDef[] = [
  { id: 'fire',  name: 'Fire',  emoji: '🔥', color: 0xff4400, available: true  },
  { id: 'water', name: 'Water', emoji: '💧', color: 0x0088ff, available: true  },
  { id: 'life',  name: 'Life',  emoji: '🌿', color: 0x44cc44, available: true  },
  { id: 'air',   name: 'Air',   emoji: '💨', color: 0xaaddff, available: true  },
  { id: 'earth', name: 'Earth', emoji: '🪨', color: 0x887755, available: true  },
];

export const COMBINED_ELEMENTS: ElementDef[] = [
  { id: 'oil',    name: 'Oil',    emoji: '🛢️', color: 0x664400, available: true },
  { id: 'shadow', name: 'Shadow', emoji: '🌑', color: 0x330044, available: true },
  { id: 'ice',    name: 'Ice',    emoji: '🧊', color: 0x88ccff, available: true },
  { id: 'growth',  name: 'Growth',  emoji: '🦠', color: 0x88bb22, available: true },
  { id: 'crystal', name: 'Crystal', emoji: '💎', color: 0x88ccff, available: true },
  { id: 'soul',    name: 'Soul',    emoji: '👻', color: 0xccaaff, available: true },
  { id: 'hunt',    name: 'Hunt',    emoji: '🐺', color: 0xcc4400, available: true },
  { id: 'sand',    name: 'Time',    emoji: '⏳', color: 0xffdd44, available: true },
  { id: 'gravity', name: 'Gravity', emoji: '🌌', color: 0x8844cc, available: true },
  { id: 'creation', name: 'Creation', emoji: '⚒️', color: 0xcc6622, available: true },
];

/** Abstract elements, and the base element whose Legend unlocks each: clear its first map (`completeGauntlet`). */
export const ABSTRACT_ELEMENT_UNLOCK_MAP: Record<string, string> = {
  electricity: 'fire',
  slime: 'water',
  fate: 'life',
  sound: 'air',
  light: 'earth',
};

export const ABSTRACT_ELEMENTS: ElementDef[] = [
  { id: 'electricity', name: 'Electricity', emoji: '⚡', color: 0xffee00, available: true },
  { id: 'slime', name: 'Venom', emoji: '🐍', color: 0x66cc44, available: true },
  { id: 'fate', name: 'Fate', emoji: '🃏', color: 0x88eecc, available: true },
  { id: 'sound', name: 'Sound', emoji: '🔊', color: 0xff66cc, available: true },
  { id: 'light', name: 'Light', emoji: '✨', color: 0xfff4a8, available: true },
];

/**
 * The two endings of corrupt Venom, under the trapdoor. Killing it grants Justice, sparing
 * it grants Dream — one run can only ever take one ending, so most saves will
 * only ever show one of these.
 *
 * Both now have kits behind them, so both are playable.
 */
export const DIVINE_ELEMENTS: ElementDef[] = [
  { id: 'justice', name: 'Justice', emoji: '⚖️', color: 0xf0d68a, available: true },
  { id: 'dream',   name: 'Dream',   emoji: '🌙', color: 0x9fb8ff, available: true },
];

/**
 * The sealed element, given by the Obsidian King when he is beaten in the Fall (the campaign's hard mode). Its own
 * roster because it is the only element that is not a thing on its own: a Quantum is whatever
 * pair has been bonded to it in the Entanglement Lab.
 */
export const FINALE_ELEMENTS: ElementDef[] = [
  { id: 'quantum', name: 'Splice', emoji: '✂️', color: 0x5dff8a, available: true },
];

/**
 * The finale elements this profile may pick, for every roster in the game.
 *
 * Cheat mode counts as unlocked rather than being asked to prove it. A cheat profile is
 * minted once by `createCheatSave()` and never topped up, so anything added to the grant list
 * afterwards is missing from every profile that already exists — the ↻ rebuild button on the
 * title screen exists for that, but a roster that quietly hides content until someone finds
 * that button is worse than one that trusts the mode.
 */
export function unlockedFinaleElements(): ElementDef[] {
  if (isCheatMode()) return FINALE_ELEMENTS;
  return FINALE_ELEMENTS.filter((e) => PlayerData.isElementUnlocked(e.id));
}

/**
 * Elements whose ability list is really two or three kits sharing five keys. The info panel
 * gives them a form selector rather than ten or fifteen rows in one column, and reads
 * `element.abilities` in blocks of five in exactly the order the tabs are listed here.
 */
export const ELEMENT_FORM_TABS: Record<string,
  Array<{ label: string; accent: number; text: string; hint: string }>> = {
  hunt: [
    {
      label: '🏹 HUMAN', accent: 0xcc6622, text: '#ffbb88',
      hint: 'The beast comes out on its own after 30s — Q is a clock, not a button.',
    },
    {
      label: '🐺 BEAST', accent: 0xcc2233, text: '#ff9999',
      hint: 'Beast form lasts 12s, then 50s before it takes you again.',
    },
    {
      label: '🌗 HYBRID', accent: 0x99a3ad, text: '#dde4ec',
      hint: 'Hybrid form needs the Q+ upgrade. The beast seizes the controls every 10s.',
    },
  ],
  gum: [
    {
      label: '🍬 SUGAR', accent: 0xff5f9e, text: '#ffb8d4',
      hint: 'Every match starts in Sugar. Space dodges and flips you to Salt.',
    },
    {
      label: '🧂 SALT', accent: 0xaab7c2, text: '#e8eef2',
      hint: 'Space dodges and flips you back to Sugar. Candy buffs carry across both.',
    },
  ],
  justice: [
    {
      label: '⚖️ GROUND', accent: 0xc9a13a, text: '#f0d68a',
      hint: 'The magistrate. F takes off — it needs 5 Willpower and runs a 2.5s cooldown.',
    },
    {
      label: '🕊️ FLIGHT', accent: 0x2f7bff, text: '#a8ccff',
      hint: '+33% speed and +20% damage taken, for 2 Willpower a second. F lands you again.',
    },
  ],
};

/**
 * Seven finished kits that used to come out of the Vault, which is gone. Illusion, Emotion, Gold, Savor and Wood are taken from
 * the sea worms (`isles/sea/Runes.ts`); Devotion is for beating a Legend (`LEGEND_ELEMENT` in
 * `legends/LegendsRun.ts`). A save that won one keeps it.
 */
export const VAULT_ELEMENTS: ElementDef[] = [
  { id: 'illusion', name: 'Illusion', emoji: '🎭', color: 0xb45cff, available: true },
  { id: 'conquest', name: 'Emotion', emoji: '🚩', color: 0xc23a2e, available: true },
  { id: 'passion', name: 'Devotion', emoji: '🙏', color: 0xf5e08a, available: true },
  { id: 'fortune', name: 'Gold', emoji: '🪙', color: 0xd8a531, available: true },
  // Savor keeps the id `gum` (the slot was Slime's) — `slime` still belongs to Acid/Venom.
  { id: 'gum', name: 'Savor', emoji: '🍳', color: 0xf7b2d0, available: true },
  { id: 'gluttony', name: 'Wood', emoji: '🌳', color: 0xd9d3c3, available: true },
];

/**
 * The unstable ten — each the abstract echo of an ordinary combined element,
 * and each cut out of the Disgraced Lab's second tier by forging it and then
 * beating the three ingredients that made it. See `UnstableRecipes.ts`.
 *
 * Unlike the test elements above, these are earned: a profile that has never
 * stabilised one does not see it, cheat mode or not. (A cheat profile still
 * gets them — `createCheatSave` unlocks every element in the registry outright,
 * which is a real save flag rather than a roster exemption.)
 */
export const UNSTABLE_ELEMENTS: ElementDef[] = [
  { id: 'radiation', name: 'Radiation', emoji: '☢️', color: 0x7cff3d, available: true },
  { id: 'depths', name: 'Depths', emoji: '🐟', color: 0x0e8f9c, available: true },
  { id: 'psychic', name: 'Psychic', emoji: '👁️', color: 0xe8e4d8, available: true },
  { id: 'ruin', name: 'Ruin', emoji: '🧱', color: 0xc4392c, available: true },
  { id: 'cloth', name: 'Cloth', emoji: '🧣', color: 0xd1435c, available: true },
  { id: 'magma', name: 'Magma', emoji: '🌋', color: 0xff5a1e, available: true },
  { id: 'chalk', name: 'Paint', emoji: '🖌️', color: 0xe0457b, available: true },
  { id: 'paper', name: 'Paper', emoji: '📄', color: 0xf2ead6, available: true },
  { id: 'bind', name: 'Bind', emoji: '⛓️', color: 0xe0b743, available: true },
  { id: 'dune', name: 'Sand', emoji: '🏜️', color: 0xe8c87a, available: true },
];

/**
 * Won from the quest givers on the Quest Board, two or three to each (see `src/quests/QuestData.ts`).
 * Real save flags. Cheat mode hands them out by the mode alone, as it does the seven above.
 */
export const QUEST_ELEMENTS: ElementDef[] = [
  // A cowboy: a bullwhip, a revolver on a strap, a lasso, a branding iron and a leather horse.
  { id: 'leather', name: 'Leather', emoji: '🤠', color: 0x8b5a2b, available: true },
  // An archer of black volcanic glass with a carved bow: an obsidian eagle circles the arena's edge, catches arrowheads, marks foes with a beam of light, molts blade maelstroms, swaps places with you, and splits into four.
  { id: 'obsidian', name: 'Obsidian', emoji: '🦅', color: 0x5a4a78, available: true },
  // A living mushroom warrior: a dense sporefield over the whole arena, a spider-legged drone that hides in it, decoys, hidden spore mines, healing through the drone, and becoming part of the field.
  { id: 'spore', name: 'Spore', emoji: '🍄', color: 0x9a5cc8, available: true },
  // A body of glass and steel full of gas: a gas bar, clouds that chain-explode off a flicked match, gas ghouls, a gas-jet sprint and a dome emptied all at once.
  { id: 'gas', name: 'Gas', emoji: '🫙', color: 0x9cc94a, available: true },
  // A being of dark energy that can't be hurt: a shadow crystal on its own side takes its hits, guarded by void fish bought with the remnant of enemy shots; a tentacle mouth, and a sea that sends the fish on the attack
  { id: 'void', name: 'Void', emoji: '🕳️', color: 0x3a1a5c, available: true },
  // A gunmetal sniper with a red visor: lasers that bounce off walls and hit harder each time, prisms, a tripwire, a photon blink and a charged splice.
  { id: 'laser', name: 'Laser', emoji: '🔴', color: 0xff2a4a, available: true },
  // Silence (id `mute` — `silence` is Fear): a black-and-white assassin with a reverse-grip dagger and a pistol.
  { id: 'mute', name: 'Silence', emoji: '🔇', color: 0xdedede, available: true },
  // Slime (id `goo` — `slime` is Venom): a blobby caretaker of three slimes — Slammy, Sticky and Stocky.
  { id: 'goo', name: 'Slime', emoji: '🫧', color: 0x5fd35a, available: true },
  // Harvest's last quest pays this; its old recipe slot went to Cloth.
  { id: 'marrow', name: 'Marrow', emoji: '🦴', color: 0xb8323f, available: true },
  // A fragile, cracked glass being with a bone flute: a quarter of the health, but it dies three times and comes back as a ghoul through the great mirror.
  { id: 'mirror', name: 'Mirror', emoji: '🪞', color: 0x9aa7b8, available: true },
  { id: 'tempest', name: 'Tempest', emoji: '🌪️', color: 0x7fb4ff, available: true },
  // A deep-sea diver in rusted, barnacled metal armour dragging a giant anchor: immune to debuffs, a rusted bar that targets one of the enemy's abilities, drawn currents, rusts, misfires, sea mines and a whirlpool that scatters their abilities as plates.
  { id: 'corrosion', name: 'Corrosion', emoji: '⚓', color: 0x3e8a80, available: true },
  // A paleontologist with a giant rune strapped to their back and a brush on their belt: digsites at the corners hold runes, a whirled amber sling, mosquito drones that drink, bone dinosaurs, and the T-Rex king.
  { id: 'amber', name: 'Amber', emoji: '🦖', color: 0xe89a2c, available: true },
  // A wizard in a tall starry hat who casts all five base elements, picked from a circle menu: a familiar of the chosen element fights beside them, mana orbs while meditating, and teleports the fight into a volcano, ocean, jungle, desert or cave. (`magic` is Math.)
  { id: 'arcana', name: 'Magic', emoji: '🪄', color: 0x7a4ad0, available: true },
  // The ultimate element, and the last thing the last quest giver has to give.
  { id: 'myth', name: 'Myth', emoji: '🌠', color: 0x7d5cff, available: true },
  // A black-and-white rubber-hose cartoon: finger guns, banana peels and a six-ton anvil.
  { id: 'ink', name: 'Ink', emoji: '🖋️', color: 0x1a1a1a, available: true },
  // A purple Greek god of wine in a toga, a grape branch out of his head: flasks, Molotovs, puddles of alcohol, drunkenness for everyone, a drunken rage and a poisoned toast.
  { id: 'alcohol', name: 'Alcohol', emoji: '🍷', color: 0x8a3fbf, available: true },
  // A street thug on flint ice skates: scratch trails that blow when they close, spark dashes, wall grinds and a fault full of magma.
  { id: 'friction', name: 'Friction', emoji: '⛸️', color: 0x4b4d55, available: true },
  // A blue riot cop: a shield held out to the right, a crippling baton, protestors, tear gas, a taser and Martial Law.
  { id: 'authority', name: 'Authority', emoji: '🚔', color: 0x2a5bd7, available: true },
];

/**
 * Given by the Hub's shrine for an elemental shard out of a mine dungeon (`hub/HubGoods.ts`).
 * Cheat mode hands these out by the mode alone.
 */
export const MINE_ELEMENTS: ElementDef[] = [
  // A shady gunman who bends lead with magic: a floating bullet that comes back, a floating arsenal fired all at once, guns thrown into shrapnel and a shotgun that swallows shots.
  { id: 'lead', name: 'Lead', emoji: '🔫', color: 0x6c7480, available: true },
  // A rune shaman under Stone Force: side-on gravity, lobbed rocks, slabs, a falling statue, geysers and a collapsing roof.
  { id: 'stone', name: 'Stone', emoji: '🗿', color: 0x8a857d, available: true },
  // A military mechanic in camo and grease with a giant wrench: spider-legged turrets that merge, boosters, a joystick and a cargo plane of elite turrets.
  { id: 'steel', name: 'Steel', emoji: '🔧', color: 0x6f7d3c, available: true },
  // A steampunk copper robot: plants pylons anywhere, chains them with electricity, pulses them into enemies, shorts them out and overloads them all at once.
  { id: 'copper', name: 'Copper', emoji: '⚙️', color: 0xb87333, available: true },
  // A wobbling being of liquid metal: 100 health, but it melts into a slime three times instead of dying; puddles that never dry and poison, a thermometer-timed Splatter, and a floor flooded with mercury.
  { id: 'mercury', name: 'Mercury', emoji: '🌡️', color: 0xb8c4ce, available: true },
];

/** Given by the Obsidian King the first time he is beaten, on normal. Cheat mode hands these out by the mode alone. */
export const KING_ELEMENTS: ElementDef[] = [
  // A cracked shell of deep space with a dwarf star inside; gathers mass from space dust, and at full mass becomes a black hole.
  { id: 'astra', name: 'Astra', emoji: '🌟', color: 0x6a4cff, available: true },
];

/** Found in a legendary treasure crate (`potions/Crates.ts`). Cheat mode hands these out by the mode alone. */
export const CRATE_ELEMENTS: ElementDef[] = [
  // A white being with golden eyes held shut and floating golden ornaments: luck so extreme it never opens its eyes — blessed shots that never miss, wandering lightning, a tunnel, a body burst to pieces and a Hail Mary.
  { id: 'miracle', name: 'Miracle', emoji: '😇', color: 0xf4eedc, available: true },
];

/** Earned by selling in the Hub (`SALES_FOR_ECONOMY` in `hub/HubSave.ts`). Cheat mode hands these out by the mode alone. */
export const MARKET_ELEMENTS: ElementDef[] = [
  // A stockbroker whose health is a $1M bank balance: coins that pay back double, self-investment, loans and mortgages, insurance, a stock market on the back wall, and gold bars raining down.
  { id: 'economy', name: 'Economy', emoji: '📈', color: 0x2f9e5a, available: true },
];

/**
 * Taken from two of the seven sea worms (`isles/sea/Runes.ts`). The other five give elements that came from the
 * Vault, which stay in their own list. Cheat mode hands these out by the mode alone.
 */
export const SEA_ELEMENTS: ElementDef[] = [
  // A pink gentleman (id `romance` — `passion` is Devotion): a heart pistol, kisses, chocolates and a dating sim.
  { id: 'romance', name: 'Passion', emoji: '🌹', color: 0xff5fa2, available: true },
  // Pain (replaced Sugar): a one-eyed red boxer who stores the damage he takes and spends it: crackling fists, a barrage, self-torture, a shoulder dash into a slam, and a last stand.
  { id: 'sugar', name: 'Pain', emoji: '💢', color: 0xe0242c, available: true },
];

/**
 * One for each isle escaped in Invasion, out of that isle's Vile Crate (`ISLE_CRATES` in `potions/Crates.ts`), in the
 * order of the chart. Cheat mode hands these out by the mode alone.
 */
export const INVASION_ELEMENTS: ElementDef[] = [
  // A fire-starter in a flint mask: burns with a heat counter, a shard barrage, a spark-raking dash, flint on steel and a molten eruption.
  { id: 'flint', name: 'Flint', emoji: '🔥', color: 0xff6a14, available: true },
  // A snowman in a beanie and scarf: a blizzard that chills the still, and slows that stack.
  { id: 'snow', name: 'Snow', emoji: '☃️', color: 0xdcecff, available: true },
  // A peaceful nature being with a lotus on their head: a life simulation all fight — grass, thorns, cows that graze and breed, a red wolf that eats them, and a natural apocalypse.
  { id: 'nature', name: 'Nature', emoji: '🪷', color: 0x5aa83c, available: true },
  // A steam robot with a giant gauntlet; every key is held to build pressure.
  { id: 'pressure', name: 'Pressure', emoji: '🔩', color: 0xc7462e, available: true },
  { id: 'clay', name: 'Clay', emoji: '🏺', color: 0x9a5c32, available: true },
  // A fighter who is an atom: dials its own size, orbits electrons, launches bouncing atoms, drains them with fluorine, bonds them into flails and climbs inside enemies.
  { id: 'atom', name: 'Atom', emoji: '⚛️', color: 0x4fc3ff, available: true },
  // A big velvet spider: taut hooked strings, spiders walking them, a puppet and a silk tomb.
  { id: 'string', name: 'String', emoji: '🕸️', color: 0xd9c8a6, available: true },
  // A ruthless bounty hunter, eyes lost under his brim: whoever hurts him runs up a debt — a bolt-action rifle, a braced block that shoots back, a claw and a kickflip, hired guns up to a tank, and a shroud where only the debt matters.
  { id: 'debt', name: 'Debt', emoji: '💸', color: 0x3f7a45, available: true },
  // A gameshow host who lives in a TV: a studio TV over the arena whose five channels are minigames both fighters play, a face that flies home through enemies, valuables to appraise and throw, and Overstimulate.
  { id: 'signal', name: 'Signal', emoji: '📺', color: 0xff4fa3, available: true },
  // A brawler whose face is half sun, half moon: right-click swaps sun daggers for a lunar claymore at any time, marks that combo four ways, masks, and a true form.
  { id: 'eclipse', name: 'Eclipse', emoji: '🌗', color: 0xe8a33a, available: true },
];

/**
 * Taken from Perfect Void, the boss behind the Hub's shrine (`voidboss/VoidRewards.ts`): one for each of the four elements
 * that can face him, and Forsake for dropping your friends off the bridge. Cheat mode hands these out by the mode alone.
 */
export const VOID_ELEMENTS: ElementDef[] = [
  // A gentleman in a top hat with a cane, and a face of static. Every hit makes them guiltier.
  { id: 'memory', name: 'Memory', emoji: '🎩', color: 0x4a4458, available: true },
  { id: 'death', name: 'Death', emoji: '⚰️', color: 0x4a4468, available: true },
  // The hundredth element, in two forms on Space with a health bar each: bleach-white Basic (dictatorship, white buildings) and acid-green Acid (anarchism, black buildings). Builds factories, defenses and walls on a grid with an authority bar, hammers them into upgrades, marks enemies for its troops, and rules as the Dictator or riots as the Anarchist.
  { id: 'alkaline', name: 'Alkaline', emoji: '🧪', color: 0xe9f1ff, available: true },
  // Space the concept, not the place: red and white hollow squares, cuts in the arena, a dash into walls.
  { id: 'space', name: 'Space', emoji: '🔲', color: 0xe3202f, available: true },
  // A horned knight in black infernal armour with a huge drill: the whole floor digs down nine levels toward hell, enemies in the deep are crushed by pressure, dynamite, a minecart rail, hellfire hands, and a hole to Dante's circles.
  { id: 'forsake', name: 'Forsake', emoji: '⛏️', color: 0xb01e1e, available: true },
];

/**
 * Grown in the Hub's garden (`hub/HubGarden.ts`): a pollinated plant may hold a Wax Shard for the shrine, the Halloween
 * seed bears Harvest and the Christmas one Festivity. Cheat mode hands these out by the mode alone.
 */
export const GARDEN_ELEMENTS: ElementDef[] = [
  { id: 'wax', name: 'Wax', emoji: '🐝', color: 0xf2c85b, available: true },
  // A cultist in a wendigo skull: seeds that plant themselves and grow, a Ritual that mutates them into amalgams, a knife that harvests pollen, the Mimic that hunts by flashlight, and the Egg of Fate.
  { id: 'harvest', name: 'Harvest', emoji: '🎃', color: 0x8a4fc4, available: true },
  // A Christmas elf: ornaments that shatter, gifts that lure, a wishlist, and a tree full of presents.
  { id: 'joviality', name: 'Festivity', emoji: '🧝', color: 0x2fa84f, available: true },
];

/**
 * Won as an elemental shard and given by the Hub's shrine for it: Adrenaline by the best player of a won football match
 * (`src/football/`), Glass and Code by the campaign's secret bosses (`src/boss/`). Cheat mode hands these out by the mode alone.
 */
export const TROPHY_ELEMENTS: ElementDef[] = [
  // A glass cannon, a mosaic of many colours: blows splitting glass bulbs, forges glass weapons for one rush, tempers its health and throws enemies out through the arena wall.
  { id: 'glass', name: 'Glass', emoji: '🪟', color: 0x7fd8d0, available: true },
  // A green-and-black hacker made of code: a dragged terminal that burns, five click modifiers, If[] statements, Codex stat edits, Force Quit and a Mod Editor that rewrites the enemy.
  { id: 'code', name: 'Code', emoji: '💻', color: 0x22ff66, available: true },
  // An all-sports athlete in a football helmet: golf balls that bounce and score their strokes, springs, a touchdown pass to wide receivers, a baseball bat that drives balls and knocks shots back on fire, a skateboard with tricks and rails, and a dunk that cracks the floor. Sprints on a stamina bar.
  { id: 'adrenaline', name: 'Adrenaline', emoji: '🏈', color: 0xff5a1f, available: true },
];

/**
 * Elements with no obtainment yet. They exist to be played and tuned, so they are handed to a
 * cheat profile by the mode alone and are invisible to every unlock system in the game — no
 * recipe, no chest, no Lab tier. When one earns a real obtainment, move its row into whichever
 * roster it belongs to; nothing else needs to change, since every selection screen reads this
 * file. Campaign worlds for them still exist: a Sovereign is an opponent, not a pick.
 */
export const TEST_ELEMENTS: ElementDef[] = [
  // A golden god who cannot be hurt: it spends 400 power building champions (host + mods) to fight for it.
  { id: 'immortality', name: 'Immortality', emoji: '👑', color: 0xffd34a, available: true },
];

/** Abstract combined elements — created by fusing two abstract elements in a Lvl 1+ Lab. */
export const ABSTRACT_COMBINED_ELEMENTS: ElementDef[] = [
  { id: 'magnet', name: 'Magnet', emoji: '🧲', color: 0xcc2244, available: true },
  { id: 'metal',  name: 'Metal',  emoji: '⚙️',  color: 0x8899aa, available: true },
  { id: 'plasma', name: 'Plasma', emoji: '🔮',  color: 0xaa22ff, available: true },
  { id: 'gunpowder', name: 'Gunpowder', emoji: '💀',  color: 0x440066, available: true },
  { id: 'echo',   name: 'Echo',   emoji: '🦇',  color: 0xccccff, available: true },
  { id: 'rubber', name: 'Rubber', emoji: '🪀', color: 0xff5577, available: true },
  { id: 'magic', name: 'Math', emoji: '🧮', color: 0x3fd0ae, available: true },
  { id: 'technology', name: 'Technology', emoji: '💻', color: 0x44ccaa, available: true },
  { id: 'silence', name: 'Fear', emoji: '🎭', color: 0x9a94a6, available: true },
  { id: 'subterfuge', name: 'Subterfuge', emoji: '🕴️', color: 0xcc2233, available: true },
];

/**
 * Every non-base element this save may play, in roster order.
 *
 * Shared by the main menu, the campaign, the gauntlet and Quantum's bond builder — the
 * page-2-and-beyond roster is the same everywhere, so it is decided once, here.
 */
export function unlockedExtraElements(): ElementDef[] {
  const completedGauntlets = PlayerData.getCompletedGauntlets();
  const unlockedCombined = COMBINED_ELEMENTS.filter((e) => PlayerData.isElementUnlocked(e.id));
  const unlockedAbstract = ABSTRACT_ELEMENTS.filter((e) => {
    const neededGauntlet = ABSTRACT_ELEMENT_UNLOCK_MAP[e.id];
    return neededGauntlet ? completedGauntlets.includes(neededGauntlet) : false;
  });
  const unlockedAbstractCombined = ABSTRACT_COMBINED_ELEMENTS.filter((e) => PlayerData.isElementUnlocked(e.id));
  // Earned from corrupt Venom. Listed last so the rarest thing in the game sits
  // at the end of the roster rather than in the middle of it.
  const unlockedDivine = DIVINE_ELEMENTS.filter((e) => PlayerData.isElementUnlocked(e.id));
  const unlockedFinale = unlockedFinaleElements();
  // Stabilised in the Disgraced Lab's second tier. A real save flag, so unlike the test
  // elements below these are not handed to cheat mode by the mode alone.
  const unlockedUnstable = UNSTABLE_ELEMENTS.filter((e) => PlayerData.isElementUnlocked(e.id));
  // Real save flags; cheat mode hands them out by the mode alone.
  const unlockedVault = VAULT_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedQuest = QUEST_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedMine = MINE_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedCrate = CRATE_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedMarket = MARKET_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedSea = SEA_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedInvasion = INVASION_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedKing = KING_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedVoid = VOID_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedGarden = GARDEN_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  const unlockedTrophy = TROPHY_ELEMENTS.filter((e) => isCheatMode() || PlayerData.isElementUnlocked(e.id));
  // No obtainment at all — the cheat profile is the only save that may pick these.
  const unlockedTest = isCheatMode() ? TEST_ELEMENTS : [];
  return [
    ...unlockedCombined, ...unlockedAbstract, ...unlockedAbstractCombined, ...unlockedDivine,
    ...unlockedFinale, ...unlockedUnstable, ...unlockedVault, ...unlockedQuest, ...unlockedMine, ...unlockedCrate, ...unlockedMarket, ...unlockedSea, ...unlockedInvasion, ...unlockedKing, ...unlockedGarden, ...unlockedVoid, ...unlockedTrophy, ...unlockedTest,
  ];
}

/** The base five plus everything this save has unlocked — the full pickable roster. */
export function allSelectableElements(): ElementDef[] {
  return [...ELEMENTS, ...unlockedExtraElements()];
}

/** Everything this save has yet to unlock, in roster order: the grey tiles after the pickable ones. */
export function lockedElements(): ElementDef[] {
  const owned = new Set(allSelectableElements().map((e) => e.id));
  return [
    ...COMBINED_ELEMENTS, ...ABSTRACT_ELEMENTS, ...ABSTRACT_COMBINED_ELEMENTS, ...DIVINE_ELEMENTS, ...FINALE_ELEMENTS, ...UNSTABLE_ELEMENTS,
    ...VAULT_ELEMENTS, ...QUEST_ELEMENTS, ...MINE_ELEMENTS, ...CRATE_ELEMENTS, ...MARKET_ELEMENTS, ...SEA_ELEMENTS, ...INVASION_ELEMENTS,
    ...KING_ELEMENTS, ...GARDEN_ELEMENTS, ...VOID_ELEMENTS, ...TROPHY_ELEMENTS, ...TEST_ELEMENTS,
  ].filter((e) => !owned.has(e.id));
}

/**
 * The card for an element id, unlocked or not. Covers every roster including the ones a
 * save may not own, because this is also how an *opponent* is named on a versus line.
 */
export function findElementDef(id: string): ElementDef | undefined {
  return ELEMENTS.find((e) => e.id === id)
    ?? COMBINED_ELEMENTS.find((e) => e.id === id)
    ?? ABSTRACT_ELEMENTS.find((e) => e.id === id)
    ?? ABSTRACT_COMBINED_ELEMENTS.find((e) => e.id === id)
    ?? DIVINE_ELEMENTS.find((e) => e.id === id)
    ?? FINALE_ELEMENTS.find((e) => e.id === id)
    ?? UNSTABLE_ELEMENTS.find((e) => e.id === id)
    ?? VAULT_ELEMENTS.find((e) => e.id === id)
    ?? QUEST_ELEMENTS.find((e) => e.id === id)
    ?? MINE_ELEMENTS.find((e) => e.id === id)
    ?? CRATE_ELEMENTS.find((e) => e.id === id)
    ?? MARKET_ELEMENTS.find((e) => e.id === id)
    ?? SEA_ELEMENTS.find((e) => e.id === id)
    ?? INVASION_ELEMENTS.find((e) => e.id === id)
    ?? KING_ELEMENTS.find((e) => e.id === id)
    ?? GARDEN_ELEMENTS.find((e) => e.id === id)
    ?? VOID_ELEMENTS.find((e) => e.id === id)
    ?? TROPHY_ELEMENTS.find((e) => e.id === id)
    ?? TEST_ELEMENTS.find((e) => e.id === id);
}
